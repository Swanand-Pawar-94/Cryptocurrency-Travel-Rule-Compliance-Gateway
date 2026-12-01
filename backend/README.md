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

The test suite uses unique temporary SQLite databases, exercises authentication and JWT expiry/signature rejection, VASP isolation, input validation, encryption and integrity, receiver inbox/decisions, idempotency, per-sender reference uniqueness, acknowledgment-gated completion, UTC timestamps, status history, administrator permissions, analytics, exact amount precision and retained legacy-column writes, safe repeatable demo seeding, foreign-key enforcement, legacy SQLite amount migration, and Alembic replay on a fresh SQLite database. Latest result: **23 passed**, with one Starlette/httpx TestClient deprecation warning. It does not drop tables in the configured development database.

## Deployment and limitations

The local transport is not a remote VASP integration. There is no peer-authenticated TLS transport, durable outbox/retry worker, independent public-key VASP signature, or API credential authentication. The supported identity shape is a validated subset, not full IVMS 101 conformance or certification. The risk threshold is a configurable demonstration rule, not jurisdiction-specific compliance advice. PostgreSQL is supported by `DATABASE_URL`, but these tests do not replace a live PostgreSQL integration run. SQLite values written before revision `0006_sqlite_exact_amounts` may already have rounded decimal fractions; migration preserves but cannot reconstruct them. Downgrade of that revision is blocked to preserve exact decimal data. Revision `0007_unique_sender_transaction_reference` enforces unique references per sending VASP and stops without changing rows if older duplicate pairs exist. Review-required exchanges must be acknowledged by the receiving VASP before admin completion. See [API_DOCUMENTATION.md](API_DOCUMENTATION.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [ARCHITECTURE.md](ARCHITECTURE.md).
