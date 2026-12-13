// AC billing with solar: how much of the aircon's energy came from the grid
// (what the electric bill charges for) and how much from solar / battery.
//
// The house's grid share changes through the day (night = grid, noon =
// solar), so the split is done hour by hour:
//   gridShare(hour) = grid import ÷ household load in that hour (AECC 5-min curves)
//   AC grid Wh      = Σ AC Wh(hour) × gridShare(hour)
// An hour without enough solar data uses the day's share; a day with no solar
// data at all counts the AC as fully grid (what the bill would assume anyway).
// See docs/ac-solar-billing-plan.md §8.

import { requireFirebaseUser } from './firebaseAuth.js';
import { SLOTS_PER_HOUR, SolarError, createAeccClient, createSolarDays, isSolarConfigured } from './aeccSolar.js';
import { addDays } from './acHourlyEnergy.js';

export const MAX_BILL_DAYS = 32;
export const MAX_MONTHS = 24;
// One monthly request fetches solar days from AECC for at most this long;
// the rest come back as `pending` and the app asks again.
const MONTHLY_BUDGET_MS = 15000;
const MIN_SLOTS_FOR_HOUR = 6; // at least half the hour's 5-min uploads
const SLOT_HOURS = 5 / 60;

const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

/** Household load and grid import (Wh) over a slot range; slots = uploads seen. */
function sumSlots(solar, from, to) {
  let loadWh = 0;
  let gridWh = 0;
  let slots = 0;
  for (let i = from; i < to; i++) {
    const load = solar.load[i];
    if (load === null || load === undefined) continue;
    slots++;
    loadWh += Math.max(0, load) * SLOT_HOURS;
    gridWh += Math.max(0, solar.grid[i] ?? 0) * SLOT_HOURS;
  }
  return { loadWh, gridWh, slots };
}

/**
 * One day: AC hours (24 × { energyWh | null }) + untimed Wh, and that day's
 * solar curves (or null). Pure; unit-tested.
 */
export function splitDay({ date, hours, untimedWh = 0, solar }) {
  const acWh = (hours || []).reduce((s, h) => s + (h.energyWh || 0), 0) + (untimedWh || 0);
  const missingHours = (hours || []).filter((h) => h.energyWh === null || h.energyWh === undefined).length;
  const day = solar ? sumSlots(solar, 0, solar.load.length) : { loadWh: 0, gridWh: 0, slots: 0 };
  const dayShare = day.slots && day.loadWh > 0 ? clamp01(day.gridWh / day.loadWh) : null;

  let gridWh = 0;
  let hoursByDayShare = 0;
  if (dayShare === null) {
    gridWh = acWh; // no solar data: all grid
  } else {
    for (const h of hours || []) {
      const wh = h.energyWh || 0;
      if (!wh) continue;
      const s = sumSlots(solar, h.hour * SLOTS_PER_HOUR, (h.hour + 1) * SLOTS_PER_HOUR);
      if (s.slots >= MIN_SLOTS_FOR_HOUR && s.loadWh > 0) {
        gridWh += wh * clamp01(s.gridWh / s.loadWh);
      } else {
        gridWh += wh * dayShare;
        hoursByDayShare++;
      }
    }
    gridWh += (untimedWh || 0) * dayShare;
  }

  const method = acWh === 0 ? 'no-ac' : dayShare === null ? 'no-solar' : hoursByDayShare || untimedWh ? 'partly-daily' : 'hourly';
  return {
    date,
    acKwh: round(acWh / 1000),
    acGridKwh: round(gridWh / 1000),
    acSolarKwh: round((acWh - gridWh) / 1000),
    method,
    missingHours,
    house: {
      loadKwh: round(day.loadWh / 1000),
      gridKwh: round(day.gridWh / 1000),
      solarKwh: solar?.totals?.solarKwh ?? null,
      hasSolarData: dayShare !== null
    }
  };
}

/**
 * The household's grid share for each hour of one day (for charts):
 * [{ hour, gridShare (0–1) | null, estimated }] — an hour with too few
 * uploads gets the day's share (estimated); no data at all -> null.
 */
