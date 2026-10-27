use super::{commands::emit_change,error::AppErrorDto,BackendState};
use crate::{db::Db,repositories::{conversation,history},runtime::ChatGenerationManager,secrets::WindowsCredentialSecretStore,services::{ConversationService,ModelRouter,ModelRouterError,agent_turn::{self,TurnIdentity,TurnUpdate},model_turn_runtime::ModelTurnService}};
use serde::Serialize;
use tauri::{Emitter,State};
use uuid::Uuid;
use zeroize::Zeroizing;

fn args(request:tauri::ipc::Request<'_>,allowed:&[&str])->Result<serde_json::Value,AppErrorDto> {
    let value=match request.body(){tauri::ipc::InvokeBody::Json(value)=>value.clone(),_=>return Err(AppErrorDto::new("VALIDATION","Dados inválidos."))};
    super::input::validate_args(&value,allowed)?;
    Ok(value)
}
fn model_error(error:ModelRouterError)->AppErrorDto {
    AppErrorDto::new(error.code(),match error {
        ModelRouterError::ProviderNotConfigured=>"Configure um provedor e uma credencial para este Agent.",
        ModelRouterError::Timeout=>"O provedor não respondeu a tempo.",
        ModelRouterError::RateLimited=>"O provedor limitou as solicitações.",
        ModelRouterError::InvalidModel=>"Modelo indisponível ou inválido.",
        ModelRouterError::Cancelled=>"Geração cancelada.",
        ModelRouterError::InvalidInput=>"Dados inválidos.",
        ModelRouterError::SecretStoreUnavailable=>"Armazenamento seguro indisponível.",
        _=>"Não foi possível gerar a resposta.",
    })
}
#[derive(Clone,Serialize)]
#[serde(rename_all="camelCase")]
struct ChatNotice { agent_id:String,conversation_id:String,message_id:String,request_id:String,delta:Option<String>,round:u32 }

#[tauri::command]
pub fn list_model_providers()->Vec<crate::services::ProviderDefinition> {
    ModelRouter::providers().to_vec()
}

