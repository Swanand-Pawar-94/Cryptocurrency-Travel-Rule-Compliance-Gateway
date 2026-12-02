# Backend development status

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
