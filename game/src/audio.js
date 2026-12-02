// Synthesised WebAudio effects and a quiet bass pulse. No audio files, no network.
// The context is created on the first user gesture; every call is safe before that.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.beat = 0;
    this.beatTimer = 0;
  }

  /** Create the context (call from a user gesture). Returns false when audio is unavailable. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  /** Short oscillator blip with a falling pitch. */
  blip(freqFrom, freqTo, seconds, type, volume) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Audio is decoration; never break the game.
    }
  }

  /** Burst of filtered noise, for explosions and hits. */
  noise(seconds, volume, cutoff) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      src.connect(filter).connect(gain).connect(this.master);
      src.start(t);
    } catch {
      // Audio is decoration; never break the game.
    }
  }

  shoot() { this.blip(880, 220, 0.08, 'square', 0.12); }
  enemyShoot() { this.blip(320, 140, 0.12, 'sawtooth', 0.08); }
  explode(big) { this.noise(big ? 0.45 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1600); this.blip(big ? 160 : 220, 40, 0.3, 'triangle', 0.25); }
  hit() { this.noise(0.2, 0.4, 700); this.blip(200, 50, 0.25, 'sawtooth', 0.3); }
  powerup() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, f, 0.12, 'triangle', 0.2), i * 55)); }
  waveHorn() { this.blip(220, 440, 0.35, 'sawtooth', 0.18); this.blip(330, 660, 0.35, 'sawtooth', 0.12); }
  gameOver() { [392, 311, 262, 196].forEach((f, i) => setTimeout(() => this.blip(f, f * 0.9, 0.3, 'triangle', 0.22), i * 180)); }
  comboTick(mult) { this.blip(500 + mult * 90, 700 + mult * 90, 0.06, 'sine', 0.12); }

  /** Quiet bass pulse; call once a frame with dt. */
  update(dt) {
    if (!this.ctx || this.muted) return;
    this.beatTimer += dt;
    if (this.beatTimer < 0.5) return;
    this.beatTimer -= 0.5;
    this.beat = (this.beat + 1) % 8;
    const notes = [55, 0, 55, 65.4, 55, 0, 82.4, 73.4];
    const note = notes[this.beat];
    if (note) this.blip(note, note, 0.22, 'sine', 0.14);
  }
}
