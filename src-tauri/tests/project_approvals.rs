use arcadia_lib::{
    db,
    services::{AgentService, PermissionService, ProjectService},
};

#[test]
fn project_pause_cancels_preflight_approval_even_when_agent_runtime_is_stopped() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("qa.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_memory_read(&mut conn).unwrap();
    let project = ProjectService::create(&mut conn, "Research", &[], None).unwrap();
    let agent = AgentService::create(&mut conn, "Atlas", "", Some(&project.id), None).unwrap();
    PermissionService::set_rule(&mut conn, Some(&agent.id), None, "memory.read", "", "ASK")
        .unwrap();
    let context = PermissionService::begin(
        &mut conn,
        &agent.id,
        Some(&project.id),
        "memory.read",
        "",
        "local",
        "r1",
    )
    .unwrap();
    let request = PermissionService::request(&mut conn, &context, "Local memory").unwrap();
    assert_eq!(agent.runtime_state, "STOPPED");
    ProjectService::set_status(&mut conn, &project.id, "PAUSED").unwrap();
    let status: String = conn
        .query_row(
            "SELECT status FROM approval_requests WHERE id=?1",
            [&request.id],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(status, "CANCELLED");
    ProjectService::set_status(&mut conn, &project.id, "ACTIVE").unwrap();
    assert!(PermissionService::resolve(
        &mut conn,
        &request.id,
        &context.operation_id,
        &context.context_token,
        true
    )
    .is_err());
}
