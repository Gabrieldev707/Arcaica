use crate::{
    repositories::{connection,history},
    secrets::{SecretRef, SecretStore, SecretStoreError},
};
use rusqlite::{Connection, TransactionBehavior};
use serde::Serialize;
use uuid::Uuid;

#[derive(Debug)]
pub enum ConnectionRuntimeError {
    InvalidInput,
    NotFound,
    Conflict,
    AuthRequired,
    Secret(SecretStoreError),
    Storage(rusqlite::Error),
}

pub struct GoogleConnectionAuthService;
impl GoogleConnectionAuthService {
    /// A response prepared before disconnect/reconnect must not publish credentials or state.
    pub fn require_current(conn:&Connection,id:Uuid,expected:&str)->crate::domain::AppResult<()> {
        let record=connection::get(conn,&id.to_string())?.ok_or(crate::domain::AppError::NotFound)?;
        if record.key!="google-calendar" || record.updated_at!=expected || record.status=="DISCONNECTED" {
            return Err(crate::domain::AppError::Conflict);
        }
        Ok(())
    }
    pub fn error_if_current(conn:&mut Connection,id:Uuid,expected:&str)->crate::domain::AppResult<()> {
        Self::require_current(conn,id,expected)?; Self::error(conn,id)
    }
    pub fn degraded_if_current(conn:&mut Connection,id:Uuid,expected:&str)->crate::domain::AppResult<()> {
        Self::require_current(conn,id,expected)?; Self::degraded(conn,id)
    }
    pub fn begin(conn:&mut Connection)->crate::domain::AppResult<Uuid> {
        use crate::domain::AppError;
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let ids=connection::google_calendar_ids(&tx)?;
        if ids.len()>1 { return Err(AppError::Conflict); }
        let id=match ids.first() { Some(id)=>Uuid::parse_str(id).map_err(|_|AppError::InvalidState)?,None=>Uuid::new_v4() };
        let now=chrono::Utc::now().to_rfc3339();
        connection::begin_google_auth(&tx,&id.to_string(),&now)?;
        tx.commit()?;
        Ok(id)
    }

    pub fn complete(conn:&mut Connection,id:Uuid,scopes:&[String],expires_at:Option<&str>)->crate::domain::AppResult<()> {
        use crate::domain::AppError;
        if scopes.len()>16 || scopes.iter().any(|scope|scope.len()>256) || !scopes.iter().any(|scope|scope=="https://www.googleapis.com/auth/calendar.events.readonly") { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let record=connection::get(&tx,&id.to_string())?.ok_or(AppError::NotFound)?;
        if record.key!="google-calendar" || record.secret_ref.as_deref()!=Some(SecretRef::connection_oauth(id).as_str()) { return Err(AppError::InvalidState); }
        let scopes_json=serde_json::to_string(scopes).map_err(|_|AppError::Internal)?;
        let now=chrono::Utc::now().to_rfc3339();
        connection::complete_google_auth(&tx,&id.to_string(),&scopes_json,expires_at,&now)?;
        history::record_change(&tx,"GOOGLE_CALENDAR_CONNECTED",None,None,"Google Calendar conectado",&now)?;
        tx.commit()?;
        Ok(())
    }

    pub fn error(conn:&mut Connection,id:Uuid)->crate::domain::AppResult<()> {
        use crate::domain::AppError;
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if connection::get(&tx,&id.to_string())?.is_none() { return Err(AppError::NotFound); }
        let now=chrono::Utc::now().to_rfc3339();
        connection::google_auth_error(&tx,&id.to_string(),&now)?;
        history::record_change(&tx,"GOOGLE_CALENDAR_AUTH_ERROR",None,None,"Google Calendar requer atenção",&now)?;
        tx.commit()?;
        Ok(())
    }

    pub fn degraded(conn:&mut Connection,id:Uuid)->crate::domain::AppResult<()> {
        use crate::domain::AppError;
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if connection::get(&tx,&id.to_string())?.is_none() { return Err(AppError::NotFound); }
        let now=chrono::Utc::now().to_rfc3339();
        connection::google_auth_degraded(&tx,&id.to_string(),&now)?;
        history::record_change(&tx,"GOOGLE_CALENDAR_SYNC_ERROR",None,None,"Google Calendar requer sincronização",&now)?;
        tx.commit()?;
        Ok(())
    }
}

impl ConnectionRuntimeError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::InvalidInput => "VALIDATION",
            Self::NotFound => "NOT_FOUND",
            Self::Conflict => "CONFLICT",
            Self::AuthRequired => "AUTH_REQUIRED",
            Self::Secret(e) => e.code(),
            Self::Storage(_) => "DATABASE",
        }
    }
}

impl From<SecretStoreError> for ConnectionRuntimeError {
    fn from(value: SecretStoreError) -> Self {
        Self::Secret(value)
    }
}
impl From<rusqlite::Error> for ConnectionRuntimeError {
    fn from(value: rusqlite::Error) -> Self {
        Self::Storage(value)
    }
}

