ALTER TABLE projects ADD COLUMN campaign_objective TEXT;
ALTER TABLE projects ADD COLUMN platforms TEXT;
ALTER TABLE projects ADD COLUMN creative_format TEXT;
ALTER TABLE projects ADD COLUMN usp TEXT;
ALTER TABLE projects ADD COLUMN pain_points TEXT;
ALTER TABLE projects ADD COLUMN mandatory_claims TEXT;
ALTER TABLE projects ADD COLUMN prohibited_claims TEXT;
ALTER TABLE projects ADD COLUMN cta TEXT;
ALTER TABLE projects ADD COLUMN language TEXT;
ALTER TABLE projects ADD COLUMN destination TEXT;
ALTER TABLE projects ADD COLUMN brand_guidelines TEXT;

CREATE TABLE IF NOT EXISTS generation_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  input_snapshot TEXT NOT NULL,
  job_id TEXT REFERENCES jobs(id),
  output_type TEXT,
  output_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS active_stage_versions (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  version_type TEXT NOT NULL,
  version_id TEXT NOT NULL,
  generation_run_id TEXT REFERENCES generation_runs(id),
  approved_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (project_id, stage)
);

CREATE INDEX IF NOT EXISTS idx_generation_runs_project ON generation_runs(project_id);
CREATE INDEX IF NOT EXISTS idx_generation_runs_job ON generation_runs(job_id);
CREATE INDEX IF NOT EXISTS idx_active_stage_project ON active_stage_versions(project_id);
