-- Run as the studio_app database role after creating the studio_plan schema.
CREATE TABLE IF NOT EXISTS studio_plan.users (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('pic', 'admin')),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS studio_plan.app_data (
  data_key TEXT PRIMARY KEY,
  json_value JSONB NOT NULL,
  updated_by TEXT REFERENCES studio_plan.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revision BIGINT NOT NULL DEFAULT 1
);
