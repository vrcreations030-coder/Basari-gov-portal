PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS government_units (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('central','state')),
  state_code TEXT CHECK (state_code IN ('MP','UP') OR state_code IS NULL),
  unit_type TEXT NOT NULL CHECK (unit_type IN ('ministry','department','independent_department','directorate','agency','attached_office','commission','statutory_body','autonomous_body','board','institution','psu','other')),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  parent_id TEXT REFERENCES government_units(id),
  official_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','needs_review','inactive')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS source_registry (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES government_units(id),
  source_type TEXT NOT NULL CHECK (source_type IN ('website','rss','api','pdf_index','press_release','gazette')),
  source_url TEXT NOT NULL UNIQUE,
  source_name TEXT NOT NULL,
  scan_interval_minutes INTEGER NOT NULL DEFAULT 360 CHECK (scan_interval_minutes BETWEEN 30 AND 10080),
  last_checked_at TEXT,
  next_check_at TEXT,
  last_success_at TEXT,
  last_http_status INTEGER,
  health_status TEXT NOT NULL DEFAULT 'pending' CHECK (health_status IN ('pending','healthy','degraded','failed','paused')),
  terms_reviewed_at TEXT,
  robots_reviewed_at TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES government_units(id),
  source_id TEXT NOT NULL REFERENCES source_registry(id),
  content_type TEXT NOT NULL CHECK (content_type IN ('scheme','recruitment','result','notice','news','service_update','other')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT,
  official_source_url TEXT NOT NULL,
  announcement_date TEXT,
  first_published_at TEXT,
  last_updated_at TEXT,
  next_review_at TEXT,
  status TEXT NOT NULL DEFAULT 'detected' CHECK (status IN ('detected','extracted','analyzed','drafted','verification','approved','published','rejected','archived')),
  risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low','medium','high','critical')),
  content_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS content_revisions (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  change_summary TEXT,
  source_snapshot_key TEXT,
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

CREATE INDEX IF NOT EXISTS idx_units_level_state ON government_units(level,state_code);
CREATE INDEX IF NOT EXISTS idx_sources_schedule ON source_registry(enabled,next_check_at);
CREATE INDEX IF NOT EXISTS idx_sources_unit ON source_registry(unit_id);
CREATE INDEX IF NOT EXISTS idx_content_unit_status ON content_items(unit_id,status);
CREATE INDEX IF NOT EXISTS idx_content_published ON content_items(status,first_published_at);
CREATE INDEX IF NOT EXISTS idx_content_hash ON content_items(content_hash);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at);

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
