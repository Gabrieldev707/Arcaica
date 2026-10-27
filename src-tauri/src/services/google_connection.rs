use crate::{
    db::Db,
    domain::{AppError, AppResult},
    repositories::connection,
    secrets::WindowsCredentialSecretStore,
    services::{
        connections::{ConnectionRuntime, GoogleConnectionAuthService},
        google_calendar::{GoogleCalendarClient, GoogleCalendarError},
        google_oauth::GoogleOAuthAttempt,
        CalendarSyncService,
    },
};
use uuid::Uuid;
use zeroize::Zeroizing;

pub struct GoogleCalendarConnectionService;

impl GoogleCalendarConnectionService {
    pub async fn begin(db: &Db) -> AppResult<(Uuid, Option<String>)> {
        let id = db.run_service(GoogleConnectionAuthService::begin).await?;
        let id_text = id.to_string();
        let cursor = db
            .run_service(move |conn| connection::calendar_sync_token(conn, &id_text).map_err(Into::into))
            .await?;
        Ok((id, cursor))
    }

    /// Owns the backend OAuth result. Browser opening and IPC validation stay in the command.
    pub async fn finish(
        db: Db,
        runtime: ConnectionRuntime<WindowsCredentialSecretStore>,
        mut attempt: GoogleOAuthAttempt,
        client: GoogleCalendarClient,
        id: Uuid,
        cursor: Option<String>,
    ) {
        let request_cursor = cursor.clone();
        let outcome = tokio::task::spawn_blocking(move || {
            let code = attempt.wait_for_callback(std::time::Duration::from_secs(180)).map_err(|_| ())?;
            let token = client.exchange_code(&attempt, &code).map_err(|_| ())?;
            client.health(&token.access_token).map_err(|_| ())?;
            let scopes: Vec<String> = token.scope.as_deref().ok_or(())?
                .split_whitespace().map(str::to_string).collect();
            if !has_calendar_read_scope(&scopes) { return Err(()); }
            let expiry = token.expires_in.filter(|seconds| *seconds > 0 && *seconds <= 86400)
                .map(|seconds| (chrono::Utc::now() + chrono::Duration::seconds(seconds)).to_rfc3339());
            let sync = match client.list_changes(&token.access_token, request_cursor.as_deref()) {
                Err(GoogleCalendarError::SyncTokenExpired) if request_cursor.is_some() =>
                    client.list_changes(&token.access_token, None).map(|batch| (batch, true)),
                other => other.map(|batch| (batch, request_cursor.is_none())),
            };
            Ok::<_, ()>((token, scopes, expiry, sync))
        }).await;

        match outcome {
            Ok(Ok((token, scopes, expiry, sync))) => {
                if let Some(refresh) = token.refresh_token.as_deref() {
                    let refresh = Zeroizing::new(refresh.as_bytes().to_vec());
                    let stored = db.run_service({ let runtime = runtime.clone(); move |conn| {
                        runtime.stage_oauth(conn, id, "google-calendar", &refresh).map_err(AppError::from)?;
                        GoogleConnectionAuthService::complete(conn, id, &scopes, expiry.as_deref())
                    }}).await;
                    if stored.is_ok() {
                        match sync {
                            Ok((batch, full)) => {
                                if db.run_service(move |conn| CalendarSyncService::apply(conn, id, cursor.as_deref(), full, batch)).await.is_err() {
                                    let _ = db.run_service(move |conn| GoogleConnectionAuthService::degraded(conn, id)).await;
                                }
                            }
                            Err(_) => { let _ = db.run_service(move |conn| GoogleConnectionAuthService::degraded(conn, id)).await; }
                        }
                    } else { let _ = db.run_service(move |conn| GoogleConnectionAuthService::error(conn, id)).await; }
                } else { let _ = db.run_service(move |conn| GoogleConnectionAuthService::error(conn, id)).await; }
            }
            _ => { let _ = db.run_service(move |conn| GoogleConnectionAuthService::error(conn, id)).await; }
        }
    }

