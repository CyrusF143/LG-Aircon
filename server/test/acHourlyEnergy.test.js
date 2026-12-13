import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLgHourly, parseLgDaily, lgNumber, recorderToHours, mergeFallback, isFinalDay, hourStart, createAcHourlyEnergy
} from '../acHourlyEnergy.js';
import { LgError } from '../lgThinqV2.js';
import { AccountError } from '../lgAccount.js';
import { createFakeSupabase } from './fakeSupabase.js';

const tz = { timeZone: 'Asia/Manila', utcOffset: '+08:00' };
process.env.RECORDER_TIME_ZONE = tz.timeZone;
process.env.RECORDER_UTC_OFFSET = tz.utcOffset;
process.env.LG_DEVICE_ID = 'connect-ac';

// Real LG answer for Dec 1 2026 (hours 0-5 used, rest zero; energyData always "0").
const DEC1 = [221, 190, 182, 152, 151, 36].map((wh, h) => ({
  usedDate: `2026-12-01 0${h}:00:00`, energyData: '0', operationTime: '0',
  periodicEnergyData: String(wh), periodicTimeData: h === 0 ? '3900' : h === 5 ? '900' : '3600'
})).concat(Array.from({ length: 18 }, (_, i) => ({
  usedDate: `2026-12-01 ${String(i + 6).padStart(2, '0')}:00:00`, energyData: '0', operationTime: '0',
  periodicEnergyData: '0', periodicTimeData: '0'
})));

test('parseLgHourly reads periodicEnergyData and matches the app (932 Wh, 1-2 AM = 190 Wh)', () => {
  const hours = parseLgHourly(DEC1, '2026-12-01');
  assert.equal(hours.length, 24);
  assert.equal(hours.reduce((s, h) => s + h.energyWh, 0), 932);
  assert.deepEqual(hours[1], { hour: 1, energyWh: 190, operationSec: 3600 });
  assert.equal(hours[12].energyWh, 0);
});

test('parseLgHourly fills missing hours with zeros and ignores other dates', () => {
  const hours = parseLgHourly([{ usedDate: '2026-11-30 05:00:00', periodicEnergyData: '99' }], '2026-12-01');
  assert.equal(hours.reduce((s, h) => s + h.energyWh, 0), 0);
});

test('lgNumber turns NO_DATA / negatives / junk into 0', () => {
  assert.equal(lgNumber('NO_DATA'), 0);
  assert.equal(lgNumber('-5'), 0);
  assert.equal(lgNumber(undefined), 0);
  assert.equal(lgNumber('12'), 12);
});

test('parseLgDaily maps dates to Wh', () => {
  const m = parseLgDaily([{ usedDate: '2026-12-01', periodicEnergyData: '932' }, { usedDate: '2026-12-02', energyData: '0' }]);
  assert.equal(m.get('2026-12-01'), 932);
  assert.equal(m.get('2026-12-02'), 0);
});

test('isFinalDay: only once fetched at least 2 h after the day ended', () => {
  assert.equal(isFinalDay('2026-12-01', new Date('2026-12-02T01:59:00+08:00'), tz), false);
  assert.equal(isFinalDay('2026-12-01', new Date('2026-12-02T02:00:00+08:00'), tz), true);
});

test('recorderToHours splits a window across an hour boundary and keeps baselines untimed', () => {
  const r = recorderToHours([
    { delta_wh: 50, window_start: '2026-12-01T20:58:00+08:00', window_end: '2026-12-01T21:03:00+08:00', is_baseline: false },
    { delta_wh: 932, window_start: '2026-12-01T00:00:00+08:00', window_end: '2026-12-02T16:50:00+08:00', is_baseline: true }
  ], '2026-12-01', tz);
  assert.equal(r.wh[20], 20);
  assert.equal(r.wh[21], 30);
  assert.equal(r.untimedWh, 932);
  assert.equal(r.wh.reduce((s, v) => s + v, 0), 50);
});

test('mergeFallback: saved hours complete at save time win, recorder fills the rest, never both', () => {
  const saved = Array.from({ length: 24 }, (_, hour) => ({ hour, energy_wh: hour < 14 ? 100 : 0, operation_sec: 0 }));
  const savedDay = { is_final: false, fetched_at: '2026-12-03T14:30:00+08:00' };
  const recorder = { wh: Array.from({ length: 24 }, () => 7), untimedWh: 0 };
  const hours = mergeFallback({ isoDate: '2026-12-03', tz, saved, savedDay, recorder, recorderCoverage: null });
  assert.equal(hours[13].source, 'supabase');
  assert.equal(hours[13].energyWh, 100);
  assert.equal(hours[14].source, 'recorder'); // 14:00-15:00 was not complete at 14:30
  assert.equal(hours[14].energyWh, 7);
  assert.equal(hours[23].source, 'recorder');
});

test('mergeFallback: a final saved day is used for all 24 hours', () => {
  const saved = Array.from({ length: 24 }, (_, hour) => ({ hour, energy_wh: 1, operation_sec: 0 }));
  const hours = mergeFallback({
    isoDate: '2026-12-01', tz, saved, savedDay: { is_final: true, fetched_at: '2026-12-01T03:00:00+08:00' },
    recorder: { wh: new Array(24).fill(9) }, recorderCoverage: null
  });
  assert.ok(hours.every((h) => h.source === 'supabase' && h.energyWh === 1));
});

