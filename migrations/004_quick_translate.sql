-- Quick Translator: per-viewer cache, shared cache for approved lesson phrases only,
-- and atomic Google character reservations. Personal sentences stay in viewer-scoped rows.

create table if not exists translation_cache (
  cache_key text primary key,
  scope text not null,
  source_lang text not null,
  target_lang text not null,
  source_text text not null,
  translation text not null,
  created_at timestamptz not null default now()
);

create index if not exists translation_cache_scope_idx
  on translation_cache (scope);

create table if not exists translation_usage_monthly (
  period text primary key,
  google_chars integer not null default 0,
  google_requests integer not null default 0,
  cache_hits integer not null default 0,
  local_hits integer not null default 0,
  total_requests integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists translation_usage_daily (
  day text not null,
  viewer_key text not null,
  google_chars integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (day, viewer_key)
);
