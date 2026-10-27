use rusqlite::{params,Connection,OptionalExtension};
use serde::Serialize;
use crate::domain::permission::{IntentContext,ApprovalRequest};

#[derive(Debug,Clone,Serialize,PartialEq)]
#[serde(rename_all="camelCase")]
pub struct TurnRecord {
    pub message_id:String,pub request_id:String,pub agent_id:String,pub conversation_id:String,pub project_id:Option<String>,pub state:String,pub model_key:String,pub context_hash:String,
}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct TurnStatus {pub message_id:String,pub request_id:String,pub agent_id:String,pub conversation_id:String,pub project_id:Option<String>,pub state:String,pub model_key:String,pub pending:Option<PendingTurnTool>}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct PendingTurnTool {pub call_id:String,pub tool_name:String,pub context:IntentContext,pub approval:Option<ApprovalRequest>}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct TurnToolSummary {pub call_id:String,pub tool_name:String,pub operation_id:String,pub state:String,pub created_at:String,pub updated_at:String}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct TurnView {pub turn:TurnRecord,pub pending:Option<PendingTurnTool>,pub tools:Vec<TurnToolSummary>,pub selected_sources:Vec<String>,pub estimated_tokens:usize}
pub fn latest_agent_message(conn:&Connection,agent_id:&str)->rusqlite::Result<Option<String>>{conn.query_row("SELECT message_id FROM model_turns WHERE agent_id=?1 ORDER BY created_at DESC,message_id DESC LIMIT 1",[agent_id],|r|r.get(0)).optional()}
pub fn request(conn:&Connection,agent_id:&str,request_id:&str)->rusqlite::Result<Option<TurnRecord>>{let id:Option<String>=conn.query_row("SELECT message_id FROM model_turns WHERE agent_id=?1 AND request_id=?2",params![agent_id,request_id],|r|r.get(0)).optional()?;id.map(|id|get(conn,&id)).transpose().map(Option::flatten)}
pub fn latest_view(conn:&Connection,agent_id:&str,conversation_id:&str)->rusqlite::Result<Option<TurnView>> {
    let id:Option<String>=conn.query_row("SELECT message_id FROM model_turns WHERE agent_id=?1 AND conversation_id=?2 ORDER BY created_at DESC,message_id DESC LIMIT 1",params![agent_id,conversation_id],|row|row.get(0)).optional()?;
    let Some(id)=id else{return Ok(None)};
    let turn=get(conn,&id)?.ok_or(rusqlite::Error::QueryReturnedNoRows)?;
    let (sources,estimated_tokens):(String,usize)=conn.query_row("SELECT selected_sources_json,estimated_tokens FROM model_turns WHERE message_id=?1",[&id],|row|Ok((row.get(0)?,row.get(1)?)))?;
    let selected_sources=serde_json::from_str(&sources).map_err(|_|rusqlite::Error::InvalidQuery)?;
    let mut statement=conn.prepare("SELECT call_id,tool_name,operation_id,state,created_at,updated_at FROM model_turn_tools WHERE message_id=?1 ORDER BY created_at,call_id LIMIT 4")?;
    let tools=statement.query_map([&id],|row|Ok(TurnToolSummary{call_id:row.get(0)?,tool_name:row.get(1)?,operation_id:row.get(2)?,state:row.get(3)?,created_at:row.get(4)?,updated_at:row.get(5)?}))?.collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(Some(TurnView{turn,pending:pending(conn,&id)?,tools,selected_sources,estimated_tokens}))
}
pub fn get(conn:&Connection,message_id:&str)->rusqlite::Result<Option<TurnRecord>> {
    conn.query_row("SELECT message_id,request_id,agent_id,conversation_id,project_id,state,model_key,context_hash FROM model_turns WHERE message_id=?1",[message_id],|r|Ok(TurnRecord{message_id:r.get(0)?,request_id:r.get(1)?,agent_id:r.get(2)?,conversation_id:r.get(3)?,project_id:r.get(4)?,state:r.get(5)?,model_key:r.get(6)?,context_hash:r.get(7)?})).optional()
}
pub fn insert(conn:&Connection,value:&TurnRecord,selected_json:&str,estimated:usize,now:&str)->rusqlite::Result<()> {
    conn.execute("INSERT INTO model_turns(message_id,request_id,agent_id,conversation_id,project_id,state,provider_key,model_key,context_hash,selected_sources_json,estimated_tokens,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,'GENERATING','OPENAI',?6,?7,?8,?9,?10,?10)",params![value.message_id,value.request_id,value.agent_id,value.conversation_id,value.project_id,value.model_key,value.context_hash,selected_json,estimated,now])?;
    conn.execute("UPDATE messages SET provider_key='OPENAI',model_key=?2 WHERE id=?1",params![value.message_id,value.model_key])?;
    Ok(())
}
pub fn set_state(conn:&Connection,message_id:&str,state:&str,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE model_turns SET state=?2,updated_at=?3 WHERE message_id=?1 AND state IN ('GENERATING','WAITING')",params![message_id,state,now])?;Ok(())
}
pub fn tool_exists(conn:&Connection,message_id:&str,call_id:&str)->rusqlite::Result<bool> {
    conn.query_row("SELECT EXISTS(SELECT 1 FROM model_turn_tools WHERE message_id=?1 AND call_id=?2)",params![message_id,call_id],|r|r.get(0))
}
pub fn insert_tool(conn:&Connection,message_id:&str,call_id:&str,tool_name:&str,context:&IntentContext,state:&str,now:&str)->rusqlite::Result<()> {
    let sealed=serde_json::to_string(context).map_err(|_|rusqlite::Error::InvalidQuery)?;
    conn.execute("INSERT INTO model_turn_tools(message_id,call_id,operation_id,tool_name,context_json,state,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7)",params![message_id,call_id,context.operation_id,tool_name,sealed,state,now])?;Ok(())
}
pub fn waiting_tool(conn:&Connection,message_id:&str,call_id:&str)->rusqlite::Result<Option<IntentContext>> {
    let value:Option<String>=conn.query_row("SELECT context_json FROM model_turn_tools WHERE message_id=?1 AND call_id=?2 AND state='WAITING'",params![message_id,call_id],|r|r.get(0)).optional()?;
    value.map(|text|serde_json::from_str(&text).map_err(|_|rusqlite::Error::InvalidQuery)).transpose()
}
pub fn set_tool_state(conn:&Connection,message_id:&str,call_id:&str,state:&str,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE model_turn_tools SET state=?3,updated_at=?4 WHERE message_id=?1 AND call_id=?2 AND state='WAITING'",params![message_id,call_id,state,now])?;Ok(())
}
pub fn active(conn:&Connection,agent_id:&str,conversation_id:&str)->rusqlite::Result<Option<TurnRecord>> {
    let id:Option<String>=conn.query_row("SELECT message_id FROM model_turns WHERE agent_id=?1 AND conversation_id=?2 AND state IN ('GENERATING','WAITING')",params![agent_id,conversation_id],|r|r.get(0)).optional()?;
    id.map(|id|get(conn,&id)).transpose().map(Option::flatten)
}
pub fn pending(conn:&Connection,message_id:&str)->rusqlite::Result<Option<PendingTurnTool>> {
    let row:Option<(String,String,String)>=conn.query_row("SELECT call_id,tool_name,context_json FROM model_turn_tools WHERE message_id=?1 AND state='WAITING' ORDER BY created_at LIMIT 1",[message_id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?;
    row.map(|(call_id,tool_name,text)|{
        let context:IntentContext=serde_json::from_str(&text).map_err(|_|rusqlite::Error::InvalidQuery)?;
        let approval=super::permission::approval_for_operation(conn,&context.operation_id)?;
        Ok(PendingTurnTool{call_id,tool_name,context,approval})
    }).transpose()
}
pub fn cancel_pending(conn:&Connection,message_id:&str,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE approval_requests SET status='CANCELLED',resolved_at=?2 WHERE operation_id IN (SELECT operation_id FROM model_turn_tools WHERE message_id=?1 AND state='WAITING') AND status IN ('PENDING','APPROVED') AND consumed_at IS NULL",params![message_id,now])?;
    conn.execute("UPDATE agent_intents SET status='CANCELLED',completed_at=?2,updated_at=?2 WHERE id IN (SELECT operation_id FROM model_turn_tools WHERE message_id=?1 AND state='WAITING') AND status IN ('RECEIVED','WAITING_PERMISSION')",params![message_id,now])?;
    conn.execute("UPDATE tool_executions SET status='CANCELLED',completed_at=?2,updated_at=?2 WHERE operation_id IN (SELECT operation_id FROM model_turn_tools WHERE message_id=?1 AND state='WAITING') AND status IN ('RECEIVED','WAITING')",params![message_id,now])?;
    conn.execute("UPDATE model_turn_tools SET state='CANCELLED',updated_at=?2 WHERE message_id=?1 AND state='WAITING'",params![message_id,now])?;Ok(())
}
pub fn recover(conn:&Connection,now:&str)->rusqlite::Result<()> {
    conn.execute("UPDATE approval_requests SET status='CANCELLED',resolved_at=?1 WHERE operation_id IN (SELECT operation_id FROM model_turn_tools WHERE state='WAITING') AND status IN ('PENDING','APPROVED') AND consumed_at IS NULL",[now])?;
    conn.execute("UPDATE model_turn_tools SET state='CANCELLED',updated_at=?1 WHERE state='WAITING'",[now])?;
    conn.execute("UPDATE model_turns SET state='FAILED',updated_at=?1 WHERE state IN ('GENERATING','WAITING')",[now])?;Ok(())
}
