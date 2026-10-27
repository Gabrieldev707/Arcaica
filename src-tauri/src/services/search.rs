use crate::domain::{AppError, AppResult};
use crate::repositories::search::{self, SearchHit};
use rusqlite::Connection;

pub struct SearchService;

impl SearchService {
    pub fn run(conn: &Connection, query: &str, limit: i64) -> AppResult<Vec<SearchHit>> {
        let query = query.trim();
        if query.is_empty()
            || query.chars().count() > 120
            || query.len() > 480
            || query.chars().any(char::is_control)
            || !(1..=50).contains(&limit)
        {
            return Err(AppError::InvalidInput);
        }
        let mut hits=search::search(conn,query,limit)?;
        for hit in &mut hits{if hit.kind=="PROJECT"{hit.index_coverage=super::index_coverage::IndexCoverageService::for_project(conn,crate::domain::access::LOCAL_USER,&hit.id)?}}
        Ok(hits)
    }
}
