use arcadia_lib::db::{migrate_to, open_connection, LATEST_VERSION};
use arcadia_lib::domain::personal::{CalendarInput, FileInput, NoteInput, TaskInput};
use arcadia_lib::repositories::{personal, search};
use arcadia_lib::services::personal::PersonalService;
use arcadia_lib::services::AgentService;
use arcadia_lib::services::ProjectService;
use rusqlite::Connection;

fn db() -> (tempfile::TempDir, Connection) {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = open_connection(&dir.path().join("arcadia.db")).unwrap();
    migrate_to(&mut conn, LATEST_VERSION).unwrap();
    (dir, conn)
}
fn task(title: &str) -> TaskInput {
    TaskInput {
        id: None,
        title: title.into(),
        description: "ação local".into(),
        status: "TODO".into(),
        priority: "NORMAL".into(),
        project_id: None,
        agent_id: None,
        due_at: Some("2026-10-13T18:00:00Z".into()),
        scheduled_at: None,
        expected_updated_at: None,
        utc_offset_minutes: None,
    }
}
#[test]
fn personal_records_are_persistent_and_searchable_without_mission_tasks() {
    let (dir, mut conn) = db();
    let (created, _) = PersonalService::save_task(&mut conn, task("Revisar Arcádia")).unwrap();
    let (note, _) = PersonalService::save_note(
        &mut conn,
        NoteInput {
            id: None,
            title: "Ideias do dia".into(),
            content: "Planejar próximos passos".into(),
            project_id: None,
            agent_id: None,
            pinned: true,
            expected_updated_at: None,
        },
    )
    .unwrap();
    let (file, _) = PersonalService::save_file(
        &mut conn,
        FileInput {
            id: None,
            title: "Documento V2".into(),
            locator: concat!(env!("CARGO_MANIFEST_DIR"), "/Cargo.toml").into(),
            kind: "LOCAL_FILE".into(),
            description: "Referência".into(),
            mime_type: Some("text/plain".into()),
            size_bytes: None,
            pinned: false,
            project_id: None,
            agent_id: None,
            expected_updated_at: None,
        },
    )
    .unwrap();
    let (calendar, _) = PersonalService::save_calendar(
        &mut conn,
        CalendarInput {
            id: None,
            title: "Revisão local".into(),
            description: "Revisar produto".into(),
            starts_at: "2026-10-14T10:00:00-03:00".into(),
            ends_at: Some("2026-10-14T11:00:00-03:00".into()),
            all_day: false,
            project_id: None,
            agent_id: None,
            expected_updated_at: None,
            utc_offset_minutes: Some(180),
        },
    )
    .unwrap();
    assert_eq!(calendar.starts_at, "2026-10-14T13:00:00.000Z");
    assert_eq!(PersonalService::list_tasks(&conn, 100, 0).unwrap().len(), 1);
    assert_eq!(PersonalService::list_notes(&conn, 100, 0).unwrap().len(), 1);
    assert_eq!(PersonalService::list_files(&conn, 100, 0).unwrap().len(), 1);
    assert_eq!(
        PersonalService::list_calendar(
            &conn,
            "2026-10-14T00:00:00Z",
            "2026-10-15T00:00:00Z",
            100,
            0
        )
        .unwrap()
        .len(),
        1
    );
    assert!(search::search(&conn, "Arcádia", 20)
        .unwrap()
        .iter()
        .any(|hit| hit.id == created.id && hit.kind == "TASK"));
    assert!(search::search(&conn, "Ideias", 20)
        .unwrap()
        .iter()
        .any(|hit| hit.id == note.id && hit.kind == "NOTE"));
    assert!(search::search(&conn, "Documento V2", 20)
        .unwrap()
        .iter()
        .any(|hit| hit.id == file.id && hit.kind == "FILE"));
    assert!(search::search(&conn, "Revisão local", 20)
        .unwrap()
        .iter()
        .any(|hit| hit.id == calendar.id && hit.kind == "CALENDAR"));
    let mission_count: i64 = conn
        .query_row("SELECT count(*) FROM tasks", [], |r| r.get(0))
        .unwrap();
    assert_eq!(mission_count, 0);
    let mut fk = conn.prepare("PRAGMA foreign_key_check").unwrap();
    assert!(fk.query([]).unwrap().next().unwrap().is_none());
    drop(fk);
    drop(conn);
    let mut reopened = open_connection(&dir.path().join("arcadia.db")).unwrap();
    migrate_to(&mut reopened, LATEST_VERSION).unwrap();
    assert_eq!(
        PersonalService::get_task(&reopened, &created.id)
            .unwrap()
            .id,
        created.id
    );
    assert_eq!(
        PersonalService::get_note(&reopened, &note.id)
            .unwrap()
            .content,
        note.content
    );
    assert_eq!(
        PersonalService::get_file(&reopened, &file.id)
            .unwrap()
            .locator,
        file.locator
    );
    assert_eq!(
        PersonalService::get_calendar(&reopened, &calendar.id)
            .unwrap()
            .starts_at,
        calendar.starts_at
    );
}
#[test]
fn revisions_validation_archive_and_notifications_are_enforced() {
    let (_dir, mut conn) = db();
    let (created, _) = PersonalService::save_task(&mut conn, task("Tarefa do dia")).unwrap();
    assert_eq!(
        PersonalService::list_notifications(&conn, 100, 0)
            .unwrap()
            .len(),
        1
    );
    let alert = PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .remove(0);
    let (read, _) = PersonalService::mark_notification(&mut conn, &alert.id, false, true).unwrap();
    assert!(read.read_at.is_some());
    let (unread, _) =
        PersonalService::mark_notification(&mut conn, &alert.id, false, false).unwrap();
    assert!(unread.read_at.is_none());
    assert_eq!(
        PersonalService::mark_all_notifications(&mut conn).unwrap(),
        1
    );
    let mut update = task("Tarefa concluída");
    update.id = Some(created.id.clone());
    update.status = "DONE".into();
    update.expected_updated_at = Some(created.updated_at.clone());
    let (done, _) = PersonalService::save_task(&mut conn, update.clone()).unwrap();
    assert!(done.completed_at.is_some());
    assert!(PersonalService::save_task(&mut conn, update).is_err());
    assert!(personal::get_notification(&conn, &alert.id)
        .unwrap()
        .unwrap()
        .dismissed_at
        .is_some());
    assert!(PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .is_empty());
    let mut reopened = task("Tarefa reaberta");
    reopened.id = Some(done.id.clone());
    reopened.expected_updated_at = Some(done.updated_at.clone());
    let (active, _) = PersonalService::save_task(&mut conn, reopened).unwrap();
    assert!(active.completed_at.is_none());
    assert_eq!(active.status, "TODO");
    assert_eq!(
        PersonalService::list_notifications(&conn, 100, 0)
            .unwrap()
            .len(),
        1
    );
    let (note, _) = PersonalService::save_note(
        &mut conn,
        NoteInput {
            id: None,
            title: "Arquivar".into(),
            content: "Conteúdo".into(),
            project_id: None,
            agent_id: None,
            pinned: false,
            expected_updated_at: None,
        },
    )
    .unwrap();
    assert!(PersonalService::archive(&mut conn, "NOTE", &note.id, "2020-01-01T00:00:00Z").is_err());
    PersonalService::archive(&mut conn, "NOTE", &note.id, &note.updated_at).unwrap();
    assert!(PersonalService::get_note(&conn, &note.id).is_err());
    assert!(personal::get_note(&conn, &note.id)
        .unwrap()
        .unwrap()
        .archived_at
        .is_some());
    assert!(PersonalService::list_tasks(&conn, 101, 0).is_err());
    let mut bad = task("Inválida");
    bad.priority = "UNKNOWN".into();
    assert!(PersonalService::save_task(&mut conn, bad).is_err());
    assert!(PersonalService::list_calendar(&conn, "bad", "2026-10-15T00:00:00Z", 10, 0).is_err());
}

