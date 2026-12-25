import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY_TIMES, createAeccClient, parseSolarDay } from '../aeccSolar.js';
import { datesBetween, daysWithSolarData, monthDates, monthHasSolarData, monthsBetween, splitDay, summarizeBill, summarizeMonth } from '../acSolarBilling.js';

// A day where the house draws 400 W all day; the grid supplies it all at
// night (00-06, 18-24) and none of it during the day (solar covers it).
function solarDay({ nightGridW = 400, dayGridW = 0, missingFrom = 288 } = {}) {
  const map = (f) => Object.fromEntries(DAY_TIMES.map((t, i) => [t, i >= missingFrom ? null : f(i / 12)]));
  const isNight = (h) => h < 6 || h >= 18;
  return parseSolarDay({
    loadMap: map(() => 400),
    // AECC: negative = buying from the grid
    gridMap: map((h) => -(isNight(h) ? nightGridW : dayGridW)),
    solarMap: map((h) => (isNight(h) ? 0 : 450)),
    batMap: map(() => 0),
    loadTotal: '9.60', gridBuyTotal: '4.80', gridTotal: '0.00', solarTotal: '5.40'
  }, '2026-12-01');
}
const hours = (byHour) => Array.from({ length: 24 }, (_, hour) => ({ hour, energyWh: byHour[hour] ?? 0 }));

test('parseSolarDay: 288 slots, grid buying positive, battery charging positive', () => {
  const d = parseSolarDay({ gridMap: { '00:00': -200, '12:00': 50 }, batMap: { '12:00': -300 }, loadMap: { '00:00': 200 } }, '2026-12-01');
  assert.equal(d.load.length, 288);
  assert.equal(d.grid[0], 200);
  assert.equal(d.grid[144], -50);
  assert.equal(d.battery[144], 300);
  assert.equal(d.load[1], null);
});

test('night AC use is all grid, noon AC use is all solar', () => {
  const r = splitDay({ date: '2026-12-01', hours: hours({ 1: 500, 12: 300 }), solar: solarDay() });
  assert.equal(r.acKwh, 0.8);
  assert.equal(r.acGridKwh, 0.5);
  assert.equal(r.acSolarKwh, 0.3);
  assert.equal(r.method, 'hourly');
  assert.equal(r.house.loadKwh, 9.6);
  assert.equal(r.house.gridKwh, 4.8);
});

test('partial grid share in an hour is applied proportionally', () => {
  const r = splitDay({ date: '2026-12-01', hours: hours({ 12: 1000 }), solar: solarDay({ dayGridW: 100 }) });
  assert.equal(r.acGridKwh, 0.25); // 100 W of 400 W from grid
  assert.equal(r.acSolarKwh, 0.75);
});

test('no solar data for the day: AC counts as all grid', () => {
  const r = splitDay({ date: '2026-12-01', hours: hours({ 1: 500, 12: 300 }), solar: parseSolarDay({}, '2026-12-01') });
  assert.equal(r.acGridKwh, 0.8);
  assert.equal(r.acSolarKwh, 0);
  assert.equal(r.method, 'no-solar');
  assert.equal(r.house.hasSolarData, false);
});

test('hours with too few uploads use the day share; untimed energy too', () => {
  // Uploads stop at 12:00: the 13:00 hour has none -> day share (4.8 / 4.8 over the seen slots?)
  const solar = solarDay({ missingFrom: 12 * 12 });
  const r = splitDay({ date: '2026-12-01', hours: hours({ 13: 1000 }), untimedWh: 200, solar });
  // Seen slots: 00-12, grid all night 00-06 (2.4 kWh) of load 4.8 kWh -> share 0.5
  assert.equal(r.acGridKwh, 0.6);
  assert.equal(r.method, 'partly-daily');
});

test('missing AC hours are counted, not guessed', () => {
  const h = hours({ 1: 100 });
  h[5].energyWh = null;
  const r = splitDay({ date: '2026-12-01', hours: h, solar: solarDay() });
  assert.equal(r.missingHours, 1);
  assert.equal(r.acKwh, 0.1);
});

test('summarizeBill adds the days up', () => {
  const a = splitDay({ date: '2026-12-01', hours: hours({ 1: 500 }), solar: solarDay() });
  const b = splitDay({ date: '2026-12-02', hours: hours({ 12: 300 }), solar: parseSolarDay({}, '2026-12-02') });
  const t = summarizeBill([a, b]);
  assert.equal(t.acKwh, 0.8);
  assert.equal(t.acGridKwh, 0.8);
  assert.equal(t.hourlyDays, 1);
  assert.equal(t.noSolarDays, 1);
  assert.deepEqual(t.missingSolarDays, ['2026-12-02']);
});

