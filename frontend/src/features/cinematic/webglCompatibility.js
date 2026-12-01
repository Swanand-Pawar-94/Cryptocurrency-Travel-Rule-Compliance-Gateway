const capabilityCache = new WeakMap()

function unavailable(reason) {
  return {
    supported: false,
    contextAvailable: false,
    rendererInitializationPossible: false,
    webgl1Available: false,
    webgl2Available: false,
    version: null,
    fallbackRequired: true,
    reason,
  }
}

function releaseProbeContext(context) {
  try {
    context?.getExtension?.('WEBGL_lose_context')?.loseContext?.()
  } catch {
    // Releasing a probe context is best effort; it must never break app startup.
  }
}

/** Probe an actual WebGL context without relying on browser names or user agents. */
export function detectWebGLCapabilities(documentRef = globalThis.document) {
  if (!documentRef || typeof documentRef.createElement !== 'function') {
    return unavailable('document_unavailable')
  }

  let contextCreationThrew = false
  for (const [contextName, version] of [['webgl2', 2], ['webgl', 1], ['experimental-webgl', 1]]) {
    let context = null
    try {
      const canvas = documentRef.createElement('canvas')
      if (!canvas || typeof canvas.getContext !== 'function') return unavailable('canvas_api_unavailable')
      context = canvas.getContext(contextName, { alpha: true, failIfMajorPerformanceCaveat: false })
    } catch {
      contextCreationThrew = true
      continue
    }

    if (!context) continue
    releaseProbeContext(context)
    return {
      supported: true,
      contextAvailable: true,
      // A successful probe means renderer creation is worth attempting; Three.js may still reject it.
      rendererInitializationPossible: true,
      webgl1Available: version === 1 ? true : null,
      webgl2Available: version === 2,
      version,
      fallbackRequired: false,
      reason: null,
    }
  }

  return unavailable(contextCreationThrew ? 'context_creation_exception' : 'context_creation_failed')
}

/** Cache the one-time probe across StrictMode remounts and the app's scene components. */
export function getWebGLCapabilities(documentRef = globalThis.document) {
  if (!documentRef || (typeof documentRef !== 'object' && typeof documentRef !== 'function')) {
    return detectWebGLCapabilities(documentRef)
  }
  if (!capabilityCache.has(documentRef)) capabilityCache.set(documentRef, detectWebGLCapabilities(documentRef))
  return capabilityCache.get(documentRef)
}

export function createRendererLifecycleState(capabilities) {
  return capabilities?.supported
    ? { status: 'initializing', reason: null }
    : { status: 'unsupported', reason: capabilities?.reason || 'webgl_unavailable' }
}

export function rendererLifecycleReducer(state, event) {
  switch (event.type) {
    case 'CREATED':
      return { status: 'ready', reason: null }
    case 'INITIALIZATION_FAILED':
      return { status: 'initialization-failed', reason: 'renderer_initialization_failed' }
    case 'INITIALIZATION_TIMEOUT':
      return { status: 'initialization-failed', reason: 'renderer_initialization_timeout' }
    case 'CONTEXT_LOST':
      return { status: 'context-lost', reason: 'webgl_context_lost' }
    case 'CONTEXT_RESTORED':
      return { status: 'ready', reason: null }
    case 'CONTEXT_RESTORE_TIMEOUT':
      return { status: 'initialization-failed', reason: 'context_restore_timeout' }
    case 'RETRY':
      return createRendererLifecycleState(event.capabilities)
    default:
      return state
  }
}

/** Attach loss/restoration listeners and return an idempotent cleanup callback. */
export function observeWebGLContext(canvas, { onLost, onRestored } = {}) {
  if (!canvas?.addEventListener || !canvas?.removeEventListener) return () => {}

  const handleLost = (event) => {
    try { event?.preventDefault?.() } catch { /* Browser event implementations vary. */ }
    try { onLost?.() } catch { /* Renderer recovery callbacks must not escape into the application. */ }
  }
  const handleRestored = () => {
    try { onRestored?.() } catch { /* Renderer recovery callbacks must not escape into the application. */ }
  }

  try {
    canvas.addEventListener('webglcontextlost', handleLost, false)
    canvas.addEventListener('webglcontextrestored', handleRestored, false)
  } catch {
    try {
      canvas.removeEventListener('webglcontextlost', handleLost, false)
      canvas.removeEventListener('webglcontextrestored', handleRestored, false)
    } catch { /* Partial listener registration is also best-effort cleanup. */ }
    return () => {}
  }

  let active = true
  return () => {
    if (!active) return
    active = false
    try {
      canvas.removeEventListener('webglcontextlost', handleLost, false)
      canvas.removeEventListener('webglcontextrestored', handleRestored, false)
    } catch {
      // Unmount cleanup should remain safe if the browser has already discarded the canvas.
    }
  }
}
