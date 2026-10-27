use rusqlite::OptionalExtension;
use rusqlite::{params, Transaction};
use serde::Serialize;
use uuid::Uuid;
pub fn event_matches_scope(
    conn: &rusqlite::Connection,
    id: &str,
    project_id: Option<&str>,
    agent_id: Option<&str>,
) -> rusqlite::Result<bool> {
    let row: Option<(Option<String>, Option<String>)> = conn
        .query_row(
            "SELECT project_id,agent_id FROM events WHERE id=?1",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    Ok(row.is_some_and(|(p, a)| {
        project_id.is_none_or(|v| p.as_deref() == Some(v))
            && agent_id.is_none_or(|v| a.as_deref() == Some(v))
    }))
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivitySummary {
    pub id: String,
    pub kind: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub title: String,
    pub severity: String,
    pub created_at: String,
}

pub fn get_activity(
    conn: &rusqlite::Connection,
    id: &str,
) -> rusqlite::Result<Option<ActivitySummary>> {
    conn.query_row(
        "SELECT id,kind,project_id,agent_id,title,severity,created_at FROM activities WHERE id=?1",
        [id],
        |r| {
            Ok(ActivitySummary {
                id: r.get(0)?,
                kind: r.get(1)?,
                project_id: r.get(2)?,
                agent_id: r.get(3)?,
                title: r.get(4)?,
                severity: r.get(5)?,
                created_at: r.get(6)?,
            })
        },
    )
    .optional()
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EventSummary {
    pub id: String,
    pub kind: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub occurred_at: String,
}

pub fn list_events(
    conn: &rusqlite::Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<EventSummary>> {
    let mut stmt=conn.prepare("SELECT id,type,project_id,agent_id,occurred_at FROM events ORDER BY occurred_at DESC,id DESC LIMIT ?1 OFFSET ?2")?;
    let rows = stmt
        .query_map(params![limit, offset], |r| {
            Ok(EventSummary {
                id: r.get(0)?,
                kind: r.get(1)?,
                project_id: r.get(2)?,
                agent_id: r.get(3)?,
                occurred_at: r.get(4)?,
            })
        })?
        .collect();
    rows
}

pub fn record_change(
    tx: &Transaction<'_>,
    kind: &str,
    project_id: Option<&str>,
    agent_id: Option<&str>,
    title: &str,
    now: &str,
) -> rusqlite::Result<String> {
    record_change_payload(tx,kind,project_id,agent_id,title,now,&serde_json::json!({}))
}
pub fn record_change_payload(tx:&Transaction<'_>,kind:&str,project_id:Option<&str>,agent_id:Option<&str>,title:&str,now:&str,payload:&serde_json::Value)->rusqlite::Result<String>{
    let event_id = Uuid::new_v4().to_string();
    tx.execute("INSERT INTO events(id,type,occurred_at,project_id,agent_id,payload_json) VALUES (?1,?2,?3,?4,?5,?6)",
        params![event_id,kind,now,project_id,agent_id,payload.to_string()])?;
    tx.execute("INSERT INTO activities(id,event_id,kind,project_id,agent_id,title,summary,severity,created_at) VALUES (?1,?2,?3,?4,?5,?6,'','INFO',?7)",
        params![Uuid::new_v4().to_string(),event_id,kind,project_id,agent_id,title,now])?;
    Ok(event_id)
}

pub fn list_activities(
    conn: &rusqlite::Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<ActivitySummary>> {
    let mut stmt=conn.prepare("SELECT id,kind,project_id,agent_id,title,severity,created_at FROM activities ORDER BY created_at DESC,id DESC LIMIT ?1 OFFSET ?2")?;
    let rows = stmt
        .query_map(params![limit, offset], |r| {
            Ok(ActivitySummary {
                id: r.get(0)?,
                kind: r.get(1)?,
                project_id: r.get(2)?,
                agent_id: r.get(3)?,
                title: r.get(4)?,
                severity: r.get(5)?,
                created_at: r.get(6)?,
            })
        })?
        .collect();
    rows
}

pub fn latest_event(
    conn: &rusqlite::Connection,
    project_id: Option<&str>,
    agent_id: Option<&str>,
) -> rusqlite::Result<Option<(String, String)>> {
    use rusqlite::OptionalExtension;
    conn.query_row("SELECT id,occurred_at FROM events WHERE (?1 IS NOT NULL AND project_id=?1) OR (?2 IS NOT NULL AND agent_id=?2) ORDER BY occurred_at DESC,id DESC LIMIT 1",params![project_id,agent_id],|r|Ok((r.get(0)?,r.get(1)?))).optional()
}

pub fn event_cursor(conn: &rusqlite::Connection) -> rusqlite::Result<i64> {
    conn.query_row("SELECT COALESCE(MAX(rowid), 0) FROM events", [], |r| {
        r.get(0)
    })
}

pub fn latest_event_after(
    conn: &rusqlite::Connection,
    cursor: i64,
    project_id: Option<&str>,
    agent_id: Option<&str>,
) -> rusqlite::Result<Option<(String, String)>> {
    use rusqlite::OptionalExtension;
    conn.query_row(
        "SELECT id,occurred_at FROM events WHERE rowid>?1 AND ((?2 IS NULL AND ?3 IS NULL) OR (?2 IS NOT NULL AND project_id=?2) OR (?3 IS NOT NULL AND agent_id=?3)) ORDER BY rowid DESC LIMIT 1",
        params![cursor, project_id, agent_id],
        |r| Ok((r.get(0)?, r.get(1)?)),
    ).optional()
}
