use arcadia_lib::services::EmbodimentService;
use arcadia_lib::{db, services::AgentService};
#[test]
fn ensure_body_is_idempotent_and_body_creation_rolls_back_every_part() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    let a = EmbodimentService::create_agent(&mut c, "Atlas", "", None, None, true).unwrap();
    let first = EmbodimentService::ensure(&mut c, &a.id).unwrap();
    assert_eq!(
        first.id,
        EmbodimentService::ensure(&mut c, &a.id).unwrap().id
    );
    c.execute_batch("CREATE TRIGGER fail_body BEFORE INSERT ON agent_embodiments BEGIN SELECT RAISE(ABORT,'QA_FAILURE'); END;").unwrap();
    assert!(
        EmbodimentService::create_agent(&mut c, "Must rollback", "", None, None, true).is_err()
    );
    for table in [
        "agents",
        "agent_profiles",
        "agent_appearances",
        "agent_presence",
        "agent_embodiments",
    ] {
        assert_eq!(
            c.query_row(&format!("SELECT count(*) FROM {table}"), [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            1
        );
    }
    assert_eq!(
        c.query_row("SELECT count(*) FROM events", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        2
    );
    AgentService::archive(&mut c, &a.id).unwrap();
    assert!(EmbodimentService::ensure(&mut c, &a.id).is_err());
}
#[test]
fn fourth_migration_body_constraints_and_archive_are_independently_valid() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, 4).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", None, None).unwrap();
    c.execute("INSERT INTO agent_embodiments VALUES ('body',?1,'agent:atlas','AGENT_CANONICAL_V1',1,'t','t')",[&a.id]).unwrap();
    assert!(c.execute("INSERT INTO agent_embodiments VALUES ('other',?1,'agent:other','AGENT_CANONICAL_V1',1,'t','t')",[&a.id]).is_err());
    let b = AgentService::create(&mut c, "Iris", "", None, None).unwrap();
    assert!(c.execute("INSERT INTO agent_embodiments VALUES ('b',?1,'agent:atlas','AGENT_CANONICAL_V1',1,'t','t')",[&b.id]).is_err());
    assert!(c
        .execute(
            "INSERT INTO agent_embodiments VALUES ('b',?1,'agent:b','file://bad',1,'t','t')",
            [&b.id]
        )
        .is_err());
    AgentService::archive(&mut c, &a.id).unwrap();
    assert_eq!(
        c.query_row(
            "SELECT enabled FROM agent_embodiments WHERE id='body'",
            [],
            |r| r.get::<_, i64>(0)
        )
        .unwrap(),
        0
    );
    assert!(c
        .execute("UPDATE agent_embodiments SET enabled=1 WHERE id='body'", [])
        .is_err());
    assert!(c
        .prepare("PRAGMA foreign_key_check")
        .unwrap()
        .query([])
        .unwrap()
        .next()
        .unwrap()
        .is_none());
}
