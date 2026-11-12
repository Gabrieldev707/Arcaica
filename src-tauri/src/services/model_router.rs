use crate::{repositories::{agent,history,model_config::{self,ModelConfig},project},secrets::{SecretRef,SecretStore,SecretStoreError}};
use reqwest::{blocking::Client,StatusCode};
use rusqlite::{Connection,TransactionBehavior};
use serde::{Deserialize,Serialize};
use std::{io::{BufRead,BufReader,Read},sync::atomic::{AtomicBool,Ordering},time::Duration};
use uuid::Uuid;
use zeroize::Zeroizing;

const RESPONSES_ENDPOINT:&str="https://api.openai.com/v1/responses";
const MAX_RESPONSE_BYTES:u64=1_048_576;
const MAX_STREAM_BYTES:u64=2_097_152;

#[derive(Debug,Clone,Copy,PartialEq,Eq)]
pub enum ModelRouterError {
    InvalidInput,NotFound,InvalidState,ProviderNotConfigured,SecretStoreUnavailable,Cancelled,
    Timeout,RateLimited,ProviderUnavailable,InvalidModel,InvalidResponse,Storage,
    InvalidToolCall,UnknownTool,ToolLimit,ContextLimit,
}
impl ModelRouterError {
    pub fn code(self)->&'static str { match self {
        Self::InvalidInput=>"VALIDATION",Self::NotFound=>"NOT_FOUND",Self::InvalidState=>"INVALID_STATE",
        Self::ProviderNotConfigured=>"PROVIDER_NOT_CONFIGURED",Self::SecretStoreUnavailable=>"SECRET_STORE_UNAVAILABLE",
        Self::Cancelled=>"CANCELLED",
        Self::Timeout=>"PROVIDER_TIMEOUT",Self::RateLimited=>"PROVIDER_RATE_LIMITED",Self::ProviderUnavailable=>"PROVIDER_UNAVAILABLE",
        Self::InvalidModel=>"MODEL_NOT_FOUND",Self::InvalidResponse=>"PROVIDER_INVALID_RESPONSE",Self::Storage=>"DATABASE",
        Self::InvalidToolCall=>"TOOL_INVALID_CALL",Self::UnknownTool=>"TOOL_NOT_FOUND",Self::ToolLimit=>"TOOL_LIMIT",Self::ContextLimit=>"CONTEXT_LIMIT",
    }}
}
impl From<rusqlite::Error> for ModelRouterError { fn from(_:rusqlite::Error)->Self { Self::Storage } }
impl From<SecretStoreError> for ModelRouterError { fn from(_:SecretStoreError)->Self { Self::SecretStoreUnavailable } }

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ModelOutput { pub text:String,pub input_tokens:i64,pub output_tokens:i64 }

pub trait ProviderAdapter:Send+Sync {
    fn key(&self)->&'static str;
    fn generate(&self,model:&str,max_output_tokens:i64,input:&str,api_key:&[u8])->Result<ModelOutput,ModelRouterError>;
    fn stream(&self,model:&str,max_output_tokens:i64,input:&str,api_key:&[u8],cancel:&AtomicBool,on_delta:&mut dyn FnMut(&str))->Result<ModelOutput,ModelRouterError>;
}

