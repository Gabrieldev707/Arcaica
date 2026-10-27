use arcadia_lib::{db,secrets::SecretRef,services::{google_drive::{DriveMetadata,DriveSnapshot,GoogleDriveClient},DriveSyncService,personal::PersonalService,SearchService}};
use uuid::Uuid;

fn connected_db()->(tempfile::TempDir,rusqlite::Connection,Uuid) {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let id=Uuid::new_v4();
    conn.execute("INSERT INTO connectors(id,key,name,kind,status,secret_ref,created_at,updated_at) VALUES (?1,'google-drive','Google Drive','API','CONNECTED',?2,'2026-10-13','2026-10-13')",rusqlite::params![id.to_string(),SecretRef::connection_oauth(id).as_str()]).unwrap();
    conn.execute("INSERT INTO connection_accounts(connection_id,provider,granted_scopes_json,created_at,updated_at) VALUES (?1,'GOOGLE',?2,'2026-10-13','2026-10-13')",rusqlite::params![id.to_string(),r#"["https://www.googleapis.com/auth/drive.metadata.readonly"]"#]).unwrap();
    (dir,conn,id)
}

#[test]
fn drive_parser_accepts_only_bounded_metadata_and_no_file_content() {
    let page=GoogleDriveClient::parse_page(r#"{"files":[{"id":"file_1","name":"Plan.pdf","mimeType":"application/pdf","size":"512","modifiedTime":"2026-10-13T10:00:00Z","webViewLink":"https://drive.google.com/file/d/file_1/view"}],"nextPageToken":"next"}"#).unwrap();
    assert_eq!(page.files.len(),1);
    assert_eq!(page.files[0].external_id,"file_1");
    assert_eq!(page.files[0].size_bytes,Some(512));
    assert_eq!(page.next_page_token.as_deref(),Some("next"));
    assert!(GoogleDriveClient::parse_page(r#"{"files":[{"id":"../escape","name":"Bad"}]}"#).is_err());
    assert!(GoogleDriveClient::parse_page(r#"{"files":[{"id":"safe","name":"Bad","webViewLink":"javascript:alert(1)"}]}"#).is_err());
    assert!(GoogleDriveClient::parse_page(r#"{"files":[],"incompleteSearch":true}"#).is_err());
}

#[test]
fn drive_snapshot_projects_read_only_reference_and_preserves_identity() {
    let (_dir,mut conn,id)=connected_db();
    let first=DriveMetadata{external_id:"file_1".into(),name:"Plan.pdf".into(),mime_type:Some("application/pdf".into()),size_bytes:Some(512),modified_at:Some("2026-10-13T10:00:00Z".into()),web_view_link:Some("https://drive.google.com/file/d/file_1/view".into())};
    DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![first.clone()]}).unwrap();
    let projected=PersonalService::list_files(&conn,20,0).unwrap();
    assert_eq!(projected.len(),1);
    assert_eq!(projected[0].source,"GOOGLE_DRIVE");
    assert_eq!(projected[0].title,"Plan.pdf");
    let local_id=projected[0].id.clone();
    assert!(SearchService::run(&conn,"Plan.pdf",20).unwrap().iter().any(|hit|hit.id==local_id));
    let updated=DriveMetadata{name:"Plan revised.pdf".into(),..first};
    DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![updated]}).unwrap();
    assert_eq!(PersonalService::list_files(&conn,20,0).unwrap()[0].id,local_id);
    DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![]}).unwrap();
    assert!(PersonalService::list_files(&conn,20,0).unwrap().is_empty());
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}

#[test]
fn drive_scope_and_duplicate_guards_leave_existing_metadata_intact() {
    let (_dir,mut conn,id)=connected_db();
    let file=DriveMetadata{external_id:"file_1".into(),name:"Plan.pdf".into(),mime_type:None,size_bytes:None,modified_at:None,web_view_link:None};
    DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![file.clone()]}).unwrap();
    assert!(DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![file.clone(),file]}).is_err());
    assert_eq!(PersonalService::list_files(&conn,20,0).unwrap().len(),1);
    conn.execute("UPDATE connection_accounts SET granted_scopes_json='[]' WHERE connection_id=?1",[id.to_string()]).unwrap();
    assert!(DriveSyncService::apply(&mut conn,id,DriveSnapshot{files:vec![]}).is_err());
    assert_eq!(PersonalService::list_files(&conn,20,0).unwrap().len(),1);
}
