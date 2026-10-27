use crate::domain::{AppError, AppResult};
use rusqlite::{params, Connection};
use serde::Serialize;

/// Read-only access to records reserved for a later execution layer.
/// No V1 command creates or executes these records.
#[derive(Debug, Clone, Copy)]
pub enum PassiveKind {
    Conversation,
    Message,
    Artifact,
    Finding,
    Goal,
    Mission,
    Task,
    Usage,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PassiveSummary {
    pub id: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub label: Option<String>,
    pub detail: Option<String>,
    pub recorded_at: String,
}

pub fn list(
    conn: &Connection,
    kind: PassiveKind,
    scope_id: &str,
    limit: i64,
    offset: i64,
) -> AppResult<Vec<PassiveSummary>> {
    if scope_id.is_empty() || !(1..=100).contains(&limit) || !(0..=1_000_000).contains(&offset) {
        return Err(AppError::InvalidInput);
    }
    // Every query and parent key is a fixed variant; only values are parameters.
    let sql = match kind {
        PassiveKind::Conversation => "SELECT id,project_id,agent_id,title,NULL,updated_at FROM conversations WHERE project_id=?1 ORDER BY updated_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Message => "SELECT id,NULL,NULL,role,NULL,created_at FROM messages WHERE conversation_id=?1 ORDER BY created_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Artifact => "SELECT id,project_id,agent_id,name,kind,created_at FROM artifacts WHERE project_id=?1 ORDER BY created_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Finding => "SELECT id,project_id,agent_id,title,status,updated_at FROM findings WHERE project_id=?1 ORDER BY updated_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Goal => "SELECT id,project_id,NULL,title,status,updated_at FROM goals WHERE project_id=?1 ORDER BY updated_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Mission => "SELECT id,project_id,assigned_agent_id,title,status,updated_at FROM missions WHERE project_id=?1 ORDER BY updated_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Task => "SELECT id,NULL,assigned_agent_id,title,status,updated_at FROM tasks WHERE mission_id=?1 ORDER BY updated_at DESC,id DESC LIMIT ?2 OFFSET ?3",
        PassiveKind::Usage => "SELECT id,project_id,agent_id,provider,currency,recorded_at FROM usage_records WHERE project_id=?1 ORDER BY recorded_at DESC,id DESC LIMIT ?2 OFFSET ?3",
    };
    let mut statement = conn.prepare(sql)?;
    let rows = statement
        .query_map(params![scope_id, limit, offset], |row| {
            Ok(PassiveSummary {
                id: row.get(0)?,
                project_id: row.get(1)?,
                agent_id: row.get(2)?,
                label: row.get(3)?,
                detail: row.get(4)?,
                recorded_at: row.get(5)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows)
}
