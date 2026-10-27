use arcadia_lib::{
    db,
    repositories::search,
    services::{
        connections, AgentService, LookupService, ProjectService, SearchService, SkillService,
    },
};

fn setup() -> (tempfile::TempDir, rusqlite::Connection) {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    (dir, conn)
}

#[test]
fn search_queries_persisted_entities_without_bootstrap_pagination() {
    let (_dir, mut conn) = setup();
    let project = ProjectService::create(&mut conn, "Sentinela", &[], None).unwrap();
    let agent =
        AgentService::create(&mut conn, "Atlas", "Researcher", Some(&project.id), None).unwrap();
    let room = SearchService::run(&conn, "Lab", 30).unwrap();
    assert!(room
        .iter()
        .any(|r| r.kind == "ROOM" && r.room_key.as_deref() == Some("LAB")));
    let project_hit = SearchService::run(&conn, "Sentinela", 30).unwrap();
    assert!(project_hit
        .iter()
        .any(|r| r.id == project.id && r.kind == "PROJECT"));
    let agent_hit = SearchService::run(&conn, "Atlas", 30).unwrap();
    assert!(agent_hit
        .iter()
        .any(|r| r.id == agent.id && r.kind == "AGENT"));
    let activity = SearchService::run(&conn, "Project criado", 30).unwrap();
    assert!(activity.iter().any(|r| r.kind == "ACTIVITY"));
    conn.execute("INSERT INTO memory_entries(id,project_id,kind,content,source,created_at,updated_at) VALUES (?1,?2,'NOTE','pgvector local','USER','t','t')",rusqlite::params![uuid::Uuid::new_v4().to_string(),project.id]).unwrap();
    assert!(SearchService::run(&conn, "pgvector", 30)
        .unwrap()
        .iter()
        .any(|r| r.kind == "MEMORY"));
    let skill = SkillService::create_custom(&mut conn, "qa.search", "Search Skill", "").unwrap();
    assert!(SearchService::run(&conn, "Search Skill", 30)
        .unwrap()
        .iter()
        .any(|r| r.id == skill.id && r.kind == "SKILL"));
    assert_eq!(
        LookupService::skill(&conn, &skill.id).unwrap().key,
        "qa.search"
    );
    let activity = arcadia_lib::repositories::history::list_activities(&conn, 1, 0).unwrap();
    assert_eq!(
        LookupService::activity(&conn, &activity[0].id).unwrap().id,
        activity[0].id
    );
    assert!(SearchService::run(&conn, "zzzz-no-match", 30)
        .unwrap()
        .is_empty());
}

#[test]
fn search_rejects_invalid_limits_and_escapes_wildcards() {
    let (_dir, mut conn) = setup();
    ProjectService::create(&mut conn, "a%b", &[], None).unwrap();
    ProjectService::create(&mut conn, "acb", &[], None).unwrap();
    assert_eq!(
        SearchService::run(&conn, "a%b", 30)
            .unwrap()
            .iter()
            .filter(|r| r.kind == "PROJECT")
            .count(),
        1
    );
    assert!(SearchService::run(&conn, " ", 30).is_err());
    assert!(SearchService::run(&conn, &"x".repeat(121), 30).is_err());
    assert!(SearchService::run(&conn, "bad\nquery", 30).is_err());
    assert!(SearchService::run(&conn, "x", 0).is_err());
    assert!(SearchService::run(&conn, "x", 51).is_err());
    assert!(LookupService::memory(&conn, "not-a-uuid").is_err());
    assert!(search::search(&conn, "no result", 1).unwrap().is_empty());
}

#[test]
fn archived_items_are_hidden_and_catalog_does_not_claim_connections() {
    let (_dir, mut conn) = setup();
    let p = ProjectService::create(&mut conn, "Old project", &[], None).unwrap();
    ProjectService::set_status(&mut conn, &p.id, "ARCHIVED").unwrap();
    assert!(!SearchService::run(&conn, "Old project", 30)
        .unwrap()
        .iter()
        .any(|hit| hit.kind == "PROJECT"));
    let catalog = connections::catalog();
    assert_eq!(catalog.len(), 11);
    assert!(catalog
        .iter()
        .all(|item| item.status == "COMING_LATER" && !connections::adapter_available(item.key)));
    assert!(connections::detail("missing").is_none());
    for key in ["notion","slack","discord","onedrive","outlook","linear"] {
        let item=connections::detail(key).unwrap();
        assert_eq!(item.connection_type,"FUTURE");
        assert!(item.capabilities.is_empty());
        assert!(item.connection_id.is_none());
        assert_eq!(connections::projected_status(key,true,None),Ok("COMING_LATER"));
    }
    assert_eq!(
        connections::detail("google-calendar")
            .unwrap()
            .connection_type,
        "NATIVE"
    );
    assert_eq!(
        connections::projected_status("missing", true, None),
        Err("UNKNOWN_CONNECTION")
    );
    assert_eq!(
        connections::projected_status("google-calendar", false, None),
        Ok("DISABLED")
    );
    struct FailedAdapter;
    impl connections::ConnectionAdapter for FailedAdapter {
        fn connect(&self) -> Result<(), String> {
            Err("unavailable".into())
        }
        fn disconnect(&self) -> Result<(), String> {
            Ok(())
        }
        fn health(&self) -> Result<String, String> {
            Err("unavailable".into())
        }
        fn capabilities(&self) -> &'static [&'static str] {
            &[]
        }
    }
    assert_eq!(
        connections::projected_status("google-calendar", true, Some(&FailedAdapter)),
        Ok("ERROR")
    );
}
