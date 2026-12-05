# Quantum Shift

A high-speed 3D gravity-flipping sci-fi combat runner powered by a deterministic **C++20 / WebAssembly SIMD** core, **Ultra-Light Direct WebGL2**, **AudioWorklet Synth DSP**, and zero-overhead web security. Built for dual hosting on **GitHub Pages** and **itch.io**.

**Play Live:** https://himanvic.github.io/Quantum-Gravity-Shift/

---

## Key Features

### Active AI Enemies & Zero-Button Combat

- **Auto-Lock Nose Cannon & 3D Target Reticle:** Aligning with an enemy on the same lane and surface snaps a pulsing 3D diamond reticle onto the target with a rising radar chirp and fires twin mint-cyan plasma bolts automatically — no extra buttons required on mobile.
- **Flip-EMP Deflect:** Flipping gravity near incoming enemy plasma bolts vaporizes them (`EMP DEFLECT +150`) and chains into your streak and Surge meter.
- **Sector-Paced Enemy Roster:**
  - **Hunter Drone (Sector 1+):** Tracks your lane with an amber-crimson telegraph, then locks and dashes straight down the corridor.
  - **Rail Turret (Sector 2+):** Anchored to floor or ceiling; charges for `0.45s` before firing high-contrast amber plasma bolts.
  - **Interceptor Wing (Sector 3+):** Weaving twin-drone threats that drop guaranteed `+3` Orbs and `+18%` Surge charge on takedown.
  - **Active Dreadnought Singularity Boss (Sector 4):** Fires telegraphed lane barrages while exposing 3 destructible **Gravity Cores** — shatter all 3 for a `+1,500` score and `+50` Orb jackpot.
- **Combat Juice & Kill-to-Surge Economy:** `24ms` micro hit-stop, 3D shatter debris, dynamic impact lighting, gamepad/mobile haptics, and `+18%` Surge charge per enemy kill or EMP deflect.

### Adventure Sectors, Progression & Social

- **3D Orbital Launch Bay & Live Hangar:** Orbiting starfighter showcase with retracting launch clamps, cinematic launch camera sweep, and live 3D inspection for 3 chassis (`OCTA`, `DELTA`, `VORTEX`) and 3 ion trails (`MINT`, `SOLAR`, `PRISM`).
- **4 Distinct Adventure Sectors:**
  1. **Orbital Dockyard** — Open-sky viaduct, horizon planet, and launch gantries.
  2. **Cyber-Trench** — Towering obsidian skyline canyon walls and neon corridor.
  3. **Solar Conduit** — Blazing star, translucent plasma tube, and low-gravity flips.
  4. **Shattered Void** — Floating void ruin monoliths leading into the Singularity Boss.
- **Split-Gate Route Choices:** At the end of each sector, steer **Left** for a Warp Shortcut (`2x Score` + `6s` Overcharged Rapid-Lock Turret) or **Right** for an Aegis Repair Conduit (`+1 Shield` + Full EMP Clear).
- **3 Rotating Daily Missions:** Deterministic UTC-date challenges (`js/core/missions.js`) with automatic Orb Bank payouts and zero backend required.
- **Live Side-by-Side Ghost Racing:** Share compact ~1 KB Base64URL replay links (`?seed=...&mode=...&replay=...`) to race a friend's deterministic ghost ship in real time with a live `YOU LEAD / RIVAL AHEAD` HUD indicator.
- **1-Tap Shareable Score Card:** Client-side `1200×630` JPG generator (`js/ui/score-card.js`) supporting native mobile Web Share (WhatsApp/Discord/X) and instant desktop download.
- **Interactive First-Run Tutorial:** Bullet-time (`0.22x`) 3-step onboarding adapting automatically to Mobile touch layouts or Desktop keyboard/gamepad, with on-screen **Skip** and **Settings → Replay Tutorial**.

### Performance, Multi-Screen & Security

