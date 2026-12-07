-- Immutable record of independent editorial decisions.
-- Review decisions are separate from content state so the reviewer identity
-- and decision history remain available after later publication.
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
