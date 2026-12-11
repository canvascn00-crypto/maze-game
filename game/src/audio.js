// Lumen Hollow — all sound is synthesised live with WebAudio oscillators.
// No audio files, nothing loaded. The context starts on the first user
// gesture (browser autoplay rules) and M mutes everything.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.padTimer = 0;
    this.padStep = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    // A soft feedback echo gives the hollow its cave air.
    this.echo = this.ctx.createDelay(1);
    this.echo.delayTime.value = 0.27;
    const fb = this.ctx.createGain(); fb.gain.value = 0.32;
    const wet = this.ctx.createGain(); wet.gain.value = 0.35;
    this.echo.connect(fb); fb.connect(this.echo);
    this.echo.connect(wet); wet.connect(this.master);
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { dur = 0.25, type = 'sine', vol = 0.2, slide = 0, delay = 0, echo = true } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    if (echo) gain.connect(this.echo);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  step() { this.tone(140 + Math.random() * 40, { dur: 0.07, type: 'triangle', vol: 0.035, echo: false }); }
  dash() { this.tone(320, { dur: 0.22, type: 'sawtooth', vol: 0.05, slide: 420 }); }
  shard() {
    this.tone(1318, { dur: 0.18, vol: 0.12 });
    this.tone(1975, { dur: 0.28, vol: 0.1, delay: 0.06 });
  }
  key() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, { dur: 0.4, type: 'triangle', vol: 0.16, delay: i * 0.09 }));
  }
  gateOpen() {
    [262, 392, 523, 659].forEach((f, i) => this.tone(f, { dur: 1.1, type: 'triangle', vol: 0.14, delay: i * 0.13 }));
    this.tone(131, { dur: 1.4, vol: 0.18 });
  }
  hurt() {
    this.tone(196, { dur: 0.35, type: 'sawtooth', vol: 0.16, slide: -110 });
    this.tone(98, { dur: 0.45, vol: 0.2, slide: -40 });
  }
  clear() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, { dur: 0.7, type: 'triangle', vol: 0.15, delay: i * 0.11 }));
  }
  win() {
    [392, 523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) =>
      this.tone(f, { dur: 0.9, type: 'triangle', vol: 0.16, delay: i * 0.16 }));
    this.tone(262, { dur: 2.4, vol: 0.14, delay: 0.2 });
  }
  snuffed() {
    [440, 349, 262, 196].forEach((f, i) => this.tone(f, { dur: 0.8, type: 'triangle', vol: 0.15, delay: i * 0.22 }));
  }
  click() { this.tone(880, { dur: 0.08, type: 'triangle', vol: 0.08 }); }

  // Slow ambient pad: a low chord that drifts every few seconds, one
  // progression per depth. Called from the game loop with elapsed time.
  updateAmbient(dt, depthIndex, active) {
    if (!this.ctx || !active) return;
    this.padTimer -= dt;
    if (this.padTimer > 0) return;
    this.padTimer = 6.5;
    const roots = [110, 98, 87.3, 130.8, 146.8];
    const root = roots[depthIndex % roots.length];
    const chords = [[1, 1.5, 2], [0.89, 1.335, 1.78], [1, 1.26, 1.89], [0.75, 1.125, 1.5]];
    const chord = chords[this.padStep % chords.length];
    this.padStep++;
    for (const mult of chord) {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = root * mult;
      osc.detune.value = (Math.random() - 0.5) * 7;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.028, t0 + 2.4);
      gain.gain.linearRampToValueAtTime(0, t0 + 7.2);
      osc.connect(gain); gain.connect(this.master); gain.connect(this.echo);
      osc.start(t0); osc.stop(t0 + 7.4);
    }
  }
}
