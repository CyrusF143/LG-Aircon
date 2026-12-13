// Hourly AC energy — main source is LG's private v2 API, called live.
// Every successful LG answer is also saved to Supabase (ac_hourly_energy /
// ac_hourly_days). Only when LG can't be used do we read the saved copy, and
// for hours the copy doesn't have, the 5-minute recorder rows
// (ac_energy_readings) added up per hour. Each hour says where it came from.
// The two stores are never added together.
//
// LG is NOT polled on a timer: it is called when a day is opened, and by the
// "Sync missing data" button (which also backfills everything LG still has).

import { localDate } from './lgEnergyRecorder.js';
import * as defaultLg from './lgThinqV2.js';
import { LgError } from './lgThinqV2.js';
import { AccountError, createLgAccount } from './lgAccount.js';
import { requireFirebaseUser } from './firebaseAuth.js';

const HOUR_MS = 60 * 60 * 1000;
const FINAL_AFTER_MS = 2 * HOUR_MS;           // a day is final when fetched >= 2 h after it ended
const BACKFILL_YEARS = 3;                     // safety cap; LG reportedly keeps ~2 years
const DAY_WINDOW = 31;                        // days per daily-totals request
const SYNC_TIME_BUDGET_MS = 40 * 1000;        // stay well under proxy/request timeouts
const SYNC_MAX_HOURLY_CALLS = 40;
const SYNC_CALL_GAP_MS = 1000;                // be gentle with LG

// ---------- date helpers (tz = { timeZone, utcOffset }) ----------

export function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const hourStart = (isoDate, hour, tz) =>
  new Date(`${isoDate}T${String(hour).padStart(2, '0')}:00:00.000${tz.utcOffset}`);

const dayEnd = (isoDate, tz) => hourStart(addDays(isoDate, 1), 0, tz);

export const isFinalDay = (isoDate, fetchedAt, tz) =>
  fetchedAt.getTime() >= dayEnd(isoDate, tz).getTime() + FINAL_AFTER_MS;

const isIsoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));

// ---------- pure data shaping (unit-tested) ----------

/** LG numbers: "NO_DATA", "", negatives -> 0. */
export function lgNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/**
 * LG hourly rows -> exactly 24 hours for `isoDate`.
 * The AC uses LG's "new graph packet protocol": energy is periodicEnergyData
 * (energyData stays "0"), as the app's own AC module reads it.
 */
export function parseLgHourly(rows, isoDate) {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, energyWh: 0, operationSec: 0 }));
  for (const r of rows || []) {
    const [d, t] = String(r.usedDate || '').split(' ');
    if (d !== isoDate || !t) continue;
    const hour = parseInt(t.slice(0, 2), 10);
    if (!(hour >= 0 && hour < 24)) continue;
    hours[hour] = {
      hour,
      energyWh: lgNumber(r.periodicEnergyData ?? r.energyData),
      operationSec: lgNumber(r.periodicTimeData ?? r.operationTime)
    };
  }
  return hours;
}

/** LG daily rows -> Map(date -> Wh). */
export function parseLgDaily(rows) {
  const out = new Map();
  for (const r of rows || []) {
    const d = String(r.usedDate || '').slice(0, 10);
    if (isIsoDate(d)) out.set(d, lgNumber(r.periodicEnergyData ?? r.energyData));
  }
  return out;
}

/**
 * Recorder 5-minute rows -> Wh per hour of `isoDate`. A window crossing an
 * hour boundary is split by time. Baseline rows have no known timing, so they
 * are reported separately as untimedWh instead of being put in an hour.
 */
export function recorderToHours(rows, isoDate, tz) {
  const wh = new Array(24).fill(0);
  let untimedWh = 0;
  for (const r of rows || []) {
    if (r.is_baseline) { untimedWh += r.delta_wh; continue; }
    const start = new Date(r.window_start).getTime();
    const end = new Date(r.window_end).getTime();
    if (!(end > start)) {
      const h = hourIndexOf(end, isoDate, tz);
      if (h !== null) wh[h] += r.delta_wh; else untimedWh += r.delta_wh;
      continue;
    }
    for (let h = 0; h < 24; h++) {
      const hs = hourStart(isoDate, h, tz).getTime();
      const overlap = Math.min(end, hs + HOUR_MS) - Math.max(start, hs);
      if (overlap > 0) wh[h] += r.delta_wh * (overlap / (end - start));
    }
  }
  return { wh: wh.map((v) => Math.round(v * 10) / 10), untimedWh };
}

