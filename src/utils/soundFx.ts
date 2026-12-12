class SoundFxEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.05, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  tap() {
    this.tone(540, 0.05, 'square', 0.03);
  }

  attack() {
    this.tone(240, 0.06, 'sawtooth', 0.05);
    this.tone(160, 0.08, 'square', 0.04, 0.04);
  }

  skill() {
    this.tone(360, 0.08, 'triangle', 0.06);
    this.tone(520, 0.1, 'square', 0.05, 0.06);
    this.tone(720, 0.14, 'triangle', 0.05, 0.12);
  }

  ultimate() {
    this.tone(220, 0.1, 'sawtooth', 0.06);
    this.tone(440, 0.12, 'square', 0.06, 0.08);
    this.tone(660, 0.14, 'square', 0.06, 0.16);
    this.tone(880, 0.25, 'triangle', 0.07, 0.24);
  }

  hit() {
    this.tone(120, 0.09, 'sawtooth', 0.06);
  }

  buff() {
    this.tone(440, 0.09, 'sine', 0.05);
    this.tone(587, 0.14, 'triangle', 0.05, 0.07);
  }

  summon(isHighRarity: boolean) {
    if (isHighRarity) {
      this.tone(523, 0.1, 'triangle', 0.06);
      this.tone(659, 0.1, 'triangle', 0.06, 0.09);
      this.tone(784, 0.12, 'triangle', 0.06, 0.18);
      this.tone(1046, 0.3, 'square', 0.06, 0.28);
    } else {
      this.tone(440, 0.1, 'triangle', 0.05);
      this.tone(587, 0.16, 'triangle', 0.05, 0.08);
    }
  }

  victory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, 0.16, 'square', 0.05, idx * 0.11));
  }

  defeat() {
    const notes = [330, 293, 247, 196];
    notes.forEach((n, idx) => this.tone(n, 0.18, 'sawtooth', 0.05, idx * 0.13));
  }
}

export const soundFx = new SoundFxEngine();
