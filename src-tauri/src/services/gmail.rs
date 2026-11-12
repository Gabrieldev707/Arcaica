use crate::services::{google_auth::{GoogleAuthError,GoogleTokenClient,GoogleTokenResponse},google_oauth::{valid_client_id,GoogleOAuthAttempt}};
use chrono::{TimeZone,Utc};
use reqwest::{blocking::Client,StatusCode};
use serde::{Deserialize,Serialize};
use std::{io::Read,time::Duration};
use url::Url;

const MESSAGES_ENDPOINT:&str="https://gmail.googleapis.com/gmail/v1/users/me/messages";
const MAX_METADATA_BYTES:u64=65536;
const MAX_RECENT:usize=20;

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
pub enum GmailError { InvalidConfig,Transport,AuthRequired,PermissionDenied,RateLimited,ServerUnavailable,InvalidResponse }
impl From<GoogleAuthError> for GmailError {
    fn from(error:GoogleAuthError)->Self { match error {
        GoogleAuthError::InvalidConfig=>Self::InvalidConfig,
        GoogleAuthError::Transport=>Self::Transport,
        GoogleAuthError::AuthRequired=>Self::AuthRequired,
        GoogleAuthError::RateLimited=>Self::RateLimited,
        GoogleAuthError::ServerUnavailable=>Self::ServerUnavailable,
        GoogleAuthError::InvalidResponse=>Self::InvalidResponse,
    }}
}

#[derive(Clone,Debug,Serialize,PartialEq,Eq)]
#[serde(rename_all="camelCase")]
pub struct GmailMetadata {
    pub external_id:String,
    pub thread_id:String,
    pub subject:String,
    pub sender:String,
    pub snippet:String,
    pub received_at:String,
}

pub fn valid_mail_metadata(item:&GmailMetadata)->bool {
    fn id(value:&str)->bool { !value.is_empty()&&value.len()<=256&&value.bytes().all(|byte|byte.is_ascii_alphanumeric()||matches!(byte,b'_'|b'-')) }
    fn text(value:&str,max:usize)->bool { value.chars().count()<=max&&value.len()<=max*4&&!value.chars().any(char::is_control) }
    id(&item.external_id)&&id(&item.thread_id)&&text(&item.subject,240)&&text(&item.sender,320)&&text(&item.snippet,400)&&chrono::DateTime::parse_from_rfc3339(&item.received_at).is_ok()
}