function hourIndexOf(ms, isoDate, tz) {
  const h = Math.floor((ms - hourStart(isoDate, 0, tz).getTime()) / HOUR_MS);
  return h >= 0 && h < 24 ? h : null;
}

/**
 * Fallback view when LG can't be used (option "a"):
 * - Saved LG hours are used for hours that were complete when saved
 *   (all hours if the saved day is final).
 * - Remaining hours come from the recorder when it has energy in that hour,
 *   or when it was running for the whole hour (it only stores rows when the
 *   AC used energy, so "running but no rows" means 0 Wh).
 * - Hours neither store covers are null with source "none".
 * @param {{from: number, to: number}|null} recorderCoverage  ms range the recorder was polling
 */
export function mergeFallback({ isoDate, tz, saved, savedDay, recorder, recorderCoverage }) {
  const savedByHour = new Map((saved || []).map((r) => [r.hour, r]));
  const fetchedAt = savedDay ? new Date(savedDay.fetched_at).getTime() : 0;
  return Array.from({ length: 24 }, (_, hour) => {
    const start = hourStart(isoDate, hour, tz);
    const s = savedByHour.get(hour);
    const savedComplete = s && (savedDay?.is_final || start.getTime() + HOUR_MS <= fetchedAt);
    if (savedComplete) {
      return { hour, start: start.toISOString(), energyWh: s.energy_wh, operationSec: s.operation_sec, source: 'supabase' };
    }
    const watched = recorderCoverage &&
      start.getTime() >= recorderCoverage.from && start.getTime() + HOUR_MS <= recorderCoverage.to;
    if (recorder.wh[hour] > 0 || watched) {
      return { hour, start: start.toISOString(), energyWh: recorder.wh[hour], operationSec: null, source: 'recorder' };
    }
    return { hour, start: start.toISOString(), energyWh: null, operationSec: null, source: 'none' };
  });
}

const sumWh = (hours) => Math.round(hours.reduce((s, h) => s + (h.energyWh || 0), 0) * 10) / 10;

// ---------- service ----------

