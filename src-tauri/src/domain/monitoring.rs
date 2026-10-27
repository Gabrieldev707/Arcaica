use serde::{Deserialize,Serialize};
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct WorkspaceMonitor{
 pub source_id:String,pub mode:String,pub enabled:bool,pub revision:i64,pub state:String,
 pub fingerprint:Option<String>,pub last_checked_at:Option<String>,pub job_id:Option<String>,
 pub last_error_code:Option<String>,pub updated_at:String,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct DiscoveredProject{
 pub id:String,pub root_source_id:String,pub relative_path:String,pub display_name:String,
 pub file_identity:String,pub marker:String,pub state:String,pub project_id:Option<String>,
 pub source_id:Option<String>,pub updated_at:String,pub blocked_reason:Option<String>,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ProjectAssociation{pub project_id:String,pub source_id:String}
