# Cryptocurrency Travel Rule Compliance Gateway — backend

FastAPI and SQLAlchemy prototype for Travel Rule information exchange. It never initiates, blocks, approves, or settles a cryptocurrency transfer. The local Exchange Alpha → Gateway → Exchange Beta adapter delivers an encrypted message to the receiver's inbox and waits for an authenticated receiver decision.

## Windows CMD setup

From the project root, create and activate the Python environment once:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
py -3.12 -m venv .venv
call .venv\Scripts\activate.bat
python -m pip install -r requirements.txt
```

Keep an existing `.env` file and its secrets. If a local `.env` does not exist yet, copy `.env.example` once and configure unique `JWT_SECRET` (at least 32 characters), `ENCRYPTION_KEY` (Fernet key), and optional bootstrap admin values. `DATABASE_URL` controls both SQLAlchemy and Alembic; its application default is `sqlite:///./travelrule.db`. Set it to a PostgreSQL URL for deployment. `REVIEW_THRESHOLD_AMOUNT` defaults to `10000`. `DEMO_SEED=true` creates the active Exchange Alpha and Exchange Beta VASP rows at startup only when the VASP table is empty; it does not create Alpha/Beta member users. `python -m app.scripts.seed_demo` cannot be run directly. The isolated demo setup invokes it only against the guarded local demo database. Production demo accounts are provisioned by the explicit operator workflow below.

Start the backend in a CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs`. The bootstrap administrator can approve VASPs, manage user roles and active status, assign users to active VASPs, issue one-time credentials, and review requests. Public registration always creates an unassigned VASP-role account.

## Tests

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m pytest -q
```

The test suite uses unique temporary SQLite databases, exercises authentication and JWT expiry/signature rejection, VASP isolation, input validation, encryption and integrity, receiver inbox/decisions, idempotency, per-sender reference uniqueness, acknowledgment-gated completion, UTC timestamps, status history, administrator permissions, analytics, exact amount precision and retained legacy-column writes, safe repeatable demo seeding, foreign-key enforcement, SQLite migrations, production configuration, CORS preflight, and Docker startup ordering/fail-closed behavior. It verifies migration-created tables including `roles`, the 128-character Alembic version column, resume from a recorded revision, and PostgreSQL's advisory-lock and version-column SQL without connecting to a live server. PostgreSQL amount-backfill SQL is also compiled with the PostgreSQL dialect to ensure numeric-to-numeric conversion. Current backend result: **61 passed**, with one Starlette/httpx TestClient deprecation warning. The frontend suite passed **74 tests**, and `npm.cmd run build` passed with the existing Three.js chunk warning (**752.63 kB minified / 192.91 kB gzip**). Tests do not drop tables in the configured development database and do not replace an integration run against PostgreSQL.

## Deployment and limitations

