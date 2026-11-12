use crate::{domain::{AppError,AppResult},repositories::{github,history,project}};
use reqwest::{blocking::Client,StatusCode};
use rusqlite::{Connection,TransactionBehavior};
use serde::{Deserialize,Serialize};
use std::{collections::HashSet,io::Read,time::Duration};
use url::Url;
use uuid::Uuid;

// One page of 30 pull requests from an active repository is ~1 MB (each PR embeds repository objects).
const MAX_PAGE_BYTES:u64=3_145_728;
const MAX_ITEMS:usize=30;

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct GithubItem {
    pub external_id:String,
    pub kind:String,
    pub number:i64,
    pub title:String,
    pub state:String,
    pub html_url:String,
    pub updated_at:String,
}

#[derive(Debug,Clone,Copy,PartialEq,Eq)]
pub enum GithubError { InvalidInput,Transport,RateLimited,Unavailable,InvalidResponse }

#[derive(Deserialize)]
struct RawIssue {
    id:i64,
    number:i64,
    title:String,
    state:String,
    html_url:String,
    updated_at:String,
    #[serde(default)] pull_request:Option<serde_json::Value>,
}

#[derive(Deserialize)]
struct RawCommit {
    sha:String,
    html_url:String,
    commit:RawCommitDetail,
}
#[derive(Deserialize)]
struct RawCommitDetail { message:String,committer:RawCommitter }
#[derive(Deserialize)]
struct RawCommitter { date:String }

fn valid_segment(segment:&str,max:usize)->bool {
    !segment.is_empty()&&segment.len()<=max&&segment!="."&&segment!=".."&&
    segment.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.'))
}
fn valid_item(item:&GithubItem,owner:&str,repo:&str)->bool {
    let Ok(url)=Url::parse(&item.html_url) else { return false; };
    let segments:Vec<_>=url.path_segments().map(|parts|parts.collect()).unwrap_or_default();
    let expected=match item.kind.as_str() {"ISSUE"=>"issues","PULL_REQUEST"=>"pull","COMMIT"=>"commit",_=>return false};
    url.scheme()=="https"&&url.host_str()==Some("github.com")&&url.port().is_none()&&url.query().is_none()&&url.fragment().is_none()&&
    segments.len()==4&&segments[0].eq_ignore_ascii_case(owner)&&segments[1].eq_ignore_ascii_case(repo)&&segments[2]==expected&&
    item.external_id.len()<=128&&item.number>=0&&
    item.title.chars().count()<=240&&item.title.len()<=960&&!item.title.chars().any(char::is_control)&&
    item.state.len()<=32&&chrono::DateTime::parse_from_rfc3339(&item.updated_at).is_ok()
}