function readTz() {
  const { RECORDER_TIME_ZONE: timeZone, RECORDER_UTC_OFFSET: utcOffset } = process.env;
  if (!timeZone || !utcOffset) throw new Error('Missing env vars: RECORDER_TIME_ZONE / RECORDER_UTC_OFFSET');
  return { timeZone, utcOffset };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createAcHourlyEnergy({ supabase, account, lg = defaultLg, now = () => new Date(), sleepFn = sleep }) {
  async function saveDay(deviceId, isoDate, hours, tz) {
    const fetchedAt = now();
    const rows = hours.map((h) => ({
      device_id: deviceId, used_date: isoDate, hour: h.hour,
      hour_start: hourStart(isoDate, h.hour, tz).toISOString(),
      energy_wh: h.energyWh, operation_sec: h.operationSec, fetched_at: fetchedAt.toISOString()
    }));
    const { error } = await supabase.from('ac_hourly_energy').upsert(rows);
    if (error) throw new Error(`Supabase save failed: ${error.message}`);
    const { error: dayErr } = await supabase.from('ac_hourly_days').upsert({
      device_id: deviceId, used_date: isoDate, total_wh: hours.reduce((s, h) => s + h.energyWh, 0),
      is_final: isFinalDay(isoDate, fetchedAt, tz), fetched_at: fetchedAt.toISOString()
    });
    if (dayErr) throw new Error(`Supabase save failed: ${dayErr.message}`);
  }

  async function fallbackDay(deviceId, isoDate, tz) {
    let saved = [];
    let savedDay = null;
    if (deviceId) {
      const [h, d] = await Promise.all([
        supabase.from('ac_hourly_energy').select('hour,energy_wh,operation_sec')
          .eq('device_id', deviceId).eq('used_date', isoDate),
        supabase.from('ac_hourly_days').select('is_final,fetched_at')
          .eq('device_id', deviceId).eq('used_date', isoDate).maybeSingle()
      ]);
      if (h.error) throw new Error(`Supabase read failed: ${h.error.message}`);
      if (d.error) throw new Error(`Supabase read failed: ${d.error.message}`);
      saved = h.data || [];
      savedDay = d.data;
    }
    let recRows = [];
    let recorderCoverage = null;
    const recDevice = process.env.LG_DEVICE_ID;
    if (recDevice) {
      const [rows, state] = await Promise.all([
        supabase.from('ac_energy_readings').select('delta_wh,window_start,window_end,is_baseline')
          .eq('device_id', recDevice).eq('used_date', isoDate),
        supabase.from('ac_poll_state').select('last_poll_at').eq('device_id', recDevice).maybeSingle()
      ]);
      for (const r of [rows, state]) if (r.error) throw new Error(`Supabase read failed: ${r.error.message}`);
      recRows = rows.data || [];
      // When the recorder started watching isn't stored anywhere (its first
      // row is a baseline with clamped times), so it's a setting. Without it,
      // hours with no recorder rows stay "none" rather than claiming 0 Wh.
      const startedAt = Date.parse(process.env.RECORDER_STARTED_AT || '');
      if (Number.isFinite(startedAt) && state.data?.last_poll_at) {
        recorderCoverage = { from: startedAt, to: new Date(state.data.last_poll_at).getTime() };
      }
    }
    const recorder = recorderToHours(recRows, isoDate, tz);
    const hours = mergeFallback({ isoDate, tz, saved, savedDay, recorder, recorderCoverage });
    // Untimed recorder energy (its baseline) predates its first poll; saved LG
    // hours already include it, so report it only when none are used.
    const usesSaved = hours.some((h) => h.source === 'supabase');
    return { hours, untimedWh: usesSaved ? 0 : recorder.untimedWh };
  }

  return {
    /** LG first; on any failure, saved copy + recorder. */
    async getDay(uid, isoDate) {
      const tz = readTz();
      let lgProblem;
      try {
        const result = await account.withSession(uid, async (session, row) => {
          const raw = await lg.getEnergyHistory(session, row.device_id, 'hour', isoDate, isoDate);
          return { deviceId: row.device_id, hours: parseLgHourly(raw, isoDate) };
        });
        let saveError = null;
        try { await saveDay(result.deviceId, isoDate, result.hours, tz); } catch (e) { saveError = e.message; }
        const hours = result.hours.map((h) => ({
          ...h, start: hourStart(isoDate, h.hour, tz).toISOString(), source: 'lg'
        }));
        return { ok: true, date: isoDate, source: 'lg', lg: { ok: true }, saveError, totalWh: sumWh(hours), untimedWh: 0, hours };
      } catch (err) {
        if (!(err instanceof LgError) && !(err instanceof AccountError)) throw err;
        lgProblem = { ok: false, kind: err.kind, error: err.message, cooldownUntil: err.cooldownUntil };
      }
      // With no account connected (or disconnected), still show the saved copy:
      // use the device that has saved days.
      let deviceId = await account.deviceFor(uid);
      if (!deviceId) {
        const { data, error } = await supabase.from('ac_hourly_days').select('device_id')
          .order('fetched_at', { ascending: false }).limit(1).maybeSingle();
        if (error) throw new Error(`Supabase read failed: ${error.message}`);
        deviceId = data?.device_id || null;
      }
      const { hours, untimedWh } = await fallbackDay(deviceId, isoDate, tz);
      return { ok: true, date: isoDate, source: 'fallback', lg: lgProblem, totalWh: sumWh(hours), untimedWh, hours };
    },

    /**
     * AC hours for several days (billing). Final days saved in Supabase are
     * read in one query; only the others go through getDay (LG live, then
     * fallback), one at a time. Returns [{ date, source, hours, untimedWh }].
     */
    async getRangeForBilling(uid, dates, { savedOnly = false } = {}) {
      let deviceId = await account.deviceFor(uid);
      if (!deviceId) {
        const { data, error } = await supabase.from('ac_hourly_days').select('device_id')
          .order('fetched_at', { ascending: false }).limit(1).maybeSingle();
        if (error) throw new Error(`Supabase read failed: ${error.message}`);
        deviceId = data?.device_id || null;
      }
      const saved = new Map(); // date -> 24 hours
      if (deviceId && dates.length) {
        const { data: days, error } = await supabase.from('ac_hourly_days').select('used_date,is_final')
          .eq('device_id', deviceId).in('used_date', dates);
        if (error) throw new Error(`Supabase read failed: ${error.message}`);
        const finalDates = (days || []).filter((d) => d.is_final).map((d) => String(d.used_date).slice(0, 10));
        if (finalDates.length) {
          const { data: rows, error: hErr } = await supabase.from('ac_hourly_energy').select('used_date,hour,energy_wh,operation_sec')
            .eq('device_id', deviceId).in('used_date', finalDates).limit(finalDates.length * 24 + 24);
          if (hErr) throw new Error(`Supabase read failed: ${hErr.message}`);
          for (const d of finalDates) saved.set(d, Array.from({ length: 24 }, (_, hour) => ({ hour, energyWh: 0, operationSec: 0, source: 'supabase' })));
          for (const r of rows || []) {
            const hours = saved.get(String(r.used_date).slice(0, 10));
            if (hours && r.hour >= 0 && r.hour < 24) hours[r.hour] = { hour: r.hour, energyWh: r.energy_wh, operationSec: r.operation_sec, source: 'supabase' };
          }
        }
      }
      const out = [];
      let live = 0;
      for (const date of dates) {
        if (saved.has(date)) {
          out.push({ date, source: 'supabase', hours: saved.get(date), untimedWh: 0 });
          continue;
        }
        if (savedOnly) {
          out.push({ date, source: 'none', hours: null, untimedWh: 0 });
          continue;
        }
        if (live++) await sleepFn(300); // be gentle with LG
        const r = await this.getDay(uid, date);
        out.push({ date, source: r.source, hours: r.hours, untimedWh: r.untimedWh || 0 });
      }
      return out;
    },

    /**
     * One chunk of "Sync missing data": newest missing day first, back to what
     * LG still keeps. Days with no AC use are saved from the daily totals
     * (no hourly call). Call repeatedly until done.
     */
    async syncMissing(uid) {
      const tz = readTz();
      const started = now().getTime();
      return account.withSession(uid, async (session, row) => {
        const deviceId = row.device_id;
        const today = localDate(now(), tz);
        // LG answers zeros (not "no data") for any date, so find where the AC's
        // history really starts from the monthly totals (one call), and sync
        // from the first month with usage.
        const months = await lg.getEnergyHistory(session, deviceId, 'month', addDays(today, -365 * BACKFILL_YEARS), today);
        const firstUsedMonth = months
          .filter((m) => lgNumber(m.periodicEnergyData ?? m.energyData) > 0)
          .map((m) => String(m.usedDate).slice(0, 7))
          .sort()[0];
        const oldest = firstUsedMonth ? `${firstUsedMonth}-01` : today;

        const { data: finals, error } = await supabase.from('ac_hourly_days')
          .select('used_date').eq('device_id', deviceId).eq('is_final', true).gte('used_date', oldest);
        if (error) throw new Error(`Supabase read failed: ${error.message}`);
        const done = new Set((finals || []).map((r) => r.used_date));

        let savedDays = 0;
        let hourlyCalls = 0;
        let reachedEnd = false;
        let cursor = today;
        const outOfBudget = () => now().getTime() - started > SYNC_TIME_BUDGET_MS || hourlyCalls >= SYNC_MAX_HOURLY_CALLS;

        while (cursor >= oldest && !outOfBudget()) {
          while (cursor >= oldest && done.has(cursor)) cursor = addDays(cursor, -1);
          if (cursor < oldest) break;
          const windowStart = addDays(cursor, -(DAY_WINDOW - 1)) < oldest ? oldest : addDays(cursor, -(DAY_WINDOW - 1));
          const daily = parseLgDaily(await lg.getEnergyHistory(session, deviceId, 'day', windowStart, cursor));
          if (daily.size === 0) { reachedEnd = true; break; }  // LG has nothing this far back

          for (let d = cursor; d >= windowStart && !outOfBudget(); d = addDays(d, -1)) {
            if (done.has(d)) continue;
            const total = daily.get(d) || 0;
            const finished = isFinalDay(d, now(), tz);
            let hours;
            if (total === 0 && finished) {
              hours = parseLgHourly([], d); // AC off all day: 24 zero hours, no hourly call
            } else {
              if (hourlyCalls > 0) await sleepFn(SYNC_CALL_GAP_MS);
              hours = parseLgHourly(await lg.getEnergyHistory(session, deviceId, 'hour', d, d), d);
              hourlyCalls++;
            }
            await saveDay(deviceId, d, hours, tz);
            if (finished) done.add(d);
            savedDays++;
            cursor = addDays(d, -1);
          }
        }

        let remainingDays = 0;
        if (!reachedEnd) for (let d = cursor; d >= oldest; d = addDays(d, -1)) if (!done.has(d)) remainingDays++;
        return {
          ok: true, done: reachedEnd || remainingDays === 0, savedDays, hourlyCalls, remainingDays,
          historyStarts: oldest, totalDays: Math.round((Date.parse(today) - Date.parse(oldest)) / 864e5) + 1
        };
      });
    }
  };
}

// ---------- routes ----------

function sendError(res, err) {
  if (err instanceof AccountError) {
    const status = { NOT_CONNECTED: 409, NOT_OWNER: 403, NEEDS_RECONNECT: 409, COOLDOWN: 503, LOGIN_RATE_LIMITED: 503 }[err.kind] || 400;
    return res.status(status).json({ ok: false, kind: err.kind, error: err.message, cooldownUntil: err.cooldownUntil });
  }
  if (err instanceof LgError) {
    const status = err.kind === 'CREDENTIALS' ? 400 : 502;
    return res.status(status).json({ ok: false, kind: err.kind, error: err.message });
  }
  console.error('[ac-hourly]', err.message);
  return res.status(500).json({ ok: false, error: err.message });
}

/**
 * Registers (all need a Firebase ID token: Authorization: Bearer <token>):
 *   GET  /api/lg-account/status
 *   POST /api/lg-account/connect      { email, password }
 *   POST /api/lg-account/disconnect
 *   POST /api/lg-account/retry
 *   GET  /api/ac-energy/hourly?date=YYYY-MM-DD
 *   POST /api/ac-energy/sync-missing  (one chunk; repeat until done)
 */
export function registerAcHourlyRoutes(app, supabase) {
  const missing = ['LG_CREDENTIALS_KEY', 'FIREBASE_PROJECT_ID', 'LG_COUNTRY', 'RECORDER_TIME_ZONE', 'RECORDER_UTC_OFFSET']
    .filter((k) => !process.env[k]);
  if (missing.length) console.warn(`[ac-hourly] disabled until these env vars are set: ${missing.join(', ')}`);

  const account = createLgAccount({ supabase });
  const energy = createAcHourlyEnergy({ supabase, account });
  const auth = requireFirebaseUser();
  const guard = (fn) => async (req, res) => {
    const gaps = missing.filter((k) => !process.env[k]);
    if (gaps.length) return res.status(500).json({ ok: false, error: `Missing env vars: ${gaps.join(', ')}` });
    try { res.json(await fn(req)); } catch (err) { sendError(res, err); }
  };
  let syncing = false;

  app.get('/api/lg-account/status', auth, guard((req) => account.status(req.user.uid)));

  app.post('/api/lg-account/connect', auth, guard(async (req) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !email.includes('@') || typeof password !== 'string' || !password) {
      throw new LgError('CREDENTIALS', 'Enter your LG email and password');
    }
    return account.connect(req.user.uid, email.trim(), password);
  }));

  app.post('/api/lg-account/disconnect', auth, guard((req) => account.disconnect(req.user.uid)));
  app.post('/api/lg-account/retry', auth, guard((req) => account.retry(req.user.uid)));

  app.get('/api/ac-energy/hourly', auth, guard(async (req) => {
    const tz = readTz();
    const date = String(req.query.date || localDate(new Date(), tz));
    if (!isIsoDate(date)) throw new AccountError('BAD_REQUEST', 'date must be YYYY-MM-DD');
    return energy.getDay(req.user.uid, date);
  }));

  app.post('/api/ac-energy/sync-missing', auth, guard(async (req) => {
    if (syncing) return { ok: true, busy: true };
    syncing = true;
    try { return await energy.syncMissing(req.user.uid); } finally { syncing = false; }
  }));

  // Shared with the solar billing routes (server/acSolarBilling.js).
  return { account, energy, readTz };
}
