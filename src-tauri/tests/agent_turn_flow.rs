use arcadia_lib::{db::Db,services::{AgentService,ConversationService,PermissionService,RuntimeService,ModelRouterError,agent_turn::{drive,RoundFuture,RoundSource,TurnIdentity,TurnUpdate},model_turn::{ModelTurn,ProviderRound},model_turn_runtime::ModelTurnService}};
use serde_json::{json,Value};
use std::sync::{Arc,Mutex,atomic::{AtomicBool,AtomicUsize,Ordering}};

struct ScriptedRounds {calls:AtomicUsize,inputs:Mutex<Vec<Value>>}
impl RoundSource for ScriptedRounds {
 fn round<'a>(&'a self,payload:Value,_:&'a AtomicBool,delta:&'a mut(dyn FnMut(&str)+Send))->RoundFuture<'a> {
  Box::pin(async move {
   let index=self.calls.fetch_add(1,Ordering::SeqCst);self.inputs.lock().unwrap().push(payload);
   if index==0 {ProviderRound::parse(&json!({"status":"completed","output":[{"type":"function_call","call_id":"call_read","name":"project_read","arguments":"{}"}],"usage":{"input_tokens":1,"output_tokens":2}}))}
   else {delta("Finished");ProviderRound::parse(&json!({"status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Finished"}]}],"usage":{"input_tokens":3,"output_tokens":4}}))}
  })
 }
}
async fn setup(decision:&str)->(tempfile::TempDir,Db,TurnIdentity) {
 let dir=tempfile::tempdir().unwrap();let database=Db::open(&dir.path().join("qa.db")).unwrap();let policy=decision.to_string();
 let identity=database.run_service(move |conn|{
  let actor=AgentService::create(conn,"Atlas","Assistant",None,None)?;RuntimeService::start(conn,&actor.id)?;
  PermissionService::set_rule(conn,Some(&actor.id),None,"project.read","",&policy)?;
  let conversation=ConversationService::create(conn,&actor.id,"QA")?;
  let message=ConversationService::begin_turn(conn,&actor.id,&conversation.id,"read project")?;
  let request_id=uuid::Uuid::new_v4().to_string();
  ModelTurnService::register(conn,&actor.id,&message.id,&request_id,"configured-model","context",&[],5)?;
  Ok(TurnIdentity{agent_id:actor.id,conversation_id:conversation.id,message_id:message.id,request_id,model:"configured-model".into(),max_output:512})
 }).await.unwrap();(dir,database,identity)
}

#[tokio::test(flavor="current_thread")]
async fn allow_and_deny_return_structured_result_to_provider_then_finish() {
 for decision in ["ALLOW","DENY"] {
  let (_dir,database,identity)=setup(decision).await;
  let source=ScriptedRounds{calls:AtomicUsize::new(0),inputs:Mutex::new(vec![])};
  let mut notices=vec![];
  let answer=drive(database,identity,ModelTurn::new("policy","read project").unwrap(),&source,Arc::new(AtomicBool::new(false)),&mut |update|notices.push(update)).await.unwrap();
  assert_eq!(answer.status,"COMPLETE");assert_eq!(answer.content,"Finished");assert_eq!(answer.input_tokens,Some(4));assert_eq!(answer.output_tokens,Some(6));
  assert_eq!(source.calls.load(Ordering::SeqCst),2);
  let inputs=source.inputs.lock().unwrap();
  let returned=inputs[1]["input"].as_array().unwrap().last().unwrap();
  let result:Value=serde_json::from_str(returned["output"].as_str().unwrap()).unwrap();
  assert_eq!(result["status"],if decision=="ALLOW"{"READ"}else{"DENIED"});
  assert!(notices.iter().any(|notice|matches!(notice,TurnUpdate::Finished)));
 }
}