    pub async fn refresh(
        db: Db,
        runtime: ConnectionRuntime<WindowsCredentialSecretStore>,
        client: GoogleCalendarClient,
        id: Uuid,
    ) -> AppResult<&'static str> {
        let id_text = id.to_string();
        let (refresh, stored_scopes, cursor) = db.run_service({ let runtime = runtime.clone(); move |conn| {
            let refresh = runtime.refresh_token(conn, id).map_err(AppError::from)?;
            let scopes = connection::granted_scopes_json(conn, &id_text)?.ok_or(AppError::AuthRequired)?;
            let scopes: Vec<String> = serde_json::from_str(&scopes).map_err(|_| AppError::InvalidState)?;
            let cursor = connection::calendar_sync_token(conn, &id_text)?;
            Ok((refresh, scopes, cursor))
        }}).await?;
        if !has_calendar_read_scope(&stored_scopes) { return Err(AppError::PermissionDenied); }
        let expected_cursor = cursor.clone();
        let outcome = tokio::task::spawn_blocking(move || {
            let refresh = std::str::from_utf8(&refresh).map_err(|_| GoogleCalendarError::AuthRequired)?;
            let token = client.refresh(refresh)?;
            client.health(&token.access_token)?;
            let scopes = token.scope.as_deref()
                .map(|value| value.split_whitespace().map(str::to_string).collect())
                .unwrap_or(stored_scopes);
            if !has_calendar_read_scope(&scopes) { return Err(GoogleCalendarError::PermissionDenied); }
            let expiry = token.expires_in.filter(|seconds| *seconds > 0 && *seconds <= 86400)
                .map(|seconds| (chrono::Utc::now() + chrono::Duration::seconds(seconds)).to_rfc3339());
            let sync = match client.list_changes(&token.access_token, cursor.as_deref()) {
                Err(GoogleCalendarError::SyncTokenExpired) if cursor.is_some() =>
                    client.list_changes(&token.access_token, None).map(|batch| (batch, true)),
                other => other.map(|batch| (batch, cursor.is_none())),
            };
            Ok::<_, GoogleCalendarError>((token, scopes, expiry, sync))
        }).await.map_err(|_| AppError::Unavailable)?;
        let (token, scopes, expiry, sync) = match outcome {
            Ok(value) => value,
            Err(GoogleCalendarError::AuthRequired) => {
                let _ = db.run_service(move |conn| GoogleConnectionAuthService::error(conn, id)).await;
                return Err(AppError::AuthRequired);
            }
            Err(_) => {
                let _ = db.run_service(move |conn| GoogleConnectionAuthService::degraded(conn, id)).await;
                return Err(AppError::Unavailable);
            }
        };
        db.run_service({ let runtime = runtime.clone(); move |conn| {
            if let Some(rotated) = token.refresh_token.as_deref() {
                runtime.stage_oauth(conn, id, "google-calendar", rotated.as_bytes()).map_err(AppError::from)?;
            }
            GoogleConnectionAuthService::complete(conn, id, &scopes, expiry.as_deref())
        }}).await?;
        match sync {
            Ok((batch, full)) => {
                if db.run_service(move |conn| CalendarSyncService::apply(conn, id, expected_cursor.as_deref(), full, batch)).await.is_ok() {
                    Ok("CONNECTED")
                } else {
                    let _ = db.run_service(move |conn| GoogleConnectionAuthService::degraded(conn, id)).await;
                    Ok("DEGRADED")
                }
            }
            Err(_) => {
                let _ = db.run_service(move |conn| GoogleConnectionAuthService::degraded(conn, id)).await;
                Ok("DEGRADED")
            }
        }
    }
}

fn has_calendar_read_scope(scopes: &[String]) -> bool {
    scopes.iter().any(|scope| scope == "https://www.googleapis.com/auth/calendar.events.readonly")
}
