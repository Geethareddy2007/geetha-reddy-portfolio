/**
 * Cat vocalization player backed by the 3 uploaded real cat meow recordings:
 *   1. wake    — played when the cat wakes from sleep (clicked awake or natural nap wake)
 *   2. ignored — played when the cat has been ignored for a long time and wants attention
 *   3. pet     — played when the visitor pets the cat (double-click or touch swipe)
 *
 * Strictly respects the room mute toggle, browser autoplay user-activation rules,
 * and prevents overlapping clips (explicit user interactions cleanly cut off prior audio).
 */

export type CatSoundKind = 'wake' | 'ignored' | 'pet';

export const CAT_SOUND_ASSETS: Record<CatSoundKind, string> = {
  wake: '/assets/aistudio/u_3bq3o61h8u-meow-643762_75046b80.mp3',
  ignored: '/assets/aistudio/freesound_community-cats-meow-81221_238f35bc.mp3',
  pet: '/assets/aistudio/dragon-studio-cute-cat-meow-472372_efddb3d0.mp3',
};

const FALLBACK_DURATION_MS: Record<CatSoundKind, number> = {
  wake: 4500,
  ignored: 9500,
  pet: 2600,
};

export const CAT_AMBIENT_MIN_SLEEP_SEC = 16;
export const CAT_AMBIENT_MAX_SLEEP_SEC = 36;
export const CAT_AMBIENT_MIN_AWAKE_SEC = 11;
export const CAT_AMBIENT_MAX_AWAKE_SEC = 23;

export function getCatSoundAssetUrl(kind: CatSoundKind): string {
  return CAT_SOUND_ASSETS[kind];
}

export function chooseAmbientCatSound(_phase: string, _roll: number): CatSoundKind {
  return 'ignored';
}

export function choosePetCatSound(_petCount: number, _roll: number): {
  primary: 'pet';
  followUpMeow: boolean;
} {
  return { primary: 'pet', followUpMeow: false };
}

export function computeNextAmbientSoundDelay(phase: string, roll: number): number {
  const r = Math.max(0, Math.min(0.9999, roll));
  const asleep = phase === 'sleeping' || phase === 'sleeping_stretch' || phase === 'settling';
  if (asleep) {
    return CAT_AMBIENT_MIN_SLEEP_SEC + r * (CAT_AMBIENT_MAX_SLEEP_SEC - CAT_AMBIENT_MIN_SLEEP_SEC);
  }
  return CAT_AMBIENT_MIN_AWAKE_SEC + r * (CAT_AMBIENT_MAX_AWAKE_SEC - CAT_AMBIENT_MIN_AWAKE_SEC);
}

export function canStartCatSound(opts: {
  muted: boolean;
  userActivated: boolean;
  nowMs: number;
  activeUntilMs: number;
  allowOverlap?: boolean;
}): boolean {
  if (opts.muted) return false;
  if (!opts.userActivated) return false;
  if (!opts.allowOverlap && opts.nowMs < opts.activeUntilMs) return false;
  return true;
}

class UploadedCatAudioEngine {
  private audioCache = new Map<CatSoundKind, HTMLAudioElement>();
  private currentAudio: HTMLAudioElement | null = null;
  private activeUntilMs = 0;
  private isMutedFn: () => boolean = () => false;

  public bindMuteCheck(fn: () => boolean): void {
    this.isMutedFn = fn;
  }

  private hasUserActivation(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    return !ua || ua.hasBeenActive;
  }

  private getAudioElement(kind: CatSoundKind): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;

    const existing = this.audioCache.get(kind);
    if (existing) return existing;