The local transport is not a remote VASP integration. There is no peer-authenticated TLS transport, durable outbox/retry worker, independent public-key VASP signature, or API credential authentication. The supported identity shape is a validated subset, not full IVMS 101 conformance or certification. The risk threshold is a configurable demonstration rule, not jurisdiction-specific compliance advice. PostgreSQL is supported by `DATABASE_URL`, but these tests do not replace a live PostgreSQL integration run. SQLite values written before revision `0006_sqlite_exact_amounts` may already have rounded decimal fractions; migration preserves but cannot reconstruct them. Downgrade of that revision is blocked to preserve exact decimal data. Revision `0007_unique_sender_transaction_reference` enforces unique references per sending VASP and stops without changing rows if older duplicate pairs exist; revision `0008_user_mobile_number` adds an optional, legacy-compatible user profile field. Review-required exchanges must be acknowledged by the receiving VASP before admin completion. See [API_DOCUMENTATION.md](API_DOCUMENTATION.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [ARCHITECTURE.md](ARCHITECTURE.md).

## Render Docker deployment

Create a Render **Web Service** from this repository using the Docker runtime. Set:

| Render setting | Value |
|---|---|
| Plan | Free |
| Runtime / Language | Docker |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile` |
| Docker Context | `.` |
| Build Command | Leave blank; Render builds the Dockerfile |
| Start Command | Leave blank; use the Dockerfile `CMD` |
| Health Check Path | `/health` |

The image runs `python -m app.scripts.start_server` as an unprivileged user. Before starting Uvicorn, it initializes Alembic's version table and executes `python -m alembic upgrade head`, verifies that every SQLAlchemy model table exists (including `roles`), and then starts `app.main:app` bound to `0.0.0.0` on Render's `PORT` (default `10000`). PostgreSQL's existing `alembic_version.version_num` is widened to `VARCHAR(128)` only when shorter; a missing table is created empty with that width. The initialization never stamps a revision or changes existing revision rows. A failed migration or missing application table prevents the API from starting and is reported in the service logs. PostgreSQL migrations acquire a transaction-scoped advisory lock so overlapping service starts serialize; repeated upgrades at head are no-ops. SQLite migrations retain the existing local path; SQLite does not enforce the declared `VARCHAR` length. `/health` checks database connectivity and returns a non-200 response if the configured database is unavailable.

Set these Render environment variables:

| Name | Required value |
|---|---|
| `APP_ENV` | `production` |
| `DATABASE_URL` | Render PostgreSQL **Internal Database URL** |
| `JWT_SECRET` | A private random string of at least 32 characters |
| `ENCRYPTION_KEY` | A private valid Fernet key |
| `CORS_ORIGINS` | At least one exact HTTPS frontend origin; comma-separate additional exact production origins |
| `DEMO_SEED` | `false` |

Render's standard `postgres://` and `postgresql://` database URLs are normalized to SQLAlchemy's installed `postgresql+psycopg://` driver. Production configuration rejects SQLite, demo seeding, wildcard CORS, localhost CORS, and non-HTTPS origins. The Docker build context excludes `.env` files, local databases, test files, and demo data. Keep `JWT_SECRET` and `ENCRYPTION_KEY` in Render's secret environment settings; neither belongs in the repository or frontend variables.

For the Vercel frontend, `VITE_API_BASE_URL` is a build-time override; when unset or blank in a production build, the client defaults to `https://cryptocurrency-travel-rule-compliance.onrender.com`. Production overrides must be HTTPS and non-local; invalid values fall back to the Render URL. Configure the Vercel project Root Directory as `frontend`; its `vercel.json` rewrites React deep links to `index.html` and excludes `/api/*` and `/health`. Set Render `CORS_ORIGINS` to the exact deployed Vercel site origin `https://cryptocurrency-travel-rule-compliance-gateway-k4r08j32q.vercel.app` (not the API URL) and redeploy. The backend recognizes both the current and previously supplied exact Northstar aliases; no wildcard Vercel origins are used.

Optional settings include `ACCESS_TOKEN_MINUTES`, `REVIEW_THRESHOLD_AMOUNT`, `SUPPORTED_ASSETS`, `SUPPORTED_NETWORKS`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. Bootstrap credentials are only needed when the service must create its first administrator; the application stores a password hash. Keep `DEMO_SEED=false` in production. Demo credential settings are only used during the explicit one-time operator action below; they are not consumed at startup.

### One-time demo account provisioning on Render

The local demo is isolated in a separate SQLite database. Its three generated account passwords are held only in the Git-ignored `demo-local-secrets.json` for that local database; they are not the production passwords and are not copied to Render. The intended email defaults are `admin.demo@example.com`, `alpha.demo@example.com`, and `beta.demo@example.com`. Provisioning creates active directory records `ALPHA-DEMO-001` (Exchange Alpha, US) and `BETA-DEMO-001` (Exchange Beta, GB), then associates the Alpha and Beta users to those records. There are no hardcoded default passwords.

To provision absent production demo records without Render Shell, SSH, one-off jobs, database reset, or direct SQL:

1. In the Render dashboard, keep `DEMO_SEED=false` and set `DEMO_PROVISIONING_TOKEN` to a unique random value with 32–256 ASCII characters. Set the three distinct `DEMO_*_PASSWORD` values (12–128 characters), generated with a password manager and saved there. Optionally set `DEMO_ADMIN_EMAIL`, `DEMO_ALPHA_EMAIL`, and `DEMO_BETA_EMAIL`; otherwise the documented addresses above are used. These are secrets/configuration for this deliberate operation, not source-code constants.
2. Save the environment and deploy/restart the free web service. The Docker entry point migrates the configured PostgreSQL database before Uvicorn and fails closed if migration or schema verification fails. Do not run another migration or change the database manually.
3. From a trusted PowerShell window, call `POST https://cryptocurrency-travel-rule-compliance.onrender.com/api/v1/internal/demo-provisioning` with `X-Demo-Provisioning-Token`. The exact secure-input command and cleanup instructions are in the project [README](../README.md#one-time-render-demo-account-provisioning). The endpoint has no request body and is omitted from Swagger.
4. Review the response, which reveals only account/VASP status labels and per-account `configured_credential_matches` booleans. Missing records are created; existing active users are accepted only if their roles and VASP associations already match. Existing VASPs must already be active and have the expected names and jurisdictions. A conflict returns `409` without changing existing rows. Existing user passwords, roles, active flags, and VASP links are never overwritten. If a record is `existing_unchanged` and its match boolean is false, the submitted environment password does not match the existing account; provisioning did not change it. The application currently has no password-reset endpoint, so use an already-known password or arrange a separately reviewed recovery workflow; rerunning this route will not rotate credentials.
5. Remove `DEMO_PROVISIONING_TOKEN` and all three `DEMO_*_PASSWORD` values from Render and redeploy to disable the endpoint. Keep the chosen credentials only in your password manager. Log in to the real Vercel app and confirm that the authenticated `GET /api/v1/vasps?status=ACTIVE` response includes Alpha and Beta; this API populates the receiver dropdown.

The route is enabled only when `APP_ENV=production` and the provisioning token is configured, compares the token in constant time, hashes new passwords using the same Argon2 function as registration, and writes an audit event containing creation counts only. It returns the same generic `401` for unknown users, inactive users, and incorrect passwords. Secret-safe structured application logs include whether a user was found, active, password-verified, and associated with an active VASP; logs never include email addresses, credentials, hashes, JWTs, provisioning tokens, or identity payloads. Login supports legacy mixed-case email rows and rejects ambiguous case variants. Provisioning also records `created` or `skipped_existing` per account without mutating existing accounts. There is intentionally no forced password reset in this provisioning action.

### Free-plan migration behavior

No separate migration service or manual database shell is required. Configure `APP_ENV=production` and the Render PostgreSQL internal URL in `DATABASE_URL`, then deploy the Docker service on the free web-service plan. The container initializes/widens `alembic_version` before invoking Alembic, then runs migrations before Uvicorn on each start. Alembic applies only revisions not yet recorded in `alembic_version`; already-current databases are unchanged. The PostgreSQL advisory transaction lock prevents concurrent application starts from applying revisions at the same time.

Revision `0001_initial` creates the model tables, including `roles`; subsequent migrations advance the schema through `0008_user_mobile_number`. The startup table check refuses to serve requests if any model table is still missing, so an incorrectly stamped or incomplete schema fails visibly instead of reaching the `roles` query. For a database with existing data, review the database target and migration history before deploying. Do not reset or recreate it. The Docker command fails closed if Alembic fails. The SQLite demo remains local-only, and production configuration rejects a SQLite URL.
