import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ymd, ym, isoDay, parseKey, daysBetween, monthsBetween, addMonths,
  parseUsage, summarizeSeries, summarizeHours, billStats, niceAxis, tickDigits, hourlyNotice, isAirconType,
} from './energy.js'

test('date keys round-trip', () => {
  const d = new Date(2026, 11, 5)
  assert.equal(ymd(d), '20261205')
  assert.equal(ym(d), '202612')
  assert.equal(isoDay(d), '2026-12-05')
  assert.equal(parseKey('20261205').getTime(), d.getTime())
  assert.equal(parseKey('2026-12-05').getTime(), d.getTime())
  assert.equal(parseKey('202612').getTime(), new Date(2026, 11, 1).getTime())
  assert.equal(parseKey('nope'), null)
  assert.equal(daysBetween(new Date(2026, 0, 30), new Date(2026, 1, 2)), 4)
  assert.equal(monthsBetween(new Date(2025, 10, 1), new Date(2026, 1, 1)), 4)
  assert.equal(ym(addMonths(new Date(2026, 0, 31), -1)), '202512')
})

test('parseUsage sorts and converts', () => {
  const pts = parseUsage([{ usedDate: '20261202', energyUsage: 500 }, { usedDate: '20261201', energyUsage: '1200' }])
  assert.deepEqual(pts.map((p) => [p.key, p.wh]), [['20261201', 1200], ['20261202', 500]])
  assert.deepEqual(parseUsage(undefined), [])
})

test('summarizeSeries averages over active periods', () => {
  const s = summarizeSeries(parseUsage([
    { usedDate: '20261201', energyUsage: 1000 },
    { usedDate: '20261202', energyUsage: 0 },
    { usedDate: '20261203', energyUsage: 3000 },
  ]))
  assert.equal(s.totalWh, 4000)
  assert.equal(s.active, 2)
  assert.equal(s.avgWh, 2000)
  assert.equal(s.peak.key, '20261203')
  assert.deepEqual(billStats(s), { total: '4.00', average: '2.00', daysActive: 2, maxDayKwh: '3.00' })
  assert.equal(summarizeSeries([]).peak, null)
})

test('summarizeHours counts untimed energy in the total only', () => {
  const day = {
    untimedWh: 100,
    hours: [
      { hour: 0, energyWh: null, source: 'none' },
      { hour: 1, energyWh: 0, source: 'lg' },
      { hour: 2, energyWh: 300, source: 'lg', operationSec: 1800 },
      { hour: 3, energyWh: 500, source: 'recorder', operationSec: 3600 },
    ],
  }
  const s = summarizeHours(day)
  assert.equal(s.totalWh, 900)
  assert.equal(s.reported, 3)
  assert.equal(s.active, 2)
  assert.equal(s.avgWh, 400)
  assert.deepEqual(s.peak, { hour: 3, wh: 500 })
  assert.equal(s.runSec, 5400)
  assert.equal(billStats(s).maxDayKwh, '0.50')
})

test('niceAxis picks round steps', () => {
  assert.deepEqual(niceAxis(870).ticks, [0, 250, 500, 750, 1000])
  assert.equal(niceAxis(400).top, 400)
  assert.equal(niceAxis(0).top, 1)
  assert.equal(niceAxis(9100).step, 2500)
  assert.equal(tickDigits(0.25), 2)
  assert.equal(tickDigits(5), 0)
  assert.equal(tickDigits(0.5), 1)
})

test('hourlyNotice explains fallbacks', () => {
  assert.equal(hourlyNotice({ source: 'lg', hours: [] }), null)
  assert.match(hourlyNotice({ source: 'fallback', lg: { kind: 'NOT_CONNECTED' } }), /not connected/)
  assert.match(hourlyNotice({ source: 'fallback', lg: { kind: 'COOLDOWN', cooldownUntil: 1 } }, () => '2 PM'), /paused until 2 PM/)
  assert.match(hourlyNotice({ source: 'lg', untimedWh: 250 }), /0\.25 kWh/)
  assert.ok(isAirconType('Air Conditioner'))
  assert.ok(isAirconType('DEVICE_AIR_CONDITIONER'))
  assert.ok(!isAirconType('Washer'))
})

test('shiftDayRange steps whole months or by length', async () => {
  const { shiftDayRange, shiftMonthRange } = await import('./energy.js')
  const D = (y, m, d) => new Date(y, m - 1, d)
  const max = D(2026, 12, 10)
  // This month so far → all of last month
  let r = shiftDayRange({ from: D(2026, 12, 1), to: D(2026, 12, 10) }, -1, max)
  assert.deepEqual([ymd(r.from), ymd(r.to)], ['20261101', '20261130'])
  // Last month → this month so far
  r = shiftDayRange({ from: D(2026, 11, 1), to: D(2026, 11, 30) }, 1, max)
  assert.deepEqual([ymd(r.from), ymd(r.to)], ['20261201', '20261210'])
  // 7 days → the 7 before
  r = shiftDayRange({ from: D(2026, 12, 4), to: D(2026, 12, 10) }, -1, max)
  assert.deepEqual([ymd(r.from), ymd(r.to)], ['20261127', '20261203'])
  assert.equal(shiftDayRange({ from: D(2026, 12, 4), to: D(2026, 12, 10) }, 1, max), null)
  // Months
  const m = shiftMonthRange({ from: D(2026, 7, 1), to: D(2026, 12, 1) }, -1, D(2026, 12, 1))
  assert.deepEqual([ym(m.from), ym(m.to)], ['202601', '202606'])
  assert.equal(shiftMonthRange({ from: D(2026, 7, 1), to: D(2026, 12, 1) }, 1, D(2026, 12, 1)), null)
})
