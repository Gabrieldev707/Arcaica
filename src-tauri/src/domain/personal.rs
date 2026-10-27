use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalTask {
    pub id: String,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub due_at: Option<String>,
    pub scheduled_at: Option<String>,
    pub completed_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalNote {
    pub id: String,
    pub title: String,
    pub content: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub pinned: bool,
    pub created_at: String,
    pub updated_at: String,
    pub archived_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileReference {
    pub id: String,
    pub title: String,
    pub locator: String,
    pub kind: String,
    pub description: String,
    pub mime_type: Option<String>,
    pub size_bytes: Option<i64>,
    pub source: String,
    pub pinned: bool,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub archived_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarItem {
    pub id: String,
    pub title: String,
    pub description: String,
    pub starts_at: String,
    pub ends_at: String,
    pub all_day: bool,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub cancelled_at: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalNotification {
    pub id: String,
    pub title: String,
    pub body: String,
    pub severity: String,
    pub target_kind: String,
    pub target_id: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub created_at: String,
    pub read_at: Option<String>,
    pub dismissed_at: Option<String>,
    pub kind: String,
    pub dedup_key: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectOverview {
    pub agent_count: i64,
    pub open_task_count: i64,
    pub next_event_title: Option<String>,
    pub next_event_at: Option<String>,
    pub recent_notes: Vec<String>,
    pub recent_files: Vec<String>,
    pub recent_activity: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TodayProjection {
    pub overdue_count: i64,
    pub due_count: i64,
    pub calendar_count: i64,
    pub overdue_tasks: Vec<PersonalTask>,
    pub due_tasks: Vec<PersonalTask>,
    pub upcoming_tasks: Vec<PersonalTask>,
    pub calendar_today: Vec<CalendarItem>,
    pub next_event: Option<CalendarItem>,
    pub unread_notifications: Vec<PersonalNotification>,
    pub recent_notes: Vec<PersonalNote>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TaskInput {
    pub id: Option<String>,
    pub title: String,
    #[serde(default)]
    pub description: String,
    pub status: String,
    pub priority: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub due_at: Option<String>,
    pub scheduled_at: Option<String>,
    pub expected_updated_at: Option<String>,
    pub utc_offset_minutes: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NoteInput {
    pub id: Option<String>,
    pub title: String,
    #[serde(default)]
    pub content: String,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    #[serde(default)]
    pub pinned: bool,
    pub expected_updated_at: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FileInput {
    pub id: Option<String>,
    pub title: String,
    pub locator: String,
    pub kind: String,
    #[serde(default)]
    pub description: String,
    pub mime_type: Option<String>,
    pub size_bytes: Option<i64>,
    #[serde(default)]
    pub pinned: bool,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub expected_updated_at: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CalendarInput {
    pub id: Option<String>,
    pub title: String,
    #[serde(default)]
    pub description: String,
    pub starts_at: String,
    pub ends_at: Option<String>,
    #[serde(default)]
    pub all_day: bool,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub expected_updated_at: Option<String>,
    pub utc_offset_minutes: Option<i32>,
}
