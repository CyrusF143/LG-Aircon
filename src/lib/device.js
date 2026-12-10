// Turn LG's raw device state into display values. Pure (see device.test.js).

/** "AIR_DRY" → "Air dry", "POWER" → "Power". */
export function humanize(value) {
  if (value == null || value === '') return ''
  const s = String(value).replace(/_/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/**
 * LG state → { power, mode, runState, current, target, unit, fan, fanStep, display }.
 * `power` is true / false, or null when LG doesn't say.
 */
export function describeState(state) {
  if (!state) return null
  const op = state.operation?.airConOperationMode
  const t = state.temperature || {}
  return {
    power: op === 'POWER_ON' ? true : op === 'POWER_OFF' ? false : null,
    mode: humanize(state.airConJobMode?.currentJobMode),
    runState: humanize(state.runState?.currentState),
    current: num(t.currentTemperature),
    target: num(t.targetTemperature),
    unit: t.unit === 'F' ? 'F' : 'C',
    fan: humanize(state.airFlow?.windStrength),
    fanStep: num(state.airFlow?.windStep),
    display: typeof state.display?.light === 'boolean' ? state.display.light : null,
  }
}

/** "airConJobMode" → "Air con job mode", "windStrength" → "Wind strength". */
export function camelLabel(key) {
  return humanize(String(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2'))
}

function formatValue(v) {
  if (typeof v === 'boolean') return v ? 'On' : 'Off'
  if (typeof v === 'number') return String(v)
  if (Array.isArray(v)) return v.map(formatValue).filter(Boolean).join(', ')
  if (typeof v === 'string') return /^[A-Z0-9_]+$/.test(v) && /[A-Z]/.test(v) ? humanize(v) : v
  return ''
}

/**
 * Every reading in LG's state, grouped by its top-level key:
 * [{ key, label, rows: [{ key, label, value }] }]. Nested objects flatten
 * into "Parent · child" labels; empty values are skipped.
 */
export function stateGroups(state) {
  if (!state || typeof state !== 'object') return []
  const groups = []
  for (const [key, val] of Object.entries(state)) {
    const rows = []
    const walk = (obj, prefix) => {
      for (const [k, v] of Object.entries(obj)) {
        const label = prefix ? `${prefix} · ${camelLabel(k)}` : camelLabel(k)
        if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, label)
        else {
          const value = formatValue(v)
          if (value !== '') rows.push({ key: `${key}.${prefix}${k}`, label, value })
        }
      }
    }
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
    if (isObj(val)) walk(val, '')
    // A list of objects (e.g. temperatures per unit): one block of rows each,
    // labelled by its unit (°C / °F) or position.
    else if (Array.isArray(val) && val.some(isObj)) {
      val.forEach((item, i) => {
        if (!isObj(item)) return
        const { unit, ...rest } = item
        walk(unit && Object.keys(rest).length ? rest : item, unit ? `°${unit}` : `#${i + 1}`)
      })
    } else if (formatValue(val) !== '') rows.push({ key, label: camelLabel(key), value: formatValue(val) })
    if (rows.length) groups.push({ key, label: camelLabel(key), rows })
  }
  return groups
}
