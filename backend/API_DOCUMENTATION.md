# API documentation

FastAPI Swagger UI: `/docs`; OpenAPI: `/openapi.json`. API prefix: `/api/v1`. Unless noted, routes require `Authorization: Bearer <JWT>`. This API exchanges Travel Rule information only; it does not execute or approve a blockchain transfer.

## Authentication and users

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Database liveness check |
| POST | `/api/v1/auth/register` | Public | Register an unassigned VASP-role account; requires `email`, `mobile_number`, and `password` |
| POST | `/api/v1/auth/login` | Public | Authenticate an active user and issue a signed expiring bearer JWT |
| GET | `/api/v1/auth/me` | Authenticated | Current user role and VASP membership/profile |
| GET | `/api/v1/users?search=` | Admin | Search at most 250 accounts |
| POST | `/api/v1/users` | Admin | Create a user; optionally assign a VASP-role user to an active VASP |
| PATCH | `/api/v1/users/{user_id}/active` | Admin | Activate/deactivate account; protects current/last active admin |
| PATCH | `/api/v1/users/{user_id}/role` | Admin | Assign `ADMIN` or `VASP`; protects last active admin |
| PATCH | `/api/v1/users/{user_id}/vasp?identifier=` | Admin | Assign an active VASP or omit `identifier` to remove membership |

Passwords are Argon2-hashed and never returned. Registration requires a mobile number beginning with `+` and containing 8–15 digits after formatting characters are removed; it is stored in canonical `+` plus digits form. This validates format only and does not verify number assignment, mobile capability, or ownership by SMS. The number is available on the authenticated caller's `/auth/me` profile and in the admin-only user directory; the frontend shows it in account Settings. The admin create-user endpoint accepts it optionally for API compatibility; historical accounts may have no number. Public registration cannot claim VASP membership. Inactive users are denied both login and access using an existing JWT. VASP membership is required for VASP data access.

### One-time production demo-account provisioning

`POST /api/v1/internal/demo-provisioning` is intentionally omitted from OpenAPI and is disabled unless `APP_ENV=production` and `DEMO_PROVISIONING_TOKEN` is configured. An operator calls it over HTTPS with `X-Demo-Provisioning-Token`; there is no request body. The token must be a unique random value of 32–256 ASCII characters. This is an operator-only provisioning credential, not a user login or JWT. The provisioned VASPs are `ALPHA-DEMO-001` (Exchange Alpha, US) and `BETA-DEMO-001` (Exchange Beta, GB); corresponding VASP users are associated with the matching active record.

When enabled, the operation creates missing `admin.demo@example.com`, `alpha.demo@example.com`, and `beta.demo@example.com` accounts, plus active `ALPHA-DEMO-001` and `BETA-DEMO-001` directory records (Exchange Alpha / US and Exchange Beta / GB). Emails and initial passwords can be set with the corresponding `DEMO_*_EMAIL` and `DEMO_*_PASSWORD` environment variables. Passwords must be distinct and 12–128 characters. Existing rows are never updated: an existing account must already be active, have the expected role, and (for Alpha/Beta) the expected VASP membership; conflicting rows return `409`. Existing VASP records must already be active with the expected names and jurisdictions. The response reports created/existing status labels and `configured_credential_matches` booleans per account, never email, password, password hash, or token. A `false` value means the configured password does not authenticate against that existing account; provisioning still does not change it. A metadata-only audit event is written.

This endpoint is not part of normal startup and does not turn on `DEMO_SEED`; configuring Render variables alone does not run it. On Render, configure the token and all three passwords as environment secrets, deploy, call the route once, inspect its status-only response, then remove the provisioning token and password variables and redeploy. The endpoint returns `404` after the token is removed. This route never resets existing credentials, and the application currently has no password-reset endpoint; if an account reports `existing_unchanged` with `configured_credential_matches: false`, use its already-known password or arrange a separately reviewed recovery workflow. The authenticated `GET /api/v1/vasps?status=ACTIVE` directory is what populates the receiving-VASP selector.

Login canonicalizes the submitted address and queries stored emails case-insensitively to support legacy mixed-case rows. If more than one case variant matches, login is denied with the same generic `401` response rather than selecting an arbitrary account. Safe backend operational logs record only match count, active state, password-check result, role category, membership state, and decision reason; they do not log email, password, hash, token, or identity data. A VASP account may authenticate while unassigned, but VASP-scoped endpoints and the receiver directory still require the appropriate active membership.

## Dashboard demo workflow

The dashboard demo panel has no separate simulation endpoint. Creating a request calls `POST /api/v1/compliance/requests`; it then reads `GET /api/v1/compliance/requests/{request_id}` and periodically refreshes that persisted detail while a receiver/admin action may still occur. Displayed status, findings, standardization version, and timeline events come from those API responses. The sending VASP cannot read the protected identity payload or perform Beta's decision. Beta uses the inbox, receiver-only payload, and decision routes below. Retrying creates a distinct request with a new reference; clearing the panel only removes the request ID from browser session storage.

