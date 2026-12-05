import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const $ = (id) => document.getElementById(id);
const pad = (n) => String(Math.floor(Math.max(0, n))).padStart(4, "0");

const I18N = {
  en: { score: "SCORE", best: "BEST", bank: "BANK", speed: "SPEED", desc: "Flip gravity, charge Quantum Surge, and survive sudden Wormhole & Black Hole breaches every 1,000 points.", flipDesc: "Flip Gravity", laneDesc: "Switch Lane", surgeDesc: "Quantum Surge", play: "PLAY NOW", again: "PLAY AGAIN", resume: "RESUME" },
  hi: { score: "स्कोर", best: "सर्वश्रेष्ठ", bank: "बैंक", speed: "गति", desc: "ग्रैविटी बदलें, क्वांटम सर्ज चार्ज करें और हर 1,000 स्कोर पर वर्महोल व ब्लैक होल से बचें।", flipDesc: "ग्रैविटी बदलें", laneDesc: "लेन बदलें", surgeDesc: "क्वांटम सर्ज", play: "अभी खेलें", again: "फिर खेलें", resume: "जारी रखें" },
  es: { score: "PUNTOS", best: "RÉCORD", bank: "BANCO", speed: "VELOC.", desc: "Invierte la gravedad, carga Quantum Surge y sobrevive a brechas de Agujero de Gusano y Agujero Negro cada 1,000 pts.", flipDesc: "Cambiar Gravedad", laneDesc: "Cambiar Carril", surgeDesc: "Quantum Surge", play: "JUGAR", again: "REINTENTAR", resume: "CONTINUAR" },
  ja: { score: "スコア", best: "ベスト", bank: "バンク", speed: "速度", desc: "重力を反転し、1,000点ごとに発生するワームホールやブラックホールを突破しよう。", flipDesc: "重力反転", laneDesc: "レーン移動", surgeDesc: "サージ発動", play: "プレイ開始", again: "もう一度", resume: "再開" },
};

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
}

const BIOMES = [
  { bg: 0x070412, line: 0xa98bff, floor: 0x201045, streak: 0xd9c8ff },
  { bg: 0x041218, line: 0x38bdf8, floor: 0x0b2d3d, streak: 0xbae6fd },
  { bg: 0x160908, line: 0xff8a3d, floor: 0x3b170e, streak: 0xffd7ba },
  { bg: 0x140512, line: 0xf472b6, floor: 0x3a0c2c, streak: 0xfbcfe8 },
  { bg: 0x041510, line: 0x34d399, floor: 0x0a3828, streak: 0xa7f3d0 },
  { bg: 0x120f04, line: 0xfacc15, floor: 0x332908, streak: 0xfef08a },
];

const ACCENT = {
  player: 0x35f0c8, edge: 0xffffff, ghost: 0xa98bff,
  hazardFill: 0x6b0f3b, hazardEdge: 0xff3d7f,
  phaseActiveFill: 0x581c87, phaseIdleFill: 0x1e293b,
  laserFill: 0xe11d48,
  orb: 0xffb938, shield: 0x35f0c8, slowmo: 0x38bdf8, magnet: 0xd946ef,
  dash: 0xfb923c, dbl: 0xa3e635, hyperRing: 0x00f5d4, surgeCell: 0xc084fc,
};

const TRAIL_PALETTES = [0x35f0c8, 0xff8a3d, 0xd946ef];
const CHASSIS_COSTS = [0, 80, 160];
const TRAIL_COSTS = [0, 60, 120];

const KIND = {
  BLOCK: 0, ORB: 1, SHIELD: 2, SLOWMO: 3, MAGNET: 4, PHASE_GATE: 5,
  SWEEPER: 6, PHASE_DASH: 7, DOUBLE_SCORE: 8, LASER_GATE: 9, HYPER_RING: 10, SURGE_CELL: 11,
};
const PHASE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3, COUNTDOWN: 4 };
const ANOMALY = { NONE: 0, WORMHOLE: 1, BLACKHOLE: 2 };
const APHASE = { NONE: 0, TELEGRAPH: 1, ACTIVE: 2, EJECT: 3 };
const MODE_NAMES = ["ENDLESS", "DAILY", "HYPER", "ZEN"];
const EV = {
  ORB: 1 << 2, DIED: 1 << 3, SHIELD_PICKUP: 1 << 4, SHIELD_BREAK: 1 << 5,
  SLOWMO_PICKUP: 1 << 6, MAGNET_PICKUP: 1 << 7, NEAR_MISS: 1 << 8,
  BIOME_SHIFT: 1 << 11, DASH_PICKUP: 1 << 12, DOUBLE_PICKUP: 1 << 13,
  ACHIEVEMENT: 1 << 14, SURGE_READY: 1 << 15, SURGE_START: 1 << 16,
  HYPER_RING: 1 << 17, SURGE_PICKUP: 1 << 18, SMASH: 1 << 19,
  ANOMALY_TELEGRAPH: 1 << 20, ANOMALY_ENTER: 1 << 21, ANOMALY_COMPLETE: 1 << 22,
};
const ACHIEVEMENTS = [
  { mask: 1 << 0, label: "FIRST ORB" }, { mask: 1 << 1, label: "10X STREAK" },
  { mask: 1 << 2, label: "5 NEAR MISS" }, { mask: 1 << 3, label: "1,000 PTS" },
  { mask: 1 << 4, label: "5,000 PTS" }, { mask: 1 << 5, label: "SHIELD SAVE" },
  { mask: 1 << 6, label: "25X STREAK" }, { mask: 1 << 7, label: "15,000 PTS" },
  { mask: 1 << 8, label: "FIRST SURGE" }, { mask: 1 << 9, label: "5 HYPER RINGS" },
  { mask: 1 << 10, label: "WORMHOLE" }, { mask: 1 << 11, label: "BLACK HOLE" },
];

const H = 4, LANE = 2, SPAWN_Z = -96, ITEM_STRIDE = 10, HUD_STRIDE = 54;
const isHazardKind = (k) => k === KIND.BLOCK || k === KIND.PHASE_GATE || k === KIND.SWEEPER || k === KIND.LASER_GATE;

const Platform = (() => {
  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isMobile = isIOS || /Android|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
  const cores = navigator.hardwareConcurrency || 4, memGB = navigator.deviceMemory || 4;
  let initialTier = 2;
  if (cores <= 2 || memGB <= 2) initialTier = 0;
  else if (isMobile && (cores <= 4 || memGB <= 3)) initialTier = 1;
  else if (!isMobile && cores >= 8 && memGB >= 8) initialTier = 3;
  const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let wakeLock = null;
  async function setWakeLock(active) {
    try {
      if (active && navigator.wakeLock && !wakeLock) wakeLock = await navigator.wakeLock.request("screen");
      else if (!active && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (_) {}
  }
  return {
    isMobile, initialTier, prefersReducedMotion, setWakeLock,
    isPortrait: () => window.innerHeight > window.innerWidth,
    haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {} },
  };
})();

const SaveStore = (() => {
  const defaults = {
    bestScore: 0, orbBank: 0,
    upgrades: { shield: 0, slow: 0, mag: 0, surge: 0 },
    chassis: 0, unlockedChassis: [true, false, false],
    trail: 0, unlockedTrails: [true, false, false],
    achievements: 0, ghostEnabled: true, bestGhost: [], lang: "en",
    autoDrs: true, showTelemetry: false, touchMode: 0,
    lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0, rings: 0 },
    history: [],
  };
  let data = null;
  try {
    const raw = JSON.parse(localStorage.getItem("qgs_save_v3") || localStorage.getItem("qgs_save_v2") || "null");
    data = raw ? Object.assign({}, defaults, raw, {
      upgrades: Object.assign({}, defaults.upgrades, raw.upgrades || {}),
      lifetime: Object.assign({}, defaults.lifetime, raw.lifetime || {}),
      unlockedChassis: Array.isArray(raw.unlockedChassis) ? raw.unlockedChassis : [true, false, false],
      unlockedTrails: Array.isArray(raw.unlockedTrails) ? raw.unlockedTrails : [true, false, false],
      history: Array.isArray(raw.history) ? raw.history.slice(0, 12) : [],
      bestGhost: Array.isArray(raw.bestGhost) ? raw.bestGhost.slice(0, 600) : [],
    }) : JSON.parse(JSON.stringify(defaults));
  } catch (_) {
    data = JSON.parse(JSON.stringify(defaults));
  }
  function persist() { try { localStorage.setItem("qgs_save_v3", JSON.stringify(data)); } catch (_) {} }
  return {
    get: () => data, save: persist,
    recordRun({ score, orbs, nearMisses, flips, rings, mode, ghostRecording, achMask }) {
      data.lifetime.runs += 1; data.lifetime.orbs += orbs; data.lifetime.nearMisses += nearMisses;
      data.lifetime.flips += flips; data.lifetime.rings = (data.lifetime.rings || 0) + rings;
      data.orbBank += orbs; data.achievements |= achMask;
      const isRecord = score > data.bestScore;
      if (isRecord) { data.bestScore = score; if (Array.isArray(ghostRecording) && ghostRecording.length >= 2) data.bestGhost = ghostRecording; }
      data.history.unshift({ score, orbs, mode, ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      if (data.history.length > 10) data.history.length = 10;
      persist(); return isRecord;
    },
  };
})();

// Adaptive Multi-Layer WebAudio Synth
class SoundEffects {
  constructor() {
    this.ctx = null; this.masterGain = null; this.filter = null; this.muted = false;
    this.sfxEnabled = true; this.pulseEnabled = true; this.volume = 0.8; this.pulseTimer = 0; this.pulseStep = 0;
    try {
      const saved = JSON.parse(localStorage.getItem("qgs_audio_prefs") || "null");
      if (saved) {
        this.muted = Boolean(saved.muted); this.sfxEnabled = saved.sfxEnabled !== false;
        this.pulseEnabled = saved.pulseEnabled !== false;
        if (typeof saved.volume === "number") this.volume = Math.max(0, Math.min(1, saved.volume));
      }
    } catch (_) {}
  }
  savePrefs() { try { localStorage.setItem("qgs_audio_prefs", JSON.stringify({ muted: this.muted, sfxEnabled: this.sfxEnabled, pulseEnabled: this.pulseEnabled, volume: this.volume })); } catch (_) {} }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass"; this.filter.frequency.value = 18000; this.filter.Q.value = 1.2;
      this.masterGain = this.ctx.createGain();
      this.filter.connect(this.masterGain); this.masterGain.connect(this.ctx.destination);
      this.applyGain();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }
  applyGain() { if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02); }
  setMuted(m) { this.muted = m; this.applyGain(); this.savePrefs(); }
  setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); if (this.volume > 0 && this.muted) this.muted = false; this.applyGain(); this.savePrefs(); }
  tone(freq, endFreq, dur, type = "sine", vol = 0.15, pan = 0, bypassFilter = false) {
    if (!this.ctx || !this.sfxEnabled || this.muted) return;
    const t = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    const dest = bypassFilter ? this.masterGain : this.filter;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
      g.connect(p); p.connect(dest);
    } else g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  flip(toCeil, pan = 0) { this.tone(toCeil ? 260 : 520, toCeil ? 580 : 230, 0.11, "triangle", 0.14, pan, true); }
  lane(pan = 0) { this.tone(360, 440, 0.06, "sine", 0.09, pan, true); }
  orb(combo, pan = 0) { const f = 520 + Math.min(14, combo) * 42; this.tone(f, f * 1.45, 0.13, "sine", 0.15, pan, true); }
  nearMiss(pan = 0) { this.tone(920, 290, 0.19, "triangle", 0.14, pan, true); this.tone(540, 180, 0.22, "sine", 0.09, -pan * 0.5, true); }
  smash(pan = 0) { this.tone(210, 52, 0.24, "sawtooth", 0.22, pan, true); this.tone(1180, 320, 0.14, "square", 0.11, pan, true); }
  ringPass(pan = 0) { this.tone(440, 880, 0.18, "triangle", 0.16, pan, true); this.tone(660, 1320, 0.22, "sine", 0.11, pan, true); }
  surgeStart() { this.tone(110, 46, 0.45, "sawtooth", 0.22, 0, true); this.tone(330, 990, 0.36, "triangle", 0.18, 0, true); }
  anomalyTelegraph() { this.tone(80, 260, 1.1, "sawtooth", 0.12, 0, true); }
  anomalyEnter(isBlackHole) {
    this.tone(isBlackHole ? 95 : 180, isBlackHole ? 32 : 760, 0.55, "sawtooth", 0.2, 0, true);
    this.tone(isBlackHole ? 55 : 420, isBlackHole ? 28 : 980, 0.5, "triangle", 0.16, 0, true);
  }
  anomalyComplete() { this.tone(440, 880, 0.25, "triangle", 0.18, 0, true); this.tone(660, 1320, 0.32, "sine", 0.14, 0, true); }
  powerup(kind) { const f = kind === "slowmo" ? 320 : kind === "magnet" ? 480 : kind === "surge" ? 560 : 420; this.tone(f, f * 1.7, 0.18, "triangle", 0.16, 0, true); }
  shieldBreak() { this.tone(240, 75, 0.22, "sawtooth", 0.19, 0, true); }
  crash() { this.tone(160, 36, 0.48, "sawtooth", 0.25, 0, true); this.tone(90, 28, 0.52, "square", 0.14, 0, true); }
  tickSynth(dt, playing, slowMo, surge, combo, anomalyType, anomalyPhase) {
    if (!this.ctx || !this.pulseEnabled || this.muted || !playing) return;
    const targetCutoff = slowMo ? 550 : (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.BLACKHOLE ? 1400 : 16000);
    this.filter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.08);
    this.pulseTimer -= dt;
    const stepTime = slowMo ? 0.26 : surge ? 0.12 : (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.WORMHOLE ? 0.13 : 0.17);
    if (this.pulseTimer <= 0) {
      this.pulseTimer = stepTime;
      const st = this.pulseStep++;
      // Layer 1: Kick on beats 0, 4
      if (st % 4 === 0) this.tone(125, 42, 0.12, "sine", 0.13, 0);
      // Layer 2: Driving bassline
      const bassNotes = anomalyType === ANOMALY.BLACKHOLE ? [55, 55, 65.4, 49] : surge ? [110, 130.8, 164.8, 146.8] : [82.4, 82.4, 98, 110];
      const bf = bassNotes[st % 4];
      this.tone(bf, bf * 0.98, 0.11, "sawtooth", 0.055, 0);
      // Layer 3: Combo-reactive synthwave arpeggio (unlocks at combo >= 3 or Wormhole/Surge)
      if (combo >= 3 || surge || anomalyPhase === APHASE.ACTIVE) {
        const arp = [330, 440, 493.9, 659.3, 587.3, 440, 392, 523.3];
        const af = arp[st % arp.length];
        this.tone(af, af, 0.09, "triangle", 0.042, (st % 2 ? 0.25 : -0.25));
      }
      // Layer 4: Hi-hat tick at high combo / speed
      if (combo >= 6 || surge) this.tone(4200, 1800, 0.03, "square", 0.018, 0);
    }
  }
}

