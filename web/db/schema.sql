CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  blurb TEXT NOT NULL,
  template TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS statements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deck TEXT NOT NULL REFERENCES decks(id),
  thing TEXT NOT NULL,
  reference TEXT
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
-- One row per sign-in link request, to limit requests per IP. Only the
-- SHA-256 of the IP is kept, and rows older than an hour are pruned.
CREATE TABLE IF NOT EXISTS link_requests (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
-- Readings as first made. db/migrations/0001-calibration-engine.sql rebuilds
-- this table: statement_id becomes nullable and each reading records its
-- calibration session, item and tags. Apply the migrations after this file.
CREATE TABLE IF NOT EXISTS readings (
  id TEXT PRIMARY KEY,
  statement_id INTEGER NOT NULL REFERENCES statements(id),
  user_id TEXT REFERENCES users(id),
  precision INTEGER NOT NULL,
  lo INTEGER NOT NULL,
  hi INTEGER NOT NULL,
  threshold INTEGER NOT NULL,
  above INTEGER NOT NULL,
  answered INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  finished_at TEXT
);
-- A member's profile. A username is optional and unique when set.
-- db/migrations/0006-readings-public.sql adds readings_public: 1 when the
-- member chose to make their real readings public (off by default).
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  first_name TEXT NOT NULL DEFAULT '',
  username TEXT,
  location TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username ON profiles(username);
-- Threads: community conversations. `about` is an archive topic's catalog
-- id, when the conversation is about one.
CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  topic TEXT NOT NULL,
  about TEXT,
  state TEXT NOT NULL DEFAULT 'open',
  reply_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_activity TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES threads(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS threads_activity ON threads(last_activity);
CREATE INDEX IF NOT EXISTS threads_user ON threads(user_id, created_at);
CREATE INDEX IF NOT EXISTS replies_thread ON replies(thread_id, created_at);
CREATE INDEX IF NOT EXISTS replies_user ON replies(user_id, created_at);
-- One row per reading started, to limit readings per IP. Only the SHA-256
-- of the IP is kept, and rows older than an hour are pruned.
CREATE TABLE IF NOT EXISTS reading_starts (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reading_starts_ip ON reading_starts(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS statements_deck ON statements(deck);
CREATE INDEX IF NOT EXISTS readings_user ON readings(user_id);
CREATE INDEX IF NOT EXISTS login_tokens_email ON login_tokens(email, created_at);
CREATE INDEX IF NOT EXISTS link_requests_ip ON link_requests(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS link_requests_created ON link_requests(created_at);
-- Gatherings. Times are Unix seconds; ends_at may be NULL. status is
-- 'active' or 'removed'; only active, upcoming events are listed. Members
-- add events since phase 5b step 11; migration 0009 adds created_by (the
-- member, NULL for older rows) and link (an optional http(s) link).
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL,
  is_virtual INTEGER NOT NULL DEFAULT 0,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS events_starts ON events(status, starts_at);
-- Members who are going to an event.
CREATE TABLE IF NOT EXISTS event_attendance (
  event_id TEXT NOT NULL REFERENCES events(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  PRIMARY KEY (event_id, user_id)
);
-- A calibration session (phase 5b). One engine runs every session. kind is
-- 'practice' or 'real'; mode is 'calibration' or 'navigation' (see
-- navigation_runs; descriptions are read in calibration mode, as items of kind 'description'). deck is the practice deck a practice session draws from
-- (always the practice deck now; NULL for a real session).
-- blind is 1 when each item is sealed in its envelope, 0 for not-blind
-- practice (the statement shown openly); real sessions are always blind.
-- reveal is 'each' or 'end': with 'end', no finished item reaches the tester
-- until the session ends. envelope_version is 'A' or 'B', the sealed
-- envelope's A/B test, chosen at random when the session opens (NULL for
-- sessions from before the envelope). ended_at is set when the last item is
-- read or the tester ends the session.
-- db/migrations/0004-envelope-version.sql adds readings.envelope_version. db/migrations/0002-session-live-reading.sql adds reading_id, the
-- session's live reading. db/migrations/0005-practice-and-tags.sql adds
-- baseline_failed and permission_no here, and blind, baseline_failed and
-- permission_no on readings (a failed baseline or a "no" on permission tags
-- the session's readings and leaves them out of the collective data).
CREATE TABLE IF NOT EXISTS calibration_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  signed_in INTEGER NOT NULL,
  kind TEXT NOT NULL,
  mode TEXT NOT NULL,
  precision INTEGER NOT NULL,
  item_count INTEGER NOT NULL,
  deck TEXT REFERENCES decks(id),
  blind INTEGER,
  reveal TEXT NOT NULL DEFAULT 'end',
  envelope_version TEXT,
  created_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS calibration_sessions_user ON calibration_sessions(user_id, created_at);
-- Per item, its count of real, official readings (practice readings never
-- count, nor do baseline-failed and permission-"no" ones)
-- and when the last one finished. Real sessions draw from the
-- less-calibrated pool by these counts; the engine adds to them as each
-- reading finishes. db/migrations/0003-item-stats.sql fills it from the
-- readings made before it.
CREATE TABLE IF NOT EXISTS item_stats (
  item_kind TEXT NOT NULL,
  item_ref TEXT NOT NULL,
  reading_count INTEGER NOT NULL DEFAULT 0,
  last_read_at TEXT,
  PRIMARY KEY (item_kind, item_ref)
);
-- Navigation mode (phase 5b step 7): one run finds the article that is
-- highest and best for resolving an issue the tester names. Its session is a
-- calibration_sessions row with mode 'navigation' (kind 'real', blind,
-- reveal 'each', precision 0 and item_count 1, which navigation doesn't use;
-- the session holds the tester, signed_in and the envelope version).
--
-- issue is the tester's own free text. It is private: kept only here, never
-- returned by any endpoint, never shown to anyone else, and never part of
-- any shared data or stats (navigation makes no readings and no item_stats).
-- A signed-in tester's run is theirs alone; an anonymous run belongs to
-- whoever holds its id.
--
-- stage is 'category', 'subcategory' or 'article' (a stage with one option
-- is skipped), and 'done' once the article is found. category and
-- subcategory are the ones chosen so far. candidates, column_a and column_b
-- are JSON arrays of refs (category slugs, subcategory slugs within the
-- category, or catalog topic ids): the stage's remaining candidates, split
-- at random into the two halves the current step tests. step counts the
-- answers given, and last_strong the answer that moved it there (1 Strong,
-- 0 Weak), so the same answer resent after a lost response gets the same
-- result again without counting twice. result_ref is the article found (a
-- catalog topic id).
CREATE TABLE IF NOT EXISTS navigation_runs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES calibration_sessions(id),
  issue TEXT NOT NULL,
  stage TEXT NOT NULL,
  category TEXT,
  subcategory TEXT,
  candidates TEXT NOT NULL,
  column_a TEXT NOT NULL,
  column_b TEXT NOT NULL,
  step INTEGER NOT NULL DEFAULT 0,
  last_strong INTEGER,
  result_ref TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS navigation_runs_session ON navigation_runs(session_id);
-- Descriptions (phase 5b step 8): a topic's article text, and the edits
-- people propose to it in the topic editor. A topic's current description
-- is its original article (a row with body NULL, made when the first edit
-- is proposed) until an edit is approved. body is the edited article, as
-- JSON, checked to change only the editable text of the original.
-- status is 'proposed', 'current' (one per topic), 'retired' (a current
-- description an approved edit replaced) or 'withdrawn' (the author
-- proposed a newer edit of the same topic). Rows are never deleted, so a
-- reading always finds its description. Descriptions are calibrated as
-- items of kind 'description' (readings.item_ref is descriptions.id), apart
-- from their topic's own level (calibration/descriptions.ts).
CREATE TABLE IF NOT EXISTS descriptions (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  body TEXT,
  author_user_id TEXT REFERENCES users(id),
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  retired_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS descriptions_current ON descriptions(topic_id) WHERE status = 'current';
CREATE INDEX IF NOT EXISTS descriptions_topic ON descriptions(topic_id, status);
CREATE INDEX IF NOT EXISTS descriptions_status ON descriptions(status);
CREATE INDEX IF NOT EXISTS descriptions_author ON descriptions(author_user_id, created_at);
-- Members as calibration items (phase 5b step 9; src/server/calibration/
-- members.ts). A member's level is hidden from every person, the member,
-- admins and the site owner included, and no endpoint returns it.
--
-- member_levels holds each calibrated member's coarse band, keyed by a
-- pseudonym: an HMAC of the member's user id under the MEMBER_KEY Worker
-- secret. There is no column linking a row to a user in plain form; only
-- the Worker, holding the key, can work out whose row is whose.
-- band_enc is AES-GCM under a key derived from MEMBER_KEY (the pseudonym is
-- its additional data): base64 of the nonce and the sealed state, which
-- holds only how many readings fell in each of Hawkins' three bands, the
-- highest band the member has been told about, and their notices that
-- their level rose (the day, and whether they've seen it). Notices live
-- only here, sealed: a plain row naming the member would tell anyone
-- reading the database that they rose. reading_count is how many
-- official readings the member has (no level: it orders the less-calibrated
-- pool). updated_at is the day only.
CREATE TABLE IF NOT EXISTS member_levels (
  pseudonym TEXT PRIMARY KEY,
  band_enc TEXT NOT NULL,
  reading_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
-- Thread membership and proposals (phase 5b step 10; src/server/Threads.ts,
-- src/server/calibration/proposals.ts). db/migrations/0008-thread-members.sql
-- adds threads.access ('open': anyone reads, anyone signed in replies;
-- 'members': only the thread's members read its body and replies, and
-- reply), threads.similar_to (the thread a "similar thread" was started
-- from) and calibration_sessions.thread_id (a session calibrating one
-- thread's proposals), and makes each existing thread's creator its
-- moderator.
--
-- thread_members: who is in a thread, and their role: 'moderator' (the
-- creator, and any they add), 'admin' or 'member'. id is an opaque handle
-- the thread's pages use to name a membership, so no user id leaves the
-- Worker. The creator (threads.user_id) is always a moderator.
CREATE TABLE IF NOT EXISTS thread_members (
  id TEXT NOT NULL UNIQUE,
  thread_id TEXT NOT NULL REFERENCES threads(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL,
  added_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  PRIMARY KEY (thread_id, user_id)
);
CREATE INDEX IF NOT EXISTS thread_members_user ON thread_members(user_id);
-- Asking to join a thread. status is 'pending' until a moderator or admin
-- decides, then removed on acceptance (the person is in thread_members) or
-- 'declined'. Someone removed from a thread is marked 'declined' too, so
-- they aren't asked about again; they can start a similar thread.
CREATE TABLE IF NOT EXISTS thread_requests (
  id TEXT NOT NULL UNIQUE,
  thread_id TEXT NOT NULL REFERENCES threads(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_by TEXT REFERENCES users(id),
  decided_at TEXT,
  PRIMARY KEY (thread_id, user_id)
);
CREATE INDEX IF NOT EXISTS thread_requests_status ON thread_requests(thread_id, status);
-- A statement a member proposes for the thread's other members to
-- calibrate, as items of kind 'proposal' (readings.item_ref is
-- thread_proposals.id), drawn only in sessions calibrating this thread
-- (calibration_sessions.thread_id) and never by the proposer. It stays
-- blind (its statement served to no one but the proposer) until
-- `threshold` of the thread's other members have each finished an
-- official reading of it that is revealed; opened_at is set then, and the
-- statement and its results show in the thread. Proposal readings are
-- thread-scoped: never in item_stats, the shared stats or the histograms.
CREATE TABLE IF NOT EXISTS thread_proposals (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES threads(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  statement TEXT NOT NULL,
  threshold INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  opened_at TEXT
);
CREATE INDEX IF NOT EXISTS thread_proposals_thread ON thread_proposals(thread_id, created_at);
CREATE INDEX IF NOT EXISTS thread_proposals_user ON thread_proposals(user_id, created_at);

-- Calibrators a site admin approved (Matt, 2026-12-18): only they may type
-- a number ("Enter a number"), and by default their by-hand readings count
-- toward approvals (COUNTING_RULE, src/server/calibration/rules.ts). Set
-- only by an admin; never sent to anyone else but the member, as their own
-- yes or no. Also created by migration 0016, for databases built before it.
CREATE TABLE IF NOT EXISTS approved_calibrators (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  approved_at TEXT NOT NULL,
  approved_by TEXT
);

-- A member's own default session settings (Matt, 2026-12-18), used for
-- every new session they set up. Also created by migration 0016.
CREATE TABLE IF NOT EXISTS session_defaults (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  precision INTEGER NOT NULL,
  item_count INTEGER NOT NULL,
  reveal TEXT NOT NULL,
  blind INTEGER NOT NULL,
  animate INTEGER NOT NULL,
  baseline INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

-- The Opinion category: articles, proposed edits and comments. Also
-- created by migration 0017, which explains each column.
CREATE TABLE IF NOT EXISTS opinion_articles (
  id TEXT PRIMARY KEY,
  author_id TEXT REFERENCES users(id),
  author_name TEXT,
  subcategory TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  catalog_article TEXT,
  status TEXT NOT NULL,
  calibrate INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT,
  removed_at TEXT
);
CREATE INDEX IF NOT EXISTS opinion_articles_listing ON opinion_articles(status, subcategory, published_at);
CREATE INDEX IF NOT EXISTS opinion_articles_author ON opinion_articles(author_id, created_at);

CREATE TABLE IF NOT EXISTS opinion_edits (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES opinion_articles(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  base_updated_at TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS opinion_edits_article ON opinion_edits(article_id, status);
CREATE INDEX IF NOT EXISTS opinion_edits_user ON opinion_edits(user_id, created_at);

CREATE TABLE IF NOT EXISTS opinion_comments (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES opinion_articles(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  removed_at TEXT
);
CREATE INDEX IF NOT EXISTS opinion_comments_article ON opinion_comments(article_id, created_at);
CREATE INDEX IF NOT EXISTS opinion_comments_user ON opinion_comments(user_id, created_at);
