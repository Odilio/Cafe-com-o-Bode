import {
  computeOrganicBlipParameters,
  shouldEmitTextSoundBlip,
  TextVoiceProfile,
} from './textSound';
import {
  AcousticEnvironment,
  MusicalMood,
  ObjectMaterial,
  SceneAudioCue,
} from './types';

export interface AudioVolumes {
  ambience: number;
  music: number;
  sfx: number;
  voice: number;
  textSfx: number;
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

export type DoorVoiceLine010 = 'nao' | 'chega' | 'eu_avisei';

export interface ProvisionalAudioAssetEntry {
  key: string;
  context: string;
  status: 'procedural_provisional' | 'awaiting_studio_recording';
  currentImplementation: string;
}

/**
 * Explicit registry of provisional procedural audio assets awaiting optional studio recordings
 * (kept transparent alongside PROVISIONAL_ART_ASSETS).
 */
export const PROVISIONAL_AUDIO_ASSETS: readonly ProvisionalAudioAssetEntry[] = [
  {
    key: 'nigredo_main_theme',
    context: 'Tema gótico principal da Cafeteria do Limiar (órgão distante, violoncelo, piano com feltro, celesta)',
    status: 'procedural_provisional',
    currentImplementation: 'Síntese Web Audio contextual com sete estados musicais e silêncios generosos',
  },
  {
    key: 'voice_010_nao',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Não.”',
    status: 'awaiting_studio_recording',
    currentImplementation: 'Formantes graves abafados + camada vocal pt-BR filtrada sincronizada ao volume de Voz',
  },
  {
    key: 'voice_010_chega',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Chega.”',
    status: 'awaiting_studio_recording',
    currentImplementation: 'Formantes graves abafados + camada vocal pt-BR filtrada sincronizada ao volume de Voz',
  },
  {
    key: 'voice_010_eu_avisei',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Eu avisei.”',
    status: 'awaiting_studio_recording',
    currentImplementation: 'Formantes graves abafados + camada vocal pt-BR filtrada sincronizada ao volume de Voz',
  },
];

const DOOR_VOICE_010_TEXT: Record<DoorVoiceLine010, string> = {
  nao: 'Não.',
  chega: 'Chega.',
  eu_avisei: 'Eu avisei.',
};

class CafeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private textSfxGain: GainNode | null = null;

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
  private isPaused = false;
  private isTextSfxMuted = false;
  private isStarted = false;
  private currentEnv: AcousticEnvironment = 'street';
  private morningVariation: MorningAudioVariation = '001';
  private musicalMood: MusicalMood = 'convivencia';
  private ruptureMusicLayer: 0 | 1 | 2 = 0;
  private lastTextBlipMs = 0;

  private volumes: AudioVolumes = {
    ambience: 0.75,
    music: 0.42,
    sfx: 0.85,
    voice: 0.78,
    textSfx: 0.52,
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
      this.masterGain.gain.value = this.isMuted || this.isPaused ? 0 : 0.78;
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

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.volumes.voice;
      this.voiceGain.connect(this.masterGain);

      this.textSfxGain = this.ctx.createGain();
      this.textSfxGain.gain.value = this.isTextSfxMuted ? 0 : this.volumes.textSfx;
      this.textSfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended' && !this.isPaused) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private isAudioOutputBlocked(): boolean {
    return this.isMuted || this.isPaused;
  }

  /**
   * Architectural hook for future rupture score transformations (Nigredo campaign scope).
   */
  public setRuptureMusicLayer(level: 0 | 1 | 2): void {
    this.ruptureMusicLayer = level;
  }

  public setMusicalMood(mood: MusicalMood): void {
    this.musicalMood = mood;
  }

  public getMusicalMood(): MusicalMood {
    return this.musicalMood;
  }

