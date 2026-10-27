use rusqlite::{params,Connection,OptionalExtension,Transaction};
use serde::Serialize;

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Conversation {
    pub id:String,
    pub project_id:Option<String>,
    pub agent_id:String,
    pub title:String,
    pub created_at:String,
    pub updated_at:String,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Message {
    pub id:String,
    pub conversation_id:String,
    pub role:String,
    pub content:String,
    pub status:String,
    pub provider_key:Option<String>,
    pub model_key:Option<String>,
    pub input_tokens:Option<i64>,
    pub output_tokens:Option<i64>,
    pub error_code:Option<String>,
    pub reply_to_message_id:Option<String>,
    pub attempt_number:i64,
    pub created_at:String,
    pub updated_at:Option<String>,
}
fn read_conversation(row:&rusqlite::Row<'_>)->rusqlite::Result<Conversation> {
    Ok(Conversation{id:row.get(0)?,project_id:row.get(1)?,agent_id:row.get(2)?,title:row.get(3)?,created_at:row.get(4)?,updated_at:row.get(5)?})
}
fn read_message(row:&rusqlite::Row<'_>)->rusqlite::Result<Message> {
    Ok(Message{id:row.get(0)?,conversation_id:row.get(1)?,role:row.get(2)?,content:row.get(3)?,status:row.get(4)?,provider_key:row.get(5)?,model_key:row.get(6)?,input_tokens:row.get(7)?,output_tokens:row.get(8)?,error_code:row.get(9)?,reply_to_message_id:row.get(10)?,attempt_number:row.get(11)?,created_at:row.get(12)?,updated_at:row.get(13)?})
}
const MESSAGE_COLUMNS:&str="id,conversation_id,role,content,status,provider_key,model_key,input_tokens,output_tokens,error_code,reply_to_message_id,attempt_number,created_at,updated_at";
pub fn mark_streaming(conn:&Connection,id:&str,now:&str)->rusqlite::Result<usize>{conn.execute("UPDATE messages SET status='STREAMING',updated_at=?2 WHERE id=?1 AND status='PENDING'",params![id,now])}
pub fn insert_conversation(tx:&Transaction<'_>,value:&Conversation)->rusqlite::Result<()> {
    tx.execute("INSERT INTO conversations(id,project_id,agent_id,title,provider,created_at,updated_at) VALUES (?1,?2,?3,?4,'LOCAL',?5,?6)",params![value.id,value.project_id,value.agent_id,value.title,value.created_at,value.updated_at])?;
    Ok(())
}
pub fn get_conversation(conn:&Connection,id:&str)->rusqlite::Result<Option<Conversation>> {
    conn.query_row("SELECT id,project_id,agent_id,coalesce(title,''),created_at,updated_at FROM conversations WHERE id=?1 AND archived_at IS NULL",[id],read_conversation).optional()
}
pub fn list_conversations(conn:&Connection,agent_id:&str,limit:i64)->rusqlite::Result<Vec<Conversation>> {
    let mut stmt=conn.prepare("SELECT id,project_id,agent_id,coalesce(title,''),created_at,updated_at FROM conversations WHERE agent_id=?1 AND archived_at IS NULL ORDER BY updated_at DESC,id DESC LIMIT ?2")?;
    let rows=stmt.query_map(params![agent_id,limit],read_conversation)?.collect();
    rows
}
pub fn insert_message(tx:&Transaction<'_>,value:&Message)->rusqlite::Result<()> {
    tx.execute("INSERT INTO messages(id,conversation_id,role,content,status,reply_to_message_id,attempt_number,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",params![value.id,value.conversation_id,value.role,value.content,value.status,value.reply_to_message_id,value.attempt_number,value.created_at,value.updated_at])?;
    tx.execute("UPDATE conversations SET updated_at=?2 WHERE id=?1",params![value.conversation_id,value.created_at])?;
    Ok(())
}
pub fn get_message(conn:&Connection,id:&str)->rusqlite::Result<Option<Message>> {
    conn.query_row(&format!("SELECT {MESSAGE_COLUMNS} FROM messages WHERE id=?1"),[id],read_message).optional()
}
pub fn list_messages(conn:&Connection,conversation_id:&str,limit:i64)->rusqlite::Result<Vec<Message>> {
    let mut stmt=conn.prepare(&format!("SELECT {MESSAGE_COLUMNS} FROM messages WHERE conversation_id=?1 ORDER BY created_at,id LIMIT ?2"))?;
    let rows=stmt.query_map(params![conversation_id,limit],read_message)?.collect();
    rows
}
pub fn recent_messages(conn:&Connection,conversation_id:&str,limit:i64)->rusqlite::Result<Vec<Message>> {
    let mut stmt=conn.prepare(&format!("SELECT {MESSAGE_COLUMNS} FROM messages WHERE conversation_id=?1 AND status='COMPLETE' AND role IN ('USER','ASSISTANT') ORDER BY created_at DESC,id DESC LIMIT ?2"))?;
    let mut rows:Vec<Message>=stmt.query_map(params![conversation_id,limit],read_message)?.collect::<rusqlite::Result<_>>()?;
    rows.reverse();
    Ok(rows)
}
pub fn pending_for_agent(conn:&Connection,agent_id:&str)->rusqlite::Result<bool> {
    conn.query_row("SELECT EXISTS(SELECT 1 FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.agent_id=?1 AND m.role='ASSISTANT' AND m.status IN ('PENDING','STREAMING'))",[agent_id],|r|r.get(0))
}
pub fn next_attempt(conn:&Connection,user_message_id:&str)->rusqlite::Result<i64> {
    conn.query_row("SELECT coalesce(max(attempt_number),0)+1 FROM messages WHERE reply_to_message_id=?1 AND role='ASSISTANT'",[user_message_id],|r|r.get(0))
}
pub fn complete(tx:&Transaction<'_>,id:&str,content:&str,provider:&str,model:&str,input:i64,output:i64,now:&str)->rusqlite::Result<usize> {
    tx.execute("UPDATE messages SET content=?2,status='COMPLETE',provider_key=?3,model_key=?4,input_tokens=?5,output_tokens=?6,updated_at=?7 WHERE id=?1 AND status IN ('PENDING','STREAMING')",params![id,content,provider,model,input,output,now])
}
pub fn end_with_status(tx:&Transaction<'_>,id:&str,status:&str,error_code:Option<&str>,now:&str)->rusqlite::Result<usize> {
    tx.execute("UPDATE messages SET status=?2,error_code=?3,updated_at=?4 WHERE id=?1 AND status IN ('PENDING','STREAMING')",params![id,status,error_code,now])
}