// Full v3.0 JS Fallback Core (100% parity with C++20 game_core.cpp)
class JsFallbackCore {
  constructor() {
    this.items = []; this.packed = new Float32Array(256 * ITEM_STRIDE);
    this.hud = new Float32Array(HUD_STRIDE); this.ghostSamples = [];
    this.phase = PHASE.MENU; this.mode = 0;
    this.shieldLvl = 0; this.slowLvl = 0; this.magLvl = 0; this.surgeLvl = 0;
    this.bestScore = 0; this.reducedMotion = false; this.viewportAspect = 16 / 9;
    this.recommendedTier = 2; this.autoQuality = true; this.dynamicResScale = 1.0;
    this.avgFrameMs = 16.6; this.perfGood = 0; this.perfBad = 0;
    this.reset(1);
  }
  mulberry32(a) {
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  maxShieldCharges() { return this.shieldLvl >= 4 ? 3 : this.shieldLvl >= 2 ? 2 : 1; }
  computeBaseFov() {
    const c = Math.max(0.45, Math.min(2.4, this.viewportAspect));
    return c < 1 ? 86 - (c - 0.45) * 14.5 : 75.5 - (c - 1) * 6.5;
  }
  reset(seed) {
    this.rng = this.mulberry32(seed >>> 0); this.items = [];
    this.t = 0; this.dist = 0; this.spawnTimer = 0; this.px = 0; this.py = 0.4;
    const baseSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5;
    this.speed = this.effSpeed = baseSpd;
    this.slowTimer = this.magnetTimer = this.dashTimer = this.doubleTimer = this.comboTimer = 0;
    this.surgeMeter = this.surgeTimer = this.invulnTimer = this.zenShieldRegen = 0;
    this.countdownTimer = this.hitstopTimer = this.shake = this.flipSquash = this.tunnelScroll = 0;
    this.camRoll = this.camRollVel = this.camBank = 0; this.camFov = this.computeBaseFov();
    this.biomeIndex = 0; this.biomeBlend = 0; this.lastMilestone = 0;
    this.anomalyType = ANOMALY.NONE; this.anomalyPhase = APHASE.NONE; this.anomalyTimer = 0;
    this.anomalyDuration = 9.5; this.nextAnomalyScore = 500; this.anomalyIndex = 0;
    this.tunnelRoundness = 0; this.tunnelBendX = 0; this.tunnelBendY = 0; this.tunnelTwist = 0;
    this.portalGateZ = -120; this.portalGateOpen = 0; this.warpIntensity = 0;
    this.patternRem = 0; this.patternType = 0; this.patternStep = 0;
    this.bufAct = 0; this.bufTimer = 0;
    this.orbs = this.bonusScore = this.combo = this.maxCombo = this.nearMisses = this.shieldSaves = this.flipsCount = this.ringsPassed = this.surgeCount = 0;
    this.wormholesCleared = this.blackHolesCleared = 0;
    this.achMask = 0; this.nextId = 1; this.lane = this.safeLane = 1; this.surface = this.safeSurface = 0;
    this.alive = true; this.isNewBest = false; this.surgeWasReady = false;
    this.shieldCharges = (this.mode === 3 || this.shieldLvl >= 1) ? 1 : 0;
    this.ghostCursor = 0; this.ghostX = 0; this.ghostY = 0.4; this.ghostRoll = 0;
    this.ghostActive = this.ghostSamples.length > 0;
    this.spawnRow(-48); this.packHud();
  }
  startRun(seed, withCountdown) {
    this.reset(seed);
    if (withCountdown) { this.phase = PHASE.COUNTDOWN; this.countdownTimer = 1.35; } else this.phase = PHASE.PLAYING;
    this.packHud();
  }
  pause() { if (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN) { this.phase = PHASE.PAUSED; this.packHud(); } }
  resume() { if (this.phase === PHASE.PAUSED) { this.phase = PHASE.PLAYING; this.packHud(); } }
  enterMenu() { this.phase = PHASE.MENU; this.anomalyType = ANOMALY.NONE; this.anomalyPhase = APHASE.NONE; this.tunnelRoundness = 0; this.portalGateOpen = 0; this.warpIntensity = 0; this.packHud(); }
  score() {
    let mult = this.doubleTimer > 0 ? 2 : 1;
    if (this.surgeTimer > 0) mult *= 1.5;
    if (this.mode === 2) mult *= 1.5;
    if (this.anomalyPhase === APHASE.ACTIVE && this.anomalyType === ANOMALY.WORMHOLE) mult *= 2;
    return Math.floor(this.dist * 0.5 * mult) + this.bonusScore;
  }
  flowSpeed() { return (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN) ? this.effSpeed : this.phase === PHASE.MENU ? 11.5 : this.phase === PHASE.GAMEOVER ? this.effSpeed * 0.15 : 0; }
  setBestScore(b) { this.bestScore = Math.max(0, b | 0); }
  setUpgrades(sh, sl, mg, su) { this.shieldLvl = Math.max(0, Math.min(5, sh | 0)); this.slowLvl = Math.max(0, Math.min(5, sl | 0)); this.magLvl = Math.max(0, Math.min(5, mg | 0)); this.surgeLvl = Math.max(0, Math.min(5, su | 0)); }
  setGameMode(m) { this.mode = Math.max(0, Math.min(3, m | 0)); }
  setQualityTier(t) { this.recommendedTier = Math.max(0, Math.min(3, t | 0)); }
  setAutoQuality(e) { this.autoQuality = Boolean(e); if (!this.autoQuality) this.dynamicResScale = 1.0; }
  setReducedMotion(e) { this.reducedMotion = Boolean(e); if (this.reducedMotion) { this.shake = 0; this.camBank = 0; this.camRollVel = 0; this.camRoll = this.surface ? Math.PI : 0; this.tunnelBendX = this.tunnelBendY = 0; } }
  setViewportAspect(a) { if (a > 0.2 && a < 5) this.viewportAspect = a; }
  recordFrameTelemetry(ms) {
    if (ms <= 0 || ms > 250) return;
    this.avgFrameMs += (ms - this.avgFrameMs) * 0.08;
    if (!this.autoQuality) return;
    if (this.avgFrameMs > 19.8) {
      this.perfBad++; this.perfGood = 0;
      if (this.perfBad >= 24) {
        this.perfBad = 0;
        if (this.dynamicResScale > 0.68) this.dynamicResScale = Math.max(0.65, this.dynamicResScale - 0.1);
        else if (this.recommendedTier > 0) { this.recommendedTier--; this.dynamicResScale = 0.9; }
        this.avgFrameMs = 16.6;
      }
    } else if (this.avgFrameMs < 12.5) {
      this.perfGood++; this.perfBad = 0;
      if (this.perfGood >= 90) {
        this.perfGood = 0;
        if (this.dynamicResScale < 0.99) this.dynamicResScale = Math.min(1.0, this.dynamicResScale + 0.05);
        else if (this.recommendedTier < 2) this.recommendedTier++;
        this.avgFrameMs = 15.5;
      }
    }
  }
  clearGhost() { this.ghostSamples = []; this.ghostActive = false; }
  loadGhostFromPacked(flat) {
    this.ghostSamples = [];
    for (let i = 0; i + 3 < flat.length; i += 4) this.ghostSamples.push({ t: flat[i], x: flat[i + 1], y: flat[i + 2], roll: flat[i + 3] });
    this.ghostCursor = 0; this.ghostActive = this.ghostSamples.length > 0;
  }
  addSurgeCharge(amt) {
    if (this.surgeTimer > 0) return 0;
    this.surgeMeter = Math.min(1, this.surgeMeter + amt * (1 + this.surgeLvl * 0.12));
    if (this.surgeMeter >= 1 && !this.surgeWasReady) { this.surgeWasReady = true; return EV.SURGE_READY; }
    return 0;
  }
  flip() { if (!this.alive || this.phase !== PHASE.PLAYING) return false; this.surface = 1 - this.surface; this.flipsCount++; this.flipSquash = this.reducedMotion ? 0 : 1; return true; }
  setSurface(s) { const t = s ? 1 : 0; return t !== this.surface && this.flip(); }
  move(d) { if (!this.alive || this.phase !== PHASE.PLAYING) return false; const n = Math.max(0, Math.min(2, this.lane + d)); if (n === this.lane) return false; this.lane = n; this.flipSquash = this.reducedMotion ? 0 : 0.55; return true; }
  activateSurge() {
    if (!this.alive || this.phase !== PHASE.PLAYING || this.surgeTimer > 0 || this.surgeMeter < 1) return false;
    this.surgeMeter = 0; this.surgeWasReady = false; this.surgeTimer = 4.0 + this.surgeLvl * 0.6;
    this.surgeCount++; this.bonusScore += 200; this.shake = this.reducedMotion ? 0 : 0.75; return true;
  }
  queueFlip() { if (this.phase === PHASE.PLAYING && this.bufTimer <= 0 && this.flip()) return; this.bufAct = 1; this.bufTimer = 0.15; }
  queueMove(d) { if (this.phase === PHASE.PLAYING && this.bufTimer <= 0 && this.move(d)) return; this.bufAct = d < 0 ? 2 : 3; this.bufTimer = 0.15; }
  queueSetSurface(s) { const t = s ? 1 : 0; if (this.phase === PHASE.PLAYING && this.bufTimer <= 0 && this.setSurface(t)) return; this.bufAct = t ? 5 : 4; this.bufTimer = 0.15; }
  queueSurge() { if (this.phase === PHASE.PLAYING && this.activateSurge()) return; this.bufAct = 6; this.bufTimer = 0.15; }
  consumeBuffered() {
    if (this.bufTimer > 0 && this.bufAct) {
      const a = this.bufAct; this.bufAct = 0; this.bufTimer = 0;
      if (this.phase === PHASE.PLAYING) {
        if (a === 1) this.flip(); else if (a === 2) this.move(-1); else if (a === 3) this.move(1);
        else if (a === 4) this.setSurface(0); else if (a === 5) this.setSurface(1); else if (a === 6) this.activateSurge();
      } else { this.bufAct = a; this.bufTimer = 0.15; }
    }
  }
  spawnRow(z) {
    const inWH = this.anomalyPhase === APHASE.ACTIVE && this.anomalyType === ANOMALY.WORMHOLE;
    const inBH = this.anomalyPhase === APHASE.ACTIVE && this.anomalyType === ANOMALY.BLACKHOLE;
    if (this.patternRem <= 0 && !inWH && this.t > 6 && this.rng() < 0.25) {
      this.patternType = this.rng() < 0.5 ? 1 : 2; this.patternRem = 4; this.patternStep = 0;
    }
    if (inWH) { this.safeLane = (this.safeLane + 1) % 3; if (this.safeLane === 0) this.safeSurface = 1 - this.safeSurface; }
    else if (this.patternRem > 0) {
      if (this.patternType === 1) this.safeSurface = 1 - this.safeSurface;
      else this.safeLane = Math.max(0, Math.min(2, this.safeLane + (this.patternStep % 2 === 0 ? 1 : -1)));
      this.patternRem--; this.patternStep++;
    } else {
      const opts = [[this.safeLane, 1 - this.safeSurface], [this.safeLane, this.safeSurface]];
      if (this.safeLane > 0) opts.push([this.safeLane - 1, this.safeSurface]);
      if (this.safeLane < 2) opts.push([this.safeLane + 1, this.safeSurface]);
      const safe = opts[Math.floor(this.rng() * opts.length)];
      this.safeLane = safe[0]; this.safeSurface = safe[1];
    }
    const cells = [];
    for (let l = 0; l < 3; l++) for (let s = 0; s < 2; s++) if (l !== this.safeLane || s !== this.safeSurface) cells.push([l, s]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); const tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp; }
    let blocks = Math.min(this.mode === 3 ? 3 : 4, 2 + Math.floor(this.t / 15));
    if (inWH) blocks = 1; else if (inBH) blocks = 4;
    for (let i = 0; i < blocks; i++) {
      const y = cells[i][1] ? H - 0.8 : 0.8, bx = (cells[i][0] - 1) * LANE, r = this.rng();
      let k = KIND.BLOCK;
      if (this.t > 12 && i === 0 && r < 0.24) k = KIND.SWEEPER;
      else if (this.t > 8 && i === blocks - 1 && r < 0.28) k = KIND.PHASE_GATE;
      else if (this.t > 15 && i === 1 && r < 0.22) k = KIND.LASER_GATE;
      this.items.push({ id: this.nextId++, kind: k, x: bx, y, z, baseX: bx, rotY: 0, scale: 0.1, spawnAge: 0, sweepPhase: this.rng() * 6.283, aux: 0, surface: cells[i][1], active: true, dead: false, grazed: false });
    }
    const roll = this.rng(), py = this.safeSurface ? H - 0.7 : 0.7, px = (this.safeLane - 1) * LANE;
    if (inWH) this.items.push({ id: this.nextId++, kind: roll < 0.4 ? KIND.HYPER_RING : KIND.ORB, x: px, y: py, z, baseX: px, rotY: 0, scale: 0.1, spawnAge: 0, sweepPhase: 0, aux: 0, surface: this.safeSurface, active: true, dead: false, grazed: false });
    else if (roll < 0.44) this.items.push({ id: this.nextId++, kind: KIND.ORB, x: px, y: py, z, baseX: px, rotY: 0, scale: 0.1, spawnAge: 0, sweepPhase: 0, aux: 0, surface: this.safeSurface, active: true, dead: false, grazed: false });
    else if (roll < 0.56 && this.t > 5) this.items.push({ id: this.nextId++, kind: KIND.HYPER_RING, x: px, y: py, z, baseX: px, rotY: 0, scale: 0.1, spawnAge: 0, sweepPhase: 0, aux: 0, surface: this.safeSurface, active: true, dead: false, grazed: false });
    else if (roll < 0.74 && this.t > 2.5) {
      const pk = [KIND.SHIELD, KIND.SLOWMO, KIND.MAGNET, KIND.PHASE_DASH, KIND.DOUBLE_SCORE, KIND.SURGE_CELL][Math.floor(this.rng() * 6)];
      this.items.push({ id: this.nextId++, kind: pk, x: px, y: py, z, baseX: px, rotY: 0, scale: 0.1, spawnAge: 0, sweepPhase: 0, aux: 0, surface: this.safeSurface, active: true, dead: false, grazed: false });
    }
  }
  compactItems() {
    let i = 0;
    while (i < this.items.length) {
      if (this.items[i].dead || this.items[i].z > 11) { this.items[i] = this.items[this.items.length - 1]; this.items.pop(); } else i++;
    }
  }
  runAutopilot() {
    let rowZ = -1e9;
    for (const it of this.items) if (!it.dead && it.active && isHazardKind(it.kind) && it.z < 1.2 && it.z > rowZ) rowZ = it.z;
    if (rowZ < -1e8) return;
    const taken = [[false, false], [false, false], [false, false]];
    for (const it of this.items) if (!it.dead && it.active && isHazardKind(it.kind) && Math.abs(it.z - rowZ) < 0.02) taken[Math.max(0, Math.min(2, Math.round(it.baseX / LANE) + 1))][it.surface ? 1 : 0] = true;
    let bL = this.lane, bS = this.surface, bC = 99;
    for (let l = 0; l < 3; l++) for (let s = 0; s < 2; s++) if (!taken[l][s]) { const c = Math.abs(l - this.lane) + (s !== this.surface ? 1 : 0); if (c < bC) { bC = c; bL = l; bS = s; } }
    this.setSurface(bS); if (bL !== this.lane) this.move(bL > this.lane ? 1 : -1);
  }
  updateAnomaly(dt) {
    let ev = 0;
    if (this.phase !== PHASE.PLAYING) {
      this.tunnelRoundness += (0 - this.tunnelRoundness) * Math.min(1, dt * 6);
      this.tunnelBendX += (0 - this.tunnelBendX) * Math.min(1, dt * 6);
      this.tunnelBendY += (0 - this.tunnelBendY) * Math.min(1, dt * 6);
      this.portalGateOpen = Math.max(0, this.portalGateOpen - dt * 4);
      this.warpIntensity = Math.max(0, this.warpIntensity - dt * 4);
      return 0;
    }
    if (this.anomalyPhase === APHASE.NONE && this.score() >= this.nextAnomalyScore) {
      this.nextAnomalyScore += 750;
      this.anomalyType = (this.anomalyIndex % 2 === 0) ? ANOMALY.WORMHOLE : ANOMALY.BLACKHOLE;
      this.anomalyIndex++; this.anomalyPhase = APHASE.TELEGRAPH; this.anomalyTimer = 0.85;
      this.anomalyDuration = this.anomalyType === ANOMALY.BLACKHOLE ? 10.0 : 9.2;
      this.portalGateZ = -86; this.portalGateOpen = 0.05;
      ev |= EV.ANOMALY_TELEGRAPH;
    }
    if (this.anomalyPhase === APHASE.TELEGRAPH) {
      this.anomalyTimer -= dt;
      const u = Math.max(0, Math.min(1, 1 - this.anomalyTimer / 0.85));
      const su = u * u * (3 - 2 * u);
      this.portalGateOpen = Math.min(1, su * 1.35);
      this.portalGateZ = -86 + su * 90;
      this.tunnelRoundness += (0.45 * su - this.tunnelRoundness) * Math.min(1, dt * 8);
      this.warpIntensity += (0.55 * su - this.warpIntensity) * Math.min(1, dt * 8);
      if (this.anomalyTimer <= 0) {
        this.anomalyPhase = APHASE.ACTIVE; this.anomalyTimer = this.anomalyDuration;
        this.portalGateOpen = 0; this.portalGateZ = -120;
        this.invulnTimer = Math.max(this.invulnTimer, 0.9); this.shake = this.reducedMotion ? 0 : 0.85;
        ev |= EV.ANOMALY_ENTER;
      }
    } else if (this.anomalyPhase === APHASE.ACTIVE) {
      this.anomalyTimer -= dt;
      this.tunnelRoundness += (1.0 - this.tunnelRoundness) * Math.min(1, dt * 8.5);
      this.warpIntensity += (1.0 - this.warpIntensity) * Math.min(1, dt * 6.5);
      if (this.anomalyTimer <= 0.95) {
        const eu = Math.max(0, Math.min(1, 1 - this.anomalyTimer / 0.95));
        const seu = eu * eu * (3 - 2 * eu);
        this.portalGateOpen = Math.min(1, seu * 1.4);
        this.portalGateZ = -86 + seu * 90;
      } else { this.portalGateOpen = 0; this.portalGateZ = -120; }
      if (!this.reducedMotion) {
        if (this.anomalyType === ANOMALY.WORMHOLE) {
          this.tunnelBendX += (Math.sin(this.t * 1.05) * 0.78 - this.tunnelBendX) * Math.min(1, dt * 4.5);
          this.tunnelBendY += (Math.cos(this.t * 0.78) * 0.46 - this.tunnelBendY) * Math.min(1, dt * 4.5);
          this.tunnelTwist = (this.tunnelTwist + 1.65 * dt) % 6.283185;
        } else {
          this.tunnelBendX += (Math.sin(this.t * 0.6) * 0.28 - this.tunnelBendX) * Math.min(1, dt * 3.5);
          this.tunnelBendY += (Math.cos(this.t * 0.5) * 0.22 - this.tunnelBendY) * Math.min(1, dt * 3.5);
          this.tunnelTwist = (this.tunnelTwist - 1.15 * dt) % 6.283185;
        }
      }
      if (this.anomalyTimer <= 0) {
        this.anomalyPhase = APHASE.EJECT; this.anomalyTimer = 0.45;
        this.portalGateOpen = 0; this.portalGateZ = -120;
        this.invulnTimer = Math.max(this.invulnTimer, 0.9); this.shake = this.reducedMotion ? 0 : 0.7;
        if (this.anomalyType === ANOMALY.BLACKHOLE) { this.blackHolesCleared++; this.bonusScore += 500; ev |= this.addSurgeCharge(1.0); }
        else { this.wormholesCleared++; this.bonusScore += 250; }
        ev |= EV.ANOMALY_COMPLETE;
      }
    } else if (this.anomalyPhase === APHASE.EJECT) {
      this.anomalyTimer -= dt;
      this.tunnelRoundness += (0 - this.tunnelRoundness) * Math.min(1, dt * 9.5);
      this.tunnelBendX += (0 - this.tunnelBendX) * Math.min(1, dt * 9.5);
      this.tunnelBendY += (0 - this.tunnelBendY) * Math.min(1, dt * 9.5);
      this.warpIntensity += (0 - this.warpIntensity) * Math.min(1, dt * 7.5);
      if (this.anomalyTimer <= 0) { this.anomalyPhase = APHASE.NONE; this.anomalyType = ANOMALY.NONE; this.tunnelRoundness = this.tunnelBendX = this.tunnelBendY = this.warpIntensity = 0; }
    } else {
      this.tunnelRoundness += (0 - this.tunnelRoundness) * Math.min(1, dt * 6);
      this.tunnelBendX += (0 - this.tunnelBendX) * Math.min(1, dt * 6);
      this.tunnelBendY += (0 - this.tunnelBendY) * Math.min(1, dt * 6);
      this.warpIntensity += (0 - this.warpIntensity) * Math.min(1, dt * 5);
      this.portalGateOpen = 0;
    }
    return ev;
  }
  updateCam(dt, flow) {
    const targetRoll = this.surface ? Math.PI : 0;
    if (this.reducedMotion) { this.camRoll = targetRoll; this.camRollVel = 0; this.camBank = 0; this.shake = 0; }
    else {
      this.camRollVel += (135 * (targetRoll - this.camRoll) - 23 * this.camRollVel) * dt;
      this.camRoll += this.camRollVel * dt;
      this.camBank += (-this.px * 0.034 - this.camBank) * Math.min(1, dt * 11);
      this.shake = Math.max(0, this.shake - dt * 2.0);
    }
    const aFov = this.warpIntensity * (this.anomalyType === ANOMALY.WORMHOLE ? 15 : 10);
    const targetFov = this.computeBaseFov() + aFov + (this.slowTimer > 0 ? -6.5 : 0) + (this.dashTimer > 0 ? 8.5 : 0) + (this.surgeTimer > 0 ? 10.5 : 0) + (flow - 14.5) * 0.42;
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 4.5);
    const nb = Math.floor(this.score() / 850) % BIOMES.length;
    if (nb !== this.biomeIndex) { this.biomeIndex = nb; this.biomeBlend = 0; } else this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.85);
  }
  updateGhost(dt) {
    if (!this.ghostActive || !this.ghostSamples.length) return;
    while (this.ghostCursor + 1 < this.ghostSamples.length && this.ghostSamples[this.ghostCursor + 1].t <= this.t) this.ghostCursor++;
    if (this.ghostCursor + 1 < this.ghostSamples.length) {
      const a = this.ghostSamples[this.ghostCursor], b = this.ghostSamples[this.ghostCursor + 1];
      const u = Math.max(0, Math.min(1, (this.t - a.t) / Math.max(0.0001, b.t - a.t)));
      this.ghostX = a.x + (b.x - a.x) * u; this.ghostY = a.y + (b.y - a.y) * u; this.ghostRoll = a.roll + (b.roll - a.roll) * u;
    } else { const last = this.ghostSamples[this.ghostSamples.length - 1]; this.ghostX = last.x; this.ghostY = last.y; this.ghostRoll = last.roll; if (this.t > last.t + dt) this.ghostActive = false; }
  }
  step(dt) {
    let ev = 0;
    if (this.phase !== PHASE.COUNTDOWN && this.bufTimer > 0) { this.bufTimer = Math.max(0, this.bufTimer - dt); if (!this.bufTimer) this.bufAct = 0; }
    if (this.phase === PHASE.PAUSED) { this.packHud(); return 0; }
    if (this.phase === PHASE.COUNTDOWN) {
      this.countdownTimer -= dt; const fl = this.flowSpeed(); this.tunnelScroll = (this.tunnelScroll + fl * dt) % 4;
      this.updateCam(dt, fl); if (this.countdownTimer <= 0) { this.countdownTimer = 0; this.phase = PHASE.PLAYING; this.consumeBuffered(); }
      this.packHud(); return 0;
    }
    if (this.phase === PHASE.MENU) {
      if (!this.alive || this.t > 75) this.reset(Math.floor(this.t * 1000) + 101);
      this.phase = PHASE.MENU; this.t += dt; this.speed = this.effSpeed = 12.8; this.dist += this.effSpeed * dt;
      this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 16);
      this.py += ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 14);
      this.spawnTimer -= dt; if (this.spawnTimer <= 0) { this.spawnRow(SPAWN_Z); this.spawnTimer = 0.90; }
      this.runAutopilot();
      for (const it of this.items) {
        it.z += this.effSpeed * dt; it.spawnAge += dt; it.scale = Math.min(1, 0.15 + it.spawnAge * 3.6);
        if (it.kind === KIND.PHASE_GATE) it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
        else if (it.kind === KIND.SWEEPER) it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.72;
        else if (it.kind === KIND.LASER_GATE) { it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30)); it.active = it.aux > 0.35; }
        else if (it.kind !== KIND.BLOCK) it.rotY += dt * 2.8;
      }
      this.compactItems(); this.updateAnomaly(dt); this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4;
      this.updateCam(dt, this.flowSpeed()); this.packHud(); return 0;
    }
    if (this.phase === PHASE.GAMEOVER) { this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4; this.updateCam(dt, this.flowSpeed()); this.packHud(); return 0; }
    if (this.hitstopTimer > 0) { this.hitstopTimer = Math.max(0, this.hitstopTimer - dt); this.updateCam(dt, this.flowSpeed()); this.packHud(); return 0; }

    const prevSurge = this.surgeCount; this.consumeBuffered(); if (this.surgeCount > prevSurge) ev |= EV.SURGE_START;
    this.t += dt;
    this.slowTimer = Math.max(0, this.slowTimer - dt); this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt); this.doubleTimer = Math.max(0, this.doubleTimer - dt);
    this.surgeTimer = Math.max(0, this.surgeTimer - dt); this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboTimer > 0) { this.comboTimer = Math.max(0, this.comboTimer - dt); if (!this.comboTimer) this.combo = 0; }
    this.flipSquash = Math.max(0, this.flipSquash - dt * 6.5);
    if (this.mode === 3 && this.shieldCharges < this.maxShieldCharges()) {
      this.zenShieldRegen += dt; if (this.zenShieldRegen >= 8) { this.zenShieldRegen = 0; this.shieldCharges++; ev |= EV.SHIELD_PICKUP; }
    }
    ev |= this.updateAnomaly(dt);

    const maxSpd = this.mode === 2 ? 40 : this.mode === 3 ? 26 : 35;
    const startSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5;
    const accel = this.mode === 2 ? 0.42 : this.mode === 3 ? 0.22 : 0.33;
    this.speed = Math.min(maxSpd, startSpd + this.t * accel);
    let ts = this.surgeTimer > 0 ? 1.55 : this.dashTimer > 0 ? 1.75 : this.slowTimer > 0 ? 0.56 : 1;
    if (this.anomalyPhase === APHASE.TELEGRAPH) ts *= (1 + this.warpIntensity * 0.28);
    else if (this.anomalyPhase === APHASE.ACTIVE) ts *= (this.anomalyType === ANOMALY.WORMHOLE ? 1.45 : 1.30);
    this.effSpeed = this.speed * ts; this.dist += this.effSpeed * dt;
    this.tunnelScroll = (this.tunnelScroll + this.effSpeed * dt) % 4;
    const flipResp = (this.anomalyPhase === APHASE.ACTIVE && this.anomalyType === ANOMALY.BLACKHOLE) ? 12.5 : 16.5;
    this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 19);
    this.py += ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * flipResp);
    this.spawnTimer -= dt * ts;
    if (this.spawnTimer <= 0) { this.spawnRow(SPAWN_Z); this.spawnTimer = Math.max(this.mode === 2 ? 0.54 : 0.6, 1.02 - this.t * 0.0055); }

    const magZ = -28 - this.magLvl * 4.5, magPull = 12 + this.magLvl * 2.2, magOn = this.magnetTimer > 0 || this.surgeTimer > 0;
    for (const it of this.items) {
      it.z += this.effSpeed * dt; it.spawnAge += dt; it.scale = Math.min(1, 0.15 + it.spawnAge * 3.6);
      if (it.kind === KIND.PHASE_GATE) it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
      else if (it.kind === KIND.SWEEPER) it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.72;
      else if (it.kind === KIND.LASER_GATE) { it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30)); it.active = it.aux > 0.35; }
      else if (it.kind !== KIND.BLOCK) { it.rotY += dt * 2.8; if (it.kind === KIND.HYPER_RING) it.aux = (this.t * 3) % 6.283; }
      if (it.dead) continue;
      if (magOn && (it.kind === KIND.ORB || it.kind === KIND.SURGE_CELL) && it.z > magZ && it.z < 1.5) {
        const p = Math.min(1, dt * magPull); it.x += (this.px - it.x) * p; it.y += (this.py - it.y) * p;
      }
      const haz = isHazardKind(it.kind);
      if (haz && it.active && !it.grazed && it.z > 0.4) {
        it.grazed = true;
        if (Math.abs(it.x - this.px) < 2.15 && Math.abs(it.y - this.py) < 1.85) { this.nearMisses++; this.bonusScore += 25; ev |= this.addSurgeCharge(0.12) | EV.NEAR_MISS; }
      }
      if (Math.abs(it.z) > 1.15) continue;
      if (haz) {
        if (!it.active || this.invulnTimer > 0) continue;
        const y0 = it.surface ? H - 1.6 : 0, y1 = it.surface ? H : 1.6, hx = it.kind === KIND.LASER_GATE ? 1.06 : 1.0;
        if (Math.abs(it.x - this.px) < hx && this.py + 0.32 > y0 && this.py - 0.32 < y1 && Math.abs(it.z) < 0.72) {
          if (this.surgeTimer > 0 || this.dashTimer > 0) {
            it.dead = true; this.bonusScore += this.surgeTimer > 0 ? 100 : 75;
            this.hitstopTimer = this.reducedMotion ? 0 : 0.028; this.shake = this.reducedMotion ? 0 : 0.45;
            ev |= EV.SHIELD_BREAK | EV.SMASH;
          } else if (this.shieldCharges > 0) {
            this.shieldCharges--; this.shieldSaves++; this.invulnTimer = 0.65; it.dead = true;
            this.hitstopTimer = this.reducedMotion ? 0 : 0.045; this.shake = this.reducedMotion ? 0 : 0.85;
            ev |= EV.SHIELD_BREAK;
          } else {
            this.alive = false; this.phase = PHASE.GAMEOVER; this.shake = this.reducedMotion ? 0 : 1.15;
            if (this.score() > this.bestScore) { this.bestScore = this.score(); this.isNewBest = true; }
            ev |= EV.DIED; break;
          }
        }
      } else if (Math.abs(it.x - this.px) < 1.25 && Math.abs(it.y - this.py) < 1.25 && Math.abs(it.z) < 1.05) {
        it.dead = true;
        const sm = (this.doubleTimer > 0 ? 2 : 1) * (this.surgeTimer > 0 ? 2 : 1);
        if (it.kind === KIND.ORB) { this.orbs++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.comboTimer = 3.3; this.bonusScore += 50 * Math.min(6, 1 + Math.floor(this.combo / 3)) * sm; ev |= this.addSurgeCharge(0.08) | EV.ORB; }
        else if (it.kind === KIND.HYPER_RING) { this.ringsPassed++; this.combo += 2; this.maxCombo = Math.max(this.maxCombo, this.combo); this.comboTimer = 3.5; this.bonusScore += 150 * sm; ev |= this.addSurgeCharge(0.25) | EV.HYPER_RING; }
        else if (it.kind === KIND.SURGE_CELL) { this.bonusScore += 120 * sm; ev |= this.addSurgeCharge(0.45) | EV.SURGE_PICKUP; }
        else if (it.kind === KIND.SHIELD) { this.shieldCharges = Math.min(this.maxShieldCharges(), this.shieldCharges + 1); this.bonusScore += 100; ev |= EV.SHIELD_PICKUP; }
        else if (it.kind === KIND.SLOWMO) { this.slowTimer = 4.5 + this.slowLvl * 0.8; this.bonusScore += 100; ev |= EV.SLOWMO_PICKUP; }
        else if (it.kind === KIND.MAGNET) { this.magnetTimer = 6.5 + this.magLvl * 1.0; this.bonusScore += 100; ev |= EV.MAGNET_PICKUP; }
        else if (it.kind === KIND.PHASE_DASH) { this.dashTimer = 2.5; this.bonusScore += 150; ev |= EV.DASH_PICKUP; }
        else if (it.kind === KIND.DOUBLE_SCORE) { this.doubleTimer = 8.0; this.bonusScore += 120; ev |= EV.DOUBLE_PICKUP; }
      }
    }
    this.compactItems();
    const sc = this.score();
    if (sc > this.bestScore) { this.bestScore = sc; this.isNewBest = true; }
    const ms = Math.floor(sc / 850); if (ms > this.lastMilestone) { this.lastMilestone = ms; ev |= EV.BIOME_SHIFT; }
    const prevA = this.achMask;
    if (this.orbs >= 1) this.achMask |= 1 << 0; if (this.combo >= 10) this.achMask |= 1 << 1;
    if (this.nearMisses >= 5) this.achMask |= 1 << 2; if (sc >= 1000) this.achMask |= 1 << 3;
    if (sc >= 5000) this.achMask |= 1 << 4; if (this.shieldSaves >= 1) this.achMask |= 1 << 5;
    if (this.combo >= 25) this.achMask |= 1 << 6; if (sc >= 15000) this.achMask |= 1 << 7;
    if (this.surgeCount >= 1) this.achMask |= 1 << 8; if (this.ringsPassed >= 5) this.achMask |= 1 << 9;
    if (this.wormholesCleared >= 1) this.achMask |= 1 << 10; if (this.blackHolesCleared >= 1) this.achMask |= 1 << 11;
    if (this.achMask !== prevA) ev |= EV.ACHIEVEMENT;
    this.updateGhost(dt); this.updateCam(dt, this.flowSpeed()); this.packHud();
    return ev;
  }
  packItems() {
    const n = Math.min(256, this.items.length);
    for (let i = 0; i < n; i++) {
      const it = this.items[i], o = i * ITEM_STRIDE;
      this.packed[o] = it.id; this.packed[o + 1] = it.kind; this.packed[o + 2] = it.x; this.packed[o + 3] = it.y;
      this.packed[o + 4] = it.z; this.packed[o + 5] = it.rotY; this.packed[o + 6] = it.scale;
      this.packed[o + 7] = it.active ? 1 : 0; this.packed[o + 8] = it.aux; this.packed[o + 9] = it.surface;
    }
    return n;
  }
  packHud() {
    const slowCap = 4.5 + this.slowLvl * 0.8, magCap = 6.5 + this.magLvl * 1.0, surgeCap = 4.0 + this.surgeLvl * 0.6;
    const h = this.hud;
    h[0] = this.phase; h[1] = this.score(); h[2] = this.bestScore; h[3] = this.orbs;
    h[4] = this.effSpeed; h[5] = this.effSpeed / 14.5; h[6] = this.combo; h[7] = this.comboTimer / 3.3;
    h[8] = this.shieldCharges > 0 ? 1 : 0; h[9] = this.slowTimer; h[10] = Math.min(1, this.slowTimer / slowCap);
    h[11] = this.magnetTimer; h[12] = Math.min(1, this.magnetTimer / magCap);
    h[13] = this.px; h[14] = this.py; h[15] = this.camRoll; h[16] = this.camBank; h[17] = this.camFov;
    h[18] = this.shake; h[19] = this.flipSquash; h[20] = this.tunnelScroll; h[21] = this.biomeIndex; h[22] = this.biomeBlend;
    h[23] = this.countdownTimer; h[24] = this.dashTimer; h[25] = Math.min(1, this.dashTimer / 2.5);
    h[26] = this.doubleTimer; h[27] = Math.min(1, this.doubleTimer / 8.0);
    h[28] = this.ghostActive ? 1 : 0; h[29] = this.ghostX; h[30] = this.ghostY; h[31] = this.ghostRoll;
    h[32] = this.surgeMeter; h[33] = this.surgeTimer; h[34] = Math.min(1, this.surgeTimer / surgeCap);
    h[35] = this.shieldCharges; h[36] = this.maxShieldCharges(); h[37] = this.invulnTimer;
    h[38] = this.dynamicResScale; h[39] = this.recommendedTier; h[40] = this.avgFrameMs;
    h[41] = this.ringsPassed; h[42] = this.mode; h[43] = this.dist;
    h[44] = this.anomalyType; h[45] = this.anomalyPhase;
    h[46] = this.anomalyPhase === APHASE.ACTIVE ? Math.max(0, Math.min(1, this.anomalyTimer / Math.max(0.1, this.anomalyDuration))) : 0;
    h[47] = this.tunnelRoundness; h[48] = this.tunnelBendX; h[49] = this.tunnelBendY; h[50] = this.tunnelTwist; h[51] = this.portalGateZ; h[52] = this.portalGateOpen; h[53] = this.warpIntensity;
    return HUD_STRIDE;
  }
}