#[tokio::test(flavor="current_thread")]
async fn ask_has_no_read_or_second_provider_call_until_original_approval() {
 let (_dir,database,identity)=setup("ASK").await;
 let source=Arc::new(ScriptedRounds{calls:AtomicUsize::new(0),inputs:Mutex::new(vec![])});
 let worker_source=source.clone();let worker_db=database.clone();let owned=identity.clone();
 let task=tokio::spawn(async move {drive(worker_db,owned,ModelTurn::new("policy","read project").unwrap(),worker_source.as_ref(),Arc::new(AtomicBool::new(false)),&mut |_|{}).await});
 let view=loop {
  let owned=identity.clone();let view=database.run_service(move |conn|ModelTurnService::status(conn,&owned.agent_id,&owned.conversation_id)).await.unwrap().unwrap();
  if view.state=="WAITING"{break view;}tokio::time::sleep(std::time::Duration::from_millis(20)).await;
 };
 assert_eq!(source.calls.load(Ordering::SeqCst),1);
 let check=database.run(|conn|conn.query_row("SELECT count(*) FROM tool_executions WHERE status='COMPLETED'",[],|r|r.get::<_,i64>(0))).await.unwrap();assert_eq!(check,0);
 let pending=view.pending.unwrap();let approval=pending.approval.unwrap();
 database.run_service(move |conn|PermissionService::resolve(conn,&approval.id,&pending.context.operation_id,&pending.context.context_token,true)).await.unwrap();
 let answer=tokio::time::timeout(std::time::Duration::from_secs(3),task).await.unwrap().unwrap().unwrap();
 assert_eq!(answer.status,"COMPLETE");assert_eq!(source.calls.load(Ordering::SeqCst),2);
}

#[tokio::test(flavor="current_thread")]
async fn restart_pending_turn_cancels_approval_and_keeps_history_without_execution() {
 let (dir,database,identity)=setup("ASK").await;
 let owned=identity.clone();database.run_service(move |conn|{
  let call=arcadia_lib::services::model_turn::ModelToolCall::validate("call_1","project_read","{}").unwrap();
  assert_eq!(ModelTurnService::tool(conn,&owned.agent_id,&owned.message_id,&owned.request_id,&call)?.status,"PENDING");Ok(())
 }).await.unwrap();drop(database);
 let recovered=Db::open(&dir.path().join("qa.db")).unwrap();
 let owned=identity.clone();recovered.run_service(move |conn|{
  let messages=ConversationService::list_messages(conn,&owned.agent_id,&owned.conversation_id,10)?;
  let assistant=messages.iter().find(|message|message.id==owned.message_id).unwrap();
  assert_eq!(assistant.status,"FAILED");assert_eq!(assistant.error_code.as_deref(),Some("INTERRUPTED"));
  assert!(ModelTurnService::status(conn,&owned.agent_id,&owned.conversation_id)?.is_none());Ok(())
 }).await.unwrap();
 recovered.run(|conn|{assert_eq!(conn.query_row("SELECT count(*) FROM tool_executions WHERE status='COMPLETED'",[],|r|r.get::<_,i64>(0))?,0);Ok(())}).await.unwrap();
}

