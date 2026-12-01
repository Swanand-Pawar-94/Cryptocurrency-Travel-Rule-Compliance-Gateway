# Final Demo Checklist

This checklist describes a 3–5 minute local prototype demonstration. Use fictional identities and a dedicated demo database. Do not seed the existing configured database without explicit approval and a verified backup.

## Before the demo

- Inspect DATABASE_URL privately and confirm which database the backend will open. Never paste or print secret values.
- The configured SQLite file was at Alembic head on 2026-11-25. No migration is needed for that file; do not run one blindly.
- The configured file contains existing accounts and VASP records and no exchange requests. A signed-in user was unassigned from a VASP. Use an isolated demo database for a populated workflow unless a properly scoped demo account has been prepared.
- Keep backend secrets in the existing backend environment. Do not copy them into VITE_* variables, source files, screenshots, or reports.
- If using a fresh isolated database, configure a dedicated local bootstrap administrator in the process environment, apply migrations to that isolated target, start the API on it, and run the existing seed script. The script prompts privately for administrator and Alpha/Beta member passwords. Do not reuse production credentials.
- Confirm the Vite client points to the same backend being demonstrated. If VITE_API_BASE_URL is unset, the existing Vite configuration proxies /api and /health to 127.0.0.1:8000.

## Start locally (Windows CMD)

Backend, in the first CMD window:

~~~cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
~~~

Frontend, in a second CMD window:

~~~cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --host 127.0.0.1 --port 5173
~~~

Open http://127.0.0.1:5173. Health is http://127.0.0.1:8000/health; OpenAPI is http://127.0.0.1:8000/openapi.json.

For a separately configured isolated demo database only, from the backend directory run the existing migration and seed commands after setting that process’s dedicated database and bootstrap configuration:

~~~cmd
python -m alembic upgrade head
python -m app.scripts.seed_demo
~~~

The seed command is repeatable and creates fictional Alpha/Beta members and normal, review-required, rejected, and completed exchange examples. It does not reset records. It can change the database it connects to, so verify the target before running it.

## 3–5 minute walkthrough

1. Sign in as the local demo administrator and show the Alpha/Beta VASP directory and member assignments.
2. Sign in as an Alpha member. Create a fictional exchange with a unique reference, select Beta, enter valid amount/asset/network, and review the summary.
3. Confirm the request. Show the persisted TRANSMITTED information-exchange state and the local rule/standardization explanation.
4. Sign in as Beta. Open Received Requests, inspect metadata, then open the authorized protected payload.
5. Acknowledge the request. Return to Alpha and show ACKNOWLEDGED, status history, and audit activity.
6. Show the seeded review-required case. Explain its deterministic local finding; reject it as Beta with a reason and show the persisted REJECTED state as Alpha.
7. Show Analytics/Risk totals from persisted demo records, then state clearly that COMPLETED means information exchange only. No cryptocurrency transfer is approved, released, or executed.

## Recovery

- **Backend unavailable:** check /health, the configured port, and the backend terminal. Identify the owner of any occupied port before restarting; do not kill an unknown process.
- **Frontend/API disconnected:** check the Vite proxy or VITE_API_BASE_URL and confirm it targets the backend serving the selected database.
- **Login fails:** use the local demo credentials created for this isolated environment. The seed script prompts for member passwords; it does not display them.
- **Received Requests is empty:** confirm the account is assigned to the receiving VASP, the correct database is selected, and the request was sent to that VASP.
- **Demo records are missing or a scenario was already completed:** use a new unique transaction reference or rebuild only a separate disposable demo database. Do not reset the configured database.
- **Risk page shows Not Found:** capture the actual request path/status, check the API base URL and user VASP membership, then retry against the current API. The issue was not reproduced on the isolated current-source API during final verification.
- **Sphere panel appears off-center:** allow the camera to settle and use the visible spherical navigation/center controls. Route content appeared after a short delay in some viewport transitions.

## Repeat tests

Backend, from backend:

~~~cmd
call .venv\Scripts\activate.bat
python -m pytest -q
~~~

Frontend, from frontend:

~~~cmd
npm.cmd test
npm.cmd run build
~~~

Latest results: backend 23 passed; frontend 27 passed; build passed with a known Three.js core chunk warning.
