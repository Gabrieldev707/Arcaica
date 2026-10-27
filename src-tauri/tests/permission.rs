use arcadia_lib::{db, domain, services};

use domain::permission::{Authorization, Decision};
use services::{AgentService, PermissionService, ProjectService};

fn setup() -> (tempfile::TempDir, rusqlite::Connection, String, String) {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    let project = ProjectService::create(&mut conn, "Research", &[], None).unwrap();
    let agent =
        AgentService::create(&mut conn, "Scout", "Researcher", Some(&project.id), None).unwrap();
    conn.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES ('memory.read','Local memory','LOW','LOCAL_CORE','memory.read',1,'2026','2026')",[]).unwrap();
    (dir, conn, project.id, agent.id)
}

#[test]
fn agent_deny_is_terminal_and_default_is_deny() {
    let (_dir, mut conn, project, agent) = setup();
    assert_eq!(
        PermissionService::evaluate(&conn, &agent, Some(&project), "memory.read", "").unwrap(),
        Decision::Deny
    );
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "DENY").unwrap();
    PermissionService::set_rule(&mut conn, None, Some(&project), "memory.read", "", "ALLOW")
        .unwrap();
    assert_eq!(
        PermissionService::evaluate(&conn, &agent, Some(&project), "memory.read", "").unwrap(),
        Decision::Deny
    );
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    assert_eq!(
        PermissionService::evaluate(&conn, &agent, Some(&project), "memory.read", "").unwrap(),
        Decision::Ask
    );
    assert_eq!(
        PermissionService::evaluate(&conn, &agent, Some(&project), "memory.read", "other").unwrap(),
        Decision::Deny
    );
}

#[test]
fn approval_is_bound_to_original_operation_and_consumed_once() {
    let (_dir, mut conn, project, agent) = setup();
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    let first = PermissionService::begin(
        &mut conn,
        &agent,
        Some(&project),
        "memory.read",
        "",
        "memory:1",
        "r1",
    )
    .unwrap();
    let request = PermissionService::request(&mut conn, &first, "Read local memory").unwrap();
    assert_eq!(
        PermissionService::authorize(&mut conn, &first).unwrap(),
        Authorization::Pending
    );
    let second = PermissionService::begin(
        &mut conn,
        &agent,
        Some(&project),
        "memory.read",
        "",
        "memory:2",
        "r1",
    )
    .unwrap();
    assert!(PermissionService::resolve(
        &mut conn,
        &request.id,
        &second.operation_id,
        &second.context_token,
        true
    )
    .is_err());
    assert!(PermissionService::resolve(
        &mut conn,
        &request.id,
        &first.operation_id,
        &second.context_token,
        true
    )
    .is_err());
    PermissionService::resolve(
        &mut conn,
        &request.id,
        &first.operation_id,
        &first.context_token,
        true,
    )
    .unwrap();
    assert_eq!(
        PermissionService::authorize(&mut conn, &second).unwrap(),
        Authorization::Pending
    );
    let mut changed_target = first.clone();
    changed_target.target = "memory:other".into();
    assert!(PermissionService::authorize(&mut conn, &changed_target).is_err());
    let mut changed_revision = first.clone();
    changed_revision.revision = "r2".into();
    assert!(PermissionService::authorize(&mut conn, &changed_revision).is_err());
    assert_eq!(
        PermissionService::authorize(&mut conn, &first).unwrap(),
        Authorization::Allow
    );
    assert_eq!(
        PermissionService::authorize(&mut conn, &first).unwrap(),
        Authorization::Pending
    );
}

#[test]
fn expired_or_resolved_approval_cannot_authorize_execution() {
    let (_dir, mut conn, project, agent) = setup();
    PermissionService::set_rule(&mut conn, Some(&agent), None, "memory.read", "", "ASK").unwrap();
    let context = PermissionService::begin(
        &mut conn,
        &agent,
        Some(&project),
        "memory.read",
        "",
        "agent-memory",
        "v1",
    )
    .unwrap();
    let request = PermissionService::request(&mut conn, &context, "Read local memory").unwrap();
    conn.execute(
        "UPDATE approval_requests SET expires_at='2000-01-01T00:00:00Z' WHERE id=?1",
        [&request.id],
    )
    .unwrap();
    assert!(PermissionService::resolve(
        &mut conn,
        &request.id,
        &context.operation_id,
        &context.context_token,
        true
    )
    .is_err());
    assert_eq!(
        PermissionService::authorize(&mut conn, &context).unwrap(),
        Authorization::Pending
    );

    conn.execute(
        "UPDATE approval_requests SET expires_at='2999-01-01T00:00:00Z' WHERE id=?1",
        [&request.id],
    )
    .unwrap();
    PermissionService::resolve(
        &mut conn,
        &request.id,
        &context.operation_id,
        &context.context_token,
        true,
    )
    .unwrap();
    assert!(PermissionService::resolve(
        &mut conn,
        &request.id,
        &context.operation_id,
        &context.context_token,
        true
    )
    .is_err());
    assert_eq!(
        PermissionService::authorize(&mut conn, &context).unwrap(),
        Authorization::Allow
    );
    assert_eq!(
        PermissionService::authorize(&mut conn, &context).unwrap(),
        Authorization::Pending
    );
}
