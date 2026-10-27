use super::{workspace::SourceRef, AppError, AppResult};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct GraphRequest {
    pub project_id: Option<String>,
    pub focus_id: Option<String>,
    pub depth: u8,
    pub node_limit: u16,
    pub cursor: Option<String>,
}
impl GraphRequest {
    pub fn validate(&self) -> AppResult<()> {
        super::validation::optional_id(self.project_id.as_deref())?;
        if !(1..=2).contains(&self.depth) || !(1..=500).contains(&self.node_limit) {
            return Err(AppError::InvalidInput);
        }
        if let Some(id) = &self.focus_id {
            validate_node_id(id)?;
            if id.starts_with("source:") && self.node_limit < 2 { return Err(AppError::InvalidInput); }
        }
        if let Some(cursor) = &self.cursor {
            if cursor.len() > 2048 { return Err(AppError::InvalidInput); }
            let decoded: GraphCursor = serde_json::from_str(cursor).map_err(|_| AppError::InvalidInput)?;
            if decoded.version != 1 || decoded.scope.len() != 64 || decoded.revision.len() != 64 {
                return Err(AppError::InvalidInput);
            }
            validate_node_id(&decoded.after)?;
        }
        Ok(())
    }
}
pub fn validate_node_id(id: &str) -> AppResult<()> {
    if id == "personal:local" { return Ok(()); }
    let (kind, value) = id.split_once(':').ok_or(AppError::InvalidInput)?;
    if !["project","agent","source","document","personal-memory","memory","note"].contains(&kind) {
        return Err(AppError::InvalidInput);
    }
    super::validation::id(value)
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GraphCursor { pub version: u8, pub scope: String, pub revision: String, pub after: String }
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum GraphKind { Project, Personal, Agent, Source, Document, PersonalMemory, Memory, Note }
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphNode {
    pub id: String,
    pub kind: GraphKind,
    pub title: String,
    pub project_ids: Vec<String>,
    pub state: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_ref: Option<SourceRef>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub index_coverage: Option<super::index_coverage::IndexCoverage>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum GraphRelation { BelongsTo, Contains, EvidencedBy }
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphEdge { pub id: String, pub from: String, pub to: String, pub relation: GraphRelation, pub origin_id: String, pub state: String }
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphMeta {
    pub truncated: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub next_cursor: Option<String>,
    pub coverage: String,
    pub node_limit: u16,
    pub edge_limit: u16,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphSnapshot { pub revision: String, pub nodes: Vec<GraphNode>, pub edges: Vec<GraphEdge>, pub meta: GraphMeta }
