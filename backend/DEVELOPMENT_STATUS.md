# Backend development status

## Production integration and deployment follow-up — 2026-12-02

- Added the current deployed Vercel origin `https://cryptocurrency-travel-rule-compliance-gateway-k4r08j32q.vercel.app` to the production exact-origin CORS allowlist, retaining the earlier supplied Northstar alias and rejecting arbitrary wildcard origins.
- Production demo provisioning now creates active `ALPHA-DEMO-001` (US) and `BETA-DEMO-001` (GB) records and associates the Alpha and Beta demo accounts. The frontend reads active VASPs from the authenticated API for the receiver dropdown and excludes the current sender. The workflow preview chooses its receiver from that same API response.
- Added a Vercel SPA rewrite under `frontend/vercel.json` for deep links, excluding `/api/*` and `/health`. Production API URL overrides now require HTTPS and a non-local host; invalid production values fall back to the Render API URL.
- Removed fabricated analytics, transactions, audit events, and VASP entries from the spherical panels. API failures show an unavailable state; an API response containing an empty list stays an empty state.
- Demo passwords remain operator-selected with no source defaults. Provisioning never changes existing passwords, and the application has no password-reset endpoint; `existing_unchanged` therefore requires a known existing password or a separately reviewed recovery feature.
- Final local verification: backend **58 passed**, one existing Starlette/httpx deprecation warning; frontend **74 passed**; Vite production build **passed** with the existing Three.js core chunk warning (752.63 kB minified / 192.91 kB gzip); `git diff --check` passed.
- Vercel and Render project settings, live login, live VASP dropdown, CORS preflight, and Render PostgreSQL contents remain unverified. The default workspace denied HTTPS sockets and read-only elevated probes timed out. No deployment dashboard/database connection was available and no production provisioning request was made.

## Vercel to Render browser API setup — 2026-12-02

- Production settings include the exact current Vercel origin and earlier supplied Northstar alias in the CORS allowlist, while retaining exact-HTTPS validation and rejecting wildcard origins. Existing configured HTTPS origins remain supported.
- FastAPI's CORS middleware allows credentials, methods, and headers. The OPTIONS preflight for `POST /api/v1/auth/login` with `content-type` is covered by a test using this exact origin. Login expects JSON `{email, password}` and the frontend sends those fields to `/api/v1/auth/login`.
- Backend: **47 passed**, one existing Starlette/httpx deprecation warning. This includes the production-origin preflight test; it does not contact Render.
- Live Render/Vercel browser requests and the Vercel project's saved environment variables could not be inspected in this session (browser inventory unavailable and outbound HTTPS blocked). Production login and deployed CORS behavior remain unverified.

## Alembic revision storage width — 2026-12-02

- Alembic 1.20's default `alembic_version.version_num` is `VARCHAR(32)`, shorter than revision `0007_unique_sender_transaction_reference`. Docker startup now initializes the revision table before Alembic; the Alembic environment repeats the idempotent check under its migration lock. A missing table is created empty with `VARCHAR(128)`; an existing short PostgreSQL column is widened to `VARCHAR(128)`. Existing revision rows are preserved, and no revision is stamped or rewritten. SQLite keeps its local workflow; SQLite ignores the declared varchar length, and new revision tables use length 128.
- The previous failed PostgreSQL `UPDATE alembic_version` occurs within this project's default single Alembic transaction. PostgreSQL supports transactional DDL, and these migrations contain no explicit commit/autocommit boundary, so the failed run should roll back to the last committed revision. The next startup reads the actual database revision and resumes from it; the Render database was not queried here, so its current revision remains unverified.
- Added regression coverage for missing/existing SQLite tables, revision preservation and long IDs, PostgreSQL widening/create SQL, already-wide columns, startup ordering/fail-closed behavior, and an SQLite migration resume from revision `0006`. Backend: **46 passed**, one existing Starlette/httpx deprecation warning. These PostgreSQL checks use a mocked dialect, not a live PostgreSQL server.
- No production database was accessed or migrated. Docker image build and live Render migration remain unverified.

## PostgreSQL amount migration correction — 2026-12-02

- Fixed revision `0006_sqlite_exact_amounts` so PostgreSQL backfills `NUMERIC(24, 10)` directly from the legacy numeric column, while SQLite retains its text cast for exact-decimal storage. The update excludes NULL source values and only fills a NULL/zero target, so retrying after a partial column addition does not overwrite a populated non-zero exact amount.
- Migration tests cover SQLite fresh/partial-column retries, NULL/zero/populated values and preservation; the PostgreSQL dialect compilation check confirms the generated backfill casts NUMERIC to `NUMERIC(24, 10)` and never to text.
- Backend: **34 passed**, one Starlette/httpx deprecation warning. Frontend: **62 passed**. Frontend production build passed; existing Three.js chunk-size warning remains.
- A live PostgreSQL-compatible database was not available in this environment (no PostgreSQL server utilities and Docker Engine unavailable). Production data was not accessed or modified; the PostgreSQL-dialect compilation test is not a database integration test.

## Render deployment preparation — 2026-12-02

