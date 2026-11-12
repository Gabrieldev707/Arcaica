//! Connection and OAuth IPC. Credentials never return through this boundary.
use super::{error::AppErrorDto, BackendState};
use tauri::State;
#[tauri::command]
pub async fn list_connection_catalog(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<
        '_,
        crate::services::connections::ConnectionRuntime<
            crate::secrets::WindowsCredentialSecretStore,
        >,
    >,
) -> Result<Vec<crate::services::connections::ConnectionDefinition>, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &[])?;
    let configured = std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID")
        .ok()
        .is_some_and(|id| crate::services::google_oauth::valid_client_id(&id));
    let runtime = runtime.inner().clone();
    state
        .db()?
        .run_service(move |conn| {
            crate::services::connections::catalog_for(conn, &runtime, configured)
        })
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_connection_credential_status(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<
        '_,
        crate::services::connections::ConnectionRuntime<
            crate::secrets::WindowsCredentialSecretStore,
        >,
    >,
) -> Result<String, AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&id)
        .map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let runtime = runtime.inner().clone();
    state
        .db()?
        .run_service(move |conn| {
            runtime
                .credential_status(conn, id)
                .map(str::to_string)
                .map_err(Into::into)
        })
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn disconnect_connection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<
        '_,
        crate::services::connections::ConnectionRuntime<
            crate::secrets::WindowsCredentialSecretStore,
        >,
    >,
) -> Result<(), AppErrorDto> {
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let id: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&id)
        .map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let runtime = runtime.inner().clone();
    state
        .db()?
        .run_service(move |conn| runtime.disconnect(conn, id).map_err(Into::into))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn begin_google_calendar_connection(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
    coordinator: State<'_, crate::services::google_auth_coordinator::GoogleAuthCoordinator>,
    runtime: State<
        '_,
        crate::services::connections::ConnectionRuntime<
            crate::secrets::WindowsCredentialSecretStore,
        >,
    >,
) -> Result<String, AppErrorDto> {
    use crate::services::{
        connections::GoogleConnectionAuthService, google_calendar::GoogleCalendarClient,
        google_connection::GoogleCalendarConnectionService, google_oauth::GoogleOAuthAttempt,
    };
    use tauri_plugin_opener::OpenerExt;
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &[])?;
    let client_id = std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID").map_err(|_| {
        AppErrorDto::new(
            "OAUTH_CLIENT_NOT_CONFIGURED",
            "Google Calendar ainda não foi configurado neste aplicativo.",
        )
    })?;
    let client = GoogleCalendarClient::new(&client_id).map_err(|_| {
        AppErrorDto::new(
            "OAUTH_CLIENT_NOT_CONFIGURED",
            "Google Calendar ainda não foi configurado neste aplicativo.",
        )
    })?;
    let permit = coordinator
        .acquire()
        .ok_or_else(|| AppErrorDto::new("CONFLICT", "Uma autenticação já está em andamento."))?;
    let attempt = GoogleOAuthAttempt::bind(&client_id).map_err(|_| {
        AppErrorDto::new(
            "UNAVAILABLE",
            "Não foi possível iniciar a autenticação local.",
        )
    })?;
    let db = state.db()?;
    let (id, cursor, revision) = GoogleCalendarConnectionService::begin(&db)
        .await
        .map_err(AppErrorDto::from)?;
    if app
        .opener()
        .open_url(attempt.authorization_url(), None::<&str>)
        .is_err()
    {
        let _ = db
            .run_service(move |conn| GoogleConnectionAuthService::error(conn, id))
            .await;
        return Err(AppErrorDto::new(
            "UNAVAILABLE",
            "Não foi possível abrir o navegador.",
        ));
    }
    let id_text = id.to_string();
    let runtime = runtime.inner().clone();
    tauri::async_runtime::spawn(async move {
        GoogleCalendarConnectionService::finish(db, runtime, attempt, client, id, cursor, revision)
            .await;
        drop(permit);
    });
    Ok(id_text)
}

#[tauri::command]
pub async fn refresh_google_calendar_connection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
    runtime: State<
        '_,
        crate::services::connections::ConnectionRuntime<
            crate::secrets::WindowsCredentialSecretStore,
        >,
    >,
    coordinator: State<'_, crate::services::google_auth_coordinator::GoogleAuthCoordinator>,
) -> Result<String, AppErrorDto> {
    use crate::services::{
        google_calendar::GoogleCalendarClient, google_connection::GoogleCalendarConnectionService,
    };
    let args = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&args, &["id"])?;
    let raw: String = super::input::field(&args, "id")?;
    let id = uuid::Uuid::parse_str(&raw)
        .map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    let client_id = std::env::var("ARCADIA_GOOGLE_OAUTH_CLIENT_ID").map_err(|_| {
        AppErrorDto::new(
            "OAUTH_CLIENT_NOT_CONFIGURED",
            "Google Calendar ainda não foi configurado neste aplicativo.",
        )
    })?;
    let client = GoogleCalendarClient::new(&client_id).map_err(|_| {
        AppErrorDto::new(
            "OAUTH_CLIENT_NOT_CONFIGURED",
            "Google Calendar ainda não foi configurado neste aplicativo.",
        )
    })?;
    let _permit = coordinator.acquire().ok_or_else(|| {
        AppErrorDto::new(
            "CONFLICT",
            "Uma autenticação ou atualização já está em andamento.",
        )
    })?;
    let db = state.db()?;
    let status = GoogleCalendarConnectionService::refresh(db, runtime.inner().clone(), client, id)
        .await
        .map_err(AppErrorDto::from)?;
    Ok(status.to_string())
}
