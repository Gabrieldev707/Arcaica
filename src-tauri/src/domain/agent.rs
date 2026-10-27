use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Agent {
    pub id: String,
    pub name: String,
    pub role: String,
    pub project_id: Option<String>,
    pub home_room_id: Option<String>,
    pub status: String,
    pub runtime_state: String,
    pub created_at: String,
    pub updated_at: String,
}
