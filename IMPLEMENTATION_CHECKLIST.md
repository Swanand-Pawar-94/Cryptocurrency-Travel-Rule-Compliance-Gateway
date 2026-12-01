# Phase 5 integration and verification checklist

Audit date: 2026-11-22. A check mark means source and automated verification support the claim; browser-only items are called out separately.

## Backend, data, and API

| Requirement | Source status | Verification |
|---|---|---|
| JWT authentication, active accounts, roles, and VASP isolation | Implemented | Auth, role, membership, and cross-VASP API tests pass |
| Request validation and IVMS-style subset mapping | Implemented | Natural/legal identity mapping and negative validation tests pass |
| Alpha → Gateway → Beta local workflow | Implemented | Creation, inbox, authorized payload, decisions, status history, audit, and idempotency API tests pass |
| Encryption and integrity checks | Implemented | Ciphertext-at-rest, authorized decryption, tamper, and denied-access tests pass |
| Compliance findings and deterministic risk | Implemented | Persistence, score, resolution, and scope tests pass |
| Analytics distributions and isolation | Implemented | Status, finding severity, risk-band, and unassigned-VASP tests pass |
| Exact amount precision | Implemented in source | SQLite exact text, PostgreSQL Numeric mapping, API round-trip test, and legacy migration test pass |
| Writes after exact amount migration | Implemented | API dual-writes the retained legacy `NOT NULL` column and reads the exact column; workflow test checks both values |
| SQLite migration chain | Implemented through `0007_unique_sender_transaction_reference` | Fresh isolated `alembic upgrade head` reaches 0007; migration refuses duplicate legacy references; configured DB remains at 0005 pending a safe restart/migration window |
| Repeatable demo setup | Implemented | Four fictional API workflows seed once; second run creates no duplicate request/message/payload-access records |
| Per-sender transaction reference uniqueness | Implemented | Request conflict, database unique index, legacy-duplicate migration refusal, and different-sender test |
| Completion requires receiver acknowledgment | Implemented | Premature completion returns 409; receiver acknowledgment then admin completion succeeds |
| UTC API timestamps under SQLite | Implemented | Request detail and status-history timestamps include the UTC offset |

## Frontend and spherical workspace

| Requirement | Source status | Verification |
|---|---|---|
| Preserve sphere, attached route windows, layout, and navigation | Preserved | Existing geometry/interaction tests pass; prior Chrome session showed the sphere and core panels |
| API client authentication and idempotency headers | Implemented | Node tests verify bearer header, idempotency key, and 401 session clearing |
| Inbox and analytics endpoint paths | Matched to source | Frontend client path tests and backend OpenAPI source tests pass |
| Create form amount validation and IVMS mapping | Implemented | Node tests cover positive amount checks, natural/legal person mapping, optional data, and exact decimals |
| Analytics severity/risk distributions | Implemented | Build passes; backend tests verify values and scope |
| Dashboard persisted event trends | Implemented in source | Backend period/scope tests and Chrome desktop visual pass; live endpoint not verified against stale runtime |
| Transaction filters, sorting, and selected route | Implemented in source | Backend API tests, frontend query-helper tests, and desktop filter-panel interaction pass |
| Risk score bands, finding matrix, filters, and detail guidance | Implemented in source | Backend scope/rule tests, frontend score/guidance tests, and desktop visual pass |
| Real browser populated Alpha → Beta interaction | Not verified in this pass | Signed-in workspace has zero visible requests; live port-8000 API remains stale |
| Mobile visual behavior | Not verified in this pass | Desktop Chrome inspection only |

## Automated results

- Backend: `.\.venv\Scripts\python.exe -m pytest -q` — **23 passed, 0 failed**, one Starlette/httpx deprecation warning.
- Frontend: `npm.cmd test` — **22 passed, 0 failed, 0 skipped**.
- Frontend: `npm.cmd run build` — **passed**, with the existing **752.58 kB** Three.js core chunk warning (**192.88 kB gzip**).
- Isolated migration command: `python -m alembic upgrade head` followed by `python -m alembic current` — **`0007_unique_sender_transaction_reference (head)`**.
- Backend tests use a unique temporary database. The configured `travelrule.db` and `test_travelrule.db` were not reset by pytest.

