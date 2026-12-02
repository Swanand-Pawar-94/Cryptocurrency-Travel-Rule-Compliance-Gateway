export { positiveAmountError } from '../../utils/decimalAmount.js'

const DEMO_SENDER_IDENTIFIERS = ['ALPHA-DEMO-001', 'EXCHANGE-ALPHA']

export function getSendingVaspIdentifier(user, vasps = []) {
  if (user?.role === 'VASP') return vasps.find((vasp) => vasp.identifier === user.vasp_identifier && vasp.status === 'ACTIVE')?.identifier || ''
  if (user?.role !== 'ADMIN') return ''
  return DEMO_SENDER_IDENTIFIERS.find((identifier) => vasps.some((vasp) => vasp.identifier === identifier && vasp.status === 'ACTIVE')) || ''
}

export function eligibleReceivingVasps(vasps, sendingIdentifier) {
  if (!Array.isArray(vasps)) return []
  return vasps.filter((vasp) => vasp?.status === 'ACTIVE' && vasp.identifier && vasp.identifier !== sendingIdentifier)
}

export const initialTransactionForm = {
  receiver: '', asset: 'BTC', network: 'BITCOIN', amount: '', wallet: '', reference: '',
  originatorKind: 'natural', originatorFirst: '', originatorLast: '', originatorId: '', originatorLegalName: '', originatorCustomerNumber: '', originatorNationalId: '', originatorNationalType: 'TXID', originatorIdCountry: '', originatorCountry: '', originatorBirthDate: '', originatorBirthPlace: '', originatorAccountNumber: '', originatorAddressLine: '', originatorAddressType: 'HOME', originatorAddressCountry: '',
  beneficiaryKind: 'natural', beneficiaryFirst: '', beneficiaryLast: '', beneficiaryId: '', beneficiaryLegalName: '', beneficiaryCustomerNumber: '', beneficiaryNationalId: '', beneficiaryNationalType: 'TXID', beneficiaryIdCountry: '', beneficiaryCountry: '', beneficiaryBirthDate: '', beneficiaryBirthPlace: '', beneficiaryAccountNumber: '', beneficiaryAddressLine: '', beneficiaryAddressType: 'HOME', beneficiaryAddressCountry: '',
}

export function buildIdentity(form, prefix) {
  const addressLine = form[`${prefix}AddressLine`].trim()
  const geographicAddress = addressLine
    ? [{ addressType: form[`${prefix}AddressType`], country: form[`${prefix}AddressCountry`].toUpperCase(), addressLine: [addressLine] }]
    : undefined
  const nationalIdentifier = form[`${prefix}NationalId`].trim()
    ? { nationalIdentifier: form[`${prefix}NationalId`], nationalIdentifierType: form[`${prefix}NationalType`], ...(form[`${prefix}IdCountry`] ? { countryOfIssue: form[`${prefix}IdCountry`].toUpperCase() } : {}) }
    : undefined
  const person = form[`${prefix}Kind`] === 'legal'
    ? { legalPerson: { name: { nameIdentifier: [{ legalPersonName: form[`${prefix}LegalName`], legalPersonNameIdentifierType: 'LEGL' }] }, customerNumber: form[`${prefix}CustomerNumber`], ...(nationalIdentifier ? { nationalIdentification: nationalIdentifier } : {}), ...(geographicAddress ? { geographicAddress } : {}), ...(form[`${prefix}Country`] ? { countryOfRegistration: form[`${prefix}Country`].toUpperCase() } : {}) } }
    : { naturalPerson: { name: { nameIdentifier: [{ primaryIdentifier: form[`${prefix}Last`], secondaryIdentifier: form[`${prefix}First`], nameIdentifierType: 'LEGL' }] }, customerIdentification: form[`${prefix}Id`], ...(nationalIdentifier ? { nationalIdentification: nationalIdentifier } : {}), ...(geographicAddress ? { geographicAddress } : {}), ...(form[`${prefix}BirthDate`] ? { dateAndPlaceOfBirth: { dateOfBirth: form[`${prefix}BirthDate`], ...(form[`${prefix}BirthPlace`] ? { placeOfBirth: form[`${prefix}BirthPlace`] } : {}) } } : {}), ...(form[`${prefix}Country`] ? { countryOfResidence: form[`${prefix}Country`].toUpperCase() } : {}) } }
  return { ...person, ...(form[`${prefix}AccountNumber`].trim() ? { accountNumber: [form[`${prefix}AccountNumber`].trim()] } : {}) }
}

export function buildRequestPayload(form) {
  return {
    receiving_vasp_identifier: form.receiver,
    asset: form.asset,
    network: form.network.trim(),
    amount: form.amount,
    wallet_address: form.wallet,
    transaction_reference: form.reference,
    originator: buildIdentity(form, 'originator'),
    beneficiary: buildIdentity(form, 'beneficiary'),
  }
}
