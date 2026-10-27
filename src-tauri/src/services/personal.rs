use crate::domain::personal::{
    CalendarInput, CalendarItem, FileInput, FileReference, NoteInput, PersonalNote,
    PersonalNotification, PersonalTask, ProjectOverview, TaskInput, TodayProjection,
};
use crate::domain::{AppError, AppResult};
use crate::repositories::{agent, history, personal, project};
use chrono::{DateTime, FixedOffset, Local, TimeZone, Utc};
use rusqlite::{Connection, Transaction, TransactionBehavior};
use std::path::{Component, Path};
use uuid::Uuid;

pub struct PersonalService;

fn text(value: &str, max: usize) -> AppResult<String> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || trimmed.chars().count() > max
        || value
            .chars()
            .any(|c| c.is_control() && c != '\n' && c != '\t')
    {
        return Err(AppError::InvalidInput);
    }
    Ok(trimmed.to_string())
}
fn body(value: &str, max: usize) -> AppResult<String> {
    if value.len() > max || value.contains('\0') {
        return Err(AppError::InvalidInput);
    }
    Ok(value.to_string())
}
fn file_locator(kind: &str, value: &str) -> AppResult<String> {
    let locator = text(value, 4096)?;
    if kind == "URL" {
        let Some(rest) = locator.strip_prefix("https://") else {
            return Err(AppError::InvalidInput);
        };
        let host = rest.split(['/', '?', '#']).next().unwrap_or("");
        if host.is_empty()
            || host.starts_with('.')
            || host.ends_with('.')
            || host.contains('\\')
            || locator.chars().any(char::is_whitespace)
            || locator.contains('@')
        {
            return Err(AppError::InvalidInput);
        }
        return Ok(locator);
    }
    if !["LOCAL_FILE", "LOCAL_FOLDER"].contains(&kind) {
        return Err(AppError::InvalidInput);
    }
    let raw = Path::new(&locator);
    if !raw.is_absolute()
        || raw
            .components()
            .any(|part| matches!(part, Component::ParentDir))
        || locator.starts_with("\\\\")
        || locator.starts_with("//")
        || locator.contains("\\\\?\\")
        || locator.contains(":\\\\")
    {
        return Err(AppError::InvalidInput);
    }
    let canonical = raw.canonicalize().map_err(|_| AppError::InvalidInput)?;
    let metadata = canonical.metadata().map_err(|_| AppError::InvalidInput)?;
    if (kind == "LOCAL_FILE" && !metadata.is_file())
        || (kind == "LOCAL_FOLDER" && !metadata.is_dir())
    {
        return Err(AppError::InvalidInput);
    }
    let lowered = canonical.to_string_lossy().to_ascii_lowercase();
    if [
        "\\windows\\",
        "\\program files\\",
        "\\appdata\\",
        "\\.git\\",
        "\\.ssh\\",
        "\\.codex\\",
    ]
    .iter()
    .any(|segment| lowered.contains(segment))
    {
        return Err(AppError::InvalidInput);
    }
    Ok(canonical.to_string_lossy().into_owned())
}
fn date(value: &str) -> AppResult<DateTime<chrono::FixedOffset>> {
    DateTime::parse_from_rfc3339(value).map_err(|_| AppError::InvalidInput)
}
fn optional_date(value: Option<&str>) -> AppResult<()> {
    if let Some(v) = value {
        date(v)?;
    }
    Ok(())
}
fn canonical_date(value: Option<String>) -> AppResult<Option<String>> {
    value
        .map(|v| {
            date(&v).map(|d| {
                d.with_timezone(&Utc)
                    .to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
            })
        })
        .transpose()
}
fn existing_revision(old: &str, expected: Option<&str>) -> AppResult<()> {
    crate::domain::validation::revision(old, expected.ok_or(AppError::InvalidInput)?)
}
fn scope(tx: &Transaction<'_>, project_id: Option<&str>, agent_id: Option<&str>) -> AppResult<()> {
    crate::domain::validation::optional_id(project_id)?;
    crate::domain::validation::optional_id(agent_id)?;
    if let Some(id) = project_id {
        super::validation::editable_project(tx, id)?;
        if !project::exists_not_archived(tx, id)? {
            return Err(AppError::NotFound);
        }
    }
    if let Some(id) = agent_id {
        super::validation::editable_agent(tx, id)?;
        let agent_project = agent::project_id_if_not_archived(tx, id)?.ok_or(AppError::NotFound)?;
        if project_id.is_some() && agent_project.as_deref() != project_id {
            return Err(AppError::InvalidInput);
        }
    }
    Ok(())
}
fn change(
    tx: &Transaction<'_>,
    kind: &str,
    project_id: Option<&str>,
    agent_id: Option<&str>,
    title: &str,
    now: &str,
) -> AppResult<(String, String)> {
    Ok((
        history::record_change(tx, kind, project_id, agent_id, title, now)?,
        now.to_string(),
    ))
}
fn notification(
    tx: &Transaction<'_>,
    kind: &str,
    title: &str,
    target_kind: &str,
    target_id: &str,
    project_id: Option<&str>,
    agent_id: Option<&str>,
    now: &str,
) -> AppResult<bool> {
    Ok(personal::insert_notification(
        tx,
        &PersonalNotification {
            id: Uuid::new_v4().to_string(),
            title: title.into(),
            body: String::new(),
            severity: if kind == "AGENT_ERROR" {
                "ERROR"
            } else if kind == "TASK_OVERDUE" {
                "WARNING"
            } else {
                "INFO"
            }
            .into(),
            target_kind: target_kind.into(),
            target_id: target_id.into(),
            project_id: project_id.map(str::to_owned),
            agent_id: agent_id.map(str::to_owned),
            created_at: now.into(),
            read_at: None,
            dismissed_at: None,
            kind: kind.into(),
            dedup_key: Some(format!("{}:{}", kind, target_id)),
        },
    )? > 0)
}

