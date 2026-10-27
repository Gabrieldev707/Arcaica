use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub slug: String,
    pub name: String,
    pub status: String,
    pub default_room_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}
