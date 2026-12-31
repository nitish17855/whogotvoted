-- Apply separately before releasing the API. NULL is reserved for legacy groups.
-- No defaults or backfill. The existing revealed flag records permanent unlock.
ALTER TABLE groups
  ADD COLUMN IF NOT EXISTS reveal_mode text CHECK (reveal_mode IN ('scheduled', 'all_voted')),
  ADD COLUMN IF NOT EXISTS reveal_at timestamptz;
