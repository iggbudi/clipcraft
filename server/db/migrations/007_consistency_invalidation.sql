ALTER TABLE publish_packs ADD COLUMN invalidated_at TEXT;
ALTER TABLE publish_packs ADD COLUMN invalidation_reason TEXT;

