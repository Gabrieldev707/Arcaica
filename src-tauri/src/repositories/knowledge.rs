use crate::domain::{
    knowledge::{MemoryEvidence, PersonalMemory},
    workspace::SourceRef,
};
use rusqlite::{params, Connection, OptionalExtension};
const COLS: &str =
    "id,kind,content,status,source,created_at,updated_at,supersedes_id,created_by_subject_id";
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PersonalMemory> {
    Ok(PersonalMemory {
        id: r.get(0)?,
        kind: r.get(1)?,
        content: r.get(2)?,
        status: r.get(3)?,
        source: r.get(4)?,
        created_at: r.get(5)?,
        updated_at: r.get(6)?,
        supersedes_id: r.get(7)?,
        created_by_subject_id: r.get(8)?,
    })
}
pub fn get(c: &Connection, id: &str) -> rusqlite::Result<Option<PersonalMemory>> {
    c.query_row(
        &format!("SELECT {COLS} FROM personal_memories WHERE id=?1"),
        [id],
        row,
    )
    .optional()
}
pub fn list(c: &Connection, query: &str, limit: i64) -> rusqlite::Result<Vec<PersonalMemory>> {
    let mut stmt=c.prepare(&format!("SELECT {COLS} FROM personal_memories WHERE status IN ('PROPOSED','CONFIRMED') AND instr(lower(content),lower(?1))>0 ORDER BY updated_at DESC,id DESC LIMIT ?2"))?;
    let rows = stmt.query_map(params![query, limit], row)?.collect();
    rows
}
pub fn insert(c: &Connection, m: &PersonalMemory) -> rusqlite::Result<()> {
    c.execute("INSERT INTO personal_memories(id,kind,content,status,source,created_at,updated_at,supersedes_id,created_by_subject_id) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",params![m.id,m.kind,m.content,m.status,m.source,m.created_at,m.updated_at,m.supersedes_id,m.created_by_subject_id])?;
    annotate(
        c,
        Some(&m.id),
        None,
        &m.status,
        "Registro explícito",
        &m.created_at,
    )
}
pub fn annotate(
    c: &Connection,
    personal: Option<&str>,
    legacy: Option<&str>,
    status: &str,
    reason: &str,
    now: &str,
) -> rusqlite::Result<()> {
    c.execute("INSERT INTO memory_annotations(id,personal_memory_id,memory_entry_id,status,reason,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?6) ON CONFLICT DO UPDATE SET status=excluded.status,reason=excluded.reason,updated_at=excluded.updated_at",params![uuid::Uuid::new_v4().to_string(),personal,legacy,status,reason,now])?;
    Ok(())
}
pub fn status(c: &Connection, id: &str, state: &str, now: &str) -> rusqlite::Result<()> {
    c.execute(
        "UPDATE personal_memories SET status=?2,updated_at=?3 WHERE id=?1",
        params![id, state, now],
    )?;
    if state != "ARCHIVED" {
        annotate(c, Some(id), None, state, "Revisão pelo usuário", now)?;
    }
    Ok(())
}
pub fn evidence(c: &Connection, id: &str) -> rusqlite::Result<Vec<MemoryEvidence>> {
    let mut stmt=c.prepare("SELECT e.id,e.event_id,e.document_id,e.revision_id,e.observed_hash,e.start_offset,e.end_offset,e.observed_at,e.origin,d.source_id FROM memory_evidence e LEFT JOIN indexed_documents d ON d.id=e.document_id WHERE personal_memory_id=?1 ORDER BY e.observed_at,e.id LIMIT 100")?;
    let rows = stmt
        .query_map([id], |r| {
            let origin: String = r.get(8)?;
            let project_id = origin
                .strip_prefix("WORKSPACE_PROJECT:")
                .map(str::to_string);
            let doc: Option<String> = r.get(2)?;
            let source_ref = if let Some(document_id) = doc {
                Some(SourceRef {
                    source_id: r.get(9)?,
                    document_id,
                    revision_id: r.get(3)?,
                    hash: r.get(4)?,
                    start: r.get::<_, i64>(5)? as usize,
                    end: r.get::<_, i64>(6)? as usize,
                    project_id,
                    freshness: "STALE".into(),
                })
            } else {
                None
            };
            Ok(MemoryEvidence {
                id: r.get(0)?,
                event_id: r.get(1)?,
                source_ref,
                observed_at: r.get(7)?,
                origin: r.get(8)?,
                available: true,
            })
        })?
        .collect();
    rows
}
pub fn add_evidence(
    c: &Connection,
    id: &str,
    event: Option<&str>,
    source: Option<&SourceRef>,
    now: &str,
    origin: &str,
) -> rusqlite::Result<()> {
    let scoped_origin = source
        .and_then(|s| s.project_id.as_ref())
        .map(|p| format!("WORKSPACE_PROJECT:{p}"));
    let origin = scoped_origin.as_deref().unwrap_or(origin);
    c.execute("INSERT INTO memory_evidence(id,personal_memory_id,event_id,document_id,revision_id,observed_hash,start_offset,end_offset,observed_at,origin) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",params![uuid::Uuid::new_v4().to_string(),id,event,source.map(|v|&v.document_id),source.map(|v|&v.revision_id),source.map(|v|&v.hash),source.map(|v|v.start as i64),source.map(|v|v.end as i64),now,origin])?;
    Ok(())
}
pub fn session_event(c: &Connection, id: &str) -> rusqlite::Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM events WHERE id=?1 AND (type LIKE 'CONVERSATION_%' OR type IN ('USER_MESSAGE_CREATED','ASSISTANT_MESSAGE_COMPLETED') OR type LIKE 'MODEL_TURN_%'))",[id],|r|r.get(0))
}
pub fn session_events(c: &Connection) -> rusqlite::Result<Vec<(String, String, String)>> {
    let mut s=c.prepare("SELECT id,type,occurred_at FROM events WHERE type LIKE 'CONVERSATION_%' OR type IN ('USER_MESSAGE_CREATED','ASSISTANT_MESSAGE_COMPLETED') OR type LIKE 'MODEL_TURN_%' ORDER BY occurred_at DESC,id DESC LIMIT 50")?;
    let rows = s
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
        .collect();
    rows
}
