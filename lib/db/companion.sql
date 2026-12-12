CREATE TABLE IF NOT EXISTS companion_rate_limits (
  bucket text PRIMARY KEY,
  requests integer NOT NULL,
  expires_at timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS companion_rate_limits_expiry_idx
  ON companion_rate_limits (expires_at);
