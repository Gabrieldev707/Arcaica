use super::dto::BootstrapDto;
use super::notification::EventNotice;
use super::error::AppErrorDto;
use super::{BackendState, HealthDto};
use crate::domain::permission::Decision;
use crate::domain::permission::IntentContext;
use crate::domain::{Agent, MemoryEntry, Project, Skill};
use crate::repositories::{agent, history, permission, project, room, skill};
use crate::runtime::{MemoryReadOutcome, RuntimeManager};
use crate::services::LookupService;
use crate::services::RuntimeService;
use crate::services::SearchService;
use crate::services::{
    AgentService, MemoryService, PermissionService, ProjectService, SkillService,
};
use serde::{Deserialize, Serialize};
use tauri::{Emitter, State};

pub(super) fn emit_change(
    app: &tauri::AppHandle,
    event: Option<(String, String)>,
    entity_id: &str,
    channels: &[&str],
) {
    super::notification::emit(event, entity_id, channels, |channel, notice| app.emit(channel, notice));
}

#[tauri::command]
pub fn backend_health(state: State<'_, BackendState>) -> HealthDto {
    state.health()
}

#[tauri::command]
pub async fn global_search(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<crate::repositories::search::SearchHit>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["query", "limit"])?;
    let query: String = super::input::field(&args, "query")?;
    let limit: i64 = super::input::field(&args, "limit")?;
    if query.trim().is_empty()
        || query.chars().count() > 120
        || query.len() > 480
        || query.chars().any(char::is_control)
        || !(1..=50).contains(&limit)
    {
        return Err(AppErrorDto::new("VALIDATION", "Busca inválida."));
    }
    state
        .db()?
        .run_service(move |conn| SearchService::run(conn, &query, limit))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_memory(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<MemoryEntry, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    crate::domain::validation::id(&id).map_err(AppErrorDto::from)?;
    state
        .db()?
        .run_service(move |conn| LookupService::memory(conn, &id))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_activity(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<history::ActivitySummary, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    crate::domain::validation::id(&id).map_err(AppErrorDto::from)?;
    state
        .db()?
        .run_service(move |conn| LookupService::activity(conn, &id))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_skill(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Skill, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    crate::domain::validation::id(&id).map_err(AppErrorDto::from)?;
    state
        .db()?
        .run_service(move |conn| LookupService::skill(conn, &id))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_connection_catalog(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<'_, crate::services::connections::ConnectionRuntime<crate::secrets::WindowsCredentialSecretStore>>,
) -> Result<Vec<crate::services::connections::ConnectionDefinition>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &[])?;
    let configured=std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID").ok().is_some_and(|id|crate::services::google_oauth::valid_client_id(&id));
    let runtime=runtime.inner().clone();
    state.db()?.run_service(move |conn|crate::services::connections::catalog_for(conn,&runtime,configured)).await.map_err(Into::into)
}

#[tauri::command]
pub async fn get_connection_credential_status(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<'_, crate::services::connections::ConnectionRuntime<crate::secrets::WindowsCredentialSecretStore>>,
) -> Result<String, AppErrorDto> {
    let args = match request.body() { tauri::ipc::InvokeBody::Json(v) => v.clone(), _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")) };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&id).map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let runtime = runtime.inner().clone();
    state.db()?.run_service(move |conn| runtime.credential_status(conn, id).map(str::to_string).map_err(Into::into)).await.map_err(Into::into)
}

#[tauri::command]
pub async fn disconnect_connection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<'_, crate::services::connections::ConnectionRuntime<crate::secrets::WindowsCredentialSecretStore>>,
) -> Result<(), AppErrorDto> {
    let args = match request.body() { tauri::ipc::InvokeBody::Json(v) => v.clone(), _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")) };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&id).map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let runtime = runtime.inner().clone();
    state.db()?.run_service(move |conn| runtime.disconnect(conn, id).map_err(Into::into)).await.map_err(Into::into)
}

#[tauri::command]
pub async fn begin_google_calendar_connection(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    coordinator: State<'_, crate::services::google_auth_coordinator::GoogleAuthCoordinator>,
    runtime: State<'_, crate::services::connections::ConnectionRuntime<crate::secrets::WindowsCredentialSecretStore>>,
) -> Result<String, AppErrorDto> {
    use crate::services::{
        connections::GoogleConnectionAuthService,
        google_calendar::GoogleCalendarClient,
        google_connection::GoogleCalendarConnectionService,
        google_oauth::GoogleOAuthAttempt,
    };
    use tauri_plugin_opener::OpenerExt;
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &[])?;
    let client_id = std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID")
        .map_err(|_| AppErrorDto::new("OAUTH_CLIENT_NOT_CONFIGURED", "Google Calendar ainda não foi configurado neste aplicativo."))?;
    let client = GoogleCalendarClient::new(&client_id)
        .map_err(|_| AppErrorDto::new("OAUTH_CLIENT_NOT_CONFIGURED", "Google Calendar ainda não foi configurado neste aplicativo."))?;
    let permit = coordinator.acquire().ok_or_else(|| AppErrorDto::new("CONFLICT", "Uma autenticação já está em andamento."))?;
    let attempt = GoogleOAuthAttempt::bind(&client_id)
        .map_err(|_| AppErrorDto::new("UNAVAILABLE", "Não foi possível iniciar a autenticação local."))?;
    let db = state.db()?;
    let (id, cursor) = GoogleCalendarConnectionService::begin(&db).await.map_err(AppErrorDto::from)?;
    if app.opener().open_url(attempt.authorization_url(), None::<&str>).is_err() {
        let _ = db.run_service(move |conn| GoogleConnectionAuthService::error(conn, id)).await;
        return Err(AppErrorDto::new("UNAVAILABLE", "Não foi possível abrir o navegador."));
    }
    let id_text = id.to_string();
    let runtime = runtime.inner().clone();
    tauri::async_runtime::spawn(async move {
        GoogleCalendarConnectionService::finish(db, runtime, attempt, client, id, cursor).await;
        drop(permit);
    });
    Ok(id_text)
}

#[tauri::command]
pub async fn refresh_google_calendar_connection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<'_, crate::services::connections::ConnectionRuntime<crate::secrets::WindowsCredentialSecretStore>>,
) -> Result<String, AppErrorDto> {
    use crate::services::{google_calendar::GoogleCalendarClient, google_connection::GoogleCalendarConnectionService};
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let raw: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&raw).map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let client_id = std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID")
        .map_err(|_| AppErrorDto::new("OAUTH_CLIENT_NOT_CONFIGURED", "Google Calendar ainda não foi configurado neste aplicativo."))?;
    let client = GoogleCalendarClient::new(&client_id)
        .map_err(|_| AppErrorDto::new("OAUTH_CLIENT_NOT_CONFIGURED", "Google Calendar ainda não foi configurado neste aplicativo."))?;
    let db = state.db()?;
    let status = GoogleCalendarConnectionService::refresh(db, runtime.inner().clone(), client, id)
        .await.map_err(AppErrorDto::from)?;
    Ok(status.to_string())
}
#[tauri::command]
pub async fn get_bootstrap(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
) -> Result<BootstrapDto, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentOffset", "projectOffset"])?;
    let agent_offset: Option<i64> = super::input::field(&args, "agentOffset")?;
    let project_offset: Option<i64> = super::input::field(&args, "projectOffset")?;
    crate::domain::validation::page(100, agent_offset.unwrap_or(0)).map_err(AppErrorDto::from)?;
    crate::domain::validation::page(100, project_offset.unwrap_or(0)).map_err(AppErrorDto::from)?;
    get_bootstrap_impl(
        state,
        manager,
        agent_offset.unwrap_or(0),
        project_offset.unwrap_or(0),
    )
    .await
}

