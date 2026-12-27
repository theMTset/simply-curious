-- The practice walkthrough (Matt, 2026-12-26; test site first).
--
-- profiles.method: how the member muscle tests (domain/testingMethod.ts),
-- NULL until they choose. calibration_sessions.method and readings.method:
-- the method in use when the session opened, copied to each of its readings,
-- so changing the setting later never rewrites old readings.
--
-- reading_answers: how long each answer took (ms, from the envelope showing
-- to the tap) and whether it came after the "trust the first one" window ran
-- out (slow: 1, else 0). Only readings whose page measures this send it (the
-- walkthrough); other answers have no row. Practice readings stay out of the
-- shared data as before (readings.practice).
ALTER TABLE profiles ADD COLUMN method TEXT;
ALTER TABLE calibration_sessions ADD COLUMN method TEXT;
ALTER TABLE readings ADD COLUMN method TEXT;
CREATE TABLE IF NOT EXISTS reading_answers (
  reading_id TEXT NOT NULL REFERENCES readings(id),
  step INTEGER NOT NULL,
  ms INTEGER NOT NULL,
  slow INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (reading_id, step)
);
