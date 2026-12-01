export const EXCHANGE_VISUALIZER_PATH = '/exchange-visualizer'
export const EXCHANGE_VISUALIZER_REQUEST_LIMIT = 100

export function getVisualizerReturnPath(locationState) {
  const from = locationState?.from
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return '/dashboard'
  try {
    const target = new URL(from, 'https://northstar.invalid')
    if (target.origin !== 'https://northstar.invalid' || [EXCHANGE_VISUALIZER_PATH, '/login', '/register'].includes(target.pathname)) return '/dashboard'
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return '/dashboard'
  }
}

export function getInitialVisualizerRequestId(rows, preferredId = '') {
  if (preferredId) return preferredId
  return rows?.[0]?.request_id || ''
}
