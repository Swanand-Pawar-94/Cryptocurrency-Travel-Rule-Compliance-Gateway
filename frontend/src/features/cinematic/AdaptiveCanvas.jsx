import { Component, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  createRendererLifecycleState,
  detectWebGLCapabilities,
  getWebGLCapabilities,
  observeWebGLContext,
  rendererLifecycleReducer,
} from './webglCompatibility'
import './adaptiveCanvas.css'

class RendererErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFailure?.()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function fallbackContent(fallback, details) {
  return typeof fallback === 'function' ? fallback(details) : fallback
}

/** Keeps the existing R3F scene when possible and isolates renderer failures to a DOM fallback. */
export default function AdaptiveCanvas({
  children,
  fallback,
  className = '',
  canvasClassName = '',
  canvasProps = {},
  onCreated,
}) {
  const initialCapabilities = useMemo(() => getWebGLCapabilities(), [])
  const [capabilities, setCapabilities] = useState(initialCapabilities)
  const [lifecycle, dispatch] = useReducer(rendererLifecycleReducer, initialCapabilities, createRendererLifecycleState)
  const [attempt, setAttempt] = useState(0)
  const onCreatedRef = useRef(onCreated)
  const cleanupContextRef = useRef(null)
  const frameloopRef = useRef('always')
  onCreatedRef.current = onCreated

  useEffect(() => {
    if (lifecycle.status !== 'initializing' && lifecycle.status !== 'context-lost') return undefined
    const timeout = globalThis.setTimeout(() => {
      dispatch({ type: lifecycle.status === 'context-lost' ? 'CONTEXT_RESTORE_TIMEOUT' : 'INITIALIZATION_TIMEOUT' })
    }, lifecycle.status === 'context-lost' ? 3500 : 15000)
    return () => globalThis.clearTimeout(timeout)
  }, [lifecycle.status])

  useEffect(() => () => cleanupContextRef.current?.(), [])

  const handleCreated = useCallback((state) => {
    cleanupContextRef.current?.()
    frameloopRef.current = state.frameloop || 'always'
    cleanupContextRef.current = observeWebGLContext(state.gl?.domElement, {
      onLost: () => {
        try { state.setFrameloop?.('never') } catch { /* Still switch to the DOM view if R3F cannot pause. */ }
        dispatch({ type: 'CONTEXT_LOST' })
      },
      onRestored: () => {
        try { state.setFrameloop?.(frameloopRef.current) } catch { /* State restoration remains best-effort. */ }
        dispatch({ type: 'CONTEXT_RESTORED' })
        try { state.invalidate?.() } catch { /* The next normal frame can still redraw the scene. */ }
      },
    })
    try {
      onCreatedRef.current?.(state)
      dispatch({ type: 'CREATED' })
    } catch {
      dispatch({ type: 'INITIALIZATION_FAILED' })
    }
  }, [])

  const retry = useCallback(() => {
    cleanupContextRef.current?.()
    cleanupContextRef.current = null
    const freshCapabilities = detectWebGLCapabilities()
    setCapabilities(freshCapabilities)
    setAttempt((current) => current + 1)
    dispatch({ type: 'RETRY', capabilities: freshCapabilities })
  }, [])

  const showCanvas = capabilities.supported && lifecycle.status !== 'initialization-failed'
  const showFallback = lifecycle.status !== 'ready'
  const details = { ...lifecycle, capabilities, retry }

  return <div className={`adaptive-canvas ${className}`.trim()} data-renderer-state={lifecycle.status} data-renderer-reason={lifecycle.reason || undefined}>
    {showCanvas && <RendererErrorBoundary key={attempt} onFailure={() => dispatch({ type: 'INITIALIZATION_FAILED' })}>
      <Canvas {...canvasProps} className={`adaptive-canvas-surface ${canvasClassName}`.trim()} fallback={null} onCreated={handleCreated}>
        {lifecycle.status === 'ready' ? children : null}
      </Canvas>
    </RendererErrorBoundary>}
    {showFallback && <div className="adaptive-canvas-fallback">{fallbackContent(fallback, details)}</div>}
  </div>
}