pub struct OpenAiProvider { http:Client }
impl OpenAiProvider {
    pub fn new()->Result<Self,ModelRouterError> {
        let http={crate::infrastructure::http::init_tls();Client::builder()}.timeout(Duration::from_secs(60)).redirect(reqwest::redirect::Policy::none())
            .user_agent("ArcadiaDesktop/0.1").build().map_err(|_|ModelRouterError::ProviderUnavailable)?;
        Ok(Self{http})
    }
    pub fn parse_response(json:&str)->Result<ModelOutput,ModelRouterError> {
        if json.len() as u64>MAX_RESPONSE_BYTES { return Err(ModelRouterError::InvalidResponse); }
        #[derive(Deserialize)] struct Usage { input_tokens:i64,output_tokens:i64 }
        #[derive(Deserialize)] struct Part { #[serde(rename="type")] kind:String,text:Option<String> }
        #[derive(Deserialize)] struct Item { #[serde(rename="type")] kind:String,content:Option<Vec<Part>> }
        #[derive(Deserialize)] struct Response { status:String,output:Vec<Item>,usage:Option<Usage> }
        let value:Response=serde_json::from_str(json).map_err(|_|ModelRouterError::InvalidResponse)?;
        if value.status!="completed" { return Err(ModelRouterError::InvalidResponse); }
        let text=value.output.into_iter().filter(|item|item.kind=="message")
            .flat_map(|item|item.content.unwrap_or_default())
            .filter(|part|part.kind=="output_text")
            .filter_map(|part|part.text).collect::<String>();
        let usage=value.usage.ok_or(ModelRouterError::InvalidResponse)?;
        if text.is_empty()||text.len()>65536||usage.input_tokens<0||usage.output_tokens<0 { return Err(ModelRouterError::InvalidResponse); }
        Ok(ModelOutput{text,input_tokens:usage.input_tokens,output_tokens:usage.output_tokens})
    }
    pub fn parse_stream_event(json:&str)->Result<Option<String>,ModelRouterError> {
        if json.len()>65536 { return Err(ModelRouterError::InvalidResponse); }
        let value:serde_json::Value=serde_json::from_str(json).map_err(|_|ModelRouterError::InvalidResponse)?;
        match value.get("type").and_then(|v|v.as_str()) {
            Some("response.output_text.delta")=>{
                let delta=value.get("delta").and_then(|v|v.as_str()).ok_or(ModelRouterError::InvalidResponse)?;
                if delta.len()>16384 { return Err(ModelRouterError::InvalidResponse); }
                Ok(Some(delta.to_string()))
            }
            Some("response.failed")|Some("error")=>Err(ModelRouterError::ProviderUnavailable),
            Some(_)=>Ok(None),
            None=>Err(ModelRouterError::InvalidResponse),
        }
    }
}
impl ProviderAdapter for OpenAiProvider {
    fn key(&self)->&'static str { "OPENAI" }
    fn generate(&self,model:&str,max_output_tokens:i64,input:&str,api_key:&[u8])->Result<ModelOutput,ModelRouterError> {
        let key=std::str::from_utf8(api_key).map_err(|_|ModelRouterError::ProviderNotConfigured)?;
        let payload=serde_json::json!({"model":model,"input":input,"max_output_tokens":max_output_tokens,"store":false,"tools":[]});
        let mut response=self.http.post(RESPONSES_ENDPOINT).bearer_auth(key).json(&payload).send().map_err(|e|if e.is_timeout(){ModelRouterError::Timeout}else{ModelRouterError::ProviderUnavailable})?;
        match response.status() {
            StatusCode::OK=>{},
            StatusCode::BAD_REQUEST|StatusCode::NOT_FOUND=>return Err(ModelRouterError::InvalidModel),
            StatusCode::UNAUTHORIZED|StatusCode::FORBIDDEN=>return Err(ModelRouterError::ProviderNotConfigured),
            StatusCode::TOO_MANY_REQUESTS=>return Err(ModelRouterError::RateLimited),
            status if status.is_server_error()=>return Err(ModelRouterError::ProviderUnavailable),
            _=>return Err(ModelRouterError::InvalidResponse),
        }
        let mut body=Vec::new();
        response.by_ref().take(MAX_RESPONSE_BYTES+1).read_to_end(&mut body).map_err(|_|ModelRouterError::ProviderUnavailable)?;
        if body.len() as u64>MAX_RESPONSE_BYTES { return Err(ModelRouterError::InvalidResponse); }
        let json=std::str::from_utf8(&body).map_err(|_|ModelRouterError::InvalidResponse)?;
        Self::parse_response(json)
    }
    fn stream(&self,model:&str,max_output_tokens:i64,input:&str,api_key:&[u8],cancel:&AtomicBool,on_delta:&mut dyn FnMut(&str))->Result<ModelOutput,ModelRouterError> {
        if cancel.load(Ordering::Acquire) { return Err(ModelRouterError::Cancelled); }
        let key=std::str::from_utf8(api_key).map_err(|_|ModelRouterError::ProviderNotConfigured)?;
        let payload=serde_json::json!({"model":model,"input":input,"max_output_tokens":max_output_tokens,"store":false,"tools":[],"stream":true});
        let response=self.http.post(RESPONSES_ENDPOINT).bearer_auth(key).json(&payload).send().map_err(|e|if e.is_timeout(){ModelRouterError::Timeout}else{ModelRouterError::ProviderUnavailable})?;
        match response.status() {
            StatusCode::OK=>{},
            StatusCode::BAD_REQUEST|StatusCode::NOT_FOUND=>return Err(ModelRouterError::InvalidModel),
            StatusCode::UNAUTHORIZED|StatusCode::FORBIDDEN=>return Err(ModelRouterError::ProviderNotConfigured),
            StatusCode::TOO_MANY_REQUESTS=>return Err(ModelRouterError::RateLimited),
            status if status.is_server_error()=>return Err(ModelRouterError::ProviderUnavailable),
            _=>return Err(ModelRouterError::InvalidResponse),
        }
        let reader=BufReader::new(response.take(MAX_STREAM_BYTES+1));
        let mut final_output=None;
        let mut total=0usize;
        for line in reader.lines() {
            if cancel.load(Ordering::Acquire) { return Err(ModelRouterError::Cancelled); }
            let line=line.map_err(|_|ModelRouterError::ProviderUnavailable)?;
            total=total.saturating_add(line.len());
            if total>MAX_STREAM_BYTES as usize { return Err(ModelRouterError::InvalidResponse); }
            let Some(data)=line.strip_prefix("data: ") else { continue; };
            if data=="[DONE]" { break; }
            let value:serde_json::Value=serde_json::from_str(data).map_err(|_|ModelRouterError::InvalidResponse)?;
            if value.get("type").and_then(|v|v.as_str())==Some("response.completed") {
                let response=value.get("response").ok_or(ModelRouterError::InvalidResponse)?;
                final_output=Some(Self::parse_response(&response.to_string())?);
                continue;
            }
            if let Some(delta)=Self::parse_stream_event(data)? { on_delta(&delta); }
        }
        if cancel.load(Ordering::Acquire) { return Err(ModelRouterError::Cancelled); }
        final_output.ok_or(ModelRouterError::InvalidResponse)
    }
}

