use crate::domain::Skill;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSkillRecord {
    pub skill_id: String,
    pub key: String,
    pub name: String,
    pub enabled: bool,
    pub priority: i64,
}

pub fn list(conn: &Connection) -> rusqlite::Result<Vec<Skill>> {
    list_page(conn, 100, 0)
}

pub fn get(conn: &Connection, id: &str) -> rusqlite::Result<Option<Skill>> {
    conn.query_row(
        "SELECT id,key,name,description,origin,enabled FROM skills WHERE id=?1 AND enabled=1",
        [id],
        |r| {
            Ok(Skill {
                id: r.get(0)?,
                key: r.get(1)?,
                name: r.get(2)?,
                description: r.get(3)?,
                origin: r.get(4)?,
                enabled: r.get::<_, i64>(5)? == 1,
            })
        },
    )
    .optional()
}
pub fn list_page(conn: &Connection, limit: i64, offset: i64) -> rusqlite::Result<Vec<Skill>> {
    let mut stmt = conn.prepare(
        "SELECT id,key,name,description,origin,enabled FROM skills ORDER BY created_at DESC,id DESC LIMIT ?1 OFFSET ?2",
    )?;
    let rows = stmt
        .query_map(params![limit, offset], |r| {
            Ok(Skill {
                id: r.get(0)?,
                key: r.get(1)?,
                name: r.get(2)?,
                description: r.get(3)?,
                origin: r.get(4)?,
                enabled: r.get::<_, i64>(5)? == 1,
            })
        })?
        .collect();
    rows
}

pub fn list_for_catalog_page(
    conn: &Connection,
    agent_id: &str,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<AgentSkillRecord>> {
    let mut stmt=conn.prepare("SELECT s.id,s.key,s.name,a.enabled,a.priority FROM agent_skills a JOIN skills s ON s.id=a.skill_id WHERE a.agent_id=?1 AND s.id IN (SELECT id FROM skills ORDER BY created_at DESC,id DESC LIMIT ?2 OFFSET ?3) ORDER BY s.created_at DESC,s.id DESC")?;
    let rows = stmt
        .query_map(params![agent_id, limit, offset], |r| {
            Ok(AgentSkillRecord {
                skill_id: r.get(0)?,
                key: r.get(1)?,
                name: r.get(2)?,
                enabled: r.get::<_, i64>(3)? == 1,
                priority: r.get(4)?,
            })
        })?
        .collect();
    rows
}

pub fn insert(conn: &Connection, skill: &Skill, now: &str) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO skills(id,key,name,description,category,origin,enabled,created_at,updated_at) VALUES (?1,?2,?3,?4,'',?5,?6,?7,?7)",params![skill.id,skill.key,skill.name,skill.description,skill.origin,skill.enabled as i64,now])?;
    Ok(())
}

pub fn enabled_exists(conn: &Connection, skill_id: &str) -> rusqlite::Result<bool> {
    conn.query_row(
        "SELECT 1 FROM skills WHERE id=?1 AND enabled=1",
        [skill_id],
        |_| Ok(()),
    )
    .optional()
    .map(|found| found.is_some())
}

pub fn set_for_agent(
    conn: &Connection,
    agent_id: &str,
    skill_id: &str,
    enabled: bool,
    priority: i64,
    config_json: Option<&str>,
    now: &str,
) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO agent_skills(agent_id,skill_id,enabled,priority,config_json,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?6) ON CONFLICT(agent_id,skill_id) DO UPDATE SET enabled=excluded.enabled,priority=excluded.priority,config_json=excluded.config_json,updated_at=excluded.updated_at",
        params![agent_id,skill_id,enabled as i64,priority,config_json,now])?;
    Ok(())
}

pub fn list_for_agent(
    conn: &Connection,
    agent_id: &str,
) -> rusqlite::Result<Vec<AgentSkillRecord>> {
    let mut stmt=conn.prepare("SELECT s.id,s.key,s.name,a.enabled,a.priority FROM agent_skills a JOIN skills s ON s.id=a.skill_id WHERE a.agent_id=?1 ORDER BY a.priority DESC,s.key LIMIT 100")?;
    let rows = stmt
        .query_map([agent_id], |r| {
            Ok(AgentSkillRecord {
                skill_id: r.get(0)?,
                key: r.get(1)?,
                name: r.get(2)?,
                enabled: r.get::<_, i64>(3)? == 1,
                priority: r.get(4)?,
            })
        })?
        .collect();
    rows
}
