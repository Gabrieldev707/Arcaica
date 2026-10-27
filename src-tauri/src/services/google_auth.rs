use crate::services::google_oauth::{valid_client_id,GoogleOAuthAttempt,GoogleProduct};
use reqwest::{blocking::Client,StatusCode};
use serde::Deserialize;
use std::{io::Read,time::Duration};
use zeroize::{Zeroize,Zeroizing};

const TOKEN_ENDPOINT:&str="https://oauth2.googleapis.com/token";
const MAX_TOKEN_BODY_BYTES:u64=65536;

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
pub enum GoogleAuthError { InvalidConfig, Transport, AuthRequired, ServerUnavailable, InvalidResponse }

/// Backend-only token values. Neither this type nor the raw response enters IPC.
#[derive(Deserialize)]
pub struct GoogleTokenResponse {
    pub access_token:String,
    pub refresh_token:Option<String>,
    pub expires_in:Option<i64>,
    pub scope:Option<String>,
}
impl GoogleTokenResponse {
    pub fn has_scope(&self,product:GoogleProduct)->bool {
        self.scope.as_deref().is_some_and(|scopes|scopes.split_whitespace().any(|scope|scope==product.read_scope()))
    }
}
impl Drop for GoogleTokenResponse {
    fn drop(&mut self) {
        self.access_token.zeroize();
        if let Some(refresh)=&mut self.refresh_token { refresh.zeroize(); }
    }
}

pub struct GoogleTokenClient { client_id:String, http:Client }
impl GoogleTokenClient {
    pub fn new(client_id:&str)->Result<Self,GoogleAuthError> {
        if !valid_client_id(client_id) { return Err(GoogleAuthError::InvalidConfig); }
        let http=Client::builder().timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none())
            .user_agent("ArcadiaDesktop/0.1")
            .build().map_err(|_|GoogleAuthError::Transport)?;
        Ok(Self{client_id:client_id.to_owned(),http})
    }
    pub fn exchange_code(&self,attempt:&GoogleOAuthAttempt,code:&str)->Result<GoogleTokenResponse,GoogleAuthError> {
        self.token(&[("client_id",self.client_id.as_str()),("code",code),
            ("code_verifier",attempt.verifier()),("redirect_uri",attempt.redirect_uri()),
            ("grant_type","authorization_code")])
    }
    pub fn refresh(&self,refresh_token:&str)->Result<GoogleTokenResponse,GoogleAuthError> {
        self.token(&[("client_id",self.client_id.as_str()),("refresh_token",refresh_token),
            ("grant_type","refresh_token")])
    }
    fn token(&self,form:&[(&str,&str)])->Result<GoogleTokenResponse,GoogleAuthError> {
        let mut response=self.http.post(TOKEN_ENDPOINT).form(form).send().map_err(|_|GoogleAuthError::Transport)?;
        match response.status() {
            StatusCode::OK => {
                let mut bytes=Zeroizing::new(Vec::new());
                response.by_ref().take(MAX_TOKEN_BODY_BYTES+1).read_to_end(&mut bytes).map_err(|_|GoogleAuthError::Transport)?;
                if bytes.len() as u64>MAX_TOKEN_BODY_BYTES { return Err(GoogleAuthError::InvalidResponse); }
                serde_json::from_slice(&bytes).map_err(|_|GoogleAuthError::InvalidResponse)
            }
            StatusCode::BAD_REQUEST|StatusCode::UNAUTHORIZED => Err(GoogleAuthError::AuthRequired),
            status if status.is_server_error() => Err(GoogleAuthError::ServerUnavailable),
            _ => Err(GoogleAuthError::InvalidResponse),
        }
    }
}
