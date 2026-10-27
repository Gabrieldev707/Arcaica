-- Project ↔ project through capabilities. A link (consumer needs X, provider provides X) is found from the contracts;
-- this table keeps only the user's decision on it, bound to the provider's contract as it was then (a changed
-- contract makes the link STALE until approved again). Approving lists the provider's MCP tools once.
CREATE TABLE capability_links (
  id TEXT PRIMARY KEY,
  consumer_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  provider_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  capability TEXT NOT NULL CHECK (length(capability) BETWEEN 1 AND 64),
  status TEXT NOT NULL CHECK (status IN ('APPROVED','REJECTED')),
  provider_hash TEXT NOT NULL,
  tools_json TEXT NOT NULL DEFAULT '[]' CHECK (length(tools_json) <= 65536),
  server_json TEXT CHECK (server_json IS NULL OR length(server_json) <= 2000),
  decided_at TEXT NOT NULL,
  UNIQUE (consumer_project_id, provider_project_id, capability),
  CHECK (consumer_project_id <> provider_project_id)
);

-- One call of a provider's MCP tool, asked by the consumer's Agent through an approved link. It runs only after the
-- user approves this exact tool and input.
CREATE TABLE capability_calls (
  id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL REFERENCES capability_links(id) ON DELETE RESTRICT,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  consumer_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  provider_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  capability TEXT NOT NULL CHECK (length(capability) BETWEEN 1 AND 64),
  tool TEXT NOT NULL CHECK (length(tool) BETWEEN 1 AND 64),
  input_json TEXT NOT NULL CHECK (length(input_json) <= 8000),
  provider_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING_APPROVAL','APPROVED','RUNNING','SUCCEEDED','FAILED','DENIED','INTERRUPTED')),
  result_json TEXT CHECK (result_json IS NULL OR length(result_json) <= 70000),
  error TEXT CHECK (error IS NULL OR length(error) <= 2000),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  finished_at TEXT
);
CREATE INDEX idx_capability_calls_consumer ON capability_calls(consumer_project_id, created_at DESC);
CREATE INDEX idx_capability_calls_status ON capability_calls(status);
