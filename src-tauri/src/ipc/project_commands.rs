use super::{error::AppErrorDto, BackendState};
use tauri::State;
fn args(
    request: tauri::ipc::Request<'_>,
    allowed: &[&str],
) -> Result<serde_json::Value, AppErrorDto> {
    let value = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&value, allowed)?;
    Ok(value)
}

// ------------------------------------------------------------------ contract commands

use crate::services::{CommandRun, ProjectCommandRunner, ProjectCommandService};
use tauri::Emitter;

fn command_error(e: crate::domain::AppError) -> AppErrorDto {
    match e {
        crate::domain::AppError::SourceChanged => AppErrorDto::new(
            "SOURCE_CHANGED",
            "O contrato do projeto mudou depois do pedido. Peça para rodar de novo.",
        ),
        crate::domain::AppError::Conflict => AppErrorDto::new(
            "CONFLICT",
            "Já existe um pedido aberto ou rodando para este comando.",
        ),
        crate::domain::AppError::NotFound => AppErrorDto::new(
            "NOT_FOUND",
            "Comando ou projeto não encontrado no contrato.",
        ),
        crate::domain::AppError::InvalidState => AppErrorDto::new(
            "INVALID_STATE",
            "O contrato do projeto está ausente ou inválido.",
        ),
        other => other.into(),
    }
}
fn notify(app: &tauri::AppHandle, project_id: &str) -> std::sync::Arc<dyn Fn(&str) + Send + Sync> {
    let app = app.clone();
    let project_id = project_id.to_owned();
    std::sync::Arc::new(move |id: &str| {
        let _ = app.emit(
            "arcadia://project-command-changed",
            serde_json::json!({"runId": id,"projectId":project_id}),
        );
    })
}

/// Ask to run a command from the project's contract. Creates a request waiting for the user's approval.
#[tauri::command]
pub async fn request_project_command(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<CommandRun, AppErrorDto> {
    let value = args(request, &["projectId", "commandKey"])?;
    let project_id: String = super::input::field(&value, "projectId")?;
    let key: String = super::input::field(&value, "commandKey")?;
    let run = state
        .db()?
        .run_service(move |conn| {
            ProjectCommandService::request(conn, &project_id, &key, "USER", None)
        })
        .await
        .map_err(command_error)?;
    notify(&app, &run.project_id)(&run.id);
    Ok(run)
}

/// The user's decision on a request. Approving starts the command right away.
#[tauri::command]
pub async fn resolve_project_command(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    runner: State<'_, ProjectCommandRunner>,
) -> Result<CommandRun, AppErrorDto> {
    let value = args(request, &["runId", "approve"])?;
    let id: String = super::input::field(&value, "runId")?;
    let approve: bool = super::input::field(&value, "approve")?;
    let db = state.db()?;
    let key = id.clone();
    let run = db
        .run_service(move |conn| ProjectCommandService::resolve(conn, &key, approve))
        .await
        .map_err(command_error)?;
    if !approve {
        notify(&app, &run.project_id)(&run.id);
        return Ok(run);
    }
    let (runner, events) = (runner.inner().clone(), notify(&app, &run.project_id));
    tokio::task::spawn_blocking(move || runner.start(&db, &id, events))
        .await
        .map_err(|_| AppErrorDto::new("BACKEND_ERROR", "Falha ao iniciar."))?
        .map_err(command_error)
}

#[tauri::command]
pub async fn stop_project_command(
    request: tauri::ipc::Request<'_>,
    runner: State<'_, ProjectCommandRunner>,
) -> Result<bool, AppErrorDto> {
    let value = args(request, &["runId"])?;
    let id: String = super::input::field(&value, "runId")?;
    Ok(runner.stop(&id))
}

#[tauri::command]
pub async fn list_project_command_runs(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<CommandRun>, AppErrorDto> {
    let value = args(request, &["projectId"])?;
    let project_id: String = super::input::field(&value, "projectId")?;
    state
        .db()?
        .run_service(move |conn| ProjectCommandService::list(conn, &project_id, 20))
        .await
        .map_err(command_error)
}
