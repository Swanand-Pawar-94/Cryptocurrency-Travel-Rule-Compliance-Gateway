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
- The Vercel project must use `frontend` as its Root Directory so the committed SPA routing config applies. Deep links load `index.html`; `/api/*` and `/health` are excluded. Production API URL overrides are accepted only for HTTPS, non-local URLs.

The backend also supports `ACCESS_TOKEN_MINUTES`, `REVIEW_THRESHOLD_AMOUNT`, `SUPPORTED_ASSETS`, `SUPPORTED_NETWORKS`, `CORS_ORIGINS`, `DEMO_SEED`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. The threshold and catalogs are deployment configuration; the UI does not provide runtime editing.

## Render backend deployment

The backend Docker image and Render environment setup are documented in [backend/README.md](backend/README.md#render-docker-deployment). The production API requires Render PostgreSQL and an exact HTTPS Vercel origin in `CORS_ORIGINS`; the local SQLite demo remains separate.

### One-time Render demo-account provisioning

Production startup deliberately has `DEMO_SEED=false`; local SQLite demo users and credentials are not copied to Render. After deploying the provisioning code, use the Render dashboard to add `DEMO_PROVISIONING_TOKEN` (unique random value, 32–256 ASCII characters) and `DEMO_ADMIN_PASSWORD`, `DEMO_ALPHA_PASSWORD`, and `DEMO_BETA_PASSWORD` (three different, private values, each 12–128 characters). The email settings are optional and default to `admin.demo@example.com`, `alpha.demo@example.com`, and `beta.demo@example.com`. Provisioning creates `ALPHA-DEMO-001` (Exchange Alpha, US) and `BETA-DEMO-001` (Exchange Beta, GB); the authenticated active-VASP directory supplies the receiving dropdown. Store the chosen passwords and one-time token in a password manager; do not put them in source control, frontend `VITE_*` settings, issue reports, or chat. Keep `DEMO_SEED=false`.

Save the Render environment changes and deploy/restart the free web service so these settings load. From a trusted Windows PowerShell session, invoke the one-time HTTPS endpoint without putting the token in command history:

```powershell
$secureToken = Read-Host "Render demo provisioning token" -AsSecureString
$tokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
try {
    $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPtr)
    Invoke-RestMethod -Method Post `
      -Uri "https://cryptocurrency-travel-rule-compliance.onrender.com/api/v1/internal/demo-provisioning" `
      -Headers @{ "X-Demo-Provisioning-Token" = $token }
} finally {
    if ($tokenPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPtr) }
    $token = $null
    $secureToken.Dispose()
}
```

The response contains created/existing status labels plus per-account `configured_credential_matches` booleans. It creates missing rows additively and never changes an existing account's password, role, active state, or membership, or renames an existing VASP. A `409` means an existing row needs review; stop and do not try to work around it by deleting data. If an account reports `existing_unchanged` with `configured_credential_matches: false`, the current Render password setting does not authenticate against that existing account and provisioning did not change it. The application currently has no password-reset endpoint, so use that account's already-known password or arrange a separately reviewed recovery workflow; rerunning this operation will not rotate credentials. On success, remove the provisioning token and all three demo password variables from Render, save/redeploy, and keep the chosen login credentials in your password manager. The endpoint then returns `404`. Confirm the roles by logging in through the production UI, and confirm the receiver directory using the authenticated `GET /api/v1/vasps?status=ACTIVE`; the transaction selector uses that route. Do not claim this is complete until the real Render response and logins have been checked.

An example response when all three accounts and both VASPs are newly created is:

```json
{
  "status": "completed",
  "accounts": {"admin": "created", "alpha": "created", "beta": "created"},
  "vasps": {"ALPHA-DEMO-001": "created", "BETA-DEMO-001": "created"},
  "configured_credential_matches": {"admin": true, "alpha": true, "beta": true}
}
```

`configured_credential_matches` is `true` for new accounts because the configured password was just hashed for that account. Existing accounts report whether the configured password verifies against their current hash; the password itself and the hash are never returned. Environment variables alone do not create accounts: this explicit `POST` must be executed.

This one-time operator endpoint is disabled when `APP_ENV` is not `production` or `DEMO_PROVISIONING_TOKEN` is absent, is omitted from Swagger, is intended to be called over HTTPS with a high-entropy header token, and records metadata-only audit counts. It does not reset or overwrite existing records. See [backend/API_DOCUMENTATION.md](backend/API_DOCUMENTATION.md#one-time-production-demo-account-provisioning).

### Vercel SPA routing and production origin

Set the Vercel project's Root Directory to `frontend`, Framework Preset to Vite, Build Command to `npm run build`, and Output Directory to `dist`. The [`frontend/vercel.json`](frontend/vercel.json) rewrite sends React deep links to the SPA entry while leaving `/api/*` and `/health` unmatched. Set the public build-time variable `VITE_API_BASE_URL` to `https://cryptocurrency-travel-rule-compliance.onrender.com`; the client also uses this backend by default. In Render, set `CORS_ORIGINS` to the exact current site origin `https://cryptocurrency-travel-rule-compliance-gateway-k4r08j32q.vercel.app` (additional exact HTTPS origins may be comma-separated). The backend also recognizes the earlier supplied exact Northstar alias; it does not allow arbitrary Vercel subdomains.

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
