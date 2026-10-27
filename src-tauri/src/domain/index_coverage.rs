use serde::{Deserialize,Serialize};
#[derive(Debug,Clone,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="SCREAMING_SNAKE_CASE")]
pub enum IndexState {NotIndexed,Queued,Indexing,Updated,Partial,Paused,Interrupted,Unavailable}
impl IndexState {pub fn priority(&self)->u8{match self{Self::Indexing=>8,Self::Queued=>7,Self::Unavailable=>6,Self::Interrupted=>5,Self::Partial=>4,Self::Paused=>3,Self::NotIndexed=>2,Self::Updated=>1}}}
#[derive(Debug,Clone,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="camelCase")]
pub struct IndexCoverage {
 pub state:IndexState,
 pub source_count:usize,
 pub indexed_documents:i64,
 pub unsupported_documents:i64,
 pub partial_sources:usize,
 pub monitored_sources:usize,
 pub checked_at:Option<String>,
}
