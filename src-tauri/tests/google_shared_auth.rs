use arcadia_lib::services::{google_auth::{GoogleTokenClient,GoogleTokenResponse},google_oauth::GoogleProduct};

#[test]
fn shared_google_token_layer_rejects_bad_clients_and_checks_product_scope() {
    assert!(GoogleTokenClient::new("bad-client").is_err());
    assert!(GoogleTokenClient::new("qa-client.apps.googleusercontent.com").is_ok());
    let token:GoogleTokenResponse=serde_json::from_str(r#"{"access_token":"qa-access","refresh_token":"qa-refresh","scope":"https://www.googleapis.com/auth/drive.metadata.readonly","expires_in":3600}"#).unwrap();
    assert!(token.has_scope(GoogleProduct::Drive));
    assert!(!token.has_scope(GoogleProduct::Calendar));
    assert!(!token.has_scope(GoogleProduct::Gmail));
}
