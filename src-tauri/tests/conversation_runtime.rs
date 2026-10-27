use arcadia_lib::{db,services::{AgentService,ConversationService,ProjectService}};

#[test]
fn conversation_is_agent_scoped_and_survives_restart() {
    let dir=tempfile::tempdir().unwrap();
    let path=dir.path().join("conversation.db");
    let mut conn=db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"Conversations",&[],None).unwrap();
    let a=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    let b=AgentService::create(&mut conn,"Beta","Assistant",Some(&project.id),None).unwrap();
    let conversation=ConversationService::create(&mut conn,&a.id,"QA").unwrap();
    let user=ConversationService::append_user(&mut conn,&a.id,&conversation.id,"Hello").unwrap();
    assert_eq!(user.role,"USER");
    assert!(ConversationService::append_user(&mut conn,&b.id,&conversation.id,"wrong agent").is_err());
    let assistant=ConversationService::begin_assistant(&mut conn,&a.id,&conversation.id,&user.id,1).unwrap();
    assert_eq!(assistant.status,"PENDING");
    assert!(ConversationService::finish_assistant(&mut conn,&b.id,&assistant.id,"No", "OPENAI","model",1,1).is_err());
    ConversationService::finish_assistant(&mut conn,&a.id,&assistant.id,"Hi", "OPENAI","model",2,3).unwrap();
    assert!(ConversationService::finish_assistant(&mut conn,&a.id,&assistant.id,"duplicate", "OPENAI","model",2,3).is_err());
    drop(conn);
    let conn=db::open_connection(&path).unwrap();
    let messages=ConversationService::list_messages(&conn,&a.id,&conversation.id,50).unwrap();
    assert_eq!(messages.len(),2);
    assert_eq!(messages[1].content,"Hi");
    assert_eq!(messages[1].status,"COMPLETE");
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}

#[test]
fn pending_generation_is_failed_on_restart_without_fake_answer() {
    let dir=tempfile::tempdir().unwrap();
    let path=dir.path().join("recovery.db");
    let mut conn=db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let agent=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    let conversation=ConversationService::create(&mut conn,&agent.id,"QA").unwrap();
    let user=ConversationService::append_user(&mut conn,&agent.id,&conversation.id,"Hello").unwrap();
    let pending=ConversationService::begin_assistant(&mut conn,&agent.id,&conversation.id,&user.id,1).unwrap();
    drop(conn);
    let _db=db::Db::open(&path).unwrap();
    let conn=db::open_connection(&path).unwrap();
    let messages=ConversationService::list_messages(&conn,&agent.id,&conversation.id,50).unwrap();
    let recovered=messages.iter().find(|m|m.id==pending.id).unwrap();
    assert_eq!(recovered.status,"FAILED");
    assert_eq!(recovered.error_code.as_deref(),Some("INTERRUPTED"));
    assert!(recovered.content.is_empty());
}