test('mergeFallback: hours the recorder was watching with no rows are 0 Wh (AC off), others stay "none"', () => {
  const coverage = {
    from: new Date('2026-12-02T16:50:00+08:00').getTime(), // recorder started
    to: new Date('2026-12-03T10:00:00+08:00').getTime()    // latest poll
  };
  const hours = mergeFallback({
    isoDate: '2026-12-02', tz, saved: [], savedDay: null, recorder: { wh: new Array(24).fill(0) }, recorderCoverage: coverage
  });
  assert.equal(hours[16].source, 'none');      // 16:00-17:00 only partly watched
  assert.equal(hours[17].source, 'recorder');
  assert.equal(hours[17].energyWh, 0);
  assert.equal(hours[23].source, 'recorder');
  assert.equal(hours[3].source, 'none');
});

test('mergeFallback: nothing anywhere -> source none, value null', () => {
  const hours = mergeFallback({ isoDate: '2026-12-01', tz, saved: [], savedDay: null, recorder: { wh: new Array(24).fill(0) }, recorderCoverage: null });
  assert.ok(hours.every((h) => h.source === 'none' && h.energyWh === null));
});

// ---------- service: LG first, then fallback ----------

const fakeAccount = (impl) => ({
  withSession: async (uid, fn) => impl(fn),
  deviceFor: async () => 'v2-ac'
});
const okAccount = fakeAccount((fn) => fn({ fake: 'session' }, { device_id: 'v2-ac' }));

test('getDay: LG answers -> served from LG and saved to Supabase', async () => {
  const supabase = createFakeSupabase();
  const lg = { getEnergyHistory: async (s, id, period) => { assert.equal(period, 'hour'); return DEC1; } };
  const svc = createAcHourlyEnergy({ supabase, account: okAccount, lg, now: () => new Date('2026-12-03T12:00:00+08:00') });
  const day = await svc.getDay('u1', '2026-12-01');
  assert.equal(day.source, 'lg');
  assert.equal(day.totalWh, 932);
  assert.ok(day.hours.every((h) => h.source === 'lg'));
  assert.equal(supabase.tables.ac_hourly_energy.length, 24);
  assert.equal(supabase.tables.ac_hourly_days[0].total_wh, 932);
  assert.equal(supabase.tables.ac_hourly_days[0].is_final, true);
});

test('getDay: LG blocked -> saved copy is served, marked as fallback', async () => {
  const supabase = createFakeSupabase({
    ac_hourly_energy: parseLgHourly(DEC1, '2026-12-01').map((h) => ({
      device_id: 'v2-ac', used_date: '2026-12-01', hour: h.hour, energy_wh: h.energyWh, operation_sec: h.operationSec
    })),
    ac_hourly_days: [{ device_id: 'v2-ac', used_date: '2026-12-01', total_wh: 932, is_final: true, fetched_at: '2026-12-03T00:00:00Z' }]
  });
  const blocked = fakeAccount(() => { throw new LgError('BLOCKED', 'LG blocked the request (9006)'); });
  const svc = createAcHourlyEnergy({ supabase, account: blocked, lg: {} });
  const day = await svc.getDay('u1', '2026-12-01');
  assert.equal(day.source, 'fallback');
  assert.equal(day.lg.kind, 'BLOCKED');
  assert.equal(day.totalWh, 932);
  assert.ok(day.hours.every((h) => h.source === 'supabase'));
});

test('getDay: not connected and nothing saved -> recorder hours', async () => {
  const supabase = createFakeSupabase({
    ac_energy_readings: [{ id: 1, device_id: 'connect-ac', used_date: '2026-12-02', delta_wh: 120,
      window_start: '2026-12-02T21:00:00+08:00', window_end: '2026-12-02T21:05:00+08:00', is_baseline: false }]
  });
  const notConnected = { withSession: async () => { throw new AccountError('NOT_CONNECTED', 'No LG account connected'); }, deviceFor: async () => null };
  const svc = createAcHourlyEnergy({ supabase, account: notConnected, lg: {} });
  const day = await svc.getDay('u1', '2026-12-02');
  assert.equal(day.source, 'fallback');
  assert.equal(day.hours[21].source, 'recorder');
  assert.equal(day.hours[21].energyWh, 120);
  assert.equal(day.totalWh, 120);
});

