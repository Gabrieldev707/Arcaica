-- Personal records are separate from mission tasks and Agent memory.
CREATE TABLE personal_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 16384),
  status TEXT NOT NULL CHECK (status IN ('TODO','IN_PROGRESS','BLOCKED','DONE','CANCELLED')),
  priority TEXT NOT NULL CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  due_at TEXT,
  scheduled_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_personal_tasks_status_due ON personal_tasks(status,due_at,id);
CREATE INDEX idx_personal_tasks_project ON personal_tasks(project_id,status,updated_at DESC);

CREATE TABLE personal_notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  content TEXT NOT NULL DEFAULT '' CHECK (length(content) <= 65536),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_personal_notes_active ON personal_notes(archived_at,pinned DESC,updated_at DESC);
CREATE INDEX idx_personal_notes_project ON personal_notes(project_id,archived_at,updated_at DESC);

CREATE TABLE file_references (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  locator TEXT NOT NULL CHECK (length(trim(locator)) BETWEEN 1 AND 4096),
  kind TEXT NOT NULL CHECK (kind IN ('LOCAL_PATH','URL')),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 8192),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_file_references_active ON file_references(archived_at,updated_at DESC);
CREATE INDEX idx_file_references_project ON file_references(project_id,archived_at,updated_at DESC);

CREATE TABLE calendar_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 8192),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  all_day INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0,1)),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  cancelled_at TEXT
);
CREATE INDEX idx_calendar_items_start ON calendar_items(cancelled_at,starts_at,id);
CREATE INDEX idx_calendar_items_project ON calendar_items(project_id,starts_at);

CREATE TABLE personal_notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 8192),
  severity TEXT NOT NULL CHECK (severity IN ('INFO','SUCCESS','WARNING','ERROR')),
  target_kind TEXT NOT NULL CHECK (target_kind IN ('TASK','NOTE','FILE','CALENDAR','PROJECT','AGENT','ACTIVITY')),
  target_id TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  read_at TEXT,
  dismissed_at TEXT
);
CREATE INDEX idx_personal_notifications_state ON personal_notifications(dismissed_at,read_at,created_at DESC);
