use arcadia_lib::{
    db,
    domain::AppError,
    runtime::MemoryReadOutcome,
    services::{
        AgentService, MemoryService, PermissionService, ProjectService, RuntimeService,
        SkillService,
    },
};
use rusqlite::Connection;
fn setup() -> (tempfile::TempDir, Connection, String, String) {
    let dir = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&dir.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut c).unwrap();
    db::seed_accessories(&mut c).unwrap();
    db::seed_memory_read(&mut c).unwrap();
    let r: String = c
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .unwrap();
    let p = ProjectService::create(&mut c, "QA", &[r.clone()], Some(&r)).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "Researcher", Some(&p.id), Some(&r)).unwrap();
    (dir, c, p.id, a.id)
}
#[test]
fn explicit_ephemeral_no_room_does_not_fall_back_to_home() {
    let manager = arcadia_lib::runtime::RuntimeManager::default();
    manager.move_visual("a", None);
    assert_eq!(manager.current_room("a", Some("home")), None);
    manager.clear("a");
    assert_eq!(manager.current_room("a", Some("home")), Some("home".into()));
}
#[test]
fn permission_wait_and_completion_drive_canonical_backend_presence() {
    let (_d, mut c, _p, a) = setup();
    PermissionService::set_rule(&mut c, Some(&a), None, "memory.read", "", "ASK").unwrap();
    RuntimeService::start(&mut c, &a).unwrap();
    let MemoryReadOutcome::Pending { context, request } =
        RuntimeService::run_memory_read(&mut c, &a, false).unwrap()
    else {
        panic!()
    };
    assert_eq!(
        c.query_row(
            "SELECT state FROM agent_presence WHERE agent_id=?1",
            [&a],
            |r| r.get::<_, String>(0)
        )
        .unwrap(),
        "BLOCKED"
    );
    PermissionService::resolve(
        &mut c,
        &request.id,
        &request.operation_id,
        &request.context_token,
        true,
    )
    .unwrap();
    assert!(matches!(
        RuntimeService::resume_memory_read(&mut c, &context).unwrap(),
        MemoryReadOutcome::Read(_)
    ));
    assert_eq!(
        c.query_row(
            "SELECT state FROM agent_presence WHERE agent_id=?1",
            [&a],
            |r| r.get::<_, String>(0)
        )
        .unwrap(),
        "SUCCESS"
    );
}
#[test]
fn memory_rejects_whitespace_and_utf8_byte_overflow() {
    let (_d, mut c, _p, a) = setup();
    for content in [" \n\t".to_string(), "界".repeat(6000)] {
        assert!(matches!(
            MemoryService::create(&mut c, None, Some(&a), "NOTE", &content, "USER", None),
            Err(AppError::InvalidInput)
        ));
    }
}
#[test]
fn malformed_uuid_is_validation_not_missing_record() {
    let (_d, c, _, _) = setup();
    assert!(matches!(
        AgentService::get(&c, "not-a-uuid"),
        Err(AppError::InvalidInput)
    ));
}
#[test]
fn duplicate_room_is_validation_and_keeps_database_atomic() {
    let (_d, mut c, _, _) = setup();
    let r: String = c
        .query_row("SELECT id FROM rooms LIMIT 1", [], |r| r.get(0))
        .unwrap();
    assert!(matches!(
        ProjectService::create(&mut c, "Bad", &[r.clone(), r], None),
        Err(AppError::InvalidInput)
    ));
    assert_eq!(
        c.query_row("SELECT count(*) FROM projects", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
}
#[test]
fn extreme_skill_priority_never_panics() {
    let (_d, mut c, _, a) = setup();
    let s = SkillService::create_custom(&mut c, "qa.skill", "QA", "").unwrap();
    assert!(matches!(
        SkillService::set_for_agent(&mut c, &a, &s.id, true, i64::MIN, None),
        Err(AppError::InvalidInput)
    ));
}
#[test]
fn archived_project_cannot_receive_agent_bay_mutation() {
    let (_d, mut c, p, a) = setup();
    ProjectService::set_status(&mut c, &p, "ARCHIVED").unwrap();
    assert!(matches!(
        AgentService::save_bay(
            &mut c,
            &a,
            "Other",
            "#112233",
            "#112233",
            "#112233",
            "MATTE",
            "DEFAULT",
            "CANONICAL",
            "NONE"
        ),
        Err(AppError::Conflict)
    ));
}
#[test]
fn repeated_project_status_does_not_emit_duplicate_facts() {
    let (_d, mut c, p, _) = setup();
    let before: i64 = c
        .query_row("SELECT count(*) FROM events", [], |r| r.get(0))
        .unwrap();
    ProjectService::set_status(&mut c, &p, "ACTIVE").unwrap();
    assert_eq!(
        c.query_row("SELECT count(*) FROM events", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        before
    );
}
#[test]
fn stop_cancels_old_approval_and_cannot_reuse_after_restart_runtime() {
    let (_d, mut c, p, a) = setup();
    PermissionService::set_rule(&mut c, Some(&a), None, "memory.read", "", "ASK").unwrap();
    RuntimeService::start(&mut c, &a).unwrap();
    let MemoryReadOutcome::Pending { context, request } =
        RuntimeService::run_memory_read(&mut c, &a, false).unwrap()
    else {
        panic!()
    };
    PermissionService::resolve(
        &mut c,
        &request.id,
        &request.operation_id,
        &request.context_token,
        true,
    )
    .unwrap();
    RuntimeService::stop(&mut c, &a).unwrap();
    RuntimeService::start(&mut c, &a).unwrap();
    assert!(matches!(
        RuntimeService::resume_memory_read(&mut c, &context).unwrap(),
        MemoryReadOutcome::Denied
    ));
    assert_eq!(context.project_id, Some(p));
}
