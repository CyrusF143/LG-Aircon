-- Solar day cache (server/aeccSolar.js): AECC Cloud 5-minute curves for days
-- that have ended. A finished day never changes, so a bill only fetches days
-- it hasn't seen before. Optional: without this table every day is fetched
-- from AECC each time.
create table if not exists solar_day_cache (
  plant_id    text        not null,
  date        date        not null,
  payload     jsonb       not null,   -- { date, load[288], grid[288], solar[288], battery[288], totals }
  is_final    boolean     not null default true,
  fetched_at  timestamptz not null default now(),
  primary key (plant_id, date)
);

-- RLS on with no policies: only the server's secret key can read/write.
alter table solar_day_cache enable row level security;
