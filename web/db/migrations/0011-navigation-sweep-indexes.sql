-- Phase 5b step 12 review: the abandoned-run sweep (expireAbandoned in
-- src/server/calibration/navigation.ts) runs each time a navigation run
-- opens. Without these it scanned every calibration session ever opened,
-- twice. Both indexes hold only what is live: navigation sessions not yet
-- ended, and runs not yet finished that still hold their issue, so the
-- sweep's cost stays with the runs under way.
CREATE INDEX IF NOT EXISTS calibration_sessions_navigation_open
  ON calibration_sessions(created_at) WHERE mode = 'navigation' AND ended_at IS NULL;
CREATE INDEX IF NOT EXISTS navigation_runs_live
  ON navigation_runs(session_id) WHERE issue != '' AND result_ref IS NULL;
