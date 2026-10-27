CREATE TABLE access_subjects (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('USER','COMPANION','AGENT','SUPPORT','WORKER')),
 subject_key TEXT NOT NULL UNIQUE, agent_id TEXT UNIQUE REFERENCES agents(id) ON DELETE RESTRICT,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)), revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK((kind IN ('AGENT','WORKER') AND agent_id IS NOT NULL) OR (kind NOT IN ('AGENT','WORKER') AND agent_id IS NULL))
);
CREATE TABLE subject_rules (
 id TEXT PRIMARY KEY, subject_id TEXT NOT NULL REFERENCES access_subjects(id) ON DELETE RESTRICT,
 capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
 scope_key TEXT NOT NULL CHECK(length(scope_key) BETWEEN 1 AND 256),
 decision TEXT NOT NULL CHECK(decision IN ('ALLOW','ASK','DENY')), revision INTEGER NOT NULL CHECK(revision>=1),
 UNIQUE(subject_id,capability_key,scope_key)
);
CREATE TABLE subject_operations (
 id TEXT PRIMARY KEY, subject_id TEXT NOT NULL REFERENCES access_subjects(id) ON DELETE RESTRICT,
 project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
 capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
 target_ref TEXT NOT NULL CHECK(length(target_ref) BETWEEN 1 AND 1024),
 context_hash TEXT NOT NULL CHECK(length(context_hash)=64 AND context_hash NOT GLOB '*[^0-9a-f]*'),
 grant_revision INTEGER NOT NULL CHECK(grant_revision>=1), idempotency_key TEXT NOT NULL CHECK(length(idempotency_key) BETWEEN 1 AND 128),
 status TEXT NOT NULL CHECK(status IN ('RECEIVED','WAITING_PERMISSION','AUTHORIZED','DISPATCHING','SUCCEEDED','FAILED','CANCELLED','UNKNOWN')),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
 UNIQUE(subject_id,idempotency_key)
);
CREATE TABLE subject_approvals (
 id TEXT PRIMARY KEY, operation_id TEXT NOT NULL REFERENCES subject_operations(id) ON DELETE RESTRICT,
 context_token TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','DENIED','EXPIRED','CANCELLED')),
 expires_at TEXT NOT NULL, resolved_at TEXT, consumed_at TEXT,
 UNIQUE(operation_id,context_token)
);
CREATE INDEX subject_operations_status ON subject_operations(subject_id,status);
INSERT INTO access_subjects VALUES
 ('adca0000-0000-4000-8000-000000000001','USER','LOCAL_USER',NULL,1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('adca0000-0000-4000-8000-000000000002','COMPANION','COMPANION_MAIN',NULL,1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES
 ('workspace.discover','Consultar fontes concedidas','LOW','LOCAL_CORE','workspace.discover',1,'2026-10-15','2026-10-15'),
 ('workspace.index','Indexar texto local concedido','LOW','LOCAL_CORE','workspace.index',1,'2026-10-15','2026-10-15'),
 ('workspace.read','Ler trechos locais concedidos','LOW','LOCAL_CORE','workspace.read',1,'2026-10-15','2026-10-15'),
 ('context.export','Exportar contexto selecionado','HIGH','LOCAL_CORE','context.export',1,'2026-10-15','2026-10-15');
