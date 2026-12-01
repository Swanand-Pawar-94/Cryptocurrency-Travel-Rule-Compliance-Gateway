import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./RegisterPage.jsx', import.meta.url), 'utf8')

test('registration form requires and submits the mobile number between email and password', () => {
  assert.match(source, /useState\(\{ email: '', mobile_number: '', password: '' \}\)/)
  assert.match(source, /Email Address[\s\S]*?Mobile Number[\s\S]*?type="tel"[\s\S]*?autoComplete="tel"[\s\S]*?required[\s\S]*?Password/)
  assert.match(source, /endpoints\.register\(form\)/)
  assert.match(source, /mobile_number: e\.target\.value/)
})

test('account settings display the current user mobile number with a legacy empty state', () => {
  const settings = readFileSync(new URL('../profile/SettingsPage.jsx', import.meta.url), 'utf8')
  assert.match(settings, /Mobile number[\s\S]*?user\?\.mobile_number \|\| 'Not provided'/)
})
