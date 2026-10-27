use serde::{Deserialize,Serialize};
use super::{Project,workspace::{WorkspaceSource,IndexProgress},monitoring::WorkspaceMonitor,index_coverage::IndexCoverage};
#[derive(Debug,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct ConnectProjectInput{pub selected_path:String,pub project_id:Option<String>,pub project_name:Option<String>}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ProjectMemorySource{pub source:WorkspaceSource,pub monitor:Option<WorkspaceMonitor>,pub job:Option<IndexProgress>,pub coverage:Option<IndexCoverage>,pub can_read:bool,pub can_index:bool}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ProjectMemoryStatus{pub project:Project,pub sources:Vec<ProjectMemorySource>,pub coverage:Option<IndexCoverage>}
