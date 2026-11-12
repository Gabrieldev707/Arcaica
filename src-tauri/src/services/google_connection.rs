use crate::{
    db::Db,
    domain::{AppError, AppResult},
    repositories::connection,
    secrets::{SecretStore, WindowsCredentialSecretStore},
    services::{
        connections::{ConnectionRuntime, GoogleConnectionAuthService},
        google_calendar::{GoogleCalendarClient, GoogleCalendarError},
        google_oauth::GoogleOAuthAttempt,
        CalendarSyncService,
    },
};
use uuid::Uuid;
use zeroize::Zeroizing;

/// Adapter boundary for refresh/recovery tests; production uses GoogleCalendarClient's fixed endpoints.
pub trait CalendarRefreshClient: Send + 'static {
    fn refresh(
        &self,
        token: &str,
    ) -> Result<super::google_auth::GoogleTokenResponse, GoogleCalendarError>;
    fn health(&self, token: &str) -> Result<(), GoogleCalendarError>;
    fn list_changes(
        &self,
        token: &str,
        cursor: Option<&str>,
    ) -> Result<super::google_calendar::CalendarSyncBatch, GoogleCalendarError>;
}
impl CalendarRefreshClient for GoogleCalendarClient {
    fn refresh(
        &self,
        token: &str,
    ) -> Result<super::google_auth::GoogleTokenResponse, GoogleCalendarError> {
        GoogleCalendarClient::refresh(self, token)
    }
    fn health(&self, token: &str) -> Result<(), GoogleCalendarError> {
        GoogleCalendarClient::health(self, token)
    }
    fn list_changes(
        &self,
        token: &str,
        cursor: Option<&str>,
    ) -> Result<super::google_calendar::CalendarSyncBatch, GoogleCalendarError> {
        GoogleCalendarClient::list_changes(self, token, cursor)
    }
}

pub struct GoogleCalendarConnectionService;

impl GoogleCalendarConnectionService {
    pub async fn begin(db: &Db) -> AppResult<(Uuid, Option<String>, String)> {
        db.run_service(|c| {
            let id = GoogleConnectionAuthService::begin(c)?;
            let cursor = connection::calendar_sync_token(c, &id.to_string())?;
            let revision = connection::get(c, &id.to_string())?
                .ok_or(AppError::NotFound)?
                .updated_at;
            Ok((id, cursor, revision))
        })
        .await
    }

