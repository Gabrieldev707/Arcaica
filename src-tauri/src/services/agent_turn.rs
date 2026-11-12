use super::{model_turn::{ModelTurn,ProviderRound,TurnStep},model_turn_runtime::ModelTurnService,model_router::PreparedModel,ConversationService,ModelOutput,ModelRouterError};
use crate::{db::Db,domain::AppError,repositories::conversation};
use serde_json::{json,Value};
use std::{future::Future,pin::Pin,sync::{Arc,atomic::{AtomicBool,Ordering}},time::{Duration,Instant}};

pub type RoundFuture<'a>=Pin<Box<dyn Future<Output=Result<ProviderRound,ModelRouterError>>+Send+'a>>;
pub trait RoundSource:Send+Sync {
    fn round<'a>(&'a self,payload:Value,cancel:&'a AtomicBool,delta:&'a mut (dyn FnMut(&str)+Send))->RoundFuture<'a>;
}
impl RoundSource for PreparedModel {
    fn round<'a>(&'a self,payload:Value,cancel:&'a AtomicBool,delta:&'a mut (dyn FnMut(&str)+Send))->RoundFuture<'a> {
        Box::pin(super::provider_round::stream_round(self,payload,cancel,delta))
    }
}
#[derive(Clone)]
pub struct TurnIdentity {pub agent_id:String,pub conversation_id:String,pub message_id:String,pub request_id:String,pub model:String,pub max_output:i64}
#[derive(Debug)]
pub enum TurnUpdate {Delta(String),RoundStarted,Tool(String),Changed,Finished}

/// Explicit user turn only: four read calls maximum, one per round, no background autonomy.
pub async fn drive<S:RoundSource>(db:Db,identity:TurnIdentity,mut turn:ModelTurn,source:&S,cancel:Arc<AtomicBool>,notify:&mut (dyn FnMut(TurnUpdate)+Send))->Result<conversation::Message,AppError> {
    let deadline=Instant::now()+Duration::from_secs(600);
    let result:Result<ModelOutput,ModelRouterError>=async {
        loop {
            if cancel.load(Ordering::Acquire){return Err(ModelRouterError::Cancelled);}
            if Instant::now()>=deadline{return Err(ModelRouterError::Timeout);}
            let owned=identity.clone();
            db.run_service(move |conn|{
                let current=ModelTurnService::status(conn,&owned.agent_id,&owned.conversation_id)?.ok_or(AppError::Conflict)?;
                if current.request_id!=owned.request_id||current.message_id!=owned.message_id||current.state!="GENERATING" {return Err(AppError::Conflict);}
                let actor=crate::repositories::agent::get(conn,&owned.agent_id)?.ok_or(AppError::NotFound)?;
                if actor.runtime_state!="RUNNING"||actor.status!="ENABLED" {return Err(AppError::Conflict);}
                ModelTurnService::generating(conn,&owned.agent_id,&owned.message_id,&owned.request_id)?;
                Ok(())
            }).await.map_err(|_|ModelRouterError::InvalidState)?;
            notify(TurnUpdate::RoundStarted);
            notify(TurnUpdate::Changed);
            let payload=turn.payload(&identity.model,identity.max_output)?;
            let round={
                let mut delta=|text:&str|{if !cancel.load(Ordering::Acquire){notify(TurnUpdate::Delta(text.into()));}};
                source.round(payload,&cancel,&mut delta).await?
            };
            if cancel.load(Ordering::Acquire){return Err(ModelRouterError::Cancelled);}
            match turn.accept(round)? {
                TurnStep::Complete(answer)=>return Ok(answer),
                TurnStep::Tool(call)=>{
                    let owned=identity.clone();let stopped=cancel.clone();db.run_service(move |conn|{if stopped.load(Ordering::Acquire){return Err(AppError::Conflict)}ModelTurnService::working(conn,&owned.agent_id,&owned.message_id,&owned.request_id)}).await.map_err(|_|ModelRouterError::InvalidState)?;
                    notify(TurnUpdate::Changed);
                    notify(TurnUpdate::Tool(call.key.clone()));
                    let owned=identity.clone();let requested=call.clone();
                    let stopped=cancel.clone();let outcome=db.run_service(move |conn|{if stopped.load(Ordering::Acquire){return Err(AppError::Conflict)}ModelTurnService::tool(conn,&owned.agent_id,&owned.message_id,&owned.request_id,&requested)}).await;
                    let mut tool=match outcome {
                        Ok(result)=>result,
                        Err(AppError::Unavailable)=>{turn.return_tool(&call.call_id,json!({"status":"UNAVAILABLE","items":[]}))?;continue;},
                        Err(_)=>return Err(ModelRouterError::InvalidState),
                    };
                    notify(TurnUpdate::Changed);
                    while tool.status=="PENDING" {
                        if cancel.load(Ordering::Acquire){return Err(ModelRouterError::Cancelled);}
                        if Instant::now()>=deadline{return Err(ModelRouterError::Timeout);}
                        tokio::time::sleep(Duration::from_millis(250)).await;
                        let owned=identity.clone();let call_id=call.call_id.clone();
                        let stopped=cancel.clone();tool=db.run_service(move |conn|{if stopped.load(Ordering::Acquire){return Err(AppError::Conflict)}ModelTurnService::resume_tool(conn,&owned.agent_id,&owned.message_id,&owned.request_id,&call_id)}).await.map_err(|_|ModelRouterError::InvalidState)?;
                    }
                    notify(TurnUpdate::Changed);
                    let mut value=json!({"status":tool.status,"items":tool.items,"provenance":"permissioned_read_tool","tool":call.key});
                    value["truncated"]=json!(false);
                    while serde_json::to_vec(&value).map_err(|_|ModelRouterError::InvalidResponse)?.len()>super::model_turn::MAX_TOOL_BYTES {
                        value["truncated"]=json!(true);
                        if value["items"].as_array_mut().ok_or(ModelRouterError::InvalidResponse)?.pop().is_none(){return Err(ModelRouterError::ToolLimit);}
                    }
                    turn.return_tool(&call.call_id,value)?;
                }
            }
        }
    }.await;
    let owned=identity.clone();let flag=cancel.clone();
    let message=db.run_service(move |conn|{
        let current=conversation::get_message(conn,&owned.message_id)?.ok_or(AppError::NotFound)?;
        if matches!(current.status.as_str(),"CANCELLED"|"FAILED"|"COMPLETE"){return Ok(current);}
        if flag.load(Ordering::Acquire){ConversationService::cancel_assistant(conn,&owned.agent_id,&owned.message_id)?;}
        else {match result {
            Ok(answer)=>{
                if ConversationService::finish_assistant(conn,&owned.agent_id,&owned.message_id,&answer.text,"OPENAI",&owned.model,answer.input_tokens,answer.output_tokens).is_err(){ConversationService::fail_assistant(conn,&owned.agent_id,&owned.message_id,"INVALID_STATE")?;}
            },
            Err(ModelRouterError::Cancelled)=>ConversationService::cancel_assistant(conn,&owned.agent_id,&owned.message_id)?,
            Err(error)=>ConversationService::fail_assistant(conn,&owned.agent_id,&owned.message_id,error.code())?,
        }}
        conversation::get_message(conn,&owned.message_id)?.ok_or(AppError::NotFound)
    }).await?;
    notify(TurnUpdate::Changed);notify(TurnUpdate::Finished);
    Ok(message)
}