pub struct ModelRouter;
#[derive(Debug,Clone,Copy,Serialize)]
pub struct ProviderDefinition { pub key:&'static str,pub name:&'static str }
const PROVIDERS:&[ProviderDefinition]=&[ProviderDefinition{key:"OPENAI",name:"OpenAI"}];
pub struct PreparedModel {
    model:String,
    max_output_tokens:i64,
    secret:Zeroizing<Vec<u8>>,
}
impl PreparedModel {
    pub fn model(&self)->&str { &self.model }
    pub fn max_output_tokens(&self)->i64 { self.max_output_tokens }
    pub(crate) fn secret(&self)->&[u8] { &self.secret }
}
impl ModelRouter {
    pub fn providers()->&'static [ProviderDefinition] { PROVIDERS }
    fn valid_model(model:&str)->bool {
        !model.is_empty()&&model.len()<=128&&model.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'.'|b'-'|b'_'))
    }
    fn active_agent(conn:&Connection,agent_id:&str)->Result<crate::domain::Agent,ModelRouterError> {
        crate::domain::validation::id(agent_id).map_err(|_|ModelRouterError::InvalidInput)?;
        let value=agent::get(conn,agent_id)?.ok_or(ModelRouterError::NotFound)?;
        if value.status!="ENABLED" { return Err(ModelRouterError::InvalidState); }
        if let Some(project_id)=&value.project_id {
            if project::get(conn,project_id)?.is_none_or(|p|p.status!="ACTIVE") { return Err(ModelRouterError::InvalidState); }
        }
        Ok(value)
    }
    pub fn configure<S:SecretStore>(conn:&mut Connection,store:&S,agent_id:&str,provider:&str,model:&str,max_output_tokens:i64,api_key:&[u8])->Result<ModelConfig,ModelRouterError> {
        if provider!="OPENAI"||!Self::valid_model(model)||!(16..=8192).contains(&max_output_tokens)||api_key.is_empty()||api_key.len()>4096||api_key.iter().any(|b|!b.is_ascii_graphic()) { return Err(ModelRouterError::InvalidInput); }
        let agent=Self::active_agent(conn,agent_id)?;
        let existing=model_config::get(conn,agent_id)?;
        let id=existing.as_ref().map(|v|v.id.clone()).unwrap_or_else(||Uuid::new_v4().to_string());
        let reference=SecretRef::provider_api_key(Uuid::parse_str(&id).map_err(|_|ModelRouterError::InvalidState)?);
        if existing.as_ref().is_some_and(|v|v.credential_ref!=reference.as_str()) { return Err(ModelRouterError::InvalidState); }
        let previous=store.get(&reference)?;
        store.put(&reference,api_key)?;
        let now=chrono::Utc::now().to_rfc3339();
        let value=ModelConfig{id,agent_id:agent_id.into(),provider_key:provider.into(),model_key:model.into(),max_output_tokens,enabled:true,credential_ref:reference.as_str().into()};
        let result=(||->Result<(),rusqlite::Error>{
            let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
            model_config::upsert(&tx,&value,&now)?;
            history::record_change(&tx,"AGENT_MODEL_CONFIGURED",agent.project_id.as_deref(),Some(agent_id),"Modelo do Agent configurado",&now)?;
            tx.commit()
        })();
        if let Err(error)=result {
            let restored=match previous {Some(secret)=>store.put(&reference,&secret),None=>store.delete(&reference)};
            return Err(if restored.is_err(){ModelRouterError::SecretStoreUnavailable}else{error.into()});
        }
        Ok(value)
    }
    pub fn status<S:SecretStore>(conn:&Connection,store:&S,agent_id:&str)->Result<&'static str,ModelRouterError> {
        Self::active_agent(conn,agent_id)?;
        let Some(config)=model_config::get(conn,agent_id)? else { return Ok("PROVIDER_NOT_CONFIGURED"); };
        if !config.enabled { return Ok("DISABLED"); }
        let expected=SecretRef::provider_api_key(Uuid::parse_str(&config.id).map_err(|_|ModelRouterError::InvalidState)?);
        if config.credential_ref!=expected.as_str() { return Err(ModelRouterError::InvalidState); }
        if store.exists(&expected)? { Ok("CONFIGURED") } else { Ok("PROVIDER_NOT_CONFIGURED") }
    }
    pub fn generate<S:SecretStore>(conn:&Connection,store:&S,agent_id:&str,input:&str)->Result<ModelOutput,ModelRouterError> {
        if input.is_empty()||input.len()>65536 { return Err(ModelRouterError::InvalidInput); }
        Self::active_agent(conn,agent_id)?;
        let config=model_config::get(conn,agent_id)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        if !config.enabled { return Err(ModelRouterError::ProviderNotConfigured); }
        let expected=SecretRef::provider_api_key(Uuid::parse_str(&config.id).map_err(|_|ModelRouterError::InvalidState)?);
        if config.credential_ref!=expected.as_str() { return Err(ModelRouterError::InvalidState); }
        let secret:Zeroizing<Vec<u8>>=store.get(&expected)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        match config.provider_key.as_str() {
            "OPENAI"=>OpenAiProvider::new()?.generate(&config.model_key,config.max_output_tokens,input,&secret),
            _=>Err(ModelRouterError::ProviderNotConfigured),
        }
    }
    pub fn prepare<S:SecretStore>(conn:&Connection,store:&S,agent_id:&str)->Result<PreparedModel,ModelRouterError> {
        Self::active_agent(conn,agent_id)?;
        let config=model_config::get(conn,agent_id)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        if !config.enabled||config.provider_key!="OPENAI"||!Self::valid_model(&config.model_key) { return Err(ModelRouterError::ProviderNotConfigured); }
        let expected=SecretRef::provider_api_key(Uuid::parse_str(&config.id).map_err(|_|ModelRouterError::InvalidState)?);
        if config.credential_ref!=expected.as_str() { return Err(ModelRouterError::InvalidState); }
        let secret=store.get(&expected)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        Ok(PreparedModel{model:config.model_key,max_output_tokens:config.max_output_tokens,secret})
    }
    pub fn stream_prepared(prepared:&PreparedModel,input:&str,cancel:&AtomicBool,on_delta:&mut dyn FnMut(&str))->Result<ModelOutput,ModelRouterError> {
        if input.is_empty()||input.len()>65536 { return Err(ModelRouterError::InvalidInput); }
        OpenAiProvider::new()?.stream(&prepared.model,prepared.max_output_tokens,input,&prepared.secret,cancel,on_delta)
    }
    pub fn stream<S:SecretStore>(conn:&Connection,store:&S,agent_id:&str,input:&str,cancel:&AtomicBool,on_delta:&mut dyn FnMut(&str))->Result<ModelOutput,ModelRouterError> {
        if input.is_empty()||input.len()>65536 { return Err(ModelRouterError::InvalidInput); }
        Self::active_agent(conn,agent_id)?;
        let config=model_config::get(conn,agent_id)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        if !config.enabled { return Err(ModelRouterError::ProviderNotConfigured); }
        let expected=SecretRef::provider_api_key(Uuid::parse_str(&config.id).map_err(|_|ModelRouterError::InvalidState)?);
        if config.credential_ref!=expected.as_str() { return Err(ModelRouterError::InvalidState); }
        let secret:Zeroizing<Vec<u8>>=store.get(&expected)?.ok_or(ModelRouterError::ProviderNotConfigured)?;
        match config.provider_key.as_str() {
            "OPENAI"=>OpenAiProvider::new()?.stream(&config.model_key,config.max_output_tokens,input,&secret,cancel,on_delta),
            _=>Err(ModelRouterError::ProviderNotConfigured),
        }
    }
}
