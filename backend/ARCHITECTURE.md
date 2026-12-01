# Backend architecture

FastAPI route orchestration is in `app/main.py`; Pydantic request models and IVMS-style field validation are in `app/schemas.py`; SQLAlchemy persistence is in `app/models.py`; engine/session setup is in `app/db.py`; environment-backed settings are in `app/config.py`; cryptographic and password helpers are in `app/security.py`. Business logic added for deterministic rules and versioned serialization is in `app/services/compliance.py` and `app/services/standardization.py`.

The database currently contains records for roles, users, VASPs, one-time VASP credential hashes, exchange requests, encrypted identity information, exchange messages, status history, audit metadata, risk assessments, and compliance findings. Relationships and foreign keys preserve participant and workflow ownership. SQLite foreign keys are enabled on every connection. Local SQLite is the default; `DATABASE_URL` can point SQLAlchemy and Alembic to PostgreSQL. `ExactDecimal` stores amount text in SQLite and uses `NUMERIC(24, 10)` with PostgreSQL.

## Exchange processing

1. A signed expiring JWT identifies an active account. Sender membership and sender VASP active status are checked.
2. Pydantic validates and normalizes request, asset/network, amount, originator, and beneficiary fields. The supported identity models are a documented IVMS 101-inspired subset.
3. The versioned standardizer serializes the subset under `IVMS101-SUBSET-1`.
4. Deterministic local checks evaluate the configured amount threshold and supported asset/network catalogs. Each match persists an explainable finding and contributes severity weight to a capped risk score.
5. Identity values, wallet metadata, and the local adapter envelope are encrypted at rest. The envelope is linked to sender/receiver VASP IDs and checked with canonical SHA-256 and HMAC before authorized receiver readback.
6. The local receiver inbox remains pending until explicit acknowledgment, review, or rejection. A `REVIEW_REQUIRED` request must be acknowledged by the receiver before an administrator can mark information exchange `COMPLETED`. Transaction references are unique within the sending VASP. Status history and audit metadata are persisted in the same database transaction; API timestamps are normalized to UTC for SQLite responses.

The transport is a local in-process adapter, not a live external VASP connection. HMAC with a shared gateway key is a demo integrity mechanism, not an independently verifiable VASP signature. No sanctions provider is connected.

## Migrations and tests

Revisions are under `migrations/versions`. `0004_network_and_findings` adds a defaulted network field and findings table/indexes. `0005_finding_state_constraints` adds severity and resolution-state checks. `0006_sqlite_exact_amounts` additively adds an exact amount column and retains the legacy numeric column; downgrade is blocked to avoid precision loss. `0007_unique_sender_transaction_reference` adds a sender/reference unique index and refuses to proceed if duplicate pairs already exist. Migrations are tested through isolated temporary SQLite databases. The first historical revision still creates tables from current metadata rather than a frozen initial schema; that pattern complicates historical downgrade semantics and should not be copied into future revisions.

The tests cover auth and JWT expiry/signature handling, role/VASP authorization, validation errors, encrypted exchange, payload tampering, exact decimal amounts, per-sender transaction-reference uniqueness, explicit decisions, completion gating, status transitions, findings/resolution/scope, data-backed analytics, VASP/user administration, repeatable demo setup, audit search/details, SQLite FKs, and migration replay. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the latest command results and remaining deployment work.
