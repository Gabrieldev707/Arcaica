use arcadia_lib::{
    db::{self, Db},
    domain::{
        access::{COMPANION, LOCAL_USER},
        project_memory::ConnectProjectInput,
        workspace::KnowledgeQuery,
        AppError,
    },
    repositories::{access, monitoring, workspace},
    services::{
        access::AccessService, knowledge_search::KnowledgeSearch, monitoring::MonitoringService,
        project_memory::ProjectMemoryService as Memory, ProjectService,
    },
};
fn setup() -> (
    tempfile::TempDir,
    Db,
    rusqlite::Connection,
    String,
    String,
    String,
) {
    let dir = tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
    let path = dir.path().join("repo");
    std::fs::create_dir(&path).unwrap();
    std::fs::write(path.join("note.txt"), "sharedunlinkprobe").unwrap();
    let db = Db::open(&dir.path().join("qa.db")).unwrap();
    let mut c = db::open_connection(&dir.path().join("qa.db")).unwrap();
    let a = Memory::connect(
        &mut c,
        LOCAL_USER,
        &ConnectProjectInput {
            selected_path: path.to_string_lossy().into(),
            project_id: None,
            project_name: Some("A".into()),
        },
    )
    .unwrap();
    let b = ProjectService::create(&mut c, "B", &[], None).unwrap();
    Memory::connect(
        &mut c,
        LOCAL_USER,
        &ConnectProjectInput {
            selected_path: path.to_string_lossy().into(),
            project_id: Some(b.id.clone()),
            project_name: None,
        },
    )
    .unwrap();
    (
        dir,
        db,
        c,
        a.project.id,
        b.id,
        a.sources[0].source.id.clone(),
    )
}
fn unlink(c: &mut rusqlite::Connection, p: &str, s: &str) {
    let source = workspace::get(c, s).unwrap().unwrap();
    Memory::detach(
        c,
        LOCAL_USER,
        p,
        s,
        &source.updated_at,
        source.policy_revision,
    )
    .unwrap();
}
fn query(project: Option<&str>) -> KnowledgeQuery {
    KnowledgeQuery {
        text: "sharedunlinkprobe".into(),
        source_ids: vec![],
        project_ids: project.map(|p| vec![p.into()]).unwrap_or_default(),
        limit: 10,
    }
}
#[test]
fn detach_is_scoped_and_preserves_shared_index_tokens_and_monitor() {
    let (_d, db, mut c, a, b, s) = setup();
    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap();
    rt.block_on(MonitoringService::scan(db, s.clone())).unwrap();
    let hit_a = KnowledgeSearch::search(&c, LOCAL_USER, &query(Some(&a)))
        .unwrap()
        .remove(0);
    let hit_b = KnowledgeSearch::search(&c, LOCAL_USER, &query(Some(&b)))
        .unwrap()
        .remove(0);
    let op_a = AccessService::begin(
        &mut c,
        LOCAL_USER,
        &s,
        Some(&a),
        "workspace.read",
        "fixture",
        "a",
    )
    .unwrap();
    let op_b = AccessService::begin(
        &mut c,
        LOCAL_USER,
        &s,
        Some(&b),
        "workspace.read",
        "fixture",
        "b",
    )
    .unwrap();
    let before = workspace::get(&c, &s).unwrap().unwrap();
    let monitor = monitoring::get(&c, &s).unwrap().unwrap();
    unlink(&mut c, &a, &s);
    assert!(Memory::status(&c, LOCAL_USER, &a)
        .unwrap()
        .sources
        .is_empty());
    assert_eq!(Memory::status(&c, LOCAL_USER, &b).unwrap().sources.len(), 1);
    let after = workspace::get(&c, &s).unwrap().unwrap();
    assert_eq!(after.project_ids, vec![b.clone()]);
    assert_eq!(after.status, before.status);
    assert_eq!(after.policy_revision, before.policy_revision);
    assert_eq!(
        monitoring::get(&c, &s).unwrap().unwrap().revision,
        monitor.revision
    );
    assert!(KnowledgeSearch::search(&c, LOCAL_USER, &query(Some(&a)))
        .unwrap()
        .is_empty());
    assert!(KnowledgeSearch::validate(&c, LOCAL_USER, &hit_a.source, true).is_err());
    assert!(KnowledgeSearch::validate(&c, LOCAL_USER, &hit_b.source, true).is_ok());
    assert_eq!(
        access::operation(&c, &op_a.id).unwrap().unwrap().status,
        "CANCELLED"
    );
    assert!(AccessService::check_operation(
        &c,
        &op_a.id,
        &op_a.context_hash,
        LOCAL_USER,
        &s,
        "fixture"
    )
    .is_err());
    assert!(AccessService::check_operation(
        &c,
        &op_b.id,
        &op_b.context_hash,
        LOCAL_USER,
        &s,
        "fixture"
    )
    .is_ok());
}
#[test]
fn scoped_grants_do_not_resurrect_after_reconnect_and_last_detach_keeps_global_consent() {
    let (d, db, mut c, a, b, s) = setup();
    AccessService::set_grant(
        &mut c,
        LOCAL_USER,
        COMPANION,
        &s,
        Some(&a),
        "workspace.read",
        "ALLOW",
    )
    .unwrap();
    AccessService::set_grant(
        &mut c,
        LOCAL_USER,
        COMPANION,
        &s,
        Some(&b),
        "workspace.read",
        "ALLOW",
    )
    .unwrap();
    unlink(&mut c, &a, &s);
    assert!(access::grants(&c, COMPANION, &s, Some(&a))
        .unwrap()
        .is_empty());
    assert!(AccessService::require(&c, COMPANION, "workspace.read", &s, Some(&b)).is_ok());
    Memory::connect(
        &mut c,
        LOCAL_USER,
        &ConnectProjectInput {
            selected_path: d.path().join("repo").to_string_lossy().into(),
            project_id: Some(a.clone()),
            project_name: None,
        },
    )
    .unwrap();
    assert!(AccessService::require(&c, COMPANION, "workspace.read", &s, Some(&a)).is_err());
    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap();
    rt.block_on(MonitoringService::scan(db, s.clone())).unwrap();
    unlink(&mut c, &a, &s);
    unlink(&mut c, &b, &s);
    assert_eq!(workspace::get(&c, &s).unwrap().unwrap().status, "ENABLED");
    assert_eq!(
        KnowledgeSearch::search(&c, LOCAL_USER, &query(None))
            .unwrap()
            .len(),
        1
    );
    assert!(KnowledgeSearch::search(&c, COMPANION, &query(None))
        .unwrap()
        .is_empty());
}
#[test]
fn stale_or_foreign_request_has_no_effect_and_history_failure_rolls_back() {
    let (_d, _db, mut c, a, b, s) = setup();
    let source = workspace::get(&c, &s).unwrap().unwrap();
    assert!(matches!(
        Memory::detach(
            &mut c,
            COMPANION,
            &a,
            &s,
            &source.updated_at,
            source.policy_revision
        ),
        Err(AppError::PermissionDenied)
    ));
    assert!(Memory::detach(
        &mut c,
        LOCAL_USER,
        &a,
        &s,
        "2020-01-01T00:00:00Z",
        source.policy_revision
    )
    .is_err());
    c.execute_batch("CREATE TRIGGER fail_detach BEFORE INSERT ON events WHEN NEW.type='PROJECT_SOURCE_DETACHED' BEGIN SELECT RAISE(ABORT,'fixture'); END").unwrap();
    assert!(Memory::detach(
        &mut c,
        LOCAL_USER,
        &a,
        &s,
        &source.updated_at,
        source.policy_revision
    )
    .is_err());
    assert!(AccessService::require(&c, LOCAL_USER, "workspace.read", &s, Some(&a)).is_ok());
    assert_eq!(
        workspace::get(&c, &s).unwrap().unwrap().project_ids.len(),
        2
    );
    c.execute_batch("DROP TRIGGER fail_detach").unwrap();
    unlink(&mut c, &a, &s);
    assert!(Memory::detach(
        &mut c,
        LOCAL_USER,
        &a,
        &s,
        &source.updated_at,
        source.policy_revision
    )
    .is_err());
    assert!(AccessService::require(&c, LOCAL_USER, "workspace.read", &s, Some(&b)).is_ok());
}
#[test]
fn discovery_association_is_reset_and_detach_survives_reopen() {
    let (d, db, mut c, a, b, s) = setup();
    let now = chrono::Utc::now().to_rfc3339();
    monitoring::observe(&c, &s, "repo", "Repo", "fixture", ".git", "scan", &now).unwrap();
    let candidate = monitoring::candidates(&c, &s).unwrap().remove(0);
    monitoring::associate(&c, &candidate.id, &a, &s, &now).unwrap();
    unlink(&mut c, &a, &s);
    let candidate = monitoring::candidate_by_id(&c, &candidate.id)
        .unwrap()
        .unwrap();
    assert_eq!(candidate.state, "DETECTED");
    assert!(candidate.project_id.is_none());
    assert!(candidate.source_id.is_none());
    drop(c);
    drop(db);
    let _db = Db::open(&d.path().join("qa.db")).unwrap();
    let c = db::open_connection(&d.path().join("qa.db")).unwrap();
    assert_eq!(
        workspace::get(&c, &s).unwrap().unwrap().project_ids,
        vec![b]
    );
    assert!(AccessService::require(&c, LOCAL_USER, "workspace.read", &s, Some(&a)).is_err());
}

