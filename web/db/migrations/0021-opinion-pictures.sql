-- A picture at the top of an Opinion article (Matt, December 2026): `image`
-- is the path of a file the site serves (web/public/opinion/…) and
-- `image_alt` its description. Both NULL for an article without one. Set by
-- the site's own writings (scripts/writings-migration.mjs); members can't
-- add pictures.
ALTER TABLE opinion_articles ADD COLUMN image TEXT;
ALTER TABLE opinion_articles ADD COLUMN image_alt TEXT;
