import { TextSpeedMode, WorldState } from './types';

export const SETTINGS_STORAGE_KEY = 'cafe_com_o_bode_settings_v1';

export type TextSizePreset = 'small' | 'normal' | 'large';

export type AudioChannelKey = 'ambience' | 'music' | 'sfx' | 'voice' | 'textSfx';

export interface GlobalUserSettings {
  // Audio (6 independent categories + global mute)
  masterVolume: number;
  muted: boolean;
  ambienceVolume: number;
  ambienceEnabled: boolean;
  musicVolume: number;
  musicEnabled: boolean;
  sfxVolume: number;
  sfxEnabled: boolean;
  voiceVolume: number;
  voiceEnabled: boolean;
  textSfxVolume: number;
  textSfxEnabled: boolean;

  // Presentation & Accessibility
  fullscreenPreferred: boolean;
  textSize: TextSizePreset;
  textSpeed: TextSpeedMode;
  textAnimationEnabled: boolean;
  autoAdvanceDialogue: boolean;
  subtitlesEnabled: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_AUDIO_SETTINGS = {
  masterVolume: 0.85,
  muted: false,
  ambienceVolume: 0.75,
  ambienceEnabled: true,
  musicVolume: 0.42,
  musicEnabled: true,
  sfxVolume: 0.85,
  sfxEnabled: true,
  voiceVolume: 0.78,
  voiceEnabled: true,
  textSfxVolume: 0.52,
  textSfxEnabled: true,
} as const;

export const DEFAULT_PRESENTATION_SETTINGS = {
  fullscreenPreferred: false,
  textSize: 'normal' as TextSizePreset,
  textSpeed: 'instant' as TextSpeedMode,
  textAnimationEnabled: false,
  autoAdvanceDialogue: false,
  subtitlesEnabled: true,
  reducedMotion: false,
} as const;

export const DEFAULT_GLOBAL_SETTINGS: GlobalUserSettings = {
  ...DEFAULT_AUDIO_SETTINGS,
  ...DEFAULT_PRESENTATION_SETTINGS,
};

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitizeGlobalSettings(
  raw?: Partial<GlobalUserSettings> | null
): GlobalUserSettings {
  const src = raw ?? {};
  const textSize: TextSizePreset =
    src.textSize === 'small' || src.textSize === 'normal' || src.textSize === 'large'
      ? src.textSize
      : DEFAULT_GLOBAL_SETTINGS.textSize;
  const textSpeed: TextSpeedMode =
    src.textSpeed === 'slow' ||
    src.textSpeed === 'normal' ||
    src.textSpeed === 'fast' ||
    src.textSpeed === 'instant'
      ? src.textSpeed
      : DEFAULT_GLOBAL_SETTINGS.textSpeed;

  return {
    masterVolume: clampUnit(src.masterVolume, DEFAULT_GLOBAL_SETTINGS.masterVolume),
    muted: boolOr(src.muted, DEFAULT_GLOBAL_SETTINGS.muted),
    ambienceVolume: clampUnit(src.ambienceVolume, DEFAULT_GLOBAL_SETTINGS.ambienceVolume),
    ambienceEnabled: boolOr(src.ambienceEnabled, DEFAULT_GLOBAL_SETTINGS.ambienceEnabled),
    musicVolume: clampUnit(src.musicVolume, DEFAULT_GLOBAL_SETTINGS.musicVolume),
    musicEnabled: boolOr(src.musicEnabled, DEFAULT_GLOBAL_SETTINGS.musicEnabled),
    sfxVolume: clampUnit(src.sfxVolume, DEFAULT_GLOBAL_SETTINGS.sfxVolume),
    sfxEnabled: boolOr(src.sfxEnabled, DEFAULT_GLOBAL_SETTINGS.sfxEnabled),
    voiceVolume: clampUnit(src.voiceVolume, DEFAULT_GLOBAL_SETTINGS.voiceVolume),
    voiceEnabled: boolOr(src.voiceEnabled, DEFAULT_GLOBAL_SETTINGS.voiceEnabled),
    textSfxVolume: clampUnit(src.textSfxVolume, DEFAULT_GLOBAL_SETTINGS.textSfxVolume),
    textSfxEnabled: boolOr(src.textSfxEnabled, DEFAULT_GLOBAL_SETTINGS.textSfxEnabled),
    fullscreenPreferred: boolOr(
      src.fullscreenPreferred,
      DEFAULT_GLOBAL_SETTINGS.fullscreenPreferred
    ),
    textSize,
    textSpeed,
    textAnimationEnabled: boolOr(
      src.textAnimationEnabled,
      DEFAULT_GLOBAL_SETTINGS.textAnimationEnabled
    ),
    autoAdvanceDialogue: boolOr(
      src.autoAdvanceDialogue,
      DEFAULT_GLOBAL_SETTINGS.autoAdvanceDialogue
    ),
    subtitlesEnabled: boolOr(src.subtitlesEnabled, DEFAULT_GLOBAL_SETTINGS.subtitlesEnabled),
    reducedMotion: boolOr(src.reducedMotion, DEFAULT_GLOBAL_SETTINGS.reducedMotion),
  };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadGlobalSettings(
  storage?: StorageLike | null,
  legacyWorldFallback?: Partial<WorldState> | null
): GlobalUserSettings {
  const store = storage ?? getDefaultStorage();
  if (store) {
    try {
      const raw = store.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        return sanitizeGlobalSettings(JSON.parse(raw) as Partial<GlobalUserSettings>);
      }
    } catch {
      // Fall through to legacy migration or defaults
    }
  }

  if (legacyWorldFallback) {
    return sanitizeGlobalSettings({
      muted: legacyWorldFallback.muted,
      ambienceVolume: legacyWorldFallback.ambienceVolume,
      musicVolume: legacyWorldFallback.musicVolume,
      sfxVolume: legacyWorldFallback.sfxVolume,
      voiceVolume: legacyWorldFallback.voiceVolume,
      textSfxVolume: legacyWorldFallback.textSfxVolume,
      textSfxEnabled:
        typeof legacyWorldFallback.textSfxMuted === 'boolean'
          ? !legacyWorldFallback.textSfxMuted
          : undefined,
      textSpeed: legacyWorldFallback.textSpeed,
      textAnimationEnabled: legacyWorldFallback.textAnimationEnabled,
      autoAdvanceDialogue: legacyWorldFallback.autoAdvanceDialogue,
      textSize: legacyWorldFallback.largeText ? 'large' : 'normal',
      reducedMotion: legacyWorldFallback.reducedMotion,
    });
  }

  return { ...DEFAULT_GLOBAL_SETTINGS };
}

export function saveGlobalSettings(
  settings: GlobalUserSettings,
  storage?: StorageLike | null
): { ok: boolean; error?: string } {
  const clean = sanitizeGlobalSettings(settings);
  const store = storage ?? getDefaultStorage();
  if (!store) {
    return {
      ok: false,
      error: 'Armazenamento local indisponível para salvar as preferências.',
    };
  }
  try {
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    return { ok: true };
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    return {
      ok: false,
      error: `Não foi possível conservar as configurações neste navegador${detail}.`,
    };
  }
}

/**
 * Mirrors session-independent user settings onto the active WorldState so existing
 * views (DialogueBand, PrologueView, VisitIntervalView, etc.) honor them immediately.
 */
export function applySettingsToWorld(
  world: WorldState,
  settings: GlobalUserSettings
): WorldState {
  return {
    ...world,
    muted: settings.muted,
    ambienceVolume: settings.ambienceEnabled ? settings.ambienceVolume : 0,
    musicVolume: settings.musicEnabled ? settings.musicVolume : 0,
    sfxVolume: settings.sfxEnabled ? settings.sfxVolume : 0,
    voiceVolume: settings.voiceEnabled ? settings.voiceVolume : 0,
    textSfxVolume: settings.textSfxVolume,
    textSfxMuted: !settings.textSfxEnabled,
    textSpeed: settings.textSpeed,
    textAnimationEnabled: settings.textAnimationEnabled,
    autoAdvanceDialogue: settings.autoAdvanceDialogue,
    largeText: settings.textSize === 'large',
    reducedMotion: settings.reducedMotion,
  };
}

export interface EffectiveAudioLevels {
  master: number;
  ambience: number;
  music: number;
  sfx: number;
  voice: number;
  textSfx: number;
}

export function computeEffectiveAudioLevels(
  settings: GlobalUserSettings,
  paused = false
): EffectiveAudioLevels {
  if (paused || settings.muted || settings.masterVolume <= 0.001) {
    return {
      master: 0,
      ambience: 0,
      music: 0,
      sfx: 0,
      voice: 0,
      textSfx: 0,
    };
  }
  return {
    master: settings.masterVolume * 0.88,
    ambience: settings.ambienceEnabled ? settings.ambienceVolume : 0,
    music: settings.musicEnabled ? settings.musicVolume : 0,
    sfx: settings.sfxEnabled ? settings.sfxVolume : 0,
    voice: settings.voiceEnabled ? settings.voiceVolume : 0,
    textSfx: settings.textSfxEnabled ? settings.textSfxVolume : 0,
  };
}

export interface EscapeHierarchyInput {
  isTitleScreen: boolean;
  exitFarewellOpen: boolean;
  exitConfirmOpen: boolean;
  optionsOpen: boolean;
  saveLoadOpen: boolean;
  creditsOpen: boolean;
  newGameConfirmOpen: boolean;
  portalMapOpen: boolean;
  ultimoGoleOpen: boolean;
  journalOpen: boolean;
  personalStorageOpen?: boolean;
  anatomiaReaderOpen?: boolean;
  pauseOpen: boolean;
}

export type EscapeHierarchyAction =
  | 'close_exit_farewell'
  | 'close_exit_confirm'
  | 'close_options'
  | 'close_save_load'
  | 'close_credits'
  | 'close_new_game_confirm'
  | 'close_portal_map'
  | 'close_ultimo_gole_preserve_draft'
  | 'close_personal_storage'
  | 'close_anatomia_reader'
  | 'close_journal_preserve_draft'
  | 'resume_from_pause'
  | 'open_pause'
  | 'none';

/**
 * Pure deterministic Escape-key modal hierarchy resolver.
 * Guarantees inner dialogs close before Pause, writing/composition overlays preserve drafts,
 * and Pause toggles cleanly on every playable screen without leaking to Title.
 */
export function resolveEscapeAction(input: EscapeHierarchyInput): EscapeHierarchyAction {
  if (input.exitFarewellOpen) return 'close_exit_farewell';
  if (input.exitConfirmOpen) return 'close_exit_confirm';
  if (input.optionsOpen) return 'close_options';
  if (input.saveLoadOpen) return 'close_save_load';
  if (input.creditsOpen) return 'close_credits';
  if (input.newGameConfirmOpen) return 'close_new_game_confirm';
  if (input.anatomiaReaderOpen) return 'close_anatomia_reader';
  if (input.ultimoGoleOpen) return 'close_ultimo_gole_preserve_draft';
  if (input.personalStorageOpen) return 'close_personal_storage';
  if (input.portalMapOpen) return 'close_portal_map';
  if (input.journalOpen) return 'close_journal_preserve_draft';
  if (input.pauseOpen) return 'resume_from_pause';
  if (!input.isTitleScreen) return 'open_pause';
  return 'none';
}

export {
  detectDesktopHost,
  getDesktopEnvironmentSummary,
  isDesktopShellAvailable,
  isFullscreenActive,
  isFullscreenSupported,
  requestApplicationExit,
  setFullscreenState,
} from './desktopBridge';
export type { DesktopEnvironmentSummary, DesktopHostKind } from './desktopBridge';
