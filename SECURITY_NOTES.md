# Security notes

This describes the current implementation and its limits. It is not a claim of a completed security certification or production readiness.

## Implemented controls

- Backend secrets are read from environment/`backend/.env`; `JWT_SECRET` and `ENCRYPTION_KEY` have validation. Keep the existing local `.env` private, do not commit it, and do not place server secrets in frontend `VITE_*` values.
- Passwords use the `pwdlib` recommended Argon2 hash. Login rejects unknown/inactive accounts. JWTs are signed with HS256, carry an expiration, and are checked on every protected request against the current active account.
- VASP membership and role checks are enforced by FastAPI dependencies/routes. Sender must belong to an active VASP; receiver payload read/decisions require a member of the receiving VASP; request/finding lists are scoped to either participating VASP. Admin user, VASP status/profile, finding resolution, and audit routes require an admin.
- Transaction references are unique per sending VASP at the database layer as well as checked before insert. The additive migration refuses existing duplicate pairs without deleting or rewriting them. Admin completion is blocked until the receiver has acknowledged a review-required request.
- Fernet encrypts identity JSON, wallet metadata, and local message envelope at rest. Payload retrieval verifies request linkage, canonical SHA-256 integrity, and an HMAC before decryption. User responses and audit details exclude passwords, JWTs, encryption keys, and identity payloads.
- Pydantic constrains formats/lengths and rejects unknown identity fields. Validation errors omit submitted values. SQLAlchemy uses bound parameters. CORS origins are configured explicitly. SQLite foreign-key enforcement is enabled.
- SQLite transfer amounts are stored as decimal text to avoid numeric-affinity rounding. The PostgreSQL mapping remains `NUMERIC(24, 10)`. The additive migration retains the old column; values already rounded by SQLite before migration cannot be reconstructed.
- Datetime values in API responses are normalized to UTC, including SQLite datetimes returned without timezone information.
- Audit rows have no normal update/delete API. Findings are resolved with metadata while retaining the original finding.

## Known security boundaries

- JWT signing and payload HMAC currently use the same `JWT_SECRET`. Separate signing keys, rotation procedures, key management/KMS, and message key rotation are not implemented.
- The adapter is in-process and has no remote TLS peer authentication, signed VASP identities, durable queue/outbox, delivery retry, or idempotent receiver transport protocol. A VASP directory entry is not a connected peer.
- VASP credential hashes can be issued but are not accepted for API authentication. Public account registration is available, but it cannot assign VASP membership.
- There is no login/request rate limiting, MFA, refresh token/revocation endpoint, or account recovery workflow. Frontend bearer tokens are held in browser session storage and expire server-side; logout only removes the local token.
- No external AML, sanctions, wallet analytics, or blockchain execution integration exists. Local deterministic findings are configuration checks only.
- SQLite tests do not verify production PostgreSQL concurrency/locking behavior. The current test client dependency emits a Starlette/httpx deprecation warning.
- The first Alembic revision builds from current metadata at runtime; its historical downgrade semantics are not a production migration baseline.

## Development handling

Use fictional identity and wallet values for local demos. Do not put actual identity payloads into screenshots, issue reports, logs, or sample fixtures. Restrict access to local database files and backups because at-rest encryption does not protect data from a process that has both database access and the configured decryption key. Use environment-specific keys and a managed secret/key store before any deployment involving real data.

## Demo workflow boundary

The dashboard demo uses the authenticated request-creation and request-detail APIs. Its progress display derives from the gateway's persisted status history; the panel cannot select a receiver decision or set a workflow status. Beta must act through the protected inbox, and only a receiver member can retrieve/decrypt the payload. The dashboard stores only the selected request ID in browser session storage; clearing it does not delete backend records. Keep its identities and wallet values fictional. This in-process adapter is not remote VASP transport or a blockchain decision.
