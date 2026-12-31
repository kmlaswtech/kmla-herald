-- Stories, semester editions and polls. `data` holds the item's fields as JSON; the parsers in
-- `app/features/*/model/` check them when saving and again when reading.
CREATE TABLE content (
  kind TEXT NOT NULL CHECK (kind IN ('stories', 'editions', 'polls')),
  id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  -- Goes up with every save, so two editors cannot silently overwrite each other.
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL,
  PRIMARY KEY (kind, id)
) WITHOUT ROWID;

-- Who changed what. Content changes keep the fields they saved, so any version, or a deleted
-- item, can be brought back.
CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  item_id TEXT NOT NULL,
  action TEXT NOT NULL,
  title TEXT NOT NULL,
  data TEXT,
  editor TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX history_item ON history (kind, item_id, id);

CREATE TABLE editors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  added_by TEXT NOT NULL,
  added_at INTEGER NOT NULL
);

-- One-time links. Only the SHA-256 of each link's token is stored. `editor_id` is set when the
-- link signs an existing editor in on another device.
CREATE TABLE invitations (
  token_hash TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  editor_id INTEGER REFERENCES editors (id) ON DELETE CASCADE,
  created_by TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;

-- Signed-in browsers. Removing an editor removes their sessions and links with them.
CREATE TABLE editor_sessions (
  token_hash TEXT PRIMARY KEY,
  editor_id INTEGER NOT NULL REFERENCES editors (id) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX editor_sessions_editor ON editor_sessions (editor_id);
