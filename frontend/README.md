# Northstar Travel Rule Gateway frontend

React + Vite operations console for the existing FastAPI service. The existing spherical dashboard, visual design, and navigation remain in place. Live workflow state comes from the API; this frontend does not simulate acknowledgment or blockchain approval.

## Windows CMD setup

Start the backend first. In a separate CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`. Install frontend packages once with `npm.cmd install` if `node_modules` is missing. Vite proxies `/api` and `/health` to `http://127.0.0.1:8000`. If needed, `VITE_API_BASE_URL` sets the API base URL. This is a public browser setting; never place `JWT_SECRET` or `ENCRYPTION_KEY` in a `VITE_*` variable.

## Screens and connected behavior

- Login, public account registration, guarded routes, session expiry feedback, and profile/sign-out.
- Overview and analytics from API aggregate counts.
- Server-backed transaction search, status and direction filters, pagination, sender/receiver route metadata, detail history, and request creation.
- Receiving-VASP inbox access through the received transaction view, explicit protected-payload read, and acknowledge/review/reject actions with receiver reasons.
- VASP directory/profile and administrator VASP status controls.
- Administrator user search, role management, active/disabled controls, and active-VASP membership assignment.
- Compliance queue, risk status view, encrypted-data explanation, admin audit metadata, loading/error/empty states, and action feedback.
- Responsive dark layout, spherical navigation, sidebar collapse/mobile menu, and API health indicator.

Identity details are fetched only when an authorized receiving VASP member chooses to open the payload. API role checks remain authoritative; frontend guards are not a security boundary.

## Tests and build

```cmd
npm.cmd test
npm.cmd run build
```

Production files are written to `dist/`; serve them locally with `npm.cmd run preview`.

## Limitations

The local exchange adapter stores an encrypted delivery in the application database; no remote VASP transport, peer-authenticated TLS, durable outbox/retry worker, or independent VASP signature is implemented. The validated identity schema is an IVMS-style subset, not full IVMS 101 conformance. VASP credentials are issued as a one-time value but are not used for API authentication. Backend user listing is capped at 250 accounts. Dashboard totals are current counts, not historical analytics. See [API integration status](API_INTEGRATION_STATUS.md) and [backend development status](../backend/DEVELOPMENT_STATUS.md).