test('getDay: account disconnected -> saved copy still shown', async () => {
  const supabase = createFakeSupabase({
    ac_hourly_days: [{ device_id: 'v2-ac', used_date: '2026-12-01', total_wh: 24, is_final: true, fetched_at: '2026-12-03T00:00:00Z' }],
    ac_hourly_energy: Array.from({ length: 24 }, (_, hour) => ({ device_id: 'v2-ac', used_date: '2026-12-01', hour, energy_wh: 1, operation_sec: 60 })),
    ac_energy_readings: [{ id: 1, device_id: 'connect-ac', used_date: '2026-12-01', delta_wh: 24,
      window_start: '2026-12-01T00:00:00+08:00', window_end: '2026-12-01T23:59:00+08:00', is_baseline: true }]
  });
  const notConnected = { withSession: async () => { throw new AccountError('NOT_CONNECTED', 'No LG account connected'); }, deviceFor: async () => null };
  const svc = createAcHourlyEnergy({ supabase, account: notConnected, lg: {} });
  const day = await svc.getDay('u1', '2026-12-01');
  assert.equal(day.source, 'fallback');
  assert.ok(day.hours.every((h) => h.source === 'supabase'));
  assert.equal(day.totalWh, 24);
  assert.equal(day.untimedWh, 0, 'recorder baseline is not added on top of saved hours');
});

test('getDay: unexpected (non-LG) errors are not hidden by the fallback', async () => {
  const broken = fakeAccount(() => { throw new Error('bug'); });
  const svc = createAcHourlyEnergy({ supabase: createFakeSupabase(), account: broken, lg: {} });
  await assert.rejects(svc.getDay('u1', '2026-12-01'), /bug/);
});

// ---------- sync missing data ----------

test('syncMissing: starts at the first month with usage; zero days need no hourly call, used days do, final days are skipped', async () => {
  const supabase = createFakeSupabase({
    ac_hourly_days: [{ device_id: 'v2-ac', used_date: '2026-12-02', total_wh: 0, is_final: true, fetched_at: '2026-12-03T00:00:00Z' }]
  });
  const calls = [];
  const lg = {
    async getEnergyHistory(s, id, period, start, end) {
      calls.push(`${period} ${start}..${end}`);
      if (period === 'month') {
        // LG answers zeros (not "no data") before the AC's history starts.
        return [{ usedDate: '2026-10', periodicEnergyData: '0' }, { usedDate: '2026-11', periodicEnergyData: '25482' },
          { usedDate: '2026-12', periodicEnergyData: '932' }];
      }
      if (period === 'day') {
        const out = [];
        for (let d = start; d <= end; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) {
          out.push({ usedDate: d, periodicEnergyData: d === '2026-12-01' ? '932' : '0' });
        }
        return out;
      }
      return start === '2026-12-01' ? DEC1 : [];
    }
  };
  const svc = createAcHourlyEnergy({
    supabase, account: okAccount, lg, now: () => new Date('2026-12-03T12:00:00+08:00'), sleepFn: async () => {}
  });
  const r = await svc.syncMissing('u1');
  const hourly = calls.filter((c) => c.startsWith('hour'));
  assert.deepEqual(hourly, ['hour 2026-12-03..2026-12-03', 'hour 2026-12-01..2026-12-01']); // today + the one used day
  assert.ok(!hourly.includes('hour 2026-12-02..2026-12-02'), 'already-final day is skipped');
  assert.equal(r.done, true);
  assert.equal(r.historyStarts, '2026-11-01');
  assert.ok(!calls.some((c) => c.includes('2026-10-')), 'nothing before the first used month');
  assert.equal(supabase.tables.ac_hourly_days.length, 33); // Nov 1 .. Dec 3
  const dec1 = supabase.tables.ac_hourly_energy.filter((h) => h.used_date === '2026-12-01');
  assert.equal(dec1.reduce((s, h) => s + h.energy_wh, 0), 932);
  const zeroDay = supabase.tables.ac_hourly_energy.filter((h) => h.used_date === '2026-11-30');
  assert.equal(zeroDay.length, 24);
  const today = supabase.tables.ac_hourly_days.find((d) => d.used_date === '2026-12-03');
  assert.equal(today.is_final, false);
});

test('hourStart uses the configured offset', () => {
  assert.equal(hourStart('2026-12-01', 1, tz).toISOString(), '2026-11-30T17:00:00.000Z');
});

test('getRangeForBilling: final saved days from Supabase, others via getDay (LG live)', async () => {
  const supabase = createFakeSupabase({
    ac_hourly_energy: parseLgHourly(DEC1, '2026-12-01').map((h) => ({
      device_id: 'v2-ac', used_date: '2026-12-01', hour: h.hour, energy_wh: h.energyWh, operation_sec: h.operationSec
    })),
    ac_hourly_days: [{ device_id: 'v2-ac', used_date: '2026-12-01', total_wh: 932, is_final: true, fetched_at: '2026-12-03T00:00:00Z' }]
  });
  const asked = [];
  const lg = { getEnergyHistory: async (s, id, period, from) => { asked.push(from); return []; } };
  const svc = createAcHourlyEnergy({ supabase, account: okAccount, lg, now: () => new Date('2026-12-03T12:00:00+08:00'), sleepFn: async () => {} });
  const days = await svc.getRangeForBilling('u1', ['2026-12-01', '2026-12-02']);
  assert.equal(days[0].source, 'supabase');
  assert.equal(days[0].hours.reduce((s, h) => s + h.energyWh, 0), 932);
  assert.equal(days[1].source, 'lg');
  assert.deepEqual(asked, ['2026-12-02']); // the saved final day was not refetched
});
