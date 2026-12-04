import { AcousticEnvironment, ObjectMaterial, SceneAudioCue } from './types';

export interface AudioVolumes {
  ambience: number;
  music: number;
  sfx: number;
}

export type MorningAudioVariation =
  | '001'
  | '002'
  | '003'
  | '004'
  | '005'
  | '006'
  | '007'
  | '008'
  | '009'
  | '010'
  | '014';

class CafeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private rainFilter: BiquadFilterNode | null = null;
  private rainLevelGain: GainNode | null = null;
  private windLevelGain: GainNode | null = null;
  private roomToneGain: GainNode | null = null;
  private cellarEchoGain: GainNode | null = null;

  private motifTimer: number | null = null;
  private cellarDropTimer: number | null = null;
  private vinylLoopTimer: number | null = null;
  private vinylLoopActive = false;
  private motifPhraseIndex = 0;

  private isMuted = false;
  private isStarted = false;
  private currentEnv: AcousticEnvironment = 'street';
  private morningVariation: MorningAudioVariation = '001';
  private volumes: AudioVolumes = {
    ambience: 0.75,
    music: 0.42,
    sfx: 0.85,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.75;
      this.masterGain.connect(this.ctx.destination);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.volumes.ambience;
      this.ambienceGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.volumes.music;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.volumes.sfx;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Original procedural Nigredo musical motif (provisional Web Audio synthesis).
   * Sparse felt-piano phrases in D Dorian / minor supported by a gentle low cello fifth,
   * separated by generous 7–13 second silences — never a continuous drone or lounge loop.
   */
  private scheduleNextNigredoMotif(): void {
    if (typeof window === 'undefined') return;
    if (this.motifTimer !== null) {
      window.clearTimeout(this.motifTimer);
    }
    const pauseMs = 7500 + Math.floor(Math.random() * 5500);
    this.motifTimer = window.setTimeout(() => {
      this.playNigredoMotifPhrase();
      this.scheduleNextNigredoMotif();
    }, pauseMs);
  }

  private playNigredoMotifPhrase(): void {
    if (this.isMuted || !this.ctx || !this.musicGain || this.volumes.music <= 0.01) return;
    if (this.currentEnv === 'street' || this.currentEnv === 'desert') return; // Outdoors in desert/rain: ambient wind/rain only, no indoor music

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.05;

    // Shared café D-minor / Dorian identity with subtle harmonic variations per morning
    const phraseBanks: Record<
      MorningAudioVariation,
      Array<Array<{ freq: number; offset: number; dur: number; amp: number }>>
    > = {
      '001': [
        [
          { freq: 293.66, offset: 0.0, dur: 2.8, amp: 0.042 }, // D4
          { freq: 349.23, offset: 1.35, dur: 2.4, amp: 0.032 }, // F4
          { freq: 329.63, offset: 2.75, dur: 3.6, amp: 0.036 }, // E4
        ],
        [
          { freq: 220.0, offset: 0.0, dur: 3.1, amp: 0.038 }, // A3
          { freq: 261.63, offset: 1.5, dur: 2.6, amp: 0.03 }, // C4
          { freq: 293.66, offset: 3.05, dur: 4.0, amp: 0.036 }, // D4
        ],
        [
          { freq: 329.63, offset: 0.0, dur: 2.5, amp: 0.032 }, // E4
          { freq: 293.66, offset: 1.4, dur: 2.9, amp: 0.036 }, // D4
          { freq: 220.0, offset: 3.0, dur: 4.4, amp: 0.034 }, // A3
        ],
      ],
      '002': [
        // Second morning: clearer silver upper register echoing the white lamp & reflections
        [
          { freq: 293.66, offset: 0.0, dur: 2.6, amp: 0.036 }, // D4
          { freq: 440.0, offset: 1.4, dur: 2.3, amp: 0.026 }, // A4
          { freq: 392.0, offset: 2.9, dur: 3.8, amp: 0.03 }, // G4
        ],
        [
          { freq: 329.63, offset: 0.0, dur: 2.7, amp: 0.032 }, // E4
          { freq: 392.0, offset: 1.55, dur: 2.5, amp: 0.028 }, // G4
          { freq: 349.23, offset: 3.1, dur: 3.9, amp: 0.032 }, // F4
        ],
      ],
      '003': [
        // Third morning: closer, lower register for shelves, slate and naming
        [
          { freq: 220.0, offset: 0.0, dur: 3.2, amp: 0.038 }, // A3
          { freq: 233.08, offset: 1.55, dur: 2.7, amp: 0.032 }, // Bb3
          { freq: 220.0, offset: 3.15, dur: 4.2, amp: 0.034 }, // A3
        ],
        [
          { freq: 196.0, offset: 0.0, dur: 3.0, amp: 0.034 }, // G3
          { freq: 220.0, offset: 1.5, dur: 2.8, amp: 0.034 }, // A3
          { freq: 293.66, offset: 3.1, dur: 4.3, amp: 0.032 }, // D4
        ],
      ],
      '004': [
        [
          { freq: 261.63, offset: 0.0, dur: 2.9, amp: 0.034 },
          { freq: 329.63, offset: 1.45, dur: 2.6, amp: 0.028 },
          { freq: 293.66, offset: 3.0, dur: 4.1, amp: 0.032 },
        ],
      ],
      '005': [
        [
          { freq: 293.66, offset: 0.0, dur: 2.7, amp: 0.032 },
          { freq: 349.23, offset: 1.5, dur: 2.5, amp: 0.026 },
          { freq: 261.63, offset: 3.05, dur: 3.9, amp: 0.03 },
        ],
      ],
      '006': [
        // 006: restrained upper stillness; pauses naturally while vinyl scratch or silence dominates
        [
          { freq: 220.0, offset: 0.0, dur: 3.4, amp: 0.028 },
          { freq: 293.66, offset: 1.7, dur: 3.8, amp: 0.026 },
        ],
      ],
      '007': [
        // 007: deeper low threshold cadence
        [
          { freq: 196.0, offset: 0.0, dur: 3.4, amp: 0.032 },
          { freq: 220.0, offset: 1.75, dur: 3.6, amp: 0.03 },
        ],
      ],
      '008': [
        // 008: warm, unadorned intimate cadence
        [
          { freq: 293.66, offset: 0.0, dur: 3.2, amp: 0.036 },
          { freq: 261.63, offset: 1.65, dur: 3.4, amp: 0.032 },
          { freq: 220.0, offset: 3.3, dur: 4.4, amp: 0.034 },
        ],
      ],
      '009': [
        // 009: spacious, quiet intervals honoring the empty adult chair
        [
          { freq: 220.0, offset: 0.0, dur: 4.0, amp: 0.026 },
          { freq: 293.66, offset: 2.2, dur: 4.6, amp: 0.024 },
        ],
      ],
      '010': [
        // 010: very soft distant low fifth so listening to the door voice remains primary
        [
          { freq: 174.61, offset: 0.0, dur: 3.6, amp: 0.022 },
          { freq: 220.0, offset: 2.0, dur: 4.2, amp: 0.02 },
        ],
      ],
      '014': [
        // Cup 014: grounded, warm, unhurried cadence around the ceramic mark
        [
          { freq: 293.66, offset: 0.0, dur: 3.0, amp: 0.038 }, // D4
          { freq: 329.63, offset: 1.45, dur: 2.7, amp: 0.032 }, // E4
          { freq: 293.66, offset: 3.0, dur: 4.4, amp: 0.036 }, // D4
        ],
        [
          { freq: 261.63, offset: 0.0, dur: 2.9, amp: 0.032 }, // C4
          { freq: 220.0, offset: 1.55, dur: 3.6, amp: 0.036 }, // A3
        ],
      ],
    };

    const phrases = phraseBanks[this.morningVariation] ?? phraseBanks['001'];
    const phrase = phrases[this.motifPhraseIndex % phrases.length];
    this.motifPhraseIndex += 1;

    // Soft bowed low cello root beneath the phrase (decays cleanly into silence)
    const celloOsc = ctx.createOscillator();
    const celloFilter = ctx.createBiquadFilter();
    const celloGain = ctx.createGain();
    celloOsc.type = 'sawtooth';
    celloOsc.frequency.value =
      this.currentEnv === 'cellar'
        ? 73.42
        : this.morningVariation === '003'
          ? 110.0 // A2 — slightly deeper timber on the third morning
          : 146.83; // D3 table
    celloFilter.type = 'lowpass';
    celloFilter.frequency.value = this.morningVariation === '002' ? 245 : 200;
    celloGain.gain.setValueAtTime(0.0005, now);
    celloGain.gain.exponentialRampToValueAtTime(0.023, now + 1.4);
    celloGain.gain.exponentialRampToValueAtTime(0.0005, now + 6.4);
    celloOsc.connect(celloFilter);
    celloFilter.connect(celloGain);
    celloGain.connect(this.musicGain);
    celloOsc.start(now);
    celloOsc.stop(now + 6.6);

    const startCutoff =
      this.morningVariation === '002' ? 1120 : this.morningVariation === '003' ? 760 : 920;

    // Muted felt-piano notes (warm triangle + sine fundamental through gentle lowpass)
    for (const note of phrase) {
      const start = now + note.offset;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.value = note.freq;
      harmonic.type = 'sine';
      harmonic.frequency.value = note.freq * 2;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(startCutoff, start);
      filter.frequency.exponentialRampToValueAtTime(320, start + note.dur);

      const harmGain = ctx.createGain();
      harmGain.gain.value = this.morningVariation === '002' ? 0.2 : 0.15;

      gain.gain.setValueAtTime(0.0004, start);
      gain.gain.exponentialRampToValueAtTime(note.amp, start + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + note.dur);

      osc.connect(filter);
      harmonic.connect(harmGain);
      harmGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + note.dur + 0.1);
      harmonic.stop(start + note.dur + 0.1);
    }
  }

  private scheduleNextCellarDrop(): void {
    if (typeof window === 'undefined') return;
    if (this.cellarDropTimer !== null) {
      window.clearTimeout(this.cellarDropTimer);
    }
    const waitMs = 3600 + Math.floor(Math.random() * 4800);
    this.cellarDropTimer = window.setTimeout(() => {
      if (!this.isMuted && this.ctx && this.cellarEchoGain && this.currentEnv === 'cellar') {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const base = 760 + Math.random() * 340;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.075);
        g.gain.setValueAtTime(0.0005, now);
        g.gain.exponentialRampToValueAtTime(0.036, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 0.32);
        osc.connect(g);
        g.connect(this.cellarEchoGain);
        osc.start(now);
        osc.stop(now + 0.36);
      }
      this.scheduleNextCellarDrop();
    }, waitMs);
  }

  public startAmbience(initialEnv: AcousticEnvironment = this.currentEnv): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain || !this.musicGain) return;
    if (this.isStarted) {
      this.setAcousticEnvironment(initialEnv);
      return;
    }
    this.isStarted = true;
    this.currentEnv = initialEnv;

    // 1. Continuous Rain Noise Layer (shaped dynamically by acoustic zone filter)
    const rainBufSize = ctx.sampleRate * 4;
    const rainBuf = ctx.createBuffer(1, rainBufSize, ctx.sampleRate);
    const rainData = rainBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < rainBufSize; i++) {
      const white = Math.random() * 2 - 1;
      rainData[i] = (lastOut + 0.032 * white) / 1.032;
      lastOut = rainData[i];
      rainData[i] *= 2.6;
    }
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = rainBuf;
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value =
      initialEnv === 'desert'
        ? 160
        : initialEnv === 'street'
          ? 1450
          : initialEnv === 'interior'
            ? 420
            : initialEnv === 'cellar'
              ? 180
              : 290;
    rainFilter.Q.value = 0.7;
    this.rainFilter = rainFilter;

    const rainLevel = ctx.createGain();
    rainLevel.gain.value =
      initialEnv === 'desert'
        ? 0.002
        : initialEnv === 'street'
          ? 0.145
          : initialEnv === 'interior'
            ? 0.068
            : initialEnv === 'cellar'
              ? 0.018
              : 0.048;
    this.rainLevelGain = rainLevel;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainLevel);
    rainLevel.connect(this.ambienceGain);
    rainSource.start();

    // 2. Cold Morning Street Wind Layer (fades out indoors)
    const windBuf = ctx.createBuffer(1, rainBufSize, ctx.sampleRate);
    const windData = windBuf.getChannelData(0);
    for (let i = 0; i < rainBufSize; i++) {
      const slowWave = 0.65 + 0.35 * Math.sin((i / rainBufSize) * Math.PI * 2);
      windData[i] = (Math.random() * 2 - 1) * slowWave;
    }
    const windSource = ctx.createBufferSource();
    windSource.buffer = windBuf;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 2.1;

    const windLevel = ctx.createGain();
    windLevel.gain.value =
      initialEnv === 'desert' ? 0.125 : initialEnv === 'street' ? 0.05 : 0.004;
    this.windLevelGain = windLevel;

    windSource.connect(windFilter);
    windFilter.connect(windLevel);
    windLevel.connect(this.ambienceGain);
    windSource.start();

    // 3. Sheltered Wooden Room Tone (very faint warmth inside café; deeper mineral hollow in cellar)
    const roomOsc = ctx.createOscillator();
    roomOsc.type = 'sine';
    roomOsc.frequency.value = 73.42;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 130;
    const roomGain = ctx.createGain();
    roomGain.gain.value = initialEnv === 'street' ? 0.001 : 0.012;
    this.roomToneGain = roomGain;

    roomOsc.connect(roomFilter);
    roomFilter.connect(roomGain);
    roomGain.connect(this.ambienceGain);
    roomOsc.start();

    // 4. Cellar Distant Drop Bus (only audible in 'cellar' acoustic zone)
    const cellarGain = ctx.createGain();
    cellarGain.gain.value = initialEnv === 'cellar' ? 0.85 : 0.0;
    cellarGain.connect(this.ambienceGain);
    this.cellarEchoGain = cellarGain;

    // 5. Start spaced Nigredo motif scheduler (genuine silence between phrases — no constant drone!)
    this.scheduleNextNigredoMotif();
    this.scheduleNextCellarDrop();
  }

  public setAcousticEnvironment(env: AcousticEnvironment): void {
    this.currentEnv = env;
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.65;

    if (this.rainFilter && this.rainLevelGain && this.windLevelGain && this.roomToneGain) {
      if (env === 'desert') {
        this.rainFilter.frequency.setTargetAtTime(160, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.002, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.125, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.004, now, tau);
      } else if (env === 'street') {
        this.rainFilter.frequency.setTargetAtTime(1450, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.145, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.052, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.001, now, tau);
      } else if (env === 'interior') {
        this.rainFilter.frequency.setTargetAtTime(420, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.068, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.004, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.012, now, tau);
      } else if (env === 'cellar') {
        this.rainFilter.frequency.setTargetAtTime(175, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.018, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.001, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.02, now, tau);
      } else {
        // 'table' — intimate close acoustic space
        this.rainFilter.frequency.setTargetAtTime(290, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.048, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.002, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.014, now, tau);
      }
    }

    if (this.cellarEchoGain) {
      this.cellarEchoGain.gain.setTargetAtTime(env === 'cellar' ? 0.85 : 0.0, now, tau);
    }
  }

  /** Smoothly crossfades dry desert wind (0) into morning street rain (1) across the Prologue */
  public setPrologueRainBlend(blend: number): void {
    const t = Math.max(0, Math.min(1, blend));
    this.currentEnv = t >= 0.75 ? 'street' : 'desert';
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.85;
    if (this.rainFilter && this.rainLevelGain && this.windLevelGain && this.roomToneGain) {
      this.rainFilter.frequency.setTargetAtTime(160 + t * 1290, now, tau);
      this.rainLevelGain.gain.setTargetAtTime(0.002 + t * 0.143, now, tau);
      this.windLevelGain.gain.setTargetAtTime(0.125 - t * 0.073, now, tau);
      this.roomToneGain.gain.setTargetAtTime(0.004 - t * 0.003, now, tau);
    }
  }

  /** Voluntary departure cue: soft wooden latch + transition from warm café acoustics back out into street rain */
  public playDepartureSequence(): void {
    this.setAcousticEnvironment('street');
    if (this.isMuted) return;
    this.playWoodCreak();
  }

  public getAcousticEnvironment(): AcousticEnvironment {
    return this.currentEnv;
  }

  public setMorningVariation(variation: MorningAudioVariation): void {
    this.morningVariation = variation;
  }

  public getMorningVariation(): MorningAudioVariation {
    return this.morningVariation;
  }

  public setVolumes(next: Partial<AudioVolumes>): void {
    this.volumes = {
      ambience: Math.max(0, Math.min(1, next.ambience ?? this.volumes.ambience)),
      music: Math.max(0, Math.min(1, next.music ?? this.volumes.music)),
      sfx: Math.max(0, Math.min(1, next.sfx ?? this.volumes.sfx)),
    };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(this.volumes.ambience, now, 0.08);
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.08);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.08);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.08);
    }
  }

  private getSfxTarget(): GainNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    return this.sfxGain;
  }

  /** Warm copper kettle simmer + fresh pour when Bode brews a new kettle */
  public playKettleBrew(): void {
    if (this.isMuted) return;
    this.playMaterialTouch('copper');
    window.setTimeout(() => {
      if (!this.isMuted) this.playPour();
    }, 240);
  }

  public playThresholdEntry(): void {
    this.startAmbience('interior');
    this.setAcousticEnvironment('interior');
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    // Low wooden door push + soft old brass bell
    this.playWoodCreak();
    [523.25, 783.99].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.14 + idx * 0.11);
      gain.gain.setValueAtTime(0.0008, now + 0.14 + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.17 + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.55 + idx * 0.11);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + 0.14 + idx * 0.11);
      osc.stop(now + 1.6 + idx * 0.11);
    });
  }

  public playDoorBell(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.065, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.09 + 1.3);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.35);
    });
  }

  public playCupSlide(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    // Ceramic base sliding gently across dark oak
    const len = Math.floor(this.ctx.sampleRate * 0.24);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(380, now + 0.22);
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.055, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);

    // Subtle ceramic settle clink at end
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(390, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(330, now + 0.28);
    og.gain.setValueAtTime(0.001, now + 0.18);
    og.gain.exponentialRampToValueAtTime(0.04, now + 0.195);
    og.gain.exponentialRampToValueAtTime(0.0008, now + 0.31);
    osc.connect(og);
    og.connect(target);
    osc.start(now + 0.18);
    osc.stop(now + 0.32);
  }

  public playSip(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    // Gentle liquid warm sip + soft saucer return
    const len = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.linearRampToValueAtTime(980, now + 0.24);
    filter.Q.value = 3.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);

    // Ceramic cup resting back onto saucer
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now + 0.34);
    osc.frequency.exponentialRampToValueAtTime(415, now + 0.44);
    og.gain.setValueAtTime(0.001, now + 0.34);
    og.gain.exponentialRampToValueAtTime(0.042, now + 0.355);
    og.gain.exponentialRampToValueAtTime(0.0006, now + 0.48);
    osc.connect(og);
    og.connect(target);
    osc.start(now + 0.34);
    osc.stop(now + 0.5);
  }

  /** Understated atmospheric swell for the steam staircase or cellar door — NOT a gamey chime */
  public playSteamPresence(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const len = Math.floor(this.ctx.sampleRate * 1.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.linearRampToValueAtTime(580, now + 1.3);
    filter.Q.value = 4.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.032, now);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);

    // Subtle deep resonant harmonic breath
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(146.83, now); // D3
    og.gain.setValueAtTime(0.0005, now);
    og.gain.exponentialRampToValueAtTime(0.028, now + 0.55);
    og.gain.exponentialRampToValueAtTime(0.0005, now + 2.1);
    osc.connect(og);
    og.connect(target);
    osc.start(now);
    osc.stop(now + 2.2);
  }

  public playMaterialTouch(material: ObjectMaterial): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    if (material === 'cloth' || material === 'paper') {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = material === 'paper' ? 1400 : 500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(material === 'paper' ? 0.048 : 0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      src.start(now);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreqs: Record<ObjectMaterial, number> = {
      ceramic: 420,
      copper: 245,
      wax: 180,
      brass_glass: 610,
      silver: 980,
      botanical: 210,
      cloth: 160,
      paper: 300,
    };
    osc.type = material === 'silver' || material === 'brass_glass' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreqs[material] * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreqs[material] * 0.86 * pitchJitter, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.2);

    // Subtle overtone shimmer for silver or apothecary glass
    if (material === 'silver' || material === 'brass_glass') {
      const over = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(baseFreqs[material] * 2.12 * pitchJitter, now);
      og.gain.setValueAtTime(0.0006, now);
      og.gain.exponentialRampToValueAtTime(0.022, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0004, now + 0.28);
      over.connect(og);
      og.connect(target);
      over.start(now);
      over.stop(now + 0.3);
    }
  }

  /** Soft vintage lamp switch / soft cloth filter settle cue */
  public playLampSwitch(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.032);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.045);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Soft hollow cork release followed by faint apothecary glass resonance */
  public playCorkPop(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.125);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.13);

    window.setTimeout(() => {
      if (!this.isMuted) this.playMaterialTouch('brass_glass');
    }, 65);
  }

  /** Subtle brief filament flicker when the harsh white lamp in 002 yields */
  public playLampFlicker(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    [0, 0.11].forEach((offset, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 180 : 120, now + offset);
      osc.frequency.exponentialRampToValueAtTime(75, now + offset + 0.07);
      gain.gain.setValueAtTime(0.0008, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.028, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  public playPour(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.65);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.linearRampToValueAtTime(1480, now + 0.6);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.078, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  public playPorcelainCrack(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    [1920, 1410].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + i * 0.045 + 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.045 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + i * 0.045 + 0.09);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.11);
    });
  }

  public playWoodCreak(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.linearRampToValueAtTime(92, now + 0.24);
    osc.frequency.linearRampToValueAtTime(112, now + 0.42);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playChalkSwipe(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2150;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  public playVinylScratchTick(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Gentle repeating vinyl record scratch loop for Xícara 006 — stops cleanly when the porcelain cracks */
  public setVinylScratchLoop(active: boolean): void {
    if (active === this.vinylLoopActive) return;
    this.vinylLoopActive = active;
    if (typeof window === 'undefined') return;
    if (this.vinylLoopTimer !== null) {
      window.clearInterval(this.vinylLoopTimer);
      this.vinylLoopTimer = null;
    }
    if (active) {
      this.playVinylScratchTick();
      this.vinylLoopTimer = window.setInterval(() => {
        if (!this.isMuted && this.vinylLoopActive) {
          this.playVinylScratchTick();
        }
      }, 1750);
    }
  }

  public isVinylScratchLoopActive(): boolean {
    return this.vinylLoopActive;
  }

  /** Subtle whetstone blade glide for Bode sharpening the small knife in Xícara 007 */
  public playKnifeSharpen(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const len = Math.floor(this.ctx.sampleRate * 0.36);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1680, now);
    filter.frequency.linearRampToValueAtTime(2420, now + 0.34);
    filter.Q.value = 6.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.036, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Heavy iron cellar latch movement (Xícara 007) */
  public playDoorLatch(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    [165, 290].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + idx * 0.08 + 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.08 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.08 + 0.14);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.16);
    });
  }

  /** Dry subtle wood scratch behind the low door in Xícara 010 (non-startling) */
  public playDoorScratch(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const len = Math.floor(this.ctx.sampleRate * 0.42);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.sin(t * 28));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.042, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Ancient, weary, muted breath-murmur behind the door in Xícara 010 (never an aggressive jump scare) */
  public playWearyVoiceMurmur(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    // Low damped formant breath
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.72);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.Q.value = 4.4;
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.exponentialRampToValueAtTime(0.036, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.88);
  }

  /** Single quiet, heavy wooden knock behind the low door in Xícara 010 */
  public playDoorKnock(): void {
    if (this.isMuted) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.22);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playManifestationChime(): void {
    // Soft low atmospheric chord instead of a bright gamey notification chime
    this.playSteamPresence();
  }

  public playSceneCue(cue?: SceneAudioCue): void {
    if (!cue) return;
    switch (cue) {
      case 'bell':
        this.playDoorBell();
        return;
      case 'pour':
        this.playPour();
        return;
      case 'manifestation':
        this.playSteamPresence();
        return;
      case 'crack':
        this.playPorcelainCrack();
        return;
      case 'wood_creak':
        this.playWoodCreak();
        return;
      case 'chalk':
        this.playChalkSwipe();
        return;
      case 'vinyl':
        this.playVinylScratchTick();
        return;
      case 'knife_sharpen':
        this.playKnifeSharpen();
        return;
      case 'door_latch':
        this.playDoorLatch();
        return;
      case 'door_scratch':
        this.playDoorScratch();
        return;
      case 'weary_voice':
        this.playWearyVoiceMurmur();
        return;
      case 'door_knock':
        this.playDoorKnock();
        return;
      case 'ceramic':
      case 'copper':
      case 'wax':
      case 'brass_glass':
      case 'cloth':
      case 'silver':
      case 'paper':
      case 'botanical':
        this.playMaterialTouch(cue);
        return;
    }
  }
}

export const cafeAudio = new CafeAudioEngine();
