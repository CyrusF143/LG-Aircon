// Solar data from AECC Cloud (the Anern inverter's cloud; same API the
// Solar Monitor project uses — see its docs/api-requests.md).
//
// Sign-in comes from env vars (one household, one plant):
//   AECC_EMAIL, AECC_PASSWORD_MD5 (lowercase MD5 hex of the password — what
//   AECC's login takes; the plain password is never needed), optional
//   AECC_BASE_URL, AECC_PLANT_ID, AECC_DEVICE_SN (otherwise discovered).
//
// getEnergyDataDay gives 5-minute curves in W for one day. Finished days are
// cached in Supabase (solar_day_cache) because they never change; the cache
// is optional — without the table, every day is fetched from AECC.

import crypto from 'node:crypto';
import dns from 'node:dns';
import https from 'node:https';

const DEFAULT_BASE_URL = 'https://monitor.ai-ec.cloud:8443';
const REQUEST_TIMEOUT_MS = 15000;
const RESULT_OK = 0;
const RESULT_NOT_LOGGED_IN = 10000;
const TOKEN_FALLBACK_MS = 20 * 60 * 60 * 1000; // AECC tokens last ~24 h
const EMPTY_SETTLE_MS = 3 * 24 * 60 * 60 * 1000; // an empty day this old stays empty
const FINAL_AFTER_MS = 2 * 60 * 60 * 1000;     // a day is final when fetched >= 2 h after it ended
const SLOT_MIN = 5;
export const SLOTS_PER_DAY = (24 * 60) / SLOT_MIN; // 288
export const SLOTS_PER_HOUR = 60 / SLOT_MIN;       // 12

export const DAY_TIMES = Array.from({ length: SLOTS_PER_DAY }, (_, i) => {
  const m = i * SLOT_MIN;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});

export class SolarError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'SolarError';
    this.kind = kind; // CONFIG | AUTH | AECC | NETWORK
  }
}

// ---------- pure shaping (unit-tested) ----------

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A { "HH:mm": W } map -> 288 numbers (null = missed upload / not yet). */
function series(map, sign = 1) {
  const m = map && typeof map === 'object' ? map : {};
  return DAY_TIMES.map((t) => {
    const n = num(m[t]);
    return n === null ? null : n * sign || 0;
  });
}

/**
 * getEnergyDataDay's obj -> the curves billing needs, in W per 5-minute slot:
 *   load  household consumption
 *   grid  + buying from the grid, - exporting (AECC's gridMap is negative while buying)
 *   solar PV output
 *   battery + charging, - discharging (AECC's batMap is negative while charging)
 * plus AECC's own day totals (kWh) for reference.
 */
export function parseSolarDay(obj, date) {
  const o = obj && typeof obj === 'object' ? obj : {};
  return {
    date,
    load: series(o.loadMap),
    grid: series(o.gridMap ?? o.gridBuyMap, -1),
    solar: series(o.solarMap),
    battery: series(o.batMap, -1),
    totals: {
      loadKwh: num(o.loadTotal),
      gridBuyKwh: num(o.gridBuyTotal),
      gridSoldKwh: num(o.gridTotal),
      solarKwh: num(o.solarTotal)
    }
  };
}

export const hasAnyData = (day) => day.load.some((v) => v !== null);

// ---------- HTTPS with server failover ----------
// monitor.ai-ec.cloud resolves to several servers, and one has been seen
// answering with an empty reply. A server that fails at the connection level
// is skipped for a few minutes and the request retried on another address.

const BENCH_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const benched = new Map(); // "host|ip" -> skip until (ms)
const agent = new https.Agent({ keepAlive: true, maxSockets: 6 });

