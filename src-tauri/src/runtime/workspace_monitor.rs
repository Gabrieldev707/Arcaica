//! One bounded periodic reconciler per desktop process. Never a model/tool loop.
#[cfg(feature="desktop")]
pub async fn run(db:crate::db::Db,app:tauri::AppHandle){
 use tauri::Emitter;
 loop{
  tokio::time::sleep(std::time::Duration::from_secs(5)).await;
  let hint=app.clone();let result=crate::services::monitoring::MonitoringService::tick_with_hint(db.clone(),move||{let _=hint.emit("arcadia://index-status-changed",serde_json::json!({"entityId":"workspace-monitor"}));}).await;
  if !matches!(result,Ok(false)|Err(crate::domain::AppError::Conflict)){
   // Hint emitted after the service completed its persisted transaction(s).
   let _=app.emit("arcadia://workspace-changed",serde_json::json!({"entityId":"workspace-monitor"}));
   let _=app.emit("arcadia://activity-created",serde_json::json!({"entityId":"workspace-monitor"}));
  }
 }
}

