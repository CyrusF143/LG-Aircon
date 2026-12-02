-- AC energy recorder tables (Phase 1 of docs/ac-solar-billing-plan.md).
-- Run once in Supabase: SQL Editor -> paste -> Run.
-- Only the server (service-role key) touches these tables; RLS is enabled with
-- no policies so the public/anon key can never read or write them.

-- One row per poll window in which the AC used energy (delta > 0).
create table if not exists ac_energy_readings (
  id            bigserial primary key,
  device_id     text        not null,
  used_date     date        not null,               -- LG's day (local time) the total belongs to
  total_wh      integer     not null,               -- LG's running total for used_date at this poll
  delta_wh      integer     not null,               -- energy used since the previous poll
  window_start  timestamptz not null,               -- previous poll time
  window_end    timestamptz not null,               -- this poll time
  is_baseline   boolean     not null default false  -- first reading of a day with no prior data (timing unknown)
);
create index if not exists ac_energy_readings_device_end_idx  on ac_energy_readings (device_id, window_end);
create index if not exists ac_energy_readings_device_date_idx on ac_energy_readings (device_id, used_date);

-- Last poll per device, so each window's start is known even after a server restart.
create table if not exists ac_poll_state (
  device_id     text primary key,
  last_poll_at  timestamptz not null,
  last_totals   jsonb       not null               -- e.g. {"2026-12-01": 932, "2026-12-02": 54}
);

alter table ac_energy_readings enable row level security;
alter table ac_poll_state      enable row level security;
