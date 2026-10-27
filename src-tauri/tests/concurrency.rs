use arcadia_lib::{
    db,
    domain::AppError,
    services::{AgentService, ProjectService},
};
#[test]
fn stale_bay_and_project_edits_conflict_without_overwriting() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    db::seed_accessories(&mut c).unwrap();
    let p = ProjectService::create(&mut c, "Before", &[], None).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", Some(&p.id), None).unwrap();
    AgentService::save_bay(
        &mut c,
        &a.id,
        "New",
        "#112233",
        "#112233",
        "#112233",
        "MATTE",
        "DEFAULT",
        "CANONICAL",
        "NONE",
    )
    .unwrap();
    assert!(matches!(
        AgentService::save_bay_checked(
            &mut c,
            &a.id,
            "Stale",
            "#112233",
            "#112233",
            "#112233",
            "MATTE",
            "DEFAULT",
            "CANONICAL",
            "NONE",
            Some(&a.updated_at)
        ),
        Err(AppError::Conflict)
    ));
    assert_eq!(AgentService::get(&c, &a.id).unwrap().name, "New");
    ProjectService::update(&mut c, &p.id, "Changed", &[], None).unwrap();
    assert!(matches!(
        ProjectService::update_checked(&mut c, &p.id, "Stale", &[], None, Some(&p.updated_at)),
        Err(AppError::Conflict)
    ));
    assert_eq!(ProjectService::get(&c, &p.id).unwrap().name, "Changed");
}

#[test]
fn stale_archive_revision_preserves_agent_and_body() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", None, None).unwrap();
    arcadia_lib::services::EmbodimentService::ensure(&mut c, &a.id).unwrap();
    AgentService::update(&mut c, &a.id, "Changed", "", None, None).unwrap();
    assert!(matches!(
        AgentService::archive_checked(&mut c, &a.id, Some(&a.updated_at)),
        Err(AppError::Conflict)
    ));
    assert_eq!(AgentService::get(&c, &a.id).unwrap().status, "ENABLED");
    assert!(
        arcadia_lib::repositories::embodiment::get(&c, &a.id)
            .unwrap()
            .unwrap()
            .enabled
    );
}
