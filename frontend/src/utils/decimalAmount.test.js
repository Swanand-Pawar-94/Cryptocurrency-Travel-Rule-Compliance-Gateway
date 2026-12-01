import assert from 'node:assert/strict'
import test from 'node:test'
import { positiveAmountError } from './decimalAmount.js'

test('accepts positive decimal amounts without floating point conversion', () => {
  for (const value of ['0.0000000001', '1.0000000000', '12345678901234.1234567890']) {
    assert.equal(positiveAmountError(value), null)
  }
})

test('rejects zero, malformed, negative, and out-of-range decimal amounts', () => {
  for (const value of ['', '0', '0.0000000000', '-0.1', 'Infinity', 'NaN', '1e-8', '1.00000000001', '123456789012345']) {
    assert.notEqual(positiveAmountError(value), null, `${value} should be rejected`)
  }
})
