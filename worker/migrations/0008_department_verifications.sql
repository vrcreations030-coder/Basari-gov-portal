-- Human-attested official directory verification for department candidates.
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
