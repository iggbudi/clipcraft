ALTER TABLE generation_runs ADD COLUMN planned_input_snapshot TEXT;
ALTER TABLE generation_runs ADD COLUMN prompt_checksum TEXT;
ALTER TABLE generation_runs ADD COLUMN reference_checksums TEXT;
ALTER TABLE generation_runs ADD COLUMN audio_source_checksum TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_output_checksum TEXT;
ALTER TABLE generation_runs ADD COLUMN output_checksum TEXT;
ALTER TABLE generation_runs ADD COLUMN provider_submitted_at TEXT;
ALTER TABLE generation_runs ADD COLUMN lineage_completed_at TEXT;

CREATE TRIGGER IF NOT EXISTS generation_runs_lineage_write_once
BEFORE UPDATE ON generation_runs
FOR EACH ROW
WHEN
  (OLD.planned_input_snapshot IS NOT NULL AND NEW.planned_input_snapshot IS NOT OLD.planned_input_snapshot) OR
  (OLD.provider_model IS NOT NULL AND NEW.provider_model IS NOT OLD.provider_model) OR
  (OLD.provider_mode IS NOT NULL AND NEW.provider_mode IS NOT OLD.provider_mode) OR
  (OLD.provider_task_id IS NOT NULL AND NEW.provider_task_id IS NOT OLD.provider_task_id) OR
  (OLD.provider_request_snapshot IS NOT NULL AND NEW.provider_request_snapshot IS NOT OLD.provider_request_snapshot) OR
  (OLD.provider_response_snapshot IS NOT NULL AND NEW.provider_response_snapshot IS NOT OLD.provider_response_snapshot) OR
  (OLD.prompt_checksum IS NOT NULL AND NEW.prompt_checksum IS NOT OLD.prompt_checksum) OR
  (OLD.reference_checksums IS NOT NULL AND NEW.reference_checksums IS NOT OLD.reference_checksums) OR
  (OLD.audio_source_checksum IS NOT NULL AND NEW.audio_source_checksum IS NOT OLD.audio_source_checksum) OR
  (OLD.provider_output_checksum IS NOT NULL AND NEW.provider_output_checksum IS NOT OLD.provider_output_checksum) OR
  (OLD.output_checksum IS NOT NULL AND NEW.output_checksum IS NOT OLD.output_checksum) OR
  (OLD.provider_submitted_at IS NOT NULL AND NEW.provider_submitted_at IS NOT OLD.provider_submitted_at) OR
  (OLD.lineage_completed_at IS NOT NULL AND NEW.lineage_completed_at IS NOT OLD.lineage_completed_at)
BEGIN
  SELECT RAISE(ABORT, 'generation run lineage is immutable');
END;
