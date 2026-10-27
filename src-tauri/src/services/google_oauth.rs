use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use sha2::{Digest, Sha256};
use std::{io::{Read,Write}, net::TcpListener, time::{Duration,Instant}};
use url::Url;
use uuid::Uuid;
use zeroize::Zeroizing;

const AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum GoogleProduct { Calendar, Drive, Gmail }
impl GoogleProduct {
    pub fn read_scope(self) -> &'static str {
        match self {
            Self::Calendar => "https://www.googleapis.com/auth/calendar.events.readonly",
            Self::Drive => "https://www.googleapis.com/auth/drive.metadata.readonly",
            Self::Gmail => "https://www.googleapis.com/auth/gmail.readonly",
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum GoogleOAuthError {
    InvalidConfig,
    ListenerUnavailable,
    InvalidCallback,
    Timeout,
}

/// One short-lived desktop OAuth attempt. The listener exists only while this
/// value is alive and is bound to IPv4 loopback on an OS-selected port.
pub struct GoogleOAuthAttempt {
    listener: Option<TcpListener>,
    client_id: String,
    product: GoogleProduct,
    redirect_uri: String,
    state: Zeroizing<String>,
    verifier: Zeroizing<String>,
    consumed: bool,
}

impl GoogleOAuthAttempt {
    pub fn bind(client_id: &str) -> Result<Self, GoogleOAuthError> {
        Self::bind_for(client_id, GoogleProduct::Calendar)
    }

    pub fn bind_for(client_id: &str, product: GoogleProduct) -> Result<Self, GoogleOAuthError> {
        if !valid_client_id(client_id) {
            return Err(GoogleOAuthError::InvalidConfig);
        }
        let listener=TcpListener::bind(("127.0.0.1",0)).map_err(|_|GoogleOAuthError::ListenerUnavailable)?;
        let port=listener.local_addr().map_err(|_|GoogleOAuthError::ListenerUnavailable)?.port();
        let verifier=format!("{}{}",Uuid::new_v4().simple(),Uuid::new_v4().simple());
        let state=format!("{}{}",Uuid::new_v4().simple(),Uuid::new_v4().simple());
        Ok(Self {
            listener:Some(listener),
            client_id:client_id.to_owned(),
            product,
            redirect_uri:format!("http://127.0.0.1:{port}/callback"),
            state:Zeroizing::new(state),
            verifier:Zeroizing::new(verifier),
            consumed:false,
        })
    }

    pub fn authorization_url(&self) -> String {
        let mut url=Url::parse(AUTH_ENDPOINT).expect("fixed Google auth endpoint");
        let challenge=URL_SAFE_NO_PAD.encode(Sha256::digest(self.verifier.as_bytes()));
        url.query_pairs_mut()
            .append_pair("client_id",&self.client_id)
            .append_pair("redirect_uri",&self.redirect_uri)
            .append_pair("response_type","code")
            .append_pair("scope",self.product.read_scope())
            .append_pair("access_type","offline")
            .append_pair("prompt","consent")
            .append_pair("state",&self.state)
            .append_pair("code_challenge",&challenge)
            .append_pair("code_challenge_method","S256");
        url.into()
    }

    pub fn consume_callback(&mut self, target: &str) -> Result<Zeroizing<String>, GoogleOAuthError> {
        if self.consumed || target.len()>4096 { return Err(GoogleOAuthError::InvalidCallback); }
        let url=Url::parse(&format!("http://127.0.0.1{target}")).map_err(|_|GoogleOAuthError::InvalidCallback)?;
        if url.path()!="/callback" || url.host_str()!=Some("127.0.0.1") || url.fragment().is_some() {
            return Err(GoogleOAuthError::InvalidCallback);
        }
        let mut state=None;
        let mut code=None;
        for (key,value) in url.query_pairs() {
            match key.as_ref() {
                "state" if state.is_none() => state=Some(value.into_owned()),
                "code" if code.is_none() => code=Some(value.into_owned()),
                "state" | "code" | "error" => return Err(GoogleOAuthError::InvalidCallback),
                _ => {}
            }
        }
        if state.as_deref()!=Some(self.state.as_str()) { return Err(GoogleOAuthError::InvalidCallback); }
        let code=code.ok_or(GoogleOAuthError::InvalidCallback)?;
        if code.is_empty() || code.len()>2048 || code.chars().any(char::is_control) {
            return Err(GoogleOAuthError::InvalidCallback);
        }
        self.consumed=true;
        self.listener.take();
        Ok(Zeroizing::new(code))
    }

    pub fn wait_for_callback(&mut self, timeout: Duration) -> Result<Zeroizing<String>,GoogleOAuthError> {
        let listener=self.listener.take().ok_or(GoogleOAuthError::InvalidCallback)?;
        listener.set_nonblocking(true).map_err(|_|GoogleOAuthError::ListenerUnavailable)?;
        let deadline=Instant::now()+timeout;
        loop {
            if Instant::now()>=deadline { return Err(GoogleOAuthError::Timeout); }
            match listener.accept() {
                Ok((mut stream,peer)) => {
                    if !peer.ip().is_loopback() { return Err(GoogleOAuthError::InvalidCallback); }
                    stream.set_read_timeout(Some(Duration::from_secs(2))).map_err(|_|GoogleOAuthError::InvalidCallback)?;
                    stream.set_write_timeout(Some(Duration::from_secs(2))).map_err(|_|GoogleOAuthError::InvalidCallback)?;
                    let mut request=Zeroizing::new(Vec::with_capacity(512));
                    let mut byte=[0u8;1];
                    while request.len()<8192 {
                        if stream.read(&mut byte).map_err(|_|GoogleOAuthError::InvalidCallback)?!=1 { break; }
                        request.push(byte[0]);
                        if request.ends_with(b"\r\n\r\n") || request.ends_with(b"\n\n") { break; }
                    }
                    if !request.ends_with(b"\r\n\r\n") && !request.ends_with(b"\n\n") {
                        return Err(GoogleOAuthError::InvalidCallback);
                    }
                    let parsed=std::str::from_utf8(&request).ok().and_then(|request|{
                        let line=request.lines().next()?;
                        let mut parts=line.trim_end_matches('\r').split(' ');
                        match (parts.next(),parts.next(),parts.next(),parts.next()) {
                            (Some("GET"),Some(target),Some("HTTP/1.1"),None) => Some(Zeroizing::new(target.to_owned())),
                            _ => None,
                        }
                    });
                    let outcome=parsed.ok_or(GoogleOAuthError::InvalidCallback).and_then(|target|self.consume_callback(&target));
                    let (status,body)=if outcome.is_ok() { ("200 OK","Autorização recebida. Volte para a Arcádia.") } else { ("400 Bad Request","Não foi possível concluir a autorização.") };
                    let response=format!("HTTP/1.1 {status}\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}",body.len());
                    let _=stream.write_all(response.as_bytes());
                    return outcome;
                }
                Err(error) if error.kind()==std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(25)),
                Err(_) => return Err(GoogleOAuthError::ListenerUnavailable),
            }
        }
    }

    pub(crate) fn verifier(&self) -> &str { &self.verifier }
    pub(crate) fn redirect_uri(&self) -> &str { &self.redirect_uri }
}

pub(crate) fn valid_client_id(client_id: &str) -> bool {
    client_id.ends_with(".apps.googleusercontent.com")
        && client_id.len() <= 256
        && client_id.bytes().all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
}
