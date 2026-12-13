-- App-wide daily Deepgram transcription counters (no audio stored).
create table if not exists vi_transcription_daily (
  day_utc date primary key,
  call_count integer not null default 0,
  updated_at timestamptz not null default now()
);
