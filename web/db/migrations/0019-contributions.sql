-- One board, one repository. The submission key makes retries safe.
CREATE TABLE contribution_items (
  id TEXT PRIMARY KEY, author TEXT REFERENCES users(id) ON DELETE SET NULL,
  submission TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('bug','idea')),
  title TEXT NOT NULL, description TEXT NOT NULL, checks TEXT NOT NULL,
  UNIQUE(author, submission)
);
CREATE TABLE contribution_attempts (
  repo TEXT NOT NULL, number INTEGER NOT NULL, item TEXT NOT NULL REFERENCES contribution_items(id),
  revision TEXT NOT NULL, state TEXT NOT NULL, observed TEXT NOT NULL,
  PRIMARY KEY(repo, number)
);
CREATE INDEX attempts_by_item ON contribution_attempts(item);
-- Only published outcomes belong here. No reference to a session or pending target.
CREATE TABLE contribution_revisions (
  repo TEXT NOT NULL, number INTEGER NOT NULL, revision TEXT NOT NULL,
  tests TEXT, preview TEXT, decision TEXT, released TEXT CHECK(released IN ('Yes','No')),
  advisory TEXT CHECK(advisory IN ('Yes','No') AND released = 'No'),
  PRIMARY KEY(repo,number,revision),
  FOREIGN KEY(repo,number) REFERENCES contribution_attempts(repo,number)
);
