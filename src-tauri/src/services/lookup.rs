use crate::domain::{AppError, AppResult, MemoryEntry, Skill};
use crate::repositories::{history, memory, skill};
use rusqlite::Connection;

pub struct LookupService;

impl LookupService {
    pub fn memory(conn: &Connection, id: &str) -> AppResult<MemoryEntry> {
        crate::domain::validation::id(id)?;
        memory::get(conn, id)?
            .filter(|entry| entry.archived_at.is_none())
            .ok_or(AppError::NotFound)
    }
    pub fn activity(conn: &Connection, id: &str) -> AppResult<history::ActivitySummary> {
        crate::domain::validation::id(id)?;
        history::get_activity(conn, id)?.ok_or(AppError::NotFound)
    }
    pub fn skill(conn: &Connection, id: &str) -> AppResult<Skill> {
        crate::domain::validation::id(id)?;
        skill::get(conn, id)?.ok_or(AppError::NotFound)
    }
}
