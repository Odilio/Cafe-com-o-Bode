import { TextSpeedMode, WorldState } from './types';

export type TextVoiceProfile = 'bode' | 'protagonist' | 'narrator' | 'manifestation';

export interface TextVoiceTimbreSpec {
  profile: TextVoiceProfile;
  baseHz: number;
  pitchSpread: number;
  gain: number;
  minIntervalMs: number;
  decaySec: number;
  filterHz: number;
}

export const TEXT_VOICE_PROFILES: Record<TextVoiceProfile, TextVoiceTimbreSpec> = {
  bode: {
    profile: 'bode',
    baseHz: 118,
    pitchSpread: 0.06,
    gain: 0.055,
    minIntervalMs: 74,
    decaySec: 0.065,
    filterHz: 340,
  },
  protagonist: {
    profile: 'protagonist',
    baseHz: 215,
    pitchSpread: 0.05,
    gain: 0.04,
    minIntervalMs: 68,
    decaySec: 0.052,
    filterHz: 620,
  },
  narrator: {
    profile: 'narrator',
    baseHz: 310,
    pitchSpread: 0.08,
    gain: 0.028,
    minIntervalMs: 82,
    decaySec: 0.042,
    filterHz: 940,
  },
  manifestation: {
    profile: 'manifestation',
    baseHz: 148,
    pitchSpread: 0.11,
    gain: 0.045,
    minIntervalMs: 92,
    decaySec: 0.088,
    filterHz: 460,
  },
};

/**
 * Resolves the organic text sound profile from speaker & narrative voice kind.
 */
export function resolveTextVoiceProfile(
  speaker: string | null | undefined,
  voiceKind?: 'bode_speech' | 'narration' | 'manifestation' | 'protagonist_speech' | null
): TextVoiceProfile {
  if (voiceKind === 'manifestation') return 'manifestation';
  if (voiceKind === 'protagonist_speech') return 'protagonist';
  const normalized = (speaker ?? '').trim().toLowerCase();
  if (normalized.includes('bode')) return 'bode';
  if (normalized.includes('voz') || normalized.includes('porta') || normalized.includes('eco')) {
    return 'manifestation';
  }
  if (normalized.includes('você') || normalized.includes('protagonista')) {
    return 'protagonist';
  }
  if (voiceKind === 'bode_speech') return 'bode';
  return 'narrator';
}

/**
 * Returns character reveal cadence (milliseconds per tick & chars per tick) for a given
 * TextSpeedMode and accessibility setting.
 */
export function getTextRevealCadence(
  speed: TextSpeedMode,
  textAnimationEnabled: boolean,
  reducedMotion: boolean
): { immediate: boolean; intervalMs: number; stepChars: number } {
  if (reducedMotion || !textAnimationEnabled || speed === 'instant') {
    return { immediate: true, intervalMs: 0, stepChars: Infinity };
  }
  switch (speed) {
    case 'slow':
      return { immediate: false, intervalMs: 36, stepChars: 1 };
    case 'fast':
      return { immediate: false, intervalMs: 14, stepChars: 2 };
    case 'normal':
    default:
      return { immediate: false, intervalMs: 24, stepChars: 1 };
  }
}

/**
 * Returns true only for speakable lexical characters — skips whitespace, line breaks,
 * dashes, and punctuation so text sound breathes naturally with syllables instead of
 * firing robotically on spaces or ellipses.
 */
export function isAudibleTextCharacter(ch: string): boolean {
  if (!ch || ch.length === 0) return false;
  return /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(ch);
}

/**
 * Pure, testable scheduler governing when an organic text sound blip may fire.
 * Guarantees:
 * - Zero audio when paused, muted, textSfxMuted, textSfxVolume <= 0, or during instant reveal
 * - Zero audio on spaces/punctuation
 * - Strict rate-limiting per profile so blips never overlap into harsh buzzing
 */
export interface TextSoundGateParams {
  char: string;
  profile: TextVoiceProfile;
  nowMs: number;
  lastPlayedMs: number;
  paused: boolean;
  globalMuted: boolean;
  textSfxMuted: boolean;
  textSfxVolume: number;
  immediateReveal: boolean;
}

export function shouldEmitTextSoundBlip(params: TextSoundGateParams): boolean {
  if (params.paused) return false;
  if (params.globalMuted) return false;
  if (params.textSfxMuted) return false;
  if (params.textSfxVolume <= 0.001) return false;
  if (params.immediateReveal) return false;
  if (!isAudibleTextCharacter(params.char)) return false;

  const spec = TEXT_VOICE_PROFILES[params.profile];
  if (params.nowMs - params.lastPlayedMs < spec.minIntervalMs) {
    return false;
  }
  return true;
}

/**
 * Computes deterministic, gentle micro-variation for pitch and gain from character code
 * and step index so repeated syllables sound organic rather than mechanical.
 */
export function computeOrganicBlipParameters(
  profile: TextVoiceProfile,
  char: string,
  charIndex: number,
  textSfxVolume: number
): { frequencyHz: number; gain: number; decaySec: number; filterHz: number } {
  const spec = TEXT_VOICE_PROFILES[profile];
  const code = char.charCodeAt(0) || 65;
  const vowelBias = /[aeiouáéíóúâêôãõ]/i.test(char) ? -0.025 : 0.02;
  const wave = Math.sin(charIndex * 1.37 + (code % 17) * 0.63);
  const ratio = 1 + wave * spec.pitchSpread + vowelBias;
  const clampedVol = Math.max(0, Math.min(1, textSfxVolume));
  const gainJitter = 0.88 + ((code + charIndex * 3) % 7) * 0.035;

  return {
    frequencyHz: Math.max(65, spec.baseHz * ratio),
    gain: spec.gain * clampedVol * gainJitter,
    decaySec: spec.decaySec,
    filterHz: spec.filterHz,
  };
}

/**
 * Convenience helper to derive effective text settings from WorldState.
 */
export function getWorldTextSettings(world: WorldState): {
  speed: TextSpeedMode;
  animationEnabled: boolean;
  textSfxMuted: boolean;
  textSfxVolume: number;
} {
  return {
    speed: world.textSpeed ?? 'normal',
    animationEnabled: world.textAnimationEnabled ?? true,
    textSfxMuted: world.textSfxMuted ?? false,
    textSfxVolume: typeof world.textSfxVolume === 'number' ? world.textSfxVolume : 0.52,
  };
}
