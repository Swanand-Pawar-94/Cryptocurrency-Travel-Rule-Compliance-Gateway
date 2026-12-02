# Development status

Historical Phase 5 snapshot: 2026-11-22. The later continuation records are retained for context; the final completion section at the end of this file supersedes their runtime and demo-simulation status. This is a tested local prototype assessment, not production certification or regulatory approval.

## Implemented and tested in source

- FastAPI JWT authentication, Argon2 password hashing, active-account checks, administrator safeguards, and VASP-scoped requests, inbox, findings, analytics, and payload access.
- Alpha → Gateway → Beta local workflow: validated and normalized request data, versioned IVMS 101-inspired subset mapping, encrypted local delivery, receiver-only payload access, acknowledgment/review/rejection, status history, and audit metadata.
- Per-sending-VASP transaction reference uniqueness is checked before insert and enforced by migration `0007_unique_sender_transaction_reference`. Migration refuses existing duplicate pairs without modifying them.
- A review-required request cannot be marked `COMPLETED` until the receiving VASP acknowledges it. `COMPLETED` describes information exchange only.
- Persisted deterministic compliance findings and explainable risk scoring, administrator finding resolution, and analytics based on stored records.
- UTC offsets are included on API datetime values, including naive datetimes returned by SQLite. Amount handling uses `Decimal`, exact text storage in SQLite, and `NUMERIC(24, 10)` in PostgreSQL.
- Request inserts also populate the retained legacy amount column because databases upgraded through revision 0006 may still require it as `NOT NULL`; API reads use the exact column.
- Repeatable fictional Alpha/Beta demo seed creates normal, review-required, rejected, and completed examples without resetting the database or overwriting existing account details.
- Frontend screens use the existing spherical interface and API client. Inbox and analytics paths match source routes; completion actions are only shown after acknowledgment.

## Verification results

- Backend: `python -m pytest -q` from `backend` — **21 passed, 0 failed, 1 Starlette/httpx deprecation warning**. The suite uses a unique temporary SQLite database.
- Frontend: `npm.cmd test` from `frontend` — **18 passed, 0 failed, 0 skipped**.
- Frontend: `npm.cmd run build` — **passed**. Vite reports the existing Three.js core chunk at **752.58 kB minified / 192.88 kB gzip**.
- Migrations: full Alembic chain applied to a new isolated SQLite database — **`0007_unique_sender_transaction_reference (head)`**. Tests verify reference-index uniqueness and that existing duplicate data is left unchanged when migration refuses to proceed.
- Configured local database: read-only `alembic current` reports **`0005_finding_state_constraints`**. A read-only inspection found 0 request rows and 0 existing duplicate reference groups. No migration, seed, reset, or write was run against `backend/travelrule.db`.
- The configured `.env` was not read into command output, changed, or overwritten. Tests used generated test-only keys and a temporary database.

## Runtime diagnostics

- Backend port 8000 has two listeners: PIDs **50148** and **14796**. PID 50148 is a Python 3.15 executable; Windows denied access to the process command line and working directory. PID 14796 could not be queried with the available process APIs. It is not possible to determine here whether they are a reload parent/child pair or duplicate servers. Neither was stopped.
- The live `http://127.0.0.1:8000/health` returned a healthy database response, but the live OpenAPI omits `/api/v1/compliance/inbox` and that endpoint returned **404**. Current source and isolated API tests register the endpoint. The running server is therefore stale relative to source.
- The configured SQLAlchemy/Alembic URL resolves to local SQLite `./travelrule.db` (`DATABASE_URL` environment override is unset). Its migration state is older than source head. Do not migrate it while the old service may be using the file; restart it from its owning terminal first.
- Vite listeners were observed on ports **5173/PID 26020**, **5174/PID 50596**, and **5175/PID 26156**. All returned the app and an API client module containing the inbox and analytics paths. Windows denied reliable command-line/current-directory inspection, so the exact Vite root for each process is unverified. No process was stopped or duplicated.

## Browser and visual verification

Chrome is running, but the computer-use connection returned `Local browser access is unavailable for this chat` and exposed no browser surfaces. The UI was not inspected in Chrome during this Phase 5 pass: no fresh visual, console, network, WebGL, mobile viewport, or authenticated Alpha/Beta walkthrough claim is made. The production build and component/data helper tests are not substitutes for that browser walkthrough.

## Security and functional limits

- The local adapter is in-process. There is no remote peer authentication/TLS, durable outbox/retry, independent VASP public-key signature, or VASP credential authentication. HMAC currently shares the JWT secret.
- The IVMS output is a typed, normalized subset, not full IVMS 101 conformance or certification. Local rules are not AML/sanctions screening, legal review, or an authoritative risk decision.
- No MFA, rate limiting, token revocation, key rotation/KMS, external monitoring, or live PostgreSQL integration test is implemented.
- The first migration (`0001_initial`) builds from current SQLAlchemy metadata rather than a frozen historical schema. It is a migration-history limitation; new migrations must remain additive and idempotent.
- Vite retains the large Three.js chunk warning. Browser-side performance and memory behavior remain unverified in this pass.

