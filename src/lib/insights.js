// Data shaping for AI Insights: which period the AI analyses, and the
// shapes CopilotKit's readable context and saved chats use.
import { parseKey, startOfMonth, ymd } from './energy.js'
import { fmtDate, fmtMonth } from './format.js'

/**
 * The analysis period: the last daily/monthly range viewed on the Energy page
 * (deviceStore), else this month so far.
 * → { period: 'DAILY' | 'MONTHLY', startDate, endDate } (YYYYMMDD / YYYYMM)
 */
export function analysisParams(range, period, today = new Date()) {
  if (range?.startDate && range?.endDate) {
    return { period: period === 'MONTHLY' ? 'MONTHLY' : 'DAILY', startDate: range.startDate, endDate: range.endDate }
  }
  return { period: 'DAILY', startDate: ymd(startOfMonth(today)), endDate: ymd(today) }
}

/** "Dec 1, 2026 – Dec 10, 2026" or "Jan 2026 – Dec 2026" (one end if equal). */
export function periodLabel(params) {
  if (!params) return ''
  const fmt = params.period === 'MONTHLY' ? fmtMonth : fmtDate
  const a = fmt(parseKey(params.startDate))
  const b = fmt(parseKey(params.endDate))
  return a === b ? a : `${a} – ${b}`
}

/** Per-day/month usage for the AI: [{ date: 'MM/DD' | 'YYYY/MM', kwh: '1.23' }]. */
export function usageForAi(points, period) {
  return (points || []).map((p) => ({
    date: period === 'MONTHLY' ? `${p.key.slice(0, 4)}/${p.key.slice(4, 6)}` : `${p.key.slice(4, 6)}/${p.key.slice(6, 8)}`,
    kwh: (p.wh / 1000).toFixed(2),
  }))
}

/** Recent saved chats the AI may recall (5 newest, last 30 messages each). */
export const pastSessionsForAi = (sessions) =>
  (sessions || []).slice(0, 5).map((s) => ({ period: s.period, savedAt: s.savedAt, messages: (s.messages || []).slice(-30) }))

/** Firestore record for a chat; null when there's no exchange worth keeping. */
export function chatRecord(messages, { period, deviceName, now = new Date() } = {}) {
  if (!messages || messages.length < 2) return null
  return {
    messages,
    preview: messages.find((m) => m.role === 'model')?.text?.slice(0, 100) || '',
    period: period || '',
    deviceName: deviceName || '',
    savedAt: now.toISOString(),
  }
}

/** Title for a saved chat in the history list: its first question. */
export function chatTitle(session) {
  const q = session?.messages?.find((m) => m.role === 'user')?.text?.trim()
  if (!q) return session?.preview || 'Chat'
  return q.length > 80 ? `${q.slice(0, 80)}…` : q
}
