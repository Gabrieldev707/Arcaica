use crate::{db::Db,domain::{access::LOCAL_USER,monitoring::{WorkspaceMonitor,DiscoveredProject,ProjectAssociation},workspace::{SourceInput,WorkspaceSource},AppError,AppResult},infrastructure::{filesystem,project_discovery,file_inventory},repositories::{monitoring as repo,workspace,workspace_index,history},services::{access::AccessService,workspace::WorkspaceService,indexer::Indexer,ProjectService}};
use rusqlite::{Connection,TransactionBehavior};
static SCAN:tokio::sync::Semaphore=tokio::sync::Semaphore::const_new(1);
pub struct MonitoringService;
impl MonitoringService{
 pub fn list(c:&Connection)->AppResult<Vec<WorkspaceMonitor>>{AccessService::user(c,LOCAL_USER)?;Ok(repo::list(c)?)}
 pub fn candidates(c:&Connection,root:&str)->AppResult<Vec<DiscoveredProject>>{crate::domain::validation::id(root)?;AccessService::require(c,LOCAL_USER,"workspace.discover",root,None)?;let source=workspace::get(c,root)?.ok_or(AppError::NotFound)?;let mut rows=repo::candidates(c,root)?;
  for candidate in &mut rows{if candidate.state!="DETECTED"{continue}let path=std::path::Path::new(&source.canonical_path).join(&candidate.relative_path);if let Some(existing)=workspace::at_path(c,path.to_str().ok_or(AppError::InvalidInput)?)?{candidate.blocked_reason=if existing.file_identity.as_deref()!=Some(candidate.file_identity.as_str()){Some("SOURCE_IDENTITY_CHANGED".into())}else if existing.status!="ENABLED"{Some("SOURCE_DISABLED".into())}else if repo::get(c,&existing.id)?.is_some_and(|m|m.mode=="DISCOVERY"){Some("ALREADY_DISCOVERY_ROOT".into())}else{None}}}Ok(rows)
 }
 fn current(c:&Connection,id:&str,revision:Option<i64>)->AppResult<(WorkspaceMonitor,WorkspaceSource)>{
  crate::domain::validation::id(id)?;let m=repo::get(c,id)?.ok_or(AppError::NotFound)?;if !m.enabled||revision.is_some_and(|r|r!=m.revision){return Err(AppError::Conflict)}
  AccessService::require(c,LOCAL_USER,if m.mode=="DISCOVERY"{"workspace.discover"}else{"workspace.index"},id,None)?;
  let s=workspace::get(c,id)?.ok_or(AppError::NotFound)?;Ok((m,s))
 }
 pub fn register_root(c:&mut Connection,name:&str,path:&str)->AppResult<WorkspaceMonitor>{
  AccessService::user(c,LOCAL_USER)?;let caps=vec!["workspace.discover".into()];let (s,_guard)=WorkspaceService::prepare(&SourceInput{display_name:name.into(),selected_path:path.into(),project_ids:vec![],capabilities:caps.clone()})?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;if repo::enabled_count(&tx)? >=16{return Err(AppError::Conflict)}WorkspaceService::insert_prepared(&tx,&s,&caps)?;repo::insert(&tx,&s.id,"DISCOVERY",&s.created_at)?;history::record_change(&tx,"DISCOVERY_ROOT_REGISTERED",None,None,"Área de descoberta cadastrada",&s.created_at)?;let m=repo::get(&tx,&s.id)?.ok_or(AppError::Internal)?;tx.commit()?;Ok(m)
 }
 pub fn set_enabled(c:&mut Connection,id:&str,on:bool)->AppResult<WorkspaceMonitor>{
  crate::domain::validation::id(id)?;AccessService::user(c,LOCAL_USER)?;let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;let m=repo::get(&tx,id)?.ok_or(AppError::NotFound)?;
  if on{AccessService::require(&tx,LOCAL_USER,if m.mode=="DISCOVERY"{"workspace.discover"}else{"workspace.index"},id,None)?;if !m.enabled&&repo::enabled_count(&tx)? >=16{return Err(AppError::Conflict)}}
  let now=chrono::Utc::now().to_rfc3339();repo::enable(&tx,id,on,&now)?;
  let mut stop_job=None;
  if !on{
   let latest=workspace_index::latest_for_source(&tx,id)?;
   let job=latest.filter(|j|["QUEUED","RUNNING"].contains(&j.state.as_str()));
   if let Some(j)=job{workspace_index::state(&tx,&j.job_id,"PAUSED",None,&now)?;repo::outcome(&tx,id,"PAUSED",None,m.fingerprint.as_deref(),Some(&j.job_id),&now)?;stop_job=Some(j.job_id)}
  }
  history::record_change(&tx,"WORKSPACE_MONITOR_CHANGED",None,None,if on{"Acompanhamento local ativado"}else{"Acompanhamento local pausado"},&now)?;let result=repo::get(&tx,id)?.ok_or(AppError::Internal)?;tx.commit()?;if let Some(job)=stop_job{crate::runtime::index_jobs::IndexLease::stop(&job)}Ok(result)
 }
 pub fn ignore(c:&mut Connection,id:&str)->AppResult<()>{crate::domain::validation::id(id)?;let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;let candidate=repo::candidate_by_id(&tx,id)?.ok_or(AppError::NotFound)?;Self::current(&tx,&candidate.root_source_id,None)?;if candidate.project_id.is_some(){return Err(AppError::Conflict)}let now=chrono::Utc::now().to_rfc3339();repo::ignore(&tx,id,&now)?;history::record_change(&tx,"PROJECT_DISCOVERY_IGNORED",None,None,"Pasta ignorada na descoberta",&now)?;tx.commit()?;Ok(())}
 pub fn associate(c:&mut Connection,id:&str,existing:Option<&str>,name:&str,expected:&str)->AppResult<ProjectAssociation>{
  crate::domain::validation::id(id)?;if let Some(p)=existing{crate::domain::validation::id(p)?}AccessService::user(c,LOCAL_USER)?;
  let candidate=repo::candidate_by_id(c,id)?.ok_or(AppError::NotFound)?;let (m,root)=Self::current(c,&candidate.root_source_id,None)?;
  if candidate.state=="ASSOCIATED"{let project=candidate.project_id.ok_or(AppError::Conflict)?;let source=candidate.source_id.ok_or(AppError::Conflict)?;if existing.is_some_and(|p|p!=project){return Err(AppError::Conflict)}super::validation::editable_project(c,&project)?;let s=workspace::get(c,&source)?.ok_or(AppError::NotFound)?;filesystem::open_source(&s)?;return Ok(ProjectAssociation{project_id:project,source_id:source})}
  if candidate.state!="DETECTED"||candidate.updated_at!=expected{return Err(AppError::Conflict)}
  let root_guard=filesystem::open_source(&root)?;let child=root_guard.child(&candidate.relative_path,true)?;if child.identity!=candidate.file_identity{return Err(AppError::SourceChanged)}
  let caps=vec!["workspace.discover".into(),"workspace.index".into(),"workspace.read".into()];
  let (mut source,_guard)=WorkspaceService::prepare(&SourceInput{display_name:candidate.display_name.clone(),selected_path:child.path.to_str().ok_or(AppError::InvalidInput)?.into(),project_ids:vec![],capabilities:caps.clone()})?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;Self::current(&tx,&root.id,Some(m.revision))?;let fresh=repo::candidate_by_id(&tx,id)?.ok_or(AppError::NotFound)?;if fresh.state!="DETECTED"||fresh.updated_at!=expected{return Err(AppError::Conflict)}
  let registered=workspace::at_path(&tx,&source.canonical_path)?;if let Some(registered)=&registered{if registered.file_identity!=source.file_identity{return Err(AppError::SourceChanged)}if registered.status!="ENABLED"{return Err(AppError::PermissionDenied)}}
  let old_monitor=registered.as_ref().map(|s|repo::get(&tx,&s.id)).transpose()?.flatten();if old_monitor.as_ref().is_some_and(|m|m.mode!="INDEX"){return Err(AppError::Conflict)}if !old_monitor.as_ref().is_some_and(|m|m.enabled)&&repo::enabled_count(&tx)? >=16{return Err(AppError::Conflict)}
  let project=if let Some(p)=existing{super::validation::editable_project(&tx,p)?;p.into()}else{ProjectService::create_in(&tx,name,&[],None)?.id};
  let associated_at=chrono::Utc::now().to_rfc3339();
  if let Some(registered)=registered{WorkspaceService::attach_project_in(&tx,&registered,&project,&caps,&associated_at)?;source=registered}else{source.project_ids=vec![project.clone()];WorkspaceService::insert_prepared(&tx,&source,&caps)?;}
  if let Some(m)=old_monitor{if !m.enabled{repo::enable(&tx,&source.id,true,&associated_at)?}}else{repo::insert(&tx,&source.id,"INDEX",&associated_at)?;}repo::associate(&tx,id,&project,&source.id,&associated_at)?;
  history::record_change(&tx,"PROJECT_DISCOVERY_ASSOCIATED",Some(&project),None,"Pasta associada ao Project",&associated_at)?;tx.commit()?;Ok(ProjectAssociation{project_id:project,source_id:source.id})
 }
 pub async fn tick(db:Db)->AppResult<bool>{Self::tick_with_hint(db,||{}).await}
 pub async fn tick_with_hint(db:Db,notify:impl Fn()+Send+Sync)->AppResult<bool>{let id=db.run_service(|c|Ok(repo::due(c)?)).await?;if let Some(id)=id{Self::scan_with_hint(db,id,notify).await?;Ok(true)}else{Ok(false)}}
 pub async fn scan(db:Db,id:String)->AppResult<WorkspaceMonitor>{Self::scan_with_hint(db,id,||{}).await}
 pub async fn scan_with_hint(db:Db,id:String,notify:impl Fn()+Send+Sync)->AppResult<WorkspaceMonitor>{
  let _permit=SCAN.try_acquire().map_err(|_|AppError::Conflict)?;
  let key=id.clone();let (m,source)=db.run_service(move|c|{crate::domain::validation::id(&key)?;let m=repo::get(c,&key)?.ok_or(AppError::NotFound)?;if !m.enabled{return Err(AppError::Conflict)}let s=workspace::get(c,&key)?.ok_or(AppError::NotFound)?;Ok((m,s))}).await?;
  let result=Self::scan_checked(db.clone(),m.clone(),source,notify).await;
  if let Err(error)=&result{if !matches!(error,AppError::Conflict){let key=id.clone();let revision=m.revision;let code=if matches!(error,AppError::PermissionDenied){"ACCESS_REVOKED"}else{"SOURCE_UNAVAILABLE"};let _=db.run_service(move|c|{if let Some(current)=repo::get(c,&key)?{if current.enabled&&current.revision==revision{repo::outcome(c,&key,"UNAVAILABLE",Some(code),None,current.job_id.as_deref(),&chrono::Utc::now().to_rfc3339())?}}Ok(())}).await;}}
  result
 }
 async fn scan_checked(db:Db,m:WorkspaceMonitor,source:WorkspaceSource,notify:impl Fn()+Send+Sync)->AppResult<WorkspaceMonitor>{
  let key=source.id.clone();let revision=m.revision;db.run_service(move|c|{Self::current(c,&key,Some(revision))?;Ok(())}).await?;
  let src=source.clone();
  if m.mode=="DISCOVERY"{
   let found=tokio::task::spawn_blocking(move||project_discovery::scan(&src)).await.map_err(|_|AppError::Internal)??;
   return db.run_service(move|c|{let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;Self::current(&tx,&source.id,Some(m.revision))?;let now=chrono::Utc::now().to_rfc3339();let scan=uuid::Uuid::new_v4().to_string();let before=repo::candidates(&tx,&source.id)?;
    let mut partial=found.partial;for p in &found.projects{if !repo::observe(&tx,&source.id,&p.path,&p.name,&p.identity,&p.marker,&scan,&now)?{partial=true}}if !partial{repo::missing(&tx,&source.id,&scan,&now)?}
    let after=repo::candidates(&tx,&source.id)?;let changed=before.len()!=after.len()||before.iter().zip(&after).any(|(a,b)|a.id!=b.id||a.state!=b.state||a.file_identity!=b.file_identity);
    repo::outcome(&tx,&source.id,if partial{"PARTIAL"}else{"UPDATED"},if partial{Some("PARTIAL_COVERAGE")}else{None},None,None,&now)?;if changed{history::record_change(&tx,"PROJECTS_DISCOVERED",None,None,"Descoberta local atualizada",&now)?;}let result=repo::get(&tx,&source.id)?.ok_or(AppError::Internal)?;tx.commit()?;drop(found);Ok(result)
   }).await
  }
  let (fingerprint,partial)=tokio::task::spawn_blocking(move||file_inventory::fingerprint(&src)).await.map_err(|_|AppError::Internal)??;
  let key=source.id.clone();let before=m.clone();let mark=fingerprint.clone();
  let job=db.run_service(move|c|{
   let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;Self::current(&tx,&key,Some(before.revision))?;
   if before.fingerprint.as_deref()==Some(mark.as_str())&&before.state=="UPDATED"&&!partial{repo::outcome(&tx,&key,"UPDATED",None,None,None,&chrono::Utc::now().to_rfc3339())?;tx.commit()?;return Ok(None)}
   if workspace_index::active(&tx)?{return Err(AppError::Conflict)}
   let job=if let Some(old)=before.job_id.as_deref().map(|id|workspace_index::get(&tx,id)).transpose()?.flatten(){
    if old.state=="INTERRUPTED"||old.state=="PAUSED"&&before.state=="PENDING"{Indexer::resume_in(&tx,&old.job_id)?}
    else if old.state=="COMPLETE"&&before.state=="INDEXING"&&before.fingerprint.as_deref()==Some(mark.as_str())&&!partial{repo::outcome(&tx,&key,"UPDATED",None,Some(&mark),None,&chrono::Utc::now().to_rfc3339())?;tx.commit()?;return Ok(None)}
    else if ["PAUSED","CANCELLED","FAILED"].contains(&old.state.as_str()){repo::outcome(&tx,&key,"PARTIAL",Some("INDEX_PAUSED"),None,Some(&old.job_id),&chrono::Utc::now().to_rfc3339())?;tx.commit()?;return Ok(None)}
    else{Indexer::start_in(&tx,LOCAL_USER,&key)?}
   }else{Indexer::start_in(&tx,LOCAL_USER,&key)?};
   repo::outcome(&tx,&key,"INDEXING",None,Some(&mark),Some(&job.job_id),&chrono::Utc::now().to_rfc3339())?;tx.commit()?;Ok(Some(job.job_id))
  }).await?;
  if let Some(job)=job{notify();let result=Indexer::run(db.clone(),job.clone()).await;let key=source.id.clone();let revision=m.revision;db.run_service(move|c|{Self::current(c,&key,Some(revision))?;let progress=workspace_index::get(c,&job)?.ok_or(AppError::NotFound)?;let complete=result.is_ok()&&progress.state=="COMPLETE"&&!partial;repo::outcome(c,&key,if complete{"UPDATED"}else{"PARTIAL"},if complete{None}else{Some("PARTIAL_COVERAGE")},if complete{Some(&fingerprint)}else{None},if complete{None}else{Some(&job)},&chrono::Utc::now().to_rfc3339())?;Ok(())}).await?;}
  let key=source.id;db.run_service(move|c|repo::get(c,&key)?.ok_or(AppError::NotFound)).await
 }
}

