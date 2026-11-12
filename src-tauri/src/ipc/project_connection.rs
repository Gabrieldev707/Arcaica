use super::{error::AppErrorDto, BackendState};
use crate::{
    domain::{access::LOCAL_USER, project_connection::ProjectConnection},
    services::project_connection::ProjectConnectionService,
};
use tauri::State;

#[tauri::command]
pub async fn get_project_connection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<ProjectConnection, AppErrorDto> {
    let value = match request.body() {
        tauri::ipc::InvokeBody::Json(value) => value.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&value, &["projectId"])?;
    let id: String = super::input::field(&value, "projectId")?;
    state
        .db()?
        .run_service(move |c| ProjectConnectionService::get(c, LOCAL_USER, &id))
        .await
        .map_err(Into::into)
}