async fn get_bootstrap_impl(
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    agent_offset: i64,
    project_offset: i64,
) -> Result<BootstrapDto, AppErrorDto> {
    let mut data = state
        .db()?
        .run(move |conn| super::dto::build_bootstrap_page(conn, agent_offset, project_offset))
        .await
        .map_err(AppErrorDto::from)?;
    for a in &mut data.world_agents {
        a.current_room_id = manager.current_room(&a.agent_id, a.home_room_id.as_deref());
    }
    Ok(data)
}

#[tauri::command]
pub async fn list_rooms(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<room::RoomRecord>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &[])?;

    list_rooms_impl(state).await
}

async fn list_rooms_impl(
    state: State<'_, BackendState>,
) -> Result<Vec<room::RoomRecord>, AppErrorDto> {
    state
        .db()?
        .run(|conn| room::list(conn))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_projects(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<project::ProjectRecord>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["includeArchived", "limit", "offset"])?;
    let include_archived: bool = super::input::field(&args, "includeArchived")?;
    let limit: Option<i64> = super::input::field(&args, "limit")?;
    let offset: Option<i64> = super::input::field(&args, "offset")?;

    list_projects_impl(state, include_archived, limit, offset).await
}

async fn list_projects_impl(
    state: State<'_, BackendState>,
    include_archived: bool,
    limit: Option<i64>,
    offset: Option<i64>,
) -> Result<Vec<project::ProjectRecord>, AppErrorDto> {
    let limit = limit.unwrap_or(100);
    let offset = offset.unwrap_or(0);
    crate::domain::validation::page(limit, offset).map_err(AppErrorDto::from)?;
    state
        .db()?
        .run(move |conn| project::list_record_page(conn, include_archived, limit, offset))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_project(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<project::ProjectRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["projectId"])?;
    let project_id: String = super::input::field(&args, "projectId")?;
    crate::domain::validation::id(&project_id).map_err(AppErrorDto::from)?;

    get_project_impl(state, project_id).await
}

