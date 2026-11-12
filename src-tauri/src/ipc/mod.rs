#[cfg(feature = "desktop")]
pub mod commands;
#[cfg(feature = "desktop")]
pub mod chat;
#[cfg(feature = "desktop")]
pub mod github;
#[cfg(feature = "desktop")]
pub mod projects_manifest;
#[cfg(feature = "desktop")]
pub mod tools;
pub mod dto;
pub mod error;
pub mod input;
pub mod notification;
#[cfg(feature="desktop")]
pub mod monitoring;
#[cfg(feature = "desktop")]
pub mod workspace;
#[cfg(feature = "desktop")]
pub mod knowledge;
#[cfg(feature = "desktop")]
pub mod personal;

use crate::db::Db;
use error::AppErrorDto;
use serde::Serialize;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct BackendState(Arc<Mutex<BootState>>);

enum BootState {
    Booting,
    Ready(Db),
    Error,
}

impl BackendState {
    pub fn new() -> Self {
        Self(Arc::new(Mutex::new(BootState::Booting)))
    }
    pub fn set_ready(&self, db: Db) {
        if let Ok(mut state) = self.0.lock() {
            *state = BootState::Ready(db)
        }
    }
    pub fn set_error(&self) {
        if let Ok(mut state) = self.0.lock() {
            *state = BootState::Error
        }
    }
    pub fn db(&self) -> Result<Db, AppErrorDto> {
        let guard = self
            .0
            .lock()
            .map_err(|_| AppErrorDto::new("BACKEND_ERROR", "Estado local indisponível."))?;
        match &*guard {
            BootState::Ready(db) => Ok(db.clone()),
            BootState::Booting => Err(AppErrorDto::new(
                "BACKEND_BOOTING",
                "Banco local iniciando.",
            )),
            BootState::Error => Err(AppErrorDto::new(
                "BACKEND_ERROR",
                "Banco local indisponível; reinicie após reparo.",
            )),
        }
    }
    pub fn health(&self) -> HealthDto {
        match self.0.lock() {
            Ok(state) => match &*state {
                BootState::Booting => HealthDto {
                    status: "BOOTING",
                    schema_version: None,
                    db_connected: false,
                },
                BootState::Ready(_) => HealthDto {
                    status: "READY",
                    schema_version: Some(crate::db::LATEST_VERSION),
                    db_connected: true,
                },
                BootState::Error => HealthDto {
                    status: "ERROR",
                    schema_version: None,
                    db_connected: false,
                },
            },
            Err(_) => HealthDto {
                status: "ERROR",
                schema_version: None,
                db_connected: false,
            },
        }
    }
}

impl Default for BackendState {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthDto {
    pub status: &'static str,
    pub schema_version: Option<i64>,
    pub db_connected: bool,
}
pub mod monitoring_input;

#[cfg(feature="desktop")]
pub mod project_connection;

#[cfg(feature="desktop")]
pub mod project_execution;

#[cfg(feature="desktop")]
pub mod project_commands;

#[cfg(feature="desktop")]
pub mod connections;
