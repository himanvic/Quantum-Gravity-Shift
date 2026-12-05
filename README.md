# Quantum Shift v5.0 — NEXT-GEN 2026 Edition

A high-speed 3D gravity-flipping sci-fi runner powered by a deterministic **C++20 / WebAssembly SIMD** core and a **Three.js PBR + HDR Bloom + Custom Shader** next-gen renderer.

## v5.0 Highlights

- **Phase A — 2026 Visual Overhaul**:
  - **Sculpted 3D Cyber-Megastructure**: Procedural wet-obsidian PBR floor/ceiling with normal & roughness maps, beveled architectural ribs, recessed neon light strips, and rushing cyber-skyline pillars.
  - **HDR Lighting & Post-Processing**: ACES Filmic tone mapping, procedural HDR IBL reflections (`PMREMGenerator`), dynamic under-ship thruster `PointLight`, tier-scaled `UnrealBloomPass` HDR selective bloom, and dynamic **Chromatic Aberration** during Mach speed, Surge, and Wormhole breaches.
  - **Multi-Part Starfighter Craft**: Sculpted fuselage, banking aero-wings, tinted cockpit canopy, and animated dual ion thrusters (3 unlockable Hangar chassis + 3 trail palettes).
  - **Gravitational Lensing Black Hole & 3D Warp Portal**: Custom GLSL lensing & swirling volumetric accretion plasma shader, plus fast smooth mid-run auto-triggered Wormhole & Black Hole breaches.
- **Phase B — Cinematic Polish & Diegetic HUD**:
  - **3D Physical Shatter Debris**: Instanced tumbling metallic/emissive shards on obstacle smashes and crashes.
  - **Cinematic Slow-Mo Crash Cam**: `0.22x` slow-motion impact sweep with wreckage shatter before the Game Over overlay.
  - **Doppler Spatial Audio**: Stereo Doppler whoosh on near-misses, metallic shatter crunch, and 4-layer adaptive synthwave.
  - **Next-Gen Curved SVG Arc HUD**: Live curved Speed & Quantum Surge arc telemetry gauge.
- **Cross-Device & GitHub Pages Optimized**: Zero-malloc WASM ghost buffer, subpath-safe WASM loading, `.nojekyll`, network-first PWA cache, 3 touch layouts, Gamepad dual-rumble, and 12/12 C++20 `-Werror` tests.

# Quantum Shift v6.0 — Next-Gen Performance, Security & Multi-Screen Edition

A high-speed 3D gravity-flipping sci-fi runner powered by a deterministic **C++20 / WebAssembly SIMD** core, **Half-Resolution Kawase Dual-Filter Bloom**, **Unified GPU Tunnel Uber-Shader**, **AudioWorklet Synth DSP**, and hardened zero-overhead web security.

## v6.0 Highlights

- **Phase 1 — Modular ES Architecture & WASM SIMD Offload**:
  - Split the 117 KB `js/app.js` monolith into 12 focused native ES modules (`js/core/`, `js/render/`, `js/audio/`, `js/input/`, `js/ui/`) with zero bundler required for GitHub Pages.
  - Offloaded 800 particles, 224 speed streaks, and 64 shatter debris shards into `alignas(16)` SoA buffers with `<wasm_simd128.h>` 4-wide SIMD loops.
  - Direct 4×4 `instanceMatrix` + RGB color packing inside C++20 for single `Float32Array.set()` GPU uploads.
  - Asynchronous `OffscreenCanvas` Web Worker (`js/render/texture-worker.js`) bakes PBR wet-obsidian and hazard textures off the cold-boot path.
- **Phase 2 — GPU Pipeline & Small-to-5K Pixel Optimization**:
  - Replaced heavy multi-pass `UnrealBloomPass` with a 3-step **Half-Resolution Kawase Dual-Filter Bloom** + Chromatic Aberration pipeline (`-65%` GPU fill-rate).
  - Unified GPU vertex-displaced **Tunnel & Lensing Uber-Shader** eliminates per-frame CPU ring vertex uploads.
  - **Pixel-Budget DPR Clamp** (`0.9 MP` to `3.7 MP` across tiers) + continuous Hor+ FOV curve (`0.42` tall phones to `3.55` 32:9 ultrawides/5K) + C++20 30-second rolling thermal trend governor.
- **Phase 3 — AudioWorklet, ~1 KB Replays, Bosses & CI Gate**:
  - Dedicated `AudioWorkletProcessor` (`js/audio/synth-worklet.js`) for glitch-free 4-layer synthwave audio.
  - Compact ~1 KB Base64URL deterministic input-log replays (`?seed=...&mode=...&replay=...`).
  - Authored set-piece gauntlets (**Laser Slalom**, **Orb Helix**, **Double-Flip Corridor**) + **Singularity Escape** boss every 3rd Black Hole.
  - GitHub Actions CI enforces `make test` (`-Werror`, 15 checks), `make bench` (`< 1.5 µs/tick`), static security audit, and headless Playwright mobile + desktop smoke tests.
