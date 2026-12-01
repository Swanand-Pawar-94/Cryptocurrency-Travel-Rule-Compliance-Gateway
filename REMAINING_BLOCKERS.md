# Remaining Blockers and Limits

Verification date: 2026-11-25.

## Before a demo using the configured database

1. The configured signed-in VASP user has no VASP membership. Its scoped transaction/compliance screens correctly deny access and show no exchange records. An administrator must assign an appropriate membership, or the demo must use an isolated demo database. No membership was changed during verification.
2. The configured-user Risk page showed a Not Found error once. The current UI API client and backend route both use /api/v1/compliance/findings, and the isolated current-source Risk screen worked. Capture the exact browser request URL/status and reproduce with a scoped account before changing code.
3. Audit count increased from 16 to 17 during the verification window. The new row is a metadata-only LOGIN_SUCCEEDED; the verifier did not intentionally submit a configured-account login. Its origin is unknown. It was preserved.
4. The configured database contains existing accounts and VASP records. Do not run demo seeding or migrations against it without an explicit decision and a verified backup.

## Verification limits

- Direct browser DevTools Network waterfall was not available through the connected in-app browser. No claim is made that every asset/request had zero failures.
- The connected browser was the ChatGPT in-app browser, not native Chrome.
- The Three.js core chunk is 752.58 kB minified (192.88 kB gzip) and triggers Vite’s >500 kB warning. Build succeeds; no FPS/memory/load-time benchmark was run.
- A camera/panel settling delay followed some route/viewport changes. Content became visible after settling. Center-window control was clicked, but a quantitative or visual camera-reset comparison was not captured.
- Deliberate WebGL failure/fallback, GSAP scroll timing, long-session memory behavior, and comprehensive mobile interaction were not tested.
- PostgreSQL, remote VASP transport, TLS production deployment, production CORS, MFA, rate limiting, token revocation, KMS/key rotation, external sanctions/AML screening, monitoring, and independent penetration testing remain unverified or unimplemented.
- IVMS support is a versioned subset, not full IVMS 101 conformity or certification.

## Production boundary

The system is suitable for a local hackathon demonstration when the demo database and accounts are prepared safely. It is not ready for real VASP operations or regulated production use. COMPLETED means the configured information-exchange steps are complete; it does not approve, release, or execute a cryptocurrency transfer.
