use crate::domain::project_execution::{RunCursor, RunSummary};
use rusqlite::{params, Connection};
const COLUMNS: &str =
    "id,command_key,requested_by,status,exit_code,created_at,started_at,finished_at";
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<RunSummary> {
    Ok(RunSummary {
        id: r.get(0)?,
        command_key: r.get(1)?,
        requested_by: r.get(2)?,
        status: r.get(3)?,
        exit_code: r.get(4)?,
        created_at: r.get(5)?,
        started_at: r.get(6)?,
        finished_at: r.get(7)?,
    })
}
pub fn open(c: &Connection, project: &str) -> rusqlite::Result<Vec<RunSummary>> {
    let mut stmt=c.prepare(&format!("SELECT {COLUMNS} FROM project_command_runs WHERE project_id=?1 AND status IN ('PENDING_APPROVAL','APPROVED','RUNNING') ORDER BY created_at DESC,id DESC LIMIT 101"))?;
    let result = stmt.query_map([project], row)?.collect();
    result
}
pub fn cursor_exists(c: &Connection, project: &str, cursor: &RunCursor) -> rusqlite::Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM project_command_runs WHERE project_id=?1 AND id=?2 AND created_at=?3 AND status NOT IN ('PENDING_APPROVAL','APPROVED','RUNNING'))",params![project,cursor.id,cursor.created_at],|r|r.get(0))
}
pub const HISTORY_FIRST_SQL:&str="SELECT id,command_key,requested_by,status,exit_code,created_at,started_at,finished_at FROM project_command_runs WHERE project_id=?1 AND status NOT IN ('PENDING_APPROVAL','APPROVED','RUNNING') ORDER BY created_at DESC,id DESC LIMIT 21";
pub const HISTORY_NEXT_SQL:&str="SELECT id,command_key,requested_by,status,exit_code,created_at,started_at,finished_at FROM project_command_runs WHERE project_id=?1 AND status NOT IN ('PENDING_APPROVAL','APPROVED','RUNNING') AND (created_at,id)<(?2,?3) ORDER BY created_at DESC,id DESC LIMIT 21";
pub fn history(
    c: &Connection,
    project: &str,
    cursor: Option<&RunCursor>,
) -> rusqlite::Result<Vec<RunSummary>> {
    let sql = if cursor.is_some() {
        HISTORY_NEXT_SQL
    } else {
        HISTORY_FIRST_SQL
    };
    let mut stmt = c.prepare(&sql)?;
    let result = if let Some(cursor) = cursor {
        stmt.query_map(params![project, cursor.created_at, cursor.id], row)?
            .collect()
    } else {
        stmt.query_map([project], row)?.collect()
    };
    result
}
