// WebAudio sound, all synthesized: a puttering engine whose pitch follows
// the throttle, a chime for each ring, a thud for a heavy touchdown and a
// little fanfare on the results screen. No audio files, no network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  // Browsers only allow audio after a gesture; call from key/click handlers.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  engine(throttle, speedKnots, flying) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !flying ? 0 : 0.015 + throttle * 0.05;
    this.engineGain.gain.setTargetAtTime(target, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(48 + throttle * 74 + speedKnots * 0.12, t, 0.1);
  }

  tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  ring(combo) { this.tone(660 + combo * 60, 0.35, 'sine', 0.14); this.tone(990 + combo * 60, 0.45, 'sine', 0.08, 0.07); }
  gear() { this.tone(180, 0.12, 'square', 0.05); this.tone(140, 0.16, 'square', 0.05, 0.14); }
  thud(hard) { this.tone(hard ? 55 : 80, 0.4, 'sine', hard ? 0.3 : 0.16); }
  stall() { this.tone(880, 0.14, 'square', 0.045); }
  fanfare(good) {
    const notes = good ? [523, 659, 784, 1047] : [392, 370, 349, 311];
    notes.forEach((n, i) => this.tone(n, 0.5, 'triangle', 0.13, i * 0.16));
  }
}
