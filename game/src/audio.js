// audio.js — procedural WebAudio: a puttering brass engine, wind over the
// wings, the ring chime, touchdown thump and the stall horn. Nothing loads
// from disk or network; sound starts on the pilot's first interaction and
// M mutes it.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620; filter.Q.value = 2;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    this.engineFilter = filter;

    // Wind: looped filtered noise, loudness follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }

  update(f) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 46 + f.throttle * 88 + (f.boosting ? 22 : 0);
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(420 + f.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(f.fuel > 0 ? 0.05 + f.throttle * 0.075 : 0.012, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, f.speed / 1400), t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = ctx.currentTime + when;
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  ringChime() { this.tone(880, 0.5); this.tone(1318, 0.7, 'sine', 0.14, 0.09); this.tone(1760, 0.9, 'sine', 0.1, 0.18); }
  thump() { this.tone(64, 0.4, 'sine', 0.4); this.tone(42, 0.55, 'triangle', 0.3, 0.03); }
  crash() { this.tone(52, 0.9, 'sawtooth', 0.3); this.tone(38, 1.2, 'sine', 0.42, 0.05); }
  horn() { this.tone(392, 0.22, 'square', 0.05); }
  click() { this.tone(1180, 0.07, 'triangle', 0.08); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
