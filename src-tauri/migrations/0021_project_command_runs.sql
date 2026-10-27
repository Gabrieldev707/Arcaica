-- Commands declared in a project's contract (.arcadia/project.json "commands"), run on request.
-- Every run needs an explicit approval of the exact command line; the manifest hash binds what was approved to
-- what is executed. Output keeps only the last 64 KB.
CREATE TABLE project_command_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  command_key TEXT NOT NULL CHECK (length(command_key) BETWEEN 1 AND 40),
  command_line TEXT NOT NULL CHECK (length(command_line) BETWEEN 1 AND 400),
  dir_path TEXT NOT NULL,
  manifest_hash TEXT NOT NULL,
  requested_by TEXT NOT NULL CHECK (length(requested_by) BETWEEN 1 AND 64),
  status TEXT NOT NULL CHECK (status IN ('PENDING_APPROVAL','APPROVED','RUNNING','SUCCEEDED','FAILED','CANCELLED','TIMED_OUT','DENIED','INTERRUPTED')),
  exit_code INTEGER,
  output_tail TEXT NOT NULL DEFAULT '' CHECK (length(output_tail) <= 70000),
  timeout_secs INTEGER NOT NULL CHECK (timeout_secs BETWEEN 5 AND 86400),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  started_at TEXT,
  finished_at TEXT
);
CREATE INDEX idx_project_command_runs_project ON project_command_runs(project_id, created_at DESC);
CREATE INDEX idx_project_command_runs_status ON project_command_runs(status);
