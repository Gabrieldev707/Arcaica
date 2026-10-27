use arcadia_lib::{db,services::{AgentService,ProjectService,ToolRuntime,PermissionService,MemoryService,RuntimeService,GithubService,GithubClient}};

#[test]
fn read_tool_registry_denies_by_default_and_never_crosses_agent_scope() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("tools.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    db::seed_read_tools(&mut conn).unwrap();
    let project=ProjectService::create(&mut conn,"Tools",&[],None).unwrap();
    let a=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    let b=AgentService::create(&mut conn,"Beta","Assistant",Some(&project.id),None).unwrap();
    RuntimeService::start(&mut conn,&a.id).unwrap();
    MemoryService::create(&mut conn,Some(&project.id),Some(&a.id),"FACT","ATLAS_ONLY","USER",None).unwrap();
    MemoryService::create(&mut conn,Some(&project.id),Some(&b.id),"FACT","BETA_ONLY","USER",None).unwrap();
    let denied=ToolRuntime::execute(&mut conn,&a.id,"memory.read").unwrap();
    assert_eq!(denied.status,"DENIED");
    PermissionService::set_rule(&mut conn,Some(&a.id),None,"memory.read","","ALLOW").unwrap();
    let allowed=ToolRuntime::execute(&mut conn,&a.id,"memory.read").unwrap();
    assert_eq!(allowed.status,"READ");
    let serialized=serde_json::to_string(&allowed).unwrap();
    assert!(serialized.contains("ATLAS_ONLY"));
    assert!(!serialized.contains("BETA_ONLY"));
    assert!(ToolRuntime::execute(&mut conn,&a.id,"shell.exec").is_err());
}

#[test]
fn ask_requires_the_original_operation_and_token() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("approval.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    db::seed_read_tools(&mut conn).unwrap();
    let agent=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    RuntimeService::start(&mut conn,&agent.id).unwrap();
    PermissionService::set_rule(&mut conn,Some(&agent.id),None,"task.read","","ASK").unwrap();
    let pending=ToolRuntime::execute(&mut conn,&agent.id,"task.read").unwrap();
    assert_eq!(pending.status,"PENDING");
    let context=pending.context.unwrap();
    let approval=pending.approval.unwrap();
    assert!(PermissionService::resolve(&mut conn,&approval.id,&context.operation_id,"wrong-token",true).is_err());
    assert_eq!(ToolRuntime::resume(&mut conn,&context).unwrap().status,"PENDING");
    PermissionService::resolve(&mut conn,&approval.id,&context.operation_id,&context.context_token,true).unwrap();
    assert_eq!(ToolRuntime::resume(&mut conn,&context).unwrap().status,"READ");
    assert_eq!(ToolRuntime::resume(&mut conn,&context).unwrap().status,"DENIED");
    let fresh=ToolRuntime::execute(&mut conn,&agent.id,"task.read").unwrap();
    assert_eq!(fresh.status,"PENDING");
    assert_ne!(fresh.context.unwrap().operation_id,context.operation_id);
}

#[test]
fn ask_does_not_turn_into_allow_for_the_same_operation_after_rule_change() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("policy-change.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    db::seed_read_tools(&mut conn).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"task.read","","ASK").unwrap();
    let pending=ToolRuntime::execute(&mut conn,&actor.id,"task.read").unwrap();
    let context=pending.context.unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"task.read","","ALLOW").unwrap();
    assert_eq!(ToolRuntime::resume(&mut conn,&context).unwrap().status,"DENIED");
    let recovered=arcadia_lib::repositories::agent::get(&conn,&actor.id).unwrap().unwrap();
    assert_eq!(recovered.runtime_state,"READY");
    assert_eq!(ToolRuntime::execute(&mut conn,&actor.id,"task.read").unwrap().status,"READ");
}

#[test]
fn expired_approval_releases_waiting_runtime_without_reading() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("expired.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    db::seed_read_tools(&mut conn).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"note.read","","ASK").unwrap();
    let pending=ToolRuntime::execute(&mut conn,&actor.id,"note.read").unwrap();
    let context=pending.context.unwrap();
    conn.execute("UPDATE approval_requests SET expires_at='2000-01-01T00:00:00Z' WHERE operation_id=?1",[&context.operation_id]).unwrap();
    assert_eq!(ToolRuntime::resume(&mut conn,&context).unwrap().status,"DENIED");
    let recovered=arcadia_lib::repositories::agent::get(&conn,&actor.id).unwrap().unwrap();
    assert_eq!(recovered.runtime_state,"READY");
}

#[test]
fn local_calendar_files_and_activity_tools_are_scoped_and_exclude_external_files() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("local-tools.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
    let project=ProjectService::create(&mut conn,"Alpha",&[],None).unwrap();
    let other=ProjectService::create(&mut conn,"Beta",&[],None).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    for (id,title,source,owner) in [("file-local","LOCAL_MARKER","USER",&project.id),("file-external","EXTERNAL_MARKER","FUTURE_EXTERNAL",&project.id),("file-other","PRIVATE_MARKER","USER",&other.id)] {
        conn.execute("INSERT INTO file_references(id,title,locator,kind,description,source,project_id,created_at,updated_at) VALUES (?1,?2,?1,'URL','metadata',?3,?4,'2099-01-01T00:00:00Z','2099-01-01T00:00:00Z')",rusqlite::params![id,title,source,owner]).unwrap();
    }
    conn.execute("INSERT INTO calendar_items(id,title,starts_at,ends_at,source,project_id,created_at,updated_at) VALUES ('calendar-local','CALENDAR_MARKER','2099-01-01T10:00:00Z','2099-01-01T11:00:00Z','LOCAL',?1,'2099-01-01T00:00:00Z','2099-01-01T00:00:00Z')",[&project.id]).unwrap();
    conn.execute("INSERT INTO activities(id,kind,project_id,agent_id,title,severity,created_at) VALUES ('activity-local','QA',?1,?2,'ACTIVITY_MARKER','INFO','2099-01-01T00:00:00Z')",rusqlite::params![project.id,actor.id]).unwrap();
    for (key,marker) in [("calendar.read","CALENDAR_MARKER"),("files.read","LOCAL_MARKER"),("activity.read","ACTIVITY_MARKER")] {
        PermissionService::set_rule(&mut conn,Some(&actor.id),None,key,"","ALLOW").unwrap();
        let result=serde_json::to_string(&ToolRuntime::execute(&mut conn,&actor.id,key).unwrap()).unwrap();
        assert!(result.contains(marker),"{key} missing scoped result");
        assert!(!result.contains("PRIVATE_MARKER"));
        assert!(!result.contains("EXTERNAL_MARKER"));
    }
}

