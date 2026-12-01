# Remaining Limitations

Updated 2026-11-26 after a partial live Chrome verification.

## Browser and runtime

- The Computer Use bridge stopped before the complete route walkthrough and responsive viewport matrix finished. Do not treat the unvisited pages as browser verified.
- The signed-in browser account has no VASP membership. Protected request, inbox, compliance, and finding calls return 403; no authorized transaction records are visible.
- Login form submission was not tested because the existing browser session was already authenticated. The `/login` route redirected that session to the dashboard.
- A real transaction detail, receiver payload, acknowledgment, review, rejection, and audit history could not be tested in the configured browser workspace.
- Cross-VASP isolation was not exercised in the browser. Do not infer a live Alpha/Beta isolation result from the unassigned account's 403 response.
- Desktop/tablet/mobile breakpoints, keyboard and touch navigation, animation frame rate, memory behavior, and WebGL context-loss recovery still need direct browser verification.
- The new standard DOM WebGL fallback compiles and has source-wiring regression coverage; it has not been triggered in a browser. The post-fix favicon and breadcrumb fixes also need a Chrome reload for visual confirmation.
- The browser console reported the Three.js `THREE.Clock` deprecation warning and a `THREE.WebGLRenderer: Context Lost` message during route transition. The context-loss message was not investigated to determine whether it reflects normal renderer teardown or a recoverable rendering defect.
- The production build still emits a large-chunk advisory for the Three.js core chunk (752.58 kB minified / 192.88 kB gzip).

## Account and data scope

- Current account membership is pending/unassigned. Its scoped dashboard metrics are empty even though the directory can show registered providers.
- The Risk endpoint did not return 404 during the latest browser check. It returned 403 for the unassigned account. The cause of the previously reported 404 remains unknown; behavior for an assigned user needs verification.
- No database, account, VASP, request, or audit record was changed during this verification. The full demo workflow needs an approved environment containing authorized fictional Alpha/Beta test users and records.

## Product and deployment limits

- The VASP delivery adapter remains local/in-process; no authenticated remote VASP transport, TLS peer identity, durable delivery/retry queue, or external acknowledgment protocol was verified.
- IVMS support remains a validated and versioned subset, not full IVMS 101 conformance or certification.
- Risk/compliance results are local deterministic rules; no sanctions, AML, blockchain analytics, or external VASP screening is connected.
- The application does not approve, execute, or settle a blockchain transfer. `COMPLETED` only refers to the information-exchange workflow.
- A real PostgreSQL deployment, production key management, key rotation, MFA, rate limiting, monitoring, load behavior, and independent security review remain outside this verification.

## 2026-11-27 final demo pass

- System Chrome was not connected to Northstar during the final pass; the connected Chrome window showed another site. The ChatGPT in-app browser was used instead.
- That browser reported 3D/WebGL unavailable. DOM fallback worked; system Chrome WebGL and sphere animation were not verified.
- No controlled desktop/tablet/mobile viewport pass or DevTools console/network waterfall was available.
- Production build still emits a 752.58 kB minified Three.js core advisory; a prior browser run reported a `THREE.Clock` deprecation warning.
- This remains a local prototype: no remote VASP delivery, full IVMS 101 certification, external AML/sanctions screening, production key management, rate limiting, monitoring, load test, or production security certification.
- PostgreSQL and production deployment remain unverified. No configured-database migration was run in the final browser pass.

See [FINAL_DEMO_READINESS_REPORT.md](FINAL_DEMO_READINESS_REPORT.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for the complete matrix.

## 2026-12-01 WebGL follow-up

- The new shared WebGL adapter and fallback are covered by automated capability, initialization-state, context-loss/restoration, cleanup, and scene-wiring tests. They have not been visually exercised in Chrome or Edge after this change.
- The connected browser tool could not select the Northstar tab/window with a verified URL. The actual host's WebGL 1/2 capability, Three.js initialization outcome, visual fallback rendering, console, and network behavior remain unverified.
- The detector verifies that a WebGL context can be created at probe time; it cannot guarantee the Three.js renderer, GPU driver, shaders, or later rendering will succeed. Renderer startup errors, a 15-second initialization timeout, and context restoration are handled in code, but only the state/event behavior has been automated.
- CSS fallback layout at desktop/tablet/mobile widths and an intentionally induced context loss still need real-browser verification. Reduced-motion handling is implemented but was not visually tested.
- Existing 752.58 kB minified Three.js chunk advisory remains. This work did not alter application services or the configured database.

