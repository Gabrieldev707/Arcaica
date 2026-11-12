use crate::services::{google_auth::{GoogleAuthError,GoogleTokenClient,GoogleTokenResponse},google_oauth::{valid_client_id,GoogleOAuthAttempt}};
use reqwest::{blocking::Client,StatusCode};
use serde::Deserialize;
use std::{io::Read,time::Duration};
use url::Url;

const FILES_ENDPOINT:&str="https://www.googleapis.com/drive/v3/files";
const MAX_PAGE_BYTES:u64=4*1024*1024;
const MAX_PAGES:usize=25;

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
pub enum GoogleDriveError { InvalidConfig,Transport,AuthRequired,PermissionDenied,RateLimited,ServerUnavailable,InvalidResponse,TooManyPages }
impl From<GoogleAuthError> for GoogleDriveError {
    fn from(error:GoogleAuthError)->Self { match error {
        GoogleAuthError::InvalidConfig=>Self::InvalidConfig,
        GoogleAuthError::Transport=>Self::Transport,
        GoogleAuthError::AuthRequired=>Self::AuthRequired,
        GoogleAuthError::RateLimited=>Self::RateLimited,
        GoogleAuthError::ServerUnavailable=>Self::ServerUnavailable,
        GoogleAuthError::InvalidResponse=>Self::InvalidResponse,
    }}
}

#[derive(Clone,Debug,PartialEq,Eq)]
pub struct DriveMetadata {
    pub external_id:String,
    pub name:String,
    pub mime_type:Option<String>,
    pub size_bytes:Option<i64>,
    pub modified_at:Option<String>,
    pub web_view_link:Option<String>,
}
pub struct DriveSnapshot { pub files:Vec<DriveMetadata> }
pub struct DrivePage { pub files:Vec<DriveMetadata>,pub next_page_token:Option<String> }

#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct RawPage { files:Vec<RawFile>,next_page_token:Option<String>,#[serde(default)] incomplete_search:bool }
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct RawFile { id:String,name:String,mime_type:Option<String>,size:Option<String>,modified_time:Option<String>,web_view_link:Option<String> }

pub fn valid_drive_metadata(file:&DriveMetadata)->bool {
    let valid_id=!file.external_id.is_empty()&&file.external_id.len()<=512&&file.external_id.bytes().all(|byte|byte.is_ascii_alphanumeric()||matches!(byte,b'_'|b'-'));
    let valid_name=!file.name.trim().is_empty()&&file.name.chars().count()<=240&&file.name.len()<=960&&!file.name.chars().any(char::is_control);
    let valid_mime=file.mime_type.as_deref().is_none_or(|mime|!mime.is_empty()&&mime.len()<=255&&!mime.chars().any(char::is_control));
    let valid_time=file.modified_at.as_deref().is_none_or(|time|chrono::DateTime::parse_from_rfc3339(time).is_ok());
    let valid_link=file.web_view_link.as_deref().is_none_or(|link|Url::parse(link).is_ok_and(|url|url.scheme()=="https"&&matches!(url.host_str(),Some("drive.google.com"|"docs.google.com"))&&url.username().is_empty()&&url.password().is_none()));
    valid_id&&valid_name&&valid_mime&&valid_time&&valid_link&&file.size_bytes.is_none_or(|size|size>=0)
}

pub struct GoogleDriveClient { auth:GoogleTokenClient,http:Client }
impl GoogleDriveClient {
    pub fn new(client_id:&str)->Result<Self,GoogleDriveError> {
        if !valid_client_id(client_id) { return Err(GoogleDriveError::InvalidConfig); }
        let auth=GoogleTokenClient::new(client_id)?;
        let http={crate::infrastructure::http::init_tls();Client::builder()}.timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none()).user_agent("ArcadiaDesktop/0.1")
            .build().map_err(|_|GoogleDriveError::Transport)?;
        Ok(Self{auth,http})
    }
    pub fn exchange_code(&self,attempt:&GoogleOAuthAttempt,code:&str)->Result<GoogleTokenResponse,GoogleDriveError> {
        self.auth.exchange_code(attempt,code).map_err(Into::into)
    }
    pub fn refresh(&self,refresh_token:&str)->Result<GoogleTokenResponse,GoogleDriveError> {
        self.auth.refresh(refresh_token).map_err(Into::into)
    }
    pub fn parse_page(json:&str)->Result<DrivePage,GoogleDriveError> {
        if json.len() as u64>MAX_PAGE_BYTES { return Err(GoogleDriveError::InvalidResponse); }
        let raw:RawPage=serde_json::from_str(json).map_err(|_|GoogleDriveError::InvalidResponse)?;
        if raw.incomplete_search { return Err(GoogleDriveError::InvalidResponse); }
        if raw.files.len()>200 { return Err(GoogleDriveError::InvalidResponse); }
        let mut files=Vec::with_capacity(raw.files.len());
        for item in raw.files {
            let size_bytes=item.size.map(|value|value.parse::<i64>().map_err(|_|GoogleDriveError::InvalidResponse)).transpose()?;
            let file=DriveMetadata{external_id:item.id,name:item.name,mime_type:item.mime_type,size_bytes,modified_at:item.modified_time,web_view_link:item.web_view_link};
            if !valid_drive_metadata(&file) { return Err(GoogleDriveError::InvalidResponse); }
            files.push(file);
        }
        if raw.next_page_token.as_deref().is_some_and(|token|token.is_empty()||token.len()>4096) { return Err(GoogleDriveError::InvalidResponse); }
        Ok(DrivePage{files,next_page_token:raw.next_page_token})
    }
    pub fn list_metadata(&self,access_token:&str)->Result<DriveSnapshot,GoogleDriveError> {
        let mut files=Vec::new();
        let mut page_token:Option<String>=None;
        for _ in 0..MAX_PAGES {
            let mut url=Url::parse(FILES_ENDPOINT).expect("fixed Google Drive endpoint");
            {
                let mut query=url.query_pairs_mut();
                query.append_pair("q","trashed=false")
                    .append_pair("fields","nextPageToken,incompleteSearch,files(id,name,mimeType,size,modifiedTime,webViewLink)")
                    .append_pair("pageSize","200");
                if let Some(token)=&page_token { query.append_pair("pageToken",token); }
            }
            let mut response=self.http.get(url).bearer_auth(access_token).send().map_err(|_|GoogleDriveError::Transport)?;
            match response.status() {
                StatusCode::OK=>{},
                StatusCode::UNAUTHORIZED=>return Err(GoogleDriveError::AuthRequired),
                StatusCode::FORBIDDEN=>return Err(GoogleDriveError::PermissionDenied),
                StatusCode::TOO_MANY_REQUESTS=>return Err(GoogleDriveError::RateLimited),
                status if status.is_server_error()=>return Err(GoogleDriveError::ServerUnavailable),
                _=>return Err(GoogleDriveError::InvalidResponse),
            }
            let mut body=Vec::new();
            response.by_ref().take(MAX_PAGE_BYTES+1).read_to_end(&mut body).map_err(|_|GoogleDriveError::Transport)?;
            if body.len() as u64>MAX_PAGE_BYTES { return Err(GoogleDriveError::InvalidResponse); }
            let body=std::str::from_utf8(&body).map_err(|_|GoogleDriveError::InvalidResponse)?;
            let page=Self::parse_page(body)?;
            files.extend(page.files);
            if let Some(next)=page.next_page_token { page_token=Some(next); }
            else { return Ok(DriveSnapshot{files}); }
        }
        Err(GoogleDriveError::TooManyPages)
    }
}
