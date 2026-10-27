-- Turn identity and pending tool seals only; no transcript, credential or provider reasoning.
CREATE TABLE model_turns (
  message_id TEXT PRIMARY KEY REFERENCES messages(id) ON DELETE RESTRICT,
  request_id TEXT NOT NULL UNIQUE,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  state TEXT NOT NULL CHECK(state IN ('GENERATING','WAITING','COMPLETE','FAILED','CANCELLED')),
  provider_key TEXT NOT NULL CHECK(provider_key='OPENAI'),
  model_key TEXT NOT NULL CHECK(length(model_key) BETWEEN 1 AND 128),
  context_hash TEXT NOT NULL CHECK(length(context_hash)=64),
  selected_sources_json TEXT NOT NULL CHECK(length(selected_sources_json)<=16384),
  estimated_tokens INTEGER NOT NULL CHECK(estimated_tokens>=0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_model_turns_active_agent ON model_turns(agent_id) WHERE state IN ('GENERATING','WAITING');
CREATE TABLE model_turn_tools (
  message_id TEXT NOT NULL REFERENCES model_turns(message_id) ON DELETE RESTRICT,
  call_id TEXT NOT NULL CHECK(length(call_id) BETWEEN 1 AND 128),
  operation_id TEXT NOT NULL UNIQUE REFERENCES tool_executions(operation_id) ON DELETE RESTRICT,
  tool_name TEXT NOT NULL CHECK(length(tool_name) BETWEEN 1 AND 80),
  context_json TEXT NOT NULL CHECK(length(context_json)<=2048),
  state TEXT NOT NULL CHECK(state IN ('WAITING','READ','DENIED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(message_id,call_id)
);