## Readiness

| Area | Status | Evidence / limit |
|---|---|---|
| Backend source workflows | VERIFIED | API suite exercises core Alpha/Beta paths and negative cases |
| Live backend runtime | BLOCKED | Two port-8000 listeners; one process identity is unavailable; live inbox is 404 |
| Frontend build and helper/client tests | VERIFIED | 27 tests and production build pass |
| Frontend browser rendering | PARTIALLY VERIFIED | Chrome rendered the authenticated spherical dashboard and local review/ack walkthrough; real API flow and narrow-mobile emulation remain unverified |
| Database migration chain | VERIFIED | Isolated SQLite upgrade reaches revision 0007 |
| Configured local database | PARTIALLY VERIFIED | SQLite and revision 0005 identified; left unchanged pending safe server restart |
| Authentication and VASP isolation | VERIFIED in source tests | JWT expiry/signature, role, membership, payload and cross-VASP tests |
| Encryption and integrity | PARTIALLY VERIFIED | Local Fernet/HMAC tested; no remote peer key model |
| Compliance and risk | PARTIALLY VERIFIED | Deterministic local rules and score tests; no external AML/sanctions service |
| IVMS compatibility | PARTIALLY VERIFIED | Validated versioned subset only |
| VASP interoperability | NOT IMPLEMENTED | Local in-process adapter only |
| Production deployment | NOT READY | Key management, monitoring, operational controls, external integrations, browser validation, and PostgreSQL verification remain |

Do not use this prototype for real VASP operations or claim it is fully Travel Rule compliant, certified, or production-ready.

## Core operations screen refresh — 2026-11-22

### Implemented in source

- **Dashboard:** clickable workspace totals, current request-status distribution, persisted status-history event trends for 24 hours / 7 days / 30 days / all time, severity links, recent request activity metadata, VASP directory summary, and quick actions. Trend series counts starts, completions, and rejections; it does not estimate request backlog, funds, or blockchain volume.
- **Transaction flow analyzer:** scoped server-side search, status/direction, risk band, sender/receiver VASP, asset, UTC date range, sortable columns, pagination, row selection, and a route panel backed by the selected request’s persisted status history.
- **Risk assessment and findings:** real highest visible stored score, score bands, finding severity distribution and rule-type/severity matrix, severity/state/type/search filters, pagination, exchange context, rule explanations, and cautious operator guidance for the four rule types emitted by the current local engine.
- Added API support for those request filters, `finding_type` filtering, selected-period persisted event series, finding-type aggregates, highest visible score, and request metadata on recent activity. Existing authentication and VASP scoping are applied before aggregation and filtering. No schema or migration changes were needed.
- Added backend regressions for filter semantics, exact score sorting, date validation, event series and cross-VASP scope; added frontend tests for request query construction, score bands, rule guidance, and analytics period parameters.

### Verification

- Backend source suite: `backend\.venv\Scripts\python.exe -m pytest -q` — **23 passed, 0 failed**, one Starlette/httpx TestClient deprecation warning.
- Frontend suite: `frontend\npm.cmd test` — **22 passed, 0 failed, 0 skipped**.
- Production build: `frontend\npm.cmd run build` — **passed**. Existing Three.js chunk warning remains at **752.58 kB minified / 192.88 kB gzip**.
- Chrome desktop visual pass at `http://127.0.0.1:5173`: dashboard, transaction analyzer, and risk center rendered within the existing sphere; advanced transaction filters expanded. The signed-in workspace showed zero requests and the sidebar indicated membership pending, so this pass did not verify populated record details or a live Alpha → Beta exchange. Browser console/network and mobile viewport were not inspected.
- Read-only live OpenAPI check at port 8000 omitted `/api/v1/compliance/inbox` and `/api/v1/compliance/findings`; it also did not list the added analytics/filter parameters. Therefore the source-level additions are verified by the isolated backend suite, but are not verified against the currently served backend process. That process was not restarted or terminated; identify its owning terminal and start the current source before using these UI/API features.
- No database or migration files changed. Existing database state was left untouched.

### Remaining limitations

- The live backend runtime remains stale relative to source and blocks populated browser verification against the latest contracts. It lacks the inbox and findings list routes in OpenAPI. The configured SQLite database remains at migration revision 0005; do not migrate it while the unidentified listener may be using it.
- The current signed-in browser workspace has no visible request data. A populated route panel, finding detail, and dashboard trend require demo or user records in an updated backend runtime.
- Console/network diagnostics, mobile/responsive browser inspection, and WebGL performance/memory checks were not part of this screen refresh.
- This change does not add remote VASP transport, external AML/sanctions screening, full IVMS 101 conformance, or production risk decisions.

## 2026-11-22 stabilization continuation