## Live service and outstanding work

- Source exposes `/api/v1/compliance/inbox`; the live port-8000 OpenAPI document does not, and an unauthenticated request returns 404. This is a stale runtime discrepancy, not a source route registration issue.
- The configured database reports revision `0005_finding_state_constraints`; revisions 0006 and 0007 have only been applied to isolated test databases. Apply it after stopping the stale service from its owning terminal, then restart using the commands in [README.md](README.md).
- Chrome desktop visuals were inspected for the three updated screens; no populated request or full browser walkthrough was available because the visible account has no requests and its membership is pending. A read-only OpenAPI check shows the live backend omits inbox and findings list routes plus the new analytics/filter query parameters on port 8000.
- Remote VASP transport, durable outbox/retry, peer signatures, live PostgreSQL verification, full IVMS 101 conformance, external AML/sanctions, MFA, rate limiting, key rotation/KMS, token revocation, and the initial migration baseline remain limitations. Local event trends count persisted statuses and do not represent blockchain activity or infer balances.
- Vite build warns about the large Three.js core chunk. No renderer rewrite or palette/layout change was made.

## 2026-11-22 continuation

| Requirement | Current status | Verification |
|---|---|---|
| Deterministic transaction lifecycle walkthrough in dashboard | Implemented as a local-only demo; receiver decision is explicit and review/rejection asks for a reason | Frontend unit tests; no API or persistence used by this path |
| Separate real API send path for fictional data | Implemented with existing API client and role/VASP gating | Frontend tests/source review; Chrome showed the send action gated because the current VASP user is not an active Alpha sender, and the live API OpenAPI is stale, so no request was sent |
| Exact decimal input validation | Implemented using decimal-string/BigInt checks; transaction form avoids `Number()` coercion | Frontend utility/form tests |
| Current backend regression suite | Verified | **23 passed, 0 failed**; one deprecation warning |
| Current frontend suite | Verified | **27 passed, 0 failed, 0 skipped** |
| Current production build | Verified | **Passed**; existing Three.js core chunk warning remains |
| Authenticated sphere and local walkthrough | Partially verified | Chrome rendered the spherical dashboard and the local simulation reached Review Required and Acknowledged; no real API workflow was run |
| Full browser workflow, narrow mobile, WebGL profiling | Not verified | Current VASP lacks sender access; no Beta session; 390 px emulation and performance profiling were not run |

Runtime gates remain: current source vs live port-8000 mismatch, two unidentified API listeners, and local migration revision `0005` vs source head `0007`. No processes were stopped, and no migration was applied.

## Final completion continuation — 2026-11-23

| Requirement | Current status | Verification |
|---|---|---|
| Dashboard workflow uses persisted backend state | Implemented in source | New tests cover server-history mapping/status polling; isolated HTTP exchange was driven through create, Beta acknowledgment, review, and rejection |
| Frontend suite and build | Verified | 27 tests pass; production build passes with existing Three.js chunk warning |
| Backend suite | Verified | 23 tests pass; one TestClient dependency deprecation warning |
| Full migration chain | Verified on isolated database | Reached `0007_unique_sender_transaction_reference`; configured SQLite remains at `0005`, unchanged |
| API runtime integration | Verified on isolated runtime | Temp API on 8001 and Vite on 5173; API routes, payload scope, and status propagation checked; temp runtime removed |
| Chrome for the updated UI | Not verified in this pass | Computer Use guard stopped before navigation because it could not establish the active Windows Chrome URL |
| Startup and setup instructions | Implemented | Added guarded Windows batch scripts and setup/security docs; occupied-port guard was exercised against the temp Vite listener |

The final completion report supersedes the runtime/browser statuses in historical entries above.