#[test]
fn pending_approvals_are_cancelled_only_in_the_detached_project() {
    let (_d, _db, mut c, a, b, s) = setup();
    for p in [&a, &b] {
        AccessService::set_grant(&mut c, LOCAL_USER, COMPANION, &s, Some(p), "workspace.read", "ASK").unwrap();
    }
    let aa = AccessService::begin(&mut c, COMPANION, &s, Some(&a), "workspace.read", "fixture", "ask-a").unwrap();
    let bb = AccessService::begin(&mut c, COMPANION, &s, Some(&b), "workspace.read", "fixture", "ask-b").unwrap();
    assert_eq!(aa.status, "WAITING_PERMISSION");
    assert_eq!(bb.status, "WAITING_PERMISSION");
    unlink(&mut c, &a, &s);
    let state = |id: &str| c.query_row("SELECT status FROM subject_approvals WHERE operation_id=?1", [id], |r| r.get::<_,String>(0)).unwrap();
    assert_eq!(state(&aa.id), "CANCELLED");
    assert_eq!(state(&bb.id), "PENDING");
    assert!(AccessService::resolve(&mut c, LOCAL_USER, &aa.id, &aa.context_hash, true).is_err());
    AccessService::resolve(&mut c, LOCAL_USER, &bb.id, &bb.context_hash, true).unwrap();
}
