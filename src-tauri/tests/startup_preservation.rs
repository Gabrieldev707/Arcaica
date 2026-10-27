use arcadia_lib::db;
#[test]
fn corrupt_database_fails_closed_without_replacing_original_bytes() {
    let d = tempfile::tempdir().unwrap();
    let p = d.path().join("arcadia.db");
    let original = b"QA non SQLite bytes - must remain unchanged";
    std::fs::write(&p, original).unwrap();
    assert!(db::Db::open(&p).is_err());
    assert_eq!(std::fs::read(&p).unwrap(), original);
}
#[test]
fn connection_reenables_foreign_keys_after_prior_connection_disabled_them() {
    let d = tempfile::tempdir().unwrap();
    let p = d.path().join("arcadia.db");
    let mut c = db::open_connection(&p).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    c.pragma_update(None, "foreign_keys", "OFF").unwrap();
    drop(c);
    let c = db::open_connection(&p).unwrap();
    assert_eq!(
        c.pragma_query_value(None, "foreign_keys", |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
    assert!(c.execute("INSERT INTO project_rooms(project_id,room_id,created_at) VALUES ('orphan','orphan','QA')",[]).is_err());
}
