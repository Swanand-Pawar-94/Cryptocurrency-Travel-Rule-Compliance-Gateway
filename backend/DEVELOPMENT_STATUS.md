# Backend development status

Verified from the source tree on 2026-11-23. This describes a local functional prototype and does not claim production readiness or regulatory certification. Earlier verification counts below are historical; the completion report at repository root contains the latest results.

## Implemented

- FastAPI health/authentication APIs, expiring JWTs, Argon2 password hashes, role checks, active-account validation, VASP membership enforcement, and administrator safeguards.
- VASP and user administration, VASP-scoped request/inbox/finding/analytics access, explicit receiver-only payload decryption, and admin-only audit/resolution actions.
- Exchange creation, IVMS 101 subset validation/standardization, encrypted local adapter delivery, integrity verification, idempotency, receiver acknowledgment/review/rejection, administrator completion, status history, and audit logs.
- Persisted deterministic findings/risk scores and data-backed analytics for per-status requests, findings by severity, risk score bands, active VASPs, and recent activity.
- `ExactDecimal`: SQLite amount text preserves all accepted fractional digits; PostgreSQL uses `NUMERIC(24, 10)`. Migration `0006_sqlite_exact_amounts` adds an exact column and keeps legacy data. Request writes populate both exact and retained legacy columns because existing schemas can require the old `NOT NULL` column; downgrade fails safely instead of discarding decimal precision.
- `app.scripts.seed_demo` creates or reuses Alpha/Beta members and four fictional request scenarios through the API without resetting the database or overwriting existing accounts.
- Transaction references are unique per sending VASP; revision `0007_unique_sender_transaction_reference` refuses legacy duplicate pairs without changing them. Review-required exchanges must be acknowledged by Beta before admin completion. API datetimes are normalized to UTC.

## Verification

- `.\.venv\Scripts\python.exe -m pytest -q` — **23 passed, 0 failed**, one Starlette/httpx TestClient deprecation warning. The test database is a unique temporary SQLite file.
- Isolated `python -m alembic upgrade head` and `python -m alembic current` — **`0007_unique_sender_transaction_reference (head)`**.
- Legacy SQLite amount migration test checks that an old numeric column is retained, existing value is copied into text, and retry does not overwrite exact values.
- The configured `travelrule.db` is still at `0005_finding_state_constraints`. Revisions 0006 and 0007 were not applied to this DB because the stale service still has port-8000 listeners, one unidentified; it must be upgraded after a safe service stop.
- The suite does not modify `.env`, `travelrule.db`, or the prior `test_travelrule.db`; tests use an isolated temporary path.

## Security controls and limitations

- Identity, wallet, and message data are encrypted at rest. The receiver must be an authenticated member of the receiving VASP to access/decrypt the payload, and that read is audited. Input validation errors do not echo rejected values.
- The implementation has no MFA, login/API rate limiting, refresh/revocation endpoint, KMS/key rotation, remote peer TLS/signature, durable queue, or external VASP credential authentication. JWT and HMAC currently share `JWT_SECRET`.
- Local findings are configuration-based demo rules; there is no external AML/sanctions service or jurisdiction engine. IVMS is a validated subset, not official conformance.
- SQLite values may have been rounded before revision 0006; the migration preserves the stored value but cannot reconstruct discarded digits. No live PostgreSQL integration run was available.
- `0001_initial` still constructs its schema from current metadata, so it is not a frozen historical baseline.
