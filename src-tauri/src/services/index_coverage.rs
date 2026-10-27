use crate::{domain::{index_coverage::{IndexCoverage,IndexState},permission::Decision,AppResult},repositories::index_coverage::{self as repo,CoverageRow},services::access::AccessService};
use rusqlite::Connection;
pub struct IndexCoverageService;
fn state(r:&CoverageRow)->IndexState{
 use IndexState::*;
 match r.job_state.as_deref(){Some("QUEUED")=>return Queued,Some("RUNNING")=>return Indexing,_=>{}}
 if r.monitor_mode.as_deref()==Some("INDEX"){
  if r.monitor_enabled==Some(false){return Paused}
  if r.monitor_state.as_deref()==Some("UNAVAILABLE"){return Unavailable}
 }
 if r.job_state.as_deref()==Some("INTERRUPTED"){return Interrupted}
 if r.job_revision.is_some_and(|rev|rev!=r.source_revision){return Partial}
 let monitor_current=r.monitor_updated.as_deref()>=r.job_updated.as_deref();
 if r.monitor_mode.as_deref()==Some("INDEX")&&monitor_current{match r.monitor_state.as_deref(){Some("PARTIAL")=>return Partial,Some("PENDING")=>return Queued,Some("INDEXING")=>return Indexing,_=>{}}}
 if r.unsupported>0{return Partial}
 match r.job_state.as_deref(){Some("COMPLETE")=>Updated,Some("PAUSED") if r.job_error.is_some()=>Partial,Some("PAUSED")=>Paused,Some("CANCELLED"|"FAILED")=>Partial,_=>NotIndexed}
}
impl IndexCoverageService{
 fn read(c:&Connection,subject:&str,source:Option<&str>,project:Option<&str>)->AppResult<Option<IndexCoverage>>{
  let mut result:Option<IndexCoverage>=None;
  for r in repo::rows(c,source,project)?{
   // Permission decision precedes status/count publication. ASK never implies read.
   if AccessService::evaluate(c,subject,"workspace.read",&r.id,project)?!=Decision::Allow{continue}
   let mut r=r;let (indexed,unsupported)=repo::counts(c,&r.id)?;r.indexed=indexed;r.unsupported=unsupported;let current=state(&r);let partial=matches!(current,IndexState::Partial|IndexState::Paused|IndexState::Interrupted|IndexState::Unavailable);
   let checked=if r.monitor_updated.as_deref()>=r.job_updated.as_deref(){r.checked_at.clone().or(r.job_updated.clone())}else{r.job_updated.clone()};
   let combined=result.get_or_insert(IndexCoverage{state:current.clone(),source_count:0,indexed_documents:0,unsupported_documents:0,partial_sources:0,monitored_sources:0,checked_at:None});
   if current.priority()>combined.state.priority(){combined.state=current}
   combined.source_count+=1;combined.indexed_documents+=r.indexed;combined.unsupported_documents+=r.unsupported;combined.partial_sources+=usize::from(partial);combined.monitored_sources+=usize::from(r.monitor_mode.as_deref()==Some("INDEX")&&r.monitor_enabled==Some(true));
   combined.checked_at=combined.checked_at.take().max(checked);
  }Ok(result)
 }
 pub fn for_project(c:&Connection,subject:&str,project:&str)->AppResult<Option<IndexCoverage>>{Self::read(c,subject,None,Some(project))}
 pub fn for_source(c:&Connection,subject:&str,source:&str,project:Option<&str>)->AppResult<Option<IndexCoverage>>{Self::read(c,subject,Some(source),project)}
}