- Added the dashboard's deterministic local workflow walkthrough and a separately labeled API-backed send path. The local walkthrough is explicitly non-persistent and makes no API calls; the API path creates a real fictional request and reports only the response returned by the gateway. It does not auto-acknowledge or complete an exchange.
- Added exact decimal-string validation and transaction form input handling to avoid JavaScript floating-point parsing for monetary values.
- Backend tests: **23 passed, 0 failed** (one Starlette/httpx `TestClient` deprecation warning). Frontend tests: **27 passed, 0 failed, 0 skipped**. `npm.cmd run build`: **passed**; the existing 752.58 kB minified Three.js core chunk warning remains.
- Runtime recheck found Vite listeners on ports 5173, 5174, and 5175, and two listeners on port 8000. Windows did not expose enough process metadata to identify each service's command line and working directory safely. The live port-8000 OpenAPI is older than source and omits the inbox/findings routes and new query parameters. No process was terminated or restarted.
- Read-only Alembic current is `0005_finding_state_constraints`; source head is `0007_unique_sender_transaction_reference`. No migration was applied and no local database or `.env` file was modified.
- Initial Chrome inspection showed the sign-in screen with an expired session. A later authenticated Chrome observation rendered the dashboard inside the spherical workspace. `/api/v1/auth/me`, `/health`, and `/api/v1/analytics?period=7d` returned 200 in the Network panel; Vite/Three/R3F/GSAP/font resources in the reviewed rows returned 200 or 304. The local demo path was driven through Initiated, Validating, Transmitted, Review Required, and Acknowledged, then reset. It made no API request. The current VASP user was gated from the real send action, so the real Alpha → Beta browser path was not run.

### Continuation limitations

- Safely identify the owning terminals for the existing listeners before restarting services or applying migrations.
- Sign in manually in Chrome after the updated backend is running to verify the authenticated sphere and Alpha → Beta flow. No credentials were entered or inspected during this pass.
- The frontend local walkthrough is a scripted presentation aid. It does not exercise backend validation, encryption, risk evaluation, or persistence. Only the explicit API send button contacts the gateway.

## 2026-11-22 stabilization continuation

- The dashboard includes a deterministic local walkthrough and a separately labeled API-backed fictional request action. The local walkthrough is illustrative in-memory UI state only; it does not call the gateway, run compliance/encryption, or persist. The API action sends through the existing client and does not simulate Beta's decision.
- Amount entry and validation use exact decimal strings, with BigInt boundary checks and no `Number()` coercion.
- Backend suite: **23 passed, 0 failed** (one Starlette/httpx deprecation warning). Frontend suite: **27 passed, 0 failed, 0 skipped**. Vite production build: **passed**, with the existing 752.58 kB minified Three.js core chunk warning.
- Runtime diagnostics: Vite listeners on 5173/5174/5175; two listeners on port 8000. Windows denied sufficient process metadata to identify the owners' commands and working directories. Live port-8000 OpenAPI is stale and omits current inbox/findings routes and query fields. No process was stopped or restarted.
- Read-only migration check reports `0005_finding_state_constraints`; source head is `0007_unique_sender_transaction_reference`. No migration, database write, or `.env` edit was performed.
- The authenticated sphere was visibly rendered in the later Chrome session; the background scene animated between captures. DevTools Console showed the React DevTools informational message and one Three.js `THREE.Clock` deprecation warning, with no JavaScript exception observed. The dashboard was also visible at approximately 702 px browser width with its compact navigation and cards; a dedicated 390 px mobile emulation and WebGL performance/memory profiling were not run. The live API remains stale and no populated real workflow was available.

## Final completion continuation — 2026-11-23

This section supersedes the earlier dashboard-simulation description above. The old frontend-only status machine was removed. The Overview panel now submits to the authenticated create API, reads request detail and server history, polls eligible in-progress states, and links Beta users to their own protected inbox. The panel stores only the selected request ID in `sessionStorage`; clearing the view does not alter backend data. Every correction/retry makes a new reference and record.

- Backend: `backend\.venv\Scripts\python.exe -m pytest -q` — **23 passed, 0 failed**, one Starlette/httpx deprecation warning.
- Frontend: `frontend\npm.cmd test` — **27 passed, 0 failed, 0 skipped**. Production build passed; Three.js core still warns at **752.58 kB minified / 192.88 kB gzip**.
- `pip check` — no broken backend requirements. `docker compose config --quiet` exited successfully; Docker emitted an access-denied warning while reading the user's Docker CLI config, and no containers were started.

## Dedicated 3D exchange visualizer — 2026-12-01

