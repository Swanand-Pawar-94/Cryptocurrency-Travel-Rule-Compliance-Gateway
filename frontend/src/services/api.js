import axios from 'axios'

export const PRODUCTION_API_BASE_URL = 'https://cryptocurrency-travel-rule-compliance.onrender.com'

export function resolveApiBaseUrl(env = import.meta.env) {
  const configured = typeof env?.VITE_API_BASE_URL === 'string'
    ? env.VITE_API_BASE_URL.trim()
    : ''
  const normalized = configured.replace(/\/+$/, '')
  if (!env?.PROD) return normalized
  if (!normalized) return PRODUCTION_API_BASE_URL

  // A Vercel production bundle must not silently call localhost or an
  // insecure/relative URL. Keep an explicit HTTPS API override for deployment.
  try {
    const parsed = new URL(normalized)
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname.toLowerCase())
    const isOriginOnly = parsed.pathname === '/' && !parsed.search && !parsed.hash && !parsed.username && !parsed.password
    if (parsed.protocol === 'https:' && !isLocalHost && isOriginOnly) return normalized
  } catch {
    // Relative paths are appropriate for the local Vite proxy, never Vercel.
  }
  return PRODUCTION_API_BASE_URL
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('gateway_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && sessionStorage.getItem('gateway_token')) {
      sessionStorage.removeItem('gateway_token')
      window.dispatchEvent(new Event('gateway:session-expired'))
    }
    if (!error.response) error.userMessage = 'The browser received no API response. Check VITE_API_BASE_URL, the API CORS allowlist, and network connectivity.'
    else if (error.response.status === 403) error.userMessage = 'Your account does not have permission to perform this action.'
    else if (error.response.status === 422) {
      const detail = error.response.data?.detail
      error.userMessage = Array.isArray(detail)
        ? detail.map((item) => `${Array.isArray(item.loc) ? item.loc.slice(1).join('.') : 'field'}: ${item.msg}`).join('; ')
        : typeof detail === 'string' ? detail : 'Some fields need attention. Review the request and try again.'
    }
    else if (error.response.status >= 500) error.userMessage = 'The gateway service is unavailable or could not complete the request. Check that the backend for this environment is running.'
    else if (error.response.status === 409) error.userMessage = error.response.data?.detail || 'This action conflicts with the current request state.'
    else error.userMessage = error.response.data?.detail || error.response.data?.message || 'Something went wrong. Please try again.'
    return Promise.reject(error)
  },
)

export const endpoints = {
  health: () => api.get('/health'),
  login: (data) => api.post('/api/v1/auth/login', data),
  register: (data) => api.post('/api/v1/auth/register', data),
  me: () => api.get('/api/v1/auth/me'),
  analytics: (params) => api.get('/api/v1/analytics', { params }),
  requests: (params) => api.get('/api/v1/compliance/requests', { params }),
  inbox: (params) => api.get('/api/v1/compliance/inbox', { params }),
  findings: (params) => api.get('/api/v1/compliance/findings', { params }),
  resolveFinding: (id, data) => api.patch(`/api/v1/compliance/findings/${id}/resolution`, data),
  request: (id) => api.get(`/api/v1/compliance/requests/${encodeURIComponent(id)}`),
  requestPayload: (id) => api.get(`/api/v1/compliance/requests/${encodeURIComponent(id)}/payload`),
  decideRequest: (id, data) => api.post(`/api/v1/compliance/requests/${encodeURIComponent(id)}/decision`, data),
  createRequest: (data, key) => api.post('/api/v1/compliance/requests', data, { headers: key ? { 'Idempotency-Key': key } : {} }),
  updateRequest: (id, data) => api.patch(`/api/v1/compliance/requests/${encodeURIComponent(id)}/status`, data),
  vasps: (params) => api.get('/api/v1/vasps', { params }),
  vasp: (identifier) => api.get(`/api/v1/vasps/${encodeURIComponent(identifier)}`),
  updateVasp: (identifier, data) => api.patch(`/api/v1/vasps/${encodeURIComponent(identifier)}`, data),
  createVasp: (data) => api.post('/api/v1/vasps', data),
  setVaspStatus: (identifier, status) => api.patch(`/api/v1/vasps/${encodeURIComponent(identifier)}/status`, null, { params: { status } }),
  assignMember: (userId, identifier) => api.patch(`/api/v1/users/${userId}/vasp`, null, { params: identifier ? { identifier } : {} }),
  users: (params) => api.get('/api/v1/users', { params }),
  createUser: (data) => api.post('/api/v1/users', data),
  setUserActive: (userId, is_active) => api.patch(`/api/v1/users/${userId}/active`, { is_active }),
  setUserRole: (userId, role) => api.patch(`/api/v1/users/${userId}/role`, { role }),
  audit: (params) => api.get('/api/v1/audit', { params }),
  auditEvent: (id) => api.get(`/api/v1/audit/${id}`),
}

export function apiError(error) { return error?.userMessage || error?.message || 'Unexpected error.' }
