PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS government_units (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('central', 'state')),
  state_code TEXT CHECK (state_code IN ('MP', 'UP') OR state_code IS NULL),
  unit_type TEXT NOT NULL CHECK (unit_type IN ('ministry', 'department', 'independent_department', 'directorate', 'agency', 'attached_office', 'commission', 'statutory_body', 'autonomous_body', 'board', 'institution', 'psu', 'other')),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  parent_id TEXT REFERENCES government_units(id),
  official_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'needs_review', 'inactive')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS source_registry (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES government_units(id),
  source_type TEXT NOT NULL CHECK (source_type IN ('website', 'rss', 'api', 'pdf_index', 'press_release', 'gazette')),
  source_url TEXT NOT NULL UNIQUE,
  source_name TEXT NOT NULL,
  scan_interval_minutes INTEGER NOT NULL DEFAULT 360 CHECK (scan_interval_minutes BETWEEN 30 AND 10080),
  last_checked_at TEXT,
  next_check_at TEXT,
  last_success_at TEXT,
  last_http_status INTEGER,
  health_status TEXT NOT NULL DEFAULT 'pending' CHECK (health_status IN ('pending', 'healthy', 'degraded', 'failed', 'paused')),
  terms_reviewed_at TEXT,
  robots_reviewed_at TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES government_units(id),
  source_id TEXT NOT NULL REFERENCES source_registry(id),
  content_type TEXT NOT NULL CHECK (content_type IN ('scheme', 'recruitment', 'result', 'notice', 'news', 'service_update', 'other')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT,
  title_hi TEXT,
  summary_hi TEXT,
  article_body TEXT,
  details_json TEXT CHECK (details_json IS NULL OR json_valid(details_json)),
  official_source_url TEXT NOT NULL,
  announcement_date TEXT,
  first_published_at TEXT,
  last_updated_at TEXT,
  next_review_at TEXT,
  status TEXT NOT NULL DEFAULT 'detected' CHECK (status IN ('detected', 'extracted', 'analyzed', 'drafted', 'verification', 'approved', 'published', 'rejected', 'archived')),
  risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  content_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_units_level_state ON government_units(level, state_code);
CREATE INDEX IF NOT EXISTS idx_sources_schedule ON source_registry(enabled, next_check_at);
CREATE INDEX IF NOT EXISTS idx_sources_unit ON source_registry(unit_id);
CREATE INDEX IF NOT EXISTS idx_content_unit_status ON content_items(unit_id, status);
CREATE INDEX IF NOT EXISTS idx_content_published ON content_items(status, first_published_at);
CREATE INDEX IF NOT EXISTS idx_content_hash ON content_items(content_hash);
CREATE INDEX IF NOT EXISTS idx_content_status_updated ON content_items(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_type_updated ON content_items(content_type, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_type_status_date ON content_items(content_type, status, announcement_date);

CREATE TABLE IF NOT EXISTS content_revisions (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  change_summary TEXT,
  source_snapshot_key TEXT,
  snapshot_json TEXT CHECK (snapshot_json IS NULL OR json_valid(snapshot_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(content_id, revision_number)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  ip_hash TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action_created ON audit_events(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity_created ON audit_events(entity_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_created ON audit_events(actor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS government_unit_verifications (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES government_units(id) ON DELETE CASCADE,
  verifier_id TEXT NOT NULL REFERENCES admin_members(id),
  evidence_url TEXT NOT NULL,
  verification_notes TEXT NOT NULL,
  verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_unit_verifications_unit_time ON government_unit_verifications(unit_id, verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_unit_verifications_verifier_time ON government_unit_verifications(verifier_id, verified_at DESC);

CREATE TABLE IF NOT EXISTS source_policy_reviews (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES source_registry(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL REFERENCES admin_members(id),
  terms_url TEXT NOT NULL,
  robots_url TEXT NOT NULL,
  access_allowed INTEGER NOT NULL CHECK (access_allowed IN (0, 1)),
  robots_allows_automation INTEGER NOT NULL CHECK (robots_allows_automation IN (0, 1)),
  review_notes TEXT NOT NULL,
  reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_source_policy_reviews_source_time ON source_policy_reviews(source_id, reviewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_source_policy_reviews_reviewer_time ON source_policy_reviews(reviewer_id, reviewed_at DESC);

CREATE TABLE IF NOT EXISTS content_review_events (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL REFERENCES admin_members(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_content_reviews_item_time ON content_review_events(content_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reviews_reviewer_time ON content_review_events(reviewer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS alert_subscribers (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL UNIQUE,
  phone_verified_at TEXT,
  consent_at TEXT,
  consent_source TEXT,
  consent_text_version TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','unsubscribed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alert_preferences (
  subscriber_id TEXT NOT NULL REFERENCES alert_subscribers(id) ON DELETE CASCADE,
  geography TEXT NOT NULL CHECK (geography IN ('MP','UP','CENTRAL')),
  category TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'daily' CHECK (delivery_mode IN ('instant','daily','weekly')),
  PRIMARY KEY(subscriber_id,geography,category)
);

CREATE TABLE IF NOT EXISTS notification_jobs (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL REFERENCES alert_subscribers(id),
  content_id TEXT NOT NULL REFERENCES content_items(id),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp','telegram','email')),
  template_category TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','delivered','failed','cancelled')),
  provider_message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error_code TEXT,
  scheduled_at TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(subscriber_id,content_id,channel)
);

CREATE INDEX IF NOT EXISTS idx_subscriber_status ON alert_subscribers(status);
CREATE INDEX IF NOT EXISTS idx_notification_queue ON notification_jobs(status,scheduled_at);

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
