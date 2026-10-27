//! Contract commands: run a command declared in a project's `.arcadia/project.json` ("commands") inside that
//! repository, only after an explicit approval of the exact command line.
//!
//! Flow: request (status PENDING_APPROVAL, the command line and the manifest hash are frozen) → approve or deny
//! (the contract is re-read; if it changed, the request is refused) → the runner re-reads it once more right before
//! spawning, runs it in the repository folder with a timeout, keeps the last 64 KB of output, and can be stopped.
//! The command never comes from the UI or a model: only from the contract file, as the user approved it.
use crate::db::Db;
use crate::domain::{AppError, AppResult};
use crate::repositories::history;
use crate::services::project_manifest::read_manifest;
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, io::Read, path::Path, process::{Command, Stdio}, sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex}, time::{Duration, Instant}};
use uuid::Uuid;

const TAIL_BYTES: usize = 65_536;
pub const DEFAULT_TIMEOUT_SECS: i64 = 15 * 60;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandRun {
    pub id: String,
    pub project_id: String,
    pub command_key: String,
    pub command_line: String,
    pub dir_path: String,
    pub requested_by: String,
    pub status: String,
    pub exit_code: Option<i64>,
    pub output_tail: String,
    pub timeout_secs: i64,
    pub created_at: String,
    pub resolved_at: Option<String>,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
}

fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<CommandRun> {
    Ok(CommandRun { id: r.get(0)?, project_id: r.get(1)?, command_key: r.get(2)?, command_line: r.get(3)?, dir_path: r.get(4)?, requested_by: r.get(5)?,
        status: r.get(6)?, exit_code: r.get(7)?, output_tail: r.get(8)?, timeout_secs: r.get(9)?, created_at: r.get(10)?, resolved_at: r.get(11)?, started_at: r.get(12)?, finished_at: r.get(13)? })
}
const COLS: &str = "id,project_id,command_key,command_line,dir_path,requested_by,status,exit_code,output_tail,timeout_secs,created_at,resolved_at,started_at,finished_at";

/// The command as the contract declares it right now, with the hash of the contract file.
fn current_command(dir: &str, key: &str) -> AppResult<(String, String)> {
    let (manifest, raw) = read_manifest(Path::new(dir)).map_err(|_| AppError::InvalidState)?;
    let line = manifest.commands.get(key).cloned().flatten().map(|c| c.trim().to_string()).filter(|c| !c.is_empty()).ok_or(AppError::NotFound)?;
    Ok((line, format!("{:x}", Sha256::digest(raw.as_bytes()))))
}

pub struct ProjectCommandService;

impl ProjectCommandService {
    pub fn get(conn: &Connection, id: &str) -> AppResult<CommandRun> {
        crate::domain::validation::id(id)?;
        conn.query_row(&format!("SELECT {COLS} FROM project_command_runs WHERE id=?1"), [id], row).optional()?.ok_or(AppError::NotFound)
    }
    pub fn list(conn: &Connection, project_id: &str, limit: i64) -> AppResult<Vec<CommandRun>> {
        crate::domain::validation::id(project_id)?;
        let mut stmt = conn.prepare(&format!("SELECT {COLS} FROM project_command_runs WHERE project_id=?1 ORDER BY created_at DESC LIMIT ?2"))?;
        let out = stmt.query_map(params![project_id, limit.clamp(1, 100)], row)?.collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(out)
    }

