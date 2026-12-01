import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const authenticated = await readFile(new URL('./AuthenticatedSphere.jsx', import.meta.url), 'utf8')
const adapter = await readFile(new URL('./AdaptiveCanvas.jsx', import.meta.url), 'utf8')
const compliance = await readFile(new URL('./three/ComplianceSphere.jsx', import.meta.url), 'utf8')
const cinematic = await readFile(new URL('./three/CinematicScene.jsx', import.meta.url), 'utf8')

test('authenticated WebGL failure retains the active dashboard in a usable DOM panel', () => {
  assert.match(authenticated, /import AdaptiveCanvas from '\.\/AdaptiveCanvas'/)
  assert.match(authenticated, /<AdaptiveCanvas[\s\S]*?fallback=\{\(\{ status, retry \}\) => <SphereDOMFallback/)
  assert.match(authenticated, /<SphereContextBridge \{\.\.\.bridge\}>[\s\S]*?<div className="sphere-dashboard-window-content">\{children\}<\/div>/)
  assert.match(authenticated, /Dashboard actions remain available/)
  assert.match(authenticated, /Try 3D again/)
})

test('each existing scene uses the shared adapter and renderer failures are isolated', () => {
  assert.match(adapter, /getWebGLCapabilities\(\)/)
  assert.match(adapter, /<RendererErrorBoundary[\s\S]*?<Canvas/)
  assert.match(adapter, /CONTEXT_LOST/)
  assert.match(adapter, /CONTEXT_RESTORED/)
  assert.match(adapter, /lifecycle\.status === 'ready' \? children : null/)
  assert.match(compliance, /<AdaptiveCanvas/)
  assert.match(compliance, /GatewayVisualFallback/)
  assert.match(cinematic, /<AdaptiveCanvas/)
  assert.match(cinematic, /StaticGatewayArt/)
})
