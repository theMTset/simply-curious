-- Matt's answer of 2026-12-13 on cleaning up navigation runs: no scheduled
-- job. Each time a navigation run opens, the sweep (expireAbandoned in
-- src/server/calibration/navigation.ts) deletes whole runs untouched for
-- over 24 hours that belong to signed-out testers or to members who don't
-- keep their runs, with their navigation-only calibration_sessions rows.
-- Members who keep their runs keep them; their abandoned unfinished runs
-- are still ended, and lose their issue, as before.
--
-- navigation_runs.touched_at: the run's last activity (opened, answered,
-- finished or ended), an ISO time. Existing runs get when they finished,
-- else when they opened.
-- navigation_runs.kept: 1 once the sweep has found that the run's member
-- keeps their runs, so it never looks at that run again; 0 for every run
-- it hasn't (and again for all of a member's runs when they turn keeping
-- off). It only spares the sweep work: a run is deleted only when the
-- member's choice, read in the same statement, says it isn't kept.
ALTER TABLE navigation_runs ADD COLUMN touched_at TEXT NOT NULL DEFAULT '';
ALTER TABLE navigation_runs ADD COLUMN kept INTEGER NOT NULL DEFAULT 0;
UPDATE navigation_runs SET touched_at = COALESCE(finished_at, created_at);
-- The runs the sweep still has to decide on: those from the last day, and
-- any older ones it hasn't reached. Kept runs leave this index for good, so
-- the sweep's cost doesn't grow with them.
CREATE INDEX IF NOT EXISTS navigation_runs_unswept ON navigation_runs(touched_at) WHERE kept = 0;