    /// Ask to run `key` from the project's contract. Nothing runs until `resolve(.., true)`.
    pub fn request(conn: &mut Connection, project_id: &str, key: &str, requested_by: &str, timeout_secs: Option<i64>) -> AppResult<CommandRun> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let run = Self::request_in_tx(&tx, project_id, key, requested_by, None, timeout_secs)?;
        tx.commit()?;
        Ok(run)
    }
    /// `agent_id` is set when an Agent asks (then `requested_by` is that Agent's id); the user still approves.
    pub(crate) fn request_in_tx(tx: &rusqlite::Transaction<'_>, project_id: &str, key: &str, requested_by: &str, agent_id: Option<&str>, timeout_secs: Option<i64>) -> AppResult<CommandRun> {
        crate::domain::validation::id(project_id)?;
        if key.is_empty() || key.len() > 40 || requested_by.is_empty() || requested_by.len() > 64 { return Err(AppError::InvalidInput); }
        let timeout = timeout_secs.unwrap_or(DEFAULT_TIMEOUT_SECS);
        if !(5..=86_400).contains(&timeout) { return Err(AppError::InvalidInput); }
        let dir: String = tx.query_row("SELECT m.dir_path FROM project_manifests m JOIN projects p ON p.id=m.project_id WHERE m.project_id=?1 AND p.status='ACTIVE'", [project_id], |r| r.get(0))
            .optional()?.ok_or(AppError::NotFound)?;
        let (line, hash) = current_command(&dir, key)?;
        // One open request per command at a time.
        let busy: i64 = tx.query_row("SELECT count(*) FROM project_command_runs WHERE project_id=?1 AND command_key=?2 AND status IN ('PENDING_APPROVAL','APPROVED','RUNNING')", params![project_id, key], |r| r.get(0))?;
        if busy > 0 { return Err(AppError::Conflict); }
        let id = Uuid::new_v4().to_string(); let now = Utc::now().to_rfc3339();
        tx.execute("INSERT INTO project_command_runs(id,project_id,command_key,command_line,dir_path,manifest_hash,requested_by,status,timeout_secs,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,'PENDING_APPROVAL',?8,?9)",
            params![id, project_id, key, line, dir, hash, requested_by, timeout, now])?;
        history::record_change(tx, "PROJECT_UPDATED", Some(project_id), agent_id, &format!("Comando \"{key}\" aguardando aprovação"), &now)?;
        Self::get(tx, &id)
    }

    /// Approve or deny a pending request. Approval is refused if the contract changed since the request.
    pub fn resolve(conn: &mut Connection, id: &str, approve: bool) -> AppResult<CommandRun> {
        let run = Self::get(conn, id)?;
        if run.status != "PENDING_APPROVAL" { return Err(AppError::Conflict); }
        let hash: String = conn.query_row("SELECT manifest_hash FROM project_command_runs WHERE id=?1", [id], |r| r.get(0))?;
        let now = Utc::now().to_rfc3339();
        let status = if !approve { "DENIED" } else {
            match current_command(&run.dir_path, &run.command_key) {
                Ok((line, current)) if line == run.command_line && current == hash => "APPROVED",
                _ => return Err(AppError::SourceChanged),
            }
        };
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if tx.execute("UPDATE project_command_runs SET status=?2,resolved_at=?3 WHERE id=?1 AND status='PENDING_APPROVAL'", params![id, status, now])? != 1 { return Err(AppError::Conflict); }
        history::record_change(&tx, "PROJECT_UPDATED", Some(&run.project_id), None, &format!("Comando \"{}\" {}", run.command_key, if approve { "aprovado" } else { "negado" }), &now)?;
        tx.commit()?;
        Self::get(conn, id)
    }

    fn finish(conn: &mut Connection, id: &str, status: &str, exit: Option<i64>, tail: &str) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute("UPDATE project_command_runs SET status=?2,exit_code=?3,output_tail=?4,finished_at=?5 WHERE id=?1", params![id, status, exit, tail, now])?;
        let (project, key): (String, String) = tx.query_row("SELECT project_id,command_key FROM project_command_runs WHERE id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?)))?;
        let word = match status { "SUCCEEDED" => "concluído", "CANCELLED" => "parado", "TIMED_OUT" => "estourou o tempo", _ => "falhou" };
        history::record_change(&tx, "PROJECT_UPDATED", Some(&project), None, &format!("Comando \"{key}\" {word}"), &now)?;
        tx.commit()?;
        Ok(())
    }
}

/// Keeps the last `TAIL_BYTES` of a process' combined output, cut on a char boundary.
#[derive(Default)]
struct Tail(Vec<u8>);
impl Tail {
    fn push(&mut self, bytes: &[u8]) {
        self.0.extend_from_slice(bytes);
        if self.0.len() > TAIL_BYTES { let cut = self.0.len() - TAIL_BYTES; self.0.drain(..cut); }
    }
    fn text(&self) -> String {
        let s = String::from_utf8_lossy(&self.0).to_string();
        s.chars().filter(|c| *c == '\n' || *c == '\t' || !c.is_control()).collect()
    }
}

/// Runs approved commands on worker threads. One instance per app (managed state); cheap to clone.
#[derive(Clone, Default)]
pub struct ProjectCommandRunner { stops: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>> }

impl ProjectCommandRunner {
    pub fn is_running(&self, id: &str) -> bool { self.stops.lock().map(|m| m.contains_key(id)).unwrap_or(false) }

    /// Ask a running command to stop (the whole process tree is killed). Unknown ids are ignored.
    pub fn stop(&self, id: &str) -> bool {
        self.stops.lock().ok().and_then(|m| m.get(id).cloned()).map(|flag| {flag.store(true, Ordering::SeqCst); true}).unwrap_or(false)
    }

