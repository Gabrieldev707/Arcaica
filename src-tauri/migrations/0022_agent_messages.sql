-- Messages between the Agents of different projects. Plain data: a message never runs anything. Each one is kept
-- (the log the user reads); when the sender's rule for agent.message is ASK it waits for the user's approval.
CREATE TABLE agent_messages (
  id TEXT PRIMARY KEY,
  from_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  to_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  from_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  to_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  reply_to_id TEXT REFERENCES agent_messages(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('PENDING_APPROVAL','SENT','READ','ANSWERED','DENIED')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  read_at TEXT,
  CHECK (from_agent_id <> to_agent_id),
  CHECK (from_project_id <> to_project_id)
);
CREATE INDEX idx_agent_messages_inbox ON agent_messages(to_agent_id, status, created_at);
CREATE INDEX idx_agent_messages_sender ON agent_messages(from_agent_id, created_at);
CREATE INDEX idx_agent_messages_time ON agent_messages(created_at DESC);
