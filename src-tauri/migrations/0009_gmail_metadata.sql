-- Gmail metadata cache: no message body, raw MIME, attachments or credentials.
CREATE TABLE external_mail_messages (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  external_id TEXT NOT NULL CHECK (length(external_id) BETWEEN 1 AND 256),
  thread_id TEXT NOT NULL CHECK (length(thread_id) BETWEEN 1 AND 256),
  subject TEXT NOT NULL CHECK (length(subject) <= 240),
  sender TEXT NOT NULL CHECK (length(sender) <= 320),
  snippet TEXT NOT NULL CHECK (length(snippet) <= 400),
  received_at TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','DELETED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE (connection_id,external_id)
);
CREATE INDEX idx_external_mail_recent ON external_mail_messages(connection_id,status,received_at DESC);
CREATE INDEX idx_external_mail_project ON external_mail_messages(project_id,status,received_at DESC);
