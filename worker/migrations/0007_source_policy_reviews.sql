-- Human-attested source policy review records; this does not enable scanning.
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
