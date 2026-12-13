// Saved bill records (Firestore users/{uid}/bills). Pure helpers. Field names are the ones the legacy calculator saved, so old
// records keep working.
//
// { dateRange: "YYYY/MM/DD – YYYY/MM/DD" | "YYYY/MM – YYYY/MM",
//   householdAmountDue, householdTotalKwh, ratePerKwh, deviceTotalKwh,
//   avgKwhPerDay, daysActive, peakDayKwh, calculatedBill, savedAt (ISO),
//   and with solar: acGridKwh, acSolarKwh, solarSavings, solarHourlyDays,
//   solarEstimatedDays, solarMissingDays, houseGridKwh }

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

/**
 * The AC's share of a household bill when part of its energy came from solar.
 * Only grid kWh is on the bill, so only the AC's grid kWh is charged; its
 * solar / battery kWh is what solar saved. `split` is the server's
 * { acKwh, acGridKwh } for the same dates: its grid share is applied to
 * `deviceKwh` (the total the page shows). The rate keeps full precision;
 * round only for display. Without a usable split, everything is grid.
 */
export function computeSolarBill({ amountDue, householdKwh, deviceKwh, split }) {
  const [a, h, d] = [n(amountDue), n(householdKwh), n(deviceKwh)]
  if (!(a > 0 && h > 0 && d >= 0) || !Number.isFinite(d)) return null
  const rate = a / h
  const acKwh = n(split?.acKwh)
  const gridShare = acKwh > 0 ? Math.min(1, Math.max(0, n(split.acGridKwh) / acKwh)) : 1
  const gridKwh = d * gridShare
  const solarKwh = d - gridKwh
  return {
    rate,
    cost: round2(rate * gridKwh), // with solar deducted: grid kWh only
    costNoSolar: round2(rate * d), // all the AC's kWh, as if there were no solar
    solarSavings: round2(rate * solarKwh),
    gridKwh: Math.round(gridKwh * 1000) / 1000,
    solarKwh: Math.round(solarKwh * 1000) / 1000,
    gridShare,
    hasSolar: acKwh > 0,
  }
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
  const solarSaved = list.reduce((s, b) => s + (n(b.solarSavings) || 0), 0)
  return {
    count: list.length,
    total: round2(total),
    average: list.length ? round2(total / list.length) : 0,
    kwh: round2(kwh),
    avgRate: rates.length ? round2(rates.reduce((s, r) => s + r, 0) / rates.length) : null,
    solarSaved: round2(solarSaved),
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
    'AC from Grid kWh',
    'AC from Solar kWh',
    'Solar Savings (₱)',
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
    b.acGridKwh ?? '',
    b.acSolarKwh ?? '',
    b.solarSavings != null ? n(b.solarSavings).toFixed(2) : '',
  ])
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
}
