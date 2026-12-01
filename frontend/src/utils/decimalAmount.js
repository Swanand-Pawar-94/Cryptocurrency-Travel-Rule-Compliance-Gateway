const INVALID_AMOUNT = 'Enter a positive decimal with up to 14 integer digits and 10 fractional digits.'
const SCALE = 10n ** 10n

/** Validate a request amount without converting it through binary floating point. */
export function positiveAmountError(value) {
  const text = String(value ?? '').trim()
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text)
  if (!match) return INVALID_AMOUNT

  const integerPart = match[1].replace(/^0+(?=\d)/, '')
  const fractionalPart = match[2] ?? ''
  if (integerPart.length > 14 || fractionalPart.length > 10) return INVALID_AMOUNT

  const scaled = BigInt(integerPart) * SCALE + BigInt(fractionalPart.padEnd(10, '0') || '0')
  return scaled > 0n ? null : INVALID_AMOUNT
}
