import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveTopbarTitle } from './topbarTitles.js'

test('topbar titles describe receiver, exchange creation, profile, and admin routes', () => {
  assert.deepEqual(resolveTopbarTitle('/received'), ['Received requests', 'Workflow'])
  assert.deepEqual(resolveTopbarTitle('/transactions/new'), ['New exchange', 'Workflow'])
  assert.deepEqual(resolveTopbarTitle('/transactions/request-123'), ['Transaction detail', 'Workflow'])
  assert.deepEqual(resolveTopbarTitle('/vasps/exchange-alpha'), ['VASP profile', 'Directory'])
  assert.deepEqual(resolveTopbarTitle('/admin/users'), ['User management', 'Administration'])
})

test('unknown routes do not inherit the transaction detail title', () => {
  assert.deepEqual(resolveTopbarTitle('/unknown'), ['Gateway console', 'Northstar'])
})
