class GigiSoundEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientWanted = false;
  private breezeSource: AudioBufferSourceNode | null = null;
  private breezeGain: GainNode | null = null;
  private breezeWantedLevel = 0;
  private muted: boolean = false; // Sound ON by default
  private lastSwooshAt = 0;
  private unlockListenerAttached = false;

  public isMuted(): boolean {
    return this.muted;
  }

  private attachGestureUnlock(): void {
    if (this.unlockListenerAttached || typeof window === 'undefined') return;
    this.unlockListenerAttached = true;

    const onGesture = () => {
      this.unlockListenerAttached = false;
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
      if (this.muted) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.ambientWanted && !this.ambientOscA) {
        this.startAmbientInternal(true);
      }
      if (this.breezeWantedLevel > 0.01) {
        this.applyBreezeInternal(this.breezeWantedLevel, true);
      }
    };

    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  }

  private hasUserActivation(): boolean {
    if (typeof navigator === 'undefined') return true;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    return !ua || ua.hasBeenActive;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (!nextMuted) {
      this.ensureContext();
      if (this.ambientWanted) {
        this.startAmbientInternal();
      }
      if (this.breezeWantedLevel > 0.01) {
        this.applyBreezeInternal(this.breezeWantedLevel);
      }
    } else {
      this.stopAmbientInternal();
      this.stopBreezeInternal();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private ensureContext(allowBeforeActivation = false): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx && !allowBeforeActivation && !this.hasUserActivation()) {
      this.attachGestureUnlock();
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      if (allowBeforeActivation || this.hasUserActivation()) {
        void this.ctx.resume().catch(() => {});
      } else {
        this.attachGestureUnlock();
      }
    }
    return { ctx: this.ctx, out: this.masterGain! };
  }

  public startAmbientPad(): void {
    this.ambientWanted = true;
    if (!this.muted) {
      this.startAmbientInternal();
    }
  }

  public stopAmbientPad(): void {
    this.ambientWanted = false;
    this.stopAmbientInternal();
  }

  private startAmbientInternal(allowBeforeActivation = false): void {
    if (this.ambientOscA) return;
    const audio = this.ensureContext(allowBeforeActivation);
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.exponentialRampToValueAtTime(0.018, now + 0.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(110, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(164.81, now);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(padGain);
    padGain.connect(out);

    oscA.start(now);
    oscB.start(now);

    this.ambientOscA = oscA;
    this.ambientOscB = oscB;
    this.ambientGain = padGain;
  }

  private stopAmbientInternal(): void {
    if (!this.ctx || !this.ambientOscA) return;
    try {
      this.ambientOscA.stop();
      this.ambientOscB?.stop();
      this.ambientOscA.disconnect();
      this.ambientOscB?.disconnect();
      this.ambientGain?.disconnect();
    } catch {
      // Ignore already stopped nodes
    }
    this.ambientOscA = null;
    this.ambientOscB = null;
    this.ambientGain = null;
  }

  /**
   * Soft, gentle filtered wind ambience played only while the window is open and sound is on.
   * Passing 0 stops indoor wind ambience immediately and smoothly.
   */
  public setWindowBreezeLevel(level01: number): void {
    const safeLevel = Math.max(0, Math.min(1, level01));
    this.breezeWantedLevel = safeLevel;
    if (safeLevel <= 0.01 || this.muted) {
      this.stopBreezeInternal();
      return;
    }
    this.applyBreezeInternal(safeLevel);
  }

  private applyBreezeInternal(level01: number, allowBeforeActivation = false): void {
    const audio = this.ensureContext(allowBeforeActivation);
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const targetGain = Math.max(0.0001, Math.min(0.028, level01 * 0.026));

    if (!this.breezeSource || !this.breezeGain) {
      const sampleRate = ctx.sampleRate || 44100;
      const len = sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      // Warm soft pink-ish noise so wind feels calm and airy, never harsh
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = data[i];
        data[i] *= 2.8;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, now);
      filter.Q.setValueAtTime(0.65, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.35);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(now);

      this.breezeSource = src;
      this.breezeGain = gain;
      return;
    }

    this.breezeGain.gain.cancelScheduledValues(now);
    this.breezeGain.gain.setTargetAtTime(targetGain, now, 0.22);
  }

  private stopBreezeInternal(): void {
    if (!this.ctx || !this.breezeSource || !this.breezeGain) return;
    const src = this.breezeSource;
    const gain = this.breezeGain;
    this.breezeSource = null;
    this.breezeGain = null;
    try {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      src.stop(now + 0.28);
      window.setTimeout(() => {
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }, 320);
    } catch {
      try {
        src.stop();
        src.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
  }

  /**
   * Returns normalized [0..1] live Web Audio frequency levels synchronized with actual playback.
   */
  public getFrequencyLevels(barCount: number): number[] {
    const out = new Array<number>(barCount).fill(0);
    if (this.muted || !this.analyser || !this.freqBuffer) {
      return out;
    }
    this.analyser.getByteFrequencyData(this.freqBuffer);
    const binLen = this.freqBuffer.length;
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.min(binLen - 1, Math.floor((i / barCount) * Math.min(binLen, 20)));
      out[i] = Math.min(1, this.freqBuffer[binIdx] / 190);
    }
    return out;
  }

  public playClick(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTransition(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const notes = [440, 554.37, 659.25];
    const base = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = base + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public playSwoosh(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const perfNow = performance.now();
    if (perfNow - this.lastSwooshAt < 260) return;
    this.lastSwooshAt = perfNow;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playMeow(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // Warm, affectionate Maine Coon meow when being petted
    const carrier = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(430, now);
    carrier.frequency.exponentialRampToValueAtTime(690, now + 0.14);
    carrier.frequency.exponentialRampToValueAtTime(510, now + 0.36);
    carrier.frequency.exponentialRampToValueAtTime(410, now + 0.46);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(860, now);
    harmonic.frequency.exponentialRampToValueAtTime(1320, now + 0.13);
    harmonic.frequency.exponentialRampToValueAtTime(820, now + 0.44);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.24;

    filter.type = 'bandpass';
    filter.Q.value = 1.5;
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(1580, now + 0.15);
    filter.frequency.exponentialRampToValueAtTime(890, now + 0.44);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.115, now + 0.06);
    gain.gain.setValueAtTime(0.095, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    carrier.connect(filter);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    carrier.start(now);
    harmonic.start(now);
    carrier.stop(now + 0.5);
    harmonic.stop(now + 0.5);
  }

  public playAttentionMeow(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // Gentle rising Maine Coon trill ("mrrp?") asking to be petted
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(360, now);
    carrier.frequency.exponentialRampToValueAtTime(590, now + 0.18);
    carrier.frequency.exponentialRampToValueAtTime(670, now + 0.28);
    carrier.frequency.exponentialRampToValueAtTime(520, now + 0.36);

    // Subtle vocal trill vibrato characteristic of Maine Coons
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(26, now);
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    filter.type = 'bandpass';
    filter.Q.value = 1.9;
    filter.frequency.setValueAtTime(760, now);
    filter.frequency.exponentialRampToValueAtTime(1420, now + 0.26);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.05);
    gain.gain.setValueAtTime(0.075, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    carrier.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    lfo.start(now);
    carrier.start(now);
    lfo.stop(now + 0.4);
    carrier.stop(now + 0.4);
  }


  public playGigiChirp(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}

export const soundEngine = new GigiSoundEngine();
