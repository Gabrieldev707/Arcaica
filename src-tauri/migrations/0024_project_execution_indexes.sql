-- Closed history and open queue have distinct read paths; neither scans the other's rows.
CREATE INDEX idx_project_runs_open ON project_command_runs(project_id,created_at DESC,id DESC)
 WHERE status IN ('PENDING_APPROVAL','APPROVED','RUNNING');
CREATE INDEX idx_project_runs_history ON project_command_runs(project_id,created_at DESC,id DESC)
 WHERE status NOT IN ('PENDING_APPROVAL','APPROVED','RUNNING');