## VASP directory

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/vasps` | Authenticated | Register a VASP in `PENDING` status |
| GET | `/api/v1/vasps?search=&status=` | Authenticated | Search/filter directory records |
| GET | `/api/v1/vasps/{identifier}` | Authenticated | Read profile, member count, integration and connection status |
| PATCH | `/api/v1/vasps/{identifier}` | Admin | Edit name and jurisdiction; identifier is immutable |
| POST | `/api/v1/vasps/{identifier}/credentials?label=` | Admin | Issue one-time raw credential; only its hash is stored |
| PATCH | `/api/v1/vasps/{identifier}/status?status=` | Admin | Set `ACTIVE`, `SUSPENDED`, or `REJECTED` |

Current profiles return `LOCAL_DEMO_ADAPTER` when no remote endpoint is configured and always return `NOT_CONNECTED`; a stored record is not proof of external connectivity. VASP credentials are not currently accepted for API or adapter authentication.

## Information exchange and receiver workflow

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/compliance/requests` | Active sending-VASP member (admin demo uses seeded Alpha) | Validate, standardize, evaluate local rules, and deliver; accepts optional `Idempotency-Key`; transaction references are unique per sending VASP |
| GET | `/api/v1/compliance/requests` | Authenticated | List scoped requests; filters: `search`, `status`, `direction`, `sending_vasp_identifier`, `receiving_vasp_identifier`, `asset`, `risk_band`, `created_from`, `created_to`, `sort_by`, `sort_order`, `limit`, `offset` |
| GET | `/api/v1/compliance/inbox` | Assigned VASP member | Incoming `TRANSMITTED`/`REVIEW_REQUIRED` requests; `search`, `status`, `limit`, `offset` |
| GET | `/api/v1/compliance/requests/{request_id}` | Sending VASP, receiving VASP, or admin | Metadata, current state, rule findings/risk summary, and status history; no identity payload |
| GET | `/api/v1/compliance/requests/{request_id}/payload` | Receiving VASP member only | Explicitly decrypt and integrity-check the message; payload access is audited |
| POST | `/api/v1/compliance/requests/{request_id}/decision` | Receiving VASP member only | `ACKNOWLEDGED`, `REVIEW_REQUIRED`, or `REJECTED`; review/rejection require a note |
| PATCH | `/api/v1/compliance/requests/{request_id}/status` | Admin | Apply allowed admin workflow transition; review/rejection require a note |

VASP list/detail access is limited to requests involving the user's VASP. Admin direction filtering additionally requires `vasp_identifier`. Paginated request, inbox, finding, and audit responses include `X-Total-Count`, `X-Limit`, and `X-Offset` headers.

### Request example

```json
{
  "receiving_vasp_identifier": "EXCHANGE-BETA",
  "asset": "BTC",
  "network": "BITCOIN",
  "amount": 1.25,
  "wallet_address": "bc1qexamplewalletaddress000000000000",
  "transaction_reference": "demo-ref-001",
  "originator": {
    "naturalPerson": {
      "name": {"nameIdentifier": [{"primaryIdentifier": "Doe", "secondaryIdentifier": "Jane", "nameIdentifierType": "LEGL"}]},
      "customerIdentification": "CUSTOMER-77"
    }
  },
  "beneficiary": {
    "legalPerson": {
      "name": {"nameIdentifier": [{"legalPersonName": "Example LLC", "legalPersonNameIdentifierType": "LEGL"}]},
      "customerNumber": "BETA-21"
    }
  }
}
```

`network` is optional for compatibility; omission becomes `UNSPECIFIED` and creates an explainable finding. Amounts must be positive finite decimals (maximum 24 digits, 10 fractional digits). Identity schemas normalize supported country/type values, bound fields, validate natural/legal person structures, and reject unknown properties. The versioned output is `IVMS101-SUBSET-1` and explicitly identifies `PARTIAL_SUBSET`; it is not official IVMS 101 conformance.

The amount is denominated by the `asset` field. There is no separate fiat `currency` field in the current request contract.

Request bodies accept `amount` as a JSON number or decimal string. Exchange-list/detail/finding responses and decrypted payloads return it as a decimal string so clients can retain precision. SQLite stores authoritative current amounts as text; PostgreSQL stores them as `NUMERIC(24, 10)`. Migration `0006_sqlite_exact_amounts` copies existing amounts into the new exact column while retaining the legacy column; writes dual-populate both columns to support existing schemas whose legacy amount remains `NOT NULL`. The legacy SQLite column may use numeric affinity and is not authoritative. Any digits rounded before migration cannot be recovered. Downgrading revision 0006 is blocked to prevent silently dropping exact values. `REVIEW_THRESHOLD_AMOUNT` is parsed as a positive finite decimal.

