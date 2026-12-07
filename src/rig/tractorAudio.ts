class TractorAudioEngine {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private lfo: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private running = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public startDiesel(isDriving: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.running) {
      this.setDriveIntensity(isDriving);
      return;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.085, ctx.currentTime + 0.25);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(isDriving ? 240 : 155, ctx.currentTime);
    lowpass.Q.setValueAtTime(2.4, ctx.currentTime);

    const oscPrimary = ctx.createOscillator();
    oscPrimary.type = 'sawtooth';
    oscPrimary.frequency.setValueAtTime(isDriving ? 56 : 38, ctx.currentTime);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(isDriving ? 28 : 19, ctx.currentTime);

    // Diesel firing-order chug modulation
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(isDriving ? 15 : 8.5, ctx.currentTime);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.04, ctx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);

    oscPrimary.connect(lowpass);
    oscSub.connect(lowpass);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscPrimary.start();
    oscSub.start();
    lfo.start();

    this.masterGain = masterGain;
    this.oscPrimary = oscPrimary;
    this.oscSub = oscSub;
    this.lfo = lfo;
    this.running = true;
  }

  public setDriveIntensity(isDriving: boolean): void {
    if (!this.ctx || !this.running || !this.oscPrimary || !this.oscSub || !this.lfo) {
      return;
    }
    const now = this.ctx.currentTime;
    this.oscPrimary.frequency.setTargetAtTime(isDriving ? 58 : 38, now, 0.18);
    this.oscSub.frequency.setTargetAtTime(isDriving ? 29 : 19, now, 0.18);
    this.lfo.frequency.setTargetAtTime(isDriving ? 15 : 8.5, now, 0.18);
  }

  public stopDiesel(): void {
    if (!this.ctx || !this.running) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
    const osc1 = this.oscPrimary;
    const osc2 = this.oscSub;
    const lfo = this.lfo;
    window.setTimeout(() => {
      try {
        osc1?.stop();
        osc2?.stop();
        lfo?.stop();
        osc1?.disconnect();
        osc2?.disconnect();
        lfo?.disconnect();
      } catch {
        // ignore stopped oscillator errors
      }
    }, 180);
    this.oscPrimary = null;
    this.oscSub = null;
    this.lfo = null;
    this.masterGain = null;
    this.running = false;
  }

  public playHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [349.23, 440.0, 523.25]; // F major air-horn triad

    const playBlast = (startOffset: number, duration: number) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(0.09, now + startOffset + 0.04);
      gain.gain.setValueAtTime(0.08, now + startOffset + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(780, now + startOffset);
      filter.Q.setValueAtTime(1.4, now + startOffset);

      gain.connect(ctx.destination);
      filter.connect(gain);

      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        osc.connect(filter);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      });
    };

    // Classic double-toot Pakistani highway tractor horn
    playBlast(0, 0.22);
    playBlast(0.3, 0.42);
  }

  public dispose(): void {
    this.stopDiesel();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const tractorAudio = new TractorAudioEngine();
