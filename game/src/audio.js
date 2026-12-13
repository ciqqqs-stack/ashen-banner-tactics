// Ashen Banner — WebAudio synthesized music (dawn pad + harp plucks) and SFX.
'use strict';

AB.Audio = {
  ctx: null, muted: false, musicTimer: null, step: 0,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + dur + 0.05);
  },
  noise(dur, vol, filterFreq, delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq || 1200;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  },
  // Slow D-dorian progression: Dm – Bb – F – C, pad chords + harp arpeggio.
  startMusic() {
    const chords = [[146.8, 220, 293.7, 349.2], [116.5, 174.6, 233.1, 293.7],
                    [174.6, 220, 261.6, 349.2], [130.8, 196, 261.6, 329.6]];
    const pluck = [587.3, 440, 349.2, 440, 523.3, 440, 392, 440];
    const tick = () => {
      if (!this.ctx) return;
      const bar = (this.step / 8 | 0) % 4, beat = this.step % 8;
      if (beat === 0) for (const f of chords[bar]) this.tone(f, 3.4, 'triangle', 0.045);
      if (beat % 2 === 0) this.tone(pluck[beat] * (bar === 1 ? 0.89 : 1), 0.9, 'sine', 0.05);
      this.step++;
    };
    tick();
    this.musicTimer = setInterval(tick, 460);
  },
  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'select': this.tone(660, 0.09, 'sine', 0.08); break;
      case 'move': this.noise(0.07, 0.06, 500); break;
      case 'sword': this.noise(0.16, 0.22, 2600); this.tone(180, 0.12, 'square', 0.05, 90); break;
      case 'bow': this.tone(900, 0.18, 'sine', 0.07, 300); this.noise(0.1, 0.08, 1800); break;
      case 'magic': this.tone(320, 0.4, 'sawtooth', 0.06, 980); this.noise(0.35, 0.14, 700); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.08, null, i * 0.09)); break;
      case 'hit': this.noise(0.14, 0.25, 900); this.tone(110, 0.18, 'triangle', 0.16, 60); break;
      case 'miss': this.noise(0.18, 0.1, 3200); break;
      case 'death': this.tone(392, 0.7, 'triangle', 0.12, 98); break;
      case 'turn': this.tone(440, 0.25, 'triangle', 0.1); this.tone(587, 0.35, 'triangle', 0.1, null, 0.14); break;
      case 'victory': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.13, null, i * 0.16)); break;
      case 'defeat': [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.12, null, i * 0.22)); break;
      case 'error': this.tone(160, 0.15, 'square', 0.06); break;
    }
  },
};