    /// Owns the backend OAuth result. Browser opening and IPC validation stay in the command.
    pub async fn finish(
        db: Db,
        runtime: ConnectionRuntime<WindowsCredentialSecretStore>,
        mut attempt: GoogleOAuthAttempt,
        client: GoogleCalendarClient,
        id: Uuid,
        cursor: Option<String>,
        expected: String,
    ) {
        let request_cursor = cursor.clone();
        let outcome = tokio::task::spawn_blocking(move || {
            let code = attempt
                .wait_for_callback(std::time::Duration::from_secs(180))
                .map_err(|_| ())?;
            let token = client.exchange_code(&attempt, &code).map_err(|_| ())?;
            client.health(&token.access_token).map_err(|_| ())?;
            let scopes: Vec<String> = token
                .scope
                .as_deref()
                .ok_or(())?
                .split_whitespace()
                .map(str::to_string)
                .collect();
            if !has_calendar_read_scope(&scopes) {
                return Err(());
            }
            let expiry = token
                .expires_in
                .filter(|seconds| *seconds > 0 && *seconds <= 86400)
                .map(|seconds| {
                    (chrono::Utc::now() + chrono::Duration::seconds(seconds)).to_rfc3339()
                });
            let sync = match client.list_changes(&token.access_token, request_cursor.as_deref()) {
                Err(GoogleCalendarError::SyncTokenExpired) if request_cursor.is_some() => client
                    .list_changes(&token.access_token, None)
                    .map(|batch| (batch, true)),
                other => other.map(|batch| (batch, request_cursor.is_none())),
            };
            Ok::<_, ()>((token, scopes, expiry, sync))
        })
        .await;

        match outcome {
            Ok(Ok((token, scopes, expiry, sync))) => {
                if let Some(refresh) = token.refresh_token.as_deref() {
                    let refresh = Zeroizing::new(refresh.as_bytes().to_vec());
                    let stored = db
                        .run_service({
                            let runtime = runtime.clone();
                            let expected = expected.clone();
                            move |conn| {
                                GoogleConnectionAuthService::require_current(conn, id, &expected)?;
                                runtime
                                    .stage_oauth(conn, id, "google-calendar", &refresh)
                                    .map_err(AppError::from)?;
                                GoogleConnectionAuthService::complete(
                                    conn,
                                    id,
                                    &scopes,
                                    expiry.as_deref(),
                                )?;
                                Ok(connection::get(conn, &id.to_string())?
                                    .ok_or(AppError::NotFound)?
                                    .updated_at)
                            }
                        })
                        .await;
                    if let Ok(current) = stored {
                        match sync {
                            Ok((batch, full)) => {
                                if db
                                    .run_service({
                                        let current = current.clone();
                                        move |conn| {
                                            GoogleConnectionAuthService::require_current(
                                                conn, id, &current,
                                            )?;
                                            CalendarSyncService::apply(
                                                conn,
                                                id,
                                                cursor.as_deref(),
                                                full,
                                                batch,
                                            )
                                        }
                                    })
                                    .await
                                    .is_err()
                                {
                                    let _ = db
                                        .run_service(move |conn| {
                                            GoogleConnectionAuthService::degraded_if_current(
                                                conn, id, &current,
                                            )
                                        })
                                        .await;
                                }
                            }
                            Err(_) => {
                                let _ = db
                                    .run_service(move |conn| {
                                        GoogleConnectionAuthService::degraded_if_current(
                                            conn, id, &current,
                                        )
                                    })
                                    .await;
                            }
                        }
                    } else {
                        let _ = db
                            .run_service({
                                let expected = expected.clone();
                                move |conn| {
                                    GoogleConnectionAuthService::error_if_current(
                                        conn, id, &expected,
                                    )
                                }
                            })
                            .await;
                    }
                } else {
                    let _ = db
                        .run_service({
                            let expected = expected.clone();
                            move |conn| {
                                GoogleConnectionAuthService::error_if_current(conn, id, &expected)
                            }
                        })
                        .await;
                }
            }
            _ => {
                let _ = db
                    .run_service({
                        let expected = expected.clone();
                        move |conn| {
                            GoogleConnectionAuthService::error_if_current(conn, id, &expected)
                        }
                    })
                    .await;
            }
        }
    }

