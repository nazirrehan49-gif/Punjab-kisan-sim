class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private lfo: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private engineActive = false;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopEngine();
    }
  }

  public startEngine(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.engineActive) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.065, ctx.currentTime + 0.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, ctx.currentTime);
    filter.Q.setValueAtTime(2.2, ctx.currentTime);

    const oscPrimary = ctx.createOscillator();
    oscPrimary.type = 'sawtooth';
    oscPrimary.frequency.setValueAtTime(36, ctx.currentTime);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(18, ctx.currentTime);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(8.5, ctx.currentTime);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.03, ctx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);
    oscPrimary.connect(filter);
    oscSub.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscPrimary.start();
    oscSub.start();
    lfo.start();

    this.masterGain = masterGain;
    this.filter = filter;
    this.oscPrimary = oscPrimary;
    this.oscSub = oscSub;
    this.lfo = lfo;
    this.engineActive = true;
  }

  public updateEngineRpm(speedAbs: number): void {
    if (this.muted || !this.ctx || !this.engineActive) return;
    const norm = Math.min(1, speedAbs / 16.5);
    const now = this.ctx.currentTime;
    this.oscPrimary?.frequency.setTargetAtTime(36 + norm * 38, now, 0.12);
    this.oscSub?.frequency.setTargetAtTime(18 + norm * 19, now, 0.12);
    this.lfo?.frequency.setTargetAtTime(8.5 + norm * 11, now, 0.12);
    this.filter?.frequency.setTargetAtTime(155 + norm * 160, now, 0.12);
  }

  public stopEngine(): void {
    if (!this.ctx || !this.engineActive) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(0.0001, now, 0.06);
    const o1 = this.oscPrimary;
    const o2 = this.oscSub;
    const lfo = this.lfo;
    window.setTimeout(() => {
      try {
        o1?.stop();
        o2?.stop();
        lfo?.stop();
        o1?.disconnect();
        o2?.disconnect();
        lfo?.disconnect();
      } catch {
        // ignore stopped nodes
      }
    }, 150);
    this.oscPrimary = null;
    this.oscSub = null;
    this.lfo = null;
    this.filter = null;
    this.masterGain = null;
    this.engineActive = false;
  }

  public playHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [349.23, 440.0, 523.25];
    const blast = (offset: number, dur: number) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.08, now + offset + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(760, now + offset);
      bp.connect(g);
      g.connect(ctx.destination);
      chord.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + offset);
        osc.connect(bp);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    };
    blast(0, 0.2);
    blast(0.26, 0.36);
  }

  public playCrash(severity: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.18, 0.06 + severity * 0.12), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playChime(notes: number[]): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  }

  public dispose(): void {
    this.stopEngine();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const gameAudio = new GameAudioEngine();