impl From<ConnectionRuntimeError> for crate::domain::AppError {
    fn from(value: ConnectionRuntimeError) -> Self {
        use crate::domain::AppError;
        match value {
            ConnectionRuntimeError::InvalidInput => AppError::InvalidInput,
            ConnectionRuntimeError::NotFound => AppError::NotFound,
            ConnectionRuntimeError::Conflict => AppError::Conflict,
            ConnectionRuntimeError::AuthRequired => AppError::AuthRequired,
            ConnectionRuntimeError::Secret(SecretStoreError::Unavailable) => AppError::SecretStoreUnavailable,
            ConnectionRuntimeError::Secret(_) => AppError::InvalidInput,
            ConnectionRuntimeError::Storage(error) => AppError::Storage(error),
        }
    }
}

/// Owns credential lifecycle. Callers pass an owner ID, never an arbitrary
/// credential reference. No method returns the stored secret to IPC.
#[derive(Clone)]
pub struct ConnectionRuntime<S: SecretStore> {
    store: S,
}

impl<S: SecretStore> ConnectionRuntime<S> {
    pub fn new(store: S) -> Self {
        Self { store }
    }

    pub fn stage_oauth(
        &self,
        conn: &mut Connection,
        id: Uuid,
        key: &str,
        secret: &[u8],
    ) -> Result<(), ConnectionRuntimeError> {
        let definition = detail(key).ok_or(ConnectionRuntimeError::InvalidInput)?;
        if key != "google-calendar" && key != "google-drive" && key != "gmail" {
            return Err(ConnectionRuntimeError::InvalidInput);
        }
        if secret.is_empty() {
            return Err(ConnectionRuntimeError::InvalidInput);
        }
        let id_text = id.to_string();
        if let Some(existing) = connection::get(conn, &id_text)? {
            if existing.key != key {
                return Err(ConnectionRuntimeError::Conflict);
            }
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let reference = SecretRef::connection_oauth(id);
        let previous = self.store.get(&reference)?;
        self.store.put(&reference, secret)?;
        let now = chrono::Utc::now().to_rfc3339();
        let result = connection::upsert_staged(
            &tx,
            &id_text,
            key,
            definition.name,
            reference.as_str(),
            &now,
        )
        .and_then(|_| tx.commit());
        if let Err(error) = result {
            let restore = match previous {
                Some(value) => self.store.put(&reference, &value),
                None => self.store.delete(&reference),
            };
            return Err(if restore.is_err() {
                SecretStoreError::Unavailable.into()
            } else {
                error.into()
            });
        }
        Ok(())
    }

    pub fn credential_status(
        &self,
        conn: &Connection,
        id: Uuid,
    ) -> Result<&'static str, ConnectionRuntimeError> {
        let Some(record) = connection::get(conn, &id.to_string())? else {
            return Err(ConnectionRuntimeError::NotFound);
        };
        let expected = SecretRef::connection_oauth(id);
        if record.status=="CONNECTING" { return Ok("CONNECTING"); }
        if record.status=="ERROR" { return Ok("ERROR"); }
        if record.secret_ref.as_deref() != Some(expected.as_str()) {
            return Ok("AUTH_REQUIRED");
        }
        if self.store.exists(&expected)? {
            Ok(match record.status.as_str() { "CONNECTED"=>"CONNECTED", "DEGRADED"|"OFFLINE"=>"DEGRADED", _=>"NOT_CONNECTED" })
        } else {
            Ok("AUTH_REQUIRED")
        }
    }

    pub(crate) fn refresh_token(&self,conn:&Connection,id:Uuid)->Result<zeroize::Zeroizing<Vec<u8>>,ConnectionRuntimeError> {
        let record=connection::get(conn,&id.to_string())?.ok_or(ConnectionRuntimeError::NotFound)?;
        let expected=SecretRef::connection_oauth(id);
        if record.key!="google-calendar" || record.secret_ref.as_deref()!=Some(expected.as_str()) { return Err(ConnectionRuntimeError::AuthRequired); }
        self.store.get(&expected)?.ok_or(ConnectionRuntimeError::AuthRequired)
    }

