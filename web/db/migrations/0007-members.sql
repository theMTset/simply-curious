-- Phase 5b step 9: members as calibration items.
--
-- profiles.in_pool: 1 when the member is in the random pool real sessions
-- draw from (the default, shown as on at sign-up), 0 when they turned it
-- off (at sign-up or in Settings). A member with no profile row is in the
-- pool too. Existing members join it by default, as the plan says.
--
-- readings.member_state: for a reading of a member (item_kind 'member',
-- item_ref the member's pseudonym), the narrowing state while the reading
-- runs (range and threshold), sealed with AES-GCM under a key derived from
-- MEMBER_KEY; the plain lo, hi and threshold columns then hold only the
-- starting values. It is cleared when the reading finishes: the finished
-- reading keeps no range at all (its band goes, sealed, to member_levels).
ALTER TABLE profiles ADD COLUMN in_pool INTEGER NOT NULL DEFAULT 1;
ALTER TABLE readings ADD COLUMN member_state TEXT;
