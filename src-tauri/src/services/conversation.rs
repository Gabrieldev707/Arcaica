use crate::{domain::{AppError,AppResult},repositories::{agent,conversation::{self,Conversation,Message},history,project}};
use rusqlite::{Connection,TransactionBehavior};
use uuid::Uuid;

fn valid_text(text:&str,max:usize)->bool {
    !text.trim().is_empty()&&text.chars().count()<=max&&text.len()<=max*4&&
    !text.chars().any(|c|c=='\0'||(c.is_control()&&c!='\n'&&c!='\t'&&c!='\r'))
}
fn active_agent(conn:&Connection,id:&str)->AppResult<crate::domain::Agent> {
    crate::domain::validation::id(id)?;
    let value=agent::get(conn,id)?.ok_or(AppError::NotFound)?;
    if value.status!="ENABLED" { return Err(AppError::InvalidState); }
    if let Some(project_id)=&value.project_id {
        if project::get(conn,project_id)?.is_none_or(|p|p.status!="ACTIVE") { return Err(AppError::InvalidState); }
    }
    Ok(value)
}
fn owned_conversation(conn:&Connection,agent_id:&str,id:&str)->AppResult<Conversation> {
    crate::domain::validation::id(id)?;
    let agent=active_agent(conn,agent_id)?;
    let value=conversation::get_conversation(conn,id)?.ok_or(AppError::NotFound)?;
    if value.agent_id!=agent_id||value.project_id!=agent.project_id { return Err(AppError::NotFound); }
    Ok(value)
}

