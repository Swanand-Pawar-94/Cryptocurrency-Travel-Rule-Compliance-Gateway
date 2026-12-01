import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { buildExchangeTimeline, findStatusEvent, getExchangeStatusVisual } from './exchangeVisualization.js'

test('workflow statuses map to deterministic direction and visual states', () => {
  const cases = [
    ['INITIATED', 0, 'origin', 'cyan'],
    ['VALIDATING', 0, 'gateway', 'blue'],
    ['TRANSMITTED', 1, 'forward', 'cyan'],
    ['ACKNOWLEDGED', -1, 'reverse', 'green'],
    ['REVIEW_REQUIRED', 0, 'paused', 'amber'],
    ['REJECTED', 0, 'stopped', 'red'],
    ['COMPLETED', 1, 'forward', 'green'],
  ]
  for (const [status, direction, particleMode, tone] of cases) {
    const visual = getExchangeStatusVisual(status)
    assert.equal(visual.direction, direction, status)
    assert.equal(visual.particleMode, particleMode, status)
    assert.equal(visual.tone, tone, status)
  }
  assert.equal(getExchangeStatusVisual('REJECTED').breakLines, true)
  assert.equal(getExchangeStatusVisual('COMPLETED').label, 'INFORMATION EXCHANGE COMPLETED')
})

test('reduced motion disables status-specific particle speed without changing server status mapping', () => {
  const transmitted = getExchangeStatusVisual('TRANSMITTED', true)
  assert.equal(transmitted.speed, 0)
  assert.equal(transmitted.direction, 1)
  assert.equal(transmitted.label, 'SECURE INFORMATION TRANSMITTED')
})

test('timeline displays only persisted history plus an untimed current status snapshot when needed', () => {
  const history = [
    { from: null, to: 'INITIATED', at: '2026-12-01T10:00:00Z' },
    { from: 'INITIATED', to: 'VALIDATING', at: '2026-12-01T10:00:01Z' },
    { from: 'VALIDATING', to: 'TRANSMITTED', at: '2026-12-01T10:00:02Z' },
  ]
  const recorded = buildExchangeTimeline({ status: 'TRANSMITTED', history })
  assert.equal(recorded.length, 3)
  assert.equal(recorded.at(-1).current, true)
  assert.equal(recorded.at(-1).source, 'history')
  assert.equal(recorded.at(-1).at, history.at(-1).at)

  const snapshot = buildExchangeTimeline({ status: 'ACKNOWLEDGED', history })
  assert.equal(snapshot.length, 4)
  assert.equal(snapshot.at(-1).source, 'status-snapshot')
  assert.equal(snapshot.at(-1).at, null)
  assert.match(snapshot.at(-1).note, /no matching history timestamp/)
  assert.deepEqual(buildExchangeTimeline({ status: null }), [])
})

test('status telemetry finds the latest matching persisted event', () => {
  const ack = { to: 'ACKNOWLEDGED', at: 'later' }
  assert.equal(findStatusEvent([{ to: 'ACKNOWLEDGED', at: 'earlier' }, ack], 'ACKNOWLEDGED'), ack)
  assert.equal(findStatusEvent([], 'TRANSMITTED'), null)
})

test('the visualization uses the shared WebGL adapter and a dedicated scene fallback', async () => {
  const source = await readFile(new URL('./ExchangeVisualization.jsx', import.meta.url), 'utf8')
  assert.match(source, /import AdaptiveCanvas/)
  assert.match(source, /const fallback = \(\{ retry \}\) => <WebGLFallbackVisualization/)
  assert.match(source, /OrbitControls/)
  assert.match(source, /COMPLETED applies to information exchange only/)
  assert.match(source, /not an approval or confirmation of blockchain execution/)
  assert.match(source, /useState\(false\)/)
  assert.match(source, /autoRotate=\{autoRotate && !reducedMotion\}/)
  assert.match(source, /Center scene/)
  assert.match(source, /Pause rotation/)
})

test('node and request panels use directory and request data without exposing protected identity payloads', async () => {
  const source = await readFile(new URL('./ExchangeVisualization.jsx', import.meta.url), 'utf8')
  assert.match(source, /vaspDirectory\.find/)
  assert.match(source, /Jurisdiction/)
  assert.match(source, /Originator field validation/)
  assert.match(source, /Beneficiary field validation/)
  assert.match(source, /Not separately returned by API/)
  assert.match(source, /Transmission/)
  assert.match(source, /Acknowledgment/)
  assert.match(source, /Identity data remains protected and is not loaded into this visualization/)
})

test('the 2D WebGL fallback keeps rotation, zoom, node selection and retry interactions', async () => {
  const source = await readFile(new URL('./WebGLFallbackVisualization.jsx', import.meta.url), 'utf8')
  assert.match(source, /FIELD_PATHS = \[/)
  assert.match(source, /onPointerMove/)
  assert.match(source, /onWheel/)
  assert.match(source, /onDoubleClick/)
  assert.match(source, /onNodeSelect/)
  assert.match(source, /Retry 3D rendering/)
  assert.match(source, /window\.requestAnimationFrame\(rotate\)/)
  assert.match(source, /window\.cancelAnimationFrame\(frame\)/)
})

