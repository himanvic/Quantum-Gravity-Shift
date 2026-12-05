import { ANOMALY, APHASE } from "../core/constants.js";

export class SoundEngine {
  constructor() {
    this.ctx = null; this.masterGain = null; this.filter = null;
    this.workletNode = null; this.workletReady = false;
    this.muted = false; this.sfxEnabled = true; this.pulseEnabled = true; this.volume = 0.8;
    this.pulseTimer = 0; this.pulseStep = 0;
    this.lastSync = "";
    try {
      const saved = JSON.parse(localStorage.getItem("qgs_audio_prefs") || "null");
      if (saved && typeof saved === "object") {
        this.muted = Boolean(saved.muted);
        this.sfxEnabled = saved.sfxEnabled !== false;
        this.pulseEnabled = saved.pulseEnabled !== false;
        if (typeof saved.volume === "number" && Number.isFinite(saved.volume)) {
          this.volume = Math.max(0, Math.min(1, saved.volume));
        }
      }
    } catch (_) {}
  }

  savePrefs() {
    try {
      localStorage.setItem("qgs_audio_prefs", JSON.stringify({
        muted: this.muted, sfxEnabled: this.sfxEnabled, pulseEnabled: this.pulseEnabled, volume: this.volume,
      }));
    } catch (_) {}
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass"; this.filter.frequency.value = 18000; this.filter.Q.value = 1.2;
      this.masterGain = this.ctx.createGain();
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGain();
      this.initWorklet();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  async initWorklet() {
    if (!this.ctx || !this.ctx.audioWorklet) return;
    try {
      await this.ctx.audioWorklet.addModule("./js/audio/synth-worklet.js?v=9");
      this.workletNode = new AudioWorkletNode(this.ctx, "quantum-synth-processor", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      this.workletNode.connect(this.masterGain);
      this.workletReady = true;
    } catch (_) {
      this.workletReady = false;
    }
  }

  applyGain() {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }
  setMuted(m) { this.muted = Boolean(m); this.applyGain(); this.savePrefs(); }
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.volume > 0 && this.muted) this.muted = false;
    this.applyGain(); this.savePrefs();
  }

  tone(freq, endFreq, dur, type = "sine", vol = 0.15, pan = 0, bypassFilter = false) {
    if (!this.ctx || !this.sfxEnabled || this.muted) return;
    const t = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    const dest = bypassFilter ? this.masterGain : this.filter;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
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
  anomalyEnter(isBH) {
    this.tone(isBH ? 95 : 180, isBH ? 32 : 760, 0.55, "sawtooth", 0.2, 0, true);
    this.tone(isBH ? 55 : 420, isBH ? 28 : 980, 0.5, "triangle", 0.16, 0, true);
  }
  anomalyComplete() { this.tone(440, 880, 0.25, "triangle", 0.18, 0, true); this.tone(660, 1320, 0.32, "sine", 0.14, 0, true); }
  powerup(kind) { const f = kind === "slowmo" ? 320 : kind === "magnet" ? 480 : kind === "surge" ? 560 : 420; this.tone(f, f * 1.7, 0.18, "triangle", 0.16, 0, true); }
  shieldBreak() { this.tone(240, 75, 0.22, "sawtooth", 0.19, 0, true); }
  crash() { this.tone(160, 36, 0.48, "sawtooth", 0.25, 0, true); this.tone(90, 28, 0.52, "square", 0.14, 0, true); }
  uiHover() { this.tone(720, 860, 0.032, "sine", 0.035, 0, true); }
  uiClick() { this.tone(480, 760, 0.055, "triangle", 0.08, 0, true); }
  launchSeq() { this.tone(68, 220, 0.95, "sawtooth", 0.14, 0, true); this.tone(140, 520, 1.15, "triangle", 0.12, 0, true); }
  lockOn(pan = 0) { this.tone(880, 1320, 0.055, "sine", 0.09, pan, true); }
  enemyKill(pan = 0) { this.tone(260, 58, 0.20, "sawtooth", 0.20, pan, true); this.tone(920, 280, 0.12, "triangle", 0.13, pan, true); }
  empDeflect(pan = 0) { this.tone(540, 1480, 0.16, "triangle", 0.16, pan, true); this.tone(240, 620, 0.14, "sine", 0.10, -pan * 0.4, true); }
  routeChoice(isRisk) {
    if (isRisk) { this.tone(330, 880, 0.24, "sawtooth", 0.16, -0.35, true); this.tone(660, 1320, 0.26, "triangle", 0.14, -0.2, true); }
    else { this.tone(392, 587, 0.24, "sine", 0.16, 0.35, true); this.tone(523, 784, 0.28, "triangle", 0.12, 0.2, true); }
  }

  tickSynth(dt, playing, slowMo, surge, combo, anomalyType, anomalyPhase) {
    if (!this.ctx) return;
    if (this.workletReady && this.workletNode) {
      const key = `${playing}|${this.pulseEnabled && !this.muted}|${slowMo}|${surge}|${combo >= 6 ? 6 : combo >= 3 ? 3 : 0}|${anomalyType}|${anomalyPhase}`;
      if (key !== this.lastSync) {
        this.lastSync = key;
        this.workletNode.port.postMessage({ playing, pulseEnabled: this.pulseEnabled && !this.muted, slowMo, surge, combo, anomalyType, anomalyPhase });
      }
      return;
    }
    if (!this.pulseEnabled || this.muted || !playing) return;
    const targetCutoff = slowMo ? 550 : (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.BLACKHOLE ? 1400 : 16000);
    this.filter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.08);
    this.pulseTimer -= dt;
    const stepTime = slowMo ? 0.26 : surge ? 0.12 : (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.WORMHOLE ? 0.13 : 0.17);
    if (this.pulseTimer <= 0) {
      this.pulseTimer = stepTime;
      const st = this.pulseStep++;
      if (st % 4 === 0) this.tone(125, 42, 0.12, "sine", 0.13, 0);
      const bassNotes = anomalyType === ANOMALY.BLACKHOLE ? [55, 55, 65.4, 49] : surge ? [110, 130.8, 164.8, 146.8] : [82.4, 82.4, 98, 110];
      const bf = bassNotes[st % 4];
      this.tone(bf, bf * 0.98, 0.11, "sawtooth", 0.055, 0);
      if (combo >= 3 || surge || anomalyPhase === APHASE.ACTIVE) {
        const arp = [330, 440, 493.9, 659.3, 587.3, 440, 392, 523.3];
        this.tone(arp[st % arp.length], arp[st % arp.length], 0.09, "triangle", 0.042, st % 2 ? 0.25 : -0.25);
      }
      if (combo >= 6 || surge) this.tone(4200, 1800, 0.03, "square", 0.018, 0);
    }
  }
}
