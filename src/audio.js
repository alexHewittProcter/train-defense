// Procedural sound effects via the Web Audio API. No external files.

import { Save } from './save.js';

class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = Save.data.settings.muted;
    this.lastPlayed = {};
    this.noiseBuffer = null;
  }

  // Must be called from a user gesture (start button) to satisfy autoplay policies.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Shared 1s white-noise buffer.
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    } catch (e) {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    Save.setMuted(muted);
  }

  throttled(name, minGapMs) {
    const now = performance.now();
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < minGapMs) return true;
    this.lastPlayed[name] = now;
    return false;
  }

  tone({ freq = 440, endFreq = null, dur = 0.1, type = 'square', vol = 0.2, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.2, filterFreq = 1000, filterType = 'lowpass', delay = 0 }) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // ----- Game sounds -----
  click() { this.tone({ freq: 620, dur: 0.05, type: 'square', vol: 0.12 }); }
  build() { this.tone({ freq: 300, endFreq: 600, dur: 0.14, type: 'square', vol: 0.18 }); }
  upgrade() {
    this.tone({ freq: 500, dur: 0.07, vol: 0.14 });
    this.tone({ freq: 750, dur: 0.07, vol: 0.14, delay: 0.07 });
    this.tone({ freq: 1000, dur: 0.1, vol: 0.14, delay: 0.14 });
  }
  sell() { this.tone({ freq: 600, endFreq: 250, dur: 0.16, type: 'sawtooth', vol: 0.14 }); }
  money() { this.tone({ freq: 1100, dur: 0.05, type: 'sine', vol: 0.1 }); }

  shoot() {
    if (this.throttled('shoot', 55)) return;
    this.tone({ freq: 880, endFreq: 380, dur: 0.05, type: 'square', vol: 0.07 });
  }
  cannon() {
    if (this.throttled('cannon', 90)) return;
    this.noise({ dur: 0.18, vol: 0.22, filterFreq: 700 });
    this.tone({ freq: 130, endFreq: 55, dur: 0.22, type: 'sine', vol: 0.3 });
  }
  flak() {
    if (this.throttled('flak', 80)) return;
    this.tone({ freq: 520, endFreq: 200, dur: 0.09, type: 'square', vol: 0.12 });
    this.noise({ dur: 0.1, vol: 0.1, filterFreq: 2400, filterType: 'highpass' });
  }
  rocket() {
    if (this.throttled('rocket', 120)) return;
    this.noise({ dur: 0.4, vol: 0.16, filterFreq: 900 });
    this.tone({ freq: 200, endFreq: 480, dur: 0.35, type: 'sawtooth', vol: 0.1 });
  }
  laser() {
    if (this.throttled('laser', 130)) return;
    this.tone({ freq: 1400, endFreq: 900, dur: 0.1, type: 'sawtooth', vol: 0.05 });
  }
  enemyShoot() {
    if (this.throttled('enemyShoot', 110)) return;
    this.tone({ freq: 420, endFreq: 200, dur: 0.06, type: 'square', vol: 0.05 });
  }

  explosion(big = false) {
    if (this.throttled('explosion', 70)) return;
    this.noise({ dur: big ? 0.6 : 0.32, vol: big ? 0.34 : 0.22, filterFreq: big ? 500 : 800 });
    this.tone({ freq: big ? 90 : 120, endFreq: 35, dur: big ? 0.55 : 0.3, type: 'sine', vol: big ? 0.38 : 0.26 });
  }
  enemyDeath() {
    if (this.throttled('enemyDeath', 90)) return;
    this.tone({ freq: 330, endFreq: 90, dur: 0.18, type: 'sawtooth', vol: 0.13 });
  }
  trainHit() {
    if (this.throttled('trainHit', 120)) return;
    this.tone({ freq: 210, endFreq: 110, dur: 0.1, type: 'square', vol: 0.2 });
    this.noise({ dur: 0.08, vol: 0.14, filterFreq: 3200, filterType: 'highpass' });
  }
  shieldHit() {
    if (this.throttled('shieldHit', 100)) return;
    this.tone({ freq: 1250, endFreq: 800, dur: 0.1, type: 'sine', vol: 0.13 });
  }
  repair() {
    if (this.throttled('repair', 350)) return;
    this.tone({ freq: 480, endFreq: 760, dur: 0.12, type: 'triangle', vol: 0.1 });
  }
  emp() {
    this.tone({ freq: 1600, endFreq: 60, dur: 0.6, type: 'sawtooth', vol: 0.22 });
  }
  boost() {
    this.tone({ freq: 180, endFreq: 720, dur: 0.45, type: 'sawtooth', vol: 0.16 });
  }
  bossWarning() {
    this.tone({ freq: 220, dur: 0.4, type: 'sawtooth', vol: 0.22 });
    this.tone({ freq: 220, dur: 0.4, type: 'sawtooth', vol: 0.22, delay: 0.55 });
    this.tone({ freq: 165, dur: 0.7, type: 'sawtooth', vol: 0.24, delay: 1.1 });
  }
  victory() {
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((f, i) => this.tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.2, delay: i * 0.16 }));
  }
  defeat() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => this.tone({ freq: f, dur: 0.4, type: 'sawtooth', vol: 0.18, delay: i * 0.3 }));
  }
}

export const Audio = new AudioManager();
