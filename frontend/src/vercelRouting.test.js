import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('Vercel serves React deep links through the SPA entry while leaving API paths untouched', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
  assert.equal(config.rewrites.length, 1)
  assert.equal(config.rewrites[0].destination, '/index.html')
  const routeMatcher = new RegExp(`^${config.rewrites[0].source}$`)
  assert.equal(routeMatcher.test('/transactions/transaction-id'), true)
  assert.equal(routeMatcher.test('/vasps/ALPHA-DEMO-001'), true)
  assert.equal(routeMatcher.test('/api/v1/auth/login'), false)
  assert.equal(routeMatcher.test('/health'), false)
})
