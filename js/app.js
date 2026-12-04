(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(Math.floor(Math.max(0, n))).padStart(4, "0");

  const I18N = {
    en: {
      score: "SCORE",
      best: "BEST",
      bank: "BANK",
      speed: "SPEED",
      desc: "Invert gravity between floor and ceiling, weave across lanes, charge Quantum Surge, and smash through obstacles.",
      flipDesc: "Flip Gravity",
      laneDesc: "Switch Lane",
      surgeDesc: "Quantum Surge",
      play: "PLAY NOW",
      again: "PLAY AGAIN",
      resume: "RESUME",
    },
    hi: {
      score: "स्कोर",
      best: "सर्वश्रेष्ठ",
      bank: "बैंक",
      speed: "गति",
      desc: "फ़र्श और छत के बीच गुरुत्वाकर्षण बदलें, लेन बदलें और क्वांटम सर्ज चार्ज करें।",
      flipDesc: "ग्रैविटी बदलें",
      laneDesc: "लेन बदलें",
      surgeDesc: "क्वांटम सर्ज",
      play: "अभी खेलें",
      again: "फिर खेलें",
      resume: "जारी रखें",
    },
    es: {
      score: "PUNTOS",
      best: "RÉCORD",
      bank: "BANCO",
      speed: "VELOC.",
      desc: "Invierte la gravedad entre suelo y techo, cambia de carril, carga Quantum Surge y destruye obstáculos.",
      flipDesc: "Cambiar Gravedad",
      laneDesc: "Cambiar Carril",
      surgeDesc: "Quantum Surge",
      play: "JUGAR",
      again: "REINTENTAR",
      resume: "CONTINUAR",
    },
    ja: {
      score: "スコア",
      best: "ベスト",
      bank: "バンク",
      speed: "速度",
      desc: "重力を反転して床と天井を切り替え、クォンタムサージを発動して障害物を突破しよう。",
      flipDesc: "重力反転",
      laneDesc: "レーン移動",
      surgeDesc: "サージ発動",
      play: "プレイ開始",
      again: "もう一度",
      resume: "再開",
    },
  };

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  const BIOMES = [
    { bg: 0x070412, line: 0xa98bff, floor: 0x201045, streak: 0xd9c8ff }, // Void Violet
    { bg: 0x041218, line: 0x38bdf8, floor: 0x0b2d3d, streak: 0xbae6fd }, // Cryo Cyan
    { bg: 0x160908, line: 0xff8a3d, floor: 0x3b170e, streak: 0xffd7ba }, // Solar Forge
    { bg: 0x140512, line: 0xf472b6, floor: 0x3a0c2c, streak: 0xfbcfe8 }, // Neon Magenta
    { bg: 0x041510, line: 0x34d399, floor: 0x0a3828, streak: 0xa7f3d0 }, // Emerald Matrix
    { bg: 0x120f04, line: 0xfacc15, floor: 0x332908, streak: 0xfef08a }, // Aurelia Prime
  ];

  const ACCENT = {
    player: 0x35f0c8,
    edge: 0xffffff,
    ghost: 0xa98bff,
    hazardFill: 0x4a0a2a,
    hazardEdge: 0xff3d7f,
    phaseActiveFill: 0x3b0d3b,
    phaseActiveEdge: 0xe879f9,
    phaseIdleEdge: 0x64748b,
    laserFill: 0x4c0519,
    laserEdge: 0xf43f5e,
    orb: 0xffb938,
    shield: 0x35f0c8,
    slowmo: 0x38bdf8,
    magnet: 0xd946ef,
    dash: 0xfb923c,
    dbl: 0xa3e635,
    hyperRing: 0x00f5d4,
    surgeCell: 0xc084fc,
  };

  const KIND = {
    BLOCK: 0,
    ORB: 1,
    SHIELD: 2,
    SLOWMO: 3,
    MAGNET: 4,
    PHASE_GATE: 5,
    SWEEPER: 6,
    PHASE_DASH: 7,
    DOUBLE_SCORE: 8,
    LASER_GATE: 9,
    HYPER_RING: 10,
    SURGE_CELL: 11,
  };
  const PHASE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3, COUNTDOWN: 4 };
  const MODE_NAMES = ["ENDLESS", "DAILY", "HYPER", "ZEN"];
  const EV = {
    ORB: 1 << 2,
    DIED: 1 << 3,
    SHIELD_PICKUP: 1 << 4,
    SHIELD_BREAK: 1 << 5,
    SLOWMO_PICKUP: 1 << 6,
    MAGNET_PICKUP: 1 << 7,
    NEAR_MISS: 1 << 8,
    BIOME_SHIFT: 1 << 11,
    DASH_PICKUP: 1 << 12,
    DOUBLE_PICKUP: 1 << 13,
    ACHIEVEMENT: 1 << 14,
    SURGE_READY: 1 << 15,
    SURGE_START: 1 << 16,
    HYPER_RING: 1 << 17,
    SURGE_PICKUP: 1 << 18,
    SMASH: 1 << 19,
  };
  const ACHIEVEMENTS = [
    { mask: 1 << 0, label: "FIRST ORB" },
    { mask: 1 << 1, label: "10X STREAK" },
    { mask: 1 << 2, label: "5 NEAR MISS" },
    { mask: 1 << 3, label: "1,000 PTS" },
    { mask: 1 << 4, label: "5,000 PTS" },
    { mask: 1 << 5, label: "SHIELD SAVE" },
    { mask: 1 << 6, label: "25X STREAK" },
    { mask: 1 << 7, label: "15,000 PTS" },
    { mask: 1 << 8, label: "FIRST SURGE" },
    { mask: 1 << 9, label: "5 HYPER RINGS" },
    { mask: 1 << 10, label: "HYPER 2,000" },
    { mask: 1 << 11, label: "ALL 6 SECTORS" },
  ];

  const H = 4,
    LANE = 2,
    SPAWN_Z = -96,
    ITEM_STRIDE = 10,
    HUD_STRIDE = 44,
    FX_STRIDE = 6;
  const isHazardKind = (k) =>
    k === KIND.BLOCK ||
    k === KIND.PHASE_GATE ||
    k === KIND.SWEEPER ||
    k === KIND.LASER_GATE;

  const Platform = (() => {
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isMobile =
      isIOS ||
      /Android|Mobile/i.test(ua) ||
      (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
    const cores = navigator.hardwareConcurrency || 4,
      memGB = navigator.deviceMemory || 4;
    let initialTier = 2;
    if (cores <= 2 || memGB <= 2) initialTier = 0;
    else if (isMobile && (cores <= 4 || memGB <= 3)) initialTier = 1;
    else if (!isMobile && cores >= 8 && memGB >= 8) initialTier = 3;
    const prefersReducedMotion = Boolean(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    return {
      isMobile,
      initialTier,
      prefersReducedMotion,
      isPortrait: () => window.innerHeight > window.innerWidth,
      haptic(p) {
        try {
          if (navigator.vibrate) navigator.vibrate(p);
        } catch (_) {}
      },
    };
  })();

  const SaveStore = (() => {
    const defaults = {
      bestScore: 0,
      orbBank: 0,
      upgrades: { shield: 0, slow: 0, mag: 0, surge: 0 },
      achievements: 0,
      ghostEnabled: true,
      bestGhost: [],
      lang: "en",
      autoDrs: true,
      showTelemetry: false,
      touchMode: 0,
      lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0, rings: 0 },
      history: [],
    };
    let data = null;
    try {
      const raw = JSON.parse(
        localStorage.getItem("qgs_save_v2") ||
          localStorage.getItem("qgs_save_p34") ||
          "null",
      );
      data = raw
        ? Object.assign({}, defaults, raw, {
            upgrades: Object.assign({}, defaults.upgrades, raw.upgrades || {}),
            lifetime: Object.assign({}, defaults.lifetime, raw.lifetime || {}),
            history: Array.isArray(raw.history) ? raw.history.slice(0, 12) : [],
            bestGhost: Array.isArray(raw.bestGhost)
              ? raw.bestGhost.slice(0, 600)
              : [],
          })
        : JSON.parse(JSON.stringify(defaults));
    } catch (_) {
      data = JSON.parse(JSON.stringify(defaults));
    }
    function persist() {
      try {
        localStorage.setItem("qgs_save_v2", JSON.stringify(data));
      } catch (_) {}
    }
    return {
      get: () => data,
      save: persist,
      recordRun({
        score,
        orbs,
        nearMisses,
        flips,
        rings,
        mode,
        ghostRecording,
        achMask,
      }) {
        data.lifetime.runs += 1;
        data.lifetime.orbs += orbs;
        data.lifetime.nearMisses += nearMisses;
        data.lifetime.flips += flips;
        data.lifetime.rings += rings;
        data.orbBank += orbs;
        data.achievements |= achMask;
        const isRecord = score > data.bestScore;
        if (isRecord) {
          data.bestScore = score;
          if (Array.isArray(ghostRecording) && ghostRecording.length >= 2)
            data.bestGhost = ghostRecording;
        }
        data.history.unshift({
          score,
          orbs,
          mode,
          ts: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        if (data.history.length > 10) data.history.length = 10;
        persist();
        return isRecord;
      },
    };
  })();

  class SoundEffects {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.sfxEnabled = true;
      this.pulseEnabled = true;
      this.volume = 0.8;
      this.pulseTimer = 0;
      this.pulseStep = 0;
      try {
        const saved = JSON.parse(
          localStorage.getItem("qgs_audio_prefs") || "null",
        );
        if (saved) {
          this.muted = Boolean(saved.muted);
          this.sfxEnabled = saved.sfxEnabled !== false;
          this.pulseEnabled = saved.pulseEnabled !== false;
          if (typeof saved.volume === "number")
            this.volume = Math.max(0, Math.min(1, saved.volume));
        }
      } catch (_) {}
    }
    savePrefs() {
      try {
        localStorage.setItem(
          "qgs_audio_prefs",
          JSON.stringify({
            muted: this.muted,
            sfxEnabled: this.sfxEnabled,
            pulseEnabled: this.pulseEnabled,
            volume: this.volume,
          }),
        );
      } catch (_) {}
    }
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.applyGain();
      }
      if (this.ctx && this.ctx.state === "suspended")
        this.ctx.resume().catch(() => {});
    }
    applyGain() {
      if (this.masterGain)
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume,
          this.ctx.currentTime,
          0.02,
        );
    }
    setMuted(m) {
      this.muted = m;
      this.applyGain();
      this.savePrefs();
    }
    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.volume > 0 && this.muted) this.muted = false;
      this.applyGain();
      this.savePrefs();
    }
    tone(freq, endFreq, dur, type = "sine", vol = 0.16, pan = 0) {
      if (!this.ctx || !this.sfxEnabled || this.muted) return;
      const t = this.ctx.currentTime,
        osc = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq !== freq)
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          t + dur,
        );
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
        g.connect(p);
        p.connect(this.masterGain);
      } else g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    flip(toCeil, pan = 0) {
      this.tone(
        toCeil ? 260 : 520,
        toCeil ? 560 : 240,
        0.11,
        "triangle",
        0.14,
        pan,
      );
    }
    lane(pan = 0) {
      this.tone(360, 440, 0.06, "sine", 0.09, pan);
    }
    orb(combo, pan = 0) {
      const f = 520 + Math.min(14, combo) * 42;
      this.tone(f, f * 1.45, 0.13, "sine", 0.15, pan);
    }
    nearMiss(pan = 0) {
      this.tone(740, 1080, 0.09, "triangle", 0.12, pan);
    }
    ringPass(pan = 0) {
      this.tone(440, 880, 0.18, "triangle", 0.16, pan);
      this.tone(660, 1320, 0.22, "sine", 0.11, pan);
    }
    surgeStart() {
      this.tone(110, 48, 0.42, "sawtooth", 0.22, 0);
      this.tone(330, 990, 0.36, "triangle", 0.18, 0);
    }
    powerup(kind) {
      const f =
        kind === "slowmo"
          ? 320
          : kind === "magnet"
            ? 480
            : kind === "surge"
              ? 560
              : 420;
      this.tone(f, f * 1.7, 0.18, "triangle", 0.16, 0);
    }
    shieldBreak() {
      this.tone(240, 75, 0.22, "sawtooth", 0.19, 0);
    }
    crash() {
      this.tone(160, 38, 0.45, "sawtooth", 0.25, 0);
      this.tone(95, 30, 0.5, "square", 0.14, 0);
    }
    tickPulse(dt, playing, slowMo, surge) {
      if (!this.ctx || !this.pulseEnabled || this.muted || !playing) return;
      this.pulseTimer -= dt;
      const stepTime = slowMo ? 0.34 : surge ? 0.14 : 0.2;
      if (this.pulseTimer <= 0) {
        this.pulseTimer = stepTime;
        const notes = surge ? [110, 165, 220, 165] : [82.4, 98, 110, 98];
        const f = notes[this.pulseStep++ % notes.length];
        this.tone(f, f * 0.96, 0.09, "triangle", surge ? 0.08 : 0.05, 0);
      }
    }
  }

  // Full v2.0 JS Fallback Core (100% parity with C++20 game_core.cpp)
  class JsFallbackCore {
    constructor() {
      this.items = [];
      this.packed = new Float32Array(256 * ITEM_STRIDE);
      this.hud = new Float32Array(HUD_STRIDE);
      this.fx = new Float32Array(64 * FX_STRIDE);
      this.fxCount = 0;
      this.ghostSamples = [];
      this.phase = PHASE.MENU;
      this.mode = 0;
      this.shieldLvl = 0;
      this.slowLvl = 0;
      this.magLvl = 0;
      this.surgeLvl = 0;
      this.bestScore = 0;
      this.reducedMotion = false;
      this.viewportAspect = 16 / 9;
      this.recommendedTier = 2;
      this.autoQuality = true;
      this.dynamicResScale = 1.0;
      this.avgFrameMs = 16.6;
      this.perfGood = 0;
      this.perfBad = 0;
      this.reset(1);
    }
    mulberry32(a) {
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    maxShieldCharges() {
      return this.shieldLvl >= 4 ? 3 : this.shieldLvl >= 2 ? 2 : 1;
    }
    computeBaseFov() {
      const c = Math.max(0.45, Math.min(2.4, this.viewportAspect));
      return c < 1 ? 86 - (c - 0.45) * 14.5 : 75.5 - (c - 1) * 6.5;
    }
    reset(seed) {
      this.rng = this.mulberry32(seed >>> 0);
      this.items = [];
      this.fxCount = 0;
      this.t = 0;
      this.dist = 0;
      this.spawnTimer = 0;
      this.px = 0;
      this.py = 0.4;
      const baseSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5;
      this.speed = this.effSpeed = baseSpd;
      this.slowTimer =
        this.magnetTimer =
        this.dashTimer =
        this.doubleTimer =
        this.comboTimer =
          0;
      this.surgeMeter =
        this.surgeTimer =
        this.invulnTimer =
        this.zenShieldRegen =
          0;
      this.countdownTimer =
        this.hitstopTimer =
        this.shake =
        this.flipSquash =
        this.tunnelScroll =
          0;
      this.camRoll = this.camRollVel = this.camBank = 0;
      this.camFov = this.computeBaseFov();
      this.biomeIndex = 0;
      this.biomeBlend = 0;
      this.lastMilestone = 0;
      this.sectorsMask = 1;
      this.bufAct = 0;
      this.bufTimer = 0;
      this.orbs =
        this.bonusScore =
        this.combo =
        this.maxCombo =
        this.nearMisses =
        this.shieldSaves =
        this.flipsCount =
        this.ringsPassed =
        this.surgeCount =
          0;
      this.achMask = 0;
      this.nextId = 1;
      this.lane = this.safeLane = 1;
      this.surface = this.safeSurface = 0;
      this.alive = true;
      this.isNewBest = false;
      this.surgeWasReady = false;
      this.shieldCharges = this.mode === 3 || this.shieldLvl >= 1 ? 1 : 0;
      this.ghostCursor = 0;
      this.ghostX = 0;
      this.ghostY = 0.4;
      this.ghostRoll = 0;
      this.ghostActive = this.ghostSamples.length > 0;
      this.spawnRow(-48);
      this.packHud();
    }
    startRun(seed, withCountdown) {
      this.reset(seed);
      if (withCountdown) {
        this.phase = PHASE.COUNTDOWN;
        this.countdownTimer = 1.35;
      } else this.phase = PHASE.PLAYING;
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
      this.packHud();
    }
    score() {
      let mult = this.doubleTimer > 0 ? 2 : 1;
      if (this.surgeTimer > 0) mult *= 1.5;
      if (this.mode === 2) mult *= 1.5;
      return Math.floor(this.dist * 0.5 * mult) + this.bonusScore;
    }
    flowSpeed() {
      return this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN
        ? this.effSpeed
        : this.phase === PHASE.MENU
          ? 10.5
          : this.phase === PHASE.GAMEOVER
            ? this.effSpeed * 0.15
            : 0;
    }
    setBestScore(b) {
      this.bestScore = Math.max(0, b | 0);
    }
    setUpgrades(sh, sl, mg, su) {
      this.shieldLvl = Math.max(0, Math.min(5, sh | 0));
      this.slowLvl = Math.max(0, Math.min(5, sl | 0));
      this.magLvl = Math.max(0, Math.min(5, mg | 0));
      this.surgeLvl = Math.max(0, Math.min(5, su | 0));
    }
    setGameMode(m) {
      this.mode = Math.max(0, Math.min(3, m | 0));
    }
    setQualityTier(t) {
      this.recommendedTier = Math.max(0, Math.min(3, t | 0));
    }
    setAutoQuality(e) {
      this.autoQuality = Boolean(e);
      if (!this.autoQuality) this.dynamicResScale = 1.0;
    }
    setReducedMotion(e) {
      this.reducedMotion = Boolean(e);
      if (this.reducedMotion) {
        this.shake = 0;
        this.camBank = 0;
        this.camRollVel = 0;
        this.camRoll = this.surface ? Math.PI : 0;
      }
    }
    setViewportAspect(a) {
      if (a > 0.2 && a < 5) this.viewportAspect = a;
    }
    recordFrameTelemetry(ms) {
      if (ms <= 0 || ms > 250) return;
      this.avgFrameMs += (ms - this.avgFrameMs) * 0.08;
      if (!this.autoQuality) return;
      if (this.avgFrameMs > 19.8) {
        this.perfBad++;
        this.perfGood = 0;
        if (this.perfBad >= 24) {
          this.perfBad = 0;
          if (this.dynamicResScale > 0.68)
            this.dynamicResScale = Math.max(0.65, this.dynamicResScale - 0.1);
          else if (this.recommendedTier > 0) {
            this.recommendedTier--;
            this.dynamicResScale = 0.9;
          }
          this.avgFrameMs = 16.6;
        }
      } else if (this.avgFrameMs < 12.5) {
        this.perfGood++;
        this.perfBad = 0;
        if (this.perfGood >= 90) {
          this.perfGood = 0;
          if (this.dynamicResScale < 0.99)
            this.dynamicResScale = Math.min(1.0, this.dynamicResScale + 0.05);
          else if (this.recommendedTier < 2) this.recommendedTier++;
          this.avgFrameMs = 15.5;
        }
      }
    }
    clearGhost() {
      this.ghostSamples = [];
      this.ghostActive = false;
    }
    loadGhostFromPacked(flat) {
      this.ghostSamples = [];
      for (let i = 0; i + 3 < flat.length; i += 4)
        this.ghostSamples.push({
          t: flat[i],
          x: flat[i + 1],
          y: flat[i + 2],
          roll: flat[i + 3],
        });
      this.ghostCursor = 0;
      this.ghostActive = this.ghostSamples.length > 0;
    }
    pushFx(type, x, y, z, colorHint, intensity = 1) {
      if (this.fxCount >= 64) return;
      const o = this.fxCount++ * FX_STRIDE;
      this.fx[o] = type;
      this.fx[o + 1] = x;
      this.fx[o + 2] = y;
      this.fx[o + 3] = z;
      this.fx[o + 4] = colorHint;
      this.fx[o + 5] = intensity;
    }
    addSurgeCharge(amt) {
      if (this.surgeTimer > 0) return 0;
      this.surgeMeter = Math.min(
        1,
        this.surgeMeter + amt * (1 + this.surgeLvl * 0.12),
      );
      if (this.surgeMeter >= 1 && !this.surgeWasReady) {
        this.surgeWasReady = true;
        return EV.SURGE_READY;
      }
      return 0;
    }
    flip() {
      if (!this.alive || this.phase !== PHASE.PLAYING) return false;
      this.surface = 1 - this.surface;
      this.flipsCount++;
      this.flipSquash = this.reducedMotion ? 0 : 1;
      return true;
    }
    setSurface(s) {
      const t = s ? 1 : 0;
      return t !== this.surface && this.flip();
    }
    move(d) {
      if (!this.alive || this.phase !== PHASE.PLAYING) return false;
      const n = Math.max(0, Math.min(2, this.lane + d));
      if (n === this.lane) return false;
      this.lane = n;
      this.flipSquash = this.reducedMotion ? 0 : 0.55;
      return true;
    }
    activateSurge() {
      if (
        !this.alive ||
        this.phase !== PHASE.PLAYING ||
        this.surgeTimer > 0 ||
        this.surgeMeter < 1
      )
        return false;
      this.surgeMeter = 0;
      this.surgeWasReady = false;
      this.surgeTimer = 4.0 + this.surgeLvl * 0.6;
      this.surgeCount++;
      this.bonusScore += 200;
      this.shake = this.reducedMotion ? 0 : 0.75;
      this.pushFx(2, this.px, this.py, 0, 5, 1.4);
      return true;
    }
    queueFlip() {
      if (this.phase === PHASE.PLAYING && this.bufTimer <= 0 && this.flip())
        return;
      this.bufAct = 1;
      this.bufTimer = 0.15;
    }
    queueMove(d) {
      if (this.phase === PHASE.PLAYING && this.bufTimer <= 0 && this.move(d))
        return;
      this.bufAct = d < 0 ? 2 : 3;
      this.bufTimer = 0.15;
    }
    queueSetSurface(s) {
      const t = s ? 1 : 0;
      if (
        this.phase === PHASE.PLAYING &&
        this.bufTimer <= 0 &&
        this.setSurface(t)
      )
        return;
      this.bufAct = t ? 5 : 4;
      this.bufTimer = 0.15;
    }
    queueSurge() {
      if (this.phase === PHASE.PLAYING && this.activateSurge()) return;
      this.bufAct = 6;
      this.bufTimer = 0.15;
    }
    consumeBuffered() {
      if (this.bufTimer > 0 && this.bufAct) {
        const a = this.bufAct;
        this.bufAct = 0;
        this.bufTimer = 0;
        if (this.phase === PHASE.PLAYING) {
          if (a === 1) this.flip();
          else if (a === 2) this.move(-1);
          else if (a === 3) this.move(1);
          else if (a === 4) this.setSurface(0);
          else if (a === 5) this.setSurface(1);
          else if (a === 6) this.activateSurge();
        } else {
          this.bufAct = a;
          this.bufTimer = 0.15;
        }
      }
    }
    spawnRow(z) {
      const opts = [
        [this.safeLane, 1 - this.safeSurface],
        [this.safeLane, this.safeSurface],
      ];
      if (this.safeLane > 0) opts.push([this.safeLane - 1, this.safeSurface]);
      if (this.safeLane < 2) opts.push([this.safeLane + 1, this.safeSurface]);
      const safe = opts[Math.floor(this.rng() * opts.length)];
      this.safeLane = safe[0];
      this.safeSurface = safe[1];
      const cells = [];
      for (let l = 0; l < 3; l++)
        for (let s = 0; s < 2; s++)
          if (l !== this.safeLane || s !== this.safeSurface) cells.push([l, s]);
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        const tmp = cells[i];
        cells[i] = cells[j];
        cells[j] = tmp;
      }
      const maxB = this.mode === 3 ? 3 : 4,
        blocks = Math.min(maxB, 2 + Math.floor(this.t / 15));
      for (let i = 0; i < blocks; i++) {
        const y = cells[i][1] ? H - 0.8 : 0.8,
          bx = (cells[i][0] - 1) * LANE,
          r = this.rng();
        let k = KIND.BLOCK;
        if (this.t > 12 && i === 0 && r < 0.24) k = KIND.SWEEPER;
        else if (this.t > 8 && i === blocks - 1 && r < 0.28)
          k = KIND.PHASE_GATE;
        else if (this.t > 15 && i === 1 && r < 0.22) k = KIND.LASER_GATE;
        this.items.push({
          id: this.nextId++,
          kind: k,
          x: bx,
          y,
          z,
          baseX: bx,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: this.rng() * 6.283,
          aux: 0,
          surface: cells[i][1],
          active: true,
          dead: false,
          grazed: false,
        });
      }
      const roll = this.rng(),
        py = this.safeSurface ? H - 0.7 : 0.7,
        px = (this.safeLane - 1) * LANE;
      if (roll < 0.44)
        this.items.push({
          id: this.nextId++,
          kind: KIND.ORB,
          x: px,
          y: py,
          z,
          baseX: px,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: 0,
          aux: 0,
          surface: this.safeSurface,
          active: true,
          dead: false,
          grazed: false,
        });
      else if (roll < 0.56 && this.t > 5)
        this.items.push({
          id: this.nextId++,
          kind: KIND.HYPER_RING,
          x: px,
          y: py,
          z,
          baseX: px,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: 0,
          aux: 0,
          surface: this.safeSurface,
          active: true,
          dead: false,
          grazed: false,
        });
      else if (roll < 0.74 && this.t > 2.5) {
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
          y: py,
          z,
          baseX: px,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: 0,
          aux: 0,
          surface: this.safeSurface,
          active: true,
          dead: false,
          grazed: false,
        });
      }
    }
    compactItems() {
      let i = 0;
      while (i < this.items.length) {
        if (this.items[i].dead || this.items[i].z > 11) {
          this.items[i] = this.items[this.items.length - 1];
          this.items.pop();
        } else i++;
      }
    }
    runAutopilot() {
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
      if (rowZ < -1e8) return;
      const taken = [
        [false, false],
        [false, false],
        [false, false],
      ];
      for (const it of this.items)
        if (
          !it.dead &&
          it.active &&
          isHazardKind(it.kind) &&
          Math.abs(it.z - rowZ) < 0.02
        )
          taken[Math.max(0, Math.min(2, Math.round(it.baseX / LANE) + 1))][
            it.surface ? 1 : 0
          ] = true;
      let bL = this.lane,
        bS = this.surface,
        bC = 99;
      for (let l = 0; l < 3; l++)
        for (let s = 0; s < 2; s++)
          if (!taken[l][s]) {
            const c = Math.abs(l - this.lane) + (s !== this.surface ? 1 : 0);
            if (c < bC) {
              bC = c;
              bL = l;
              bS = s;
            }
          }
      this.setSurface(bS);
      if (bL !== this.lane) this.move(bL > this.lane ? 1 : -1);
    }
    updateCam(dt, flow) {
      const targetRoll = this.surface ? Math.PI : 0;
      if (this.reducedMotion) {
        this.camRoll = targetRoll;
        this.camRollVel = 0;
        this.camBank = 0;
        this.shake = 0;
      } else {
        this.camRollVel +=
          (135 * (targetRoll - this.camRoll) - 23 * this.camRollVel) * dt;
        this.camRoll += this.camRollVel * dt;
        this.camBank +=
          (-this.px * 0.034 - this.camBank) * Math.min(1, dt * 11);
        this.shake = Math.max(0, this.shake - dt * 2.0);
      }
      const targetFov =
        this.computeBaseFov() +
        (this.slowTimer > 0 ? -6.5 : 0) +
        (this.dashTimer > 0 ? 8.5 : 0) +
        (this.surgeTimer > 0 ? 10.5 : 0) +
        (flow - 14.5) * 0.42;
      this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 4.5);
      const nb = Math.floor(this.score() / 850) % BIOMES.length;
      if (nb !== this.biomeIndex) {
        this.biomeIndex = nb;
        this.biomeBlend = 0;
        this.sectorsMask |= 1 << nb;
      } else this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.85);
    }
    updateGhost(dt) {
      if (!this.ghostActive || !this.ghostSamples.length) return;
      while (
        this.ghostCursor + 1 < this.ghostSamples.length &&
        this.ghostSamples[this.ghostCursor + 1].t <= this.t
      )
        this.ghostCursor++;
      if (this.ghostCursor + 1 < this.ghostSamples.length) {
        const a = this.ghostSamples[this.ghostCursor],
          b = this.ghostSamples[this.ghostCursor + 1];
        const u = Math.max(
          0,
          Math.min(1, (this.t - a.t) / Math.max(0.0001, b.t - a.t)),
        );
        this.ghostX = a.x + (b.x - a.x) * u;
        this.ghostY = a.y + (b.y - a.y) * u;
        this.ghostRoll = a.roll + (b.roll - a.roll) * u;
      } else {
        const last = this.ghostSamples[this.ghostSamples.length - 1];
        this.ghostX = last.x;
        this.ghostY = last.y;
        this.ghostRoll = last.roll;
        if (this.t > last.t + dt) this.ghostActive = false;
      }
    }
    step(dt) {
      let ev = 0;
      this.fxCount = 0;
      if (this.phase !== PHASE.COUNTDOWN && this.bufTimer > 0) {
        this.bufTimer = Math.max(0, this.bufTimer - dt);
        if (!this.bufTimer) this.bufAct = 0;
      }
      if (this.phase === PHASE.PAUSED) {
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.COUNTDOWN) {
        this.countdownTimer -= dt;
        const fl = this.flowSpeed();
        this.tunnelScroll = (this.tunnelScroll + fl * dt) % 4;
        this.updateCam(dt, fl);
        if (this.countdownTimer <= 0) {
          this.countdownTimer = 0;
          this.phase = PHASE.PLAYING;
          this.consumeBuffered();
        }
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.MENU) {
        if (!this.alive || this.t > 55)
          this.reset(Math.floor(this.t * 1000) + 101);
        this.phase = PHASE.MENU;
        this.t += dt;
        this.speed = this.effSpeed = 12.5;
        this.dist += this.effSpeed * dt;
        this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 16);
        this.py +=
          ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 14);
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnRow(SPAWN_Z);
          this.spawnTimer = 0.92;
        }
        this.runAutopilot();
        for (const it of this.items) {
          it.z += this.effSpeed * dt;
          it.spawnAge += dt;
          it.scale = Math.min(1, 0.15 + it.spawnAge * 3.6);
          if (it.kind === KIND.PHASE_GATE)
            it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
          else if (it.kind === KIND.SWEEPER)
            it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.72;
          else if (it.kind === KIND.LASER_GATE) {
            it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30));
            it.active = it.aux > 0.35;
          } else if (it.kind !== KIND.BLOCK) it.rotY += dt * 2.8;
        }
        this.compactItems();
        this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4;
        this.updateCam(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.GAMEOVER) {
        this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4;
        this.updateCam(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateCam(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }

      const prevSurge = this.surgeCount;
      this.consumeBuffered();
      if (this.surgeCount > prevSurge) ev |= EV.SURGE_START;
      this.t += dt;
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.doubleTimer = Math.max(0, this.doubleTimer - dt);
      this.surgeTimer = Math.max(0, this.surgeTimer - dt);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (!this.comboTimer) this.combo = 0;
      }
      this.flipSquash = Math.max(0, this.flipSquash - dt * 6.5);
      if (this.mode === 3 && this.shieldCharges < this.maxShieldCharges()) {
        this.zenShieldRegen += dt;
        if (this.zenShieldRegen >= 8) {
          this.zenShieldRegen = 0;
          this.shieldCharges++;
          ev |= EV.SHIELD_PICKUP;
        }
      }
      const maxSpd = this.mode === 2 ? 40 : this.mode === 3 ? 26 : 35;
      const startSpd = this.mode === 2 ? 18.8 : this.mode === 3 ? 12.8 : 14.5;
      const accel = this.mode === 2 ? 0.42 : this.mode === 3 ? 0.22 : 0.33;
      this.speed = Math.min(maxSpd, startSpd + this.t * accel);
      const ts =
        this.surgeTimer > 0
          ? 1.55
          : this.dashTimer > 0
            ? 1.75
            : this.slowTimer > 0
              ? 0.56
              : 1;
      this.effSpeed = this.speed * ts;
      this.dist += this.effSpeed * dt;
      this.tunnelScroll = (this.tunnelScroll + this.effSpeed * dt) % 4;
      this.px += ((this.lane - 1) * LANE - this.px) * Math.min(1, dt * 19);
      this.py +=
        ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 16);
      this.spawnTimer -= dt * ts;
      if (this.spawnTimer <= 0) {
        this.spawnRow(SPAWN_Z);
        this.spawnTimer = Math.max(
          this.mode === 2 ? 0.54 : 0.6,
          1.02 - this.t * 0.0055,
        );
      }

      const magZ = -28 - this.magLvl * 4.5,
        magPull = 12 + this.magLvl * 2.2,
        magOn = this.magnetTimer > 0 || this.surgeTimer > 0;
      for (const it of this.items) {
        it.z += this.effSpeed * dt;
        it.spawnAge += dt;
        it.scale = Math.min(1, 0.15 + it.spawnAge * 3.6);
        if (it.kind === KIND.PHASE_GATE)
          it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
        else if (it.kind === KIND.SWEEPER)
          it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.72;
        else if (it.kind === KIND.LASER_GATE) {
          it.aux = Math.max(0, Math.min(1, (it.z + 45) / 30));
          it.active = it.aux > 0.35;
        } else if (it.kind !== KIND.BLOCK) {
          it.rotY += dt * 2.8;
          if (it.kind === KIND.HYPER_RING) it.aux = (this.t * 3) % 6.283;
        }
        if (it.dead) continue;
        if (
          magOn &&
          (it.kind === KIND.ORB || it.kind === KIND.SURGE_CELL) &&
          it.z > magZ &&
          it.z < 1.5
        ) {
          const p = Math.min(1, dt * magPull);
          it.x += (this.px - it.x) * p;
          it.y += (this.py - it.y) * p;
        }
        const haz = isHazardKind(it.kind);
        if (haz && it.active && !it.grazed && it.z > 0.4) {
          it.grazed = true;
          if (
            Math.abs(it.x - this.px) < 2.15 &&
            Math.abs(it.y - this.py) < 1.85
          ) {
            this.nearMisses++;
            this.bonusScore += 25;
            ev |= this.addSurgeCharge(0.12) | EV.NEAR_MISS;
          }
        }
        if (Math.abs(it.z) > 1.15) continue;
        if (haz) {
          if (!it.active || this.invulnTimer > 0) continue;
          const y0 = it.surface ? H - 1.6 : 0,
            y1 = it.surface ? H : 1.6,
            hx = it.kind === KIND.LASER_GATE ? 1.06 : 1.0;
          if (
            Math.abs(it.x - this.px) < hx &&
            this.py + 0.32 > y0 &&
            this.py - 0.32 < y1 &&
            Math.abs(it.z) < 0.72
          ) {
            if (this.surgeTimer > 0 || this.dashTimer > 0) {
              it.dead = true;
              this.bonusScore += this.surgeTimer > 0 ? 100 : 75;
              this.hitstopTimer = this.reducedMotion ? 0 : 0.028;
              this.shake = this.reducedMotion ? 0 : 0.45;
              ev |= EV.SHIELD_BREAK | EV.SMASH;
            } else if (this.shieldCharges > 0) {
              this.shieldCharges--;
              this.shieldSaves++;
              this.invulnTimer = 0.65;
              it.dead = true;
              this.hitstopTimer = this.reducedMotion ? 0 : 0.045;
              this.shake = this.reducedMotion ? 0 : 0.85;
              ev |= EV.SHIELD_BREAK;
            } else {
              this.alive = false;
              this.phase = PHASE.GAMEOVER;
              this.shake = this.reducedMotion ? 0 : 1.15;
              if (this.score() > this.bestScore) {
                this.bestScore = this.score();
                this.isNewBest = true;
              }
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
          const sm =
            (this.doubleTimer > 0 ? 2 : 1) * (this.surgeTimer > 0 ? 2 : 1);
          if (it.kind === KIND.ORB) {
            this.orbs++;
            this.combo++;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboTimer = 3.3;
            this.bonusScore +=
              50 * Math.min(6, 1 + Math.floor(this.combo / 3)) * sm;
            ev |= this.addSurgeCharge(0.08) | EV.ORB;
          } else if (it.kind === KIND.HYPER_RING) {
            this.ringsPassed++;
            this.combo += 2;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboTimer = 3.5;
            this.bonusScore += 150 * sm;
            ev |= this.addSurgeCharge(0.25) | EV.HYPER_RING;
          } else if (it.kind === KIND.SURGE_CELL) {
            this.bonusScore += 120 * sm;
            ev |= this.addSurgeCharge(0.45) | EV.SURGE_PICKUP;
          } else if (it.kind === KIND.SHIELD) {
            this.shieldCharges = Math.min(
              this.maxShieldCharges(),
              this.shieldCharges + 1,
            );
            this.bonusScore += 100;
            ev |= EV.SHIELD_PICKUP;
          } else if (it.kind === KIND.SLOWMO) {
            this.slowTimer = 4.5 + this.slowLvl * 0.8;
            this.bonusScore += 100;
            ev |= EV.SLOWMO_PICKUP;
          } else if (it.kind === KIND.MAGNET) {
            this.magnetTimer = 6.5 + this.magLvl * 1.0;
            this.bonusScore += 100;
            ev |= EV.MAGNET_PICKUP;
          } else if (it.kind === KIND.PHASE_DASH) {
            this.dashTimer = 2.5;
            this.bonusScore += 150;
            ev |= EV.DASH_PICKUP;
          } else if (it.kind === KIND.DOUBLE_SCORE) {
            this.doubleTimer = 8.0;
            this.bonusScore += 120;
            ev |= EV.DOUBLE_PICKUP;
          }
        }
      }
      this.compactItems();
      const sc = this.score();
      if (sc > this.bestScore) {
        this.bestScore = sc;
        this.isNewBest = true;
      }
      const ms = Math.floor(sc / 850);
      if (ms > this.lastMilestone) {
        this.lastMilestone = ms;
        ev |= EV.BIOME_SHIFT;
      }
      const prevA = this.achMask;
      if (this.orbs >= 1) this.achMask |= 1 << 0;
      if (this.combo >= 10) this.achMask |= 1 << 1;
      if (this.nearMisses >= 5) this.achMask |= 1 << 2;
      if (sc >= 1000) this.achMask |= 1 << 3;
      if (sc >= 5000) this.achMask |= 1 << 4;
      if (this.shieldSaves >= 1) this.achMask |= 1 << 5;
      if (this.combo >= 25) this.achMask |= 1 << 6;
      if (sc >= 15000) this.achMask |= 1 << 7;
      if (this.surgeCount >= 1) this.achMask |= 1 << 8;
      if (this.ringsPassed >= 5) this.achMask |= 1 << 9;
      if (this.mode === 2 && sc >= 2000) this.achMask |= 1 << 10;
      if (this.sectorsMask === 63) this.achMask |= 1 << 11;
      if (this.achMask !== prevA) ev |= EV.ACHIEVEMENT;
      this.updateGhost(dt);
      this.updateCam(dt, this.flowSpeed());
      this.packHud();
      return ev;
    }
    packItems() {
      const n = Math.min(256, this.items.length);
      for (let i = 0; i < n; i++) {
        const it = this.items[i],
          o = i * ITEM_STRIDE;
        this.packed[o] = it.id;
        this.packed[o + 1] = it.kind;
        this.packed[o + 2] = it.x;
        this.packed[o + 3] = it.y;
        this.packed[o + 4] = it.z;
        this.packed[o + 5] = it.rotY;
        this.packed[o + 6] = it.scale;
        this.packed[o + 7] = it.active ? 1 : 0;
        this.packed[o + 8] = it.aux;
        this.packed[o + 9] = it.surface;
      }
      return n;
    }
    packHud() {
      const slowCap = 4.5 + this.slowLvl * 0.8,
        magCap = 6.5 + this.magLvl * 1.0,
        surgeCap = 4.0 + this.surgeLvl * 0.6;
      const h = this.hud;
      h[0] = this.phase;
      h[1] = this.score();
      h[2] = this.bestScore;
      h[3] = this.orbs;
      h[4] = this.effSpeed;
      h[5] = this.speed / 14.5;
      h[6] = this.combo;
      h[7] = this.comboTimer / 3.3;
      h[8] = this.shieldCharges > 0 ? 1 : 0;
      h[9] = this.slowTimer;
      h[10] = Math.min(1, this.slowTimer / slowCap);
      h[11] = this.magnetTimer;
      h[12] = Math.min(1, this.magnetTimer / magCap);
      h[13] = this.px;
      h[14] = this.py;
      h[15] = this.camRoll;
      h[16] = this.camBank;
      h[17] = this.camFov;
      h[18] = this.shake;
      h[19] = this.flipSquash;
      h[20] = this.tunnelScroll;
      h[21] = this.biomeIndex;
      h[22] = this.biomeBlend;
      h[23] = this.countdownTimer;
      h[24] = this.dashTimer;
      h[25] = Math.min(1, this.dashTimer / 2.5);
      h[26] = this.doubleTimer;
      h[27] = Math.min(1, this.doubleTimer / 8.0);
      h[28] = this.ghostActive ? 1 : 0;
      h[29] = this.ghostX;
      h[30] = this.ghostY;
      h[31] = this.ghostRoll;
      h[32] = this.surgeMeter;
      h[33] = this.surgeTimer;
      h[34] = Math.min(1, this.surgeTimer / surgeCap);
      h[35] = this.shieldCharges;
      h[36] = this.maxShieldCharges();
      h[37] = this.invulnTimer;
      h[38] = this.dynamicResScale;
      h[39] = this.recommendedTier;
      h[40] = this.avgFrameMs;
      h[41] = this.ringsPassed;
      h[42] = this.mode;
      h[43] = this.dist;
      return HUD_STRIDE;
    }
  }

  // UI DOM bindings
  const ui = {
    score: $("uiScore"),
    high: $("uiHigh"),
    orbs: $("uiBank"),
    speed: $("uiSpeed"),
    lblScore: $("lblScore"),
    lblBest: $("lblBest"),
    lblBank: $("lblBank"),
    lblSpeed: $("lblSpeed"),
    overlay: $("modalOverlay"),
    optsOverlay: $("optsOverlay"),
    tag: $("modalTag"),
    title: $("modalTitle"),
    desc: $("modalDesc"),
    start: $("startBtn"),
    modeStrip: $("modeStrip"),
    mute: $("muteBtn"),
    iconSoundOn: $("iconSoundOn"),
    iconSoundOff: $("iconSoundOff"),
    soundStateLabel: $("soundStateLabel"),
    volumeSlider: $("volumeSlider"),
    volPercent: $("volPercent"),
    sfxToggleBtn: $("sfxToggleBtn"),
    synthMusicBtn: $("synthMusicBtn"),
    optsBtn: $("optsBtn"),
    closeOptsBtn: $("closeOptsBtn"),
    pause: $("pauseBtn"),
    badgeSurge: $("badgeSurge"),
    surgeLabel: $("surgeLabel"),
    barSurge: $("barSurge"),
    badgeShield: $("badgeShield"),
    shieldLabel: $("shieldLabel"),
    badgeSlowMo: $("badgeSlowMo"),
    barSlowMo: $("barSlowMo"),
    badgeMagnet: $("badgeMagnet"),
    barMagnet: $("barMagnet"),
    badgeDash: $("badgeDash"),
    barDash: $("barDash"),
    badgeDouble: $("badgeDouble"),
    barDouble: $("barDouble"),
    comboBadge: $("comboBadge"),
    comboText: $("comboText"),
    slowmoTint: $("slowmoTint"),
    dashTint: $("dashTint"),
    surgeTint: $("surgeTint"),
    countdown: $("countdownBanner"),
    callout: $("floatingCallout"),
    touchZones: $("touchZones"),
    dpadOverlay: $("dpadOverlay"),
    btnDpadLeft: $("btnDpadLeft"),
    btnDpadRight: $("btnDpadRight"),
    btnDpadFlip: $("btnDpadFlip"),
    surgeFab: $("surgeFab"),
    telemetryPill: $("telemetryPill"),
    flipHint: $("flipHintKey"),
    laneHint: $("laneHintKey"),
    surgeHint: $("surgeHintKey"),
    flipHintDesc: $("flipHintDesc"),
    laneHintDesc: $("laneHintDesc"),
    surgeHintDesc: $("surgeHintDesc"),
    upgradeBankVal: $("upgradeBankVal"),
    lvlShield: $("lvlShield"),
    buyShieldBtn: $("buyShieldBtn"),
    lvlSlow: $("lvlSlow"),
    buySlowBtn: $("buySlowBtn"),
    lvlMag: $("lvlMag"),
    buyMagBtn: $("buyMagBtn"),
    lvlSurge: $("lvlSurge"),
    buySurgeBtn: $("buySurgeBtn"),
    achGrid: $("achGrid"),
    lifeStats: $("lifeStats"),
    historyList: $("historyList"),
    langPills: $("langPills"),
    tierPills: $("tierPills"),
    touchModePills: $("touchModePills"),
    drsToggleBtn: $("drsToggleBtn"),
    ghostToggleBtn: $("ghostToggleBtn"),
    motionToggleBtn: $("motionToggleBtn"),
    telemetryToggleBtn: $("telemetryToggleBtn"),
    swipeSlider: $("swipeSlider"),
    swipeVal: $("swipeVal"),
  };

  const sfx = new SoundEffects();
  const canvas = $("gameCanvas"),
    box = $("viewport-container");
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !Platform.isMobile,
      powerPreference: "high-performance",
    });
  } catch (_) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    } catch (__) {}
  }

  const scene = new THREE.Scene();
  const bgColorObj = new THREE.Color(BIOMES[0].bg);
  scene.background = bgColorObj;
  scene.fog = new THREE.FogExp2(BIOMES[0].bg, 0.0175);

  const cam = new THREE.PerspectiveCamera(
    72,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    150,
  );
  scene.add(new THREE.AmbientLight(0xd8c8ff, 0.72));
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
  keyLight.position.set(4, 9, 6);
  scene.add(keyLight);

  // Tunnel & track
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const tunnelMat = new THREE.LineBasicMaterial({
    color: BIOMES[0].line,
    transparent: true,
    opacity: 0.48,
  });
  const floorMats = [
    new THREE.MeshBasicMaterial({
      color: BIOMES[0].floor,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshBasicMaterial({
      color: BIOMES[0].floor,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    }),
  ];
  const planeGeo = new THREE.PlaneGeometry(7.6, 128);
  const floorMesh = new THREE.Mesh(planeGeo, floorMats[0]);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, -54);
  tunnel.add(floorMesh);
  const ceilMesh = new THREE.Mesh(planeGeo, floorMats[1]);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.set(0, H, -54);
  tunnel.add(ceilMesh);

  const gridPts = [];
  for (let z = 8; z >= -116; z -= 4) {
    gridPts.push(
      -3.8,
      0,
      z,
      3.8,
      0,
      z,
      -3.8,
      H,
      z,
      3.8,
      H,
      z,
      -3.8,
      0,
      z,
      -3.8,
      H,
      z,
      3.8,
      0,
      z,
      3.8,
      H,
      z,
    );
  }
  for (const x of [-3.8, -1, 1, 3.8])
    gridPts.push(x, 0, 8, x, 0, -116, x, H, 8, x, H, -116);
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(gridPts, 3),
  );
  tunnel.add(new THREE.LineSegments(gridGeo, tunnelMat));

  const TIER_CONFIG = [
    { dprCap: 1.0, particles: 200, streaks: 64 },
    { dprCap: 1.4, particles: 380, streaks: 110 },
    { dprCap: 1.85, particles: 560, streaks: 165 },
    { dprCap: 2.0, particles: 800, streaks: 220 },
  ];
  const MAX_STREAKS = 220,
    MAX_PARTICLES = 800;

  // Speed streaks
  const sg = new THREE.BufferGeometry(),
    sp = new Float32Array(MAX_STREAKS * 3);
  for (let i = 0; i < MAX_STREAKS; i++) {
    sp[i * 3] = (Math.random() - 0.5) * 14;
    sp[i * 3 + 1] = Math.random() * H;
    sp[i * 3 + 2] = -Math.random() * 110;
  }
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const streakMat = new THREE.PointsMaterial({
    color: BIOMES[0].streak,
    size: 0.14,
    transparent: true,
    opacity: 0.7,
  });
  scene.add(new THREE.Points(sg, streakMat));

  // Particle system
  const pg = new THREE.BufferGeometry(),
    pp = new Float32Array(MAX_PARTICLES * 3),
    pv = new Float32Array(MAX_PARTICLES * 3),
    pc = new Float32Array(MAX_PARTICLES * 3),
    life = new Float32Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) pp[i * 3 + 1] = -999;
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  scene.add(
    new THREE.Points(
      pg,
      new THREE.PointsMaterial({
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  let pi = 0,
    activeTier = Platform.initialTier,
    appliedDrs = 1.0;
  const tmpCol = new THREE.Color();
  function emit(x, y, z, vx, vy, vz, hex) {
    const cap = TIER_CONFIG[activeTier].particles,
      i = pi++ % cap,
      k = i * 3;
    pp[k] = x;
    pp[k + 1] = y;
    pp[k + 2] = z;
    pv[k] = vx;
    pv[k + 1] = vy;
    pv[k + 2] = vz;
    tmpCol.setHex(hex);
    pc[k] = tmpCol.r;
    pc[k + 1] = tmpCol.g;
    pc[k + 2] = tmpCol.b;
    life[i] = 1;
  }
  function burst(x, y, n, hex, spd) {
    const count = Math.min(
      n,
      Math.floor(TIER_CONFIG[activeTier].particles * 0.35),
    );
    for (let i = 0; i < count; i++)
      emit(
        x,
        y,
        0,
        (Math.random() - 0.5) * spd,
        (Math.random() - 0.5) * spd,
        (Math.random() - 0.5) * spd,
        hex,
      );
  }

  // Player, Shield, Reticle & Ghost
  const player = new THREE.Group();
  scene.add(player);
  const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
  const coreMesh = new THREE.Mesh(
    coreGeo,
    new THREE.MeshStandardMaterial({
      color: ACCENT.player,
      emissive: 0x105548,
      metalness: 0.35,
      roughness: 0.2,
    }),
  );
  const coreEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(coreGeo),
    new THREE.LineBasicMaterial({ color: ACCENT.edge }),
  );
  player.add(coreMesh, coreEdge);
  const shieldBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.68, 1),
    new THREE.MeshBasicMaterial({
      color: ACCENT.shield,
      wireframe: true,
      transparent: true,
      opacity: 0.52,
    }),
  );
  shieldBubble.visible = false;
  player.add(shieldBubble);
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 24),
    new THREE.MeshBasicMaterial({
      color: ACCENT.player,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  reticle.rotation.x = -Math.PI / 2;
  scene.add(reticle);
  const ghostMesh = new THREE.Mesh(
    coreGeo,
    new THREE.MeshBasicMaterial({
      color: ACCENT.ghost,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
    }),
  );
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  // Shared Geometries & Materials for Zero-GC Mesh Pool
  const boxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.25),
    boxEdgeGeo = new THREE.EdgesGeometry(boxGeo);
  const laserGeo = new THREE.BoxGeometry(1.75, 1.55, 0.38),
    laserEdgeGeo = new THREE.EdgesGeometry(laserGeo);
  const orbGeo = new THREE.OctahedronGeometry(0.36, 0),
    puGeo = new THREE.OctahedronGeometry(0.44, 0);
  const ringGeo = new THREE.TorusGeometry(0.62, 0.09, 10, 24);
  const hazMat = new THREE.MeshStandardMaterial({
    color: ACCENT.hazardFill,
    emissive: 0x330519,
    roughness: 0.4,
  });
  const hazEdge = new THREE.LineBasicMaterial({ color: ACCENT.hazardEdge });
  const pActiveMat = new THREE.MeshStandardMaterial({
    color: ACCENT.phaseActiveFill,
    emissive: 0x4a044e,
    transparent: true,
    opacity: 0.88,
  });
  const pIdleMat = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.2,
  });
  const pActiveEdge = new THREE.LineBasicMaterial({
    color: ACCENT.phaseActiveEdge,
  });
  const pIdleEdge = new THREE.LineBasicMaterial({
    color: ACCENT.phaseIdleEdge,
    transparent: true,
    opacity: 0.35,
  });
  const laserMat = new THREE.MeshStandardMaterial({
    color: ACCENT.laserFill,
    emissive: 0x881337,
    transparent: true,
    opacity: 0.85,
  });
  const laserEdge = new THREE.LineBasicMaterial({ color: ACCENT.laserEdge });

  function createItemMesh(kind) {
    if (kind === KIND.BLOCK || kind === KIND.SWEEPER) {
      const g = new THREE.Group();
      g.add(
        new THREE.Mesh(boxGeo, hazMat),
        new THREE.LineSegments(boxEdgeGeo, hazEdge),
      );
      return g;
    }
    if (kind === KIND.PHASE_GATE) {
      const g = new THREE.Group(),
        f = new THREE.Mesh(boxGeo, pActiveMat),
        e = new THREE.LineSegments(boxEdgeGeo, pActiveEdge);
      f.name = "fill";
      e.name = "edge";
      g.add(f, e);
      return g;
    }
    if (kind === KIND.LASER_GATE) {
      const g = new THREE.Group(),
        f = new THREE.Mesh(laserGeo, laserMat.clone()),
        e = new THREE.LineSegments(laserEdgeGeo, laserEdge);
      f.name = "lfill";
      g.add(f, e);
      return g;
    }
    if (kind === KIND.HYPER_RING) {
      return new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: ACCENT.hyperRing,
          transparent: true,
          opacity: 0.92,
        }),
      );
    }
    const colorMap = {
      [KIND.ORB]: ACCENT.orb,
      [KIND.SHIELD]: ACCENT.shield,
      [KIND.SLOWMO]: ACCENT.slowmo,
      [KIND.MAGNET]: ACCENT.magnet,
      [KIND.PHASE_DASH]: ACCENT.dash,
      [KIND.DOUBLE_SCORE]: ACCENT.dbl,
      [KIND.SURGE_CELL]: ACCENT.surgeCell,
    };
    const col = colorMap[kind] || ACCENT.orb;
    return new THREE.Mesh(
      kind === KIND.ORB ? orbGeo : puGeo,
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      }),
    );
  }

  // Zero-GC Typed Mesh Pool
  const meshPool = Array.from({ length: 12 }, () => []);
  const activeMeshes = new Map();
  let frameStamp = 0;

  function acquireMesh(kind) {
    const bucket = meshPool[kind];
    if (bucket && bucket.length > 0) {
      const m = bucket.pop();
      m.visible = true;
      return m;
    }
    const m = createItemMesh(kind);
    m.userData.kind = kind;
    scene.add(m);
    return m;
  }
  function releaseAllMeshes() {
    for (const m of activeMeshes.values()) {
      m.visible = false;
      meshPool[m.userData.kind].push(m);
    }
    activeMeshes.clear();
  }

  // Engine Wrapper (WASM SIMD preferred, JsFallbackCore seamless fallback)
  let wasmCore = null;
  const fallbackCore = new JsFallbackCore();
  const engine = {
    isWasm: () => Boolean(wasmCore),
    step: (dt) => (wasmCore ? wasmCore._qgs_step(dt) : fallbackCore.step(dt)),
    startRun: (seed, cd) =>
      wasmCore
        ? wasmCore._qgs_start_run(seed, cd ? 1 : 0)
        : fallbackCore.startRun(seed, cd),
    pause: () => (wasmCore ? wasmCore._qgs_pause() : fallbackCore.pause()),
    resume: () => (wasmCore ? wasmCore._qgs_resume() : fallbackCore.resume()),
    enterMenu: () =>
      wasmCore ? wasmCore._qgs_enter_menu() : fallbackCore.enterMenu(),
    queueFlip: () =>
      wasmCore ? wasmCore._qgs_queue_flip() : fallbackCore.queueFlip(),
    queueMove: (d) =>
      wasmCore ? wasmCore._qgs_queue_move(d) : fallbackCore.queueMove(d),
    queueSetSurface: (s) =>
      wasmCore
        ? wasmCore._qgs_queue_set_surface(s)
        : fallbackCore.queueSetSurface(s),
    queueSurge: () =>
      wasmCore ? wasmCore._qgs_queue_surge() : fallbackCore.queueSurge(),
    surface: () => (wasmCore ? wasmCore._qgs_surface() : fallbackCore.surface),
    nearMisses: () =>
      wasmCore ? wasmCore._qgs_near_misses() : fallbackCore.nearMisses,
    flipsCount: () =>
      wasmCore ? wasmCore._qgs_flips_count() : fallbackCore.flipsCount,
    ringsPassed: () =>
      wasmCore ? wasmCore._qgs_rings_passed() : fallbackCore.ringsPassed,
    achMask: () => (wasmCore ? wasmCore._qgs_ach_mask() : fallbackCore.achMask),
    setBestScore: (b) =>
      wasmCore ? wasmCore._qgs_set_best_score(b) : fallbackCore.setBestScore(b),
    setUpgrades: (sh, sl, mg, su) =>
      wasmCore
        ? wasmCore._qgs_set_upgrades(sh, sl, mg, su)
        : fallbackCore.setUpgrades(sh, sl, mg, su),
    setGameMode: (m) =>
      wasmCore ? wasmCore._qgs_set_game_mode(m) : fallbackCore.setGameMode(m),
    setQualityTier: (t) =>
      wasmCore
        ? wasmCore._qgs_set_quality_tier(t)
        : fallbackCore.setQualityTier(t),
    setAutoQuality: (e) =>
      wasmCore
        ? wasmCore._qgs_set_auto_quality(e ? 1 : 0)
        : fallbackCore.setAutoQuality(e),
    setControlMode: (m) => (wasmCore ? wasmCore._qgs_set_control_mode(m) : 0),
    setSwipeThreshold: (px) =>
      wasmCore ? wasmCore._qgs_set_swipe_threshold(px) : 0,
    setReducedMotion: (e) =>
      wasmCore
        ? wasmCore._qgs_set_reduced_motion(e ? 1 : 0)
        : fallbackCore.setReducedMotion(e),
    setViewportAspect: (a) =>
      wasmCore
        ? wasmCore._qgs_set_viewport_aspect(a)
        : fallbackCore.setViewportAspect(a),
    recordFrameMs: (ms) =>
      wasmCore
        ? wasmCore._qgs_record_frame_ms(ms)
        : fallbackCore.recordFrameTelemetry(ms),
    clearGhost: () =>
      wasmCore ? wasmCore._qgs_clear_ghost() : fallbackCore.clearGhost(),
    loadGhost(samples) {
      const flat = new Float32Array(samples.length * 4);
      for (let i = 0; i < samples.length; i++) {
        flat[i * 4] = samples[i][0];
        flat[i * 4 + 1] = samples[i][1];
        flat[i * 4 + 2] = samples[i][2];
        flat[i * 4 + 3] = samples[i][3];
      }
      if (wasmCore) {
        const ptr = wasmCore._malloc(flat.byteLength);
        wasmCore.HEAPF32.set(flat, ptr >> 2);
        wasmCore._qgs_load_ghost(ptr, samples.length);
        wasmCore._free(ptr);
      } else fallbackCore.loadGhostFromPacked(flat);
    },
    hudFloat32() {
      if (wasmCore) {
        wasmCore._qgs_pack_hud();
        const base = wasmCore._qgs_hud_ptr() >> 2;
        return wasmCore.HEAPF32.subarray(base, base + HUD_STRIDE);
      }
      fallbackCore.packHud();
      return fallbackCore.hud;
    },
    packItems() {
      return wasmCore ? wasmCore._qgs_pack_items() : fallbackCore.packItems();
    },
    itemsBuffer() {
      if (wasmCore)
        return { f: wasmCore.HEAPF32, base: wasmCore._qgs_items_ptr() >> 2 };
      return { f: fallbackCore.packed, base: 0 };
    },
  };

  let gameMode = 0,
    touchMode = SaveStore.get().touchMode || 0,
    reducedMotion = Platform.prefersReducedMotion,
    swipeThreshold = 34;
  let lock = 0,
    lastCountdownSec = 0,
    calloutTimer = 0,
    ghostRecording = [],
    ghostRecTimer = 0;

  const getLangPack = () => I18N[SaveStore.get().lang] || I18N.en;
  const getDailySeed = () => {
    const d = new Date();
    return (
      (d.getUTCFullYear() * 10000 +
        (d.getUTCMonth() + 1) * 100 +
        d.getUTCDate()) >>>
      0
    );
  };
  const currentPhase = () => engine.hudFloat32()[0] | 0;

  function triggerCallout(text, color = "#35f0c8") {
    ui.callout.textContent = text;
    ui.callout.style.color = color;
    ui.callout.classList.remove("show");
    void ui.callout.offsetWidth;
    ui.callout.classList.add("show");
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => ui.callout.classList.remove("show"), 950);
  }

  function showModal(tag, title, descHtml, btnText, keepGuide = true) {
    ui.tag.textContent = tag;
    ui.title.textContent = title;
    ui.desc.innerHTML = descHtml;
    ui.start.textContent = btnText;
    $("powerupGuide").classList.toggle("hidden", !keepGuide);
    ui.overlay.classList.remove("hidden");
  }

  function applyLanguage() {
    const t = getLangPack();
    ui.lblScore.textContent = t.score;
    ui.lblBest.textContent = t.best;
    ui.lblBank.textContent = t.bank;
    ui.lblSpeed.textContent = t.speed;
    ui.flipHintDesc.textContent = t.flipDesc;
    ui.laneHintDesc.textContent = t.laneDesc;
    ui.surgeHintDesc.textContent = t.surgeDesc;
    if (currentPhase() === PHASE.MENU) {
      ui.desc.textContent = t.desc;
      ui.start.textContent = t.play;
    }
    for (const b of ui.langPills.querySelectorAll(".opt-pill"))
      b.classList.toggle("active", b.dataset.lang === SaveStore.get().lang);
  }

  function syncSoundUI() {
    const on = !sfx.muted && sfx.volume > 0;
    ui.iconSoundOn.classList.toggle("hidden", !on);
    ui.iconSoundOff.classList.toggle("hidden", on);
    ui.soundStateLabel.textContent = on ? "ON" : "OFF";
    ui.mute.setAttribute("aria-pressed", String(!on));
    ui.volumeSlider.value = String(Math.round(sfx.volume * 100));
    ui.volPercent.textContent = `${Math.round(sfx.volume * 100)}%`;
    ui.sfxToggleBtn.classList.toggle("active", sfx.sfxEnabled);
    ui.sfxToggleBtn.textContent = `SFX: ${sfx.sfxEnabled ? "ON" : "OFF"}`;
    ui.synthMusicBtn.classList.toggle("active", sfx.pulseEnabled);
    ui.synthMusicBtn.textContent = `PULSE: ${sfx.pulseEnabled ? "ON" : "OFF"}`;
  }

  function refreshProgressionUI() {
    const s = SaveStore.get();
    ui.high.textContent = pad(s.bestScore);
    ui.orbs.textContent = String(s.orbBank);
    ui.upgradeBankVal.textContent = String(s.orbBank);
    const cfg = [
      ["shield", ui.lvlShield, ui.buyShieldBtn, 50],
      ["slow", ui.lvlSlow, ui.buySlowBtn, 40],
      ["mag", ui.lvlMag, ui.buyMagBtn, 40],
      ["surge", ui.lvlSurge, ui.buySurgeBtn, 50],
    ];
    for (const [k, lbl, btn, base] of cfg) {
      const lv = s.upgrades[k] || 0,
        cost = base * (lv + 1);
      lbl.textContent = `Lv.${lv}/5`;
      btn.textContent = lv >= 5 ? "MAX" : String(cost);
      btn.disabled = lv >= 5 || s.orbBank < cost;
    }
    ui.achGrid.innerHTML = ACHIEVEMENTS.map(
      (a) =>
        `<div class="ach-chip ${s.achievements & a.mask ? "unlocked" : ""}">${a.label}</div>`,
    ).join("");
    ui.lifeStats.innerHTML = `<div><span>RUNS</span><strong>${s.lifetime.runs}</strong></div><div><span>ORBS</span><strong>${s.lifetime.orbs}</strong></div><div><span>RINGS</span><strong>${s.lifetime.rings || 0}</strong></div><div><span>NEAR MISS</span><strong>${s.lifetime.nearMisses}</strong></div>`;
    ui.historyList.innerHTML = s.history.length
      ? s.history
          .map(
            (r) =>
              `<div class="hist-row"><span>${r.mode} &bull; ${r.ts}</span><strong>${pad(r.score)} (+${r.orbs})</strong></div>`,
          )
          .join("")
      : `<div class="hist-empty">No runs recorded yet.</div>`;
  }

  function applyQualityTier(tier) {
    activeTier = Math.max(0, Math.min(3, tier));
    const cfg = TIER_CONFIG[activeTier];
    if (renderer)
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, cfg.dprCap) * appliedDrs,
      );
    pg.setDrawRange(0, cfg.particles);
    sg.setDrawRange(0, cfg.streaks);
    engine.setQualityTier(activeTier);
    for (const btn of ui.tierPills.querySelectorAll(".opt-pill"))
      btn.classList.toggle("active", Number(btn.dataset.tier) === activeTier);
  }

  function applyTouchMode(mode) {
    touchMode = Math.max(0, Math.min(2, mode | 0));
    SaveStore.get().touchMode = touchMode;
    SaveStore.save();
    engine.setControlMode(touchMode);
    ui.touchZones.classList.toggle(
      "hidden",
      !(Platform.isMobile && touchMode === 1),
    );
    ui.dpadOverlay.classList.toggle("hidden", touchMode !== 2);
    ui.flipHint.textContent =
      touchMode === 2
        ? "D-PAD / SPACE"
        : touchMode === 1
          ? "RIGHT / SPACE"
          : "SPACE / TAP";
    ui.laneHint.textContent =
      touchMode === 2
        ? "D-PAD / ← →"
        : touchMode === 1
          ? "LEFT / ← →"
          : "← → / SWIPE";
    for (const btn of ui.touchModePills.querySelectorAll(".opt-pill"))
      btn.classList.toggle("active", Number(btn.dataset.mode) === touchMode);
  }

  function syncGhostSetting() {
    const s = SaveStore.get();
    ui.ghostToggleBtn.classList.toggle("active", s.ghostEnabled);
    ui.ghostToggleBtn.textContent = s.ghostEnabled
      ? "BEST RUN GHOST: ON"
      : "BEST RUN GHOST: OFF";
    if (s.ghostEnabled && s.bestGhost.length >= 2)
      engine.loadGhost(s.bestGhost);
    else engine.clearGhost();
  }

  function syncDrsAndTelemetryUI() {
    const s = SaveStore.get();
    ui.drsToggleBtn.classList.toggle("active", s.autoDrs);
    ui.drsToggleBtn.textContent = s.autoDrs
      ? "DYNAMIC RES: ON"
      : "DYNAMIC RES: OFF";
    engine.setAutoQuality(s.autoDrs);
    ui.telemetryToggleBtn.classList.toggle("active", s.showTelemetry);
    ui.telemetryToggleBtn.textContent = s.showTelemetry
      ? "HUD TELEMETRY: ON"
      : "HUD TELEMETRY: OFF";
    ui.telemetryPill.classList.toggle("hidden", !s.showTelemetry);
  }

  function resize() {
    const w = box.clientWidth,
      h = Math.max(1, box.clientHeight);
    if (renderer) renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    engine.setViewportAspect(cam.aspect);
  }
  new ResizeObserver(resize).observe(box);
  resize();

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    engine.pause();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    applyQualityTier(activeTier);
    resize();
  });

  async function initEngine() {
    try {
      if (typeof createQGS === "function") wasmCore = await createQGS();
    } catch (_) {
      wasmCore = null;
    }
    const s = SaveStore.get();
    engine.setBestScore(s.bestScore);
    engine.setUpgrades(
      s.upgrades.shield || 0,
      s.upgrades.slow || 0,
      s.upgrades.mag || 0,
      s.upgrades.surge || 0,
    );
    engine.setGameMode(gameMode);
    engine.setReducedMotion(reducedMotion);
    ui.motionToggleBtn.classList.toggle("active", !reducedMotion);
    ui.motionToggleBtn.textContent = reducedMotion
      ? "REDUCED MOTION"
      : "FULL ROLL & SHAKE";
    applyQualityTier(activeTier);
    applyTouchMode(touchMode);
    syncDrsAndTelemetryUI();
    engine.setSwipeThreshold(swipeThreshold);
    syncGhostSetting();
    applyLanguage();
    syncSoundUI();
    refreshProgressionUI();
    resize();
    engine.enterMenu();
    ui.tag.textContent = engine.isWasm()
      ? "C++20 / WASM SIMD ENGINE"
      : "QUANTUM SHIFT v2 ENGINE";
    ui.start.disabled = false;
    ui.start.textContent = getLangPack().play;
  }
  initEngine();

  function startGame(withCountdown = false) {
    if (performance.now() < lock) return;
    sfx.init();
    releaseAllMeshes();
    const s = SaveStore.get();
    engine.setBestScore(s.bestScore);
    engine.setUpgrades(
      s.upgrades.shield || 0,
      s.upgrades.slow || 0,
      s.upgrades.mag || 0,
      s.upgrades.surge || 0,
    );
    engine.setGameMode(gameMode);
    syncGhostSetting();
    const seed =
      gameMode === 1 ? getDailySeed() : (Math.random() * 4294967296) >>> 0;
    ghostRecording = [];
    ghostRecTimer = 0;
    lastCountdownSec = 0;
    engine.startRun(seed, withCountdown);
    player.position.set(0, 0.4, 0);
    player.scale.set(1, 1, 1);
    player.visible = true;
    ui.score.textContent = pad(0);
    ui.speed.textContent = "1.0x";
    ui.slowmoTint.classList.remove("active");
    ui.dashTint.classList.remove("active");
    ui.surgeTint.classList.remove("active");
    ui.countdown.classList.add("hidden");
    ui.overlay.classList.add("hidden");
  }

  function onRunEnded(finalScore, finalOrbs) {
    lock = performance.now() + 520;
    sfx.crash();
    Platform.haptic([45, 30, 80]);
    burst(player.position.x, player.position.y, 90, ACCENT.hazardEdge, 10);
    burst(player.position.x, player.position.y, 55, ACCENT.player, 8);
    player.visible = false;
    ghostMesh.visible = false;
    ui.surgeFab.classList.add("hidden");
    ui.slowmoTint.classList.remove("active");
    ui.dashTint.classList.remove("active");
    ui.surgeTint.classList.remove("active");
    const isRecord = SaveStore.recordRun({
      score: finalScore,
      orbs: finalOrbs,
      nearMisses: engine.nearMisses(),
      flips: engine.flipsCount(),
      rings: engine.ringsPassed(),
      mode: MODE_NAMES[gameMode] || "ENDLESS",
      ghostRecording,
      achMask: engine.achMask(),
    });
    refreshProgressionUI();
    setTimeout(() => {
      if (currentPhase() !== PHASE.GAMEOVER) return;
      const bestVal = SaveStore.get().bestScore,
        t = getLangPack();
      const badge = isRecord
        ? `<br><strong style="color:#ffb938">NEW PERSONAL RECORD</strong>`
        : "";
      showModal(
        "RUN TERMINATED",
        "GRID COLLISION",
        `Score <strong>${pad(finalScore)}</strong> &nbsp;&bull;&nbsp; Orbs <strong>+${finalOrbs}</strong> &nbsp;&bull;&nbsp; Best <strong>${pad(bestVal)}</strong>${badge}`,
        t.again,
        false,
      );
    }, 500);
  }

  function togglePause() {
    const p = currentPhase(),
      t = getLangPack();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.pause();
      ui.countdown.classList.add("hidden");
      showModal("PAUSED", "GAME PAUSED", t.desc, t.resume, true);
    } else if (p === PHASE.PAUSED) {
      engine.resume();
      ui.overlay.classList.add("hidden");
    }
  }

  function flip() {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueFlip();
      sfx.flip(engine.surface() === 0, player.position.x / 3);
      Platform.haptic(12);
      burst(player.position.x, player.position.y, 14, ACCENT.player, 4.5);
    }
  }
  const setSurface = (s) => {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueSetSurface(s);
      sfx.flip(s === 1, player.position.x / 3);
      Platform.haptic(10);
    }
  };
  const move = (d) => {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueMove(d);
      sfx.lane(player.position.x / 3);
      Platform.haptic(8);
    }
  };
  const triggerSurge = () => {
    if (currentPhase() === PHASE.PLAYING) engine.queueSurge();
  };

  // Pointer / Touch / D-Pad / Surge FAB
  let sx = 0,
    sid = null;
  const onUi = (e) =>
    e.target.closest(
      ".hud-actions, .modal-card, .dpad-overlay, .surge-fab, button, input",
    );
  window.addEventListener("pointerdown", (e) => {
    if (!onUi(e)) {
      sx = e.clientX;
      sid = e.pointerId;
    }
  });
  window.addEventListener("pointerup", (e) => {
    if (sid !== e.pointerId) return;
    const dx = e.clientX - sx;
    sid = null;
    const p = currentPhase();
    if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) return;
    if (touchMode === 2) return;
    if (Platform.isMobile && touchMode === 1) {
      if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1);
      else if (e.clientX < window.innerWidth * 0.5)
        move(e.clientX < window.innerWidth * 0.25 ? -1 : 1);
      else flip();
      return;
    }
    if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1);
    else flip();
  });

  ui.btnDpadLeft.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    move(-1);
  });
  ui.btnDpadRight.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    move(1);
  });
  ui.btnDpadFlip.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    flip();
  });
  ui.surgeFab.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    triggerSurge();
  });

  let wheelCooldown = 0;
  window.addEventListener(
    "wheel",
    (e) => {
      if (
        wheelCooldown <= 0 &&
        Math.abs(e.deltaX) > 28 &&
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      ) {
        move(e.deltaX > 0 ? 1 : -1);
        wheelCooldown = 0.16;
      }
    },
    { passive: true },
  );

  // Mode strip & Hangar listeners
  ui.modeStrip.addEventListener("click", (e) => {
    const btn = e.target.closest(".mode-chip");
    if (!btn) return;
    gameMode = Number(btn.dataset.mode) || 0;
    for (const c of ui.modeStrip.querySelectorAll(".mode-chip"))
      c.classList.toggle("active", c === btn);
  });
  ui.start.addEventListener("click", () => {
    ui.start.blur();
    const p = currentPhase();
    if (p === PHASE.PAUSED) togglePause();
    else if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) startGame(false);
  });
  ui.mute.addEventListener("click", () => {
    sfx.init();
    sfx.setMuted(!sfx.muted);
    syncSoundUI();
    ui.mute.blur();
  });
  ui.volumeSlider.addEventListener("input", (e) => {
    sfx.init();
    sfx.setVolume(Number(e.target.value) / 100);
    syncSoundUI();
  });
  ui.sfxToggleBtn.addEventListener("click", () => {
    sfx.init();
    sfx.sfxEnabled = !sfx.sfxEnabled;
    sfx.savePrefs();
    syncSoundUI();
  });
  ui.synthMusicBtn.addEventListener("click", () => {
    sfx.init();
    sfx.pulseEnabled = !sfx.pulseEnabled;
    sfx.savePrefs();
    syncSoundUI();
  });
  ui.optsBtn.addEventListener("click", () => {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) engine.pause();
    refreshProgressionUI();
    ui.optsOverlay.classList.remove("hidden");
    ui.optsBtn.blur();
  });
  ui.closeOptsBtn.addEventListener("click", () => {
    ui.optsOverlay.classList.add("hidden");
    if (
      currentPhase() === PHASE.PAUSED &&
      ui.overlay.classList.contains("hidden")
    )
      engine.resume();
  });
  document.querySelector(".tab-bar").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;
    for (const b of document.querySelectorAll(".tab-btn"))
      b.classList.toggle("active", b === btn);
    for (const panel of document.querySelectorAll(".tab-panel"))
      panel.classList.toggle("hidden", panel.id !== `tab-${btn.dataset.tab}`);
  });
  ui.langPills.addEventListener("click", (e) => {
    const btn = e.target.closest(".opt-pill");
    if (!btn) return;
    SaveStore.get().lang = btn.dataset.lang;
    SaveStore.save();
    applyLanguage();
  });
  const bindBuy = (btn, key, base) =>
    btn.addEventListener("click", () => {
      const s = SaveStore.get(),
        lv = s.upgrades[key] || 0,
        cost = base * (lv + 1);
      if (lv < 5 && s.orbBank >= cost) {
        s.orbBank -= cost;
        s.upgrades[key] = lv + 1;
        SaveStore.save();
        refreshProgressionUI();
      }
    });
  bindBuy(ui.buyShieldBtn, "shield", 50);
  bindBuy(ui.buySlowBtn, "slow", 40);
  bindBuy(ui.buyMagBtn, "mag", 40);
  bindBuy(ui.buySurgeBtn, "surge", 50);
  ui.ghostToggleBtn.addEventListener("click", () => {
    const s = SaveStore.get();
    s.ghostEnabled = !s.ghostEnabled;
    SaveStore.save();
    syncGhostSetting();
  });
  ui.drsToggleBtn.addEventListener("click", () => {
    const s = SaveStore.get();
    s.autoDrs = !s.autoDrs;
    SaveStore.save();
    if (!s.autoDrs) {
      appliedDrs = 1.0;
      applyQualityTier(activeTier);
    }
    syncDrsAndTelemetryUI();
  });
  ui.telemetryToggleBtn.addEventListener("click", () => {
    const s = SaveStore.get();
    s.showTelemetry = !s.showTelemetry;
    SaveStore.save();
    syncDrsAndTelemetryUI();
  });
  ui.tierPills.addEventListener("click", (e) => {
    const btn = e.target.closest(".opt-pill");
    if (btn) applyQualityTier(Number(btn.dataset.tier));
  });
  ui.touchModePills.addEventListener("click", (e) => {
    const btn = e.target.closest(".opt-pill");
    if (btn) applyTouchMode(Number(btn.dataset.mode));
  });
  ui.motionToggleBtn.addEventListener("click", () => {
    reducedMotion = !reducedMotion;
    ui.motionToggleBtn.classList.toggle("active", !reducedMotion);
    ui.motionToggleBtn.textContent = reducedMotion
      ? "REDUCED MOTION"
      : "FULL ROLL & SHAKE";
    engine.setReducedMotion(reducedMotion);
  });
  ui.swipeSlider.addEventListener("input", (e) => {
    swipeThreshold = Number(e.target.value);
    ui.swipeVal.textContent = `${swipeThreshold}px`;
    engine.setSwipeThreshold(swipeThreshold);
  });
  ui.pause.addEventListener("click", () => {
    togglePause();
    ui.pause.blur();
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const k = e.code;
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)
    )
      e.preventDefault();
    if (k === "KeyP" || k === "Escape") {
      if (!ui.optsOverlay.classList.contains("hidden")) {
        ui.closeOptsBtn.click();
        return;
      }
      return togglePause();
    }
    if (k === "KeyM") return ui.mute.click();
    if (k === "KeyR" && ui.optsOverlay.classList.contains("hidden")) {
      startGame(false);
      return;
    }
    const p = currentPhase();
    if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) {
      if (k === "Space" || k === "Enter") {
        if (p === PHASE.PAUSED) togglePause();
        else startGame(false);
      }
      return;
    }
    if (k === "Space") flip();
    else if (k === "ArrowUp" || k === "KeyW") setSurface(1);
    else if (k === "ArrowDown" || k === "KeyS") setSurface(0);
    else if (k === "ArrowLeft" || k === "KeyA") move(-1);
    else if (k === "ArrowRight" || k === "KeyD") move(1);
    else if (k === "KeyE" || k === "ShiftLeft" || k === "ShiftRight")
      triggerSurge();
  });

  // Full Gamepad API Polling (Xbox / PlayStation / Generic)
  const gpPrev = {
    left: false,
    right: false,
    up: false,
    down: false,
    flip: false,
    surge: false,
    pause: false,
  };
  function pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let gp = null;
    for (let i = 0; i < pads.length; i++)
      if (pads[i] && pads[i].connected) {
        gp = pads[i];
        break;
      }
    if (!gp) return;
    const axX = gp.axes[0] || 0,
      axY = gp.axes[1] || 0,
      b = gp.buttons;
    const pressed = (idx) => Boolean(b[idx] && b[idx].pressed);
    const cur = {
      left: axX < -0.45 || pressed(14),
      right: axX > 0.45 || pressed(15),
      up: axY < -0.55 || pressed(12),
      down: axY > 0.55 || pressed(13),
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
      if (p === PHASE.PAUSED) togglePause();
      else startGame(false);
    }
    Object.assign(gpPrev, cur);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && currentPhase() === PHASE.PLAYING) togglePause();
  });
  window.addEventListener("blur", () => {
    if (currentPhase() === PHASE.PLAYING) togglePause();
  });

  function syncItems() {
    frameStamp = (frameStamp + 1) | 0;
    const n = engine.packItems(),
      { f, base } = engine.itemsBuffer();
    for (let i = 0; i < n; i++) {
      const o = base + i * ITEM_STRIDE;
      const id = f[o] | 0,
        kind = f[o + 1] | 0;
      let m = activeMeshes.get(id);
      if (!m) {
        m = acquireMesh(kind);
        activeMeshes.set(id, m);
      }
      m.userData.stamp = frameStamp;
      m.position.set(f[o + 2], f[o + 3], f[o + 4]);
      m.rotation.y = f[o + 5];
      const sc = f[o + 6] || 1;
      m.scale.set(sc, sc, sc);
      const act = f[o + 7] > 0.5,
        aux = f[o + 8];
      if (kind === KIND.PHASE_GATE) {
        const fill = m.getObjectByName("fill"),
          edge = m.getObjectByName("edge");
        if (fill) fill.material = act ? pActiveMat : pIdleMat;
        if (edge) edge.material = act ? pActiveEdge : pIdleEdge;
      } else if (kind === KIND.LASER_GATE) {
        const lf = m.getObjectByName("lfill");
        if (lf) {
          lf.material.opacity = 0.2 + aux * 0.78;
          lf.material.emissiveIntensity = 0.3 + aux * 1.4;
        }
      } else if (kind === KIND.HYPER_RING) {
        m.rotation.z = aux;
      }
    }
    for (const [id, m] of activeMeshes) {
      if (m.userData.stamp !== frameStamp) {
        m.visible = false;
        meshPool[m.userData.kind].push(m);
        activeMeshes.delete(id);
      }
    }
  }

  const cFrom = new THREE.Color(),
    cTo = new THREE.Color();
  function applyBiome(biomeIdx, blend) {
    const cur = BIOMES[biomeIdx % BIOMES.length],
      prev = BIOMES[(biomeIdx + BIOMES.length - 1) % BIOMES.length];
    cFrom.setHex(prev.bg);
    cTo.setHex(cur.bg);
    bgColorObj.copy(cFrom).lerp(cTo, blend);
    scene.fog.color.copy(bgColorObj);
    cFrom.setHex(prev.line);
    cTo.setHex(cur.line);
    tunnelMat.color.copy(cFrom).lerp(cTo, blend);
    cFrom.setHex(prev.floor);
    cTo.setHex(cur.floor);
    for (const fm of floorMats) fm.color.copy(cFrom).lerp(cTo, blend);
    cFrom.setHex(prev.streak);
    cTo.setHex(cur.streak);
    streakMat.color.copy(cFrom).lerp(cTo, blend);
  }

  const up = new THREE.Vector3(),
    look = new THREE.Vector3();
  let telemetryTimer = 0;

  function stepSimulation(dt) {
    if (wheelCooldown > 0) wheelCooldown = Math.max(0, wheelCooldown - dt);
    const ev = engine.step(dt),
      h = engine.hudFloat32();
    const phase = h[0] | 0,
      score = h[1] | 0,
      orbs = h[3] | 0,
      effSpeed = h[4],
      speedMult = h[5],
      combo = h[6] | 0;
    const shielded = h[8] > 0.5,
      slowT = h[9],
      slowPct = h[10] * 100,
      magT = h[11],
      magPct = h[12] * 100;
    const px = h[13],
      py = h[14],
      roll = h[15],
      bank = h[16],
      fov = h[17],
      shake = h[18],
      squash = h[19],
      scroll = h[20];
    const biomeIdx = h[21] | 0,
      biomeBlend = h[22],
      cdTimer = h[23],
      dashT = h[24],
      dashPct = h[25] * 100,
      dblT = h[26],
      dblPct = h[27] * 100;
    const ghostOn = h[28] > 0.5,
      gx = h[29],
      gy = h[30],
      gRoll = h[31];
    const surgeMeter = h[32],
      surgeT = h[33],
      surgePct = h[34] * 100,
      shieldCh = h[35] | 0,
      invulnT = h[37];
    const drsScale = h[38] || 1.0,
      avgMs = h[40] || 16.6;

    const playing = phase === PHASE.PLAYING,
      activeRun = playing || phase === PHASE.COUNTDOWN;
    sfx.tickPulse(dt, playing, slowT > 0, surgeT > 0);
    applyBiome(biomeIdx, biomeBlend);

    if (Math.abs(drsScale - appliedDrs) > 0.04 && SaveStore.get().autoDrs) {
      appliedDrs = drsScale;
      if (renderer)
        renderer.setPixelRatio(
          Math.min(
            window.devicePixelRatio || 1,
            TIER_CONFIG[activeTier].dprCap,
          ) * appliedDrs,
        );
    }

    telemetryTimer += dt;
    if (telemetryTimer >= 0.25 && SaveStore.get().showTelemetry) {
      telemetryTimer = 0;
      const fps = Math.round(1000 / Math.max(4, avgMs));
      ui.telemetryPill.textContent = `${fps} FPS • ${engine.isWasm() ? "WASM SIMD" : "JS v2"} • DRS ${Math.round(appliedDrs * 100)}%`;
    }

    if (phase === PHASE.COUNTDOWN) {
      const sec = Math.max(1, Math.ceil(cdTimer));
      if (sec !== lastCountdownSec) {
        lastCountdownSec = sec;
        ui.countdown.textContent = String(sec);
        ui.countdown.classList.remove("hidden");
      }
    } else ui.countdown.classList.add("hidden");

    const flow = playing
      ? effSpeed
      : phase === PHASE.MENU
        ? 10.5
        : phase === PHASE.GAMEOVER
          ? effSpeed * 0.15
          : 0;
    tunnel.position.z = scroll;

    const streakCap = TIER_CONFIG[activeTier].streaks;
    for (let i = 0; i < streakCap; i++) {
      sp[i * 3 + 2] += flow * dt;
      if (sp[i * 3 + 2] > 8) sp[i * 3 + 2] = -108;
    }
    sg.attributes.position.needsUpdate = true;

    const pCap = TIER_CONFIG[activeTier].particles;
    for (let i = 0; i < pCap; i++) {
      if (life[i] <= 0) continue;
      const k = i * 3;
      pp[k] += pv[k] * dt;
      pp[k + 1] += pv[k + 1] * dt;
      pp[k + 2] += (pv[k + 2] + flow) * dt;
      life[i] -= dt * 1.4;
      const f = Math.max(0, 1 - dt * 1.6);
      pc[k] *= f;
      pc[k + 1] *= f;
      pc[k + 2] *= f;
      if (life[i] <= 0) pp[k + 1] = -999;
    }
    pg.attributes.position.needsUpdate = true;
    pg.attributes.color.needsUpdate = true;

    if (activeRun || phase === PHASE.MENU) {
      player.visible = invulnT <= 0 || Math.floor(invulnT * 24) % 2 === 0;
      player.position.set(px, py, 0);
      coreMesh.rotation.x -= flow * dt * 0.38;
      coreEdge.rotation.x = coreMesh.rotation.x;
      player.scale.set(1 - squash * 0.22, 1 + squash * 0.28, 1 - squash * 0.22);
      shieldBubble.visible = shielded || dashT > 0 || surgeT > 0;
      if (shieldBubble.visible) {
        shieldBubble.material.color.setHex(
          surgeT > 0
            ? ACCENT.hyperRing
            : dashT > 0
              ? ACCENT.dash
              : ACCENT.shield,
        );
        shieldBubble.rotation.y += dt * 2.1;
        shieldBubble.rotation.z -= dt * 1.4;
      }
      reticle.position.set(px, engine.surface() ? H - 0.04 : 0.04, 0);
      ghostMesh.visible = playing && ghostOn;
      if (ghostMesh.visible) {
        ghostMesh.position.set(gx, gy, -0.4);
        ghostMesh.rotation.z = gRoll;
      }
      const trailCol =
        surgeT > 0
          ? ACCENT.hyperRing
          : dashT > 0
            ? ACCENT.dash
            : magT > 0
              ? ACCENT.magnet
              : slowT > 0
                ? ACCENT.slowmo
                : ACCENT.player;
      emit(
        px,
        py,
        0.5,
        (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 0.6,
        2,
        trailCol,
      );
      syncItems();
    }

    if (playing) {
      ghostRecTimer += dt;
      if (ghostRecTimer >= 0.08 && ghostRecording.length < 600) {
        ghostRecTimer = 0;
        ghostRecording.push([
          Number((ghostRecording.length * 0.08).toFixed(2)),
          Number(px.toFixed(2)),
          Number(py.toFixed(2)),
          Number(roll.toFixed(2)),
        ]);
      }
      const pan = px / 3;
      if (ev & EV.ORB) {
        sfx.orb(combo, pan);
        burst(px, py, 22, ACCENT.orb, 6);
      }
      if (ev & EV.HYPER_RING) {
        sfx.ringPass(pan);
        burst(px, py, 34, ACCENT.hyperRing, 8);
        triggerCallout("HYPER RING +150", "#00f5d4");
      }
      if (ev & EV.SURGE_PICKUP) {
        sfx.powerup("surge");
        burst(px, py, 30, ACCENT.surgeCell, 7);
        triggerCallout("SURGE CELL +45%", "#c084fc");
      }
      if (ev & EV.SURGE_READY) {
        sfx.powerup("surge");
        Platform.haptic([20, 20, 20]);
        triggerCallout("QUANTUM SURGE READY!", "#00f5d4");
      }
      if (ev & EV.SURGE_START) {
        sfx.surgeStart();
        Platform.haptic([40, 20, 60]);
        burst(px, py, 65, ACCENT.hyperRing, 11);
        triggerCallout("QUANTUM SURGE!", "#00f5d4");
      }
      if (ev & EV.SHIELD_PICKUP) {
        sfx.powerup("shield");
        burst(px, py, 28, ACCENT.shield, 7);
        triggerCallout(`AEGIS x${shieldCh}`, "#35f0c8");
      }
      if (ev & EV.SHIELD_BREAK) {
        sfx.shieldBreak();
        Platform.haptic([28, 18, 42]);
        burst(px, py, 50, ev & EV.SMASH ? ACCENT.hyperRing : ACCENT.shield, 9);
        triggerCallout(
          ev & EV.SMASH
            ? surgeT > 0
              ? "SURGE SMASH +100"
              : "SMASH +75"
            : "SHIELD SAVED",
          "#35f0c8",
        );
      }
      if (ev & EV.SLOWMO_PICKUP) {
        sfx.powerup("slowmo");
        burst(px, py, 28, ACCENT.slowmo, 7);
        triggerCallout("CHRONO WARP", "#38bdf8");
      }
      if (ev & EV.MAGNET_PICKUP) {
        sfx.powerup("magnet");
        burst(px, py, 28, ACCENT.magnet, 7);
        triggerCallout("ORB MAGNET", "#d946ef");
      }
      if (ev & EV.DASH_PICKUP) {
        sfx.powerup("magnet");
        burst(px, py, 32, ACCENT.dash, 8);
        triggerCallout("PHASE DASH", "#fb923c");
      }
      if (ev & EV.DOUBLE_PICKUP) {
        sfx.powerup("shield");
        burst(px, py, 32, ACCENT.dbl, 8);
        triggerCallout("2X SCORE", "#a3e635");
      }
      if (ev & EV.NEAR_MISS) {
        sfx.nearMiss(pan);
        triggerCallout("NEAR MISS +25", "#ffb938");
      }
      if (ev & EV.BIOME_SHIFT) triggerCallout("SECTOR SHIFT", "#a98bff");
      if (ev & EV.ACHIEVEMENT) triggerCallout("MEDAL UNLOCKED", "#ffb938");

      const surgeReady = surgeMeter >= 0.999 && surgeT <= 0;
      ui.badgeSurge.classList.toggle("ready", surgeReady || surgeT > 0);
      ui.surgeLabel.textContent =
        surgeT > 0
          ? "SURGE ACTIVE"
          : surgeReady
            ? "SURGE READY [E]"
            : `SURGE ${Math.round(surgeMeter * 100)}%`;
      ui.barSurge.style.width = `${Math.min(100, surgeT > 0 ? surgePct : surgeMeter * 100)}%`;
      ui.surgeFab.classList.toggle("hidden", !surgeReady);
      ui.surgeTint.classList.toggle("active", surgeT > 0);

      ui.badgeShield.classList.toggle("hidden", !shielded);
      if (shielded) ui.shieldLabel.textContent = `AEGIS x${shieldCh}`;
      ui.badgeSlowMo.classList.toggle("hidden", slowT <= 0);
      ui.slowmoTint.classList.toggle("active", slowT > 0);
      if (slowT > 0) ui.barSlowMo.style.width = `${Math.min(100, slowPct)}%`;
      ui.badgeMagnet.classList.toggle("hidden", magT <= 0);
      if (magT > 0) ui.barMagnet.style.width = `${Math.min(100, magPct)}%`;
      ui.badgeDash.classList.toggle("hidden", dashT <= 0);
      ui.dashTint.classList.toggle("active", dashT > 0);
      if (dashT > 0) ui.barDash.style.width = `${Math.min(100, dashPct)}%`;
      ui.badgeDouble.classList.toggle("hidden", dblT <= 0);
      if (dblT > 0) ui.barDouble.style.width = `${Math.min(100, dblPct)}%`;
      ui.comboBadge.classList.toggle("hidden", combo < 2);
      if (combo >= 2) ui.comboText.textContent = `${combo}x STREAK`;

      ui.score.textContent = pad(score);
      if (score > SaveStore.get().bestScore) ui.high.textContent = pad(score);
      ui.orbs.textContent = String(SaveStore.get().orbBank + orbs);
      ui.speed.textContent = speedMult.toFixed(1) + "x";
      if (ev & EV.DIED) onRunEnded(score, orbs);
    } else {
      ui.surgeFab.classList.add("hidden");
    }

    up.set(-Math.sin(roll), Math.cos(roll), 0);
    const cx = px * 0.55,
      idle =
        phase === PHASE.MENU ? Math.sin(performance.now() / 1500) * 0.8 : 0;
    cam.position
      .set(
        cx + idle + (Math.random() - 0.5) * shake * 0.32,
        2 + (Math.random() - 0.5) * shake * 0.32,
        0,
      )
      .addScaledVector(up, 1.0);
    cam.position.z = 7;
    cam.up.copy(up);
    look.set(cx + idle, 2, -30);
    cam.lookAt(look);
    cam.rotation.z += bank;
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
    cam.updateProjectionMatrix();
  }

  // Fixed-Timestep 60Hz Accumulator (60 / 90 / 120 / 144Hz Parity)
  const FIXED_DT = 1 / 60;
  let accumulator = 0,
    lastNow = performance.now();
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
    if (renderer) renderer.render(scene, cam);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
