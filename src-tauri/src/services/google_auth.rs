use crate::services::google_oauth::{valid_client_id,GoogleOAuthAttempt,GoogleProduct};
use reqwest::{blocking::Client,StatusCode};
use serde::Deserialize;
use std::{io::Read,time::Duration};
use zeroize::{Zeroize,Zeroizing};

const TOKEN_ENDPOINT:&str="https://oauth2.googleapis.com/token";
const MAX_TOKEN_BODY_BYTES:u64=65536;

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
pub enum GoogleAuthError { InvalidConfig, Transport, AuthRequired, RateLimited, ServerUnavailable, InvalidResponse }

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

pub struct GoogleTokenClient { client_id:String, http:Client, #[cfg(test)] endpoint:Option<String> }
impl GoogleTokenClient {
    pub fn new(client_id:&str)->Result<Self,GoogleAuthError> {
        if !valid_client_id(client_id) { return Err(GoogleAuthError::InvalidConfig); }
        let http={crate::infrastructure::http::init_tls();Client::builder()}.timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none())
            .user_agent("ArcadiaDesktop/0.1")
            .build().map_err(|_|GoogleAuthError::Transport)?;
        Ok(Self{client_id:client_id.to_owned(),http,#[cfg(test)] endpoint:None})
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
        #[cfg(test)] let endpoint=self.endpoint.as_deref().unwrap_or(TOKEN_ENDPOINT);
        #[cfg(not(test))] let endpoint=TOKEN_ENDPOINT;
        let mut response=self.http.post(endpoint).form(form).send().map_err(|_|GoogleAuthError::Transport)?;
        match response.status() {
            StatusCode::OK => {
                let mut bytes=Zeroizing::new(Vec::new());
                response.by_ref().take(MAX_TOKEN_BODY_BYTES+1).read_to_end(&mut bytes).map_err(|_|GoogleAuthError::Transport)?;
                if bytes.len() as u64>MAX_TOKEN_BODY_BYTES { return Err(GoogleAuthError::InvalidResponse); }
                let token:GoogleTokenResponse=serde_json::from_slice(&bytes).map_err(|_|GoogleAuthError::InvalidResponse)?;
                if token.access_token.is_empty() || token.access_token.chars().any(char::is_control)
                    || token.refresh_token.as_deref().is_some_and(|v|v.is_empty()||v.chars().any(char::is_control))
                    || token.expires_in.is_some_and(|n|!(1..=86400).contains(&n)) {
                    return Err(GoogleAuthError::InvalidResponse);
                }
                Ok(token)
            }
            StatusCode::BAD_REQUEST|StatusCode::UNAUTHORIZED => Err(GoogleAuthError::AuthRequired),
            StatusCode::TOO_MANY_REQUESTS=>Err(GoogleAuthError::RateLimited),
            status if status.is_server_error() => Err(GoogleAuthError::ServerUnavailable),
            _ => Err(GoogleAuthError::InvalidResponse),
        }
    }
}

#[cfg(test)]
mod transport_tests {
 use super::*;
 use std::{io::{Read,Write},net::TcpListener};
 fn response(status:u16,body:&str)->Result<GoogleTokenResponse,GoogleAuthError>{
  let socket=TcpListener::bind("127.0.0.1:0").unwrap();
  let url=format!("http://{}/token",socket.local_addr().unwrap());
  let body=body.to_string();
  let server=std::thread::spawn(move||{
   let (mut stream,_)=socket.accept().unwrap();
   stream.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
   let mut buf=[0;8192];let n=stream.read(&mut buf).unwrap();assert!(std::str::from_utf8(&buf[..n]).unwrap().starts_with("POST /token "));
   let reply=format!("HTTP/1.1 {status} Test\r\nContent-Length: {}\r\nLocation: http://127.0.0.1:1/must-not-follow\r\nConnection: close\r\n\r\n{body}",body.len());
   let _=stream.write_all(reply.as_bytes());
  });
  let mut client=GoogleTokenClient::new("qa-client.apps.googleusercontent.com").unwrap();
  client.endpoint=Some(url);client.http=Client::builder().no_proxy().timeout(Duration::from_secs(3)).redirect(reqwest::redirect::Policy::none()).build().unwrap();
  let result=client.refresh("synthetic-refresh-only");server.join().unwrap();result
 }
 #[test] fn token_http_classifies_expiration_revocation_rate_limit_and_provider_failure(){
  for (code,expected) in [(400,GoogleAuthError::AuthRequired),(401,GoogleAuthError::AuthRequired),(429,GoogleAuthError::RateLimited),(503,GoogleAuthError::ServerUnavailable),(302,GoogleAuthError::InvalidResponse)] {
   assert!(matches!(response(code,r#"{"error":"invalid_grant"}"#),Err(e) if e==expected));
  }
 }
 #[test] fn token_http_bounds_and_validates_success_bodies(){
  for body in ["not json".to_string(),"x".repeat(65537),r#"{"access_token":"","expires_in":3600}"#.into(),r#"{"access_token":"synthetic-access","expires_in":-1}"#.into()] {
   assert!(matches!(response(200,&body),Err(GoogleAuthError::InvalidResponse)));
  }
  let token=response(200,r#"{"access_token":"synthetic-access","refresh_token":"synthetic-rotated","expires_in":3600,"scope":"https://www.googleapis.com/auth/calendar.events.readonly"}"#).unwrap();
  assert_eq!(token.expires_in,Some(3600));assert!(token.has_scope(GoogleProduct::Calendar));
 }
}