test('datesBetween is inclusive and crosses months', () => {
  assert.deepEqual(datesBetween('2026-11-29', '2026-12-02'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
});

test('AECC client: signs in once, finds plant + inverter, re-signs in on 10000', async () => {
  process.env.AECC_EMAIL = 'me@example.com';
  process.env.AECC_PASSWORD_MD5 = 'a'.repeat(32);
  const calls = [];
  let logins = 0;
  let expireOnce = true;
  const http = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path === '/user/login') {
      assert.equal(JSON.parse(init.body).password, 'a'.repeat(32));
      return { result: 0, obj: { token: `t${++logins}` } };
    }
    assert.ok(init.headers.token, 'token header sent');
    if (path === '/plant/getPlantVos') return { result: 0, obj: [{ id: 42 }] };
    if (path === '/device/getDevicePage') return { result: 0, obj: { dataList: [{ deviceSn: 'SN1' }] } };
    if (path === '/energy/getEnergyDataDay') {
      if (expireOnce) { expireOnce = false; return { result: 10000, msg: 'Please login.' }; }
      const q = new URL(url).searchParams;
      assert.equal(q.get('plantId'), '42');
      assert.equal(q.get('deviceSn'), 'SN1');
      return { result: 0, obj: { loadTotal: '1.00' } };
    }
    throw new Error(`unexpected ${path}`);
  };
  const client = createAeccClient({ http });
  const obj = await client.getDay('2026-12-01');
  assert.equal(obj.loadTotal, '1.00');
  assert.equal(logins, 2); // first sign-in, then again after 10000
  assert.deepEqual(await client.site(), { plantId: '42', deviceSn: 'SN1' });
});

test('AECC client: missing settings is a CONFIG error', async () => {
  delete process.env.AECC_EMAIL;
  const client = createAeccClient({ http: async () => ({}) });
  await assert.rejects(client.getDay('2026-12-01'), (e) => e.kind === 'CONFIG');
});

test('hourlyShares: night hours all grid, midday none, missing hours use the day share', async () => {
  const { hourlyShares } = await import('../acSolarBilling.js');
  const r = hourlyShares(solarDay({ missingFrom: 20 * 12 }));
  assert.equal(r.hasData, true);
  assert.equal(r.hours[1].gridShare, 1);
  assert.equal(r.hours[12].gridShare, 0);
  assert.equal(r.hours[21].estimated, true);
  assert.equal(hourlyShares(parseSolarDay({}, '2026-12-01')).hasData, false);
});

test('monthsBetween / monthDates: year rollover, cut at the last date', () => {
  assert.deepEqual(monthsBetween('2025-11', '2026-02'), ['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.equal(monthDates('2026-02', '2026-12-31').length, 28);
  assert.deepEqual(monthDates('2026-12', '2026-12-03'), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(monthDates('2027-01', '2026-12-31'), []);
});

test('summarizeMonth: splits known days, counts pending / unsaved / no-solar', () => {
  const ac = [
    { date: '2026-12-01', hours: hours({ 2: 1000, 12: 1000 }), untimedWh: 0 }, // night grid, noon solar
    { date: '2026-12-02', hours: hours({ 2: 500 }), untimedWh: 0 }, // no solar data -> grid
    { date: '2026-12-03', hours: hours({ 2: 700 }), untimedWh: 0 }, // not fetched yet
    { date: '2026-12-04', hours: null, untimedWh: 0 }, // never saved
    { date: '2026-12-05', hours: hours({}), untimedWh: 0 } // AC off
  ];
  const m = summarizeMonth('2026-12', ac, [solarDay(), null, undefined, null, null]);
  assert.equal(m.acKwh, 2.5);
  assert.equal(m.acGridKwh, 1.5);
  assert.equal(m.acSolarKwh, 1);
  assert.deepEqual([m.splitDays, m.noSolarDays, m.pendingDays, m.unsavedDays], [1, 1, 1, 1]);
});

test('month / year statistics: which months and days have solar data', () => {
  // Shapes from AECC getEnergyDataYear / getEnergyDataMonth (kWh, keys not zero-padded)
  const year = { loadMap: { 1: 0, 11: 9.72, 12: 72.8 }, solarMap: { 11: 3.54 }, gridBuyMap: {} };
  assert.equal(monthHasSolarData(year, '2026-11'), true);
  assert.equal(monthHasSolarData(year, '2026-01'), false);
  const month = { loadMap: { 29: 2.13, 30: 7.55 }, solarMap: { 29: 0.18 }, gridBuyMap: { 21: 0.05 } };
  assert.deepEqual([...daysWithSolarData('2026-11', month)], ['2026-11-21', '2026-11-29', '2026-11-30']);
});

test('AECC client: after a refused sign-in, waits before trying again', async () => {
  process.env.AECC_EMAIL = 'me@example.com';
  process.env.AECC_PASSWORD_MD5 = 'a'.repeat(32);
  let t = 1_000_000;
  let logins = 0;
  let locked = true;
  const http = async (url) => {
    const path = new URL(url).pathname;
    if (path === '/user/login') {
      logins++;
      return locked ? { result: 1, msg: 'User is locked. Please try again in 1 minute.' } : { result: 0, obj: { token: 'tok' } };
    }
    return { result: 0, obj: { loadTotal: '1.00' } };
  };
  const client = createAeccClient({ http, now: () => t });
  process.env.AECC_PLANT_ID = '1';
  process.env.AECC_DEVICE_SN = 'SN';
  try {
    await assert.rejects(client.getDay('2026-12-01'), /locked/);
    await assert.rejects(client.getDay('2026-12-02'), /locked/); // no second sign-in
    assert.equal(logins, 1);
    t += 3 * 60 * 1000 + 1;
    locked = false;
    assert.equal((await client.getDay('2026-12-03')).loadTotal, '1.00');
    assert.equal(logins, 2);
  } finally {
    delete process.env.AECC_PLANT_ID;
    delete process.env.AECC_DEVICE_SN;
  }
});
