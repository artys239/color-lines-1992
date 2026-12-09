/*
 * WebAudio synthesizer for Color Lines:
 * Supports authentic PC-Speaker square waves (Pixel mode)
 * and softer retro synth envelopes (HD mode).
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.mode = 'hd'; // 'hd' | 'pixel'
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, ms, type = null, gainLevel = 0.08, delayMs = 0) {
    try {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delayMs / 1000;
      const dur = Math.max(0.015, ms / 1000);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const isPixel = this.mode === 'pixel';
      osc.type = type || (isPixel ? 'square' : 'triangle');
      osc.frequency.setValueAtTime(freq, now);

      const amp = isPixel ? gainLevel * 0.75 : gainLevel;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.005);
      if (isPixel) {
        gain.gain.setValueAtTime(amp, Math.max(now + 0.006, now + dur - 0.006));
        gain.gain.linearRampToValueAtTime(0.0001, now + dur);
      } else {
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch {
      // Never block gameplay if audio subsystem throws
    }
  }

  select() {
    if (this.mode === 'pixel') {
      this.tone(520, 22, 'square', 0.05);
    } else {
      this.tone(660, 35, 'sine', 0.06);
    }
  }

  step() {
    if (this.mode === 'pixel') {
      this.tone(180, 14, 'square', 0.03);
    } else {
      this.tone(320, 20, 'sine', 0.025);
    }
  }

  land() {
    if (this.mode === 'pixel') {
      this.tone(40, 22, 'square', 0.08);
    } else {
      this.tone(190, 45, 'triangle', 0.07);
    }
  }

  blocked() {
    // Original LINES.EXE: Sound(220) for 200ms
    this.tone(220, 200, 'square', 0.07);
  }

  vanish(count = 5) {
    const notes = count > 5 ? [523, 659, 784, 1046] : [440, 554, 659];
    notes.forEach((hz, i) => this.tone(hz, 75, null, 0.07, i * 55));
  }

  crown() {
    if (this.mode === 'pixel') {
      this.tone(1000, 45, 'square', 0.09);
      [523, 659, 784, 1046].forEach((hz, i) => this.tone(hz, 110, 'square', 0.07, 120 + i * 95));
    } else {
      [523, 659, 784, 1046, 1318].forEach((hz, i) => this.tone(hz, 140, 'triangle', 0.09, i * 85));
    }
  }

  gameOver() {
    [392, 349, 311, 261].forEach((hz, i) => this.tone(hz, 150, null, 0.07, i * 130));
  }

  birthday() {
    // Classic "Happy Birthday" melody (C major)
    const melody = [
      [392, 180], [392, 120], [440, 320], [392, 320], [523, 320], [494, 520],
      [392, 180], [392, 120], [440, 320], [392, 320], [587, 320], [523, 520],
      [392, 180], [392, 120], [784, 320], [659, 320], [523, 320], [494, 320], [440, 460],
      [698, 180], [698, 120], [659, 320], [523, 320], [587, 320], [523, 600],
    ];
    let t = 0;
    for (const [hz, dur] of melody) {
      this.tone(hz, Math.max(80, dur - 30), null, 0.075, t);
      t += dur;
    }
  }
}

export const sound = new SoundEngine();
