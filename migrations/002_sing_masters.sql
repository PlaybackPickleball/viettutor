-- Licensed Sing masters stored server-side (not in the publish static pack).
-- Served only via /api/sing/stream after identity + rights checks.

create table if not exists sing_masters (
  song_id text primary key,
  filename text not null,
  content_type text not null,
  bytes bytea not null,
  byte_length integer not null,
  updated_at timestamptz not null default now()
);

create table if not exists app_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  hit_count integer not null default 0
);
