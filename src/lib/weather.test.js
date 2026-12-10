import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeQueries, weatherDesc } from './weather.js'

test('weather helpers', () => {
  assert.equal(weatherDesc(0), 'Clear sky')
  assert.equal(weatherDesc(61), 'Rainy')
  assert.equal(weatherDesc(95), 'Thunderstorm')
  assert.deepEqual(placeQueries('Tarlac City, Tarlac'), ['Tarlac City, Tarlac', 'Tarlac City'])
  assert.deepEqual(placeQueries('Manila'), ['Manila'])
  assert.deepEqual(placeQueries(''), [])
})
