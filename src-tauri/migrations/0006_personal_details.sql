-- Add domain metadata without rewriting or deleting existing personal records.
ALTER TABLE file_references RENAME TO file_references_v1;
CREATE TABLE file_references (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  locator TEXT NOT NULL CHECK (length(trim(locator)) BETWEEN 1 AND 4096),
  kind TEXT NOT NULL CHECK (kind IN ('LOCAL_PATH','LOCAL_FILE','LOCAL_FOLDER','URL','ARTIFACT','FUTURE_EXTERNAL')),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 8192),
  mime_type TEXT CHECK (mime_type IS NULL OR length(mime_type) <= 255),
  size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes >= 0),
  source TEXT NOT NULL DEFAULT 'USER' CHECK (source IN ('USER','ARCADIA','FUTURE_EXTERNAL')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1)),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
INSERT INTO file_references(id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at)
  SELECT id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at FROM file_references_v1;
DROP TABLE file_references_v1;
CREATE INDEX idx_file_references_active ON file_references(archived_at,pinned DESC,updated_at DESC);
CREATE INDEX idx_file_references_project ON file_references(project_id,archived_at,updated_at DESC);
CREATE UNIQUE INDEX idx_file_references_active_locator ON file_references(kind,locator,IFNULL(project_id,'')) WHERE archived_at IS NULL;

ALTER TABLE calendar_items ADD COLUMN source TEXT NOT NULL DEFAULT 'LOCAL' CHECK (source='LOCAL');
ALTER TABLE calendar_items ADD COLUMN external_id TEXT;
ALTER TABLE calendar_items ADD COLUMN status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED','CANCELLED'));

ALTER TABLE personal_notifications ADD COLUMN kind TEXT NOT NULL DEFAULT 'SYSTEM_NOTICE' CHECK (kind IN ('TASK_DUE','TASK_OVERDUE','PROJECT_STATE','AGENT_ERROR','APPROVAL_PENDING','BACKEND_ISSUE','SYSTEM_NOTICE'));
ALTER TABLE personal_notifications ADD COLUMN dedup_key TEXT;
CREATE UNIQUE INDEX idx_personal_notifications_dedup ON personal_notifications(dedup_key) WHERE dedup_key IS NOT NULL;
