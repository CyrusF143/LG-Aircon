// Shared display formatting for the new UI. Pure functions, no Vue imports,
// so they run under `node --test` (see format.test.js).

export const LOCALE = 'en-PH'
/** Shown wherever a value is missing. */
export const DASH = '—'

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

/** Plain number with fixed decimals and thousands separators. */
export function fmtNumber(value, digits = 0) {
  if (!isNum(value)) return DASH
  return value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** kWh from a kWh value, e.g. 12.3456 → "12.35". */
export function fmtKwh(kwh, digits = 2) {
  return fmtNumber(kwh, digits)
}

/** kWh from a Wh value, e.g. 1234 → "1.23" (matches the legacy `kwh()` helper). */
export function whToKwh(wh, digits = 2) {
  return isNum(wh) ? fmtNumber(wh / 1000, digits) : DASH
}

/** Philippine peso, e.g. 1234.5 → "₱1,234.50". */
export function fmtPeso(amount, digits = 2) {
  if (!isNum(amount)) return DASH
  return `${amount < 0 ? '−' : ''}₱${fmtNumber(Math.abs(amount), digits)}`
}

/** Percentage from a 0–100 number. */
export function fmtPercent(value, digits = 0) {
  return isNum(value) ? `${fmtNumber(value, digits)}%` : DASH
}

/** Temperature, e.g. (24, 'C') → "24°C". */
export function fmtTemp(value, unit = 'C') {
  return isNum(value) ? `${fmtNumber(value, Number.isInteger(value) ? 0 : 1)}°${unit}` : DASH
}

/**
 * Split a formatted figure into value and unit for the <Figure> component,
 * e.g. splitFigure(12.3, 'kWh') → { value: '12.30', unit: 'kWh' }.
 */
export function splitFigure(value, unit, digits = 2) {
  return { value: fmtNumber(value, digits), unit: isNum(value) ? unit : '' }
}

/** Hour of day: 0 → "12 AM", 13 → "1 PM". */
export function fmtHour(h) {
  return `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`
}

/** Short hour for chart axes: 0 → "12a", 13 → "1p". */
export function fmtHourShort(h) {
  return `${h % 12 || 12}${h % 24 < 12 ? 'a' : 'p'}`
}

/** Hour range: 13 → "1 PM–2 PM". */
export function fmtHourRange(h) {
  return `${fmtHour(h)}–${fmtHour(h + 1)}`
}

/** Parse "YYYY-MM-DD" or "YYYY/MM/DD" (or a Date) as a local date. */
export function toDate(value) {
  if (value instanceof Date) return value
  if (typeof value !== 'string') return null
  // Full ISO timestamp ("2026-12-10T03:15:00.000Z"): a moment, shown in local time.
  if (value.includes('T')) {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const parts = value.split(/[-/]/).map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return null
  const [y, m = 1, d = 1] = parts
  return new Date(y, m - 1, d)
}

/** "Dec 10, 2026". */
export function fmtDate(value) {
  const d = toDate(value)
  return d ? d.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' }) : DASH
}

/** "Dec 2026". */
export function fmtMonth(value) {
  const d = toDate(value)
  return d ? d.toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' }) : DASH
}

/** "Dec 10, 2026, 02:30 PM" from an ISO timestamp. */
export function fmtDateTime(iso) {
  if (!iso) return DASH
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return DASH
  return d.toLocaleDateString(LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * A saved bill's date range, stored as "YYYY/MM/DD – YYYY/MM/DD" (daily) or
 * "YYYY/MM – YYYY/MM" (monthly). Same output as the legacy formatDateRange.
 */
export function fmtDateRange(range) {
  if (!range) return ''
  const part = (p) => {
    const n = p.split('/').length
    if (n === 3) return fmtDate(p)
    if (n === 2) return fmtMonth(p)
    return p
  }
  return range
    .split(/\s*[–-]\s*(?=\d{4}\/)/)
    .map((p) => part(p.trim()))
    .join(' – ')
}

/** "just now", "5 min ago", "2 h ago", "3 d ago". */
export function fmtAgo(timestamp, now = Date.now()) {
  const t = typeof timestamp === 'number' ? timestamp : Date.parse(timestamp)
  if (!Number.isFinite(t)) return DASH
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

/** LG device type: "DEVICE_AIR_CONDITIONER" → "Air Conditioner". */
export function fmtDeviceType(type) {
  if (!type) return ''
  return type
    .replace('DEVICE_', '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (l) => l.toUpperCase())
}
