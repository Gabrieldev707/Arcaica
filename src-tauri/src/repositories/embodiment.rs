use crate::domain::AgentEmbodiment;
use rusqlite::{params, Connection, OptionalExtension};
pub fn get(conn: &Connection, agent_id: &str) -> rusqlite::Result<Option<AgentEmbodiment>> {
    conn.query_row("SELECT id,agent_id,actor_key,chassis_key,enabled,created_at,updated_at FROM agent_embodiments WHERE agent_id=?1",[agent_id],read).optional()
}
fn read(r: &rusqlite::Row<'_>) -> rusqlite::Result<AgentEmbodiment> {
    Ok(AgentEmbodiment {
        id: r.get(0)?,
        agent_id: r.get(1)?,
        actor_key: r.get(2)?,
        chassis_key: r.get(3)?,
        enabled: r.get::<_, i64>(4)? == 1,
        created_at: r.get(5)?,
        updated_at: r.get(6)?,
    })
}
pub fn insert(conn: &Connection, e: &AgentEmbodiment) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO agent_embodiments(id,agent_id,actor_key,chassis_key,enabled,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)",params![e.id,e.agent_id,e.actor_key,e.chassis_key,e.enabled,e.created_at,e.updated_at])?;
    Ok(())
}
pub fn set_enabled(
    conn: &Connection,
    agent_id: &str,
    enabled: bool,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE agent_embodiments SET enabled=?2,updated_at=?3 WHERE agent_id=?1",
        params![agent_id, enabled, now],
    )?;
    Ok(())
}
pub fn list(conn: &Connection) -> rusqlite::Result<Vec<AgentEmbodiment>> {
    let mut s=conn.prepare("SELECT e.id,e.agent_id,e.actor_key,e.chassis_key,e.enabled,e.created_at,e.updated_at FROM agent_embodiments e JOIN agents a ON a.id=e.agent_id WHERE a.status!='ARCHIVED' ORDER BY e.created_at,e.id LIMIT 100")?;
    let v = s.query_map([], read)?.collect();
    v
}
