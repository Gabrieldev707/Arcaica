use crate::domain::workspace::{KnowledgeHit, SourceRef};
use rusqlite::{params, Connection, OptionalExtension};
pub const SEARCH_SQL:&str="WITH allowed AS (SELECT json_extract(value,'$[0]') source_id,json_extract(value,'$[1]') project_id FROM json_each(?2)), matches AS (SELECT d.id,d.relative_path,d.source_id,r.id revision_id,r.hash,k.start_offset,k.end_offset,k.content,a.project_id,CASE WHEN instr(lower(d.relative_path),lower(?1))>0 THEN 100 ELSE 50 END score,row_number() OVER(PARTITION BY d.id ORDER BY CASE WHEN instr(lower(k.content),lower(?1))>0 THEN 0 ELSE 1 END,k.ordinal) n FROM allowed a JOIN indexed_documents d ON d.source_id=a.source_id AND d.state='CURRENT' JOIN document_revisions r ON r.document_id=d.id AND r.state='CURRENT' JOIN document_chunks k ON k.revision_id=r.id WHERE instr(lower(d.relative_path),lower(?1))>0 OR instr(lower(k.content),lower(?1))>0) SELECT id,relative_path,source_id,revision_id,hash,start_offset,end_offset,content,project_id,score FROM matches WHERE n=1 ORDER BY score DESC,relative_path,id LIMIT ?3";
pub struct IndexedRef {
    pub source_id: String,
    pub path: String,
    pub hash: String,
    pub state: String,
    pub document_state: String,
    pub byte_count: usize,
}
pub fn reference(
    c: &Connection,
    document: &str,
    revision: &str,
) -> rusqlite::Result<Option<IndexedRef>> {
    c.query_row("SELECT d.source_id,d.relative_path,r.hash,r.state,d.state,r.byte_count FROM indexed_documents d JOIN document_revisions r ON r.document_id=d.id WHERE d.id=?1 AND r.id=?2",params![document,revision],|r|Ok(IndexedRef{source_id:r.get(0)?,path:r.get(1)?,hash:r.get(2)?,state:r.get(3)?,document_state:r.get(4)?,byte_count:r.get::<_,i64>(5)? as usize})).optional()
}
pub fn search(
    c: &Connection,
    query: &str,
    allowed: &[(String, Option<String>)],
    limit: i64,
) -> rusqlite::Result<Vec<KnowledgeHit>> {
    let json = serde_json::to_string(allowed).map_err(|_| rusqlite::Error::InvalidQuery)?;
    // Allowed scopes are resolved by the service BEFORE touching document chunks.
    let mut stmt=c.prepare(SEARCH_SQL)?;
    let rows = stmt
        .query_map(params![query, json, limit], |r| {
            Ok(KnowledgeHit {
                title: r.get(1)?,
                excerpt: r.get::<_, String>(7)?.chars().take(280).collect(),
                source: SourceRef {
                    source_id: r.get(2)?,
                    document_id: r.get(0)?,
                    revision_id: r.get(3)?,
                    hash: r.get(4)?,
                    start: r.get::<_, i64>(5)? as usize,
                    end: r.get::<_, i64>(6)? as usize,
                    project_id: r.get(8)?,
                    freshness: "STALE".into(),
                },
                score: r.get(9)?,
                index_coverage: None,
            })
        })?
        .collect();
    rows
}
pub fn history_chunk(
    c: &Connection,
    revision: &str,
    start: usize,
) -> rusqlite::Result<Option<String>> {
    c.query_row(
        "SELECT content FROM document_chunks WHERE revision_id=?1 AND start_offset=?2",
        params![revision, start as i64],
        |r| r.get(0),
    )
    .optional()
}
