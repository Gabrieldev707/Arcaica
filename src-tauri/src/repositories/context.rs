use rusqlite::{params,Connection};

#[derive(Debug,Clone)]
pub struct ContextDatum { pub id:String,pub kind:String,pub content:String,pub source:String }

pub fn agent_instructions(conn:&Connection,agent_id:&str)->rusqlite::Result<String> {
    conn.query_row("SELECT instructions FROM agent_profiles WHERE agent_id=?1",[agent_id],|r|r.get(0))
}
pub fn memories(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,kind,content,source FROM memory_entries WHERE archived_at IS NULL AND (agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2)) ORDER BY created_at DESC,id DESC LIMIT 12")?;
    let rows=stmt.query_map(params![agent_id,project_id],|r|Ok(ContextDatum{id:r.get(0)?,kind:r.get(1)?,content:r.get(2)?,source:r.get(3)?}))?.collect();
    rows
}
pub fn tasks(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,title,coalesce(description,'') FROM personal_tasks WHERE status NOT IN ('DONE','CANCELLED') AND (agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2)) ORDER BY due_at IS NULL,due_at,updated_at DESC,id LIMIT 6")?;
    let rows=stmt.query_map(params![agent_id,project_id],|r|Ok(ContextDatum{id:r.get(0)?,kind:"TASK".into(),content:format!("{}: {}",r.get::<_,String>(1)?,r.get::<_,String>(2)?),source:"LOCAL_TASK".into()}))?.collect();
    rows
}
pub fn notes(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,title,content FROM personal_notes WHERE archived_at IS NULL AND (agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2)) ORDER BY pinned DESC,updated_at DESC,id LIMIT 4")?;
    let rows=stmt.query_map(params![agent_id,project_id],|r|Ok(ContextDatum{id:r.get(0)?,kind:"NOTE".into(),content:format!("{}: {}",r.get::<_,String>(1)?,r.get::<_,String>(2)?),source:"LOCAL_NOTE".into()}))?.collect();
    rows
}
pub fn files(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,title,description FROM file_references WHERE archived_at IS NULL AND source IN ('USER','ARCADIA') AND (agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2)) ORDER BY pinned DESC,updated_at DESC,id LIMIT 4")?;
    let rows=stmt.query_map(params![agent_id,project_id],|r|Ok(ContextDatum{id:r.get(0)?,kind:"FILE_REFERENCE".into(),content:format!("{}: {}",r.get::<_,String>(1)?,r.get::<_,String>(2)?),source:"LOCAL_FILE_METADATA".into()}))?.collect();
    rows
}
pub fn calendar(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,title,starts_at FROM calendar_items WHERE cancelled_at IS NULL AND status='CONFIRMED' AND source='LOCAL' AND starts_at>=?3 AND (agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2)) ORDER BY starts_at,id LIMIT 6")?;
    let since=(chrono::Utc::now()-chrono::Duration::days(1)).to_rfc3339();
    let rows=stmt.query_map(params![agent_id,project_id,since],|r|Ok(ContextDatum{id:r.get(0)?,kind:"CALENDAR".into(),content:format!("{} at {}",r.get::<_,String>(1)?,r.get::<_,String>(2)?),source:"LOCAL_CALENDAR".into()}))?.collect();
    rows
}
pub fn activities(conn:&Connection,agent_id:&str,project_id:Option<&str>)->rusqlite::Result<Vec<ContextDatum>> {
    let mut stmt=conn.prepare("SELECT id,title,kind FROM activities WHERE agent_id=?1 OR (agent_id IS NULL AND ?2 IS NOT NULL AND project_id=?2) ORDER BY created_at DESC,id DESC LIMIT 4")?;
    let rows=stmt.query_map(params![agent_id,project_id],|r|Ok(ContextDatum{id:r.get(0)?,kind:"ACTIVITY".into(),content:r.get(1)?,source:format!("LOCAL_ACTIVITY_{}",r.get::<_,String>(2)?)}))?.collect();
    rows
}