export function hourlyShares(solar) {
  const day = solar ? sumSlots(solar, 0, solar.load.length) : { loadWh: 0, gridWh: 0, slots: 0 };
  const dayShare = day.slots && day.loadWh > 0 ? clamp01(day.gridWh / day.loadWh) : null;
  const hours = Array.from({ length: 24 }, (_, hour) => {
    if (dayShare === null) return { hour, gridShare: null, estimated: false };
    const s = sumSlots(solar, hour * SLOTS_PER_HOUR, (hour + 1) * SLOTS_PER_HOUR);
    return s.slots >= MIN_SLOTS_FOR_HOUR && s.loadWh > 0
      ? { hour, gridShare: round(clamp01(s.gridWh / s.loadWh), 4), estimated: false }
      : { hour, gridShare: round(dayShare, 4), estimated: true };
  });
  return {
    hasData: dayShare !== null,
    dayShare: dayShare === null ? null : round(dayShare, 4),
    solarKwh: solar?.totals?.solarKwh ?? null,
    hours
  };
}

/** Totals over the days. Pure. */
export function summarizeBill(days) {
  const sum = (f) => round(days.reduce((s, d) => s + f(d), 0));
  return {
    days: days.length,
    acKwh: sum((d) => d.acKwh),
    acGridKwh: sum((d) => d.acGridKwh),
    acSolarKwh: sum((d) => d.acSolarKwh),
    houseLoadKwh: sum((d) => d.house.loadKwh),
    houseGridKwh: sum((d) => d.house.gridKwh),
    hourlyDays: days.filter((d) => d.method === 'hourly').length,
    estimatedDays: days.filter((d) => d.method === 'partly-daily').length,
    noSolarDays: days.filter((d) => d.method === 'no-solar').length,
    missingSolarDays: days.filter((d) => !d.house.hasSolarData).map((d) => d.date),
    missingAcHours: days.reduce((s, d) => s + d.missingHours, 0)
  };
}

const isIsoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const isIsoMonth = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));

/** 'YYYY-MM' from .. to, inclusive. */
export function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.split('-').map(Number);
  for (let k = `${y}-${String(m).padStart(2, '0')}`; k <= to && out.length <= MAX_MONTHS; ) {
    out.push(k);
    m === 12 ? ((y += 1), (m = 1)) : (m += 1);
    k = `${y}-${String(m).padStart(2, '0')}`;
  }
  return out;
}

/** The month's dates up to (and including) lastDate. */
export function monthDates(month, lastDate) {
  const out = [];
  for (let d = `${month}-01`; d.startsWith(month) && d <= lastDate; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * One month from its days' AC hours (null = not saved) and solar curves
 * (undefined = not fetched yet, null = none). Days with no solar data count
 * as all grid, like the bill. Pure.
 */
export function summarizeMonth(month, ac, solar) {
  const t = { month, acKwh: 0, acGridKwh: 0, acSolarKwh: 0, splitDays: 0, noSolarDays: 0, pendingDays: 0, unsavedDays: 0 };
  ac.forEach((d, i) => {
    if (!d.hours) return void t.unsavedDays++;
    const acWh = d.hours.reduce((s, h) => s + (h.energyWh || 0), 0) + (d.untimedWh || 0);
    if (!acWh) return;
    if (solar[i] === undefined) return void t.pendingDays++;
    const s = splitDay({ date: d.date, hours: d.hours, untimedWh: d.untimedWh, solar: solar[i] });
    t.acKwh += s.acKwh;
    t.acGridKwh += s.acGridKwh;
    t.acSolarKwh += s.acSolarKwh;
    s.method === 'no-solar' ? t.noSolarDays++ : t.splitDays++;
  });
  return { ...t, acKwh: round(t.acKwh), acGridKwh: round(t.acGridKwh), acSolarKwh: round(t.acSolarKwh) };
}

// AECC's month / year statistics: kWh maps keyed by day ("1".."31") or
// month ("1".."12"). Used only to skip days with no solar data at all (e.g.
// before the system was installed): their daily totals can't split the AC by
// time of day, which is what matters (the AC runs mostly at night).
const anyKwh = (obj, key) =>
  ['loadMap', 'solarMap', 'gridBuyMap'].some((m) => Number(obj?.[m]?.[key] || 0) > 0);

/** Does AECC's year answer show any data in this YYYY-MM? */
export const monthHasSolarData = (yearObj, month) => anyKwh(yearObj, String(Number(month.slice(5))));

/** The month's dates (YYYY-MM-DD) that AECC has any data for. */
export function daysWithSolarData(month, monthObj) {
  return new Set(monthDates(month, `${month}-31`).filter((d) => anyKwh(monthObj, String(Number(d.slice(8))))));
}

const todayIn = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz.timeZone }).format(new Date());