async fn get_project_impl(
    state: State<'_, BackendState>,
    project_id: String,
) -> Result<project::ProjectRecord, AppErrorDto> {
    state
        .db()?
        .run_service(move |conn| {
            project::get_record(conn, &project_id)?.ok_or(crate::domain::AppError::NotFound)
        })
        .await
        .map_err(Into::into)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UpdateProjectInput {
    pub expected_updated_at: String,
    pub project_id: String,
    pub name: String,
    pub room_ids: Vec<String>,
    pub default_room_id: Option<String>,
}

#[tauri::command]
pub async fn update_project(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Project, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: UpdateProjectInput = super::input::field(&args, "input")?;

    update_project_impl(app, state, input).await
}

async fn update_project_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: UpdateProjectInput,
) -> Result<Project, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = ProjectService::update_checked(
                conn,
                &input.project_id,
                &input.name,
                &input.room_ids,
                input.default_room_id.as_deref(),
                Some(&input.expected_updated_at),
            )?;
            let event = history::latest_event_after(conn, cursor, Some(&value.id), None)?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.id, &["arcadia://project-changed"]);
    Ok(value)
}

#[tauri::command]
pub async fn set_project_status(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Project, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["projectId", "status", "expectedUpdatedAt"])?;
    let project_id: String = super::input::field(&args, "projectId")?;
    crate::domain::validation::id(&project_id).map_err(AppErrorDto::from)?;
    let status: String = super::input::field(&args, "status")?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    set_project_status_impl(app, state, project_id, status, expected_updated_at).await
}

async fn set_project_status_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    project_id: String,
    status: String,
    expected_updated_at: String,
) -> Result<Project, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = ProjectService::set_status_checked(
                conn,
                &project_id,
                &status,
                Some(&expected_updated_at),
            )?;
            let event = history::latest_event_after(conn, cursor, Some(&value.id), None)?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        event,
        &value.id,
        &[
            "arcadia://project-changed",
            "arcadia://presence-changed",
            "arcadia://agent-changed",
        ],
    );
    Ok(value)
}

#[tauri::command]
pub async fn archive_project(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Project, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["projectId", "expectedUpdatedAt"])?;
    let project_id: String = super::input::field(&args, "projectId")?;
    crate::domain::validation::id(&project_id).map_err(AppErrorDto::from)?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    archive_project_impl(app, state, project_id, expected_updated_at).await
}

async fn archive_project_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    project_id: String,
    expected_updated_at: String,
) -> Result<Project, AppErrorDto> {
    set_project_status_impl(
        app,
        state,
        project_id,
        "ARCHIVED".into(),
        expected_updated_at,
    )
    .await
}

#[tauri::command]
pub async fn list_agents(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<agent::AgentRecord>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["includeArchived", "limit", "offset"])?;
    let include_archived: bool = super::input::field(&args, "includeArchived")?;
    let limit: Option<i64> = super::input::field(&args, "limit")?;
    let offset: Option<i64> = super::input::field(&args, "offset")?;

    list_agents_impl(state, include_archived, limit, offset).await
}

async fn list_agents_impl(
    state: State<'_, BackendState>,
    include_archived: bool,
    limit: Option<i64>,
    offset: Option<i64>,
) -> Result<Vec<agent::AgentRecord>, AppErrorDto> {
    let limit = limit.unwrap_or(100);
    let offset = offset.unwrap_or(0);
    crate::domain::validation::page(limit, offset).map_err(AppErrorDto::from)?;
    state
        .db()?
        .run(move |conn| agent::list_record_page(conn, include_archived, limit, offset))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_agent(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;

    get_agent_impl(state, agent_id).await
}

async fn get_agent_impl(
    state: State<'_, BackendState>,
    agent_id: String,
) -> Result<agent::AgentRecord, AppErrorDto> {
    state
        .db()?
        .run(move |conn| {
            agent::get_record(conn, &agent_id)
                .and_then(|v| v.ok_or(rusqlite::Error::QueryReturnedNoRows))
        })
        .await
        .map_err(Into::into)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UpdateAgentInput {
    pub expected_updated_at: String,
    pub agent_id: String,
    pub name: String,
    pub role: String,
    pub project_id: Option<String>,
    pub home_room_id: Option<String>,
}

#[tauri::command]
pub async fn update_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: UpdateAgentInput = super::input::field(&args, "input")?;

    update_agent_impl(app, state, input).await
}

async fn update_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: UpdateAgentInput,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            AgentService::update_checked(
                conn,
                &input.agent_id,
                &input.name,
                &input.role,
                input.project_id.as_deref(),
                input.home_room_id.as_deref(),
                Some(&input.expected_updated_at),
            )?;
            let value = agent::get_record(conn, &input.agent_id)?
                .ok_or(crate::domain::AppError::NotFound)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&input.agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent.id, &["arcadia://agent-changed"]);
    Ok(value)
}