#[test]
fn notification_uses_local_day_when_utc_date_rolls_over() {
    let (_dir, mut conn) = db();
    let local_today = chrono::Local::now().date_naive();
    let local_end = local_today.and_hms_opt(23, 59, 0).unwrap();
    let due = local_end
        .and_local_timezone(chrono::Local)
        .single()
        .unwrap()
        .to_rfc3339();
    let mut input = task("Prazo local");
    input.due_at = Some(due);
    let (created, _) = PersonalService::save_task(&mut conn, input).unwrap();
    assert!(PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .iter()
        .any(|n| n.target_id == created.id));
}

#[test]
fn migration_six_preserves_version_five_references_and_reopens() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("old.db");
    let mut conn = open_connection(&path).unwrap();
    migrate_to(&mut conn, 5).unwrap();
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute("INSERT INTO file_references(id,title,locator,kind,description,created_at,updated_at) VALUES (?1,'Existing','https://example.com','URL','','2026-10-13T00:00:00Z','2026-10-13T00:00:00Z')",[&id]).unwrap();
    migrate_to(&mut conn, 6).unwrap();
    let value = personal::get_file(&conn, &id).unwrap().unwrap();
    assert_eq!(value.locator, "https://example.com");
    assert_eq!(value.source, "USER");
    let mut fk = conn.prepare("PRAGMA foreign_key_check").unwrap();
    assert!(fk.query([]).unwrap().next().unwrap().is_none());
    drop(fk);
    drop(conn);
    let mut reopened = open_connection(&path).unwrap();
    migrate_to(&mut reopened, LATEST_VERSION).unwrap();
    assert!(personal::get_file(&reopened, &id).unwrap().is_some());
}

