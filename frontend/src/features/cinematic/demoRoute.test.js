import assert from 'node:assert/strict'
import test from 'node:test'
import { canInitiateAlphaDemo, selectAlphaDemoRoute } from './demoRoute.js'

const directory = [
  { identifier: 'ALPHA-DEMO-001', name: 'Exchange Alpha', status: 'ACTIVE' },
  { identifier: 'BETA-DEMO-001', name: 'Exchange Beta', status: 'ACTIVE' },
]

test('selects the provisioned Alpha to Beta API directory route for admin and Alpha members', () => {
  const adminRoute = selectAlphaDemoRoute({ role: 'ADMIN' }, directory)
  const alphaRoute = selectAlphaDemoRoute({ role: 'VASP', vasp_identifier: 'ALPHA-DEMO-001' }, directory)
  assert.deepEqual([adminRoute.sender.identifier, adminRoute.receiver.identifier], ['ALPHA-DEMO-001', 'BETA-DEMO-001'])
  assert.deepEqual([alphaRoute.sender.identifier, alphaRoute.receiver.identifier], ['ALPHA-DEMO-001', 'BETA-DEMO-001'])
  assert.equal(canInitiateAlphaDemo({ role: 'ADMIN' }, adminRoute), true)
  assert.equal(canInitiateAlphaDemo({ role: 'VASP', vasp_identifier: 'ALPHA-DEMO-001' }, alphaRoute), true)
  assert.equal(canInitiateAlphaDemo({ role: 'VASP', vasp_identifier: 'BETA-DEMO-001' }, adminRoute), false)
})

test('uses only an active directory receiver and never routes a VASP to itself', () => {
  const legacy = [
    { identifier: 'EXCHANGE-ALPHA', name: 'Exchange Alpha', status: 'ACTIVE' },
    { identifier: 'EXCHANGE-BETA', name: 'Exchange Beta', status: 'ACTIVE' },
  ]
  const route = selectAlphaDemoRoute({ role: 'ADMIN' }, legacy)
  assert.equal(route.receiver.identifier, 'EXCHANGE-BETA')
  assert.equal(selectAlphaDemoRoute({ role: 'ADMIN' }, [directory[0]]), null)
  assert.equal(selectAlphaDemoRoute({ role: 'VASP', vasp_identifier: 'BETA-DEMO-001' }, directory).receiver.identifier, 'BETA-DEMO-001')
  assert.equal(canInitiateAlphaDemo({ role: 'VASP', vasp_identifier: 'BETA-DEMO-001' }, selectAlphaDemoRoute({ role: 'VASP', vasp_identifier: 'BETA-DEMO-001' }, directory)), false)
  assert.equal(selectAlphaDemoRoute({ role: 'ADMIN' }, null), null)
})