#[tauri::command]
pub async fn set_agent_home_room(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "homeRoomId", "expectedUpdatedAt"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let home_room_id: Option<String> = super::input::field(&args, "homeRoomId")?;
    crate::domain::validation::optional_id(home_room_id.as_deref()).map_err(AppErrorDto::from)?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    set_agent_home_room_impl(app, state, agent_id, home_room_id, expected_updated_at).await
}

async fn set_agent_home_room_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
    home_room_id: Option<String>,
    expected_updated_at: String,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = AgentService::set_home_room_checked(
                conn,
                &agent_id,
                home_room_id.as_deref(),
                Some(&expected_updated_at),
            )?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.id, &["arcadia://agent-changed"]);
    Ok(value)
}

#[tauri::command]
pub async fn archive_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "expectedUpdatedAt"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    archive_agent_impl(app, state, manager, agent_id, expected_updated_at).await
}

async fn archive_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    agent_id: String,
    expected_updated_at: String,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = AgentService::archive_checked(conn, &agent_id, Some(&expected_updated_at))?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    manager.clear(&value.id);
    emit_change(
        &app,
        event,
        &value.id,
        &["arcadia://agent-changed", "arcadia://presence-changed"],
    );
    Ok(value)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateProjectInput {
    pub name: String,
    pub room_ids: Vec<String>,
    pub default_room_id: Option<String>,
}

#[tauri::command]
pub async fn create_project(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Project, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: CreateProjectInput = super::input::field(&args, "input")?;

    create_project_impl(app, state, input).await
}

async fn create_project_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: CreateProjectInput,
) -> Result<Project, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = ProjectService::create(
                conn,
                &input.name,
                &input.room_ids,
                input.default_room_id.as_deref(),
            )?;
            let event = history::latest_event_after(conn, cursor, Some(&value.id), None)?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.id, &["arcadia://project-changed"]);
    Ok(value)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateAgentInput {
    #[serde(default)]
    pub with_embodiment: bool,
    pub name: String,
    pub role: String,
    pub project_id: Option<String>,
    pub home_room_id: Option<String>,
}

#[tauri::command]
pub async fn create_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: CreateAgentInput = super::input::field(&args, "input")?;

    create_agent_impl(app, state, input).await
}

async fn create_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: CreateAgentInput,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = crate::services::EmbodimentService::create_agent(
                conn,
                &input.name,
                &input.role,
                input.project_id.as_deref(),
                input.home_room_id.as_deref(),
                input.with_embodiment,
            )?;
            let event = history::latest_event_after(conn, cursor, None, Some(&value.id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        event,
        &value.id,
        &["arcadia://agent-changed", "arcadia://presence-changed"],
    );
    Ok(value)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SaveAgentInput {
    pub expected_updated_at: String,
    pub agent_id: String,
    pub name: String,
    pub shell_color: String,
    pub accent_color: String,
    pub led_color: String,
    pub finish: String,
    pub expression_preset: String,
    pub variant: String,
    pub accessory: String,
}

#[tauri::command]
pub async fn save_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: SaveAgentInput = super::input::field(&args, "input")?;

    save_agent_impl(app, state, input).await
}

async fn save_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: SaveAgentInput,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            AgentService::save_bay_checked(
                conn,
                &input.agent_id,
                &input.name,
                &input.shell_color,
                &input.accent_color,
                &input.led_color,
                &input.finish,
                &input.expression_preset,
                &input.variant,
                &input.accessory,
                Some(&input.expected_updated_at),
            )?;
            let value = agent::get_record(conn, &input.agent_id)?
                .ok_or(crate::domain::AppError::NotFound)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&input.agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent.id, &["arcadia://agent-changed"]);
    Ok(value)
}

#[tauri::command]
pub async fn save_agent_profile(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "name", "expectedUpdatedAt"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let name: String = super::input::field(&args, "name")?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    save_agent_profile_impl(app, state, agent_id, name, expected_updated_at).await
}

