use arcadia_lib::{
    db::{self, Db},
    domain::{
        access::{COMPANION, LOCAL_USER},
        project_connection::ContractState,
        project_memory::ConnectProjectInput,
        AppError,
    },
    services::{
        access::AccessService, project_connection::ProjectConnectionService as ConnectionService,
        project_memory::ProjectMemoryService, ProjectManifestService, ProjectService,
    },
};
use rusqlite::{params, Connection};

fn setup() -> (tempfile::TempDir, Db, Connection) {
    let dir = tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
    let path = dir.path().join("qa.db");
    let db = Db::open(&path).unwrap();
    let conn = db::open_connection(&path).unwrap();
    (dir, db, conn)
}
fn import(c: &mut Connection, path: &std::path::Path) -> String {
    std::fs::create_dir_all(path.join(".arcadia")).unwrap();
    std::fs::write(path.join(".arcadia/project.json"),r#"{"schema":"arcadia.project.v1","id":"connection-qa","name":"Connection QA","room":"WORKSHOP","commands":{"check":"echo must-not-run > marker.txt","unset":null,"blank":" "}}"#).unwrap();
    ProjectManifestService::import(c, path.to_str().unwrap())
        .unwrap()
        .id
}
fn run(c: &Connection, pid: &str, status: &str, created: &str) {
    c.execute("INSERT INTO project_command_runs (id,project_id,command_key,command_line,dir_path,manifest_hash,requested_by,status,timeout_secs,created_at) VALUES (?1,?2,'check','echo test','fixture','fixture','USER',?3,60,?4)",params![uuid::Uuid::new_v4().to_string(),pid,status,created]).unwrap();
}
#[test]
fn empty_project_reports_independent_connections_without_writes() {
    let (_dir, _db, mut c) = setup();
    let p = ProjectService::create(&mut c, "Empty", &[], None).unwrap();
    let before: i64 = c
        .query_row("SELECT total_changes()", [], |r| r.get(0))
        .unwrap();
    let value = ConnectionService::get(&c, LOCAL_USER, &p.id).unwrap();
    assert_eq!(value.source_count, 0);
    assert_eq!(value.readable_source_count, 0);
    assert!(value.coverage.is_none());
    assert_eq!(value.contract.state, ContractState::NotRegistered);
    assert_eq!((value.pending_commands, value.active_commands), (0, 0));
    assert_eq!(
        before,
        c.query_row("SELECT total_changes()", [], |r| r.get::<_, i64>(0))
            .unwrap()
    );
}
#[test]
fn saved_contract_does_not_connect_files_probe_health_or_execute_commands() {
    let (dir, _db, mut c) = setup();
    let path = dir.path().join("repo");
    let id = import(&mut c, &path);
    let value = ConnectionService::get(&c, LOCAL_USER, &id).unwrap();
    assert_eq!(value.source_count, 0);
    assert_eq!(value.contract.state, ContractState::Registered);
    assert_eq!(value.contract.command_keys, vec!["check"]);
    assert!(value.contract.health_checked_at.is_none());
    assert!(!path.join("marker.txt").exists());
    assert_eq!(value.active_commands, 0);
    assert_eq!(
        c.query_row("SELECT count(*) FROM index_jobs", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
}
#[test]
fn file_connection_and_revocation_are_reported_without_regranting() {
    let (dir, _db, mut c) = setup();
    let path = dir.path().join("repo");
    std::fs::create_dir(&path).unwrap();
    let connected = ProjectMemoryService::connect(
        &mut c,
        LOCAL_USER,
        &ConnectProjectInput {
            selected_path: path.to_string_lossy().into(),
            project_id: None,
            project_name: Some("Files only".into()),
        },
    )
    .unwrap();
    let id = &connected.project.id;
    let source = &connected.sources[0].source.id;
    let value = ConnectionService::get(&c, LOCAL_USER, id).unwrap();
    assert_eq!(value.source_count, 1);
    assert_eq!(value.readable_source_count, 1);
    assert_eq!(value.contract.state, ContractState::NotRegistered);
    AccessService::set_grant(
        &mut c,
        LOCAL_USER,
        LOCAL_USER,
        source,
        Some(id),
        "workspace.read",
        "DENY",
    )
    .unwrap();
    let before: i64 = c
        .query_row("SELECT total_changes()", [], |r| r.get(0))
        .unwrap();
    let denied = ConnectionService::get(&c, LOCAL_USER, id).unwrap();
    assert_eq!(denied.source_count, 1);
    assert_eq!(denied.readable_source_count, 0);
    assert!(denied.coverage.is_none());
    assert_eq!(
        before,
        c.query_row("SELECT total_changes()", [], |r| r.get::<_, i64>(0))
            .unwrap()
    );
    assert!(AccessService::require(&c, LOCAL_USER, "workspace.read", source, Some(id)).is_err());
}
#[test]
fn command_counts_include_old_open_runs_and_exclude_other_projects() {
    let (_dir, _db, mut c) = setup();
    let p = ProjectService::create(&mut c, "Queue", &[], None).unwrap();
    let other = ProjectService::create(&mut c, "Other", &[], None).unwrap();
    run(&c, &p.id, "PENDING_APPROVAL", "2020-01-01T00:00:00Z");
    run(&c, &p.id, "RUNNING", "2020-01-01T00:00:00Z");
    run(&c, &p.id, "APPROVED", "2020-01-01T00:00:00Z");
    for _ in 0..25 {
        run(&c, &p.id, "SUCCEEDED", "2026-10-29T00:00:00Z");
    }
    run(&c, &other.id, "PENDING_APPROVAL", "2026-10-29T00:00:00Z");
    let value = ConnectionService::get(&c, LOCAL_USER, &p.id).unwrap();
    assert_eq!((value.pending_commands, value.active_commands), (1, 2));
}
#[test]
fn invalid_saved_contract_is_visible_and_does_not_hide_the_project() {
    let (dir, _db, mut c) = setup();
    let id = import(&mut c, &dir.path().join("repo"));
    for json in [
        "not-json",
        r#"{"schema":"wrong","id":"qa","name":"QA","room":"WORKSHOP"}"#,
    ] {
        c.execute(
            "UPDATE project_manifests SET manifest_json=?2 WHERE project_id=?1",
            params![id, json],
        )
        .unwrap();
        let value = ConnectionService::get(&c, LOCAL_USER, &id).unwrap();
        assert_eq!(value.contract.state, ContractState::Invalid);
        assert!(value.contract.command_keys.is_empty());
        assert_eq!(value.project_id, id);
    }
}
#[test]
fn local_user_guards_and_project_lifecycle_are_preserved() {
    let (_dir, _db, mut c) = setup();
    let p = ProjectService::create(&mut c, "Lifecycle", &[], None).unwrap();
    assert!(matches!(
        ConnectionService::get(&c, COMPANION, &p.id),
        Err(AppError::PermissionDenied)
    ));
    assert!(matches!(
        ConnectionService::get(&c, LOCAL_USER, "invalid"),
        Err(AppError::InvalidInput)
    ));
    assert!(matches!(
        ConnectionService::get(&c, LOCAL_USER, &uuid::Uuid::new_v4().to_string()),
        Err(AppError::NotFound)
    ));
    ProjectService::set_status(&mut c, &p.id, "PAUSED").unwrap();
    assert_eq!(
        ConnectionService::get(&c, LOCAL_USER, &p.id)
            .unwrap()
            .project_status,
        "PAUSED"
    );
    ProjectService::set_status(&mut c, &p.id, "ARCHIVED").unwrap();
    assert!(matches!(
        ConnectionService::get(&c, LOCAL_USER, &p.id),
        Err(AppError::Conflict)
    ));
}
