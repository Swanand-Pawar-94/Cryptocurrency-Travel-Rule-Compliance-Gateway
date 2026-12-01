# Local demo guide

This guide prepares a fictional Exchange Alpha → Gateway → Exchange Beta walkthrough. The seed script uses the existing API, creates only missing demo records, and never resets the database or changes an existing account's password, role, VASP membership, or status.

## 1. Prepare the backend

Keep the existing `backend\.env` and its secret values. If no administrator has been bootstrapped, configure `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` locally before starting the API. The password must satisfy the account schema. Do not place backend secrets in frontend variables.

Check for an existing API listener first; do not stop it until its owner/command is identified. Inspect the configured database target and migration revision, and make an appropriate backup before applying migrations. Then run these Windows CMD commands:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\backend"
call .venv\Scripts\activate.bat
python -m alembic upgrade head
python -m app.scripts.seed_demo
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The seed script prompts for administrator login and Alpha/Beta demo member emails and passwords. Password entry is hidden. The default emails use the reserved `example.com` domain; use fictional values only. If an existing account with either demo email is inactive or belongs to a different role/VASP, the script stops and leaves it unchanged.

Start the frontend in a second CMD window:

```cmd
cd /d "D:\Cryptocurrency Travel Rule Compliance Gateway\frontend"
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`. The backend health check is `http://127.0.0.1:8000/health`.

## 2. Seeded fictional scenarios

The script creates or reuses four Alpha → Beta requests with stable idempotency keys:

| Scenario | Expected status | Rule/workflow |
|---|---|---|
| Normal | `ACKNOWLEDGED` | Beta accesses the protected payload and acknowledges it |
| Review required | `REVIEW_REQUIRED` | An `UNSPECIFIED` network produces a local review finding |
| Rejected | `REJECTED` | Beta rejects with a fictional reason |
| Completed | `COMPLETED` | Beta acknowledges, then the administrator completes the information workflow |

All four are persisted as API records, with encrypted payloads, audit events, and status history. Re-running the script does not create duplicate requests. It does not repair or rewind a scenario that an operator has moved to a conflicting terminal state; it stops and reports that state.

## 3. Walk through the UI

1. Open `http://127.0.0.1:5173` and sign in as the administrator.
2. In **VASP Management**, show active Exchange Alpha and Exchange Beta and their local adapter status.
3. In **User Management**, show the separate Alpha and Beta members. Do not display passwords.
4. Sign out and sign in as the Alpha demo member.
5. Open **Transactions** and inspect the pre-seeded normal, review-required, rejected, and completed examples.
6. To create a fresh example, use **New Exchange** with fictional identity values, a unique reference, an amount below `REVIEW_THRESHOLD_AMOUNT`, and a supported asset/network. Use decimal text for fractional amounts.
7. Review the confirmation, submit, and inspect the request detail. The local gateway validates and standardizes the supported fields, stores findings/risk, and delivers the encrypted message to Beta's local inbox.
8. Open **Compliance** or **Risk** to show persisted findings, their reasons, and score indicators. These are local deterministic rules, not an approval decision.
9. Sign out and sign in as the Beta demo member. Open **Received Requests** and locate the new request.
10. Open request detail and explicitly access the protected payload. This decrypt action is receiver-only and adds an audit event.
11. Choose **Acknowledge** for the normal path. For a review path, choose **Request review** with a reason; then acknowledge once the review step is complete. A review-required request cannot be completed until Beta acknowledges it.
12. For the rejection scenario, open the pre-seeded rejected request or create a separate fictional request and reject it with a reason.
13. Sign back in as Alpha. Show that status and history updates are visible, while Alpha cannot decrypt Beta's payload.
14. Sign in as the administrator. If the receiver acknowledged a request, mark the information exchange completed when appropriate. Show that the completed state is not a blockchain decision.
15. Open **Audit Trail** and show delivery, payload-access, decision, and status metadata without exposing identity payloads.
16. Open **Analytics** and show persisted status, finding severity, risk-band, and recent activity totals.
17. Sign out and explain that `COMPLETED` means the configured information-exchange steps ended. It does not approve or execute a cryptocurrency transfer, release funds, or certify compliance.