async fn save_agent_profile_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
    name: String,
    expected_updated_at: String,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let current =
                agent::get_record(conn, &agent_id)?.ok_or(crate::domain::AppError::NotFound)?;
            AgentService::save_bay_checked(
                conn,
                &agent_id,
                &name,
                &current.shell_color,
                &current.accent_color,
                &current.led_color,
                &current.finish,
                &current.expression_preset,
                &current.variant,
                &current.accessory,
                Some(&expected_updated_at),
            )?;
            let value =
                agent::get_record(conn, &agent_id)?.ok_or(crate::domain::AppError::NotFound)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent.id, &["arcadia://agent-changed"]);
    Ok(value)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SaveAppearanceInput {
    pub expected_updated_at: String,
    pub agent_id: String,
    pub shell_color: String,
    pub accent_color: String,
    pub led_color: String,
    pub finish: String,
    pub expression_preset: String,
    pub variant: String,
    pub accessory: String,
}

#[tauri::command]
pub async fn save_agent_appearance(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: SaveAppearanceInput = super::input::field(&args, "input")?;

    save_agent_appearance_impl(app, state, input).await
}

async fn save_agent_appearance_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: SaveAppearanceInput,
) -> Result<agent::AgentRecord, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let current = agent::get_record(conn, &input.agent_id)?
                .ok_or(crate::domain::AppError::NotFound)?;
            AgentService::save_bay_checked(
                conn,
                &input.agent_id,
                &current.agent.name,
                &input.shell_color,
                &input.accent_color,
                &input.led_color,
                &input.finish,
                &input.expression_preset,
                &input.variant,
                &input.accessory,
                Some(&input.expected_updated_at),
            )?;
            let value = agent::get_record(conn, &input.agent_id)?
                .ok_or(crate::domain::AppError::NotFound)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&input.agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent.id, &["arcadia://agent-changed"]);
    Ok(value)
}

#[tauri::command]
pub async fn list_skills(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<Skill>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["limit", "offset"])?;
    let limit: Option<i64> = super::input::field(&args, "limit")?;
    let offset: Option<i64> = super::input::field(&args, "offset")?;
    crate::domain::validation::page(limit.unwrap_or(100), offset.unwrap_or(0))
        .map_err(AppErrorDto::from)?;
    list_skills_impl(state, limit.unwrap_or(100), offset.unwrap_or(0)).await
}

async fn list_skills_impl(
    state: State<'_, BackendState>,
    limit: i64,
    offset: i64,
) -> Result<Vec<Skill>, AppErrorDto> {
    state
        .db()?
        .run_service(move |conn| SkillService::list_page(conn, limit, offset))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_agent_skills(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<skill::AgentSkillRecord>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "catalogOffset"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let catalog_offset: Option<i64> = super::input::field(&args, "catalogOffset")?;
    crate::domain::validation::page(100, catalog_offset.unwrap_or(0)).map_err(AppErrorDto::from)?;
    list_agent_skills_impl(state, agent_id, catalog_offset).await
}

async fn list_agent_skills_impl(
    state: State<'_, BackendState>,
    agent_id: String,
    catalog_offset: Option<i64>,
) -> Result<Vec<skill::AgentSkillRecord>, AppErrorDto> {
    state
        .db()?
        .run(move |conn| match catalog_offset {
            Some(offset) => skill::list_for_catalog_page(conn, &agent_id, 100, offset),
            None => skill::list_for_agent(conn, &agent_id),
        })
        .await
        .map_err(Into::into)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateSkillInput {
    pub key: String,
    pub name: String,
    pub description: String,
}

#[tauri::command]
pub async fn create_skill(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Skill, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: CreateSkillInput = super::input::field(&args, "input")?;

    create_skill_impl(app, state, input).await
}

async fn create_skill_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: CreateSkillInput,
) -> Result<Skill, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value =
                SkillService::create_custom(conn, &input.key, &input.name, &input.description)?;
            let event = history::latest_event_after(conn, cursor, None, None)?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.id, &[]);
    Ok(value)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SetAgentSkillInput {
    pub agent_id: String,
    pub skill_id: String,
    pub enabled: bool,
    pub priority: i64,
    pub config_json: Option<String>,
}

#[tauri::command]
pub async fn set_agent_skill(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: SetAgentSkillInput = super::input::field(&args, "input")?;

    set_agent_skill_impl(app, state, input).await
}

