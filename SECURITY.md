# Security Architecture — Quantum Shift v6.0

All web security controls are designed for **zero per-frame overhead** (executing once at load, on storage I/O, or on infrequent UI updates — never inside the 60–120 Hz simulation/render loop).

1. **Strict Content Security Policy (CSP):** `index.html` pins `script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval' 'sha256-...'`, `style-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`, and `upgrade-insecure-requests`. Zero `'unsafe-inline'` directives.
2. **XSS Elimination:** All dynamic HUD/modal/history/achievement rendering uses safe DOM nodes (`document.createElement`, `textContent`, `replaceChildren`). `innerHTML`, `eval`, and `new Function` are banned and enforced by CI.
3. **Storage & Prototype Pollution Defense:** `js/core/save-store.js` strips `__proto__`, `constructor`, and `prototype` during `JSON.parse`, clamps every numeric field, allowlists enum strings, and verifies an FNV-1a integrity signature.
4. **URL & Replay Input Validation:** `?seed=`, `?mode=`, and `?replay=` are strictly regex-validated, capped at 1,536 decoded bytes, and verified for monotonic tick ordering and 6-bit action bitmask bounds.
5. **Service Worker Cache Hardening:** `sw.js` caches only same-origin `GET` responses with `res.type === "basic"` matching an explicit asset path allowlist.
6. **C++20 / WASM FFI Bounds:** `qgs_step(dt)` clamps `NaN`/`Inf`/negative deltas, and all ghost/replay transfer buffers use fixed compile-time capacities with zero dynamic FFI heap allocation.
