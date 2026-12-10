import { test } from 'node:test'
import assert from 'node:assert/strict'
import { billRecord, billTotals, billsCsv, computeBill, rangeStart } from './bills.js'

test('computeBill rounds the rate first, like the legacy calculator', () => {
  // 3450 / 286 = 12.0629… → 12.06; 12.06 × 48.2 = 581.292 → 581.29
  assert.deepEqual(computeBill({ amountDue: 3450, householdKwh: 286, deviceKwh: '48.20' }), { rate: 12.06, cost: 581.29, share: 48.2 / 286 })
  assert.equal(computeBill({ amountDue: 0, householdKwh: 286, deviceKwh: 1 }), null)
  assert.equal(computeBill({ amountDue: 100, householdKwh: '', deviceKwh: 1 }), null)
  assert.equal(computeBill({ amountDue: 100, householdKwh: 10, deviceKwh: 20 }).share, 1)
})

test('billRecord keeps the legacy field names', () => {
  const r = billRecord({
    dateRange: '2026/11/01 – 2026/11/30',
    amountDue: '3450',
    householdKwh: 286,
    stats: { total: '48.20', average: '2.41', daysActive: 20, maxDayKwh: '4.77' },
    result: { rate: 12.06, cost: 581.29 },
    now: new Date('2026-12-10T00:00:00Z'),
  })
  assert.deepEqual(r, {
    dateRange: '2026/11/01 – 2026/11/30',
    householdAmountDue: 3450,
    householdTotalKwh: 286,
    ratePerKwh: 12.06,
    deviceTotalKwh: 48.2,
    avgKwhPerDay: 2.41,
    daysActive: 20,
    peakDayKwh: 4.77,
    calculatedBill: 581.29,
    savedAt: '2026-12-10T00:00:00.000Z',
  })
})

test('billTotals and helpers', () => {
  const t = billTotals([
    { calculatedBill: 100.1, deviceTotalKwh: 10, ratePerKwh: 10 },
    { calculatedBill: 200.2, deviceTotalKwh: 20, ratePerKwh: 12 },
  ])
  assert.deepEqual(t, { count: 2, total: 300.3, average: 150.15, kwh: 30, avgRate: 11 })
  assert.deepEqual(billTotals([]), { count: 0, total: 0, average: 0, kwh: 0, avgRate: null })
  assert.equal(rangeStart('2026/11/05 – 2026/12/04').getTime(), new Date(2026, 10, 5).getTime())
  assert.equal(rangeStart('2026/03 – 2026/05').getTime(), new Date(2026, 2, 1).getTime())
  const csv = billsCsv([{ dateRange: 'a "b"', calculatedBill: 5 }])
  assert.match(csv.split('\n')[1], /^"a ""b""","","5.00"/)
})
