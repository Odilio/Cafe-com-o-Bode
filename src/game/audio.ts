import { AcousticEnvironment, ObjectMaterial, SceneAudioCue } from './types';

export interface AudioVolumes {
  ambience: number;
  music: number;
  sfx: number;
}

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

  private isMuted = false;
  private isStarted = false;
  private currentEnv: AcousticEnvironment = 'street';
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

  public startAmbience(initialEnv: AcousticEnvironment = this.currentEnv): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain || !this.musicGain) return;
    if (this.isStarted) {
      this.setAcousticEnvironment(initialEnv);
      return;
    }
    this.isStarted = true;
    this.currentEnv = initialEnv;

    // 1. Continuous Rain Noise Layer (shaped dynamically by street vs interior filter)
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
    rainFilter.frequency.value = initialEnv === 'street' ? 1400 : initialEnv === 'interior' ? 420 : 300;
    rainFilter.Q.value = 0.7;
    this.rainFilter = rainFilter;

    const rainLevel = ctx.createGain();
    rainLevel.gain.value = initialEnv === 'street' ? 0.14 : initialEnv === 'interior' ? 0.068 : 0.052;
    this.rainLevelGain = rainLevel;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainLevel);
    rainLevel.connect(this.ambienceGain);
    rainSource.start();

    // 2. Cold Street Wind Layer (fades almost completely out indoors)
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
    windLevel.gain.value = initialEnv === 'street' ? 0.05 : 0.004;
    this.windLevelGain = windLevel;

    windSource.connect(windFilter);
    windFilter.connect(windLevel);
    windLevel.connect(this.ambienceGain);
    windSource.start();

    // 3. Warm Sheltered Interior Room Tone (emerges softly inside the wooden café)
    const roomOsc = ctx.createOscillator();
    roomOsc.type = 'sine';
    roomOsc.frequency.value = 73.42; // Warm low D2 room hum
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 140;
    const roomGain = ctx.createGain();
    roomGain.gain.value = initialEnv === 'street' ? 0.001 : 0.014;
    this.roomToneGain = roomGain;

    roomOsc.connect(roomFilter);
    roomFilter.connect(roomGain);
    roomGain.connect(this.ambienceGain);
    roomOsc.start();

    // 4. Minimalist Nigredo Contemplative Bed (subtle warm dark harmonic pad on musicGain)
    const droneFreqs = [110.0, 164.81]; // A2 + E3 open fifth, dark & spacious
    droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 240;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.018 : 0.011;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.musicGain!);
      osc.start();
    });
  }

  public setAcousticEnvironment(env: AcousticEnvironment): void {
    this.currentEnv = env;
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.65;

    if (this.rainFilter && this.rainLevelGain && this.windLevelGain && this.roomToneGain) {
      if (env === 'street') {
        this.rainFilter.frequency.setTargetAtTime(1450, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.145, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.052, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.001, now, tau);
      } else if (env === 'interior') {
        this.rainFilter.frequency.setTargetAtTime(420, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.068, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.004, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.014, now, tau);
      } else {
        // 'table' — intimate close acoustic space
        this.rainFilter.frequency.setTargetAtTime(290, now, tau);
        this.rainLevelGain.gain.setTargetAtTime(0.048, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.002, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.018, now, tau);
      }
    }
  }

  public getAcousticEnvironment(): AcousticEnvironment {
    return this.currentEnv;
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
