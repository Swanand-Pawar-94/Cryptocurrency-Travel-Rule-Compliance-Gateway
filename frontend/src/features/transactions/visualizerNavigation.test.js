import assert from 'node:assert/strict'
import test from 'node:test'
import { EXCHANGE_VISUALIZER_PATH, EXCHANGE_VISUALIZER_REQUEST_LIMIT, getInitialVisualizerRequestId, getVisualizerReturnPath } from './visualizerNavigation.js'

test('visualizer back navigation returns to the internal page and query where it was opened', () => {
  assert.equal(getVisualizerReturnPath({ from: '/transactions?status=REVIEW_REQUIRED' }), '/transactions?status=REVIEW_REQUIRED')
})

test('visualizer back navigation uses the dashboard for missing or unsafe history', () => {
  for (const state of [null, {}, { from: 'https://example.invalid' }, { from: '//example.invalid/path' }, { from: '/\\example.invalid' }, { from: EXCHANGE_VISUALIZER_PATH }, { from: '/login' }]) {
    assert.equal(getVisualizerReturnPath(state), '/dashboard')
  }
})

test('the request picker reuses a bounded page of backend-visible exchange records', () => {
  assert.equal(EXCHANGE_VISUALIZER_PATH, '/exchange-visualizer')
  assert.equal(EXCHANGE_VISUALIZER_REQUEST_LIMIT, 100)
})

test('the request picker prefers the requested exchange and otherwise chooses the first API row', () => {
  const rows = [{ request_id: 'visible-a' }, { request_id: 'visible-b' }]
  assert.equal(getInitialVisualizerRequestId(rows, 'requested-record'), 'requested-record')
  assert.equal(getInitialVisualizerRequestId(rows), 'visible-a')
  assert.equal(getInitialVisualizerRequestId([]), '')
})
