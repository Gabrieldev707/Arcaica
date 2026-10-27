use super::workspace::SourceRef;
use serde::{Deserialize, Serialize};
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PersonalMemory {
    pub id: String,
    pub kind: String,
    pub content: String,
    pub status: String,
    pub source: String,
    pub created_at: String,
    pub updated_at: String,
    pub supersedes_id: Option<String>,
    pub created_by_subject_id: String,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryEvidence {
    pub id: String,
    pub event_id: Option<String>,
    pub source_ref: Option<SourceRef>,
    pub observed_at: String,
    pub origin: String,
    pub available: bool,
}
