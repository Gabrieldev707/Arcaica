use super::{commands::emit_change,error::AppErrorDto,BackendState};
use crate::{domain::permission::IntentContext,repositories::history,services::{ReadToolDefinition,ToolResult,ToolRuntime}};
use tauri::State;

fn args(request:tauri::ipc::Request<'_>,allowed:&[&str])->Result<serde_json::Value,AppErrorDto> {
    let value=match request.body(){tauri::ipc::InvokeBody::Json(value)=>value.clone(),_=>return Err(AppErrorDto::new("VALIDATION","Dados inválidos."))};
    super::input::validate_args(&value,allowed)?;
    Ok(value)
}

#[tauri::command]
pub fn list_agent_read_tools()->Vec<ReadToolDefinition> { ToolRuntime::registry().to_vec() }

#[tauri::command]
pub async fn run_agent_read_tool(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<ToolResult,AppErrorDto> {
    let value=args(request,&["agentId","key","arg","args"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let key:String=super::input::field(&value,"key")?;
    let arg:Option<String>=super::input::field(&value,"arg")?;
    let many:Option<crate::services::ToolArgs>=super::input::field(&value,"args")?;
    if arg.is_some()&&many.is_some(){return Err(AppErrorDto::new("VALIDATION","Dados inválidos."))}
    let emitted_id=agent_id.clone();
    let (result,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let result=match &many {Some(many)=>ToolRuntime::execute_args(conn,&agent_id,&key,many)?,None=>ToolRuntime::execute_with(conn,&agent_id,&key,arg.as_deref())?};
        let event=history::latest_event_after(conn,cursor,None,Some(&agent_id))?;
        Ok((result,event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&emitted_id,&["arcadia://presence-changed"]);
    Ok(result)
}

#[tauri::command]
pub async fn resume_agent_read_tool(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<ToolResult,AppErrorDto> {
    let value=args(request,&["context"])?;
    let context:IntentContext=super::input::field(&value,"context")?;
    let agent_id=context.agent_id.clone();
    let (result,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let result=ToolRuntime::resume(conn,&context)?;
        let event=history::latest_event_after(conn,cursor,None,Some(&context.agent_id))?;
        Ok((result,event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&agent_id,&["arcadia://presence-changed"]);
    Ok(result)
}