impl PersonalService {
    pub fn today(conn: &Connection, utc_offset_minutes: i32) -> AppResult<TodayProjection> {
        if !(-840..=840).contains(&utc_offset_minutes) {
            return Err(AppError::InvalidInput);
        }
        let zone = FixedOffset::east_opt(-utc_offset_minutes * 60).ok_or(AppError::InvalidInput)?;
        let today = Utc::now().with_timezone(&zone).date_naive();
        let midnight = today.and_hms_opt(0, 0, 0).ok_or(AppError::InvalidInput)?;
        let next = today
            .succ_opt()
            .ok_or(AppError::InvalidInput)?
            .and_hms_opt(0, 0, 0)
            .ok_or(AppError::InvalidInput)?;
        let since = zone
            .from_local_datetime(&midnight)
            .single()
            .ok_or(AppError::InvalidInput)?
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let until = zone
            .from_local_datetime(&next)
            .single()
            .ok_or(AppError::InvalidInput)?
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let now = Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        Ok(personal::today(conn, &since, &until, &now)?)
    }
    pub(crate) fn project_status_notice(
        tx: &Transaction<'_>,
        project_id: &str,
        name: &str,
        status: &str,
        now: &str,
    ) -> AppResult<()> {
        personal::insert_notification(
            tx,
            &PersonalNotification {
                id: Uuid::new_v4().to_string(),
                title: format!("Project {}: {}", name, status),
                body: String::new(),
                severity: if status == "ACTIVE" {
                    "INFO"
                } else {
                    "WARNING"
                }
                .into(),
                target_kind: "PROJECT".into(),
                target_id: project_id.into(),
                project_id: Some(project_id.into()),
                agent_id: None,
                created_at: now.into(),
                read_at: None,
                dismissed_at: None,
                kind: "PROJECT_STATE".into(),
                dedup_key: Some(format!("PROJECT_STATE:{}:{}", project_id, now)),
            },
        )?;
        Ok(())
    }
    pub(crate) fn approval_notice(
        tx: &Transaction<'_>,
        request_id: &str,
        project_id: Option<&str>,
        agent_id: &str,
        now: &str,
    ) -> AppResult<()> {
        personal::insert_notification(
            tx,
            &PersonalNotification {
                id: Uuid::new_v4().to_string(),
                title: "Aprovação pendente".into(),
                body: "Um Agent aguarda decisão para uma operação local.".into(),
                severity: "WARNING".into(),
                target_kind: "AGENT".into(),
                target_id: agent_id.into(),
                project_id: project_id.map(str::to_owned),
                agent_id: Some(agent_id.into()),
                created_at: now.into(),
                read_at: None,
                dismissed_at: None,
                kind: "APPROVAL_PENDING".into(),
                dedup_key: Some(format!("APPROVAL_PENDING:{}", request_id)),
            },
        )?;
        Ok(())
    }
    pub fn project_overview(conn: &Connection, id: &str) -> AppResult<ProjectOverview> {
        crate::domain::validation::id(id)?;
        project::get(conn, id)?.ok_or(AppError::NotFound)?;
        Ok(personal::project_overview(
            conn,
            id,
            &Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
        )?)
    }
    pub fn list_tasks(conn: &Connection, limit: i64, offset: i64) -> AppResult<Vec<PersonalTask>> {
        crate::domain::validation::page(limit, offset)?;
        Ok(personal::list_tasks(conn, limit, offset)?)
    }
    pub fn get_task(conn: &Connection, id: &str) -> AppResult<PersonalTask> {
        crate::domain::validation::id(id)?;
        personal::get_task(conn, id)?.ok_or(AppError::NotFound)
    }
    pub fn save_task(
        conn: &mut Connection,
        input: TaskInput,
    ) -> AppResult<(PersonalTask, (String, String))> {
        let title = text(&input.title, 240)?;
        let description = body(&input.description, 16384)?;
        if !["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"].contains(&input.status.as_str())
            || !["LOW", "NORMAL", "HIGH", "URGENT"].contains(&input.priority.as_str())
        {
            return Err(AppError::InvalidInput);
        }
        optional_date(input.due_at.as_deref())?;
        optional_date(input.scheduled_at.as_deref())?;
        let due_at = canonical_date(input.due_at)?;
        let scheduled_at = canonical_date(input.scheduled_at)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        scope(&tx, input.project_id.as_deref(), input.agent_id.as_deref())?;
        let old = if let Some(id) = input.id.as_deref() {
            crate::domain::validation::id(id)?;
            Some(personal::get_task(&tx, id)?.ok_or(AppError::NotFound)?)
        } else {
            None
        };
        if let Some(v) = &old {
            existing_revision(&v.updated_at, input.expected_updated_at.as_deref())?;
        }
        let now = Utc::now().to_rfc3339();
        let completed_at = if input.status == "DONE" {
            old.as_ref()
                .and_then(|v| v.completed_at.clone())
                .or_else(|| Some(now.clone()))
        } else {
            None
        };
        let value = PersonalTask {
            id: old
                .as_ref()
                .map(|v| v.id.clone())
                .unwrap_or_else(|| Uuid::new_v4().to_string()),
            title,
            description,
            status: input.status,
            priority: input.priority,
            project_id: input.project_id,
            agent_id: input.agent_id,
            due_at,
            scheduled_at,
            completed_at,
            created_at: old
                .as_ref()
                .map(|v| v.created_at.clone())
                .unwrap_or_else(|| now.clone()),
            updated_at: now.clone(),
        };
        if old
            .as_ref()
            .is_some_and(|v| ["DONE", "CANCELLED"].contains(&v.status.as_str()))
            && !["DONE", "CANCELLED"].contains(&value.status.as_str())
        {
            personal::reset_task_notice_dedup(&tx, &value.id)?;
        }
        personal::save_task(&tx, &value)?;
        if ["DONE", "CANCELLED"].contains(&value.status.as_str()) {
            personal::dismiss_task_notifications(&tx, &value.id, &now)?;
        }
        let event = change(
            &tx,
            if old.is_some() {
                "PERSONAL_TASK_UPDATED"
            } else {
                "PERSONAL_TASK_CREATED"
            },
            value.project_id.as_deref(),
            value.agent_id.as_deref(),
            &format!("Tarefa: {}", value.title),
            &now,
        )?;
        if !["DONE", "CANCELLED"].contains(&value.status.as_str()) {
            if let Some(due) = value.due_at.as_deref() {
                let offset = input
                    .utc_offset_minutes
                    .unwrap_or_else(|| Local::now().offset().local_minus_utc() / -60);
                if !(-840..=840).contains(&offset) {
                    return Err(AppError::InvalidInput);
                }
                let zone = FixedOffset::east_opt(-offset * 60).ok_or(AppError::InvalidInput)?;
                let due_day = date(due)?.with_timezone(&zone).date_naive();
                let today = Utc::now().with_timezone(&zone).date_naive();
                if due_day <= today {
                    let overdue = due_day < today;
                    notification(
                        &tx,
                        if overdue { "TASK_OVERDUE" } else { "TASK_DUE" },
                        &format!(
                            "{}: {}",
                            if overdue {
                                "Tarefa atrasada"
                            } else {
                                "Tarefa para hoje"
                            },
                            value.title
                        ),
                        "TASK",
                        &value.id,
                        value.project_id.as_deref(),
                        value.agent_id.as_deref(),
                        &now,
                    )?;
                }
            }
        }
        tx.commit()?;
        Ok((value, event))
    }

