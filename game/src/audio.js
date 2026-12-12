// audio.js — WebAudio synth sound effects for DUALITY. No audio files:
// every sound is a small oscillator envelope, pitched per soul.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    this.ctx = new AudioCtor();
    return true;
  }

  tone({ freq, endFreq = null, type = 'sine', seconds = 0.12, gain = 0.08, delay = 0 }) {
    if (this.muted || !this.ensureContext()) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  moveBlip(soulMoved) {
    // Cyan soul sings higher than the magenta soul.
    if (soulMoved.a) this.tone({ freq: 660, type: 'sine', seconds: 0.07, gain: 0.045 });
    if (soulMoved.b) this.tone({ freq: 440, type: 'sine', seconds: 0.07, gain: 0.045, delay: 0.015 });
  }

  bump() {
    this.tone({ freq: 110, endFreq: 70, type: 'triangle', seconds: 0.09, gain: 0.07 });
  }

  keyChime() {
    this.tone({ freq: 880, seconds: 0.12, gain: 0.06 });
    this.tone({ freq: 1318, seconds: 0.18, gain: 0.05, delay: 0.07 });
  }

  portalSweep() {
    this.tone({ freq: 300, endFreq: 1200, type: 'sine', seconds: 0.22, gain: 0.06 });
    this.tone({ freq: 1200, endFreq: 300, type: 'sine', seconds: 0.22, gain: 0.04, delay: 0.05 });
  }

  shardSparkle() {
    this.tone({ freq: 1568, type: 'sine', seconds: 0.1, gain: 0.05 });
  }

  parkBell() {
    this.tone({ freq: 1046, type: 'sine', seconds: 0.25, gain: 0.06 });
    this.tone({ freq: 1568, type: 'sine', seconds: 0.3, gain: 0.04, delay: 0.05 });
  }

  clearArpeggio() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', seconds: 0.22, gain: 0.06, delay: i * 0.09 });
    });
  }

  undoTick() {
    this.tone({ freq: 520, endFreq: 260, type: 'square', seconds: 0.08, gain: 0.03 });
  }
}
