import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceExchangeSimulation,
  EXCHANGE_SIMULATION_STAGES,
  IDLE_SIMULATION,
  startExchangeSimulation,
} from './publicSimulation.js'

test('public exchange simulation advances through the fixed six stages and completes deterministically', () => {
  let state = startExchangeSimulation()
  assert.deepEqual(state, { status: 'running', activeStage: 0 })
  const observed = [EXCHANGE_SIMULATION_STAGES[state.activeStage].id]
  while (state.status === 'running') {
    state = advanceExchangeSimulation(state)
    if (state.status === 'running') observed.push(EXCHANGE_SIMULATION_STAGES[state.activeStage].id)
  }
  assert.deepEqual(observed, ['initiate', 'validate', 'standardize', 'encrypt', 'transmit', 'acknowledge'])
  assert.deepEqual(state, { status: 'complete', activeStage: 5 })
  assert.equal(advanceExchangeSimulation(state), state)
})

test('starting the public demo does not mutate the reusable idle state', () => {
  assert.deepEqual(IDLE_SIMULATION, { status: 'idle', activeStage: -1 })
  assert.notEqual(startExchangeSimulation(), IDLE_SIMULATION)
})
