# Security posture

This prototype is intended for local demonstration and software testing. It is not a production Travel Rule service, a compliance certification, or a regulatory determination. The detailed control inventory remains in [SECURITY_NOTES.md](SECURITY_NOTES.md).

## Implemented in source

- Argon2 password hashing; expiring HS256 JWTs; inactive-account rejection; role and VASP membership checks.
- Sender/receiver VASP scoping for requests, inbox, findings, analytics, and protected payload access. Only the receiving VASP can decrypt a request payload; access creates an audit event.
- Fernet at-rest encryption for identity, wallet, and local message-envelope data. The delivered envelope is checked against its request ID, SHA-256 digest, and HMAC before decryption.
- Pydantic input constraints, validation errors that omit submitted values, SQLAlchemy bound parameters, explicit CORS configuration, and SQLite foreign-key enforcement.
- No public API for changing/deleting audit rows. Findings are resolved by retaining the finding and recording resolution metadata.
- Decimal-safe amount serialization and exact SQLite text storage; PostgreSQL maps to `NUMERIC(24, 10)`.

## Boundaries and remaining work

- The local adapter is in-process. There is no authenticated remote VASP transport, peer TLS identity, durable queue, delivery retry worker, or independently provisioned VASP signing key.
- JWT signing and payload HMAC share `JWT_SECRET`. There is no key rotation/KMS, MFA, rate limiting, refresh/revocation endpoint, account recovery, or external monitoring.
- The browser stores bearer tokens in `sessionStorage`. Local logout clears the current token; server-side token revocation is not implemented.
- Findings and risk scores are deterministic catalog/amount rules, not AML, sanctions, wallet analytics, or authoritative risk decisions. The IVMS structure is a supported subset, not full IVMS 101 conformance or certification.
- PostgreSQL is supported in configuration but has not received a live integration/concurrency test. Local tests use isolated SQLite files.
- Database files and backups require filesystem protection. At-rest encryption does not protect data from a process that can read the database and its configured key.

Use fictional identities and wallet addresses only in local demos. Do not put real identity payloads or secrets in source code, logs, screenshots, or issue reports. See [SETUP_GUIDE.md](SETUP_GUIDE.md) for private local secret handling.
