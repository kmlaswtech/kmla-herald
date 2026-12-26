-- One row per browser and poll. `voter` is the SHA-256 of an anonymous cookie token; it comes
-- first in the key so a page can look up one browser's choices.
CREATE TABLE votes (
  voter TEXT NOT NULL,
  poll_id TEXT NOT NULL,
  option TEXT NOT NULL,
  PRIMARY KEY (voter, poll_id)
) WITHOUT ROWID;

-- Kept in step with `votes` by every vote, so pages never read all the votes.
CREATE TABLE vote_totals (
  poll_id TEXT NOT NULL,
  option TEXT NOT NULL,
  votes INTEGER NOT NULL,
  PRIMARY KEY (poll_id, option)
) WITHOUT ROWID;
