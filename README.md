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

## GitHub Pages Setup

In your repository **Settings → Pages → Source**, select **GitHub Actions** so the compiled C++20/WASM SIMD `dist/` bundle deploys automatically.
