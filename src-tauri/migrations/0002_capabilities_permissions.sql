CREATE TABLE skills (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL CHECK (origin IN ('NATIVE','PLUGIN','MCP','CUSTOM')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE skill_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE skill_package_skills (
  package_id TEXT NOT NULL REFERENCES skill_packages(id) ON DELETE RESTRICT,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  PRIMARY KEY (package_id, skill_id)
);

CREATE TABLE agent_skills (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  priority INTEGER NOT NULL DEFAULT 0,
  config_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, skill_id)
);

CREATE TABLE capabilities (
  key TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  risk TEXT NOT NULL CHECK (risk IN ('LOW','MEDIUM','HIGH')),
  provider TEXT NOT NULL,
  required_permission TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE connectors (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('MCP','API','WEBSOCKET','CLI','LOCAL','NODUS','GITHUB','CUSTOM')),
  status TEXT NOT NULL CHECK (status IN ('DISCONNECTED','CONNECTING','CONNECTED','DEGRADED','OFFLINE','ERROR')),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  secret_ref TEXT,
  config_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_connectors_project ON connectors(project_id, status);

CREATE TABLE connector_capabilities (
  connector_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  PRIMARY KEY (connector_id, capability_key)
);

CREATE TABLE agent_connectors (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  connector_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, connector_id)
);

CREATE TABLE permission_rules (
  id TEXT PRIMARY KEY,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL CHECK (decision IN ('ALLOW','ASK','DENY')),
  source TEXT NOT NULL CHECK (source IN ('USER','PROJECT')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((agent_id IS NOT NULL) != (project_id IS NOT NULL))
);
CREATE UNIQUE INDEX idx_permission_agent_scope ON permission_rules(agent_id, capability_key, scope_key) WHERE agent_id IS NOT NULL;
CREATE UNIQUE INDEX idx_permission_project_scope ON permission_rules(project_id, capability_key, scope_key) WHERE project_id IS NOT NULL;

CREATE TABLE agent_intents (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  context_token TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('RECEIVED','PROCESSING','WAITING_PERMISSION','COMPLETED','FAILED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX idx_agent_intents_agent_time ON agent_intents(agent_id, created_at DESC);

CREATE TABLE approval_requests (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  operation_id TEXT NOT NULL REFERENCES agent_intents(id) ON DELETE RESTRICT,
  context_token TEXT NOT NULL,
  description TEXT NOT NULL,
  payload_summary TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING','APPROVED','DENIED','EXPIRED','CANCELLED')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  resolved_at TEXT,
  consumed_at TEXT
);
CREATE INDEX idx_approvals_pending_agent ON approval_requests(agent_id, status, expires_at);
CREATE UNIQUE INDEX idx_approvals_operation_pending ON approval_requests(operation_id, context_token) WHERE status = 'PENDING';
