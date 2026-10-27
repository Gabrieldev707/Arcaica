use crate::{
    domain::{AppError, AppResult},
    repositories::{agent, project},
};
use rusqlite::Connection;
pub fn editable_agent(conn: &Connection, id: &str) -> AppResult<()> {
    let a = agent::get(conn, id)?.ok_or(AppError::NotFound)?;
    if a.status == "ARCHIVED" {
        return Err(AppError::Conflict);
    }
    if let Some(p) = a.project_id.as_deref() {
        editable_project(conn, p)?;
    }
    Ok(())
}
pub fn editable_project(conn: &Connection, id: &str) -> AppResult<()> {
    match project::status(conn, id)?.as_deref() {
        None => Err(AppError::NotFound),
        Some("ARCHIVED") => Err(AppError::Conflict),
        _ => Ok(()),
    }
}