    pub fn list_notes(conn: &Connection, limit: i64, offset: i64) -> AppResult<Vec<PersonalNote>> {
        crate::domain::validation::page(limit, offset)?;
        Ok(personal::list_notes(conn, limit, offset)?)
    }
    pub fn get_note(conn: &Connection, id: &str) -> AppResult<PersonalNote> {
        crate::domain::validation::id(id)?;
        personal::get_note(conn, id)?
            .filter(|v| v.archived_at.is_none())
            .ok_or(AppError::NotFound)
    }
    pub fn save_note(
        conn: &mut Connection,
        input: NoteInput,
    ) -> AppResult<(PersonalNote, (String, String))> {
        let title = text(&input.title, 240)?;
        let content = body(&input.content, 65536)?;
        if content.trim().is_empty() {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        scope(&tx, input.project_id.as_deref(), input.agent_id.as_deref())?;
        let old = if let Some(id) = input.id.as_deref() {
            crate::domain::validation::id(id)?;
            Some(
                personal::get_note(&tx, id)?
                    .filter(|v| v.archived_at.is_none())
                    .ok_or(AppError::NotFound)?,
            )
        } else {
            None
        };
        if let Some(v) = &old {
            existing_revision(&v.updated_at, input.expected_updated_at.as_deref())?;
        }
        let now = Utc::now().to_rfc3339();
        let value = PersonalNote {
            id: old
                .as_ref()
                .map(|v| v.id.clone())
                .unwrap_or_else(|| Uuid::new_v4().to_string()),
            title,
            content,
            project_id: input.project_id,
            agent_id: input.agent_id,
            pinned: input.pinned,
            created_at: old
                .as_ref()
                .map(|v| v.created_at.clone())
                .unwrap_or_else(|| now.clone()),
            updated_at: now.clone(),
            archived_at: None,
        };
        personal::save_note(&tx, &value)?;
        let event = change(
            &tx,
            if old.is_some() {
                "PERSONAL_NOTE_UPDATED"
            } else {
                "PERSONAL_NOTE_CREATED"
            },
            value.project_id.as_deref(),
            value.agent_id.as_deref(),
            &format!("Nota: {}", value.title),
            &now,
        )?;
        tx.commit()?;
        Ok((value, event))
    }

    pub fn list_files(conn: &Connection, limit: i64, offset: i64) -> AppResult<Vec<FileReference>> {
        crate::domain::validation::page(limit, offset)?;
        Ok(personal::list_files(conn, limit, offset)?)
    }
    pub fn get_file(conn: &Connection, id: &str) -> AppResult<FileReference> {
        crate::domain::validation::id(id)?;
        personal::get_file(conn, id)?
            .filter(|v| v.archived_at.is_none())
            .ok_or(AppError::NotFound)
    }
    pub fn open_file(conn: &Connection, id: &str) -> AppResult<()> {
        let file = Self::get_file(conn, id)?;
        if !["LOCAL_FILE", "LOCAL_FOLDER", "URL"].contains(&file.kind.as_str()) {
            return Err(AppError::Unavailable);
        }
        let locator = file_locator(&file.kind, &file.locator)?;
        if file.kind == "LOCAL_FILE" {
            let extension = Path::new(&locator)
                .extension()
                .and_then(|v| v.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            if ![
                "txt", "md", "markdown", "pdf", "png", "jpg", "jpeg", "webp", "gif", "svg", "docx",
                "xlsx", "pptx", "csv", "json", "html",
            ]
            .contains(&extension.as_str())
            {
                return Err(AppError::PermissionDenied);
            }
        }
        #[cfg(target_os = "windows")]
        let program = "explorer.exe";
        #[cfg(not(target_os = "windows"))]
        let program = "xdg-open";
        std::process::Command::new(program)
            .arg(locator)
            .spawn()
            .map_err(|_| AppError::Unavailable)?;
        Ok(())
    }
    pub fn save_file(
        conn: &mut Connection,
        input: FileInput,
    ) -> AppResult<(FileReference, (String, String))> {
        let title = text(&input.title, 240)?;
        let locator = file_locator(&input.kind, &input.locator)?;
        let description = body(&input.description, 8192)?;
        let mime_type = input
            .mime_type
            .as_deref()
            .map(|v| text(v, 255))
            .transpose()?;
        if input.size_bytes.is_some_and(|v| v < 0) {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        scope(&tx, input.project_id.as_deref(), input.agent_id.as_deref())?;
        let old = if let Some(id) = input.id.as_deref() {
            crate::domain::validation::id(id)?;
            Some(
                personal::get_local_file(&tx, id)?
                    .filter(|v| v.archived_at.is_none())
                    .ok_or(AppError::NotFound)?,
            )
        } else {
            None
        };
        if let Some(v) = &old {
            existing_revision(&v.updated_at, input.expected_updated_at.as_deref())?;
        }
        let now = Utc::now().to_rfc3339();
        let value = FileReference {
            id: old
                .as_ref()
                .map(|v| v.id.clone())
                .unwrap_or_else(|| Uuid::new_v4().to_string()),
            title,
            locator,
            kind: input.kind,
            description,
            mime_type,
            size_bytes: input.size_bytes,
            source: "USER".into(),
            pinned: input.pinned,
            project_id: input.project_id,
            agent_id: input.agent_id,
            created_at: old
                .as_ref()
                .map(|v| v.created_at.clone())
                .unwrap_or_else(|| now.clone()),
            updated_at: now.clone(),
            archived_at: None,
        };
        personal::save_file(&tx, &value)?;
        let event = change(
            &tx,
            if old.is_some() {
                "FILE_REFERENCE_UPDATED"
            } else {
                "FILE_REFERENCE_CREATED"
            },
            value.project_id.as_deref(),
            value.agent_id.as_deref(),
            &format!("Referência: {}", value.title),
            &now,
        )?;
        tx.commit()?;
        Ok((value, event))
    }

    pub fn list_calendar(
        conn: &Connection,
        from: &str,
        to: &str,
        limit: i64,
        offset: i64,
    ) -> AppResult<Vec<CalendarItem>> {
        crate::domain::validation::page(limit, offset)?;
        if date(from)? >= date(to)? {
            return Err(AppError::InvalidInput);
        }
        let start = canonical_date(Some(from.to_string()))?.ok_or(AppError::InvalidInput)?;
        let end = canonical_date(Some(to.to_string()))?.ok_or(AppError::InvalidInput)?;
        Ok(personal::list_calendar(conn, &start, &end, limit, offset)?)
    }
    pub fn list_calendar_tasks(conn:&Connection,from:&str,to:&str,limit:i64,offset:i64)->AppResult<Vec<PersonalTask>> {
        crate::domain::validation::page(limit,offset)?;
        if date(from)? >= date(to)? {return Err(AppError::InvalidInput);}
        let start=canonical_date(Some(from.to_string()))?.ok_or(AppError::InvalidInput)?;
        let end=canonical_date(Some(to.to_string()))?.ok_or(AppError::InvalidInput)?;
        Ok(personal::list_calendar_tasks(conn,&start,&end,limit,offset)?)
    }
    pub fn get_calendar(conn: &Connection, id: &str) -> AppResult<CalendarItem> {
        crate::domain::validation::id(id)?;
        personal::get_calendar(conn, id)?
            .filter(|v| v.cancelled_at.is_none())
            .ok_or(AppError::NotFound)
    }
    pub fn save_calendar(
        conn: &mut Connection,
        input: CalendarInput,
    ) -> AppResult<(CalendarItem, (String, String))> {
        let title = text(&input.title, 240)?;
        let description = body(&input.description, 8192)?;
        let raw_start = date(&input.starts_at)?;
        let raw_end = input.ends_at.as_deref().map(date).transpose()?;
        let (start, end) = if input.all_day {
            let offset = input
                .utc_offset_minutes
                .unwrap_or_else(|| Local::now().offset().local_minus_utc() / -60);
            if !(-840..=840).contains(&offset) {
                return Err(AppError::InvalidInput);
            }
            let zone = FixedOffset::east_opt(-offset * 60).ok_or(AppError::InvalidInput)?;
            let day = raw_start.with_timezone(&zone).date_naive();
            let midnight = day.and_hms_opt(0, 0, 0).ok_or(AppError::InvalidInput)?;
            let next = day
                .succ_opt()
                .ok_or(AppError::InvalidInput)?
                .and_hms_opt(0, 0, 0)
                .ok_or(AppError::InvalidInput)?;
            (
                zone.from_local_datetime(&midnight)
                    .single()
                    .ok_or(AppError::InvalidInput)?,
                zone.from_local_datetime(&next)
                    .single()
                    .ok_or(AppError::InvalidInput)?,
            )
        } else {
            (
                raw_start,
                raw_end.unwrap_or_else(|| raw_start + chrono::Duration::hours(1)),
            )
        };
        if start >= end {
            return Err(AppError::InvalidInput);
        }
        let starts_at = start
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let ends_at = end
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        scope(&tx, input.project_id.as_deref(), input.agent_id.as_deref())?;
        let old = if let Some(id) = input.id.as_deref() {
            crate::domain::validation::id(id)?;
            Some(
                personal::get_local_calendar(&tx, id)?
                    .filter(|v| v.cancelled_at.is_none())
                    .ok_or(AppError::NotFound)?,
            )
        } else {
            None
        };
        if let Some(v) = &old {
            existing_revision(&v.updated_at, input.expected_updated_at.as_deref())?;
        }
        let now = Utc::now().to_rfc3339();
        let value = CalendarItem {
            id: old
                .as_ref()
                .map(|v| v.id.clone())
                .unwrap_or_else(|| Uuid::new_v4().to_string()),
            title,
            description,
            starts_at,
            ends_at,
            all_day: input.all_day,
            project_id: input.project_id,
            agent_id: input.agent_id,
            created_at: old
                .as_ref()
                .map(|v| v.created_at.clone())
                .unwrap_or_else(|| now.clone()),
            updated_at: now.clone(),
            cancelled_at: None,
            source: "LOCAL".into(),
            external_id: None,
            status: "CONFIRMED".into(),
        };
        personal::save_calendar(&tx, &value)?;
        let event = change(
            &tx,
            if old.is_some() {
                "CALENDAR_ITEM_UPDATED"
            } else {
                "CALENDAR_ITEM_CREATED"
            },
            value.project_id.as_deref(),
            value.agent_id.as_deref(),
            &format!("Agenda: {}", value.title),
            &now,
        )?;
        tx.commit()?;
        Ok((value, event))
    }

    pub fn archive(
        conn: &mut Connection,
        kind: &str,
        id: &str,
        expected: &str,
    ) -> AppResult<(String, String)> {
        crate::domain::validation::id(id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let now = Utc::now().to_rfc3339();
        let (project_id, agent_id, title, event_kind) = match kind {
            "NOTE" => {
                let mut v = personal::get_note(&tx, id)?
                    .filter(|v| v.archived_at.is_none())
                    .ok_or(AppError::NotFound)?;
                crate::domain::validation::revision(&v.updated_at, expected)?;
                v.archived_at = Some(now.clone());
                v.updated_at = now.clone();
                personal::save_note(&tx, &v)?;
                (v.project_id, v.agent_id, v.title, "PERSONAL_NOTE_ARCHIVED")
            }
            "FILE" => {
                let mut v = personal::get_local_file(&tx, id)?
                    .filter(|v| v.archived_at.is_none())
                    .ok_or(AppError::NotFound)?;
                crate::domain::validation::revision(&v.updated_at, expected)?;
                v.archived_at = Some(now.clone());
                v.updated_at = now.clone();
                personal::save_file(&tx, &v)?;
                (v.project_id, v.agent_id, v.title, "FILE_REFERENCE_ARCHIVED")
            }
            "CALENDAR" => {
                let mut v = personal::get_local_calendar(&tx, id)?
                    .filter(|v| v.cancelled_at.is_none())
                    .ok_or(AppError::NotFound)?;
                crate::domain::validation::revision(&v.updated_at, expected)?;
                v.cancelled_at = Some(now.clone());
                v.status = "CANCELLED".into();
                v.updated_at = now.clone();
                personal::save_calendar(&tx, &v)?;
                (v.project_id, v.agent_id, v.title, "CALENDAR_ITEM_CANCELLED")
            }
            _ => return Err(AppError::InvalidInput),
        };
        let event = change(
            &tx,
            event_kind,
            project_id.as_deref(),
            agent_id.as_deref(),
            &title,
            &now,
        )?;
        tx.commit()?;
        Ok(event)
    }

    pub fn sync_due_notifications(
        conn: &mut Connection,
        utc_offset_minutes: i32,
    ) -> AppResult<usize> {
        if !(-840..=840).contains(&utc_offset_minutes) {
            return Err(AppError::InvalidInput);
        }
        let zone = FixedOffset::east_opt(-utc_offset_minutes * 60).ok_or(AppError::InvalidInput)?;
        let today = Utc::now().with_timezone(&zone).date_naive();
        let midnight = today.and_hms_opt(0, 0, 0).ok_or(AppError::InvalidInput)?;
        let since = zone
            .from_local_datetime(&midnight)
            .single()
            .ok_or(AppError::InvalidInput)?
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let next = today
            .succ_opt()
            .ok_or(AppError::InvalidInput)?
            .and_hms_opt(0, 0, 0)
            .ok_or(AppError::InvalidInput)?;
        let until = zone
            .from_local_datetime(&next)
            .single()
            .ok_or(AppError::InvalidInput)?
            .with_timezone(&Utc)
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let tasks = personal::due_tasks(&tx, &since, &until)?;
        let now = Utc::now().to_rfc3339();
        let mut count = 0;
        personal::dismiss_obsolete_calendar_reminders(&tx,&now)?;
        let soon=(Utc::now()+chrono::Duration::minutes(15)).to_rfc3339_opts(chrono::SecondsFormat::Millis,true);
        for event in personal::calendar_reminder_candidates(&tx,&now,&soon)? {
            let notice=PersonalNotification{
                id:Uuid::new_v4().to_string(),title:format!("Evento: {}",event.title),
                body:if event.all_day {"Evento de dia inteiro em sua agenda.".into()}else{"Seu evento começa em até 15 minutos ou já está em andamento.".into()},
                severity:"INFO".into(),target_kind:"CALENDAR".into(),target_id:event.id.clone(),project_id:event.project_id.clone(),agent_id:event.agent_id.clone(),created_at:now.clone(),read_at:None,dismissed_at:None,kind:"SYSTEM_NOTICE".into(),dedup_key:Some(format!("CALENDAR_REMINDER:{}:{}",event.id,event.starts_at)),
            };
            if personal::insert_notification(&tx,&notice)?>0 {
                change(&tx,"NOTIFICATION_CREATED",event.project_id.as_deref(),event.agent_id.as_deref(),&notice.title,&now)?;count+=1;
            }
        }
        let dismissed = personal::dismiss_recovered_agent_notices(&tx, &now)?;
        if dismissed > 0 {
            change(
                &tx,
                "AGENT_ERROR_NOTICE_RESOLVED",
                None,
                None,
                "Aviso de Agent resolvido",
                &now,
            )?;
            count += dismissed;
        }
        for task in tasks {
            let Some(due) = task.due_at.as_deref() else {
                continue;
            };
            let overdue = date(due)?.with_timezone(&zone).date_naive() < today;
            let kind = if overdue { "TASK_OVERDUE" } else { "TASK_DUE" };
            let title = format!(
                "{}: {}",
                if overdue {
                    "Tarefa atrasada"
                } else {
                    "Tarefa para hoje"
                },
                task.title
            );
            if notification(
                &tx,
                kind,
                &title,
                "TASK",
                &task.id,
                task.project_id.as_deref(),
                task.agent_id.as_deref(),
                &now,
            )? {
                change(
                    &tx,
                    "NOTIFICATION_CREATED",
                    task.project_id.as_deref(),
                    task.agent_id.as_deref(),
                    &title,
                    &now,
                )?;
                count += 1;
            }
        }
        for (agent_id, name, project_id) in personal::error_agents(&tx)? {
            let title = format!("Agent com erro: {}", name);
            if notification(
                &tx,
                "AGENT_ERROR",
                &title,
                "AGENT",
                &agent_id,
                project_id.as_deref(),
                Some(&agent_id),
                &now,
            )? {
                change(
                    &tx,
                    "NOTIFICATION_CREATED",
                    project_id.as_deref(),
                    Some(&agent_id),
                    &title,
                    &now,
                )?;
                count += 1;
            }
        }
        tx.commit()?;
        Ok(count)
    }
    pub fn list_notifications(
        conn: &Connection,
        limit: i64,
        offset: i64,
    ) -> AppResult<Vec<PersonalNotification>> {
        crate::domain::validation::page(limit, offset)?;
        Ok(personal::list_notifications(conn, limit, offset)?)
    }
    pub fn mark_all_notifications(conn: &mut Connection) -> AppResult<usize> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let now = Utc::now().to_rfc3339();
        let count = personal::mark_all_notifications(&tx, &now)?;
        if count > 0 {
            change(
                &tx,
                "NOTIFICATIONS_READ",
                None,
                None,
                "Notificações lidas",
                &now,
            )?;
        }
        tx.commit()?;
        Ok(count)
    }
    pub fn mark_notification(
        conn: &mut Connection,
        id: &str,
        dismiss: bool,
        read: bool,
    ) -> AppResult<(PersonalNotification, (String, String))> {
        crate::domain::validation::id(id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let existing = personal::get_notification(&tx, id)?
            .filter(|v| v.dismissed_at.is_none())
            .ok_or(AppError::NotFound)?;
        let now = Utc::now().to_rfc3339();
        personal::mark_notification(&tx, id, &now, dismiss, read)?;
        let event = change(
            &tx,
            if dismiss {
                "NOTIFICATION_DISMISSED"
            } else if read {
                "NOTIFICATION_READ"
            } else {
                "NOTIFICATION_UNREAD"
            },
            existing.project_id.as_deref(),
            existing.agent_id.as_deref(),
            "Notificação atualizada",
            &now,
        )?;
        let value = personal::get_notification(&tx, id)?.ok_or(AppError::NotFound)?;
        tx.commit()?;
        Ok((value, event))
    }
}
