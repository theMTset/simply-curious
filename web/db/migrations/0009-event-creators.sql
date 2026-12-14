-- Phase 5b step 11: members add events.
--
-- events.created_by: the member who added the event (users.id); NULL for
-- events added with SQL before this step. Never sent to the browser: the
-- event page shows the creator's public name, and tells the creator the
-- event is theirs.
-- events.link: an optional http(s) link for joining or details; NULL when
-- there is none.
ALTER TABLE events ADD COLUMN created_by TEXT REFERENCES users(id);
ALTER TABLE events ADD COLUMN link TEXT;
CREATE INDEX IF NOT EXISTS events_created_by ON events(created_by, status, starts_at);
