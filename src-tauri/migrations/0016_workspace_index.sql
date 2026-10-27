CREATE TABLE workspace_sources (
 id TEXT PRIMARY KEY, display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 120),
 canonical_path TEXT NOT NULL UNIQUE COLLATE NOCASE, platform TEXT NOT NULL, volume TEXT NOT NULL,
 file_identity TEXT, status TEXT NOT NULL CHECK(status IN ('ENABLED','DISABLED')),
 policy_revision INTEGER NOT NULL DEFAULT 1 CHECK(policy_revision>=1),
 exclusion_policy_json TEXT NOT NULL CHECK(json_valid(exclusion_policy_json) AND length(exclusion_policy_json)<=8192),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE project_sources (
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
 source_id TEXT NOT NULL REFERENCES workspace_sources(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL, PRIMARY KEY(project_id,source_id)
);
CREATE TABLE index_jobs (
 id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES workspace_sources(id) ON DELETE RESTRICT,
 source_revision INTEGER NOT NULL CHECK(source_revision>=1),
 state TEXT NOT NULL CHECK(state IN ('QUEUED','RUNNING','PAUSED','COMPLETE','FAILED','CANCELLED','INTERRUPTED')),
 checkpoint_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(checkpoint_json) AND length(checkpoint_json)<=65536),
 scanned INTEGER NOT NULL DEFAULT 0 CHECK(scanned>=0), indexed INTEGER NOT NULL DEFAULT 0 CHECK(indexed>=0),
 skipped INTEGER NOT NULL DEFAULT 0 CHECK(skipped>=0), derived_bytes INTEGER NOT NULL DEFAULT 0 CHECK(derived_bytes>=0),
 last_error_code TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX one_running_index_per_source ON index_jobs(source_id) WHERE state='RUNNING';
CREATE INDEX index_jobs_state ON index_jobs(state,source_id);
CREATE TABLE indexed_documents (
 id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES workspace_sources(id) ON DELETE RESTRICT,
 relative_path TEXT NOT NULL CHECK(length(relative_path) BETWEEN 1 AND 1024 AND substr(relative_path,1,1)!='/' AND instr(relative_path,':')=0 AND instr(relative_path,'\')=0 AND instr('/'||relative_path||'/','/../')=0 AND instr('/'||relative_path||'/','/./')=0),
 file_identity TEXT, state TEXT NOT NULL CHECK(state IN ('CURRENT','STALE','MISSING','UNSUPPORTED','EXCLUDED')),
 observed_size INTEGER NOT NULL CHECK(observed_size>=0), observed_mtime TEXT,
 last_seen_job_id TEXT REFERENCES index_jobs(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(source_id,relative_path)
);
CREATE TABLE document_revisions (
 id TEXT PRIMARY KEY, document_id TEXT NOT NULL REFERENCES indexed_documents(id) ON DELETE RESTRICT,
 hash TEXT NOT NULL CHECK(length(hash)=64 AND hash NOT GLOB '*[^0-9a-f]*'),
 parser_key TEXT NOT NULL, parser_version INTEGER NOT NULL CHECK(parser_version>=1),
 state TEXT NOT NULL CHECK(state IN ('CURRENT','STALE','PURGED')), byte_count INTEGER NOT NULL CHECK(byte_count>=0),
 observed_at TEXT NOT NULL, derived_bytes INTEGER NOT NULL CHECK(derived_bytes>=0)
);
CREATE UNIQUE INDEX one_current_document_revision ON document_revisions(document_id) WHERE state='CURRENT';
CREATE INDEX document_revisions_history ON document_revisions(document_id,observed_at);
CREATE TABLE document_chunks (
 id TEXT PRIMARY KEY, revision_id TEXT NOT NULL REFERENCES document_revisions(id) ON DELETE RESTRICT,
 ordinal INTEGER NOT NULL CHECK(ordinal>=0), start_offset INTEGER NOT NULL CHECK(start_offset>=0),
 end_offset INTEGER NOT NULL CHECK(end_offset>start_offset), content TEXT NOT NULL CHECK(length(content)<=2048),
 content_bytes INTEGER NOT NULL CHECK(content_bytes BETWEEN 1 AND 8192), UNIQUE(revision_id,ordinal)
);
