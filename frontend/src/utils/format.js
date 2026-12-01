export const dateTime = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
export const shortId = (value = '') => value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value || '—'
export const amount = (value, asset) => {
  const raw = String(value ?? 0)
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw)
  if (!match) return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(Number(value || 0))} ${asset || ''}`.trim()
  const integer = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(BigInt(match[2]))
  const fraction = (match[3] || '').replace(/0+$/, '')
  const decimalSeparator = new Intl.NumberFormat().formatToParts(1.1).find((part) => part.type === 'decimal')?.value || '.'
  return `${match[1]}${integer}${fraction ? `${decimalSeparator}${fraction}` : ''} ${asset || ''}`.trim()
}
export const titleCase = (value = '') => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
