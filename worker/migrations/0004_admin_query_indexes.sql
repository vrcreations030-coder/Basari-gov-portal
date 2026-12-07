-- Query support for protected admin audit and editorial registers.
-- These indexes do not change existing records or public publication state.
CREATE INDEX IF NOT EXISTS idx_audit_action_created
  ON audit_events(action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_entity_created
  ON audit_events(entity_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_actor_created
  ON audit_events(actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_status_updated
  ON content_items(status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_type_updated
  ON content_items(content_type, updated_at DESC);