Migration `0007_unique_sender_transaction_reference` enforces per-sender uniqueness. It stops without changing rows if an upgraded database contains duplicate sender/reference pairs that need manual review. Fresh schema creation may already include the index because revision `0001_initial` uses current model metadata; revision 0007 detects and skips an existing index.

Revision `0008_user_mobile_number` adds nullable `users.mobile_number` storage for legacy compatibility. Current source migration head: `0008_user_mobile_number`.

The local rule catalog comes from `SUPPORTED_ASSETS` and `SUPPORTED_NETWORKS`; `REVIEW_THRESHOLD_AMOUNT` sets the high-value rule. Unrecognized/unspecified network and asset values and threshold matches create persisted findings. There is no external AML/sanctions service.

## Compliance findings and risk

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/compliance/findings?search=&finding_type=&severity=&resolution_state=&limit=&offset=` | Authenticated; VASP-scoped | Search/filter persisted findings, related request metadata, and explainable request score |
| PATCH | `/api/v1/compliance/findings/{finding_id}/resolution` | Admin | Resolve an open finding with a required note; resolution does not delete the original finding |

Findings include type, severity, title, description, reason, request metadata, creation time, resolution state/note, and (when resolved) actor/time. Scores are deterministic severity weights capped at 100; they do not produce an approval decision.

## Status lifecycle

Normal delivery records `INITIATED → VALIDATING → TRANSMITTED`. Any configured finding currently moves the request to `REVIEW_REQUIRED`. The receiver must explicitly acknowledge, request review, or reject; it is never auto-acknowledged. A review-required exchange cannot be completed until the receiver acknowledges it. `REJECTED` and `COMPLETED` are terminal. `COMPLETED` means only the information-exchange workflow ended; it does not approve, execute, or settle a cryptocurrency transaction. Datetime response fields are normalized to UTC, including naive values read from SQLite.

Transport is a local in-process adapter. At-rest payload encryption uses the configured Fernet key. Integrity checks use canonical SHA-256 plus HMAC from a shared gateway secret; this is not an independently verifiable VASP signature or a remote delivery guarantee.

## Audit, analytics, and other read APIs

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/analytics?period={24h,7d,30d,all}` | Authenticated | VASP-scoped or system-wide current totals, persisted lifecycle-event timeline, finding counts/type matrix, risk-score bands, and recent activity metadata |
| GET | `/api/v1/audit?search=&action=&resource_type=&limit=&offset=` | Admin | Search/filter/page audit metadata, including actor email and VASP identifier where available |
| GET | `/api/v1/audit/{event_id}` | Admin | Metadata-only event detail; no identity payload |

Audit events have no ordinary update/delete API. Event detail context is restricted to operational metadata; the code excludes identity payloads, passwords, and tokens.

Analytics fields are computed from persisted requests, findings, assessments, VASPs, status history, and audit events. `finding_statistics` counts all findings (open and resolved) by `LOW`, `MEDIUM`, `HIGH`, and `CRITICAL`; `finding_type_statistics` groups those counts by stored rule type and severity. `risk_statistics` counts stored assessments in score bands `LOW` 0–24, `MEDIUM` 25–54, `HIGH` 55–79, and `CRITICAL` 80–100; `maximum_risk_score` is the highest visible persisted score or `null` when no assessment is visible. `status_statistics` contains current request totals for each lifecycle status. `activity_series` buckets actual status-history events for the selected period into starts, completions, and rejections. It does not estimate in-flight balances or blockchain activity. Recent request activity includes reference, current status, and VASP names, but excludes protected identity payloads. Non-admin users receive only requests involving their VASP; unassigned VASP accounts receive empty aggregate and activity data.

Request filters are additive to the existing VASP scope. `risk_band` uses the same persisted score thresholds above. `created_from` and `created_to` are inclusive ISO calendar dates interpreted as UTC days. `sort_by` accepts `created_at`, `amount`, `status`, `transaction_reference`, or `risk_score`; `sort_order` is `asc` or `desc`. List records include `risk_score` from the stored risk assessment, or `null` only if none is present.

## Errors and validation responses

- `401`: missing/invalid/expired token, inactive account, or invalid login.
- `403`: wrong role, missing membership, or unauthorized VASP/request scope.
- `404`: requested resource not found.
- `409`: idempotency or transaction-reference conflict, invalid state transition, duplicate account, resolved finding, last-admin safeguard, or integrity failure.
- `422`: malformed/unsupported input, inactive/unknown recipient, or missing decision/resolution note.
- `500`: generic message and generated request ID; internal exception details are not returned.

FastAPI validation error serialization omits Pydantic's submitted `input` field so rejected identity values and passwords are not echoed.