#[test]
fn personal_input_guards_and_due_notice_deduplicate() {
    let (_dir, mut conn) = db();
    assert!(PersonalService::save_note(
        &mut conn,
        NoteInput {
            id: None,
            title: "Vazia".into(),
            content: "  ".into(),
            project_id: None,
            agent_id: None,
            pinned: false,
            expected_updated_at: None
        }
    )
    .is_err());
    let file = |locator: &str, kind: &str| FileInput {
        id: None,
        title: "Documento".into(),
        locator: locator.into(),
        kind: kind.into(),
        description: String::new(),
        mime_type: None,
        size_bytes: None,
        pinned: false,
        project_id: None,
        agent_id: None,
        expected_updated_at: None,
    };
    assert!(PersonalService::save_file(&mut conn, file("../private.txt", "LOCAL_FILE")).is_err());
    assert!(PersonalService::save_file(
        &mut conn,
        file("C:\\Windows\\System32\\calc.exe", "LOCAL_FILE")
    )
    .is_err());
    assert!(
        PersonalService::save_file(&mut conn, file("https://user@example.com", "URL")).is_err()
    );
    assert!(PersonalService::save_file(&mut conn, file("https://", "URL")).is_err());
    assert!(PersonalService::save_file(&mut conn, file("C:\\not-here.txt", "LOCAL_FILE")).is_err());
    let (url, _) =
        PersonalService::save_file(&mut conn, file("https://example.com/guide", "URL")).unwrap();
    assert_eq!(url.kind, "URL");
    assert!(
        PersonalService::save_file(&mut conn, file("https://example.com/guide", "URL")).is_err()
    );
    let local_today = chrono::Local::now().date_naive();
    let due = local_today
        .and_hms_opt(23, 59, 0)
        .unwrap()
        .and_local_timezone(chrono::Local)
        .single()
        .unwrap()
        .to_rfc3339();
    let mut input = task("Uma notificação");
    input.due_at = Some(due);
    input.utc_offset_minutes = Some(-chrono::Local::now().offset().local_minus_utc() / 60);
    let (task, _) = PersonalService::save_task(&mut conn, input).unwrap();
    let first = PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .len();
    PersonalService::sync_due_notifications(
        &mut conn,
        -chrono::Local::now().offset().local_minus_utc() / 60,
    )
    .unwrap();
    assert_eq!(
        PersonalService::list_notifications(&conn, 100, 0)
            .unwrap()
            .len(),
        first
    );
    assert!(PersonalService::project_overview(&conn, &task.id).is_err());
}

#[test]
fn project_overview_reflects_persisted_personal_records() {
    let (_dir, mut conn) = db();
    let project = ProjectService::create(&mut conn, "Personal overview", &[], None).unwrap();
    let mut input = task("Project task");
    input.project_id = Some(project.id.clone());
    PersonalService::save_task(&mut conn, input).unwrap();
    PersonalService::save_note(
        &mut conn,
        NoteInput {
            id: None,
            title: "Project note".into(),
            content: "Conteúdo".into(),
            project_id: Some(project.id.clone()),
            agent_id: None,
            pinned: false,
            expected_updated_at: None,
        },
    )
    .unwrap();
    let summary = PersonalService::project_overview(&conn, &project.id).unwrap();
    assert_eq!(summary.open_task_count, 1);
    assert!(summary.recent_notes.contains(&"Project note".into()));
    assert!(!summary.recent_activity.is_empty());
    ProjectService::set_status(&mut conn, &project.id, "PAUSED").unwrap();
    assert!(PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .iter()
        .any(|n| n.kind == "PROJECT_STATE" && n.project_id.as_deref() == Some(&project.id)));
    let mut fk = conn.prepare("PRAGMA foreign_key_check").unwrap();
    assert!(fk.query([]).unwrap().next().unwrap().is_none());
}

