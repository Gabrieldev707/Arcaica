use rusqlite::{params,Connection};

pub fn begin(conn:&Connection,operation_id:&str,agent_id:&str,project_id:Option<&str>,tool_key:&str,now:&str)->rusqlite::Result<()> {
    conn.execute("INSERT INTO tool_executions(operation_id,agent_id,project_id,tool_key,status,created_at,updated_at) VALUES (?1,?2,?3,?4,'RECEIVED',?5,?5)",params![operation_id,agent_id,project_id,tool_key,now])?;
    Ok(())
}
pub fn waiting(conn:&Connection,operation_id:&str,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE tool_executions SET status='WAITING',updated_at=?2 WHERE operation_id=?1 AND status='RECEIVED'",params![operation_id,now])?;
    Ok(())
}
pub fn finish(conn:&Connection,operation_id:&str,status:&str,item_count:usize,result_bytes:usize,now:&str)->rusqlite::Result<usize> {
    conn.execute("UPDATE tool_executions SET status=?2,item_count=?3,result_bytes=?4,updated_at=?5,completed_at=?5 WHERE operation_id=?1 AND status IN ('RECEIVED','WAITING')",params![operation_id,status,item_count,result_bytes,now])
}
pub fn recover_interrupted(conn:&Connection,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE tool_executions SET status=CASE WHEN status='WAITING' THEN 'CANCELLED' ELSE 'FAILED' END,updated_at=?1,completed_at=?1 WHERE status IN ('RECEIVED','WAITING')",[now])?;
    Ok(())
}