#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct RawMessage { id:String,thread_id:String,snippet:Option<String>,internal_date:String,payload:Option<RawPayload> }
#[derive(Deserialize)]
struct RawPayload { #[serde(default)] headers:Vec<RawHeader> }
#[derive(Deserialize)]
struct RawHeader { name:String,value:String }
#[derive(Deserialize)]
struct RawList { #[serde(default)] messages:Vec<RawId> }
#[derive(Deserialize)]
struct RawId { id:String }

pub struct GmailClient { auth:GoogleTokenClient,http:Client }
impl GmailClient {
    pub fn new(client_id:&str)->Result<Self,GmailError> {
        if !valid_client_id(client_id) { return Err(GmailError::InvalidConfig); }
        let auth=GoogleTokenClient::new(client_id)?;
        let http={crate::infrastructure::http::init_tls();Client::builder()}.timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none()).user_agent("ArcadiaDesktop/0.1")
            .build().map_err(|_|GmailError::Transport)?;
        Ok(Self{auth,http})
    }
    pub fn exchange_code(&self,attempt:&GoogleOAuthAttempt,code:&str)->Result<GoogleTokenResponse,GmailError> {
        self.auth.exchange_code(attempt,code).map_err(Into::into)
    }
    pub fn refresh(&self,refresh_token:&str)->Result<GoogleTokenResponse,GmailError> {
        self.auth.refresh(refresh_token).map_err(Into::into)
    }
    pub fn parse_metadata(json:&str)->Result<GmailMetadata,GmailError> {
        if json.len() as u64>MAX_METADATA_BYTES { return Err(GmailError::InvalidResponse); }
        let raw:RawMessage=serde_json::from_str(json).map_err(|_|GmailError::InvalidResponse)?;
        let millis=raw.internal_date.parse::<i64>().map_err(|_|GmailError::InvalidResponse)?;
        let received_at=Utc.timestamp_millis_opt(millis).single().ok_or(GmailError::InvalidResponse)?.to_rfc3339();
        let headers=raw.payload.map(|payload|payload.headers).unwrap_or_default();
        if headers.len()>100 { return Err(GmailError::InvalidResponse); }
        let header=|name:&str|headers.iter().find(|header|header.name.eq_ignore_ascii_case(name)).map(|header|header.value.as_str()).unwrap_or("");
        let item=GmailMetadata {
            external_id:raw.id,thread_id:raw.thread_id,
            subject:header("Subject").chars().take(240).collect(),
            sender:header("From").chars().take(320).collect(),
            snippet:raw.snippet.unwrap_or_default().chars().take(400).collect(),
            received_at,
        };
        if !valid_mail_metadata(&item) { return Err(GmailError::InvalidResponse); }
        Ok(item)
    }
    /// Explicit bounded metadata fetch. No mailbox-wide import and no message body.
    pub fn list_recent_metadata(&self,access_token:&str)->Result<Vec<GmailMetadata>,GmailError> {
        let mut url=Url::parse(MESSAGES_ENDPOINT).expect("fixed Gmail endpoint");
        url.query_pairs_mut().append_pair("maxResults",&MAX_RECENT.to_string());
        let body=self.get_bounded(url,access_token)?;
        let list:RawList=serde_json::from_slice(&body).map_err(|_|GmailError::InvalidResponse)?;
        if list.messages.len()>MAX_RECENT { return Err(GmailError::InvalidResponse); }
        let mut items=Vec::with_capacity(list.messages.len());
        for message in list.messages {
            if message.id.is_empty()||message.id.len()>256||!message.id.bytes().all(|byte|byte.is_ascii_alphanumeric()||matches!(byte,b'_'|b'-')) { return Err(GmailError::InvalidResponse); }
            let mut url=Url::parse(MESSAGES_ENDPOINT).expect("fixed Gmail endpoint");
            url.path_segments_mut().map_err(|_|GmailError::InvalidResponse)?.push(&message.id);
            url.query_pairs_mut().append_pair("format","metadata")
                .append_pair("metadataHeaders","Subject")
                .append_pair("metadataHeaders","From")
                .append_pair("fields","id,threadId,snippet,internalDate,payload(headers)");
            let body=self.get_bounded(url,access_token)?;
            let body=std::str::from_utf8(&body).map_err(|_|GmailError::InvalidResponse)?;
            let item=Self::parse_metadata(body)?;
            if item.external_id!=message.id { return Err(GmailError::InvalidResponse); }
            items.push(item);
        }
        Ok(items)
    }
    fn get_bounded(&self,url:Url,access_token:&str)->Result<Vec<u8>,GmailError> {
        let mut response=self.http.get(url).bearer_auth(access_token).send().map_err(|_|GmailError::Transport)?;
        match response.status() {
            StatusCode::OK=>{},
            StatusCode::UNAUTHORIZED=>return Err(GmailError::AuthRequired),
            StatusCode::FORBIDDEN=>return Err(GmailError::PermissionDenied),
            StatusCode::TOO_MANY_REQUESTS=>return Err(GmailError::RateLimited),
            status if status.is_server_error()=>return Err(GmailError::ServerUnavailable),
            _=>return Err(GmailError::InvalidResponse),
        }
        let mut body=Vec::new();
        response.by_ref().take(MAX_METADATA_BYTES+1).read_to_end(&mut body).map_err(|_|GmailError::Transport)?;
        if body.len() as u64>MAX_METADATA_BYTES { return Err(GmailError::InvalidResponse); }
        Ok(body)
    }
}