#[test]
fn calendar_all_day_range_cancel_and_pagination() {
    let (_dir, mut conn) = db();
    let project = ProjectService::create(&mut conn, "Calendar project", &[], None).unwrap();
    let input = CalendarInput {
        id: None,
        title: "Dia local".into(),
        description: String::new(),
        starts_at: "2026-10-14T15:00:00Z".into(),
        ends_at: None,
        all_day: true,
        project_id: Some(project.id.clone()),
        agent_id: None,
        expected_updated_at: None,
        utc_offset_minutes: Some(180),
    };
    let (event, _) = PersonalService::save_calendar(&mut conn, input).unwrap();
    assert_eq!(event.starts_at, "2026-10-14T03:00:00.000Z");
    assert_eq!(event.ends_at, "2026-10-15T03:00:00.000Z");
    assert_eq!(
        PersonalService::list_calendar(&conn, "2026-10-14T03:00:00Z", "2026-10-15T03:00:00Z", 1, 0)
            .unwrap()
            .len(),
        1
    );
    assert!(PersonalService::list_calendar(
        &conn,
        "2026-10-14T03:00:00Z",
        "2026-10-15T03:00:00Z",
        1,
        1
    )
    .unwrap()
    .is_empty());
    let bad = CalendarInput {
        id: None,
        title: "Ruim".into(),
        description: String::new(),
        starts_at: "2026-10-14T18:00:00Z".into(),
        ends_at: Some("2026-10-14T17:00:00Z".into()),
        all_day: false,
        project_id: None,
        agent_id: None,
        expected_updated_at: None,
        utc_offset_minutes: None,
    };
    assert!(PersonalService::save_calendar(&mut conn, bad).is_err());
    PersonalService::archive(&mut conn, "CALENDAR", &event.id, &event.updated_at).unwrap();
    assert!(PersonalService::get_calendar(&conn, &event.id).is_err());
}

#[test]
fn note_edit_pin_conflict_content_search_and_limit() {
    let (_dir, mut conn) = db();
    let original = NoteInput {
        id: None,
        title: "Plano".into(),
        content: "primeira versão".into(),
        project_id: None,
        agent_id: None,
        pinned: false,
        expected_updated_at: None,
    };
    let (first, _) = PersonalService::save_note(&mut conn, original).unwrap();
    let edit = NoteInput {
        id: Some(first.id.clone()),
        title: "Plano".into(),
        content: "pesquisa persistente".into(),
        project_id: None,
        agent_id: None,
        pinned: true,
        expected_updated_at: Some(first.updated_at.clone()),
    };
    let (updated, _) = PersonalService::save_note(&mut conn, edit.clone()).unwrap();
    assert!(updated.pinned);
    assert!(search::search(&conn, "pesquisa persistente", 20)
        .unwrap()
        .iter()
        .any(|v| v.id == updated.id));
    assert!(PersonalService::save_note(&mut conn, edit).is_err());
    let invalid = NoteInput {
        id: None,
        title: "Longa".into(),
        content: "x".repeat(65_537),
        project_id: None,
        agent_id: None,
        pinned: false,
        expected_updated_at: None,
    };
    assert!(PersonalService::save_note(&mut conn, invalid).is_err());
    assert_eq!(PersonalService::list_notes(&conn, 1, 0).unwrap().len(), 1);
    assert!(PersonalService::list_notes(&conn, 1, 1).unwrap().is_empty());
}

#[test]
fn overdue_is_detected_once_and_task_pages_are_bounded() {
    let (_dir, mut conn) = db();
    let local_yesterday = chrono::Local::now().date_naive().pred_opt().unwrap();
    let due = local_yesterday
        .and_hms_opt(12, 0, 0)
        .unwrap()
        .and_local_timezone(chrono::Local)
        .single()
        .unwrap()
        .to_rfc3339();
    let offset = -chrono::Local::now().offset().local_minus_utc() / 60;
    let mut old = task("Atrasada");
    old.due_at = Some(due);
    old.utc_offset_minutes = Some(offset);
    let (created, _) = PersonalService::save_task(&mut conn, old).unwrap();
    PersonalService::save_task(&mut conn, task("Outra")).unwrap();
    assert_eq!(PersonalService::list_tasks(&conn, 1, 0).unwrap().len(), 1);
    assert_eq!(PersonalService::list_tasks(&conn, 1, 1).unwrap().len(), 1);
    assert!(PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .iter()
        .any(|n| n.target_id == created.id && n.kind == "TASK_OVERDUE"));
    let count = PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .len();
    PersonalService::sync_due_notifications(&mut conn, offset).unwrap();
    PersonalService::sync_due_notifications(&mut conn, offset).unwrap();
    assert_eq!(
        PersonalService::list_notifications(&conn, 100, 0)
            .unwrap()
            .len(),
        count
    );
}

