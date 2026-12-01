import test from 'node:test'
import assert from 'node:assert/strict'
import { isDemoMode } from './demoMode.js'

test('demo badge is enabled only by the explicit Vite demo mode value', () => {
  assert.equal(isDemoMode('true'), true)
  assert.equal(isDemoMode('false'), false)
  assert.equal(isDemoMode(undefined), false)
  assert.equal(isDemoMode('1'), false)
})
