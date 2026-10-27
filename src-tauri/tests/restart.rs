use arcadia_lib::{db, runtime, services};

use runtime::MemoryReadOutcome;
use services::{AgentService, MemoryService, PermissionService, RuntimeService};

fn setup() -> (tempfile::TempDir, rusqlite::Connection, String) {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    db::seed_memory_read(&mut conn).unwrap();
    let agent = AgentService::create(&mut conn, "Scout", "Researcher", None, None).unwrap();
    (dir, conn, agent.id)
}

#[test]
fn runtime_presence_and_recovery_are_backend_authoritative() {
    let (dir, mut conn, agent) = setup();
    RuntimeService::start(&mut conn, &agent).unwrap();
    let state:(String,String)=conn.query_row("SELECT a.runtime_state,p.state FROM agents a JOIN agent_presence p ON p.agent_id=a.id WHERE a.id=?1",[&agent],|r|Ok((r.get(0)?,r.get(1)?))).unwrap();
    assert_eq!(state, ("READY".into(), "IDLE".into()));
    drop(conn);
    let _db = db::Db::open(&dir.path().join("arcadia.db")).unwrap();
    let conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    let state:(String,String)=conn.query_row("SELECT a.runtime_state,p.state FROM agents a JOIN agent_presence p ON p.agent_id=a.id WHERE a.id=?1",[&agent],|r|Ok((r.get(0)?,r.get(1)?))).unwrap();
    assert_eq!(state, ("STOPPED".into(), "OFFLINE".into()));
    let recovered: i64 = conn
        .query_row(
            "SELECT count(*) FROM events WHERE type='RUNTIME_RECOVERED' AND agent_id=?1",
            [&agent],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(recovered, 1);
    drop(conn);
    let _db = db::Db::open(&dir.path().join("arcadia.db")).unwrap();
    let conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    let recovered_again: i64 = conn
        .query_row(
            "SELECT count(*) FROM events WHERE type='RUNTIME_RECOVERED' AND agent_id=?1",
            [&agent],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(recovered_again, 1);
}

#[test]
fn local_memory_read_requires_current_permission_and_original_approval() {
    let (_dir, mut conn, agent) = setup();
    RuntimeService::start(&mut conn, &agent).unwrap();
    MemoryService::create(
        &mut conn,
        None,
        Some(&agent),
        "NOTE",
        "private local note",
        "USER",
        None,
    )
    .unwrap();
    assert!(matches!(
        RuntimeService::run_memory_read(&mut conn, &agent, false).unwrap(),
        MemoryReadOutcome::Denied
    ));
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    let outcome = RuntimeService::run_memory_read(&mut conn, &agent, false).unwrap();
    let MemoryReadOutcome::Pending { context, request } = outcome else {
        panic!("expected approval")
    };
    assert!(matches!(
        RuntimeService::resume_memory_read(&mut conn, &context).unwrap(),
        MemoryReadOutcome::Pending { .. }
    ));
    PermissionService::resolve(
        &mut conn,
        &request.id,
        &context.operation_id,
        &context.context_token,
        true,
    )
    .unwrap();
    let result = RuntimeService::resume_memory_read(&mut conn, &context).unwrap();
    let MemoryReadOutcome::Read(entries) = result else {
        panic!("expected read")
    };
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].content, "private local note");
    assert!(!matches!(
        RuntimeService::resume_memory_read(&mut conn, &context).unwrap(),
        MemoryReadOutcome::Read(_)
    ));
}

#[test]
fn memory_read_wait_is_released_when_rule_changes_or_approval_expires() {
    let (_dir, mut conn, agent) = setup();
    RuntimeService::start(&mut conn, &agent).unwrap();
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    let MemoryReadOutcome::Pending { context, .. } = RuntimeService::run_memory_read(&mut conn, &agent, false).unwrap() else { panic!("expected approval") };
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ALLOW").unwrap();
    assert!(matches!(RuntimeService::resume_memory_read(&mut conn, &context).unwrap(), MemoryReadOutcome::Denied));
    let state:String=conn.query_row("SELECT runtime_state FROM agents WHERE id=?1",[&agent],|r|r.get(0)).unwrap();
    assert_eq!(state,"READY");
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    let MemoryReadOutcome::Pending { context, .. } = RuntimeService::run_memory_read(&mut conn, &agent, false).unwrap() else { panic!("expected approval") };
    conn.execute("UPDATE approval_requests SET expires_at='2000-01-01T00:00:00Z' WHERE operation_id=?1",[&context.operation_id]).unwrap();
    assert!(matches!(RuntimeService::resume_memory_read(&mut conn, &context).unwrap(), MemoryReadOutcome::Denied));
    let state:String=conn.query_row("SELECT runtime_state FROM agents WHERE id=?1",[&agent],|r|r.get(0)).unwrap();
    assert_eq!(state,"READY");
}