Transaction references must be unique per sending VASP. The request amount is sent and persisted as a decimal string to retain precision.

## 4. Demo recovery

- **Backend does not start:** check whether port 8000 already has a listener and use that server's owning terminal to identify/stop it. Check `http://127.0.0.1:8000/health`; do not launch another API on the same port.
- **Frontend does not start:** check whether 5173, 5174, or 5175 already has Vite. Reuse the intended app instance or stop it from its owning terminal before starting one on 5173.
- **Database or migration error:** verify the effective `DATABASE_URL` and run `python -m alembic current`. Never delete/reset `travelrule.db` as recovery. If the API is active, stop it safely before applying migrations. Revision 0007 refuses duplicate sender/reference pairs and leaves rows untouched for manual review.
- **Login fails:** confirm the email and role/VASP membership with the administrator. The seed prompts for passwords privately. It will not overwrite an existing account's password, role, or membership.
- **Received Requests is missing or returns 404:** check `http://127.0.0.1:8000/openapi.json` for `/api/v1/compliance/inbox`. If source has the route but the live OpenAPI does not, the backend is stale; restart it from this repository after identifying its owner.
- **Demo seed is missing:** apply migrations after a safe server stop, then run `python -m app.scripts.seed_demo` from `backend`. The seed is repeatable and uses fictional records.
- **A scenario is already completed/rejected:** the seed will not rewind it. Use a new unique transaction reference to demonstrate a fresh workflow.

## 5. What this demo does not prove

- The adapter is in-process; no remote peer delivery, VASP TLS identity, retry queue, or external acknowledgment channel is configured.
- IVMS output is a validated subset, not a conformance certification. The findings are demonstration rules, not legal advice, sanctions screening, or AML determinations.
- `COMPLETED` describes the information-exchange workflow only. No cryptocurrency transfer is initiated or approved.
- An exchange in `REVIEW_REQUIRED` must receive an explicit Beta acknowledgment before the administrator can complete the information-exchange workflow.
- Local tests use temporary SQLite databases. PostgreSQL production behavior, browser walkthroughs using these newly created accounts, and remote interoperability require separate environments.
- SQLite values written before the exact-decimal migration may already contain a rounded value because SQLite stored them with numeric affinity. The migration preserves the stored legacy value but cannot reconstruct digits that SQLite previously discarded.

## 6. Dashboard API-backed simulation

The Overview panel has one request path: **Create API-backed request** calls the authenticated gateway API. It submits fictional identity data and displays only the actual create/detail response, backend findings, standardization version, and persisted status history. The gateway validates and encrypts the payload; the frontend does not invent intermediate workflow states or expose the protected identity payload.

1. Sign in as an active Alpha member or administrator and choose **Standard catalog input**. Submit the fictional request. The route highlights and timeline reflect status events returned by the API.
2. The request ID is kept in browser `sessionStorage` so the same request can be reopened after switching accounts. Sign out and sign in as Beta. Open **Received Requests**, open the matching reference, then access the protected payload and choose **Acknowledge**, **Request review**, or **Reject**. Review and rejection need a reason.
3. Sign back in as Alpha. The panel reopens the same request and polls its detail while its status can still change. The status history shows Beta's persisted decision. `ACKNOWLEDGED` is receipt confirmation; only an administrator can perform a permitted information-workflow completion after acknowledgment.
4. To exercise a review finding, choose **Unrecognized network review signal**. The API's configured local rules decide whether it creates a finding and `REVIEW_REQUIRED`; the UI does not assume that result.
5. To exercise rejection, Beta must reject from the protected request detail. To correct and retry, edit the inputs and submit again; each attempt creates a new request/reference and leaves the earlier record intact.
6. **Clear this view** removes only the selected request ID from this browser session. It never deletes or resets backend data.

The demo VASPs use an in-process adapter. A transmission shown here is local delivery, not remote VASP interoperability. `COMPLETED` means information exchange completed; it does not authorize a cryptocurrency transfer.
