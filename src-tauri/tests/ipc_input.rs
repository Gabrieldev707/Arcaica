use arcadia_lib::ipc::input::{field, validate_args};
#[test]
fn malformed_shape_unknown_field_and_oversize_are_safe_validation_errors() {
    for value in [
        serde_json::json!(null),
        serde_json::json!({"secret":"ignored"}),
        serde_json::json!({"input":"x".repeat(65537)}),
    ] {
        let e = validate_args(&value, &["input"]).unwrap_err();
        assert_eq!(e.code, "VALIDATION");
        assert!(uuid::Uuid::parse_str(&e.request_id).is_ok());
        assert!(!e.message.contains("secret"));
    }
    assert!(field::<String>(&serde_json::json!({"agentId":2}), "agentId").is_err());
    assert!(field::<String>(&serde_json::json!({}), "agentId").is_err());
}
