use crate::services::{google_auth::{GoogleAuthError,GoogleTokenClient,GoogleTokenResponse},google_oauth::GoogleOAuthAttempt};
use chrono::{DateTime, Local, NaiveDate, TimeZone, Utc};
use reqwest::{blocking::Client, StatusCode};
use serde::Deserialize;
use std::{io::Read, time::Duration};
use url::Url;
const EVENTS_ENDPOINT:&str="https://www.googleapis.com/calendar/v3/calendars/primary/events";
const MAX_BODY_BYTES:u64=8*1024*1024;
const MAX_PAGES:usize=100;

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
pub enum GoogleCalendarError {
    InvalidConfig, Transport, AuthRequired, PermissionDenied,
    RateLimited, ServerUnavailable, InvalidResponse, SyncTokenExpired, TooManyPages,
}

impl From<GoogleAuthError> for GoogleCalendarError {
    fn from(error:GoogleAuthError)->Self {
        match error {
            GoogleAuthError::InvalidConfig=>Self::InvalidConfig,
            GoogleAuthError::Transport=>Self::Transport,
            GoogleAuthError::AuthRequired=>Self::AuthRequired,
        GoogleAuthError::RateLimited=>Self::RateLimited,
            GoogleAuthError::ServerUnavailable=>Self::ServerUnavailable,
            GoogleAuthError::InvalidResponse=>Self::InvalidResponse,
        }
    }
}

#[derive(Clone,Debug,Eq,PartialEq)]
pub enum CalendarChange {
    Upsert {
        external_id:String, etag:Option<String>, title:String,
        starts_at:String, ends_at:String, all_day:bool,
    },
    Cancelled { external_id:String },
}

#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct EventsPage {
    #[serde(default)] items:Vec<RawEvent>,
    next_page_token:Option<String>,
    next_sync_token:Option<String>,
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct RawEvent {
    id:String, etag:Option<String>, status:Option<String>,
    summary:Option<String>, start:Option<RawTime>, end:Option<RawTime>,
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct RawTime { date_time:Option<String>, date:Option<String> }

pub struct CalendarSyncBatch { pub changes:Vec<CalendarChange>, pub next_sync_token:String }

pub struct GoogleCalendarClient { auth:GoogleTokenClient, http:Client }
impl GoogleCalendarClient {
    pub fn new(client_id:&str)->Result<Self,GoogleCalendarError> {
        let auth=GoogleTokenClient::new(client_id)?;
        let http={crate::infrastructure::http::init_tls();Client::builder()}
            .timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none())
            .user_agent("ArcadiaDesktop/0.1")
            .build().map_err(|_|GoogleCalendarError::Transport)?;
        Ok(Self{auth,http})
    }

    pub fn exchange_code(&self, attempt:&GoogleOAuthAttempt, code:&str)->Result<GoogleTokenResponse,GoogleCalendarError> {
        self.auth.exchange_code(attempt,code).map_err(Into::into)
    }

    pub fn refresh(&self, refresh_token:&str)->Result<GoogleTokenResponse,GoogleCalendarError> {
        self.auth.refresh(refresh_token).map_err(Into::into)
    }

    pub fn health(&self, access_token:&str)->Result<(),GoogleCalendarError> {
        let mut url=Url::parse(EVENTS_ENDPOINT).expect("fixed Google Calendar endpoint");
        url.query_pairs_mut().append_pair("maxResults","1");
        let response=self.http.get(url).bearer_auth(access_token).send().map_err(|_|GoogleCalendarError::Transport)?;
        classify_status(response.status())
    }

    /// Fetches a complete bounded page sequence. The repository commits only
    /// after `nextSyncToken` is received, so partial pages never advance state.
    pub fn list_changes(&self, access_token:&str, sync_token:Option<&str>)->Result<CalendarSyncBatch,GoogleCalendarError> {
        let mut changes=Vec::new();
        let mut page_token:Option<String>=None;
        for _ in 0..MAX_PAGES {
            let mut url=Url::parse(EVENTS_ENDPOINT).expect("fixed Google Calendar endpoint");
            {
                let mut query=url.query_pairs_mut();
                query.append_pair("maxResults","250").append_pair("showDeleted","true");
                if let Some(token)=sync_token { query.append_pair("syncToken",token); }
                if let Some(token)=&page_token { query.append_pair("pageToken",token); }
            }
            let response=self.http.get(url).bearer_auth(access_token).send().map_err(|_|GoogleCalendarError::Transport)?;
            classify_status(response.status())?;
            let page:EventsPage=bounded_json(response)?;
            for raw in page.items { changes.push(normalize(raw)?); }
            if let Some(next)=page.next_page_token {
                if next.len()>4096 || next.is_empty() { return Err(GoogleCalendarError::InvalidResponse); }
                page_token=Some(next);
                continue;
            }
            let next_sync_token=page.next_sync_token.filter(|s|!s.is_empty()&&s.len()<=8192).ok_or(GoogleCalendarError::InvalidResponse)?;
            return Ok(CalendarSyncBatch{changes,next_sync_token});
        }
        Err(GoogleCalendarError::TooManyPages)
    }
}