- **C++20 / WASM SIMD Deep Offload:** `800` particles, `224` speed streaks, and `64` shatter debris shards run in `alignas(16)` SoA buffers with `<wasm_simd128.h>`, paired with direct 4×4 `instanceMatrix` packing (`~1.1 µs/tick`).
- **Deferred WebGL2 Boot & Crisp Mobile Rendering:** WebGL2 initialization defers until after first paint; Mobile Battery/Balanced presets render directly to the hardware canvas (zero FBO blur), while Desktop and 120Hz Pro use 3-step **Half-Resolution Kawase Dual-Filter Bloom**.
- **Small-to-5K Pixel Optimization:** Dynamic pixel-budget DPR clamping (`0.9 MP`–`3.7 MP`), Hor+ FOV curve (`0.42` tall phones to `3.55` 32:9 ultrawides), pinned mobile dock, and a C++20 30-second rolling thermal trend governor.
- **AudioWorklet Synth DSP:** 4-layer adaptive synthwave engine running off the main thread (`js/audio/synth-worklet.js`) with Doppler spatial SFX.
- **Zero-Overhead Web Security:** Strict SHA-256 hash-pinned CSP, zero `innerHTML`/`eval`/`new Function`/`unsafe-inline` (CI-enforced), prototype-pollution-safe `SaveStore` with FNV-1a checksum, iframe-safe `sw.js`, and C++20 FFI `NaN`/`Inf` bounds guards. See [SECURITY.md](SECURITY.md).

---

## Controls

| Action                         | Desktop                                  | Mobile (Swipe / Split / D-Pad)         | Gamepad                 |
| :----------------------------- | :--------------------------------------- | :------------------------------------- | :---------------------- |
| **Switch Lane**                | `←` / `→` or `A` / `D`                   | Swipe `←` / `→`, Left Zone, or D-Pad   | D-Pad / Left Stick      |
| **Flip Gravity / EMP Deflect** | `Space` (`W`/`↑` Ceiling, `S`/`↓` Floor) | Tap Screen, Right Zone, or Flip Button | `A` / `B` / `LB` / `RB` |
| **Auto-Lock Plasma Cannon**    | Automatic on lane + surface lock         | Automatic on lane + surface lock       | Automatic on lock       |
| **Quantum Surge**              | `E` / `Shift`                            | Tap **⚡ SURGE** FAB                   | `X` / `Y` / `RT`        |
| **Pause / Mute / Fullscreen**  | `P` / `M` / `F`                          | Top HUD Icons                          | `Start`                 |

---

## Project Structure

```text
quantum-gravity-shift/
├── assets/
│   └── social-preview.jpg     # 1200x630 WhatsApp/Discord/OG preview banner (<100 KB)
├── cpp/
│   ├── game_core.hpp          # Deterministic C++20 engine, AI enemies, SoA SIMD structs
│   ├── game_core.cpp          # Physics, combat, gauntlets, Split-Gates, thermal DRS
│   └── wasm_api.cpp           # Bounds-hardened Emscripten ES6 FFI exports
├── js/
│   ├── app.js                 # Deferred boot, 120Hz interpolation, Launch Bay, combat & tutorial
│   ├── core/
│   │   ├── constants.js       # Sectors, enemies, tiers, pixel-budget DPR curve, I18N
│   │   ├── engine-bridge.js   # ES6 WASM loader, lazy fallback loader, rival ghost factory
│   │   ├── fallback-core.js   # Full JS parity core (loaded on demand)
│   │   ├── missions.js        # 3 rotating deterministic UTC Daily Missions
│   │   └── save-store.js      # Hardened localStorage store + ~1 KB Base64URL replay codec
│   ├── render/
│   │   ├── scene-pipeline.js  # Direct WebGL2 / Kawase Bloom, enemies, bolts, 3D lock reticle
│   │   ├── tunnel-fx.js       # GPU Tunnel Uber-Shader, Launch Bay, 4 Sectors, Split-Gates
│   │   └── texture-worker.js  # Async OffscreenCanvas PBR wet-obsidian & hazard baker
│   ├── audio/
│   │   ├── sound-engine.js    # AudioWorklet bridge + Doppler & combat SFX
│   │   └── synth-worklet.js   # Dedicated AudioWorkletProcessor 4-layer synthwave DSP
│   ├── input/controls.js      # Keyboard, touch layouts, Gamepad rumble & itch.io iframe focus
│   └── ui/
│       ├── hud-controller.js  # 100% DOM-safe HUD, Journey Bar, Missions, Hangar & Settings
│       └── score-card.js      # 1-tap 1200x630 JPG shareable score card generator
├── css/style.css              # Pinned mobile dock, desktop-only glass, GPU-composited HUD
├── tests/
│   ├── test_core.cpp          # 18 C++20 -Werror tests + <1.5 µs/tick benchmark gate
│   └── smoke.spec.mjs         # Headless Playwright desktop & mobile zero-error smoke test
├── .github/workflows/pages.yml
├── index.html
├── manifest.webmanifest
├── sw.js
├── _headers
├── Makefile
└── SECURITY.md
```