- **Full Zero-Overhead Web Security**:
  - Strict hash-pinned CSP (`'unsafe-inline'` banned), `Referrer-Policy: no-referrer`, deployment `_headers` (`HSTS`, `COOP`, `CORP`, `X-Frame-Options: DENY`).
  - Zero `innerHTML` sinks anywhere in JS, prototype-pollution-safe `SaveStore` with FNV-1a integrity checksum, strict regex/bounds validation on URL seeds/replays, allowlisted `sw.js` cache, and C++20 FFI NaN/Inf guards.

# Quantum Shift v7.0 — ODYSSEY Edition

An adventure-driven 3D gravity-flipping sci-fi runner powered by a deterministic **C++20 / WebAssembly SIMD** core, **Half-Resolution Kawase Dual-Filter Bloom**, **AudioWorklet Synth DSP**, and hardened zero-overhead web security.

## What's New in v7.0 Odyssey

- **Interactive 3D Orbital Launch Bay & Cinematic Launch**:
  - Replaces the static center modal with a live orbiting hero starfighter docked on an illuminated orbital launch pad with a massive horizon planet and rotating orbital gate.
  - **Left-Aligned Floating Rail** leaves 70% of the screen open to the 3D world; clicking **PLAY NOW** triggers a smooth docking-clamp retraction and camera sweep launch sequence.
  - **Live 3D Hangar Camera**: Opening **HANGAR & SHIP** smoothly zooms the 3D camera onto your craft so chassis and ion trail changes are inspected live.
- **4 Distinct Visual Adventure Sectors + Split-Gate Route Choices**:
  - **Sector 1: Orbital Dockyard** (open sky viaduct, horizon planet, launch gantries)
  - **Sector 2: Cyber-Trench** (towering obsidian skyline walls, neon corridor)
  - **Sector 3: Solar Conduit** (blazing star, translucent plasma tube, low-gravity floaty flips)
  - **Sector 4: Shattered Void** (floating void monoliths leading into the Singularity Escape Boss)
  - **Split-Gate Route Choices**: At the end of each sector, steer **Left** for a High-Risk Warp Shortcut (`2x Score + 40% Surge + 250 pts`) or **Right** for an Aegis Repair Conduit (`+1 Shield + Invuln`).
- **Decluttered Cockpit HUD & Tactile UX**:
  - Gameplay hides lobby chrome and displays a live **Journey Progress Bar** (`Sector 1 -> 2 -> 3 -> 4 -> Boss`), Score, Pause, and the Curved Arc HUD.
  - Redesigned **Settings** with visual mini-diagrams for Swipe/Split/D-Pad, human-friendly **Graphics Preset Cards** (`Battery Saver / Balanced HD / 120Hz Pro`), and subtle UI hover/click micro-audio ticks.
- **GitHub Actions CI & Security Fixes**:
  - Fixed Playwright CI resolution (`npm install --no-save playwright`), removed `upgrade-insecure-requests` from the `<meta>` CSP for localhost smoke testing (kept in `_headers` for HTTPS), and added an inline SVG favicon for zero console errors.

# Quantum Shift v7.1 — ODYSSEY

A high-speed 3D gravity-flipping sci-fi adventure runner powered by a deterministic **C++20 / WebAssembly SIMD** core, **Half-Resolution Kawase Dual-Filter Bloom**, **AudioWorklet Synth DSP**, and zero-overhead web security.

**Play Live:** https://himanvic.github.io/Quantum-Gravity-Shift/

---

## Highlights (v7.1 Odyssey)

### Gameplay & World

- **3D Orbital Launch Bay & Cinematic Launch:** Live orbiting starfighter docked on an illuminated orbital pad with retracting clamps, a horizon planet, and a rotating orbital gate. Clicking **PLAY NOW** triggers a smooth clamp-retraction and camera-sweep launch sequence into Sector 1.
- **Live 3D Hangar Inspection:** Opening **HANGAR & SHIP** smoothly pans the 3D camera onto your craft so chassis (`OCTA`, `DELTA`, `VORTEX`) and ion trail (`MINT`, `SOLAR`, `PRISM`) changes preview live.
- **4 Distinct Adventure Sectors:**
  1. **Orbital Dockyard** — Open-sky viaduct, horizon planet, and launch gantries.
  2. **Cyber-Trench** — Towering obsidian skyline canyon walls and dense neon corridor.
  3. **Solar Conduit** — Blazing star, translucent plasma tube, and low-gravity flips.
  4. **Shattered Void** — Floating void ruin monoliths leading into the **Singularity Escape** boss.
