CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE CHECK (key IN ('COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO')),
  display_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','PAUSED','ARCHIVED')),
  default_room_id TEXT REFERENCES rooms(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);

CREATE TABLE project_rooms (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (project_id, room_id)
);
CREATE INDEX idx_project_rooms_room ON project_rooms(room_id, project_id);

CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  role TEXT,
  description TEXT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  home_room_id TEXT REFERENCES rooms(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('ENABLED','DISABLED','ARCHIVED')),
  runtime_state TEXT NOT NULL CHECK (runtime_state IN ('STOPPED','READY','RUNNING','WAITING','ERROR')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_agents_project_status ON agents(project_id, status, created_at);
CREATE INDEX idx_agents_home_room ON agents(home_room_id);

CREATE TABLE agent_profiles (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 120),
  role TEXT,
  instructions TEXT NOT NULL DEFAULT '',
  personality TEXT NOT NULL DEFAULT '',
  response_style TEXT NOT NULL DEFAULT '',
  model_preference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE agent_appearances (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  shell_color TEXT NOT NULL CHECK (length(shell_color) = 7),
  accent_color TEXT NOT NULL CHECK (length(accent_color) = 7),
  led_color TEXT NOT NULL CHECK (length(led_color) = 7),
  finish TEXT NOT NULL CHECK (finish IN ('MATTE','SATIN','GLOSSY','METALLIC')),
  expression_preset TEXT NOT NULL CHECK (expression_preset IN ('DEFAULT','HAPPY','FOCUSED')),
  variant TEXT NOT NULL CHECK (variant IN ('CANONICAL','GITHUB','DRONE')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE accessories (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('HEADSET','CAP','BADGE','PIN','VISOR','HEAD','BODY','SENSOR')),
  asset_path TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE agent_accessories (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  accessory_id TEXT NOT NULL REFERENCES accessories(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, accessory_id)
);

CREATE TABLE agent_presence (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  state TEXT NOT NULL CHECK (state IN ('OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED')),
  reason TEXT,
  source TEXT NOT NULL CHECK (source IN ('RUNTIME','PERMISSION','SYSTEM','MISSION','ERROR')),
  updated_at TEXT NOT NULL
);
