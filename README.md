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

## Build & Run

```bash
make test     # Run C++20 verification suite
make bench    # Run 10,000-tick native micro-benchmark
make wasm     # Compile C++20 engine to WASM SIMD (requires Emscripten)
make dist     # Build GitHub Pages production bundle
make serve    # Play locally at http://localhost:8000
```
