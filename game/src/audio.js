// audio.js — every sound is synthesised live: engine hum that follows the
// throttle, wind that follows airspeed, a chime for a ring, a thud for a
// bad arrival. No audio files, nothing to download.

export class SkylarkAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.wind = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Engine: two detuned saws through a lowpass, pitch tracks throttle.
    const engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass"; engineFilter.frequency.value = 420;
    const oscA = ctx.createOscillator(); oscA.type = "sawtooth"; oscA.frequency.value = 55;
    const oscB = ctx.createOscillator(); oscB.type = "square"; oscB.frequency.value = 28;
    oscA.connect(engineFilter); oscB.connect(engineFilter);
    engineFilter.connect(engineGain); engineGain.connect(ctx.destination);
    oscA.start(); oscB.start();
    this.engine = { oscA, oscB, gain: engineGain, filter: engineFilter };

    // Wind: filtered noise, loudness tracks airspeed.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const windSrc = ctx.createBufferSource(); windSrc.buffer = noise; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0.0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(ctx.destination);
    windSrc.start();
    this.wind = { gain: windGain, filter: windFilter };
  }

  update(plane) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 50 + plane.throttle * 95 + plane.speed * 0.12;
    this.engine.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engine.oscB.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(plane.crashed ? 0 : 0.028 + plane.throttle * 0.05, t, 0.1);
    this.wind.gain.gain.setTargetAtTime(Math.min(0.09, plane.speed / 2600), t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(420 + plane.speed * 4.5, t, 0.2);
  }

  chime(combo = 1) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * (1 + Math.min(combo, 6) * 0.03);
      g.gain.setValueAtTime(0.0001, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.5);
      o.connect(g); g.connect(ctx.destination);
      o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.55);
    });
  }

  thud() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + 0.45);
  }

  fanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const ctx = this.ctx, t = ctx.currentTime + i * 0.16;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.75);
    });
  }
}
