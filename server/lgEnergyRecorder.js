// AC energy recorder — Phase 1 of docs/ac-solar-billing-plan.md.
//
// LG's public ThinQ Connect API only offers DAILY/MONTHLY energy, but it keeps
// *today's* DAILY total up to date during the day (~every 5 min). Polling that
// total on a schedule and storing the increase gives the AC's energy per poll
// window, which can later be lined up with the solar inverter's 5-min data.
//
// Triggered by an external pinger (UptimeRobot) hitting /api/lg-energy/poll,
// which also keeps the free Render instance awake. A missed ping loses no
// energy: LG's total is cumulative, so the next window is simply longer.
//
// All endpoints, keys, IDs and time-zone settings come from environment
// variables (see server/.env.example) — nothing is hardcoded here.

import crypto from 'node:crypto';

const REQUIRED_ENV = [
  'LG_BASE_URL', 'LG_API_KEY', 'LG_CLIENT_ID', 'LG_PAT_TOKEN', 'LG_COUNTRY', 'LG_DEVICE_ID',
  'POLL_SECRET', 'RECORDER_TIME_ZONE', 'RECORDER_UTC_OFFSET'
];

// A day we haven't seen before counts as "started from 0 Wh" only if the
// previous poll was this recent — otherwise we can't tell when its energy
// was used, so it's stored as a baseline row instead.
const NEW_DAY_MAX_GAP_MS = 15 * 60 * 1000;
const LAST_SLOT_MS = 5 * 60 * 1000;

function readConfig() {
  const env = process.env;
  return {
    missing: REQUIRED_ENV.filter((k) => !env[k]),
    baseUrl: env.LG_BASE_URL,
    apiKey: env.LG_API_KEY,
    clientId: env.LG_CLIENT_ID,
    token: env.LG_PAT_TOKEN,
    country: env.LG_COUNTRY,
    deviceId: env.LG_DEVICE_ID,
    secret: env.POLL_SECRET,
    tz: { timeZone: env.RECORDER_TIME_ZONE, utcOffset: env.RECORDER_UTC_OFFSET }
  };
}

// ---------- date helpers ----------
// tz = { timeZone: IANA name e.g. 'Asia/Manila', utcOffset: e.g. '+08:00' }.
// The fixed offset is used to build day boundaries; only valid for zones
// without daylight saving time.

/** 'YYYY-MM-DD' for the given instant in the configured time zone. */
export function localDate(date, tz) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const dayStart = (isoDate, tz) => new Date(`${isoDate}T00:00:00.000${tz.utcOffset}`);
const dayEnd = (isoDate, tz) => new Date(`${isoDate}T23:59:59.999${tz.utcOffset}`);

// ---------- pure poll logic (unit-testable, no I/O) ----------

/**
 * Decide what to store for one poll.
 *
 * @param {object|null} state   previous ac_poll_state row: { last_poll_at, last_totals }
 * @param {Array<{usedDate:string,totalWh:number}>} totals  LG DAILY totals (yesterday + today)
 * @param {Date} now
 * @param {{timeZone:string, utcOffset:string}} tz
 * @returns {{ rows: object[], newTotals: object, notes: string[] }}
 */
export function computePollUpdate(state, totals, now, tz) {
  const rows = [];
  const notes = [];
  const lastPollAt = state?.last_poll_at ? new Date(state.last_poll_at) : null;
  const lastTotals = state?.last_totals || {};
  const today = localDate(now, tz);
  const newTotals = {};

  for (const { usedDate, totalWh } of totals) {
    newTotals[usedDate] = totalWh;
    const prev = lastTotals[usedDate];

    if (prev !== undefined) {
      if (totalWh > prev) {
        rows.push(makeRow(usedDate, totalWh, totalWh - prev, lastPollAt, now, false, tz));
      } else if (totalWh < prev) {
        notes.push(`LG total for ${usedDate} went down ${prev} -> ${totalWh} Wh; no row stored`);
      }
      continue;
    }

    // First time we see this date.
    if (totalWh <= 0) continue;
    const continuousNewDay =
      usedDate === today &&
      lastPollAt &&
      now - lastPollAt <= NEW_DAY_MAX_GAP_MS &&
      localDate(lastPollAt, tz) !== today;

    if (continuousNewDay) {
      // Day rolled over between two close polls: today's total started at 0.
      rows.push(makeRow(usedDate, totalWh, totalWh, lastPollAt, now, false, tz));
    } else {
      // First run ever or after a long outage: amount known, timing not.
      rows.push(makeRow(usedDate, totalWh, totalWh, dayStart(usedDate, tz), now, true, tz));
      notes.push(`Baseline for ${usedDate}: ${totalWh} Wh with unknown timing`);
    }
  }

  return { rows, newTotals, notes };
}

function makeRow(usedDate, totalWh, deltaWh, windowStart, windowEnd, isBaseline, tz) {
  let start = windowStart;
  let end = windowEnd;
  // Energy for a past day published after midnight belongs to that day's
  // last slot — clamp the window into the day it was used.
  const endOfDay = dayEnd(usedDate, tz);
  if (end > endOfDay) {
    end = endOfDay;
    if (start >= end) start = new Date(end.getTime() - LAST_SLOT_MS);
  }
  const startOfDay = dayStart(usedDate, tz);
  if (start < startOfDay) start = startOfDay;

  return {
    used_date: usedDate,
    total_wh: totalWh,
    delta_wh: deltaWh,
    window_start: start.toISOString(),
    window_end: end.toISOString(),
    is_baseline: isBaseline
  };
}

