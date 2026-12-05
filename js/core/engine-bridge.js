import { HUD_STRIDE, MAX_DEBRIS, MAX_PARTICLES, MAX_STREAKS } from "./constants.js";

const emptyHud = new Float32Array(HUD_STRIDE);
const emptyVfx = {
  pPos: new Float32Array(MAX_PARTICLES * 3),
  pCol: new Float32Array(MAX_PARTICLES * 3),
  sPos: new Float32Array(MAX_STREAKS * 3),
  dMat: new Float32Array(MAX_DEBRIS * 16),
  dCol: new Float32Array(MAX_DEBRIS * 3),
  dColDirty: false,
};
const emptyInstances = { cBlk: 0, cLas: 0, cOrb: 0, cRng: 0, cEnm: 0, cBlt: 0 };

export function createEngineBridge() {
  let wasmCore = null;
  let fallback = null;
  let pendingAspect = 16 / 9;

  async function ensureFallback() {
    if (!fallback) {
      const mod = await import("./fallback-core.js?v=9");
      fallback = new mod.JsFallbackCore();
      fallback.setViewportAspect(pendingAspect);
    }
    return fallback;
  }

  async function initWasm(timeoutMs = 1800) {
    let timer = null;
    try {
      const factoryMod = await Promise.race([
        import("../qgs_core.js?v=9"),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("WASM timeout")), timeoutMs); }),
      ]);
      const createQGS = factoryMod?.default || window.createQGS;
      if (typeof createQGS !== "function") {
        await ensureFallback();
        return false;
      }
      const mod = await Promise.race([
        createQGS({ locateFile: (path) => `./js/${path}?v=9` }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("WASM init timeout")), timeoutMs); }),
      ]);
      if (!mod || typeof mod._qgs_step !== "function" || !mod.HEAPF32 || typeof mod._qgs_pack_instances !== "function") {
        await ensureFallback();
        return false;
      }
      wasmCore = mod;
      wasmCore._qgs_set_viewport_aspect(pendingAspect);
      return true;
    } catch (_) {
      wasmCore = null;
      await ensureFallback();
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return {
    initWasm,
    async createRivalCore() {
      const mod = await import("./fallback-core.js?v=9");
      return new mod.JsFallbackCore();
    },
    isWasm: () => Boolean(wasmCore),
    isReady: () => Boolean(wasmCore || fallback),
    step: (dt) => wasmCore ? wasmCore._qgs_step(dt) : fallback ? fallback.step(dt) : 0,
    startRun: (seed, cd) => wasmCore ? wasmCore._qgs_start_run(seed, cd ? 1 : 0) : fallback?.startRun(seed, cd),
    pause: () => wasmCore ? wasmCore._qgs_pause() : fallback?.pause(),
    resume: () => wasmCore ? wasmCore._qgs_resume() : fallback?.resume(),
    enterMenu: () => wasmCore ? wasmCore._qgs_enter_menu() : fallback?.enterMenu(),
    queueFlip: () => wasmCore ? wasmCore._qgs_queue_flip() : fallback?.queueFlip(),
    queueMove: (d) => wasmCore ? wasmCore._qgs_queue_move(d) : fallback?.queueMove(d),
    queueSetSurface: (s) => wasmCore ? wasmCore._qgs_queue_set_surface(s) : fallback?.queueSetSurface(s),
    queueSurge: () => wasmCore ? wasmCore._qgs_queue_surge() : fallback?.queueSurge(),
    surface: () => wasmCore ? wasmCore._qgs_surface() : fallback ? fallback.surface : 0,
    nearMisses: () => wasmCore ? wasmCore._qgs_near_misses() : fallback ? fallback.nearMisses : 0,
    flipsCount: () => wasmCore ? wasmCore._qgs_flips_count() : fallback ? fallback.flipsCount : 0,
    ringsPassed: () => wasmCore ? wasmCore._qgs_rings_passed() : fallback ? fallback.ringsPassed : 0,
    achMask: () => wasmCore ? wasmCore._qgs_ach_mask() : fallback ? fallback.achMask : 0,
    setBestScore: (b) => wasmCore ? wasmCore._qgs_set_best_score(b) : fallback?.setBestScore(b),
    setUpgrades: (sh, sl, mg, su) => wasmCore ? wasmCore._qgs_set_upgrades(sh, sl, mg, su) : fallback?.setUpgrades(sh, sl, mg, su),
    setGameMode: (m) => wasmCore ? wasmCore._qgs_set_game_mode(m) : fallback?.setGameMode(m),
    setQualityTier: (t) => wasmCore ? wasmCore._qgs_set_quality_tier(t) : fallback?.setQualityTier(t),
    setAutoQuality: (e) => wasmCore ? wasmCore._qgs_set_auto_quality(e ? 1 : 0) : fallback?.setAutoQuality(e),
    setControlMode: (m) => wasmCore ? wasmCore._qgs_set_control_mode(m) : 0,
    setSwipeThreshold: (px) => wasmCore ? wasmCore._qgs_set_swipe_threshold(px) : 0,
    setReducedMotion: (e) => wasmCore ? wasmCore._qgs_set_reduced_motion(e ? 1 : 0) : fallback?.setReducedMotion(e),
    setViewportAspect: (a) => { pendingAspect = a; if (wasmCore) wasmCore._qgs_set_viewport_aspect(a); else fallback?.setViewportAspect(a); },
    recordFrameMs: (ms) => wasmCore ? wasmCore._qgs_record_frame_ms(ms) : fallback?.recordFrameTelemetry(ms),

    clearGhost: () => wasmCore ? wasmCore._qgs_clear_ghost() : fallback?.clearGhost(),
    loadGhost(samples) {
      if (!Array.isArray(samples) || samples.length < 2) { this.clearGhost(); return; }
      try {
        const cap = wasmCore ? wasmCore._qgs_ghost_xfer_cap() : 640;
        const count = Math.min(samples.length, cap);
        const flat = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) {
          const s = samples[i];
          flat[i * 4] = Number(s[0]) || 0; flat[i * 4 + 1] = Number(s[1]) || 0;
          flat[i * 4 + 2] = Number(s[2]) || 0; flat[i * 4 + 3] = Number(s[3]) || 0;
        }
        if (wasmCore) {
          wasmCore.HEAPF32.set(flat, wasmCore._qgs_ghost_xfer_ptr() >> 2);
          wasmCore._qgs_commit_ghost(count);
        } else if (fallback) {
          fallback.loadGhostFromPacked(flat);
        }
      } catch (_) { this.clearGhost(); }
    },

    clearReplay: () => wasmCore ? wasmCore._qgs_clear_replay() : fallback?.clearReplay(),
    loadReplay(ticks, masks, count, enablePlayback = true) {
      if (!ticks || !masks || count <= 0) { this.clearReplay(); return; }
      if (wasmCore && wasmCore.HEAPU32 && wasmCore.HEAPU8) {
        const cap = Math.min(count, wasmCore._qgs_replay_cap());
        wasmCore.HEAPU32.set(ticks.subarray(0, cap), wasmCore._qgs_replay_ticks_ptr() >> 2);
        wasmCore.HEAPU8.set(masks.subarray(0, cap), wasmCore._qgs_replay_masks_ptr());
        wasmCore._qgs_commit_replay(cap, enablePlayback ? 1 : 0);
      } else if (fallback) {
        fallback.loadReplay(ticks, masks, count, enablePlayback);
      }
    },
    exportReplay() {
      if (wasmCore && wasmCore.HEAPU32 && wasmCore.HEAPU8) {
        const count = wasmCore._qgs_export_replay();
        if (count <= 0) return { ticks: new Uint32Array(0), masks: new Uint8Array(0), count: 0 };
        const tBase = wasmCore._qgs_replay_ticks_ptr() >> 2;
        const mBase = wasmCore._qgs_replay_masks_ptr();
        return {
          ticks: wasmCore.HEAPU32.slice(tBase, tBase + count),
          masks: wasmCore.HEAPU8.slice(mBase, mBase + count),
          count,
        };
      }
      return fallback ? fallback.exportReplay() : { ticks: new Uint32Array(0), masks: new Uint8Array(0), count: 0 };
    },

    emitParticle: (x, y, z, vx, vy, vz, hex) => wasmCore ? wasmCore._qgs_emit_particle(x, y, z, vx, vy, vz, hex) : fallback?.emitParticle(x, y, z, vx, vy, vz, hex),
    burstParticles: (x, y, z, n, hex, spd) => wasmCore ? wasmCore._qgs_burst_particles(x, y, z, n, hex, spd) : fallback?.burstParticles(x, y, z, n, hex, spd),
    spawnShatter: (x, y, z, n, hex, spd = 9) => wasmCore ? wasmCore._qgs_spawn_shatter(x, y, z, n, hex, spd) : fallback?.spawnShatter(x, y, z, n, hex, spd),
    stepVfx: (dt, flow, bhPull, warpInt, pCap, sCap) => wasmCore
      ? wasmCore._qgs_step_vfx(dt, flow, bhPull ? 1 : 0, warpInt, pCap, sCap)
      : fallback?.stepVfx(dt, flow, bhPull, warpInt, pCap, sCap),

    vfxViews() {
      if (wasmCore) {
        const f = wasmCore.HEAPF32;
        const pp = wasmCore._qgs_particle_pos_ptr() >> 2;
        const pc = wasmCore._qgs_particle_col_ptr() >> 2;
        const sp = wasmCore._qgs_streak_pos_ptr() >> 2;
        const dm = wasmCore._qgs_debris_mat_ptr() >> 2;
        const dc = wasmCore._qgs_debris_col_ptr() >> 2;
        return {
          pPos: f.subarray(pp, pp + MAX_PARTICLES * 3),
          pCol: f.subarray(pc, pc + MAX_PARTICLES * 3),
          sPos: f.subarray(sp, sp + MAX_STREAKS * 3),
          dMat: f.subarray(dm, dm + MAX_DEBRIS * 16),
          dCol: f.subarray(dc, dc + MAX_DEBRIS * 3),
          dColDirty: wasmCore._qgs_debris_col_dirty() !== 0,
        };
      }
      if (!fallback) return emptyVfx;
      const dColDirty = fallback.dColDirty; fallback.dColDirty = false;
      return { pPos: fallback.pPos, pCol: fallback.pCol, sPos: fallback.sPos, dMat: fallback.dMat, dCol: fallback.dCol, dColDirty };
    },

    packInstances(bendX, bendY) {
      if (wasmCore) {
        wasmCore._qgs_pack_instances(bendX, bendY);
        const f = wasmCore.HEAPF32;
        const cBlk = wasmCore._qgs_inst_block_count(), cLas = wasmCore._qgs_inst_laser_count();
        const cOrb = wasmCore._qgs_inst_orb_count(), cRng = wasmCore._qgs_inst_ring_count();
        const cEnm = wasmCore._qgs_inst_enemy_count ? wasmCore._qgs_inst_enemy_count() : 0;
        const cBlt = wasmCore._qgs_inst_bolt_count ? wasmCore._qgs_inst_bolt_count() : 0;
        const bm = wasmCore._qgs_inst_block_mat_ptr() >> 2, bc = wasmCore._qgs_inst_block_col_ptr() >> 2;
        const lm = wasmCore._qgs_inst_laser_mat_ptr() >> 2, lc = wasmCore._qgs_inst_laser_col_ptr() >> 2;
        const om = wasmCore._qgs_inst_orb_mat_ptr() >> 2, oc = wasmCore._qgs_inst_orb_col_ptr() >> 2;
        const rm = wasmCore._qgs_inst_ring_mat_ptr() >> 2;
        const em = wasmCore._qgs_inst_enemy_mat_ptr ? (wasmCore._qgs_inst_enemy_mat_ptr() >> 2) : 0;
        const ec = wasmCore._qgs_inst_enemy_col_ptr ? (wasmCore._qgs_inst_enemy_col_ptr() >> 2) : 0;
        const tm = wasmCore._qgs_inst_bolt_mat_ptr ? (wasmCore._qgs_inst_bolt_mat_ptr() >> 2) : 0;
        const tc = wasmCore._qgs_inst_bolt_col_ptr ? (wasmCore._qgs_inst_bolt_col_ptr() >> 2) : 0;
        return {
          cBlk, cLas, cOrb, cRng, cEnm, cBlt,
          blockMat: f.subarray(bm, bm + cBlk * 16), blockCol: f.subarray(bc, bc + cBlk * 3),
          laserMat: f.subarray(lm, lm + cLas * 16), laserCol: f.subarray(lc, lc + cLas * 3),
          orbMat: f.subarray(om, om + cOrb * 16), orbCol: f.subarray(oc, oc + cOrb * 3),
          ringMat: f.subarray(rm, rm + cRng * 16),
          enemyMat: f.subarray(em, em + cEnm * 16), enemyCol: f.subarray(ec, ec + cEnm * 3),
          boltMat: f.subarray(tm, tm + cBlt * 16), boltCol: f.subarray(tc, tc + cBlt * 3),
        };
      }
      if (!fallback) return emptyInstances;
      fallback.packInstances(bendX, bendY);
      return {
        cBlk: fallback.cBlk, cLas: fallback.cLas, cOrb: fallback.cOrb, cRng: fallback.cRng,
        cEnm: fallback.cEnm || 0, cBlt: fallback.cBlt || 0,
        blockMat: fallback.blockMat.subarray(0, fallback.cBlk * 16), blockCol: fallback.blockCol.subarray(0, fallback.cBlk * 3),
        laserMat: fallback.laserMat.subarray(0, fallback.cLas * 16), laserCol: fallback.laserCol.subarray(0, fallback.cLas * 3),
        orbMat: fallback.orbMat.subarray(0, fallback.cOrb * 16), orbCol: fallback.orbCol.subarray(0, fallback.cOrb * 3),
        ringMat: fallback.ringMat.subarray(0, fallback.cRng * 16),
        enemyMat: fallback.enemyMat.subarray(0, (fallback.cEnm || 0) * 16), enemyCol: fallback.enemyCol.subarray(0, (fallback.cEnm || 0) * 3),
        boltMat: fallback.boltMat.subarray(0, (fallback.cBlt || 0) * 16), boltCol: fallback.boltCol.subarray(0, (fallback.cBlt || 0) * 3),
      };
    },

    hudFloat32() {
      if (wasmCore) {
        wasmCore._qgs_pack_hud();
        const base = wasmCore._qgs_hud_ptr() >> 2;
        return wasmCore.HEAPF32.subarray(base, base + HUD_STRIDE);
      }
      if (!fallback) return emptyHud;
      fallback.packHud();
      return fallback.hud;
    },
  };
}
