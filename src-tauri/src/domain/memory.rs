use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryEntry {
    pub id: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub kind: String,
    pub content: String,
    pub source: String,
    pub source_event_id: Option<String>,
    pub confidence: Option<f64>,
    pub created_at: String,
    pub updated_at: String,
    pub archived_at: Option<String>,
}
