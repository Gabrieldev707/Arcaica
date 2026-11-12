mod agent;
pub mod access;
pub mod workspace;
pub mod monitoring;
pub mod project_memory;
pub mod knowledge;
pub mod knowledge_graph;
mod embodiment;
mod memory;
pub mod permission;
pub mod personal;
mod project;
mod skill;
pub mod validation;
pub use embodiment::AgentEmbodiment;

pub use agent::Agent;
pub use memory::MemoryEntry;
pub use project::Project;
pub use skill::Skill;

#[derive(Debug)]
pub enum AppError {
    InvalidInput,
    SourceChanged,
    NotFound,
    Conflict,
    Internal,
    Storage(rusqlite::Error),
    PermissionDenied,
    InvalidState,
    Runtime,
    Unavailable,
    SecretStoreUnavailable,
    AuthRequired,
}

impl From<rusqlite::Error> for AppError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Storage(error)
    }
}

pub mod knowledge_activity;
pub type AppResult<T> = Result<T, AppError>;

pub fn valid_name(name: &str) -> bool {
    let trimmed = name.trim();
    !trimmed.is_empty()
        && trimmed.chars().count() <= 120
        && name.len() <= 480
        && !name.chars().any(char::is_control)
}
pub mod index_coverage;

pub mod project_connection;

pub mod project_execution;

pub mod project_health;
