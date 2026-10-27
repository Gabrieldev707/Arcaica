-- Metadata references only. File bytes and Google credentials are never stored here.
CREATE TABLE external_drive_files (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  external_id TEXT NOT NULL CHECK (length(external_id) BETWEEN 1 AND 512),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 240),
  mime_type TEXT CHECK (mime_type IS NULL OR length(mime_type) <= 255),
  size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes >= 0),
  modified_at TEXT,
  web_view_link TEXT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','DELETED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE (connection_id, external_id)
);
CREATE INDEX idx_external_drive_files_active ON external_drive_files(status, name, id);
CREATE INDEX idx_external_drive_files_project ON external_drive_files(project_id, status, name);
