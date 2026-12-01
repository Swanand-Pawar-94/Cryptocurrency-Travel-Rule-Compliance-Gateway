export const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

export const FINDING_RULES = {
  HIGH_VALUE_REVIEW: {
    category: 'Amount threshold',
    guidance: 'Review this request against the organization’s configured escalation procedure and record the operator decision. The threshold signal is local and is not an AML determination.',
  },
  UNSPECIFIED_NETWORK: {
    category: 'Asset and network compatibility',
    guidance: 'Confirm the intended network with the counterparty before continuing the information exchange. The gateway cannot infer a network from the asset.',
  },
  UNRECOGNIZED_NETWORK: {
    category: 'Asset and network compatibility',
    guidance: 'Verify the network identifier and the locally configured interoperability catalog with an administrator or counterparty.',
  },
  UNRECOGNIZED_ASSET: {
    category: 'Asset and network compatibility',
    guidance: 'Verify the asset identifier and the locally configured interoperability catalog with an administrator or counterparty.',
  },
}

export function scoreBand(score) {
  if (score == null || !Number.isFinite(Number(score))) return null
  const value = Number(score)
  if (value < 25) return 'LOW'
  if (value < 55) return 'MEDIUM'
  if (value < 80) return 'HIGH'
  return 'CRITICAL'
}

export function findingGuidance(finding) {
  return FINDING_RULES[finding?.finding_type]?.guidance || 'Review the stored rule explanation and follow the organization’s documented review process. No automatic action is taken.'
}

export function categoryForFindingType(type) {
  return FINDING_RULES[type]?.category || 'Other stored rule'
}
