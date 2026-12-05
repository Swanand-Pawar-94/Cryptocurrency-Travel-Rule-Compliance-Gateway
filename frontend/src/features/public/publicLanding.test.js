import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('the homepage is public while existing auth and dashboard routes retain their guards', async () => {
  const app = await read('../../App.jsx')
  assert.match(app, /<Route path="\/" element=\{user \? <Navigate to="\/dashboard" replace\/> : <PublicLandingPage\/>\}\/>/)
  assert.match(app, /<Route path="\/login" element=\{user \? <Navigate to="\/dashboard" replace\/> : <LoginPage\/>\}\/>/)
  assert.match(app, /<Route path="\/register" element=\{user \? <Navigate to="\/dashboard" replace\/> : <RegisterPage\/>\}\/>/)
  assert.match(app, /<Route element=\{<Guard><Shell\/><\/Guard>\}>/)
  assert.match(app, /<Route path="\/dashboard" element=\{<DashboardPage\/>\}\/>/)
  assert.match(app, /<Route path="admin\/users" element=\{<AdminGuard><UsersPage\/><\/AdminGuard>\}\/>/)
})

test('public landing contains the requested sections and launch paths without calling private APIs', async () => {
  const page = await read('./PublicLandingPage.jsx')
  for (const required of [
    'Trust beyond', 'the blockchain.', 'Fragmented protocols', 'One gateway.',
    'Transfer initiation', 'VASP network management', 'Security architecture',
    'Witness the gateway in action.', 'Run Exchange Simulation', 'TechnologySection',
    'does not constitute regulatory certification or guarantee compliance',
  ]) assert.ok(page.includes(required), `Missing landing content: ${required}`)
  assert.match(page, /to="\/login"/)
  assert.match(page, /FRONTEND-ONLY · FICTIONAL DATA/)
  assert.match(page, /does not move, approve, or execute cryptocurrency/)
  assert.doesNotMatch(page, /endpoints\.(login|requests|createRequest|health)/)
})

test('public homepage includes responsive metadata and the existing favicon', async () => {
  const html = await read('../../../index.html')
  const css = await read('./publicLanding.css')
  assert.match(html, /Northstar \| Cryptocurrency Travel Rule Compliance Gateway/)
  assert.match(html, /name="description"/)
  assert.match(html, /property="og:title"/)
  assert.match(html, /name="twitter:card"/)
  assert.match(html, /href="\/favicon\.svg"/)
  assert.match(css, /@media \(max-width: 850px\)/)
  assert.match(css, /@media \(max-width: 600px\)/)
  assert.match(css, /prefers-reduced-motion: reduce/)
})
