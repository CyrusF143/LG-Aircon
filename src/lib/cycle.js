// Billing cycle: the day of the month the meter is read. With the meter read
// on the 26th, a bill covers the 27th of one month to the 26th of the next
// (e.g. Nov 27 – Dec 26). Months shorter than the reading day use their last
// day. Dates are "YYYY-MM-DD" strings. Pure (ported from Solar Monitor).

export const isReadingDay = (v) => Number.isInteger(v) && v >= 1 && v <= 31

/** "1st", "2nd", "3rd", "26th"… */
export function ordinal(n) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${s}`
}

const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate() // m: 1–12

export function addIsoDays(date, n) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

/** Days from a to b, counting both. */
export function isoDaysInclusive(a, b) {
  const t = (s) => Date.UTC(...s.split('-').map((v, i) => (i === 1 ? v - 1 : +v)))
  return Math.round((t(b) - t(a)) / 864e5) + 1
}

/** The reading date in a given month (clamped to the month's last day). */
const readingIn = (y, m, day) => iso(y, m, Math.min(day, daysInMonth(y, m)))

const shiftMonth = (y, m, by) => {
  const i = y * 12 + (m - 1) + by
  return [Math.floor(i / 12), (i % 12) + 1]
}

/** The first reading date on or after `date`. */
export function readingOnOrAfter(date, day) {
  const [y, m] = date.split('-').map(Number)
  const here = readingIn(y, m, day)
  if (here >= date) return here
  const [ny, nm] = shiftMonth(y, m, 1)
  return readingIn(ny, nm, day)
}

/** The last reading date on or before `date`. */
export function readingOnOrBefore(date, day) {
  const [y, m] = date.split('-').map(Number)
  const here = readingIn(y, m, day)
  if (here <= date) return here
  const [py, pm] = shiftMonth(y, m, -1)
  return readingIn(py, pm, day)
}

/** The period whose reading falls in the given month (1–12): day 26, Nov → Oct 27 – Nov 26. */
export function cycleEndingIn(year, month, day) {
  const [py, pm] = shiftMonth(year, month, -1)
  return { from: addIsoDays(readingIn(py, pm, day), 1), to: readingIn(year, month, day) }
}

/** The billing period that contains `date`. */
export function cycleContaining(date, day) {
  return { from: addIsoDays(readingOnOrBefore(addIsoDays(date, -1), day), 1), to: readingOnOrAfter(date, day) }
}

/**
 * What the daily calendar selects at first: the next bill to enter.
 * - With a reading day: the latest finished cycle if it isn't billed yet,
 *   otherwise the current cycle up to today.
 * - Without one: the day after the newest bill up to today (or this month).
 * Never longer than maxDays.
 */
export function defaultBillRange({ newestBillEnd, today, readingDay, maxDays }) {
  let range
  if (readingDay != null) {
    const lastReading = readingOnOrBefore(today, readingDay)
    const finished = cycleContaining(lastReading, readingDay)
    const billed = newestBillEnd != null && newestBillEnd >= finished.to
    range = billed ? { from: addIsoDays(lastReading, 1), to: today } : finished
  } else if (newestBillEnd && newestBillEnd < today) {
    range = { from: addIsoDays(newestBillEnd, 1), to: today }
  } else {
    range = { from: `${today.slice(0, 8)}01`, to: today }
  }
  if (range.from > range.to) range.from = range.to
  const earliest = addIsoDays(range.to, -(maxDays - 1))
  if (range.from < earliest) range.from = earliest
  return range
}

/** Step a billing cycle back (-1) or forward (1) from the one holding `from`, ending no later than today. */
export function stepCycle(from, dir, day, today) {
  const cur = cycleContaining(from, day)
  const next = dir < 0 ? cycleContaining(addIsoDays(cur.from, -1), day) : cycleContaining(addIsoDays(cur.to, 1), day)
  if (next.from > today) return null
  return { from: next.from, to: next.to > today ? today : next.to }
}
