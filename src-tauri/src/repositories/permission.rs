use crate::domain::permission::ApprovalRequest;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;

pub fn cancel_agent_operations(
    conn: &Connection,
    agent_id: &str,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute("UPDATE agent_intents SET status='CANCELLED',updated_at=?2,completed_at=?2 WHERE agent_id=?1 AND status IN ('RECEIVED','PROCESSING','WAITING_PERMISSION')",params![agent_id,now])?;
    conn.execute("UPDATE approval_requests SET status='CANCELLED',resolved_at=?2 WHERE agent_id=?1 AND status IN ('PENDING','APPROVED') AND consumed_at IS NULL",params![agent_id,now])?;
    Ok(())
}

pub fn cancel_project_operations(
    conn: &Connection,
    project_id: &str,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute("UPDATE agent_intents SET status='CANCELLED',updated_at=?2,completed_at=?2 WHERE project_id=?1 AND status IN ('RECEIVED','PROCESSING','WAITING_PERMISSION')",params![project_id,now])?;
    conn.execute("UPDATE approval_requests SET status='CANCELLED',resolved_at=?2 WHERE project_id=?1 AND status IN ('PENDING','APPROVED') AND consumed_at IS NULL",params![project_id,now])?;
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionRuleRecord {
    pub id: String,
    pub agent_id: Option<String>,
    pub project_id: Option<String>,
    pub capability_key: String,
    pub scope_key: String,
    pub decision: String,
    pub source: String,
}

pub struct AgentPolicySubject {
    pub status: String,
    pub project_id: Option<String>,
}

pub fn agent_subject(conn: &Connection, id: &str) -> rusqlite::Result<Option<AgentPolicySubject>> {
    conn.query_row(
        "SELECT status,project_id FROM agents WHERE id=?1",
        [id],
        |r| {
            Ok(AgentPolicySubject {
                status: r.get(0)?,
                project_id: r.get(1)?,
            })
        },
    )
    .optional()
}

pub fn capability_enabled(conn: &Connection, key: &str) -> rusqlite::Result<bool> {
    Ok(conn
        .query_row(
            "SELECT enabled FROM capabilities WHERE key=?1",
            [key],
            |r| r.get::<_, i64>(0),
        )
        .optional()?
        == Some(1))
}

pub fn capability_exists(conn: &Connection, key: &str) -> rusqlite::Result<bool> {
    Ok(conn
        .query_row("SELECT 1 FROM capabilities WHERE key=?1", [key], |_| Ok(()))
        .optional()?
        .is_some())
}

pub fn agent_decision(
    conn: &Connection,
    agent_id: &str,
    capability: &str,
    scope: &str,
) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT decision FROM permission_rules WHERE agent_id=?1 AND capability_key=?2 AND scope_key=?3",params![agent_id,capability,scope],|r|r.get(0)).optional()
}

pub fn project_decision(
    conn: &Connection,
    project_id: &str,
    capability: &str,
    scope: &str,
) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT decision FROM permission_rules WHERE project_id=?1 AND capability_key=?2 AND scope_key=?3",params![project_id,capability,scope],|r|r.get(0)).optional()
}

pub fn rule_id(
    conn: &Connection,
    agent_id: Option<&str>,
    project_id: Option<&str>,
    capability: &str,
    scope: &str,
) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT id FROM permission_rules WHERE capability_key=?3 AND scope_key=?4 AND ((?1 IS NOT NULL AND agent_id=?1) OR (?2 IS NOT NULL AND project_id=?2))",params![agent_id,project_id,capability,scope],|r|r.get(0)).optional()
}

pub fn update_rule(conn: &Connection, id: &str, decision: &str, now: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE permission_rules SET decision=?1,updated_at=?2 WHERE id=?3",
        params![decision, now, id],
    )?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub fn insert_rule(
    conn: &Connection,
    id: &str,
    agent_id: Option<&str>,
    project_id: Option<&str>,
    capability: &str,
    scope: &str,
    decision: &str,
    source: &str,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO permission_rules(id,agent_id,project_id,capability_key,scope_key,decision,source,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8)",params![id,agent_id,project_id,capability,scope,decision,source,now])?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub fn insert_intent(
    conn: &Connection,
    id: &str,
    agent_id: &str,
    project_id: Option<&str>,
    capability: &str,
    scope: &str,
    token: &str,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO agent_intents(id,agent_id,project_id,capability_key,scope_key,context_token,status,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,'RECEIVED',?7,?7)",params![id,agent_id,project_id,capability,scope,token,now])?;
    Ok(())
}

pub fn set_intent_waiting(conn: &Connection, id: &str, now: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE agent_intents SET status='WAITING_PERMISSION',updated_at=?1 WHERE id=?2",
        params![now, id],
    )?;
    Ok(())
}

