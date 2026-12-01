import assert from 'node:assert/strict'
import test from 'node:test'
import { getBackendWorkflowEvents, getWorkflowStatus, shouldPollWorkflowStatus } from './backendWorkflow.js'

test('workflow timeline contains only server-returned lifecycle events', () => {
  const history = [
    { from: null, to: 'INITIATED', at: '2026-11-23T10:00:00+00:00', note: 'Created' },
    { from: 'INITIATED', to: 'VALIDATING', at: '2026-11-23T10:00:01+00:00', note: 'Validated' },
    { from: 'VALIDATING', to: 'TRANSMITTED', at: '2026-11-23T10:00:02+00:00', note: 'Delivered' },
  ]
  assert.deepEqual(getBackendWorkflowEvents({ history: [...history, null, { from: 'x' }] }), history)
  assert.deepEqual(getBackendWorkflowEvents({}), [])
})

test('current status prefers request detail and falls back to the create response', () => {
  assert.equal(getWorkflowStatus({ status: 'ACKNOWLEDGED' }, { status: 'TRANSMITTED' }), 'ACKNOWLEDGED')
  assert.equal(getWorkflowStatus(null, { status: 'TRANSMITTED' }), 'TRANSMITTED')
  assert.equal(getWorkflowStatus(null, null), null)
})

test('only server states that can receive a later workflow decision are polled', () => {
  for (const status of ['TRANSMITTED', 'REVIEW_REQUIRED', 'ACKNOWLEDGED']) assert.equal(shouldPollWorkflowStatus(status), true)
  for (const status of ['INITIATED', 'VALIDATING', 'REJECTED', 'COMPLETED', null]) assert.equal(shouldPollWorkflowStatus(status), false)
})
