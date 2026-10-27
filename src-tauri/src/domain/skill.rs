use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Skill {
    pub id: String,
    pub key: String,
    pub name: String,
    pub description: String,
    pub origin: String,
    pub enabled: bool,
}
