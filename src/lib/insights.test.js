import test from 'node:test'
import assert from 'node:assert/strict'
import { analysisParams, chatRecord, chatTitle, pastSessionsForAi, periodLabel, usageForAi } from './insights.js'

test('analysisParams uses the stored range, else this month', () => {
  assert.deepEqual(analysisParams({ startDate: '202601', endDate: '202612' }, 'MONTHLY'), {
    period: 'MONTHLY',
    startDate: '202601',
    endDate: '202612',
  })
  assert.deepEqual(analysisParams(null, 'MONTHLY', new Date(2026, 11, 10)), {
    period: 'DAILY',
    startDate: '20261201',
    endDate: '20261210',
  })
})

test('periodLabel formats days and months', () => {
  assert.equal(periodLabel({ period: 'DAILY', startDate: '20261201', endDate: '20261210' }), 'Dec 1, 2026 – Dec 10, 2026')
  assert.equal(periodLabel({ period: 'MONTHLY', startDate: '202612', endDate: '202612' }), 'Dec 2026')
  assert.equal(periodLabel(null), '')
})

test('usageForAi keeps the legacy shape', () => {
  const points = [{ key: '20261201', wh: 1234 }]
  assert.deepEqual(usageForAi(points, 'DAILY'), [{ date: '12/01', kwh: '1.23' }])
  assert.deepEqual(usageForAi([{ key: '202612', wh: 500 }], 'MONTHLY'), [{ date: '2026/12', kwh: '0.50' }])
})

test('chatRecord needs an exchange and previews the first answer', () => {
  assert.equal(chatRecord([{ role: 'user', text: 'hi' }]), null)
  const now = new Date('2026-12-10T00:00:00Z')
  const r = chatRecord(
    [
      { role: 'user', text: 'Why so high?' },
      { role: 'model', text: 'Because it was hot.' },
    ],
    { period: 'Dec 2026', deviceName: 'Bedroom', now },
  )
  assert.equal(r.preview, 'Because it was hot.')
  assert.equal(r.savedAt, '2026-12-10T00:00:00.000Z')
  assert.equal(r.deviceName, 'Bedroom')
})

test('pastSessionsForAi and chatTitle', () => {
  const sessions = Array.from({ length: 7 }, (_, i) => ({ period: `p${i}`, savedAt: 's', messages: Array(40).fill({ role: 'user', text: 'x' }) }))
  const out = pastSessionsForAi(sessions)
  assert.equal(out.length, 5)
  assert.equal(out[0].messages.length, 30)
  assert.equal(chatTitle({ messages: [{ role: 'user', text: '  Tips?  ' }] }), 'Tips?')
  assert.equal(chatTitle({ preview: 'Old summary', messages: [] }), 'Old summary')
})