// DOM bindings
const ui = {
  score: $("uiScore"), high: $("uiHigh"), orbs: $("uiBank"), speed: $("uiSpeed"),
  lblScore: $("lblScore"), lblBest: $("lblBest"), lblBank: $("lblBank"), lblSpeed: $("lblSpeed"),
  overlay: $("modalOverlay"), optsOverlay: $("optsOverlay"),
  tag: $("modalTag"), title: $("modalTitle"), desc: $("modalDesc"), start: $("startBtn"), shareSeedBtn: $("shareSeedBtn"),
  modeStrip: $("modeStrip"),
  cleanViewBtn: $("cleanViewBtn"), fsBtn: $("fsBtn"),
  mute: $("muteBtn"), iconSoundOn: $("iconSoundOn"), iconSoundOff: $("iconSoundOff"), soundStateLabel: $("soundStateLabel"),
  volumeSlider: $("volumeSlider"), volPercent: $("volPercent"), sfxToggleBtn: $("sfxToggleBtn"), synthMusicBtn: $("synthMusicBtn"),
  optsBtn: $("optsBtn"), closeOptsBtn: $("closeOptsBtn"), pause: $("pauseBtn"),
  badgeSurge: $("badgeSurge"), surgeLabel: $("surgeLabel"), barSurge: $("barSurge"),
  badgeShield: $("badgeShield"), shieldLabel: $("shieldLabel"),
  badgeSlowMo: $("badgeSlowMo"), barSlowMo: $("barSlowMo"),
  badgeMagnet: $("badgeMagnet"), barMagnet: $("barMagnet"),
  badgeDash: $("badgeDash"), barDash: $("barDash"),
  badgeDouble: $("badgeDouble"), barDouble: $("barDouble"),
  comboBadge: $("comboBadge"), comboText: $("comboText"),
  slowmoTint: $("slowmoTint"), dashTint: $("dashTint"), surgeTint: $("surgeTint"),
  anomalyTint: $("anomalyTint"), anomalyFlash: $("anomalyFlash"),
  anomalyBanner: $("anomalyBanner"), anomalyLabel: $("anomalyLabel"), anomalyBar: $("anomalyBar"),
  countdown: $("countdownBanner"), callout: $("floatingCallout"),
  touchZones: $("touchZones"), dpadOverlay: $("dpadOverlay"),
  btnDpadLeft: $("btnDpadLeft"), btnDpadRight: $("btnDpadRight"), btnDpadFlip: $("btnDpadFlip"),
  surgeFab: $("surgeFab"), telemetryPill: $("telemetryPill"),
  arcHud: $("arcHud"), arcSpeedPath: $("arcSpeedPath"), arcSurgePath: $("arcSurgePath"), arcMach: $("arcMach"), arcSub: $("arcSub"),
  flipHint: $("flipHintKey"), laneHint: $("laneHintKey"), surgeHint: $("surgeHintKey"),
  flipHintDesc: $("flipHintDesc"), laneHintDesc: $("laneHintDesc"), surgeHintDesc: $("surgeHintDesc"),
  upgradeBankVal: $("upgradeBankVal"), skinsBankVal: $("skinsBankVal"),
  lvlShield: $("lvlShield"), buyShieldBtn: $("buyShieldBtn"),
  lvlSlow: $("lvlSlow"), buySlowBtn: $("buySlowBtn"),
  lvlMag: $("lvlMag"), buyMagBtn: $("buyMagBtn"),
  lvlSurge: $("lvlSurge"), buySurgeBtn: $("buySurgeBtn"),
  chassisPills: $("chassisPills"), trailPills: $("trailPills"),
  achGrid: $("achGrid"), lifeStats: $("lifeStats"), historyList: $("historyList"),
  langPills: $("langPills"), tierPills: $("tierPills"), touchModePills: $("touchModePills"),
  drsToggleBtn: $("drsToggleBtn"), ghostToggleBtn: $("ghostToggleBtn"),
  motionToggleBtn: $("motionToggleBtn"), telemetryToggleBtn: $("telemetryToggleBtn"),
  swipeSlider: $("swipeSlider"), swipeVal: $("swipeVal"),
};

