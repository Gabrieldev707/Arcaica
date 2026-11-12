//! Persistence only. Services own approval, permissions and transaction boundaries.
use crate::domain::project_execution::CommandRun;
use rusqlite::{params, Connection, OptionalExtension};
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<CommandRun> {
    Ok(CommandRun {
        id: r.get(0)?,
        project_id: r.get(1)?,
        command_key: r.get(2)?,
        command_line: r.get(3)?,
        dir_path: r.get(4)?,
        requested_by: r.get(5)?,
        status: r.get(6)?,
        exit_code: r.get(7)?,
        output_tail: r.get(8)?,
        timeout_secs: r.get(9)?,
        created_at: r.get(10)?,
        resolved_at: r.get(11)?,
        started_at: r.get(12)?,
        finished_at: r.get(13)?,
    })
}
const COLS: &str = "id,project_id,command_key,command_line,dir_path,requested_by,status,exit_code,output_tail,timeout_secs,created_at,resolved_at,started_at,finished_at";

pub fn get(c: &Connection, id: &str) -> rusqlite::Result<Option<CommandRun>> {
    c.query_row(
        &format!("SELECT {COLS} FROM project_command_runs WHERE id=?1"),
        [id],
        row,
    )
    .optional()
}
pub fn list(c: &Connection, project: &str, limit: i64) -> rusqlite::Result<Vec<CommandRun>> {
    let mut stmt=c.prepare(&format!("SELECT {COLS} FROM project_command_runs WHERE project_id=?1 ORDER BY created_at DESC,id DESC LIMIT ?2"))?;
    let rows = stmt.query_map(params![project, limit], row)?.collect();
    rows
}
pub fn hash(c: &Connection, id: &str) -> rusqlite::Result<String> {
    c.query_row(
        "SELECT manifest_hash FROM project_command_runs WHERE id=?1",
        [id],
        |r| r.get(0),
    )
}
pub fn active_dir(c: &Connection, project: &str) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT m.dir_path FROM project_manifests m JOIN projects p ON p.id=m.project_id WHERE m.project_id=?1 AND p.status='ACTIVE'",[project],|r|r.get(0)).optional()
}
pub fn is_active(c: &Connection, project: &str, dir: &str) -> rusqlite::Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM projects p JOIN project_manifests m ON m.project_id=p.id WHERE p.id=?1 AND p.status='ACTIVE' AND m.dir_path=?2)",params![project,dir],|r|r.get(0))
}
pub fn open_count(c: &Connection, project: &str, key: &str) -> rusqlite::Result<i64> {
    c.query_row("SELECT count(*) FROM project_command_runs WHERE project_id=?1 AND command_key=?2 AND status IN ('PENDING_APPROVAL','APPROVED','RUNNING')",params![project,key],|r|r.get(0))
}
#[allow(clippy::too_many_arguments)]
pub fn insert_request(
    c: &Connection,
    id: &str,
    project: &str,
    key: &str,
    line: &str,
    dir: &str,
    hash: &str,
    actor: &str,
    timeout: i64,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("INSERT INTO project_command_runs(id,project_id,command_key,command_line,dir_path,manifest_hash,requested_by,status,timeout_secs,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,'PENDING_APPROVAL',?8,?9)",params![id,project,key,line,dir,hash,actor,timeout,now])?;
    Ok(())
}
pub fn resolve(c: &Connection, id: &str, status: &str, now: &str) -> rusqlite::Result<bool> {
    Ok(c.execute("UPDATE project_command_runs SET status=?2,resolved_at=?3 WHERE id=?1 AND status='PENDING_APPROVAL'",params![id,status,now])?==1)
}
pub fn mark_running(c: &Connection, id: &str, now: &str) -> rusqlite::Result<bool> {
    Ok(c.execute("UPDATE project_command_runs SET status='RUNNING',started_at=?2 WHERE id=?1 AND status='APPROVED'",params![id,now])?==1)
}
pub fn write_output(c: &Connection, id: &str, text: &str) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE project_command_runs SET output_tail=?2 WHERE id=?1 AND status='RUNNING'",
        params![id, text],
    )?;
    Ok(())
}
pub fn finish(
    c: &Connection,
    id: &str,
    status: &str,
    exit: Option<i64>,
    tail: &str,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("UPDATE project_command_runs SET status=?2,exit_code=?3,output_tail=?4,finished_at=?5 WHERE id=?1",params![id,status,exit,tail,now])?;
    Ok(())
}
