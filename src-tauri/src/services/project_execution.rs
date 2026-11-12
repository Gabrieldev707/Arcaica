use crate::{
    domain::{
        project_execution::{ProjectExecution, RunCursor},
        AppError, AppResult,
    },
    repositories::project_execution as repo,
    services::{
        access::AccessService, project_connection::ProjectConnectionService, CommandRun,
        ProjectCommandService, ProjectService,
    },
};
use rusqlite::Connection;
pub struct ProjectExecutionService;
impl ProjectExecutionService {
    pub fn snapshot(
        c: &Connection,
        actor: &str,
        project: &str,
        cursor: Option<&RunCursor>,
    ) -> AppResult<ProjectExecution> {
        AccessService::user(c, actor)?;
        crate::domain::validation::id(project)?;
        if let Some(cursor) = cursor {
            crate::domain::validation::id(&cursor.id)?;
            if cursor.created_at.len() > 64
                || chrono::DateTime::parse_from_rfc3339(&cursor.created_at).is_err()
            {
                return Err(AppError::InvalidInput);
            }
        }
        let tx = c.unchecked_transaction()?;
        let p = ProjectService::get(&tx, project)?;
        if let Some(cursor) = cursor {
            if !repo::cursor_exists(&tx, project, cursor)? {
                return Err(AppError::InvalidInput);
            }
        }
        let open_runs = repo::open(&tx, project)?;
        if open_runs.len() > 100 {
            return Err(AppError::InvalidState);
        }
        let mut history = repo::history(&tx, project, cursor)?;
        let next_cursor = if history.len() > 20 {
            history.truncate(20);
            history.last().map(|v| RunCursor {
                created_at: v.created_at.clone(),
                id: v.id.clone(),
            })
        } else {
            None
        };
        let result = ProjectExecution {
            project_id: p.id,
            project_status: p.status,
            contract: ProjectConnectionService::contract(&tx, project)?,
            open_runs,
            history,
            next_cursor,
        };
        tx.commit()?;
        Ok(result)
    }
    pub fn run(c: &Connection, actor: &str, project: &str, id: &str) -> AppResult<CommandRun> {
        AccessService::user(c, actor)?;
        crate::domain::validation::id(project)?;
        ProjectService::get(c, project)?;
        let run = ProjectCommandService::get(c, id)?;
        if run.project_id != project {
            return Err(AppError::NotFound);
        }
        Ok(run)
    }
}
