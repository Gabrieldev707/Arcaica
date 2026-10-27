use arcadia_lib::secrets::{
    SecretRef, SecretStore, SecretStoreError, WindowsCredentialSecretStore,
};
use uuid::Uuid;

#[test]
fn refs_are_scoped_and_canonical() {
    let id = Uuid::new_v4();
    let connection = SecretRef::connection_oauth(id);
    let provider = SecretRef::provider_api_key(id);
    assert_ne!(connection, provider);
    assert_eq!(SecretRef::parse(connection.as_str()).unwrap(), connection);
    assert_eq!(SecretRef::parse(provider.as_str()).unwrap(), provider);
    for invalid in [
        "arcadia/connection/not-a-uuid/oauth",
        "arcadia/connection/abc@def/oauth",
        "arcadia/connection/../oauth",
        "arcadia/provider/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/oauth",
        "arcadia/connection/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/oauth/extra",
    ] {
        assert!(matches!(
            SecretRef::parse(invalid),
            Err(SecretStoreError::InvalidRef)
        ));
    }
}

#[cfg(windows)]
#[test]
fn native_store_roundtrip_restart_and_isolation() {
    let store = WindowsCredentialSecretStore::new();
    let first = SecretRef::connection_oauth(Uuid::new_v4());
    let second = SecretRef::connection_oauth(Uuid::new_v4());
    let provider = SecretRef::provider_api_key(Uuid::new_v4());
    let marker = format!("qa-{}", Uuid::new_v4());
    let updated = format!("updated-{}", Uuid::new_v4());
    let _ = store.delete(&first);
    let _ = store.delete(&second);
    let _ = store.delete(&provider);
    assert!(!store.exists(&first).unwrap());
    assert!(store.get(&first).unwrap().is_none());
    store.put(&first, marker.as_bytes()).unwrap();
    store.put(&second, updated.as_bytes()).unwrap();
    store.put(&provider, marker.as_bytes()).unwrap();
    assert!(store.exists(&first).unwrap());
    assert!(store.get(&first).unwrap().unwrap().as_slice() == marker.as_bytes());
    assert!(store.get(&second).unwrap().unwrap().as_slice() == updated.as_bytes());
    store.put(&first, updated.as_bytes()).unwrap();
    let reopened = WindowsCredentialSecretStore::new();
    assert!(reopened.get(&first).unwrap().unwrap().as_slice() == updated.as_bytes());
    assert!(reopened.exists(&provider).unwrap());
    let child = std::process::Command::new(std::env::current_exe().unwrap())
        .arg("--exact")
        .arg("credential_exists_in_new_process")
        .env("ARCADIA_QA_CREDENTIAL_ID", first.as_str())
        .output()
        .unwrap();
    assert!(child.status.success());
    reopened.delete(&first).unwrap();
    reopened.delete(&second).unwrap();
    reopened.delete(&provider).unwrap();
    assert!(!reopened.exists(&first).unwrap());
    assert!(!reopened.exists(&second).unwrap());
    assert!(!reopened.exists(&provider).unwrap());
}

#[cfg(windows)]
#[test]
fn credential_exists_in_new_process() {
    let Ok(raw) = std::env::var("ARCADIA_QA_CREDENTIAL_ID") else { return; };
    let reference = SecretRef::parse(&raw).unwrap();
    assert!(WindowsCredentialSecretStore::new().exists(&reference).unwrap());
}
