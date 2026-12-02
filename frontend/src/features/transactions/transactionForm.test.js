import assert from 'node:assert/strict'
import test from 'node:test'
import { buildIdentity, buildRequestPayload, eligibleReceivingVasps, getSendingVaspIdentifier, initialTransactionForm, positiveAmountError } from './transactionForm.js'
import { amount } from '../../utils/format.js'

test('maps natural person and transaction form values to the API contract', () => {
  const form = {
    ...initialTransactionForm,
    receiver: 'EXCHANGE-BETA',
    amount: '1.25',
    network: 'BITCOIN ',
    wallet: 'fictional-wallet-address',
    reference: 'demo-ref-01',
    originatorFirst: 'Demo',
    originatorLast: 'Originator',
    originatorId: 'DEMO-ORIGINATOR',
    originatorAddressLine: '123 Example Street',
    originatorAddressCountry: 'us',
    originatorAccountNumber: '  ACCOUNT-1  ',
    beneficiaryKind: 'legal',
    beneficiaryLegalName: 'Demo Beneficiary LLC',
    beneficiaryCustomerNumber: 'BETA-DEMO-1',
    beneficiaryCountry: 'gb',
  }
  assert.equal(positiveAmountError(form.amount), null)
  assert.deepEqual(buildRequestPayload(form), {
    receiving_vasp_identifier: 'EXCHANGE-BETA',
    asset: 'BTC',
    network: 'BITCOIN',
    amount: '1.25',
    wallet_address: 'fictional-wallet-address',
    transaction_reference: 'demo-ref-01',
    originator: {
      naturalPerson: {
        name: { nameIdentifier: [{ primaryIdentifier: 'Originator', secondaryIdentifier: 'Demo', nameIdentifierType: 'LEGL' }] },
        customerIdentification: 'DEMO-ORIGINATOR',
        geographicAddress: [{ addressType: 'HOME', country: 'US', addressLine: ['123 Example Street'] }],
      },
      accountNumber: ['ACCOUNT-1'],
    },
    beneficiary: {
      legalPerson: {
        name: { nameIdentifier: [{ legalPersonName: 'Demo Beneficiary LLC', legalPersonNameIdentifierType: 'LEGL' }] },
        customerNumber: 'BETA-DEMO-1',
        countryOfRegistration: 'GB',
      },
    },
  })
})

test('rejects zero, negative, and non-finite amounts before opening confirmation', () => {
  for (const value of ['', '0', '-0.1', 'Infinity', 'NaN']) {
    assert.notEqual(positiveAmountError(value), null)
  }
})

test('maps optional natural person identifiers and birth details', () => {
  const form = {
    ...initialTransactionForm,
    originatorFirst: 'Demo',
    originatorLast: 'Person',
    originatorId: 'CUSTOMER-2',
    originatorNationalId: 'ID-2',
    originatorNationalType: 'CCPT',
    originatorIdCountry: 'ca',
    originatorBirthDate: '1990-01-01',
    originatorBirthPlace: 'Example City',
    originatorCountry: 'ca',
  }
  assert.deepEqual(buildIdentity(form, 'originator').naturalPerson, {
    name: { nameIdentifier: [{ primaryIdentifier: 'Person', secondaryIdentifier: 'Demo', nameIdentifierType: 'LEGL' }] },
    customerIdentification: 'CUSTOMER-2',
    nationalIdentification: { nationalIdentifier: 'ID-2', nationalIdentifierType: 'CCPT', countryOfIssue: 'CA' },
    dateAndPlaceOfBirth: { dateOfBirth: '1990-01-01', placeOfBirth: 'Example City' },
    countryOfResidence: 'CA',
  })
})

test('displays large decimal amounts without converting them through binary floating point', () => {
  const rendered = amount('12345678901234.1234567890', 'BTC')
  assert.equal(rendered.split(' ').at(-1), 'BTC')
  assert.match(rendered, /\.123456789 BTC$/)
  assert.equal(rendered.slice(0, rendered.indexOf('.')).replace(/\D/g, ''), '12345678901234')
})

test('receiving VASP choices include only active peers and exclude the sending VASP', () => {
  const directory = [
    { identifier: 'ALPHA-DEMO-001', status: 'ACTIVE' },
    { identifier: 'BETA-DEMO-001', status: 'ACTIVE' },
    { identifier: 'GAMMA-DEMO-001', status: 'PENDING' },
  ]
  assert.equal(getSendingVaspIdentifier({ role: 'VASP', vasp_identifier: 'ALPHA-DEMO-001' }, directory), 'ALPHA-DEMO-001')
  assert.deepEqual(eligibleReceivingVasps(directory, 'ALPHA-DEMO-001').map((vasp) => vasp.identifier), ['BETA-DEMO-001'])
  assert.deepEqual(eligibleReceivingVasps(directory, ''), ['ALPHA-DEMO-001', 'BETA-DEMO-001'].map((identifier) => directory.find((vasp) => vasp.identifier === identifier)))
  assert.equal(getSendingVaspIdentifier({ role: 'VASP', vasp_identifier: 'ALPHA-DEMO-001' }, [directory[2]]), '')
})

test('administrator sender selection follows an active provisioned Alpha or legacy local Alpha', () => {
  assert.equal(getSendingVaspIdentifier({ role: 'ADMIN' }, [
    { identifier: 'ALPHA-DEMO-001', status: 'ACTIVE' },
    { identifier: 'EXCHANGE-ALPHA', status: 'ACTIVE' },
  ]), 'ALPHA-DEMO-001')
  assert.equal(getSendingVaspIdentifier({ role: 'ADMIN' }, [
    { identifier: 'EXCHANGE-ALPHA', status: 'ACTIVE' },
  ]), 'EXCHANGE-ALPHA')
  assert.equal(getSendingVaspIdentifier({ role: 'ADMIN' }, []), '')
})