const sfx = new SoundEffects();
const canvas = $("gameCanvas"), box = $("viewport-container");
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !Platform.isMobile, alpha: false, stencil: false, powerPreference: "high-performance" }); }
catch (_) { try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch (__) {} }

const scene = new THREE.Scene();
const bgColorObj = new THREE.Color(BIOMES[0].bg);
scene.background = bgColorObj;
scene.fog = new THREE.FogExp2(BIOMES[0].bg, 0.0145);

const cam = new THREE.PerspectiveCamera(72, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 180);

// === PHASE A: HDR ACES FILMIC + PMREM IBL ENVIRONMENT ===
if (renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  } catch (_) {}
}

scene.add(new THREE.AmbientLight(0xd8c8ff, 0.55));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.15); keyLight.position.set(4, 10, 8); scene.add(keyLight);
const thrusterLight = new THREE.PointLight(0x35f0c8, 3.8, 16, 1.6); scene.add(thrusterLight);
const impactLight = new THREE.PointLight(0xff3d7f, 0, 22, 1.5); scene.add(impactLight);

// === PROCEDURAL PBR TEXTURES (Wet Obsidian Track + Armored Hazard Chevrons) ===
function makeTrackTextures() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0b0818"; ctx.fillRect(0, 0, 512, 512);
  // Wet brushed obsidian panel grid
  ctx.strokeStyle = "rgba(169, 139, 255, 0.24)"; ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  // Lane divider neon guide strips
  ctx.fillStyle = "rgba(53, 240, 200, 0.32)";
  ctx.fillRect(168, 0, 4, 512); ctx.fillRect(340, 0, 4, 512);
  // Subtle micro-tech circuit details
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  for (let y = 16; y < 512; y += 64) { ctx.fillRect(24, y, 92, 6); ctx.fillRect(396, y, 92, 6); }

  const r = document.createElement("canvas"); r.width = 256; r.height = 256;
  const rctx = r.getContext("2d");
  rctx.fillStyle = "#363636"; rctx.fillRect(0, 0, 256, 256); // Glossy wet base
  rctx.fillStyle = "#181818";
  for (let i = 0; i < 40; i++) rctx.fillRect((i * 53) % 256, (i * 97) % 256, 48, 22); // Wet reflection puddles

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 16);
  const rough = new THREE.CanvasTexture(r);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping; rough.repeat.set(2, 24);
  return { map, rough };
}

function makeHazardTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1a0a18"; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#ff3d7f"; ctx.lineWidth = 18;
  for (let i = -256; i < 512; i += 52) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
  }
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 240, 240);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const trackTex = makeTrackTextures();
const hazardTex = makeHazardTexture();

// === HDR POST-PROCESSING PIPELINE (UnrealBloomPass + Dynamic Chromatic Aberration) ===
let composer = null, bloomPass = null, chromaPass = null, postEnabled = false;
const ChromaShader = {
  uniforms: { tDiffuse: { value: null }, uAmount: { value: 0.0012 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmount; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5;
      float dist = length(d);
      vec2 off = d * dist * uAmount;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }`,
};

function initPostProcessing() {
  if (!renderer) return;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, cam));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.62, 0.35, 0.68);
    composer.addPass(bloomPass);
    chromaPass = new ShaderPass(ChromaShader);
    composer.addPass(chromaPass);
    postEnabled = true;
  } catch (_) {
    composer = null; postEnabled = false;
  }
}
initPostProcessing();

// === SCULPTED 3D CYBER-MEGASTRUCTURE TUNNEL + DISTANT SKYLINE ===
const tunnelGroup = new THREE.Group(); scene.add(tunnelGroup);
const tunnelMat = new THREE.LineBasicMaterial({ color: BIOMES[0].line, transparent: true, opacity: 0.68 });
const floorMats = [
  new THREE.MeshStandardMaterial({ color: BIOMES[0].floor, map: trackTex.map, roughnessMap: trackTex.rough, roughness: 0.24, metalness: 0.72, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
  new THREE.MeshStandardMaterial({ color: BIOMES[0].floor, map: trackTex.map, roughnessMap: trackTex.rough, roughness: 0.26, metalness: 0.72, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
];
const planeGeo = new THREE.PlaneGeometry(7.8, 128);
const floorMesh = new THREE.Mesh(planeGeo, floorMats[0]); floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(0, 0, -54); tunnelGroup.add(floorMesh);
const ceilMesh = new THREE.Mesh(planeGeo, floorMats[1]); ceilMesh.rotation.x = Math.PI / 2; ceilMesh.position.set(0, H, -54); tunnelGroup.add(ceilMesh);

// Sculpted Architectural Arch Pillars (Instanced) + Distant Cyber-Skyline Towers
const ARCH_COUNT = 26;
const archMat = new THREE.MeshStandardMaterial({ color: 0x16102b, metalness: 0.85, roughness: 0.28 });
const archInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 4.3, 0.42), archMat, ARCH_COUNT * 2);
archInst.frustumCulled = false; tunnelGroup.add(archInst);
const archDummy = new THREE.Object3D();
for (let i = 0; i < ARCH_COUNT; i++) {
  const z = 4 - i * 4.8;
  archDummy.position.set(-4.05, 2.0, z); archDummy.updateMatrix(); archInst.setMatrixAt(i * 2, archDummy.matrix);
  archDummy.position.set(4.05, 2.0, z); archDummy.updateMatrix(); archInst.setMatrixAt(i * 2 + 1, archDummy.matrix);
}
archInst.instanceMatrix.needsUpdate = true;

const SKY_COUNT = 44;
const skyMat = new THREE.MeshStandardMaterial({ color: 0x0d0820, emissive: 0x1b0f3b, emissiveIntensity: 0.75, metalness: 0.6, roughness: 0.4 });
const skylineInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 26, 2.6), skyMat, SKY_COUNT);
skylineInst.frustumCulled = false; tunnelGroup.add(skylineInst);
for (let i = 0; i < SKY_COUNT; i++) {
  const side = (i % 2 === 0) ? -1 : 1;
  const x = side * (11 + (i % 5) * 4.2), z = 8 - Math.floor(i / 2) * 5.8;
  archDummy.position.set(x, -2 + ((i * 7) % 10), z);
  archDummy.scale.set(1, 0.7 + ((i * 13) % 10) * 0.12, 1);
  archDummy.updateMatrix(); skylineInst.setMatrixAt(i, archDummy.matrix);
}
skylineInst.instanceMatrix.needsUpdate = true;

// 32 Morphing Rings (each ring has 16 perimeter segments interpolating smoothly between square and circle)
const RING_COUNT = 32, RING_SEGS = 16;
const ringPositions = new Float32Array(RING_COUNT * RING_SEGS * 2 * 3);
const ringGeo = new THREE.BufferGeometry();
ringGeo.setAttribute("position", new THREE.BufferAttribute(ringPositions, 3));
const morphRings = new THREE.LineSegments(ringGeo, tunnelMat);
scene.add(morphRings);

// Precompute unit square vs circle perimeter points centered at (0, 2)
const sqPts = [], ciPts = [];
for (let s = 0; s < RING_SEGS; s++) {
  const a = (s / RING_SEGS) * Math.PI * 2 + Math.PI / 8;
  const cx = Math.cos(a), cy = Math.sin(a);
  const m = Math.max(Math.abs(cx), Math.abs(cy));
  sqPts.push([ (cx / m) * 3.85, 2.0 + (cy / m) * 2.0 ]);
  ciPts.push([ cx * 4.1, 2.0 + cy * 3.15 ]);
}

function updateMorphTunnel(scroll, roundness, bendX, bendY, twist) {
  floorMesh.visible = roundness < 0.85; ceilMesh.visible = roundness < 0.85;
  archInst.visible = roundness < 0.65;
  trackTex.map.offset.y = -scroll * 0.25;
  floorMats[0].opacity = 0.34 * (1 - roundness); floorMats[1].opacity = 0.34 * (1 - roundness);
  tunnelGroup.position.z = scroll;

  let idx = 0;
  for (let r = 0; r < RING_COUNT; r++) {
    const z = 8 - r * 4 + scroll;
    const depth = Math.max(0, -z) / 96;
    const d2 = depth * depth;
    const ox = bendX * d2 * 18.0;
    const oy = bendY * d2 * 12.0;
    const rot = twist * (0.35 + depth * 1.4) * roundness;
    const cr = Math.cos(rot), sr = Math.sin(rot);

    for (let s = 0; s < RING_SEGS; s++) {
      const n = (s + 1) % RING_SEGS;
      const x1 = sqPts[s][0] + (ciPts[s][0] - sqPts[s][0]) * roundness;
      const y1 = (sqPts[s][1] + (ciPts[s][1] - sqPts[s][1]) * roundness) - 2.0;
      const x2 = sqPts[n][0] + (ciPts[n][0] - sqPts[n][0]) * roundness;
      const y2 = (sqPts[n][1] + (ciPts[n][1] - sqPts[n][1]) * roundness) - 2.0;

      ringPositions[idx++] = x1 * cr - y1 * sr + ox;
      ringPositions[idx++] = x1 * sr + y1 * cr + 2.0 + oy;
      ringPositions[idx++] = z;
      ringPositions[idx++] = x2 * cr - y2 * sr + ox;
      ringPositions[idx++] = x2 * sr + y2 * cr + 2.0 + oy;
      ringPositions[idx++] = z;
    }
  }
  ringGeo.attributes.position.needsUpdate = true;
}

// === BLACK HOLE SINGULARITY + ACCRETION DISK + WORMHOLE PORTAL ===
const singularityGroup = new THREE.Group();
singularityGroup.position.set(0, 2, -76);
singularityGroup.visible = false;
scene.add(singularityGroup);
const bhShaderMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(0xff8a3d) }, uColorB: { value: new THREE.Color(0xf43f5e) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; varying vec2 vUv;
    void main(){
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      float a = atan(p.y, p.x);
      // Schwarzschild dark event horizon core
      if (r < 0.36) { gl_FragColor = vec4(0.005, 0.002, 0.012, 1.0); return; }
      // Hot gravitational lensing photon ring
      float photon = exp(-pow((r - 0.40) * 14.0, 2.0)) * 2.2;
      // Swirling volumetric accretion plasma
      float swirl = sin(a * 6.0 - uTime * 4.5 + r * 14.0) * 0.5 + 0.5;
      float swirl2 = cos(a * 3.0 + uTime * 3.2 - r * 10.0) * 0.5 + 0.5;
      float disk = exp(-pow((r - 0.56) * 4.8, 2.0)) * (0.55 + 0.45 * swirl * swirl2);
      float halo = exp(-pow((r - 0.72) * 3.5, 2.0)) * 0.45;
      vec3 col = mix(uColorB, uColorA, swirl) * (disk * 1.8 + halo) + vec3(1.0, 0.92, 0.8) * photon;
      float alpha = clamp(photon + disk + halo, 0.0, 1.0) * smoothstep(1.0, 0.78, r);
      gl_FragColor = vec4(col, alpha);
    }`,
});
const bhCore = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), bhShaderMat);
const bhDiskInner = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.28, 12, 48), new THREE.MeshBasicMaterial({ color: 0xffb938, transparent: true, opacity: 0.75 }));
const bhDiskOuter = new THREE.Mesh(new THREE.TorusGeometry(10.0, 0.18, 10, 48), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.55 }));
const whPortal = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 12, 48), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.92 }));
bhDiskInner.rotation.x = 1.18; bhDiskOuter.rotation.x = 1.24;
singularityGroup.add(bhCore, bhDiskInner, bhDiskOuter, whPortal);

// === 3D SWIRLING WARP PORTAL GATE (Opens ahead & rushes over camera on entry/exit!) ===
const portalGateGroup = new THREE.Group();
portalGateGroup.visible = false;
scene.add(portalGateGroup);
const portalOuterMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.95 });
const portalInnerMat = new THREE.MeshBasicMaterial({ color: 0xa98bff, transparent: true, opacity: 0.85, wireframe: true });
const portalDiscMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
const portalOuterRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.28, 12, 48), portalOuterMat);
const portalInnerRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.16, 10, 32), portalInnerMat);
const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(4.1, 32), portalDiscMat);
portalGateGroup.add(portalOuterRing, portalInnerRing, portalDisc);


