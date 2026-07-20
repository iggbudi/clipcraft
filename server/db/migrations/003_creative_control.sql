CREATE TABLE IF NOT EXISTS creative_versions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  source TEXT NOT NULL,
  source_prompt_id TEXT REFERENCES prompt_records(id),
  fields TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(project_id, stage, version_number)
);

CREATE TABLE IF NOT EXISTS variation_selections (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  variation_key TEXT NOT NULL DEFAULT 'default',
  stage TEXT NOT NULL,
  asset_ids TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(project_id, variation_key, stage)
);

CREATE TABLE IF NOT EXISTS review_details (
  review_id TEXT PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
  checklist TEXT,
  regeneration_instruction TEXT
);

CREATE INDEX IF NOT EXISTS idx_creative_versions_project_stage ON creative_versions(project_id, stage);