- Added the authenticated `/exchange-visualizer` route outside the regular workspace shell. The existing dashboard sphere remains in the main workspace. The sidebar now opens the immersive route and stores the internal return path; “Back to Main Workspace” rejects unsafe/external return targets.
- The visualizer loads up to 100 newest requests from the existing authorized requests API and fetches the selected request through its existing authorized detail endpoint. It shows that response's sender, receiver, amount, asset, network, status, update time, and persisted status history. It does not call the protected-payload endpoint or initiate workflow decisions. Empty and API error states use the server response and do not manufacture demo records.
- Transactions retains its existing search, filters, records, current request status, route summary, and status timeline. The embedded scene was replaced by an “Explore Exchange in 3D” handoff that opens the selected record in the dedicated route.
- Reused the existing status-driven Three.js scene and shared WebGL compatibility/fallback layer. Rotation starts off; the page provides rotate, center, and reset controls, honors reduced-motion settings, and keeps the interactive DOM fallback available if WebGL cannot initialize. The exchange-only disclaimer remains visible.
- Added regression tests for protected route placement, request and detail API usage, omission of protected-payload calls, safe return navigation, sidebar handoff, preserving transaction details, responsive rules, status mapping, and fallback controls.
- Frontend verification on 2026-12-01: `npm.cmd test` — **60 passed, 0 failed, 0 skipped**. `npm.cmd run build` — **passed**. Vite still reports the existing Three.js core chunk at **752.63 kB minified / 192.91 kB gzip**.
- Browser verification is **not completed**. The connected Edge window was at the local `/login` page and displayed a browser password-save prompt; no credentials were entered and the prompt was not manipulated. Therefore the protected visualizer's authenticated layout, WebGL scene, controls, API response, and mobile appearance were not visually verified. No services were restarted, no backend routes were changed, and no database or migration was touched.
- The complete migration chain reached `0007_unique_sender_transaction_reference` on a throwaway SQLite database. The configured database remains SQLite at `0005_finding_state_constraints` with 0 request rows; it was not migrated, reset, seeded, or backed up/rewritten.
- A temporary API runtime on port 8001 and Vite on 5173 were verified against a separate temporary seeded SQLite database. HTTP integration checks verified OpenAPI inbox/findings, `TRANSMITTED → ACKNOWLEDGED`, `REVIEW_REQUIRED → REJECTED`, persisted status propagation, receiver-only payload access, sender denial, unauthenticated inbox denial, and admin audit access. The temporary services and generated test database were removed after verification.
- Chrome inspection was not completed in this pass. Computer Use stopped before navigation because its Windows policy guard could not determine the active Chrome URL with enough confidence. The updated panel's visual rendering, DevTools console/network, 390 px layout, and WebGL performance remain unverified. Earlier Chrome observations of the sphere are historical and do not verify this panel change.
- The project directory has no `.git` metadata, so a Git status/diff or commit could not be produced. Existing `.env` files and secrets were not printed or changed.

See [FINAL_COMPLETION_REPORT.md](FINAL_COMPLETION_REPORT.md), [SETUP_GUIDE.md](SETUP_GUIDE.md), and [SECURITY.md](SECURITY.md) for current instructions and the acceptance boundary.

- Follow-up protected-route check: navigating to `/received` after the browser session expired redirected to `/login`; DevTools showed two handled `/api/v1/auth/me` 401s. The inbox request itself was not attempted without a valid session. The sign-in page contained browser autofill, which was left untouched.

## Final live verification — 2026-11-25

This section supersedes earlier runtime and browser limitations in the historical Phase 5 snapshots above.

- Configured SQLite is at Alembic revision 0007, equal to source head; integrity check is ok with zero foreign-key violations. No configured-database migration or demo seed was run.
- Final configured counts: 2 users, 2 roles, 2 VASPs, 0 exchange requests/findings/status-history/messages/identity/risk records, and 17 audit records. One metadata-only LOGIN_SUCCEEDED row appeared compared with the initial count of 16. Its origin is unknown and it was preserved.
- A current-source API and browser workflow on an isolated SQLite database verified Alpha submission, Beta inbox/payload access and acknowledgment, sender denial of receiver-only actions, status propagation, audit history, review-required findings, and rejection. The isolated test database was removed afterward.
- The configured UI user had no VASP membership. A configured-user Risk page returned Not Found once; the matching source route worked against the isolated API, so the live discrepancy remains unresolved.
- Backend tests: 23 passed, 0 failed, with one Starlette/httpx TestClient deprecation warning. Frontend tests: 27 passed, 0 failed, 0 skipped. Production build passed with the existing 752.58 kB minified Three.js core chunk warning.
- The spherical workspace rendered in the connected in-app browser at desktop, tablet, and mobile-sized viewports. Some panels needed a short camera/layout settling delay. No full DevTools Network waterfall, WebGL fallback test, memory/FPS benchmark, PostgreSQL run, or production security review was completed.
- No application source, models, migrations, environment files, or secrets were changed. The four companion verification/demo documents were added and README.md was updated. This folder has no Git metadata.

See FINAL_LIVE_VERIFICATION_REPORT.md for evidence and limitations, VERIFIED_FEATURES.md for verified behavior, REMAINING_BLOCKERS.md for unresolved items, and FINAL_DEMO_CHECKLIST.md for the repeatable local demo sequence.

## Final Chrome verification continuation — 2026-11-26

