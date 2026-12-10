// Saved bill records (Firestore users/{uid}/bills). Pure helpers, tested in
// bills.test.js. Field names are the ones the legacy calculator saved, so old
// records keep working.
//
// { dateRange: "YYYY/MM/DD – YYYY/MM/DD" | "YYYY/MM – YYYY/MM",
//   householdAmountDue, householdTotalKwh, ratePerKwh, deviceTotalKwh,
//   avgKwhPerDay, daysActive, peakDayKwh, calculatedBill, savedAt (ISO) }

const n = (v) => (typeof v === 'number' ? v : parseFloat(v))
const round2 = (v) => Math.round(v * 100) / 100

/**
 * The AC's share of a household bill. Same maths as before: the rate is
 * rounded to centavos first, then multiplied by the AC's kWh.
 * Returns null unless every input is a positive number.
 */
export function computeBill({ amountDue, householdKwh, deviceKwh }) {
  const [a, h, d] = [n(amountDue), n(householdKwh), n(deviceKwh)]
  if (!(a > 0 && h > 0 && d >= 0) || !Number.isFinite(d)) return null
  const rate = Number((a / h).toFixed(2))
  return { rate, cost: Number((rate * d).toFixed(2)), share: Math.min(1, d / h) }
}

/** The record to save, from the calculator inputs, result and range stats. */
export function billRecord({ dateRange, amountDue, householdKwh, stats, result, now = new Date() }) {
  return {
    dateRange,
    householdAmountDue: n(amountDue),
    householdTotalKwh: n(householdKwh),
    ratePerKwh: result.rate,
    deviceTotalKwh: n(stats.total),
    avgKwhPerDay: n(stats.average),
    daysActive: stats.daysActive,
    peakDayKwh: n(stats.maxDayKwh),
    calculatedBill: result.cost,
    savedAt: now.toISOString(),
  }
}

/** Totals across records. */
export function billTotals(bills) {
  const list = bills || []
  const total = list.reduce((s, b) => s + (n(b.calculatedBill) || 0), 0)
  const kwh = list.reduce((s, b) => s + (n(b.deviceTotalKwh) || 0), 0)
  const rates = list.map((b) => n(b.ratePerKwh)).filter((r) => r > 0)
  return {
    count: list.length,
    total: round2(total),
    average: list.length ? round2(total / list.length) : 0,
    kwh: round2(kwh),
    avgRate: rates.length ? round2(rates.reduce((s, r) => s + r, 0) / rates.length) : null,
  }
}

/** First date of a stored range, for sorting/labels: "2026/11/05 – …" → Date. */
export function rangeStart(range) {
  const m = /^(\d{4})\/(\d{2})(?:\/(\d{2}))?/.exec(range || '')
  return m ? new Date(+m[1], +m[2] - 1, m[3] ? +m[3] : 1) : null
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

/** CSV of every record (same columns as the legacy export). */
export function billsCsv(bills, fmtSavedAt = (iso) => iso || '') {
  const headers = [
    'Date Range',
    'Saved At',
    'AC Electricity Cost (₱)',
    'Household Amount Due (₱)',
    'Household Total kWh',
    'Rate per kWh (₱)',
    'Device Total kWh',
    'Avg kWh/day',
    'Days Active',
    'Peak Day kWh',
  ]
  const rows = (bills || []).map((b) => [
    b.dateRange,
    fmtSavedAt(b.savedAt),
    n(b.calculatedBill)?.toFixed?.(2),
    b.householdAmountDue,
    b.householdTotalKwh,
    b.ratePerKwh,
    b.deviceTotalKwh,
    b.avgKwhPerDay,
    b.daysActive,
    b.peakDayKwh,
  ])
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
}
