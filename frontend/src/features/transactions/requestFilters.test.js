import assert from 'node:assert/strict'
import test from 'node:test'
import { buildRequestParams, PAGE_SIZE } from './requestFilters.js'

test('request filters send only active filters with exact backend parameter names', () => {
  assert.deepEqual(buildRequestParams({
    search: '  travel ref  ', status: 'REVIEW_REQUIRED', direction: 'RECEIVED', riskBand: 'HIGH',
    sendingVasp: 'EXCHANGE-ALPHA', receivingVasp: 'EXCHANGE-BETA', asset: 'btc',
    createdFrom: '2026-11-01', createdTo: '2026-11-22', sortBy: 'risk_score', sortOrder: 'asc',
  }, 25), {
    limit: PAGE_SIZE, offset: 25, sort_by: 'risk_score', sort_order: 'asc', search: 'travel ref', status: 'REVIEW_REQUIRED',
    direction: 'RECEIVED', risk_band: 'HIGH', sending_vasp_identifier: 'EXCHANGE-ALPHA',
    receiving_vasp_identifier: 'EXCHANGE-BETA', asset: 'BTC', created_from: '2026-11-01', created_to: '2026-11-22',
  })
})

test('default and ALL filters do not narrow the request list', () => {
  assert.deepEqual(buildRequestParams({ status: 'ALL', direction: 'ALL', riskBand: 'ALL', asset: '  ' }), {
    limit: PAGE_SIZE, offset: 0, sort_by: 'created_at', sort_order: 'desc',
  })
})
