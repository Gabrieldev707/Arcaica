use crate::{domain::{access::LOCAL_USER,project_memory::{ConnectProjectInput,ProjectMemoryStatus,ProjectMemorySource},workspace::SourceInput,AppError,AppResult},repositories::{workspace,monitoring,workspace_index,project,history},services::{access::AccessService,workspace::WorkspaceService,index_coverage::IndexCoverageService,ProjectService}};
use rusqlite::{Connection,TransactionBehavior};
pub struct ProjectMemoryService;
impl ProjectMemoryService{
 pub fn detach(c:&mut Connection,actor:&str,project_id:&str,source_id:&str,expected_updated_at:&str,expected_revision:i64)->AppResult<ProjectMemoryStatus>{
  AccessService::user(c,actor)?;crate::domain::validation::id(project_id)?;crate::domain::validation::id(source_id)?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
  super::validation::editable_project(&tx,project_id)?;
  let source=workspace::get(&tx,source_id)?.ok_or(AppError::NotFound)?;
  crate::domain::validation::revision(&source.updated_at,expected_updated_at)?;
  if source.policy_revision!=expected_revision||!source.project_ids.iter().any(|p|p==project_id){return Err(AppError::Conflict)}
  let now=chrono::Utc::now().to_rfc3339();
  if !workspace::unbind_project(&tx,source_id,project_id,&now)?{return Err(AppError::Conflict)}
  crate::repositories::access::detach_project_source(&tx,source_id,project_id,&now)?;
  tx.execute("UPDATE discovered_projects SET state='DETECTED',project_id=NULL,source_id=NULL,updated_at=?3 WHERE project_id=?1 AND source_id=?2",rusqlite::params![project_id,source_id,now])?;
  history::record_change(&tx,"PROJECT_SOURCE_DETACHED",Some(project_id),None,"Pasta desvinculada deste Project; fonte global preservada",&now)?;
  let result=Self::status(&tx,actor,project_id)?;tx.commit()?;Ok(result)
 }
 pub fn connect(c:&mut Connection,actor:&str,input:&ConnectProjectInput)->AppResult<ProjectMemoryStatus>{
  AccessService::user(c,actor)?;
  if input.selected_path.is_empty()||input.selected_path.len()>4096||input.project_id.is_some()==input.project_name.is_some(){return Err(AppError::InvalidInput)}
  if let Some(id)=&input.project_id{crate::domain::validation::id(id)?;super::validation::editable_project(c,id)?;}
  if input.project_name.as_ref().is_some_and(|n|!crate::domain::valid_name(n)){return Err(AppError::InvalidInput)}
  let caps=vec!["workspace.discover".into(),"workspace.index".into(),"workspace.read".into()];
  let (mut source,_guard)=WorkspaceService::prepare(&SourceInput{display_name:input.project_name.clone().unwrap_or("Pasta do Project".into()),selected_path:input.selected_path.clone(),project_ids:vec![],capabilities:caps.clone()})?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
  let registered=workspace::at_path(&tx,&source.canonical_path)?;
  if let Some(s)=&registered{
   if s.file_identity!=source.file_identity||s.volume!=source.volume{return Err(AppError::SourceChanged)}
   if s.status!="ENABLED"{return Err(AppError::PermissionDenied)}
   for cap in &caps{AccessService::require(&tx,actor,cap,&s.id,None)?;}
  }
  let monitor=registered.as_ref().map(|s|monitoring::get(&tx,&s.id)).transpose()?.flatten();
  if monitor.as_ref().is_some_and(|m|m.mode!="INDEX"){return Err(AppError::Conflict)}
  if monitor.is_none()&&monitoring::enabled_count(&tx)? >=16{return Err(AppError::Conflict)}
  // A lost response or double submit to the same folder/name must not create another Project.
  let target=if let Some(id)=&input.project_id{super::validation::editable_project(&tx,id)?;id.clone()}else{
   let name=input.project_name.as_deref().ok_or(AppError::InvalidInput)?.trim();
   let linked=registered.as_ref().map(|s|s.project_ids.clone()).unwrap_or_default();
   let matching=linked.iter().map(|id|project::get(&tx,id)).collect::<rusqlite::Result<Vec<_>>>()?.into_iter().flatten().filter(|p|p.name==name).collect::<Vec<_>>();
   match matching.len(){0=>ProjectService::create_in(&tx,name,&[],None)?.id,1=>{super::validation::editable_project(&tx,&matching[0].id)?;matching[0].id.clone()},_=>return Err(AppError::Conflict)}
  };
  let already=registered.as_ref().is_some_and(|s|s.project_ids.contains(&target));
  if already{let s=registered.as_ref().unwrap();for cap in &caps{AccessService::require(&tx,actor,cap,&s.id,Some(&target))?;}}
  let now=chrono::Utc::now().to_rfc3339();
  if let Some(s)=registered{if !already{WorkspaceService::attach_project_in(&tx,&s,&target,&caps,&now)?;}source=s;}else{source.project_ids=vec![target.clone()];WorkspaceService::insert_prepared(&tx,&source,&caps)?;}
  if monitor.is_none(){monitoring::insert(&tx,&source.id,"INDEX",&now)?;}
  if !already||monitor.is_none(){history::record_change(&tx,"PROJECT_MEMORY_CONNECTED",Some(&target),None,"Project conectado à memória local",&now)?;}
  let result=Self::status(&tx,actor,&target)?;tx.commit()?;Ok(result)
 }
 pub fn status(c:&Connection,actor:&str,id:&str)->AppResult<ProjectMemoryStatus>{
  AccessService::user(c,actor)?;crate::domain::validation::id(id)?;super::validation::editable_project(c,id)?;
  let project=ProjectService::get(c,id)?;let mut sources=Vec::new();
  for source in workspace::list(c)?.into_iter().filter(|s|s.project_ids.iter().any(|p|p==id)){
   let can_read=AccessService::require(c,actor,"workspace.read",&source.id,Some(id)).is_ok();
   let can_index=AccessService::require(c,actor,"workspace.index",&source.id,None).is_ok();
   let coverage=IndexCoverageService::for_source(c,actor,&source.id,Some(id))?;
   sources.push(ProjectMemorySource{monitor:monitoring::get(c,&source.id)?,job:if can_read{workspace_index::latest_for_source(c,&source.id)?}else{None},source,coverage,can_read,can_index});
  }
  Ok(ProjectMemoryStatus{project,sources,coverage:IndexCoverageService::for_project(c,LOCAL_USER,id)?})
 }
 pub fn retry(c:&mut Connection,actor:&str,id:&str,expected:i64)->AppResult<crate::domain::monitoring::WorkspaceMonitor>{
  AccessService::user(c,actor)?;crate::domain::validation::id(id)?;AccessService::require(c,actor,"workspace.index",id,None)?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;let m=monitoring::get(&tx,id)?.ok_or(AppError::NotFound)?;
  if m.mode!="INDEX"||m.revision!=expected{return Err(AppError::Conflict)}
  if let Some(job)=workspace_index::latest_for_source(&tx,id)?{if ["QUEUED","RUNNING"].contains(&job.state.as_str()){return Err(AppError::Conflict)}}
  if !m.enabled&&monitoring::enabled_count(&tx)? >=16{return Err(AppError::Conflict)}
  let now=chrono::Utc::now().to_rfc3339();monitoring::retry(&tx,id,&now)?;history::record_change(&tx,"PROJECT_MEMORY_RETRY",None,None,"Reindexação local solicitada explicitamente",&now)?;let result=monitoring::get(&tx,id)?.ok_or(AppError::Internal)?;tx.commit()?;Ok(result)
 }
}
