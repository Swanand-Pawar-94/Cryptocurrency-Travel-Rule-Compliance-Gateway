import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import postcss from 'postcss'

const cssFiles = [
  { path: 'styles.css', scopes: ['.app-shell'], standaloneAuth: true },
  { path: 'styles-phase3.css', scopes: ['.app-shell'] },
  { path: 'features/transactions/exchangeVisualization.css', scopes: ['.app-shell'] },
  { path: 'features/cinematic/sphere.css', scopes: ['.app-shell', '.cinematic-page'] },
  { path: 'features/cinematic/authenticatedSphere.css', scopes: ['.app-shell'] },
  { path: 'features/cinematic/cinematic.css', scopes: ['.cinematic-page'] },
  { path: 'features/cinematic/components/backendWorkflow.css', scopes: ['.app-shell'] },
  { path: 'features/cinematic/gatewayVisualFallback.css', scopes: ['.app-shell', '.cinematic-page'] },
]

async function css(file) {
  return readFile(new URL(file, import.meta.url), 'utf8')
}

function fontSizePixels(value) {
  const match = value.match(/(?:^|\s)(\d+(?:\.\d+)?)(px|rem)/)
  if (!match) return null
  return Number(match[1]) * (match[2] === 'rem' ? 16 : 1)
}

test('legacy application micro-type has a scoped readable override', async () => {
  const [readabilityCss, ...legacyCss] = await Promise.all([
    css('readability.css'),
    ...cssFiles.map((file) => css(file.path)),
  ])
  const readability = postcss.parse(readabilityCss)
  const floor = new Map()
  readability.walkRules((rule) => {
    let size = null
    rule.walkDecls('font-size', (decl) => { size = fontSizePixels(decl.value) })
    if (size !== null && size >= 11) {
      for (const selector of postcss.list.comma(rule.selector)) floor.set(selector.trim(), size)
    }
  })

  for (const [fileIndex, source] of legacyCss.entries()) {
    const file = cssFiles[fileIndex]
    const parsed = postcss.parse(source, { from: file.path })
    parsed.walkRules((rule) => {
      let undersized = false
      rule.walkDecls((decl) => {
        if (decl.prop === 'font' || decl.prop === 'font-size') {
          const size = fontSizePixels(decl.value)
          if (size !== null && size < 11) undersized = true
        }
      })
      if (!undersized) return

      for (const selector of postcss.list.comma(rule.selector)) {
        const trimmed = selector.trim()
        const isStandaloneAuth = file.standaloneAuth && /(?:^|\s|\.)(?:auth|mobile-auth|showcase|orbit-node)/.test(trimmed)
        const expectedSelectors = isStandaloneAuth ? [trimmed] : file.scopes.map((scope) => `${scope} ${trimmed}`)
        for (const expected of expectedSelectors) {
          assert.ok(floor.has(expected), `missing readable type floor for ${expected}`)
          assert.ok(floor.get(expected) >= 11, `type floor below 11px for ${expected}`)
        }
      }
    })
  }
})

test('the shared type scale and transaction details use readable desktop sizes', async () => {
  const source = await css('readability.css')
  assert.match(source, /--type-page-title:\s*clamp\(1\.875rem/)
  assert.match(source, /\.app-shell \.page-heading h1[^}]*font-size:\s*var\(--type-page-title\)/s)
  assert.match(source, /\.app-shell \.flow-table\s*\{[^}]*min-width:\s*1180px/s)
  assert.match(source, /\.app-shell \.exchange-timeline-copy strong[^}]*font-size:\s*13px/s)
  assert.match(source, /\.app-shell \.nav-link[^}]*font-size:\s*15px/s)
})

test('smaller laptop and mobile widths have explicit layout adjustments', async () => {
  const source = await css('readability.css')
  for (const width of [1366, 1020, 760, 420]) {
    assert.match(source, new RegExp(`@media \\(max-width: ${width}px\\)`))
  }
  assert.doesNotMatch(source, /transform:\s*scale\(/)
})
