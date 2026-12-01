import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'

test('the document references a shipped SVG favicon', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8')
  const match = html.match(/<link rel="icon" href="([^"]+)" type="image\/svg\+xml"\s*\/>/)
  assert.ok(match, 'index.html must declare its SVG favicon')
  const assetPath = new URL(`../../public/${match[1].replace(/^\//, '')}`, import.meta.url)
  await access(assetPath)
  assert.match(await readFile(assetPath, 'utf8'), /<svg\b/)
})
