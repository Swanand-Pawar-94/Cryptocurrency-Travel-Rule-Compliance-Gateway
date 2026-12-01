# Five-Minute Northstar Demo Walkthrough

Use the isolated environment from [DEMO_SETUP_GUIDE.md](DEMO_SETUP_GUIDE.md). Sign-in emails and generated passwords are in the local ignored `demo-local-secrets.json` file.

## Story

Exchange Alpha sends the information associated with a fictional BTC transfer through the Northstar gateway to Exchange Beta. Beta reviews the protected data and acknowledges receipt or records a review/rejection decision. This is an information exchange, not a blockchain transaction.

## Script

1. **Introduce the gateway (30 sec).** Open `http://127.0.0.1:5176`, point out the DEMO MODE badge, dark spherical workspace, and the explicit “No blockchain execution” label.
2. **Show the directory (30 sec).** Sign in as Admin and open VASP Network. Show Exchange Alpha and Exchange Beta and explain that the configured local adapter delivers inside this demo process.
3. **Show isolated memberships (20 sec).** Open Users. Show Alpha and Beta users with distinct VASP memberships. Do not change roles or membership during the demo.
4. **Create a request (60 sec).** Sign in as Alpha. Open Transactions → Initiate exchange. Enter only fictional values, select Beta, use a positive decimal amount and supported asset/network, and submit. Show the response status, history, standardization subset/version, and any deterministic finding.
5. **Show risk and inbox (60 sec).** Open Risk Intelligence to explain the local rule result and its severity. Sign out, sign in as Beta, and open Received Requests. Open the newly transmitted request and use Access payload to demonstrate explicit receiver access and the audit trail.
6. **Record a receiver decision (45 sec).** Click Acknowledge and confirm receipt. For the rejection example, open the seeded or newly created review-required request, enter a short fictional reason, click Reject, and confirm. The review-required request should show in history before the receiver action.
7. **Close with evidence (45 sec).** Sign in as Admin and open Audit Trail. Show request creation, payload access, and the receiver decision. Return to Dashboard or Analytics and point out totals derived from persisted API data.

## Explain precisely

- `COMPLETED` means the configured Travel Rule information-exchange steps completed.
- It does not approve or execute a cryptocurrency transfer, release funds, guarantee blockchain execution, or certify AML/regulatory compliance.
- IVMS output is a versioned compatible subset, not a full IVMS 101 certification.
- Risk and compliance findings come from local deterministic demonstration rules. They are not authoritative AML or sanctions decisions.

## Demo recovery

- **Login fails:** confirm the correct demo email/password from the local ignored credential file, check that the demo API is on 8001, and verify the page says DEMO MODE.
- **API disconnected:** check the API terminal and `http://127.0.0.1:8001/health`. Do not restart a listener you did not start.
- **Seed data missing:** run `python -m app.scripts.prepare_demo_environment` from `backend`; it is idempotent and does not reset existing rows.
- **A request was already acknowledged/rejected:** keep that recorded decision and use a different still-transmitted or review-required example. Rerunning setup preserves decisions.
- **Sphere is unavailable:** continue with the standard page fallback if shown; report the WebGL limitation honestly. Do not claim 3D visuals rendered unless they are visible in the browser being used for the presentation.