- **Split-Gate Route Choices:** At the end of each sector, steer **Left** for a High-Risk Warp Shortcut (`2x Score + 40% Surge + 250 pts`) or **Right** for an Aegis Repair Conduit (`+1 Shield + Invuln`).
- **Interactive First-Run Tutorial:** Subway Surfers–style `0.22x` bullet-time 3-step onboarding (Lane Dodge → Gravity Flip → Orb/Surge) adapting automatically to Mobile touch modes or Desktop keyboard/gamepad, with on-screen **Skip** and **Settings → Replay Tutorial**.
- **Authored Set-Piece Gauntlets & Bosses:** Procedural rows blended with **Laser Slalom**, **Orb Helix**, and **Double-Flip Corridor** gauntlets, plus **Singularity Escape** boss escalations every 3rd Black Hole.
- **~1 KB Deterministic Replay URLs:** Compact Base64URL `[tick, actionBitmask]` challenge links (`?seed=...&mode=...&replay=...`) with zero backend required.

### Performance & Multi-Screen Optimization (320px to 5K)

- **C++20 / WASM SIMD Deep Offload:** `800` particles, `224` speed streaks, and `64` shatter debris shards run in `alignas(16)` SoA buffers with `<wasm_simd128.h>` 4-wide SIMD loops.
- **Direct `instanceMatrix` Packing:** 16-float 4×4 transform matrices and RGB instance colors are packed directly in C++20 for single `Float32Array.set()` GPU uploads.
- **Crisp Mobile & High-FPS Rendering:** Mobile **Battery** and **Balanced** presets render directly to the hardware canvas (zero FBO blur, `-3` GPU passes/frame); Desktop and mobile **120Hz Pro** use a 3-step **Half-Resolution Kawase Dual-Filter Bloom** + Chromatic Aberration pipeline.
- **Zero-Stall Cold Boot:** Lazy-loaded `js/core/fallback-core.js` (only fetched if WASM fails), deferred `PMREMGenerator` IBL on desktop, `OffscreenCanvas` Web Worker PBR texture baking, and 100% GPU-composited `scaleX()`/`translate3d()` HUD transitions.
- **Pixel-Budget DPR & Thermal Governor:** Dynamic DPR clamping (`0.9 MP`–`3.7 MP`), Hor+ FOV curve (`0.42` tall phones to `3.55` 32:9 ultrawides), and a C++20 30-second rolling thermal trend detector scaling DRS (`1.0 → 0.70`) and bloom (`0.5 → 0.25`).
- **AudioWorklet DSP:** 4-layer adaptive synthwave engine running off the main thread in `js/audio/synth-worklet.js`.

### Security Architecture (Zero Per-Frame Overhead)

- Strict SHA-256 hash-pinned Content Security Policy (`index.html`) and hardened deployment `_headers` (`HSTS`, `COOP`, `CORP`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).
- Zero `innerHTML`, `eval()`, `new Function`, or `'unsafe-inline'` across the codebase (enforced in CI).
- Prototype-pollution-safe `SaveStore` with FNV-1a integrity checksum, strict regex/byte-cap validation on URL seeds and replays, allowlisted `sw.js` cache, and C++20 FFI `NaN`/`Inf` bounds guards. See [SECURITY.md](SECURITY.md).

---

## Controls

| Action                             | Desktop                                  | Mobile (Swipe / Split / D-Pad)         | Gamepad                 |
| :--------------------------------- | :--------------------------------------- | :------------------------------------- | :---------------------- |
| **Switch Lane**                    | `←` / `→` or `A` / `D`                   | Swipe `←` / `→`, Left Zone, or D-Pad   | D-Pad / Left Stick      |
| **Flip Gravity**                   | `Space` (`W`/`↑` Ceiling, `S`/`↓` Floor) | Tap Screen, Right Zone, or Flip Button | `A` / `B` / `LB` / `RB` |
| **Quantum Surge**                  | `E` / `Shift`                            | Tap **⚡ SURGE** FAB                   | `X` / `Y` / `RT`        |
| **Pause / Menu**                   | `P` / `Esc`                              | Pause Button                           | `Start`                 |
| **Mute / Fullscreen / Clean View** | `M` / `F` / `V`                          | Top HUD Icons                          | —                       |

---

## Project Structure

