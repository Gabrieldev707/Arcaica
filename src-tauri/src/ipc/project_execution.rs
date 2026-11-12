use super::{error::AppErrorDto, BackendState};
use crate::{
    domain::{
        access::LOCAL_USER,
        project_execution::{ProjectExecution, RunCursor},
    },
    services::{project_execution::ProjectExecutionService, CommandRun},
};
use tauri::State;
fn args(
    request: tauri::ipc::Request<'_>,
    allowed: &[&str],
) -> Result<serde_json::Value, AppErrorDto> {
    let value = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&value, allowed)?;
    Ok(value)
}
#[tauri::command]
pub async fn get_project_execution(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<ProjectExecution, AppErrorDto> {
    let value = args(request, &["projectId", "cursor"])?;
    let project: String = super::input::field(&value, "projectId")?;
    let cursor: Option<RunCursor> = super::input::field(&value, "cursor")?;
    state
        .db()?
        .run_service(move |c| {
            ProjectExecutionService::snapshot(c, LOCAL_USER, &project, cursor.as_ref())
        })
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_project_command_run(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<CommandRun, AppErrorDto> {
    let value = args(request, &["projectId", "runId"])?;
    let project: String = super::input::field(&value, "projectId")?;
    let id: String = super::input::field(&value, "runId")?;
    state
        .db()?
        .run_service(move |c| ProjectExecutionService::run(c, LOCAL_USER, &project, &id))
        .await
        .map_err(Into::into)
}