async fn set_agent_skill_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: SetAgentSkillInput,
) -> Result<(), AppErrorDto> {
    let (agent_id, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            SkillService::set_for_agent(
                conn,
                &input.agent_id,
                &input.skill_id,
                input.enabled,
                input.priority,
                input.config_json.as_deref(),
            )?;
            let event = history::latest_event_after(conn, cursor, None, Some(&input.agent_id))?;
            Ok((input.agent_id, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &agent_id, &["arcadia://agent-changed"]);
    Ok(())
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RuleInput {
    pub agent_id: Option<String>,
    pub project_id: Option<String>,
    pub capability_key: String,
    pub scope_key: String,
    pub decision: String,
}

#[tauri::command]
pub async fn set_permission_rule(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: RuleInput = super::input::field(&args, "input")?;

    set_permission_rule_impl(app, state, input).await
}

async fn set_permission_rule_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: RuleInput,
) -> Result<(), AppErrorDto> {
    let (entity_id, is_agent, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            PermissionService::set_rule(
                conn,
                input.agent_id.as_deref(),
                input.project_id.as_deref(),
                &input.capability_key,
                &input.scope_key,
                &input.decision,
            )?;
            let event = history::latest_event_after(
                conn,
                cursor,
                input.project_id.as_deref(),
                input.agent_id.as_deref(),
            )?;
            let is_agent = input.agent_id.is_some();
            Ok((
                input.agent_id.or(input.project_id).unwrap_or_default(),
                is_agent,
                event,
            ))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        event,
        &entity_id,
        &[if is_agent {
            "arcadia://agent-changed"
        } else {
            "arcadia://project-changed"
        }],
    );
    Ok(())
}

#[tauri::command]
pub async fn check_permission(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Decision, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(
        &args,
        &["agentId", "projectId", "capabilityKey", "scopeKey"],
    )?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let project_id: Option<String> = super::input::field(&args, "projectId")?;
    crate::domain::validation::optional_id(project_id.as_deref()).map_err(AppErrorDto::from)?;
    let capability_key: String = super::input::field(&args, "capabilityKey")?;
    let scope_key: String = super::input::field(&args, "scopeKey")?;

    check_permission_impl(state, agent_id, project_id, capability_key, scope_key).await
}

async fn check_permission_impl(
    state: State<'_, BackendState>,
    agent_id: String,
    project_id: Option<String>,
    capability_key: String,
    scope_key: String,
) -> Result<Decision, AppErrorDto> {
    state
        .db()?
        .run_service(move |conn| {
            PermissionService::evaluate(
                conn,
                &agent_id,
                project_id.as_deref(),
                &capability_key,
                &scope_key,
            )
        })
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_permission_rules(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<permission::PermissionRuleRecord>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "projectId"])?;
    let agent_id: Option<String> = super::input::field(&args, "agentId")?;
    crate::domain::validation::optional_id(agent_id.as_deref()).map_err(AppErrorDto::from)?;
    let project_id: Option<String> = super::input::field(&args, "projectId")?;
    crate::domain::validation::optional_id(project_id.as_deref()).map_err(AppErrorDto::from)?;

    get_permission_rules_impl(state, agent_id, project_id).await
}

async fn get_permission_rules_impl(
    state: State<'_, BackendState>,
    agent_id: Option<String>,
    project_id: Option<String>,
) -> Result<Vec<permission::PermissionRuleRecord>, AppErrorDto> {
    state
        .db()?
        .run(move |conn| permission::list_rules(conn, agent_id.as_deref(), project_id.as_deref()))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_approval_requests(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<crate::domain::permission::ApprovalRequest>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;

    list_approval_requests_impl(state, agent_id).await
}

async fn list_approval_requests_impl(
    state: State<'_, BackendState>,
    agent_id: String,
) -> Result<Vec<crate::domain::permission::ApprovalRequest>, AppErrorDto> {
    state
        .db()?
        .run(move |conn| permission::list_approvals(conn, &agent_id))
        .await
        .map_err(Into::into)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CreateMemoryInput {
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub kind: String,
    pub content: String,
    pub source: String,
    pub source_event_id: Option<String>,
    pub confidence: Option<f64>,
}

#[tauri::command]
pub async fn create_memory(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<MemoryEntry, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["input"])?;
    let input: CreateMemoryInput = super::input::field(&args, "input")?;

    create_memory_impl(app, state, input).await
}

async fn create_memory_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    input: CreateMemoryInput,
) -> Result<MemoryEntry, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            if input.source != "USER" {
                return Err(crate::domain::AppError::InvalidInput);
            }
            let value = MemoryService::create_with_confidence(
                conn,
                input.project_id.as_deref(),
                input.agent_id.as_deref(),
                &input.kind,
                &input.content,
                &input.source,
                input.source_event_id.as_deref(),
                input.confidence,
            )?;
            let event = history::latest_event_after(
                conn,
                cursor,
                value.project_id.as_deref(),
                value.agent_id.as_deref(),
            )?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.id, &[]);
    Ok(value)
}

#[tauri::command]
pub async fn archive_memory(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    crate::domain::validation::id(&id).map_err(AppErrorDto::from)?;

    archive_memory_impl(app, state, id).await
}