fn classify_status(status:StatusCode)->Result<(),GoogleCalendarError> {
    match status {
        StatusCode::OK => Ok(()),
        StatusCode::GONE => Err(GoogleCalendarError::SyncTokenExpired),
        StatusCode::UNAUTHORIZED => Err(GoogleCalendarError::AuthRequired),
        StatusCode::FORBIDDEN => Err(GoogleCalendarError::PermissionDenied),
        StatusCode::TOO_MANY_REQUESTS => Err(GoogleCalendarError::RateLimited),
        s if s.is_server_error() => Err(GoogleCalendarError::ServerUnavailable),
        _ => Err(GoogleCalendarError::InvalidResponse),
    }
}

fn bounded_json<T:serde::de::DeserializeOwned>(mut response:reqwest::blocking::Response)->Result<T,GoogleCalendarError> {
    let mut bytes=zeroize::Zeroizing::new(Vec::new());
    response.by_ref().take(MAX_BODY_BYTES+1).read_to_end(&mut bytes).map_err(|_|GoogleCalendarError::Transport)?;
    if bytes.len() as u64>MAX_BODY_BYTES { return Err(GoogleCalendarError::InvalidResponse); }
    serde_json::from_slice(&bytes).map_err(|_|GoogleCalendarError::InvalidResponse)
}

fn normalize(raw:RawEvent)->Result<CalendarChange,GoogleCalendarError> {
    if raw.id.is_empty() || raw.id.len()>1024 || raw.id.chars().any(char::is_control) { return Err(GoogleCalendarError::InvalidResponse); }
    if raw.status.as_deref()==Some("cancelled") { return Ok(CalendarChange::Cancelled{external_id:raw.id}); }
    let start=raw.start.ok_or(GoogleCalendarError::InvalidResponse)?;
    let end=raw.end.ok_or(GoogleCalendarError::InvalidResponse)?;
    let all_day=start.date.is_some();
    let starts_at=normalize_time(start)?;
    let ends_at=normalize_time(end)?;
    if starts_at>=ends_at { return Err(GoogleCalendarError::InvalidResponse); }
    let mut title=raw.summary.unwrap_or_else(||"(Sem título)".into());
    title=title.chars().take(240).collect();
    Ok(CalendarChange::Upsert{external_id:raw.id,etag:raw.etag,title,starts_at,ends_at,all_day})
}

fn normalize_time(raw:RawTime)->Result<String,GoogleCalendarError> {
    if let Some(value)=raw.date_time {
        let parsed=DateTime::parse_from_rfc3339(&value).map_err(|_|GoogleCalendarError::InvalidResponse)?;
        return Ok(parsed.with_timezone(&Utc).to_rfc3339());
    }
    let date=NaiveDate::parse_from_str(raw.date.as_deref().ok_or(GoogleCalendarError::InvalidResponse)?,"%Y-%m-%d").map_err(|_|GoogleCalendarError::InvalidResponse)?;
    let midnight=date.and_hms_opt(0,0,0).ok_or(GoogleCalendarError::InvalidResponse)?;
    Local.from_local_datetime(&midnight).earliest().map(|value|value.with_timezone(&Utc).to_rfc3339()).ok_or(GoogleCalendarError::InvalidResponse)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn event_normalization_handles_timed_all_day_and_tombstone() {
        let timed:RawEvent=serde_json::from_str(r#"{"id":"event-1","summary":"Review","start":{"dateTime":"2026-10-13T10:00:00-03:00"},"end":{"dateTime":"2026-10-13T11:00:00-03:00"}}"#).unwrap();
        assert!(matches!(normalize(timed).unwrap(),CalendarChange::Upsert{starts_at,..} if starts_at.starts_with("2026-10-13T13:00:00")));
        let all_day:RawEvent=serde_json::from_str(r#"{"id":"event-2","start":{"date":"2026-10-13"},"end":{"date":"2026-10-14"}}"#).unwrap();
        assert!(matches!(normalize(all_day).unwrap(),CalendarChange::Upsert{all_day:true,..}));
        let cancelled:RawEvent=serde_json::from_str(r#"{"id":"event-3","status":"cancelled"}"#).unwrap();
        assert_eq!(normalize(cancelled).unwrap(),CalendarChange::Cancelled{external_id:"event-3".into()});
    }
    #[test]
    fn bad_event_does_not_become_a_visible_calendar_item() {
        let invalid:RawEvent=serde_json::from_str(r#"{"id":"event","start":{"dateTime":"2026-10-13T11:00:00Z"},"end":{"dateTime":"2026-10-13T10:00:00Z"}}"#).unwrap();
        assert_eq!(normalize(invalid).unwrap_err(),GoogleCalendarError::InvalidResponse);
    }
}
