mod migrator;
mod seed;

pub use migrator::{migrate_to, LATEST_VERSION};
pub use seed::{seed_accessories, seed_memory_read, seed_read_tools, seed_rooms};

use rusqlite::{Connection, OpenFlags};
use std::path::Path;
use std::sync::{Arc, Mutex};

#[derive(Debug)]
pub enum DbError {
    Io(std::io::Error),
    Sql(rusqlite::Error),
    Worker,
    Poison,
}

impl From<std::io::Error> for DbError {
    fn from(e: std::io::Error) -> Self {
        Self::Io(e)
    }
}
impl From<rusqlite::Error> for DbError {
    fn from(e: rusqlite::Error) -> Self {
        Self::Sql(e)
    }
}

#[derive(Clone)]
pub struct Db {
    connection: Arc<Mutex<Connection>>,
}

impl Db {
    pub fn open(path: &Path) -> Result<Self, DbError> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let mut conn = open_connection(path)?;
        migrate_to(&mut conn, LATEST_VERSION)?;
        seed_rooms(&mut conn)?;
        seed_accessories(&mut conn)?;
        seed_memory_read(&mut conn)?;
        seed_read_tools(&mut conn)?;
        recover_interrupted(&mut conn)?;
        Ok(Self {
            connection: Arc::new(Mutex::new(conn)),
        })
    }

    /// Blocking access for worker threads that are not on the async runtime (the contract-command runner).
    pub fn with_conn<T>(&self, operation: impl FnOnce(&mut Connection) -> crate::domain::AppResult<T>) -> crate::domain::AppResult<T> {
        let mut guard = self.connection.lock().map_err(|_| crate::domain::AppError::Internal)?;
        operation(&mut guard)
    }

    pub async fn run<F, T>(&self, operation: F) -> Result<T, DbError>
    where
        F: FnOnce(&mut Connection) -> rusqlite::Result<T> + Send + 'static,
        T: Send + 'static,
    {
        let connection = Arc::clone(&self.connection);
        tokio::task::spawn_blocking(move || {
            let mut guard = connection.lock().map_err(|_| DbError::Poison)?;
            operation(&mut guard).map_err(DbError::from)
        })
        .await
        .map_err(|_| DbError::Worker)?
    }

    pub async fn run_service<F, T>(&self, operation: F) -> crate::domain::AppResult<T>
    where
        F: FnOnce(&mut Connection) -> crate::domain::AppResult<T> + Send + 'static,
        T: Send + 'static,
    {
        let connection = Arc::clone(&self.connection);
        tokio::task::spawn_blocking(move || {
            let mut guard = connection
                .lock()
                .map_err(|_| crate::domain::AppError::Internal)?;
            operation(&mut guard)
        })
        .await
        .map_err(|_| crate::domain::AppError::Internal)?
    }
}

pub fn recover_interrupted(conn: &mut Connection) -> rusqlite::Result<usize> {
    use rusqlite::{params, TransactionBehavior};
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let mut stmt=tx.prepare("SELECT a.id,a.project_id FROM agents a JOIN agent_presence p ON p.agent_id=a.id WHERE a.runtime_state!='STOPPED' OR p.state!='OFFLINE'")?;
    let affected = stmt
        .query_map([], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    drop(stmt);
    let now = chrono::Utc::now().to_rfc3339();
    for (agent_id, project_id) in &affected {
        tx.execute(
            "UPDATE agents SET runtime_state='STOPPED',updated_at=?1 WHERE id=?2",
            params![now, agent_id],
        )?;
        tx.execute("UPDATE agent_presence SET state='OFFLINE',source='SYSTEM',reason='Recovered after restart',updated_at=?1 WHERE agent_id=?2",params![now,agent_id])?;
        crate::repositories::history::record_change(
            &tx,
            "RUNTIME_RECOVERED",
            project_id.as_deref(),
            Some(agent_id),
            "Runtime interrompido recuperado",
            &now,
        )?;
    }
    tx.execute("UPDATE agent_intents SET status='FAILED',updated_at=?1,completed_at=?1 WHERE status='PROCESSING'",[&now])?;
    tx.execute("UPDATE agent_intents SET status='CANCELLED',updated_at=?1,completed_at=?1 WHERE status='WAITING_PERMISSION'",[&now])?;
    // Contract commands that were running when the app closed: their process is gone with it.
    tx.execute("UPDATE project_command_runs SET status='INTERRUPTED',finished_at=?1 WHERE status IN ('RUNNING','APPROVED')",[&now])?;
    tx.execute("UPDATE capability_calls SET status='INTERRUPTED',finished_at=?1 WHERE status IN ('RUNNING','APPROVED')",[&now])?;
    tx.execute(
        "UPDATE approval_requests SET status='CANCELLED',resolved_at=?1 WHERE status='PENDING'",
        [&now],
    )?;
    crate::repositories::tool_execution::recover_interrupted(&tx,&now)?;
    crate::repositories::model_turn::recover(&tx,&now)?;
    crate::repositories::workspace_index::recover(&tx,&now)?;
    crate::repositories::access::invalidate(&tx,None,&now)?;
    let recovered_connections=tx.execute("UPDATE connectors SET status=CASE WHEN status='CONNECTED' THEN 'OFFLINE' ELSE 'ERROR' END,updated_at=?1 WHERE status IN ('CONNECTED','CONNECTING')",[&now])?;
    if recovered_connections>0 {
        crate::repositories::history::record_change(&tx,"CONNECTION_RECOVERED",None,None,"Connection requer verificação após reinício",&now)?;
    }
    let interrupted_messages=tx.execute("UPDATE messages SET status='FAILED',error_code='INTERRUPTED',updated_at=?1 WHERE role='ASSISTANT' AND status IN ('PENDING','STREAMING')",[&now])?;
    if interrupted_messages>0 {
        crate::repositories::history::record_change(&tx,"CONVERSATION_RECOVERED",None,None,"Resposta interrompida após reinício",&now)?;
    }
    tx.commit()?;
    Ok(affected.len())
}

pub fn open_connection(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_WRITE
            | OpenFlags::SQLITE_OPEN_CREATE
            | OpenFlags::SQLITE_OPEN_FULL_MUTEX,
    )?;
    conn.busy_timeout(std::time::Duration::from_secs(5))?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "FULL")?;
    let fk: i64 = conn.pragma_query_value(None, "foreign_keys", |r| r.get(0))?;
    let mode: String = conn.pragma_query_value(None, "journal_mode", |r| r.get(0))?;
    let sync: i64 = conn.pragma_query_value(None, "synchronous", |r| r.get(0))?;
    if fk != 1 || !mode.eq_ignore_ascii_case("wal") || sync != 2 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    Ok(conn)
}
