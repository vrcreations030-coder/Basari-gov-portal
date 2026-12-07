-- Structured, bilingual editorial fields. Existing published records remain valid and unchanged.
ALTER TABLE content_items ADD COLUMN title_hi TEXT;
ALTER TABLE content_items ADD COLUMN summary_hi TEXT;
ALTER TABLE content_items ADD COLUMN article_body TEXT;
ALTER TABLE content_items ADD COLUMN details_json TEXT
  CHECK (details_json IS NULL OR json_valid(details_json));

CREATE INDEX IF NOT EXISTS idx_content_type_status_date
  ON content_items(content_type, status, announcement_date);
