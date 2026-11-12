use crate::domain::{project_health::Observation, AppResult};
use rusqlite::{params, Connection};
pub fn persist(c: &mut Connection, observations: &[Observation]) -> AppResult<()> {
    let now = chrono::Utc::now().to_rfc3339();
    let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    for o in observations {
        // Ignore observations made before reimport, archive, or a more recent committed observation.
        tx.execute("UPDATE project_manifests SET health_status=?2,health_detail=?3,health_checked_at=?4 WHERE project_id=?1 AND manifest_hash=?5 AND dir_path=?6 AND manifest_key=?7 AND health_checked_at IS ?8 AND EXISTS(SELECT 1 FROM projects WHERE id=?1 AND status!='ARCHIVED')",
    params![o.project_id,o.status,o.detail,now,o.hash,o.dir_path,o.manifest_key,o.previous])?;
    }
    tx.commit()?;
    Ok(())
}

pub fn hashes(c: &Connection) -> rusqlite::Result<std::collections::HashMap<String, String>> {
    let mut stmt=c.prepare("SELECT m.project_id,m.manifest_hash FROM project_manifests m JOIN projects p ON p.id=m.project_id WHERE p.status!='ARCHIVED'")?;
    let rows = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect();
    rows
}
