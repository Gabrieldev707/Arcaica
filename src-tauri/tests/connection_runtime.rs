use arcadia_lib::{
    db,
    secrets::{SecretRef, SecretStore, SecretStoreError},
    services::connections::ConnectionRuntime,
};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
};
use uuid::Uuid;
use zeroize::Zeroizing;

#[derive(Default)]
struct FakeStore(Arc<Mutex<HashMap<SecretRef, Vec<u8>>>>);
impl Clone for FakeStore {
    fn clone(&self) -> Self {
        Self(self.0.clone())
    }
}
impl SecretStore for FakeStore {
    fn put(&self, reference: &SecretRef, secret: &[u8]) -> Result<(), SecretStoreError> {
        self.0
            .lock()
            .unwrap()
            .insert(reference.clone(), secret.to_vec());
        Ok(())
    }
    fn get(&self, reference: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError> {
        Ok(self
            .0
            .lock()
            .unwrap()
            .get(reference)
            .cloned()
            .map(Zeroizing::new))
    }
    fn delete(&self, reference: &SecretRef) -> Result<(), SecretStoreError> {
        self.0.lock().unwrap().remove(reference);
        Ok(())
    }
}

#[test]
fn connection_credential_is_owner_bound_and_disconnect_removes_it() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("arcadia.db");
    let mut conn = db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    let store = FakeStore::default();
    let runtime = ConnectionRuntime::new(store.clone());
    let first = Uuid::new_v4();
    let second = Uuid::new_v4();
    let marker = format!("synthetic-{}", Uuid::new_v4());
    runtime
        .stage_oauth(&mut conn, first, "google-calendar", marker.as_bytes())
        .unwrap();
    runtime
        .stage_oauth(&mut conn, second, "google-drive", b"other-synthetic")
        .unwrap();
    assert_eq!(
        runtime.credential_status(&conn, first).unwrap(),
        "NOT_CONNECTED"
    );
    assert!(runtime.credential_status(&conn, Uuid::new_v4()).is_err());
    let db_bytes = std::fs::read(&path).unwrap();
    assert!(!db_bytes
        .windows(marker.len())
        .any(|slice| slice == marker.as_bytes()));
    let first_ref = SecretRef::connection_oauth(first);
    let second_ref = SecretRef::connection_oauth(second);
    assert!(store.exists(&first_ref).unwrap());
    assert!(store.exists(&second_ref).unwrap());
    conn.execute(
        "UPDATE connectors SET secret_ref=?1 WHERE id=?2",
        rusqlite::params![first_ref.as_str(), second.to_string()],
    )
    .unwrap();
    assert_eq!(
        runtime.credential_status(&conn, second).unwrap(),
        "AUTH_REQUIRED"
    );
    runtime.disconnect(&mut conn, first).unwrap();
    assert!(!store.exists(&first_ref).unwrap());
    assert_eq!(
        runtime.credential_status(&conn, first).unwrap(),
        "AUTH_REQUIRED"
    );
}

#[test]
fn failure_to_store_secret_leaves_connection_unconfigured() {
    struct Unavailable;
    impl SecretStore for Unavailable {
        fn put(&self, _: &SecretRef, _: &[u8]) -> Result<(), SecretStoreError> {
            Err(SecretStoreError::Unavailable)
        }
        fn get(&self, _: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError> {
            Err(SecretStoreError::Unavailable)
        }
        fn delete(&self, _: &SecretRef) -> Result<(), SecretStoreError> {
            Err(SecretStoreError::Unavailable)
        }
    }
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    let runtime = ConnectionRuntime::new(Unavailable);
    let id = Uuid::new_v4();
    assert_eq!(
        runtime
            .stage_oauth(&mut conn, id, "google-calendar", b"synthetic")
            .unwrap_err()
            .code(),
        "SECRET_STORE_UNAVAILABLE"
    );
    assert!(runtime.credential_status(&conn, id).is_err());
    assert_eq!(
        runtime
            .stage_oauth(&mut conn, id, "unknown", b"synthetic")
            .unwrap_err()
            .code(),
        "VALIDATION"
    );
}

#[test]
fn disconnect_hides_synced_events_and_resets_the_sync_cursor() {
    use arcadia_lib::services::{CalendarSyncService,google_calendar::{CalendarChange,CalendarSyncBatch}};
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let store=FakeStore::default();
    let runtime=ConnectionRuntime::new(store.clone());
    let id=Uuid::new_v4();
    runtime.stage_oauth(&mut conn,id,"google-calendar",b"synthetic").unwrap();
    conn.execute("UPDATE connectors SET status='CONNECTED' WHERE id=?1",[id.to_string()]).unwrap();
    CalendarSyncService::apply(&mut conn,id,None,true,CalendarSyncBatch{
        next_sync_token:"cursor-1".into(),
        changes:vec![CalendarChange::Upsert{
            external_id:"event-1".into(),etag:None,title:"Private event".into(),
            starts_at:"2026-10-13T10:00:00Z".into(),ends_at:"2026-10-13T11:00:00Z".into(),all_day:false,
        }],
    }).unwrap();
    runtime.disconnect(&mut conn,id).unwrap();
    let visible:i64=conn.query_row("SELECT count(*) FROM external_calendar_events WHERE connection_id=?1 AND status='CONFIRMED'",[id.to_string()],|row|row.get(0)).unwrap();
    let cursors:i64=conn.query_row("SELECT count(*) FROM calendar_sync_cursors WHERE connection_id=?1",[id.to_string()],|row|row.get(0)).unwrap();
    assert_eq!((visible,cursors),(0,0));
    assert!(!store.exists(&SecretRef::connection_oauth(id)).unwrap());
}

#[test]
fn failed_disconnect_restores_the_secret_and_keeps_metadata() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let store=FakeStore::default();
    let runtime=ConnectionRuntime::new(store.clone());
    let id=Uuid::new_v4();
    let reference=SecretRef::connection_oauth(id);
    runtime.stage_oauth(&mut conn,id,"google-calendar",b"synthetic").unwrap();
    conn.execute_batch("CREATE TRIGGER reject_disconnect BEFORE UPDATE OF secret_ref ON connectors WHEN NEW.secret_ref IS NULL BEGIN SELECT RAISE(ABORT,'qa rollback'); END;").unwrap();
    assert!(runtime.disconnect(&mut conn,id).is_err());
    assert_eq!(store.get(&reference).unwrap().unwrap().as_slice(),b"synthetic");
    assert_eq!(runtime.credential_status(&conn,id).unwrap(),"NOT_CONNECTED");
}

