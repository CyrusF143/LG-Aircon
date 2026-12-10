// Energy data helpers shared by the Dashboard and Energy pages. Pure
// functions, no Vue imports, so they run under `node --test` (energy.test.js).
//
// Units: LG reports energy in Wh. Everything here keeps Wh and converts to kWh
// only for display (lib/format.js).

const pad = (n) => String(n).padStart(2, '0')

/** Date → "YYYYMMDD" (LG daily keys). */
export const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
/** Date → "YYYYMM" (LG monthly keys). */
export const ym = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}`
/** Date → "YYYY-MM-DD" (URLs, the hourly endpoint). */
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** Date → "YYYY-MM" (URLs). */
export const isoMonth = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** "YYYYMMDD" / "YYYYMM" / "YYYY-MM-DD" / "YYYY-MM" → local Date (null if invalid). */
export function parseKey(key) {
  if (typeof key !== 'string') return null
  const s = key.replace(/-/g, '')
  if (!/^\d{6}(\d{2})?$/.test(s)) return null
  const d = new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, s.length === 8 ? +s.slice(6, 8) : 1)
  return Number.isNaN(d.getTime()) ? null : d
}

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)
/** Whole days from a to b, inclusive (a ≤ b). */
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000) + 1
/** Whole months from a to b, inclusive. */
export const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1

/** LG's limit for a daily range; it also matches a billing period. */
export const MAX_DAILY_DAYS = 32
/** Keep monthly charts readable. */
export const MAX_MONTHS = 24

/**
 * LG usage `dataList` → chart points, oldest first.
 * [{ usedDate: '20261201', energyUsage: 1234 }] → [{ key, date, wh }]
 */
export function parseUsage(dataList) {
  return (dataList || [])
    .map((item) => ({ key: String(item.usedDate), date: parseKey(String(item.usedDate)), wh: Number(item.energyUsage) || 0 }))
    .filter((p) => p.date)
    .sort((a, b) => a.date - b.date)
}

/**
 * Totals for a daily or monthly series.
 * Average is per *active* period (one with use), like the legacy page.
 */
export function summarizeSeries(points) {
  const list = points || []
  const totalWh = list.reduce((s, p) => s + p.wh, 0)
  const active = list.filter((p) => p.wh > 0)
  const peak = active.reduce((m, p) => (p.wh > m.wh ? p : m), active[0] || null)
  return {
    totalWh,
    count: list.length,
    active: active.length,
    avgWh: active.length ? totalWh / active.length : 0,
    peak,
  }
}

/**
 * Totals for one day of hours (server's /api/ac-energy/hourly).
 * `untimedWh` is energy the recorder couldn't place in an hour: it counts
 * toward the total but not toward any hour.
 */
export function summarizeHours(day) {
  const hours = (day?.hours || []).filter((h) => h.energyWh != null)
  const timedWh = hours.reduce((s, h) => s + h.energyWh, 0)
  const active = hours.filter((h) => h.energyWh > 0)
  const peak = active.reduce((m, h) => (h.energyWh > m.energyWh ? h : m), active[0] || null)
  const runSec = (day?.hours || []).reduce((s, h) => s + (h.operationSec || 0), 0)
  return {
    totalWh: timedWh + (day?.untimedWh || 0),
    reported: hours.length,
    active: active.length,
    avgWh: active.length ? timedWh / active.length : 0,
    peak: peak ? { hour: peak.hour, wh: peak.energyWh } : null,
    /** Seconds the AC ran, when LG reports it; null otherwise. */
    runSec: runSec > 0 ? runSec : null,
  }
}

/**
 * Stats in the shape the bill calculator (and saved bill records) expect:
 * kWh as 2-decimal strings, plus a count of active days/hours.
 */
export function billStats(summary) {
  if (!summary) return null
  const k = (wh) => (wh / 1000).toFixed(2)
  return {
    total: k(summary.totalWh),
    average: k(summary.avgWh),
    daysActive: summary.active,
    maxDayKwh: k(summary.peak ? (summary.peak.wh ?? 0) : 0),
  }
}

/**
 * A "nice" axis for a max value: `steps` equal steps of 1, 2, 2.5 or 5 × 10^n,
 * e.g. niceAxis(870) → { step: 250, top: 1000, ticks: [0, 250, 500, 750, 1000] }.
 */
export function niceAxis(max, steps = 4) {
  const m = max > 0 ? max : 1
  const raw = m / steps
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw - 1e-12)
  return { step, top: step * steps, ticks: Array.from({ length: steps + 1 }, (_, i) => i * step) }
}

/** Decimals needed to print every tick of this step exactly (0.25 → 2, 5 → 0). */
export function tickDigits(step) {
  const s = String(+step.toPrecision(3))
  return s.includes('.') ? s.split('.')[1].length : 0
}

const SOURCE_LABELS = { lg: 'From LG', supabase: 'Saved from LG', recorder: 'Recorder estimate', none: 'No data' }
export const sourceLabel = (s) => SOURCE_LABELS[s] || s

/**
 * Why a day isn't straight from LG, if it isn't. Returns { tone, text } or null.
 * `fmtTime` formats a Date as a short time (injected so this stays pure).
 */
export function hourlyNotice(day, fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) {
  if (!day) return null
  const parts = []
  if (day.source === 'fallback') {
    const kind = day.lg?.kind
    if (kind === 'NOT_CONNECTED') parts.push('LG account not connected (Device → LG account), so this shows saved data.')
    else if (kind === 'NEEDS_RECONNECT' || kind === 'CREDENTIALS') parts.push('LG needs you to sign in again (Device → LG account). Showing saved data.')
    else if (kind === 'COOLDOWN' || kind === 'BLOCKED') {
      const until = day.lg?.cooldownUntil ? ` until ${fmtTime(new Date(day.lg.cooldownUntil))}` : ''
      parts.push(`LG is paused${until}. Showing saved data.`)
    } else parts.push("LG didn't answer, so this shows saved data.")
  }
  if (day.untimedWh > 0) parts.push(`Total includes ${(day.untimedWh / 1000).toFixed(2)} kWh the recorder couldn't place in a specific hour.`)
  return parts.length ? parts.join(' ') : null
}