    const audio = new Audio(CAT_SOUND_ASSETS[kind]);
    audio.preload = 'auto';
    audio.addEventListener('ended', () => {
      if (this.currentAudio === audio) {
        this.currentAudio = null;
        this.activeUntilMs = 0;
      }
    });
    audio.addEventListener('error', () => {
      if (this.currentAudio === audio) {
        this.currentAudio = null;
        this.activeUntilMs = 0;
      }
    });
    this.audioCache.set(kind, audio);
    return audio;
  }

  public stopPending(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore media reset errors in restricted environments
      }
      this.currentAudio = null;
    }
    this.activeUntilMs = 0;
    this.stopPurrImmediate();
  }

  private purrCtx: AudioContext | null = null;
  private purrGain: GainNode | null = null;
  private purrOscA: OscillatorNode | null = null;
  private purrOscB: OscillatorNode | null = null;
  private purrLfo: OscillatorNode | null = null;
  private purrBreathLfo: OscillatorNode | null = null;
  private purrActive = false;

  private stopPurrImmediate(): void {
    this.purrActive = false;
    try {
      this.purrOscA?.stop();
      this.purrOscB?.stop();
      this.purrLfo?.stop();
      this.purrBreathLfo?.stop();
      this.purrOscA?.disconnect();
      this.purrOscB?.disconnect();
      this.purrLfo?.disconnect();
      this.purrBreathLfo?.disconnect();
      this.purrGain?.disconnect();
    } catch {
      // Ignore already stopped Web Audio nodes
    }
    this.purrOscA = null;
    this.purrOscB = null;
    this.purrLfo = null;
    this.purrBreathLfo = null;
    this.purrGain = null;
  }

  /**
   * Gentle, soothing low-frequency feline purr during enjoyable petting interactions.
   * Respects the room mute toggle and browser autoplay user-activation rules.
   */
  public setPurring(active: boolean): void {
    const allowed = active && !this.isMutedFn() && this.hasUserActivation();
    if (!allowed) {
      if (this.purrActive && this.purrGain && this.purrCtx) {
        const now = this.purrCtx.currentTime;
        this.purrActive = false;
        try {
          this.purrGain.gain.cancelScheduledValues(now);
          this.purrGain.gain.setTargetAtTime(0.0001, now, 0.14);
        } catch {
          this.stopPurrImmediate();
          return;
        }
        window.setTimeout(() => {
          if (!this.purrActive) this.stopPurrImmediate();
        }, 650);
      } else if (!active && this.purrOscA) {
        this.stopPurrImmediate();
      }
      return;
    }

    if (this.purrActive && this.purrGain && this.purrCtx) {
      if (this.purrCtx.state === 'suspended') {
        void this.purrCtx.resume().catch(() => {});
      }
      return;
    }

    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.purrCtx) {
      this.purrCtx = new AudioCtx();
    }
    if (this.purrCtx.state === 'suspended') {
      void this.purrCtx.resume().catch(() => {});
    }

    this.stopPurrImmediate();
    const ctx = this.purrCtx;
    const now = ctx.currentTime;

    // Warm 26 Hz + 52 Hz harmonic body vibration gently gated by a ~0.38 Hz breathing cycle
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(26.5, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(53, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(145, now);
    filter.Q.setValueAtTime(1.4, now);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.55, now);

    // Subtle 24 Hz trill roughness characteristic of real purring
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0.28, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(rumbleGain.gain);

    // Slow inhale/exhale breathing modulation (~2.6s per breath)
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.setValueAtTime(0.38, now);
    const breathDepth = ctx.createGain();
    breathDepth.gain.setValueAtTime(0.035, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.068, now + 0.38);

    breathLfo.connect(breathDepth);
    breathDepth.connect(masterGain.gain);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(rumbleGain);
    rumbleGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscA.start(now);
    oscB.start(now);
    lfo.start(now);
    breathLfo.start(now);

    this.purrOscA = oscA;
    this.purrOscB = oscB;
    this.purrLfo = lfo;
    this.purrBreathLfo = breathLfo;
    this.purrGain = masterGain;
    this.purrActive = true;
  }

  public play(kind: CatSoundKind, volumeScale = 1, allowInterrupt = false): boolean {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (
      !canStartCatSound({
        muted: this.isMutedFn(),
        userActivated: this.hasUserActivation(),
        nowMs,
        activeUntilMs: this.activeUntilMs,
        allowOverlap: allowInterrupt,
      })
    ) {
      return false;
    }

    const audio = this.getAudioElement(kind);
    if (!audio) return false;

    if (this.currentAudio && this.currentAudio !== audio) {
      this.stopPending();
    } else if (this.currentAudio === audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore reset failure
      }
    }

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek before metadata ready
    }
    audio.volume = Math.max(0, Math.min(1, 0.85 * volumeScale));

    this.currentAudio = audio;
    const durationMs =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration * 1000
        : FALLBACK_DURATION_MS[kind];
    this.activeUntilMs = nowMs + durationMs + 180;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          this.activeUntilMs = 0;
        }
      });
    }
    return true;
  }

  public playPetReaction(_petCount: number): boolean {
    return this.play('pet', 1.0, true);
  }

  public playWake(): boolean {
    return this.play('wake', 0.95, true);
  }

  public playIgnored(): boolean {
    return this.play('ignored', 0.88, false);
  }

  public playAmbient(_phase: string): CatSoundKind | null {
    // Only the 3 requested triggers play the uploaded MP3 recordings (wake, ignored, pet)
    return null;
  }
}

export const catAudioEngine = new UploadedCatAudioEngine();
