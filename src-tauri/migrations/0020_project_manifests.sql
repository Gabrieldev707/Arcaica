-- Project contract: a repository on disk with .arcadia/project.json, linked to one Arcádia Project.
-- The manifest stays in the repository (the project does not depend on Arcádia); this table only remembers
-- where it was imported from and the last health observation.
CREATE TABLE project_manifests (
  project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE RESTRICT,
  manifest_key TEXT NOT NULL UNIQUE CHECK (length(manifest_key) BETWEEN 1 AND 64),
  dir_path TEXT NOT NULL UNIQUE CHECK (length(dir_path) BETWEEN 1 AND 1024),
  room_key TEXT NOT NULL CHECK (room_key IN ('COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO')),
  manifest_hash TEXT NOT NULL,
  manifest_json TEXT NOT NULL CHECK (length(manifest_json) <= 65536),
  health_status TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (health_status IN ('ONLINE','OFFLINE','UNKNOWN','MISSING')),
  health_detail TEXT,
  health_checked_at TEXT,
  imported_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_project_manifests_room ON project_manifests(room_key);
