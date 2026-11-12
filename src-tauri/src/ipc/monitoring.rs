use super::{BackendState,error::AppErrorDto};
use crate::{domain::access::LOCAL_USER,services::{monitoring::MonitoringService,access::AccessService},repositories::history};
use serde_json::{json,Value};use tauri::State;
use super::monitoring_input::MonitoringInput as Input;
#[tauri::command]
pub async fn monitoring_request(app:tauri::AppHandle,request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Value,AppErrorDto>{
 let value=match request.body(){tauri::ipc::InvokeBody::Json(v)=>v,_=>return Err(AppErrorDto::new("VALIDATION","Dados inválidos."))};super::input::validate_args(value,&["input"])?;let input:Input=super::input::field(value,"input")?;let db=state.db()?;
 if let Input::Scan{source_id}=input{db.run_service(move|c|AccessService::user(c,LOCAL_USER)).await?;let hint=app.clone();let result=MonitoringService::scan_with_hint(db,source_id,move||{use tauri::Emitter;let _=hint.emit("arcadia://index-status-changed",json!({"entityId":"workspace-monitor"}));}).await;super::commands::emit_change(&app,None,"workspace-monitor",&["arcadia://workspace-changed"]);return Ok(json!(result?))}
 let kick_db=db.clone();
 let (value,event,associated,kick)=db.run_service(move|c|{AccessService::user(c,LOCAL_USER)?;let cursor=history::event_cursor(c)?;let mut associated=false;let mut kick=None;
 let value=match input{
  Input::List{}=>json!(MonitoringService::list(c)?),
  Input::ProjectMemory{project_id}=>json!(crate::services::project_memory::ProjectMemoryService::status(c,LOCAL_USER,&project_id)?),
  Input::DetachProjectSource{project_id,source_id,expected_updated_at,expected_policy_revision}=>{let result=crate::services::project_memory::ProjectMemoryService::detach(c,LOCAL_USER,&project_id,&source_id,&expected_updated_at,expected_policy_revision)?;associated=true;json!(result)},
  Input::Check{source_id}=>{AccessService::require(c,LOCAL_USER,"workspace.index",&source_id,None)?;let monitor=crate::repositories::monitoring::get(c,&source_id)?.ok_or(crate::domain::AppError::NotFound)?;if !monitor.enabled||monitor.mode!="INDEX"{return Err(crate::domain::AppError::Conflict)}kick=Some(source_id);json!(monitor)},
  Input::Retry{source_id,expected_revision}=>{let m=crate::services::project_memory::ProjectMemoryService::retry(c,LOCAL_USER,&source_id,expected_revision)?;kick=Some(source_id);json!(m)},
  Input::ConnectProject{input}=>{let result=crate::services::project_memory::ProjectMemoryService::connect(c,LOCAL_USER,&input)?;associated=true;kick=result.sources.iter().find(|s|s.monitor.as_ref().is_some_and(|m|m.enabled&&m.state=="PENDING")).map(|s|s.source.id.clone());json!(result)},
  Input::RegisterRoot{display_name,selected_path}=>json!(MonitoringService::register_root(c,&display_name,&selected_path)?),
  Input::Candidates{source_id}=>json!(MonitoringService::candidates(c,&source_id)?),
  Input::SetEnabled{source_id,enabled}=>{let m=MonitoringService::set_enabled(c,&source_id,enabled)?;if enabled{kick=Some(source_id)}json!(m)},
  Input::Associate{candidate_id,project_id,name,expected_updated_at}=>{associated=true;json!(MonitoringService::associate(c,&candidate_id,project_id.as_deref(),&name,&expected_updated_at)?)},
  Input::Ignore{candidate_id}=>{MonitoringService::ignore(c,&candidate_id)?;Value::Null},
  Input::Scan{..}=>unreachable!(),
 };Ok((value,history::latest_event_after(c,cursor,None,None)?,associated,kick))}).await?;
 let channels=if associated{vec!["arcadia://workspace-changed","arcadia://project-changed"]}else{vec!["arcadia://workspace-changed"]};super::commands::emit_change(&app,event,"workspace-monitor",&channels);
 if let Some(source)=kick{tauri::async_runtime::spawn(async move{let hint=app.clone();let _=MonitoringService::scan_with_hint(kick_db,source,move||{use tauri::Emitter;let _=hint.emit("arcadia://index-status-changed",json!({"entityId":"workspace-monitor"}));}).await;use tauri::Emitter;let _=app.emit("arcadia://workspace-changed",json!({"entityId":"workspace-monitor"}));});}
 Ok(value)
}


