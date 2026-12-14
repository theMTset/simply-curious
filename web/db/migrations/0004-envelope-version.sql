-- Phase 5b step 3: the sealed envelope. Each reading records the envelope
-- version its session reads in ('A' or 'B', the A/B test; see
-- src/server/calibration/envelope.ts). calibration_sessions.envelope_version
-- already exists; readings and sessions made before this, with the blurred
-- picture, keep NULL.
ALTER TABLE readings ADD COLUMN envelope_version TEXT;
