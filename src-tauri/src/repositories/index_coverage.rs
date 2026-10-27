use rusqlite::{params,Connection};
#[derive(Debug,serde::Serialize)]
pub struct CoverageRow {
 pub id:String,pub source_revision:i64,pub job_revision:Option<i64>,pub job_state:Option<String>,pub job_error:Option<String>,pub job_updated:Option<String>,
 pub monitor_mode:Option<String>,pub monitor_enabled:Option<bool>,pub monitor_state:Option<String>,pub monitor_updated:Option<String>,pub checked_at:Option<String>,
 pub indexed:i64,pub unsupported:i64,
}
pub const COVERAGE_SQL:&str=r#"
SELECT s.id,s.policy_revision,j.source_revision,j.state,j.last_error_code,j.updated_at,
 m.mode,m.enabled,m.state,m.updated_at,m.last_checked_at
FROM workspace_sources s
LEFT JOIN index_jobs j ON j.id=(SELECT id FROM index_jobs WHERE source_id=s.id ORDER BY created_at DESC,id DESC LIMIT 1)
LEFT JOIN workspace_monitors m ON m.source_id=s.id
WHERE s.status='ENABLED' AND (?1 IS NULL OR s.id=?1)
 AND (?2 IS NULL OR EXISTS(SELECT 1 FROM project_sources p WHERE p.source_id=s.id AND p.project_id=?2))
ORDER BY s.id LIMIT 200
"#;
pub fn rows(c:&Connection,source:Option<&str>,project:Option<&str>)->rusqlite::Result<Vec<CoverageRow>>{
 let mut stmt=c.prepare(COVERAGE_SQL)?;
 let rows=stmt.query_map(params![source,project],|r|Ok(CoverageRow{id:r.get(0)?,source_revision:r.get(1)?,job_revision:r.get(2)?,job_state:r.get(3)?,job_error:r.get(4)?,job_updated:r.get(5)?,monitor_mode:r.get(6)?,monitor_enabled:r.get(7)?,monitor_state:r.get(8)?,monitor_updated:r.get(9)?,checked_at:r.get(10)?,indexed:0,unsupported:0}))?.collect();rows
}
/// Opaque revision material only; no labels, contents or filesystem probing.
pub fn revision(c:&Connection)->rusqlite::Result<String>{serde_json::to_string(&rows(c,None,None)?).map_err(|_|rusqlite::Error::InvalidQuery)}

/// Called only after the service has allowed this exact source/scope.
pub fn counts(c:&Connection,id:&str)->rusqlite::Result<(i64,i64)>{c.query_row("SELECT count(*) FILTER (WHERE state='CURRENT'),count(*) FILTER (WHERE state='UNSUPPORTED') FROM indexed_documents WHERE source_id=?1 AND state IN ('CURRENT','UNSUPPORTED')",[id],|r|Ok((r.get(0)?,r.get(1)?)))}
