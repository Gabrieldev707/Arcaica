use crate::domain::workspace::IndexProgress;
use crate::infrastructure::text_extract::Extracted;
use rusqlite::{params, Connection, OptionalExtension};
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<IndexProgress> {
    Ok(IndexProgress {
        job_id: r.get(0)?,
        source_id: r.get(1)?,
        source_revision: r.get(2)?,
        state: r.get(3)?,
        scanned: r.get(4)?,
        indexed: r.get(5)?,
        skipped: r.get(6)?,
        derived_bytes: r.get(7)?,
        last_error_code: r.get(8)?,
        updated_at: r.get(9)?,
    })
}
const COLS:&str="id,source_id,source_revision,state,scanned,indexed,skipped,derived_bytes,last_error_code,updated_at";
pub fn get(c: &Connection, id: &str) -> rusqlite::Result<Option<IndexProgress>> {
    c.query_row(
        &format!("SELECT {COLS} FROM index_jobs WHERE id=?1"),
        [id],
        row,
    )
    .optional()
}
pub fn list(c: &Connection) -> rusqlite::Result<Vec<IndexProgress>> {
    let mut s = c.prepare(&format!(
        "SELECT {COLS} FROM index_jobs ORDER BY created_at DESC,id DESC LIMIT 100"
    ))?;
    let r = s.query_map([], row)?.collect();
    r
}
pub fn active(c: &Connection) -> rusqlite::Result<bool> {
    Ok(c.query_row(
        "SELECT count(*) FROM index_jobs WHERE state IN ('QUEUED','RUNNING')",
        [],
        |r| r.get::<_, i64>(0),
    )? > 0)
}
pub fn latest_for_source(c:&Connection,source:&str)->rusqlite::Result<Option<IndexProgress>>{
 c.query_row(&format!("SELECT {COLS} FROM index_jobs WHERE source_id=?1 ORDER BY created_at DESC,id DESC LIMIT 1"),[source],row).optional()
}
pub fn restart_scan(c: &Connection, id: &str) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE indexed_documents SET last_seen_job_id=NULL WHERE last_seen_job_id=?1",
        [id],
    )?;
    c.execute("UPDATE index_jobs SET scanned=0,indexed=0,skipped=0,derived_bytes=0,checkpoint_json='{}' WHERE id=?1",[id])?;
    Ok(())
}
pub fn insert(c: &Connection, id: &str, source: &str, rev: i64, now: &str) -> rusqlite::Result<()> {
    c.execute("INSERT INTO index_jobs(id,source_id,source_revision,state,created_at,updated_at) VALUES (?1,?2,?3,'QUEUED',?4,?4)",params![id,source,rev,now])?;
    Ok(())
}
pub fn state(
    c: &Connection,
    id: &str,
    state: &str,
    error: Option<&str>,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE index_jobs SET state=?2,last_error_code=?3,updated_at=?4 WHERE id=?1",
        params![id, state, error, now],
    )?;
    Ok(())
}
pub fn derived_bytes(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row(
        "SELECT coalesce(sum(derived_bytes),0) FROM document_revisions",
        [],
        |r| r.get(0),
    )
}
pub fn publish(
    c: &Connection,
    job: &IndexProgress,
    doc: &Extracted,
    now: &str,
) -> rusqlite::Result<()> {
    let id = c
        .query_row(
            "SELECT id FROM indexed_documents WHERE source_id=?1 AND relative_path=?2",
            params![job.source_id, doc.path],
            |r| r.get::<_, String>(0),
        )
        .optional()?
        .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let count: i64 = c.query_row(
        "SELECT count(*) FROM indexed_documents WHERE source_id=?1",
        [&job.source_id],
        |r| r.get(0),
    )?;
    let exists: bool = c.query_row(
        "SELECT EXISTS(SELECT 1 FROM indexed_documents WHERE id=?1)",
        [&id],
        |r| r.get(0),
    )?;
    if !exists && count >= crate::domain::workspace::MAX_DOCUMENTS as i64 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    c.execute("INSERT INTO indexed_documents(id,source_id,relative_path,file_identity,state,observed_size,observed_mtime,last_seen_job_id,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?9,?7,?8,?8) ON CONFLICT(source_id,relative_path) DO UPDATE SET file_identity=excluded.file_identity,state=excluded.state,observed_size=excluded.observed_size,observed_mtime=excluded.observed_mtime,last_seen_job_id=excluded.last_seen_job_id,updated_at=excluded.updated_at",params![id,job.source_id,doc.path,doc.identity,doc.state,doc.size as i64,job.job_id,now,doc.modified_at])?;
    let current: Option<String> = c
        .query_row(
            "SELECT hash FROM document_revisions WHERE document_id=?1 AND state='CURRENT'",
            [&id],
            |r| r.get(0),
        )
        .optional()?;
    let mut new_bytes = 0i64;
    if current != doc.hash || doc.hash.is_none() {
        c.execute(
            "UPDATE document_revisions SET state='STALE' WHERE document_id=?1 AND state='CURRENT'",
            [&id],
        )?;
        // Retain the newest previous revision and its metadata; purge older derived text only.
        c.execute("DELETE FROM document_chunks WHERE revision_id IN (SELECT id FROM document_revisions WHERE document_id=?1 AND state='STALE' ORDER BY observed_at DESC,id DESC LIMIT -1 OFFSET 1)",[&id])?;
        c.execute("UPDATE document_revisions SET state='PURGED',derived_bytes=0 WHERE id IN (SELECT id FROM document_revisions WHERE document_id=?1 AND state='STALE' ORDER BY observed_at DESC,id DESC LIMIT -1 OFFSET 1)",[&id])?;
        if let Some(hash) = &doc.hash {
            new_bytes = doc.chunks.iter().map(|v| v.text.len() as i64).sum();
            if derived_bytes(c)? + new_bytes > crate::domain::workspace::MAX_DERIVED_BYTES {
                return Err(rusqlite::Error::InvalidQuery);
            }
            let revision = uuid::Uuid::new_v4().to_string();
            c.execute("INSERT INTO document_revisions(id,document_id,hash,parser_key,parser_version,state,byte_count,observed_at,derived_bytes) VALUES (?1,?2,?3,'UTF8',1,'CURRENT',?4,?5,?6)",params![revision,id,hash,doc.size as i64,now,new_bytes])?;
            for (n, ch) in doc.chunks.iter().enumerate() {
                c.execute("INSERT INTO document_chunks(id,revision_id,ordinal,start_offset,end_offset,content,content_bytes) VALUES (?1,?2,?3,?4,?5,?6,?7)",params![uuid::Uuid::new_v4().to_string(),revision,n as i64,ch.start as i64,ch.end as i64,ch.text,ch.text.len() as i64])?;
            }
        }
    }
    let checkpoint =
        serde_json::json!({"lastPath":doc.path,"strategy":"REENUMERATE_ON_RESUME"}).to_string();
    c.execute("UPDATE index_jobs SET scanned=scanned+1,indexed=indexed+?2,skipped=skipped+?3,derived_bytes=derived_bytes+?4,checkpoint_json=?5,updated_at=?6 WHERE id=?1",params![job.job_id,if doc.state=="CURRENT"{1}else{0},if doc.state=="CURRENT"{0}else{1},new_bytes,checkpoint,now])?;
    Ok(())
}
pub fn failure(c: &Connection, source: &str, path: &str) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE indexed_documents SET state='STALE' WHERE source_id=?1 AND relative_path=?2",
        params![source, path],
    )?;
    Ok(())
}
pub fn touch_unchanged(c:&Connection,job:&IndexProgress,path:&str,identity:&str,size:u64,modified:&str)->rusqlite::Result<bool>{
 let state:Option<String>=c.query_row("SELECT state FROM indexed_documents d WHERE source_id=?1 AND relative_path=?2 AND file_identity=?3 AND observed_size=?4 AND observed_mtime=?5 AND (state='UNSUPPORTED' OR (state='CURRENT' AND EXISTS(SELECT 1 FROM document_revisions r WHERE r.document_id=d.id AND r.state='CURRENT')))",params![job.source_id,path,identity,size as i64,modified],|r|r.get(0)).optional()?;
 let Some(state)=state else{return Ok(false)};
 c.execute("UPDATE indexed_documents SET last_seen_job_id=?3 WHERE source_id=?1 AND relative_path=?2",params![job.source_id,path,job.job_id])?;
 c.execute("UPDATE index_jobs SET scanned=scanned+1,indexed=indexed+?2,skipped=skipped+?3 WHERE id=?1",params![job.job_id,if state=="CURRENT"{1}else{0},if state=="CURRENT"{0}else{1}])?;Ok(true)
}
pub fn complete(
    c: &Connection,
    job: &IndexProgress,
    skipped: i64,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("UPDATE indexed_documents SET state='MISSING',updated_at=?3 WHERE source_id=?1 AND (last_seen_job_id IS NULL OR last_seen_job_id!=?2)",params![job.source_id,job.job_id,now])?;
    c.execute("UPDATE document_revisions SET state='STALE' WHERE state='CURRENT' AND document_id IN (SELECT id FROM indexed_documents WHERE source_id=?1 AND state='MISSING')",[&job.source_id])?;
    c.execute("UPDATE index_jobs SET state='COMPLETE',skipped=skipped+?2,last_error_code=NULL,updated_at=?3 WHERE id=?1",params![job.job_id,skipped,now])?;
    Ok(())
}
pub fn recover(c: &Connection, now: &str) -> rusqlite::Result<usize> {
    c.execute("UPDATE index_jobs SET state='INTERRUPTED',last_error_code='INTERRUPTED',updated_at=?1 WHERE state IN ('QUEUED','RUNNING')",[now])
}
