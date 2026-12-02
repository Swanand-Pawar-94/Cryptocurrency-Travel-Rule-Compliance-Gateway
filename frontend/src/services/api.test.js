import assert from 'node:assert/strict'
import test from 'node:test'
import { AxiosError } from 'axios'
import { api, apiError, endpoints, PRODUCTION_API_BASE_URL, resolveApiBaseUrl } from './api.js'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

test('API base URL uses the Render service in production and preserves local proxying in development', () => {
  assert.equal(resolveApiBaseUrl({ PROD: true }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: 'https://api.example.test/' }), 'https://api.example.test')
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: 'http://localhost:8000' }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: '/api' }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: 'http://api.example.test' }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: 'https://user:pass@api.example.test' }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: true, VITE_API_BASE_URL: 'https://api.example.test/custom' }), PRODUCTION_API_BASE_URL)
  assert.equal(resolveApiBaseUrl({ PROD: false }), '')
  assert.equal(resolveApiBaseUrl({ PROD: false, VITE_API_BASE_URL: '/api' }), '/api')
})

test('login sends the backend LoginIn JSON contract without adding an unauthenticated bearer token', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage()
  let captured
  api.defaults.adapter = async (config) => {
    captured = config
    return { data: { access_token: 'test-token', token_type: 'bearer' }, status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    await endpoints.login({ email: 'member@example.test', password: 'not-a-real-password' })
    assert.equal(captured.url, '/api/v1/auth/login')
    assert.equal(captured.method, 'post')
    assert.deepEqual(JSON.parse(captured.data), { email: 'member@example.test', password: 'not-a-real-password' })
    assert.match(captured.headers.get('Content-Type'), /application\/json/i)
    assert.equal(captured.headers.get('Authorization'), undefined)
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('request client attaches session auth and idempotency headers', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage({ gateway_token: 'local-test-token' })
  let captured
  api.defaults.adapter = async (config) => {
    captured = config
    return { data: { ok: true }, status: 201, statusText: 'Created', headers: {}, config }
  }
  try {
    await endpoints.createRequest({ transaction_reference: 'test-ref' }, 'demo-idempotency-key')
    assert.equal(captured.headers.get('Authorization'), 'Bearer local-test-token')
    assert.equal(captured.headers.get('Idempotency-Key'), 'demo-idempotency-key')
    assert.equal(captured.url, '/api/v1/compliance/requests')
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('401 response clears the session and publishes the expiration event', async () => {
  const previousAdapter = api.defaults.adapter
  const storage = memoryStorage({ gateway_token: 'expired-test-token' })
  const events = []
  globalThis.sessionStorage = storage
  globalThis.window = { dispatchEvent: (event) => events.push(event.type) }
  api.defaults.adapter = async (config) => {
    const response = { status: 401, statusText: 'Unauthorized', headers: {}, config, data: { detail: 'Invalid or expired access token' } }
    throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, undefined, response)
  }
  try {
    await assert.rejects(endpoints.me(), (error) => {
      assert.equal(apiError(error), 'Invalid or expired access token')
      return true
    })
    assert.equal(storage.getItem('gateway_token'), null)
    assert.deepEqual(events, ['gateway:session-expired'])
  } finally {
    api.defaults.adapter = previousAdapter
    delete globalThis.window
  }
})

test('gateway 5xx responses show a safe backend availability hint instead of the generic error', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage()
  api.defaults.adapter = async (config) => {
    const response = { status: 500, statusText: 'Internal Server Error', headers: { 'content-type': 'text/plain' }, config, data: 'proxy error: ECONNREFUSED 127.0.0.1:8000' }
    throw new AxiosError('Request failed with status code 500', 'ERR_BAD_RESPONSE', config, undefined, response)
  }
  try {
    await assert.rejects(endpoints.login({ email: 'demo@example.invalid', password: 'not-a-secret-used-in-tests' }), (error) => {
      assert.equal(apiError(error), 'The gateway service is unavailable or could not complete the request. Check that the backend for this environment is running.')
      assert.equal(apiError(error).includes('ECONNREFUSED'), false)
      return true
    })
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('browser network errors identify API URL and CORS checks', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage()
  api.defaults.adapter = async () => { throw new AxiosError('Network Error', 'ERR_NETWORK') }
  try {
    await assert.rejects(endpoints.health(), (error) => {
      assert.equal(apiError(error), 'The browser received no API response. Check VITE_API_BASE_URL, the API CORS allowlist, and network connectivity.')
      return true
    })
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('HTTP 422 validation responses remain distinct from network failures', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage()
  api.defaults.adapter = async (config) => {
    const response = {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: {},
      config,
      data: { detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email', type: 'value_error' }] },
    }
    throw new AxiosError('Request failed with status code 422', 'ERR_BAD_REQUEST', config, undefined, response)
  }
  try {
    await assert.rejects(endpoints.login({ email: 'invalid', password: 'test-only' }), (error) => {
      assert.equal(apiError(error), 'email: value is not a valid email')
      assert.equal(apiError(error).includes('CORS'), false)
      return true
    })
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('inbox and analytics client paths match the API contract', async () => {
  const previousAdapter = api.defaults.adapter
  const requests = []
  globalThis.sessionStorage = memoryStorage()
  api.defaults.adapter = async (config) => {
    requests.push(config)
    return { data: [], status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    await Promise.all([endpoints.inbox({ status: 'REVIEW_REQUIRED', limit: 10 }), endpoints.analytics({ period: '30d' })])
    assert.deepEqual(requests.map((config) => config.url).sort(), ['/api/v1/analytics', '/api/v1/compliance/inbox'])
    const inbox = requests.find((config) => config.url === '/api/v1/compliance/inbox')
    assert.deepEqual(inbox.params, { status: 'REVIEW_REQUIRED', limit: 10 })
    const analytics = requests.find((config) => config.url === '/api/v1/analytics')
    assert.deepEqual(analytics.params, { period: '30d' })
  } finally {
    api.defaults.adapter = previousAdapter
  }
})

test('findings use the registered route and render unassigned membership as an authorization error', async () => {
  const previousAdapter = api.defaults.adapter
  globalThis.sessionStorage = memoryStorage()
  let captured
  api.defaults.adapter = async (config) => {
    captured = config
    const response = { status: 403, statusText: 'Forbidden', headers: {}, config, data: { detail: 'User must be associated with a VASP' } }
    throw new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST', config, undefined, response)
  }
  try {
    await assert.rejects(endpoints.findings({ limit: 25, offset: 0, resolution_state: 'OPEN' }), (error) => {
      assert.equal(apiError(error), 'Your account does not have permission to perform this action.')
      return true
    })
    assert.equal(captured.url, '/api/v1/compliance/findings')
    assert.deepEqual(captured.params, { limit: 25, offset: 0, resolution_state: 'OPEN' })
  } finally {
    api.defaults.adapter = previousAdapter
  }
})
