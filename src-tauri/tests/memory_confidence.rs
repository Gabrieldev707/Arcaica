use arcadia_lib::{
    db,
    services::{AgentService, MemoryService},
};
#[test]
fn confidence_is_finite_bounded_persistent_and_preserved_by_archive() {
    let d = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&d.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", None, None).unwrap();
    for confidence in [f64::NAN, f64::INFINITY, -0.1, 1.1] {
        assert!(MemoryService::create_with_confidence(
            &mut c,
            None,
            Some(&a.id),
            "NOTE",
            "Rejected",
            "USER",
            None,
            Some(confidence)
        )
        .is_err());
    }
    assert!(MemoryService::list(&c, None, Some(&a.id), false, 100, 0)
        .unwrap()
        .is_empty());
    let m = MemoryService::create_with_confidence(
        &mut c,
        None,
        Some(&a.id),
        "NOTE",
        "Evidence",
        "USER",
        None,
        Some(0.75),
    )
    .unwrap();
    assert_eq!(m.confidence, Some(0.75));
    MemoryService::archive(&mut c, &m.id).unwrap();
    assert_eq!(
        MemoryService::list(&c, None, Some(&a.id), true, 100, 0).unwrap()[0].confidence,
        Some(0.75)
    );
}
