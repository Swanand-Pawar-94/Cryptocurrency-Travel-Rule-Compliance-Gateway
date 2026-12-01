# Architecture

## Runtime components

- **Frontend:** React 18, React Router, Vite, Axios, Three.js, React Three Fiber, and Drei. The authenticated `Shell` retains one shared WebGL canvas and renders the active route outlet in the attached spherical window. Sidebar and sphere-window navigation resolve to the same routes.
- **Backend:** FastAPI under `backend/app`. `main.py` owns API orchestration and transaction boundaries; `schemas.py` validates/normalizes request data; `models.py` maps persistent records; `security.py` holds password, JWT, encryption, and integrity primitives; `services/` contains deterministic rule evaluation and versioned standardization.
- **Persistence:** SQLAlchemy 2 and Alembic. SQLite is the default local database and enables foreign keys. `DATABASE_URL` selects a deployment database such as PostgreSQL. Amounts use exact text storage on SQLite and `NUMERIC(24, 10)` on PostgreSQL. Tests use isolated SQLite fixtures and temporary migration replays.

## Request and data flow

```mermaid
flowchart LR
  A[Authenticated sending VASP] --> B[FastAPI schema validation]
  B --> C[IVMS 101-inspired subset serialization]
  C --> D[Deterministic local rules]
  D --> E[Encrypted local adapter message]
  E --> F[Receiving VASP inbox]
  F --> G[Explicit payload access and decision]
  B --> H[(SQLite or configured SQL database)]
  D --> H
  E --> H
  G --> H
  H --> I[Status history, findings, audit metadata]
```

The sender's VASP comes from authenticated membership (the administrator demo sender is the seeded Alpha participant). The receiver must exist and be active. The gateway stores encrypted identity and wallet records plus an encrypted message envelope. The receiver endpoint verifies the stored request ID, canonical SHA-256 digest, and HMAC before decrypting. Payload data is returned only to an authenticated member of the receiving VASP; normal request/list/audit responses contain metadata, not identity values.

The transport is an in-process local adapter. It is not remote delivery, TLS peer authentication, a durable outbox, or a verified external VASP connection. HMAC uses a shared gateway secret and is not a VASP public-key signature. Adapter delivery does not constitute receiver acknowledgment.

## Exchange lifecycle

Creation records `INITIATED → VALIDATING → TRANSMITTED`. Configured deterministic findings can add `REVIEW_REQUIRED` after local delivery. The receiver may acknowledge, request review, or reject with a reason. Administrator workflow changes are separately authorized. A review-required exchange cannot be completed until the receiver acknowledges it. Terminal `REJECTED` and `COMPLETED` states cannot be advanced. Status changes are recorded with actor/time/note metadata; API timestamps include a UTC offset even when SQLite returns a naive datetime. `COMPLETED` means only that the Travel Rule information-exchange workflow ended; it does not approve or execute a blockchain transfer.

## Main records

- `User` → `Role`, optional `VASP` membership.
- `ComplianceRequest` → sending/receiving `VASP`, creator, originator and beneficiary `Identity`, `RiskAssessment`, `ComplianceFinding`, `ExchangeMessage`, and `StatusHistory`.
- `ComplianceFinding` → related request and optional resolver; resolution is retained with state, note, actor, and timestamp.
- `AuditLog` → optional actor/VASP references and metadata-only JSON details. No ordinary endpoint mutates or deletes audit rows.
- `VaspCredential` stores a one-time credential hash; these credentials are not currently used for API authentication.

Alembic revisions live in `backend/migrations/versions`. Revision `0006_sqlite_exact_amounts` adds a precision-preserving amount column while retaining the legacy amount column; request writes dual-populate both because existing schemas may require the legacy column. The exact column is authoritative. Revision `0007_unique_sender_transaction_reference` enforces a unique sender/reference index and stops before changing rows if duplicate pairs exist. The first revision still uses current SQLAlchemy metadata at runtime, which is a historical migration limitation.

## Frontend panels

The existing spherical workspace remains primary. `authenticatedSphereConfig.js` maps routes to surface windows, and `AuthenticatedSphere.jsx` keeps one canvas while mounting route content in its active panel. Transaction, inbox, compliance, risk, VASP, user, audit, analytics, and settings screens call the central Axios client in `frontend/src/services/api.js`. Backend role and VASP scope checks remain authoritative.

The dashboard also hosts the API-backed transaction demonstration. It creates a fictional request through the shared API client, then reads persisted request detail and status history and refreshes states that can still receive a receiver/admin decision. It stores only the selected request ID in session storage so a sender can return after the Beta account acts. Receiver decisions remain in the protected inbox/detail route. Retrying submits a new request/reference; clearing the dashboard selection never deletes an exchange.

## Trust boundaries and limitations

- IVMS support is a typed, normalized subset; it is not full conformance/certification.
- The rules check a configurable amount threshold and configured asset/network catalogs. There is no sanctions, AML, blockchain-analytics, jurisdiction engine, or AI decision service.
- Local transport and the shared-key integrity mechanism are demonstration-grade.
- PostgreSQL is configured as a future deployment option but has not been tested against a live service in the current verification pass.
- Analytics are current database aggregates. No historical series is fabricated.

## Interactive dashboard demonstration

`LiveTransactionDemo` is mounted in the existing authenticated dashboard panel. Its progress display is derived from API responses and persisted history; there is no local-only status progression. Beta must access its inbox to retrieve the protected payload or make a decision. `COMPLETED` describes information exchange only, never blockchain execution or approval.
