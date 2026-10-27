use arcadia_lib::{db, services};

use services::{AgentService, ProjectService};

fn setup() -> (tempfile::TempDir, rusqlite::Connection) {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    (dir, conn)
}

#[test]
fn project_and_agent_are_persistent_and_emit_atomic_history() {
    let (_dir, mut conn) = setup();
    let room: String = conn
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .unwrap();
    let project =
        ProjectService::create(&mut conn, "Research", &[room.clone()], Some(&room)).unwrap();
    assert_eq!(project.status, "ACTIVE");
    let agent = AgentService::create(
        &mut conn,
        "Scout",
        "Researcher",
        Some(&project.id),
        Some(&room),
    )
    .unwrap();
    assert_eq!(agent.home_room_id.as_deref(), Some(room.as_str()));
    assert_eq!(agent.runtime_state, "STOPPED");
    let rows: (i64,i64,i64,i64) = conn.query_row("SELECT (SELECT count(*) FROM agents), (SELECT count(*) FROM agent_profiles), (SELECT count(*) FROM agent_appearances), (SELECT count(*) FROM agent_presence)", [], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).unwrap();
    assert_eq!(rows, (1, 1, 1, 1));
    let history: (i64, i64) = conn
        .query_row(
            "SELECT (SELECT count(*) FROM events), (SELECT count(*) FROM activities)",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .unwrap();
    assert_eq!(history, (2, 2));
}

#[test]
fn invalid_room_membership_rolls_back_agent_creation() {
    let (_dir, mut conn) = setup();
    let lab: String = conn
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .unwrap();
    let studio: String = conn
        .query_row("SELECT id FROM rooms WHERE key='STUDIO'", [], |r| r.get(0))
        .unwrap();
    let project =
        ProjectService::create(&mut conn, "Research", &[lab.clone()], Some(&lab)).unwrap();
    assert!(AgentService::create(
        &mut conn,
        "Scout",
        "Researcher",
        Some(&project.id),
        Some(&studio)
    )
    .is_err());
    let count: i64 = conn
        .query_row("SELECT count(*) FROM agents", [], |r| r.get(0))
        .unwrap();
    assert_eq!(count, 0);
}

#[test]
fn archived_project_is_hidden_and_cannot_receive_agents() {
    let (_dir, mut conn) = setup();
    let project = ProjectService::create(&mut conn, "Research", &[], None).unwrap();
    ProjectService::set_status(&mut conn, &project.id, "PAUSED").unwrap();
    assert!(
        AgentService::create(&mut conn, "Scout", "Researcher", Some(&project.id), None).is_err()
    );
    ProjectService::set_status(&mut conn, &project.id, "ARCHIVED").unwrap();
    assert!(ProjectService::list(&conn, false).unwrap().is_empty());
    assert_eq!(ProjectService::list(&conn, true).unwrap().len(), 1);
}

#[test]
fn agent_bay_save_is_atomic_and_archive_preserves_history() {
    let (_dir, mut conn) = setup();
    let agent = AgentService::create(&mut conn, "Scout", "Researcher", None, None).unwrap();
    db::seed_accessories(&mut conn).unwrap();
    assert!(AgentService::save_bay(
        &mut conn,
        &agent.id,
        "New name",
        "invalid",
        "#35baff",
        "#28c8ff",
        "SATIN",
        "DEFAULT",
        "CANONICAL",
        "SENSOR"
    )
    .is_err());
    assert_eq!(AgentService::get(&conn, &agent.id).unwrap().name, "Scout");
    AgentService::save_bay(
        &mut conn,
        &agent.id,
        "New name",
        "#eef1f4",
        "#35baff",
        "#28c8ff",
        "SATIN",
        "DEFAULT",
        "CANONICAL",
        "SENSOR",
    )
    .unwrap();
    assert_eq!(
        AgentService::get(&conn, &agent.id).unwrap().name,
        "New name"
    );
    let accessory:String=conn.query_row("SELECT x.key FROM agent_accessories a JOIN accessories x ON x.id=a.accessory_id WHERE a.agent_id=?1",[&agent.id],|r|r.get(0)).unwrap();
    assert_eq!(accessory, "SENSOR");
    AgentService::archive(&mut conn, &agent.id).unwrap();
    assert!(AgentService::list(&conn, false).unwrap().is_empty());
    assert_eq!(AgentService::list(&conn, true).unwrap().len(), 1);
    let events: i64 = conn
        .query_row(
            "SELECT count(*) FROM events WHERE agent_id=?1",
            [agent.id],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(events, 3);
}

#[test]
fn pausing_project_stops_agent_and_home_room_remains_assigned() {
    let (_dir, mut conn) = setup();
    let lab: String = conn
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .unwrap();
    let studio: String = conn
        .query_row("SELECT id FROM rooms WHERE key='STUDIO'", [], |r| r.get(0))
        .unwrap();
    let project =
        ProjectService::create(&mut conn, "Research", &[lab.clone()], Some(&lab)).unwrap();
    let agent = AgentService::create(
        &mut conn,
        "Scout",
        "Researcher",
        Some(&project.id),
        Some(&lab),
    )
    .unwrap();
    assert!(AgentService::set_home_room(&mut conn, &agent.id, Some(&studio)).is_err());
    AgentService::set_home_room(&mut conn, &agent.id, None).unwrap();
    AgentService::set_home_room(&mut conn, &agent.id, Some(&lab)).unwrap();
    services::RuntimeService::start(&mut conn, &agent.id).unwrap();
    ProjectService::set_status(&mut conn, &project.id, "PAUSED").unwrap();
    let state:(String,String,String)=conn.query_row("SELECT a.runtime_state,p.state,a.home_room_id FROM agents a JOIN agent_presence p ON p.agent_id=a.id WHERE a.id=?1",[&agent.id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap();
    assert_eq!(state, ("STOPPED".into(), "OFFLINE".into(), lab));
}

#[test]
fn project_and_agent_updates_preserve_room_membership_invariant() {
    let (_dir, mut conn) = setup();
    let lab: String = conn
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .unwrap();
    let studio: String = conn
        .query_row("SELECT id FROM rooms WHERE key='STUDIO'", [], |r| r.get(0))
        .unwrap();
    let project =
        ProjectService::create(&mut conn, "Original", &[lab.clone()], Some(&lab)).unwrap();
    let agent = AgentService::create(
        &mut conn,
        "Scout",
        "Researcher",
        Some(&project.id),
        Some(&lab),
    )
    .unwrap();
    assert!(ProjectService::update(
        &mut conn,
        &project.id,
        "Renamed",
        &[studio.clone()],
        Some(&studio)
    )
    .is_err());
    assert_eq!(
        ProjectService::get(&conn, &project.id).unwrap().name,
        "Original"
    );
    let updated = ProjectService::update(
        &mut conn,
        &project.id,
        "Renamed",
        &[lab.clone(), studio.clone()],
        Some(&lab),
    )
    .unwrap();
    assert_eq!(updated.slug, project.slug);
    assert!(AgentService::update(
        &mut conn,
        &agent.id,
        "New Scout",
        "Researcher",
        Some(&project.id),
        Some("missing")
    )
    .is_err());
    let agent = AgentService::update(
        &mut conn,
        &agent.id,
        "New Scout",
        "Reviewer",
        Some(&project.id),
        Some(&studio),
    )
    .unwrap();
    assert_eq!(agent.name, "New Scout");
    assert_eq!(agent.role, "Reviewer");
    assert_eq!(agent.home_room_id.as_deref(), Some(studio.as_str()));
}
