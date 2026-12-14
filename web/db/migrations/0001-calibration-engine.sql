-- Phase 5b step 1: the shared calibration engine. Run after db/schema.sql,
-- which creates calibration_sessions.
--
-- readings: statement_id becomes nullable (real sessions name a catalog item
-- in item_ref instead), and each reading records its session, its item and
-- whether it was a practice reading and the tester was signed in. SQLite
-- can't drop NOT NULL in place, so the table is rebuilt. Readings made before
-- this were practice-page readings of a deck statement.
PRAGMA defer_foreign_keys = on;
CREATE TABLE readings_next (
  id TEXT PRIMARY KEY,
  statement_id INTEGER REFERENCES statements(id),
  user_id TEXT REFERENCES users(id),
  precision INTEGER NOT NULL,
  lo INTEGER NOT NULL,
  hi INTEGER NOT NULL,
  threshold INTEGER NOT NULL,
  above INTEGER NOT NULL,
  answered INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  session_id TEXT REFERENCES calibration_sessions(id),
  item_kind TEXT NOT NULL,
  item_ref TEXT NOT NULL,
  signed_in INTEGER NOT NULL,
  practice INTEGER NOT NULL
);
INSERT INTO readings_next (
  id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
  session_id, item_kind, item_ref, signed_in, practice
)
SELECT
  id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
  NULL, 'practice', CAST(statement_id AS TEXT), user_id IS NOT NULL, 1
FROM readings;
DROP TABLE readings;
ALTER TABLE readings_next RENAME TO readings;
CREATE INDEX IF NOT EXISTS readings_user ON readings(user_id);
CREATE INDEX IF NOT EXISTS readings_session ON readings(session_id);
CREATE INDEX IF NOT EXISTS readings_item ON readings(item_kind, item_ref);

-- reading_starts also limits sessions opened per IP: kind is 'reading' or
-- 'session'.
ALTER TABLE reading_starts ADD COLUMN kind TEXT NOT NULL DEFAULT 'reading';