// ---------- LG API ----------

function lgMessageId() {
  // 22-char url-safe base64 of a UUIDv4, as LG's docs specify.
  return Buffer.from(crypto.randomUUID().replace(/-/g, ''), 'hex').toString('base64url');
}

async function fetchLgDailyTotals(cfg, startDate, endDate) {
  const url = new URL(`${cfg.baseUrl}/devices/energy/${cfg.deviceId}/usage`);
  url.searchParams.set('period', 'DAILY');
  url.searchParams.set('startDate', startDate.replace(/-/g, ''));
  url.searchParams.set('endDate', endDate.replace(/-/g, ''));

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'x-message-id': lgMessageId(),
      'x-country': cfg.country,
      'x-client-id': cfg.clientId,
      'x-api-key': cfg.apiKey
    },
    signal: AbortSignal.timeout(15000)
  });
  const body = await res.json().catch(() => null);
  const list = body?.response?.result?.dataList;
  if (!res.ok || !Array.isArray(list)) {
    const err = body?.error ? `${body.error.code} ${body.error.message}` : `HTTP ${res.status}`;
    throw new Error(`LG energy request failed: ${err}`);
  }
  return list.map((item) => {
    const d = String(item.usedDate);
    return { usedDate: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, totalWh: Number(item.energyUsage) || 0 };
  });
}

// ---------- Express wiring ----------

function secretMatches(given, expected) {
  if (typeof given !== 'string' || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Registers:
 *   GET /api/lg-energy/poll?key=POLL_SECRET                       — take one reading
 *   GET /api/lg-energy/readings?key=POLL_SECRET&date=YYYY-MM-DD   — stored rows for a day
 */
export function registerLgEnergyRoutes(app, supabase) {
  const missing = readConfig().missing;
  if (missing.length) {
    console.warn(`[lg-energy] recorder disabled until these env vars are set: ${missing.join(', ')}`);
  }

  let polling = null; // in-process lock so overlapping pings can't double-insert

  app.get('/api/lg-energy/poll', async (req, res) => {
    const cfg = readConfig();
    if (!cfg.secret || !secretMatches(req.query.key, cfg.secret)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (cfg.missing.length) {
      return res.status(500).json({ ok: false, error: `Missing env vars: ${cfg.missing.join(', ')}` });
    }
    if (polling) {
      return res.status(200).json({ ok: true, skipped: 'poll already in progress' });
    }

    polling = (async () => {
      const now = new Date();
      const today = localDate(now, cfg.tz);
      const yesterday = addDays(today, -1);

      const totals = await fetchLgDailyTotals(cfg, yesterday, today);

      const { data: state, error: stateErr } = await supabase
        .from('ac_poll_state').select('last_poll_at,last_totals')
        .eq('device_id', cfg.deviceId).maybeSingle();
      if (stateErr) throw new Error(`Supabase read failed: ${stateErr.message}`);

      const { rows, newTotals, notes } = computePollUpdate(state, totals, now, cfg.tz);

      if (rows.length) {
        const { error } = await supabase.from('ac_energy_readings')
          .insert(rows.map((r) => ({ device_id: cfg.deviceId, ...r })));
        if (error) throw new Error(`Supabase insert failed: ${error.message}`);
      }

      const { error: upsertErr } = await supabase.from('ac_poll_state').upsert({
        device_id: cfg.deviceId,
        last_poll_at: now.toISOString(),
        last_totals: newTotals
      });
      if (upsertErr) throw new Error(`Supabase state update failed: ${upsertErr.message}`);

      notes.forEach((n) => console.log(`[lg-energy] ${n}`));
      return { ok: true, polledAt: now.toISOString(), totals: newTotals, rowsInserted: rows.length, rows, notes };
    })();

    try {
      res.json(await polling);
    } catch (err) {
      console.error('[lg-energy] poll failed:', err.message);
      res.status(502).json({ ok: false, error: err.message });
    } finally {
      polling = null;
    }
  });

  app.get('/api/lg-energy/readings', async (req, res) => {
    const cfg = readConfig();
    if (!cfg.secret || !secretMatches(req.query.key, cfg.secret)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (cfg.missing.length) {
      return res.status(500).json({ ok: false, error: `Missing env vars: ${cfg.missing.join(', ')}` });
    }
    const date = String(req.query.date || localDate(new Date(), cfg.tz));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
    }
    const { data, error } = await supabase.from('ac_energy_readings')
      .select('used_date,total_wh,delta_wh,window_start,window_end,is_baseline')
      .eq('device_id', cfg.deviceId).eq('used_date', date)
      .order('window_end', { ascending: true });
    if (error) return res.status(502).json({ ok: false, error: error.message });
    const totalWh = data.reduce((s, r) => s + r.delta_wh, 0);
    res.json({ ok: true, date, rows: data.length, totalWh, readings: data });
  });
}