pub struct GithubClient { http:Client }
impl GithubClient {
    pub fn new()->Result<Self,GithubError> {
        let http={crate::infrastructure::http::init_tls();Client::builder()}.timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none())
            .user_agent("ArcadiaDesktop/0.1").build().map_err(|_|GithubError::Transport)?;
        Ok(Self{http})
    }
    pub fn parse_items(owner:&str,repo:&str,kind:&str,json:&str)->Result<Vec<GithubItem>,GithubError> {
        if !valid_segment(owner,39)||!valid_segment(repo,100)||json.len() as u64>MAX_PAGE_BYTES { return Err(GithubError::InvalidInput); }
        let items=match kind {
            "ISSUE"|"PULL_REQUEST"=> {
                let raw:Vec<RawIssue>=serde_json::from_str(json).map_err(|_|GithubError::InvalidResponse)?;
                if raw.len()>MAX_ITEMS { return Err(GithubError::InvalidResponse); }
                raw.into_iter().filter(|entry|kind!="ISSUE"||entry.pull_request.is_none()).map(|entry|GithubItem{
                    external_id:entry.id.to_string(),kind:kind.to_string(),number:entry.number,title:entry.title,
                    state:entry.state,html_url:entry.html_url,updated_at:entry.updated_at,
                }).collect::<Vec<_>>()
            }
            "COMMIT"=>{
                let raw:Vec<RawCommit>=serde_json::from_str(json).map_err(|_|GithubError::InvalidResponse)?;
                if raw.len()>MAX_ITEMS { return Err(GithubError::InvalidResponse); }
                raw.into_iter().map(|entry|GithubItem{
                    external_id:entry.sha,kind:kind.to_string(),number:0,
                    title:entry.commit.message.lines().next().unwrap_or("").to_string(),state:"PUBLISHED".into(),
                    html_url:entry.html_url,updated_at:entry.commit.committer.date,
                }).collect::<Vec<_>>()
            }
            _=>return Err(GithubError::InvalidInput),
        };
        if items.iter().any(|item|!valid_item(item,owner,repo)) { return Err(GithubError::InvalidResponse); }
        Ok(items)
    }
    /// Public repository metadata only. Authentication is a separate future connection step.
    pub fn recent_url(owner:&str,repo:&str,kind:&str)->Result<Url,GithubError> {
        if !valid_segment(owner,39)||!valid_segment(repo,100) { return Err(GithubError::InvalidInput); }
        let endpoint=match kind {"ISSUE"=>"issues","PULL_REQUEST"=>"pulls","COMMIT"=>"commits",_=>return Err(GithubError::InvalidInput)};
        let mut url=Url::parse("https://api.github.com/repos").expect("fixed GitHub endpoint");
        url.path_segments_mut().map_err(|_|GithubError::InvalidInput)?.push(owner).push(repo).push(endpoint);
        url.query_pairs_mut().append_pair("per_page","30").append_pair("page","1");
        if kind!="COMMIT" { url.query_pairs_mut().append_pair("state","all").append_pair("sort","updated").append_pair("direction","desc"); }
        Ok(url)
    }
    pub fn fetch_recent(&self,owner:&str,repo:&str,kind:&str)->Result<Vec<GithubItem>,GithubError> {
        let url=Self::recent_url(owner,repo,kind)?;
        let mut response=self.http.get(url).header("Accept","application/vnd.github+json").send().map_err(|_|GithubError::Transport)?;
        match response.status() {
            StatusCode::OK=>{},
            StatusCode::FORBIDDEN|StatusCode::TOO_MANY_REQUESTS=>return Err(GithubError::RateLimited),
            status if status.is_server_error()=>return Err(GithubError::Unavailable),
            _=>return Err(GithubError::InvalidResponse),
        }
        let mut body=Vec::new();
        response.by_ref().take(MAX_PAGE_BYTES+1).read_to_end(&mut body).map_err(|_|GithubError::Transport)?;
        if body.len() as u64>MAX_PAGE_BYTES { return Err(GithubError::InvalidResponse); }
        let body=std::str::from_utf8(&body).map_err(|_|GithubError::InvalidResponse)?;
        Self::parse_items(owner,repo,kind,body)
    }
}

