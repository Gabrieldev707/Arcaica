-- Agent identity to canonical body. No fixture or automatic Agent binding.
CREATE TABLE agent_embodiments (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL UNIQUE REFERENCES agents(id) ON DELETE RESTRICT,
  actor_key TEXT NOT NULL CHECK (length(actor_key) BETWEEN 1 AND 160),
  chassis_key TEXT NOT NULL CHECK (chassis_key = 'AGENT_CANONICAL_V1'),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_embodiment_active_actor ON agent_embodiments(actor_key) WHERE enabled=1;
CREATE TRIGGER trg_embodiment_validate_insert BEFORE INSERT ON agent_embodiments
WHEN NEW.enabled=1 AND (SELECT status FROM agents WHERE id=NEW.agent_id)='ARCHIVED'
BEGIN SELECT RAISE(ABORT,'INVALID_EMBODIMENT_BINDING'); END;
CREATE TRIGGER trg_embodiment_validate_update BEFORE UPDATE ON agent_embodiments
WHEN NEW.agent_id<>OLD.agent_id
  OR (NEW.enabled=1 AND (SELECT status FROM agents WHERE id=NEW.agent_id)='ARCHIVED')
BEGIN SELECT RAISE(ABORT,'INVALID_EMBODIMENT_BINDING'); END;
CREATE TRIGGER trg_agent_archive_embodiment AFTER UPDATE OF status ON agents
WHEN NEW.status='ARCHIVED'
BEGIN
  UPDATE agent_embodiments SET enabled=0,updated_at=NEW.updated_at WHERE agent_id=NEW.id;
END;
