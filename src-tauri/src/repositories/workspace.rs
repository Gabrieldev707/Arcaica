use crate::domain::workspace::WorkspaceSource;
use rusqlite::{params, Connection, OptionalExtension};
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<WorkspaceSource> {
    let json: String = r.get(8)?;
    Ok(WorkspaceSource {
        id: r.get(0)?,
        display_name: r.get(1)?,
        canonical_path: r.get(2)?,
        platform: r.get(3)?,
        volume: r.get(4)?,
        file_identity: r.get(5)?,
        status: r.get(6)?,
        policy_revision: r.get(7)?,
        exclusions: serde_json::from_str(&json).map_err(|_| rusqlite::Error::InvalidQuery)?,
        project_ids: vec![],
        created_at: r.get(9)?,
        updated_at: r.get(10)?,
    })
}
const COLUMNS:&str="id,display_name,canonical_path,platform,volume,file_identity,status,policy_revision,exclusion_policy_json,created_at,updated_at";
pub fn projects(c: &Connection, id: &str) -> rusqlite::Result<Vec<String>> {
    let mut stmt =
        c.prepare("SELECT project_id FROM project_sources WHERE source_id=?1 ORDER BY project_id")?;
    let rows = stmt.query_map([id], |r| r.get(0))?.collect();
    rows
}
pub fn get(c: &Connection, id: &str) -> rusqlite::Result<Option<WorkspaceSource>> {
    let mut source = c
        .query_row(
            &format!("SELECT {COLUMNS} FROM workspace_sources WHERE id=?1"),
            [id],
            row,
        )
        .optional()?;
    if let Some(s) = source.as_mut() {
        s.project_ids = projects(c, id)?;
    }
    Ok(source)
}
pub fn list(c: &Connection) -> rusqlite::Result<Vec<WorkspaceSource>> {
    let mut stmt = c.prepare(&format!(
        "SELECT {COLUMNS} FROM workspace_sources ORDER BY display_name,id LIMIT 200"
    ))?;
    let mut rows = stmt
        .query_map([], row)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    for s in &mut rows {
        s.project_ids = projects(c, &s.id)?;
    }
    Ok(rows)
}
pub fn count(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT count(*) FROM workspace_sources", [], |r| r.get(0))
}
pub fn at_path(c:&Connection,path:&str)->rusqlite::Result<Option<WorkspaceSource>>{
 let id:Option<String>=c.query_row("SELECT id FROM workspace_sources WHERE canonical_path=?1 COLLATE NOCASE",[path],|r|r.get(0)).optional()?;
 match id{Some(id)=>get(c,&id),None=>Ok(None)}
}
pub fn bind_project(c:&Connection,source:&str,project:&str,now:&str)->rusqlite::Result<()>{
 c.execute("INSERT OR IGNORE INTO project_sources(project_id,source_id,created_at) VALUES(?1,?2,?3)",params![project,source,now])?;c.execute("UPDATE workspace_sources SET updated_at=?2 WHERE id=?1",params![source,now])?;Ok(())
}
pub fn unbind_project(c:&Connection,source:&str,project:&str,now:&str)->rusqlite::Result<bool>{
 let changed=c.execute("DELETE FROM project_sources WHERE source_id=?1 AND project_id=?2",params![source,project])?==1;
 if changed{c.execute("UPDATE workspace_sources SET updated_at=?2 WHERE id=?1",params![source,now])?;}
 Ok(changed)
}
pub fn insert(c: &Connection, s: &WorkspaceSource) -> rusqlite::Result<()> {
    let json = serde_json::to_string(&s.exclusions).map_err(|_| rusqlite::Error::InvalidQuery)?;
    c.execute("INSERT INTO workspace_sources(id,display_name,canonical_path,platform,volume,file_identity,status,policy_revision,exclusion_policy_json,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",params![s.id,s.display_name,s.canonical_path,s.platform,s.volume,s.file_identity,s.status,s.policy_revision,json,s.created_at,s.updated_at])?;
    for p in &s.project_ids {
        c.execute(
            "INSERT INTO project_sources(project_id,source_id,created_at) VALUES (?1,?2,?3)",
            params![p, s.id, s.created_at],
        )?;
    }
    Ok(())
}
pub fn disable(c: &Connection, id: &str, revision: i64, now: &str) -> rusqlite::Result<bool> {
    let changed=c.execute("UPDATE workspace_sources SET status='DISABLED',policy_revision=policy_revision+1,updated_at=?3 WHERE id=?1 AND policy_revision=?2 AND status='ENABLED'",params![id,revision,now])?==1;
    c.execute("UPDATE index_jobs SET state='CANCELLED',last_error_code='SOURCE_DISABLED',updated_at=?2 WHERE source_id=?1 AND state IN ('QUEUED','RUNNING','PAUSED','INTERRUPTED')",params![id,now])?;
    Ok(changed)
}