    pub async fn refresh<S: SecretStore + Clone + 'static, C: CalendarRefreshClient>(
        db: Db,
        runtime: ConnectionRuntime<S>,
        client: C,
        id: Uuid,
    ) -> AppResult<&'static str> {
        let id_text = id.to_string();
        let (refresh, stored_scopes, cursor, expected) = db
            .run_service({
                let runtime = runtime.clone();
                move |conn| {
                    let record = connection::get(conn, &id_text)?.ok_or(AppError::NotFound)?;
                    if !matches!(record.status.as_str(), "CONNECTED" | "DEGRADED" | "OFFLINE") {
                        return Err(AppError::AuthRequired);
                    }
                    let refresh = runtime.refresh_token(conn, id).map_err(AppError::from)?;
                    let scopes = connection::granted_scopes_json(conn, &id_text)?
                        .ok_or(AppError::AuthRequired)?;
                    let scopes: Vec<String> =
                        serde_json::from_str(&scopes).map_err(|_| AppError::InvalidState)?;
                    let cursor = connection::calendar_sync_token(conn, &id_text)?;
                    Ok((refresh, scopes, cursor, record.updated_at))
                }
            })
            .await?;
        if !has_calendar_read_scope(&stored_scopes) {
            return Err(AppError::PermissionDenied);
        }
        let expected_cursor = cursor.clone();
        let outcome = tokio::task::spawn_blocking(move || {
            let refresh =
                std::str::from_utf8(&refresh).map_err(|_| GoogleCalendarError::AuthRequired)?;
            let token = client.refresh(refresh)?;
            client.health(&token.access_token)?;
            let scopes = token
                .scope
                .as_deref()
                .map(|value| value.split_whitespace().map(str::to_string).collect())
                .unwrap_or(stored_scopes);
            if !has_calendar_read_scope(&scopes) {
                return Err(GoogleCalendarError::PermissionDenied);
            }
            let expiry = token
                .expires_in
                .filter(|seconds| *seconds > 0 && *seconds <= 86400)
                .map(|seconds| {
                    (chrono::Utc::now() + chrono::Duration::seconds(seconds)).to_rfc3339()
                });
            let sync = match client.list_changes(&token.access_token, cursor.as_deref()) {
                Err(GoogleCalendarError::SyncTokenExpired) if cursor.is_some() => client
                    .list_changes(&token.access_token, None)
                    .map(|batch| (batch, true)),
                other => other.map(|batch| (batch, cursor.is_none())),
            };
            Ok::<_, GoogleCalendarError>((token, scopes, expiry, sync))
        })
        .await
        .map_err(|_| AppError::Unavailable)?;
        let (token, scopes, expiry, sync) = match outcome {
            Ok(value) => value,
            Err(GoogleCalendarError::AuthRequired) => {
                let _ = db
                    .run_service(move |conn| {
                        GoogleConnectionAuthService::error_if_current(conn, id, &expected)
                    })
                    .await;
                return Err(AppError::AuthRequired);
            }
            Err(_) => {
                let _ = db
                    .run_service(move |conn| {
                        GoogleConnectionAuthService::degraded_if_current(conn, id, &expected)
                    })
                    .await;
                return Err(AppError::Unavailable);
            }
        };
        let expected = db
            .run_service({
                let runtime = runtime.clone();
                move |conn| {
                    GoogleConnectionAuthService::require_current(conn, id, &expected)?;
                    if let Some(rotated) = token.refresh_token.as_deref() {
                        runtime
                            .stage_oauth(conn, id, "google-calendar", rotated.as_bytes())
                            .map_err(AppError::from)?;
                    }
                    GoogleConnectionAuthService::complete(conn, id, &scopes, expiry.as_deref())?;
                    Ok(connection::get(conn, &id.to_string())?
                        .ok_or(AppError::NotFound)?
                        .updated_at)
                }
            })
            .await?;
        match sync {
            Ok((batch, full)) => {
                if db
                    .run_service({
                        let expected = expected.clone();
                        move |conn| {
                            GoogleConnectionAuthService::require_current(conn, id, &expected)?;
                            CalendarSyncService::apply(
                                conn,
                                id,
                                expected_cursor.as_deref(),
                                full,
                                batch,
                            )
                        }
                    })
                    .await
                    .is_ok()
                {
                    Ok("CONNECTED")
                } else {
                    let _ = db
                        .run_service(move |conn| {
                            GoogleConnectionAuthService::degraded_if_current(conn, id, &expected)
                        })
                        .await;
                    Ok("DEGRADED")
                }
            }
            Err(_) => {
                let _ = db
                    .run_service(move |conn| {
                        GoogleConnectionAuthService::degraded_if_current(conn, id, &expected)
                    })
                    .await;
                Ok("DEGRADED")
            }
        }
    }
}

