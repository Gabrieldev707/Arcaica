use arcadia_lib::services::google_oauth::{GoogleOAuthAttempt, GoogleOAuthError, GoogleProduct};

#[test]
fn each_google_adapter_requests_only_its_declared_read_scope() {
    for (product,expected) in [
        (GoogleProduct::Calendar,"https://www.googleapis.com/auth/calendar.events.readonly"),
        (GoogleProduct::Drive,"https://www.googleapis.com/auth/drive.metadata.readonly"),
        (GoogleProduct::Gmail,"https://www.googleapis.com/auth/gmail.readonly"),
    ] {
        let attempt=GoogleOAuthAttempt::bind_for("qa-client.apps.googleusercontent.com",product).unwrap();
        let url=url::Url::parse(&attempt.authorization_url()).unwrap();
        let scopes:Vec<_>=url.query_pairs().filter(|(name,_)|name=="scope").map(|(_,value)|value.into_owned()).collect();
        assert_eq!(scopes,vec![expected]);
    }
}

#[test]
fn auth_request_uses_loopback_state_pkce_and_read_only_scope() {
    let attempt=GoogleOAuthAttempt::bind("qa-client.apps.googleusercontent.com").unwrap();
    let url=url::Url::parse(&attempt.authorization_url()).unwrap();
    assert_eq!(url.host_str(),Some("accounts.google.com"));
    let params:std::collections::HashMap<_,_>=url.query_pairs().into_owned().collect();
    assert_eq!(params.get("response_type").map(String::as_str),Some("code"));
    assert_eq!(params.get("code_challenge_method").map(String::as_str),Some("S256"));
    assert_eq!(params.get("scope").map(String::as_str),Some("https://www.googleapis.com/auth/calendar.events.readonly"));
    assert_eq!(params.get("access_type").map(String::as_str),Some("offline"));
    assert_eq!(params.get("prompt").map(String::as_str),Some("consent"));
    assert!(params["redirect_uri"].starts_with("http://127.0.0.1:"));
    assert!(params["code_challenge"].len()>=43);
    assert!(params["state"].len()>=32);
}

#[test]
fn callback_is_state_bound_one_time_and_rejects_invalid_input() {
    let mut attempt=GoogleOAuthAttempt::bind("qa-client.apps.googleusercontent.com").unwrap();
    assert!(matches!(attempt.consume_callback("/callback?state=wrong&code=synthetic"),Err(GoogleOAuthError::InvalidCallback)));
    let url=url::Url::parse(&attempt.authorization_url()).unwrap();
    let state=url.query_pairs().find(|(key,_)|key=="state").unwrap().1.into_owned();
    assert!(matches!(attempt.consume_callback(&format!("/wrong?state={state}&code=synthetic")),Err(GoogleOAuthError::InvalidCallback)));
    let code=attempt.consume_callback(&format!("/callback?state={state}&code=synthetic")).unwrap();
    assert!(code.as_str()=="synthetic");
    assert!(attempt.consume_callback(&format!("/callback?state={state}&code=other")).is_err());
}

#[test]
fn invalid_client_id_fails_before_opening_listener() {
    for invalid in ["", "secret", "qa@name", "https://example.com"] {
        assert!(matches!(GoogleOAuthAttempt::bind(invalid),Err(GoogleOAuthError::InvalidConfig)));
    }
}

#[test]
fn loopback_listener_closes_after_callback() {
    use std::{io::{BufRead,BufReader,Read,Write},net::TcpStream,time::Duration};
    let mut attempt=GoogleOAuthAttempt::bind("qa-client.apps.googleusercontent.com").unwrap();
    let auth=url::Url::parse(&attempt.authorization_url()).unwrap();
    let params:std::collections::HashMap<_,_>=auth.query_pairs().into_owned().collect();
    let redirect=url::Url::parse(&params["redirect_uri"]).unwrap();
    let address=format!("127.0.0.1:{}",redirect.port().unwrap());
    let target=format!("/callback?state={}&code=synthetic",params["state"]);
    let handle=std::thread::spawn(move||attempt.wait_for_callback(Duration::from_secs(3)));
    let mut stream=TcpStream::connect(&address).unwrap();
    stream.write_all(format!("GET {target} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").as_bytes()).unwrap();
    stream.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
    let mut reader=BufReader::new(stream);
    let mut status=String::new();reader.read_line(&mut status).unwrap();
    assert_eq!(status,"HTTP/1.1 200 OK\r\n");
    let mut length=None;
    loop {
        let mut header=String::new();assert!(reader.read_line(&mut header).unwrap()>0);
        if header=="\r\n" {break;}
        if let Some(value)=header.strip_prefix("Content-Length: ") {length=Some(value.trim().parse::<usize>().unwrap());}
    }
    // Read the HTTP response body by its declared length. On Windows, waiting
    // for an additional TCP EOF can report a reset after a complete response.
    let mut body=vec![0;length.unwrap()];reader.read_exact(&mut body).unwrap();
    assert_eq!(std::str::from_utf8(&body).unwrap(),"Autorização recebida. Volte para a Arcádia.");
    let code=handle.join().unwrap().unwrap();
    assert!(code.as_str()=="synthetic");
    assert!(TcpStream::connect(&address).is_err());
}
