-- Phase 5b step 5: collective data. Every real reading joins the shared
-- dataset anonymously; a tester's own readings are linked to them only for
-- their dashboard. readings_public is a member's opt-in (off by default) to
-- show their real readings on an item's stats under their public name (see
-- src/server/calibration/stats.ts). Turning it off hides them again.
ALTER TABLE profiles ADD COLUMN readings_public INTEGER NOT NULL DEFAULT 0;
