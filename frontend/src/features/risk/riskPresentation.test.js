import assert from 'node:assert/strict'
import test from 'node:test'
import { categoryForFindingType, findingGuidance, scoreBand } from './riskPresentation.js'

test('score bands match the persisted backend thresholds', () => {
  assert.equal(scoreBand(null), null)
  assert.equal(scoreBand(0), 'LOW')
  assert.equal(scoreBand(24), 'LOW')
  assert.equal(scoreBand(25), 'MEDIUM')
  assert.equal(scoreBand(54), 'MEDIUM')
  assert.equal(scoreBand(55), 'HIGH')
  assert.equal(scoreBand(79), 'HIGH')
  assert.equal(scoreBand(80), 'CRITICAL')
})

test('finding views only assign remediation guidance to known deterministic rules', () => {
  assert.equal(categoryForFindingType('HIGH_VALUE_REVIEW'), 'Amount threshold')
  assert.match(findingGuidance({ finding_type: 'UNRECOGNIZED_NETWORK' }), /catalog/)
  assert.match(findingGuidance({ finding_type: 'UNMODELED_RULE' }), /stored rule explanation/)
})
