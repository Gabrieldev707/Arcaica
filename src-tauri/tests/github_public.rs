use arcadia_lib::{db,services::{GithubClient,GithubService,ProjectService}};

#[test]
fn github_public_parser_rejects_untrusted_urls_and_large_pages() {
    let endpoint=GithubClient::recent_url("octocat","Hello-World","ISSUE").unwrap();
    assert_eq!(endpoint.path(),"/repos/octocat/Hello-World/issues");
    assert!(endpoint.query().unwrap().contains("state=all"));
    let json=r#"[{"id":12,"number":3,"title":"Fix flow","state":"open","html_url":"https://github.com/acme/demo/issues/3","updated_at":"2026-10-13T10:00:00Z"}]"#;
    let items=GithubClient::parse_items("acme","demo","ISSUE",json).unwrap();
    assert_eq!(items.len(),1);
    assert_eq!(items[0].number,3);
    assert!(GithubClient::parse_items("acme","demo","ISSUE",&json.replace("github.com","evil.example")).is_err());
    assert!(GithubClient::parse_items("acme","demo","ISSUE",&"x".repeat(3_145_729)).is_err());
    assert_eq!(GithubClient::parse_items("Acme","Demo","ISSUE",json).unwrap().len(),1);
}

#[test]
fn github_binding_is_explicit_project_scoped_and_persistent() {
    let dir=tempfile::tempdir().unwrap();
    let path=dir.path().join("github.db");
    let mut conn=db::open_connection(&path).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"GitHub QA",&[],None).unwrap();
    let binding=GithubService::bind(&mut conn,&project.id,"acme","demo").unwrap();
    assert_eq!(binding.project_id,project.id);
    assert!(GithubService::bind(&mut conn,&project.id,"bad/owner","demo").is_err());
    drop(conn);
    let conn=db::open_connection(&path).unwrap();
    let values=GithubService::list(&conn,&project.id).unwrap();
    assert_eq!(values.len(),1);
    assert_eq!(values[0].id,binding.id);
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}

#[test]
fn public_binding_can_be_disabled_without_losing_cached_history_or_crossing_projects() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("github-visibility.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"GitHub Project",&[],None).unwrap();
    let other=ProjectService::create(&mut conn,"Other Project",&[],None).unwrap();
    let binding=GithubService::bind(&mut conn,&project.id,"acme","demo").unwrap();
    let items=GithubClient::parse_items("acme","demo","ISSUE",r#"[{"id":12,"number":3,"title":"Fix flow","state":"open","html_url":"https://github.com/acme/demo/issues/3","updated_at":"2026-10-13T10:00:00Z"}]"#).unwrap();
    GithubService::apply_recent(&mut conn,&binding.id,&items).unwrap();
    assert_eq!(GithubService::list_items(&conn,&project.id,&binding.id).unwrap().len(),1);
    assert!(GithubService::list_items(&conn,&other.id,&binding.id).is_err());
    GithubService::disable(&mut conn,&project.id,&binding.id).unwrap();
    assert!(GithubService::list_items(&conn,&project.id,&binding.id).unwrap().is_empty());
    assert!(GithubService::apply_recent(&mut conn,&binding.id,&items).is_err());
    let restored=GithubService::bind(&mut conn,&project.id,"acme","demo").unwrap();
    assert_eq!(restored.id,binding.id);
    assert_eq!(GithubService::list_items(&conn,&project.id,&binding.id).unwrap().len(),1);
}

#[test]
fn public_cached_items_are_searchable_only_while_binding_is_active() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("github-search.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let project=ProjectService::create(&mut conn,"GitHub Project",&[],None).unwrap();
    let binding=GithubService::bind(&mut conn,&project.id,"acme","demo").unwrap();
    let items=GithubClient::parse_items("acme","demo","ISSUE",r#"[{"id":12,"number":3,"title":"SEARCH_MARKER","state":"open","html_url":"https://github.com/acme/demo/issues/3","updated_at":"2026-10-13T10:00:00Z"}]"#).unwrap();
    GithubService::apply_recent(&mut conn,&binding.id,&items).unwrap();
    let hits=arcadia_lib::services::SearchService::run(&conn,"SEARCH_MARKER",30).unwrap();
    assert_eq!(hits.len(),1);
    assert_eq!(hits[0].kind,"GITHUB");
    assert_eq!(hits[0].project_id.as_deref(),Some(project.id.as_str()));
    GithubService::disable(&mut conn,&project.id,&binding.id).unwrap();
    assert!(arcadia_lib::services::SearchService::run(&conn,"SEARCH_MARKER",30).unwrap().is_empty());
}

#[test]
#[ignore = "outbound public GitHub QA only"]
fn live_public_github_endpoints_are_parsed_without_credentials() {
    let client=GithubClient::new().unwrap();
    for kind in ["ISSUE","PULL_REQUEST","COMMIT"] {
        let result=client.fetch_recent("octocat","Hello-World",kind);
        println!("{kind}: {:?}",result.as_ref().map(Vec::len));
        assert!(result.is_ok(),"public {kind} endpoint failed");
    }
}
