use crate::{domain::{AppError,AppResult},repositories::{connection,history,mail},secrets::SecretRef,services::{gmail::{valid_mail_metadata,GmailMetadata},google_oauth::GoogleProduct}};
use rusqlite::{Connection,TransactionBehavior};
use std::collections::HashSet;
use uuid::Uuid;

pub struct MailMetadataService;
impl MailMetadataService {
    pub fn upsert(conn:&mut Connection,id:Uuid,items:Vec<GmailMetadata>)->AppResult<usize> {
        if items.len()>20 { return Err(AppError::InvalidInput); }
        let mut seen=HashSet::new();
        for item in &items {
            if !valid_mail_metadata(item)||!seen.insert(item.external_id.as_str()) { return Err(AppError::InvalidInput); }
        }
        let id_text=id.to_string();
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let record=connection::get(&tx,&id_text)?.ok_or(AppError::NotFound)?;
        if record.key!="gmail"||record.status!="CONNECTED"||record.secret_ref.as_deref()!=Some(SecretRef::connection_oauth(id).as_str()) { return Err(AppError::InvalidState); }
        let scopes=connection::granted_scopes_json(&tx,&id_text)?.ok_or(AppError::AuthRequired)?;
        let scopes:Vec<String>=serde_json::from_str(&scopes).map_err(|_|AppError::InvalidState)?;
        if !scopes.iter().any(|scope|scope==GoogleProduct::Gmail.read_scope()) { return Err(AppError::PermissionDenied); }
        let now=chrono::Utc::now().to_rfc3339();
        mail::upsert_metadata(&tx,&id_text,&items,&now)?;
        if !items.is_empty() { history::record_change(&tx,"GMAIL_METADATA_SYNC",None,None,"Metadados do Gmail sincronizados",&now)?; }
        tx.commit()?;
        Ok(items.len())
    }
}
