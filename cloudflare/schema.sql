CREATE TABLE IF NOT EXISTS dt_requests (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('sending','pending','sent')),
  payload TEXT
);
CREATE INDEX IF NOT EXISTS dt_created ON dt_requests(created);
CREATE TABLE IF NOT EXISTS dt_limits (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