async fn archive_memory_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    id: String,
) -> Result<(), AppErrorDto> {
    let (entity_id, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            MemoryService::archive(conn, &id)?;
            let event = history::latest_event_after(conn, cursor, None, None)?;
            Ok((id, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &entity_id, &[]);
    Ok(())
}

#[tauri::command]
pub async fn list_memory(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<MemoryEntry>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(
        &args,
        &["projectId", "agentId", "includeArchived", "limit", "offset"],
    )?;
    let project_id: Option<String> = super::input::field(&args, "projectId")?;
    crate::domain::validation::optional_id(project_id.as_deref()).map_err(AppErrorDto::from)?;
    let agent_id: Option<String> = super::input::field(&args, "agentId")?;
    crate::domain::validation::optional_id(agent_id.as_deref()).map_err(AppErrorDto::from)?;
    let include_archived: bool = super::input::field(&args, "includeArchived")?;
    let limit: i64 = super::input::field(&args, "limit")?;
    let offset: i64 = super::input::field(&args, "offset")?;

    list_memory_impl(state, project_id, agent_id, include_archived, limit, offset).await
}

async fn list_memory_impl(
    state: State<'_, BackendState>,
    project_id: Option<String>,
    agent_id: Option<String>,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> Result<Vec<MemoryEntry>, AppErrorDto> {
    state
        .db()?
        .run_service(move |conn| {
            MemoryService::list(
                conn,
                project_id.as_deref(),
                agent_id.as_deref(),
                include_archived,
                limit,
                offset,
            )
        })
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_activities(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<history::ActivitySummary>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&args, "limit")?;
    let offset: i64 = super::input::field(&args, "offset")?;

    list_activities_impl(state, limit, offset).await
}

async fn list_activities_impl(
    state: State<'_, BackendState>,
    limit: i64,
    offset: i64,
) -> Result<Vec<history::ActivitySummary>, AppErrorDto> {
    if crate::domain::validation::page(limit, offset).is_err() {
        return Err(AppErrorDto::new("VALIDATION", "Paginação inválida."));
    }
    state
        .db()?
        .run(move |conn| history::list_activities(conn, limit, offset))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_events(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<history::EventSummary>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&args, "limit")?;
    let offset: i64 = super::input::field(&args, "offset")?;

    list_events_impl(state, limit, offset).await
}

async fn list_events_impl(
    state: State<'_, BackendState>,
    limit: i64,
    offset: i64,
) -> Result<Vec<history::EventSummary>, AppErrorDto> {
    if crate::domain::validation::page(limit, offset).is_err() {
        return Err(AppErrorDto::new("VALIDATION", "Paginação inválida."));
    }
    state
        .db()?
        .run(move |conn| history::list_events(conn, limit, offset))
        .await
        .map_err(Into::into)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RuntimeStateDto {
    pub agent_id: String,
    pub runtime_state: String,
    pub presence: String,
    pub current_room_id: Option<String>,
}

#[tauri::command]
pub async fn get_runtime_state(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
) -> Result<RuntimeStateDto, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;

    get_runtime_state_impl(state, manager, agent_id).await
}

async fn get_runtime_state_impl(
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    agent_id: String,
) -> Result<RuntimeStateDto, AppErrorDto> {
    let record = state
        .db()?
        .run(move |conn| {
            agent::get_record(conn, &agent_id)
                .and_then(|v| v.ok_or(rusqlite::Error::QueryReturnedNoRows))
        })
        .await
        .map_err(AppErrorDto::from)?;
    Ok(RuntimeStateDto {
        agent_id: record.agent.id.clone(),
        runtime_state: record.agent.runtime_state,
        presence: record.presence,
        current_room_id: manager
            .current_room(&record.agent.id, record.agent.home_room_id.as_deref()),
    })
}

#[tauri::command]
pub async fn start_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;

    start_agent_impl(app, state, agent_id).await
}

async fn start_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = RuntimeService::start(conn, &agent_id)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        event,
        &value.id,
        &["arcadia://presence-changed", "arcadia://agent-changed"],
    );
    Ok(value)
}

#[tauri::command]
pub async fn stop_agent(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    chat_manager: State<'_, crate::runtime::ChatGenerationManager>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    chat_manager.cancel_agent(&agent_id);

    stop_agent_impl(app, state, manager, agent_id).await
}

async fn stop_agent_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    agent_id: String,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = RuntimeService::stop(conn, &agent_id)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    manager.clear(&value.id);
    emit_change(
        &app,
        event,
        &value.id,
        &["arcadia://presence-changed", "arcadia://agent-changed"],
    );
    Ok(value)
}

#[tauri::command]
pub async fn run_agent_memory_read(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<MemoryReadOutcome, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "projectScope"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let project_scope: bool = super::input::field(&args, "projectScope")?;

    run_agent_memory_read_impl(app, state, agent_id, project_scope).await
}

