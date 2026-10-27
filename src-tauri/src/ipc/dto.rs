use crate::domain::AgentEmbodiment;
use crate::repositories::{agent, history, project, room};
use rusqlite::Connection;
use serde::Serialize;
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentWorldProjection {
    pub agent_id: String,
    pub embodiment: Option<AgentEmbodiment>,
    pub home_room_id: Option<String>,
    pub current_room_id: Option<String>,
    pub runtime_state: String,
    pub presence: String,
    pub appearance: agent::AgentRecord,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapDto {
    pub schema_version: i64,
    pub rooms: Vec<room::RoomRecord>,
    pub projects: Vec<project::ProjectRecord>,
    pub agents: Vec<agent::AgentRecord>,
    pub activities: Vec<history::ActivitySummary>,
    pub world_agents: Vec<AgentWorldProjection>,
    pub agent_offset: i64,
    pub project_offset: i64,
    pub has_more_agents: bool,
    pub has_more_projects: bool,
}

pub fn build_bootstrap(conn: &mut Connection) -> rusqlite::Result<BootstrapDto> {
    build_bootstrap_page(conn, 0, 0)
}
pub fn build_bootstrap_page(
    conn: &mut Connection,
    agent_offset: i64,
    project_offset: i64,
) -> rusqlite::Result<BootstrapDto> {
    if crate::domain::validation::page(100, agent_offset).is_err()
        || crate::domain::validation::page(100, project_offset).is_err()
    {
        return Err(rusqlite::Error::InvalidQuery);
    }
    let agents = agent::list_record_page(conn, false, 100, agent_offset)?;
    let world_agents = agents
        .iter()
        .map(|a| {
            Ok(AgentWorldProjection {
                agent_id: a.agent.id.clone(),
                embodiment: crate::repositories::embodiment::get(conn, &a.agent.id)?,
                home_room_id: a.agent.home_room_id.clone(),
                current_room_id: a.agent.home_room_id.clone(),
                runtime_state: a.agent.runtime_state.clone(),
                presence: a.presence.clone(),
                appearance: a.clone(),
            })
        })
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(BootstrapDto {
        schema_version: crate::db::LATEST_VERSION,
        rooms: room::list(conn)?,
        projects: project::list_record_page(conn, false, 100, project_offset)?,
        has_more_agents: !agent::list_record_page(conn, false, 1, agent_offset + 100)?.is_empty(),
        has_more_projects: !project::list_record_page(conn, false, 1, project_offset + 100)?
            .is_empty(),
        agent_offset,
        project_offset,
        agents,
        activities: history::list_activities(conn, 50, 0)?,
        world_agents,
    })
}