- The existing Chrome tab at `127.0.0.1:5173` rendered the authenticated dashboard and spherical scene. The account showed pending/unassigned VASP membership. The VASP directory showed two active provider records; scoped request, inbox, compliance, and risk API calls returned 403. The prior Risk-page 404 did not recur, but its historical cause remains unknown.
- Read-only browser observations covered the dashboard, transactions list, VASP directory, receiver inbox, risk page, compliance page, login redirect, admin denial, and a deliberately invalid transaction ID. A complete login, detail, receiver-decision, audit, route-click, or responsive viewport walkthrough was not completed. No transaction or identity data was created or changed.
- Chrome DevTools showed a missing favicon 404 (addressed by a declared SVG asset), a `THREE.Clock` deprecation warning, scoped 403 API responses, the expected invalid-ID 404, and a renderer context-loss message during route transition. No uncaught React/JavaScript exception was visible. The browser tool stopped before post-fix reload or mobile/tablet checks.
- Added an authenticated-sphere React error boundary with a standard DOM dashboard fallback; added explicit top-bar route title resolution for receiver, admin, creation, and detail routes; added an SVG favicon. Regression tests were added for fallback wiring, route titles, and the favicon asset.
- Backend tests: **24 passed**, 0 failed; one Starlette/httpx deprecation warning. Frontend tests: **32 passed**, 0 failed, 0 skipped. Production build: **passed**, 3,045 modules transformed; the 752.58 kB minified Three.js core warning remains.
- No services were restarted or terminated. No configured database was inspected or modified, and no migration or seed was run.
- Hackathon demo readiness is **partial and conditional**: the current account cannot access the Alpha/Beta workflow without an authorized VASP membership and visible demo records. Production deployment is not ready.

## Final demo readiness continuation — 2026-11-27

- Verified a dedicated fictional demo environment at `backend/demo_data/northstar-hackathon/gateway.sqlite3`, with separate generated credentials and keys. The configured `backend/travelrule.db`, `.env`, and its accounts were not changed by this browser continuation. The isolated demo database had already been migrated through source head 0007 during its isolated setup.
- Ran the current-source UI/API workflow in the ChatGPT in-app browser at 5176 with the isolated API on 8001: Admin VASP/user pages, Alpha request creation, Beta inbox/payload access, acknowledgment, reasoned rejection of a review-required request, status history, risk findings, dashboard totals, and audit details. Seven persisted requests and two local findings appeared in the Admin dashboard. Backend regression tests cover outsider denial and scoped analytics.
- The native Chrome window was not connected to Northstar (it showed AWS Skill Builder). The in-app browser said `3D rendering is unavailable`; the standard route fallback remained accessible. This does not verify Chrome WebGL, animation, or explicit viewport behavior. DevTools console and network waterfall were unavailable in the connected browser surface.
- Fixed demo setup reruns after a receiver decision: idempotent replay now reads and preserves the current status instead of attempting another decision. Updated the path regression fixture to use the dedicated guarded database constant.
- Backend: `backend\.venv\Scripts\python.exe -m pytest -q` — **28 passed**, 0 failed, 1 Starlette/httpx deprecation warning. Frontend: `npm.cmd test` — **33 passed**, 0 failed, 0 skipped. Production build passed with 3,046 modules; Three.js core warning remains at 752.58 kB minified / 192.88 kB gzip.
- The isolated demo API and frontend remain available on 8001 and 5176. See [DEMO_SETUP_GUIDE.md](DEMO_SETUP_GUIDE.md) and [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md) for repeatable setup and a five-minute presentation flow.
- Current readiness is **PARTIALLY READY for a hackathon demo** and **NOT READY for production or real VASP use**. The Chrome/WebGL, viewport, and console/network gaps are recorded in [FINAL_DEMO_READINESS_REPORT.md](FINAL_DEMO_READINESS_REPORT.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).

See [FINAL_VERIFICATION_REPORT.md](FINAL_VERIFICATION_REPORT.md) for the complete verification matrix and [REMAINING_LIMITATIONS.md](REMAINING_LIMITATIONS.md) for outstanding checks.

## WebGL resilience update — 2026-12-01

