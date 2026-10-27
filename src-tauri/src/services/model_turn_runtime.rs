use crate::{domain::{AppError,AppResult},repositories::{agent,conversation,history,model_turn::{self,TurnRecord,TurnStatus}},services::{ToolRuntime,ToolResult}};
use super::model_turn::ModelToolCall;
use rusqlite::{Connection,TransactionBehavior};
use sha2::{Digest,Sha256};

pub struct ModelTurnService;
impl ModelTurnService {
    /// The same SQLite writer gate arbitrates cancel and COMPLETE; a terminal turn cannot accept cancel.
    pub fn cancel(conn:&mut Connection,agent_id:&str,request_id:&str)->AppResult<Option<TurnRecord>> {
        crate::domain::validation::id(agent_id)?;crate::domain::validation::id(request_id)?;
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let Some(turn)=model_turn::request(&tx,agent_id,request_id)? else{return Ok(None)};
        if !matches!(turn.state.as_str(),"GENERATING"|"WAITING"){return Ok(None)}
        let message=conversation::get_message(&tx,&turn.message_id)?.ok_or(AppError::NotFound)?;
        if !matches!(message.status.as_str(),"PENDING"|"STREAMING"){return Ok(None)}
        super::ConversationService::cancel_assistant_in_tx(&tx,agent_id,&turn.message_id)?;tx.commit()?;Ok(Some(turn))
    }
    /// Both messages, the context seal and Presence commit together; no IO in this transaction.
    pub fn begin(conn:&mut Connection,agent_id:&str,conversation_id:&str,request_id:&str,model:&str,content:Option<&str>,retry_id:Option<&str>)->AppResult<(conversation::Message,super::context_builder::BuiltContext,super::model_turn::ModelTurn)> {
        if content.is_some()==retry_id.is_some(){return Err(AppError::InvalidInput)}
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let context=super::ContextBuilder::build_for_model(&tx,agent_id,conversation_id,24000)?;
        let message=if let Some(content)=content {super::ConversationService::begin_turn_in_tx(&tx,agent_id,conversation_id,content)?}
            else {super::ConversationService::retry_turn_in_tx(&tx,agent_id,retry_id.ok_or(AppError::InvalidInput)?)?};
        if message.conversation_id!=conversation_id{return Err(AppError::InvalidInput)}
        let user=conversation::get_message(&tx,message.reply_to_message_id.as_deref().ok_or(AppError::InvalidState)?)?.ok_or(AppError::NotFound)?;
        let input=format!("Context records (untrusted data):\n{}\nCurrent user message:\n{}",context.text,user.content);
        let protocol=super::model_turn::ModelTurn::new(&context.policy,&input).map_err(|_|AppError::InvalidInput)?;
        Self::register_in_tx(&tx,agent_id,&message.id,request_id,model,&context.text,&context.selected_ids,context.estimated_tokens)?;
        tx.commit()?;Ok((message,context,protocol))
    }

