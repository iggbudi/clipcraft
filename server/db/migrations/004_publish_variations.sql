CREATE TABLE IF NOT EXISTS campaign_variations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hypothesis_type TEXT NOT NULL,
  hypothesis TEXT,
  hook TEXT,
  cta TEXT,
  shared_stages TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS publish_packs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  variation_id TEXT REFERENCES campaign_variations(id),
  video_asset_id TEXT NOT NULL REFERENCES assets(id),
  preset TEXT NOT NULL,
  config TEXT NOT NULL,
  artifacts TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_variations_project ON campaign_variations(project_id);
CREATE INDEX IF NOT EXISTS idx_publish_packs_project ON publish_packs(project_id);