// Speed streaks & particles
const TIER_CONFIG = [
  { dprCap: 1.0, particles: 200, streaks: 64 },
  { dprCap: 1.4, particles: 380, streaks: 110 },
  { dprCap: 1.85, particles: 560, streaks: 165 },
  { dprCap: 2.0, particles: 800, streaks: 220 },
];
const MAX_STREAKS = 220, MAX_PARTICLES = 800;
const sg = new THREE.BufferGeometry(), sp = new Float32Array(MAX_STREAKS * 3);
for (let i = 0; i < MAX_STREAKS; i++) { sp[i * 3] = (Math.random() - 0.5) * 14; sp[i * 3 + 1] = Math.random() * H; sp[i * 3 + 2] = -Math.random() * 110; }
sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
const streakMat = new THREE.PointsMaterial({ color: BIOMES[0].streak, size: 0.14, transparent: true, opacity: 0.72 });
scene.add(new THREE.Points(sg, streakMat));

const pg = new THREE.BufferGeometry(), pp = new Float32Array(MAX_PARTICLES * 3), pv = new Float32Array(MAX_PARTICLES * 3), pc = new Float32Array(MAX_PARTICLES * 3), life = new Float32Array(MAX_PARTICLES);
for (let i = 0; i < MAX_PARTICLES; i++) pp[i * 3 + 1] = -999;
pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
scene.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
let pi = 0, activeTier = Platform.initialTier, appliedDrs = 1.0;
const tmpCol = new THREE.Color();
function emit(x, y, z, vx, vy, vz, hex) {
  const cap = TIER_CONFIG[activeTier].particles, i = (pi++) % cap, k = i * 3;
  pp[k] = x; pp[k + 1] = y; pp[k + 2] = z; pv[k] = vx; pv[k + 1] = vy; pv[k + 2] = vz;
  tmpCol.setHex(hex); pc[k] = tmpCol.r; pc[k + 1] = tmpCol.g; pc[k + 2] = tmpCol.b; life[i] = 1;
}
function burst(x, y, n, hex, spd) {
  const count = Math.min(n, Math.floor(TIER_CONFIG[activeTier].particles * 0.35));
  for (let i = 0; i < count; i++) emit(x, y, 0, (Math.random() - 0.5) * spd, (Math.random() - 0.5) * spd, (Math.random() - 0.5) * spd, hex);
}

// === MULTI-PART NEXT-GEN STARFIGHTER ASSEMBLY + 3 HANGAR CHASSIS ===
const player = new THREE.Group(); scene.add(player);
const chassisGeos = [
  new THREE.ConeGeometry(0.32, 1.28, 6),      // OCTA -> Sleek Starfighter Nose
  new THREE.ConeGeometry(0.46, 1.18, 4),      // DELTA -> Heavy Interceptor
  new THREE.TorusKnotGeometry(0.26, 0.085, 40, 8), // VORTEX -> Quantum Core
];
const playerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x0f5c4e, emissiveIntensity: 0.55, metalness: 0.82, roughness: 0.18 });
const wingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x164e63, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.22 });
const canopyMat = new THREE.MeshStandardMaterial({ color: 0x020617, emissive: 0x35f0c8, emissiveIntensity: 0.35, metalness: 0.95, roughness: 0.08 });
const thrusterMat = new THREE.MeshBasicMaterial({ color: 0x35f0c8, transparent: true, opacity: 0.92 });

let coreMesh = new THREE.Mesh(chassisGeos[0], playerMat);
coreMesh.rotation.x = -Math.PI / 2;
let coreEdge = new THREE.LineSegments(new THREE.EdgesGeometry(chassisGeos[0]), new THREE.LineBasicMaterial({ color: ACCENT.player, transparent: true, opacity: 0.75 }));
coreEdge.rotation.copy(coreMesh.rotation);

const wingGeo = new THREE.BoxGeometry(1.18, 0.06, 0.52);
const wingsMesh = new THREE.Mesh(wingGeo, wingMat); wingsMesh.position.set(0, -0.02, 0.18);
const canopyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), canopyMat);
canopyMesh.scale.set(0.85, 0.65, 1.6); canopyMesh.position.set(0, 0.14, -0.05);
const thrusterGeo = new THREE.ConeGeometry(0.11, 0.55, 10);
const thrusterL = new THREE.Mesh(thrusterGeo, thrusterMat); thrusterL.rotation.x = Math.PI / 2; thrusterL.position.set(-0.22, -0.02, 0.66);
const thrusterR = new THREE.Mesh(thrusterGeo, thrusterMat); thrusterR.rotation.x = Math.PI / 2; thrusterR.position.set(0.22, -0.02, 0.66);
player.add(coreMesh, coreEdge, wingsMesh, canopyMesh, thrusterL, thrusterR);

function applyChassisSkin(idx) {
  const g = chassisGeos[idx % chassisGeos.length];
  coreMesh.geometry = g;
  coreEdge.geometry.dispose();
  coreEdge.geometry = new THREE.EdgesGeometry(g);
  const isVortex = idx === 2;
  coreMesh.rotation.set(isVortex ? 0 : -Math.PI / 2, 0, 0);
  coreEdge.rotation.copy(coreMesh.rotation);
  wingsMesh.visible = !isVortex;
  canopyMesh.visible = !isVortex;
}

const shieldBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 1), new THREE.MeshBasicMaterial({ color: ACCENT.shield, wireframe: true, transparent: true, opacity: 0.55 }));
shieldBubble.visible = false; player.add(shieldBubble);
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.48, 28), new THREE.MeshBasicMaterial({ color: ACCENT.player, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
reticle.rotation.x = -Math.PI / 2; scene.add(reticle);
const ghostMesh = new THREE.Mesh(chassisGeos[0], new THREE.MeshBasicMaterial({ color: ACCENT.ghost, wireframe: true, transparent: true, opacity: 0.48 }));
ghostMesh.rotation.x = -Math.PI / 2; ghostMesh.visible = false; scene.add(ghostMesh);

// === PHASE B: 3D PHYSICAL SHATTER DEBRIS SYSTEM (64 Instanced PBR Shards) ===
const MAX_DEBRIS = 64;
const debrisInst = new THREE.InstancedMesh(
  new THREE.TetrahedronGeometry(0.22, 0),
  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x331122, metalness: 0.7, roughness: 0.25 }),
  MAX_DEBRIS
);
debrisInst.count = MAX_DEBRIS; debrisInst.frustumCulled = false; scene.add(debrisInst);
const debPos = new Float32Array(MAX_DEBRIS * 3), debVel = new Float32Array(MAX_DEBRIS * 3), debRot = new Float32Array(MAX_DEBRIS * 3), debLife = new Float32Array(MAX_DEBRIS);
const debDummy = new THREE.Object3D(), debCol = new THREE.Color();
let debPtr = 0;
for (let i = 0; i < MAX_DEBRIS; i++) { debDummy.position.set(0, -999, 0); debDummy.updateMatrix(); debrisInst.setMatrixAt(i, debDummy.matrix); }
debrisInst.instanceMatrix.needsUpdate = true;

function spawnShatter(x, y, z, count, hex, speed = 9) {
  debCol.setHex(hex);
  for (let i = 0; i < count; i++) {
    const idx = (debPtr++) % MAX_DEBRIS, k = idx * 3;
    debPos[k] = x + (Math.random() - 0.5) * 0.6;
    debPos[k + 1] = y + (Math.random() - 0.5) * 0.6;
    debPos[k + 2] = z + (Math.random() - 0.5) * 0.4;
    debVel[k] = (Math.random() - 0.5) * speed * 1.4;
    debVel[k + 1] = (Math.random() - 0.35) * speed * 1.2;
    debVel[k + 2] = (Math.random() - 0.2) * speed;
    debRot[k] = Math.random() * 6; debRot[k + 1] = Math.random() * 6; debRot[k + 2] = Math.random() * 6;
    debLife[idx] = 1.0;
    debrisInst.setColorAt(idx, debCol);
  }
  if (debrisInst.instanceColor) debrisInst.instanceColor.needsUpdate = true;
}

function updateDebris(dt, flow) {
  let any = false;
  for (let i = 0; i < MAX_DEBRIS; i++) {
    if (debLife[i] <= 0) continue;
    any = true;
    const k = i * 3;
    debLife[i] -= dt * 1.15;
    debPos[k] += debVel[k] * dt;
    debPos[k + 1] += debVel[k + 1] * dt;
    debPos[k + 2] += (debVel[k + 2] + flow * 0.45) * dt;
    debVel[k + 1] -= 9.5 * dt;
    debRot[k] += dt * 7; debRot[k + 1] += dt * 5;
    if (debLife[i] <= 0) { debDummy.position.set(0, -999, 0); debDummy.scale.set(0.001, 0.001, 0.001); }
    else {
      debDummy.position.set(debPos[k], debPos[k + 1], debPos[k + 2]);
      debDummy.rotation.set(debRot[k], debRot[k + 1], debRot[k + 2]);
      const sc = 0.4 + debLife[i] * 0.9;
      debDummy.scale.set(sc, sc, sc);
    }
    debDummy.updateMatrix();
    debrisInst.setMatrixAt(i, debDummy.matrix);
  }
  if (any) debrisInst.instanceMatrix.needsUpdate = true;
}

// === GPU INSTANCED MESH BATCHING (<= 8 draw calls total!) ===
const MAX_INST = 140;
const makeInst = (geo, mat) => {
  const im = new THREE.InstancedMesh(geo, mat, MAX_INST);
  im.count = 0; im.frustumCulled = false; scene.add(im); return im;
};
const instBlocks = makeInst(new THREE.BoxGeometry(1.5, 1.5, 1.25), new THREE.MeshStandardMaterial({ color: 0xffffff, map: hazardTex, emissive: 0x450a26, emissiveIntensity: 0.8, metalness: 0.62, roughness: 0.28 }));
const instLasers = makeInst(new THREE.BoxGeometry(1.75, 1.55, 0.38), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x881337, transparent: true, opacity: 0.85 }));
const instOrbs = makeInst(new THREE.OctahedronGeometry(0.38, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x664400, roughness: 0.2 }));
const instRings = makeInst(new THREE.TorusGeometry(0.62, 0.09, 10, 24), new THREE.MeshBasicMaterial({ color: ACCENT.hyperRing }));
const dummy = new THREE.Object3D();
const instCol = new THREE.Color();

// Engine wrapper
let wasmCore = null;
const fallbackCore = new JsFallbackCore();
const engine = {
  isWasm: () => Boolean(wasmCore),
  step: (dt) => wasmCore ? wasmCore._qgs_step(dt) : fallbackCore.step(dt),
  startRun: (seed, cd) => wasmCore ? wasmCore._qgs_start_run(seed, cd ? 1 : 0) : fallbackCore.startRun(seed, cd),
  pause: () => wasmCore ? wasmCore._qgs_pause() : fallbackCore.pause(),
  resume: () => wasmCore ? wasmCore._qgs_resume() : fallbackCore.resume(),
  enterMenu: () => wasmCore ? wasmCore._qgs_enter_menu() : fallbackCore.enterMenu(),
  queueFlip: () => wasmCore ? wasmCore._qgs_queue_flip() : fallbackCore.queueFlip(),
  queueMove: (d) => wasmCore ? wasmCore._qgs_queue_move(d) : fallbackCore.queueMove(d),
  queueSetSurface: (s) => wasmCore ? wasmCore._qgs_queue_set_surface(s) : fallbackCore.queueSetSurface(s),
  queueSurge: () => wasmCore ? wasmCore._qgs_queue_surge() : fallbackCore.queueSurge(),
  surface: () => wasmCore ? wasmCore._qgs_surface() : fallbackCore.surface,
  nearMisses: () => wasmCore ? wasmCore._qgs_near_misses() : fallbackCore.nearMisses,
  flipsCount: () => wasmCore ? wasmCore._qgs_flips_count() : fallbackCore.flipsCount,
  ringsPassed: () => wasmCore ? wasmCore._qgs_rings_passed() : fallbackCore.ringsPassed,
  achMask: () => wasmCore ? wasmCore._qgs_ach_mask() : fallbackCore.achMask,
  setBestScore: (b) => wasmCore ? wasmCore._qgs_set_best_score(b) : fallbackCore.setBestScore(b),
  setUpgrades: (sh, sl, mg, su) => wasmCore ? wasmCore._qgs_set_upgrades(sh, sl, mg, su) : fallbackCore.setUpgrades(sh, sl, mg, su),
  setGameMode: (m) => wasmCore ? wasmCore._qgs_set_game_mode(m) : fallbackCore.setGameMode(m),
  setQualityTier: (t) => wasmCore ? wasmCore._qgs_set_quality_tier(t) : fallbackCore.setQualityTier(t),
  setAutoQuality: (e) => wasmCore ? wasmCore._qgs_set_auto_quality(e ? 1 : 0) : fallbackCore.setAutoQuality(e),
  setControlMode: (m) => wasmCore ? wasmCore._qgs_set_control_mode(m) : 0,
  setSwipeThreshold: (px) => wasmCore ? wasmCore._qgs_set_swipe_threshold(px) : 0,
  setReducedMotion: (e) => wasmCore ? wasmCore._qgs_set_reduced_motion(e ? 1 : 0) : fallbackCore.setReducedMotion(e),
  setViewportAspect: (a) => wasmCore ? wasmCore._qgs_set_viewport_aspect(a) : fallbackCore.setViewportAspect(a),
  recordFrameMs: (ms) => wasmCore ? wasmCore._qgs_record_frame_ms(ms) : fallbackCore.recordFrameTelemetry(ms),
  clearGhost: () => wasmCore ? wasmCore._qgs_clear_ghost() : fallbackCore.clearGhost(),
  loadGhost(samples) {
    if (!Array.isArray(samples) || samples.length < 2) { this.clearGhost(); return; }
    try {
      const cap = (wasmCore && typeof wasmCore._qgs_ghost_xfer_cap === "function") ? wasmCore._qgs_ghost_xfer_cap() : 640;
      const count = Math.min(samples.length, cap);
      const flat = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const s = samples[i];
        if (!Array.isArray(s) || s.length < 4) continue;
        flat[i * 4] = Number(s[0]) || 0; flat[i * 4 + 1] = Number(s[1]) || 0;
        flat[i * 4 + 2] = Number(s[2]) || 0; flat[i * 4 + 3] = Number(s[3]) || 0;
      }
      if (wasmCore && typeof wasmCore._qgs_ghost_xfer_ptr === "function" && typeof wasmCore._qgs_commit_ghost === "function") {
        const ptr = wasmCore._qgs_ghost_xfer_ptr();
        wasmCore.HEAPF32.set(flat, ptr >> 2);
        wasmCore._qgs_commit_ghost(count);
      } else {
        fallbackCore.loadGhostFromPacked(flat);
      }
    } catch (_) {
      this.clearGhost();
    }
  },
  hudFloat32() {
    if (wasmCore) { wasmCore._qgs_pack_hud(); const base = wasmCore._qgs_hud_ptr() >> 2; return wasmCore.HEAPF32.subarray(base, base + HUD_STRIDE); }
    fallbackCore.packHud(); return fallbackCore.hud;
  },
  packItems() { return wasmCore ? wasmCore._qgs_pack_items() : fallbackCore.packItems(); },
  itemsBuffer() {
    if (wasmCore) return { f: wasmCore.HEAPF32, base: wasmCore._qgs_items_ptr() >> 2 };
    return { f: fallbackCore.packed, base: 0 };
  },
};

// Parse optional URL challenge seed (?seed=12345&mode=0)
const urlParams = new URLSearchParams(window.location.search);
let challengeSeed = urlParams.has("seed") ? (Number(urlParams.get("seed")) >>> 0) : null;
let lastRunSeed = 1;
let gameMode = urlParams.has("mode") ? Math.max(0, Math.min(3, Number(urlParams.get("mode")) | 0)) : 0;
let touchMode = SaveStore.get().touchMode || 0, reducedMotion = Platform.prefersReducedMotion, swipeThreshold = 34;
let lock = 0, lastCountdownSec = 0, calloutTimer = 0, ghostRecording = [], ghostRecTimer = 0;
let gameOverHandled = false, mouseParX = 0, mouseParY = 0, crashCamTimer = 0, impactFlash = 0;

const getLangPack = () => I18N[SaveStore.get().lang] || I18N.en;
const getDailySeed = () => { const d = new Date(); return (d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()) >>> 0; };
const currentPhase = () => engine.hudFloat32()[0] | 0;

function flashAnomaly() {
  if (reducedMotion) return;
  ui.anomalyFlash.classList.add("flash");
  requestAnimationFrame(() => requestAnimationFrame(() => ui.anomalyFlash.classList.remove("flash")));
}

function triggerCallout(text, color = "#35f0c8") {
  ui.callout.textContent = text; ui.callout.style.color = color;
  ui.callout.classList.remove("show"); void ui.callout.offsetWidth; ui.callout.classList.add("show");
  clearTimeout(calloutTimer); calloutTimer = setTimeout(() => ui.callout.classList.remove("show"), 1050);
}

function showModal(tag, title, descHtml, btnText, keepGuide = true, showShare = false) {
  ui.tag.textContent = tag; ui.title.textContent = title; ui.desc.innerHTML = descHtml;
  ui.start.textContent = btnText; $("powerupGuide").classList.toggle("hidden", !keepGuide);
  ui.shareSeedBtn.classList.toggle("hidden", !showShare);
  ui.overlay.classList.remove("hidden");
  document.body.classList.remove("clean-lobby");
}

