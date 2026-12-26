-- The Opinion category of the archive (Matt, 2026-12-18): members' own
-- opinion articles, proposed edits decided by calibration, and comments.
-- Also in schema.sql, for databases built after it.
--
-- opinion_articles: author_id is the member who wrote it, or NULL for the
-- site's own writings (Matt's, added by a writings migration), which show
-- `author_name` and which site admins edit. `body` is the text in the
-- article format (src/domain/opinionText.ts), or NULL when
-- `catalog_article` names a written article of the catalog (the two that
-- moved here from Featured). status: draft (only its author sees it),
-- published, or removed (unpublished by a site admin). `calibrate`: the
-- author chose to have it calibrated (item kind 'opinion').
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

-- An edit someone other than the author proposes: the whole new title and
-- body. Read as items of kind 'opinion_edit' ("This edit improves …") and
-- decided once EDIT_READINGS members have read it (src/server/calibration/
-- opinions.ts). status: proposed, accepted (applied to the article),
-- declined, outdated (the author changed the article first) or withdrawn.
-- `base_updated_at` is the article's updated_at when it was proposed.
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

-- Comments on an opinion article by signed-in members. A site admin (or
-- the commenter) removes one: removed_at is set and it is no longer shown.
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
