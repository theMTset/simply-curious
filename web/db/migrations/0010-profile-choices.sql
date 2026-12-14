-- Phase 5b step 12: profiles, and Matt's 2026-12-12 decision on navigation
-- runs.
--
-- profiles.show_first_name, show_username, show_location, show_bio: which
-- of their fields a member lets others see (1 shown, 0 hidden). Before this
-- step others saw a member's username, else their first name, as their
-- public name, and never their location or bio. The defaults keep exactly
-- that: names stay shown, location and bio stay hidden until the member
-- chooses to show them. With neither name shown, others see "A member".
-- A member always sees all of their own fields in Settings.
--
-- profiles.keep_navigation_runs: 1 when the member keeps their past
-- navigation runs (issue and article) on their dashboard, 0 (the default,
-- privacy first) when a run's issue is deleted as soon as the run finishes
-- or ends. Signed-out runs have no dashboard, so their issue is always
-- deleted. navigation_runs.issue stays NOT NULL: a deleted issue is ''.
--
-- With the setting off by default, the issues of runs already finished (or
-- ended) are deleted now, as turning the setting off does.
ALTER TABLE profiles ADD COLUMN show_first_name INTEGER NOT NULL DEFAULT 1;
ALTER TABLE profiles ADD COLUMN show_username INTEGER NOT NULL DEFAULT 1;
ALTER TABLE profiles ADD COLUMN show_location INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN show_bio INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN keep_navigation_runs INTEGER NOT NULL DEFAULT 0;
UPDATE navigation_runs SET issue = ''
  WHERE issue != '' AND (result_ref IS NOT NULL
    OR session_id IN (SELECT id FROM calibration_sessions WHERE ended_at IS NOT NULL));
