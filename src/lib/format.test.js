import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DASH,
  fmtAgo,
  fmtDate,
  fmtDateRange,
  fmtDeviceType,
  fmtHour,
  fmtHourRange,
  fmtHourShort,
  fmtKwh,
  fmtPeso,
  fmtTemp,
  splitFigure,
  whToKwh,
} from './format.js'

test('numbers and units', () => {
  assert.equal(fmtKwh(12.3456), '12.35')
  assert.equal(fmtKwh(1234.5), '1,234.50')
  assert.equal(whToKwh(1234), '1.23')
  assert.equal(whToKwh(null), DASH)
  assert.equal(fmtPeso(1234.5), '₱1,234.50')
  assert.equal(fmtPeso(-3), '−₱3.00')
  assert.equal(fmtPeso(undefined), DASH)
  assert.equal(fmtTemp(24), '24°C')
  assert.equal(fmtTemp(24.5, 'F'), '24.5°F')
  assert.deepEqual(splitFigure(3, 'kWh'), { value: '3.00', unit: 'kWh' })
  assert.deepEqual(splitFigure(null, 'kWh'), { value: DASH, unit: '' })
})

test('hours', () => {
  assert.equal(fmtHour(0), '12 AM')
  assert.equal(fmtHour(12), '12 PM')
  assert.equal(fmtHour(13), '1 PM')
  assert.equal(fmtHourShort(23), '11p')
  assert.equal(fmtHourRange(23), '11 PM–12 AM')
})

test('dates', () => {
  assert.equal(fmtDate('2026-12-10'), 'Dec 10, 2026')
  assert.equal(fmtDateRange('2026/11/05 – 2026/12/04'), 'Nov 5, 2026 – Dec 4, 2026')
  assert.equal(fmtDateRange('2026/01 – 2026/03'), 'Jan 2026 – Mar 2026')
  assert.equal(fmtDateRange(''), '')
})

test('relative time', () => {
  const now = Date.parse('2026-12-10T12:00:00Z')
  assert.equal(fmtAgo(now - 10_000, now), 'just now')
  assert.equal(fmtAgo(now - 5 * 60_000, now), '5 min ago')
  assert.equal(fmtAgo(now - 3 * 3_600_000, now), '3 h ago')
  assert.equal(fmtAgo('nope', now), DASH)
})

test('device type', () => {
  assert.equal(fmtDeviceType('DEVICE_AIR_CONDITIONER'), 'Air Conditioner')
})
