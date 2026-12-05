import {
  ACCENT,
  ANOMALY,
  APHASE,
  GAUNTLET,
  H,
  HUD_STRIDE,
  ITEM_STRIDE,
  KIND,
  LANE,
  MAX_DEBRIS,
  MAX_INST,
  MAX_PARTICLES,
  MAX_STREAKS,
  PHASE,
  SPAWN_Z,
  EV,
  isHazardKind,
  isEnemyKind,
} from "./constants.js";

function writeMatrix4(dst, o, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx),
    sxr = Math.sin(rx);
  const cy = Math.cos(ry),
    syr = Math.sin(ry);
  const cz = Math.cos(rz),
    szr = Math.sin(rz);
  const ae = cx * cz,
    af = cx * szr,
    be = sxr * cz,
    bf = sxr * szr;
  dst[o] = cy * cz * sx;
  dst[o + 1] = (af + be * syr) * sx;
  dst[o + 2] = (bf - ae * syr) * sx;
  dst[o + 3] = 0;
  dst[o + 4] = -cy * szr * sy;
  dst[o + 5] = (ae - bf * syr) * sy;
  dst[o + 6] = (be + af * syr) * sy;
  dst[o + 7] = 0;
  dst[o + 8] = syr * sz;
  dst[o + 9] = -sxr * cy * sz;
  dst[o + 10] = cx * cy * sz;
  dst[o + 11] = 0;
  dst[o + 12] = tx;
  dst[o + 13] = ty;
  dst[o + 14] = tz;
  dst[o + 15] = 1;
}

function writeHexRgb(dst, o, hex, mult = 1) {
  dst[o] = (((hex >> 16) & 255) / 255) * mult;
  dst[o + 1] = (((hex >> 8) & 255) / 255) * mult;
  dst[o + 2] = ((hex & 255) / 255) * mult;
}

export class JsFallbackCore {
  constructor() {
    this.items = [];
    this.packed = new Float32Array(256 * ITEM_STRIDE);
    this.hud = new Float32Array(HUD_STRIDE);
    this.ghostSamples = [];
    this.recordedReplay = [];
    this.playbackReplay = [];
    this.playbackCursor = 0;
    this.replayPlayback = false;
    this.tickCount = 0;

    // SoA Particles, Streaks, Debris
    this.pPos = new Float32Array(MAX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_PARTICLES * 3);
    this.pCol = new Float32Array(MAX_PARTICLES * 3);
    this.pLife = new Float32Array(MAX_PARTICLES);
    this.pCursor = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) this.pPos[i * 3 + 1] = -999;

    this.sPos = new Float32Array(MAX_STREAKS * 3);
    for (let i = 0; i < MAX_STREAKS; i++) {
      this.sPos[i * 3] = (Math.random() - 0.5) * 14;
      this.sPos[i * 3 + 1] = Math.random() * H;
      this.sPos[i * 3 + 2] = -Math.random() * 110;
    }

