-- Phase 5b step 2: item selection. db/schema.sql creates item_stats; this
-- fills it from the real readings already finished, so the less-calibrated
-- pool starts from the true counts. Practice readings never count.
INSERT INTO item_stats (item_kind, item_ref, reading_count, last_read_at)
SELECT item_kind, item_ref, COUNT(*), MAX(finished_at)
FROM readings
WHERE practice = 0 AND done = 1
GROUP BY item_kind, item_ref
ON CONFLICT (item_kind, item_ref) DO UPDATE SET
  reading_count = excluded.reading_count,
  last_read_at = excluded.last_read_at;
