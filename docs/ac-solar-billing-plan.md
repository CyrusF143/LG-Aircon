# Plan: AC Billing with Solar (5-minute AC energy recorder)

> Status: **DRAFT, awaiting approval**. Nothing below is built yet.
> Date: 2026-12-02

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
| Then where do the ThinQ app's hourly bars come from? | LG's **private** app API. A community integration that used it (ha-smartthinq-sensors) was reportedly **blocked by LG around May 2026**. It also needs the LG account password, not a PAT. **We won't use it.** |
| Is there an official way to get detail within a day? | **Yes.** LG updates **today's** DAILY total during the day, **about every 5 minutes** (reported by the open-source `lg-airco-logger` project, tested 2026-11-06). Saving the total every 5 minutes and subtracting the previous value gives the AC's kWh per 5-minute window. |
| Does the solar system give time-of-day data? | **Yes.** `getEnergyDataDay` returns 5-minute curves in W: `loadMap`, `gridBuyMap`, `solarMap`, `batMap`, plus daily totals (`loadTotal`, `gridBuyTotal`, `solarTotal`, …). Sample: [public/sample data/data.json](../public/sample%20data/data.json) |
| Does the AC's live state include power (W)? | **No.** `/devices/{id}/state` has the on/off mode, job mode and temperatures, but no watts. |

**Limitation:** the recorder can only measure from the day it starts. Billing periods before that fall back to a daily-average estimate and are marked as such.

---

## 3. Current system (for context)

| Part | Role today |
|---|---|
| **Frontend** (Vue/Quasar) | Calls the LG API **directly from the browser** with the PAT. Bill calculator: [src/components/BillCalculatorModal.vue](../src/components/BillCalculatorModal.vue) |
| **Firebase** | Auth; Realtime Database (`users/{uid}/credentials`, `aiSettings`); Firestore (`users/{uid}/bills`, `knowledgeDocs`) |
| **Render** (`server/`) | Express server: AI chat (`/api/copilotkit`), Knowledge Base file routes, `/health` |
| **Supabase** | Storage bucket `knowledge-docs` only (raw Knowledge Base files) |
| **UptimeRobot** | Pings `/health` (keeps Render awake) and `/api/supabase-keepalive` (daily) |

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

## 5. Phase 1: the 5-minute recorder

### 5.1 Supabase tables

```sql
-- One row per check window in which the AC used energy (delta > 0).
create table ac_energy_readings (
  id            bigserial primary key,
  device_id     text        not null,
  used_date     date        not null,          -- LG's day (Asia/Manila) the total belongs to
  total_wh      integer     not null,          -- LG's running total for used_date at this check
  delta_wh      integer     not null,          -- energy used since the previous check
  window_start  timestamptz not null,          -- previous check time
  window_end    timestamptz not null,          -- this check time
  is_baseline   boolean     not null default false  -- true = first reading of a day with no prior data (timing unknown)
);
create index on ac_energy_readings (device_id, window_end);
create index on ac_energy_readings (device_id, used_date);

-- Remembers the last check so we know each window's start time, including after a server restart.
create table ac_poll_state (
  device_id     text primary key,
  last_poll_at  timestamptz not null,
  last_totals   jsonb       not null           -- e.g. {"2026-12-01": 932, "2026-12-02": 54}
);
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

### 5.3 Render environment variables

| Variable | Value |
|---|---|
| `LG_PAT_TOKEN` | The same PAT the app uses. The server can't read Firebase, so it needs its own copy. **If the PAT is ever replaced, update it here too.** |
| `LG_COUNTRY` | `PH` |
| `LG_DEVICE_ID` | The aircon's `deviceId` (from `GET /devices`) |
| `POLL_SECRET` | Any long random string |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | Already set |

### 5.4 UptimeRobot

- Change the existing `/health` monitor to `https://lg-aircon.onrender.com/api/lg-energy/poll?key=<POLL_SECRET>`, **every 5 minutes**. It still keeps Render awake.
- The `/api/supabase-keepalive` monitor can stay. It's no longer needed but does no harm.

### 5.5 Free-plan check

| Service | Limit | Our use |
|---|---|---|
| Render free | 750 h/month; sleeps after 15 min idle | Awake 24/7 ≈ 744 h. ✅ OK, but only if this is the **only** always-on free Render service. |
| UptimeRobot free | 5-minute minimum interval | 1 monitor every 5 min ✅ |
| LG API | No published limit | 288 calls a day ✅ (a similar logger runs about 5,700 a day) |
| Supabase free | 500 MB database | About 3k rows a month ✅ |

**Optional upgrade:** [cron-job.org](https://cron-job.org) (free) can call the poll URL **every minute** for more exact timing. Decide after Phase 2.

---

## 6. Phase 2: verify (1–2 nights with the AC on)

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

## 9. Phase 5 (optional, later)

- Give the AI advisor the grid/solar split ("your AC ran mostly at night on grid power…").
- Dashboard chart: AC kWh per hour, stacked by grid vs solar.
- Event API (MQTT push on status change) for more exact on/off timing, if ever needed.

---

## 10. Open questions (need answers before the related phase)

| # | Question | Blocks |
|---|---|---|
| 1 | Solar API: cURL for `getEnergyDataDay`, vendor name, how the token is obtained and whether it expires | Phase 3 |
| 2 | **Net metering:** do we export power to the grid? If so, does the bill show net kWh, and should export credit count? | Phase 4 |
| 3 | Is the frontend hosted somewhere that needs the new server URL or config? | Phase 4 |
| 4 | Is the Render service the only always-on free service on the account (750 h limit)? | Phase 1 |
| 5 | Confirm Phase 2 results (update rate, lag, accuracy) | Phase 4 accuracy |

---

## 11. Rollout order and what the owner does

| Step | Who | What |
|---|---|---|
| 1 | Claude | Build Phase 1 (recorder route + SQL), test locally against the real AC |
| 2 | Owner | Run the SQL in Supabase; add `LG_PAT_TOKEN`, `LG_COUNTRY`, `LG_DEVICE_ID`, `POLL_SECRET` on Render; deploy |
| 3 | Owner | Point the UptimeRobot monitor at the poll URL (5 min) |
| 4 | Both | Phase 2 verification after 1–2 nights |
| 5 | Owner → Claude | Send the solar cURL → Claude builds Phase 3 |
| 6 | Claude | Build Phase 4 (billing route + UI) |
