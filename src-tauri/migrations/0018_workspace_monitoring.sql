CREATE TABLE workspace_monitors (
 source_id TEXT PRIMARY KEY REFERENCES workspace_sources(id),
 mode TEXT NOT NULL CHECK(mode IN ('DISCOVERY','INDEX')),
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 state TEXT NOT NULL CHECK(state IN ('PENDING','UPDATED','PARTIAL','UNAVAILABLE','PAUSED','INDEXING')),
 fingerprint TEXT CHECK(fingerprint IS NULL OR length(fingerprint)=64),
 last_checked_at TEXT,
 job_id TEXT REFERENCES index_jobs(id),
 last_error_code TEXT CHECK(last_error_code IS NULL OR last_error_code IN ('PARTIAL_COVERAGE','SOURCE_UNAVAILABLE','ACCESS_REVOKED','INDEX_PAUSED')),
 updated_at TEXT NOT NULL
);
CREATE INDEX workspace_monitors_due ON workspace_monitors(enabled,last_checked_at,source_id);
CREATE TABLE discovered_projects (
 id TEXT PRIMARY KEY,
 root_source_id TEXT NOT NULL REFERENCES workspace_sources(id),
 relative_path TEXT NOT NULL CHECK(length(relative_path) BETWEEN 1 AND 1024),
 display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 120),
 file_identity TEXT NOT NULL,
 marker TEXT NOT NULL CHECK(marker IN ('.git','package.json','Cargo.toml','pyproject.toml','go.mod','pom.xml')),
 state TEXT NOT NULL CHECK(state IN ('DETECTED','ASSOCIATED','IGNORED','MISSING')),
 project_id TEXT REFERENCES projects(id),
 source_id TEXT REFERENCES workspace_sources(id),
 last_seen_scan TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 CHECK((project_id IS NULL AND source_id IS NULL) OR (project_id IS NOT NULL AND source_id IS NOT NULL)),
 UNIQUE(root_source_id,relative_path)
);
CREATE INDEX discovered_projects_root ON discovered_projects(root_source_id,state,id);