/** Whether the device type string is an air conditioner (hourly data is AC-only). */
export const isAirconType = (type) => /air\s*_?conditioner/i.test(type || '')

const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0)
const minDate = (a, b) => (a < b ? a : b)

/**
 * The day range before (dir -1) or after (dir 1) { from, to }, never past
 * `max`. A range that starts on the 1st and covers its month (or runs to
 * today) steps by whole calendar months; any other range steps by its length.
 * Returns null when there is nothing after `max`.
 */
export function shiftDayRange({ from, to }, dir, max = startOfDay(new Date())) {
  const wholeMonth =
    from.getDate() === 1 && to.getMonth() === from.getMonth() && to.getFullYear() === from.getFullYear() &&
    (to.getDate() === endOfMonth(from).getDate() || +startOfDay(to) === +startOfDay(max))
  let next
  if (wholeMonth) {
    const start = addMonths(from, dir)
    next = { from: start, to: minDate(endOfMonth(start), max) }
  } else {
    const len = daysBetween(from, to)
    next = { from: addDays(from, dir * len), to: minDate(addDays(to, dir * len), max) }
  }
  return next.from > max ? null : next
}

/** The month range before / after { from, to } (first-of-month Dates), never past `max`'s month. */
export function shiftMonthRange({ from, to }, dir, max = startOfMonth(new Date())) {
  const len = monthsBetween(from, to)
  const next = { from: addMonths(from, dir * len), to: addMonths(to, dir * len) }
  if (next.from > max) return null
  if (next.to > max) next.to = startOfMonth(max)
  return next
}
