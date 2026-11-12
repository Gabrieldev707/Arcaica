//! Explicit outbound validation. Never run by default CI; no user secrets or remote writes.
use arcadia_lib::{
    db::Db,
    services::{
        gmail::{GmailClient, GmailError},
        google_calendar::{GoogleCalendarClient, GoogleCalendarError},
        google_drive::{GoogleDriveClient, GoogleDriveError},
        GithubClient, GithubService, ProjectService,
    },
};
#[test]
#[ignore = "opt-in real public GitHub read and local persistence"]
fn github_public_roundtrip_and_local_revocation() {
    let dir = tempfile::tempdir().unwrap();
    let db = Db::open(&dir.path().join("live.db")).unwrap();
    let binding = db
        .with_conn(|c| {
            let p = ProjectService::create(c, "Live public QA", &[], None)?;
            GithubService::bind(c, &p.id, "octocat", "Hello-World")
        })
        .unwrap();
    let client = GithubClient::new().unwrap();
    let mut all = Vec::new();
    for kind in ["ISSUE", "PULL_REQUEST", "COMMIT"] {
        let items = client
            .fetch_recent("octocat", "Hello-World", kind)
            .expect("Real GitHub read failed");
        println!("GitHub {kind}: {} parsed", items.len());
        all.extend(items);
    }
    assert!(!all.is_empty());
    db.with_conn(|c| {
        GithubService::apply_recent(c, &binding.id, &all)?;
        assert!(!GithubService::list_items(c, &binding.project_id, &binding.id)?.is_empty());
        GithubService::disable(c, &binding.project_id, &binding.id)?;
        assert!(GithubService::list_items(c, &binding.project_id, &binding.id)?.is_empty());
        assert!(GithubService::apply_recent(c, &binding.id, &all).is_err());
        Ok(())
    })
    .unwrap();
}
#[test]
#[ignore = "opt-in real Google HTTP rejection; synthetic invalid token, no account data"]
fn real_google_endpoints_reject_a_synthetic_invalid_token() {
    let id = "qa-client.apps.googleusercontent.com";
    let token = "arcadia-invalid-qa-not-a-real-token";
    assert!(matches!(
        GoogleCalendarClient::new(id).unwrap().health(token),
        Err(GoogleCalendarError::AuthRequired)
    ));
    assert!(matches!(
        GoogleDriveClient::new(id).unwrap().list_metadata(token),
        Err(GoogleDriveError::AuthRequired)
    ));
    assert!(matches!(
        GmailClient::new(id).unwrap().list_recent_metadata(token),
        Err(GmailError::AuthRequired)
    ));
}