#[cfg(windows)]
#[test]
fn native_connection_secret_survives_db_reopen_then_disconnects_without_db_leak() {
    use arcadia_lib::secrets::WindowsCredentialSecretStore;
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("arcadia.db");
    let id = Uuid::new_v4();
    let reference = SecretRef::connection_oauth(id);
    let marker = format!("qa-native-{}", Uuid::new_v4());
    let runtime = ConnectionRuntime::new(WindowsCredentialSecretStore::new());
    let mut conn = db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    runtime
        .stage_oauth(&mut conn, id, "google-calendar", marker.as_bytes())
        .unwrap();
    drop(conn);
    let mut reopened = db::open_connection(&path).unwrap();
    db::migrate_to(&mut reopened, db::LATEST_VERSION).unwrap();
    let restarted = ConnectionRuntime::new(WindowsCredentialSecretStore::new());
    assert_eq!(
        restarted.credential_status(&reopened, id).unwrap(),
        "NOT_CONNECTED"
    );
    assert!(
        WindowsCredentialSecretStore::new()
            .get(&reference)
            .unwrap()
            .unwrap()
            .as_slice()
            == marker.as_bytes()
    );
    for extension in ["db", "db-wal", "db-shm"] {
        let scan = dir.path().join(format!("arcadia.{extension}"));
        if scan.exists() {
            let bytes = std::fs::read(scan).unwrap();
            assert!(!bytes
                .windows(marker.len())
                .any(|slice| slice == marker.as_bytes()));
        }
    }
    let workspace = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();
    for relative in ["dist", "review/connections-agent-intelligence-v1"] {
        let root = workspace.join(relative);
        if root.exists() { assert_marker_absent(&root, marker.as_bytes()); }
    }
    restarted.disconnect(&mut reopened, id).unwrap();
    assert!(!WindowsCredentialSecretStore::new()
        .exists(&reference)
        .unwrap());
    assert_eq!(
        restarted.credential_status(&reopened, id).unwrap(),
        "AUTH_REQUIRED"
    );
}

#[cfg(windows)]
fn assert_marker_absent(path: &std::path::Path, marker: &[u8]) {
    for entry in std::fs::read_dir(path).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() { assert_marker_absent(&path, marker); }
        else if path.is_file() {
            let bytes = std::fs::read(&path).unwrap();
            assert!(!bytes.windows(marker.len()).any(|slice| slice == marker));
        }
    }
}

#[test]
fn disconnect_and_reconnect_invalidate_pending_oauth_results(){
 use arcadia_lib::{repositories::connection,services::connections::GoogleConnectionAuthService as Auth};
 let dir=tempfile::tempdir().unwrap();let mut c=db::open_connection(&dir.path().join("lease.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 let store=FakeStore::default();let runtime=ConnectionRuntime::new(store.clone());
 let id=Auth::begin(&mut c).unwrap();runtime.stage_oauth(&mut c,id,"google-calendar",b"synthetic-refresh").unwrap();
 Auth::complete(&mut c,id,&["https://www.googleapis.com/auth/calendar.events.readonly".into()],Some("2000-01-01T00:00:00Z")).unwrap();
 let lease=connection::get(&c,&id.to_string()).unwrap().unwrap().updated_at;
 assert!(Auth::require_current(&c,id,&lease).is_ok());runtime.disconnect(&mut c,id).unwrap();
 assert!(Auth::require_current(&c,id,&lease).is_err());assert!(Auth::error_if_current(&mut c,id,&lease).is_err());assert!(Auth::degraded_if_current(&mut c,id,&lease).is_err());
 assert_eq!(connection::get(&c,&id.to_string()).unwrap().unwrap().status,"DISCONNECTED");assert!(!store.exists(&SecretRef::connection_oauth(id)).unwrap());
 assert_eq!(Auth::begin(&mut c).unwrap(),id);assert!(Auth::require_current(&c,id,&lease).is_err());
 assert_eq!(connection::get(&c,&id.to_string()).unwrap().unwrap().status,"CONNECTING");
}
