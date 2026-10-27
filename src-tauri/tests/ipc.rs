use arcadia_lib::{db, ipc::dto};

#[test]
fn ipc_errors_have_safe_message_and_request_id() {
    let error =
        arcadia_lib::ipc::error::AppErrorDto::from(arcadia_lib::domain::AppError::InvalidInput);
    let value = serde_json::to_value(error).unwrap();
    assert_eq!(value["code"], "VALIDATION");
    assert_eq!(value["message"], "Dados inválidos.");
    assert!(uuid::Uuid::parse_str(value["requestId"].as_str().unwrap()).is_ok());
}

#[test]
fn bootstrap_has_real_rooms_and_no_fake_projects_or_agents() {
    let dir = tempfile::tempdir().unwrap();
    let db = db::Db::open(&dir.path().join("arcadia.db")).unwrap();
    let runtime = tokio::runtime::Builder::new_current_thread()
        .build()
        .unwrap();
    let bootstrap = runtime.block_on(db.run(dto::build_bootstrap)).unwrap();
    assert_eq!(bootstrap.rooms.len(), 5);
    assert!(bootstrap.projects.is_empty());
    assert!(bootstrap.agents.is_empty());
    let value = serde_json::to_value(bootstrap).unwrap();
    assert!(value.get("projects").is_some());
    assert!(value.get("rooms").is_some());
}