function rumbleGamepad(strong = 0.4, weak = 0.4, duration = 90) {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (gp && gp.connected && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
        gp.vibrationActuator.playEffect("dual-rumble", { startDelay: 0, duration, weakMagnitude: weak, strongMagnitude: strong });
        break;
      }
    }
  } catch (_) {}
}

function applyLanguage() {
  const t = getLangPack();
  ui.lblScore.textContent = t.score; ui.lblBest.textContent = t.best; ui.lblBank.textContent = t.bank; ui.lblSpeed.textContent = t.speed;
  ui.flipHintDesc.textContent = t.flipDesc; ui.laneHintDesc.textContent = t.laneDesc; ui.surgeHintDesc.textContent = t.surgeDesc;
  if (currentPhase() === PHASE.MENU) { ui.desc.textContent = t.desc; ui.start.textContent = t.play; }
  for (const b of ui.langPills.querySelectorAll(".opt-pill")) b.classList.toggle("active", b.dataset.lang === SaveStore.get().lang);
}

function syncSoundUI() {
  const on = !sfx.muted && sfx.volume > 0;
  ui.iconSoundOn.classList.toggle("hidden", !on); ui.iconSoundOff.classList.toggle("hidden", on);
  ui.soundStateLabel.textContent = on ? "ON" : "OFF"; ui.mute.setAttribute("aria-pressed", String(!on));
  ui.volumeSlider.value = String(Math.round(sfx.volume * 100)); ui.volPercent.textContent = `${Math.round(sfx.volume * 100)}%`;
  ui.sfxToggleBtn.classList.toggle("active", sfx.sfxEnabled); ui.sfxToggleBtn.textContent = `SFX: ${sfx.sfxEnabled ? "ON" : "OFF"}`;
  ui.synthMusicBtn.classList.toggle("active", sfx.pulseEnabled); ui.synthMusicBtn.textContent = `SYNTH: ${sfx.pulseEnabled ? "ON" : "OFF"}`;
}

function refreshProgressionUI() {
  const s = SaveStore.get();
  ui.high.textContent = pad(s.bestScore); ui.orbs.textContent = String(s.orbBank);
  ui.upgradeBankVal.textContent = String(s.orbBank); ui.skinsBankVal.textContent = String(s.orbBank);
  const cfg = [["shield", ui.lvlShield, ui.buyShieldBtn, 50], ["slow", ui.lvlSlow, ui.buySlowBtn, 40], ["mag", ui.lvlMag, ui.buyMagBtn, 40], ["surge", ui.lvlSurge, ui.buySurgeBtn, 50]];
  for (const [k, lbl, btn, base] of cfg) {
    const lv = s.upgrades[k] || 0, cost = base * (lv + 1);
    lbl.textContent = `Lv.${lv}/5`; btn.textContent = lv >= 5 ? "MAX" : String(cost); btn.disabled = lv >= 5 || s.orbBank < cost;
  }
  const chLabels = ["OCTA", "DELTA", "VORTEX"], trLabels = ["MINT", "SOLAR", "PRISM"];
  for (const b of ui.chassisPills.querySelectorAll(".opt-pill")) {
    const idx = Number(b.dataset.chassis), owned = s.unlockedChassis[idx];
    b.textContent = owned ? chLabels[idx] : `${chLabels[idx]} (${CHASSIS_COSTS[idx]})`;
    b.classList.toggle("active", s.chassis === idx);
  }
  for (const b of ui.trailPills.querySelectorAll(".opt-pill")) {
    const idx = Number(b.dataset.trail), owned = s.unlockedTrails[idx];
    b.textContent = owned ? trLabels[idx] : `${trLabels[idx]} (${TRAIL_COSTS[idx]})`;
    b.classList.toggle("active", s.trail === idx);
  }
  ui.achGrid.innerHTML = ACHIEVEMENTS.map((a) => `<div class="ach-chip ${(s.achievements & a.mask) ? "unlocked" : ""}">${a.label}</div>`).join("");
  ui.lifeStats.innerHTML = `<div><span>RUNS</span><strong>${s.lifetime.runs}</strong></div><div><span>ORBS</span><strong>${s.lifetime.orbs}</strong></div><div><span>RINGS</span><strong>${s.lifetime.rings || 0}</strong></div><div><span>NEAR MISS</span><strong>${s.lifetime.nearMisses}</strong></div>`;
  ui.historyList.innerHTML = s.history.length ? s.history.map((r) => `<div class="hist-row"><span>${r.mode} &bull; ${r.ts}</span><strong>${pad(r.score)} (+${r.orbs})</strong></div>`).join("") : `<div class="hist-empty">No runs recorded yet.</div>`;
}

function applyQualityTier(tier) {
  activeTier = Math.max(0, Math.min(3, tier));
  const cfg = TIER_CONFIG[activeTier];
  const pr = Math.min(window.devicePixelRatio || 1, cfg.dprCap) * appliedDrs;
  if (renderer) renderer.setPixelRatio(pr);
  if (composer) { composer.setPixelRatio(pr); if (bloomPass) bloomPass.strength = activeTier >= 3 ? 0.72 : activeTier === 2 ? 0.56 : 0.38; }
  pg.setDrawRange(0, cfg.particles); sg.setDrawRange(0, cfg.streaks);
  engine.setQualityTier(activeTier);
  for (const btn of ui.tierPills.querySelectorAll(".opt-pill")) btn.classList.toggle("active", Number(btn.dataset.tier) === activeTier);
}

function applyTouchMode(mode) {
  touchMode = Math.max(0, Math.min(2, mode | 0));
  SaveStore.get().touchMode = touchMode; SaveStore.save();
  engine.setControlMode(touchMode);
  ui.touchZones.classList.toggle("hidden", !(Platform.isMobile && touchMode === 1));
  ui.dpadOverlay.classList.toggle("hidden", touchMode !== 2);
  if (Platform.isMobile) {
    ui.flipHint.textContent = touchMode === 2 ? "D-PAD FLIP" : touchMode === 1 ? "RIGHT TAP" : "TAP SCREEN";
    ui.laneHint.textContent = touchMode === 2 ? "D-PAD ← →" : touchMode === 1 ? "LEFT TAP" : "SWIPE ← →";
    ui.surgeHint.textContent = "⚡ SURGE BTN";
  } else {
    ui.flipHint.textContent = touchMode === 2 ? "D-PAD / SPACE" : touchMode === 1 ? "RIGHT / SPACE" : "SPACE / TAP";
    ui.laneHint.textContent = touchMode === 2 ? "D-PAD / ← →" : touchMode === 1 ? "LEFT / ← →" : "← → / SWIPE";
    ui.surgeHint.textContent = "E / SHIFT";
  }
  for (const btn of ui.touchModePills.querySelectorAll(".opt-pill")) btn.classList.toggle("active", Number(btn.dataset.mode) === touchMode);
}

function syncGhostSetting() {
  const s = SaveStore.get();
  ui.ghostToggleBtn.classList.toggle("active", s.ghostEnabled);
  ui.ghostToggleBtn.textContent = s.ghostEnabled ? "BEST RUN GHOST: ON" : "BEST RUN GHOST: OFF";
  if (s.ghostEnabled && s.bestGhost.length >= 2) engine.loadGhost(s.bestGhost); else engine.clearGhost();
}

function syncDrsAndTelemetryUI() {
  const s = SaveStore.get();
  ui.drsToggleBtn.classList.toggle("active", s.autoDrs);
  ui.drsToggleBtn.textContent = s.autoDrs ? "DYNAMIC RES: ON" : "DYNAMIC RES: OFF";
  engine.setAutoQuality(s.autoDrs);
  ui.telemetryToggleBtn.classList.toggle("active", s.showTelemetry);
  ui.telemetryToggleBtn.textContent = s.showTelemetry ? "HUD TELEMETRY: ON" : "HUD TELEMETRY: OFF";
  ui.telemetryPill.classList.toggle("hidden", !s.showTelemetry);
}

function resize() {
  const w = box.clientWidth, h = Math.max(1, box.clientHeight);
  if (renderer) renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  engine.setViewportAspect(cam.aspect);
}
new ResizeObserver(resize).observe(box);
window.addEventListener("orientationchange", () => setTimeout(resize, 120));
if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
resize();

canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); engine.pause(); });
canvas.addEventListener("webglcontextrestored", () => { applyQualityTier(activeTier); resize(); });

async function loadWasmWithTimeout(ms = 1800) {
  if (typeof window.createQGS !== "function") return null;
  let timer = null;
  try {
    const mod = await Promise.race([
      window.createQGS({ locateFile: (path) => `./js/${path}?v=5.0` }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("WASM timeout")), ms); }),
    ]);
    // Verify required exports exist before trusting WASM module
    if (!mod || typeof mod._qgs_step !== "function" || !mod.HEAPF32) return null;
    return mod;
  } catch (_) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function initEngine() {
  try {
    wasmCore = await loadWasmWithTimeout(1800);
    const s = SaveStore.get();
    engine.setBestScore(s.bestScore);
    engine.setUpgrades(s.upgrades.shield || 0, s.upgrades.slow || 0, s.upgrades.mag || 0, s.upgrades.surge || 0);
    engine.setGameMode(gameMode);
    engine.setReducedMotion(reducedMotion);
    applyChassisSkin(s.chassis || 0);
    for (const c of ui.modeStrip.querySelectorAll(".mode-chip")) c.classList.toggle("active", Number(c.dataset.mode) === gameMode);
    ui.motionToggleBtn.classList.toggle("active", !reducedMotion);
    ui.motionToggleBtn.textContent = reducedMotion ? "REDUCED MOTION" : "FULL ROLL & SHAKE";
    applyQualityTier(activeTier); applyTouchMode(touchMode); syncDrsAndTelemetryUI();
    engine.setSwipeThreshold(swipeThreshold); syncGhostSetting(); applyLanguage(); syncSoundUI(); refreshProgressionUI();
    resize(); engine.enterMenu();
  } catch (err) {
    wasmCore = null;
    try { engine.enterMenu(); } catch (_) {}
  } finally {
    ui.tag.textContent = engine.isWasm() ? "C++20 WASM SIMD • NEXT-GEN v5.0" : "NEXT-GEN v5.0 • PBR HDR";
    ui.start.disabled = false;
    ui.start.textContent = challengeSeed ? "PLAY CHALLENGE SEED" : getLangPack().play;
  }
}
initEngine();

function startGame(withCountdown = false) {
  if (performance.now() < lock) return;
  sfx.init(); Platform.setWakeLock(true);
  gameOverHandled = false; crashCamTimer = 0;
  document.body.classList.remove("clean-lobby");
  const s = SaveStore.get();
  engine.setBestScore(s.bestScore);
  engine.setUpgrades(s.upgrades.shield || 0, s.upgrades.slow || 0, s.upgrades.mag || 0, s.upgrades.surge || 0);
  engine.setGameMode(gameMode); syncGhostSetting();
  const seed = challengeSeed !== null ? challengeSeed : (gameMode === 1 ? getDailySeed() : ((Math.random() * 4294967296) >>> 0));
  challengeSeed = null; lastRunSeed = seed;
  ghostRecording = []; ghostRecTimer = 0; lastCountdownSec = 0;
  engine.startRun(seed, withCountdown);
  accumulator = 0;
  Object.assign(prevVis, { px: 0, py: 0.4, roll: 0, bank: 0, fov: cam.fov, shake: 0, squash: 0, scroll: 0, round: 0, bx: 0, by: 0, twist: 0 });
  Object.assign(currVis, prevVis);
  player.position.set(0, 0.4, 0); player.scale.set(1, 1, 1); player.visible = true;
  ui.score.textContent = pad(0); ui.speed.textContent = "1.0x";
  ui.slowmoTint.classList.remove("active"); ui.dashTint.classList.remove("active"); ui.surgeTint.classList.remove("active");
  ui.anomalyTint.classList.remove("wormhole", "blackhole"); ui.anomalyBanner.classList.add("hidden");
  ui.countdown.classList.add("hidden"); ui.overlay.classList.add("hidden");
}

function onRunEnded(finalScore, finalOrbs) {
  if (gameOverHandled) return;
  gameOverHandled = true;
  lock = performance.now() + 480;
  sfx.crash(); Platform.haptic([45, 30, 80]); rumbleGamepad(0.85, 0.7, 260); Platform.setWakeLock(false);
  crashCamTimer = reducedMotion ? 0 : 0.72; impactFlash = 1.0;
  spawnShatter(player.position.x, player.position.y, 0, 32, ACCENT.player, 11);
  spawnShatter(player.position.x, player.position.y, 0, 24, ACCENT.hazardEdge, 9);
  burst(player.position.x, player.position.y, 95, ACCENT.hazardEdge, 10);
  burst(player.position.x, player.position.y, 60, ACCENT.player, 8);
  player.visible = false; ghostMesh.visible = false;
  ui.surgeFab.classList.add("hidden"); ui.anomalyBanner.classList.add("hidden"); ui.arcHud.classList.add("hidden");
  ui.slowmoTint.classList.remove("active"); ui.dashTint.classList.remove("active"); ui.surgeTint.classList.remove("active");
  ui.anomalyTint.classList.remove("wormhole", "blackhole");
  const isRecord = SaveStore.recordRun({
    score: finalScore, orbs: finalOrbs, nearMisses: engine.nearMisses(),
    flips: engine.flipsCount(), rings: engine.ringsPassed(),
    mode: MODE_NAMES[gameMode] || "ENDLESS", ghostRecording, achMask: engine.achMask(),
  });
  refreshProgressionUI();
  setTimeout(() => {
    if (currentPhase() !== PHASE.GAMEOVER) return;
    const bestVal = SaveStore.get().bestScore, t = getLangPack();
    const badge = isRecord ? `<br><strong style="color:#ffb938">NEW PERSONAL RECORD</strong>` : "";
    showModal("RUN TERMINATED", "GRID COLLISION", `Score <strong>${pad(finalScore)}</strong> &nbsp;&bull;&nbsp; Orbs <strong>+${finalOrbs}</strong> &nbsp;&bull;&nbsp; Best <strong>${pad(bestVal)}</strong>${badge}`, t.again, false, true);
  }, reducedMotion ? 420 : 680);
}

function togglePause() {
  const p = currentPhase(), t = getLangPack();
  if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) { engine.pause(); Platform.setWakeLock(false); ui.countdown.classList.add("hidden"); showModal("PAUSED", "GAME PAUSED", t.desc, t.resume, true, false); }
  else if (p === PHASE.PAUSED) { engine.resume(); Platform.setWakeLock(true); ui.overlay.classList.add("hidden"); }
}

function flip() { const p = currentPhase(); if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) { engine.queueFlip(); sfx.flip(engine.surface() === 0, player.position.x / 3); Platform.haptic(12); rumbleGamepad(0.15, 0.25, 50); burst(player.position.x, player.position.y, 14, TRAIL_PALETTES[SaveStore.get().trail || 0], 4.5); } }
const setSurface = (s) => { const p = currentPhase(); if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) { engine.queueSetSurface(s); sfx.flip(s === 1, player.position.x / 3); Platform.haptic(10); } };
const move = (d) => { const p = currentPhase(); if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) { engine.queueMove(d); sfx.lane(player.position.x / 3); Platform.haptic(8); } };
const triggerSurge = () => { if (currentPhase() === PHASE.PLAYING) engine.queueSurge(); };

// Controls & Lobby Parallax
let sx = 0, sid = null;
const onUi = (e) => e.target.closest(".hud-actions, .modal-card, .dpad-overlay, .surge-fab, button, input");
window.addEventListener("pointermove", (e) => { mouseParX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2; mouseParY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2; }, { passive: true });
window.addEventListener("pointerdown", (e) => { sfx.init(); if (!onUi(e)) { sx = e.clientX; sid = e.pointerId; } });
window.addEventListener("pointerup", (e) => {
  if (sid !== e.pointerId) return; const dx = e.clientX - sx; sid = null; const p = currentPhase();
  if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) return;
  if (touchMode === 2) return;
  if (Platform.isMobile && touchMode === 1) {
    if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1);
    else if (e.clientX < window.innerWidth * 0.5) move(e.clientX < window.innerWidth * 0.25 ? -1 : 1);
    else flip();
    return;
  }
  if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1); else flip();
});

ui.btnDpadLeft.addEventListener("pointerdown", (e) => { e.preventDefault(); move(-1); });
ui.btnDpadRight.addEventListener("pointerdown", (e) => { e.preventDefault(); move(1); });
ui.btnDpadFlip.addEventListener("pointerdown", (e) => { e.preventDefault(); flip(); });
ui.surgeFab.addEventListener("pointerdown", (e) => { e.preventDefault(); triggerSurge(); });

