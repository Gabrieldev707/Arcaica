use super::{commands::emit_change, error::AppErrorDto, BackendState};
use crate::{domain::Project, repositories::history, services::{DiscoveredProject, ProjectManifest, ProjectManifestService, ProjectSource}};
use tauri::State;

fn args(request: tauri::ipc::Request<'_>, allowed: &[&str]) -> Result<serde_json::Value, AppErrorDto> {
    let value = match request.body() { tauri::ipc::InvokeBody::Json(value) => value.clone(), _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")) };
    super::input::validate_args(&value, allowed)?;
    Ok(value)
}

/// Lists the root and its direct sub-folders with their contract status. Read-only.
#[tauri::command]
pub async fn discover_project_manifests(request: tauri::ipc::Request<'_>, state: State<'_, BackendState>) -> Result<Vec<DiscoveredProject>, AppErrorDto> {
    let value = args(request, &["root"])?;
    let root: String = super::input::field(&value, "root")?;
    state.db()?.run_service(move |conn| ProjectManifestService::discover(conn, &root)).await.map_err(Into::into)
}

/// Links one repository folder: creates or refreshes its Project in the room the contract names.
#[tauri::command]
pub async fn import_project_manifest(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<Project, AppErrorDto> {
    let value = args(request, &["dirPath"])?;
    let dir: String = super::input::field(&value, "dirPath")?;
    let (project, event) = state.db()?.run_service(move |conn| {
        let cursor = history::event_cursor(conn)?;
        let project = ProjectManifestService::import(conn, &dir)?;
        let event = history::latest_event_after(conn, cursor, Some(&project.id), None)?;
        Ok((project, event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app, event, &project.id, &["arcadia://project-changed"]);
    Ok(project)
}

#[tauri::command]
pub async fn list_project_manifests(state: State<'_, BackendState>) -> Result<Vec<ProjectSource>, AppErrorDto> {
    state.db()?.run_service(|conn| ProjectManifestService::list(conn)).await.map_err(Into::into)
}

/// Observes every linked repository (folder present, declared localhost port/URL answering) and stores the result.
#[tauri::command]
pub async fn check_project_health(state: State<'_, BackendState>) -> Result<Vec<ProjectSource>, AppErrorDto> {
    state.db()?.run_service(|conn| ProjectManifestService::check_health(conn)).await.map_err(Into::into)
}

/// Writes a starter `.arcadia/project.json` into a folder that has none. Explicit user action; never overwrites.
#[tauri::command]
pub async fn create_project_manifest(request: tauri::ipc::Request<'_>, state: State<'_, BackendState>) -> Result<String, AppErrorDto> {
    let value = args(request, &["dirPath", "manifest"])?;
    let dir: String = super::input::field(&value, "dirPath")?;
    let manifest: ProjectManifest = super::input::field(&value, "manifest")?;
    state.db()?.run_service(move |_| ProjectManifestService::create_manifest(&dir, &manifest)).await.map_err(Into::into)
}

// ------------------------------------------------------------------ contract commands

use crate::services::{CommandRun, ProjectCommandRunner, ProjectCommandService};
use tauri::Emitter;

fn command_error(e: crate::domain::AppError) -> AppErrorDto {
    match e {
        crate::domain::AppError::SourceChanged => AppErrorDto::new("SOURCE_CHANGED", "O contrato do projeto mudou depois do pedido. Peça para rodar de novo."),
        crate::domain::AppError::Conflict => AppErrorDto::new("CONFLICT", "Já existe um pedido aberto ou rodando para este comando."),
        crate::domain::AppError::NotFound => AppErrorDto::new("NOT_FOUND", "Comando ou projeto não encontrado no contrato."),
        crate::domain::AppError::InvalidState => AppErrorDto::new("INVALID_STATE", "O contrato do projeto está ausente ou inválido."),
        other => other.into(),
    }
}
fn notify(app: &tauri::AppHandle) -> std::sync::Arc<dyn Fn(&str) + Send + Sync> {
    let app = app.clone();
    std::sync::Arc::new(move |id: &str| {let _ = app.emit("arcadia://project-command-changed", serde_json::json!({"runId": id}));})
}

/// Ask to run a command from the project's contract. Creates a request waiting for the user's approval.
#[tauri::command]
pub async fn request_project_command(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<CommandRun, AppErrorDto> {
    let value = args(request, &["projectId", "commandKey"])?;
    let project_id: String = super::input::field(&value, "projectId")?;
    let key: String = super::input::field(&value, "commandKey")?;
    let run = state.db()?.run_service(move |conn| ProjectCommandService::request(conn, &project_id, &key, "USER", None)).await.map_err(command_error)?;
    notify(&app)(&run.id);
    Ok(run)
}

/// The user's decision on a request. Approving starts the command right away.
#[tauri::command]
pub async fn resolve_project_command(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>, runner: State<'_, ProjectCommandRunner>) -> Result<CommandRun, AppErrorDto> {
    let value = args(request, &["runId", "approve"])?;
    let id: String = super::input::field(&value, "runId")?;
    let approve: bool = super::input::field(&value, "approve")?;
    let db = state.db()?;
    let key = id.clone();
    let run = db.run_service(move |conn| ProjectCommandService::resolve(conn, &key, approve)).await.map_err(command_error)?;
    if !approve { notify(&app)(&run.id); return Ok(run); }
    let (runner, events) = (runner.inner().clone(), notify(&app));
    tokio::task::spawn_blocking(move || runner.start(&db, &id, events)).await.map_err(|_| AppErrorDto::new("BACKEND_ERROR", "Falha ao iniciar."))?.map_err(command_error)
}

#[tauri::command]
pub async fn stop_project_command(request: tauri::ipc::Request<'_>, runner: State<'_, ProjectCommandRunner>) -> Result<bool, AppErrorDto> {
    let value = args(request, &["runId"])?;
    let id: String = super::input::field(&value, "runId")?;
    Ok(runner.stop(&id))
}

/// Gives a linked repository its Agent (one per project, in the project's room, with a robot). Idempotent.
#[tauri::command]
pub async fn ensure_project_agent(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<crate::domain::Agent, AppErrorDto> {
    let value = args(request, &["projectId"])?;
    let project_id: String = super::input::field(&value, "projectId")?;
    let (agent, created, event) = state.db()?.run_service(move |conn| {
        let cursor = history::event_cursor(conn)?;
        let (agent, created) = crate::services::ProjectAgentService::ensure(conn, &project_id)?;
        let event = history::latest_event_after(conn, cursor, None, Some(&agent.id))?;
        Ok((agent, created, event))
    }).await.map_err(|e| match e {
        crate::domain::AppError::Unavailable => AppErrorDto::new("UNAVAILABLE", "Este projeto não tem contrato ligado."),
        other => other.into(),
    })?;
    if created { emit_change(&app, event, &agent.id, &["arcadia://agent-changed", "arcadia://presence-changed"]); }
    Ok(agent)
}

#[tauri::command]
pub async fn list_project_command_runs(request: tauri::ipc::Request<'_>, state: State<'_, BackendState>) -> Result<Vec<CommandRun>, AppErrorDto> {
    let value = args(request, &["projectId"])?;
    let project_id: String = super::input::field(&value, "projectId")?;
    state.db()?.run_service(move |conn| ProjectCommandService::list(conn, &project_id, 20)).await.map_err(command_error)
}

// ------------------------------------------------------------------ mail between project Agents

/// The whole log of messages between Agents, newest first.
#[tauri::command]
pub async fn list_agent_mail(request: tauri::ipc::Request<'_>, state: State<'_, BackendState>) -> Result<Vec<crate::services::AgentMessage>, AppErrorDto> {
    let value = args(request, &["limit"])?;
    let limit: Option<i64> = super::input::field(&value, "limit")?;
    state.db()?.run_service(move |conn| crate::services::AgentMailService::list(conn, limit.unwrap_or(100))).await.map_err(Into::into)
}

/// The user's decision on a message held for approval (the sender's agent.message rule is ASK).
#[tauri::command]
pub async fn resolve_agent_mail(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<crate::services::AgentMessage, AppErrorDto> {
    let value = args(request, &["messageId", "approve"])?;
    let id: String = super::input::field(&value, "messageId")?;
    let approve: bool = super::input::field(&value, "approve")?;
    let message = state.db()?.run_service(move |conn| crate::services::AgentMailService::resolve(conn, &id, approve)).await.map_err(|e| match e {
        crate::domain::AppError::Conflict => AppErrorDto::new("CONFLICT", "Esta mensagem já foi decidida."),
        other => other.into(),
    })?;
    let _ = app.emit("arcadia://agent-message-changed", serde_json::json!({"messageId": message.id}));
    Ok(message)
}

// ------------------------------------------------------------------ capabilities: project ↔ project

fn capability_error(e: crate::domain::AppError) -> AppErrorDto {
    match e {
        crate::domain::AppError::SourceChanged => AppErrorDto::new("SOURCE_CHANGED", "O contrato do fornecedor mudou. Releia o contrato e aprove a ligação de novo."),
        crate::domain::AppError::Conflict => AppErrorDto::new("CONFLICT", "Isto já foi decidido."),
        crate::domain::AppError::NotFound => AppErrorDto::new("NOT_FOUND", "Esta ligação não existe mais nos contratos."),
        other => other.into(),
    }
}
fn capability_notify(app: &tauri::AppHandle) -> std::sync::Arc<dyn Fn(&str) + Send + Sync> {
    let app = app.clone();
    std::sync::Arc::new(move |id: &str| {let _ = app.emit("arcadia://capability-changed", serde_json::json!({"id": id}));})
}

/// Needs ↔ provides among the linked projects, needs nobody provides, and recent capability calls.
#[tauri::command]
pub async fn get_capability_map(state: State<'_, BackendState>) -> Result<crate::services::CapabilityMap, AppErrorDto> {
    state.db()?.run_service(|conn| crate::services::CapabilityService::map(conn)).await.map_err(capability_error)
}

/// The user's decision on a link. Approving a link served over MCP starts the provider's server once to list tools.
#[tauri::command]
pub async fn decide_capability_link(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<LinkDecision, AppErrorDto> {
    let value = args(request, &["consumerProjectId", "providerProjectId", "capability", "approve"])?;
    let consumer: String = super::input::field(&value, "consumerProjectId")?;
    let provider: String = super::input::field(&value, "providerProjectId")?;
    let capability: String = super::input::field(&value, "capability")?;
    let approve: bool = super::input::field(&value, "approve")?;
    let db = state.db()?;
    let outcome = tokio::task::spawn_blocking(move || crate::services::CapabilityService::decide(&db, &consumer, &provider, &capability, approve))
        .await.map_err(|_| AppErrorDto::new("BACKEND_ERROR", "Falha ao decidir."))?.map_err(capability_error)?;
    Ok(match outcome {
        Ok(link) => { capability_notify(&app)(&link.capability); LinkDecision { link: Some(link), error: None } }
        Err(message) => LinkDecision { link: None, error: Some(message) },   // e.g. the MCP server did not start
    })
}
#[derive(serde::Serialize)]
pub struct LinkDecision { link: Option<crate::services::LinkView>, error: Option<String> }

/// The user's decision on one capability call. Approving runs it right away (on a worker thread).
#[tauri::command]
pub async fn resolve_capability_call(request: tauri::ipc::Request<'_>, app: tauri::AppHandle, state: State<'_, BackendState>) -> Result<crate::services::CallView, AppErrorDto> {
    let value = args(request, &["callId", "approve"])?;
    let id: String = super::input::field(&value, "callId")?;
    let approve: bool = super::input::field(&value, "approve")?;
    let db = state.db()?;
    let key = id.clone();
    let call = db.run_service(move |conn| crate::services::CapabilityService::resolve_call(conn, &key, approve)).await.map_err(capability_error)?;
    let events = capability_notify(&app);
    events(&call.id);
    if approve { std::thread::spawn(move || { let _ = crate::services::CapabilityService::run_call(&db, &id, events); }); }
    Ok(call)
}
