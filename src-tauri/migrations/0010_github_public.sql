-- Explicit Project to public GitHub repository bindings. No credentials are stored.
CREATE TABLE github_repository_bindings (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  owner TEXT NOT NULL CHECK (length(owner) BETWEEN 1 AND 39),
  repo TEXT NOT NULL CHECK (length(repo) BETWEEN 1 AND 100),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','DISABLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (project_id,owner,repo)
);
CREATE INDEX idx_github_bindings_project ON github_repository_bindings(project_id,status,created_at DESC);

CREATE TABLE github_public_items (
  id TEXT PRIMARY KEY,
  binding_id TEXT NOT NULL REFERENCES github_repository_bindings(id) ON DELETE RESTRICT,
  external_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('ISSUE','PULL_REQUEST','COMMIT')),
  number INTEGER NOT NULL CHECK (number >= 0),
  title TEXT NOT NULL CHECK (length(title) <= 240),
  state TEXT NOT NULL CHECK (length(state) <= 32),
  html_url TEXT NOT NULL CHECK (length(html_url) <= 1000),
  external_updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (binding_id,kind,external_id)
);
CREATE INDEX idx_github_items_binding ON github_public_items(binding_id,kind,external_updated_at DESC);