#[tauri::command]
pub async fn list_agent_conversations(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Vec<conversation::Conversation>,AppErrorDto> {
    let value=args(request,&["agentId"])?;
    let id:String=super::input::field(&value,"agentId")?;
    state.db()?.run_service(move |conn|ConversationService::list(conn,&id,100)).await.map_err(Into::into)
}
#[tauri::command]
pub async fn create_agent_conversation(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<conversation::Conversation,AppErrorDto> {
    let value=args(request,&["agentId","title"])?;
    let id:String=super::input::field(&value,"agentId")?;
    let title:String=super::input::field(&value,"title")?;
    let (conversation,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let conversation=ConversationService::create(conn,&id,&title)?;
        let event=history::latest_event_after(conn,cursor,None,Some(&id))?;
        Ok((conversation,event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&conversation.agent_id,&["arcadia://conversation-changed"]);
    Ok(conversation)
}
#[tauri::command]
pub async fn list_agent_messages(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Vec<conversation::Message>,AppErrorDto> {
    let value=args(request,&["agentId","conversationId"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let conversation_id:String=super::input::field(&value,"conversationId")?;
    state.db()?.run_service(move |conn|ConversationService::list_messages(conn,&agent_id,&conversation_id,100)).await.map_err(Into::into)
}
#[tauri::command]
pub async fn get_agent_model_status(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<String,AppErrorDto> {
    let value=args(request,&["agentId"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let status=state.db()?.run_service(move |conn|Ok(ModelRouter::status(conn,&WindowsCredentialSecretStore::new(),&agent_id))).await.map_err(AppErrorDto::from)?.map_err(model_error)?;
    Ok(status.into())
}
#[tauri::command]
pub async fn configure_agent_model(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<String,AppErrorDto> {
    let value=args(request,&["agentId","provider","model","maxOutputTokens","apiKey"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let provider:String=super::input::field(&value,"provider")?;
    let model:String=super::input::field(&value,"model")?;
    let max_output_tokens:i64=super::input::field(&value,"maxOutputTokens")?;
    let api_key=Zeroizing::new(super::input::field::<String>(&value,"apiKey")?);
    let (result,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let result=ModelRouter::configure(conn,&WindowsCredentialSecretStore::new(),&agent_id,&provider,&model,max_output_tokens,api_key.as_bytes());
        let event=history::latest_event_after(conn,cursor,None,Some(&agent_id))?;
        Ok((result,event))
    }).await.map_err(AppErrorDto::from)?;
    let configured=result.map_err(model_error)?;
    emit_change(&app,event,&configured.agent_id,&["arcadia://agent-changed"]);
    Ok("CONFIGURED".into())
}

#[tauri::command]
pub async fn get_agent_turn(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Option<crate::repositories::model_turn::TurnView>,AppErrorDto> {
    let value=args(request,&["agentId","conversationId"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let conversation_id:String=super::input::field(&value,"conversationId")?;
    state.db()?.run_service(move |conn|ModelTurnService::view(conn,&agent_id,&conversation_id)).await.map_err(Into::into)
}

async fn generate(app:tauri::AppHandle,db:Db,manager:ChatGenerationManager,agent_id:String,conversation_id:Option<String>,message_id:Option<String>,content:Option<String>)->Result<conversation::Message,AppErrorDto> {
    let request_id=Uuid::new_v4().to_string();
    let lease=std::sync::Arc::new(manager.claim(&agent_id,&request_id).ok_or_else(||AppErrorDto::new("CONFLICT","Este Agent já está respondendo."))?);
    let aid=agent_id.clone();let rid=request_id.clone();
    let (result,event)=db.run_service(move |conn|{
        let prepared=match ModelRouter::prepare(conn,&WindowsCredentialSecretStore::new(),&aid){Ok(v)=>v,Err(error)=>return Ok((Err(model_error(error)),None))};
        let conversation_id=if let Some(id)=conversation_id {id}else {
            let id=message_id.as_deref().ok_or(crate::domain::AppError::InvalidInput)?;
            conversation::get_message(conn,id)?.ok_or(crate::domain::AppError::NotFound)?.conversation_id
        };
        let cursor=history::event_cursor(conn)?;
        let (pending,_context,turn)=ModelTurnService::begin(conn,&aid,&conversation_id,&rid,prepared.model(),content.as_deref(),message_id.as_deref())?;
        let identity=TurnIdentity{agent_id:aid.clone(),conversation_id:pending.conversation_id,message_id:pending.id,request_id:rid,model:prepared.model().into(),max_output:prepared.max_output_tokens()};
        Ok((Ok((prepared,identity,turn)),history::latest_event_after(conn,cursor,None,Some(&aid))?))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&agent_id,&["arcadia://conversation-changed","arcadia://presence-changed"]);
    let (prepared,identity,turn)=result?;
    let notice=ChatNotice{agent_id:agent_id.clone(),conversation_id:identity.conversation_id.clone(),message_id:identity.message_id.clone(),request_id,delta:None,round:0};
    let _=app.emit("arcadia://chat-started",&notice);
    let worker_app=app.clone();let worker_notice=notice.clone();let worker_db=db.clone();let flag=lease.cancel_flag();let owned=identity.clone();let worker_lease=lease.clone();
    // Tauri owns the task; navigating away from the chat does not cancel an ASK.
    let task=tauri::async_runtime::spawn(async move {
        let _lease=worker_lease;
        let mut round=0;
        let mut notify=|update|{match update {
            TurnUpdate::Delta(delta)=>{let _=worker_app.emit("arcadia://chat-delta",ChatNotice{delta:Some(delta),round,..worker_notice.clone()});},
            TurnUpdate::RoundStarted=>{round+=1;let _=worker_app.emit("arcadia://chat-round",ChatNotice{round,..worker_notice.clone()});},
            TurnUpdate::Tool(_)=>{}, // Persisted tool query is the authority, never provider text.
            TurnUpdate::Changed=>{for event in ["arcadia://chat-state","arcadia://presence-changed","arcadia://activity-created"]{let _=worker_app.emit(event,&worker_notice);}},
            TurnUpdate::Finished=>{let _=worker_app.emit("arcadia://chat-finished",&worker_notice);},
        }};
        let result=agent_turn::drive(worker_db.clone(),owned,turn,&prepared,flag,&mut notify).await;
        if let Ok(message)=&result {if message.status=="COMPLETE" {
            let aid=worker_notice.agent_id.clone();let mid=message.id.clone();let idle_app=worker_app.clone();let idle_notice=worker_notice.clone();
            tauri::async_runtime::spawn(async move {tokio::time::sleep(std::time::Duration::from_millis(1800)).await;if worker_db.run_service(move |conn|ModelTurnService::idle_completed(conn,&aid,&mid)).await.unwrap_or(false){let _=idle_app.emit("arcadia://presence-changed",&idle_notice);}});
        }}
        result
    });
    match task.await {
        Ok(Ok(message))=>Ok(message),
        Ok(Err(_))|Err(_)=>{
            let aid=identity.agent_id;let mid=identity.message_id;
            let message=db.run_service(move |conn|{
                let previous=conversation::get_message(conn,&mid)?.ok_or(crate::domain::AppError::NotFound)?;
                if matches!(previous.status.as_str(),"PENDING"|"STREAMING"){ConversationService::fail_assistant(conn,&aid,&mid,"RUNTIME_ERROR")?;}
                conversation::get_message(conn,&mid)?.ok_or(crate::domain::AppError::NotFound)
            }).await.map_err(AppErrorDto::from)?;
            let _=app.emit("arcadia://chat-finished",&notice);let _=app.emit("arcadia://presence-changed",&notice);Ok(message)
        }
    }
}

#[tauri::command]
pub async fn send_agent_message(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>,manager:State<'_,ChatGenerationManager>)->Result<conversation::Message,AppErrorDto> {
    let value=args(request,&["agentId","conversationId","content"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let conversation_id:String=super::input::field(&value,"conversationId")?;
    let content:String=super::input::field(&value,"content")?;
    generate(app,state.db()?,manager.inner().clone(),agent_id,Some(conversation_id),None,Some(content)).await
}
#[tauri::command]
pub async fn retry_agent_message(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>,manager:State<'_,ChatGenerationManager>)->Result<conversation::Message,AppErrorDto> {
    let value=args(request,&["agentId","messageId"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let message_id:String=super::input::field(&value,"messageId")?;
    generate(app,state.db()?,manager.inner().clone(),agent_id,None,Some(message_id),None).await
}
#[tauri::command]
pub async fn cancel_agent_message(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>,manager:State<'_,ChatGenerationManager>)->Result<bool,AppErrorDto> {
    let value=args(request,&["agentId","requestId"])?;
    let agent_id:String=super::input::field(&value,"agentId")?;
    let request_id:String=super::input::field(&value,"requestId")?;
    crate::domain::validation::id(&agent_id).map_err(AppErrorDto::from)?;
    crate::domain::validation::id(&request_id).map_err(AppErrorDto::from)?;
    let aid=agent_id.clone();let rid=request_id.clone();
    let (cancelled,event)=state.db()?.run_service(move |conn|{let cursor=history::event_cursor(conn)?;let turn=ModelTurnService::cancel(conn,&aid,&rid)?;Ok((turn,history::latest_event_after(conn,cursor,None,Some(&aid))?))}).await.map_err(AppErrorDto::from)?;
    let Some(turn)=cancelled else{return Ok(false)};
    manager.cancel(&agent_id,&request_id);
    emit_change(&app,event,&agent_id,&["arcadia://conversation-changed","arcadia://presence-changed"]);
    let _=app.emit("arcadia://chat-finished",ChatNotice{agent_id,conversation_id:turn.conversation_id,message_id:turn.message_id,request_id,delta:None,round:0});
    Ok(true)
}
