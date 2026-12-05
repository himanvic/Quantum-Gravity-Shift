class QuantumSynthProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.playing = false;
    this.pulseEnabled = true;
    this.slowMo = false;
    this.surge = false;
    this.combo = 0;
    this.anomalyType = 0;
    this.anomalyPhase = 0;
    this.stepSample = 0;
    this.stepIndex = 0;
    this.kickPhase = 0; this.kickEnv = 0;
    this.bassPhase = 0; this.bassEnv = 0; this.bassFreq = 82.4;
    this.arpPhase = 0; this.arpEnv = 0; this.arpFreq = 330; this.arpPan = 0;
    this.hatEnv = 0;
    this.lpL = 0; this.lpR = 0;
    this.noiseSeed = 0x12345678;

    this.port.onmessage = (e) => {
      const d = e.data;
      if (!d || typeof d !== "object") return;
      if (typeof d.playing === "boolean") this.playing = d.playing;
      if (typeof d.pulseEnabled === "boolean") this.pulseEnabled = d.pulseEnabled;
      if (typeof d.slowMo === "boolean") this.slowMo = d.slowMo;
      if (typeof d.surge === "boolean") this.surge = d.surge;
      if (typeof d.combo === "number") this.combo = d.combo | 0;
      if (typeof d.anomalyType === "number") this.anomalyType = d.anomalyType | 0;
      if (typeof d.anomalyPhase === "number") this.anomalyPhase = d.anomalyPhase | 0;
    };
  }

  triggerStep() {
    const st = this.stepIndex++;
    if (st % 4 === 0) { this.kickEnv = 0.24; this.kickPhase = 0; }
    const bassNotes = this.anomalyType === 2 ? [55, 55, 65.4, 49] : this.surge ? [110, 130.8, 164.8, 146.8] : [82.4, 82.4, 98, 110];
    this.bassFreq = bassNotes[st % 4];
    this.bassEnv = 0.11;
    if (this.combo >= 3 || this.surge || this.anomalyPhase === 2) {
      const arp = [330, 440, 493.9, 659.3, 587.3, 440, 392, 523.3];
      this.arpFreq = arp[st % arp.length];
      this.arpEnv = 0.08;
      this.arpPan = (st % 2) ? 0.35 : -0.35;
    }
    if (this.combo >= 6 || this.surge) this.hatEnv = 0.045;
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const chL = out[0], chR = out[1] || out[0];
    if (!this.playing || !this.pulseEnabled) {
      chL.fill(0); if (chR !== chL) chR.fill(0);
      return true;
    }

    const stepDur = this.slowMo ? 0.26 : this.surge ? 0.12 : (this.anomalyPhase === 2 && this.anomalyType === 1 ? 0.13 : 0.17);
    const stepSamples = Math.max(128, Math.floor(stepDur * sampleRate));
    const cutoff = this.slowMo ? 600 : (this.anomalyPhase === 2 && this.anomalyType === 2 ? 1400 : 12000);
    const alpha = Math.min(0.95, (2 * Math.PI * cutoff) / (sampleRate + 2 * Math.PI * cutoff));
    const invSr = 1 / sampleRate;

    for (let i = 0; i < chL.length; i++) {
      if (this.stepSample <= 0) { this.triggerStep(); this.stepSample = stepSamples; }
      this.stepSample--;

      let l = 0, r = 0;
      if (this.kickEnv > 0.0005) {
        const kf = 42 + 95 * (this.kickEnv / 0.24);
        this.kickPhase += kf * invSr * 6.2831853;
        const s = Math.sin(this.kickPhase) * this.kickEnv;
        l += s; r += s;
        this.kickEnv *= 0.9992;
      }
      if (this.bassEnv > 0.0005) {
        this.bassPhase = (this.bassPhase + this.bassFreq * invSr) % 1;
        const s = (this.bassPhase * 2 - 1) * this.bassEnv;
        l += s; r += s;
        this.bassEnv *= 0.9993;
      }
      if (this.arpEnv > 0.0005) {
        this.arpPhase = (this.arpPhase + this.arpFreq * invSr) % 1;
        const tri = 4 * Math.abs(this.arpPhase - 0.5) - 1;
        const s = tri * this.arpEnv;
        l += s * (1 - Math.max(0, this.arpPan));
        r += s * (1 + Math.min(0, this.arpPan));
        this.arpEnv *= 0.9991;
      }
      if (this.hatEnv > 0.0005) {
        this.noiseSeed = (Math.imul(this.noiseSeed, 1664525) + 1013904223) >>> 0;
        const n = ((this.noiseSeed / 4294967296) * 2 - 1) * this.hatEnv;
        l += n; r += n;
        this.hatEnv *= 0.996;
      }

      this.lpL += alpha * (l - this.lpL);
      this.lpR += alpha * (r - this.lpR);
      chL[i] = this.lpL;
      if (chR !== chL) chR[i] = this.lpR;
    }
    return true;
  }
}

registerProcessor("quantum-synth-processor", QuantumSynthProcessor);
