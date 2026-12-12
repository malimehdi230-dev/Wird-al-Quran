ALTER TABLE circle_portions
  ADD COLUMN IF NOT EXISTS verses_read integer DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS verse_count integer;

ALTER TABLE squad_members
  ADD COLUMN IF NOT EXISTS reader_key_hash text;
