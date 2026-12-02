# Local setup guide (Windows)

This setup uses the existing FastAPI service, SQLite default, Alembic migrations, and React/Vite frontend. It does not overwrite `.env` or the local database.

## 1. Install dependencies

From CMD:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway"
setup.bat
```

The script creates `backend\.venv` if needed, installs backend requirements, and runs `npm ci`. It does not create or copy secret files.

## 2. Configure backend secrets

Copy `backend\.env.example` to `backend\.env` only if `.env` does not already exist. Edit the copy and replace the placeholder `JWT_SECRET`, `ENCRYPTION_KEY`, and bootstrap admin password with local values. Keep any existing `.env` and keys intact. The frontend must never receive backend secrets in `VITE_*` variables.

From `backend`, generate a Fernet key for your own local configuration if needed:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
.venv\Scripts\python.exe -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Store the generated value directly in your private local `.env`; do not paste it into source code, issues, or screenshots. Use a random JWT signing secret of at least 32 characters. The default local database URL is `sqlite:///./travelrule.db`; `DATABASE_URL` controls both SQLAlchemy and Alembic. PostgreSQL is supported with a deployment-specific URL.

## 3. Inspect and migrate the database

Before applying migrations to an existing database, confirm the effective database target without printing credentials, inspect its revision, and make a database-appropriate backup. For the default SQLite file:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m alembic current
```

Only after the target and backup are confirmed:

```cmd
python -m alembic upgrade head
python -m alembic current
```

The current source migration head is `0008_user_mobile_number`. Revision 0007 stops with an error if duplicate sender/reference pairs exist; it does not delete or rewrite them. Revision 0008 adds nullable mobile-number storage so existing accounts remain valid. Do not reset the SQLite file to recover from a migration error.

## 4. Optional fictional demo seed

After an administrator is configured and the API database is migrated, use:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
python -m app.scripts.seed_demo
```

The seed prompts for account passwords without echoing them. It creates/reuses Alpha/Beta VASPs and users, and writes four fictional exchange scenarios through the API. Existing accounts and conflicting VASP state are preserved; the command does not reset records. Use a dedicated development database for demos.

## 5. Start the application

Run `start_all.bat` from the project root, or use separate CMD windows:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173`; API health and docs are `http://127.0.0.1:8000/health` and `/docs`. The startup scripts refuse occupied ports and do not terminate processes. Identify any listener before deciding whether to reuse or stop it. The backend startup script prompts before running a migration and identifies `DATABASE_URL` as the target while keeping its value hidden.

## 6. Tests and build

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
.venv\Scripts\python.exe -m pytest -q
```

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd test
npm.cmd run build
```

Tests use temporary SQLite databases. They do not replace live PostgreSQL tests or a user-driven browser walkthrough.

## Docker

`backend\docker-compose.yml` runs PostgreSQL and the API; it does not containerize the frontend. It expects backend secrets from the Compose environment and persists PostgreSQL in a named volume. For local use, provide non-default credentials and valid secrets before running Compose. Do not use its sample password default for public or production deployment. No cloud deployment is configured or performed.
