use arcadia_lib::{db,services::{AgentService,ConversationService,PermissionService,RuntimeService},services::model_turn_runtime::ModelTurnService};

#[test]
fn same_turn_asks_once_resumes_once_and_restart_never_autoexecutes() {
    let dir=tempfile::tempdir().unwrap();let path=dir.path().join("turn.db");
    let mut conn=db::open_connection(&path).unwrap();db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();RuntimeService::start(&mut conn,&actor.id).unwrap();
    let conversation=ConversationService::create(&mut conn,&actor.id,"QA").unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"task.read","","ASK").unwrap();
    let message=ConversationService::begin_turn(&mut conn,&actor.id,&conversation.id,"read tasks").unwrap();
    let request_id=uuid::Uuid::new_v4().to_string();
    ModelTurnService::register(&mut conn,&actor.id,&message.id,&request_id,"configured-model","sealed context",&[],50).unwrap();
    let call=arcadia_lib::services::model_turn::ModelToolCall::validate("call_1","task_read","{}").unwrap();
    let pending=ModelTurnService::tool(&mut conn,&actor.id,&message.id,&request_id,&call).unwrap();
    assert_eq!(pending.status,"PENDING");
    assert!(ModelTurnService::tool(&mut conn,&actor.id,&message.id,&request_id,&call).is_err());
    let view=ModelTurnService::status(&conn,&actor.id,&conversation.id).unwrap().unwrap();
    assert_eq!(view.request_id,request_id);assert_eq!(view.state,"WAITING");
    let approval=pending.approval.unwrap();let context=pending.context.unwrap();
    assert!(arcadia_lib::services::ToolRuntime::resume(&mut conn,&context).is_err());
    PermissionService::resolve(&mut conn,&approval.id,&context.operation_id,&context.context_token,true).unwrap();
    assert_eq!(ModelTurnService::resume_tool(&mut conn,&actor.id,&message.id,&request_id,"call_1").unwrap().status,"READ");
    assert!(ModelTurnService::resume_tool(&mut conn,&actor.id,&message.id,&request_id,"call_1").is_err());
    ConversationService::finish_assistant(&mut conn,&actor.id,&message.id,"done","OPENAI","configured-model",2,3).unwrap();
    ModelTurnService::settle(&mut conn,&actor.id,&message.id,"COMPLETE").unwrap();
    assert_eq!(ConversationService::list_messages(&conn,&actor.id,&conversation.id,10).unwrap().len(),2);
    drop(conn);let _db=db::Db::open(&path).unwrap();
    let conn=db::open_connection(&path).unwrap();
    assert!(ModelTurnService::status(&conn,&actor.id,&conversation.id).unwrap().is_none());
}
