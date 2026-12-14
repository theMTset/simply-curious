-- Phase 5b step 1 review: a calibration session runs one reading at a time.
-- reading_id is the session's live reading: the only one of the session that
-- serves pictures and takes answers. Starting again replaces it with a new
-- reading of the same item, and the item changes only once a reading of it
-- has finished (reading_id goes back to NULL), so restarting can't re-roll
-- the item and each item is finished once.
ALTER TABLE calibration_sessions ADD COLUMN reading_id TEXT;