```text
quantum-gravity-shift/
├── cpp/
│   ├── game_core.hpp          # Deterministic C++20 engine, SoA SIMD structs & Odyssey sectors
│   ├── game_core.cpp          # Physics, gauntlets, Split-Gate routes, thermal DRS, SIMD VFX
│   └── wasm_api.cpp           # Bounds-hardened Emscripten ES6 FFI exports
├── js/
│   ├── app.js                 # Main loop, 120Hz/144Hz interpolation, Launch Bay & tutorial
│   ├── core/
│   │   ├── constants.js       # Sectors, tiers, pixel-budget DPR curve, I18N, Platform
│   │   ├── engine-bridge.js   # ES6 WASM loader, lazy fallback loader, zero-copy views
│   │   ├── fallback-core.js   # Full JS parity core (loaded on demand)
│   │   └── save-store.js      # Hardened localStorage store + ~1 KB Base64URL replay codec
│   ├── render/
│   │   ├── scene-pipeline.js  # Crisp direct mobile / Kawase Bloom pipeline & instancing
│   │   ├── tunnel-fx.js       # GPU Tunnel Uber-Shader, Launch Bay, 4 Sectors, Split-Gates
│   │   └── texture-worker.js  # Async OffscreenCanvas PBR wet-obsidian & hazard baker
│   ├── audio/
│   │   ├── sound-engine.js    # AudioWorklet bridge + Doppler spatial SFX
│   │   └── synth-worklet.js   # Dedicated AudioWorkletProcessor 4-layer synthwave DSP
│   ├── input/controls.js      # Keyboard, touch swipe/split/D-Pad, trackpad, Gamepad rumble
│   └── ui/hud-controller.js   # 100% DOM-safe HUD, Journey Bar, Hangar, Settings & Tutorial
├── css/style.css              # Compact mobile dock, desktop-only glass, GPU-composited HUD
├── tests/
│   ├── test_core.cpp          # 16 C++20 -Werror tests + <1.5 µs/tick benchmark gate
│   └── smoke.spec.mjs         # Headless Playwright desktop & mobile zero-error smoke test
├── .github/workflows/pages.yml
├── index.html
├── manifest.webmanifest
├── sw.js
├── _headers
├── Makefile
└── SECURITY.md
```

# Quantum Shift v8.0 — APEX

A high-speed 3D gravity-flipping sci-fi adventure runner powered by a deterministic **C++20 / WebAssembly SIMD** core, **Ultra-Light Direct WebGL2 + Deferred Boot**, **AudioWorklet Synth DSP**, and zero-overhead web security. Built for dual hosting on **GitHub Pages** and **itch.io**.

**Play Live:** https://himanvic.github.io/Quantum-Gravity-Shift/

## What's New in v8.0 Apex

- **92+ Mobile Lighthouse & Pinned Mobile Dock (Option B):**
  - Deferred WebGL2 shader initialization right after first paint slashes mobile Total Blocking Time.
  - Pinned **PLAY NOW** to the top of the compact mobile bottom dock so it stays clear of phone gesture bars on 320px–430px screens.
  - Crisp direct hardware-canvas rendering on Mobile Battery/Balanced presets (zero FBO blur).
- **4 Zero-Backend Adventure & Retention Systems:**
  - **3 Rotating Daily Missions:** Deterministic UTC-date missions (`js/core/missions.js`) with automatic Orb Bank payouts and live completion callouts.
  - **Active Singularity Boss Fight:** Every 3rd Black Hole spawns glowing **Gravity Cores** (`Kind::BossCore`); smashing 3 cores shatters the Singularity early for a `+1,500` score & `+50` Orb jackpot.
  - **Live Side-by-Side Ghost Race:** Opening a `?seed=...&replay=...` link spawns a live deterministic rival ship flying your friend's exact inputs beside you with a real-time `YOU LEAD / RIVAL AHEAD` HUD badge.
  - **1-Tap Shareable Score Card:** Client-side `1200×630` `<canvas>` JPG card generator (`js/ui/score-card.js`) supporting native mobile share (WhatsApp/Discord) and desktop download.
- **97 KB WhatsApp Social Preview & Dual Hosting (`make itch`):**
  - Bundled `assets/social-preview.jpg` (`1200×630`, 97 KB) wired to Open Graph, Twitter Card, and Apple Touch Icon tags.
  - Iframe-safe Service Worker registration and `make itch` target that builds a root-`index.html` HTML5 archive ready for itch.io upload.

## Build, Test & Dual Deploy

```bash
make test     # Run 17 C++20 -Werror tests
make bench    # Enforce < 1.500 us/tick ceiling
make wasm     # Compile C++20/WASM SIMD ES6 module (requires Emscripten)
make dist     # Build GitHub Pages dist/ bundle (includes assets/)
make itch     # Build itch.io root-index HTML5 zip (dist/release/quantum-shift-v8.0-itch.zip)
make serve    # Play locally at http://localhost:8000
```