#[test]
fn agent_error_notice_is_backend_derived_and_deduplicated() {
    let (_dir, mut conn) = db();
    let agent = AgentService::create(&mut conn, "Error QA", "Watcher", None, None).unwrap();
    conn.execute(
        "UPDATE agents SET runtime_state='ERROR' WHERE id=?1",
        [&agent.id],
    )
    .unwrap();
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        1
    );
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        0
    );
    assert!(PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .iter()
        .any(|n| n.kind == "AGENT_ERROR" && n.agent_id.as_deref() == Some(&agent.id)));
    conn.execute(
        "UPDATE agents SET runtime_state='READY' WHERE id=?1",
        [&agent.id],
    )
    .unwrap();
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        1
    );
    assert!(!PersonalService::list_notifications(&conn, 100, 0)
        .unwrap()
        .iter()
        .any(|n| n.kind == "AGENT_ERROR"));
    conn.execute(
        "UPDATE agents SET runtime_state='ERROR' WHERE id=?1",
        [&agent.id],
    )
    .unwrap();
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        1
    );
}

#[test]
fn due_notice_sync_drains_bounded_batches() {
    let (_dir, mut conn) = db();
    for index in 0..251 {
        let id = uuid::Uuid::new_v4().to_string();
        let title = format!("Backlog {index}");
        conn.execute("INSERT INTO personal_tasks(id,title,description,status,priority,due_at,created_at,updated_at) VALUES (?1,?2,'','TODO','NORMAL','2020-01-01T00:00:00.000Z','2020-01-01T00:00:00Z','2020-01-01T00:00:00Z')",rusqlite::params![id,title]).unwrap();
    }
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        250
    );
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        1
    );
    assert_eq!(
        PersonalService::sync_due_notifications(&mut conn, 0).unwrap(),
        0
    );
    assert_eq!(
        PersonalService::list_notifications(&conn, 100, 0)
            .unwrap()
            .len(),
        100
    );
}

#[test]
fn today_projection_counts_beyond_first_task_page_and_includes_spanning_events() {
    let (_dir, conn) = db();
    let offset = 180;
    let empty = PersonalService::today(&conn, offset).unwrap();
    assert_eq!(
        (empty.overdue_count, empty.due_count, empty.calendar_count),
        (0, 0, 0)
    );
    let today = chrono::Utc::now()
        .with_timezone(&chrono::FixedOffset::west_opt(offset * 60).unwrap())
        .date_naive();
    let local_midnight = today
        .and_hms_opt(0, 0, 0)
        .unwrap()
        .and_local_timezone(chrono::FixedOffset::west_opt(offset * 60).unwrap())
        .single()
        .unwrap()
        .with_timezone(&chrono::Utc);
    let old = (local_midnight - chrono::Duration::days(1))
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    let due = (local_midnight + chrono::Duration::hours(12))
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    for index in 0..120 {
        conn.execute("INSERT INTO personal_tasks(id,title,description,status,priority,due_at,created_at,updated_at) VALUES (?1,?2,'','TODO','NORMAL',?3,?4,?4)",rusqlite::params![uuid::Uuid::new_v4().to_string(),format!("Overdue {index}"),old,due]).unwrap();
    }
    let due_id = uuid::Uuid::new_v4().to_string();
    conn.execute("INSERT INTO personal_tasks(id,title,description,status,priority,due_at,created_at,updated_at) VALUES (?1,'Today','', 'TODO','NORMAL',?2,?2,?2)",rusqlite::params![due_id,due]).unwrap();
    let event_id = uuid::Uuid::new_v4().to_string();
    let event_start = (local_midnight - chrono::Duration::hours(1))
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    let event_end = (local_midnight + chrono::Duration::hours(1))
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    conn.execute("INSERT INTO calendar_items(id,title,description,starts_at,ends_at,all_day,source,status,created_at,updated_at) VALUES (?1,'Spanning','',?2,?3,0,'LOCAL','CONFIRMED',?2,?2)",rusqlite::params![event_id,event_start,event_end]).unwrap();
    assert_eq!(
        PersonalService::list_tasks(&conn, 100, 0).unwrap().len(),
        100
    );
    let summary = PersonalService::today(&conn, offset).unwrap();
    assert_eq!(summary.overdue_count, 120);
    assert_eq!(summary.overdue_tasks.len(), 12);
    assert_eq!(summary.due_count, 1);
    assert_eq!(summary.due_tasks[0].id, due_id);
    assert_eq!(summary.calendar_count, 1);
    assert_eq!(summary.calendar_today[0].id, event_id);
    assert!(PersonalService::today(&conn, 900).is_err());
}