pub struct GithubService;
impl GithubService {
    pub fn bind(conn:&mut Connection,project_id:&str,owner:&str,repo:&str)->AppResult<github::GithubBinding> {
        crate::domain::validation::id(project_id)?;
        if !valid_segment(owner,39)||!valid_segment(repo,100) { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let project=project::get(&tx,project_id)?.ok_or(AppError::NotFound)?;
        if project.status!="ACTIVE" { return Err(AppError::InvalidState); }
        if let Some(existing)=github::get_by_repo(&tx,project_id,owner,repo)? {
            if existing.status=="ACTIVE" { return Ok(existing); }
            let now=chrono::Utc::now().to_rfc3339();
            github::set_status(&tx,&existing.id,"ACTIVE",&now)?;
            history::record_change(&tx,"GITHUB_REPOSITORY_BOUND",Some(project_id),None,"Repositório público associado ao Project",&now)?;
            tx.commit()?;
            return Ok(github::GithubBinding{status:"ACTIVE".into(),..existing});
        }
        if github::list(&tx,project_id)?.len()>=20 { return Err(AppError::InvalidState); }
        let value=github::GithubBinding{id:Uuid::new_v4().to_string(),project_id:project_id.into(),owner:owner.into(),repo:repo.into(),status:"ACTIVE".into()};
        let now=chrono::Utc::now().to_rfc3339();
        github::insert(&tx,&value,&now)?;
        history::record_change(&tx,"GITHUB_REPOSITORY_BOUND",Some(project_id),None,"Repositório público associado ao Project",&now)?;
        tx.commit()?;
        Ok(value)
    }
    pub fn list(conn:&Connection,project_id:&str)->AppResult<Vec<github::GithubBinding>> {
        crate::domain::validation::id(project_id)?;
        if project::get(conn,project_id)?.is_none() { return Err(AppError::NotFound); }
        Ok(github::list(conn,project_id)?)
    }
    pub fn get_active(conn:&Connection,binding_id:&str)->AppResult<github::GithubBinding> {
        crate::domain::validation::id(binding_id)?;
        let binding=github::get(conn,binding_id)?.ok_or(AppError::NotFound)?;
        if binding.status!="ACTIVE"||project::get(conn,&binding.project_id)?.is_none_or(|p|p.status!="ACTIVE") { return Err(AppError::InvalidState); }
        Ok(binding)
    }
    pub fn list_items(conn:&Connection,project_id:&str,binding_id:&str)->AppResult<Vec<GithubItem>> {
        crate::domain::validation::id(project_id)?;
        crate::domain::validation::id(binding_id)?;
        let binding=github::get(conn,binding_id)?.ok_or(AppError::NotFound)?;
        if binding.project_id!=project_id { return Err(AppError::NotFound); }
        if binding.status!="ACTIVE" { return Ok(Vec::new()); }
        if project::get(conn,project_id)?.is_none_or(|p|p.status!="ACTIVE") { return Err(AppError::InvalidState); }
        Ok(github::list_items(conn,binding_id)?)
    }
    pub fn disable(conn:&mut Connection,project_id:&str,binding_id:&str)->AppResult<()> {
        crate::domain::validation::id(project_id)?;
        crate::domain::validation::id(binding_id)?;
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let binding=github::get(&tx,binding_id)?.ok_or(AppError::NotFound)?;
        if binding.project_id!=project_id { return Err(AppError::NotFound); }
        let now=chrono::Utc::now().to_rfc3339();
        if github::set_status(&tx,binding_id,"DISABLED",&now)?==1 {
            history::record_change(&tx,"GITHUB_REPOSITORY_UNBOUND",Some(project_id),None,"Associação pública do GitHub desativada",&now)?;
        }
        tx.commit()?;
        Ok(())
    }
    pub fn apply_recent(conn:&mut Connection,binding_id:&str,items:&[GithubItem])->AppResult<usize> {
        crate::domain::validation::id(binding_id)?;
        if items.len()>90 { return Err(AppError::InvalidInput); }
        let mut seen=HashSet::new();
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let binding=github::get(&tx,binding_id)?.ok_or(AppError::NotFound)?;
        if binding.status!="ACTIVE"||project::get(&tx,&binding.project_id)?.is_none_or(|project|project.status!="ACTIVE") { return Err(AppError::InvalidState); }
        for item in items {
            if !valid_item(item,&binding.owner,&binding.repo)||!seen.insert((item.kind.as_str(),item.external_id.as_str())) { return Err(AppError::InvalidInput); }
        }
        let now=chrono::Utc::now().to_rfc3339();
        github::upsert_items(&tx,binding_id,items,&now)?;
        if !items.is_empty() { history::record_change(&tx,"GITHUB_PUBLIC_SYNC",Some(&binding.project_id),None,"Atividade pública do GitHub atualizada",&now)?; }
        tx.commit()?;
        Ok(items.len())
    }
}
