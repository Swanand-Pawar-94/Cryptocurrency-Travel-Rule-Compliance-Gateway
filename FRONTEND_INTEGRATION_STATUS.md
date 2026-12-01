# Frontend integration status

Verified against current source on 2026-11-22 after the core operations screen refresh. Detailed screen and client notes are in [frontend/API_INTEGRATION_STATUS.md](frontend/API_INTEGRATION_STATUS.md).

## Source integration

- Screens use the shared Axios API client for authentication, requests, inbox, findings, risk, analytics, audit, and administration. The inbox and analytics paths match FastAPI source and backend OpenAPI tests.
- The existing 3D sphere and route windows remain in place. Completion controls appear after receiver acknowledgment; the backend enforces the same rule.
- Amounts are submitted and displayed as decimal strings. The API normalizes timestamps to UTC.
- Dashboard activity charts use persisted lifecycle events; the transaction analyzer sends filters/sorts to the API; risk summaries and matrix rows use stored backend aggregates. No frontend risk or finding values are synthesized.

## Verification

- Frontend tests: `npm.cmd test` — **22 passed, 0 failed, 0 skipped**.
- Production build: `npm.cmd run build` — **passed**; Three.js core remains a **752.58 kB** minified chunk (**192.88 kB gzip**).
- Vite listeners on ports 5173, 5174, and 5175 return the inbox and analytics API client paths. Their exact process working directories could not be read with the available Windows process permissions.
- The live API on port 8000 is stale: a read-only OpenAPI check omits the inbox and findings list routes and the new filter/trend parameters. No process was stopped.
- Chrome desktop visual pass at `http://127.0.0.1:5173` confirmed the dashboard, transaction analyzer, and risk screen render; the transaction filter panel opens. The visible account has no request records and its sidebar shows membership pending, so populated workflow interactions were not verified. Console/network, mobile viewport, WebGL, and authenticated Alpha → Beta workflow checks remain unverified.

The live port-8000 OpenAPI still omits the inbox and findings list routes. New analytics and filter fields are covered by source tests, but the stale backend must be safely restarted before relying on the updated UI/API integration.

## 2026-11-22 continuation

- The authenticated dashboard now includes `Interactive local walkthrough` and a distinct `Send fictional API request` action. The local path is deterministic, local-only, and visibly discloses that it does not validate, encrypt, call the API, or persist. The API path is role/VASP gated and uses the real client. It does not fabricate a receiver response or completion.
- Transaction amount entry now uses exact decimal-string validation instead of JavaScript numeric coercion.
- Frontend tests: **27 passed, 0 failed, 0 skipped**. Production build passed with the existing Three.js core chunk warning. Backend tests remain **23 passed, 0 failed**.
- The first Chrome visit encountered an expired session. Later in the same verification pass, Chrome showed the authenticated dashboard and spherical scene. `/api/v1/auth/me`, `/health`, and analytics returned 200; reviewed app/sphere/GSAP/font resources returned 200/304. The local walkthrough visibly reached Review Required and Acknowledged, then was reset. The real send control was gated for this VASP user, so API send and receiver workflow remain unverified. The live API OpenAPI remains stale relative to source.

Console inspection found one `THREE.Clock` deprecation warning and the standard React DevTools informational message; no JavaScript runtime exception was observed. At about 702 px wide the compact navigation and dashboard cards remained visible. A 390 px emulation, populated real request, and WebGL performance/memory profile remain unverified.
- Follow-up: direct navigation to the protected `/received` route after session expiry returned to `/login`, with two handled `/api/v1/auth/me` 401s. The browser autofill fields were not edited or submitted.

## 2026-11-23 API-driven demo continuation

The prior local-only status walkthrough is removed. The dashboard demo now uses `POST /api/v1/compliance/requests`, `GET /api/v1/compliance/requests/{id}`, and the existing receiver inbox/detail flow. The panel displays backend history/findings and refreshes server states; it cannot choose a receiver decision or advance statuses itself. It persists only the selected request ID in session storage, and retry creates another request/reference.

Current frontend suite: **27 passed, 0 failed, 0 skipped**. Production build passed with the existing Three.js chunk warning. An isolated API/Vite runtime returned page 200 and health 200; direct HTTP integration verified normal acknowledgment, review/rejection, encrypted receiver payload access, authorization denials, and audit access. Computer Use was blocked before browser navigation by its Windows URL policy guard, so this source change's appearance, DevTools checks, narrow-mobile behavior, and WebGL were not reverified in Chrome.
