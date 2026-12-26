-- Rate limits for the contribution board (security review, Dec 24).
-- Additive: existing entries keep created_at NULL and don't count.
-- Apply before deploying the code that uses it: until then, posting an
-- entry or linking an attempt fails (closed); reading is unaffected.
ALTER TABLE contribution_items ADD COLUMN created_at TEXT;
CREATE INDEX contribution_items_by_author ON contribution_items(author, created_at);
-- One row per GitHub lookup a member asks for; rows older than an hour are
-- deleted as new ones arrive.
CREATE TABLE contribution_lookups (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at TEXT NOT NULL
);
CREATE INDEX contribution_lookups_by_user ON contribution_lookups(user_id, at);
