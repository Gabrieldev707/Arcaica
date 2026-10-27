use serde::Serialize;
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentEmbodiment {
    pub id: String,
    pub agent_id: String,
    pub actor_key: String,
    pub chassis_key: String,
    pub enabled: bool,
    pub created_at: String,
    pub updated_at: String,
}
