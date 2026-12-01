import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('the immersive route is protected and mounted outside the normal application shell', async () => {
  const app = await read('../../App.jsx')
  const routeIndex = app.indexOf('path="/exchange-visualizer"')
  const shellIndex = app.indexOf('<Route element={<Guard><Shell/></Guard>}>')
  assert.notEqual(routeIndex, -1)
  assert.ok(routeIndex < shellIndex)
  assert.match(app.slice(routeIndex, shellIndex), /<Guard>/)
  assert.match(app.slice(routeIndex, shellIndex), /ExchangeVisualizerPage/)
})

test('the visualizer loads only scoped request metadata and shows backend status/history', async () => {
  const page = await read('./ExchangeVisualizerPage.jsx')
  assert.match(page, /endpoints\.requests\(/)
  assert.match(page, /EXCHANGE_VISUALIZER_REQUEST_LIMIT/)
  assert.match(page, /endpoints\.request\(requestId\)/)
  assert.match(page, /<StatusBadge status=\{detail\.data\.status\}/)
  assert.match(page, /<StatusTimeline history=\{detail\.data\.history\}/)
  assert.doesNotMatch(page, /requestPayload|createRequest|decideRequest/)
  assert.match(page, /No exchange requests are available/)
})

test('transactions retains route, current status and history while linking to the immersive visualizer', async () => {
  const page = await read('./TransactionsPage.jsx')
  assert.doesNotMatch(page, /import ExchangeVisualization/)
  assert.match(page, /transaction-route-stops/)
  assert.match(page, /<StatusTimeline history=\{detail\.history\}/)
  assert.match(page, /Explore Exchange in 3D/)
  assert.match(page, /requestId: detail\.request_id/)
})

test('the workspace sidebar opens the visualizer and preserves a safe return location', async () => {
  const sidebar = await read('../../components/layout/Sidebar.jsx')
  assert.match(sidebar, /3D EXCHANGE VISUALIZER/)
  assert.match(sidebar, /to=\{EXCHANGE_VISUALIZER_PATH\}/)
  assert.match(sidebar, /from: `\$\{location\.pathname\}\$\{location\.search\}`/)
})

test('the immersive layout fills the viewport and provides narrow-screen rules', async () => {
  const css = await read('./exchangeVisualizerPage.css')
  assert.match(css, /\.exchange-visualizer-page\{position:fixed/)
  assert.match(css, /@media\(max-width:760px\)/)
  assert.match(css, /@media\(max-width:520px\)/)
  assert.match(css, /prefers-reduced-motion:reduce/)
})
