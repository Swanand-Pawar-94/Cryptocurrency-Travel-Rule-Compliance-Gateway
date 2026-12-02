# Cryptocurrency Travel Rule Compliance Gateway

This repository contains a React/Vite spherical operations console and a FastAPI gateway for exchanging Travel Rule information between VASPs. It records an information-exchange workflow; it does not execute, approve, block, or settle a cryptocurrency transfer.

The existing Three.js sphere, attached panels, camera/drag controls, sidebar, authentication screen, and dark cyan visual language remain the application environment. Authenticated modules use the central API client and live backend data.

## Implemented scope

- JWT bearer authentication, Argon2 password hashing, protected routes, administrator controls, active-account checks, and VASP-scoped request, inbox, finding, analytics, and payload access.
- VASP directory and member management, request creation with per-sender reference uniqueness, searchable/paginated transaction views, a receiver inbox, explicit payload access and decisions, acknowledgment-gated completion, UTC status history, and audit metadata.
- Encrypted identity, wallet, and message payload storage; integrity verification; idempotency; validation that omits submitted values from errors; deterministic compliance findings; explainable risk scores; and audited finding resolution.
- Versioned IVMS 101-inspired subset serialization. Amounts retain decimal precision through the API and SQLite stores the authoritative value as text; PostgreSQL uses `NUMERIC(24, 10)`. The retained legacy column is dual-written for old `NOT NULL` schemas and is not authoritative.
- Current analytics for request states, findings by severity, risk score bands, active VASPs, and recent activity. The dashboard trend series aggregates persisted lifecycle events; it does not estimate balances or transaction volume.
- The operations dashboard, transaction flow analyzer, and risk findings center use VASP-scoped backend data, source-backed filters, empty/unavailable states, and the existing spherical workspace.
- API-backed dashboard, transaction, inbox, compliance, risk, VASP, user, audit, analytics, and settings panels within the existing spherical UI.

The local adapter is in-process and is not remote VASP delivery. Findings are demonstration rules, not sanctions/AML screening. IVMS support is a partial subset. A successful information exchange does not approve an associated blockchain transfer. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), [backend/API_DOCUMENTATION.md](backend/API_DOCUMENTATION.md), [SECURITY.md](SECURITY.md), and [FINAL_COMPLETION_REPORT.md](FINAL_COMPLETION_REPORT.md).

## Requirements and configuration

- Windows with Python and Node.js installed.
- Backend virtual environment at `backend\.venv` and frontend packages at `frontend\node_modules`.
- SQLite is the default local database. `DATABASE_URL` selects the SQLAlchemy and Alembic database URL; PostgreSQL remains supported for deployment.
- Keep an existing `backend\.env` and its `JWT_SECRET` and `ENCRYPTION_KEY`. If there is no `.env`, copy `backend\.env.example` once and set unique local secrets. Do not put backend secrets in `VITE_*` variables.
- `VITE_API_BASE_URL` is a public build-time override. Local development uses Vite's `/api` and `/health` proxy to `127.0.0.1:8000`; a production build defaults to `https://cryptocurrency-travel-rule-compliance.onrender.com` when the variable is unset or blank.

The backend also supports `ACCESS_TOKEN_MINUTES`, `REVIEW_THRESHOLD_AMOUNT`, `SUPPORTED_ASSETS`, `SUPPORTED_NETWORKS`, `CORS_ORIGINS`, `DEMO_SEED`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. The threshold and catalogs are deployment configuration; the UI does not provide runtime editing.

## Render backend deployment

