-- Matt's answers of 2026-12-13: a run left unfinished is deleted whole once
-- it's a day untouched, whether or not its member keeps runs. The sweep
-- (expireAbandoned in src/server/calibration/navigation.ts) now marks
-- `kept` only the finished runs that still hold their issue (the ones a
-- member's dashboard lists, which they can remove there), and skips marked
-- runs, so any other run an earlier sweep marked (unfinished, or finished
-- with its issue deleted) goes back to it here. No new columns or indexes:
-- such runs stay in navigation_runs_unswept (migration 0013) until they're
-- deleted, so the index still holds only the runs to decide on.
UPDATE navigation_runs SET kept = 0 WHERE kept = 1 AND (result_ref IS NULL OR issue = '');
