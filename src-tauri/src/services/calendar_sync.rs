use crate::{domain::{AppError,AppResult},repositories::{connection,history},services::google_calendar::CalendarSyncBatch,secrets::SecretRef};
use rusqlite::{Connection,TransactionBehavior};
use uuid::Uuid;

pub struct CalendarSyncService;
impl CalendarSyncService {
    pub fn apply(conn:&mut Connection,id:Uuid,expected_token:Option<&str>,full:bool,batch:CalendarSyncBatch)->AppResult<usize> {
        if batch.next_sync_token.is_empty() || batch.next_sync_token.len()>8192 || batch.changes.len()>25000 { return Err(AppError::InvalidInput); }
        let id_text=id.to_string();
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let record=connection::get(&tx,&id_text)?.ok_or(AppError::NotFound)?;
        if record.key!="google-calendar" || record.status!="CONNECTED" || record.secret_ref.as_deref()!=Some(SecretRef::connection_oauth(id).as_str()) { return Err(AppError::InvalidState); }
        if connection::calendar_sync_token(&tx,&id_text)?.as_deref()!=expected_token { return Err(AppError::Conflict); }
        let now=chrono::Utc::now().to_rfc3339();
        connection::apply_calendar_changes(&tx,&id_text,&batch.changes,full,&now)?;
        connection::set_calendar_sync_token(&tx,&id_text,&batch.next_sync_token,&now)?;
        if full || !batch.changes.is_empty() {
            history::record_change(&tx,"GOOGLE_CALENDAR_SYNC",None,None,"Google Calendar sincronizado",&now)?;
        }
        tx.commit()?;
        Ok(batch.changes.len())
    }
}
