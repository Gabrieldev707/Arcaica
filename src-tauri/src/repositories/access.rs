use crate::domain::access::{SourceGrant, SourceOperation, Subject};
use rusqlite::{params, Connection, OptionalExtension};
pub fn subjects(c: &Connection) -> rusqlite::Result<Vec<Subject>> {
    let mut s = c.prepare("SELECT id FROM access_subjects ORDER BY kind,id LIMIT 200")?;
    let ids = s
        .query_map([], |r| r.get::<_, String>(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    ids.iter()
        .map(|id| subject(c, id)?.ok_or(rusqlite::Error::QueryReturnedNoRows))
        .collect()
}
pub fn subject(c: &Connection, id: &str) -> rusqlite::Result<Option<Subject>> {
    c.query_row(
        "SELECT id,kind,agent_id,enabled,revision FROM access_subjects WHERE id=?1",
        [id],
        |r| {
            Ok(Subject {
                id: r.get(0)?,
                kind: r.get(1)?,
                agent_id: r.get(2)?,
                enabled: r.get(3)?,
                revision: r.get(4)?,
            })
        },
    )
    .optional()
}
pub fn for_agent(c: &Connection, id: &str) -> rusqlite::Result<Option<String>> {
    c.query_row(
        "SELECT id FROM access_subjects WHERE agent_id=?1",
        [id],
        |r| r.get(0),
    )
    .optional()
}
pub fn insert_agent(c: &Connection, id: &str, agent: &str, now: &str) -> rusqlite::Result<()> {
    c.execute("INSERT INTO access_subjects(id,kind,subject_key,agent_id,created_at,updated_at) VALUES (?1,'AGENT',?2,?2,?3,?3)",params![id,agent,now])?;
    Ok(())
}
pub fn decision(
    c: &Connection,
    subject: &str,
    cap: &str,
    scope: &str,
) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT decision FROM subject_rules WHERE subject_id=?1 AND capability_key=?2 AND scope_key=?3",params![subject,cap,scope],|r|r.get(0)).optional()
}
pub fn set_rule(
    c: &Connection,
    subject: &str,
    cap: &str,
    scope: &str,
    decision: &str,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("INSERT INTO subject_rules(id,subject_id,capability_key,scope_key,decision,revision) VALUES (?1,?2,?3,?4,?5,1) ON CONFLICT(subject_id,capability_key,scope_key) DO UPDATE SET decision=excluded.decision,revision=subject_rules.revision+1",params![uuid::Uuid::new_v4().to_string(),subject,cap,scope,decision])?;
    c.execute(
        "UPDATE access_subjects SET revision=revision+1,updated_at=?2 WHERE id=?1",
        params![subject, now],
    )?;
    invalidate(c, Some(subject), now)
}
pub fn invalidate(c: &Connection, subject: Option<&str>, now: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE subject_operations SET status='CANCELLED',updated_at=?2 WHERE (?1 IS NULL OR subject_id=?1) AND status IN ('RECEIVED','WAITING_PERMISSION','AUTHORIZED','DISPATCHING')",params![subject,now])?;
    c.execute("UPDATE subject_approvals SET status='CANCELLED',resolved_at=?2 WHERE consumed_at IS NULL AND status IN ('PENDING','APPROVED') AND operation_id IN (SELECT id FROM subject_operations WHERE (?1 IS NULL OR subject_id=?1) AND status='CANCELLED')",params![subject,now])?;
    Ok(())
}
/// Removing one association must not invalidate a subject's operations in other Projects.
pub fn detach_project_source(c:&Connection,source:&str,project:&str,now:&str)->rusqlite::Result<()>{
 let scope=crate::domain::access::scope(source,Some(project));
 c.execute("DELETE FROM subject_rules WHERE scope_key=?1",[scope])?;
 c.execute("UPDATE subject_operations SET status='CANCELLED',updated_at=?3 WHERE project_id=?1 AND json_extract(target_ref,'$[0]')=?2 AND status IN ('RECEIVED','WAITING_PERMISSION','AUTHORIZED','DISPATCHING')",params![project,source,now])?;
 c.execute("UPDATE subject_approvals SET status='CANCELLED',resolved_at=?3 WHERE consumed_at IS NULL AND status IN ('PENDING','APPROVED') AND operation_id IN (SELECT id FROM subject_operations WHERE project_id=?1 AND json_extract(target_ref,'$[0]')=?2 AND status='CANCELLED')",params![project,source,now])?;
 Ok(())
}
pub fn grants(
    c: &Connection,
    subject: &str,
    source: &str,
    project: Option<&str>,
) -> rusqlite::Result<Vec<SourceGrant>> {
    let scope = crate::domain::access::scope(source, project);
    let mut stmt=c.prepare("SELECT capability_key,decision,revision FROM subject_rules WHERE subject_id=?1 AND scope_key=?2 ORDER BY capability_key")?;
    let rows = stmt
        .query_map(params![subject, scope], |r| {
            Ok(SourceGrant {
                subject_id: subject.into(),
                source_id: source.into(),
                project_id: project.map(str::to_string),
                capability: r.get(0)?,
                decision: r.get(1)?,
                revision: r.get(2)?,
            })
        })?
        .collect();
    rows
}
pub fn insert_operation(
    c: &Connection,
    o: &SourceOperation,
    key: &str,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("INSERT INTO subject_operations(id,subject_id,project_id,capability_key,target_ref,context_hash,grant_revision,idempotency_key,status,created_at,updated_at,expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?10,?11)",params![o.id,o.subject_id,o.project_id,o.capability,o.target_ref,o.context_hash,o.grant_revision,key,o.status,now,o.expires_at])?;
    Ok(())
}
pub fn operation(c: &Connection, id: &str) -> rusqlite::Result<Option<SourceOperation>> {
    c.query_row("SELECT id,subject_id,project_id,capability_key,target_ref,context_hash,grant_revision,status,expires_at FROM subject_operations WHERE id=?1",[id],|r|Ok(SourceOperation{id:r.get(0)?,subject_id:r.get(1)?,project_id:r.get(2)?,capability:r.get(3)?,target_ref:r.get(4)?,context_hash:r.get(5)?,grant_revision:r.get(6)?,status:r.get(7)?,expires_at:r.get(8)?})).optional()
}
pub fn insert_approval(c: &Connection, o: &SourceOperation) -> rusqlite::Result<()> {
    c.execute("INSERT INTO subject_approvals(id,operation_id,context_token,status,expires_at) VALUES (?1,?2,?3,'PENDING',?4)",params![uuid::Uuid::new_v4().to_string(),o.id,o.context_hash,o.expires_at])?;
    Ok(())
}
pub fn resolve(
    c: &Connection,
    id: &str,
    token: &str,
    allow: bool,
    now: &str,
) -> rusqlite::Result<bool> {
    Ok(c.execute("UPDATE subject_approvals SET status=?3,resolved_at=?4 WHERE operation_id=?1 AND context_token=?2 AND status='PENDING' AND consumed_at IS NULL AND expires_at>?4",params![id,token,if allow{"APPROVED"}else{"DENIED"},now])?==1)
}
pub fn consume(c: &Connection, id: &str, token: &str, now: &str) -> rusqlite::Result<bool> {
    Ok(c.execute("UPDATE subject_approvals SET consumed_at=?3 WHERE operation_id=?1 AND context_token=?2 AND status='APPROVED' AND consumed_at IS NULL AND expires_at>?3",params![id,token,now])?==1)
}
pub fn approved(c: &Connection, id: &str, token: &str, now: &str) -> rusqlite::Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM subject_approvals WHERE operation_id=?1 AND context_token=?2 AND status='APPROVED' AND consumed_at IS NULL AND expires_at>?3)",params![id,token,now],|r|r.get(0))
}
pub fn operation_state(c: &Connection, id: &str, state: &str, now: &str) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE subject_operations SET status=?2,updated_at=?3 WHERE id=?1",
        params![id, state, now],
    )?;
    Ok(())
}
