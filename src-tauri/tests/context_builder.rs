use arcadia_lib::{db,services::{AgentService,ConversationService,ContextBuilder,MemoryService,ProjectService}};

#[test]
fn context_is_bounded_and_excludes_other_agents_private_memory() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("context.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"Project Alpha",&[],None).unwrap();
    let a=AgentService::create(&mut conn,"Atlas","Researcher",Some(&project.id),None).unwrap();
    let b=AgentService::create(&mut conn,"Beta","Researcher",Some(&project.id),None).unwrap();
    MemoryService::create(&mut conn,Some(&project.id),Some(&b.id),"FACT","BETA_PRIVATE_MARKER","USER",None).unwrap();
    MemoryService::create(&mut conn,Some(&project.id),None,"FACT","SHARED_MARKER","USER",None).unwrap();
    let conversation=ConversationService::create(&mut conn,&a.id,"QA").unwrap();
    ConversationService::append_user(&mut conn,&a.id,&conversation.id,"What is shared?").unwrap();
    let context=ContextBuilder::build(&conn,&a.id,&conversation.id,5000).unwrap();
    assert!(context.text.contains("SHARED_MARKER"));
    assert!(!context.text.contains("BETA_PRIVATE_MARKER"));
    assert!(context.text.len()<=5000);
    assert!(context.estimated_tokens>0);
    assert!(!context.selected_ids.is_empty());
    assert!(ContextBuilder::build(&conn,&b.id,&conversation.id,5000).is_err());
}

#[test]
fn context_selects_scoped_local_files_calendar_and_activity_without_external_metadata() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("context-sources.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"Project Alpha",&[],None).unwrap();
    let other=ProjectService::create(&mut conn,"Project Beta",&[],None).unwrap();
    let agent=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    let conversation=ConversationService::create(&mut conn,&agent.id,"QA").unwrap();
    for (id,title,source,project_id) in [("file-a","Local reference","USER",&project.id),("file-b","Other project private","USER",&other.id),("file-c","External Drive injection","FUTURE_EXTERNAL",&project.id)] {
        conn.execute("INSERT INTO file_references(id,title,locator,kind,description,source,project_id,created_at,updated_at) VALUES (?1,?2,?1,'URL','Reference metadata',?3,?4,'2099-01-01T00:00:00Z','2099-01-01T00:00:00Z')",rusqlite::params![id,title,source,project_id]).unwrap();
    }
    conn.execute("INSERT INTO calendar_items(id,title,starts_at,ends_at,source,project_id,created_at,updated_at) VALUES ('calendar-a','Local planning','2099-01-01T10:00:00Z','2099-01-01T11:00:00Z','LOCAL',?1,'2099-01-01T00:00:00Z','2099-01-01T00:00:00Z')",[&project.id]).unwrap();
    conn.execute("INSERT INTO activities(id,kind,project_id,agent_id,title,severity,created_at) VALUES ('activity-a','QA',?1,?2,'Agent activity','INFO','2099-01-01T00:00:00Z')",rusqlite::params![project.id,agent.id]).unwrap();
    let context=ContextBuilder::build(&conn,&agent.id,&conversation.id,5000).unwrap();
    assert!(context.text.contains("Local reference"));
    assert!(context.text.contains("Local planning"));
    assert!(context.text.contains("Agent activity"));
    assert!(!context.text.contains("Other project private"));
    assert!(!context.text.contains("External Drive injection"));
    assert!(context.text.len()<=5000);
}
