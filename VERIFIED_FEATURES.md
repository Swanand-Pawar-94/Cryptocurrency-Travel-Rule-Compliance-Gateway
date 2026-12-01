# Verified Features

Verification date: 2026-11-25. “Live” means the real local application/API was exercised; workflow writes used a temporary isolated SQLite database with fictional data.

## VERIFIED LIVE

- FastAPI health and OpenAPI served from the current project source.
- Protected endpoints rejected an invalid bearer token with 401.
- A fresh unauthenticated browser tab visiting a protected route redirected to login.
- The authenticated UI rendered the dashboard, transaction list and detail, exchange form, inbox, VASP directory, compliance, identity, risk, analytics, settings, audit, and admin user-management screens.
- Alpha submitted an exchange through the React UI and actual API; the request validated, standardized, encrypted, and reached TRANSMITTED.
- Beta saw the request in the protected inbox, opened the encrypted payload, and acknowledged it. The sender saw ACKNOWLEDGED and persisted status history/audit events.
- Alpha payload access and receiver-only decisions were denied. In a separate workflow Alpha’s review-required request was rejected by Beta and the sender observed REJECTED.
- An unspecified network produced a persisted REVIEW_REQUIRED state and local UNSPECIFIED_NETWORK finding.
- Dashboard and analytics counts reflected isolated persisted records. A completed demo record represented only information-exchange completion.
- VASP directory, audit, analytics, and admin user-management screens rendered against the isolated API. Transaction search filtered to the test reference.
- SQLite integrity and foreign-key checks passed on the configured database. Its revision was 0007, equal to source head.
- Spherical Three.js workspace was visible in the browser; route navigation and desktop/tablet/mobile-sized rendering were observed.

## VERIFIED BY AUTOMATED TEST

- Backend suite: 23 passed, 0 failed.
- Frontend suite: 27 passed, 0 failed, 0 skipped.
- Production build passed.
- Isolated SQLite migration chain reached Alembic revision 0007_unique_sender_transaction_reference.
- Tests cover authentication/authorization, VASP isolation, validation, exact decimal handling, encryption/integrity, request lifecycle, receiver decisions, finding persistence/resolution, audit, analytics, and migration/reference constraints.

## PARTIALLY VERIFIED

- IVMS 101-compatible, versioned subset mapping is implemented; the full standard is not certified.
- Risk and compliance use deterministic local rules; external screening is not connected.
- 3D panel and viewport behavior rendered, but drag/click conflict behavior, camera settling, WebGL fallback, memory, and frame-rate were not fully measured.
- Browser console had no JavaScript errors. A Three.js THREE.Clock deprecation warning appeared on the configured UI. No full DevTools Network waterfall was available.
- A Not Found was seen once on the configured-user Risk screen. The current route mapping worked on the isolated API; the live discrepancy needs reproduction with a properly scoped account.

## Database verification snapshot

Configured SQLite counts at final inspection: 2 users, 2 roles, 2 VASPs, 0 exchange requests, 0 findings, 0 status-history rows, 0 messages, 0 identity rows, 0 risk assessments, and 17 audit rows. One metadata-only LOGIN_SUCCEEDED row appeared compared with the initial count of 16. Its source was not established, so it was retained and is described in FINAL_LIVE_VERIFICATION_REPORT.md.

The test workflow did not seed or migrate this configured database. Its fictional data was kept in an isolated database that was removed after verification.
