use crate::domain::Agent;
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Serialize;
pub fn presence_state(conn:&Connection,id:&str)->rusqlite::Result<String>{conn.query_row("SELECT state FROM agent_presence WHERE agent_id=?1",[id],|r|r.get(0))}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRecord {
    #[serde(flatten)]
    pub agent: Agent,
    pub presence: String,
    pub shell_color: String,
    pub accent_color: String,
    pub led_color: String,
    pub finish: String,
    pub expression_preset: String,
    pub variant: String,
    pub accessory: String,
}

pub fn insert(tx: &Transaction<'_>, agent: &Agent) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO agents(id,name,role,project_id,home_room_id,status,runtime_state,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
        params![agent.id,agent.name,agent.role,agent.project_id,agent.home_room_id,agent.status,agent.runtime_state,agent.created_at,agent.updated_at])?;
    tx.execute("INSERT INTO agent_profiles(agent_id,display_name,role,created_at,updated_at) VALUES (?1,?2,?3,?4,?4)",
        params![agent.id,agent.name,agent.role,agent.created_at])?;
    tx.execute("INSERT INTO agent_appearances(agent_id,shell_color,accent_color,led_color,finish,expression_preset,variant,created_at,updated_at) VALUES (?1,'#eef1f4','#35baff','#28c8ff','SATIN','DEFAULT','CANONICAL',?2,?2)",
        params![agent.id,agent.created_at])?;
    tx.execute("INSERT INTO agent_presence(agent_id,state,source,updated_at) VALUES (?1,'OFFLINE','SYSTEM',?2)",params![agent.id,agent.created_at])?;
    Ok(())
}

pub fn get(conn: &Connection, id: &str) -> rusqlite::Result<Option<Agent>> {
    conn.query_row("SELECT id,name,coalesce(role,''),project_id,home_room_id,status,runtime_state,created_at,updated_at FROM agents WHERE id=?1", [id], |r| Ok(Agent {
        id:r.get(0)?,name:r.get(1)?,role:r.get(2)?,project_id:r.get(3)?,home_room_id:r.get(4)?,status:r.get(5)?,runtime_state:r.get(6)?,created_at:r.get(7)?,updated_at:r.get(8)?,
    })).optional()
}

pub fn project_id_if_not_archived(
    conn: &Connection,
    id: &str,
) -> rusqlite::Result<Option<Option<String>>> {
    conn.query_row(
        "SELECT project_id FROM agents WHERE id=?1 AND status!='ARCHIVED'",
        [id],
        |r| r.get(0),
    )
    .optional()
}

pub fn update_identity(
    tx: &Transaction<'_>,
    id: &str,
    name: &str,
    role: &str,
    project_id: Option<&str>,
    home_room_id: Option<&str>,
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "UPDATE agents SET name=?1,role=?2,project_id=?3,home_room_id=?4,updated_at=?5 WHERE id=?6",
        params![name, role, project_id, home_room_id, now, id],
    )?;
    tx.execute(
        "UPDATE agent_profiles SET display_name=?1,role=?2,updated_at=?3 WHERE agent_id=?4",
        params![name, role, now, id],
    )?;
    Ok(())
}

pub fn set_home_room(
    tx: &Transaction<'_>,
    id: &str,
    room_id: Option<&str>,
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "UPDATE agents SET home_room_id=?1,updated_at=?2 WHERE id=?3",
        params![room_id, now, id],
    )?;
    Ok(())
}

pub fn archive(tx: &Transaction<'_>, id: &str, now: &str) -> rusqlite::Result<()> {
    tx.execute("UPDATE agents SET status='ARCHIVED',runtime_state='STOPPED',updated_at=?1,archived_at=?1 WHERE id=?2",params![now,id])?;
    tx.execute(
        "UPDATE agent_presence SET state='OFFLINE',source='SYSTEM',updated_at=?1 WHERE agent_id=?2",
        params![now, id],
    )?;
    Ok(())
}

pub fn save_bay(
    tx: &Transaction<'_>,
    id: &str,
    name: &str,
    shell: &str,
    accent: &str,
    led: &str,
    finish: &str,
    face: &str,
    variant: &str,
    accessory: &str,
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "UPDATE agents SET name=?1,updated_at=?2 WHERE id=?3",
        params![name, now, id],
    )?;
    tx.execute(
        "UPDATE agent_profiles SET display_name=?1,updated_at=?2 WHERE agent_id=?3",
        params![name, now, id],
    )?;
    tx.execute("UPDATE agent_appearances SET shell_color=?1,accent_color=?2,led_color=?3,finish=?4,expression_preset=?5,variant=?6,updated_at=?7 WHERE agent_id=?8",params![shell,accent,led,finish,face,variant,now,id])?;
    tx.execute("DELETE FROM agent_accessories WHERE agent_id=?1", [id])?;
    if accessory != "NONE" {
        let accessory_id: String = tx.query_row(
            "SELECT id FROM accessories WHERE key=?1 AND enabled=1",
            [accessory],
            |r| r.get(0),
        )?;
        tx.execute(
            "INSERT INTO agent_accessories(agent_id,accessory_id,created_at) VALUES (?1,?2,?3)",
            params![id, accessory_id, now],
        )?;
    }
    Ok(())
}

