use super::index_coverage::IndexCoverage;
use serde::Serialize;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ContractState {
    NotRegistered,
    Registered,
    Invalid,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContractConnection {
    pub state: ContractState,
    pub dir_path: Option<String>,
    pub command_keys: Vec<String>,
    pub health_status: Option<String>,
    pub health_checked_at: Option<String>,
}

/// Saved connection facts, not permission to execute or a live filesystem/health probe.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectConnection {
    pub project_id: String,
    pub project_status: String,
    pub source_count: usize,
    pub readable_source_count: usize,
    pub coverage: Option<IndexCoverage>,
    pub contract: ContractConnection,
    pub pending_commands: i64,
    pub active_commands: i64,
}
