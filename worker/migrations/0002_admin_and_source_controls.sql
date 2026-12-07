CREATE TABLE IF NOT EXISTS admin_members (
  id TEXT PRIMARY KEY,
  access_subject TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('super_admin','editor','researcher','reviewer','social_manager','ads_manager')),
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','active','suspended')),
  invited_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS source_check_runs (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES source_registry(id),
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success','http_error','timeout','blocked','parse_error','policy_skip')),
  http_status INTEGER,
  response_bytes INTEGER,
  content_hash TEXT,
  error_code TEXT,
  error_detail_safe TEXT
);

CREATE TABLE IF NOT EXISTS source_host_policies (
  hostname TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  max_requests_per_hour INTEGER NOT NULL DEFAULT 12 CHECK (max_requests_per_hour BETWEEN 1 AND 120),
  max_response_bytes INTEGER NOT NULL DEFAULT 2000000 CHECK (max_response_bytes BETWEEN 1024 AND 10000000),
  timeout_ms INTEGER NOT NULL DEFAULT 10000 CHECK (timeout_ms BETWEEN 1000 AND 30000),
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_members_status_role ON admin_members(status,role);
CREATE INDEX IF NOT EXISTS idx_source_runs_source_time ON source_check_runs(source_id,started_at);
CREATE INDEX IF NOT EXISTS idx_source_runs_outcome ON source_check_runs(outcome,started_at);
