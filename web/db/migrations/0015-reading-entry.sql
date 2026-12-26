-- Matt, 2026-12-18: a tester who muscle-tests on their own can type the
-- number instead of answering the guided Strong/Weak steps ("Enter a
-- number"). `entry` says how a reading finished: 'guided' (every reading
-- before this, and every Strong/Weak one) or 'hand' (typed by hand; its
-- range is the one number, lo = hi, at precision 1). The readings
-- histogram can show all readings, leave the by-hand ones out, or show only
-- them (src/server/calibration/stats.ts).
ALTER TABLE readings ADD COLUMN entry TEXT NOT NULL DEFAULT 'guided';
