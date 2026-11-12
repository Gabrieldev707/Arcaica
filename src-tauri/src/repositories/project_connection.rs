use rusqlite::{Connection, OptionalExtension};

pub struct ContractRow {
    pub dir_path: String,
    pub manifest_json: String,
    pub health_status: String,
    pub health_checked_at: Option<String>,
}

pub fn contract(c: &Connection, project_id: &str) -> rusqlite::Result<Option<ContractRow>> {
    c.query_row(
        "SELECT dir_path,manifest_json,health_status,health_checked_at FROM project_manifests WHERE project_id=?1",
        [project_id],
        |r| Ok(ContractRow {dir_path:r.get(0)?,manifest_json:r.get(1)?,health_status:r.get(2)?,health_checked_at:r.get(3)?}),
    ).optional()
}

/// Counts the whole queue, independently of the paginated command history.
pub fn command_counts(c: &Connection, project_id: &str) -> rusqlite::Result<(i64, i64)> {
    c.query_row(
        "SELECT COALESCE(SUM(status='PENDING_APPROVAL'),0),COALESCE(SUM(status IN ('APPROVED','RUNNING')),0) FROM project_command_runs WHERE project_id=?1 AND status IN ('PENDING_APPROVAL','APPROVED','RUNNING')",
        [project_id], |r| Ok((r.get(0)?,r.get(1)?)),
    )
}
