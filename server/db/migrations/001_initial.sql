-- ClipCraft Database Schema
-- Migration 001: Initial tables

-- Projects
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brief TEXT,
  duration INTEGER,
  audience TEXT,
  tone TEXT,
  offer TEXT,
  current_step TEXT DEFAULT 'setup',
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Assets (uploaded and generated media)
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- actor, product, place, extra, generated, audio_raw, audio_fitted, video
  role TEXT, -- character_sheet, product_sheet, environment_sheet, storyboard, etc.
  path TEXT NOT NULL,
  filename TEXT,
  mime TEXT,
  size INTEGER,
  metadata TEXT, -- JSON: duration, width, height, speed_factor, etc.
  created_at TEXT DEFAULT (datetime('now'))
);

-- Prompt Templates (current editable version)
CREATE TABLE IF NOT EXISTS prompt_templates (
  id TEXT PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Prompt Template Versions (immutable copies used by jobs)
CREATE TABLE IF NOT EXISTS prompt_template_versions (
  id TEXT PRIMARY KEY,
  template_id TEXT REFERENCES prompt_templates(id),
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Prompt Records (generated and edited prompt outputs)
CREATE TABLE IF NOT EXISTS prompt_records (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  template_key TEXT NOT NULL,
  template_version INTEGER,
  input_refs TEXT, -- JSON: array of asset ids used as input
  output_text TEXT NOT NULL,
  model TEXT,
  provider TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Scenes
CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  concept TEXT,
  timeline TEXT, -- JSON: array of beats
  dialogue TEXT,
  hooks TEXT, -- JSON: array of hook options
  ending TEXT,
  production_notes TEXT,
  selected INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Jobs (durable async jobs)
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, -- prompt_character, prompt_product, image, audio, audio_fit, video, etc.
  status TEXT DEFAULT 'queued', -- queued, running, completed, failed, needs_review
  payload TEXT, -- JSON: input parameters
  result_asset_id TEXT REFERENCES assets(id),
  provider_task_id TEXT,
  attempts INTEGER DEFAULT 0,
  last_error TEXT,
  metadata TEXT, -- JSON: provider status, progress, etc.
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Job Events (lifecycle events and provider payload snapshots)
CREATE TABLE IF NOT EXISTS job_events (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- submitted, polling, completed, failed, retry
  payload TEXT, -- JSON: event data
  created_at TEXT DEFAULT (datetime('now'))
);

-- Reviews (approval, rejection, notes)
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id),
  asset_id TEXT REFERENCES assets(id),
  decision TEXT NOT NULL, -- approved, rejected
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Operator Settings
CREATE TABLE IF NOT EXISTS operator_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type);
CREATE INDEX IF NOT EXISTS idx_prompt_records_project ON prompt_records(project_id);
CREATE INDEX IF NOT EXISTS idx_scenes_project ON scenes(project_id);
CREATE INDEX IF NOT EXISTS idx_jobs_project ON jobs(project_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_job_events_job ON job_events(job_id);
CREATE INDEX IF NOT EXISTS idx_reviews_job ON reviews(job_id);
