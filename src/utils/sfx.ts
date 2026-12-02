class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.12, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playPick() {
    this.tone(420, 0.07, 'triangle', 0.08);
  }

  playPlace() {
    this.tone(180, 0.1, 'sine', 0.16);
    this.tone(260, 0.08, 'triangle', 0.08, 0.02);
  }

  playFlip() {
    this.tone(320, 0.09, 'triangle', 0.1);
    this.tone(540, 0.12, 'sine', 0.09, 0.05);
  }

  playBuff() {
    this.tone(523.25, 0.12, 'sine', 0.1);
    this.tone(659.25, 0.14, 'sine', 0.1, 0.06);
    this.tone(783.99, 0.18, 'triangle', 0.1, 0.12);
  }

  playDebuff() {
    this.tone(240, 0.14, 'sawtooth', 0.07);
    this.tone(165, 0.2, 'sawtooth', 0.07, 0.08);
  }

  playSnap() {
    this.tone(110, 0.35, 'sawtooth', 0.14);
    this.tone(220, 0.28, 'triangle', 0.14, 0.04);
    this.tone(440, 0.3, 'sine', 0.12, 0.08);
    this.tone(880, 0.35, 'sine', 0.1, 0.14);
  }

  playEndTurn() {
    this.tone(330, 0.08, 'triangle', 0.1);
    this.tone(440, 0.12, 'triangle', 0.1, 0.06);
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.28, 'triangle', 0.12, i * 0.09);
    });
  }

  playDefeat() {
    [349.23, 311.13, 277.18, 220].forEach((f, i) => {
      this.tone(f, 0.3, 'sawtooth', 0.08, i * 0.11);
    });
  }
}

export const sfx = new SoundManager();

