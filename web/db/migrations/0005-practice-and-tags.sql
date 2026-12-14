-- Phase 5b step 4: practice and real sessions.
--
-- Practice can be blind (the statement sealed in its envelope) or not blind
-- (the statement shown openly); real sessions are always blind. A failed
-- baseline or a "no" (Weak) on permission doesn't stop a session: its
-- readings are tagged, left out of the collective data (item_stats and
-- official stats), and kept for the histogram toggle.
--
-- calibration_sessions and readings each record:
--   blind            1 sealed in its envelope, 0 shown openly
--   baseline_failed  1 failed, 0 passed, NULL when no baseline was taken
--   permission_no    1 permission tested Weak, 0 Strong, NULL when not asked
-- A reading copies them from its session. readings.precision is the
-- reading's resolution (stats split by it in step 5), so no separate column.
--
-- Everything read before this was read blind (the blurred picture or the
-- envelope); its baseline and permission weren't recorded, so they stay NULL
-- and the reading stays official.
ALTER TABLE calibration_sessions ADD COLUMN baseline_failed INTEGER;
ALTER TABLE calibration_sessions ADD COLUMN permission_no INTEGER;
UPDATE calibration_sessions SET blind = 1 WHERE blind IS NULL;
ALTER TABLE readings ADD COLUMN blind INTEGER;
ALTER TABLE readings ADD COLUMN baseline_failed INTEGER;
ALTER TABLE readings ADD COLUMN permission_no INTEGER;
UPDATE readings SET blind = 1 WHERE blind IS NULL;
