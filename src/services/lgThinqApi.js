// LG ThinQ Connect API (public PAT API), called straight from the browser with
// the user's Personal Access Token. Same endpoint and client headers the
// old app used.

const BASE_URL = 'https://api-kic.lgthinq.com'
const CLIENT_ID = 'quasar-dashboard-001'
const API_KEY = 'v6GFvkweNo7DK7yD3ylIZ9w52aKBU0eJ7wLXkSR3'

const messageId = () => Math.random().toString(36).substring(2, 24)

async function request(path, { patToken, country }) {
  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${patToken}`,
        'x-message-id': messageId(),
        'x-country': country,
        'x-client-id': CLIENT_ID,
        'x-api-key': API_KEY,
      },
    })
  } catch {
    throw Object.assign(new Error("Couldn't reach LG ThinQ. Check your connection."), { kind: 'network' })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.error) {
    const err = new Error(data.error?.message || `LG ThinQ error (HTTP ${res.status})`)
    // 401/403: the PAT is wrong, expired or for another country.
    err.kind = res.status === 401 || res.status === 403 ? 'auth' : 'server'
    throw err
  }
  return data.response
}

export const lgThinqApi = {
  /** Devices on the LG account: [{ deviceId, deviceInfo: { alias, deviceType, modelName, reportable } }]. */
  async listDevices(credentials) {
    const list = await request('/devices', credentials)
    if (!Array.isArray(list)) throw Object.assign(new Error('Unexpected answer from LG ThinQ'), { kind: 'server' })
    return list
  },

  /** Live device state (temperature, airConJobMode, airFlow, operation, runState, ...). */
  async deviceState(credentials, deviceId) {
    const state = await request(`/devices/${encodeURIComponent(deviceId)}/state`, credentials)
    if (!state || typeof state !== 'object') throw Object.assign(new Error('Unexpected answer from LG ThinQ'), { kind: 'server' })
    return state
  },

  /**
   * Energy use per day or month, in Wh: [{ usedDate: 'YYYYMMDD' | 'YYYYMM', energyUsage }].
   * period 'DAILY' takes YYYYMMDD dates (at most 32 days); 'MONTHLY' takes YYYYMM.
   */
  async energyUsage(credentials, deviceId, { period, startDate, endDate }) {
    const q = new URLSearchParams({ period, startDate, endDate })
    const res = await request(`/devices/energy/${encodeURIComponent(deviceId)}/usage?${q}`, credentials)
    return res?.result?.dataList || []
  },
}
