# Frontend API integration status

## Vercel to Render connection update — 2026-12-02

- `VITE_API_BASE_URL` is read by Vite at build time. The API client now uses `https://cryptocurrency-travel-rule-compliance.onrender.com` for production builds when the variable is unset, blank, or only slashes; an explicit non-empty value still overrides it. Local development keeps relative paths for the Vite `/api` and `/health` proxy.
- Login posts JSON `{email, password}` to `/api/v1/auth/login`, matching FastAPI's `LoginIn` schema. A clean login sends no bearer token; an existing session token is attached by the shared interceptor. FastAPI CORS supports the JSON OPTIONS preflight and the backend allowlist includes the exact supplied Vercel origin.
- HTTP 401, 422, and 5xx responses are handled as HTTP responses with their corresponding login, validation, or service messages. A no-response browser error now directs diagnosis to the build URL, CORS allowlist, and network path instead of implying only that FastAPI is stopped.
- Frontend tests: **66 passed**. `npm.cmd run build` passed with an explicit test override and with `VITE_API_BASE_URL` blank; the resulting bundles contained the override and Render fallback respectively. The existing Three.js chunk-size warning remains.
- Browser connection to this session was unavailable, and direct outbound requests to the live Vercel and Render hosts were blocked. The deployed bundle, actual OPTIONS response, Render environment value, and real login remain unverified. A stale non-empty `VITE_API_BASE_URL` in Vercel will override the fallback and must be corrected there if it points elsewhere.

The Axios client reads the build-time `VITE_API_BASE_URL`; in development, an empty value leaves requests relative for the Vite proxy. It attaches the session bearer token, applies idempotency keys to create requests, clears the session on 401, normalizes API errors, and uses a 12-second timeout.

## Connected screens

| Screen | Data/actions | Automated verification | Browser verification |
|---|---|---|---|
| Login/session | Login, registration, `/auth/me`, logout/401 | Backend auth tests; Axios 401 test | Prior session showed authenticated shell; no new login flow in this pass |
| Overview | Current totals, status chart, recent activity | Backend analytics tests | Previously rendered with sphere; stale live API omitted current finding fields |
| Transactions/create/detail | Search/filter/page, create, status/history/findings, payload/decision controls | Backend API workflow tests; amount and IVMS form mapper tests | Form previously rendered; no current-source submission in Chrome |
| Received Requests | Receiver-scoped inbox, explicit payload access, acknowledge/review/reject | Backend endpoint/workflow/authorization tests; endpoint-path test | Live stale backend returns 404; Chrome tooling unavailable in this pass |
| Compliance/risk | Findings search/filter/page, admin resolution, score explanations | Backend finding/risk/permission tests | No post-change page walkthrough |
| VASP/user management | Directory, status/profile, user role/activity/membership | Backend authorization tests | No admin browser session verified |
| Audit trail | Search/filter/page and event detail | Backend audit privacy/search tests | No admin browser session verified |
| Analytics | Current status, findings severity, risk bands, recent activity | Backend data/scope tests; API path test | Source build passes; live stale API not used to verify new fields |
| Settings | Current profile and local sign-out | Build and auth tests | Not walked in this pass |

## Contract and behavior

- `endpoints.inbox()` maps to `/api/v1/compliance/inbox`; `endpoints.analytics()` maps to `/api/v1/analytics`. The current backend source and its OpenAPI test include both routes.
- `transactionForm.js` maps natural/legal person fields into the accepted API casing. Positive amount validation runs before confirmation; number inputs accept fractional values. The request amount stays a decimal string instead of passing through JavaScript binary float.
- The backend returns exchange amounts as decimal strings. The display formatter groups the integer portion without converting the decimal fraction to `Number`.
- The API normalizes SQLite datetimes to UTC; workflow completion controls only appear once the receiver has acknowledged the request.
- Analytics distributions use stored findings and risk assessments. Missing API fields display as unavailable; zero records display as an explicit empty state. Historical trends are not fabricated.
- API responses include pagination headers where supported. UI loading/error/empty states and retry controls use the shared components.

## Test/build and live limitations

- `npm.cmd test` — **18 passed, 0 failed, 0 skipped** (sphere/route behavior plus API client and form-contract tests).
- `npm.cmd run build` — **passed**. The Three.js core output is **752.58 kB** minified (**192.88 kB gzip**) and triggers Vite's large-chunk warning.
- The live backend on port 8000 does not advertise the inbox route and returns HTTP 404, although source and tests include it. The live health route responds, but the runtime is stale relative to source. Two listeners remain on port 8000.
- Vite is listening on ports 5173, 5174, and 5175. All three return the API client paths for inbox and analytics; process command lines/current directories are not available through this Windows session.
- Chrome was running, but the computer-use connection reported that no browser surface was available. The changed UI, admin pages, mobile layout, and actual Alpha → Beta browser workflow are not visually verified.
- The automated frontend suite does not mount React pages; it tests route/sphere calculations, API client behavior, and data/form helpers. Backend integration tests cover the transaction workflows.
