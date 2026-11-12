use rusqlite::{params, Connection, OptionalExtension, Transaction};

#[derive(Debug)]
pub struct ConnectionCredentialRecord {
    pub key: String,
    pub status: String,
    pub secret_ref: Option<String>,
    pub updated_at:String,
}

pub fn get(conn: &Connection, id: &str) -> rusqlite::Result<Option<ConnectionCredentialRecord>> {
    conn.query_row(
        "SELECT key,status,secret_ref,updated_at FROM connectors WHERE id=?1 AND project_id IS NULL",
        [id],
        |r| {
            Ok(ConnectionCredentialRecord {
                key: r.get(0)?,
                status: r.get(1)?,
                secret_ref: r.get(2)?,
                updated_at:r.get(3)?,
            })
        },
    )
    .optional()
}

pub fn calendar_sync_token(conn:&Connection,connection_id:&str)->rusqlite::Result<Option<String>> {
    conn.query_row("SELECT sync_token FROM calendar_sync_cursors WHERE connection_id=?1 AND calendar_id='primary'",[connection_id],|r|r.get::<_,Option<String>>(0)).optional().map(Option::flatten)
}

pub fn apply_calendar_changes(tx:&Transaction<'_>,connection_id:&str,changes:&[crate::services::google_calendar::CalendarChange],full:bool,now:&str)->rusqlite::Result<()> {
    use crate::services::google_calendar::CalendarChange;
    if full {
        tx.execute("UPDATE external_calendar_events SET status='CANCELLED',updated_at=?2 WHERE connection_id=?1 AND calendar_id='primary' AND status!='CANCELLED'",params![connection_id,now])?;
    }
    for change in changes {
        match change {
            CalendarChange::Upsert{external_id,etag,title,starts_at,ends_at,all_day} => {
                tx.execute("INSERT INTO external_calendar_events(id,connection_id,calendar_id,external_id,etag,title,starts_at,ends_at,all_day,status,created_at,updated_at,last_seen_at) VALUES (?1,?2,'primary',?3,?4,?5,?6,?7,?8,'CONFIRMED',?9,?9,?9) ON CONFLICT(connection_id,calendar_id,external_id) DO UPDATE SET etag=excluded.etag,title=excluded.title,starts_at=excluded.starts_at,ends_at=excluded.ends_at,all_day=excluded.all_day,status='CONFIRMED',updated_at=excluded.updated_at,last_seen_at=excluded.last_seen_at",params![uuid::Uuid::new_v4().to_string(),connection_id,external_id,etag,title,starts_at,ends_at,i64::from(*all_day),now])?;
            }
            CalendarChange::Cancelled{external_id} => {
                tx.execute("UPDATE external_calendar_events SET status='CANCELLED',updated_at=?3 WHERE connection_id=?1 AND calendar_id='primary' AND external_id=?2",params![connection_id,external_id,now])?;
            }
        }
    }
    Ok(())
}

pub fn set_calendar_sync_token(tx:&Transaction<'_>,connection_id:&str,token:&str,now:&str)->rusqlite::Result<()> {
    tx.execute("INSERT INTO calendar_sync_cursors(connection_id,calendar_id,sync_token,last_synced_at) VALUES (?1,'primary',?2,?3) ON CONFLICT(connection_id,calendar_id) DO UPDATE SET sync_token=excluded.sync_token,last_synced_at=excluded.last_synced_at",params![connection_id,token,now])?;
    Ok(())
}

pub fn upsert_staged(
    tx: &Transaction<'_>,
    id: &str,
    key: &str,
    name: &str,
    reference: &str,
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "INSERT INTO connectors(id,key,name,kind,status,project_id,secret_ref,config_json,created_at,updated_at) VALUES (?1,?2,?3,'API','DISCONNECTED',NULL,?4,NULL,?5,?5) ON CONFLICT(id) DO UPDATE SET secret_ref=excluded.secret_ref,status='DISCONNECTED',updated_at=excluded.updated_at WHERE connectors.key=excluded.key AND connectors.project_id IS NULL",
        params![id,key,name,reference,now],
    )?;
    Ok(())
}

pub fn mark_disconnected(tx: &Transaction<'_>, id: &str, now: &str) -> rusqlite::Result<()> {
    tx.execute("UPDATE external_calendar_events SET status='CANCELLED',updated_at=?2 WHERE connection_id=?1 AND status='CONFIRMED'",params![id,now])?;
    tx.execute("UPDATE external_drive_files SET status='DELETED',updated_at=?2 WHERE connection_id=?1 AND status='ACTIVE'",params![id,now])?;
    tx.execute("UPDATE external_mail_messages SET status='DELETED',updated_at=?2 WHERE connection_id=?1 AND status='ACTIVE'",params![id,now])?;
    tx.execute("DELETE FROM calendar_sync_cursors WHERE connection_id=?1",[id])?;
    tx.execute(
        "UPDATE connectors SET secret_ref=NULL,status='DISCONNECTED',updated_at=?2 WHERE id=?1",
        params![id, now],
    )?;
    tx.execute("UPDATE connection_accounts SET granted_scopes_json='[]',token_expires_at=NULL,updated_at=?2 WHERE connection_id=?1",params![id,now])?;
    Ok(())
}

pub fn google_calendar_ids(conn:&Connection)->rusqlite::Result<Vec<String>> {
    let mut stmt=conn.prepare("SELECT id FROM connectors WHERE key='google-calendar' AND project_id IS NULL ORDER BY created_at,id LIMIT 2")?;
    let ids=stmt.query_map([],|row|row.get(0))?.collect();
    ids
}

pub fn granted_scopes_json(conn:&Connection,id:&str)->rusqlite::Result<Option<String>> {
    conn.query_row("SELECT granted_scopes_json FROM connection_accounts WHERE connection_id=?1",[id],|row|row.get(0)).optional()
}

pub fn begin_google_auth(tx:&Transaction<'_>,id:&str,now:&str)->rusqlite::Result<()> {
    tx.execute("INSERT INTO connectors(id,key,name,kind,status,created_at,updated_at) VALUES (?1,'google-calendar','Google Calendar','API','CONNECTING',?2,?2) ON CONFLICT(id) DO UPDATE SET status='CONNECTING',updated_at=excluded.updated_at WHERE key='google-calendar' AND project_id IS NULL",params![id,now])?;
    Ok(())
}

pub fn complete_google_auth(tx:&Transaction<'_>,id:&str,scopes_json:&str,expires_at:Option<&str>,now:&str)->rusqlite::Result<()> {
    tx.execute("INSERT INTO connection_accounts(connection_id,provider,granted_scopes_json,token_expires_at,created_at,updated_at) VALUES (?1,'GOOGLE',?2,?3,?4,?4) ON CONFLICT(connection_id) DO UPDATE SET granted_scopes_json=excluded.granted_scopes_json,token_expires_at=excluded.token_expires_at,updated_at=excluded.updated_at",params![id,scopes_json,expires_at,now])?;
    tx.execute("UPDATE connectors SET status='CONNECTED',updated_at=?2 WHERE id=?1",params![id,now])?;
    Ok(())
}

pub fn google_auth_error(tx:&Transaction<'_>,id:&str,now:&str)->rusqlite::Result<()> {
    tx.execute("UPDATE connectors SET status='ERROR',updated_at=?2 WHERE id=?1",params![id,now])?;
    Ok(())
}

pub fn google_auth_degraded(tx:&Transaction<'_>,id:&str,now:&str)->rusqlite::Result<()> {
    tx.execute("UPDATE connectors SET status='DEGRADED',updated_at=?2 WHERE id=?1",params![id,now])?;
    Ok(())
}
