use crate::services::google_drive::DriveMetadata;
use rusqlite::{params,Transaction};

pub fn apply_snapshot(tx:&Transaction<'_>,connection_id:&str,files:&[DriveMetadata],now:&str)->rusqlite::Result<()> {
    tx.execute("UPDATE external_drive_files SET status='DELETED',updated_at=?2 WHERE connection_id=?1 AND status='ACTIVE'",params![connection_id,now])?;
    for file in files {
        tx.execute("INSERT INTO external_drive_files(id,connection_id,external_id,name,mime_type,size_bytes,modified_at,web_view_link,status,created_at,updated_at,last_seen_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'ACTIVE',?9,?9,?9) ON CONFLICT(connection_id,external_id) DO UPDATE SET name=excluded.name,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes,modified_at=excluded.modified_at,web_view_link=excluded.web_view_link,status='ACTIVE',updated_at=excluded.updated_at,last_seen_at=excluded.last_seen_at",params![uuid::Uuid::new_v4().to_string(),connection_id,file.external_id,file.name,file.mime_type,file.size_bytes,file.modified_at,file.web_view_link,now])?;
    }
    Ok(())
}
