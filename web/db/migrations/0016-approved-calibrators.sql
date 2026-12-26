-- Matt, 2026-12-18: typing a number ("Enter a number") is only for
-- calibrators he approves (experienced muscle testers), and by default
-- approvals count guided blind readings plus by-hand readings from approved
-- calibrators (COUNTING_RULE in src/server/calibration/rules.ts).
--
-- approved_calibrators: one row per approved member, set only by a site
-- admin (ADMIN_EMAILS) on /admin/calibrators. Removing approval deletes the
-- row. Never sent to anyone but an admin, and to the member only as their
-- own yes or no.
CREATE TABLE IF NOT EXISTS approved_calibrators (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  approved_at TEXT NOT NULL,
  approved_by TEXT
);

-- readings.calibrator: 1 when the reading's tester was an approved
-- calibrator when it finished, else 0 (every reading before this). Kept on
-- the reading, so a later change to the list never changes what an older
-- reading counted for, nor what the histogram's "Approved calibrators" view
-- shows of it.
ALTER TABLE readings ADD COLUMN calibrator INTEGER NOT NULL DEFAULT 0;

-- Matt, 2026-12-18: a signed-in member can save their own session
-- settings as the default for every new session (precision, how many
-- readings, when to reveal, blind or not in practice, the envelope
-- animation and the baseline check).
CREATE TABLE IF NOT EXISTS session_defaults (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  precision INTEGER NOT NULL,
  item_count INTEGER NOT NULL,
  reveal TEXT NOT NULL,
  blind INTEGER NOT NULL,
  animate INTEGER NOT NULL,
  baseline INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
