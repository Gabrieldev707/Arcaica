use serde::{Deserialize, Serialize};
pub const MAX_FILE_BYTES: usize = 2 * 1024 * 1024;
pub const MAX_DOCUMENTS: usize = 50_000;
pub const MAX_DERIVED_BYTES: i64 = 256 * 1024 * 1024;
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WorkspaceSource {
    pub id: String,
    pub display_name: String,
    pub canonical_path: String,
    pub platform: String,
    pub volume: String,
    pub file_identity: Option<String>,
    pub status: String,
    pub policy_revision: i64,
    pub exclusions: Vec<String>,
    pub project_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SourceInput {
    pub display_name: String,
    pub selected_path: String,
    pub project_ids: Vec<String>,
    pub capabilities: Vec<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct IndexProgress {
    pub job_id: String,
    pub source_id: String,
    pub source_revision: i64,
    pub state: String,
    pub scanned: i64,
    pub indexed: i64,
    pub skipped: i64,
    pub derived_bytes: i64,
    pub last_error_code: Option<String>,
    pub updated_at: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SourceRef {
    pub source_id: String,
    pub document_id: String,
    pub revision_id: String,
    pub hash: String,
    pub start: usize,
    pub end: usize,
    pub project_id: Option<String>,
    pub freshness: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct KnowledgeQuery {
    pub text: String,
    pub source_ids: Vec<String>,
    pub project_ids: Vec<String>,
    pub limit: i64,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct KnowledgeHit {
    pub title: String,
    pub excerpt: String,
    pub source: SourceRef,
    pub score: i64,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub index_coverage: Option<super::index_coverage::IndexCoverage>,
}

pub const EXCLUSIONS: &[&str] = &[
    "node_modules",
    "target",
    "dist",
    "build",
    ".git",
    ".svn",
    ".hg",
    ".cache",
    "cache",
    "caches",
    ".aws",
    ".ssh",
    ".gnupg",
    ".azure",
    ".codex",
    ".agents",
    "appdata",
    "library",
    "windows",
    "program files",
    "program files (x86)",
    "programdata",
    "$recycle.bin",
    "system volume information",
    ".env",
    ".env.*",
    "*.pem",
    "*.key",
    "*.p12",
    "*.pfx",
    "*.sqlite",
    "*.db",
    "credentials",
    "secrets",
];