- Source review found the authenticated workspace relied on React Three Fiber's `Canvas` fallback nested inside the HTML `<canvas>`, plus a React error boundary. That does not reliably handle browsers where the canvas element exists but WebGL context creation fails. Source dimensions are explicitly set to fill their parents; no zero-size cause was found in the stylesheet. The actual browser-specific failure mode is still unconfirmed.
- Added a shared WebGL capability probe and renderer lifecycle adapter used by the authenticated workspace, the legacy compliance sphere, and the cinematic scene. It checks WebGL 2 then WebGL 1, releases a temporary probe context, caches the probe for Strict Mode and scene reuse, isolates renderer exceptions, handles context loss/restoration, pauses R3F's frame loop during loss, and exposes a retry action where the fallback is interactive.
- The fallback now presents an animated Alpha → gateway → Beta diagram (static under reduced-motion settings) and preserves the current dashboard in a standard DOM panel. It does not invent transaction state. During startup/recovery, dashboard components mount in only one renderer tree at a time.
- Frontend: `npm.cmd test` — **40 passed, 0 failed, 0 skipped**. `npm.cmd run build` — **passed**, 3,051 modules transformed. Existing Three.js chunk advisory remains at **752.58 kB minified / 192.88 kB gzip**.
- Backend: `backend/.venv/Scripts/python.exe -m pytest -q` — **28 passed, 0 failed**, one Starlette/httpx deprecation warning. Backend tests used their isolated temporary SQLite database. No application source outside the frontend changed; no configured database, migration, seed, or service was touched.
- Browser verification of the new fallback and full 3D renderer is **not completed**. Computer Use could not select the Northstar browser window with a verified URL, and this pass did not start another server. The capability, state transitions, context event handling, scene wiring, tests, and build were verified in source/automated checks only.

## Demo account login verification — 2026-12-01

- Root cause: the standard frontend at `127.0.0.1:5173` proxies to the main API on port 8000, which was not listening during this check. The three demo accounts exist only in the separate, isolated demo database served by the demo API on port 8001. The demo frontend at `127.0.0.1:5176` proxies to that API. The standard frontend therefore showed a proxy 500 as a generic login error when used with demo-only accounts.
- Read-only checks confirmed the generated Admin, Alpha, and Beta demo account records are active, their password hashes match the generated local demo credentials, and Alpha/Beta have the expected VASP memberships. Direct login API requests and requests through the demo frontend proxy returned 200 for all three. Credential values and access tokens were not printed.
- Updated frontend 5xx error mapping to show a safe backend-availability hint rather than leaking proxy details or presenting the generic error. Added a regression test for a text/plain proxy 500. Added the correct demo URL and port distinction to `DEMO_SETUP_GUIDE.md`.
- The existing Edge tab was navigated to `http://127.0.0.1:5176/login` and the demo login page rendered. The credential form was not submitted in the browser; authenticated dashboard rendering from this login attempt is therefore **not tested**.
- Runtime: observed demo Vite PID 13092 on 5176 and demo API PID 13020 on 8001; standard Vite PID 37260 on 5173; no listener on 8000. Services were not started, stopped, or restarted. The PID 13020 executable and start time were observable, but its command line and working directory were not available through the current process-inspection interface.
- Data safety: inspected only the isolated, marked demo SQLite database read-only. No configured database, migration, seed, `.env`, or secret was changed. Successful demo login requests created expected login audit metadata only in the isolated demo database.
- Frontend tests: `npm.cmd test` — **41 passed, 0 failed, 0 skipped**. Production build — **passed**, 3,051 modules; existing Three.js chunk warning remains (752.58 kB minified / 192.88 kB gzip). Backend tests: `backend/.venv/Scripts/python.exe -m pytest -q` — **28 passed, 0 failed**, one Starlette/httpx deprecation warning.
- Demo login should be performed at `http://127.0.0.1:5176/login` while the guarded demo API is running on 8001. Use the standard 5173 UI only with its corresponding main API on 8000.

## Interactive VASP exchange visualization — 2026-12-01

- Replaced the selected transaction's static route strip with an interactive, status-driven Alpha → Gateway → Beta visualization on the existing Transactions screen. It consumes the existing request-detail API and active VASP directory data; it does not create or fabricate transaction data.
- The server's current status and persisted status history drive the scene and timeline. Sender/receiver acknowledgments, review-required, rejection, and information-exchange completion each have distinct visual states. Completion is explicitly described as information exchange only, not blockchain approval.
- Added orbit/drag, zoom, reset, clickable node details, reduced-motion behavior, responsive scene settings, and a keyboard-readable SVG/DOM fallback for WebGL unavailability. The panel displays only existing API metadata; protected originator/beneficiary identity payload is not read or rendered. Field-level identity validation is labeled unavailable because the current API does not return it.
- Frontend tests: `npm.cmd test` — **48 passed, 0 failed, 0 skipped**. Production build: **passed**, 3,055 modules transformed. Vite retains the existing Three.js core chunk warning (752.63 kB minified / 192.91 kB gzip).
- Browser check: the available Northstar Edge tab showed the logged-out `/login` screen. The authenticated Transactions page, scene rendering, interaction, fallback, and responsive behavior could not be visually verified in this session. No credentials were entered. No backend process, database, migration, or secret was changed.
- Backend tests were not rerun because this change is frontend-only; prior backend results above are historical and do not verify backend behavior for this component.

## UI readability and typography pass — 2026-12-01

