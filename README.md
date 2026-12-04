# Quantum Shift v2.0

A high-speed 3D gravity-flipping arcade runner powered by a deterministic **C++20 / WebAssembly SIMD** engine and an optimized zero-GC **Three.js WebGL** renderer with top-class cross-device adaptation.

## Major v2.0 Upgrades

- **C++20 / WASM SIMD Core**: Swap-and-pop item compaction, `-msimd128 -flto` Emscripten build, 12 entity kinds (`LaserGate`, `HyperRing`, `SurgeCell`), **Quantum Surge** overdrive, multi-charge Shield + post-hit invulnerability, 4 modes (`Endless`, `Daily`, `Hyper`, `Zen`), 6 biomes, 12 achievements, and a C++ FX event ring buffer.
- **High-Performance Web Runtime**: Zero-GC typed mesh pooling, fixed-timestep `60Hz` physics accumulator (60/90/120/144Hz parity), C++ p95 frame-time governor with Dynamic Resolution Scaling (DRS), and stale-while-revalidate PWA caching including `qgs_core.wasm`.
- **Cross-Device Adaptation**: Continuous aspect-ratio FOV curve (portrait phones to 21:9 ultrawides), `100dvh` + `env(safe-area-inset-*)` notch safety, 3 touch layouts (`Swipe + Tap`, `Split Thumb`, `On-Screen D-Pad`) + dedicated Surge button, full **Gamepad API** support, and optional live FPS/DRS telemetry overlay.

# Quantum Shift v3.0 — Wormhole & Black Hole Edition

A high-speed 3D gravity-flipping arcade runner powered by a deterministic **C++20 / WebAssembly SIMD** engine and a modern **Three.js r187** GPU-instanced renderer.

## Major v3.0 Upgrades

- **Game Over Reliability Fix**: Fixed the v2 bug where dying inside `step()` flipped `phase` to `GameOver` before `onRunEnded()` could fire, adding both event-level and state-level guards.
- **Sudden Wormhole & Black Hole Breaches**: Every 1,000 points triggers a 3-stage Anomaly Breach (Telegraph → Inside Vortex → White-Hole Ejection). Rectangular corridors morph smoothly into circular 360° curving Wormholes (Orb Helix + 2x Rush) and Black Hole Event Horizons (Accretion Disk + Gravity Survival + +500 Bonus & Full Surge).
- **Dynamic Live Lobby Showcase**: The menu autopilot rotates every 12 seconds (or on mode selection) across Classic Grid, Cylindrical Hyper-Tube, Quantum Wormhole, and Black Hole Singularity—with a Clean View toggle and mouse parallax.
- **Pro Web Runtime**: Upgraded Three.js to `r187` ES Modules, **GPU `InstancedMesh` batching** (≤ 8 draw calls), **120Hz/144Hz sub-frame interpolation**, Adaptive Multi-Layer WebAudio Synth, Ship Chassis & Trail Hangar skins, Gamepad Dual-Rumble, Screen Wake Lock, Fullscreen toggle, and Shareable Seed Challenge URLs.

## Build & Run

```bash
make test     # Compile & run C++20 verification suite (16 checks under -Werror)
make bench    # Run native C++20 micro-benchmark (10,000 simulation ticks)
make wasm     # Compile C++20 engine to WebAssembly SIMD (requires Emscripten)
make dist     # Build production distribution bundle
make serve    # Play at http://localhost:8000
```