async fn run_agent_memory_read_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
    project_scope: bool,
) -> Result<MemoryReadOutcome, AppErrorDto> {
    let (outcome, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let outcome = RuntimeService::run_memory_read(conn, &agent_id, project_scope)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((outcome, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    if let Some((event_id, occurred_at)) = event {
        let entity_id = match &outcome {
            MemoryReadOutcome::Pending { context, .. } => context.agent_id.clone(),
            _ => String::new(),
        };
        let _ = app.emit(
            "arcadia://activity-created",
            EventNotice {
                event_id,
                entity_id,
                occurred_at,
            },
        );
    }
    Ok(outcome)
}

#[tauri::command]
pub async fn resume_agent_memory_read(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<MemoryReadOutcome, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["context"])?;
    let context: IntentContext = super::input::field(&args, "context")?;

    resume_agent_memory_read_impl(app, state, context).await
}

async fn resume_agent_memory_read_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    context: IntentContext,
) -> Result<MemoryReadOutcome, AppErrorDto> {
    let agent_id = context.agent_id.clone();
    let (outcome, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let outcome = RuntimeService::resume_memory_read(conn, &context)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((outcome, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    if let Some((event_id, occurred_at)) = event {
        let _ = app.emit(
            "arcadia://activity-created",
            EventNotice {
                event_id,
                entity_id: String::new(),
                occurred_at,
            },
        );
    }
    Ok(outcome)
}

#[tauri::command]
pub async fn resolve_approval_request(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(
        &args,
        &["requestId", "operationId", "contextToken", "approve"],
    )?;
    let request_id: String = super::input::field(&args, "requestId")?;
    crate::domain::validation::id(&request_id).map_err(AppErrorDto::from)?;
    let operation_id: String = super::input::field(&args, "operationId")?;
    crate::domain::validation::id(&operation_id).map_err(AppErrorDto::from)?;
    let context_token: String = super::input::field(&args, "contextToken")?;
    let approve: bool = super::input::field(&args, "approve")?;

    resolve_approval_request_impl(app, state, request_id, operation_id, context_token, approve)
        .await
}

async fn resolve_approval_request_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    request_id: String,
    operation_id: String,
    context_token: String,
    approve: bool,
) -> Result<(), AppErrorDto> {
    let (entity_id, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            PermissionService::resolve(conn, &request_id, &operation_id, &context_token, approve)?;
            let event = history::latest_event_after(conn, cursor, None, None)?;
            Ok((request_id, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &entity_id, &[]);
    Ok(())
}

#[tauri::command]
pub async fn ensure_agent_embodiment(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<crate::domain::AgentEmbodiment, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;

    ensure_agent_embodiment_impl(app, state, agent_id).await
}

async fn ensure_agent_embodiment_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
) -> Result<crate::domain::AgentEmbodiment, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = crate::services::EmbodimentService::ensure(conn, &agent_id)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent_id, &["arcadia://agent-changed"]);
    Ok(value)
}
#[tauri::command]
pub async fn set_agent_embodiment_enabled(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<crate::domain::AgentEmbodiment, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "enabled"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let enabled: bool = super::input::field(&args, "enabled")?;

    set_agent_embodiment_enabled_impl(app, state, agent_id, enabled).await
}

async fn set_agent_embodiment_enabled_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    agent_id: String,
    enabled: bool,
) -> Result<crate::domain::AgentEmbodiment, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = crate::services::EmbodimentService::set_enabled(conn, &agent_id, enabled)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, event, &value.agent_id, &["arcadia://agent-changed"]);
    Ok(value)
}
#[tauri::command]
pub async fn set_agent_status(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
) -> Result<Agent, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["agentId", "status", "expectedUpdatedAt"])?;
    let agent_id: String = super::input::field(&args, "agentId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    let status: String = super::input::field(&args, "status")?;
    let expected_updated_at: String = super::input::field(&args, "expectedUpdatedAt")?;

    set_agent_status_impl(app, state, manager, agent_id, status, expected_updated_at).await
}

async fn set_agent_status_impl(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    manager: State<'_, RuntimeManager>,
    agent_id: String,
    status: String,
    expected_updated_at: String,
) -> Result<Agent, AppErrorDto> {
    let (value, event) = state
        .db()?
        .run_service(move |conn| {
            let cursor = history::event_cursor(conn)?;
            let value = AgentService::set_status(conn, &agent_id, &status, &expected_updated_at)?;
            let event = history::latest_event_after(conn, cursor, None, Some(&agent_id))?;
            Ok((value, event))
        })
        .await
        .map_err(AppErrorDto::from)?;
    manager.clear(&value.id);
    emit_change(
        &app,
        event,
        &value.id,
        &["arcadia://agent-changed", "arcadia://presence-changed"],
    );
    Ok(value)
}
