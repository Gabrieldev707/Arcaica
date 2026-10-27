-- External Calendar metadata only. OAuth tokens and authorization codes live in SecretStore.
CREATE TABLE connection_accounts (
  connection_id TEXT PRIMARY KEY REFERENCES connectors(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (length(provider) BETWEEN 1 AND 64),
  external_account_id TEXT,
  granted_scopes_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(granted_scopes_json)),
  token_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE calendar_sync_cursors (
  connection_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  calendar_id TEXT NOT NULL,
  sync_token TEXT,
  last_synced_at TEXT,
  PRIMARY KEY (connection_id, calendar_id)
);

CREATE TABLE external_calendar_events (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  calendar_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  etag TEXT,
  title TEXT NOT NULL CHECK (length(title) <= 240),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  all_day INTEGER NOT NULL CHECK (all_day IN (0,1)),
  status TEXT NOT NULL CHECK (status IN ('CONFIRMED','CANCELLED')),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE (connection_id, calendar_id, external_id)
);
CREATE INDEX idx_external_calendar_events_time ON external_calendar_events(connection_id,status,starts_at,ends_at);
CREATE INDEX idx_external_calendar_events_project ON external_calendar_events(project_id,status,starts_at);
