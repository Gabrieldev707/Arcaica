use super::commands::emit_change;
use super::error::AppErrorDto;
use super::BackendState;
use crate::domain::personal::{
    CalendarInput, CalendarItem, FileInput, FileReference, NoteInput, PersonalNote,
    PersonalNotification, PersonalTask, ProjectOverview, TaskInput, TodayProjection,
};
use crate::services::personal::PersonalService;
use tauri::State;

fn args(
    request: tauri::ipc::Request<'_>,
    allowed: &[&str],
) -> Result<serde_json::Value, AppErrorDto> {
    let value = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v.clone(),
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(&value, allowed)?;
    Ok(value)
}
#[tauri::command]
pub async fn get_personal_project_overview(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<ProjectOverview, AppErrorDto> {
    let value = args(request, &["projectId"])?;
    let id: String = super::input::field(&value, "projectId")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::project_overview(conn, &id))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_today_projection(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<TodayProjection, AppErrorDto> {
    let value = args(request, &["utcOffsetMinutes"])?;
    let offset: i32 = super::input::field(&value, "utcOffsetMinutes")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::today(conn, offset))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_personal_tasks(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<PersonalTask>, AppErrorDto> {
    let value = args(request, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&value, "limit")?;
    let offset: i64 = super::input::field(&value, "offset")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::list_tasks(conn, limit, offset))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_personal_task(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<PersonalTask, AppErrorDto> {
    let value = args(request, &["id"])?;
    let id: String = super::input::field(&value, "id")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::get_task(conn, &id))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn list_calendar_tasks(request:tauri::ipc::Request<'_>,state:State<'_,BackendState>)->Result<Vec<PersonalTask>,AppErrorDto> {
    let value=args(request,&["from","to","limit","offset"])?;
    let from:String=super::input::field(&value,"from")?;let to:String=super::input::field(&value,"to")?;
    let limit:i64=super::input::field(&value,"limit")?;let offset:i64=super::input::field(&value,"offset")?;
    state.db()?.run_service(move |conn|PersonalService::list_calendar_tasks(conn,&from,&to,limit,offset)).await.map_err(Into::into)
}
#[tauri::command]
pub async fn save_personal_task(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<PersonalTask, AppErrorDto> {
    let value = args(request, &["input"])?;
    let input: TaskInput = super::input::field(&value, "input")?;
    let (record, event) = state
        .db()?
        .run_service(move |conn| PersonalService::save_task(conn, input))
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        Some(event),
        &record.id,
        &["arcadia://personal-changed"],
    );
    Ok(record)
}

#[tauri::command]
pub async fn list_personal_notes(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<PersonalNote>, AppErrorDto> {
    let value = args(request, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&value, "limit")?;
    let offset: i64 = super::input::field(&value, "offset")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::list_notes(conn, limit, offset))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_personal_note(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<PersonalNote, AppErrorDto> {
    let value = args(request, &["id"])?;
    let id: String = super::input::field(&value, "id")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::get_note(conn, &id))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn save_personal_note(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<PersonalNote, AppErrorDto> {
    let value = args(request, &["input"])?;
    let input: NoteInput = super::input::field(&value, "input")?;
    let (record, event) = state
        .db()?
        .run_service(move |conn| PersonalService::save_note(conn, input))
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        Some(event),
        &record.id,
        &["arcadia://personal-changed"],
    );
    Ok(record)
}

#[tauri::command]
pub async fn list_file_references(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<FileReference>, AppErrorDto> {
    let value = args(request, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&value, "limit")?;
    let offset: i64 = super::input::field(&value, "offset")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::list_files(conn, limit, offset))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_file_reference(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<FileReference, AppErrorDto> {
    let value = args(request, &["id"])?;
    let id: String = super::input::field(&value, "id")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::get_file(conn, &id))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn save_file_reference(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<FileReference, AppErrorDto> {
    let value = args(request, &["input"])?;
    let input: FileInput = super::input::field(&value, "input")?;
    let (record, event) = state
        .db()?
        .run_service(move |conn| PersonalService::save_file(conn, input))
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        Some(event),
        &record.id,
        &["arcadia://personal-changed"],
    );
    Ok(record)
}
#[tauri::command]
pub async fn open_file_reference(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let value = args(request, &["id"])?;
    let id: String = super::input::field(&value, "id")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::open_file(conn, &id))
        .await
        .map_err(Into::into)
}

#[tauri::command]
pub async fn list_calendar_items(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<CalendarItem>, AppErrorDto> {
    let value = args(request, &["from", "to", "limit", "offset"])?;
    let from: String = super::input::field(&value, "from")?;
    let to: String = super::input::field(&value, "to")?;
    let limit: i64 = super::input::field(&value, "limit")?;
    let offset: Option<i64> = super::input::field(&value, "offset")?;
    state
        .db()?
        .run_service(move |conn| {
            PersonalService::list_calendar(conn, &from, &to, limit, offset.unwrap_or(0))
        })
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn get_calendar_item(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<CalendarItem, AppErrorDto> {
    let value = args(request, &["id"])?;
    let id: String = super::input::field(&value, "id")?;
    state
        .db()?
        .run_service(move |conn| PersonalService::get_calendar(conn, &id))
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn save_calendar_item(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<CalendarItem, AppErrorDto> {
    let value = args(request, &["input"])?;
    let input: CalendarInput = super::input::field(&value, "input")?;
    let (record, event) = state
        .db()?
        .run_service(move |conn| PersonalService::save_calendar(conn, input))
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        Some(event),
        &record.id,
        &["arcadia://personal-changed"],
    );
    Ok(record)
}

#[tauri::command]
pub async fn archive_personal_record(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<(), AppErrorDto> {
    let value = args(request, &["kind", "id", "expectedUpdatedAt"])?;
    let kind: String = super::input::field(&value, "kind")?;
    let id: String = super::input::field(&value, "id")?;
    let expected: String = super::input::field(&value, "expectedUpdatedAt")?;
    let key = id.clone();
    let event = state
        .db()?
        .run_service(move |conn| PersonalService::archive(conn, &kind, &id, &expected))
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(&app, Some(event), &key, &["arcadia://personal-changed"]);
    Ok(())
}

#[tauri::command]
pub async fn list_personal_notifications(
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Vec<PersonalNotification>, AppErrorDto> {
    let value = args(request, &["limit", "offset"])?;
    let limit: i64 = super::input::field(&value, "limit")?;
    let offset: Option<i64> = super::input::field(&value, "offset")?;
    state
        .db()?
        .run_service(move |conn| {
            PersonalService::list_notifications(conn, limit, offset.unwrap_or(0))
        })
        .await
        .map_err(Into::into)
}
#[tauri::command]
pub async fn sync_due_notifications(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<usize, AppErrorDto> {
    let value = args(request, &["utcOffsetMinutes"])?;
    let offset: i32 = super::input::field(&value, "utcOffsetMinutes")?;
    let count = state
        .db()?
        .run_service(move |conn| PersonalService::sync_due_notifications(conn, offset))
        .await
        .map_err(AppErrorDto::from)?;
    if count > 0 {
        emit_change(&app, None, "due-tasks", &["arcadia://personal-changed"]);
    }
    Ok(count)
}
#[tauri::command]
pub async fn mark_all_personal_notifications(
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<usize, AppErrorDto> {
    let count = state
        .db()?
        .run_service(PersonalService::mark_all_notifications)
        .await
        .map_err(AppErrorDto::from)?;
    if count > 0 {
        emit_change(&app, None, "notifications", &["arcadia://personal-changed"]);
    }
    Ok(count)
}
#[tauri::command]
pub async fn mark_personal_notification(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
    state: State<'_, BackendState>,
) -> Result<PersonalNotification, AppErrorDto> {
    let value = args(request, &["id", "dismiss", "read"])?;
    let id: String = super::input::field(&value, "id")?;
    let dismiss: bool = super::input::field(&value, "dismiss")?;
    let read: Option<bool> = super::input::field(&value, "read")?;
    let (record, event) = state
        .db()?
        .run_service(move |conn| {
            PersonalService::mark_notification(conn, &id, dismiss, read.unwrap_or(true))
        })
        .await
        .map_err(AppErrorDto::from)?;
    emit_change(
        &app,
        Some(event),
        &record.id,
        &["arcadia://personal-changed"],
    );
    Ok(record)
}
