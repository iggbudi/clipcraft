CREATE TABLE IF NOT EXISTS video_generation_contexts (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  variation_key TEXT NOT NULL DEFAULT 'default',
  context_json TEXT NOT NULL,
  checksum TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_video_generation_contexts_project
  ON video_generation_contexts(project_id, created_at);

CREATE TRIGGER IF NOT EXISTS prevent_video_generation_context_update
BEFORE UPDATE ON video_generation_contexts
BEGIN
  SELECT RAISE(ABORT, 'video generation contexts are immutable');
END;