    this.dPos = new Float32Array(MAX_DEBRIS * 3);
    this.dVel = new Float32Array(MAX_DEBRIS * 3);
    this.dRot = new Float32Array(MAX_DEBRIS * 3);
    this.dLife = new Float32Array(MAX_DEBRIS);
    this.dMat = new Float32Array(MAX_DEBRIS * 16);
    this.dCol = new Float32Array(MAX_DEBRIS * 3);
    this.dCursor = 0;
    this.dColDirty = true;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      writeMatrix4(this.dMat, i * 16, 0, -999, 0, 0, 0, 0, 0.001, 0.001, 0.001);
      this.dCol[i * 3] = this.dCol[i * 3 + 1] = this.dCol[i * 3 + 2] = 1;
    }

    this.blockMat = new Float32Array(MAX_INST * 16);
    this.blockCol = new Float32Array(MAX_INST * 3);
    this.laserMat = new Float32Array(MAX_INST * 16);
    this.laserCol = new Float32Array(MAX_INST * 3);
    this.orbMat = new Float32Array(MAX_INST * 16);
    this.orbCol = new Float32Array(MAX_INST * 3);
    this.ringMat = new Float32Array(MAX_INST * 16);
    this.enemyMat = new Float32Array(MAX_INST * 16);
    this.enemyCol = new Float32Array(MAX_INST * 3);
    this.boltMat = new Float32Array(MAX_INST * 16);
    this.boltCol = new Float32Array(MAX_INST * 3);
    this.cBlk = 0;
    this.cLas = 0;
    this.cOrb = 0;
    this.cRng = 0;
    this.cEnm = 0;
    this.cBlt = 0;

    this.phase = PHASE.MENU;
    this.mode = 0;
    this.shieldLvl = 0;
    this.slowLvl = 0;
    this.magLvl = 0;
    this.surgeLvl = 0;
    this.bestScore = 0;
    this.reducedMotion = false;
    this.aspect = 16 / 9;
    this.autoQuality = true;
    this.drs = 1.0;
    this.bloomScale = 0.5;
    this.thermalLoad = 0;
    this.tier = 2;
    this.avgMs = 16.6;
    this.goodF = 0;
    this.badF = 0;
    this.thermalBuckets = new Float32Array(30);
    this.thermalIdx = 0;
    this.thermalAcc = 0;
    this.thermalN = 0;
    this.thermalT = 0;
    this.reset(1);
  }

  rng() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  maxShield() {
    return this.shieldLvl >= 4 ? 3 : this.shieldLvl >= 2 ? 2 : 1;
  }
  baseFov() {
    const a = Math.max(0.42, Math.min(3.55, this.aspect));
    if (a < 1) return 89.5 - (a - 0.42) * 23.0;
    if (a > 2.2) return Math.max(63.0, 67.5 - (a - 2.2) * 3.4);
    return 75.5 - (a - 1) * 6.6;
  }

  reset(seed) {
    this.seed = seed >>> 0 || 1;
    this.items = [];
    this.recordedReplay = [];
    this.playbackCursor = 0;
    this.tickCount = 0;
    this.t = 0;
    this.dist = 0;
    this.px = 0;
    this.py = 0.4;
    this.spawnT = 0;
    const baseSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5;
    this.speed = baseSpd;
    this.effSpeed = baseSpd;
    this.slowT = 0;
    this.magT = 0;
    this.dashT = 0;
    this.dblT = 0;
    this.comboT = 0;
    this.surgeM = 0;
    this.surgeT = 0;
    this.invulnT = 0;
    this.zenRegen = 0;
    this.cdT = 0;
    this.hitstopT = 0;
    this.shake = 0;
    this.squash = 0;
    this.scroll = 0;
    this.roll = 0;
    this.rollV = 0;
    this.bank = 0;
    this.fov = this.baseFov();
    this.biome = 0;
    this.biomeBlend = 0;
    this.lastMile = 0;
    this.sector = 0;
    this.sectorsCleared = 0;
    this.sectorDist = 0;
    this.sectorProg = 0;
    this.splitActive = false;
    this.splitSpawned = false;
    this.splitZ = -120;
    this.aType = ANOMALY.NONE;
    this.aPhase = APHASE.NONE;
    this.gauntlet = GAUNTLET.NONE;
    this.bossActive = false;
    this.bhCount = 0;
    this.aTimer = 0;
    this.aDur = 9.5;
    this.nextAnomScore = 500;
    this.anomIdx = 0;
    this.roundness = 0;
    this.bendX = 0;
    this.bendY = 0;
    this.twist = 0;
    this.portalGateZ = -120;
    this.portalGateOpen = 0;
    this.warpInt = 0;
    this.patRem = 0;
    this.patType = 0;
    this.patStep = 0;
    this.bufAct = 0;
    this.bufT = 0;
    this.orbs = 0;
    this.bonus = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.nearMisses = 0;
    this.shieldSaves = 0;
    this.flipsCount = 0;
    this.ringsPassed = 0;
    this.surgeCount = 0;
    this.whCleared = 0;
    this.bhCleared = 0;
    this.bossCoresHit = 0;
    this.enemiesDestroyed = 0;
    this.empDeflects = 0;
    this.lockTargetId = 0;
    this.lockProgress = 0;
    this.lockTargetX = 0;
    this.lockTargetY = 0;
    this.lockTargetZ = -120;
    this.fireCooldown = 0;
    this.overchargeTimer = 0;
    this.bossFireTimer = 0;
    this.pendingEmpPulse = false;
    this.nextId = 1;
    this.lane = 1;
    this.surface = 0;
    this.safeL = 1;
    this.safeS = 0;
    this.alive = true;
    this.achMask = 0;
    this.surgeReady = false;
    this.shields = this.mode === 3 || this.shieldLvl >= 1 ? 1 : 0;
    this.gCursor = 0;
    this.gx = 0;
    this.gy = 0.4;
    this.gRoll = 0;
    this.gActive = this.ghostSamples.length > 0;
    this.spawnRow(-48);
    this.packHud();
  }

  startRun(seed, withCd) {
    this.reset(seed);
    this.phase = withCd ? PHASE.COUNTDOWN : PHASE.PLAYING;
    this.cdT = withCd ? 1.35 : 0;
    this.packHud();
  }
  pause() {
    if (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN) {
      this.phase = PHASE.PAUSED;
      this.packHud();
    }
  }
  resume() {
    if (this.phase === PHASE.PAUSED) {
      this.phase = PHASE.PLAYING;
      this.packHud();
    }
  }
  enterMenu() {
    this.phase = PHASE.MENU;
    this.aType = ANOMALY.NONE;
    this.aPhase = APHASE.NONE;
    this.bossActive = false;
    this.roundness = 0;
    this.bendX = 0;
    this.bendY = 0;
    this.portalGateOpen = 0;
    this.warpInt = 0;
    this.packHud();
  }
  score() {
    let m = this.dblT > 0 ? 2 : 1;
    if (this.surgeT > 0) m *= 1.5;
    if (this.mode === 2) m *= 1.5;
    if (this.aPhase === APHASE.ACTIVE && this.aType === ANOMALY.WORMHOLE)
      m *= 2;
    if (this.bossActive) m *= 1.75;
    return Math.floor(this.dist * 0.5 * m) + this.bonus;
  }

  setBestScore(b) {
    this.bestScore = Math.max(0, b | 0);
  }
  setUpgrades(sh, sl, mg, su) {
    this.shieldLvl = sh | 0;
    this.slowLvl = sl | 0;
    this.magLvl = mg | 0;
    this.surgeLvl = su | 0;
  }
  setGameMode(m) {
    this.mode = Math.max(0, Math.min(3, m | 0));
  }
  setQualityTier(t) {
    this.tier = Math.max(0, Math.min(3, t | 0));
  }
  setAutoQuality(e) {
    this.autoQuality = Boolean(e);
    if (!this.autoQuality) {
      this.drs = 1;
      this.bloomScale = 0.5;
      this.thermalLoad = 0;
    }
  }
  setReducedMotion(e) {
    this.reducedMotion = Boolean(e);
    if (e) {
      this.shake = 0;
      this.bank = 0;
      this.roll = this.surface ? Math.PI : 0;
      this.bendX = 0;
      this.bendY = 0;
    }
  }
  setViewportAspect(a) {
    if (Number.isFinite(a) && a > 0.2 && a < 5) this.aspect = a;
  }

  recordFrameTelemetry(ms) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 250) return;
    this.avgMs += (ms - this.avgMs) * 0.08;
    this.thermalAcc += ms;
    this.thermalN++;
    this.thermalT += ms * 0.001;
    if (this.thermalT >= 1.0 && this.thermalN > 0) {
      this.thermalBuckets[this.thermalIdx] = this.thermalAcc / this.thermalN;
      this.thermalIdx = (this.thermalIdx + 1) % 30;
      this.thermalAcc = 0;
      this.thermalN = 0;
      this.thermalT = 0;
      let eSum = 0,
        rSum = 0,
        eN = 0,
        rN = 0;
      for (let i = 0; i < 10; i++) {
        const e = this.thermalBuckets[(this.thermalIdx + i) % 30];
        const r = this.thermalBuckets[(this.thermalIdx + 20 + i) % 30];
        if (e > 0.1) {
          eSum += e;
          eN++;
        }
        if (r > 0.1) {
          rSum += r;
          rN++;
        }
      }
      if (eN >= 5 && rN >= 5) {
        const drift = rSum / rN - eSum / eN;
        this.thermalLoad = Math.max(0, Math.min(1, drift / 6));
        if (this.autoQuality && drift > 2.2 && rSum / rN > 15.5) {
          this.bloomScale = Math.max(0.25, this.bloomScale - 0.08);
          this.drs = Math.max(0.7, this.drs - 0.05);
        }
      }
    }
    if (!this.autoQuality) return;
    if (this.avgMs > 19.5) {
      this.badF++;
      this.goodF = 0;
      if (this.badF >= 24) {
        this.badF = 0;
        if (this.bloomScale > 0.3)
          this.bloomScale = Math.max(0.25, this.bloomScale - 0.125);
        if (this.drs > 0.72) this.drs = Math.max(0.7, this.drs - 0.08);
        else if (this.tier > 0) {
          this.tier--;
          this.drs = 0.9;
        }
        this.avgMs = 16.6;
      }
    } else if (this.avgMs < 12.2 && this.thermalLoad < 0.25) {
      this.goodF++;
      this.badF = 0;
      if (this.goodF >= 90) {
        this.goodF = 0;
        if (this.drs < 0.99) this.drs = Math.min(1, this.drs + 0.05);
        else if (this.bloomScale < 0.49)
          this.bloomScale = Math.min(0.5, this.bloomScale + 0.08);
        else if (this.tier < 2) this.tier++;
        this.avgMs = 15.5;
      }
    } else {
      this.badF = Math.max(0, this.badF - 1);
      this.goodF = Math.max(0, this.goodF - 1);
    }
  }

  clearGhost() {
    this.ghostSamples = [];
    this.gActive = false;
  }
  loadGhostFromPacked(arr) {
    this.ghostSamples = [];
    for (let i = 0; i + 3 < arr.length; i += 4)
      this.ghostSamples.push({
        t: arr[i],
        x: arr[i + 1],
        y: arr[i + 2],
        roll: arr[i + 3],
      });
    this.gCursor = 0;
    this.gActive = this.ghostSamples.length > 0;
  }

  clearReplay() {
    this.playbackReplay = [];
    this.playbackCursor = 0;
    this.replayPlayback = false;
  }
  loadReplay(ticks, masks, count, enablePlayback) {
    this.playbackReplay = [];
    this.playbackCursor = 0;
    const cap = Math.min(count, 512);
    for (let i = 0; i < cap; i++)
      this.playbackReplay.push({ tick: ticks[i] >>> 0, mask: masks[i] & 0x3f });
    this.replayPlayback =
      Boolean(enablePlayback) && this.playbackReplay.length > 0;
  }
  exportReplay() {
    const n = this.recordedReplay.length;
    const ticks = new Uint32Array(n),
      masks = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      ticks[i] = this.recordedReplay[i].tick;
      masks[i] = this.recordedReplay[i].mask;
    }
    return { ticks, masks, count: n };
  }

  recordBit(bit) {
    if (this.replayPlayback || this.phase !== PHASE.PLAYING) return;
    const last = this.recordedReplay[this.recordedReplay.length - 1];
    if (last && last.tick === this.tickCount) last.mask |= bit;
    else if (this.recordedReplay.length < 512)
      this.recordedReplay.push({ tick: this.tickCount, mask: bit });
  }

  consumeReplay() {
    if (!this.replayPlayback) return;
    while (
      this.playbackCursor < this.playbackReplay.length &&
      this.playbackReplay[this.playbackCursor].tick <= this.tickCount
    ) {
      if (this.playbackReplay[this.playbackCursor].tick === this.tickCount) {
        const m = this.playbackReplay[this.playbackCursor].mask;
        if (m & 1) this.flip();
        if (m & 2) this.move(-1);
        if (m & 4) this.move(1);
        if (m & 8) this.setSurface(0);
        if (m & 16) this.setSurface(1);
        if (m & 32) this.activateSurge();
      }
      this.playbackCursor++;
    }
  }

  emitParticle(x, y, z, vx, vy, vz, hex) {
    const i = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    const k = i * 3;
    this.pPos[k] = x;
    this.pPos[k + 1] = y;
    this.pPos[k + 2] = z;
    this.pVel[k] = vx;
    this.pVel[k + 1] = vy;
    this.pVel[k + 2] = vz;
    writeHexRgb(this.pCol, k, hex, 1);
    this.pLife[i] = 1;
  }
  burstParticles(x, y, z, count, hex, speed) {
    const n = Math.min(128, count | 0);
    for (let i = 0; i < n; i++) {
      this.emitParticle(
        x,
        y,
        z,
        (Math.random() - 0.5) * speed,
        (Math.random() - 0.5) * speed,
        (Math.random() - 0.5) * speed,
        hex,
      );
    }
  }
  spawnShatter(x, y, z, count, hex, speed = 9) {
    const n = Math.min(MAX_DEBRIS, count | 0);
    for (let i = 0; i < n; i++) {
      const idx = this.dCursor;
      this.dCursor = (this.dCursor + 1) % MAX_DEBRIS;
      const k = idx * 3;
      this.dPos[k] = x + (Math.random() - 0.5) * 0.6;
      this.dPos[k + 1] = y + (Math.random() - 0.5) * 0.6;
      this.dPos[k + 2] = z + (Math.random() - 0.5) * 0.4;
      this.dVel[k] = (Math.random() - 0.5) * speed * 1.4;
      this.dVel[k + 1] = (Math.random() - 0.35) * speed * 1.2;
      this.dVel[k + 2] = (Math.random() - 0.2) * speed;
      this.dRot[k] = Math.random() * 6;
      this.dRot[k + 1] = Math.random() * 6;
      this.dRot[k + 2] = Math.random() * 6;
      this.dLife[idx] = 1;
      writeHexRgb(this.dCol, k, hex, 1);
    }
    this.dColDirty = true;
  }

  stepVfx(dt, flow, bhPull, warpInt, pCap, sCap) {
    const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0;
    const fade = Math.max(0, 1 - safeDt * 1.6);
    const bhDec = 1 - safeDt * 0.25,
      bhY = safeDt * 0.25;
    for (let i = 0; i < Math.min(pCap, MAX_PARTICLES); i++) {
      if (this.pLife[i] <= 0) continue;
      const k = i * 3;
      this.pPos[k] += this.pVel[k] * safeDt;
      this.pPos[k + 1] += this.pVel[k + 1] * safeDt;
      this.pPos[k + 2] += (this.pVel[k + 2] + flow) * safeDt;
      if (bhPull) {
        this.pPos[k] *= bhDec;
        this.pPos[k + 1] += (2 - this.pPos[k + 1]) * bhY;
      }
      this.pLife[i] -= safeDt * 1.4;
      this.pCol[k] *= fade;
      this.pCol[k + 1] *= fade;
      this.pCol[k + 2] *= fade;
      if (this.pLife[i] <= 0) {
        this.pLife[i] = 0;
        this.pPos[k + 1] = -999;
      }
    }
    const sDz = flow * (1 + warpInt * 0.75) * (bhPull ? 1.25 : 1) * safeDt;
    for (let i = 0; i < Math.min(sCap, MAX_STREAKS); i++) {
      const k = i * 3;
      this.sPos[k + 2] += sDz;
      if (bhPull) {
        this.sPos[k] *= bhDec;
        this.sPos[k + 1] += (2 - this.sPos[k + 1]) * bhY;
      }
      if (this.sPos[k + 2] > 8) {
        this.sPos[k] = (Math.random() - 0.5) * 14;
        this.sPos[k + 1] = Math.random() * H;
        this.sPos[k + 2] = -108;
      }
    }
    for (let i = 0; i < MAX_DEBRIS; i++) {
      if (this.dLife[i] <= 0) continue;
      const k = i * 3;
      this.dLife[i] -= safeDt * 1.15;
      this.dPos[k] += this.dVel[k] * safeDt;
      this.dPos[k + 1] += this.dVel[k + 1] * safeDt;
      this.dPos[k + 2] += (this.dVel[k + 2] + flow * 0.45) * safeDt;
      this.dVel[k + 1] -= 9.5 * safeDt;
      this.dRot[k] += safeDt * 7;
      this.dRot[k + 1] += safeDt * 5;
      if (this.dLife[i] <= 0) {
        this.dLife[i] = 0;
        writeMatrix4(this.dMat, i * 16, 0, -999, 0, 0, 0, 0.001, 0.001, 0.001);
      } else {
        const sc = 0.4 + this.dLife[i] * 0.9;
        writeMatrix4(
          this.dMat,
          i * 16,
          this.dPos[k],
          this.dPos[k + 1],
          this.dPos[k + 2],
          this.dRot[k],
          this.dRot[k + 1],
          this.dRot[k + 2],
          sc,
          sc,
          sc,
        );
      }
    }
  }

  packInstances(bendX, bendY) {
    let cBlk = 0,
      cLas = 0,
      cOrb = 0,
      cRng = 0,
      cEnm = 0,
      cBlt = 0;
    for (const it of this.items) {
      const depth = Math.max(0, -it.z) / 96,
        d2 = depth * depth;
      const tx = it.x + bendX * d2 * 18,
        ty = it.y + bendY * d2 * 12,
        tz = it.z,
        sc = it.scale || 1;
      if (
        it.kind === KIND.BLOCK ||
        it.kind === KIND.SWEEPER ||
        it.kind === KIND.PHASE_GATE
      ) {
        if (cBlk >= MAX_INST) continue;
        writeMatrix4(
          this.blockMat,
          cBlk * 16,
          tx,
          ty,
          tz,
          0,
          it.rotY,
          0,
          sc,
          sc,
          sc,
        );
        const hex =
          it.kind === KIND.PHASE_GATE
            ? it.active
              ? ACCENT.phaseActiveFill
              : ACCENT.phaseIdleFill
            : it.kind === KIND.SWEEPER
              ? 0xbe185d
              : ACCENT.hazardFill;
        writeHexRgb(this.blockCol, cBlk * 3, hex, 1);
        cBlk++;
      } else if (it.kind === KIND.LASER_GATE) {
        if (cLas >= MAX_INST) continue;
        writeMatrix4(
          this.laserMat,
          cLas * 16,
          tx,
          ty,
          tz,
          0,
          it.rotY,
          0,
          sc,
          sc,
          sc,
        );
        writeHexRgb(
          this.laserCol,
          cLas * 3,
          ACCENT.laserFill,
          0.45 + it.aux * 0.8,
        );
        cLas++;
      } else if (isEnemyKind(it.kind)) {
        if (cEnm >= MAX_INST) continue;
        const es = sc * (it.kind === KIND.RAIL_TURRET ? 1.15 : 1.05);
        writeMatrix4(
          this.enemyMat,
          cEnm * 16,
          tx,
          ty,
          tz,
          0,
          it.rotY,
          it.surface ? Math.PI : 0,
          es,
          es,
          es,
        );
        const eHex =
          it.kind === KIND.HUNTER_DRONE
            ? 0xff5e3a
            : it.kind === KIND.RAIL_TURRET
              ? 0xf59e0b
              : 0xf43f5e;
        writeHexRgb(
          this.enemyCol,
          cEnm * 3,
          eHex,
          0.85 + Math.min(1, it.aux) * 0.45,
        );
        cEnm++;
      } else if (it.kind === KIND.PLAYER_BOLT || it.kind === KIND.ENEMY_BOLT) {
        if (cBlt >= MAX_INST) continue;
        writeMatrix4(
          this.boltMat,
          cBlt * 16,
          tx,
          ty,
          tz,
          0,
          0,
          0,
          1,
          1,
          it.kind === KIND.PLAYER_BOLT ? 1.6 : 1.2,
        );
        writeHexRgb(
          this.boltCol,
          cBlt * 3,
          it.kind === KIND.PLAYER_BOLT ? 0x00f5d4 : 0xff5e3a,
          1.35,
        );
        cBlt++;
      } else if (it.kind === KIND.HYPER_RING) {
        if (cRng >= MAX_INST) continue;
        writeMatrix4(
          this.ringMat,
          cRng * 16,
          tx,
          ty,
          tz,
          0,
          it.rotY,
          it.aux,
          sc,
          sc,
          sc,
        );
        cRng++;
      } else {
        if (cOrb >= MAX_INST) continue;
        const osc =
          sc *
          (it.kind === KIND.BOSS_CORE
            ? 1.65
            : it.kind === KIND.ORB
              ? 1.0
              : 1.25);
        writeMatrix4(
          this.orbMat,
          cOrb * 16,
          tx,
          ty,
          tz,
          0,
          it.rotY,
          0,
          osc,
          osc,
          osc,
        );
        const cmap = {
          [KIND.ORB]: ACCENT.orb,
          [KIND.SHIELD]: ACCENT.shield,
          [KIND.SLOWMO]: ACCENT.slowmo,
          [KIND.MAGNET]: ACCENT.magnet,
          [KIND.PHASE_DASH]: ACCENT.dash,
          [KIND.DOUBLE_SCORE]: ACCENT.dbl,
          [KIND.SURGE_CELL]: ACCENT.surgeCell,
          [KIND.BOSS_CORE]: 0xff3d7f,
        };
        writeHexRgb(this.orbCol, cOrb * 3, cmap[it.kind] || ACCENT.orb, 1);
        cOrb++;
      }
    }
    this.cBlk = cBlk;
    this.cLas = cLas;
    this.cOrb = cOrb;
    this.cRng = cRng;
    this.cEnm = cEnm;
    this.cBlt = cBlt;
  }

  queueFlip() {
    if (
      this.alive &&
      (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN)
    ) {
      if (this.phase === PHASE.PLAYING && this.bufT <= 0 && this.flip()) return;
      this.bufAct = 1;
      this.bufT = 0.15;
    }
  }
  queueMove(d) {
    if (
      this.alive &&
      (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN)
    ) {
      if (this.phase === PHASE.PLAYING && this.bufT <= 0 && this.move(d))
        return;
      this.bufAct = d < 0 ? 2 : 3;
      this.bufT = 0.15;
    }
  }
  queueSetSurface(s) {
    if (
      this.alive &&
      (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN)
    ) {
      const t = s ? 1 : 0;
      if (this.phase === PHASE.PLAYING && this.bufT <= 0 && this.setSurface(t))
        return;
      this.bufAct = t ? 5 : 4;
      this.bufT = 0.15;
    }
  }
  queueSurge() {
    if (this.alive && this.phase === PHASE.PLAYING) {
      if (this.activateSurge()) return;
      this.bufAct = 6;
      this.bufT = 0.15;
    }
  }

  flip() {
    if (!this.alive || this.phase !== PHASE.PLAYING) return false;
    this.surface = 1 - this.surface;
    this.flipsCount++;
    this.squash = this.reducedMotion ? 0 : 1;
    this.recordBit(1);
    return true;
  }
  setSurface(s) {
    const t = s ? 1 : 0;
    if (t === this.surface || !this.alive || this.phase !== PHASE.PLAYING)
      return false;
    this.surface = t;
    this.flipsCount++;
    this.squash = this.reducedMotion ? 0 : 1;
    this.recordBit(t ? 16 : 8);
    return true;
  }
  move(d) {
    if (!this.alive || this.phase !== PHASE.PLAYING) return false;
    const n = Math.max(0, Math.min(2, this.lane + d));
    if (n === this.lane) return false;
    this.lane = n;
    this.squash = this.reducedMotion ? 0 : 0.55;
    this.recordBit(d < 0 ? 2 : 4);
    return true;
  }
  activateSurge() {
    if (
      !this.alive ||
      this.phase !== PHASE.PLAYING ||
      this.surgeT > 0 ||
      this.surgeM < 1
    )
      return false;
    this.surgeM = 0;
    this.surgeReady = false;
    this.surgeT = 4 + this.surgeLvl * 0.6;
    this.surgeCount++;
    this.bonus += 200;
    this.shake = this.reducedMotion ? 0 : 0.75;
    this.recordBit(32);
    return true;
  }
  addSurge(amt) {
    if (this.surgeT > 0) return 0;
    this.surgeM = Math.min(1, this.surgeM + amt * (1 + this.surgeLvl * 0.12));
    if (this.surgeM >= 1 && !this.surgeReady) {
      this.surgeReady = true;
      return EV.SURGE_READY;
    }
    return 0;
  }

  spawnRow(z) {
    const inWH =
      this.aPhase === APHASE.ACTIVE && this.aType === ANOMALY.WORMHOLE;
    const inBH =
      this.aPhase === APHASE.ACTIVE && this.aType === ANOMALY.BLACKHOLE;
    if (
      this.patRem <= 0 &&
      !inWH &&
      !this.bossActive &&
      this.t > 6 &&
      this.rng() < 0.28
    ) {
      this.patType = 1 + Math.floor(this.rng() * 3);
      this.gauntlet = this.patType;
      this.patRem = 5;
      this.patStep = 0;
    }
    if (this.bossActive) {
      this.safeL = 1;
      if (this.patStep % 2 === 0) this.safeS = 1 - this.safeS;
      this.patStep++;
      this.gauntlet = GAUNTLET.NONE;
    } else if (inWH) {
      const prevL = this.safeL;
      this.safeL = Math.max(
        0,
        Math.min(2, this.safeL + (this.patStep % 2 === 0 ? 1 : -1)),
      );
      if (this.safeL === prevL) this.safeS = 1 - this.safeS;
      this.patStep++;
      this.gauntlet = GAUNTLET.NONE;
    } else if (this.patRem > 0) {
      if (this.gauntlet === GAUNTLET.LASER_SLALOM) {
        this.safeL = Math.max(
          0,
          Math.min(2, this.safeL + (this.patStep % 2 === 0 ? 1 : -1)),
        );
      } else if (this.gauntlet === GAUNTLET.ORB_HELIX) {
        if (this.patStep % 2 === 0)
          this.safeL = Math.max(
            0,
            Math.min(2, this.safeL + (this.patStep % 4 === 0 ? 1 : -1)),
          );
        else this.safeS = 1 - this.safeS;
      } else {
        this.safeS = 1 - this.safeS;
      }
      this.patRem--;
      this.patStep++;
      if (this.patRem === 0) this.gauntlet = GAUNTLET.NONE;
    } else {
      const opts = [
        [this.safeL, 1 - this.safeS],
        [this.safeL, this.safeS],
      ];
      if (this.safeL > 0) opts.push([this.safeL - 1, this.safeS]);
      if (this.safeL < 2) opts.push([this.safeL + 1, this.safeS]);
      [this.safeL, this.safeS] = opts[Math.floor(this.rng() * opts.length)];
    }

    const cells = [];
    for (let l = 0; l < 3; l++)
      for (let s = 0; s < 2; s++)
        if (l !== this.safeL || s !== this.safeS) cells.push([l, s]);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    let blocks = Math.min(this.mode === 3 ? 3 : 4, 2 + Math.floor(this.t / 15));
    if (this.bossActive) blocks = 4;
    else if (inWH) blocks = 1;
    else if (inBH) blocks = 4;

    for (let i = 0; i < blocks; i++) {
      const [l, s] = cells[i],
        bx = (l - 1) * LANE,
        r = this.rng();
      let k = KIND.BLOCK;
      if (this.gauntlet === GAUNTLET.LASER_SLALOM && i < 2) k = KIND.LASER_GATE;
      else if (this.bossActive && l !== 1) k = KIND.LASER_GATE;
      else if (this.t > 12 && i === 0 && r < 0.24) k = KIND.SWEEPER;
      else if (this.t > 8 && i === blocks - 1 && r < 0.28) k = KIND.PHASE_GATE;
      else if (this.t > 15 && i === 1 && r < 0.22) k = KIND.LASER_GATE;
      if (this.t > 4 && !inWH && !this.bossActive && i === 0) {
        if (this.sector === 0 && r > 0.45) k = KIND.HUNTER_DRONE;
        else if (this.sector === 1 && r > 0.4)
          k = r > 0.7 ? KIND.RAIL_TURRET : KIND.HUNTER_DRONE;
        else if (this.sector >= 2 && r > 0.35)
          k =
            r > 0.7
              ? KIND.INTERCEPTOR
              : r > 0.52
                ? KIND.RAIL_TURRET
                : KIND.HUNTER_DRONE;
      }
      this.items.push({
        id: this.nextId++,
        kind: k,
        x: bx,
        baseX: bx,
        y: s ? H - 0.8 : 0.8,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: this.rng() * Math.PI * 2,
        aux: 0,
        surface: s,
        active: true,
        dead: false,
        grazed: false,
      });
    }
    const roll = this.rng(),
      py = this.safeS ? H - 0.7 : 0.7,
      px = (this.safeL - 1) * LANE;
    if (this.bossActive && this.patStep % 2 === 1 && this.bossCoresHit < 3) {
      this.items.push({
        id: this.nextId++,
        kind: KIND.BOSS_CORE,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    } else if (this.gauntlet === GAUNTLET.ORB_HELIX) {
      this.items.push({
        id: this.nextId++,
        kind: KIND.ORB,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    } else if (inWH) {
      this.items.push({
        id: this.nextId++,
        kind: roll < 0.42 ? KIND.HYPER_RING : KIND.ORB,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    } else if (roll < 0.44) {
      this.items.push({
        id: this.nextId++,
        kind: KIND.ORB,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    } else if (roll < 0.56 && this.t > 5) {
      this.items.push({
        id: this.nextId++,
        kind: KIND.HYPER_RING,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    } else if (roll < 0.74 && this.t > 2.5) {
      const pk = [
        KIND.SHIELD,
        KIND.SLOWMO,
        KIND.MAGNET,
        KIND.PHASE_DASH,
        KIND.DOUBLE_SCORE,
        KIND.SURGE_CELL,
      ][Math.floor(this.rng() * 6)];
      this.items.push({
        id: this.nextId++,
        kind: pk,
        x: px,
        baseX: px,
        y: py,
        z,
        rotY: 0,
        scale: 0.1,
        age: 0,
        phase: 0,
        aux: 0,
        surface: this.safeS,
        active: true,
        dead: false,
        grazed: false,
      });
    }
  }

  updateAnomaly(dt) {
    let ev = 0;
    if (this.phase !== PHASE.PLAYING) {
      this.roundness += (0 - this.roundness) * Math.min(1, dt * 6);
      this.bendX += (0 - this.bendX) * Math.min(1, dt * 6);
      this.bendY += (0 - this.bendY) * Math.min(1, dt * 6);
      this.portalGateOpen = Math.max(0, this.portalGateOpen - dt * 4);
      this.warpInt = Math.max(0, this.warpInt - dt * 4);
      return 0;
    }
    if (this.aPhase === APHASE.NONE && this.score() >= this.nextAnomScore) {
      this.nextAnomScore += 750;
      this.aType =
        this.anomIdx++ % 2 === 0 ? ANOMALY.WORMHOLE : ANOMALY.BLACKHOLE;
      this.aPhase = APHASE.TELEGRAPH;
      this.aTimer = 0.85;
      if (this.aType === ANOMALY.BLACKHOLE) {
        this.bhCount++;
        this.bossActive = this.bhCount % 3 === 0;
        this.bossCoresHit = 0;
        this.aDur = this.bossActive ? 12.0 : 10.0;
        if (this.bossActive) ev |= EV.BOSS_START;
      } else {
        this.bossActive = false;
        this.aDur = 9.2;
      }
      this.portalGateZ = -86;
      this.portalGateOpen = 0.05;
      ev |= EV.ANOMALY_TELEGRAPH;
    }
    if (this.aPhase === APHASE.TELEGRAPH) {
      this.aTimer -= dt;
      const u = Math.max(0, Math.min(1, 1 - this.aTimer / 0.85)),
        su = u * u * (3 - 2 * u);
      this.portalGateOpen = Math.min(1, su * 1.35);
      this.portalGateZ = -86 + su * 90;
      this.roundness += (0.45 * su - this.roundness) * Math.min(1, dt * 8);
      this.warpInt += (0.55 * su - this.warpInt) * Math.min(1, dt * 8);
      if (this.aTimer <= 0) {
        this.aPhase = APHASE.ACTIVE;
        this.aTimer = this.aDur;
        this.portalGateOpen = 0;
        this.portalGateZ = -120;
        this.invulnT = Math.max(this.invulnT, 0.9);
        this.shake = this.reducedMotion ? 0 : 0.85;
        ev |= EV.ANOMALY_ENTER;
      }
    } else if (this.aPhase === APHASE.ACTIVE) {
      this.aTimer -= dt;
      this.roundness += (1 - this.roundness) * Math.min(1, dt * 8.5);
      this.warpInt += (1 - this.warpInt) * Math.min(1, dt * 6.5);
      if (this.aTimer <= 0.95) {
        const eu = Math.max(0, Math.min(1, 1 - this.aTimer / 0.95)),
          seu = eu * eu * (3 - 2 * eu);
        this.portalGateOpen = Math.min(1, seu * 1.4);
        this.portalGateZ = -86 + seu * 90;
      } else {
        this.portalGateOpen = 0;
        this.portalGateZ = -120;
      }
      if (!this.reducedMotion) {
        if (this.aType === ANOMALY.WORMHOLE) {
          this.bendX +=
            (Math.sin(this.t * 1.05) * 0.78 - this.bendX) *
            Math.min(1, dt * 4.5);
          this.bendY +=
            (Math.cos(this.t * 0.78) * 0.46 - this.bendY) *
            Math.min(1, dt * 4.5);
          this.twist = (this.twist + 1.65 * dt) % (Math.PI * 2);
        } else {
          const mult = this.bossActive ? 1.4 : 1.0;
          this.bendX +=
            (Math.sin(this.t * 0.6) * 0.28 * mult - this.bendX) *
            Math.min(1, dt * 3.5);
          this.bendY +=
            (Math.cos(this.t * 0.5) * 0.22 * mult - this.bendY) *
            Math.min(1, dt * 3.5);
          this.twist = (this.twist - 1.15 * mult * dt) % (Math.PI * 2);
        }
      }
      if (this.aTimer <= 0) {
        this.aPhase = APHASE.EJECT;
        this.aTimer = 0.45;
        this.portalGateOpen = 0;
        this.portalGateZ = -120;
        this.invulnT = Math.max(this.invulnT, 0.9);
        this.shake = this.reducedMotion ? 0 : 0.7;
        if (this.aType === ANOMALY.BLACKHOLE) {
          this.bhCleared++;
          this.bonus += this.bossActive ? 1000 : 500;
          ev |= this.addSurge(1);
        } else {
          this.whCleared++;
          this.bonus += 250;
        }
        this.bossActive = false;
        ev |= EV.ANOMALY_COMPLETE;
      }
    } else if (this.aPhase === APHASE.EJECT) {
      this.aTimer -= dt;
      this.roundness += (0 - this.roundness) * Math.min(1, dt * 9.5);
      this.bendX += (0 - this.bendX) * Math.min(1, dt * 9.5);
      this.bendY += (0 - this.bendY) * Math.min(1, dt * 9.5);
      this.warpInt += (0 - this.warpInt) * Math.min(1, dt * 7.5);
      if (this.aTimer <= 0) {
        this.aPhase = APHASE.NONE;
        this.aType = ANOMALY.NONE;
        this.roundness = 0;
        this.bendX = 0;
        this.bendY = 0;
        this.warpInt = 0;
      }
    } else {
      this.roundness += (0 - this.roundness) * Math.min(1, dt * 6);
      this.bendX += (0 - this.bendX) * Math.min(1, dt * 6);
      this.bendY += (0 - this.bendY) * Math.min(1, dt * 6);
      this.warpInt += (0 - this.warpInt) * Math.min(1, dt * 5);
      this.portalGateOpen = 0;
    }
    return ev;
  }

  updateCam(dt, flow) {
    const tr = this.surface ? Math.PI : 0;
    if (this.reducedMotion) {
      this.roll = tr;
      this.rollV = 0;
      this.bank = 0;
      this.shake = 0;
    } else {
      this.rollV += (135 * (tr - this.roll) - 23 * this.rollV) * dt;
      this.roll += this.rollV * dt;
      this.bank += (-this.px * 0.034 - this.bank) * Math.min(1, dt * 11);
      this.shake = Math.max(0, this.shake - dt * 2.2);
    }
    const af = this.warpInt * (this.aType === ANOMALY.WORMHOLE ? 15 : 10);
    const tf =
      this.baseFov() +
      af +
      (this.slowT > 0 ? -6.5 : 0) +
      (this.dashT > 0 ? 8.5 : 0) +
      (this.surgeT > 0 ? 10.5 : 0) +
      (flow - 14.5) * 0.42;
    this.fov += (tf - this.fov) * Math.min(1, dt * 7.5);
    const nb = Math.floor(this.score() / 850) % 6;
    if (nb !== this.biome) {
      this.biome = nb;
      this.biomeBlend = 0;
    } else this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.85);
  }

  step(rawDt) {
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.05, rawDt)) : 0;
    let ev = 0;
    if (this.phase !== PHASE.COUNTDOWN && this.bufT > 0) {
      this.bufT = Math.max(0, this.bufT - dt);
      if (this.bufT === 0) this.bufAct = 0;
    }
    if (this.phase === PHASE.PAUSED) {
      this.packHud();
      return 0;
    }
    if (this.phase === PHASE.COUNTDOWN) {
      this.cdT -= dt;
      this.scroll = (this.scroll + this.effSpeed * dt) % 4;
      this.updateCam(dt, this.effSpeed);
      if (this.cdT <= 0) {
        this.cdT = 0;
        this.phase = PHASE.PLAYING;
      }
      this.packHud();
      return 0;
    }
    if (this.phase === PHASE.MENU) {
      if (!this.alive || this.t > 75) this.reset((this.t * 1000 + 101) >>> 0);
      this.phase = PHASE.MENU;
      this.t += dt;
      this.speed = this.effSpeed = 12.8;
      this.dist += this.effSpeed * dt;
      this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 16);
      this.py +=
        ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 14);
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnRow(SPAWN_Z);
        this.spawnT = 0.9;
      }
      let rowZ = -1e9;
      for (const it of this.items)
        if (
          !it.dead &&
          it.active &&
          isHazardKind(it.kind) &&
          it.z < 1.2 &&
          it.z > rowZ
        )
          rowZ = it.z;
      if (rowZ > -1e8) {
        const tk = [
          [0, 0],
          [0, 0],
          [0, 0],
        ];
        for (const it of this.items)
          if (
            !it.dead &&
            it.active &&
            isHazardKind(it.kind) &&
            Math.abs(it.z - rowZ) < 0.02
          )
            tk[Math.max(0, Math.min(2, Math.round(it.baseX / LANE) + 1))][
              it.surface ? 1 : 0
            ] = 1;
        let bl = this.lane,
          bs = this.surface,
          bc = 99;
        for (let l = 0; l < 3; l++)
          for (let s = 0; s < 2; s++)
            if (!tk[l][s]) {
              const c = Math.abs(l - this.lane) + (s !== this.surface ? 1 : 0);
              if (c < bc) {
                bc = c;
                bl = l;
                bs = s;
              }
            }
        this.surface = bs;
        this.lane = bl;
      }
      for (const it of this.items) {
        it.z += this.effSpeed * dt;
        it.age += dt;
        it.scale = Math.min(1, 0.15 + it.age * 3.6);
        if (it.kind === KIND.PHASE_GATE && it.z < -6)
          it.active = Math.sin(this.t * 4.5 + it.phase) > -0.15;
        else if (it.kind === KIND.SWEEPER)
          it.x = it.baseX + Math.sin(this.t * 3.2 + it.phase) * 0.72;
        else if (it.kind === KIND.LASER_GATE) {
          it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30));
          it.active = it.aux > 0.35;
        } else if (it.kind !== KIND.BLOCK) it.rotY += dt * 2.8;
      }
      this.items = this.items.filter((it) => !it.dead && it.z <= 11);
      this.updateAnomaly(dt);
      this.scroll = (this.scroll + 11.5 * dt) % 4;
      this.updateCam(dt, 11.5);
      this.packHud();
      return 0;
    }
    if (this.phase === PHASE.GAMEOVER) {
      this.scroll = (this.scroll + this.effSpeed * 0.15 * dt) % 4;
      this.updateCam(dt, this.effSpeed * 0.15);
      this.packHud();
      return 0;
    }
    if (this.hitstopT > 0) {
      this.hitstopT = Math.max(0, this.hitstopT - dt);
      this.updateCam(dt, this.effSpeed);
      this.packHud();
      return 0;
    }

    this.tickCount++;
    const prevSrg = this.surgeCount;
    this.consumeReplay();
    if (this.bufT > 0 && this.bufAct) {
      const a = this.bufAct;
      this.bufAct = 0;
      this.bufT = 0;
      if (a === 1) this.flip();
      else if (a === 2) this.move(-1);
      else if (a === 3) this.move(1);
      else if (a === 4) this.setSurface(0);
      else if (a === 5) this.setSurface(1);
      else if (a === 6) this.activateSurge();
    }
    if (this.surgeCount > prevSrg) ev |= EV.SURGE_START;

    this.t += dt;
    this.slowT = Math.max(0, this.slowT - dt);
    this.magT = Math.max(0, this.magT - dt);
    this.dashT = Math.max(0, this.dashT - dt);
    this.dblT = Math.max(0, this.dblT - dt);
    this.surgeT = Math.max(0, this.surgeT - dt);
    this.invulnT = Math.max(0, this.invulnT - dt);
    if (this.comboT > 0) {
      this.comboT = Math.max(0, this.comboT - dt);
      if (this.comboT === 0) this.combo = 0;
    }
    this.squash = Math.max(0, this.squash - dt * 6.5);
    if (this.mode === 3 && this.shields < this.maxShield()) {
      this.zenRegen += dt;
      if (this.zenRegen >= 8) {
        this.zenRegen = 0;
        this.shields++;
        ev |= EV.SHIELD_PICKUP;
      }
    }

    ev |= this.updateAnomaly(dt);
    const maxSpd = this.mode === 2 ? 42 : this.mode === 3 ? 26 : 36,
      startSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5,
      accel = this.mode === 2 ? 0.42 : this.mode === 3 ? 0.22 : 0.34;
    this.speed = Math.min(maxSpd, startSpd + this.t * accel);
    let ts =
      this.surgeT > 0
        ? 1.55
        : this.dashT > 0
          ? 1.75
          : this.slowT > 0
            ? 0.56
            : 1;
    if (this.aPhase === APHASE.TELEGRAPH) ts *= 1 + this.warpInt * 0.28;
    else if (this.aPhase === APHASE.ACTIVE)
      ts *=
        this.aType === ANOMALY.WORMHOLE ? 1.45 : this.bossActive ? 1.38 : 1.3;
    this.effSpeed = this.speed * ts;
    this.dist += this.effSpeed * dt;
    this.scroll = (this.scroll + this.effSpeed * dt) % 4;
    this.sectorDist += this.effSpeed * dt;
    this.sectorProg = Math.max(0, Math.min(1, this.sectorDist / 650));
    if (
      !this.splitSpawned &&
      this.sectorProg >= 0.86 &&
      this.aPhase === APHASE.NONE
    ) {
      this.splitSpawned = true;
      this.splitActive = true;
      this.splitZ = -92;
      ev |= EV.SPLIT_GATE_SPAWN;
    }
    if (this.splitActive) {
      this.splitZ += this.effSpeed * dt;
      if (this.splitZ >= 0) {
        this.splitActive = false;
        this.splitZ = -120;
        if (this.lane === 0) {
          this.bonus += 250;
          this.dblT = Math.max(this.dblT, 5.5);
          ev |= this.addSurge(0.4) | EV.ROUTE_RISK;
        } else {
          this.shields = Math.min(this.maxShield(), this.shields + 1);
          this.invulnT = Math.max(this.invulnT, 1.0);
          this.bonus += 100;
          ev |= EV.ROUTE_SAFE;
        }
        this.sectorsCleared++;
        this.sector = (this.sector + 1) % 4;
        this.sectorDist = 0;
        this.sectorProg = 0;
        this.splitSpawned = false;
        ev |= EV.SECTOR_SHIFT;
      }
    } else if (this.sectorDist >= 747.5) {
      this.sectorsCleared++;
      this.sector = (this.sector + 1) % 4;
      this.sectorDist = 0;
      this.sectorProg = 0;
      this.splitSpawned = false;
      ev |= EV.SECTOR_SHIFT;
    }
    const fr =
      this.aPhase === APHASE.ACTIVE && this.aType === ANOMALY.BLACKHOLE
        ? 13.5
        : this.sector === 2
          ? 14.5
          : 17.5;
    this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 20);
    this.py +=
      ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * fr);
    this.spawnT -= dt * ts;
    if (this.spawnT <= 0) {
      this.spawnRow(SPAWN_Z);
      this.spawnT = Math.max(
        this.mode === 2 ? 0.54 : 0.6,
        1.02 - this.t * 0.0055,
      );
    }

    const magOn = this.magT > 0 || this.surgeT > 0,
      magR = -28 - this.magLvl * 4.5,
      magSpd = 12 + this.magLvl * 2.2;
    if (this.fireCooldown > 0)
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.overchargeTimer > 0)
      this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);

    if (this.pendingEmpPulse) {
      this.pendingEmpPulse = false;
      for (const it of this.items) {
        if (
          !it.dead &&
          it.kind === KIND.ENEMY_BOLT &&
          it.z > -9.5 &&
          it.z < 2.0 &&
          Math.abs(it.x - this.px) < 3.0
        ) {
          it.dead = true;
          this.empDeflects++;
          this.combo++;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboT = 3.3;
          this.bonus += 150;
          this.addSurge(0.18, ref);
          ref.ev |= EV.EMP_DEFLECT;
        }
      }
    }
    if (this.bossActive) {
      this.bossFireTimer -= dt;
      if (this.bossFireTimer <= 0) {
        this.bossFireTimer = 1.65;
        const bx = (this.lane - 1) * LANE,
          by = this.surface ? H - 0.8 : 0.8;
        this.items.push({
          id: this.nextId++,
          kind: KIND.ENEMY_BOLT,
          x: bx,
          y: by,
          z: -68,
          baseX: bx,
          rotY: 0,
          scale: 1,
          sweepPhase: 0,
          sweepSpeed: 0,
          aux: 1,
          surface: this.surface,
          active: true,
          nearMissed: false,
          dead: false,
        });
      }
    }
    let bestTgt = null;
    for (const it of this.items) {
      if (it.dead || (!isEnemyKind(it.kind) && it.kind !== KIND.BOSS_CORE))
        continue;
      if (it.z < -68 || it.z > -4) continue;
      if (
        it.surface === this.surface &&
        Math.abs(it.x - this.px) < 1.35 &&
        (!bestTgt || it.z > bestTgt.z)
      )
        bestTgt = it;
    }
    if (bestTgt) {
      const newLock = this.lockTargetId !== bestTgt.id;
      this.lockTargetId = bestTgt.id;
      this.lockTargetX = bestTgt.x;
      this.lockTargetY = bestTgt.y;
      this.lockTargetZ = bestTgt.z;
      const lockRate = this.overchargeTimer > 0 ? 11.0 : 5.0;
      const prevProg = this.lockProgress;
      this.lockProgress = Math.min(1, this.lockProgress + dt * lockRate);
      if (newLock || (prevProg < 0.35 && this.lockProgress >= 0.35))
        ref.ev |= EV.LOCK_ON;
      if (this.lockProgress >= 1 && this.fireCooldown <= 0) {
        this.fireCooldown = this.overchargeTimer > 0 ? 0.16 : 0.3;
        this.lockProgress = 0.35;
        this.items.push({
          id: this.nextId++,
          kind: KIND.PLAYER_BOLT,
          x: this.px,
          y: this.py,
          z: -1.0,
          baseX: this.px,
          rotY: 0,
          scale: 1,
          sweepPhase: 0,
          sweepSpeed: 0,
          aux: 0,
          surface: this.surface,
          active: true,
          nearMissed: false,
          dead: false,
        });
      }
    } else {
      this.lockTargetId = 0;
      this.lockProgress = Math.max(0, this.lockProgress - dt * 6);
      this.lockTargetZ = -120;
    }

    const spawnedBolts = [];
    for (const it of this.items) {
      if (it.dead) continue;
      if (it.kind === KIND.PLAYER_BOLT) {
        it.z -= (this.effSpeed + 62) * dt;
        if (it.z < -85) {
          it.dead = true;
          continue;
        }
        for (const tgt of this.items) {
          if (
            tgt.dead ||
            (!isEnemyKind(tgt.kind) && tgt.kind !== KIND.BOSS_CORE)
          )
            continue;
          if (
            Math.abs(tgt.z - it.z) < 2.2 &&
            Math.abs(tgt.x - it.x) < 1.35 &&
            Math.abs(tgt.y - it.y) < 1.35
          ) {
            it.dead = true;
            tgt.dead = true;
            if (tgt.kind === KIND.BOSS_CORE) {
              this.bossCoresHit++;
              this.bonus += 250;
              this.addSurge(0.35, ref);
              this.hitstopT = this.reducedMotion ? 0 : 0.025;
              this.shake = this.reducedMotion ? 0 : 0.75;
              ref.ev |= EV.BOSS_CORE_HIT;
              if (this.bossActive && this.bossCoresHit >= 3) {
                this.bhCleared++;
                this.bonus += 1500;
                this.orbs += 50;
                this.addSurge(1, ref);
                this.bossActive = false;
                this.aPhase = APHASE.EJECT;
                this.aTimer = 0.45;
                this.portalOpen = 0;
                this.portalZ = -120;
                this.invulnT = Math.max(this.invulnT, 1.2);
                ref.ev |= EV.BOSS_SHATTERED | EV.ANOMALY_COMPLETE;
              }
            } else {
              this.enemiesDestroyed++;
              this.combo++;
              this.maxCombo = Math.max(this.maxCombo, this.combo);
              this.comboT = 3.3;
              this.bonus += tgt.kind === KIND.INTERCEPTOR ? 260 : 200;
              if (tgt.kind === KIND.INTERCEPTOR) this.orbs += 3;
              this.addSurge(0.18, ref);
              this.hitstopT = this.reducedMotion ? 0 : 0.024;
              this.shake = this.reducedMotion ? 0 : 0.35;
              ref.ev |= EV.ENEMY_KILL;
            }
            break;
          }
        }
        continue;
      }
      if (it.kind === KIND.ENEMY_BOLT) {
        it.z += this.effSpeed * 1.48 * dt;
        it.scale = 1;
        if (
          Math.abs(it.z) < 0.85 &&
          Math.abs(it.x - this.px) < 0.95 &&
          Math.abs(it.y - this.py) < 0.95 &&
          this.invulnT <= 0
        ) {
          if (this.surgeT > 0 || this.dashT > 0) {
            it.dead = true;
            this.bonus += 100;
            ref.ev |= EV.EMP_DEFLECT;
          } else if (this.shields > 0) {
            this.shields--;
            this.invulnT = 0.65;
            it.dead = true;
            this.shake = this.reducedMotion ? 0 : 0.75;
            ref.ev |= EV.SHIELD_BREAK;
          } else {
            this.alive = false;
            this.phase = PHASE.GAMEOVER;
            this.shake = this.reducedMotion ? 0 : 1.15;
            if (this.score() > this.bestScore) {
              this.bestScore = this.score();
              this.isNewBest = true;
            }
            ref.ev |= EV.DIED;
            break;
          }
        }
        continue;
      }
      it.z += this.effSpeed * dt;
      it.age += dt;
      it.scale = Math.min(1, 0.15 + it.age * 3.6);
      if (it.kind === KIND.PHASE_GATE && it.z < -6)
        it.active = Math.sin(this.t * 4.5 + it.phase) > -0.15;
      else if (it.kind === KIND.SWEEPER)
        it.x = it.baseX + Math.sin(this.t * 3.2 + it.phase) * 0.72;
      else if (it.kind === KIND.LASER_GATE) {
        it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30));
        it.active = it.aux > 0.35;
      } else if (it.kind === KIND.HUNTER_DRONE) {
        if (it.z < -26) {
          it.x += (this.px - it.x) * Math.min(1, dt * 1.6);
          it.aux = Math.max(0, Math.min(1, (it.z + 60) / 34));
        } else {
          it.z += this.effSpeed * 0.22 * dt;
          it.aux = 1;
        }
      } else if (it.kind === KIND.RAIL_TURRET) {
        if (it.z > -54 && it.z < -22 && it.aux < 2) {
          it.aux += dt * 2.2;
          if (it.aux >= 1 && it.aux < 2) {
            it.aux = 2.5;
            spawnedBolts.push({
              id: this.nextId++,
              kind: KIND.ENEMY_BOLT,
              x: it.x,
              y: it.y,
              z: it.z + 1.2,
              baseX: it.x,
              rotY: 0,
              scale: 1,
              sweepPhase: 0,
              sweepSpeed: 0,
              aux: 1,
              surface: it.surface,
              active: true,
              nearMissed: false,
              dead: false,
            });
          }
        }
      } else if (it.kind === KIND.INTERCEPTOR) {
        it.x = Math.max(
          -LANE,
          Math.min(
            LANE,
            it.baseX + Math.sin(this.t * 3.8 + it.sweepPhase) * 1.45,
          ),
        );
        it.rotY = Math.cos(this.t * 3.8 + it.sweepPhase) * 0.4;
      } else if (it.kind !== KIND.BLOCK) {
        it.rotY += dt * 2.8;
        if (it.kind === KIND.HYPER_RING) it.aux = (this.t * 3) % (Math.PI * 2);
      }
      if (it.dead) continue;
      if (
        magOn &&
        (it.kind === KIND.ORB || it.kind === KIND.SURGE_CELL) &&
        it.z > magR &&
        it.z < 1.5
      ) {
        const pull = Math.min(1, dt * magSpd);
        it.x += (this.px - it.x) * pull;
        it.y += (this.py - it.y) * pull;
      }
      const haz = isHazardKind(it.kind);
      if (haz && it.active && !it.grazed && it.z > 0.4) {
        it.grazed = true;
        if (
          Math.abs(it.x - this.px) < 2.15 &&
          Math.abs(it.y - this.py) < 1.85
        ) {
          this.nearMisses++;
          this.bonus += 25;
          ev |= this.addSurge(0.12) | EV.NEAR_MISS;
        }
      }
      if (Math.abs(it.z) > 1.15) continue;
      if (haz) {
        if (!it.active || this.invulnT > 0) continue;
        const y0 = it.surface ? H - 1.6 : 0,
          y1 = it.surface ? H : 1.6,
          hx = it.kind === KIND.LASER_GATE ? 1.06 : 1;
        if (
          Math.abs(it.x - this.px) < hx &&
          this.py + 0.32 > y0 &&
          this.py - 0.32 < y1 &&
          Math.abs(it.z) < 0.72
        ) {
          if (this.surgeT > 0 || this.dashT > 0) {
            it.dead = true;
            this.bonus += this.surgeT > 0 ? 100 : 75;
            this.hitstopT = this.reducedMotion ? 0 : 0.028;
            this.shake = this.reducedMotion ? 0 : 0.45;
            ev |= EV.SHIELD_BREAK | EV.SMASH;
          } else if (this.shields > 0) {
            this.shields--;
            this.shieldSaves++;
            this.invulnT = 0.65;
            it.dead = true;
            this.hitstopT = this.reducedMotion ? 0 : 0.045;
            this.shake = this.reducedMotion ? 0 : 0.85;
            ev |= EV.SHIELD_BREAK;
          } else {
            this.alive = false;
            this.phase = PHASE.GAMEOVER;
            this.shake = this.reducedMotion ? 0 : 1.15;
            if (this.score() > this.bestScore) this.bestScore = this.score();
            ev |= EV.DIED;
            break;
          }
        }
      } else if (
        Math.abs(it.x - this.px) < 1.25 &&
        Math.abs(it.y - this.py) < 1.25 &&
        Math.abs(it.z) < 1.05
      ) {
        it.dead = true;
        const sm = (this.dblT > 0 ? 2 : 1) * (this.surgeT > 0 ? 2 : 1);
        if (it.kind === KIND.ORB) {
          this.orbs++;
          this.combo++;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboT = 3.3;
          this.bonus += 50 * Math.min(6, 1 + Math.floor(this.combo / 3)) * sm;
          ev |= this.addSurge(0.08) | EV.ORB;
        } else if (it.kind === KIND.HYPER_RING) {
          this.ringsPassed++;
          this.combo += 2;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboT = 3.5;
          this.bonus += 150 * sm;
          ev |= this.addSurge(0.25) | EV.HYPER_RING;
        } else if (it.kind === KIND.SURGE_CELL) {
          this.bonus += 120 * sm;
          ev |= this.addSurge(0.45) | EV.SURGE_PICKUP;
        } else if (it.kind === KIND.SHIELD) {
          this.shields = Math.min(this.maxShield(), this.shields + 1);
          this.bonus += 100;
          ev |= EV.SHIELD_PICKUP;
        } else if (it.kind === KIND.SLOWMO) {
          this.slowT = 4.5 + this.slowLvl * 0.8;
          this.bonus += 100;
          ev |= EV.SLOWMO_PICKUP;
        } else if (it.kind === KIND.MAGNET) {
          this.magT = 6.5 + this.magLvl;
          this.bonus += 100;
          ev |= EV.MAGNET_PICKUP;
        } else if (it.kind === KIND.PHASE_DASH) {
          this.dashT = 2.5;
          this.bonus += 150;
          ev |= EV.DASH_PICKUP;
        } else if (it.kind === KIND.DOUBLE_SCORE) {
          this.dblT = 8;
          this.bonus += 120;
          ev |= EV.DOUBLE_PICKUP;
        } else if (it.kind === KIND.BOSS_CORE) {
          this.bossCoresHit++;
          this.bonus += 250 * sm;
          ev |= this.addSurge(0.35) | EV.BOSS_CORE_HIT;
          this.shake = this.reducedMotion ? 0 : 0.75;
          if (this.bossActive && this.bossCoresHit >= 3) {
            this.bhCleared++;
            this.bonus += 1500;
            this.orbs += 50;
            ev |= this.addSurge(1) | EV.BOSS_SHATTERED | EV.ANOMALY_COMPLETE;
            this.bossActive = false;
            this.aPhase = APHASE.EJECT;
            this.aTimer = 0.45;
            this.portalGateOpen = 0;
            this.portalGateZ = -120;
            this.invulnT = Math.max(this.invulnT, 1.2);
          }
        }
      }
    }
    if (spawnedBolts.length) this.items.push(...spawnedBolts);
    this.items = this.items.filter((it) => !it.dead && it.z <= 11);
    if (this.score() > this.bestScore) this.bestScore = this.score();
    const mile = Math.floor(this.score() / 850);
    if (mile > this.lastMile) {
      this.lastMile = mile;
      ev |= EV.BIOME_SHIFT;
    }
    const prevA = this.achMask;
    if (this.orbs >= 1) this.achMask |= 1 << 0;
    if (this.combo >= 10) this.achMask |= 1 << 1;
    if (this.nearMisses >= 5) this.achMask |= 1 << 2;
    if (this.score() >= 1000) this.achMask |= 1 << 3;
    if (this.score() >= 5000) this.achMask |= 1 << 4;
    if (this.shieldSaves >= 1) this.achMask |= 1 << 5;
    if (this.combo >= 25) this.achMask |= 1 << 6;
    if (this.score() >= 15000) this.achMask |= 1 << 7;
    if (this.surgeCount >= 1) this.achMask |= 1 << 8;
    if (this.ringsPassed >= 5) this.achMask |= 1 << 9;
    if (this.whCleared >= 1) this.achMask |= 1 << 10;
    if (this.bhCleared >= 1) this.achMask |= 1 << 11;
    if (this.achMask !== prevA) ev |= EV.ACHIEVEMENT;
    if (this.gActive && this.ghostSamples.length) {
      while (
        this.gCursor + 1 < this.ghostSamples.length &&
        this.ghostSamples[this.gCursor + 1].t <= this.t
      )
        this.gCursor++;
      const a = this.ghostSamples[this.gCursor],
        b = this.ghostSamples[this.gCursor + 1] || a;
      const u =
        a === b
          ? 1
          : Math.max(
              0,
              Math.min(1, (this.t - a.t) / Math.max(0.0001, b.t - a.t)),
            );
      this.gx = a.x + (b.x - a.x) * u;
      this.gy = a.y + (b.y - a.y) * u;
      this.gRoll = a.roll + (b.roll - a.roll) * u;
    }
    this.updateCam(dt, this.effSpeed);
    this.packHud();
    return ev;
  }

  packHud() {
    const h = this.hud,
      sCap = 4.5 + this.slowLvl * 0.8,
      mCap = 6.5 + this.magLvl,
      uCap = 4 + this.surgeLvl * 0.6;
    h[0] = this.phase;
    h[1] = this.score();
    h[2] = this.bestScore;
    h[3] = this.orbs;
    h[4] = this.effSpeed;
    h[5] = this.effSpeed / 14.5;
    h[6] = this.combo;
    h[7] = this.comboT / 3.3;
    h[8] = this.shields > 0 ? 1 : 0;
    h[9] = this.slowT;
    h[10] = Math.min(1, this.slowT / sCap);
    h[11] = this.magT;
    h[12] = Math.min(1, this.magT / mCap);
    h[13] = this.px;
    h[14] = this.py;
    h[15] = this.roll;
    h[16] = this.bank;
    h[17] = this.fov;
    h[18] = this.shake;
    h[19] = this.squash;
    h[20] = this.scroll;
    h[21] = this.biome;
    h[22] = this.biomeBlend;
    h[23] = this.cdT;
    h[24] = this.dashT;
    h[25] = Math.min(1, this.dashT / 2.5);
    h[26] = this.dblT;
    h[27] = Math.min(1, this.dblT / 8);
    h[28] = this.gActive ? 1 : 0;
    h[29] = this.gx;
    h[30] = this.gy;
    h[31] = this.gRoll;
    h[32] = this.surgeM;
    h[33] = this.surgeT;
    h[34] = Math.min(1, this.surgeT / uCap);
    h[35] = this.shields;
    h[36] = this.maxShield();
    h[37] = this.invulnT;
    h[38] = this.drs;
    h[39] = this.tier;
    h[40] = this.avgMs;
    h[41] = this.ringsPassed;
    h[42] = this.mode;
    h[43] = this.dist;
    h[44] = this.aType;
    h[45] = this.aPhase;
    h[46] =
      this.aPhase === APHASE.ACTIVE
        ? Math.max(0, Math.min(1, this.aTimer / Math.max(0.1, this.aDur)))
        : 0;
    h[47] = this.roundness;
    h[48] = this.bendX;
    h[49] = this.bendY;
    h[50] = this.twist;
    h[51] = this.portalGateZ;
    h[52] = this.portalGateOpen;
    h[53] = this.warpInt;
    h[54] = this.bloomScale;
    h[55] = this.thermalLoad;
    h[56] = this.bossActive ? 1 : 0;
    h[57] = this.gauntlet;
    h[58] = this.sector;
    h[59] = this.sectorProg;
    h[60] = this.splitActive ? 1 : 0;
    h[61] = this.splitZ;
    h[62] = this.bossCoresHit;
    h[63] = this.lockProgress;
    h[64] = this.lockTargetX;
    h[65] = this.lockTargetY;
    h[66] = this.lockTargetZ;
    h[67] = this.overchargeTimer;
    return HUD_STRIDE;
  }
}