pub struct ConversationService;
impl ConversationService {
    pub fn create(conn:&mut Connection,agent_id:&str,title:&str)->AppResult<Conversation> {
        if !valid_text(title,120) { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let agent=active_agent(&tx,agent_id)?;
        let now=chrono::Utc::now().to_rfc3339();
        let value=Conversation{id:Uuid::new_v4().to_string(),project_id:agent.project_id,agent_id:agent_id.into(),title:title.trim().into(),created_at:now.clone(),updated_at:now.clone()};
        conversation::insert_conversation(&tx,&value)?;
        history::record_change(&tx,"CONVERSATION_CREATED",value.project_id.as_deref(),Some(agent_id),"Conversa iniciada",&now)?;
        tx.commit()?;
        Ok(value)
    }
    pub fn list(conn:&Connection,agent_id:&str,limit:i64)->AppResult<Vec<Conversation>> {
        if !(1..=100).contains(&limit) { return Err(AppError::InvalidInput); }
        active_agent(conn,agent_id)?;
        Ok(conversation::list_conversations(conn,agent_id,limit)?)
    }
    pub fn list_messages(conn:&Connection,agent_id:&str,conversation_id:&str,limit:i64)->AppResult<Vec<Message>> {
        if !(1..=100).contains(&limit) { return Err(AppError::InvalidInput); }
        owned_conversation(conn,agent_id,conversation_id)?;
        Ok(conversation::list_messages(conn,conversation_id,limit)?)
    }
    pub fn append_user(conn:&mut Connection,agent_id:&str,conversation_id:&str,content:&str)->AppResult<Message> {
        if !valid_text(content,16384) { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let conversation=owned_conversation(&tx,agent_id,conversation_id)?;
        if conversation::pending_for_agent(&tx,agent_id)? { return Err(AppError::Conflict); }
        let now=chrono::Utc::now().to_rfc3339();
        let value=Message{id:Uuid::new_v4().to_string(),conversation_id:conversation_id.into(),role:"USER".into(),content:content.trim().into(),status:"COMPLETE".into(),provider_key:None,model_key:None,input_tokens:None,output_tokens:None,error_code:None,reply_to_message_id:None,attempt_number:1,created_at:now.clone(),updated_at:Some(now.clone())};
        conversation::insert_message(&tx,&value)?;
        history::record_change(&tx,"USER_MESSAGE_CREATED",conversation.project_id.as_deref(),Some(agent_id),"Mensagem enviada",&now)?;
        tx.commit()?;
        Ok(value)
    }
    pub fn begin_assistant(conn:&mut Connection,agent_id:&str,conversation_id:&str,user_message_id:&str,attempt:i64)->AppResult<Message> {
        crate::domain::validation::id(user_message_id)?;
        if !(1..=10).contains(&attempt) { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let conversation=owned_conversation(&tx,agent_id,conversation_id)?;
        let user=conversation::get_message(&tx,user_message_id)?.ok_or(AppError::NotFound)?;
        if user.conversation_id!=conversation_id||user.role!="USER"||user.status!="COMPLETE" { return Err(AppError::InvalidInput); }
        if conversation::pending_for_agent(&tx,agent_id)? { return Err(AppError::Conflict); }
        let now=chrono::Utc::now().to_rfc3339();
        let value=Message{id:Uuid::new_v4().to_string(),conversation_id:conversation_id.into(),role:"ASSISTANT".into(),content:String::new(),status:"PENDING".into(),provider_key:None,model_key:None,input_tokens:None,output_tokens:None,error_code:None,reply_to_message_id:Some(user_message_id.into()),attempt_number:attempt,created_at:now.clone(),updated_at:Some(now.clone())};
        conversation::insert_message(&tx,&value)?;
        history::record_change(&tx,"ASSISTANT_GENERATION_STARTED",conversation.project_id.as_deref(),Some(agent_id),"Resposta iniciada",&now)?;
        tx.commit()?;
        Ok(value)
    }
    /// Commits both messages and Presence together; provider IO happens afterwards.
    pub fn begin_turn(conn:&mut Connection,agent_id:&str,conversation_id:&str,content:&str)->AppResult<Message> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let assistant=Self::begin_turn_in_tx(&tx,agent_id,conversation_id,content)?;tx.commit()?;Ok(assistant)
    }
    pub(crate) fn begin_turn_in_tx(tx:&rusqlite::Transaction<'_>,agent_id:&str,conversation_id:&str,content:&str)->AppResult<Message> {
        if !valid_text(content,16384) { return Err(AppError::InvalidInput); }
        let owner=owned_conversation(&tx,agent_id,conversation_id)?;
        let agent=active_agent(&tx,agent_id)?;
        if agent.runtime_state!="READY"||conversation::pending_for_agent(&tx,agent_id)? { return Err(AppError::Conflict); }
        let now=chrono::Utc::now().to_rfc3339();
        let user=Message{id:Uuid::new_v4().to_string(),conversation_id:conversation_id.into(),role:"USER".into(),content:content.trim().into(),status:"COMPLETE".into(),provider_key:None,model_key:None,input_tokens:None,output_tokens:None,error_code:None,reply_to_message_id:None,attempt_number:1,created_at:now.clone(),updated_at:Some(now.clone())};
        conversation::insert_message(&tx,&user)?;
        let assistant=Message{id:Uuid::new_v4().to_string(),conversation_id:conversation_id.into(),role:"ASSISTANT".into(),content:String::new(),status:"PENDING".into(),provider_key:None,model_key:None,input_tokens:None,output_tokens:None,error_code:None,reply_to_message_id:Some(user.id),attempt_number:1,created_at:now.clone(),updated_at:Some(now.clone())};
        conversation::insert_message(&tx,&assistant)?;
        agent::set_runtime_presence(&tx,agent_id,"RUNNING","THINKING","RUNTIME",None,&now)?;
        history::record_change(&tx,"AGENT_TURN_STARTED",owner.project_id.as_deref(),Some(agent_id),"Mensagem enviada ao Agent",&now)?;
        Ok(assistant)
        }
    pub fn retry_turn(conn:&mut Connection,agent_id:&str,message_id:&str)->AppResult<Message> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let value=Self::retry_turn_in_tx(&tx,agent_id,message_id)?;tx.commit()?;Ok(value)
    }
    pub(crate) fn retry_turn_in_tx(tx:&rusqlite::Transaction<'_>,agent_id:&str,message_id:&str)->AppResult<Message> {
        let (previous,owner)=Self::owned_assistant(&tx,agent_id,message_id)?;
        let agent=active_agent(&tx,agent_id)?;
        if agent.runtime_state!="READY"||conversation::pending_for_agent(&tx,agent_id)?||!["FAILED","CANCELLED"].contains(&previous.status.as_str()) { return Err(AppError::Conflict); }
        let user_id=previous.reply_to_message_id.ok_or(AppError::InvalidState)?;
        let attempt=conversation::next_attempt(&tx,&user_id)?;
        if attempt>10 { return Err(AppError::InvalidState); }
        let now=chrono::Utc::now().to_rfc3339();
        let value=Message{id:Uuid::new_v4().to_string(),conversation_id:owner.id,role:"ASSISTANT".into(),content:String::new(),status:"PENDING".into(),provider_key:None,model_key:None,input_tokens:None,output_tokens:None,error_code:None,reply_to_message_id:Some(user_id),attempt_number:attempt,created_at:now.clone(),updated_at:Some(now.clone())};
        conversation::insert_message(&tx,&value)?;
        agent::set_runtime_presence(&tx,agent_id,"RUNNING","THINKING","RUNTIME",None,&now)?;
        history::record_change(&tx,"AGENT_TURN_RETRIED",owner.project_id.as_deref(),Some(agent_id),"Resposta iniciada novamente",&now)?;
        Ok(value)
        }
    pub fn finish_assistant(conn:&mut Connection,agent_id:&str,message_id:&str,content:&str,provider:&str,model:&str,input:i64,output:i64)->AppResult<()> {
        if !valid_text(content,65536)||!valid_text(provider,64)||!valid_text(model,128)||input<0||output<0 { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let (message,conversation)=Self::owned_assistant(&tx,agent_id,message_id)?;
        if message.status!="PENDING"&&message.status!="STREAMING" { return Err(AppError::InvalidState); }
        let now=chrono::Utc::now().to_rfc3339();
        if conversation::complete(&tx,message_id,content,provider,model,input,output,&now)?!=1 { return Err(AppError::Conflict); }
        crate::repositories::model_turn::set_state(&tx,message_id,"COMPLETE",&now)?;
        let actor=agent::get(&tx,agent_id)?.ok_or(AppError::NotFound)?;
        if actor.runtime_state=="RUNNING" { agent::set_runtime_presence(&tx,agent_id,"READY","SUCCESS","RUNTIME",None,&now)?; }
        history::record_change(&tx,"ASSISTANT_MESSAGE_COMPLETED",conversation.project_id.as_deref(),Some(agent_id),"Resposta concluída",&now)?;
        tx.commit()?;
        Ok(())
    }
    pub fn cancel_assistant(conn:&mut Connection,agent_id:&str,message_id:&str)->AppResult<()> {
        Self::end_assistant(conn,agent_id,message_id,"CANCELLED",None)
    }
    pub fn fail_assistant(conn:&mut Connection,agent_id:&str,message_id:&str,error_code:&str)->AppResult<()> {
        if !valid_text(error_code,64)||!error_code.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit()||b==b'_') { return Err(AppError::InvalidInput); }
        Self::end_assistant(conn,agent_id,message_id,"FAILED",Some(error_code))
    }
    fn end_assistant(conn:&mut Connection,agent_id:&str,message_id:&str,status:&str,error_code:Option<&str>)->AppResult<()> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;Self::end_assistant_in_tx(&tx,agent_id,message_id,status,error_code)?;tx.commit()?;Ok(())
    }
    pub(crate) fn cancel_assistant_in_tx(tx:&rusqlite::Transaction<'_>,agent_id:&str,message_id:&str)->AppResult<()>{Self::end_assistant_in_tx(tx,agent_id,message_id,"CANCELLED",None)}
    fn end_assistant_in_tx(tx:&rusqlite::Transaction<'_>,agent_id:&str,message_id:&str,status:&str,error_code:Option<&str>)->AppResult<()> {
        let message=conversation::get_message(&tx,message_id)?.ok_or(AppError::NotFound)?;
        let conversation=conversation::get_conversation(&tx,&message.conversation_id)?.ok_or(AppError::NotFound)?;
        if message.role!="ASSISTANT"||conversation.agent_id!=agent_id {return Err(AppError::NotFound);}
        if message.status!="PENDING"&&message.status!="STREAMING" { return Err(AppError::InvalidState); }
        let now=chrono::Utc::now().to_rfc3339();
        if conversation::end_with_status(&tx,message_id,status,error_code,&now)?!=1 { return Err(AppError::Conflict); }
        crate::repositories::model_turn::cancel_pending(&tx,message_id,&now)?;
        crate::repositories::model_turn::set_state(&tx,message_id,status,&now)?;
        let actor=agent::get(&tx,agent_id)?.ok_or(AppError::NotFound)?;
        if ["RUNNING","WAITING"].contains(&actor.runtime_state.as_str())&&actor.project_id==conversation.project_id { agent::set_runtime_presence(&tx,agent_id,"READY",if status=="FAILED" {"ALERT"} else {"IDLE"},"RUNTIME",None,&now)?; }
        history::record_change(&tx,if status=="FAILED" {"ASSISTANT_MESSAGE_FAILED"} else {"ASSISTANT_MESSAGE_CANCELLED"},conversation.project_id.as_deref(),Some(agent_id),"Resposta encerrada",&now)?;
        Ok(())
        }
    fn owned_assistant(conn:&Connection,agent_id:&str,message_id:&str)->AppResult<(Message,Conversation)> {
        crate::domain::validation::id(message_id)?;
        let message=conversation::get_message(conn,message_id)?.ok_or(AppError::NotFound)?;
        let value=owned_conversation(conn,agent_id,&message.conversation_id)?;
        if message.role!="ASSISTANT" { return Err(AppError::InvalidInput); }
        Ok((message,value))
    }
}