The backend Docker image and Render environment setup are documented in [backend/README.md](backend/README.md#render-docker-deployment). The production API requires Render PostgreSQL and an exact HTTPS Vercel origin in `CORS_ORIGINS`; the local SQLite demo remains separate.

## Start locally (Windows CMD)

For a guarded start of both services, run `start_all.bat` from the project root. It refuses occupied ports and does not stop existing processes. It asks before upgrading the configured database. For separate CMD windows, the manual commands are:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend in a second CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`. Backend health and OpenAPI are at `http://127.0.0.1:8000/health` and `http://127.0.0.1:8000/docs`. Startup scripts check the expected ports and stop with a diagnostic if a listener is present; they never terminate an existing process. Identify the owner from its terminal before restarting it.

Before migrating an existing database, inspect the effective `DATABASE_URL`, run `python -m alembic current`, and make a backup appropriate to that database. Do not reset the database. On 2026-11-25 the configured local SQLite file was read-only checked at `0007_unique_sender_transaction_reference` (the source head at that time); no migration or demo seed was run against it during final verification. Current source head: `0008_user_mobile_number`. The configured file contains existing accounts and VASP records, so use a separate isolated database for a fresh demo. See `FINAL_LIVE_VERIFICATION_REPORT.md` for the observed database counts and the audit event noted during the verification window.

## Demo

For a guarded, fictional Alpha → Beta environment, use the separate demo database described in [DEMO_SETUP_GUIDE.md](DEMO_SETUP_GUIDE.md):

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m app.scripts.prepare_demo_environment
```

Start the demo API in its own CMD window with `python -m app.scripts.run_demo_api`, then start Vite from `frontend` using `npm.cmd run dev -- --mode demo --host 127.0.0.1 --port 5176`. Open `http://127.0.0.1:5176`. The prepare command never seeds the configured application database, direct `seed_demo` CLI use is disabled, and reruns preserve receiver decisions. Generated demo-only credentials are stored in Git-ignored `backend\demo_data\northstar-hackathon\demo-local-secrets.json`. See [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md) for the five-minute storyline.

## Tests and build

Backend, from `backend`:

```cmd
call .venv\Scripts\activate.bat
python -m pytest -q
```

For local development, run migrations separately only after inspecting `DATABASE_URL`, checking the current revision, and making an appropriate backup; see [SETUP_GUIDE.md](SETUP_GUIDE.md). The Render Docker deployment runs `python -m alembic upgrade head` before Uvicorn starts and refuses to serve if migration or schema verification fails; see [backend/README.md](backend/README.md#free-plan-migration-behavior).

Frontend, from `frontend`:

```cmd
npm.cmd test
npm.cmd run build
```

Backend tests create a unique temporary SQLite database for each run and replay migrations on isolated databases; they do not drop tables in `travelrule.db` or `test_travelrule.db`. The suite does not replace a live PostgreSQL integration test.

## Current verification boundary

### 2026-11-22 continuation (historical)

The dashboard now creates fictional exchanges through the authenticated API and renders only server-returned request status, risk indicators, findings, standardization version, and persisted history. Beta receiver decisions remain in the protected inbox/detail screens. The selected request ID is retained in the browser session so the sender can sign out, let Beta respond, and sign back in to see the same persisted request. “Clear this view” clears only that selection; correction/retry creates a new request/reference.

The source and test results above are a historical snapshot. The later live verification below supersedes its runtime, database, and browser status.

### Final live verification — 2026-11-25

The backend suite passed **23 tests**, the frontend suite passed **27 tests**, and the production build passed with the existing Three.js core chunk warning (**752.58 kB minified / 192.88 kB gzip**). A browser-based Alpha → Gateway → Beta workflow was completed against an isolated SQLite database. The configured SQLite database was already at Alembic head and was not migrated or seeded. Its final live state, one un-attributed metadata-only login audit row, browser limits, and readiness matrix are recorded in [FINAL_LIVE_VERIFICATION_REPORT.md](FINAL_LIVE_VERIFICATION_REPORT.md). Companion checklists: [VERIFIED_FEATURES.md](VERIFIED_FEATURES.md), [REMAINING_BLOCKERS.md](REMAINING_BLOCKERS.md), and [FINAL_DEMO_CHECKLIST.md](FINAL_DEMO_CHECKLIST.md).

### Final demo readiness — 2026-11-27

The isolated Alpha → Gateway → Beta UI/API flow was exercised with generated fictional accounts. Beta accessed the protected payload, acknowledged a request, and rejected a review-required request with an audited reason. Admin VASP/user management and persisted audit views were also checked. Backend tests passed **28**, frontend tests passed **33**, and the production build passed. The current browser was the ChatGPT in-app browser: its 3D renderer reported unavailable and displayed the standard page fallback. The system Chrome app was on another site, so Chrome/WebGL, explicit responsive viewports, and DevTools console/network inspection remain unverified. The configured database and `.env` were left unchanged. See [FINAL_DEMO_READINESS_REPORT.md](FINAL_DEMO_READINESS_REPORT.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).

### Interactive exchange visualization — 2026-12-01

The selected transaction detail now includes an interactive 3D Alpha → Gateway → Beta view driven by the existing detail API, VASP directory, and persisted status history, with an SVG/DOM fallback when WebGL is unavailable. Frontend tests passed **48/48** and the production build passed; the existing large Three.js chunk warning remains. The available Northstar browser tab was logged out, so this new authenticated screen and its 3D rendering have not been visually verified. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for scope and verification limits.