let wheelCooldown = 0;
window.addEventListener("wheel", (e) => { if (wheelCooldown <= 0 && Math.abs(e.deltaX) > 28 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { move(e.deltaX > 0 ? 1 : -1); wheelCooldown = 0.16; } }, { passive: true });

// UI Event Listeners
ui.modeStrip.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-chip"); if (!btn) return;
  gameMode = Number(btn.dataset.mode) || 0;
  for (const c of ui.modeStrip.querySelectorAll(".mode-chip")) c.classList.toggle("active", c === btn);
});
ui.cleanViewBtn.addEventListener("click", () => { if (currentPhase() === PHASE.MENU) document.body.classList.toggle("clean-lobby"); ui.cleanViewBtn.blur(); });
ui.fsBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
  ui.fsBtn.blur();
});
ui.shareSeedBtn.addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?seed=${lastRunSeed}&mode=${gameMode}`;
  try { await navigator.clipboard.writeText(url); triggerCallout("CHALLENGE LINK COPIED!", "#35f0c8"); }
  catch (_) { triggerCallout(`SEED: ${lastRunSeed}`, "#35f0c8"); }
});

ui.start.addEventListener("click", () => { ui.start.blur(); const p = currentPhase(); if (p === PHASE.PAUSED) togglePause(); else if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) startGame(false); });
ui.mute.addEventListener("click", () => { sfx.init(); sfx.setMuted(!sfx.muted); syncSoundUI(); ui.mute.blur(); });
ui.volumeSlider.addEventListener("input", (e) => { sfx.init(); sfx.setVolume(Number(e.target.value) / 100); syncSoundUI(); });
ui.sfxToggleBtn.addEventListener("click", () => { sfx.init(); sfx.sfxEnabled = !sfx.sfxEnabled; sfx.savePrefs(); syncSoundUI(); });
ui.synthMusicBtn.addEventListener("click", () => { sfx.init(); sfx.pulseEnabled = !sfx.pulseEnabled; sfx.savePrefs(); syncSoundUI(); });
ui.optsBtn.addEventListener("click", () => { const p = currentPhase(); if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) engine.pause(); refreshProgressionUI(); ui.optsOverlay.classList.remove("hidden"); ui.optsBtn.blur(); });
ui.closeOptsBtn.addEventListener("click", () => { ui.optsOverlay.classList.add("hidden"); if (currentPhase() === PHASE.PAUSED && ui.overlay.classList.contains("hidden")) engine.resume(); });
document.querySelector(".tab-bar").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab-btn"); if (!btn) return;
  for (const b of document.querySelectorAll(".tab-btn")) b.classList.toggle("active", b === btn);
  for (const panel of document.querySelectorAll(".tab-panel")) panel.classList.toggle("hidden", panel.id !== `tab-${btn.dataset.tab}`);
});
ui.langPills.addEventListener("click", (e) => { const btn = e.target.closest(".opt-pill"); if (!btn) return; SaveStore.get().lang = btn.dataset.lang; SaveStore.save(); applyLanguage(); });
const bindBuy = (btn, key, base) => btn.addEventListener("click", () => {
  const s = SaveStore.get(), lv = s.upgrades[key] || 0, cost = base * (lv + 1);
  if (lv < 5 && s.orbBank >= cost) { s.orbBank -= cost; s.upgrades[key] = lv + 1; SaveStore.save(); refreshProgressionUI(); }
});
bindBuy(ui.buyShieldBtn, "shield", 50); bindBuy(ui.buySlowBtn, "slow", 40); bindBuy(ui.buyMagBtn, "mag", 40); bindBuy(ui.buySurgeBtn, "surge", 50);

ui.chassisPills.addEventListener("click", (e) => {
  const btn = e.target.closest(".opt-pill"); if (!btn) return;
  const idx = Number(btn.dataset.chassis), s = SaveStore.get();
  if (!s.unlockedChassis[idx]) {
    if (s.orbBank < CHASSIS_COSTS[idx]) return;
    s.orbBank -= CHASSIS_COSTS[idx]; s.unlockedChassis[idx] = true;
  }
  s.chassis = idx; SaveStore.save(); applyChassisSkin(idx); refreshProgressionUI();
});
ui.trailPills.addEventListener("click", (e) => {
  const btn = e.target.closest(".opt-pill"); if (!btn) return;
  const idx = Number(btn.dataset.trail), s = SaveStore.get();
  if (!s.unlockedTrails[idx]) {
    if (s.orbBank < TRAIL_COSTS[idx]) return;
    s.orbBank -= TRAIL_COSTS[idx]; s.unlockedTrails[idx] = true;
  }
  s.trail = idx; SaveStore.save(); refreshProgressionUI();
});

ui.ghostToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.ghostEnabled = !s.ghostEnabled; SaveStore.save(); syncGhostSetting(); });
ui.drsToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.autoDrs = !s.autoDrs; SaveStore.save(); if (!s.autoDrs) { appliedDrs = 1.0; applyQualityTier(activeTier); } syncDrsAndTelemetryUI(); });
ui.telemetryToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.showTelemetry = !s.showTelemetry; SaveStore.save(); syncDrsAndTelemetryUI(); });
ui.tierPills.addEventListener("click", (e) => { const btn = e.target.closest(".opt-pill"); if (btn) applyQualityTier(Number(btn.dataset.tier)); });
ui.touchModePills.addEventListener("click", (e) => { const btn = e.target.closest(".opt-pill"); if (btn) applyTouchMode(Number(btn.dataset.mode)); });
ui.motionToggleBtn.addEventListener("click", () => { reducedMotion = !reducedMotion; ui.motionToggleBtn.classList.toggle("active", !reducedMotion); ui.motionToggleBtn.textContent = reducedMotion ? "REDUCED MOTION" : "FULL ROLL & SHAKE"; engine.setReducedMotion(reducedMotion); });
ui.swipeSlider.addEventListener("input", (e) => { swipeThreshold = Number(e.target.value); ui.swipeVal.textContent = `${swipeThreshold}px`; engine.setSwipeThreshold(swipeThreshold); });
ui.pause.addEventListener("click", () => { togglePause(); ui.pause.blur(); });

window.addEventListener("keydown", (e) => {
  if (e.repeat) return; const k = e.code;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();
  if (k === "KeyP" || k === "Escape") { if (!ui.optsOverlay.classList.contains("hidden")) { ui.closeOptsBtn.click(); return; } return togglePause(); }
  if (k === "KeyM") return ui.mute.click();
  if (k === "KeyF") return ui.fsBtn.click();
  if (k === "KeyV") return ui.cleanViewBtn.click();
  if (k === "KeyR" && ui.optsOverlay.classList.contains("hidden")) { startGame(false); return; }
  const p = currentPhase();
  if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) { if (k === "Space" || k === "Enter") { if (p === PHASE.PAUSED) togglePause(); else startGame(false); } return; }
  if (k === "Space") flip();
  else if (k === "ArrowUp" || k === "KeyW") setSurface(1);
  else if (k === "ArrowDown" || k === "KeyS") setSurface(0);
  else if (k === "ArrowLeft" || k === "KeyA") move(-1);
  else if (k === "ArrowRight" || k === "KeyD") move(1);
  else if (k === "KeyE" || k === "ShiftLeft" || k === "ShiftRight") triggerSurge();
});

const gpPrev = { left: false, right: false, up: false, down: false, flip: false, surge: false, pause: false };
function pollGamepad() {
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads();
  let gp = null;
  for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
  if (!gp) return;
  const axX = gp.axes[0] || 0, axY = gp.axes[1] || 0, b = gp.buttons;
  const pressed = (idx) => Boolean(b[idx] && b[idx].pressed);
  const cur = {
    left: axX < -0.45 || pressed(14), right: axX > 0.45 || pressed(15),
    up: axY < -0.55 || pressed(12), down: axY > 0.55 || pressed(13),
    flip: pressed(0) || pressed(1) || pressed(4) || pressed(5),
    surge: pressed(2) || pressed(3) || pressed(7),
    pause: pressed(9),
  };
  const p = currentPhase();
  if (cur.pause && !gpPrev.pause) togglePause();
  if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
    if (cur.left && !gpPrev.left) move(-1);
    if (cur.right && !gpPrev.right) move(1);
    if (cur.up && !gpPrev.up) setSurface(1);
    if (cur.down && !gpPrev.down) setSurface(0);
    if (cur.flip && !gpPrev.flip) flip();
    if (cur.surge && !gpPrev.surge) triggerSurge();
  } else if (cur.flip && !gpPrev.flip) {
    if (p === PHASE.PAUSED) togglePause(); else startGame(false);
  }
  Object.assign(gpPrev, cur);
}

document.addEventListener("visibilitychange", () => { if (document.hidden && currentPhase() === PHASE.PLAYING) togglePause(); });
window.addEventListener("blur", () => { if (currentPhase() === PHASE.PLAYING) togglePause(); });

// GPU Instanced Item Sync
function syncItemsInstanced(bendX, bendY) {
  const n = engine.packItems(), { f, base } = engine.itemsBuffer();
  let cBlk = 0, cLas = 0, cOrb = 0, cRng = 0;
  for (let i = 0; i < n; i++) {
    const o = base + i * ITEM_STRIDE;
    const kind = f[o + 1] | 0, x = f[o + 2], y = f[o + 3], z = f[o + 4], rotY = f[o + 5], sc = f[o + 6] || 1, act = f[o + 7] > 0.5, aux = f[o + 8];
    const depth = Math.max(0, -z) / 96, d2 = depth * depth;
    dummy.position.set(x + bendX * d2 * 18.0, y + bendY * d2 * 12.0, z);
    dummy.rotation.set(0, rotY, kind === KIND.HYPER_RING ? aux : 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();

    if (kind === KIND.BLOCK || kind === KIND.SWEEPER || kind === KIND.PHASE_GATE) {
      if (cBlk >= MAX_INST) continue;
      instBlocks.setMatrixAt(cBlk, dummy.matrix);
      if (kind === KIND.PHASE_GATE) instCol.setHex(act ? ACCENT.phaseActiveFill : ACCENT.phaseIdleFill);
      else instCol.setHex(kind === KIND.SWEEPER ? 0xbe185d : ACCENT.hazardFill);
      instBlocks.setColorAt(cBlk, instCol);
      cBlk++;
    } else if (kind === KIND.LASER_GATE) {
      if (cLas >= MAX_INST) continue;
      instLasers.setMatrixAt(cLas, dummy.matrix);
      instCol.setHex(ACCENT.laserFill).multiplyScalar(0.45 + aux * 0.8);
      instLasers.setColorAt(cLas, instCol);
      cLas++;
    } else if (kind === KIND.HYPER_RING) {
      if (cRng >= MAX_INST) continue;
      instRings.setMatrixAt(cRng, dummy.matrix);
      cRng++;
    } else {
      if (cOrb >= MAX_INST) continue;
      const sMult = kind === KIND.ORB ? 1.0 : 1.25;
      dummy.scale.set(sc * sMult, sc * sMult, sc * sMult); dummy.updateMatrix();
      instOrbs.setMatrixAt(cOrb, dummy.matrix);
      const cmap = { [KIND.ORB]: ACCENT.orb, [KIND.SHIELD]: ACCENT.shield, [KIND.SLOWMO]: ACCENT.slowmo, [KIND.MAGNET]: ACCENT.magnet, [KIND.PHASE_DASH]: ACCENT.dash, [KIND.DOUBLE_SCORE]: ACCENT.dbl, [KIND.SURGE_CELL]: ACCENT.surgeCell };
      instCol.setHex(cmap[kind] || ACCENT.orb);
      instOrbs.setColorAt(cOrb, instCol);
      cOrb++;
    }
  }
  instBlocks.count = cBlk; instBlocks.instanceMatrix.needsUpdate = true; if (instBlocks.instanceColor) instBlocks.instanceColor.needsUpdate = true;
  instLasers.count = cLas; instLasers.instanceMatrix.needsUpdate = true; if (instLasers.instanceColor) instLasers.instanceColor.needsUpdate = true;
  instOrbs.count = cOrb; instOrbs.instanceMatrix.needsUpdate = true; if (instOrbs.instanceColor) instOrbs.instanceColor.needsUpdate = true;
  instRings.count = cRng; instRings.instanceMatrix.needsUpdate = true;
}

const cFrom = new THREE.Color(), cTo = new THREE.Color();
function applyBiome(biomeIdx, blend, anomalyType, anomalyPhase) {
  const cur = BIOMES[biomeIdx % BIOMES.length], prev = BIOMES[(biomeIdx + BIOMES.length - 1) % BIOMES.length];
  cFrom.setHex(prev.bg); cTo.setHex(cur.bg); bgColorObj.copy(cFrom).lerp(cTo, blend);
  if (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.BLACKHOLE) bgColorObj.lerp(cTo.setHex(0x050108), 0.75);
  scene.fog.color.copy(bgColorObj);
  cFrom.setHex(prev.line); cTo.setHex(cur.line); tunnelMat.color.copy(cFrom).lerp(cTo, blend);
  if (anomalyPhase === APHASE.ACTIVE) tunnelMat.color.lerp(cTo.setHex(anomalyType === ANOMALY.WORMHOLE ? 0x00f5d4 : 0xff8a3d), 0.72);
  cFrom.setHex(prev.floor); cTo.setHex(cur.floor); for (const fm of floorMats) fm.color.copy(cFrom).lerp(cTo, blend);
  cFrom.setHex(prev.streak); cTo.setHex(cur.streak); streakMat.color.copy(cFrom).lerp(cTo, blend);
}

// Sub-frame interpolation state for silky 120Hz / 144Hz rendering
const prevVis = { px: 0, py: 0.4, roll: 0, bank: 0, fov: 72, shake: 0, squash: 0, scroll: 0, round: 0, bx: 0, by: 0, twist: 0 };
const currVis = { ...prevVis };
let telemetryTimer = 0;

function stepSimulation(dt) {
  if (wheelCooldown > 0) wheelCooldown = Math.max(0, wheelCooldown - dt);
  Object.assign(prevVis, currVis);

  const ev = engine.step(dt), h = engine.hudFloat32();
  const phase = h[0] | 0, score = h[1] | 0, orbs = h[3] | 0, effSpeed = h[4], speedMult = h[5], combo = h[6] | 0;
  const shielded = h[8] > 0.5, slowT = h[9], slowPct = h[10] * 100, magT = h[11], magPct = h[12] * 100;
  const px = h[13], py = h[14], roll = h[15], bank = h[16], fov = h[17], shake = h[18], squash = h[19], scroll = h[20];
  const biomeIdx = h[21] | 0, biomeBlend = h[22], cdTimer = h[23], dashT = h[24], dashPct = h[25] * 100, dblT = h[26], dblPct = h[27] * 100;
  const ghostOn = h[28] > 0.5, gx = h[29], gy = h[30], gRoll = h[31];
  const surgeMeter = h[32], surgeT = h[33], surgePct = h[34] * 100, shieldCh = h[35] | 0, invulnT = h[37];
  const drsScale = h[38] || 1.0, avgMs = h[40] || 16.6;
  const aType = h[44] | 0, aPhase = h[45] | 0, aProg = h[46], roundness = h[47], bendX = h[48], bendY = h[49], twist = h[50], portalZ = h[51], portalOpen = h[52], warpInt = h[53];

  currVis.px = px; currVis.py = py; currVis.roll = roll; currVis.bank = bank; currVis.fov = fov;
  currVis.shake = shake; currVis.squash = squash; currVis.scroll = scroll;
  currVis.round = roundness; currVis.bx = bendX; currVis.by = bendY; currVis.twist = twist;

  // CRITICAL v2 BUG FIX: Always check death OUTSIDE `if (playing)` + state guard!
  if ((ev & EV.DIED) || (phase === PHASE.GAMEOVER && !gameOverHandled)) {
    onRunEnded(score, orbs);
  }

  const playing = phase === PHASE.PLAYING, activeRun = playing || phase === PHASE.COUNTDOWN;
  sfx.tickSynth(dt, playing, slowT > 0, surgeT > 0, combo, aType, aPhase);
  applyBiome(biomeIdx, biomeBlend, aType, aPhase);


  if (Math.abs(drsScale - appliedDrs) > 0.04 && SaveStore.get().autoDrs) {
    appliedDrs = drsScale;
    if (renderer) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIER_CONFIG[activeTier].dprCap) * appliedDrs);
  }

  telemetryTimer += dt;
  if (telemetryTimer >= 0.25 && SaveStore.get().showTelemetry) {
    telemetryTimer = 0;
    const fps = Math.round(1000 / Math.max(4, avgMs));
    ui.telemetryPill.textContent = `${fps} FPS • ${engine.isWasm() ? "WASM SIMD" : "JS v5"} • DRS ${Math.round(appliedDrs * 100)}%`;
  }


  // Animate 3D Swirling Portal Gate opening & rushing over camera
  portalGateGroup.visible = portalOpen > 0.01;
  if (portalGateGroup.visible) {
    const isExit = aPhase === APHASE.ACTIVE;
    const isBH = aType === ANOMALY.BLACKHOLE;
    portalOuterMat.color.setHex(isExit ? 0xffffff : (isBH ? 0xff8a3d : 0x00f5d4));
    portalInnerMat.color.setHex(isExit ? 0xffb938 : (isBH ? 0xf43f5e : 0xa98bff));
    portalDiscMat.color.setHex(isExit ? 0xffffff : (isBH ? 0xff5500 : 0x00f5d4));
    const depth = Math.max(0, -portalZ) / 96, d2 = depth * depth;
    portalGateGroup.position.set(bendX * d2 * 18.0, 2.0 + bendY * d2 * 12.0, portalZ);
    const s = Math.max(0.05, portalOpen * 1.15);
    portalGateGroup.scale.set(s, s, 1);
    portalOuterRing.rotation.z += dt * 5.2;
    portalInnerRing.rotation.z -= dt * 7.5;
  }

  // Singularity / Wormhole Portal visuals downrange
  const showSingularity = aType !== ANOMALY.NONE && (aPhase === APHASE.TELEGRAPH || aPhase === APHASE.ACTIVE);
  singularityGroup.visible = showSingularity;
  if (showSingularity) {
    const isBH = aType === ANOMALY.BLACKHOLE;
    bhCore.visible = isBH; bhDiskInner.visible = isBH; bhDiskOuter.visible = isBH; whPortal.visible = !isBH;
    singularityGroup.position.set(bendX * 16, 2 + bendY * 10, aPhase === APHASE.TELEGRAPH ? -88 : -74);
    bhShaderMat.uniforms.uTime.value += dt;
    bhDiskInner.rotation.z += dt * 2.6; bhDiskOuter.rotation.z -= dt * 1.8; whPortal.rotation.z += dt * 3.4;
    const sc = aPhase === APHASE.TELEGRAPH ? 0.85 : 1.15;
    singularityGroup.scale.set(sc, sc, sc);
  }

  if (phase === PHASE.COUNTDOWN) {
    const sec = Math.max(1, Math.ceil(cdTimer));
    if (sec !== lastCountdownSec) { lastCountdownSec = sec; ui.countdown.textContent = String(sec); ui.countdown.classList.remove("hidden"); }
  } else ui.countdown.classList.add("hidden");

  const flow = playing ? effSpeed : phase === PHASE.MENU ? 11.5 : phase === PHASE.GAMEOVER ? effSpeed * 0.15 : 0;
  const streakCap = TIER_CONFIG[activeTier].streaks;
  const bhPull = (aType === ANOMALY.BLACKHOLE && aPhase === APHASE.ACTIVE);
  for (let i = 0; i < streakCap; i++) {
    sp[i * 3 + 2] += (flow * (1 + warpInt * 0.75) * (bhPull ? 1.25 : 1)) * dt;
    if (bhPull) { sp[i * 3] *= (1 - dt * 0.25); sp[i * 3 + 1] += (2 - sp[i * 3 + 1]) * dt * 0.25; }
    if (sp[i * 3 + 2] > 8) { sp[i * 3] = (Math.random() - 0.5) * 14; sp[i * 3 + 1] = Math.random() * H; sp[i * 3 + 2] = -108; }
  }
  sg.attributes.position.needsUpdate = true;

  const pCap = TIER_CONFIG[activeTier].particles;
  for (let i = 0; i < pCap; i++) {
    if (life[i] <= 0) continue; const k = i * 3;
    pp[k] += pv[k] * dt; pp[k + 1] += pv[k + 1] * dt; pp[k + 2] += (pv[k + 2] + flow) * dt;
    life[i] -= dt * 1.4; const f = Math.max(0, 1 - dt * 1.6); pc[k] *= f; pc[k + 1] *= f; pc[k + 2] *= f;
    if (life[i] <= 0) pp[k + 1] = -999;
  }
  pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
  updateDebris(crashCamTimer > 0 ? dt * 0.25 : dt, flow);
  if (crashCamTimer > 0) crashCamTimer = Math.max(0, crashCamTimer - dt);
  if (impactFlash > 0) impactFlash = Math.max(0, impactFlash - dt * 3.2);
  impactLight.intensity = impactFlash * 9.0; impactLight.position.set(px, py, 1.2);

  if (activeRun || phase === PHASE.MENU) {
    player.visible = invulnT <= 0 || Math.floor(invulnT * 24) % 2 === 0;
    const thrScale = 0.85 + Math.min(1.1, (flow - 12) * 0.04) + (surgeT > 0 ? 0.5 : 0) + Math.sin(performance.now() * 0.04) * 0.14;
    thrusterL.scale.set(1, thrScale, 1); thrusterR.scale.set(1, thrScale, 1);
    const thrCol = surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : TRAIL_PALETTES[SaveStore.get().trail || 0];
    thrusterMat.color.setHex(thrCol); thrusterLight.color.setHex(thrCol); thrusterLight.position.set(px, py, 0.6);
    if ((SaveStore.get().chassis || 0) === 2) { coreMesh.rotation.z -= flow * dt * 0.35; coreEdge.rotation.copy(coreMesh.rotation); }
    shieldBubble.visible = shielded || dashT > 0 || surgeT > 0;
    if (shieldBubble.visible) {
      shieldBubble.material.color.setHex(surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : ACCENT.shield);
      shieldBubble.rotation.y += dt * 2.1; shieldBubble.rotation.z -= dt * 1.4;
    }
    reticle.position.set(px, engine.surface() ? H - 0.04 : 0.04, 0);
    ghostMesh.visible = playing && ghostOn;
    if (ghostMesh.visible) { ghostMesh.position.set(gx, gy, -0.4); ghostMesh.rotation.z = gRoll; }
    const baseTrail = TRAIL_PALETTES[SaveStore.get().trail || 0];
    const trailCol = surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : magT > 0 ? ACCENT.magnet : slowT > 0 ? ACCENT.slowmo : baseTrail;
    emit(px, py, 0.5, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 2, trailCol);
    syncItemsInstanced(bendX, bendY);
  }

  if (playing) {
    ghostRecTimer += dt;
    if (ghostRecTimer >= 0.08 && ghostRecording.length < 600) {
      ghostRecTimer = 0;
      ghostRecording.push([Number((ghostRecording.length * 0.08).toFixed(2)), Number(px.toFixed(2)), Number(py.toFixed(2)), Number(roll.toFixed(2))]);
    }
    const pan = px / 3;
    if (ev & EV.ORB) { sfx.orb(combo, pan); burst(px, py, 22, ACCENT.orb, 6); }
    if (ev & EV.HYPER_RING) { sfx.ringPass(pan); burst(px, py, 34, ACCENT.hyperRing, 8); triggerCallout("HYPER RING +150", "#00f5d4"); }
    if (ev & EV.SURGE_PICKUP) { sfx.powerup("surge"); burst(px, py, 30, ACCENT.surgeCell, 7); triggerCallout("SURGE CELL +45%", "#c084fc"); }
    if (ev & EV.SURGE_READY) { sfx.powerup("surge"); Platform.haptic([20, 20, 20]); triggerCallout("QUANTUM SURGE READY!", "#00f5d4"); }
    if (ev & EV.SURGE_START) { sfx.surgeStart(); Platform.haptic([40, 20, 60]); rumbleGamepad(0.6, 0.5, 180); burst(px, py, 65, ACCENT.hyperRing, 11); triggerCallout("QUANTUM SURGE!", "#00f5d4"); }
    if (ev & EV.SHIELD_PICKUP) { sfx.powerup("shield"); burst(px, py, 28, ACCENT.shield, 7); triggerCallout(`AEGIS x${shieldCh}`, "#35f0c8"); }
    if (ev & EV.SHIELD_BREAK) { if (ev & EV.SMASH) { sfx.smash(pan); spawnShatter(px, py, -0.5, 22, ACCENT.hazardEdge, 12); impactFlash = 0.7; } else sfx.shieldBreak(); Platform.haptic([28, 18, 42]); rumbleGamepad(0.55, 0.4, 130); burst(px, py, 50, (ev & EV.SMASH) ? ACCENT.hyperRing : ACCENT.shield, 9); triggerCallout((ev & EV.SMASH) ? (surgeT > 0 ? "SURGE SMASH +100" : "SMASH +75") : "SHIELD SAVED", "#35f0c8"); }
    if (ev & EV.SLOWMO_PICKUP) { sfx.powerup("slowmo"); burst(px, py, 28, ACCENT.slowmo, 7); triggerCallout("CHRONO WARP", "#38bdf8"); }
    if (ev & EV.MAGNET_PICKUP) { sfx.powerup("magnet"); burst(px, py, 28, ACCENT.magnet, 7); triggerCallout("ORB MAGNET", "#d946ef"); }
    if (ev & EV.DASH_PICKUP) { sfx.powerup("magnet"); burst(px, py, 32, ACCENT.dash, 8); triggerCallout("PHASE DASH", "#fb923c"); }
    if (ev & EV.DOUBLE_PICKUP) { sfx.powerup("shield"); burst(px, py, 32, ACCENT.dbl, 8); triggerCallout("2X SCORE", "#a3e635"); }
    if (ev & EV.NEAR_MISS) { sfx.nearMiss(pan); triggerCallout("NEAR MISS +25", "#ffb938"); }
    if (ev & EV.ANOMALY_TELEGRAPH) { sfx.anomalyTelegraph(); triggerCallout(aType === ANOMALY.BLACKHOLE ? "BLACK HOLE DETECTED!" : "WORMHOLE OPENING!", aType === ANOMALY.BLACKHOLE ? "#ff8a3d" : "#00f5d4"); }
    if (ev & EV.ANOMALY_ENTER) { sfx.anomalyEnter(aType === ANOMALY.BLACKHOLE); flashAnomaly(); rumbleGamepad(0.7, 0.6, 220); triggerCallout(aType === ANOMALY.BLACKHOLE ? "EVENT HORIZON — SURVIVE!" : "WORMHOLE RUSH — 2X!", aType === ANOMALY.BLACKHOLE ? "#ff8a3d" : "#00f5d4"); }
    if (ev & EV.ANOMALY_COMPLETE) { sfx.anomalyComplete(); flashAnomaly(); triggerCallout(aType === ANOMALY.BLACKHOLE ? "ESCAPED! +500 & FULL SURGE" : "WORMHOLE CLEARED +250", "#ffb938"); }
    if (ev & EV.ACHIEVEMENT) triggerCallout("MEDAL UNLOCKED", "#ffb938");

    // Anomaly HUD banner & edge tint
    const inActiveAnom = aPhase === APHASE.ACTIVE && aType !== ANOMALY.NONE;
    ui.anomalyBanner.classList.toggle("hidden", !inActiveAnom);
    ui.anomalyBanner.classList.toggle("blackhole", aType === ANOMALY.BLACKHOLE);
    if (inActiveAnom) {
      ui.anomalyLabel.textContent = aType === ANOMALY.BLACKHOLE ? "BLACK HOLE EVENT HORIZON" : "WORMHOLE RUSH 2X";
      ui.anomalyBar.style.width = `${Math.round(aProg * 100)}%`;
    }
    ui.anomalyTint.classList.toggle("wormhole", inActiveAnom && aType === ANOMALY.WORMHOLE);
    ui.anomalyTint.classList.toggle("blackhole", inActiveAnom && aType === ANOMALY.BLACKHOLE);

    const surgeReady = surgeMeter >= 0.999 && surgeT <= 0;
    ui.badgeSurge.classList.toggle("ready", surgeReady || surgeT > 0);
    ui.surgeLabel.textContent = surgeT > 0 ? "SURGE ACTIVE" : surgeReady ? "SURGE READY [E]" : `SURGE ${Math.round(surgeMeter * 100)}%`;
    ui.barSurge.style.width = `${Math.min(100, surgeT > 0 ? surgePct : surgeMeter * 100)}%`;
    ui.surgeFab.classList.toggle("hidden", !surgeReady);
    ui.surgeTint.classList.toggle("active", surgeT > 0);

    ui.badgeShield.classList.toggle("hidden", !shielded);
    if (shielded) ui.shieldLabel.textContent = `AEGIS x${shieldCh}`;
    ui.badgeSlowMo.classList.toggle("hidden", slowT <= 0); ui.slowmoTint.classList.toggle("active", slowT > 0);
    if (slowT > 0) ui.barSlowMo.style.width = `${Math.min(100, slowPct)}%`;
    ui.badgeMagnet.classList.toggle("hidden", magT <= 0);
    if (magT > 0) ui.barMagnet.style.width = `${Math.min(100, magPct)}%`;
    ui.badgeDash.classList.toggle("hidden", dashT <= 0); ui.dashTint.classList.toggle("active", dashT > 0);
    if (dashT > 0) ui.barDash.style.width = `${Math.min(100, dashPct)}%`;
    ui.badgeDouble.classList.toggle("hidden", dblT <= 0);
    if (dblT > 0) ui.barDouble.style.width = `${Math.min(100, dblPct)}%`;
    ui.comboBadge.classList.toggle("hidden", combo < 2);
    if (combo >= 2) ui.comboText.textContent = `${combo}x STREAK`;

    ui.score.textContent = pad(score);
    if (score > SaveStore.get().bestScore) ui.high.textContent = pad(score);
    ui.orbs.textContent = String(SaveStore.get().orbBank + orbs);
    ui.speed.textContent = speedMult.toFixed(1) + "x";
    ui.arcHud.classList.remove("hidden");
    const spdNorm = Math.max(0, Math.min(1, (speedMult - 0.8) / 2.2));
    ui.arcSpeedPath.style.strokeDashoffset = String(224 * (1 - spdNorm));
    const srgNorm = surgeT > 0 ? (surgePct / 100) : surgeMeter;
    ui.arcSurgePath.style.strokeDashoffset = String(184 * (1 - Math.max(0, Math.min(1, srgNorm))));
    ui.arcHud.classList.toggle("surge-ready", surgeReady || surgeT > 0);
    ui.arcHud.classList.toggle("warp", warpInt > 0.25 || dashT > 0);
    ui.arcMach.textContent = speedMult.toFixed(1) + "x";
    ui.arcSub.textContent = surgeT > 0 ? "OVERDRIVE" : (warpInt > 0.25 ? "WARP" : "MACH");

  } else {
    ui.surgeFab.classList.add("hidden");
    ui.anomalyBanner.classList.add("hidden");
    ui.anomalyTint.classList.remove("wormhole", "blackhole");
    ui.arcHud.classList.add("hidden");
  }
}

// 120Hz / 144Hz Sub-Frame Interpolated Render
const up = new THREE.Vector3(), look = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;
const FIXED_DT = 1 / 60;
let accumulator = 0, lastNow = performance.now();

function renderInterpolated(alpha) {
  const px = lerp(prevVis.px, currVis.px, alpha), py = lerp(prevVis.py, currVis.py, alpha);
  const roll = lerp(prevVis.roll, currVis.roll, alpha), bank = lerp(prevVis.bank, currVis.bank, alpha);
  const fov = lerp(prevVis.fov, currVis.fov, alpha), shake = currVis.shake, squash = lerp(prevVis.squash, currVis.squash, alpha);
  const round = lerp(prevVis.round, currVis.round, alpha), bx = lerp(prevVis.bx, currVis.bx, alpha), by = lerp(prevVis.by, currVis.by, alpha);

  // Wrap-safe tunnel scroll interpolation
  let scrollDelta = currVis.scroll - prevVis.scroll;
  if (scrollDelta < -2) scrollDelta += 4;
  const scroll = (prevVis.scroll + scrollDelta * alpha) % 4;
  updateMorphTunnel(scroll, round, bx, by, currVis.twist);

  player.position.set(px, py, 0);
  player.rotation.z = -bank * 6.5;
  player.scale.set(1 - squash * 0.22, 1 + squash * 0.28, 1 - squash * 0.22);

  up.set(-Math.sin(roll), Math.cos(roll), 0);
  const isMenu = currentPhase() === PHASE.MENU;
  const idleX = isMenu ? Math.sin(performance.now() / 1600) * 0.65 + mouseParX * 0.45 : 0;
  const idleY = isMenu ? mouseParY * -0.25 : 0;
  const cx = px * 0.55;
  cam.position.set(cx + idleX + (Math.random() - 0.5) * shake * 0.32, 2 + idleY + (Math.random() - 0.5) * shake * 0.32, 0).addScaledVector(up, 1.0);
  cam.position.z = 7; cam.up.copy(up);
  look.set(cx + idleX + bx * 3.5, 2 + idleY + by * 2.5, -30);
  cam.lookAt(look); cam.rotation.z += bank;
  cam.fov += (fov - cam.fov) * 0.22; cam.updateProjectionMatrix();

  if (crashCamTimer > 0) {
    const cOrbit = (0.72 - crashCamTimer) * 2.1;
    cam.position.x += Math.sin(cOrbit) * 1.4;
    cam.position.z = 7.0 - (0.72 - crashCamTimer) * 1.6;
    cam.lookAt(px, py, -2);
  }
  if (chromaPass) {
    const warpChroma = (currVis.fov - 72) * 0.00012 + currVis.shake * 0.0045;
    chromaPass.uniforms.uAmount.value = reducedMotion ? 0 : Math.max(0.0008, Math.min(0.012, warpChroma));
  }
  if (composer && postEnabled && activeTier >= 1) composer.render();
  else if (renderer) renderer.render(scene, cam);
}

function loop(now) {
  const rawMs = Math.min(50, Math.max(0, now - lastNow));
  lastNow = now;
  engine.recordFrameMs(rawMs);
  pollGamepad();

  accumulator += rawMs / 1000;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 3) {
    stepSimulation(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 3) accumulator = 0;

  renderInterpolated(accumulator / FIXED_DT);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
