use crate::{
    domain::{
        access::LOCAL_USER,
        project_connection::{ContractConnection, ContractState, ProjectConnection},
        AppResult,
    },
    repositories::project_connection as repo,
    services::{
        access::AccessService, project_memory::ProjectMemoryService, ProjectManifest,
        ProjectService,
    },
};
use rusqlite::Connection;

pub struct ProjectConnectionService;
impl ProjectConnectionService {
    pub(crate) fn contract(c: &Connection, project_id: &str) -> AppResult<ContractConnection> {
        Ok(match repo::contract(c, project_id)? {
            None => ContractConnection {
                state: ContractState::NotRegistered,
                dir_path: None,
                command_keys: vec![],
                health_status: None,
                health_checked_at: None,
            },
            Some(row) => {
                let manifest = serde_json::from_str::<ProjectManifest>(&row.manifest_json)
                    .ok()
                    .filter(|m| super::project_manifest::validate(m).is_ok());
                ContractConnection {
                    state: if manifest.is_some() {
                        ContractState::Registered
                    } else {
                        ContractState::Invalid
                    },
                    dir_path: Some(row.dir_path),
                    command_keys: manifest
                        .map(|m| {
                            m.commands
                                .into_iter()
                                .filter_map(|(key, line)| {
                                    line.filter(|v| !v.trim().is_empty()).map(|_| key)
                                })
                                .collect()
                        })
                        .unwrap_or_default(),
                    health_status: Some(row.health_status),
                    health_checked_at: row.health_checked_at,
                }
            }
        })
    }
    /// One consistent read of the registered folder, index, contract and command queue.
    /// Uses existing access rules; never grants access, reads repository files or starts work.
    pub fn get(c: &Connection, actor: &str, project_id: &str) -> AppResult<ProjectConnection> {
        AccessService::user(c, actor)?;
        crate::domain::validation::id(project_id)?;
        let tx = c.unchecked_transaction()?;
        let project = ProjectService::get(&tx, project_id)?;
        let memory = ProjectMemoryService::status(&tx, LOCAL_USER, project_id)?;
        let contract = Self::contract(&tx, project_id)?;
        let (pending_commands, active_commands) = repo::command_counts(&tx, project_id)?;
        let result = ProjectConnection {
            project_id: project.id,
            project_status: project.status,
            source_count: memory.sources.len(),
            readable_source_count: memory.sources.iter().filter(|s| s.can_read).count(),
            coverage: memory.coverage,
            contract,
            pending_commands,
            active_commands,
        };
        tx.commit()?;
        Ok(result)
    }
}