    /// Start an APPROVED run. Returns once the process is spawned (or the run is marked FAILED). `on_change` is
    /// called after every status / output update (the desktop shell emits an event to refresh the UI).
    pub fn start(&self, db: &Db, id: &str, on_change: Arc<dyn Fn(&str) + Send + Sync>) -> AppResult<CommandRun> {
        let run = db.with_conn(|c| ProjectCommandService::get(c, id))?;
        if run.status != "APPROVED" { return Err(AppError::Conflict); }
        let hash: String = db.with_conn(|c| Ok(c.query_row("SELECT manifest_hash FROM project_command_runs WHERE id=?1", [id], |r| r.get(0))?))?;
        // Last check right before spawning: the contract must still say exactly what was approved.
        match current_command(&run.dir_path, &run.command_key) {
            Ok((line, current)) if line == run.command_line && current == hash => {}
            _ => {db.with_conn(|c| ProjectCommandService::finish(c, id, "FAILED", None, "O contrato mudou depois da aprovação; peça de novo."))?; on_change(id); return Err(AppError::SourceChanged);}
        }
        let mut command = shell(&run.command_line);
        command.current_dir(&run.dir_path).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut child = match command.spawn() {
            Ok(child) => child,
            Err(e) => {db.with_conn(|c| ProjectCommandService::finish(c, id, "FAILED", None, &format!("Não foi possível iniciar: {e}")))?; on_change(id); return Err(AppError::Unavailable);}
        };
        let now = Utc::now().to_rfc3339();
        db.with_conn(|c| Ok(c.execute("UPDATE project_command_runs SET status='RUNNING',started_at=?2 WHERE id=?1", params![id, now])?))?;
        let stop = Arc::new(AtomicBool::new(false));
        self.stops.lock().map_err(|_| AppError::Internal)?.insert(id.to_string(), stop.clone());
        let tail = Arc::new(Mutex::new(Tail::default()));
        let pipes: Vec<Box<dyn Read + Send>> = [child.stdout.take().map(|p| Box::new(p) as Box<dyn Read + Send>), child.stderr.take().map(|p| Box::new(p) as Box<dyn Read + Send>)].into_iter().flatten().collect();
        let readers: Vec<_> = pipes.into_iter().map(|mut pipe| {let tail = tail.clone(); std::thread::spawn(move || {
            let mut buf = [0u8; 8192];
            while let Ok(n) = pipe.read(&mut buf) { if n == 0 { break; } if let Ok(mut t) = tail.lock() { t.push(&buf[..n]); } }
        })}).collect();
        let (db2, id2, stops, timeout) = (db.clone(), id.to_string(), self.stops.clone(), Duration::from_secs(run.timeout_secs as u64));
        on_change(id);
        std::thread::spawn(move || {
            let begun = Instant::now(); let mut last_flush = Instant::now();
            let outcome = loop {
                match child.try_wait() {
                    Ok(Some(status)) => break (if status.success() { "SUCCEEDED" } else { "FAILED" }, status.code().map(i64::from)),
                    Ok(None) => {}
                    Err(_) => break ("FAILED", None),
                }
                if stop.load(Ordering::SeqCst) { kill_tree(&mut child); break ("CANCELLED", None); }
                if begun.elapsed() > timeout { kill_tree(&mut child); break ("TIMED_OUT", None); }
                if last_flush.elapsed() > Duration::from_millis(900) {
                    last_flush = Instant::now();
                    let text = tail.lock().map(|t| t.text()).unwrap_or_default();
                    let _ = db2.with_conn(|c| Ok(c.execute("UPDATE project_command_runs SET output_tail=?2 WHERE id=?1", params![id2, text])?));
                    on_change(&id2);
                }
                std::thread::sleep(Duration::from_millis(150));
            };
            for r in readers { let _ = r.join(); }
            let text = tail.lock().map(|t| t.text()).unwrap_or_default();
            let _ = db2.with_conn(|c| ProjectCommandService::finish(c, &id2, outcome.0, outcome.1, &text));
            if let Ok(mut m) = stops.lock() { m.remove(&id2); }
            on_change(&id2);
        });
        db.with_conn(|c| ProjectCommandService::get(c, id))
    }
}

#[cfg(windows)]
pub(crate) fn shell(line: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let mut c = Command::new("cmd");
    c.args(["/D", "/S", "/C"]).raw_arg(format!("\"{line}\"")).creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    c
}
#[cfg(not(windows))]
pub(crate) fn shell(line: &str) -> Command { let mut c = Command::new("sh"); c.args(["-c", line]); c }

/// Kill the command and everything it started (npm → node → …).
pub(crate) fn kill_tree(child: &mut std::process::Child) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("taskkill").args(["/T", "/F", "/PID", &child.id().to_string()]).creation_flags(0x0800_0000).stdout(Stdio::null()).stderr(Stdio::null()).status();
    }
    let _ = child.kill();
    let _ = child.wait();
}
