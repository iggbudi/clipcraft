ALTER TABLE generation_runs ADD COLUMN provider_model TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_mode TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_task_id TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_request_snapshot TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_response_snapshot TEXT;