export function datesBetween(from, to) {
  const out = [];
  for (let d = from; d <= to && out.length <= MAX_BILL_DAYS; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Registers (Firebase ID token required):
 *   GET /api/solar/status
 *   GET /api/solar/hourly?date=YYYY-MM-DD   (grid share per hour, for charts)
 *   GET /api/billing/ac-solar?from=YYYY-MM-DD&to=YYYY-MM-DD
 *   GET /api/billing/ac-solar-monthly?from=YYYY-MM&to=YYYY-MM   (charts; saved hours only)
 */
export function registerSolarBillingRoutes(app, { supabase, energy, readTz }) {
  if (!isSolarConfigured()) console.warn('[solar] disabled until AECC_EMAIL and AECC_PASSWORD_MD5 are set');
  const client = createAeccClient();
  const solarDays = createSolarDays({ supabase, client });

  // Month / year statistics, kept 10 min (one call per month or year).
  const periodMemo = new Map();
  async function aeccPeriod(key) {
    const m = periodMemo.get(key);
    if (m && Date.now() - m.at < 10 * 60 * 1000) return m.obj;
    const obj = key.length === 4 ? await client.getYear(key) : await client.getMonth(key);
    periodMemo.set(key, { at: Date.now(), obj });
    return obj;
  }
  /** Like solarDays.getDays, but days with no data in AECC's month statistics come back null without a call. */
  async function solarDaysWithData(dates, tz, opts) {
    const byMonth = new Map();
    for (const m of new Set(dates.map((x) => x.slice(0, 7)))) byMonth.set(m, await solarDatesIn(m));
    const want = dates.filter((x) => !byMonth.get(x.slice(0, 7)) || byMonth.get(x.slice(0, 7)).has(x));
    const got = want.length ? await solarDays.getDays(want, tz, opts) : { days: [], fromCache: 0, fetched: 0, pending: 0 };
    const map = new Map(want.map((x, i) => [x, got.days[i]]));
    return { ...got, days: dates.map((x) => (map.has(x) ? map.get(x) : null)), skipped: dates.length - want.length };
  }
  /** Dates of the month with solar data, or null if AECC couldn't say (then every day is fetched). */
  async function solarDatesIn(month) {
    try {
      if (!monthHasSolarData(await aeccPeriod(month.slice(0, 4)), month)) return new Set();
      return daysWithSolarData(month, await aeccPeriod(month));
    } catch (err) {
      console.warn(`[solar] month statistics failed for ${month}: ${err.message}`);
      return null;
    }
  }
  const auth = requireFirebaseUser();

  const fail = (res, err) => {
    if (err instanceof SolarError) {
      const status = err.kind === 'CONFIG' ? 503 : 502;
      return res.status(status).json({ ok: false, kind: `SOLAR_${err.kind}`, error: err.message });
    }
    if (err.status) return res.status(err.status).json({ ok: false, error: err.message });
    console.error('[solar-billing]', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  };

  app.get('/api/solar/status', auth, (req, res) => {
    res.json({ ok: true, configured: isSolarConfigured() });
  });

  app.get('/api/solar/hourly', auth, async (req, res) => {
    try {
      const { date } = req.query;
      if (!isIsoDate(date)) throw Object.assign(new Error('date must be YYYY-MM-DD'), { status: 400 });
      if (!isSolarConfigured()) throw new SolarError('CONFIG', 'Solar is not set up: add AECC_EMAIL and AECC_PASSWORD_MD5 on the server');
      const { days } = await solarDays.getDays([date], readTz());
      res.json({ ok: true, date, ...hourlyShares(days[0]) });
    } catch (err) {
      fail(res, err);
    }
  });

  app.get('/api/billing/ac-solar', auth, async (req, res) => {
    try {
      const { from, to } = req.query;
      if (!isIsoDate(from) || !isIsoDate(to) || from > to) {
        throw Object.assign(new Error('from and to must be YYYY-MM-DD, from <= to'), { status: 400 });
      }
      const dates = datesBetween(from, to);
      if (dates.length > MAX_BILL_DAYS) {
        throw Object.assign(new Error(`Pick at most ${MAX_BILL_DAYS} days`), { status: 400 });
      }
      if (!isSolarConfigured()) throw new SolarError('CONFIG', 'Solar is not set up: add AECC_EMAIL and AECC_PASSWORD_MD5 on the server');
      const tz = readTz();
      // Solar and AC are independent: fetch both at once. Days AECC's month
      // statistics show no data for (e.g. before solar was installed) skip
      // the 5-min call and count as no solar.
      const [solar, ac] = await Promise.all([
        solarDaysWithData(dates, tz),
        energy.getRangeForBilling(req.user.uid, dates)
      ]);
      const days = dates.map((date, i) =>
        splitDay({ date, hours: ac[i].hours, untimedWh: ac[i].untimedWh, solar: solar.days[i] })
      );
      res.json({
        ok: true,
        from,
        to,
        totals: summarizeBill(days),
        days,
        sources: {
          solar: { fromCache: solar.fromCache, fetched: solar.fetched },
          ac: ac.reduce((m, d) => ({ ...m, [d.source]: (m[d.source] || 0) + 1 }), {})
        }
      });
    } catch (err) {
      fail(res, err);
    }
  });

  // Grid vs solar per month, for the Monthly chart. Uses saved AC hours only
  // (no LG calls) and only fetches solar for days the AC ran. The first run
  // can take several requests: `pending` > 0 means "ask again".
  app.get('/api/billing/ac-solar-monthly', auth, async (req, res) => {
    try {
      const { from, to } = req.query;
      if (!isIsoMonth(from) || !isIsoMonth(to) || from > to) {
        throw Object.assign(new Error('from and to must be YYYY-MM, from <= to'), { status: 400 });
      }
      const list = monthsBetween(from, to);
      if (list.length > MAX_MONTHS) throw Object.assign(new Error(`Pick at most ${MAX_MONTHS} months`), { status: 400 });
      if (!isSolarConfigured()) throw new SolarError('CONFIG', 'Solar is not set up: add AECC_EMAIL and AECC_PASSWORD_MD5 on the server');
      const tz = readTz();
      const today = todayIn(tz);
      const deadline = Date.now() + MONTHLY_BUDGET_MS;
      // Saved AC hours and AECC's month statistics for every month at once
      // (Supabase reads, one month per query because of its row cap).
      const inputs = await Promise.all(list.map(async (month) => {
        const dates = monthDates(month, today);
        const [ac, withData] = await Promise.all([
          dates.length ? energy.getRangeForBilling(req.user.uid, dates, { savedOnly: true }) : [],
          dates.length ? solarDatesIn(month) : new Set()
        ]);
        return { month, ac, withData };
      }));
      const months = [];
      // Solar curves newest month first, so recent months fill in first.
      for (const { month, ac, withData } of inputs.reverse()) {
        // Fetch the 5-min curves only for days the AC ran AND the inverter has data.
        const ran = ac
          .filter((d) => d.hours?.some((h) => h.energyWh > 0) || d.untimedWh > 0)
          .map((d) => d.date)
          .filter((d) => !withData || withData.has(d));
        const got = ran.length ? await solarDays.getDays(ran, tz, { deadline }) : { days: [] };
        const byDate = new Map(ran.map((d, i) => [d, got.days[i]]));
        months.push(summarizeMonth(month, ac, ac.map((d) => (byDate.has(d.date) ? byDate.get(d.date) : null))));
      }
      months.reverse();
      res.json({ ok: true, from, to, months, pending: months.reduce((s, m) => s + m.pendingDays, 0) });
    } catch (err) {
      fail(res, err);
    }
  });
}