    pub fn disconnect(
        &self,
        conn: &mut Connection,
        id: Uuid,
    ) -> Result<(), ConnectionRuntimeError> {
        let Some(record) = connection::get(conn, &id.to_string())? else {
            return Err(ConnectionRuntimeError::NotFound);
        };
        let expected = SecretRef::connection_oauth(id);
        if record.secret_ref.as_deref() != Some(expected.as_str()) {
            return Err(ConnectionRuntimeError::Conflict);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let previous=self.store.get(&expected)?;
        self.store.delete(&expected)?;
        let now=chrono::Utc::now().to_rfc3339();
        let result=connection::mark_disconnected(&tx,&id.to_string(),&now)
            .and_then(|_|history::record_change(&tx,"CONNECTION_DISCONNECTED",None,None,"Connection desconectada",&now).map(|_|()))
            .and_then(|_|tx.commit());
        if let Err(error)=result {
            let restore=match previous { Some(secret)=>self.store.put(&expected,&secret), None=>Ok(()) };
            return Err(if restore.is_err() { SecretStoreError::Unavailable.into() } else { error.into() });
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionDefinition {
    pub key: &'static str,
    pub name: &'static str,
    pub provider: &'static str,
    pub description: &'static str,
    pub category: &'static str,
    pub connection_type: &'static str,
    pub capabilities: &'static [&'static str],
    pub status: &'static str,
    pub connection_id: Option<String>,
}

// Contract for a later executable adapter. Catalog entries have no adapter in V1.
#[allow(dead_code)]
pub trait ConnectionAdapter {
    fn connect(&self) -> Result<(), String>;
    fn disconnect(&self) -> Result<(), String>;
    fn health(&self) -> Result<String, String>;
    fn capabilities(&self) -> &'static [&'static str];
}

pub fn catalog() -> Vec<ConnectionDefinition> {
    let mut items = vec![
        ConnectionDefinition {
            key: "google-calendar",
            name: "Google Calendar",
            provider: "Google",
            description: "Calendários e eventos.",
            category: "PRODUCTIVITY",
            connection_type: "NATIVE",
            capabilities: &["calendar.read"],
            status: "COMING_LATER",
            connection_id: None,
        },
        ConnectionDefinition {
            key: "google-drive",
            name: "Google Drive",
            provider: "Google",
            description: "Arquivos e pesquisa.",
            category: "FILES",
            connection_type: "NATIVE",
            capabilities: &["files.read", "files.search", "files.write"],
            status: "COMING_LATER",
            connection_id: None,
        },
        ConnectionDefinition {
            key: "gmail",
            name: "Gmail",
            provider: "Google",
            description: "Mensagens e envio.",
            category: "COMMUNICATION",
            connection_type: "NATIVE",
            capabilities: &["mail.read", "mail.send"],
            status: "COMING_LATER",
            connection_id: None,
        },
        ConnectionDefinition {
            key: "github",
            name: "GitHub",
            provider: "GitHub",
            description: "Repositórios, issues e pull requests.",
            category: "DEVELOPMENT",
            connection_type: "NATIVE",
            capabilities: &["repo.read", "issues.read", "pull_requests.read"],
            status: "COMING_LATER",
            connection_id: None,
        },
        ConnectionDefinition {
            key: "figma",
            name: "Figma",
            provider: "Figma",
            description: "Arquivos de design.",
            category: "DESIGN",
            connection_type: "FUTURE",
            capabilities: &["design.read"],
            status: "COMING_LATER",
            connection_id: None,
        },
    ];
    // Product catalog only: no credentials, adapters or enabled tools.
    for (key,name,provider,description,category) in [
        ("notion","Notion","Notion","Notas, páginas e conhecimento.","PRODUCTIVITY"),
        ("slack","Slack","Slack","Canais e conversas de trabalho.","COMMUNICATION"),
        ("discord","Discord","Discord","Comunidades e canais.","COMMUNICATION"),
        ("onedrive","OneDrive","Microsoft","Arquivos e referências pessoais.","FILES"),
        ("outlook","Outlook","Microsoft","E-mail e agenda.","PRODUCTIVITY"),
        ("linear","Linear","Linear","Issues e planejamento de projetos.","DEVELOPMENT"),
    ] {
        items.push(ConnectionDefinition {key,name,provider,description,category,connection_type:"FUTURE",capabilities:&[],status:"COMING_LATER",connection_id:None});
    }
    items
}

pub fn detail(key: &str) -> Option<ConnectionDefinition> {
    catalog().into_iter().find(|item| item.key == key)
}

pub fn catalog_for<S:SecretStore>(conn:&Connection,runtime:&ConnectionRuntime<S>,client_configured:bool)->crate::domain::AppResult<Vec<ConnectionDefinition>> {
    use crate::domain::AppError;
    let mut items=catalog();
    let calendar=&mut items[0];
    let ids=connection::google_calendar_ids(conn)?;
    if ids.len()>1 { return Err(AppError::Conflict); }
    if let Some(id)=ids.first() {
        let parsed=Uuid::parse_str(id).map_err(|_|AppError::InvalidState)?;
        calendar.connection_id=Some(id.clone());
        calendar.status=if client_configured { runtime.credential_status(conn,parsed).map_err(AppError::from)? } else { "NOT_CONFIGURED" };
    } else { calendar.status=if client_configured { "NOT_CONNECTED" } else { "NOT_CONFIGURED" }; }
    Ok(items)
}

pub fn adapter_available(_key: &str) -> bool {
    false
}

pub fn projected_status(
    key: &str,
    enabled: bool,
    adapter: Option<&dyn ConnectionAdapter>,
) -> Result<&'static str, &'static str> {
    let definition = detail(key).ok_or("UNKNOWN_CONNECTION")?;
    if !enabled {
        return Ok("DISABLED");
    }
    let Some(adapter) = adapter else {
        return Ok(definition.status);
    };
    match adapter.health().as_deref() {
        Ok("CONNECTED") => Ok("CONNECTED"),
        Ok("DEGRADED") => Ok("DEGRADED"),
        Ok("NOT_CONNECTED") => Ok("NOT_CONNECTED"),
        _ => Ok("ERROR"),
    }
}
