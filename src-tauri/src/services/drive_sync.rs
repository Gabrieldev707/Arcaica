use crate::{domain::{AppError,AppResult},repositories::{connection,drive,history},secrets::SecretRef,services::{google_drive::{valid_drive_metadata,DriveSnapshot},google_oauth::GoogleProduct}};
use rusqlite::{Connection,TransactionBehavior};
use std::collections::HashSet;
use uuid::Uuid;

pub struct DriveSyncService;
impl DriveSyncService {
    pub fn apply(conn:&mut Connection,id:Uuid,snapshot:DriveSnapshot)->AppResult<usize> {
        if snapshot.files.len()>5000 { return Err(AppError::InvalidInput); }
        let mut seen=HashSet::new();
        for file in &snapshot.files {
            if !valid_drive_metadata(file)||!seen.insert(file.external_id.as_str()) { return Err(AppError::InvalidInput); }
        }
        let id_text=id.to_string();
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let record=connection::get(&tx,&id_text)?.ok_or(AppError::NotFound)?;
        if record.key!="google-drive"||record.status!="CONNECTED"||record.secret_ref.as_deref()!=Some(SecretRef::connection_oauth(id).as_str()) { return Err(AppError::InvalidState); }
        let scopes=connection::granted_scopes_json(&tx,&id_text)?.ok_or(AppError::AuthRequired)?;
        let scopes:Vec<String>=serde_json::from_str(&scopes).map_err(|_|AppError::InvalidState)?;
        if !scopes.iter().any(|scope|scope==GoogleProduct::Drive.read_scope()) { return Err(AppError::PermissionDenied); }
        let now=chrono::Utc::now().to_rfc3339();
        drive::apply_snapshot(&tx,&id_text,&snapshot.files,&now)?;
        history::record_change(&tx,"GOOGLE_DRIVE_SYNC",None,None,"Metadados do Google Drive sincronizados",&now)?;
        tx.commit()?;
        Ok(snapshot.files.len())
    }
}