pub fn finish_intent(conn: &Connection, id: &str, status: &str, now: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE agent_intents SET status=?1,updated_at=?2,completed_at=?2 WHERE id=?3",
        params![status, now, id],
    )?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub fn insert_approval(
    conn: &Connection,
    id: &str,
    agent_id: &str,
    project_id: Option<&str>,
    capability: &str,
    scope: &str,
    operation_id: &str,
    token: &str,
    now: &str,
    expires_at: &str,
) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO approval_requests(id,agent_id,project_id,capability_key,scope_key,operation_id,context_token,description,payload_summary,status,created_at,expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7,'Autorizar leitura local de memória','{}','PENDING',?8,?9)",params![id,agent_id,project_id,capability,scope,operation_id,token,now,expires_at])?;
    Ok(())
}

pub struct ApprovalForResolve {
    pub operation_id: String,
    pub context_token: String,
    pub agent_id: String,
    pub project_id: Option<String>,
    pub capability: String,
    pub scope: String,
    pub status: String,
    pub expires_at: String,
}

pub fn approval_for_resolve(
    conn: &Connection,
    id: &str,
) -> rusqlite::Result<Option<ApprovalForResolve>> {
    conn.query_row("SELECT operation_id,context_token,agent_id,project_id,capability_key,scope_key,status,expires_at FROM approval_requests WHERE id=?1",[id],|r|Ok(ApprovalForResolve{operation_id:r.get(0)?,context_token:r.get(1)?,agent_id:r.get(2)?,project_id:r.get(3)?,capability:r.get(4)?,scope:r.get(5)?,status:r.get(6)?,expires_at:r.get(7)?})).optional()
}

pub fn resolve_approval(
    conn: &Connection,
    id: &str,
    approve: bool,
    now: &str,
) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE approval_requests SET status=?1,resolved_at=?2 WHERE id=?3 AND status='PENDING'",
        params![if approve { "APPROVED" } else { "DENIED" }, now, id],
    )
}

pub fn intent_status(conn: &Connection, id: &str) -> rusqlite::Result<String> {
    conn.query_row("SELECT status FROM agent_intents WHERE id=?1", [id], |r| {
        r.get(0)
    })
}

pub fn approved_unconsumed(
    conn: &Connection,
    operation_id: &str,
    token: &str,
    now: &str,
) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT id FROM approval_requests WHERE operation_id=?1 AND context_token=?2 AND status='APPROVED' AND consumed_at IS NULL AND expires_at>?3",params![operation_id,token,now],|r|r.get(0)).optional()
}

pub fn consume_approval(conn: &Connection, id: &str, now: &str) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE approval_requests SET consumed_at=?1 WHERE id=?2 AND consumed_at IS NULL",
        params![now, id],
    )
}

pub struct IntentIdentity {
    pub agent_id: String,
    pub project_id: Option<String>,
    pub capability: String,
    pub scope: String,
    pub token: String,
}

pub fn intent_identity(conn: &Connection, id: &str) -> rusqlite::Result<Option<IntentIdentity>> {
    conn.query_row("SELECT agent_id,project_id,capability_key,scope_key,context_token FROM agent_intents WHERE id=?1",[id],|r|Ok(IntentIdentity{agent_id:r.get(0)?,project_id:r.get(1)?,capability:r.get(2)?,scope:r.get(3)?,token:r.get(4)?})).optional()
}

pub fn list_rules(
    conn: &Connection,
    agent_id: Option<&str>,
    project_id: Option<&str>,
) -> rusqlite::Result<Vec<PermissionRuleRecord>> {
    let mut stmt=conn.prepare("SELECT id,agent_id,project_id,capability_key,scope_key,decision,source FROM permission_rules WHERE (?1 IS NOT NULL AND agent_id=?1) OR (?2 IS NOT NULL AND project_id=?2) ORDER BY capability_key,scope_key,source LIMIT 100")?;
    let rows = stmt
        .query_map(rusqlite::params![agent_id, project_id], |r| {
            Ok(PermissionRuleRecord {
                id: r.get(0)?,
                agent_id: r.get(1)?,
                project_id: r.get(2)?,
                capability_key: r.get(3)?,
                scope_key: r.get(4)?,
                decision: r.get(5)?,
                source: r.get(6)?,
            })
        })?
        .collect();
    rows
}

pub fn list_approvals(conn: &Connection, agent_id: &str) -> rusqlite::Result<Vec<ApprovalRequest>> {
    let mut stmt=conn.prepare("SELECT id,operation_id,context_token,status,expires_at FROM approval_requests WHERE agent_id=?1 AND status='PENDING' ORDER BY created_at DESC LIMIT 100")?;
    let rows = stmt
        .query_map([agent_id], |r| {
            Ok(ApprovalRequest {
                id: r.get(0)?,
                operation_id: r.get(1)?,
                context_token: r.get(2)?,
                status: r.get(3)?,
                expires_at: r.get(4)?,
            })
        })?
        .collect();
    rows
}

pub fn approval_for_operation(
    conn: &Connection,
    operation_id: &str,
) -> rusqlite::Result<Option<ApprovalRequest>> {
    conn.query_row("SELECT id,operation_id,context_token,status,expires_at FROM approval_requests WHERE operation_id=?1 ORDER BY created_at DESC LIMIT 1",[operation_id],|r|Ok(ApprovalRequest{id:r.get(0)?,operation_id:r.get(1)?,context_token:r.get(2)?,status:r.get(3)?,expires_at:r.get(4)?})).optional()
}
