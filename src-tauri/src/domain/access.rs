use serde::{Deserialize, Serialize};
pub const LOCAL_USER: &str = "adca0000-0000-4000-8000-000000000001";
pub const COMPANION: &str = "adca0000-0000-4000-8000-000000000002";
pub const CAPABILITIES: [&str; 4] = [
    "workspace.discover",
    "workspace.index",
    "workspace.read",
    "context.export",
];
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Subject {
    pub id: String,
    pub kind: String,
    pub agent_id: Option<String>,
    pub enabled: bool,
    pub revision: i64,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SourceGrant {
    pub subject_id: String,
    pub source_id: String,
    pub project_id: Option<String>,
    pub capability: String,
    pub decision: String,
    pub revision: i64,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SourceOperation {
    pub id: String,
    pub subject_id: String,
    pub project_id: Option<String>,
    pub capability: String,
    pub target_ref: String,
    pub context_hash: String,
    pub grant_revision: i64,
    pub status: String,
    pub expires_at: String,
}
pub fn scope(source: &str, project: Option<&str>) -> String {
    format!("source:{source}:project:{}", project.unwrap_or("global"))
}
