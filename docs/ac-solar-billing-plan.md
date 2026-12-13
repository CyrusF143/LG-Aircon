# Plan: AC Billing with Solar (5-minute AC energy recorder)

> Status: **Phase 1 DONE and live on Render** (since 2026-12-02, ~4:50 PM Manila).
> **Phase 1b (hourly data from LG's private API, main source) built 2026-12-03**, waiting for the SQL + live test + deploy.
> **Phases 3–4 built 2026-12-11** (solar from AECC Cloud + grid/solar split in the bill calculator); waiting for the AECC settings on Render and a live test.
> Created: 2026-12-02 · Last updated: 2026-12-11

| Phase | Status |
|---|---|
| 1. 5-minute recorder | ✅ Built, tested, deployed, polling every 5 min. **Now the backup source.** |
| 1b. Hourly energy from LG's private API (main source) | 🔨 Built + unit-tested; needs SQL, live test, Render settings |
| 2. Verify update rate / lag / accuracy | ⏳ Waiting for AC use (night of Dec 2) |
| 3. Solar data proxy | 🔨 Built (AECC Cloud, same API as the Solar Monitor project); needs `AECC_*` settings + live test |
| 4. Billing calculation + UI | 🔨 Built + unit-tested; live test after Phase 3 settings |
| 5. Extras | ⏸ Optional, later |

---

## 1. Goal

Work out what the aircon **actually costs** when the house runs on a mix of **grid, solar and battery**.

Only power taken from the grid shows up on the electric bill. So the AC's cost for a billing period is:

```
AC cost       = AC kWh that came from the GRID × (bill amount ÷ bill kWh)
Solar savings = AC kWh that came from SOLAR/BATTERY × same rate
```

To get this right we have to know **when** the AC used its energy, because that decides where the power came from.

- AC running at **9 PM–5 AM**: no sun, so it's almost all grid (unless the battery is discharging).
- AC running at **noon**: mostly solar.

A daily-average split gets this wrong. The calculation has to work **slot by slot (5 minutes)**.

---

## 2. What we found (research summary)

| Question | Answer |
|---|---|
| Does LG's public ThinQ Connect API offer hourly energy? | **No.** The official docs list `period` as `"DAILY"` or `"MONTHLY"` only. We also tested `HOURLY`, `HOUR`, `TIME`, `QUARTER_HOURLY`, `MINUTELY` and `WEEKLY` against our device, and all returned `400 / 1102 Unacceptable parameters`. |
| Then where do the ThinQ app's hourly bars come from? | LG's **private** app API. ~~We won't use it.~~ **Updated 2026-12-03: found and working, now the main source** (see §5b). Found by decompiling the ThinQ app (5.2.16231) and its AC screen module (GAM-20). It needs the LG account password, not a PAT, and is undocumented, so the recorder stays as backup. The community integrations that "got blocked" were sending an old fixed client id and the wrong parameters. |
| Is there an official way to get detail within a day? | **Yes.** LG updates **today's** DAILY total during the day, **about every 5 minutes** (reported by the open-source `lg-airco-logger` project, tested 2026-11-06). Saving the total every 5 minutes and subtracting the previous value gives the AC's kWh per 5-minute window. |
| Does the solar system give time-of-day data? | **Yes.** `getEnergyDataDay` returns 5-minute curves in W: `loadMap`, `gridBuyMap`, `solarMap`, `batMap`, plus daily totals (`loadTotal`, `gridBuyTotal`, `solarTotal`, …). Sample: [public/sample data/data.json](../public/sample%20data/data.json) |
| Does the AC's live state include power (W)? | **No.** `/devices/{id}/state` has the on/off mode, job mode and temperatures, but no watts. |

**Limitation (recorder):** the recorder can only measure from the day it starts. The hourly LG data (§5b) removes this limit: LG has this AC's hourly history back to **December 2025**.

---

## 3. Current system (for context)

| Part | Role today |
|---|---|
| **Frontend** (Vue/Quasar) | Calls the LG API **directly from the browser** with the PAT. Bill calculator: [src/components/BillCalculatorModal.vue](../src/components/BillCalculatorModal.vue) |
| **Firebase** | Auth; Realtime Database (`users/{uid}/credentials`, `aiSettings`); Firestore (`users/{uid}/bills`, `knowledgeDocs`) |
| **Render** (`server/`) | Express server: AI chat (`/api/copilotkit`), Knowledge Base file routes, `/health`, **and now the AC energy recorder (`/api/lg-energy/*`)** |
| **Supabase** | Storage bucket `knowledge-docs` (raw Knowledge Base files), **and now the recorder tables `ac_energy_readings` + `ac_poll_state`** |
| **UptimeRobot** | **"LG AC energy poll"** monitor every 5 min (takes a reading + keeps Render awake); `/api/supabase-keepalive` daily; old `/health` monitor **paused** |

The recorder must run **without a browser open**, so it goes on the **Render server**, and its data goes in **Supabase (Postgres)**. The server already has the Supabase client and key, and SQL makes adding up the readings easy.

---

## 4. Architecture

```
UptimeRobot (every 5 min)
      │  GET /api/lg-energy/poll?key=POLL_SECRET
      ▼
Render server ──► LG ThinQ API  (DAILY usage, yesterday + today)
      │
      ▼
Supabase: ac_energy_readings  (one row per 5-min window where energy was used)
          ac_poll_state       (last check time + last totals)

Bill calculator (browser)
      │  GET /api/billing/ac?from=…&to=…   (with Firebase ID token)
      ▼
Render server ──► Supabase readings
              ──► Solar API getEnergyDataDay (cached per past day)
              ──► calculation ──► result back to the browser
```

---

## 5. Phase 1: the 5-minute recorder ✅ DONE

### 5.0 What was built

| File | What it is |
|---|---|
| [server/lgEnergyRecorder.js](../server/lgEnergyRecorder.js) | The recorder: poll logic (`computePollUpdate`, pure and unit-tested), LG API call, and the two routes |
| [server/index.js](../server/index.js) | Two lines: import + `registerLgEnergyRoutes(app, supabase)` |
| [server/sql/ac_energy_recorder.sql](../server/sql/ac_energy_recorder.sql) | Table creation script (already run in Supabase) |
| [server/.env.example](../server/.env.example) | Placeholders for all recorder variables |

**Routes**

| Route | Purpose |
|---|---|
| `GET /api/lg-energy/poll?key=<POLL_SECRET>` | Takes one reading; called by UptimeRobot every 5 min |
| `GET /api/lg-energy/readings?key=<POLL_SECRET>&date=YYYY-MM-DD` | Lists the stored rows and their total for one day (used for the Phase 2 checks) |

Both routes return `401 Unauthorized` without the right key, and `500 Missing env vars: …` if any setting is missing. A failed LG or Supabase call returns `502`, so UptimeRobot marks the monitor **down** and emails an alert.

**Tests done (2026-12-02)**
- 7 unit scenarios for the poll logic all pass: first run (baseline), normal increase, no change, a decrease, midnight rollover, a late update for yesterday after midnight, and a long outage.
- Live local test against the real aircon and Supabase: the first poll stored Dec 1 = **932 Wh** as a baseline row, which matches the ThinQ app's 0.93 kWh. The second poll stored nothing, which is correct.
- On Render: the poll URL returns `"ok":true`, and UptimeRobot's checks show up in `ac_poll_state` (last poll a few minutes old).

### 5.1 Supabase tables ✅ created

Script: [server/sql/ac_energy_recorder.sql](../server/sql/ac_energy_recorder.sql) (run in Supabase project `lg-aircon-storage`).

```sql
-- One row per check window in which the AC used energy (delta > 0).
create table if not exists ac_energy_readings (
  id            bigserial primary key,
  device_id     text        not null,
  used_date     date        not null,               -- LG's day (local time) the total belongs to
  total_wh      integer     not null,               -- LG's running total for used_date at this check
  delta_wh      integer     not null,               -- energy used since the previous check
  window_start  timestamptz not null,               -- previous check time
  window_end    timestamptz not null,               -- this check time
  is_baseline   boolean     not null default false  -- first reading of a day with no prior data (timing unknown)
);
create index if not exists ac_energy_readings_device_end_idx  on ac_energy_readings (device_id, window_end);
create index if not exists ac_energy_readings_device_date_idx on ac_energy_readings (device_id, used_date);

-- Remembers the last check so we know each window's start time, including after a server restart.
create table if not exists ac_poll_state (
  device_id     text primary key,
  last_poll_at  timestamptz not null,
  last_totals   jsonb       not null                -- e.g. {"2026-12-01": 932, "2026-12-02": 54}
);

-- RLS on with no policies: only the server's secret key can read/write.
alter table ac_energy_readings enable row level security;
alter table ac_poll_state      enable row level security;
```

**Storage estimate:** about 96 rows for a 9 PM–5 AM night, about 3k rows a month. This is small compared with the free plan's 500 MB.

### 5.2 Route: `GET /api/lg-energy/poll?key=<POLL_SECRET>`

On each call:

1. Reject the call if `key` doesn't match `POLL_SECRET`.
2. Call LG: `GET /devices/energy/{LG_DEVICE_ID}/usage?period=DAILY&startDate=<yesterday>&endDate=<today>`, with dates in **Asia/Manila** time.
3. Load `ac_poll_state` for the device: `last_poll_at` and `last_totals`.
4. For each returned day (`used_date`, `total`):
   - `prev = last_totals[used_date]`
   - **`prev` exists and `total > prev`**: insert a row with `delta = total - prev` and window `(last_poll_at, now]`.
   - **`prev` exists and `total == prev`**: nothing (AC off).
   - **`prev` exists and `total < prev`**: LG corrected the number. Insert nothing, log it, and save the new total.
   - **`prev` missing and `used_date` is a brand-new day** (the previous check was yesterday, less than 15 minutes ago): treat `prev = 0`, so this is a normal delta.
   - **`prev` missing, anything else** (first run ever, or a long outage): insert one row with `is_baseline = true` and `delta = total`. We know the amount but not the timing.
5. Upsert `ac_poll_state` with `last_poll_at = now` and the new totals (keep only yesterday and today).
6. Return a short JSON status, e.g. `{ ok, rowsInserted, totals }`.

**Notes**
- A missed ping, a Render restart or timing drift doesn't lose energy. The next window is simply longer, e.g. 10 minutes.
- An energy increase for *yesterday* that LG publishes after midnight is assigned to the **last slot of that day**: the window end is clamped to 23:59:59 of `used_date`.
- Every call reads from and writes to Supabase, which also keeps the Supabase project from pausing.

### 5.3 Environment variables ✅ set (local `server/.env` and Render)

Nothing is hardcoded in the recorder. Every LG endpoint, key and ID comes from these:

| Variable | Value |
|---|---|
| `LG_BASE_URL` | `https://api-kic.lgthinq.com` (South/East Asia & Pacific region) |
| `LG_API_KEY` | The fixed `x-api-key` from LG's ThinQ Connect docs |
| `LG_CLIENT_ID` | `lg-energy-recorder-001` (any unique client name) |
| `LG_PAT_TOKEN` | The same PAT the app uses. The server can't read Firebase, so it needs its own copy. **If the PAT is ever replaced, update it here too.** |
| `LG_COUNTRY` | `PH` |
| `LG_DEVICE_ID` | The aircon's `deviceId` (from `GET /devices`) |
| `POLL_SECRET` | Long random string; must match the `?key=` in the UptimeRobot URL |
| `RECORDER_TIME_ZONE` | `Asia/Manila` (LG's "today" is in local time) |
| `RECORDER_UTC_OFFSET` | `+08:00` (used for day boundaries; zone must not use DST) |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | Already set |

**Lessons learned**
- **Write values with no quotes and no trailing `;`.** `LG_API_KEY='…';` made dotenv keep the quotes and semicolon, and LG answered **401**. The same applies on Render.
- **Never leave `POLL_SECRET` as the `.env.example` placeholder.** That file is committed, so anyone could trigger polls or read the readings. It was replaced with a random 40-character key.

### 5.4 UptimeRobot ✅ set up

- New monitor **"LG AC energy poll"**: HTTP GET `https://lg-aircon.onrender.com/api/lg-energy/poll?key=<POLL_SECRET>`, **every 5 minutes**, email alerts on. It also keeps Render awake. It's named so the secret doesn't show in alerts.
- The old `/health` monitor is **paused** (no longer needed).
- The `/api/supabase-keepalive` monitor (daily) is kept. It's redundant now, since every poll uses Supabase, but harmless.

### 5.5 Free-plan check

| Service | Limit | Our use |
|---|---|---|
| Render free | 750 h/month; sleeps after 15 min idle | Awake 24/7 ≈ 744 h. ✅ OK, but only if this is the **only** always-on free Render service. |
| UptimeRobot free | 5-minute minimum interval | 1 monitor every 5 min ✅ |
| LG API | No published limit | 288 calls a day ✅ (a similar logger runs about 5,700 a day) |
| Supabase free | 500 MB database | About 3k rows a month ✅ |

**Optional upgrade:** [cron-job.org](https://cron-job.org) (free) can call the poll URL **every minute** for more exact timing. Decide after Phase 2.

---

## 5b. Phase 1b: hourly energy from LG's private API (main source) 🔨 BUILT

### 5b.1 The request (verified 2026-12-03)

```
GET {thinq2Uri}/service/aircon/{v2DeviceId}/energy-history?period=hour&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&saveEnergyYn=N
```

- Read **`periodicEnergyData`** (Wh per hour) and `periodicTimeData` (seconds running). `energyData` is always `"0"` on this AC (it uses LG's "new graph packet protocol").
- **Never add `type=period`** (the open-source projects do): LG then answers all zeros.
- `period=day` and `period=month` work over long ranges in one call (daily totals match the official API exactly).
- LG answers **zeros, not "no data"**, for any date. This AC's history starts **December 2025**.
- The v2 device id (`246ebe14-…`) is different from ThinQ Connect's `LG_DEVICE_ID`.
- Check: Dec 1 2026 = 221+190+182+152+151+36 = **932 Wh**, the same as the ThinQ app's graph and the official DAILY total.

### 5b.2 How it behaves

```
Open a day in the app
   │
   ├─► 1. LG private API, live (main source)
   │      success → shown as-is AND saved to Supabase (all 24 hours)
   │      fail (blocked, wrong password, timeout, bad answer)
   │        ▼
   ├─► 2. Supabase saved LG hours (hours that were complete when saved)
   │        ▼  for hours the saved copy doesn't have
   └─► 3. Recorder 5-minute rows added up per hour (windows crossing an hour are split by time;
          baseline rows with unknown timing are reported separately as "untimed")
```

- One source per hour, never added together. Each hour in the answer says `lg`, `supabase`, `recorder` or `none`.
- LG is **not polled on a timer.** It's called when a day is opened, and by **Sync missing data** (profile menu → LG account). Sync first asks for monthly totals to find where the history starts, then daily totals (31 days per call); only days with AC use get an hourly call, AC-off days are saved as 24 zero hours. It skips days already complete, handles about 40 days per run, and the app repeats it until done.
- A day is **final** once it was fetched at least 2 hours after it ended; Sync never refetches final days.

### 5b.3 LG account (profile menu → "LG account")

- The user enters the LG email + password once. The server signs in, then stores the password **and tokens encrypted** (AES-256-GCM with `LG_CREDENTIALS_KEY`, which lives only in the server environment) in Supabase `lg_v2_account`.
- The access token (1 h) is **reused until it expires, then refreshed** (verified working). The saved password is used only if the refresh fails, and at most **once every 30 minutes**.
- If LG blocks us (`9006`), LG isn't called for **6 hours** (saved data is used meanwhile). **Retry now** clears it.
- If LG rejects the password, the state becomes **Needs reconnect** and nothing is retried until the user enters it again.
- One LG account per server; only the Firebase user who connected it can read, sync or disconnect.
- LG's request headers mirror the real app (per-install `x-client-id` registered with `POST service/users/client`). The old fixed `x-client-id` used by open-source code is what triggered `9006` blocks.

### 5b.4 What was built

| File | What it is |
|---|---|
| [server/lgThinqV2.js](../server/lgThinqV2.js) | LG private API client: sign-in (incl. the late-2026 `spx/signature` change), refresh, devices, energy history |
| [server/lgAccount.js](../server/lgAccount.js) | Encrypted account storage, token reuse/refresh/re-login, 30-min sign-in limit, 6-h cooldown |
| [server/acHourlyEnergy.js](../server/acHourlyEnergy.js) | Hourly read (LG → Supabase → recorder), save, Sync missing data, routes |
| [server/secretBox.js](../server/secretBox.js) / [server/firebaseAuth.js](../server/firebaseAuth.js) | AES-256-GCM helper / Firebase ID-token check (no service account needed) |
| [server/sql/ac_hourly_energy.sql](../server/sql/ac_hourly_energy.sql) | Tables `ac_hourly_energy`, `ac_hourly_days`, `lg_v2_account` |
| [server/test/](../server/test/) | Unit tests (`npm test` in `server/`) |
| [src/components/LgAccountDialog.vue](../src/components/LgAccountDialog.vue), [src/services/acEnergyApi.js](../src/services/acEnergyApi.js) | Profile menu → LG account: connect, status, retry, disconnect, Sync missing data |

**Routes** (all need the Firebase ID token, `Authorization: Bearer …`)

| Route | Purpose |
|---|---|
| `GET /api/lg-account/status` | Connected / paused / needs reconnect / not connected |
| `POST /api/lg-account/connect` `{email, password}` | Sign in and save (encrypted) |
| `POST /api/lg-account/disconnect` | Remove the account (saved energy data is kept) |
| `POST /api/lg-account/retry` | Clear the cooldown and check LG |
| `GET /api/ac-energy/hourly?date=YYYY-MM-DD` | One day's 24 hours with `source` per hour |
| `POST /api/ac-energy/sync-missing` | One chunk of the backfill; repeat until `done` |

**New settings** (local `server/.env` and Render): `LG_CREDENTIALS_KEY` (32 random bytes, base64; never change it, or the account must be reconnected) and `FIREBASE_PROJECT_ID` (`test-auth-c5a7a`). The LG email/password are **not** settings. Optional `RECORDER_STARTED_AT` (ISO time the 5-minute recorder started, `2026-12-02T17:00:00+08:00`): in the fallback, hours the recorder watched with no AC use show **0 Wh (recorder)** instead of "no data".

Fallback details: the saved copy is found even when no LG account is connected. The recorder's untimed baseline energy is reported only when no saved LG hour is used for that day, because the saved hours already include it.

### 5b.5 Still to do

1. ~~Run the SQL in Supabase~~ ✅ done.
2. ~~Live test locally~~ ✅ done (Dec 1 from LG = 932 Wh; LG "down" → same day from Supabase; one Sync chunk saved 39 days, history starts 2025-12-01).
3. Add `LG_CREDENTIALS_KEY`, `FIREBASE_PROJECT_ID` and `RECORDER_STARTED_AT` to Render, deploy, connect from the app, run Sync missing data until done.
4. Remove the test-only `LG_EMAIL` / `LG_PASSWORD` from the local `server/.env`.
5. Later: an hourly chart in the dashboard, and Phase 4 billing reading `GET /api/ac-energy/hourly`.

---

## 6. Phase 2: verify (1–2 nights with the AC on) ⏳ NEXT

**Current data (2026-12-02, 4:52 PM):** one baseline row for Dec 1 (932 Wh). Dec 2 = 0 Wh so far, because the AC hasn't run yet. Recording started at about 4:50 PM Dec 2, so **Dec 2 evening onward is the first measured period.**

How to check: open `/api/lg-energy/readings?key=<POLL_SECRET>&date=YYYY-MM-DD`, or ask Claude to query Supabase.

Check against the saved data:

1. **Update rate.** Does today's total really go up every 5 minutes on *our* account? (At 2:30 PM on Dec 2 it read 0 Wh, but the AC was off.)
2. **Lag.** When a new total shows up at e.g. 21:05:30, does it cover 21:00–21:05 or an older window? This becomes the `LG_LAG_MINUTES` setting used when lining up with solar slots.
3. **Accuracy.** Each hour's readings added up should match the ThinQ app's hourly bar (e.g. Dec 1, 1:00–2:00 AM = 0.19 kWh), and each day's should match the DAILY total.

**If the total does NOT update during the day**, fall back to recording on/off times from `/devices/{id}/state` (`operation.airConOperationMode`) and spreading each day's total over the on-time slots. Same tables, with a different source column.

---

## 7. Phase 3: solar data (server proxy)

**Blocked until we have:** a **Copy as cURL** of `getEnergyDataDay` from the solar web app, with the token blanked out, plus which vendor or app it is and how its token is obtained and renewed.

- Route: `GET /api/solar/day?date=YYYY-MM-DD` → calls `POST /energy/getEnergyDataDay`. It returns the 5-minute `loadMap`, `gridBuyMap`, `solarMap` and `batMap`, plus the totals.
- Env: `SOLAR_BASE_URL`, `SOLAR_TOKEN` (or login details), `SOLAR_PLANT_ID`.
- **Cache past days** in Supabase (table `solar_day_cache (plant_id, date, payload jsonb)`). A finished day never changes, so a 30-day bill costs one solar call per *new* day only.
- Note on signs: in the sample, `gridBuyMap` is **negative** while importing, and `batMap` is negative while charging. We'll use absolute values for grid import and confirm the sign conventions against the vendor app.

---

## 8. Phase 4: billing calculation and UI

### 8.1 Route: `GET /api/billing/ac?from=YYYY-MM-DD&to=YYYY-MM-DD`

Protected by the user's **Firebase ID token** (`Authorization: Bearer <idToken>`), checked with `firebase-admin`'s `verifyIdToken`. That only needs the project ID, not a service account.

For each day `d` in the range:

```
solar   = solar 5-min data for d
gridShare(slot) = clamp(|gridBuy(slot)| / load(slot), 0, 1)
                  (missing slot or load = 0 → that day's gridBuyTotal / loadTotal)

if recorder rows exist for d:
    for each row: spread delta_wh evenly over the 5-min slots in
                  [window_start - lag, window_end - lag]
                  (baseline rows → spread over the day, use the daily ratio, flag the day)
    acGridWh  += Σ acWh(slot) × gridShare(slot)
    acSolarWh += Σ acWh(slot) × (1 − gridShare(slot))
    sanity: Σ rows vs LG DAILY total for d. If they differ > 5%, scale to the LG total and flag it.
else:
    acWh = LG DAILY total for d
    ratio = gridBuyTotal / loadTotal
    acGridWh += acWh × ratio ; acSolarWh += acWh × (1 − ratio) ; mark d as "estimated"
```

Returns per-day and total `acKwh`, `acGridKwh`, `acSolarKwh`, `householdGridKwh` (Σ `gridBuyTotal`), and the lists of measured and estimated days.

### 8.2 Bill calculator UI ([BillCalculatorModal.vue](../src/components/BillCalculatorModal.vue))

- Inputs unchanged: household **amount due** and **kWh** from the bill.
- `rate = amount ÷ billKwh`. Keep full precision; round only for display. This also fixes the current early `toFixed(2)` rounding.
- Display:

```
Rate from bill:          ₱15.00/kWh
AC used:                 150.0 kWh
  from grid:              80.0 kWh  → ₱1,200.00   (what you actually pay)
  from solar/battery:     70.0 kWh  → ₱1,050.00   saved
Measured: 26 of 30 days  (4 days estimated)
Check: solar meter grid import 296 kWh vs bill 300 kWh ✅
```

- Warn when the solar meter's grid import and the bill's kWh differ by more than about 10%. That usually means the selected dates don't match the billing period.
- Only available in **Daily** mode (one billing period, up to 32 days). Monthly mode keeps the current calculation.
- **Save as Image** also stores `acGridKwh`, `acSolarKwh`, `solarSavings`, `measuredDays` and `estimatedDays` in Firestore `users/{uid}/bills`. [BillHistoryPage.vue](../src/pages/BillHistoryPage.vue) shows them when present.

---

## 8b. What was built for Phases 3–4 (2026-12-11)

The solar system is an **Anern inverter on AECC Cloud**, the same API the Solar Monitor project (`anern_dash`) uses; its `docs/api-requests.md` documents it. So no vendor cURL was needed.

| File | What it is |
|---|---|
| [server/aeccSolar.js](../server/aeccSolar.js) | AECC client: sign-in (token kept in memory, re-sign-in on `10000`), plant + inverter discovery, `getEnergyDataDay` (5-min curves), `getEnergyDataMonth` / `getEnergyDataYear` (daily / monthly kWh), failover across AECC's servers, `solar_day_cache` (optional) |
| [server/acSolarBilling.js](../server/acSolarBilling.js) | The split (`splitDay`, `summarizeBill`, pure + unit-tested) and the routes |
| [server/acHourlyEnergy.js](../server/acHourlyEnergy.js) | New `getRangeForBilling`: final saved days in one Supabase query, LG live only for the others |
| [server/sql/solar_day_cache.sql](../server/sql/solar_day_cache.sql) | Cache table for finished solar days (optional) |
| [src/components/BillCalculatorModal.vue](../src/components/BillCalculatorModal.vue), [src/components/BillCard.vue](../src/components/BillCard.vue), [src/lib/bills.js](../src/lib/bills.js) | Grid / solar bar, cost on grid kWh only, "solar saved", meter check, saved fields |

**Calculation (per day, then summed):** the AC's **hourly** Wh (LG, §5b) × that hour's household grid share from the 5-minute curves (grid import ÷ load). An hour with fewer than 6 of its 12 uploads uses the day's share ("partly daily"); a day with no solar data counts the AC as all grid ("no solar"). Battery discharge lowers grid import, so battery-supplied AC energy counts as free. The modal applies the resulting grid share to the AC total the Energy page shows, so the numbers match the page.

**Routes** (Firebase ID token): `GET /api/solar/status`, `GET /api/solar/hourly?date=` (grid share per hour, for the Hourly chart), `GET /api/billing/ac-solar?from=&to=` (≤ 32 days), `GET /api/billing/ac-solar-monthly?from=YYYY-MM&to=YYYY-MM` (≤ 24 months, Monthly chart; saved AC hours only, no LG calls; `pending` > 0 = ask again).

**Why the monthly split still uses day curves:** `getEnergyDataMonth` / `getEnergyDataYear` only give daily / monthly totals. Applying a day's total grid share to the AC overstates solar badly, because the AC runs mostly at night: for Dec 1–10, 2026 it gave 5.48 kWh from solar vs 1.29 kWh hour by hour. So the month / year statistics are used only to find which days have any solar data (one call per year + one per month); `getEnergyDataDay` is fetched only for days the AC ran **and** the inverter has data.

**Settings** (local `server/.env` and Render): `AECC_EMAIL`, `AECC_PASSWORD_MD5` (lowercase MD5 hex of the AECC password; the command is in `.env.example`). Optional `AECC_BASE_URL`, `AECC_PLANT_ID`, `AECC_DEVICE_SN` (found automatically). Without them the calculator works as before and says solar isn't set up.

**Saved bill fields (new, optional):** `acGridKwh`, `acSolarKwh`, `solarSavings`, `solarHourlyDays`, `solarEstimatedDays`, `solarMissingDays`, `houseGridKwh`. The rate is now kept at full precision (stored to 4 decimals).

**Still to do:** add the AECC settings locally and on Render; run `solar_day_cache.sql` in Supabase; live-test a bill against the AECC app; confirm net-metering (open question 2 — AECC shows 0 kWh sold so far).

## 9. Phase 5 (optional, later)

- Give the AI advisor the grid/solar split ("your AC ran mostly at night on grid power…").
- Dashboard chart: AC kWh per hour, stacked by grid vs solar.
- Event API (MQTT push on status change) for more exact on/off timing, if ever needed.

---

## 10. Open questions (need answers before the related phase)

| # | Question | Blocks |
|---|---|---|
| 1 | ~~Solar API~~ ✅ AECC Cloud (Anern); token ~24 h, renewed by signing in again with `AECC_EMAIL` / `AECC_PASSWORD_MD5` | — |
| 2 | **Net metering:** do we export power to the grid? If so, does the bill show net kWh, and should export credit count? | Phase 4 |
| 3 | Is the frontend hosted somewhere that needs the new server URL or config? | Phase 4 |
| 4 | Is the Render service the only always-on free service on the account (750 h limit)? | Keeping the recorder running all month |
| 5 | Confirm Phase 2 results (update rate, lag, accuracy) | Phase 4 accuracy |
| 6 | Should the frontend's hardcoded LG `x-api-key` (5 files, e.g. `DeviceDashboard.vue`) also move to env config? It's a public fixed key from LG's docs. | Nothing (cleanup) |

---

## 11. Rollout order and what the owner does

| Step | Who | What | Status |
|---|---|---|---|
| 1 | Claude | Build Phase 1 (recorder route + SQL), test locally against the real AC | ✅ Done 2026-12-02 |
| 2 | Owner | Run the SQL in Supabase; add the 9 recorder variables on Render; deploy | ✅ Done 2026-12-02 |
| 3 | Owner | Point UptimeRobot at the poll URL (5 min); pause `/health` | ✅ Done 2026-12-02 |
| 4 | Both | Phase 2 verification after 1–2 nights | ⏳ Next (Dec 3) |
| 5 | Claude | Build Phase 3 (solar proxy) from the AECC API | 🔨 Built 2026-12-11 |
| 6 | Claude | Build Phase 4 (billing route + UI) | 🔨 Built 2026-12-11 |
| 7 | Owner | Add `AECC_EMAIL` + `AECC_PASSWORD_MD5` (local + Render), run `solar_day_cache.sql`, deploy | ⏳ Next |
