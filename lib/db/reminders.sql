CREATE TABLE IF NOT EXISTS daily_reminders (
  device_hash text PRIMARY KEY,
  endpoint text NOT NULL UNIQUE,
  push_key text NOT NULL,
  push_auth text NOT NULL,
  timezone text NOT NULL,
  completed_on date,
  paused boolean NOT NULL DEFAULT false,
  last_sent_on date,
  claimed_until timestamp with time zone
);
