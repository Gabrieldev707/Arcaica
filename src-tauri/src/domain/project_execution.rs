use super::project_connection::ContractConnection;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RunCursor {
    pub created_at: String,
    pub id: String,
}

/// Lists never carry command output; only the selected run loads its bounded output tail.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunSummary {
    pub id: String,
    pub command_key: String,
    pub requested_by: String,
    pub status: String,
    pub exit_code: Option<i64>,
    pub created_at: String,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
}
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectExecution {
    pub project_id: String,
    pub project_status: String,
    pub contract: ContractConnection,
    pub open_runs: Vec<RunSummary>,
    pub history: Vec<RunSummary>,
    pub next_cursor: Option<RunCursor>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandRun {
    pub id: String,
    pub project_id: String,
    pub command_key: String,
    pub command_line: String,
    pub dir_path: String,
    pub requested_by: String,
    pub status: String,
    pub exit_code: Option<i64>,
    pub output_tail: String,
    pub timeout_secs: i64,
    pub created_at: String,
    pub resolved_at: Option<String>,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
}
