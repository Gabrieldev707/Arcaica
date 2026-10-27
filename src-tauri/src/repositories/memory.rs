use crate::domain::MemoryEntry;
use rusqlite::{params, Connection, OptionalExtension};

pub fn insert(conn: &Connection, value: &MemoryEntry) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO memory_entries(id,project_id,agent_id,kind,content,source,source_event_id,created_at,updated_at,confidence) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8,?9)",params![value.id,value.project_id,value.agent_id,value.kind,value.content,value.source,value.source_event_id,value.created_at,value.confidence])?;
    Ok(())
}

pub fn archive(conn: &Connection, id: &str, now: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE memory_entries SET archived_at=?1,updated_at=?1 WHERE id=?2",
        params![now, id],
    )?;
    Ok(())
}

pub fn get(conn: &Connection, id: &str) -> rusqlite::Result<Option<MemoryEntry>> {
    conn.query_row("SELECT id,project_id,agent_id,kind,content,source,source_event_id,created_at,updated_at,archived_at,confidence FROM memory_entries WHERE id=?1",[id],map).optional()
}

pub fn list(
    conn: &Connection,
    project_id: Option<&str>,
    agent_id: Option<&str>,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<MemoryEntry>> {
    let mut stmt=conn.prepare("SELECT id,project_id,agent_id,kind,content,source,source_event_id,created_at,updated_at,archived_at,confidence FROM memory_entries WHERE ((?1 IS NOT NULL AND project_id=?1) OR (?2 IS NOT NULL AND agent_id=?2)) AND (?3=1 OR archived_at IS NULL) ORDER BY created_at DESC,id DESC LIMIT ?4 OFFSET ?5")?;
    let rows = stmt
        .query_map(
            params![project_id, agent_id, include_archived as i64, limit, offset],
            map,
        )?
        .collect();
    rows
}

fn map(r: &rusqlite::Row<'_>) -> rusqlite::Result<MemoryEntry> {
    Ok(MemoryEntry {
        id: r.get(0)?,
        project_id: r.get(1)?,
        agent_id: r.get(2)?,
        kind: r.get(3)?,
        content: r.get(4)?,
        source: r.get(5)?,
        source_event_id: r.get(6)?,
        created_at: r.get(7)?,
        updated_at: r.get(8)?,
        archived_at: r.get(9)?,
        confidence: r.get(10)?,
    })
}
