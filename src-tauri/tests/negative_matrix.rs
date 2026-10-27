use arcadia_lib::{
    db,
    domain::AppError,
    repositories,
    services::{
        AgentService, EmbodimentService, MemoryService, PermissionService, ProjectService,
        RuntimeService, SkillService,
    },
};
fn setup() -> (tempfile::TempDir, rusqlite::Connection, String, String) {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut c).unwrap();
    db::seed_accessories(&mut c).unwrap();
    db::seed_memory_read(&mut c).unwrap();
    let p = ProjectService::create(&mut c, "QA", &[], None).unwrap();
    let a = EmbodimentService::create_agent(&mut c, "Atlas", "", Some(&p.id), None, true).unwrap();
    (d, c, p.id, a.id)
}
#[test]
fn appearance_matrix_rejects_hex_enum_and_accessory_without_partial_write() {
    let (_d, mut c, _, a) = setup();
    for (color, finish, face, variant, accessory) in [
        ("#gggggg", "MATTE", "DEFAULT", "CANONICAL", "NONE"),
        ("#12345", "MATTE", "DEFAULT", "CANONICAL", "NONE"),
        ("#112233", "WOOD", "DEFAULT", "CANONICAL", "NONE"),
        ("#112233", "MATTE", "BAD", "CANONICAL", "NONE"),
        ("#112233", "MATTE", "DEFAULT", "URL", "NONE"),
        ("#112233", "MATTE", "DEFAULT", "CANONICAL", "MISSING"),
    ] {
        assert!(matches!(
            AgentService::save_bay(
                &mut c, &a, "Wrong", color, "#112233", "#112233", finish, face, variant, accessory
            ),
            Err(AppError::InvalidInput)
        ));
    }
    assert_eq!(AgentService::get(&c, &a).unwrap().name, "Atlas");
    c.execute("UPDATE accessories SET enabled=0 WHERE key='SENSOR'", [])
        .unwrap();
    assert!(AgentService::save_bay(
        &mut c,
        &a,
        "Wrong",
        "#112233",
        "#112233",
        "#112233",
        "MATTE",
        "DEFAULT",
        "CANONICAL",
        "SENSOR"
    )
    .is_err());
    assert_eq!(AgentService::get(&c, &a).unwrap().name, "Atlas");
}
#[test]
fn scope_pagination_and_json_matrix() {
    let (_d, mut c, p, a) = setup();
    let other = ProjectService::create(&mut c, "Other", &[], None).unwrap();
    assert!(
        MemoryService::create(&mut c, Some(&other.id), Some(&a), "NOTE", "x", "USER", None)
            .is_err()
    );
    for (limit, offset) in [(0, 0), (101, 0), (i64::MAX, 0), (10, -1), (10, i64::MAX)] {
        assert!(MemoryService::list(&c, Some(&p), None, false, limit, offset).is_err());
    }
    let s = SkillService::create_custom(&mut c, "qa.skill", "Skill", "").unwrap();
    for config in ["{bad".to_string(), format!("\"{}\"", "a".repeat(16385))] {
        assert!(SkillService::set_for_agent(&mut c, &a, &s.id, true, 0, Some(&config)).is_err());
    }
    for name in ["", "   ", &"a".repeat(121)] {
        assert!(AgentService::create(&mut c, name, "", None, None).is_err());
    }
    assert!(SkillService::create_custom(&mut c, "qa.skill", "Duplicate", "").is_err());
}
#[test]
fn pause_disable_archive_and_history_are_consistent() {
    let (_d, mut c, p, a) = setup();
    RuntimeService::start(&mut c, &a).unwrap();
    ProjectService::set_status(&mut c, &p, "PAUSED").unwrap();
    assert_eq!(AgentService::get(&c, &a).unwrap().runtime_state, "STOPPED");
    assert!(RuntimeService::start(&mut c, &a).is_err());
    ProjectService::set_status(&mut c, &p, "ACTIVE").unwrap();
    let current = AgentService::get(&c, &a).unwrap();
    AgentService::set_status(&mut c, &a, "DISABLED", &current.updated_at).unwrap();
    assert!(RuntimeService::start(&mut c, &a).is_err());
    let mem =
        MemoryService::create(&mut c, None, Some(&a), "NOTE", "Retained", "USER", None).unwrap();
    AgentService::archive(&mut c, &a).unwrap();
    assert!(EmbodimentService::ensure(&mut c, &a).is_err());
    assert!(RuntimeService::start(&mut c, &a).is_err());
    assert!(repositories::memory::get(&c, &mem.id).unwrap().is_some());
    assert!(AgentService::list(&c, false).unwrap().is_empty());
    assert_eq!(AgentService::list(&c, true).unwrap().len(), 1);
    assert!(
        !repositories::embodiment::get(&c, &a)
            .unwrap()
            .unwrap()
            .enabled
    );
    assert!(c
        .prepare("PRAGMA foreign_key_check")
        .unwrap()
        .query([])
        .unwrap()
        .next()
        .unwrap()
        .is_none());
}
#[test]
fn page_limit_returns_exact_slice_and_bounds() {
    let (_d, mut c, _, _) = setup();
    for i in 0..5 {
        AgentService::create(&mut c, &format!("Agent {i}"), "", None, None).unwrap();
    }
    assert_eq!(
        repositories::agent::list_record_page(&c, false, 2, 0)
            .unwrap()
            .len(),
        2
    );
    assert_eq!(
        repositories::agent::list_record_page(&c, false, 2, 4)
            .unwrap()
            .len(),
        2
    );
    assert_eq!(
        repositories::agent::list_record_page(&c, false, 2, 6)
            .unwrap()
            .len(),
        0
    );
}
#[test]
fn event_failure_rolls_back_project_bay_and_skill() {
    let (_d, mut c, p, a) = setup();
    let s = SkillService::create_custom(&mut c, "qa.fail", "Skill", "").unwrap();
    c.execute_batch("CREATE TRIGGER fail_event BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'QA_FAILURE'); END;").unwrap();
    assert!(ProjectService::update(&mut c, &p, "Wrong", &[], None).is_err());
    assert_eq!(ProjectService::get(&c, &p).unwrap().name, "QA");
    assert!(AgentService::save_bay(
        &mut c,
        &a,
        "Wrong",
        "#112233",
        "#112233",
        "#112233",
        "MATTE",
        "DEFAULT",
        "CANONICAL",
        "SENSOR"
    )
    .is_err());
    assert_eq!(AgentService::get(&c, &a).unwrap().name, "Atlas");
    assert!(SkillService::set_for_agent(&mut c, &a, &s.id, true, 0, None).is_err());
    assert!(repositories::skill::list_for_agent(&c, &a)
        .unwrap()
        .is_empty());
}
#[test]
fn unknown_owner_and_invalid_decision_are_rejected() {
    let (_d, mut c, _, a) = setup();
    assert!(
        PermissionService::set_rule(&mut c, Some(&a), None, "memory.read", "", "UNSAFE").is_err()
    );
    assert!(PermissionService::set_rule(
        &mut c,
        Some("not-uuid"),
        None,
        "memory.read",
        "",
        "ALLOW"
    )
    .is_err());
    let missing = uuid::Uuid::new_v4().to_string();
    assert!(matches!(
        AgentService::get(&c, &missing),
        Err(AppError::NotFound)
    ));
}
