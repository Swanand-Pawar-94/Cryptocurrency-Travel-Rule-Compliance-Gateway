# Isolated Demo Setup Guide

This setup uses fictional identities and a dedicated, Git-ignored SQLite database. It does not point at the database configured in `backend/.env`, overwrite `.env`, stop other services, or reset data.

## Requirements

- Windows CMD, Python environment at `backend\.venv`, and Node packages at `frontend\node_modules`.
- Ports 8001 and 5176 free. If a port is occupied, identify the service and choose a safe free port/configuration; do not terminate an unknown process.

## 1. Prepare the isolated demo database

Run once from a CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m app.scripts.prepare_demo_environment
```

The script guards a single target at `backend\demo_data\northstar-hackathon\gateway.sqlite3`, applies Alembic only to that isolated file, and creates fictional Admin, Alpha, and Beta users plus sample workflows. Rerunning preserves existing receiver decisions and does not duplicate the seeded requests. It never resets the database.

Generated login emails and passwords are stored locally in:

```text
backend\demo_data\northstar-hackathon\demo-local-secrets.json
```

The file is Git-ignored and contains demo-only credentials plus keys specific to this demo database. Do not copy the keys into frontend configuration or use these logins against the configured application database. The app does not disclose generated passwords again on later setup runs.

## 2. Start the demo API

In a second CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m app.scripts.run_demo_api
```

The guarded runner validates the marker and starts Uvicorn on `127.0.0.1:8001` using only the demo DB and demo keys.

## 3. Start the demo frontend

In a third CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --mode demo --host 127.0.0.1 --port 5176
```

Open `http://127.0.0.1:5176`. The visible **DEMO MODE** badge confirms the explicit Vite mode. The demo Vite config proxies API traffic to port 8001. The standard local application continues to use ports 5173/8000.

### If demo login fails with a generic error

Demo credentials belong only to the isolated database and API. Open `http://127.0.0.1:5176/login`; this demo UI proxies to `127.0.0.1:8001`. The standard UI at `http://127.0.0.1:5173` proxies to the separate main API on `127.0.0.1:8000`, so it cannot authenticate demo-only accounts. Check `http://127.0.0.1:5176/health` for the demo API connection. Do not repoint the standard UI to the demo database.

## Safety and recovery

- Do not run `alembic upgrade head` manually against the configured database for this demo.
- Do not run `python -m app.scripts.seed_demo` directly; direct CLI seeding is intentionally disabled. Use the guarded prepare command above.
- Do not delete the demo database or marker to restart a scenario. Use the existing review-required, rejected, completed, and transmitted examples. Receiver decisions are intentionally retained on rerun.
- If demo credentials are missing while the DB exists, stop and investigate; the setup refuses to recreate credentials or adopt an unmarked DB.
- Existing application services should be stopped only from the terminals that started them. The two guarded demo runners may be stopped with Ctrl+C in their own CMD windows.

For functional steps, see [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md).
