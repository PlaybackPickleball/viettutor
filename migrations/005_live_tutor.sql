-- Live AI Tutor pilot: access grants and the spend ledger.
-- No audio and no conversation text is stored here.
-- Times are epoch milliseconds. Money is whole micro-dollars (1 USD = 1000000).

create table if not exists live_tutor_access (
  token_hash text primary key,
  learner_id text not null,
  invite_fingerprint text not null,
  created_ms bigint not null,
  expires_ms bigint not null
);

create index if not exists live_tutor_access_learner_idx on live_tutor_access (learner_id);

create table if not exists live_tutor_sessions (
  id text primary key,
  learner_id text not null,
  day_utc text not null,
  month_utc text not null,
  status text not null,
  model text not null,
  scenario text not null,
  provider_call_id text,
  started_ms bigint not null,
  deadline_ms bigint not null,
  ended_ms bigint,
  end_reason text,
  reserved_seconds integer not null,
  used_seconds integer,
  reserved_micros bigint not null,
  billed_micros bigint not null,
  usage jsonb,
  usage_complete boolean not null default false,
  watchdog_ms bigint
);

-- One open conversation per learner.
create unique index if not exists live_tutor_one_open_idx
  on live_tutor_sessions (learner_id) where status <> 'ended';

create index if not exists live_tutor_sessions_day_idx on live_tutor_sessions (day_utc, learner_id);
create index if not exists live_tutor_sessions_month_idx on live_tutor_sessions (month_utc);

create table if not exists live_tutor_watchdog (
  id text primary key,
  swept_ms bigint not null
);
