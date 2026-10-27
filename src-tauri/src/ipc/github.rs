use super::{commands::emit_change,error::AppErrorDto,BackendState};
use crate::{repositories::{github,history},services::{GithubClient,GithubError,GithubItem,GithubService}};
use serde::Serialize;
use tauri::State;

fn args(request:tauri::ipc::Request<'_>,allowed:&[&str])->Result<serde_json::Value,AppErrorDto> {
    let value=match request.body(){tauri::ipc::InvokeBody::Json(value)=>value.clone(),_=>return Err(AppErrorDto::new("VALIDATION","Dados inválidos."))};
    super::input::validate_args(&value,allowed)?;
    Ok(value)
}
fn network_error(error:GithubError)->AppErrorDto {
    match error {
        GithubError::InvalidInput=>AppErrorDto::new("VALIDATION","Repositório inválido."),
        GithubError::RateLimited=>AppErrorDto::new("RATE_LIMITED","O GitHub limitou a consulta pública."),
        GithubError::InvalidResponse=>AppErrorDto::new("GITHUB_UNAVAILABLE","Repositório público indisponível ou resposta inválida."),
        GithubError::Transport|GithubError::Unavailable=>AppErrorDto::new("GITHUB_UNAVAILABLE","Não foi possível consultar o GitHub público."),
    }
}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub struct GithubSyncReceipt { binding_id:String,count:usize }

#[tauri::command]
pub async fn list_project_github_bindings(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Vec<github::GithubBinding>,AppErrorDto> {
    let value=args(request,&["projectId"])?;
    let project_id:String=super::input::field(&value,"projectId")?;
    state.db()?.run_service(move |conn|GithubService::list(conn,&project_id)).await.map_err(Into::into)
}
#[tauri::command]
pub async fn bind_project_github(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<github::GithubBinding,AppErrorDto> {
    let value=args(request,&["projectId","owner","repo"])?;
    let project_id:String=super::input::field(&value,"projectId")?;
    let owner:String=super::input::field(&value,"owner")?;
    let repo:String=super::input::field(&value,"repo")?;
    let (binding,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let binding=GithubService::bind(conn,&project_id,&owner,&repo)?;
        let event=history::latest_event_after(conn,cursor,Some(&project_id),None)?;
        Ok((binding,event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&binding.project_id,&["arcadia://github-changed"]);
    Ok(binding)
}
#[tauri::command]
pub async fn disable_project_github(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<(),AppErrorDto> {
    let value=args(request,&["projectId","bindingId"])?;
    let project_id:String=super::input::field(&value,"projectId")?;
    let binding_id:String=super::input::field(&value,"bindingId")?;
    let emitted_project=project_id.clone();
    let ((),event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        GithubService::disable(conn,&project_id,&binding_id)?;
        let event=history::latest_event_after(conn,cursor,Some(&project_id),None)?;
        Ok(((),event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&emitted_project,&["arcadia://github-changed"]);
    Ok(())
}
#[tauri::command]
pub async fn list_project_github_items(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Vec<GithubItem>,AppErrorDto> {
    let value=args(request,&["projectId","bindingId"])?;
    let project_id:String=super::input::field(&value,"projectId")?;
    let binding_id:String=super::input::field(&value,"bindingId")?;
    state.db()?.run_service(move |conn|GithubService::list_items(conn,&project_id,&binding_id)).await.map_err(Into::into)
}
#[tauri::command]
pub async fn sync_project_github(request:tauri::ipc::Request<'_>,app:tauri::AppHandle,state:State<'_,BackendState>)->Result<GithubSyncReceipt,AppErrorDto> {
    let value=args(request,&["bindingId"])?;
    let binding_id:String=super::input::field(&value,"bindingId")?;
    let binding=state.db()?.run_service({let id=binding_id.clone();move |conn|GithubService::get_active(conn,&id)}).await.map_err(AppErrorDto::from)?;
    let owner=binding.owner.clone();let repo=binding.repo.clone();
    let items=tauri::async_runtime::spawn_blocking(move ||{
        let client=GithubClient::new()?;
        let mut items=Vec::new();
        for kind in ["ISSUE","PULL_REQUEST","COMMIT"] { items.extend(client.fetch_recent(&owner,&repo,kind)?); }
        Ok::<_,GithubError>(items)
    }).await.map_err(|_|AppErrorDto::new("GITHUB_UNAVAILABLE","Não foi possível consultar o GitHub público."))?.map_err(network_error)?;
    let project_id=binding.project_id.clone();
    let (count,event)=state.db()?.run_service(move |conn|{
        let cursor=history::event_cursor(conn)?;
        let count=GithubService::apply_recent(conn,&binding_id,&items)?;
        let event=history::latest_event_after(conn,cursor,Some(&project_id),None)?;
        Ok((count,event))
    }).await.map_err(AppErrorDto::from)?;
    emit_change(&app,event,&binding.project_id,&["arcadia://github-changed"]);
    Ok(GithubSyncReceipt{binding_id:binding.id,count})
}
