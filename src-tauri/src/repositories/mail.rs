use crate::services::gmail::GmailMetadata;
use rusqlite::{params,Transaction};

pub fn upsert_metadata(tx:&Transaction<'_>,connection_id:&str,items:&[GmailMetadata],now:&str)->rusqlite::Result<()> {
    for item in items {
        tx.execute("INSERT INTO external_mail_messages(id,connection_id,external_id,thread_id,subject,sender,snippet,received_at,status,created_at,updated_at,last_seen_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'ACTIVE',?9,?9,?9) ON CONFLICT(connection_id,external_id) DO UPDATE SET thread_id=excluded.thread_id,subject=excluded.subject,sender=excluded.sender,snippet=excluded.snippet,received_at=excluded.received_at,status='ACTIVE',updated_at=excluded.updated_at,last_seen_at=excluded.last_seen_at",params![uuid::Uuid::new_v4().to_string(),connection_id,item.external_id,item.thread_id,item.subject,item.sender,item.snippet,item.received_at,now])?;
    }
    Ok(())
}
