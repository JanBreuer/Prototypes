CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, kind TEXT NOT NULL, description TEXT NOT NULL, screen TEXT NOT NULL, language TEXT NOT NULL, screenshot TEXT, source_key TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS feedback_time ON feedback(created_at);
