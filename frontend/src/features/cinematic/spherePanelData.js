const API_PANEL_KEYS = {
  network: 'vasps',
  vasps: 'vasps',
  transactions: 'requests',
  analytics: 'analytics',
  audit: 'audit',
}

export function spherePanelSource(id, snapshot) {
  if (id === 'ivms') return 'MODEL'
  if (id === 'security') return snapshot.user ? 'SESSION' : 'LOCAL'
  if (id === 'audit' && snapshot.user?.role !== 'ADMIN') return 'RESTRICTED'
  if (snapshot.loading) return 'SYNC'
  const key = API_PANEL_KEYS[id]
  return key && snapshot[key] !== null && snapshot[key] !== undefined ? 'API' : 'UNAVAILABLE'
}

export function apiVaspRows(snapshot) {
  return Array.isArray(snapshot.vasps) ? snapshot.vasps : null
}