  /**
   * Clean pause/resume synchronization: silences master bus, suspends scheduled loops,
   * cancels active spoken voice utterances, and prevents audio firing while paused (§16).
   */
  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors on restricted platforms
      }
    }
    if (this.masterGain && this.ctx) {
      const target = this.isMuted || this.isPaused ? 0 : 0.78;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
    if (this.ctx) {
      if (paused && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!paused && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  public getIsPaused(): boolean {
    return this.isPaused;
  }

  public setTextSfxMuted(muted: boolean): void {
    this.isTextSfxMuted = muted;
    if (this.textSfxGain && this.ctx) {
      this.textSfxGain.gain.setTargetAtTime(
        muted ? 0 : this.volumes.textSfx,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public getTextSfxMuted(): boolean {
    return this.isTextSfxMuted;
  }

  public getVolumes(): AudioVolumes {
    return { ...this.volumes };
  }

  /**
   * Original procedural Nigredo Gothic musical motif.
   * Combines a recognizable D-minor / Dorian café theme across distant reed organ,
   * bowed cello/low strings, muted felt piano, and delicate celesta bell overtones,
   * shaped by contextual musical moods with generous silences between phrases.
   */
  private scheduleNextNigredoMotif(): void {
    if (typeof window === 'undefined') return;
    if (this.motifTimer !== null) {
      window.clearTimeout(this.motifTimer);
    }
    const baseGapMs =
      this.musicalMood === 'permanencia'
        ? 10500
        : this.musicalMood === 'aproximacao_porao' || this.musicalMood === 'manifestacao'
          ? 9200
          : this.morningVariation === '009' || this.morningVariation === '010'
            ? 10200
            : 7600;
    const pauseMs = baseGapMs + Math.floor(Math.random() * 4800);
    this.motifTimer = window.setTimeout(() => {
      this.playNigredoMotifPhrase();
      this.scheduleNextNigredoMotif();
    }, pauseMs);
  }

  private playNigredoMotifPhrase(): void {
    if (this.isAudioOutputBlocked() || !this.ctx || !this.musicGain || this.volumes.music <= 0.01) {
      return;
    }
    if (this.currentEnv === 'street' || this.currentEnv === 'desert') return;
    // In 006 while the vinyl record scratches actively, keep the music hushed so the needle dominates
    if (this.morningVariation === '006' && this.vinylLoopActive) return;

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.05;

    // Recognizable main Nigredo café theme (D4 - F4 - E4 - C4 - A3 - D4) + morning/mood variations
    const phraseBanks: Record<
      MorningAudioVariation,
      Array<Array<{ freq: number; offset: number; dur: number; amp: number; bell?: boolean }>>
    > = {
      '001': [
        [
          { freq: 293.66, offset: 0.0, dur: 3.0, amp: 0.038 }, // D4
          { freq: 349.23, offset: 1.35, dur: 2.5, amp: 0.031 }, // F4
          { freq: 329.63, offset: 2.75, dur: 3.4, amp: 0.034 }, // E4
          { freq: 261.63, offset: 4.35, dur: 3.6, amp: 0.028, bell: true }, // C4
        ],
        [
          { freq: 220.0, offset: 0.0, dur: 3.2, amp: 0.036 }, // A3
          { freq: 261.63, offset: 1.5, dur: 2.6, amp: 0.029 }, // C4
          { freq: 293.66, offset: 3.05, dur: 4.2, amp: 0.035, bell: true }, // D4
        ],
      ],
      '002': [
        [
          { freq: 293.66, offset: 0.0, dur: 2.7, amp: 0.033 }, // D4
          { freq: 440.0, offset: 1.4, dur: 2.4, amp: 0.024, bell: true }, // A4
          { freq: 392.0, offset: 2.9, dur: 3.9, amp: 0.028 }, // G4
        ],
        [
          { freq: 329.63, offset: 0.0, dur: 2.8, amp: 0.03 }, // E4
          { freq: 349.23, offset: 1.55, dur: 2.6, amp: 0.027 }, // F4
          { freq: 293.66, offset: 3.1, dur: 4.1, amp: 0.031, bell: true }, // D4
        ],
      ],
      '003': [
        [
          { freq: 220.0, offset: 0.0, dur: 3.3, amp: 0.036 }, // A3
          { freq: 233.08, offset: 1.55, dur: 2.8, amp: 0.03 }, // Bb3
          { freq: 220.0, offset: 3.15, dur: 4.4, amp: 0.032 }, // A3
        ],
        [
          { freq: 196.0, offset: 0.0, dur: 3.1, amp: 0.032 }, // G3
          { freq: 220.0, offset: 1.5, dur: 2.9, amp: 0.032 }, // A3
          { freq: 293.66, offset: 3.1, dur: 4.4, amp: 0.03, bell: true }, // D4
        ],
      ],
      '004': [
        [
          { freq: 261.63, offset: 0.0, dur: 3.0, amp: 0.032 },
          { freq: 329.63, offset: 1.45, dur: 2.7, amp: 0.027, bell: true },
          { freq: 293.66, offset: 3.0, dur: 4.2, amp: 0.031 },
        ],
      ],
      '005': [
        [
          { freq: 293.66, offset: 0.0, dur: 2.8, amp: 0.03 },
          { freq: 349.23, offset: 1.5, dur: 2.6, amp: 0.025 },
          { freq: 261.63, offset: 3.05, dur: 4.0, amp: 0.028 },
        ],
      ],
      '006': [
        [
          { freq: 220.0, offset: 0.0, dur: 3.6, amp: 0.026 },
          { freq: 293.66, offset: 1.75, dur: 4.0, amp: 0.024, bell: true },
        ],
      ],
      '007': [
        [
          { freq: 196.0, offset: 0.0, dur: 3.5, amp: 0.03 },
          { freq: 233.08, offset: 1.75, dur: 3.2, amp: 0.026 },
          { freq: 220.0, offset: 3.5, dur: 4.3, amp: 0.028 },
        ],
      ],
      '008': [
        [
          { freq: 293.66, offset: 0.0, dur: 3.3, amp: 0.033 },
          { freq: 261.63, offset: 1.65, dur: 3.4, amp: 0.029 },
          { freq: 220.0, offset: 3.3, dur: 4.5, amp: 0.031 },
        ],
      ],
      '009': [
        // Spacious, hushed intervals honoring the empty adult chair
        [
          { freq: 220.0, offset: 0.0, dur: 4.2, amp: 0.022 },
          { freq: 293.66, offset: 2.3, dur: 4.8, amp: 0.02, bell: true },
        ],
      ],
      '010': [
        // Very quiet low register so the door and voice behind it remain primary
        [
          { freq: 174.61, offset: 0.0, dur: 3.8, amp: 0.018 },
          { freq: 220.0, offset: 2.1, dur: 4.4, amp: 0.017 },
        ],
      ],
      '014': [
        [
          { freq: 293.66, offset: 0.0, dur: 3.0, amp: 0.034 },
          { freq: 329.63, offset: 1.45, dur: 2.7, amp: 0.029 },
          { freq: 293.66, offset: 3.0, dur: 4.4, amp: 0.032, bell: true },
        ],
      ],
    };

    const phrases = phraseBanks[this.morningVariation] ?? phraseBanks['001'];
    const phrase = phrases[this.motifPhraseIndex % phrases.length];
    this.motifPhraseIndex += 1;

    const moodAttenuation =
      this.musicalMood === 'permanencia' || this.musicalMood === 'despedida'
        ? 0.78
        : this.musicalMood === 'manifestacao' || this.musicalMood === 'aproximacao_porao'
          ? 0.92
          : 1.0;

    // 1. Bowed Low Cello / Strings Fifth (warm gothic foundation decaying cleanly into silence)
    const celloRootHz =
      this.currentEnv === 'cellar' || this.musicalMood === 'aproximacao_porao'
        ? 73.42 // D2
        : this.morningVariation === '003' || this.morningVariation === '007'
          ? 110.0 // A2
          : 146.83; // D3

    const celloOsc = ctx.createOscillator();
    const celloFifthOsc = ctx.createOscillator();
    const celloFilter = ctx.createBiquadFilter();
    const celloGain = ctx.createGain();
    celloOsc.type = 'sawtooth';
    celloOsc.frequency.value = celloRootHz;
    celloFifthOsc.type = 'triangle';
    // Slight gothic tritone inflection only on rupture layers >= 2; pure fifth otherwise
    celloFifthOsc.frequency.value =
      this.ruptureMusicLayer >= 2 ? celloRootHz * 1.414 : celloRootHz * 1.498;

    celloFilter.type = 'lowpass';
    celloFilter.frequency.value =
      this.musicalMood === 'aproximacao_porao'
        ? 170
        : this.morningVariation === '002'
          ? 240
          : 205;

    const celloPeak = 0.021 * moodAttenuation;
    celloGain.gain.setValueAtTime(0.0004, now);
    celloGain.gain.exponentialRampToValueAtTime(celloPeak, now + 1.5);
    celloGain.gain.exponentialRampToValueAtTime(0.0004, now + 6.8);

    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.36;

    celloOsc.connect(celloFilter);
    celloFifthOsc.connect(fifthGain);
    fifthGain.connect(celloFilter);
    celloFilter.connect(celloGain);
    celloGain.connect(this.musicGain);
    celloOsc.start(now);
    celloFifthOsc.start(now);
    celloOsc.stop(now + 7.0);
    celloFifthOsc.stop(now + 7.0);

    // 2. Distant Chamber Organ Swell (subtle sacred-melancholic breath on arrival, manifestation, cellar, or every 2nd phrase)
    if (
      this.musicalMood === 'chegada' ||
      this.musicalMood === 'manifestacao' ||
      this.musicalMood === 'aproximacao_porao' ||
      this.motifPhraseIndex % 2 === 0
    ) {
      const organRoot = celloRootHz * 2;
      [1, 1.5, 2].forEach((mult, idx) => {
        const orgOsc = ctx.createOscillator();
        const orgFilter = ctx.createBiquadFilter();
        const orgGain = ctx.createGain();
        orgOsc.type = 'sine';
        orgOsc.frequency.value = organRoot * mult;
        orgFilter.type = 'lowpass';
        orgFilter.frequency.value = 540;
        const peak = (idx === 0 ? 0.011 : 0.0055) * moodAttenuation;
        orgGain.gain.setValueAtTime(0.0003, now + 0.3);
        orgGain.gain.exponentialRampToValueAtTime(peak, now + 2.2);
        orgGain.gain.exponentialRampToValueAtTime(0.0003, now + 6.6);
        orgOsc.connect(orgFilter);
        orgFilter.connect(orgGain);
        orgGain.connect(this.musicGain!);
        orgOsc.start(now + 0.3);
        orgOsc.stop(now + 6.8);
      });
    }

    const startCutoff =
      this.morningVariation === '002'
        ? 1080
        : this.musicalMood === 'aproximacao_porao'
          ? 640
          : 880;

    // 3. Soft Felt Piano + Occasional Delicate Celesta / Small Bell Resonance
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
      filter.frequency.exponentialRampToValueAtTime(310, start + note.dur);

      const harmGain = ctx.createGain();
      harmGain.gain.value = this.morningVariation === '002' ? 0.19 : 0.14;

      gain.gain.setValueAtTime(0.0004, start);
      gain.gain.exponentialRampToValueAtTime(note.amp * moodAttenuation, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + note.dur);

      osc.connect(filter);
      harmonic.connect(harmGain);
      harmGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + note.dur + 0.12);
      harmonic.stop(start + note.dur + 0.12);

      // Subtle celesta / muted bell shimmer on selected thematic notes
      if (note.bell && this.musicalMood !== 'aproximacao_porao') {
        const bellOsc = ctx.createOscillator();
        const bellGain = ctx.createGain();
        bellOsc.type = 'sine';
        bellOsc.frequency.value = note.freq * 2;
        bellGain.gain.setValueAtTime(0.0003, start + 0.02);
        bellGain.gain.exponentialRampToValueAtTime(0.0095 * moodAttenuation, start + 0.055);
        bellGain.gain.exponentialRampToValueAtTime(0.0003, start + 1.85);
        bellOsc.connect(bellGain);
        bellGain.connect(this.musicGain);
        bellOsc.start(start + 0.02);
        bellOsc.stop(start + 1.9);
      }
    }
  }

  private scheduleNextCellarDrop(): void {
    if (typeof window === 'undefined') return;
    if (this.cellarDropTimer !== null) {
      window.clearTimeout(this.cellarDropTimer);
    }
    const waitMs = 3600 + Math.floor(Math.random() * 4800);
    this.cellarDropTimer = window.setTimeout(() => {
      if (
        !this.isAudioOutputBlocked() &&
        this.ctx &&
        this.cellarEchoGain &&
        this.currentEnv === 'cellar'
      ) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const base = 760 + Math.random() * 340;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.075);
        g.gain.setValueAtTime(0.0005, now);
        g.gain.exponentialRampToValueAtTime(0.034, now + 0.01);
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

    // 1. Continuous Rain Noise Layer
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

    // 2. Cold Morning Street / Desert Wind Layer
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

    // 3. Sheltered Wooden Room Tone (warm oak acoustic resonance)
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

    // 4. Cellar Distant Drop Bus
    const cellarGain = ctx.createGain();
    cellarGain.gain.value = initialEnv === 'cellar' ? 0.85 : 0.0;
    cellarGain.connect(this.ambienceGain);
    this.cellarEchoGain = cellarGain;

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

  public playDepartureSequence(): void {
    this.setMusicalMood('despedida');
    this.setAcousticEnvironment('street');
    if (this.isAudioOutputBlocked()) return;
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
      voice: Math.max(0, Math.min(1, next.voice ?? this.volumes.voice)),
      textSfx: Math.max(0, Math.min(1, next.textSfx ?? this.volumes.textSfx)),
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
    if (this.voiceGain) {
      this.voiceGain.gain.setTargetAtTime(this.volumes.voice, now, 0.08);
    }
    if (this.textSfxGain) {
      this.textSfxGain.gain.setTargetAtTime(
        this.isTextSfxMuted ? 0 : this.volumes.textSfx,
        now,
        0.08
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted || this.isPaused ? 0 : 0.78,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  private getSfxTarget(): GainNode | null {
    if (this.isAudioOutputBlocked()) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    return this.sfxGain;
  }

  private getVoiceTarget(): GainNode | null {
    if (this.isAudioOutputBlocked()) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return null;
    return this.voiceGain;
  }

  /**
   * Subtle, organic gothic text reveal sound — distinct timbre for Bode (deep warm cello/wood),
   * Protagonist (close soft plucked resonance), Narrator (delicate paper/quill whisper),
   * and Manifestation (contextual eerie low harmonic). Never fires on spaces/punctuation or instant reveal.
   */
  public playTextBlip(
    profile: TextVoiceProfile,
    char: string,
    charIndex: number,
    immediateReveal = false
  ): boolean {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const allowed = shouldEmitTextSoundBlip({
      char,
      profile,
      nowMs,
      lastPlayedMs: this.lastTextBlipMs,
      paused: this.isPaused,
      globalMuted: this.isMuted,
      textSfxMuted: this.isTextSfxMuted,
      textSfxVolume: this.volumes.textSfx,
      immediateReveal,
    });
    if (!allowed) return false;

    const ctx = this.ensureContext();
    if (!ctx || !this.textSfxGain) return false;
    this.lastTextBlipMs = nowMs;

    const params = computeOrganicBlipParameters(profile, char, charIndex, 1.0);
    const now = ctx.currentTime;

    if (profile === 'narrator') {
      // Soft quill / aged parchment brush — filtered short noise + whisper sine
      const len = Math.max(16, Math.floor(ctx.sampleRate * 0.028));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = params.filterHz;
      filter.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.exponentialRampToValueAtTime(params.gain * 0.72, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 0.032);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.textSfxGain);
      src.start(now);
      return true;
    }

    // Bode / Protagonist / Manifestation — warm filtered sine+triangle organic body resonance
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = profile === 'bode' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(params.frequencyHz, now);
    osc.frequency.exponentialRampToValueAtTime(
      params.frequencyHz * (profile === 'bode' ? 0.91 : 0.96),
      now + params.decaySec
    );

    filter.type = 'lowpass';
    filter.frequency.value = params.filterHz;
    filter.Q.value = profile === 'manifestation' ? 2.6 : 1.1;

    g.gain.setValueAtTime(0.0004, now);
    g.gain.exponentialRampToValueAtTime(params.gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0004, now + params.decaySec);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.textSfxGain);
    osc.start(now);
    osc.stop(now + params.decaySec + 0.015);
    return true;
  }

  /** Warm copper kettle simmer + fresh pour when Bode brews a new kettle */
  public playKettleBrew(): void {
    if (this.isAudioOutputBlocked()) return;
    this.playMaterialTouch('copper');
    window.setTimeout(() => {
      if (!this.isAudioOutputBlocked()) this.playPour();
    }, 240);
  }

  public playThresholdEntry(): void {
    this.setMusicalMood('chegada');
    this.startAmbience('interior');
    this.setAcousticEnvironment('interior');
    if (this.isAudioOutputBlocked()) return;
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    this.playWoodCreak();
    [523.25, 783.99].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.14 + idx * 0.11);
      gain.gain.setValueAtTime(0.0008, now + 0.14 + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.052, now + 0.17 + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.55 + idx * 0.11);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + 0.14 + idx * 0.11);
      osc.stop(now + 1.6 + idx * 0.11);
    });
  }

  public playDoorBell(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.09 + 1.3);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.35);
    });
  }

  public playCupSlide(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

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
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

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

  public playSteamPresence(): void {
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

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(146.83, now);
    og.gain.setValueAtTime(0.0005, now);
    og.gain.exponentialRampToValueAtTime(0.028, now + 0.55);
    og.gain.exponentialRampToValueAtTime(0.0005, now + 2.1);
    osc.connect(og);
    og.connect(target);
    osc.start(now);
    osc.stop(now + 2.2);
  }

  public playMaterialTouch(material: ObjectMaterial): void {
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

  public playLampSwitch(): void {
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

  public playCorkPop(): void {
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
      if (!this.isAudioOutputBlocked()) this.playMaterialTouch('brass_glass');
    }, 65);
  }

  public playLampFlicker(): void {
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

  public setVinylScratchLoop(active: boolean): void {
    if (active === this.vinylLoopActive) return;
    this.vinylLoopActive = active;
    if (typeof window === 'undefined') return;
    if (this.vinylLoopTimer !== null) {
      window.clearInterval(this.vinylLoopTimer);
      this.vinylLoopTimer = null;
    }
    if (active) {
      if (!this.isAudioOutputBlocked()) {
        this.playVinylScratchTick();
      }
      this.vinylLoopTimer = window.setInterval(() => {
        if (!this.isAudioOutputBlocked() && this.vinylLoopActive) {
          this.playVinylScratchTick();
        }
      }, 1750);
    }
  }

  public isVinylScratchLoopActive(): boolean {
    return this.vinylLoopActive;
  }

  public playKnifeSharpen(): void {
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

  public playDoorLatch(): void {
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

  public playDoorScratch(): void {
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

  /**
   * Three distinct, weary, wood-muffled vocal lines behind the low door in Cup 010 (§12).
   * Shares one consistent ancient tired vocal identity (damped wood-filtered formant cadence
   * + optional gentle pt-BR muffled speech synthesis scaled by independent `voice` volume).
   */
  public playDoorVoice010(line: DoorVoiceLine010): void {
    const target = this.getVoiceTarget();
    if (!this.ctx || !target || this.volumes.voice <= 0.01) return;
    const now = this.ctx.currentTime;

    // Distinct prosodic syllable contours sharing one weary low timbre behind oak wood
    const contours: Record<
      DoorVoiceLine010,
      Array<{ offset: number; dur: number; f0Start: number; f0End: number; formantHz: number }>
    > = {
      nao: [{ offset: 0.0, dur: 0.62, f0Start: 112, f0End: 88, formantHz: 330 }],
      chega: [
        { offset: 0.0, dur: 0.34, f0Start: 118, f0End: 102, formantHz: 420 },
        { offset: 0.32, dur: 0.44, f0Start: 98, f0End: 84, formantHz: 310 },
      ],
      eu_avisei: [
        { offset: 0.0, dur: 0.24, f0Start: 108, f0End: 102, formantHz: 370 },
        { offset: 0.24, dur: 0.28, f0Start: 114, f0End: 105, formantHz: 410 },
        { offset: 0.52, dur: 0.48, f0Start: 102, f0End: 82, formantHz: 300 },
      ],
    };

    for (const syl of contours[line]) {
      const start = now + syl.offset;
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const woodMuffle = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(syl.f0Start, start);
      osc.frequency.exponentialRampToValueAtTime(syl.f0End, start + syl.dur);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(syl.formantHz, start);
      formant.Q.value = 4.2;

      woodMuffle.type = 'lowpass';
      woodMuffle.frequency.value = 540;

      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.exponentialRampToValueAtTime(0.036, start + Math.min(0.11, syl.dur * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0005, start + syl.dur);

      osc.connect(formant);
      formant.connect(woodMuffle);
      woodMuffle.connect(gain);
      gain.connect(target);
      osc.start(start);
      osc.stop(start + syl.dur + 0.04);
    }

    // Gentle muffled Portuguese vocal intelligibility synced strictly to voiceVolume
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(DOOR_VOICE_010_TEXT[line]);
        utter.lang = 'pt-BR';
        utter.rate = line === 'nao' ? 0.72 : line === 'chega' ? 0.74 : 0.78;
        utter.pitch = 0.62;
        utter.volume = Math.max(0.08, Math.min(0.68, this.volumes.voice * 0.58));
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback silently to formant cadence if speechSynthesis is unavailable
      }
    }
  }

  public playWearyVoiceMurmur(): void {
    this.playDoorVoice010('nao');
  }

  public playDoorKnock(): void {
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
    this.playSteamPresence();
  }

  public playSceneCue(cue?: SceneAudioCue): void {
    if (!cue || this.isAudioOutputBlocked()) return;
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
      case 'voice_nao':
        this.playDoorVoice010('nao');
        return;
      case 'voice_chega':
        this.playDoorVoice010('chega');
        return;
      case 'voice_eu_avisei':
        this.playDoorVoice010('eu_avisei');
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
