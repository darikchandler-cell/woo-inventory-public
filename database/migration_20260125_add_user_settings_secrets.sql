ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS email_provider TEXT,
  ADD COLUMN IF NOT EXISTS from_email TEXT,
  ADD COLUMN IF NOT EXISTS from_name TEXT,
  ADD COLUMN IF NOT EXISTS ses_region TEXT,
  ADD COLUMN IF NOT EXISTS ses_access_key_id TEXT,
  ADD COLUMN IF NOT EXISTS ses_secret_access_key TEXT;