fn has_calendar_read_scope(scopes: &[String]) -> bool {
    scopes
        .iter()
        .any(|scope| scope == "https://www.googleapis.com/auth/calendar.events.readonly")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        secrets::{SecretRef, SecretStoreError},
        services::google_auth::GoogleTokenResponse,
    };
    use std::{
        collections::HashMap,
        sync::{mpsc, Arc, Mutex},
    };
    #[derive(Clone, Default)]
    struct Store(Arc<Mutex<HashMap<SecretRef, Vec<u8>>>>);
    impl SecretStore for Store {
        fn get(&self, key: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError> {
            Ok(self.0.lock().unwrap().get(key).cloned().map(Zeroizing::new))
        }
        fn put(&self, key: &SecretRef, bytes: &[u8]) -> Result<(), SecretStoreError> {
            self.0.lock().unwrap().insert(key.clone(), bytes.to_vec());
            Ok(())
        }
        fn delete(&self, key: &SecretRef) -> Result<(), SecretStoreError> {
            self.0.lock().unwrap().remove(key);
            Ok(())
        }
    }
    struct DelayedClient {
        started: mpsc::Sender<()>,
        release: Mutex<mpsc::Receiver<()>>,
    }
    impl CalendarRefreshClient for DelayedClient {
        fn refresh(&self, _: &str) -> Result<GoogleTokenResponse, GoogleCalendarError> {
            self.started.send(()).unwrap();
            self.release
                .lock()
                .unwrap()
                .recv_timeout(std::time::Duration::from_secs(5))
                .unwrap();
            Ok(serde_json::from_str(r#"{"access_token":"synthetic-access","refresh_token":"synthetic-rotated","expires_in":3600}"#).unwrap())
        }
        fn health(&self, _: &str) -> Result<(), GoogleCalendarError> {
            Ok(())
        }
        fn list_changes(
            &self,
            _: &str,
            _: Option<&str>,
        ) -> Result<super::super::google_calendar::CalendarSyncBatch, GoogleCalendarError> {
            Ok(super::super::google_calendar::CalendarSyncBatch {
                changes: vec![],
                next_sync_token: "synthetic-cursor".into(),
            })
        }
    }
    #[test]
    fn disconnect_while_refresh_is_waiting_cannot_restore_credentials_or_cached_data() {
        let dir = tempfile::tempdir().unwrap();
        let db = Db::open(&dir.path().join("refresh.db")).unwrap();
        let store = Store::default();
        let runtime = ConnectionRuntime::new(store.clone());
        let id = db
            .with_conn(|c| {
                let id = GoogleConnectionAuthService::begin(c)?;
                runtime
                    .stage_oauth(c, id, "google-calendar", b"synthetic-refresh")
                    .map_err(AppError::from)?;
                GoogleConnectionAuthService::complete(
                    c,
                    id,
                    &["https://www.googleapis.com/auth/calendar.events.readonly".into()],
                    Some("2000-01-01T00:00:00Z"),
                )?;
                Ok(id)
            })
            .unwrap();
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
            .block_on(async {
                let (started, rx) = mpsc::channel();
                let (release, done) = mpsc::channel();
                let task = tokio::spawn(GoogleCalendarConnectionService::refresh(
                    db.clone(),
                    runtime.clone(),
                    DelayedClient {
                        started,
                        release: Mutex::new(done),
                    },
                    id,
                ));
                tokio::task::spawn_blocking(move || {
                    rx.recv_timeout(std::time::Duration::from_secs(5)).unwrap()
                })
                .await
                .unwrap();
                let disconnect = runtime.clone();
                db.run_service(move |c| disconnect.disconnect(c, id).map_err(Into::into))
                    .await
                    .unwrap();
                release.send(()).unwrap();
                assert!(matches!(task.await.unwrap(), Err(AppError::Conflict)));
            });
        assert!(!store.exists(&SecretRef::connection_oauth(id)).unwrap());
        db.with_conn(|c| {
            assert_eq!(
                connection::get(c, &id.to_string())?.unwrap().status,
                "DISCONNECTED"
            );
            assert!(connection::calendar_sync_token(c, &id.to_string())?.is_none());
            Ok(())
        })
        .unwrap();
    }
}