#[test]
fn github_tool_reads_only_active_cached_binding_in_its_project() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("github-tool.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
    let project=ProjectService::create(&mut conn,"Alpha",&[],None).unwrap();
    let other=ProjectService::create(&mut conn,"Beta",&[],None).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    let binding=GithubService::bind(&mut conn,&project.id,"acme","demo").unwrap();
    let foreign=GithubService::bind(&mut conn,&other.id,"acme","private").unwrap();
    let first=GithubClient::parse_items("acme","demo","ISSUE",r#"[{"id":12,"number":3,"title":"ALPHA_MARKER","state":"open","html_url":"https://github.com/acme/demo/issues/3","updated_at":"2026-10-13T10:00:00Z"}]"#).unwrap();
    let second=GithubClient::parse_items("acme","private","ISSUE",r#"[{"id":13,"number":4,"title":"BETA_MARKER","state":"open","html_url":"https://github.com/acme/private/issues/4","updated_at":"2026-10-13T10:00:00Z"}]"#).unwrap();
    GithubService::apply_recent(&mut conn,&binding.id,&first).unwrap();GithubService::apply_recent(&mut conn,&foreign.id,&second).unwrap();
    assert_eq!(ToolRuntime::execute(&mut conn,&actor.id,"github.read").unwrap().status,"DENIED");
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"github.read","","ALLOW").unwrap();
    let visible=serde_json::to_string(&ToolRuntime::execute(&mut conn,&actor.id,"github.read").unwrap()).unwrap();
    assert!(visible.contains("ALPHA_MARKER"));assert!(!visible.contains("BETA_MARKER"));
    assert!(visible.contains("REPOSITORY_BINDING"));
    GithubService::disable(&mut conn,&project.id,&binding.id).unwrap();
    assert!(matches!(ToolRuntime::execute(&mut conn,&actor.id,"github.read"),Err(arcadia_lib::domain::AppError::Unavailable)));
}

#[test]
fn github_approval_cannot_read_a_different_binding_after_swap() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("github-swap.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
    let project=ProjectService::create(&mut conn,"Alpha",&[],None).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",Some(&project.id),None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    let original=GithubService::bind(&mut conn,&project.id,"acme","one").unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"github.read","","ASK").unwrap();
    let pending=ToolRuntime::execute(&mut conn,&actor.id,"github.read").unwrap();
    let context=pending.context.unwrap();let approval=pending.approval.unwrap();
    GithubService::disable(&mut conn,&project.id,&original.id).unwrap();
    let replacement=GithubService::bind(&mut conn,&project.id,"acme","two").unwrap();
    let items=GithubClient::parse_items("acme","two","ISSUE",r#"[{"id":14,"number":5,"title":"NEW_BINDING_MARKER","state":"open","html_url":"https://github.com/acme/two/issues/5","updated_at":"2026-10-13T10:00:00Z"}]"#).unwrap();
    GithubService::apply_recent(&mut conn,&replacement.id,&items).unwrap();
    PermissionService::resolve(&mut conn,&approval.id,&context.operation_id,&context.context_token,true).unwrap();
    let result=ToolRuntime::resume(&mut conn,&context).unwrap();
    assert_eq!(result.status,"DENIED");
    assert!(result.items.is_empty());
    assert_eq!(arcadia_lib::repositories::agent::get(&conn,&actor.id).unwrap().unwrap().runtime_state,"READY");
}

#[test]
fn tool_execution_persists_metadata_without_result_contents() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("tool-history.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();db::seed_read_tools(&mut conn).unwrap();
    let actor=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    RuntimeService::start(&mut conn,&actor.id).unwrap();
    MemoryService::create(&mut conn,None,Some(&actor.id),"FACT","PRIVATE_RESULT_MARKER","USER",None).unwrap();
    PermissionService::set_rule(&mut conn,Some(&actor.id),None,"memory.read","","ALLOW").unwrap();
    assert_eq!(ToolRuntime::execute(&mut conn,&actor.id,"memory.read").unwrap().status,"READ");
    let row:(String,i64,i64)=conn.query_row("SELECT status,item_count,result_bytes FROM tool_executions WHERE agent_id=?1",[&actor.id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap();
    assert_eq!(row.0,"COMPLETED");assert_eq!(row.1,1);assert!(row.2>0&&row.2<=16384);
    let columns:Vec<String>=conn.prepare("PRAGMA table_info(tool_executions)").unwrap().query_map([],|r|r.get(1)).unwrap().map(Result::unwrap).collect();
    assert!(!columns.iter().any(|name|name.contains("result_json")||name.contains("content")));
}
