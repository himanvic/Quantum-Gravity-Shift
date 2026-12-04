(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(Math.floor(n)).padStart(4, "0");

  const I18N = {
    en: {
      score: "SCORE",
      best: "BEST",
      bank: "BANK",
      speed: "SPEED",
      desc: "Invert gravity to switch between floor and ceiling, weave across lanes, and collect power-ups to survive.",
      flipDesc: "Flip Gravity",
      laneDesc: "Switch Lane",
      play: "PLAY NOW",
      again: "PLAY AGAIN",
      resume: "RESUME",
    },
    hi: {
      score: "स्कोर",
      best: "सर्वश्रेष्ठ",
      bank: "बैंक",
      speed: "गति",
      desc: "फ़र्श और छत के बीच गुरुत्वाकर्षण बदलें, लेन में आगे बढ़ें और पावर-अप इकट्ठा करें।",
      flipDesc: "ग्रैविटी बदलें",
      laneDesc: "लेन बदलें",
      play: "अभी खेलें",
      again: "फिर खेलें",
      resume: "जारी रखें",
    },
    es: {
      score: "PUNTOS",
      best: "RÉCORD",
      bank: "BANCO",
      speed: "VELOC.",
      desc: "Invierte la gravedad entre suelo y techo, cambia de carril y recoge potenciadores para sobrevivir.",
      flipDesc: "Cambiar Gravedad",
      laneDesc: "Cambiar Carril",
      play: "JUGAR",
      again: "REINTENTAR",
      resume: "CONTINUAR",
    },
    ja: {
      score: "スコア",
      best: "ベスト",
      bank: "バンク",
      speed: "速度",
      desc: "重力を反転して床と天井を切り替え、レーンを移動してパワーアップを集めよう。",
      flipDesc: "重力反転",
      laneDesc: "レーン移動",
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
    { bg: 0x070412, line: 0xa98bff, floor: 0x201045, streak: 0xd9c8ff },
    { bg: 0x041218, line: 0x38bdf8, floor: 0x0b2d3d, streak: 0xbae6fd },
    { bg: 0x160908, line: 0xff8a3d, floor: 0x3b170e, streak: 0xffd7ba },
    { bg: 0x140512, line: 0xf472b6, floor: 0x3a0c2c, streak: 0xfbcfe8 },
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
    orb: 0xffb938,
    shield: 0x35f0c8,
    slowmo: 0x38bdf8,
    magnet: 0xd946ef,
    dash: 0xfb923c,
    dbl: 0xa3e635,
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
  };
  const PHASE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3, COUNTDOWN: 4 };
  const EV = {
    ORB: 4,
    DIED: 8,
    SHIELD_PICKUP: 16,
    SHIELD_BREAK: 32,
    SLOWMO_PICKUP: 64,
    MAGNET_PICKUP: 128,
    NEAR_MISS: 256,
    BIOME_SHIFT: 2048,
    DASH_PICKUP: 4096,
    DOUBLE_PICKUP: 8192,
    ACHIEVEMENT: 16384,
  };
  const ACHIEVEMENTS = [
    { mask: 1 << 0, label: "FIRST ORB" },
    { mask: 1 << 1, label: "10X STREAK" },
    { mask: 1 << 2, label: "5 NEAR MISSES" },
    { mask: 1 << 3, label: "1,000 PTS" },
    { mask: 1 << 4, label: "5,000 PTS" },
    { mask: 1 << 5, label: "SHIELD SAVE" },
  ];
  const H = 4,
    LEN = 120,
    ITEM_STRIDE = 8,
    HUD_STRIDE = 32;

  const Platform = (() => {
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isMobile =
      isIOS || /Android/.test(ua) || navigator.maxTouchPoints > 1;
    const cores = navigator.hardwareConcurrency || 4,
      memGB = navigator.deviceMemory || 4;
    let initialTier = 2;
    if (cores <= 2 || memGB <= 2) initialTier = 0;
    else if (isMobile && (cores <= 4 || memGB <= 3)) initialTier = 1;
    else if (!isMobile && cores >= 8 && memGB >= 8) initialTier = 3;
    return {
      isMobile,
      initialTier,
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
      upgrades: { slow: 0, mag: 0 },
      achievements: 0,
      ghostEnabled: true,
      bestGhost: [],
      lang: "en",
      lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0 },
      history: [],
    };
    let data = null;
    try {
      const raw = JSON.parse(localStorage.getItem("qgs_save_p34") || "null");
      data = raw
        ? Object.assign({}, defaults, raw, {
            upgrades: Object.assign({}, defaults.upgrades, raw.upgrades || {}),
            lifetime: Object.assign({}, defaults.lifetime, raw.lifetime || {}),
            history: Array.isArray(raw.history) ? raw.history.slice(0, 12) : [],
            bestGhost: Array.isArray(raw.bestGhost)
              ? raw.bestGhost.slice(0, 600)
              : [],
          })
        : {
            bestScore: 0,
            orbBank: 0,
            upgrades: { slow: 0, mag: 0 },
            achievements: 0,
            ghostEnabled: true,
            bestGhost: [],
            lang: "en",
            lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0 },
            history: [],
          };
    } catch (_) {
      data = {
        bestScore: 0,
        orbBank: 0,
        upgrades: { slow: 0, mag: 0 },
        achievements: 0,
        ghostEnabled: true,
        bestGhost: [],
        lang: "en",
        lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0 },
        history: [],
      };
    }
    function persist() {
      try {
        localStorage.setItem("qgs_save_p34", JSON.stringify(data));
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
        mode,
        ghostRecording,
        achMask,
      }) {
        data.lifetime.runs += 1;
        data.lifetime.orbs += orbs;
        data.lifetime.nearMisses += nearMisses;
        data.lifetime.flips += flips;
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
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.connect(this.ctx.destination);
          this.applyGain();
        }
      }
      if (this.ctx && this.ctx.state === "suspended")
        this.ctx.resume().catch(() => {});
    }
    applyGain() {
      if (this.masterGain && this.ctx)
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
    tone(f0, f1, dur, type = "sine", vol = 0.08, delay = 0, pan = 0) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.masterGain)
        return;
      const t = this.ctx.currentTime + delay,
        o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
        o.connect(g);
        g.connect(p);
        p.connect(this.masterGain);
      } else {
        o.connect(g);
        g.connect(this.masterGain);
      }
      o.start(t);
      o.stop(t + dur);
    }
    flip(up, pan = 0) {
      this.tone(
        up ? 240 : 540,
        up ? 560 : 230,
        0.085,
        "triangle",
        0.09,
        0,
        pan,
      );
    }
    lane(pan = 0) {
      this.tone(390, 480, 0.045, "triangle", 0.06, 0, pan);
    }
    orb(combo = 1, pan = 0) {
      const pitch = Math.min(1.45, 1 + (combo - 1) * 0.04);
      this.tone(587 * pitch, 880 * pitch, 0.11, "sine", 0.08, 0, pan);
    }
    powerup(type) {
      if (type === "shield") {
        this.tone(440, 660, 0.1, "triangle", 0.09, 0);
        this.tone(660, 880, 0.16, "sine", 0.09, 0.08);
      } else if (type === "slowmo") {
        this.tone(720, 280, 0.24, "sine", 0.1, 0);
      } else {
        this.tone(360, 720, 0.14, "sawtooth", 0.06, 0);
        this.tone(540, 960, 0.14, "sine", 0.08, 0.07);
      }
    }
    shieldBreak() {
      this.tone(320, 110, 0.22, "sawtooth", 0.12);
      this.tone(520, 180, 0.18, "triangle", 0.1, 0.04);
    }
    nearMiss(pan = 0) {
      this.tone(760, 1040, 0.07, "sine", 0.055, 0, pan);
    }
    crash() {
      this.tone(160, 38, 0.42, "sawtooth", 0.15);
    }
    tickPulse(dt, active, slowMo) {
      if (
        !active ||
        this.muted ||
        !this.pulseEnabled ||
        !this.ctx ||
        !this.masterGain
      )
        return;
      const interval = slowMo ? 0.34 : 0.22;
      this.pulseTimer += dt;
      if (this.pulseTimer >= interval) {
        this.pulseTimer -= interval;
        const notes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
        const freq = notes[this.pulseStep % notes.length] * (slowMo ? 0.75 : 1);
        this.pulseStep++;
        const t = this.ctx.currentTime,
          o = this.ctx.createOscillator(),
          g = this.ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.032, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g);
        g.connect(this.masterGain);
        o.start(t);
        o.stop(t + 0.14);
      }
    }
  }
  const sfx = new SoundEffects();

  class NativeFallbackEngine {
    constructor() {
      this.items = [];
      this.hud = new Float32Array(HUD_STRIDE);
      this.packed = [];
      this.ghostSamples = [];
      this.bestScore = 0;
      this.shieldLvl = 0;
      this.slowLvl = 0;
      this.magLvl = 0;
      this.recommendedTier = Platform.initialTier;
      this.swipeThreshold = 34;
      this.reducedMotion = false;
      this.portrait = Platform.isPortrait();
      this.reset(1);
    }
    rand() {
      this.seed = (this.seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    reset(seed) {
      this.seed = seed >>> 0 || 1;
      this.items = [];
      this.t = this.dist = this.spawnTimer = this.px = 0;
      this.py = 0.4;
      this.speed = this.effSpeed = 14.5;
      this.slowTimer =
        this.magnetTimer =
        this.dashTimer =
        this.doubleTimer =
        this.comboTimer =
        this.countdownTimer =
        this.hitstopTimer =
        this.shake =
        this.flipSquash =
        this.tunnelScroll =
        this.camRoll =
        this.camRollVel =
        this.camBank =
          0;
      this.camFov = this.portrait ? 82 : 72;
      this.biomeIndex =
        this.biomeBlend =
        this.lastMilestone =
        this.bufferedAction =
        this.bufferTimer =
        this.orbs =
        this.bonusScore =
        this.combo =
        this.nearMisses =
        this.shieldSaves =
        this.flipsCount =
          0;
      this.achMask = SaveStore.get().achievements;
      this.newlyUnlocked = 0;
      this.nextId = 1;
      this.lane = this.safeLane = 1;
      this.surface = this.safeSurface = 0;
      this.alive = true;
      this.hasShield = this.isNewBest = false;
      this.ghostCursor = 0;
      this.ghostX = 0;
      this.ghostY = 0.4;
      this.ghostRoll = 0;
      this.ghostActive = this.ghostSamples.length > 0;
      this.spawnRow(-45.0);
      this.packHud();
    }
    startRun(seed, withCountdown) {
      const b = this.bestScore,
        sh = this.shieldLvl,
        sl = this.slowLvl,
        mg = this.magLvl;
      this.reset(seed);
      this.bestScore = b;
      this.shieldLvl = sh;
      this.slowLvl = sl;
      this.magLvl = mg;
      if (withCountdown) {
        this.phase = PHASE.COUNTDOWN;
        this.countdownTimer = 1.35;
      } else {
        this.phase = PHASE.PLAYING;
      }
      this.packHud();
    }
    pause() {
      if (this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN)
        this.phase = PHASE.PAUSED;
      this.packHud();
    }
    resume() {
      if (this.phase === PHASE.PAUSED) this.phase = PHASE.PLAYING;
      this.packHud();
    }
    enterMenu() {
      this.phase = PHASE.MENU;
      this.packHud();
    }
    clearGhost() {
      this.ghostSamples = [];
      this.ghostActive = false;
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
      this.ghostCursor = 0;
      this.ghostActive = this.ghostSamples.length > 0;
    }
    queueFlip() {
      if (
        !this.alive ||
        (this.phase !== PHASE.PLAYING && this.phase !== PHASE.COUNTDOWN)
      )
        return;
      if (this.phase === PHASE.PLAYING && this.bufferTimer <= 0 && this.flip())
        return;
      this.bufferedAction = 1;
      this.bufferTimer = 0.15;
    }
    queueMove(dir) {
      if (
        !this.alive ||
        (this.phase !== PHASE.PLAYING && this.phase !== PHASE.COUNTDOWN)
      )
        return;
      if (
        this.phase === PHASE.PLAYING &&
        this.bufferTimer <= 0 &&
        this.move(dir)
      )
        return;
      this.bufferedAction = dir < 0 ? 2 : 3;
      this.bufferTimer = 0.15;
    }
    queueSetSurface(s) {
      if (
        !this.alive ||
        (this.phase !== PHASE.PLAYING && this.phase !== PHASE.COUNTDOWN)
      )
        return;
      const target = s ? 1 : 0;
      if (
        this.phase === PHASE.PLAYING &&
        this.bufferTimer <= 0 &&
        this.setSurface(target)
      )
        return;
      this.bufferedAction = target ? 5 : 4;
      this.bufferTimer = 0.15;
    }
    applyAction(act) {
      if (act === 1) this.flip();
      else if (act === 2) this.move(-1);
      else if (act === 3) this.move(1);
      else if (act === 4) this.setSurface(0);
      else if (act === 5) this.setSurface(1);
    }
    consumeBuffer() {
      if (this.bufferTimer > 0 && this.bufferedAction) {
        const a = this.bufferedAction;
        this.bufferedAction = 0;
        this.bufferTimer = 0;
        if (this.phase === PHASE.PLAYING) this.applyAction(a);
        else {
          this.bufferedAction = a;
          this.bufferTimer = 0.15;
        }
      }
    }
    flip() {
      if (!this.alive || this.phase !== PHASE.PLAYING) return false;
      this.surface = 1 - this.surface;
      this.flipsCount++;
      this.flipSquash = this.reducedMotion ? 0 : 1;
      return true;
    }
    setSurface(s) {
      const target = s ? 1 : 0;
      return target !== this.surface && this.flip();
    }
    move(dir) {
      if (!this.alive || this.phase !== PHASE.PLAYING) return false;
      const next = Math.max(0, Math.min(2, this.lane + dir));
      if (next === this.lane) return false;
      this.lane = next;
      this.flipSquash = this.reducedMotion ? 0 : 0.55;
      return true;
    }
    runAutopilot() {
      let rowZ = -1e9;
      for (const it of this.items)
        if (
          !it.dead &&
          it.active &&
          (it.kind === KIND.BLOCK ||
            it.kind === KIND.PHASE_GATE ||
            it.kind === KIND.SWEEPER) &&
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
          (it.kind === KIND.BLOCK ||
            it.kind === KIND.PHASE_GATE ||
            it.kind === KIND.SWEEPER) &&
          Math.abs(it.z - rowZ) < 0.01
        )
          taken[Math.max(0, Math.min(2, Math.round(it.x / 2.0) + 1))][
            it.surface ? 1 : 0
          ] = true;
      let bestL = this.lane,
        bestS = this.surface,
        bestCost = 99;
      for (let l = 0; l < 3; l++)
        for (let s = 0; s < 2; s++)
          if (!taken[l][s]) {
            const cost = Math.abs(l - this.lane) + (s !== this.surface ? 1 : 0);
            if (cost < bestCost) {
              bestCost = cost;
              bestL = l;
              bestS = s;
            }
          }
      this.setSurface(bestS);
      if (bestL !== this.lane) this.move(bestL > this.lane ? 1 : -1);
    }
    spawnRow(z) {
      const options = [
        [this.safeLane, 1 - this.safeSurface],
        [this.safeLane, this.safeSurface],
      ];
      if (this.safeLane > 0)
        options.push([this.safeLane - 1, this.safeSurface]);
      if (this.safeLane < 2)
        options.push([this.safeLane + 1, this.safeSurface]);
      const safe = options[Math.floor(this.rand() * options.length)];
      this.safeLane = safe[0];
      this.safeSurface = safe[1];
      const cells = [];
      for (let l = 0; l < 3; l++)
        for (let s = 0; s < 2; s++)
          if (l !== this.safeLane || s !== this.safeSurface) cells.push([l, s]);
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      const blocks = Math.min(4, 2 + Math.floor(this.t / 16.0));
      for (let i = 0; i < blocks; i++) {
        const y = cells[i][1] ? H - 0.8 : 0.8,
          bx = (cells[i][0] - 1) * 2.0;
        let k = KIND.BLOCK;
        const ph = this.rand() * 6.28;
        if (this.t > 10.0 && i === 0 && this.rand() < 0.25) k = KIND.SWEEPER;
        else if (this.t > 7.0 && i === blocks - 1 && this.rand() < 0.28)
          k = KIND.PHASE_GATE;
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
          sweepPhase: ph,
          surface: cells[i][1],
          active: true,
          dead: false,
          grazed: false,
        });
      }
      const roll = this.rand(),
        pickupY = this.safeSurface ? H - 0.7 : 0.7,
        pickupX = (this.safeLane - 1) * 2.0;
      if (roll < 0.5)
        this.items.push({
          id: this.nextId++,
          kind: KIND.ORB,
          x: pickupX,
          y: pickupY,
          z,
          baseX: pickupX,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: 0,
          surface: this.safeSurface,
          active: true,
          dead: false,
        });
      else if (roll < 0.68 && this.t > 3.0) {
        const pKinds = [
          KIND.SHIELD,
          KIND.SLOWMO,
          KIND.MAGNET,
          KIND.PHASE_DASH,
          KIND.DOUBLE_SCORE,
        ];
        this.items.push({
          id: this.nextId++,
          kind: pKinds[Math.floor(this.rand() * pKinds.length)],
          x: pickupX,
          y: pickupY,
          z,
          baseX: pickupX,
          rotY: 0,
          scale: 0.1,
          spawnAge: 0,
          sweepPhase: 0,
          surface: this.safeSurface,
          active: true,
          dead: false,
        });
      }
    }
    flowSpeed() {
      return this.phase === PHASE.PLAYING || this.phase === PHASE.COUNTDOWN
        ? this.effSpeed
        : this.phase === PHASE.MENU
          ? 9.5
          : this.phase === PHASE.GAMEOVER
            ? this.effSpeed * 0.15
            : 0;
    }
    updateCameraBiome(dt, flow) {
      const targetRoll = this.surface ? Math.PI : 0;
      if (this.reducedMotion) {
        this.camRoll = targetRoll;
        this.camRollVel = 0;
        this.camBank = 0;
        this.shake = 0;
      } else {
        const accel = 120 * (targetRoll - this.camRoll) - 22 * this.camRollVel;
        this.camRollVel += accel * dt;
        this.camRoll += this.camRollVel * dt;
        this.camBank +=
          (-this.px * 0.032 - this.camBank) * Math.min(1, dt * 10);
        this.shake = Math.max(0, this.shake - dt * 1.9);
      }
      const baseFov = this.portrait ? 82 : 72;
      this.camFov +=
        (baseFov +
          (this.slowTimer > 0 ? -6.5 : 0) +
          (this.dashTimer > 0 ? 8 : 0) +
          (flow - 14.5) * 0.45 -
          this.camFov) *
        Math.min(1, dt * 4.2);
      const nextBiome = Math.floor(this.score() / 900) % 4;
      if (nextBiome !== this.biomeIndex) {
        this.biomeIndex = nextBiome;
        this.biomeBlend = 0;
      } else this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.8);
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
          b = this.ghostSamples[this.ghostCursor + 1],
          u = Math.max(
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
    evaluateAchievements() {
      const prev = this.achMask;
      if (this.orbs >= 1) this.achMask |= 1 << 0;
      if (this.combo >= 10) this.achMask |= 1 << 1;
      if (this.nearMisses >= 5) this.achMask |= 1 << 2;
      if (this.score() >= 1000) this.achMask |= 1 << 3;
      if (this.score() >= 5000) this.achMask |= 1 << 4;
      if (this.shieldSaves >= 1) this.achMask |= 1 << 5;
      this.newlyUnlocked |= this.achMask ^ prev;
    }
    step(dt) {
      let events = 0;
      this.newlyUnlocked = 0;
      if (this.phase !== PHASE.COUNTDOWN && this.bufferTimer > 0) {
        this.bufferTimer = Math.max(0, this.bufferTimer - dt);
        if (this.bufferTimer === 0) this.bufferedAction = 0;
      }
      if (this.phase === PHASE.PAUSED) {
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.COUNTDOWN) {
        this.countdownTimer -= dt;
        const flow = this.flowSpeed();
        this.tunnelScroll = (this.tunnelScroll + flow * dt) % 4.0;
        this.updateCameraBiome(dt, flow);
        if (this.countdownTimer <= 0) {
          this.countdownTimer = 0;
          this.phase = PHASE.PLAYING;
          this.consumeBuffer();
        }
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.MENU) {
        if (!this.alive || this.t > 55) this.reset(this.t * 1000 + 101);
        this.phase = PHASE.MENU;
        this.t += dt;
        this.speed = this.effSpeed = 12.0;
        this.dist += this.effSpeed * dt;
        this.px += ((this.lane - 1) * 2.0 - this.px) * Math.min(1, dt * 16);
        this.py +=
          ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 14);
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnRow(-90.0);
          this.spawnTimer = 0.95;
        }
        this.runAutopilot();
        for (const it of this.items) {
          it.z += this.effSpeed * dt;
          it.spawnAge += dt;
          it.scale = Math.min(1, 0.15 + it.spawnAge * 3.5);
          if (it.kind === KIND.PHASE_GATE)
            it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
          else if (it.kind === KIND.SWEEPER)
            it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.75;
          else if (it.kind !== KIND.BLOCK) it.rotY += dt * 2.8;
        }
        this.items = this.items.filter((i) => !i.dead && i.z <= 10.0);
        this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4.0;
        this.updateCameraBiome(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }
      if (this.phase === PHASE.GAMEOVER) {
        this.tunnelScroll = (this.tunnelScroll + this.flowSpeed() * dt) % 4.0;
        this.updateCameraBiome(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateCameraBiome(dt, this.flowSpeed());
        this.packHud();
        return 0;
      }
      this.consumeBuffer();
      this.t += dt;
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.magnetTimer > 0)
        this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
      if (this.doubleTimer > 0)
        this.doubleTimer = Math.max(0, this.doubleTimer - dt);
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) this.combo = 0;
      }
      if (this.flipSquash > 0)
        this.flipSquash = Math.max(0, this.flipSquash - dt * 6.5);
      this.speed = Math.min(34.0, 14.5 + this.t * 0.32);
      const timeScale =
        this.dashTimer > 0 ? 1.75 : this.slowTimer > 0 ? 0.56 : 1.0;
      this.effSpeed = this.speed * timeScale;
      this.dist += this.effSpeed * dt;
      this.tunnelScroll = (this.tunnelScroll + this.effSpeed * dt) % 4.0;
      this.px += ((this.lane - 1) * 2.0 - this.px) * Math.min(1, dt * 18);
      this.py +=
        ((this.surface ? H - 0.4 : 0.4) - this.py) * Math.min(1, dt * 15);
      this.spawnTimer -= dt * timeScale;
      if (this.spawnTimer <= 0) {
        this.spawnRow(-90.0);
        this.spawnTimer = Math.max(0.6, 1.02 - this.t * 0.0055);
      }
      const magZ = -26.0 - this.magLvl * 4.0,
        magPull = 11.5 + this.magLvl * 2.0;
      for (const it of this.items) {
        it.z += this.effSpeed * dt;
        it.spawnAge += dt;
        it.scale = Math.min(1, 0.15 + it.spawnAge * 3.5);
        if (it.kind === KIND.PHASE_GATE)
          it.active = Math.sin(this.t * 4.5 + it.sweepPhase) > -0.15;
        else if (it.kind === KIND.SWEEPER)
          it.x = it.baseX + Math.sin(this.t * 3.2 + it.sweepPhase) * 0.75;
        else if (it.kind !== KIND.BLOCK) it.rotY += dt * 2.8;
        if (it.dead) continue;
        if (
          this.magnetTimer > 0 &&
          it.kind === KIND.ORB &&
          it.z > magZ &&
          it.z < 1.5
        ) {
          const pull = Math.min(1, dt * magPull);
          it.x += (this.px - it.x) * pull;
          it.y += (this.py - it.y) * pull;
        }
        const isHaz =
          it.kind === KIND.BLOCK ||
          it.kind === KIND.PHASE_GATE ||
          it.kind === KIND.SWEEPER;
        if (isHaz && it.active && !it.grazed && it.z > 0.4) {
          it.grazed = true;
          if (
            Math.abs(it.x - this.px) < 2.15 &&
            Math.abs(it.y - this.py) < 1.85
          ) {
            this.nearMisses++;
            this.bonusScore += 25;
            events |= EV.NEAR_MISS;
          }
        }
        if (Math.abs(it.z) > 1.1) continue;
        if (isHaz) {
          if (!it.active) continue;
          const y0 = it.surface ? H - 1.6 : 0.0,
            y1 = it.surface ? H : 1.6;
          if (
            Math.abs(it.x - this.px) < 1.02 &&
            this.py + 0.32 > y0 &&
            this.py - 0.32 < y1 &&
            Math.abs(it.z) < 0.72
          ) {
            if (this.dashTimer > 0) {
              it.dead = true;
              this.bonusScore += 75;
              this.hitstopTimer = this.reducedMotion ? 0 : 0.03;
              events |= EV.SHIELD_BREAK;
            } else if (this.hasShield) {
              this.hasShield = false;
              this.shieldSaves++;
              it.dead = true;
              this.hitstopTimer = this.reducedMotion ? 0 : 0.045;
              this.shake = this.reducedMotion ? 0 : 0.85;
              events |= EV.SHIELD_BREAK;
            } else {
              this.alive = false;
              this.phase = PHASE.GAMEOVER;
              this.shake = this.reducedMotion ? 0 : 1.1;
              if (this.score() > this.bestScore) {
                this.bestScore = this.score();
                this.isNewBest = true;
              }
              events |= EV.DIED;
              break;
            }
          }
        } else if (
          Math.abs(it.x - this.px) < 1.22 &&
          Math.abs(it.y - this.py) < 1.22 &&
          Math.abs(it.z) < 1.0
        ) {
          it.dead = true;
          if (it.kind === KIND.ORB) {
            this.orbs++;
            this.combo++;
            this.comboTimer = 3.2;
            this.bonusScore +=
              50 *
              Math.min(5, 1 + Math.floor(this.combo / 3)) *
              (this.doubleTimer > 0 ? 2 : 1);
            events |= EV.ORB;
          } else if (it.kind === KIND.SHIELD) {
            this.hasShield = true;
            this.bonusScore += 100;
            events |= EV.SHIELD_PICKUP;
          } else if (it.kind === KIND.SLOWMO) {
            this.slowTimer = 4.5 + this.slowLvl * 0.8;
            this.bonusScore += 100;
            events |= EV.SLOWMO_PICKUP;
          } else if (it.kind === KIND.MAGNET) {
            this.magnetTimer = 6.5 + this.magLvl * 1.0;
            this.bonusScore += 100;
            events |= EV.MAGNET_PICKUP;
          } else if (it.kind === KIND.PHASE_DASH) {
            this.dashTimer = 2.4;
            this.bonusScore += 150;
            events |= EV.DASH_PICKUP;
          } else if (it.kind === KIND.DOUBLE_SCORE) {
            this.doubleTimer = 8.0;
            this.bonusScore += 120;
            events |= EV.DOUBLE_PICKUP;
          }
        }
      }
      this.items = this.items.filter((i) => !i.dead && i.z <= 10.0);
      if (this.score() > this.bestScore) {
        this.bestScore = this.score();
        this.isNewBest = true;
      }
      const ms = Math.floor(this.score() / 500);
      if (ms > this.lastMilestone) {
        this.lastMilestone = ms;
        events |= EV.BIOME_SHIFT;
      }
      const prevAch = this.achMask;
      this.evaluateAchievements();
      if (this.achMask !== prevAch) events |= EV.ACHIEVEMENT;
      this.updateGhost(dt);
      this.updateCameraBiome(dt, this.flowSpeed());
      this.packHud();
      return events;
    }
    score() {
      return (
        Math.floor((this.dist / 2.0) * (this.doubleTimer > 0 ? 2.0 : 1.0)) +
        this.bonusScore
      );
    }
    packItems() {
      this.packed = new Float32Array(this.items.length * ITEM_STRIDE);
      for (let i = 0; i < this.items.length; i++) {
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
      }
      return this.items.length;
    }
    packHud() {
      const h = this.hud,
        slowCap = 4.5 + this.slowLvl * 0.8,
        magCap = 6.5 + this.magLvl * 1.0;
      h[0] = this.phase;
      h[1] = this.score();
      h[2] = this.bestScore;
      h[3] = this.orbs;
      h[4] = this.effSpeed;
      h[5] = this.speed / 14.5;
      h[6] = this.combo;
      h[7] = this.comboTimer / 3.2;
      h[8] = this.hasShield ? 1 : 0;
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
      h[25] = Math.min(1, this.dashTimer / 2.4);
      h[26] = this.doubleTimer;
      h[27] = Math.min(1, this.doubleTimer / 8.0);
      h[28] = this.ghostActive ? 1 : 0;
      h[29] = this.ghostX;
      h[30] = this.ghostY;
      h[31] = this.ghostRoll;
      return HUD_STRIDE;
    }
  }

  const ui = {
    lblScore: $("lblScore"),
    lblBest: $("lblBest"),
    lblBank: $("lblBank"),
    lblSpeed: $("lblSpeed"),
    score: $("uiScore"),
    high: $("uiHigh"),
    bank: $("uiBank"),
    speed: $("uiSpeed"),
    overlay: $("modalOverlay"),
    tag: $("modalTag"),
    title: $("modalTitle"),
    desc: $("modalDesc"),
    modeEndless: $("modeEndlessBtn"),
    modeDaily: $("modeDailyBtn"),
    guide: $("powerupGuide"),
    legend: $("controlsLegend"),
    flipHint: $("flipHintKey"),
    flipHintDesc: $("flipHintDesc"),
    laneHint: $("laneHintKey"),
    laneHintDesc: $("laneHintDesc"),
    start: $("startBtn"),
    mute: $("muteBtn"),
    soundStateLabel: $("soundStateLabel"),
    iconSoundOn: $("iconSoundOn"),
    iconSoundOff: $("iconSoundOff"),
    volumeSlider: $("volumeSlider"),
    volPercent: $("volPercent"),
    sfxToggleBtn: $("sfxToggleBtn"),
    synthMusicBtn: $("synthMusicBtn"),
    optsBtn: $("optsBtn"),
    optsOverlay: $("optsOverlay"),
    closeOptsBtn: $("closeOptsBtn"),
    langPills: $("langPills"),
    tierPills: $("tierPills"),
    touchModePills: $("touchModePills"),
    ghostToggleBtn: $("ghostToggleBtn"),
    motionToggleBtn: $("motionToggleBtn"),
    swipeSlider: $("swipeSlider"),
    swipeVal: $("swipeVal"),
    touchZones: $("touchZones"),
    pause: $("pauseBtn"),
    badgeShield: $("badgeShield"),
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
    callout: $("floatingCallout"),
    slowmoTint: $("slowmoTint"),
    dashTint: $("dashTint"),
    countdown: $("countdownBanner"),
    upgradeBankVal: $("upgradeBankVal"),
    lvlSlow: $("lvlSlow"),
    lvlMag: $("lvlMag"),
    buySlowBtn: $("buySlowBtn"),
    buyMagBtn: $("buyMagBtn"),
    achGrid: $("achGrid"),
    lifeStats: $("lifeStats"),
    historyList: $("historyList"),
  };

  let dailyMode = false,
    ghostRecording = [],
    ghostRecTimer = 0;
  function getLangPack() {
    return I18N[SaveStore.get().lang || "en"] || I18N.en;
  }
  function applyLanguage() {
    const t = getLangPack(),
      code = SaveStore.get().lang || "en";
    ui.lblScore.textContent = t.score;
    ui.lblBest.textContent = t.best;
    ui.lblBank.textContent = t.bank;
    ui.lblSpeed.textContent = t.speed;
    ui.flipHintDesc.textContent = t.flipDesc;
    ui.laneHintDesc.textContent = t.laneDesc;
    for (const b of ui.langPills.querySelectorAll(".opt-pill"))
      b.classList.toggle("active", b.dataset.lang === code);
  }
  applyLanguage();

  function getDailySeed() {
    const d = new Date();
    return (
      (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) >>>
        0 || 20261204
    );
  }

  let calloutTimeout = null;
  function triggerCallout(text, color = "#ffffff") {
    ui.callout.textContent = text;
    ui.callout.style.color = color;
    ui.callout.classList.remove("show");
    void ui.callout.offsetWidth;
    ui.callout.classList.add("show");
    clearTimeout(calloutTimeout);
    calloutTimeout = setTimeout(() => ui.callout.classList.remove("show"), 950);
  }

  function syncSoundUI() {
    ui.mute.classList.toggle("muted", sfx.muted);
    ui.mute.setAttribute("aria-pressed", String(sfx.muted));
    ui.soundStateLabel.textContent = sfx.muted ? "OFF" : "ON";
    ui.iconSoundOn.classList.toggle("hidden", sfx.muted);
    ui.iconSoundOff.classList.toggle("hidden", !sfx.muted);
    const pct = Math.round(sfx.volume * 100);
    ui.volumeSlider.value = String(pct);
    ui.volPercent.textContent = sfx.muted ? "MUTED" : `${pct}%`;
    ui.sfxToggleBtn.classList.toggle("active", sfx.sfxEnabled);
    ui.sfxToggleBtn.textContent = sfx.sfxEnabled ? "SFX: ON" : "SFX: OFF";
    ui.synthMusicBtn.classList.toggle("active", sfx.pulseEnabled);
    ui.synthMusicBtn.textContent = sfx.pulseEnabled
      ? "PULSE: ON"
      : "PULSE: OFF";
  }
  syncSoundUI();

  function refreshProgressionUI() {
    const s = SaveStore.get();
    ui.high.textContent = pad(s.bestScore);
    ui.bank.textContent = String(s.orbBank);
    ui.upgradeBankVal.textContent = String(s.orbBank);
    const slowCost = 40 * (s.upgrades.slow + 1),
      magCost = 40 * (s.upgrades.mag + 1);
    ui.lvlSlow.textContent = `Lv.${s.upgrades.slow}/5`;
    ui.lvlMag.textContent = `Lv.${s.upgrades.mag}/5`;
    ui.buySlowBtn.textContent = s.upgrades.slow >= 5 ? "MAX" : `${slowCost}`;
    ui.buyMagBtn.textContent = s.upgrades.mag >= 5 ? "MAX" : `${magCost}`;
    ui.buySlowBtn.disabled = s.upgrades.slow >= 5 || s.orbBank < slowCost;
    ui.buyMagBtn.disabled = s.upgrades.mag >= 5 || s.orbBank < magCost;
    ui.achGrid.innerHTML = ACHIEVEMENTS.map(
      (a) =>
        `<div class="ach-chip ${s.achievements & a.mask ? "unlocked" : ""}">${s.achievements & a.mask ? "★ " : ""}${a.label}</div>`,
    ).join("");
    ui.lifeStats.innerHTML = `<div class="life-box"><span>RUNS</span><strong>${s.lifetime.runs}</strong></div><div class="life-box"><span>ORBS</span><strong>${s.lifetime.orbs}</strong></div><div class="life-box"><span>NEAR MISS</span><strong>${s.lifetime.nearMisses}</strong></div>`;
    ui.historyList.innerHTML = s.history.length
      ? s.history
          .map(
            (h) =>
              `<div class="hist-row"><span>${h.mode} · ${h.ts}</span><strong>${pad(h.score)} (${h.orbs} orbs)</strong></div>`,
          )
          .join("")
      : `<div class="hist-row"><span>No completed runs yet</span><strong>—</strong></div>`;
  }
  refreshProgressionUI();

  function showModal(tag, title, html, btn, showGuides = false) {
    ui.tag.textContent = tag;
    ui.title.textContent = title;
    ui.desc.innerHTML = html;
    ui.start.textContent = btn;
    ui.guide.classList.toggle("hidden", !showGuides);
    ui.legend.classList.toggle("hidden", !showGuides);
    ui.overlay.classList.remove("hidden");
  }

  if (!window.THREE) {
    showModal(
      "OFFLINE",
      "Renderer Unavailable",
      "Unable to load 3D graphics library. Please verify your connection and refresh.",
      "RETRY",
    );
    ui.start.disabled = false;
    ui.start.onclick = () => location.reload();
    return;
  }

  const canvas = $("gameCanvas"),
    box = $("viewport-container");
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (_) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    } catch (__) {
      renderer = null;
    }
  }
  if (!renderer) {
    showModal(
      "GRAPHICS ERROR",
      "WebGL Unavailable",
      "Your browser could not initialize a WebGL context for <strong>gameCanvas</strong>. Check hardware acceleration or browser WebGL settings and reload.",
      "RELOAD",
    );
    ui.start.disabled = false;
    ui.start.onclick = () => location.reload();
    return;
  }
  const scene = new THREE.Scene();
  const bgColorObj = new THREE.Color(BIOMES[0].bg);
  scene.background = bgColorObj;
  scene.fog = new THREE.Fog(BIOMES[0].bg, 18, 92);
  const cam = new THREE.PerspectiveCamera(72, 1.6, 0.1, 200);

  let activeTier = Platform.initialTier,
    touchMode = 0,
    swipeThreshold = 34,
    reducedMotion = false;
  const TIER_CONFIG = [
    { dprCap: 1.0, particles: 220, streaks: 70 },
    { dprCap: 1.5, particles: 400, streaks: 120 },
    { dprCap: 2.0, particles: 650, streaks: 180 },
    { dprCap: 2.0, particles: 900, streaks: 240 },
  ];

  const tp = [];
  for (const y of [0, H])
    for (const x of [-3, -1, 1, 3]) tp.push(x, y, 0, x, y, -LEN);
  for (let z = 0; z >= -LEN; z -= 4)
    tp.push(
      -3,
      0,
      z,
      3,
      0,
      z,
      3,
      0,
      z,
      3,
      H,
      z,
      3,
      H,
      z,
      -3,
      H,
      z,
      -3,
      H,
      z,
      -3,
      0,
      z,
    );
  const tg = new THREE.BufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
  const tunnelMat = new THREE.LineBasicMaterial({
    color: BIOMES[0].line,
    transparent: true,
    opacity: 0.65,
  });
  const tunnel = new THREE.LineSegments(tg, tunnelMat);
  scene.add(tunnel);

  const floorMats = [];
  for (const y of [0, H]) {
    const fm = new THREE.MeshBasicMaterial({
      color: BIOMES[0].floor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    floorMats.push(fm);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(6, LEN), fm);
    plane.rotation.x = Math.PI / 2;
    plane.position.set(0, y, -LEN / 2);
    scene.add(plane);
  }

  const player = new THREE.Group();
  const coreMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.8, 0.8),
    new THREE.MeshBasicMaterial({ color: ACCENT.player }),
  );
  const coreEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.88, 0.88, 0.88)),
    new THREE.LineBasicMaterial({ color: ACCENT.edge }),
  );
  const shieldBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.76, 1),
    new THREE.MeshBasicMaterial({
      color: ACCENT.shield,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    }),
  );
  shieldBubble.visible = false;
  player.add(coreMesh, coreEdge, shieldBubble);
  scene.add(player);

  const ghostMesh = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.76, 0.76, 0.76)),
    new THREE.LineBasicMaterial({
      color: ACCENT.ghost,
      transparent: true,
      opacity: 0.42,
    }),
  );
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.44, 4),
    new THREE.MeshBasicMaterial({
      color: ACCENT.player,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  reticle.rotation.x = Math.PI / 2;
  scene.add(reticle);

  const bGeo = new THREE.BoxGeometry(1.8, 1.6, 1),
    eGeo = new THREE.EdgesGeometry(bGeo);
  const bMat = new THREE.MeshBasicMaterial({ color: ACCENT.hazardFill }),
    eMat = new THREE.LineBasicMaterial({ color: ACCENT.hazardEdge });
  const pActiveMat = new THREE.MeshBasicMaterial({
      color: ACCENT.phaseActiveFill,
      transparent: true,
      opacity: 0.85,
    }),
    pActiveEdge = new THREE.LineBasicMaterial({
      color: ACCENT.phaseActiveEdge,
    });
  const pIdleMat = new THREE.MeshBasicMaterial({
      color: ACCENT.phaseActiveFill,
      transparent: true,
      opacity: 0.14,
    }),
    pIdleEdge = new THREE.LineBasicMaterial({
      color: ACCENT.phaseIdleEdge,
      transparent: true,
      opacity: 0.35,
    });
  const swMat = new THREE.MeshBasicMaterial({ color: 0x4c0519 }),
    swEdge = new THREE.LineBasicMaterial({ color: 0xfb7185 });

  function makeBlock(kind) {
    const g = new THREE.Group();
    const m =
      kind === KIND.PHASE_GATE
        ? new THREE.Mesh(bGeo, pActiveMat)
        : kind === KIND.SWEEPER
          ? new THREE.Mesh(bGeo, swMat)
          : new THREE.Mesh(bGeo, bMat);
    const e =
      kind === KIND.PHASE_GATE
        ? new THREE.LineSegments(eGeo, pActiveEdge)
        : kind === KIND.SWEEPER
          ? new THREE.LineSegments(eGeo, swEdge)
          : new THREE.LineSegments(eGeo, eMat);
    m.name = "fill";
    e.name = "edge";
    g.add(m, e);
    return g;
  }

  const oGeo = new THREE.OctahedronGeometry(0.42),
    oMat = new THREE.MeshBasicMaterial({ color: ACCENT.orb });
  const shGeo = new THREE.IcosahedronGeometry(0.48, 0),
    shMat = new THREE.MeshBasicMaterial({
      color: ACCENT.shield,
      wireframe: true,
    });
  const slGeo = new THREE.TorusGeometry(0.38, 0.11, 8, 20),
    slMat = new THREE.MeshBasicMaterial({ color: ACCENT.slowmo });
  const mgGeo = new THREE.OctahedronGeometry(0.46, 1),
    mgMat = new THREE.MeshBasicMaterial({
      color: ACCENT.magnet,
      wireframe: true,
    });
  const dsGeo = new THREE.ConeGeometry(0.45, 0.95, 6),
    dsMat = new THREE.MeshBasicMaterial({
      color: ACCENT.dash,
      wireframe: true,
    });
  const dbGeo = new THREE.OctahedronGeometry(0.44, 0),
    dbMat = new THREE.MeshBasicMaterial({ color: ACCENT.dbl });

  function createItemMesh(kind) {
    if (kind === KIND.ORB) return new THREE.Mesh(oGeo, oMat);
    if (kind === KIND.SHIELD) return new THREE.Mesh(shGeo, shMat);
    if (kind === KIND.SLOWMO) return new THREE.Mesh(slGeo, slMat);
    if (kind === KIND.MAGNET) return new THREE.Mesh(mgGeo, mgMat);
    if (kind === KIND.PHASE_DASH) return new THREE.Mesh(dsGeo, dsMat);
    if (kind === KIND.DOUBLE_SCORE) return new THREE.Mesh(dbGeo, dbMat);
    return makeBlock(kind);
  }

  const MAX_P = 900,
    pp = new Float32Array(MAX_P * 3).fill(-999),
    pc = new Float32Array(MAX_P * 3),
    pv = new Float32Array(MAX_P * 3),
    life = new Float32Array(MAX_P);
  let pi = 0;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  const points = new THREE.Points(
    pg,
    new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);

  const tmpCol = new THREE.Color(),
    cFrom = new THREE.Color(),
    cTo = new THREE.Color();
  function emit(x, y, z, vx, vy, vz, col) {
    const cap = TIER_CONFIG[activeTier].particles,
      i = pi++ % cap,
      k = i * 3;
    tmpCol.set(col);
    pp[k] = x;
    pp[k + 1] = y;
    pp[k + 2] = z;
    pv[k] = vx;
    pv[k + 1] = vy;
    pv[k + 2] = vz;
    pc[k] = tmpCol.r;
    pc[k + 1] = tmpCol.g;
    pc[k + 2] = tmpCol.b;
    life[i] = 1;
  }
  const burst = (x, y, n, col, s) => {
    const count = Math.min(
      n,
      Math.floor(TIER_CONFIG[activeTier].particles * 0.35),
    );
    for (let i = 0; i < count; i++)
      emit(
        x,
        y,
        0,
        (Math.random() - 0.5) * s,
        (Math.random() - 0.5) * s,
        (Math.random() - 0.5) * s,
        col,
      );
  };

  const MAX_S = 240,
    sp = new Float32Array(MAX_S * 3);
  for (let i = 0; i < MAX_S; i++) {
    sp[i * 3] = (Math.random() - 0.5) * 5.6;
    sp[i * 3 + 1] = 0.2 + Math.random() * 3.6;
    sp[i * 3 + 2] = -Math.random() * 100;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const streakMat = new THREE.PointsMaterial({
    size: 0.07,
    color: BIOMES[0].streak,
    transparent: true,
    opacity: 0.75,
  });
  scene.add(new THREE.Points(sg, streakMat));

  let wasmCore = null,
    fallbackCore = new NativeFallbackEngine();
  const meshes = new Map();
  let lock = 0,
    lastCountdownSec = 0;

  const engine = {
    reset(seed) {
      wasmCore ? wasmCore._qgs_reset(seed) : fallbackCore.reset(seed);
    },
    startRun(seed, cd) {
      wasmCore
        ? wasmCore._qgs_start_run(seed, cd ? 1 : 0)
        : fallbackCore.startRun(seed, cd);
    },
    pause() {
      wasmCore ? wasmCore._qgs_pause() : fallbackCore.pause();
    },
    resume() {
      wasmCore ? wasmCore._qgs_resume() : fallbackCore.resume();
    },
    enterMenu() {
      wasmCore ? wasmCore._qgs_enter_menu() : fallbackCore.enterMenu();
    },
    step(dt) {
      return wasmCore ? wasmCore._qgs_step(dt) : fallbackCore.step(dt);
    },
    queueFlip() {
      wasmCore ? wasmCore._qgs_queue_flip() : fallbackCore.queueFlip();
    },
    queueMove(d) {
      wasmCore ? wasmCore._qgs_queue_move(d) : fallbackCore.queueMove(d);
    },
    queueSetSurface(s) {
      wasmCore
        ? wasmCore._qgs_queue_set_surface(s)
        : fallbackCore.queueSetSurface(s);
    },
    surface() {
      return wasmCore ? wasmCore._qgs_surface() : fallbackCore.surface;
    },
    nearMisses() {
      return wasmCore ? wasmCore._qgs_near_misses() : fallbackCore.nearMisses;
    },
    flipsCount() {
      return wasmCore ? wasmCore._qgs_flips_count() : fallbackCore.flipsCount;
    },
    achMask() {
      return wasmCore ? wasmCore._qgs_ach_mask() : fallbackCore.achMask;
    },
    setBestScore(b) {
      wasmCore ? wasmCore._qgs_set_best_score(b) : (fallbackCore.bestScore = b);
    },
    setUpgrades(sh, sl, mg) {
      if (wasmCore) wasmCore._qgs_set_upgrades(sh, sl, mg);
      else {
        fallbackCore.shieldLvl = sh;
        fallbackCore.slowLvl = sl;
        fallbackCore.magLvl = mg;
      }
    },
    setQualityTier(t) {
      wasmCore
        ? wasmCore._qgs_set_quality_tier(t)
        : (fallbackCore.recommendedTier = t);
    },
    setControlMode(m) {
      wasmCore
        ? wasmCore._qgs_set_control_mode(m)
        : (fallbackCore.controlMode = m);
    },
    setSwipeThreshold(px) {
      wasmCore
        ? wasmCore._qgs_set_swipe_threshold(px)
        : (fallbackCore.swipeThreshold = px);
    },
    setReducedMotion(en) {
      wasmCore
        ? wasmCore._qgs_set_reduced_motion(en ? 1 : 0)
        : (fallbackCore.reducedMotion = en);
    },
    setPortrait(p) {
      wasmCore
        ? wasmCore._qgs_set_portrait(p ? 1 : 0)
        : (fallbackCore.portrait = p);
    },
    recordFrameMs(ms) {
      if (wasmCore) wasmCore._qgs_record_frame_ms(ms);
    },
    clearGhost() {
      wasmCore ? wasmCore._qgs_clear_ghost() : fallbackCore.clearGhost();
    },
    loadGhost(samples) {
      if (!samples || samples.length < 2) {
        this.clearGhost();
        return;
      }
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
  };

  function applyQualityTier(tier) {
    activeTier = Math.max(0, Math.min(3, tier));
    const cfg = TIER_CONFIG[activeTier];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.dprCap));
    pg.setDrawRange(0, cfg.particles);
    sg.setDrawRange(0, cfg.streaks);
    engine.setQualityTier(activeTier);
    for (const btn of ui.tierPills.querySelectorAll(".opt-pill"))
      btn.classList.toggle("active", Number(btn.dataset.tier) === activeTier);
  }
  function applyTouchMode(mode) {
    touchMode = mode === 1 ? 1 : 0;
    engine.setControlMode(touchMode);
    ui.touchZones.classList.toggle(
      "hidden",
      !(Platform.isMobile && touchMode === 1),
    );
    ui.flipHint.textContent =
      touchMode === 1 ? "RIGHT ZONE / SPACE" : "SPACE / TAP";
    ui.laneHint.textContent =
      touchMode === 1 ? "LEFT ZONE / ← →" : "← → / SWIPE";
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
  function resize() {
    const w = box.clientWidth,
      h = box.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / Math.max(1, h);
    cam.updateProjectionMatrix();
    engine.setPortrait(Platform.isPortrait());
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
    engine.setUpgrades(0, s.upgrades.slow, s.upgrades.mag);
    applyQualityTier(activeTier);
    applyTouchMode(touchMode);
    engine.setSwipeThreshold(swipeThreshold);
    syncGhostSetting();
    engine.enterMenu();
    ui.start.disabled = false;
    ui.start.textContent = getLangPack().play;
  }
  initEngine();

  function currentPhase() {
    return engine.hudFloat32()[0] | 0;
  }

  function startGame(withCountdown = false) {
    if ((!wasmCore && !fallbackCore) || performance.now() < lock) return;
    sfx.init();
    for (const m of meshes.values()) scene.remove(m);
    meshes.clear();
    const s = SaveStore.get();
    engine.setBestScore(s.bestScore);
    engine.setUpgrades(0, s.upgrades.slow, s.upgrades.mag);
    syncGhostSetting();
    const seed = dailyMode
      ? getDailySeed()
      : (Math.random() * 4294967296) >>> 0;
    ghostRecording = [];
    ghostRecTimer = 0;
    engine.startRun(seed, withCountdown);
    lastCountdownSec = 0;
    player.position.set(0, 0.4, 0);
    player.rotation.set(0, 0, 0);
    player.scale.set(1, 1, 1);
    player.visible = true;
    shieldBubble.visible = false;
    ui.score.textContent = pad(0);
    ui.speed.textContent = "1.0x";
    ui.badgeShield.classList.add("hidden");
    ui.badgeSlowMo.classList.add("hidden");
    ui.badgeMagnet.classList.add("hidden");
    ui.badgeDash.classList.add("hidden");
    ui.badgeDouble.classList.add("hidden");
    ui.comboBadge.classList.add("hidden");
    ui.slowmoTint.classList.remove("active");
    ui.dashTint.classList.remove("active");
    ui.countdown.classList.add("hidden");
    ui.overlay.classList.add("hidden");
  }

  function onRunEnded(finalScore, finalOrbs) {
    lock = performance.now() + 550;
    sfx.crash();
    Platform.haptic([45, 30, 80]);
    burst(player.position.x, player.position.y, 100, ACCENT.hazardEdge, 10);
    burst(player.position.x, player.position.y, 60, ACCENT.player, 8);
    player.visible = false;
    ghostMesh.visible = false;
    ui.slowmoTint.classList.remove("active");
    ui.dashTint.classList.remove("active");
    const isRecord = SaveStore.recordRun({
      score: finalScore,
      orbs: finalOrbs,
      nearMisses: engine.nearMisses(),
      flips: engine.flipsCount(),
      mode: dailyMode ? "DAILY" : "ENDLESS",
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
    }, 520);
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
      burst(player.position.x, player.position.y, 16, ACCENT.player, 4.5);
    }
  }
  const setSurface = (s) => {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) engine.queueSetSurface(s);
  };
  const move = (d) => {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueMove(d);
      sfx.lane(player.position.x / 3);
      Platform.haptic(8);
    }
  };

  let sx = 0,
    sid = null;
  const onUi = (e) =>
    e.target.closest(".hud-actions, .modal-card, button, input");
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
    if (Platform.isMobile && touchMode === 1) {
      if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1);
      else if (e.clientX < window.innerWidth * 0.5) move(dx >= 0 ? 1 : -1);
      else flip();
      return;
    }
    if (Math.abs(dx) > swipeThreshold) move(dx > 0 ? 1 : -1);
    else flip();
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

  ui.modeEndless.addEventListener("click", () => {
    dailyMode = false;
    ui.modeEndless.classList.add("active");
    ui.modeDaily.classList.remove("active");
  });
  ui.modeDaily.addEventListener("click", () => {
    dailyMode = true;
    ui.modeDaily.classList.add("active");
    ui.modeEndless.classList.remove("active");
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
    const tab = btn.dataset.tab;
    for (const b of document.querySelectorAll(".tab-btn"))
      b.classList.toggle("active", b === btn);
    for (const panel of document.querySelectorAll(".tab-panel"))
      panel.classList.toggle("hidden", panel.id !== `tab-${tab}`);
  });
  ui.langPills.addEventListener("click", (e) => {
    const btn = e.target.closest(".opt-pill");
    if (!btn) return;
    SaveStore.get().lang = btn.dataset.lang;
    SaveStore.save();
    applyLanguage();
  });
  ui.buySlowBtn.addEventListener("click", () => {
    const s = SaveStore.get(),
      cost = 40 * (s.upgrades.slow + 1);
    if (s.upgrades.slow < 5 && s.orbBank >= cost) {
      s.orbBank -= cost;
      s.upgrades.slow += 1;
      SaveStore.save();
      refreshProgressionUI();
    }
  });
  ui.buyMagBtn.addEventListener("click", () => {
    const s = SaveStore.get(),
      cost = 40 * (s.upgrades.mag + 1);
    if (s.upgrades.mag < 5 && s.orbBank >= cost) {
      s.orbBank -= cost;
      s.upgrades.mag += 1;
      SaveStore.save();
      refreshProgressionUI();
    }
  });
  ui.ghostToggleBtn.addEventListener("click", () => {
    const s = SaveStore.get();
    s.ghostEnabled = !s.ghostEnabled;
    SaveStore.save();
    syncGhostSetting();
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
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && currentPhase() === PHASE.PLAYING) togglePause();
  });
  window.addEventListener("blur", () => {
    if (currentPhase() === PHASE.PLAYING) togglePause();
  });

  function syncItems() {
    const seen = new Set();
    const writeItem = (id, kind, x, y, z, rotY, sc, active) => {
      let m = meshes.get(id);
      if (!m) {
        m = createItemMesh(kind);
        scene.add(m);
        meshes.set(id, m);
      }
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      const sVal = sc || 1;
      m.scale.set(sVal, sVal, sVal);
      if (kind === KIND.PHASE_GATE && m.getObjectByName("fill")) {
        m.getObjectByName("fill").material = active ? pActiveMat : pIdleMat;
        m.getObjectByName("edge").material = active ? pActiveEdge : pIdleEdge;
      }
      seen.add(id);
    };
    if (wasmCore) {
      const n = wasmCore._qgs_pack_items(),
        f = wasmCore.HEAPF32,
        base = wasmCore._qgs_items_ptr() >> 2;
      for (let i = 0; i < n; i++) {
        const o = base + i * ITEM_STRIDE;
        writeItem(
          f[o],
          f[o + 1],
          f[o + 2],
          f[o + 3],
          f[o + 4],
          f[o + 5],
          f[o + 6],
          f[o + 7] > 0.5,
        );
      }
    } else {
      const n = fallbackCore.packItems(),
        f = fallbackCore.packed;
      for (let i = 0; i < n; i++) {
        const o = i * ITEM_STRIDE;
        writeItem(
          f[o],
          f[o + 1],
          f[o + 2],
          f[o + 3],
          f[o + 4],
          f[o + 5],
          f[o + 6],
          f[o + 7] > 0.5,
        );
      }
    }
    for (const [id, m] of meshes) {
      if (!seen.has(id)) {
        scene.remove(m);
        meshes.delete(id);
      }
    }
  }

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
  function update(dt) {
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

    const playing = phase === PHASE.PLAYING,
      activeRun = playing || phase === PHASE.COUNTDOWN;
    sfx.tickPulse(dt, playing, slowT > 0);
    applyBiome(biomeIdx, biomeBlend);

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
        ? 9.5
        : phase === PHASE.GAMEOVER
          ? effSpeed * 0.15
          : 0;
    tunnel.position.z = scroll;

    const streakCap = TIER_CONFIG[activeTier].streaks;
    for (let i = 0; i < streakCap; i++) {
      sp[i * 3 + 2] += flow * dt;
      if (sp[i * 3 + 2] > 8) sp[i * 3 + 2] = -100;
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
      player.visible = true;
      player.position.set(px, py, 0);
      coreMesh.rotation.x -= flow * dt * 0.38;
      coreEdge.rotation.x = coreMesh.rotation.x;
      player.scale.set(1 - squash * 0.22, 1 + squash * 0.28, 1 - squash * 0.22);
      shieldBubble.visible = shielded || dashT > 0;
      if (shieldBubble.visible) {
        shieldBubble.rotation.y += dt * 1.8;
        shieldBubble.rotation.z -= dt * 1.2;
      }
      reticle.position.set(px, engine.surface() ? H - 0.04 : 0.04, 0);
      ghostMesh.visible = playing && ghostOn;
      if (ghostMesh.visible) {
        ghostMesh.position.set(gx, gy, -0.4);
        ghostMesh.rotation.z = gRoll;
      }
      const trailCol =
        dashT > 0
          ? ACCENT.dash
          : magT > 0
            ? ACCENT.magnet
            : slowT > 0
              ? ACCENT.slowmo
              : ACCENT.player;
      if (playing || phase === PHASE.MENU)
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
        burst(px, py, 24, ACCENT.orb, 6);
      }
      if (ev & EV.SHIELD_PICKUP) {
        sfx.powerup("shield");
        burst(px, py, 32, ACCENT.shield, 7);
        triggerCallout("AEGIS SHIELD ONLINE", "#35f0c8");
      }
      if (ev & EV.SHIELD_BREAK) {
        sfx.shieldBreak();
        Platform.haptic([30, 20, 50]);
        burst(px, py, 55, ACCENT.shield, 9);
        triggerCallout(dashT > 0 ? "SMASH +75" : "SHIELD SAVED", "#35f0c8");
      }
      if (ev & EV.SLOWMO_PICKUP) {
        sfx.powerup("slowmo");
        burst(px, py, 32, ACCENT.slowmo, 7);
        triggerCallout("CHRONO WARP", "#38bdf8");
      }
      if (ev & EV.MAGNET_PICKUP) {
        sfx.powerup("magnet");
        burst(px, py, 32, ACCENT.magnet, 7);
        triggerCallout("ORB MAGNET", "#d946ef");
      }
      if (ev & EV.DASH_PICKUP) {
        sfx.powerup("magnet");
        burst(px, py, 36, ACCENT.dash, 8);
        triggerCallout("PHASE DASH", "#fb923c");
      }
      if (ev & EV.DOUBLE_PICKUP) {
        sfx.powerup("shield");
        burst(px, py, 36, ACCENT.dbl, 8);
        triggerCallout("2X SCORE", "#a3e635");
      }
      if (ev & EV.NEAR_MISS) {
        sfx.nearMiss(pan);
        triggerCallout("NEAR MISS +25", "#ffb938");
      }
      if (ev & EV.BIOME_SHIFT) triggerCallout("SECTOR SHIFT", "#a98bff");
      if (ev & EV.ACHIEVEMENT) triggerCallout("MEDAL UNLOCKED", "#ffb938");

      ui.badgeShield.classList.toggle("hidden", !shielded);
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
      ui.bank.textContent = String(SaveStore.get().orbBank + orbs);
      ui.speed.textContent = speedMult.toFixed(1) + "x";
      if (ev & EV.DIED) onRunEnded(score, orbs);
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

  let last = performance.now();
  function loop(now) {
    const elapsed = now - last;
    last = now;
    engine.recordFrameMs(elapsed);
    try {
      update(Math.min(elapsed / 1000 || 0, 0.05));
      if (renderer) renderer.render(scene, cam);
    } catch (err) {
      console.error("[QGS] frame error", err);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
