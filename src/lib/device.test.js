import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeState, humanize } from './device.js'

test('describeState reads LG state', () => {
  const s = describeState({
    operation: { airConOperationMode: 'POWER_ON' },
    airConJobMode: { currentJobMode: 'AIR_DRY' },
    temperature: { currentTemperature: 26.5, targetTemperature: 24, unit: 'C' },
    airFlow: { windStrength: 'HIGH', windStep: 3 },
    display: { light: false },
  })
  assert.deepEqual(s, { power: true, mode: 'Air dry', runState: '', current: 26.5, target: 24, unit: 'C', fan: 'High', fanStep: 3, display: false })
  assert.equal(describeState({}).power, null)
  assert.equal(describeState({ operation: { airConOperationMode: 'POWER_OFF' } }).power, false)
  assert.equal(describeState(null), null)
  assert.equal(humanize('AUTO'), 'Auto')
})

test('stateGroups flattens LG state for the readings grid', async () => {
  const { stateGroups, camelLabel } = await import('./device.js')
  assert.equal(camelLabel('airConJobMode'), 'Air con job mode')
  const g = stateGroups({
    temperature: { currentTemperature: 26, unit: 'C' },
    airFlow: { windStrength: 'HIGH', detail: { swing: true } },
    empty: {},
    timer: { relativeHourToStart: null },
  })
  assert.deepEqual(g.map((x) => x.label), ['Temperature', 'Air flow'])
  assert.deepEqual(g[1].rows.map((r) => [r.label, r.value]), [['Wind strength', 'High'], ['Detail · Swing', 'On']])
  assert.deepEqual(stateGroups(null), [])
})
