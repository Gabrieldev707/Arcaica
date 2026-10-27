use arcadia_lib::{db,secrets::{SecretRef,SecretStore,SecretStoreError},services::{AgentService,ModelRouter,ModelRouterError,OpenAiProvider}};
use std::{collections::HashMap,sync::Mutex};
use zeroize::Zeroizing;

#[test]
fn provider_catalog_exposes_only_supported_runtime_adapters() {
    let providers=ModelRouter::providers();
    assert_eq!(providers.len(),1);
    assert_eq!(providers[0].key,"OPENAI");
    assert_eq!(providers[0].name,"OpenAI");
}

#[derive(Default)]
struct FakeStore(Mutex<HashMap<String,Vec<u8>>>);
impl SecretStore for FakeStore {
    fn put(&self,reference:&SecretRef,secret:&[u8])->Result<(),SecretStoreError>{ self.0.lock().unwrap().insert(reference.as_str().into(),secret.to_vec()); Ok(()) }
    fn get(&self,reference:&SecretRef)->Result<Option<Zeroizing<Vec<u8>>>,SecretStoreError>{ Ok(self.0.lock().unwrap().get(reference.as_str()).cloned().map(Zeroizing::new)) }
    fn delete(&self,reference:&SecretRef)->Result<(),SecretStoreError>{ self.0.lock().unwrap().remove(reference.as_str()); Ok(()) }
}

#[test]
fn model_config_is_agent_scoped_and_key_is_not_in_database() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("models.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let a=AgentService::create(&mut conn,"Atlas","Assistant",None,None).unwrap();
    let b=AgentService::create(&mut conn,"Beta","Assistant",None,None).unwrap();
    let store=FakeStore::default();
    let config=ModelRouter::configure(&mut conn,&store,&a.id,"OPENAI","gpt-4.1-mini",512,b"qa-key-marker").unwrap();
    assert_eq!(config.agent_id,a.id);
    assert_eq!(ModelRouter::status(&conn,&store,&a.id).unwrap(),"CONFIGURED");
    assert_eq!(ModelRouter::status(&conn,&store,&b.id).unwrap(),"PROVIDER_NOT_CONFIGURED");
    assert!(ModelRouter::configure(&mut conn,&store,&b.id,"OPENAI","",512,b"qa-key-marker").is_err());
    let bytes=std::fs::read(dir.path().join("models.db")).unwrap();
    assert!(!bytes.windows(b"qa-key-marker".len()).any(|w|w==b"qa-key-marker"));
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}

#[test]
fn provider_response_parser_rejects_failed_or_missing_text() {
    let ok=r#"{"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":"Hello"}]}],"usage":{"input_tokens":2,"output_tokens":3}}"#;
    let result=OpenAiProvider::parse_response(ok).unwrap();
    assert_eq!(result.text,"Hello");
    assert_eq!(result.input_tokens,2);
    assert!(matches!(OpenAiProvider::parse_response(r#"{"status":"failed","output":[]}"#),Err(ModelRouterError::InvalidResponse)));
}

#[test]
fn stream_events_are_bounded_and_cancelled_without_synthetic_answer() {
    let delta=r#"{"type":"response.output_text.delta","delta":"Hi"}"#;
    assert_eq!(OpenAiProvider::parse_stream_event(delta).unwrap().as_deref(),Some("Hi"));
    assert!(OpenAiProvider::parse_stream_event(&format!(r#"{{"type":"response.output_text.delta","delta":"{}"}}"#,"x".repeat(70000))).is_err());
    assert!(OpenAiProvider::parse_stream_event(r#"{"type":"response.failed"}"#).is_err());
}
