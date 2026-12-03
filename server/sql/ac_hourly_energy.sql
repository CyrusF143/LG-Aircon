-- Hourly AC energy from LG's private ThinQ v2 API (main source), saved as a
-- permanent copy so it can be served when LG is unreachable.
-- See docs/ac-solar-billing-plan.md and server/acHourlyEnergy.js.
-- Run once in Supabase: SQL Editor -> paste -> Run.
-- Only the server (secret key) touches these tables; RLS is enabled with no
-- policies so the public/anon key can never read or write them.

-- One row per hour (all 24 hours of every saved day, zero hours included).
create table if not exists ac_hourly_energy (
  device_id      text        not null,               -- AC id in LG's v2 API (not the ThinQ Connect id)
  used_date      date        not null,               -- local (RECORDER_TIME_ZONE) day
  hour           smallint    not null check (hour between 0 and 23),
  hour_start     timestamptz not null,
  energy_wh      integer     not null,               -- LG periodicEnergyData
  operation_sec  integer     not null,               -- LG periodicTimeData
  fetched_at     timestamptz not null default now(),
  primary key (device_id, used_date, hour)
);

-- One row per saved day: lets "Sync missing data" skip days that are complete.
create table if not exists ac_hourly_days (
  device_id      text        not null,
  used_date      date        not null,
  total_wh       integer     not null,
  is_final       boolean     not null default false, -- fetched >= 2 h after the day ended; never refetched by sync
  fetched_at     timestamptz not null default now(),
  primary key (device_id, used_date)
);

-- The single connected LG account (one household per server).
-- Password and tokens are AES-256-GCM encrypted with LG_CREDENTIALS_KEY,
-- which lives only in the server's environment, never in this database.
create table if not exists lg_v2_account (
  id                 smallint    primary key default 1 check (id = 1),
  owner_uid          text        not null,           -- Firebase uid allowed to use/manage it
  lg_email           text        not null,
  password_enc       text        not null,
  client_id          text        not null,           -- per-install x-client-id, registered with LG
  user_no            text,
  device_id          text,                           -- the AC (deviceType 401) found at connect time
  device_alias       text,
  thinq2_uri         text,
  oauth_base_url     text,
  access_token_enc   text,
  refresh_token_enc  text,
  token_expires_at   timestamptz,
  status             text        not null default 'connected', -- connected | needs_reconnect
  last_login_at      timestamptz,
  cooldown_until     timestamptz,                    -- LG not called before this (after a block)
  last_error         text,
  updated_at         timestamptz not null default now()
);

alter table ac_hourly_energy enable row level security;
alter table ac_hourly_days   enable row level security;
alter table lg_v2_account    enable row level security;
