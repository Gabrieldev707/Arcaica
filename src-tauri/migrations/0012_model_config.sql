-- Provider configuration metadata only. API keys stay in SecretStore.
CREATE TABLE agent_model_configs (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL UNIQUE REFERENCES agents(id) ON DELETE RESTRICT,
  provider_key TEXT NOT NULL CHECK (provider_key='OPENAI'),
  model_key TEXT NOT NULL CHECK (length(model_key) BETWEEN 1 AND 128),
  max_output_tokens INTEGER NOT NULL CHECK (max_output_tokens BETWEEN 16 AND 8192),
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  credential_ref TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
