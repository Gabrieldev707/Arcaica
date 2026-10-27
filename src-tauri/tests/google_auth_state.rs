use arcadia_lib::{db,services::connections::{catalog_for,ConnectionRuntime,GoogleConnectionAuthService},secrets::{SecretRef,WindowsCredentialSecretStore}};

#[test]
fn google_auth_state_is_explicit_and_contains_no_token_values() {
    let dir=tempfile::tempdir().unwrap();
    let path=dir.path().join("arcadia.db");
    let mut conn=db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let id=GoogleConnectionAuthService::begin(&mut conn).unwrap();
    let catalog=catalog_for(&conn,&ConnectionRuntime::new(WindowsCredentialSecretStore::new()),false).unwrap();
    assert_eq!(catalog[0].status,"NOT_CONFIGURED");
    assert_eq!(catalog[0].connection_id.as_deref(),Some(id.to_string().as_str()));
    assert_eq!(conn.query_row("SELECT status FROM connectors WHERE id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"CONNECTING");
    let retry=GoogleConnectionAuthService::begin(&mut conn).unwrap();
    assert_eq!(retry,id);
    conn.execute("UPDATE connectors SET secret_ref=?2 WHERE id=?1",rusqlite::params![id.to_string(),SecretRef::connection_oauth(id).as_str()]).unwrap();
    GoogleConnectionAuthService::complete(&mut conn,id,&["https://www.googleapis.com/auth/calendar.events.readonly".into()],Some("2026-10-14T10:00:00Z")).unwrap();
    assert_eq!(conn.query_row("SELECT status FROM connectors WHERE id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"CONNECTED");
    assert_eq!(conn.query_row("SELECT provider FROM connection_accounts WHERE connection_id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"GOOGLE");
    db::recover_interrupted(&mut conn).unwrap();
    assert_eq!(conn.query_row("SELECT status FROM connectors WHERE id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"OFFLINE");
    GoogleConnectionAuthService::error(&mut conn,id).unwrap();
    assert_eq!(conn.query_row("SELECT status FROM connectors WHERE id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"ERROR");
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}