- Added a shared type scale and readable overrides across the app shell, sidebar, headers, cards, metrics, tables, filters, forms, dialogs, feedback states, authentication screens, dashboard workflow widget, sphere panels, cinematic page, and WebGL fallbacks. Legacy text rules below 11px now have scoped overrides on those surfaces; ordinary copy and controls use 14–16px, metadata is at least 11–12px, and headings follow the shared scale.
- Increased transaction filter hit areas, table padding, lifecycle card spacing, selected-route panel spacing, 3D node labels, timeline text, and responsive panel sizing. Tables retain horizontal scrolling where needed; the existing dark navy/cyan theme, API bindings, and 3D components remain in place.
- Added responsive adjustments for 1366px, 1020px, 760px, and 420px breakpoints, plus regression tests ensuring old micro-type declarations remain overridden and desktop/mobile typography rules remain present.
- Frontend tests: `npm.cmd test` — **51 passed, 0 failed, 0 skipped**. Production build: **passed**, 3,056 modules transformed; the existing Three.js core chunk warning remains at 752.63 kB minified / 192.91 kB gzip.
- Browser verification is limited: Edge accessibility reported `127.0.0.1:5176/login`, with no authenticated session. The screenshot returned by the Windows capture helper did not correspond to that Edge page. Transactions, dashboard, viewport widths, overflow, and actual typography therefore remain visually unverified. No credentials were entered; no backend service or database was changed.
## Required mobile number on account registration — 2026-12-01

- Public account creation now requires an international-format mobile number and normalizes it to `+` followed by 8–15 digits. This is format validation only, not proof of number assignment or ownership. The registration form places Mobile Number between Email Address and Password and posts it through the existing registration API.
- Added a nullable `users.mobile_number` field and Alembic revision `0008_user_mobile_number`; existing users remain valid with no number. Authenticated users see their own number in `/api/v1/auth/me` and Settings; the admin user directory exposes numbers for account management. Admin-created accounts may omit it to preserve the existing admin API contract.
- Added backend checks for required/invalid input, normalization, persistence, profile and admin visibility, plus repeatable SQLite Alembic upgrade coverage. Added frontend form-contract and account Settings regression tests. Backend: `python -m pytest -q` — **31 passed, 0 failed** (one Starlette/httpx deprecation warning). Frontend: `npm.cmd test` — **62 passed, 0 failed, 0 skipped**. Production build passed (3,059 modules); existing Three.js core chunk warning remains at 752.63 kB minified / 192.91 kB gzip.
- The migration was applied twice only to an isolated in-memory SQLite database as a regression check. The configured local database was not migrated; apply `alembic upgrade head` from `backend` when ready to use this schema change.

## Production demo authentication and VASP provisioning — 2026-12-02

