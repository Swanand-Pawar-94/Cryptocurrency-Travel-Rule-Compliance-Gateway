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

Keep an existing `.env` file and its secrets. If a local `.env` does not exist yet, copy `.env.example` once and configure unique `JWT_SECRET` (at least 32 characters), `ENCRYPTION_KEY` (Fernet key), and optional bootstrap admin values. `DATABASE_URL` controls both SQLAlchemy and Alembic; its application default is `sqlite:///./travelrule.db`. Set it to a PostgreSQL URL for deployment. `REVIEW_THRESHOLD_AMOUNT` defaults to `10000`. `DEMO_SEED=true` creates the active Exchange Alpha and Exchange Beta VASPs when the VASP table is empty. `python -m app.scripts.seed_demo` additively creates the member accounts and four fictional workflow examples through the API.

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

The test suite uses unique temporary SQLite databases, exercises authentication and JWT expiry/signature rejection, VASP isolation, input validation, encryption and integrity, receiver inbox/decisions, idempotency, per-sender reference uniqueness, acknowledgment-gated completion, UTC timestamps, status history, administrator permissions, analytics, exact amount precision and retained legacy-column writes, safe repeatable demo seeding, foreign-key enforcement, SQLite migrations, production configuration, CORS preflight, and Docker startup ordering/fail-closed behavior. It verifies migration-created tables including `roles`, the 128-character Alembic version column, resume from a recorded revision, and PostgreSQL's advisory-lock and version-column SQL without connecting to a live server. PostgreSQL amount-backfill SQL is also compiled with the PostgreSQL dialect to ensure numeric-to-numeric conversion. Latest backend result: **47 passed**, with one Starlette/httpx TestClient deprecation warning. It does not drop tables in the configured development database and does not replace an integration run against PostgreSQL.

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

For the Vercel frontend, `VITE_API_BASE_URL` is a build-time override; when unset or blank in a production build, the client defaults to `https://cryptocurrency-travel-rule-compliance.onrender.com`. For another backend, set the variable to that HTTPS API root and redeploy Vercel. Production settings explicitly allow the supplied Northstar Vercel origin `https://cryptocurrency-travel-rule-compliance-gateway-o0rgr1om.vercel.app`; configure the exact deployed Vercel site origin—not the API URL—in `CORS_ORIGINS` for any other site origin. No wildcard Vercel origins are used.

Optional settings include `ACCESS_TOKEN_MINUTES`, `REVIEW_THRESHOLD_AMOUNT`, `SUPPORTED_ASSETS`, `SUPPORTED_NETWORKS`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. Bootstrap credentials are only needed when the service must create its first administrator; the application stores a password hash. Do not set demo credentials or `DEMO_SEED=true` in production.

### Free-plan migration behavior

No separate migration service or manual database shell is required. Configure `APP_ENV=production` and the Render PostgreSQL internal URL in `DATABASE_URL`, then deploy the Docker service on the free web-service plan. The container initializes/widens `alembic_version` before invoking Alembic, then runs migrations before Uvicorn on each start. Alembic applies only revisions not yet recorded in `alembic_version`; already-current databases are unchanged. The PostgreSQL advisory transaction lock prevents concurrent application starts from applying revisions at the same time.

Revision `0001_initial` creates the model tables, including `roles`; subsequent migrations advance the schema through `0008_user_mobile_number`. The startup table check refuses to serve requests if any model table is still missing, so an incorrectly stamped or incomplete schema fails visibly instead of reaching the `roles` query. For a database with existing data, review the database target and migration history before deploying. Do not reset or recreate it. The Docker command fails closed if Alembic fails. The SQLite demo remains local-only, and production configuration rejects a SQLite URL.
