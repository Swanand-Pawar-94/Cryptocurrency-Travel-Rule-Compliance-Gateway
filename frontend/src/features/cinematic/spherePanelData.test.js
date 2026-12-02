import assert from 'node:assert/strict'
import test from 'node:test'
import { apiVaspRows, spherePanelSource } from './spherePanelData.js'

test('live sphere panels never substitute fabricated records when API data is unavailable', () => {
  const unavailable = { loading: false, user: null, analytics: null, requests: null, vasps: null, audit: null }
  assert.equal(spherePanelSource('analytics', unavailable), 'UNAVAILABLE')
  assert.equal(spherePanelSource('transactions', unavailable), 'UNAVAILABLE')
  assert.equal(spherePanelSource('vasps', unavailable), 'UNAVAILABLE')
  assert.equal(apiVaspRows(unavailable), null)
})

test('an empty API directory remains an honest empty result and returned rows stay API sourced', () => {
  const empty = { loading: false, user: { role: 'VASP' }, analytics: {}, requests: [], vasps: [], audit: null }
  assert.equal(spherePanelSource('vasps', empty), 'API')
  assert.deepEqual(apiVaspRows(empty), [])
  const populated = { ...empty, vasps: [{ identifier: 'BETA-DEMO-001', status: 'ACTIVE' }] }
  assert.equal(spherePanelSource('network', populated), 'API')
  assert.deepEqual(apiVaspRows(populated), populated.vasps)
})

test('loading, modeled, session, and restricted panels report their correct source', () => {
  const loading = { loading: true, user: { role: 'VASP' }, analytics: null, requests: null, vasps: null, audit: null }
  assert.equal(spherePanelSource('analytics', loading), 'SYNC')
  assert.equal(spherePanelSource('ivms', loading), 'MODEL')
  assert.equal(spherePanelSource('security', loading), 'SESSION')
  assert.equal(spherePanelSource('audit', loading), 'RESTRICTED')
})
