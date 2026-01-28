ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS general_settings JSONB NOT NULL DEFAULT '{}'::jsonb;
