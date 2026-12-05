CREATE TABLE IF NOT EXISTS saved_cases (id TEXT PRIMARY KEY,title TEXT NOT NULL,author TEXT NOT NULL,author_normalized TEXT NOT NULL,description TEXT NOT NULL,payload TEXT NOT NULL,summary TEXT NOT NULL,version TEXT NOT NULL,edit_hash TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS saved_cases_author_updated ON saved_cases(author_normalized,updated_at DESC);
CREATE INDEX IF NOT EXISTS saved_cases_updated ON saved_cases(updated_at DESC);
CREATE TABLE IF NOT EXISTS case_write_quota (id INTEGER PRIMARY KEY CHECK(id=1),day TEXT NOT NULL,used INTEGER NOT NULL);