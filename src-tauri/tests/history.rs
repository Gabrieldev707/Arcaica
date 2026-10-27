use arcadia_lib::{db, services};

use services::{AgentService, MemoryService};

#[test]
fn memory_create_archive_preserves_provenance_and_history() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    let agent = AgentService::create(&mut conn, "Scout", "Researcher", None, None).unwrap();
    let memory = MemoryService::create(
        &mut conn,
        None,
        Some(&agent.id),
        "NOTE",
        "Local note",
        "USER",
        None,
    )
    .unwrap();
    assert_eq!(
        MemoryService::list(&conn, None, Some(&agent.id), false, 10, 0)
            .unwrap()
            .len(),
        1
    );
    assert!(
        MemoryService::create(&mut conn, None, Some(&agent.id), "NOTE", "", "USER", None).is_err()
    );
    MemoryService::archive(&mut conn, &memory.id).unwrap();
    assert!(
        MemoryService::list(&conn, None, Some(&agent.id), false, 10, 0)
            .unwrap()
            .is_empty()
    );
    assert_eq!(
        MemoryService::list(&conn, None, Some(&agent.id), true, 10, 0)
            .unwrap()
            .len(),
        1
    );
    let events: i64 = conn
        .query_row(
            "SELECT count(*) FROM events WHERE agent_id=?1",
            [&agent.id],
            |r| r.get(0),
        )
        .unwrap();
    let activities: i64 = conn
        .query_row(
            "SELECT count(*) FROM activities WHERE agent_id=?1",
            [&agent.id],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!((events, activities), (3, 3));
}