- The Docker image starts the inspected `app.main:app` entry point through `python -m app.scripts.start_server` as a non-root user. The launcher runs `python -m alembic upgrade head`, verifies every model table, then binds Uvicorn to `0.0.0.0` on Render's `PORT` (default `10000`). Migration failure or missing tables stops startup before Uvicorn.
- PostgreSQL Alembic runs use a transaction-scoped advisory lock to serialize overlapping instance starts. SQLite local migrations skip this lock and preserve the local development workflow.
- `DATABASE_URL` accepts Render's standard `postgres://` and `postgresql://` schemes and normalizes them to the installed psycopg v3 SQLAlchemy dialect. Production startup rejects SQLite, demo seeding, wildcard/local CORS, and non-HTTPS origins. Set exact Vercel site origins through `CORS_ORIGINS`.
- `/health` checks database connectivity and is configured as the Render HTTP health-check path. `.dockerignore` excludes `.env`, local databases, tests, and demo data; backend `.env` is Git-ignored and is not tracked.
- Migration `0008_user_mobile_number` was replayed twice against a temporary in-memory SQLite database. The configured database was not accessed or migrated, and no deployment was performed.
- Backend results from the earlier Render configuration pass: **32 passed** (one Starlette/httpx deprecation warning). Frontend results at that pass: **62 passed**. Production frontend build passed with the existing Three.js large-chunk warning. Docker image build and live Render/PostgreSQL deployment were not verified in that pass.

## Render free-plan startup migration — 2026-12-02

- The container now migrates the configured `DATABASE_URL` before the API process starts, and verifies the complete model table set, including `roles`. Production settings require PostgreSQL; `migrations/env.py` and SQLAlchemy both use the same settings-derived URL.
- PostgreSQL migration runs serialize with a transaction-scoped advisory lock. Repeated startup at Alembic head performs no schema upgrades. Local SQLite continues to run migrations through the existing Alembic command and does not request a PostgreSQL lock.
- Startup tests and the SQLite migration replay verify ordering, fail-closed behavior, required tables and preservation of the local workflow. Backend: **40 passed**, one Starlette/httpx deprecation warning. Frontend was not rerun because it was unchanged. Live Render PostgreSQL migration remains unverified; the production database was not accessed or migrated here.
- Docker image build was not run because Docker Engine is unavailable in this environment.

Verified from the source tree on 2026-11-23. This describes a local functional prototype and does not claim production readiness or regulatory certification. Earlier verification counts below are historical; the completion report at repository root contains the latest results.

## Implemented

- FastAPI health/authentication APIs, expiring JWTs, Argon2 password hashes, role checks, active-account validation, VASP membership enforcement, and administrator safeguards.
- VASP and user administration, VASP-scoped request/inbox/finding/analytics access, explicit receiver-only payload decryption, and admin-only audit/resolution actions.
- Exchange creation, IVMS 101 subset validation/standardization, encrypted local adapter delivery, integrity verification, idempotency, receiver acknowledgment/review/rejection, administrator completion, status history, and audit logs.
- Persisted deterministic findings/risk scores and data-backed analytics for per-status requests, findings by severity, risk score bands, active VASPs, and recent activity.
- `ExactDecimal`: SQLite amount text preserves all accepted fractional digits; PostgreSQL uses `NUMERIC(24, 10)`. Migration `0006_sqlite_exact_amounts` adds an exact column and keeps legacy data. Request writes populate both exact and retained legacy columns because existing schemas can require the old `NOT NULL` column; downgrade fails safely instead of discarding decimal precision.
- `app.scripts.seed_demo` creates or reuses Alpha/Beta members and four fictional request scenarios through the API without resetting the database or overwriting existing accounts.
- Transaction references are unique per sending VASP; revision `0007_unique_sender_transaction_reference` refuses legacy duplicate pairs without changing them. Review-required exchanges must be acknowledged by Beta before admin completion. API datetimes are normalized to UTC.

## Verification

- `.\.venv\Scripts\python.exe -m pytest -q` — **23 passed, 0 failed**, one Starlette/httpx TestClient deprecation warning. The test database is a unique temporary SQLite file.
- Isolated `python -m alembic upgrade head` and `python -m alembic current` — **`0007_unique_sender_transaction_reference (head)`**.
- Legacy SQLite amount migration test checks that an old numeric column is retained, existing value is copied into text, and retry does not overwrite exact values.
- The configured `travelrule.db` is still at `0005_finding_state_constraints`. Revisions 0006 and 0007 were not applied to this DB because the stale service still has port-8000 listeners, one unidentified; it must be upgraded after a safe service stop.
- The suite does not modify `.env`, `travelrule.db`, or the prior `test_travelrule.db`; tests use an isolated temporary path.

## Security controls and limitations