struct FailingRound(ModelRouterError);
impl RoundSource for FailingRound {
 fn round<'a>(&'a self,_:Value,_:&'a AtomicBool,_:&'a mut(dyn FnMut(&str)+Send))->RoundFuture<'a>{Box::pin(async move{Err(self.0)})}
}
#[tokio::test(flavor="current_thread")]
async fn provider_errors_are_normalized_and_release_runtime_without_fake_answer(){
 for error in [ModelRouterError::Timeout,ModelRouterError::RateLimited,ModelRouterError::InvalidModel,ModelRouterError::ProviderNotConfigured,ModelRouterError::InvalidResponse,ModelRouterError::UnknownTool,ModelRouterError::ToolLimit]{
  let (_dir,db,id)=setup("DENY").await;
  let message=drive(db.clone(),id.clone(),ModelTurn::new("policy","hello").unwrap(),&FailingRound(error),Arc::new(AtomicBool::new(false)),&mut |_|{}).await.unwrap();
  assert_eq!(message.status,"FAILED");assert_eq!(message.error_code.as_deref(),Some(error.code()));assert!(message.content.is_empty());
  db.run_service(move|conn|{assert_eq!(arcadia_lib::repositories::agent::get(conn,&id.agent_id)?.unwrap().runtime_state,"READY");assert!(ModelTurnService::status(conn,&id.agent_id,&id.conversation_id)?.is_none());Ok(())}).await.unwrap();
 }
}
struct DeltaRound {db:Db,cancel_before_delta:bool}
impl RoundSource for DeltaRound {
 fn round<'a>(&'a self,_:Value,cancel:&'a AtomicBool,delta:&'a mut(dyn FnMut(&str)+Send))->RoundFuture<'a>{Box::pin(async move{
  let before=self.db.run(|conn|Ok(conn.total_changes())).await.unwrap();
  if self.cancel_before_delta {cancel.store(true,Ordering::Release);}
  for _ in 0..100 {delta("x");}
  assert_eq!(self.db.run(|conn|Ok(conn.total_changes())).await.unwrap(),before,"per-token SQLite writes");
  ProviderRound::parse(&json!({"status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Finished"}]}],"usage":{"input_tokens":1,"output_tokens":2}}))
 })}
}
#[tokio::test(flavor="current_thread")]
async fn cancel_discards_late_chunks_and_retry_gets_new_attempt_without_token_writes(){
 let (_dir,db,id)=setup("ALLOW").await;let mut notices=vec![];
 let cancelled=drive(db.clone(),id.clone(),ModelTurn::new("policy","hello").unwrap(),&DeltaRound{db:db.clone(),cancel_before_delta:true},Arc::new(AtomicBool::new(false)),&mut|n|notices.push(n)).await.unwrap();
 assert_eq!(cancelled.status,"CANCELLED");assert!(notices.iter().all(|n|!matches!(n,TurnUpdate::Delta(_))));
 let retry_id=id.clone();let retry=db.run_service(move|conn|{let request=uuid::Uuid::new_v4().to_string();let (message,_,protocol)=ModelTurnService::begin(conn,&retry_id.agent_id,&retry_id.conversation_id,&request,"configured-model",None,Some(&retry_id.message_id))?;Ok((message,request,protocol))}).await.unwrap();
 assert_ne!(retry.0.id,id.message_id);assert_ne!(retry.1,id.request_id);assert_eq!(retry.0.attempt_number,2);assert_eq!(retry.0.reply_to_message_id,cancelled.reply_to_message_id);
 let identity=TurnIdentity{message_id:retry.0.id,request_id:retry.1,..id};
 let complete=drive(db.clone(),identity,retry.2,&DeltaRound{db,cancel_before_delta:false},Arc::new(AtomicBool::new(false)),&mut |_|{}).await.unwrap();assert_eq!(complete.status,"COMPLETE");assert_eq!(complete.attempt_number,2);
}
#[tokio::test(flavor="current_thread")]
async fn cancellation_during_ask_wait_cannot_consume_approval_or_read(){
 let (_dir,db,id)=setup("ASK").await;let source=Arc::new(ScriptedRounds{calls:AtomicUsize::new(0),inputs:Mutex::new(vec![])});let cancel=Arc::new(AtomicBool::new(false));let worker_db=db.clone();let worker_id=id.clone();let worker_source=source.clone();let worker_cancel=cancel.clone();
 let worker=tokio::spawn(async move{drive(worker_db,worker_id,ModelTurn::new("policy","read").unwrap(),worker_source.as_ref(),worker_cancel,&mut |_|{}).await});
 let pending=loop{let owned=id.clone();let view=db.run_service(move|conn|ModelTurnService::status(conn,&owned.agent_id,&owned.conversation_id)).await.unwrap().unwrap();if let Some(pending)=view.pending{break pending}tokio::time::sleep(std::time::Duration::from_millis(10)).await;};
 // The worker has already entered its ASK polling delay; approve then cancel there.
 let approval=pending.approval.unwrap();let stopped=cancel.clone();db.run_service(move|conn|{PermissionService::resolve(conn,&approval.id,&pending.context.operation_id,&pending.context.context_token,true)?;stopped.store(true,Ordering::Release);Ok(())}).await.unwrap();
 let result=tokio::time::timeout(std::time::Duration::from_secs(3),worker).await.unwrap().unwrap().unwrap();assert_eq!(result.status,"CANCELLED");assert_eq!(source.calls.load(Ordering::SeqCst),1);
 assert_eq!(db.run(|conn|conn.query_row("SELECT count(*) FROM tool_executions WHERE status='COMPLETED'",[],|r|r.get::<_,i64>(0))).await.unwrap(),0);
}