- Authentication source review: `/api/v1/auth/login` lowercases the submitted email, rejects unknown/inactive users and incorrect Argon2 passwords with the same `401`, and issues a signed expiring JWT for active accounts. Protected routes use the bearer JWT, current active-user lookup, role checks, and VASP scope. No password/hash/token is returned by login or provisioning.
- The documented demo emails are `admin.demo@example.com`, `alpha.demo@example.com`, and `beta.demo@example.com`; there are no source-controlled default passwords. The local isolated demo setup generates random credentials in Git-ignored `backend/demo_data/northstar-hackathon/demo-local-secrets.json`. These do not transfer to Render. Production requires `DEMO_SEED=false`, suppressing startup creation of demo VASP rows; startup may create only a separately configured bootstrap administrator, and it never creates the Alpha/Beta member users.
- Added an explicit production-only, token-gated, hidden-from-OpenAPI provisioning route and service. It creates only missing demo users and active Alpha/Beta VASPs, associates Alpha/Beta correctly, uses the regular Argon2 hash function, serializes concurrent PostgreSQL requests with an advisory lock, and records metadata-only audit counts. Existing users, passwords, roles, active flags, membership, and existing VASP records are not rewritten. Conflicting existing records produce `409` and rollback. Remove the operator token after the one-time call to disable the route.
- Tests now cover the three logins and roles, Admin-only route, Alpha/Beta associations, authenticated active-VASP directory response used by the receiver dropdown, repeated provisioning without password reset, incorrect password, inactive account, missing/invalid token, and conflict rollback/preservation.
- Verification on 2026-12-02: backend `python -m pytest -q` — **55 passed**, one existing Starlette/httpx deprecation warning; frontend `npm.cmd test` — **66 passed**; `npm.cmd run build` — **passed** with the existing Three.js chunk-size warning. All test databases were temporary SQLite fixtures; the build does not exercise a deployed login.
- Local read-only database check: the isolated demo SQLite DB contains active demo users and Alpha/Beta membership; the configured `backend/travelrule.db` does not contain those demo users and has the two active VASP identifiers. Neither database was changed. The isolated demo DB is at revision `0007_unique_sender_transaction_reference`; current source head is `0008_user_mobile_number`.
- **Production PostgreSQL is unqueried and unchanged in this task.** I had no Render database connection or safe production read-only query path. Therefore user/role/VASP row counts, password verification, and the production Alembic revision are **NOT VERIFIED**. The production login is not claimed fixed. Provisioning requires deploying this code, setting the one-time Render environment secrets, invoking the endpoint, and testing the real logins and VASP directory response.
- Exact operator procedure, secret handling, conflict handling, and cleanup are in [README.md](README.md#one-time-render-demo-account-provisioning) and [backend/README.md](backend/README.md#one-time-demo-account-provisioning-on-render). See [backend/API_DOCUMENTATION.md](backend/API_DOCUMENTATION.md#one-time-production-demo-account-provisioning) for its guarded API contract.

## Production deployment integration follow-up — 2026-12-02

- CORS now includes the exact current Vercel origin `https://cryptocurrency-travel-rule-compliance-gateway-k4r08j32q.vercel.app` plus the earlier supplied exact alias. The production API client falls back to the Render URL if `VITE_API_BASE_URL` is local, relative, insecure, credential-bearing, or path-qualified.
- Provisioning now uses active `ALPHA-DEMO-001` (Exchange Alpha, US) and `BETA-DEMO-001` (Exchange Beta, GB) records. It does not rewrite conflicting existing VASPs, passwords, roles, active states, or member links. Alpha/admin sender behavior and the receiver selector use these IDs while retaining the isolated local legacy-ID path.
- Demo passwords are operator-selected and have no source-code defaults. The provisioning route creates only absent users; an `existing_unchanged` result means the supplied password was not applied. There is currently no password-reset endpoint, which is recorded in the deployment instructions.
- The Vercel project config is in `frontend/vercel.json` for the `frontend` project root; it serves React deep links from `index.html` and excludes `/api/*` and `/health`. The transaction form and workflow preview now use the authenticated active-VASP API directory and never offer the current sender as receiver. Spherical live-data panels no longer fall back to fabricated entries or totals.
- Final local verification: backend **58 passed**, one existing Starlette/httpx deprecation warning; frontend **74 passed**; Vite production build **passed** with the existing Three.js core chunk warning (752.63 kB minified, 192.91 kB gzip); `git diff --check` passed.
- The tests use isolated SQLite fixtures and do not verify a Render PostgreSQL database. The default network sandbox denied public HTTPS sockets; a read-only elevated probe then timed out for Render health, Vercel deep link, and CORS OPTIONS. Browser inventory was unavailable. Deployment of these changes, production account/VASP presence, actual production login, CORS headers, and SPA deep-link behavior therefore remain **NOT VERIFIED**. No remote provisioning request or database write was made.

## Demo login production diagnosis follow-up — 2026-12-02

- Source review confirms the login rejection is a generic `401` from `POST /api/v1/auth/login`; the frontend maps that status to “That email and password combination was not recognized.” The endpoint expects JSON `{email, password}`, uses the shared `pwdlib` Argon2 hash implementation, rejects missing/inactive/wrong-password users generically, then returns a JWT. Login does not reject a user based on role or VASP membership; those checks control later protected APIs.
- Render uses `DATABASE_URL` to construct the SQLAlchemy engine at process import, and production configuration requires PostgreSQL. Docker startup runs Alembic against that same configured database before Uvicorn. Source cannot establish the deployed database hostname, current migration revision, rows, or whether a provisioning call ran; no Render connection/dashboard access was available, and no remote request or database write was made.
- Concrete provisioning cause: demo environment variables are only inputs to `POST /api/v1/internal/demo-provisioning`; startup and `DEMO_SEED` do not create demo users. The route is hidden from OpenAPI and requires `APP_ENV=production` plus `X-Demo-Provisioning-Token`. If called after the users already exist with matching role/status/membership, it deliberately preserves passwords, so changed `DEMO_*_PASSWORD` values do not reset them. No source-controlled passwords exist. The actual configured password values and whether Render provisioning already ran remain unknown.
- Login now performs a case-insensitive lookup for legacy mixed-case email rows and rejects ambiguous case-variant duplicates with the same generic 401. Secret-safe JSON logs report account-found, active state, password verification outcome, role category, VASP membership state, provisioning created/skipped outcome, and whether configured credentials match existing accounts; they omit emails, passwords, hashes, tokens, and personal identity data. Provisioning returns `configured_credential_matches` booleans without modifying existing accounts.
- Verification after these changes: backend `.venv\Scripts\python.exe -m pytest -q` — **61 passed**, one existing Starlette/httpx deprecation warning; frontend `npm.cmd test` — **74 passed, 0 failed, 0 skipped**; `npm.cmd run build` — **passed** (3,060 modules; existing Three.js core chunk warning, 752.63 kB minified / 192.91 kB gzip). Test DBs are isolated SQLite; no Render PostgreSQL authentication was tested.
- **Production login is not claimed fixed.** Deploy the updated source, explicitly call the token-protected provisioning route, inspect only the status and credential-match booleans, then log in with the exact password values from the password manager/Render configuration. If an existing account returns `configured_credential_matches: false`, stop: this additive provisioning action will not change it and the application has no password-reset endpoint. Verify actual production login and active VASP directory before calling the issue resolved.
