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
 * Resolves the organic text sound profile for an individual line INSIDE a multi-line beat (§5).
 * Prefers explicit per-line speaker metadata (`explicitProfile`) whenever provided, and falls
 * back gracefully to literary punctuation/speaker heuristics only for untagged lines.
 */
export function resolveLineVoiceProfile(
  line: string,
  fallbackProfile: TextVoiceProfile,
  speakerHint?: string | null,
  explicitProfile?: TextVoiceProfile | null
): TextVoiceProfile {
  if (explicitProfile) return explicitProfile;
  const trimmed = line.trim();
  if (!trimmed) return fallbackProfile;
  // Quoted off-stage or epigraphic manifestations
  if (/^[“"].+[”"]$/.test(trimmed) && (trimmed.length <= 42 || /porta|avisei|chega|não/i.test(trimmed))) {
    return 'manifestation';
  }
  // Em-dash spoken dialogue inside a beat
  if (trimmed.startsWith('—')) {
    const normalizedHint = (speakerHint ?? '').trim().toLowerCase();
    if (normalizedHint.includes('você') || normalizedHint.includes('protagonista')) {
      return 'protagonist';
    }
    return 'bode';
  }
  // Pure descriptive third-person prose inside a Bode beat shifts naturally to narrator
  if (/^(O Bode|A sala|A mesa|Um fio|Uma voz|No papel|Sobre o|Atrás da|A porta)/i.test(trimmed)) {
    return 'narrator';
  }
  return fallbackProfile;
}

/**
 * Returns expressive literary pacing delay (ms) for a revealed character (§2),
 * giving commas, dashes, periods, and ellipses natural breathing pauses without stiffness.
 */
export function getCharacterRevealDelayMs(char: string, baseIntervalMs: number): number {
  if (baseIntervalMs <= 0) return 0;
  if (char === '…') return Math.round(baseIntervalMs * 5.2);
  if (char === '.' || char === '?' || char === '!') return Math.round(baseIntervalMs * 4.6);
  if (char === ';' || char === ':') return Math.round(baseIntervalMs * 3.1);
  if (char === '—') return Math.round(baseIntervalMs * 2.8);
  if (char === ',') return Math.round(baseIntervalMs * 2.4);
  if (char === '\n') return Math.round(baseIntervalMs * 3.8);
  return baseIntervalMs;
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
      return { immediate: false, intervalMs: 38, stepChars: 1 };
    case 'fast':
      return { immediate: false, intervalMs: 14, stepChars: 2 };
    case 'normal':
    default:
      return { immediate: false, intervalMs: 25, stepChars: 1 };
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
 * - Yields cleanly when spoken narration or vocal manifestations are active (acoustic coexistence)
 * - Zero audio on spaces/punctuation
 * - Anti-repetition rhythmic breathing per profile so blips never feel mechanical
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
  /** True while spoken narration or Cup 010 door voice is active — yields text SFX cleanly */
  voiceDuckingActive?: boolean;
  /** Optional character index for gentle anti-repetition syllable pacing */
  charIndex?: number;
}

export function shouldEmitTextSoundBlip(params: TextSoundGateParams): boolean {
  if (params.paused) return false;
  if (params.globalMuted) return false;
  if (params.textSfxMuted) return false;
  if (params.textSfxVolume <= 0.001) return false;
  if (params.immediateReveal) return false;
  if (params.voiceDuckingActive) return false;
  if (!isAudibleTextCharacter(params.char)) return false;

  const spec = TEXT_VOICE_PROFILES[params.profile];
  // Gentle syllable breathing variation (+0% to +26% cadence stretch) avoids metronomic repetition
  const breathStretch =
    typeof params.charIndex === 'number' ? 1 + ((params.charIndex * 7 + params.char.charCodeAt(0)) % 4) * 0.08 : 1;
  if (params.nowMs - params.lastPlayedMs < spec.minIntervalMs * breathStretch) {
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
  const gainJitter = 0.86 + ((code + charIndex * 3) % 7) * 0.036;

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
    speed: world.textSpeed ?? 'instant',
    animationEnabled: world.textAnimationEnabled ?? false,
    textSfxMuted: world.textSfxMuted ?? false,
    textSfxVolume: typeof world.textSfxVolume === 'number' ? world.textSfxVolume : 0.52,
  };
}