- Identity, wallet, and message data are encrypted at rest. The receiver must be an authenticated member of the receiving VASP to access/decrypt the payload, and that read is audited. Input validation errors do not echo rejected values.
- The implementation has no MFA, login/API rate limiting, refresh/revocation endpoint, KMS/key rotation, remote peer TLS/signature, durable queue, or external VASP credential authentication. JWT and HMAC currently share `JWT_SECRET`.
- Local findings are configuration-based demo rules; there is no external AML/sanctions service or jurisdiction engine. IVMS is a validated subset, not official conformance.
- SQLite values may have been rounded before revision 0006; the migration preserves the stored value but cannot reconstruct discarded digits. No live PostgreSQL integration run was available.
- `0001_initial` still constructs its schema from current metadata, so it is not a frozen historical baseline.

## Production demo-account provisioning — 2026-12-02

- Source-level login/auth review confirms Argon2 password verification, active-account enforcement, JWT issuance/validation, role checks, and VASP-scoped API access. Intended demo identities are the documented `admin.demo@example.com`, `alpha.demo@example.com`, and `beta.demo@example.com`. The isolated local seed generates random passwords and stores them only in the Git-ignored local demo secret file; there are no fixed source passwords.
- Production startup enforces `DEMO_SEED=false`, which suppresses startup creation of demo VASP rows. Startup can create a separately configured bootstrap administrator, but never creates Alpha/Beta member users. The prior isolated local demo seeding does not create production users/VASPs. The receiving-VASP selector calls authenticated `/api/v1/vasps?status=ACTIVE`; production must contain active directory records for them to appear.
- Implemented an operator-triggered `POST /api/v1/internal/demo-provisioning` endpoint. It is omitted from OpenAPI and disabled unless production mode and a 32–256 ASCII character `DEMO_PROVISIONING_TOKEN` are configured. It creates only absent demo records, uses Argon2, checks existing accounts/roles/status/membership and VASP identifiers/status/names, rejects conflicting data without updates, and uses a PostgreSQL advisory transaction lock. The response contains only created/existing labels. A metadata-only audit row records counts, never credentials or identity payloads.
- Backend regressions cover Admin/Alpha/Beta authentication and roles, admin-only authorization, VASP memberships and active directory response, idempotence/password preservation, incorrect password/inactive account denial, invalid/missing token, and conflict rollback without role reassignment, reactivation, or VASP reassignment. Verification on 2026-12-02: backend **55 passed** with one Starlette/httpx deprecation warning, frontend **66 passed**, production build **passed** with the existing Three.js chunk-size warning. These runs do not query Render.
- A read-only inspection of the isolated SQLite demo DB found active accounts and expected Alpha/Beta associations. The configured local SQLite DB has the active Alpha/Beta VASP records but lacks the three demo accounts. No SQLite database, migration, production service, or Render PostgreSQL database was changed.
- **Production database state is not verified:** no Render PostgreSQL connection or safe read-only access was available. Production user/role/VASP counts, account password hashes, and live migration revision remain unknown. This source change does not prove production login works. After deployment, set the one-time environment secrets, invoke the endpoint over HTTPS, review its status-only response, remove the provisioning secrets, then test actual login and `/api/v1/vasps?status=ACTIVE` on the deployed service.
- Exact deployment instructions are in [README.md](../README.md#one-time-render-demo-account-provisioning) and [backend/README.md](README.md#one-time-demo-account-provisioning-on-render); API behavior is described in [API_DOCUMENTATION.md](API_DOCUMENTATION.md#one-time-production-demo-account-provisioning).

## Demo login production diagnosis follow-up — 2026-12-02

- The generic browser message corresponds to an HTTP `401` from `/api/v1/auth/login`. Request schema is JSON `{email, password}`. Normal registration and explicit demo provisioning both use the same `hash_password`/`verify_password` implementation (`pwdlib` recommended Argon2). Inactive, unknown, and wrong-password login responses remain indistinguishable. Role and VASP membership do not gate token issuance; they gate protected APIs afterward.
- Demo accounts are not initialized by merely setting Render environment variables. Only the hidden, production-only `POST /api/v1/internal/demo-provisioning` call executes them. `DEMO_SEED` is a local directory seed and production validation forbids enabling it. Existing eligible users remain unchanged, including their password hashes; a configured password change does not reset them.
- Added case-insensitive login lookup to handle legacy email casing, safely rejects ambiguous case variants, and added secret-safe structured authentication/provisioning logs. The provisioning response now includes `configured_credential_matches` for each account to indicate whether the current configured secret authenticates against an existing account; it never returns credentials or updates existing records.
- Regression coverage now checks successful Admin/Alpha/Beta login, existing-role/membership and receiving directory, invalid/inactive credentials, unchanged existing passwords and configured-secret mismatch, legacy mixed-case email and ambiguous-case rejection, diagnostics redaction, and conflict rollback. Backend suite: **61 passed** (one existing Starlette/httpx warning). Frontend: **74 passed**. Production build: **passed** with existing Three.js chunk warning.
- Render PostgreSQL was not queried and no provisioning request was sent. Whether the three users/VASPs exist or provisioning ran is **NOT VERIFIED**; deployed password values are unavailable in this workspace. No live production login can be claimed fixed from local tests. See the root [README](../README.md#one-time-render-demo-account-provisioning) for the explicit HTTPS PowerShell call and safe verification steps.
