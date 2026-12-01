const STATUS_VISUALS = {
  INITIATED: {
    label: 'TRANSACTION INITIATED', tone: 'cyan', color: '#57dff0', direction: 0,
    speed: 0, particleMode: 'origin', lineOpacity: 0.3, alphaGlow: 1, betaGlow: 0.28, gatewayGlow: 0.42,
    particleColor: '#8af4ff', particleMotion: false,
  },
  VALIDATING: {
    label: 'VALIDATING INFORMATION', tone: 'blue', color: '#67b9ff', direction: 0,
    speed: 0, particleMode: 'gateway', lineOpacity: 0.72, alphaGlow: 0.92, betaGlow: 0.58, gatewayGlow: 1,
    particleColor: '#8cecff', particleMotion: false,
  },
  TRANSMITTED: {
    label: 'SECURE INFORMATION TRANSMITTED', tone: 'cyan', color: '#57dff0', direction: 1,
    speed: 0.17, particleMode: 'forward', lineOpacity: 0.78, alphaGlow: 0.88, betaGlow: 0.8, gatewayGlow: 0.9,
    particleColor: '#e2ffff', particleMotion: true,
  },
  ACKNOWLEDGED: {
    label: 'INFORMATION RECEIVED / ACKNOWLEDGED', tone: 'green', color: '#6ee6c1', direction: -1,
    speed: 0.14, particleMode: 'reverse', lineOpacity: 0.78, alphaGlow: 1, betaGlow: 1, gatewayGlow: 0.76,
    particleColor: '#a5ffe6', particleMotion: true,
  },
  REVIEW_REQUIRED: {
    label: 'REVIEW REQUIRED', tone: 'amber', color: '#f4b64f', direction: 0,
    speed: 0, particleMode: 'paused', lineOpacity: 0.63, alphaGlow: 0.8, betaGlow: 0.8, gatewayGlow: 0.72,
    particleColor: '#ffd071', particleMotion: false,
  },
  REJECTED: {
    label: 'EXCHANGE REJECTED', tone: 'red', color: '#f06f7c', direction: 0,
    speed: 0, particleMode: 'stopped', lineOpacity: 0.28, alphaGlow: 0.58, betaGlow: 0.58, gatewayGlow: 0.48,
    particleColor: '#ff8a91', particleMotion: false, breakLines: true,
  },
  COMPLETED: {
    label: 'INFORMATION EXCHANGE COMPLETED', tone: 'green', color: '#70e6ad', direction: 1,
    speed: 0.045, particleMode: 'forward', lineOpacity: 0.76, alphaGlow: 0.92, betaGlow: 0.92, gatewayGlow: 0.82,
    particleColor: '#b7ffdc', particleMotion: true, steady: true,
  },
}

export function getExchangeStatusVisual(status, reducedMotion = false) {
  const known = STATUS_VISUALS[status]
  if (!known) {
    const label = typeof status === 'string' && status.trim()
      ? status.trim().replaceAll('_', ' ').toUpperCase()
      : 'STATUS NOT RETURNED'
    return {
      label, tone: 'muted', color: '#78a5b7', direction: 0, speed: 0,
      particleMode: 'stopped', lineOpacity: 0.24, alphaGlow: 0.48, betaGlow: 0.48, gatewayGlow: 0.48,
      particleColor: '#84cfe0', particleMotion: false, breakLines: false,
    }
  }
  return { ...known, speed: reducedMotion ? 0 : known.speed }
}

export function buildExchangeTimeline(detail) {
  const history = Array.isArray(detail?.history)
    ? detail.history.filter((event) => event && typeof event.to === 'string')
    : []
  const timeline = history.map((event, index) => ({
    ...event,
    key: `${event.to}-${event.at || 'undated'}-${index}`,
    source: 'history',
    current: index === history.length - 1 && event.to === detail?.status,
  }))

  const last = history.at(-1)
  if (detail?.status && last?.to !== detail.status) {
    timeline.push({
      from: last?.to || null,
      to: detail.status,
      at: null,
      note: 'Current status returned by the request API; no matching history timestamp was returned.',
      key: `current-${detail.status}`,
      source: 'status-snapshot',
      current: true,
    })
  }
  return timeline
}

export function findStatusEvent(history, status) {
  if (!Array.isArray(history) || !status) return null
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index]?.to === status) return history[index]
  }
  return null
}

