import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createRendererLifecycleState,
  detectWebGLCapabilities,
  getWebGLCapabilities,
  observeWebGLContext,
  rendererLifecycleReducer,
} from './webglCompatibility.js'

function fakeDocument(contextByName) {
  const calls = []
  const documentRef = {
    createElement: (tag) => {
      assert.equal(tag, 'canvas')
      return {
        getContext(name) {
          calls.push(name)
          const result = contextByName[name]
          if (result instanceof Error) throw result
          return typeof result === 'function' ? result() : result || null
        },
      }
    },
  }
  return { documentRef, calls }
}

test('detects WebGL 2 support and releases the temporary context', () => {
  let released = 0
  const context = { getExtension: (name) => name === 'WEBGL_lose_context' ? { loseContext: () => { released += 1 } } : null }
  const { documentRef, calls } = fakeDocument({ webgl2: context })

  assert.deepEqual(detectWebGLCapabilities(documentRef), {
    supported: true,
    contextAvailable: true,
    rendererInitializationPossible: true,
    webgl1Available: null,
    webgl2Available: true,
    version: 2,
    fallbackRequired: false,
    reason: null,
  })
  assert.deepEqual(calls, ['webgl2'])
  assert.equal(released, 1)
})

test('falls back to WebGL 1 when the WebGL 2 context is unavailable', () => {
  const context = { getExtension: () => null }
  const { documentRef, calls } = fakeDocument({ webgl: context })
  const result = detectWebGLCapabilities(documentRef)

  assert.equal(result.supported, true)
  assert.equal(result.version, 1)
  assert.equal(result.webgl1Available, true)
  assert.equal(result.fallbackRequired, false)
  assert.deepEqual(calls, ['webgl2', 'webgl'])
})

test('shares a single capability probe across the document lifetime', () => {
  let creates = 0
  const documentRef = {
    createElement: () => {
      creates += 1
      return { getContext: (name) => name === 'webgl2' ? { getExtension: () => null } : null }
    },
  }
  const first = getWebGLCapabilities(documentRef)
  const second = getWebGLCapabilities(documentRef)
  assert.equal(first, second)
  assert.equal(creates, 1)
})

test('uses a structured unavailable result when context creation fails or throws', () => {
  const unavailable = fakeDocument({})
  const failed = detectWebGLCapabilities(unavailable.documentRef)
  assert.equal(failed.supported, false)
  assert.equal(failed.contextAvailable, false)
  assert.equal(failed.rendererInitializationPossible, false)
  assert.equal(failed.reason, 'context_creation_failed')
  assert.equal(failed.fallbackRequired, true)

  const throwing = fakeDocument({ webgl2: new Error('blocked'), webgl: new Error('blocked') })
  assert.equal(detectWebGLCapabilities(throwing.documentRef).reason, 'context_creation_exception')
  assert.equal(detectWebGLCapabilities(null).reason, 'document_unavailable')
})

test('renderer state transitions cover unsupported, initialization failure, retry and context recovery', () => {
  let state = createRendererLifecycleState({ supported: false, reason: 'context_creation_failed' })
  assert.deepEqual(state, { status: 'unsupported', reason: 'context_creation_failed' })

  state = rendererLifecycleReducer(state, { type: 'RETRY', capabilities: { supported: true } })
  assert.deepEqual(state, { status: 'initializing', reason: null })
  state = rendererLifecycleReducer(state, { type: 'CREATED' })
  assert.deepEqual(state, { status: 'ready', reason: null })
  state = rendererLifecycleReducer(state, { type: 'CONTEXT_LOST' })
  assert.deepEqual(state, { status: 'context-lost', reason: 'webgl_context_lost' })
  state = rendererLifecycleReducer(state, { type: 'CONTEXT_RESTORED' })
  assert.deepEqual(state, { status: 'ready', reason: null })
  state = rendererLifecycleReducer(state, { type: 'INITIALIZATION_FAILED' })
  assert.deepEqual(state, { status: 'initialization-failed', reason: 'renderer_initialization_failed' })
  state = rendererLifecycleReducer({ status: 'initializing', reason: null }, { type: 'INITIALIZATION_TIMEOUT' })
  assert.deepEqual(state, { status: 'initialization-failed', reason: 'renderer_initialization_timeout' })
  state = rendererLifecycleReducer(state, { type: 'CONTEXT_RESTORE_TIMEOUT' })
  assert.deepEqual(state, { status: 'initialization-failed', reason: 'context_restore_timeout' })
})

test('observes context loss and restoration and removes both listeners on cleanup', () => {
  const listeners = new Map()
  const canvas = {
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name) => listeners.delete(name),
  }
  let prevented = 0
  let lost = 0
  let restored = 0
  const cleanup = observeWebGLContext(canvas, {
    onLost: () => { lost += 1 },
    onRestored: () => { restored += 1 },
  })

  listeners.get('webglcontextlost')({ preventDefault: () => { prevented += 1 } })
  listeners.get('webglcontextrestored')()
  assert.deepEqual({ prevented, lost, restored }, { prevented: 1, lost: 1, restored: 1 })

  cleanup()
  cleanup()
  assert.equal(listeners.size, 0)
  assert.doesNotThrow(() => observeWebGLContext(null)())
})
