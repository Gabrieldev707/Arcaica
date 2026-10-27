CREATE TABLE events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  correlation_id TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_events_project_time ON events(project_id, occurred_at DESC, id DESC);
CREATE INDEX idx_events_agent_time ON events(agent_id, occurred_at DESC, id DESC);

CREATE TABLE activities (
  id TEXT PRIMARY KEY,
  event_id TEXT UNIQUE REFERENCES events(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL CHECK (severity IN ('INFO','SUCCESS','WARNING','ERROR')),
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX idx_activities_time ON activities(created_at DESC, id DESC);
CREATE INDEX idx_activities_project_time ON activities(project_id, created_at DESC);

CREATE TABLE memory_entries (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('NOTE','FACT','DECISION','INSIGHT','SESSION_SUMMARY','PREFERENCE','CONTEXT')),
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 16384),
  source TEXT NOT NULL CHECK (source IN ('USER','AGENT','SYSTEM','IMPORT')),
  created_by TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK (project_id IS NOT NULL OR agent_id IS NOT NULL)
);
CREATE INDEX idx_memory_project_time ON memory_entries(project_id, archived_at, created_at DESC);
CREATE INDEX idx_memory_agent_time ON memory_entries(agent_id, archived_at, created_at DESC);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT,
  provider TEXT NOT NULL CHECK (provider IN ('LOCAL','CHATGPT','CODEX','CLAUDE','CLAUDE_CODE')),
  external_session_id TEXT,
  summary TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_conversations_project_time ON conversations(project_id, archived_at, updated_at DESC);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('USER','ASSISTANT','SYSTEM','TOOL')),
  content TEXT NOT NULL CHECK (length(content) <= 65536),
  created_at TEXT NOT NULL
);
CREATE INDEX idx_messages_conversation_time ON messages(conversation_id, created_at, id);

CREATE TABLE artifacts (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  path TEXT,
  uri TEXT,
  metadata_json TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (path IS NOT NULL OR uri IS NOT NULL)
);
CREATE INDEX idx_artifacts_project_time ON artifacts(project_id, created_at DESC);

CREATE TABLE findings (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  severity TEXT,
  confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  status TEXT NOT NULL CHECK (status IN ('OPEN','CONFIRMED','REJECTED','RESOLVED')),
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_findings_project_status ON findings(project_id, status, updated_at DESC);

CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','COMPLETED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_goals_project_status ON goals(project_id, status);

CREATE TABLE missions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  goal_id TEXT REFERENCES goals(id) ON DELETE RESTRICT,
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PLANNED','WAITING_APPROVAL','RUNNING','PAUSED','BLOCKED','COMPLETED','FAILED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_missions_project_status ON missions(project_id, status, updated_at DESC);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  mission_id TEXT NOT NULL REFERENCES missions(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING','READY','WORKING','WAITING','BLOCKED','DONE','FAILED','CANCELLED','INTERRUPTED')),
  order_index INTEGER NOT NULL CHECK (order_index >= 0),
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (mission_id, order_index)
);
CREATE INDEX idx_tasks_mission_status ON tasks(mission_id, status, order_index);

CREATE TABLE usage_records (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  mission_id TEXT REFERENCES missions(id) ON DELETE RESTRICT,
  input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0),
  cost_minor INTEGER CHECK (cost_minor IS NULL OR cost_minor >= 0),
  currency TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  recorded_at TEXT NOT NULL,
  CHECK ((cost_minor IS NULL AND currency IS NULL) OR (cost_minor IS NOT NULL AND currency IS NOT NULL))
);
CREATE INDEX idx_usage_project_time ON usage_records(project_id, recorded_at DESC);
