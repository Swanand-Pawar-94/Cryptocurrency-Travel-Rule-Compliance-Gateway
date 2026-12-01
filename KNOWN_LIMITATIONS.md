# Known Limitations

## Demo and integration

- VASP delivery is a local in-process adapter, not an interoperable remote transport.
- The isolated demo uses SQLite. A live PostgreSQL integration test was not run in this verification.
- Seed data uses fictional values and should only be used in the isolated demo environment.
- The demo setup has no destructive reset. It preserves decisions and history when rerun.

## Compliance, standards, and risk

- Identity standardization is a partial IVMS 101-inspired subset and is not certified for complete IVMS 101 conformance.
- Compliance/risk behavior is deterministic and local. There is no external sanctions, AML, blockchain analytics, or VASP screening integration. Scores are explainable prototype signals, not authoritative decisions.
- Workflow completion refers to information exchange only. It has no effect on blockchain execution, funds, transaction approval, or regulatory obligations.

## Security and operations

- Demo keys and generated credentials are local files under Git-ignored `backend/demo_data`; production needs a managed secret/KMS process, credential rotation, and operational controls.
- The current auth flow uses bearer JWTs stored in browser session storage; the API has no token revocation, MFA, or production account recovery flow.
- Rate limiting, centralized monitoring/alerting, external delivery retries, production threat review, load testing, and disaster recovery have not been completed.
- No public deployment or regulated real-world use should be inferred from the local demo.

## Browser and performance verification

- The system Chrome window was not connected to the Northstar app during this pass. The ChatGPT in-app browser was used for API-backed route verification.
- That browser reported `3D rendering is unavailable`; its DOM fallback worked. WebGL success, 3D animation performance, and the system-Chrome fallback path remain unverified.
- Desktop/tablet/mobile viewport overrides and full DevTools console/network inspection were not completed in this pass.
- Production build emits a large Three.js core chunk warning: 752.58 kB minified / 192.88 kB gzip. The app still builds successfully.
- Three.js reports a `THREE.Clock` deprecation warning in prior browser observations; migration to `THREE.Timer` is not part of this stabilization pass.
