use arcadia_lib::{
    db,
    services::{AgentService, PermissionService, RuntimeService},
};
#[test]
fn failed_runtime_permission_transition_rolls_back_intent_approval_and_presence() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    db::seed_memory_read(&mut c).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", None, None).unwrap();
    PermissionService::set_rule(&mut c, Some(&a.id), None, "memory.read", "", "ASK").unwrap();
    RuntimeService::start(&mut c, &a.id).unwrap();
    c.execute_batch("CREATE TRIGGER fail_runtime BEFORE INSERT ON events WHEN NEW.type='RUNTIME_WAITING_PERMISSION' BEGIN SELECT RAISE(ABORT,'QA_FAILURE'); END;").unwrap();
    assert!(RuntimeService::run_memory_read(&mut c, &a.id, false).is_err());
    for table in ["agent_intents", "approval_requests"] {
        assert_eq!(
            c.query_row(&format!("SELECT count(*) FROM {table}"), [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            0
        );
    }
    assert_eq!(
        c.query_row(
            "SELECT state FROM agent_presence WHERE agent_id=?1",
            [&a.id],
            |r| r.get::<_, String>(0)
        )
        .unwrap(),
        "IDLE"
    );
}
