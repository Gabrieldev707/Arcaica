-- Tool outcomes retain bounded operational metadata. Result contents stay in their source tables.
CREATE TABLE tool_executions (
  operation_id TEXT PRIMARY KEY REFERENCES agent_intents(id) ON DELETE RESTRICT,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  tool_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('RECEIVED','WAITING','COMPLETED','DENIED','CANCELLED','FAILED')),
  item_count INTEGER NOT NULL DEFAULT 0 CHECK (item_count BETWEEN 0 AND 100),
  result_bytes INTEGER NOT NULL DEFAULT 0 CHECK (result_bytes BETWEEN 0 AND 16384),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  CHECK ((status IN ('RECEIVED','WAITING') AND completed_at IS NULL) OR
         (status IN ('COMPLETED','DENIED','CANCELLED','FAILED') AND completed_at IS NOT NULL))
);
CREATE INDEX idx_tool_executions_agent_time ON tool_executions(agent_id,created_at DESC,operation_id DESC);
