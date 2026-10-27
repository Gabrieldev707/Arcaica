use arcadia_lib::db::{migrate_to, open_connection};

#[test]
fn calendar_connection_migration_preserves_local_data_and_reopens() {
    let dir=tempfile::tempdir().unwrap();
    let path=dir.path().join("arcadia.db");
    let mut conn=open_connection(&path).unwrap();
    migrate_to(&mut conn,6).unwrap();
    conn.execute("INSERT INTO calendar_items(id,title,description,starts_at,ends_at,all_day,created_at,updated_at) VALUES (?1,'Local QA','','2026-10-13T10:00:00Z','2026-10-13T11:00:00Z',0,'t','t')",[uuid::Uuid::new_v4().to_string()]).unwrap();
    migrate_to(&mut conn,7).unwrap();
    assert_eq!(conn.query_row("SELECT count(*) FROM calendar_items WHERE title='Local QA'",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    for table in ["connection_accounts","calendar_sync_cursors","external_calendar_events"] {
        assert_eq!(conn.query_row("SELECT count(*) FROM sqlite_master WHERE name=?1",[table],|r|r.get::<_,i64>(0)).unwrap(),1);
    }
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
    drop(conn);
    let mut reopened=open_connection(&path).unwrap();
    migrate_to(&mut reopened,7).unwrap();
    assert_eq!(reopened.query_row("SELECT count(*) FROM calendar_items WHERE title='Local QA'",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    reopened.execute("UPDATE _schema_migrations SET checksum='wrong' WHERE version=7",[]).unwrap();
    assert!(migrate_to(&mut reopened,7).is_err());
}