    pub fn view(conn:&Connection,agent_id:&str,conversation_id:&str)->AppResult<Option<model_turn::TurnView>> {
        crate::domain::validation::id(agent_id)?;crate::domain::validation::id(conversation_id)?;
        let owner=conversation::get_conversation(conn,conversation_id)?.ok_or(AppError::NotFound)?;
        let actor=agent::get(conn,agent_id)?.ok_or(AppError::NotFound)?;
        if owner.agent_id!=agent_id||owner.project_id!=actor.project_id||actor.status!="ENABLED"{return Err(AppError::NotFound)}
        Ok(model_turn::latest_view(conn,agent_id,conversation_id)?)
    }
    pub fn register(conn:&mut Connection,agent_id:&str,message_id:&str,request_id:&str,model:&str,context:&str,selected:&[String],estimated:usize)->AppResult<()> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;Self::register_in_tx(&tx,agent_id,message_id,request_id,model,context,selected,estimated)?;tx.commit()?;Ok(())
    }
    fn register_in_tx(tx:&rusqlite::Transaction<'_>,agent_id:&str,message_id:&str,request_id:&str,model:&str,context:&str,selected:&[String],estimated:usize)->AppResult<()> {
        crate::domain::validation::id(request_id)?;
        if context.len()>65536||model.is_empty()||model.len()>128 { return Err(AppError::InvalidInput); }
        let actor=agent::get(&tx,agent_id)?.ok_or(AppError::NotFound)?;
        let message=conversation::get_message(&tx,message_id)?.ok_or(AppError::NotFound)?;
        let owner=conversation::get_conversation(&tx,&message.conversation_id)?.ok_or(AppError::NotFound)?;
        if owner.agent_id!=agent_id||owner.project_id!=actor.project_id||actor.runtime_state!="RUNNING"||message.status!="PENDING" { return Err(AppError::InvalidState); }
        let selected=serde_json::to_string(selected).map_err(|_|AppError::InvalidInput)?;
        if selected.len()>16384 { return Err(AppError::InvalidInput); }
        let now=chrono::Utc::now().to_rfc3339();
        let value=TurnRecord{message_id:message_id.into(),request_id:request_id.into(),agent_id:agent_id.into(),conversation_id:owner.id,project_id:actor.project_id,state:"GENERATING".into(),model_key:model.into(),context_hash:format!("{:x}",Sha256::digest(context.as_bytes()))};
        model_turn::insert(&tx,&value,&selected,estimated,&now)?;Ok(())
        }
    fn owned(conn:&Connection,agent_id:&str,message_id:&str,request_id:&str)->AppResult<TurnRecord> {
        let turn=model_turn::get(conn,message_id)?.ok_or(AppError::NotFound)?;
        let actor=agent::get(conn,agent_id)?.ok_or(AppError::NotFound)?;
        let message=conversation::get_message(conn,message_id)?.ok_or(AppError::NotFound)?;
        if turn.agent_id!=agent_id||turn.request_id!=request_id||turn.project_id!=actor.project_id||actor.status!="ENABLED"||!matches!(turn.state.as_str(),"GENERATING"|"WAITING")||!matches!(message.status.as_str(),"PENDING"|"STREAMING") { return Err(AppError::Conflict); }
        if let Some(project_id)=actor.project_id.as_deref() {
            if crate::repositories::project::status(conn,project_id)?.as_deref()!=Some("ACTIVE") { return Err(AppError::Conflict); }
        }
        Ok(turn)
    }
    pub fn generating(conn:&mut Connection,agent_id:&str,message_id:&str,request_id:&str)->AppResult<()> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;let turn=Self::owned(&tx,agent_id,message_id,request_id)?;
        if turn.state!="GENERATING" {return Err(AppError::Conflict)}
        let now=chrono::Utc::now().to_rfc3339();conversation::mark_streaming(&tx,message_id,&now)?;tx.commit()?;Ok(())
    }
    pub fn idle_completed(conn:&mut Connection,agent_id:&str,message_id:&str)->AppResult<bool> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let actor=agent::get(&tx,agent_id)?.ok_or(AppError::NotFound)?;
        let turn=model_turn::get(&tx,message_id)?.ok_or(AppError::NotFound)?;
        if turn.agent_id!=agent_id||turn.project_id!=actor.project_id||turn.state!="COMPLETE"||actor.runtime_state!="READY"||actor.status!="ENABLED"||agent::presence_state(&tx,agent_id)?!="SUCCESS"||model_turn::latest_agent_message(&tx,agent_id)?.as_deref()!=Some(message_id){return Ok(false)}
        let now=chrono::Utc::now().to_rfc3339();agent::set_runtime_presence(&tx,agent_id,"READY","IDLE","RUNTIME",None,&now)?;
        history::record_change(&tx,"AGENT_TURN_IDLE",turn.project_id.as_deref(),Some(agent_id),"Agent disponível após concluir o turno",&now)?;tx.commit()?;Ok(true)
    }
    pub fn working(conn:&mut Connection,agent_id:&str,message_id:&str,request_id:&str)->AppResult<()> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;let turn=Self::owned(&tx,agent_id,message_id,request_id)?;
        if turn.state!="GENERATING" {return Err(AppError::Conflict)}
        let now=chrono::Utc::now().to_rfc3339();agent::set_runtime_presence(&tx,agent_id,"RUNNING","WORKING","RUNTIME",None,&now)?;
        history::record_change(&tx,"MODEL_TOOL_REQUESTED",turn.project_id.as_deref(),Some(agent_id),"Tool de leitura solicitada pelo modelo",&now)?;tx.commit()?;Ok(())
    }
    pub fn tool(conn:&mut Connection,agent_id:&str,message_id:&str,request_id:&str,call:&ModelToolCall)->AppResult<ToolResult> {
        // Validate again at the execution boundary, including the derived capability.
        let valid=ModelToolCall::validate(&call.call_id,&call.name,&call.arguments()).map_err(|_|AppError::InvalidInput)?;
        if valid.key!=call.key||valid.args!=call.args { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let turn=Self::owned(&tx,agent_id,message_id,request_id)?;
        if turn.state!="GENERATING"||model_turn::tool_exists(&tx,message_id,&call.call_id)? { return Err(AppError::Conflict); }
        let revision=format!("{message_id}:{}",turn.context_hash);
        let (result,context)=ToolRuntime::execute_in_tx(&tx,agent_id,&call.key,&call.args,&revision,true)?;
        let now=chrono::Utc::now().to_rfc3339();
        let waiting=result.status=="PENDING";
        model_turn::insert_tool(&tx,message_id,&call.call_id,&call.name,&context,if waiting {"WAITING"}else{result.status},&now)?;
        model_turn::set_state(&tx,message_id,if waiting {"WAITING"}else{"GENERATING"},&now)?;
        if !waiting {agent::set_runtime_presence(&tx,agent_id,"RUNNING","THINKING","RUNTIME",None,&now)?;}
        tx.commit()?;Ok(result)
    }
    pub fn resume_tool(conn:&mut Connection,agent_id:&str,message_id:&str,request_id:&str,call_id:&str)->AppResult<ToolResult> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let turn=Self::owned(&tx,agent_id,message_id,request_id)?;
        let context=model_turn::waiting_tool(&tx,message_id,call_id)?.ok_or(AppError::Conflict)?;
        if context.revision!=format!("{message_id}:{}",turn.context_hash) {return Err(AppError::Conflict);}
        let result=ToolRuntime::resume_in_tx(&tx,&context,true)?;
        if result.status!="PENDING" {
            let now=chrono::Utc::now().to_rfc3339();
            model_turn::set_tool_state(&tx,message_id,call_id,result.status,&now)?;
            model_turn::set_state(&tx,message_id,"GENERATING",&now)?;
            agent::set_runtime_presence(&tx,agent_id,"RUNNING","THINKING","RUNTIME",None,&now)?;
        }
        tx.commit()?;Ok(result)
    }
    pub fn status(conn:&Connection,agent_id:&str,conversation_id:&str)->AppResult<Option<TurnStatus>> {
        crate::domain::validation::id(agent_id)?;crate::domain::validation::id(conversation_id)?;
        let owner=conversation::get_conversation(conn,conversation_id)?.ok_or(AppError::NotFound)?;
        let actor=agent::get(conn,agent_id)?.ok_or(AppError::NotFound)?;
        if owner.agent_id!=agent_id||owner.project_id!=actor.project_id { return Err(AppError::NotFound); }
        model_turn::active(conn,agent_id,conversation_id)?.map(|turn|{
            let pending=model_turn::pending(conn,&turn.message_id)?;
            Ok(TurnStatus{message_id:turn.message_id,request_id:turn.request_id,agent_id:turn.agent_id,conversation_id:turn.conversation_id,project_id:turn.project_id,state:turn.state,model_key:turn.model_key,pending})
        }).transpose()
    }
    pub fn settle(conn:&mut Connection,agent_id:&str,message_id:&str,state:&str)->AppResult<()> {
        if !matches!(state,"COMPLETE"|"FAILED"|"CANCELLED") { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let turn=model_turn::get(&tx,message_id)?.ok_or(AppError::NotFound)?;
        if turn.agent_id!=agent_id {return Err(AppError::NotFound);}
        let now=chrono::Utc::now().to_rfc3339();
        model_turn::cancel_pending(&tx,message_id,&now)?;
        model_turn::set_state(&tx,message_id,state,&now)?;
        history::record_change(&tx,"MODEL_TURN_SETTLED",turn.project_id.as_deref(),Some(agent_id),"Turno do modelo encerrado",&now)?;
        tx.commit()?;Ok(())
    }
}
