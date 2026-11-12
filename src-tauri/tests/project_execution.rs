use arcadia_lib::{
    db::{self, Db},
    domain::{
        access::{COMPANION, LOCAL_USER},
        project_execution::RunCursor,
        AppError,
    },
    services::{project_execution::ProjectExecutionService as Service, ProjectService},
};
use rusqlite::{params, Connection};
fn setup() -> (tempfile::TempDir, Db, Connection, String, String) {
    let dir = tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
    let db = Db::open(&dir.path().join("qa.db")).unwrap();
    let mut c = db::open_connection(&dir.path().join("qa.db")).unwrap();
    let a = ProjectService::create(&mut c, "A", &[], None).unwrap();
    let b = ProjectService::create(&mut c, "B", &[], None).unwrap();
    (dir, db, c, a.id, b.id)
}
fn insert(c: &Connection, p: &str, status: &str, at: &str) -> String {
    let id = uuid::Uuid::new_v4().to_string();
    c.execute("INSERT INTO project_command_runs(id,project_id,command_key,command_line,dir_path,manifest_hash,requested_by,status,timeout_secs,created_at,output_tail) VALUES(?1,?2,'check','echo frozen','fixture','hash','USER',?3,60,?4,'private command output')",params![id,p,status,at]).unwrap();
    id
}
#[test]
fn queue_is_not_hidden_by_history_and_snapshots_never_include_logs() {
    let (_d, _db, c, a, b) = setup();
    let pending = insert(&c, &a, "PENDING_APPROVAL", "2000-01-01T00:00:00Z");
    let running = insert(&c, &a, "RUNNING", "2001-01-01T00:00:00Z");
    for _ in 0..25 {
        insert(&c, &a, "SUCCEEDED", "2026-01-01T00:00:00Z");
    }
    insert(&c, &b, "PENDING_APPROVAL", "2026-01-01T00:00:00Z");
    let before: i64 = c
        .query_row("SELECT total_changes()", [], |r| r.get(0))
        .unwrap();
    let page = Service::snapshot(&c, LOCAL_USER, &a, None).unwrap();
    assert_eq!(page.open_runs.len(), 2);
    assert!(page.open_runs.iter().any(|r| r.id == pending));
    assert!(page.open_runs.iter().any(|r| r.id == running));
    assert_eq!(page.history.len(), 20);
    assert!(page.next_cursor.is_some());
    let json = serde_json::to_string(&page).unwrap();
    assert!(!json.contains("outputTail"));
    assert!(!json.contains("private command output"));
    let detail = Service::run(&c, LOCAL_USER, &a, &pending).unwrap();
    assert_eq!(detail.command_line, "echo frozen");
    assert_eq!(detail.output_tail, "private command output");
    assert_eq!(
        before,
        c.query_row("SELECT total_changes()", [], |r| r.get::<_, i64>(0))
            .unwrap()
    );
}
#[test]
fn keyset_pages_remain_stable_when_new_history_arrives() {
    let (_d, _db, c, a, _b) = setup();
    let expected: std::collections::HashSet<_> = (0..45)
        .map(|_| insert(&c, &a, "SUCCEEDED", "2026-01-01T00:00:00Z"))
        .collect();
    let first = Service::snapshot(&c, LOCAL_USER, &a, None).unwrap();
    let mut found: Vec<String> = first.history.into_iter().map(|r| r.id).collect();
    insert(&c, &a, "SUCCEEDED", "2026-02-01T00:00:00Z");
    let mut cursor = first.next_cursor;
    while let Some(next) = cursor {
        let page = Service::snapshot(&c, LOCAL_USER, &a, Some(&next)).unwrap();
        found.extend(page.history.into_iter().map(|r| r.id));
        cursor = page.next_cursor;
    }
    assert_eq!(found.len(), 45);
    assert_eq!(
        found.into_iter().collect::<std::collections::HashSet<_>>(),
        expected
    );
}
#[test]
fn project_scope_actor_and_cursor_are_revalidated() {
    let (_d, _db, c, a, b) = setup();
    let id = insert(&c, &a, "SUCCEEDED", "2026-01-01T00:00:00Z");
    let cursor = RunCursor {
        created_at: "2026-01-01T00:00:00Z".into(),
        id: id.clone(),
    };
    assert!(matches!(
        Service::run(&c, LOCAL_USER, &b, &id),
        Err(AppError::NotFound)
    ));
    assert!(matches!(
        Service::snapshot(&c, COMPANION, &a, None),
        Err(AppError::PermissionDenied)
    ));
    assert!(Service::snapshot(&c, LOCAL_USER, &b, Some(&cursor)).is_err());
    assert!(Service::snapshot(
        &c,
        LOCAL_USER,
        &a,
        Some(&RunCursor {
            id,
            created_at: "not-a-date".into()
        })
    )
    .is_err());
    assert!(serde_json::from_value::<RunCursor>(
        serde_json::json!({"id":"x","createdAt":"y","execute":true})
    )
    .is_err());
}
#[test]
fn archived_history_can_be_reviewed_without_restarting_work() {
    let (_d, _db, mut c, a, _b) = setup();
    let id = insert(&c, &a, "INTERRUPTED", "2026-01-01T00:00:00Z");
    ProjectService::set_status(&mut c, &a, "ARCHIVED").unwrap();
    let page = Service::snapshot(&c, LOCAL_USER, &a, None).unwrap();
    assert_eq!(page.project_status, "ARCHIVED");
    assert!(page.open_runs.is_empty());
    assert_eq!(page.history.len(), 1);
    assert_eq!(
        Service::run(&c, LOCAL_USER, &a, &id).unwrap().status,
        "INTERRUPTED"
    );
}
#[test]
fn oversized_legacy_queue_fails_explicitly_instead_of_silently_hiding_requests() {
    let (_d, _db, c, a, _b) = setup();
    for _ in 0..101 {
        insert(&c, &a, "PENDING_APPROVAL", "2026-01-01T00:00:00Z");
    }
    assert!(matches!(
        Service::snapshot(&c, LOCAL_USER, &a, None),
        Err(AppError::InvalidState)
    ));
}