function httpsOnce(url, init) {
  let usedIp = null;
  const promise = new Promise((resolve, reject) => {
    const headers = init.body == null ? init.headers : { ...init.headers, 'Content-Length': Buffer.byteLength(init.body) };
    const req = https.request(url, {
      method: init.method,
      headers,
      agent,
      lookup: (hostname, options, cb) => {
        dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
          if (err || !addrs?.length) return cb(err || new Error(`No address for ${hostname}`), '', 4);
          const now = Date.now();
          const a = addrs.find((x) => (benched.get(`${hostname}|${x.address}`) || 0) <= now) || addrs[0];
          usedIp = a.address;
          if (options.all) return cb(null, [a]);
          cb(null, a.address, a.family);
        });
      }
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(Object.assign(new Error('AECC request timed out'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    if (init.body != null) req.write(init.body);
    req.end();
  });
  return { promise, usedIp: () => usedIp };
}

async function aeccHttp(urlString, init) {
  const url = new URL(urlString);
  let lastErr;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { promise, usedIp } = httpsOnce(url, init);
    try {
      return await promise;
    } catch (err) {
      lastErr = err;
      const ip = usedIp();
      if (ip) benched.set(`${url.hostname}|${ip}`, Date.now() + BENCH_MS);
      console.warn(`[solar] ${url.pathname} attempt ${attempt} failed on ${ip || '?'} (${err.code || err.message})`);
      if (attempt < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new SolarError('NETWORK', `AECC Cloud isn't responding (${lastErr?.code || lastErr?.message || 'no reply'})`);
}

// ---------- AECC client ----------

function readConfig() {
  const email = process.env.AECC_EMAIL;
  const passwordMd5 = (process.env.AECC_PASSWORD_MD5 || '').trim().toLowerCase();
  if (!email || !passwordMd5) throw new SolarError('CONFIG', 'Solar is not set up: add AECC_EMAIL and AECC_PASSWORD_MD5 on the server');
  if (!/^[0-9a-f]{32}$/.test(passwordMd5)) throw new SolarError('CONFIG', 'AECC_PASSWORD_MD5 must be the 32-character MD5 hex of the password');
  return {
    baseUrl: (process.env.AECC_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    email: email.trim(),
    passwordMd5,
    plantId: process.env.AECC_PLANT_ID || null,
    deviceSn: process.env.AECC_DEVICE_SN || null
  };
}

export const isSolarConfigured = () => !!(process.env.AECC_EMAIL && process.env.AECC_PASSWORD_MD5);

const baseHeaders = () => ({ 'Content-Type': 'application/json', 'Accept-Language': 'en-US', projectType: '1' });

async function callJson(url, init) {
  const res = await aeccHttp(url, init);
  try {
    return JSON.parse(res.text);
  } catch {
    throw new SolarError('AECC', `AECC returned HTTP ${res.status} with a non-JSON body`);
  }
}

function tokenExpiry(token) {
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    if (Number.isFinite(claims.exp)) return claims.exp * 1000 - 10 * 60 * 1000; // renew 10 min early
  } catch { /* not a JWT we can read */ }
  return Date.now() + TOKEN_FALLBACK_MS;
}

/** One client per server process: token + site kept in memory. */
// After a refused sign-in, wait before trying again: AECC locks the account
// after several failed sign-ins, and every chart / bill request would
// otherwise retry at once (keeping it locked).
const LOCKED_WAIT_MS = 3 * 60 * 1000;   // "User is locked. Please try again in 1 minute."
const REFUSED_WAIT_MS = 5 * 60 * 1000;  // "password is incorrect": AECC may also say this while the account is locked

export function createAeccClient({ http = callJson, now = () => Date.now() } = {}) {
  let session = null; // { token, expiresAt }
  let site = null;    // { plantId, deviceSn }
  let loggingIn = null;
  let refused = null; // { until, error }: last refused sign-in

  async function login(cfg) {
    if (refused && now() < refused.until) throw refused.error;
    loggingIn ??= (async () => {
      try {
        const env = await http(`${cfg.baseUrl}/user/login`, {
          method: 'POST',
          headers: baseHeaders(),
          body: JSON.stringify({ email: cfg.email, password: cfg.passwordMd5, phoneOs: 1, phoneModel: '1.1', appVersion: 'V1.1' })
        });
        if (env?.result !== RESULT_OK || !env?.obj?.token) {
          const msg = env?.msg || 'unknown error';
          const locked = /lock/i.test(msg);
          const wait = locked ? LOCKED_WAIT_MS : REFUSED_WAIT_MS;
          const error = new SolarError('AUTH', locked
            ? `AECC sign-in failed: ${msg} (the server waits ${wait / 60000} min before trying again)`
            : `AECC sign-in failed: ${msg}. Check AECC_EMAIL / AECC_PASSWORD_MD5 (next try in ${wait / 60000} min)`);
          refused = { until: now() + wait, error };
          console.warn(`[solar] ${error.message}`);
          throw error;
        }
        refused = null;
        session = { token: env.obj.token, expiresAt: tokenExpiry(env.obj.token) };
        return session.token;
      } finally {
        loggingIn = null;
      }
    })();
    return loggingIn;
  }

  async function token(cfg) {
    if (session && now() < session.expiresAt) return session.token;
    return login(cfg);
  }

  async function request(cfg, method, path, query, body, retried = false) {
    const url = new URL(`${cfg.baseUrl}${path}`);
    for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, String(v));
    const env = await http(url.toString(), {
      method,
      headers: { ...baseHeaders(), token: await token(cfg) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (env?.result === RESULT_NOT_LOGGED_IN && !retried) {
      session = null; // expired early: sign in again once
      return request(cfg, method, path, query, body, true);
    }
    if (env?.result !== RESULT_OK) throw new SolarError('AECC', `AECC ${path} failed: ${env?.msg || 'unknown error'}`);
    return env.obj;
  }

  async function getSite(cfg) {
    if (site) return site;
    let plantId = cfg.plantId;
    if (!plantId) {
      const plants = await request(cfg, 'GET', '/plant/getPlantVos');
      const plant = Array.isArray(plants) ? plants.find((p) => p?.id ?? p?.plantId) : null;
      plantId = plant ? String(plant.id ?? plant.plantId) : null;
      if (!plantId) throw new SolarError('AECC', 'No plant found on this AECC account');
    }
    let deviceSn = cfg.deviceSn;
    if (!deviceSn) {
      const page = await request(cfg, 'POST', '/device/getDevicePage', undefined, {
        pageNow: 1, pageSize: 50, map: { plantId: Number(plantId), type: 1 }
      });
      deviceSn = (Array.isArray(page?.dataList) ? page.dataList : []).map((d) => d?.deviceSn).find(Boolean) || null;
      if (!deviceSn) throw new SolarError('AECC', 'No inverter found on this AECC plant');
    }
    site = { plantId: String(plantId), deviceSn: String(deviceSn) };
    return site;
  }

  return {
    async site() {
      return getSite(readConfig());
    },
    /** Raw getEnergyDataDay obj for YYYY-MM-DD. */
    async getDay(date) {
      const cfg = readConfig();
      const s = await getSite(cfg);
      return request(cfg, 'POST', '/energy/getEnergyDataDay', { plantId: s.plantId, time: date, deviceSn: s.deviceSn });
    },
    /** Raw getEnergyDataMonth obj for YYYY-MM (daily kWh). */
    async getMonth(month) {
      const cfg = readConfig();
      const s = await getSite(cfg);
      return request(cfg, 'POST', '/energy/getEnergyDataMonth', { plantId: s.plantId, time: month, deviceSn: s.deviceSn });
    },
    /** Raw getEnergyDataYear obj for YYYY (monthly kWh). */
    async getYear(year) {
      const cfg = readConfig();
      const s = await getSite(cfg);
      return request(cfg, 'POST', '/energy/getEnergyDataYear', { plantId: s.plantId, time: year, deviceSn: s.deviceSn });
    }
  };
}

// ---------- cached day service ----------

const CACHE_TABLE = 'solar_day_cache';
const isMissingTable = (error) => error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message || ''));

/**
 * @param tz { utcOffset } used to decide when a day has ended
 */
export function createSolarDays({ supabase, client = createAeccClient(), now = () => new Date() }) {
  let cacheUsable = true;
  // date -> { at, day }: today's days for 5 min; finished days for good (so
  // repeat requests are fast even without the Supabase cache table).
  const memo = new Map();
  const MEMO_MAX = 800;
  const MEMO_MS = 5 * 60 * 1000;

  const dayEnded = (date, tz, at) =>
    at.getTime() >= new Date(`${date}T00:00:00.000${tz.utcOffset}`).getTime() + 24 * 3600 * 1000 + FINAL_AFTER_MS;

  async function readCache(plantId, dates) {
    if (!cacheUsable || !supabase || !dates.length) return new Map();
    const { data, error } = await supabase.from(CACHE_TABLE).select('date,payload')
      .eq('plant_id', plantId).eq('is_final', true).in('date', dates);
    if (error) {
      if (isMissingTable(error)) {
        cacheUsable = false;
        console.warn(`[solar] ${CACHE_TABLE} table missing — run server/sql/solar_day_cache.sql to cache past days`);
      } else {
        console.warn(`[solar] cache read failed: ${error.message}`);
      }
      return new Map();
    }
    return new Map((data || []).map((r) => [String(r.date).slice(0, 10), r.payload]));
  }

  async function writeCache(plantId, day, isFinal) {
    if (!cacheUsable || !supabase) return;
    const { error } = await supabase.from(CACHE_TABLE).upsert({
      plant_id: plantId, date: day.date, payload: day, is_final: isFinal, fetched_at: now().toISOString()
    });
    if (error) {
      if (isMissingTable(error)) cacheUsable = false;
      console.warn(`[solar] cache write failed: ${error.message}`);
    }
  }

  async function fetchDay(plantId, date, tz) {
    const m = memo.get(date);
    if (m && Date.now() - m.at < MEMO_MS) return m.day;
    const day = parseSolarDay(await client.getDay(date), date);
    // Settled = won't change any more: a finished day with data, or one that
    // is still empty 3 days later (before solar was installed, inverter off).
    const settled = dayEnded(date, tz, now()) &&
      (hasAnyData(day) || dayEnded(date, tz, new Date(now().getTime() - EMPTY_SETTLE_MS)));
    if (settled) await writeCache(plantId, day, true);
    memo.set(date, { at: settled ? Infinity : Date.now(), day });
    if (memo.size > MEMO_MAX) memo.delete(memo.keys().next().value);
    return day;
  }

  return {
    /**
     * Solar curves for each date (cache first, then AECC, 4 at a time).
     * With a deadline (ms epoch), stops starting new fetches after it: those
     * days come back undefined and are counted in `pending`.
     */
    async getDays(dates, tz, { deadline = null } = {}) {
      const { plantId } = await client.site();
      const cached = await readCache(plantId, dates);
      const out = new Map();
      const todo = [];
      for (const d of dates) (cached.has(d) ? out.set(d, cached.get(d)) : todo.push(d));
      let i = 0;
      const worker = async () => {
        while (i < todo.length) {
          if (deadline && Date.now() > deadline) return;
          const d = todo[i++];
          out.set(d, await fetchDay(plantId, d, tz));
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, todo.length) }, worker));
      const days = dates.map((d) => out.get(d));
      const pending = days.filter((d) => d === undefined).length;
      return { days, fromCache: cached.size, fetched: todo.length - pending, pending };
    }
  };
}

/** md5 helper for the setup instructions / tests. */
export const md5Hex = (s) => crypto.createHash('md5').update(s).digest('hex');
