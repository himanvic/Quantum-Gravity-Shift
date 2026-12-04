# Quantum Shift v2.0

A high-speed 3D gravity-flipping arcade runner powered by a deterministic **C++20 / WebAssembly SIMD** engine and an optimized zero-GC **Three.js WebGL** renderer with top-class cross-device adaptation.

## Major v2.0 Upgrades

- **C++20 / WASM SIMD Core**: Swap-and-pop item compaction, `-msimd128 -flto` Emscripten build, 12 entity kinds (`LaserGate`, `HyperRing`, `SurgeCell`), **Quantum Surge** overdrive, multi-charge Shield + post-hit invulnerability, 4 modes (`Endless`, `Daily`, `Hyper`, `Zen`), 6 biomes, 12 achievements, and a C++ FX event ring buffer.
- **High-Performance Web Runtime**: Zero-GC typed mesh pooling, fixed-timestep `60Hz` physics accumulator (60/90/120/144Hz parity), C++ p95 frame-time governor with Dynamic Resolution Scaling (DRS), and stale-while-revalidate PWA caching including `qgs_core.wasm`.
- **Cross-Device Adaptation**: Continuous aspect-ratio FOV curve (portrait phones to 21:9 ultrawides), `100dvh` + `env(safe-area-inset-*)` notch safety, 3 touch layouts (`Swipe + Tap`, `Split Thumb`, `On-Screen D-Pad`) + dedicated Surge button, full **Gamepad API** support, and optional live FPS/DRS telemetry overlay.

## Build & Run

```bash
make test     # Compile & run C++20 engine verification suite (-Werror)
make wasm     # Compile C++20 engine to WebAssembly SIMD (requires Emscripten)
make dist     # Build production distribution bundle
make release  # Create release archive
make serve    # Start local development server (runs JS fallback if WASM not built)
```
