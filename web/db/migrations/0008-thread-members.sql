-- Phase 5b step 10: thread membership, moderation and proposals.
--
-- threads.access: 'open' (anyone reads; anyone signed in replies, as
-- before; every existing thread stays open) or 'members' (only members
-- read the body and replies, and reply; the title shows in the list so
-- people can ask to join or start a similar thread).
-- threads.similar_to: the thread a new one was started as similar to.
-- calibration_sessions.thread_id: a session that calibrates one thread's
-- proposals (and nothing else).
-- Each existing thread's creator becomes its moderator.
ALTER TABLE threads ADD COLUMN access TEXT NOT NULL DEFAULT 'open';
ALTER TABLE threads ADD COLUMN similar_to TEXT;
ALTER TABLE calibration_sessions ADD COLUMN thread_id TEXT;
INSERT OR IGNORE INTO thread_members (id, thread_id, user_id, role, added_by, created_at)
  SELECT lower(hex(randomblob(12))), id, user_id, 'moderator', user_id, created_at FROM threads;