pub fn set_runtime_presence(
    tx: &Transaction<'_>,
    id: &str,
    runtime_state: &str,
    presence: &str,
    source: &str,
    reason: Option<&str>,
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "UPDATE agents SET runtime_state=?1,updated_at=?2 WHERE id=?3",
        params![runtime_state, now, id],
    )?;
    tx.execute(
        "UPDATE agent_presence SET state=?1,source=?2,reason=?3,updated_at=?4 WHERE agent_id=?5",
        params![presence, source, reason, now, id],
    )?;
    Ok(())
}

pub fn set_status(conn: &Connection, id: &str, status: &str, now: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE agents SET status=?2,updated_at=?3 WHERE id=?1",
        params![id, status, now],
    )?;
    Ok(())
}

pub fn list(conn: &Connection, include_archived: bool) -> rusqlite::Result<Vec<Agent>> {
    list_page(conn, include_archived, 100, 0)
}
pub fn list_page(
    conn: &Connection,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<Agent>> {
    let mut stmt=conn.prepare("SELECT id,name,coalesce(role,''),project_id,home_room_id,status,runtime_state,created_at,updated_at FROM agents WHERE (?1=1 OR status!='ARCHIVED') ORDER BY created_at DESC,id DESC LIMIT ?2 OFFSET ?3")?;
    let rows = stmt
        .query_map(params![include_archived, limit, offset], |r| {
            Ok(Agent {
                id: r.get(0)?,
                name: r.get(1)?,
                role: r.get(2)?,
                project_id: r.get(3)?,
                home_room_id: r.get(4)?,
                status: r.get(5)?,
                runtime_state: r.get(6)?,
                created_at: r.get(7)?,
                updated_at: r.get(8)?,
            })
        })?
        .collect();
    rows
}

pub fn get_record(conn: &Connection, id: &str) -> rusqlite::Result<Option<AgentRecord>> {
    let Some(agent) = get(conn, id)? else {
        return Ok(None);
    };
    let visual=conn.query_row("SELECT p.state,a.shell_color,a.accent_color,a.led_color,a.finish,a.expression_preset,a.variant FROM agent_presence p JOIN agent_appearances a ON a.agent_id=p.agent_id WHERE p.agent_id=?1",[id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?,r.get(5)?,r.get(6)?)))?;
    let accessory:String=conn.query_row("SELECT x.key FROM agent_accessories a JOIN accessories x ON x.id=a.accessory_id WHERE a.agent_id=?1 LIMIT 1",[id],|r|r.get(0)).optional()?.unwrap_or_else(||"NONE".into());
    Ok(Some(AgentRecord {
        agent,
        presence: visual.0,
        shell_color: visual.1,
        accent_color: visual.2,
        led_color: visual.3,
        finish: visual.4,
        expression_preset: visual.5,
        variant: visual.6,
        accessory,
    }))
}

pub fn list_records(
    conn: &Connection,
    include_archived: bool,
) -> rusqlite::Result<Vec<AgentRecord>> {
    list_record_page(conn, include_archived, 100, 0)
}
pub fn list_record_page(
    conn: &Connection,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<AgentRecord>> {
    let mut stmt=conn.prepare("SELECT a.id,a.name,coalesce(a.role,''),a.project_id,a.home_room_id,a.status,a.runtime_state,a.created_at,a.updated_at,p.state,v.shell_color,v.accent_color,v.led_color,v.finish,v.expression_preset,v.variant,coalesce((SELECT x.key FROM agent_accessories ax JOIN accessories x ON x.id=ax.accessory_id WHERE ax.agent_id=a.id LIMIT 1),'NONE') FROM agents a JOIN agent_presence p ON p.agent_id=a.id JOIN agent_appearances v ON v.agent_id=a.id WHERE (?1=1 OR a.status!='ARCHIVED') ORDER BY a.created_at DESC,a.id DESC LIMIT ?2 OFFSET ?3")?;
    let rows = stmt
        .query_map(params![include_archived, limit, offset], |r| {
            Ok(AgentRecord {
                agent: Agent {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    role: r.get(2)?,
                    project_id: r.get(3)?,
                    home_room_id: r.get(4)?,
                    status: r.get(5)?,
                    runtime_state: r.get(6)?,
                    created_at: r.get(7)?,
                    updated_at: r.get(8)?,
                },
                presence: r.get(9)?,
                shell_color: r.get(10)?,
                accent_color: r.get(11)?,
                led_color: r.get(12)?,
                finish: r.get(13)?,
                expression_preset: r.get(14)?,
                variant: r.get(15)?,
                accessory: r.get(16)?,
            })
        })?
        .collect();
    rows
}
