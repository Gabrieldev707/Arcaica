use arcadia_lib::{db,services::{AgentService,ConversationService,RuntimeService,PermissionService,model_turn_runtime::ModelTurnService,model_turn::ModelToolCall}};
#[test]
fn persisted_turn_view_is_owned_and_retains_tool_metadata_after_completion(){
 let dir=tempfile::tempdir().unwrap();let mut conn=db::open_connection(&dir.path().join("view.db")).unwrap();db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
 let a=AgentService::create(&mut conn,"A","Assistant",None,None).unwrap();let b=AgentService::create(&mut conn,"B","Assistant",None,None).unwrap();RuntimeService::start(&mut conn,&a.id).unwrap();
 let c=ConversationService::create(&mut conn,&a.id,"QA").unwrap();let m=ConversationService::begin_turn(&mut conn,&a.id,&c.id,"read").unwrap();let r=uuid::Uuid::new_v4().to_string();
 ModelTurnService::register(&mut conn,&a.id,&m.id,&r,"configured-model","context",&["source-id".into()],5).unwrap();PermissionService::set_rule(&mut conn,Some(&a.id),None,"project.read","","ALLOW").unwrap();
 ModelTurnService::tool(&mut conn,&a.id,&m.id,&r,&ModelToolCall::validate("call_1","project_read","{}").unwrap()).unwrap();
 ConversationService::finish_assistant(&mut conn,&a.id,&m.id,"Done","OPENAI","configured-model",2,3).unwrap();
 let v=ModelTurnService::view(&conn,&a.id,&c.id).unwrap().unwrap();assert_eq!(v.turn.state,"COMPLETE");assert_eq!(v.estimated_tokens,5);assert_eq!(v.selected_sources,vec!["source-id"]);assert_eq!(v.tools.len(),1);assert_eq!(v.tools[0].state,"READ");assert!(v.pending.is_none());assert!(ModelTurnService::view(&conn,&b.id,&c.id).is_err());
 assert!(ModelTurnService::idle_completed(&mut conn,&a.id,&m.id).unwrap());assert_eq!(arcadia_lib::repositories::agent::presence_state(&conn,&a.id).unwrap(),"IDLE");assert!(!ModelTurnService::idle_completed(&mut conn,&a.id,&m.id).unwrap());
}
#[test]
fn turn_preparation_failure_rolls_back_user_message_and_runtime(){
 let dir=tempfile::tempdir().unwrap();let database=db::Db::open(&dir.path().join("atomic.db")).unwrap();drop(database);let mut conn=db::open_connection(&dir.path().join("atomic.db")).unwrap();
 let a=AgentService::create(&mut conn,"A","Assistant",None,None).unwrap();RuntimeService::start(&mut conn,&a.id).unwrap();let c=ConversationService::create(&mut conn,&a.id,"QA").unwrap();
 assert!(ModelTurnService::begin(&mut conn,&a.id,&c.id,"invalid-request","model",Some("Hello"),None).is_err());
 assert!(ConversationService::list_messages(&conn,&a.id,&c.id,10).unwrap().is_empty());assert_eq!(arcadia_lib::repositories::agent::get(&conn,&a.id).unwrap().unwrap().runtime_state,"READY");
}
#[test]
fn restart_cancels_an_approved_but_unconsumed_model_tool(){
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("approved.db");drop(db::Db::open(&path).unwrap());let mut conn=db::open_connection(&path).unwrap();
 let a=AgentService::create(&mut conn,"A","Assistant",None,None).unwrap();RuntimeService::start(&mut conn,&a.id).unwrap();let c=ConversationService::create(&mut conn,&a.id,"QA").unwrap();PermissionService::set_rule(&mut conn,Some(&a.id),None,"project.read","","ASK").unwrap();
 let request=uuid::Uuid::new_v4().to_string();let (message,_,_)=ModelTurnService::begin(&mut conn,&a.id,&c.id,&request,"model",Some("read"),None).unwrap();let pending=ModelTurnService::tool(&mut conn,&a.id,&message.id,&request,&ModelToolCall::validate("call_1","project_read","{}").unwrap()).unwrap();
 let context=pending.context.unwrap();let approval=pending.approval.unwrap();PermissionService::resolve(&mut conn,&approval.id,&context.operation_id,&context.context_token,true).unwrap();drop(conn);drop(db::Db::open(&path).unwrap());
 let mut conn=db::open_connection(&path).unwrap();let status:String=conn.query_row("SELECT status FROM approval_requests WHERE id=?1",[&approval.id],|r|r.get(0)).unwrap();assert_eq!(status,"CANCELLED");assert!(ModelTurnService::resume_tool(&mut conn,&a.id,&message.id,&request,"call_1").is_err());
}
#[test]
fn persisted_cancel_is_owned_idempotent_and_prevents_late_completion(){
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("cancel.db");drop(db::Db::open(&path).unwrap());let mut conn=db::open_connection(&path).unwrap();let a=AgentService::create(&mut conn,"A","Assistant",None,None).unwrap();let b=AgentService::create(&mut conn,"B","Assistant",None,None).unwrap();RuntimeService::start(&mut conn,&a.id).unwrap();let c=ConversationService::create(&mut conn,&a.id,"QA").unwrap();let r=uuid::Uuid::new_v4().to_string();let (m,_,_)=ModelTurnService::begin(&mut conn,&a.id,&c.id,&r,"model",Some("hi"),None).unwrap();
 assert!(ModelTurnService::cancel(&mut conn,&b.id,&r).unwrap().is_none());assert!(ModelTurnService::cancel(&mut conn,&a.id,&r).unwrap().is_some());assert!(ModelTurnService::cancel(&mut conn,&a.id,&r).unwrap().is_none());assert!(ConversationService::finish_assistant(&mut conn,&a.id,&m.id,"late","OPENAI","model",1,1).is_err());assert_eq!(ConversationService::list_messages(&conn,&a.id,&c.id,10).unwrap().iter().find(|message|message.id==m.id).unwrap().status,"CANCELLED");
}
