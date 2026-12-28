import { resolveRuntimeAssetUrl } from './assets';
import { experienceClock } from './experienceClock';
import {
  AudioChannelKey,
  computeEffectiveAudioLevels,
  DEFAULT_GLOBAL_SETTINGS,
  GlobalUserSettings,
} from './settings';
import {
  computeOrganicBlipParameters,
  shouldEmitTextSoundBlip,
  TextVoiceProfile,
} from './textSound';
import {
  AcousticEnvironment,
  EpisodeId,
  MusicalMood,
  ObjectMaterial,
  SceneAudioCue,
} from './types';

export type FootstepSurface = 'desert_sand' | 'wet_cobble' | 'wood_floor' | 'cellar_stone';

export interface FootstepAcousticProfile {
  surface: FootstepSurface;
  thudWave: OscillatorType;
  thudStartHz: number;
  thudEndHz: number;
  thudLowpassHz: number;
  thudPeak: number;
  gritDurSec: number;
  gritBandStartHz: number;
  gritBandEndHz: number;
  gritQ: number;
  gritPeak: number;
  /** Subtle interior board creak resonance (wood_floor only) */
  woodCreakHz: number | null;
  /** Subtle architectural slapback reflection delay/gain (cellar_stone only) */
  stoneEchoDelaySec: number | null;
  stoneEchoGain: number;
  /** Subtle wet surface droplet micro-splash (wet_cobble only) */
  wetSplashHz: number | null;
}

/**
 * Part VI (Item 23): Distinct acoustic identities for each floor material so cafeteria floorboards,
 * subterranean cellar stone, wet exterior cobbles, and desert sand never share the same sound path.
 */
export function resolveFootstepAcousticProfile(surface: FootstepSurface): FootstepAcousticProfile {
  if (surface === 'wood_floor') {
    return {
      surface,
      thudWave: 'triangle',
      thudStartHz: 112,
      thudEndHz: 56,
      thudLowpassHz: 240,
      thudPeak: 0.052,
      gritDurSec: 0.14,
      gritBandStartHz: 620,
      gritBandEndHz: 390,
      gritQ: 1.9,
      gritPeak: 0.022,
      woodCreakHz: 268,
      stoneEchoDelaySec: null,
      stoneEchoGain: 0,
      wetSplashHz: null,
    };
  }
  if (surface === 'cellar_stone') {
    return {
      surface,
      thudWave: 'sine',
      thudStartHz: 78,
      thudEndHz: 38,
      thudLowpassHz: 175,
      thudPeak: 0.058,
      gritDurSec: 0.095,
      gritBandStartHz: 1920,
      gritBandEndHz: 1140,
      gritQ: 2.35,
      gritPeak: 0.036,
      woodCreakHz: null,
      stoneEchoDelaySec: 0.056,
      stoneEchoGain: 0.28,
      wetSplashHz: null,
    };
  }
  if (surface === 'desert_sand') {
    return {
      surface,
      thudWave: 'triangle',
      thudStartHz: 96,
      thudEndHz: 44,
      thudLowpassHz: 220,
      thudPeak: 0.055,
      gritDurSec: 0.24,
      gritBandStartHz: 980,
      gritBandEndHz: 620,
      gritQ: 1.15,
      gritPeak: 0.062,
      woodCreakHz: null,
      stoneEchoDelaySec: null,
      stoneEchoGain: 0,
      wetSplashHz: null,
    };
  }
  // wet_cobble: damp exterior pavement with fine rainwater droplet splash
  return {
    surface: 'wet_cobble',
    thudWave: 'sine',
    thudStartHz: 84,
    thudEndHz: 42,
    thudLowpassHz: 190,
    thudPeak: 0.048,
    gritDurSec: 0.13,
    gritBandStartHz: 1480,
    gritBandEndHz: 880,
    gritQ: 1.75,
    gritPeak: 0.034,
    woodCreakHz: null,
    stoneEchoDelaySec: null,
    stoneEchoGain: 0,
    wetSplashHz: 2680,
  };
}

/**
 * Part VI (Item 25): Unified low-pass rain cutoff frequency shared across BOTH procedural and
 * recorded MP3 rain tracks so architecture progressively muffles high frequencies identically.
 */
export function resolveRainFilterHzForEnvironment(env: AcousticEnvironment): number {
  if (env === 'desert') return 160;
  if (env === 'street') return 4200;
  if (env === 'home') return 920;
  if (env === 'interior') return 540;
  if (env === 'cellar') return 175;
  // table
  return 340;
}

/**
 * Part VI (Item 24): Maps the current architectural space during departure/exit passage
 * to its authentic acoustic environment and gradual doorway rain openness [0..1].
 */
export function resolveDepartureStageAcoustics(params: {
  settingKind:
    | 'table_room'
    | 'shelf_counter'
    | 'doorway_crack'
    | 'cellar_threshold'
    | 'cellar_surface'
    | 'table_cafe'
    | 'cellar_door'
    | 'cellar_stairs'
    | 'open_hall';
  exitingThroughDoor: boolean;
  activeRouteBackdropKey?: 'poraoDegraus016' | 'porao' | 'sala' | 'portaBaixaAnimal011' | 'ruaChuvosa' | null;
  activeRouteStageProgress?: number;
}): {
  env: AcousticEnvironment;
  thresholdRainOpenness: number;
} {
  if (!params.exitingThroughDoor) {
    if (
      params.settingKind === 'cellar_threshold' ||
      params.settingKind === 'cellar_surface' ||
      params.settingKind === 'cellar_door' ||
      params.settingKind === 'cellar_stairs'
    ) {
      return { env: 'cellar', thresholdRainOpenness: 0 };
    }
    if (params.settingKind === 'doorway_crack') {
      return { env: 'interior', thresholdRainOpenness: 0.34 };
    }
    return { env: 'interior', thresholdRainOpenness: 0 };
  }

  const p = Math.max(0, Math.min(1, params.activeRouteStageProgress ?? 0));
  const key = params.activeRouteBackdropKey;
  if (key === 'poraoDegraus016') {
    return { env: 'cellar', thresholdRainOpenness: 0 };
  }
  if (key === 'porao') {
    // Ascending from cellar doorway into the hall: still subterranean, opening gently at end of stage
    return { env: 'cellar', thresholdRainOpenness: Number((p * 0.16).toFixed(3)) };
  }
  if (key === 'sala') {
    // Walking across the wooden cafeteria toward the front door: interior acoustics with rising rain anticipation
    return { env: 'interior', thresholdRainOpenness: Number((0.18 + p * 0.44).toFixed(3)) };
  }
  if (key === 'portaBaixaAnimal011') {
    // Crossing the open low wooden threshold into the rain
    return { env: 'interior', thresholdRainOpenness: Number((0.42 + p * 0.52).toFixed(3)) };
  }
  // ruaChuvosa: exterior rain only once actually outside on the rainy street
  return { env: 'street', thresholdRainOpenness: 1 };
}

export interface AudioVolumes {
  master?: number;
  ambience: number;
  music: number;
  sfx: number;
  voice: number;
  textSfx: number;
}

export interface AudioChannelEnabledMap {
  ambience: boolean;
  music: boolean;
  sfx: boolean;
  voice: boolean;
  textSfx: boolean;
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
  | '011'
  | '012'
  | '013'
  | '014'
  | '015'
  | '016'
  | '017';

export type DoorVoiceLine010 = 'nao' | 'chega' | 'eu_avisei';

export interface SpatialDoorAcousticsProfile {
  lowpassHz: number;
  gainMultiplier: number;
  reflectionDelaySec: number;
  reflectionGain: number;
  speechVolumeScale: number;
  scratchBandpassHz: number;
}

/**
 * Pure acoustic attenuation & muffling profile for Cup 010 (BLOCO C #14).
 * Same voice identity across both zones; at the table the sound is noticeably more muffled,
 * attenuated, and reverberant across the oak room than right beside the low door behind the chair.
 */
export function resolveSpatialDoorAcoustics(
  proximity: 'table' | 'behind_chair_door'
): SpatialDoorAcousticsProfile {
  if (proximity === 'behind_chair_door') {
    return {
      lowpassHz: 1180,
      gainMultiplier: 1.18,
      reflectionDelaySec: 0.015,
      reflectionGain: 0.16,
      speechVolumeScale: 0.72,
      scratchBandpassHz: 840,
    };
  }
  return {
    lowpassHz: 420,
    gainMultiplier: 0.62,
    reflectionDelaySec: 0.036,
    reflectionGain: 0.32,
    speechVolumeScale: 0.36,
    scratchBandpassHz: 560,
  };
}

export type RecordedAudioAssetKey =
  | 'ambience_rain_street'
  | 'ambience_rain_window'
  | 'music_portal1_contemplative'
  | 'music_portal1_cellar'
  | 'sfx_coffee_pour'
  | 'sfx_hand_grinder'
  | 'sfx_porcelain_contact'
  | 'sfx_wood_creak'
  | 'sfx_page_turn'
  | 'sfx_silver_touch'
  | 'sfx_cloth_gather'
  | 'sfx_cloth_fold'
  | 'sfx_sugar_stir'
  | 'sfx_porcelain_crack_006'
  | 'sfx_cork_pop'
  | 'sfx_cork_seat'
  | 'sfx_glass_wood'
  | 'sfx_knife_lift'
  | 'sfx_knife_store'
  | 'sfx_knife_sharpen'
  | 'sfx_footstep_wood'
  | 'sfx_footstep_stone'
  | 'sfx_footstep_wet'
  | 'sfx_footstep_sand'
  | 'sfx_cellar_drop'
  | 'sfx_vinyl_needle_lift'
  | 'sfx_chalk_write'
  | 'sfx_lantern_soft';

export interface ProvisionalAudioAssetEntry {
  key: string;
  context: string;
  status: 'procedural_provisional' | 'awaiting_studio_recording' | 'integrated_studio_recording';
  currentImplementation: string;
}

export type RecordedAudioLoadState =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'temporary_failure'
  | 'permanently_unavailable';

export type AudioFetchFailureKind =
  | 'network'
  | 'http_transient'
  | 'http_permanent'
  | 'invalid_media'
  | 'decode_error';

export interface RecordedAudioLoadRecord {
  state: RecordedAudioLoadState;
  attempts: number;
  lastFailureKind: AudioFetchFailureKind | null;
  nextRetryAtMs: number;
}

export const MAX_AUDIO_LOAD_RETRIES = 3;
export const AUDIO_RETRY_BASE_COOLDOWN_MS = 1200;

/**
 * V44 Item 27: Pure classifier distinguishing recoverable temporary failures
 * (network interruption, timeout, 5xx/408/429) from permanently unavailable assets
 * (404/410, invalid non-audio payload, decode error).
 */
export function classifyAudioFetchFailure(params: {
  status?: number;
  contentType?: string;
  byteLength?: number;
  decodeFailed?: boolean;
  error?: unknown;
}): {
  state: 'temporary_failure' | 'permanently_unavailable';
  failureKind: AudioFetchFailureKind;
} {
  if (params.decodeFailed) {
    return { state: 'permanently_unavailable', failureKind: 'decode_error' };
  }
  if (typeof params.status === 'number') {
    if (params.status === 404 || params.status === 410 || params.status === 403) {
      return { state: 'permanently_unavailable', failureKind: 'http_permanent' };
    }
    if (params.status >= 500 || params.status === 408 || params.status === 429) {
      return { state: 'temporary_failure', failureKind: 'http_transient' };
    }
    if (params.status >= 400) {
      return { state: 'permanently_unavailable', failureKind: 'http_permanent' };
    }
  }
  if (typeof params.contentType === 'string') {
    const ct = params.contentType.toLowerCase();
    if (!ct.includes('audio') && !ct.includes('octet-stream')) {
      return { state: 'permanently_unavailable', failureKind: 'invalid_media' };
    }
  }
  if (typeof params.byteLength === 'number' && params.byteLength === 0) {
    return { state: 'permanently_unavailable', failureKind: 'invalid_media' };
  }
  return { state: 'temporary_failure', failureKind: 'network' };
}

export const AUDIO_ASSET_SLOTS: Record<DoorVoiceLine010, string> = {
  nao: resolveRuntimeAssetUrl('/assets/runtime/audio/voice_010_nao.mp3'),
  chega: resolveRuntimeAssetUrl('/assets/runtime/audio/voice_010_chega.mp3'),
  eu_avisei: resolveRuntimeAssetUrl('/assets/runtime/audio/voice_010_eu_avisei.mp3'),
};

export const RECORDED_AUDIO_ASSETS: Record<RecordedAudioAssetKey, string> = {
  ambience_rain_street: resolveRuntimeAssetUrl('/assets/runtime/audio/ambience_rain_street.mp3'),
  ambience_rain_window: resolveRuntimeAssetUrl('/assets/runtime/audio/ambience_rain_window.mp3'),
  music_portal1_contemplative: resolveRuntimeAssetUrl('/assets/runtime/audio/music_portal1_contemplative.mp3'),
  music_portal1_cellar: resolveRuntimeAssetUrl('/assets/runtime/audio/music_portal1_cellar.mp3'),
  sfx_coffee_pour: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_coffee_pour.mp3'),
  sfx_hand_grinder: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_hand_grinder.mp3'),
  sfx_porcelain_contact: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_porcelain_contact.mp3'),
  sfx_wood_creak: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_wood_creak.mp3'),
  sfx_page_turn: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_page_turn.mp3'),
  sfx_silver_touch: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_silver_touch.mp3'),
  sfx_cloth_gather: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_cloth_gather.mp3'),
  sfx_cloth_fold: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_cloth_fold.mp3'),
  sfx_sugar_stir: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_sugar_stir.mp3'),
  sfx_porcelain_crack_006: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_porcelain_crack_006.mp3'),
  sfx_cork_pop: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_cork_pop.mp3'),
  sfx_cork_seat: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_cork_seat.mp3'),
  sfx_glass_wood: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_glass_wood.mp3'),
  sfx_knife_lift: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_knife_lift.mp3'),
  sfx_knife_store: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_knife_store.mp3'),
  sfx_knife_sharpen: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_knife_sharpen.mp3'),
  sfx_footstep_wood: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_footstep_wood.mp3'),
  sfx_footstep_stone: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_footstep_stone.mp3'),
  sfx_footstep_wet: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_footstep_wet.mp3'),
  sfx_footstep_sand: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_footstep_sand.mp3'),
  sfx_cellar_drop: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_cellar_drop.mp3'),
  sfx_vinyl_needle_lift: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_vinyl_needle_lift.mp3'),
  sfx_chalk_write: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_chalk_write.mp3'),
  sfx_lantern_soft: resolveRuntimeAssetUrl('/assets/runtime/audio/sfx_lantern_soft.mp3'),
};

/**
 * Pure per-track fallback resolver (Items 14–15):
 * Determines whether the currently required rain or music track is actually loaded,
 * ensuring a partial load failure falls back cleanly to procedural synthesis ONLY for
 * the missing track without ever doubling a loaded track.
 */
export function resolveAudioFallbackMix(params: {
  env: AcousticEnvironment;
  musicalMood: MusicalMood;
  ruptureMusicLayer: 0 | 1 | 2;
  rainStreetLoaded: boolean;
  rainWindowLoaded: boolean;
  musicContemplativeLoaded: boolean;
  musicCellarLoaded: boolean;
}): {
  requiredRainTrack: 'street' | 'window' | 'none';
  useProceduralRain: boolean;
  requiredMusicTrack: 'contemplative' | 'cellar' | 'none';
  useProceduralMusic: boolean;
} {
  const requiredRainTrack: 'street' | 'window' | 'none' =
    params.env === 'desert' ? 'none' : params.env === 'street' ? 'street' : 'window';

  const useProceduralRain =
    requiredRainTrack === 'none'
      ? false
      : requiredRainTrack === 'street'
        ? !params.rainStreetLoaded
        : !params.rainWindowLoaded;

  const musicSilentEnv =
    params.env === 'street' || params.env === 'desert' || params.env === 'home';
  const needsCellar =
    params.env === 'cellar' ||
    params.musicalMood === 'aproximacao_porao' ||
    params.musicalMood === 'manifestacao' ||
    params.ruptureMusicLayer >= 1;

  const requiredMusicTrack: 'contemplative' | 'cellar' | 'none' = musicSilentEnv
    ? 'none'
    : needsCellar
      ? 'cellar'
      : 'contemplative';

  const useProceduralMusic =
    requiredMusicTrack === 'none'
      ? false
      : requiredMusicTrack === 'cellar'
        ? !params.musicCellarLoaded
        : !params.musicContemplativeLoaded;

  return {
    requiredRainTrack,
    useProceduralRain,
    requiredMusicTrack,
    useProceduralMusic,
  };
}

/**
 * Explicit registry of audio assets (kept transparent alongside PROVISIONAL_ART_ASSETS).
 * Item 14: The offline-rendered MP3 loops and foley files currently shipped in
 * `/assets/runtime/audio/` are explicitly tracked as provisional offline renders
 * awaiting substitution by external real acoustic/instrumental recordings.
 */
export const PROVISIONAL_AUDIO_ASSETS: readonly ProvisionalAudioAssetEntry[] = [
  {
    key: 'nigredo_main_theme',
    context: 'Tema gótico principal do Portal I (piano com feltro e violoncelo em Ré dórico/menor + variação do porão)',
    status: 'procedural_provisional',
    currentImplementation:
      'Renderizações instrumentais provisórias offline (/assets/runtime/audio/music_portal1_contemplative.mp3 e music_portal1_cellar.mp3) com fallback por faixa individual para Web Audio — aguardando gravação instrumental real externa',
  },
  {
    key: 'portal1_rain_ambience',
    context: 'Ambiência contínua de chuva na rua e chuva abafada na vidraça da cafeteria (loops estendidos de 36s sem costura audível)',
    status: 'procedural_provisional',
    currentImplementation:
      'Loops contínuos provisórios de 36s renderizados offline (/assets/runtime/audio/ambience_rain_street.mp3 e ambience_rain_window.mp3) com fallback individual por faixa — aguardando gravação acústica real externa',
  },
  {
    key: 'portal1_foley_sfx',
    context: 'Foley material da cafeteria (servir café, moedor manual, porcelana, trinca 006, prata, açúcar/colher, madeira, virar página, giz e lamparina)',
    status: 'procedural_provisional',
    currentImplementation:
      'Foley físico provisório renderizado offline (/assets/runtime/audio/sfx_*.mp3) com fallback automático por arquivo — aguardando gravação acústica real externa',
  },
  {
    key: 'portal1_surface_footsteps',
    context: 'Passos diferenciados por superfície (tábuas de madeira da cafeteria, pedra do porão, pavimento molhado exterior e areia do prólogo) e gota isolada do porão',
    status: 'procedural_provisional',
    currentImplementation:
      'Renderizações offline provisórias por superfície (sfx_footstep_wood/stone/wet/sand.mp3 e sfx_cellar_drop.mp3) com fallback para síntese Web Audio diferenciada — aguardando gravações acústicas reais',
  },
  {
    key: 'portal1_departure_material_foley',
    context: 'Foley dedicado das despedidas e objetos (atrito e dobra de pano bordô, abertura e encaixe de rolha de cortiça, peso do frasco de vidro sobre madeira, elevação/recolhimento/deslize da faca, levantamento de agulha da vitrola)',
    status: 'procedural_provisional',
    currentImplementation:
      'Renderizações offline provisórias dedicadas por gesto material (sfx_cloth_gather/fold.mp3, sfx_cork_pop/seat.mp3, sfx_glass_wood.mp3, sfx_knife_lift/store/sharpen.mp3, sfx_vinyl_needle_lift.mp3) com fallback Web Audio — aguardando gravações acústicas reais',
  },
  {
    key: 'voice_010_nao',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Não.”',
    status: 'procedural_provisional',
    currentImplementation: 'Arquivo vocal pt-BR provisório (/assets/runtime/audio/voice_010_nao.mp3) com fallback automático para síntese acústica — aguardando gravação em estúdio',
  },
  {
    key: 'voice_010_chega',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Chega.”',
    status: 'procedural_provisional',
    currentImplementation: 'Arquivo vocal pt-BR provisório (/assets/runtime/audio/voice_010_chega.mp3) com fallback automático para síntese acústica — aguardando gravação em estúdio',
  },
  {
    key: 'voice_010_eu_avisei',
    context: 'Xícara 010 — Voz cansada atrás da porta baixa: “Eu avisei.”',
    status: 'procedural_provisional',
    currentImplementation: 'Arquivo vocal pt-BR provisório (/assets/runtime/audio/voice_010_eu_avisei.mp3) com fallback automático para síntese acústica — aguardando gravação em estúdio',
  },
];

const DOOR_VOICE_010_TEXT: Record<DoorVoiceLine010, string> = {
  nao: 'Não.',
  chega: 'Chega.',
  eu_avisei: 'Eu avisei.',
};

export class CafeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private textSfxGain: GainNode | null = null;

  private rainFilter: BiquadFilterNode | null = null;
  private recordedRainFilter: BiquadFilterNode | null = null;
  private currentRainFilterHz = resolveRainFilterHzForEnvironment('street');
  private currentRecordedRainFilterHz = resolveRainFilterHzForEnvironment('street');
  private rainLevelGain: GainNode | null = null;
  private windLevelGain: GainNode | null = null;
  private roomToneGain: GainNode | null = null;
  private cellarEchoGain: GainNode | null = null;

  private motifTimer: number | null = null;
  private cellarDropTimer: number | null = null;
  private homeAmbienceTimer: number | null = null;
  private vinylLoopTimer: number | null = null;
  private vinylLoopActive = false;
  private vinylStepIndex = 0;
  private vinylBusGain: GainNode | null = null;
  private vinylActiveSources = new Set<AudioScheduledSourceNode>();
  private vinylScheduledLogicalCount = 0;
  private vinylInterruptGeneration = 0;
  private pendingTraversalCueCancels = new Set<() => void>();
  private pendingTransientCueCancels = new Set<() => void>();
  private lastFootstepSurface: FootstepSurface | null = null;
  private footstepHistory: FootstepSurface[] = [];
  private motifPhraseIndex = 0;
  private homeCueIndex = 0;

  private isMuted = false;
  private isPaused = false;
  private isTextSfxMuted = false;
  private isStarted = false;
  private voiceDuckingActive = false;
  private voiceDuckTimer: number | null = null;
  private studioVoiceBuffers = new Map<DoorVoiceLine010, AudioBuffer | null>();
  private studioVoiceRawBytes = new Map<DoorVoiceLine010, ArrayBuffer | null>();
  private studioVoiceChecked = new Set<DoorVoiceLine010>();
  private studioVoiceInFlight = new Map<DoorVoiceLine010, Promise<AudioBuffer | null>>();

  // Etapa 6 / V44 Item 27: Recorded audio buffers & recoverable load-state tracker
  private recordedBuffers = new Map<RecordedAudioAssetKey, AudioBuffer | null>();
  private recordedRawBytes = new Map<RecordedAudioAssetKey, ArrayBuffer | null>();
  private recordedChecked = new Set<RecordedAudioAssetKey>();
  private recordedLoadRecords = new Map<RecordedAudioAssetKey, RecordedAudioLoadRecord>();
  private recordedInFlight = new Map<RecordedAudioAssetKey, Promise<AudioBuffer | null>>();

  private recordedRainStreetGain: GainNode | null = null;
  private recordedRainWindowGain: GainNode | null = null;
  private recordedRainStreetLoaded = false;
  private recordedRainWindowLoaded = false;
  private recordedRainBootstrapped = false;

  private recordedMusicContemplativeGain: GainNode | null = null;
  private recordedMusicCellarGain: GainNode | null = null;
  private recordedMusicContemplativeLoaded = false;
  private recordedMusicCellarLoaded = false;
  private recordedMusicBootstrapped = false;

  private currentEnv: AcousticEnvironment = 'street';
  private morningVariation: MorningAudioVariation = '001';
  private musicalMood: MusicalMood = 'convivencia';
  private ruptureMusicLayer: 0 | 1 | 2 = 0;
  private lastTextBlipMs = 0;

  private masterVolume = DEFAULT_GLOBAL_SETTINGS.masterVolume;
  private channelEnabled: AudioChannelEnabledMap = {
    ambience: true,
    music: true,
    sfx: true,
    voice: true,
    textSfx: true,
  };

  private volumes: AudioVolumes = {
    ambience: 0.75,
    music: 0.42,
    sfx: 0.85,
    voice: 0.78,
    textSfx: 0.52,
  };

  private getEffectiveMasterGain(): number {
    if (this.isMuted || this.isPaused || this.masterVolume <= 0.001) return 0;
    return this.masterVolume * 0.88;
  }

  private getEffectiveChannelGain(channel: AudioChannelKey): number {
    if (!this.channelEnabled[channel]) return 0;
    if (channel === 'textSfx' && this.isTextSfxMuted) return 0;
    return this.volumes[channel];
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.getEffectiveMasterGain();
      this.masterGain.connect(this.ctx.destination);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.getEffectiveChannelGain('ambience');
      this.ambienceGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.getEffectiveChannelGain('music');
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.getEffectiveChannelGain('sfx');
      this.sfxGain.connect(this.masterGain);

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.getEffectiveChannelGain('voice');
      this.voiceGain.connect(this.masterGain);

      this.textSfxGain = this.ctx.createGain();
      this.textSfxGain.gain.value = this.getEffectiveChannelGain('textSfx');
      this.textSfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended' && !this.isPaused) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private isAudioOutputBlocked(): boolean {
    return this.isMuted || this.isPaused || this.masterVolume <= 0.001;
  }

  /**
   * Unified effective spoken-voice output level [0..1] honoring global mute, pause,
   * masterVolume, voiceEnabled toggle, and voiceVolume slider across ALL narration & voice paths (§1).
   */
  public getEffectiveVoiceOutputLevel(): number {
    if (this.isAudioOutputBlocked()) return 0;
    const channelGain = this.getEffectiveChannelGain('voice');
    if (channelGain <= 0.001) return 0;
    return Math.max(0, Math.min(1, this.masterVolume * channelGain));
  }

  /**
   * Audit snapshot of all effective channel levels for runtime diagnostics & unit tests (§1).
   */
  public getAudioAuditState(): {
    paused: boolean;
    muted: boolean;
    masterEffective: number;
    ambienceEffective: number;
    musicEffective: number;
    sfxEffective: number;
    voiceEffective: number;
    textSfxEffective: number;
  } {
    const master = this.getEffectiveMasterGain();
    if (master <= 0.001) {
      return {
        paused: this.isPaused,
        muted: this.isMuted,
        masterEffective: 0,
        ambienceEffective: 0,
        musicEffective: 0,
        sfxEffective: 0,
        voiceEffective: 0,
        textSfxEffective: 0,
      };
    }
    return {
      paused: this.isPaused,
      muted: this.isMuted,
      masterEffective: master,
      ambienceEffective: master * this.getEffectiveChannelGain('ambience'),
      musicEffective: master * this.getEffectiveChannelGain('music'),
      sfxEffective: master * this.getEffectiveChannelGain('sfx'),
      voiceEffective: master * this.getEffectiveChannelGain('voice'),
      textSfxEffective: master * this.getEffectiveChannelGain('textSfx'),
    };
  }

  private activeNarrationId = 0;

  /**
   * Stops any active spoken narration cleanly and releases voice ducking.
   */
  public stopNarration(): void {
    this.activeNarrationId += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted speechSynthesis environments
      }
    }
    this.setVoiceDucking(false);
  }

  /**
   * Attempts native speechSynthesis pause while preserving the active utterance.
   * Returns true only when the browser actually enters the paused state; callers
   * can fall back to paragraph-level resume when unsupported.
   */
  public pauseNarration(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      const synth = window.speechSynthesis;
      if (!synth.speaking) return false;
      if (!synth.paused) {
        synth.pause();
      }
      this.setVoiceDucking(false);
      return Boolean(synth.paused);
    } catch {
      this.setVoiceDucking(false);
      return false;
    }
  }

  /**
   * Attempts native speechSynthesis resume from a paused utterance.
   * Returns true when narration resumed cleanly; returns false if the caller
   * should restart from the last started paragraph.
   */
  public resumeNarration(): boolean {
    const effectiveVol = this.getEffectiveVoiceOutputLevel();
    if (effectiveVol <= 0.01) return false;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      const synth = window.speechSynthesis;
      if (!synth.paused) return false;
      synth.resume();
      const active = Boolean(synth.speaking && !synth.paused);
      if (active) {
        this.setVoiceDucking(true);
      }
      return active;
    } catch {
      return false;
    }
  }

  public isNarrationPaused(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      return Boolean(window.speechSynthesis.paused);
    } catch {
      return false;
    }
  }

  /**
   * Centralized spoken narration channel (used by Prologue & Anatomia do Invisível reader).
   * Strictly obeys pause, global mute, masterVolume, voiceEnabled, and voiceVolume.
   */
  public speakNarration(
    text: string,
    options?: {
      lang?: string;
      rate?: number;
      pitch?: number;
      onStart?: () => void;
      onEnd?: () => void;
    }
  ): boolean {
    this.stopNarration();
    const narrationToken = this.activeNarrationId;
    const effectiveVol = this.getEffectiveVoiceOutputLevel();
    if (effectiveVol <= 0.01) return false;
    const clean = text.trim();
    if (!clean) return false;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = options?.lang ?? 'pt-BR';
      utterance.rate = options?.rate ?? 0.88;
      utterance.pitch = options?.pitch ?? 0.86;
      utterance.volume = Math.max(0, Math.min(1, effectiveVol));
      utterance.onstart = () => {
        if (this.activeNarrationId !== narrationToken) return;
        this.setVoiceDucking(true);
        options?.onStart?.();
      };
      utterance.onend = () => {
        if (this.activeNarrationId !== narrationToken) return;
        this.setVoiceDucking(false);
        options?.onEnd?.();
      };
      utterance.onerror = () => {
        if (this.activeNarrationId !== narrationToken) return;
        this.setVoiceDucking(false);
        options?.onEnd?.();
      };
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      this.setVoiceDucking(false);
      return false;
    }
  }

  /**
   * Architectural hook for future rupture score transformations (Nigredo campaign scope).
   */
  public setRuptureMusicLayer(level: 0 | 1 | 2): void {
    this.ruptureMusicLayer = level;
    this.updateRecordedMusicMix();
  }

  public setMusicalMood(mood: MusicalMood): void {
    this.musicalMood = mood;
    this.updateRecordedMusicMix();
  }

  public getMusicalMood(): MusicalMood {
    return this.musicalMood;
  }

  /**
   * Etapa 6 / V44 Item 27: Non-blocking recorded buffer loader with explicit load state machine.
   * - Distinguishes `loaded`, `loading`, `temporary_failure`, and `permanently_unavailable`.
   * - Temporary network/5xx failures are NOT permanently cached for the entire session:
   *   bounded retries (`MAX_AUDIO_LOAD_RETRIES`) with cooldown allow clean recovery on
   *   subsequent preload/transition calls while preserving procedural fallbacks during outages.
   * - Once recovered, subsequent events use the loaded buffer without interrupting active audio.
   */
  private async tryLoadRecordedAsset(
    key: RecordedAudioAssetKey,
    options?: { nowMs?: number; ignoreCooldown?: boolean }
  ): Promise<AudioBuffer | null> {
    const cachedBuffer = this.recordedBuffers.get(key);
    if (cachedBuffer) {
      return cachedBuffer;
    }

    const existing = this.recordedInFlight.get(key);
    if (existing) return existing;

    const record = this.recordedLoadRecords.get(key) ?? {
      state: 'idle' as RecordedAudioLoadState,
      attempts: 0,
      lastFailureKind: null,
      nextRetryAtMs: 0,
    };

    if (record.state === 'permanently_unavailable') {
      return null;
    }

    const nowMs = options?.nowMs ?? Date.now();
    const hasRawBytes = Boolean(this.recordedRawBytes.get(key));
    if (!hasRawBytes && record.state === 'temporary_failure') {
      if (record.attempts >= MAX_AUDIO_LOAD_RETRIES) {
        return null;
      }
      if (!options?.ignoreCooldown && nowMs < record.nextRetryAtMs) {
        return null;
      }
    }

    if (!hasRawBytes && typeof fetch === 'undefined') return null;

    this.recordedLoadRecords.set(key, {
      ...record,
      state: 'loading',
    });

    const work = (async (): Promise<AudioBuffer | null> => {
      try {
        let rawBytes = this.recordedRawBytes.get(key) ?? null;
        if (!rawBytes) {
          this.recordedChecked.add(key);
          const attemptNumber = record.attempts + 1;
          let res: Response;
          try {
            res = await fetch(RECORDED_AUDIO_ASSETS[key]);
          } catch (err) {
            const cls = classifyAudioFetchFailure({ error: err });
            this.recordedLoadRecords.set(key, {
              state: cls.state,
              attempts: attemptNumber,
              lastFailureKind: cls.failureKind,
              nextRetryAtMs: nowMs + AUDIO_RETRY_BASE_COOLDOWN_MS * attemptNumber,
            });
            return null;
          }

          if (!res.ok) {
            const cls = classifyAudioFetchFailure({ status: res.status });
            this.recordedLoadRecords.set(key, {
              state: cls.state,
              attempts: attemptNumber,
              lastFailureKind: cls.failureKind,
              nextRetryAtMs:
                cls.state === 'temporary_failure'
                  ? nowMs + AUDIO_RETRY_BASE_COOLDOWN_MS * attemptNumber
                  : Number.POSITIVE_INFINITY,
            });
            if (cls.state === 'permanently_unavailable') {
              this.recordedRawBytes.set(key, null);
              this.recordedBuffers.set(key, null);
            }
            return null;
          }

          const contentType = res.headers.get('content-type') ?? '';
          const typeCheck = classifyAudioFetchFailure({ contentType });
          if (typeCheck.failureKind === 'invalid_media') {
            this.recordedLoadRecords.set(key, {
              state: 'permanently_unavailable',
              attempts: attemptNumber,
              lastFailureKind: 'invalid_media',
              nextRetryAtMs: Number.POSITIVE_INFINITY,
            });
            this.recordedRawBytes.set(key, null);
            this.recordedBuffers.set(key, null);
            return null;
          }

          try {
            rawBytes = await res.arrayBuffer();
          } catch (err) {
            const cls = classifyAudioFetchFailure({ error: err });
            this.recordedLoadRecords.set(key, {
              state: cls.state,
              attempts: attemptNumber,
              lastFailureKind: cls.failureKind,
              nextRetryAtMs: nowMs + AUDIO_RETRY_BASE_COOLDOWN_MS * attemptNumber,
            });
            return null;
          }

          if (!rawBytes || rawBytes.byteLength === 0) {
            this.recordedLoadRecords.set(key, {
              state: 'permanently_unavailable',
              attempts: attemptNumber,
              lastFailureKind: 'invalid_media',
              nextRetryAtMs: Number.POSITIVE_INFINITY,
            });
            this.recordedRawBytes.set(key, null);
            this.recordedBuffers.set(key, null);
            return null;
          }

          this.recordedRawBytes.set(key, rawBytes);
          this.recordedLoadRecords.set(key, {
            state: 'loaded',
            attempts: attemptNumber,
            lastFailureKind: null,
            nextRetryAtMs: 0,
          });
        }

        const ctx = this.ctx;
        if (!ctx) return null;

        try {
          const decoded = await ctx.decodeAudioData(rawBytes.slice(0));
          this.recordedBuffers.set(key, decoded);
          this.recordedLoadRecords.set(key, {
            state: 'loaded',
            attempts: Math.max(1, record.attempts),
            lastFailureKind: null,
            nextRetryAtMs: 0,
          });
          return decoded;
        } catch {
          this.recordedLoadRecords.set(key, {
            state: 'permanently_unavailable',
            attempts: Math.max(1, record.attempts),
            lastFailureKind: 'decode_error',
            nextRetryAtMs: Number.POSITIVE_INFINITY,
          });
          this.recordedRawBytes.set(key, null);
          this.recordedBuffers.set(key, null);
          return null;
        }
      } finally {
        this.recordedInFlight.delete(key);
      }
    })();

    this.recordedInFlight.set(key, work);
    return work;
  }

  public async preloadPortal1Audio(options?: {
    keys?: readonly RecordedAudioAssetKey[];
    nowMs?: number;
    ignoreCooldown?: boolean;
  }): Promise<Record<RecordedAudioAssetKey, boolean>> {
    const allKeys = Object.keys(RECORDED_AUDIO_ASSETS) as RecordedAudioAssetKey[];
    const targetKeys = options?.keys ?? allKeys;
    await Promise.all(
      targetKeys.map((k) =>
        this.tryLoadRecordedAsset(k, {
          nowMs: options?.nowMs,
          ignoreCooldown: options?.ignoreCooldown,
        })
      )
    );
    const status = {} as Record<RecordedAudioAssetKey, boolean>;
    allKeys.forEach((k) => {
      status[k] = Boolean(this.recordedBuffers.get(k) || this.recordedRawBytes.get(k));
    });
    return status;
  }

  private getActiveFallbackMix() {
    return resolveAudioFallbackMix({
      env: this.currentEnv,
      musicalMood: this.musicalMood,
      ruptureMusicLayer: this.ruptureMusicLayer,
      rainStreetLoaded: this.recordedRainStreetLoaded,
      rainWindowLoaded: this.recordedRainWindowLoaded,
      musicContemplativeLoaded: this.recordedMusicContemplativeLoaded,
      musicCellarLoaded: this.recordedMusicCellarLoaded,
    });
  }

  private getProceduralRainTarget(env: AcousticEnvironment): number {
    switch (env) {
      case 'desert':
        return 0.002;
      case 'street':
        return 0.145;
      case 'home':
        return 0.115;
      case 'interior':
        return 0.068;
      case 'cellar':
        return 0.018;
      case 'table':
      default:
        return 0.048;
    }
  }

  public getRecordedAudioStatus(): {
    recordedRainActive: boolean;
    recordedMusicActive: boolean;
    tracksLoaded: {
      ambience_rain_street: boolean;
      ambience_rain_window: boolean;
      music_portal1_contemplative: boolean;
      music_portal1_cellar: boolean;
    };
    activeFallback: ReturnType<typeof resolveAudioFallbackMix>;
    assets: Record<RecordedAudioAssetKey, 'decoded' | 'fetched' | 'fallback' | 'unchecked'>;
    loadStates: Record<RecordedAudioAssetKey, RecordedAudioLoadState>;
  } {
    const keys = Object.keys(RECORDED_AUDIO_ASSETS) as RecordedAudioAssetKey[];
    const assets = {} as Record<RecordedAudioAssetKey, 'decoded' | 'fetched' | 'fallback' | 'unchecked'>;
    const loadStates = {} as Record<RecordedAudioAssetKey, RecordedAudioLoadState>;
    for (const k of keys) {
      if (this.recordedBuffers.get(k)) assets[k] = 'decoded';
      else if (this.recordedRawBytes.get(k)) assets[k] = 'fetched';
      else if (this.recordedChecked.has(k)) assets[k] = 'fallback';
      else assets[k] = 'unchecked';

      const rec = this.recordedLoadRecords.get(k);
      loadStates[k] =
        this.recordedBuffers.get(k) || this.recordedRawBytes.get(k)
          ? 'loaded'
          : rec?.state ?? 'idle';
    }
    const activeFallback = this.getActiveFallbackMix();
    return {
      recordedRainActive: !activeFallback.useProceduralRain && (this.recordedRainStreetLoaded || this.recordedRainWindowLoaded),
      recordedMusicActive: !activeFallback.useProceduralMusic && (this.recordedMusicContemplativeLoaded || this.recordedMusicCellarLoaded),
      tracksLoaded: {
        ambience_rain_street: this.recordedRainStreetLoaded,
        ambience_rain_window: this.recordedRainWindowLoaded,
        music_portal1_contemplative: this.recordedMusicContemplativeLoaded,
        music_portal1_cellar: this.recordedMusicCellarLoaded,
      },
      activeFallback,
      assets,
      loadStates,
    };
  }

  /**
   * Computes non-doubling target gains for recorded rain and music loops based on environment & mood.
   */
  private computeRecordedRainTargets(env: AcousticEnvironment): { street: number; window: number } {
    switch (env) {
      case 'desert':
        return { street: 0.0, window: 0.0 };
      case 'street':
        return { street: 0.36, window: 0.02 };
      case 'interior':
        return { street: 0.03, window: 0.28 };
      case 'home':
        return { street: 0.06, window: 0.36 };
      case 'cellar':
        return { street: 0.0, window: 0.06 };
      case 'table':
      default:
        return { street: 0.02, window: 0.22 };
    }
  }

  private computeRecordedMusicTargets(): { contemplative: number; cellar: number } {
    if (
      this.currentEnv === 'street' ||
      this.currentEnv === 'desert' ||
      this.currentEnv === 'home' ||
      this.morningVariation === '006'
    ) {
      return { contemplative: 0, cellar: 0 };
    }
    const quietMorningScale =
      this.morningVariation === '010'
        ? 0.34
        : this.morningVariation === '009' || this.morningVariation === '013'
          ? 0.52
          : 1.0;
    const moodScale =
      this.musicalMood === 'permanencia' || this.musicalMood === 'despedida'
        ? 0.58
        : this.musicalMood === 'chegada'
          ? 0.78
          : 0.92;
    const useCellarTheme =
      this.currentEnv === 'cellar' ||
      this.musicalMood === 'aproximacao_porao' ||
      this.musicalMood === 'manifestacao' ||
      this.ruptureMusicLayer >= 1;
    if (useCellarTheme) {
      return {
        contemplative: 0.08 * quietMorningScale * moodScale,
        cellar: 0.42 * quietMorningScale * moodScale,
      };
    }
    return {
      contemplative: 0.44 * quietMorningScale * moodScale,
      cellar: 0.0,
    };
  }

  private updateRecordedRainMix(tau = 0.65): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const targets = this.computeRecordedRainTargets(this.currentEnv);
    const mix = this.getActiveFallbackMix();

    if (this.recordedRainStreetGain) {
      this.recordedRainStreetGain.gain.setTargetAtTime(
        mix.useProceduralRain ? 0.0 : targets.street,
        now,
        tau
      );
    }
    if (this.recordedRainWindowGain) {
      this.recordedRainWindowGain.gain.setTargetAtTime(
        mix.useProceduralRain ? 0.0 : targets.window,
        now,
        tau
      );
    }
    // Item 15: Per-track non-doubling — silence procedural rain ONLY when the required track is loaded.
    if (this.rainLevelGain) {
      const proceduralTarget = mix.useProceduralRain
        ? this.getProceduralRainTarget(this.currentEnv)
        : 0.0;
      this.rainLevelGain.gain.setTargetAtTime(proceduralTarget, now, 0.35);
    }
  }

  private updateRecordedMusicMix(tau = 0.85): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const targets = this.computeRecordedMusicTargets();
    const mix = this.getActiveFallbackMix();

    if (this.recordedMusicContemplativeGain) {
      this.recordedMusicContemplativeGain.gain.setTargetAtTime(
        mix.useProceduralMusic ? 0.0 : targets.contemplative,
        now,
        tau
      );
    }
    if (this.recordedMusicCellarGain) {
      this.recordedMusicCellarGain.gain.setTargetAtTime(
        mix.useProceduralMusic ? 0.0 : targets.cellar,
        now,
        tau
      );
    }
  }

  private activateRecordedAmbienceAndMusic(): void {
    if (!this.ctx || !this.ambienceGain || !this.musicGain) return;
    if (!this.recordedRainBootstrapped) {
      this.recordedRainBootstrapped = true;
      void Promise.all([
        this.tryLoadRecordedAsset('ambience_rain_street'),
        this.tryLoadRecordedAsset('ambience_rain_window'),
      ]).then(([streetBuf, windowBuf]) => {
        if (!this.ctx || !this.ambienceGain) return;
        const now = this.ctx.currentTime;
        // Part VI (Item 25): Route BOTH recorded rain tracks through a shared low-pass filter
        // synchronized with procedural `rainFilter` so architectural muffling is acoustically unified.
        if (!this.recordedRainFilter) {
          const rf = this.ctx.createBiquadFilter();
          rf.type = 'lowpass';
          rf.frequency.value = this.currentRecordedRainFilterHz;
          rf.Q.value = 0.7;
          rf.connect(this.ambienceGain);
          this.recordedRainFilter = rf;
        }
        const rainBus = this.recordedRainFilter;
        if (streetBuf) {
          const src = this.ctx.createBufferSource();
          src.buffer = streetBuf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          src.connect(g);
          g.connect(rainBus);
          src.start(now);
          this.recordedRainStreetGain = g;
          this.recordedRainStreetLoaded = true;
        }
        if (windowBuf) {
          const src = this.ctx.createBufferSource();
          src.buffer = windowBuf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          src.connect(g);
          g.connect(rainBus);
          src.start(now);
          this.recordedRainWindowGain = g;
          this.recordedRainWindowLoaded = true;
        }
        this.updateRecordedRainMix(0.8);
      });
    }

    if (!this.recordedMusicBootstrapped) {
      this.recordedMusicBootstrapped = true;
      void Promise.all([
        this.tryLoadRecordedAsset('music_portal1_contemplative'),
        this.tryLoadRecordedAsset('music_portal1_cellar'),
      ]).then(([contempBuf, cellarBuf]) => {
        if (!this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        if (contempBuf) {
          const src = this.ctx.createBufferSource();
          src.buffer = contempBuf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          src.connect(g);
          g.connect(this.musicGain);
          src.start(now);
          this.recordedMusicContemplativeGain = g;
          this.recordedMusicContemplativeLoaded = true;
        }
        if (cellarBuf) {
          const src = this.ctx.createBufferSource();
          src.buffer = cellarBuf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          src.connect(g);
          g.connect(this.musicGain);
          src.start(now);
          this.recordedMusicCellarGain = g;
          this.recordedMusicCellarLoaded = true;
        }
        this.updateRecordedMusicMix(1.1);
      });
    }

    // Warm up priority foley SFX buffers in background (Items 33–35)
    const sfxKeys = (Object.keys(RECORDED_AUDIO_ASSETS) as RecordedAudioAssetKey[]).filter((k) =>
      k.startsWith('sfx_')
    );
    sfxKeys.forEach((k) => {
      void this.tryLoadRecordedAsset(k);
    });
  }

  /**
   * Plays a decoded offline-rendered/recorded foley buffer once on the SFX bus (or custom target)
   * and returns true. Returns false if not yet decoded so the caller cleanly falls back to
   * WebAudio synthesis without EVER doubling recorded + synthesized sound.
   */
  private playRecordedSfxIfReady(
    key: RecordedAudioAssetKey,
    gainLevel = 0.52,
    rateJitter = 0.04,
    targetOverride?: AudioNode | null
  ): boolean {
    if (this.isAudioOutputBlocked()) return false;
    const target = targetOverride ?? this.getSfxTarget();
    if (!this.ctx || !target) return false;
    const buf = this.recordedBuffers.get(key);
    if (!buf) {
      if (!this.recordedChecked.has(key)) {
        void this.tryLoadRecordedAsset(key);
      }
      return false;
    }
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainLevel, now);
      src.connect(g);
      g.connect(target);
      src.start(now);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Clean pause/resume synchronization: silences master bus, suspends scheduled loops,
   * cancels active spoken voice utterances, and prevents audio firing while paused (§16).
   */
  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.setVoiceDucking(false);
    }
    if (paused && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors on restricted platforms
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveMasterGain(), this.ctx.currentTime, 0.06);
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

  /**
   * Acoustic coexistence gate (§2–§3): smoothly ducks music and rain whenever spoken
   * narration or Cup 010 vocal manifestations are active, and yields text-reveal SFX
   * so voice, text sound, and music never mask one another.
   */
  public setVoiceDucking(active: boolean): void {
    this.voiceDuckingActive = active;
    if (!active && this.voiceDuckTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.voiceDuckTimer);
      this.voiceDuckTimer = null;
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const musicDuck = active ? (this.morningVariation === '010' ? 0.16 : 0.28) : 1.0;
    const ambDuck = active ? 0.72 : 1.0;
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        this.getEffectiveChannelGain('music') * musicDuck,
        now,
        0.14
      );
    }
    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(
        this.getEffectiveChannelGain('ambience') * ambDuck,
        now,
        0.14
      );
    }
  }

  public isVoiceDuckingActive(): boolean {
    return this.voiceDuckingActive;
  }

  public setTextSfxMuted(muted: boolean): void {
    this.isTextSfxMuted = muted;
    this.channelEnabled.textSfx = !muted;
    if (this.textSfxGain && this.ctx) {
      this.textSfxGain.gain.setTargetAtTime(
        this.getEffectiveChannelGain('textSfx'),
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public getTextSfxMuted(): boolean {
    return this.isTextSfxMuted || !this.channelEnabled.textSfx;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.getEffectiveMasterGain(),
        this.ctx.currentTime,
        0.06
      );
    }
  }

  public getChannelEnabled(): AudioChannelEnabledMap {
    return { ...this.channelEnabled };
  }

  public setChannelEnabled(next: Partial<AudioChannelEnabledMap>): void {
    this.channelEnabled = {
      ambience: next.ambience ?? this.channelEnabled.ambience,
      music: next.music ?? this.channelEnabled.music,
      sfx: next.sfx ?? this.channelEnabled.sfx,
      voice: next.voice ?? this.channelEnabled.voice,
      textSfx: next.textSfx ?? this.channelEnabled.textSfx,
    };
    this.isTextSfxMuted = !this.channelEnabled.textSfx;
    if (!this.channelEnabled.voice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.syncLiveGainNodes();
  }

  /**
   * Applies all 6 independent audio categories (Master + 5 buses + per-channel toggles + global mute)
   * immediately without requiring any restart.
   */
  public applyAudioSettings(settings: GlobalUserSettings): void {
    this.isMuted = settings.muted;
    this.masterVolume = Math.max(0, Math.min(1, settings.masterVolume));
    this.volumes = {
      ambience: Math.max(0, Math.min(1, settings.ambienceVolume)),
      music: Math.max(0, Math.min(1, settings.musicVolume)),
      sfx: Math.max(0, Math.min(1, settings.sfxVolume)),
      voice: Math.max(0, Math.min(1, settings.voiceVolume)),
      textSfx: Math.max(0, Math.min(1, settings.textSfxVolume)),
    };
    this.channelEnabled = {
      ambience: settings.ambienceEnabled,
      music: settings.musicEnabled,
      sfx: settings.sfxEnabled,
      voice: settings.voiceEnabled,
      textSfx: settings.textSfxEnabled,
    };
    this.isTextSfxMuted = !settings.textSfxEnabled;

    const effective = computeEffectiveAudioLevels(settings, this.isPaused);
    if ((effective.master <= 0 || effective.voice <= 0) && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.syncLiveGainNodes();
  }

  private syncLiveGainNodes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const musicDuck = this.voiceDuckingActive ? (this.morningVariation === '010' ? 0.16 : 0.28) : 1.0;
    const ambDuck = this.voiceDuckingActive ? 0.72 : 1.0;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveMasterGain(), now, 0.06);
    }
    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(
        this.getEffectiveChannelGain('ambience') * ambDuck,
        now,
        0.08
      );
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        this.getEffectiveChannelGain('music') * musicDuck,
        now,
        0.08
      );
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.getEffectiveChannelGain('sfx'), now, 0.08);
    }
    if (this.voiceGain) {
      this.voiceGain.gain.setTargetAtTime(this.getEffectiveChannelGain('voice'), now, 0.08);
    }
    if (this.textSfxGain) {
      this.textSfxGain.gain.setTargetAtTime(this.getEffectiveChannelGain('textSfx'), now, 0.08);
    }
  }

  public getVolumes(): AudioVolumes {
    return { ...this.volumes, master: this.masterVolume };
  }

  /**
   * Recognizable original Nigredo Gothic café theme in D Dorian / D minor (§3).
   * Alternates a warm, melancholic A/B melodic motif across muted felt piano,
   * lyrical bowed cello counter-line, subtle distant chapel harmonium, and rare
   * celesta shimmer — avoiding oppressive sub-bass drones and leaving generous silences.
   */
  private scheduleNextNigredoMotif(): void {
    if (typeof window === 'undefined') return;
    if (this.motifTimer !== null) {
      window.clearTimeout(this.motifTimer);
    }
    const baseGapMs =
      this.musicalMood === 'permanencia'
        ? 11200
        : this.musicalMood === 'aproximacao_porao' || this.musicalMood === 'manifestacao'
          ? 9800
          : this.morningVariation === '009' || this.morningVariation === '010'
            ? 11600
            : 8400;
    const pauseMs = baseGapMs + Math.floor(Math.random() * 4400);
    this.motifTimer = window.setTimeout(() => {
      this.playNigredoMotifPhrase();
      this.scheduleNextNigredoMotif();
    }, pauseMs);
  }

  private playNigredoMotifPhrase(): void {
    // Item 15: Per-track check — yield procedural motifs ONLY when the currently required track is loaded
    const mix = this.getActiveFallbackMix();
    if (!mix.useProceduralMusic) return;
    if (
      this.isAudioOutputBlocked() ||
      !this.ctx ||
      !this.musicGain ||
      this.getEffectiveChannelGain('music') <= 0.01
    ) {
      return;
    }
    if (
      this.currentEnv === 'street' ||
      this.currentEnv === 'desert' ||
      this.currentEnv === 'home'
    ) {
      return;
    }
    // In 006, yield ambient score completely both during the stuck vinyl and throughout the silence after it stops (Item 12)
    if (this.morningVariation === '006') return;
    // While spoken narration or Cup 010 door voice speaks, defer new phrases to protect headroom
    if (this.voiceDuckingActive) return;

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.05;

    interface MotifNote {
      freq: number;
      offset: number;
      dur: number;
      amp: number;
      bell?: boolean;
      celloFreq?: number;
    }

    // Recognizable main Nigredo café theme (A: D4-F4-A4-G4-F4-E4-D4; B: A3-C4-E4-F4-E4-C4-D4)
    const themeA: MotifNote[] = [
      { freq: 293.66, offset: 0.0, dur: 2.4, amp: 0.042, celloFreq: 146.83 }, // D4 / D3
      { freq: 349.23, offset: 1.05, dur: 2.1, amp: 0.036 }, // F4
      { freq: 440.0, offset: 2.1, dur: 2.8, amp: 0.038, bell: true, celloFreq: 174.61 }, // A4 / F3
      { freq: 392.0, offset: 3.3, dur: 2.2, amp: 0.033 }, // G4
      { freq: 349.23, offset: 4.35, dur: 2.3, amp: 0.032, celloFreq: 130.81 }, // F4 / C3
      { freq: 329.63, offset: 5.45, dur: 2.6, amp: 0.031 }, // E4
      { freq: 293.66, offset: 6.7, dur: 4.1, amp: 0.037, bell: true, celloFreq: 146.83 }, // D4 / D3
    ];

    const themeB: MotifNote[] = [
      { freq: 220.0, offset: 0.0, dur: 2.5, amp: 0.036, celloFreq: 110.0 }, // A3 / A2
      { freq: 261.63, offset: 1.15, dur: 2.2, amp: 0.032 }, // C4
      { freq: 329.63, offset: 2.3, dur: 2.6, amp: 0.035, celloFreq: 130.81 }, // E4 / C3
      { freq: 349.23, offset: 3.55, dur: 2.8, amp: 0.036, bell: true }, // F4
      { freq: 329.63, offset: 4.8, dur: 2.3, amp: 0.031, celloFreq: 164.81 }, // E4 / E3
      { freq: 261.63, offset: 5.9, dur: 2.4, amp: 0.029 }, // C4
      { freq: 293.66, offset: 7.05, dur: 4.3, amp: 0.036, bell: true, celloFreq: 146.83 }, // D4 / D3
    ];

    const phraseBanks: Record<MorningAudioVariation, MotifNote[][]> = {
      '001': [themeA, themeB],
      '002': [
        [
          { freq: 293.66, offset: 0.0, dur: 2.4, amp: 0.036, celloFreq: 146.83 },
          { freq: 440.0, offset: 1.15, dur: 2.5, amp: 0.031, bell: true },
          { freq: 392.0, offset: 2.45, dur: 2.4, amp: 0.032, celloFreq: 196.0 },
          { freq: 349.23, offset: 3.7, dur: 2.6, amp: 0.031 },
          { freq: 329.63, offset: 4.9, dur: 3.9, amp: 0.03, bell: true, celloFreq: 146.83 },
        ],
        themeB,
      ],
      '003': [
        [
          { freq: 220.0, offset: 0.0, dur: 2.8, amp: 0.035, celloFreq: 110.0 },
          { freq: 293.66, offset: 1.3, dur: 2.5, amp: 0.033 },
          { freq: 261.63, offset: 2.6, dur: 2.6, amp: 0.03, celloFreq: 130.81 },
          { freq: 233.08, offset: 3.95, dur: 2.8, amp: 0.029 },
          { freq: 220.0, offset: 5.3, dur: 4.2, amp: 0.033, bell: true, celloFreq: 146.83 },
        ],
        themeA,
      ],
      '004': [themeA, themeB],
      '005': [themeB, themeA],
      '006': [
        [
          { freq: 220.0, offset: 0.0, dur: 3.2, amp: 0.027, celloFreq: 146.83 },
          { freq: 329.63, offset: 1.6, dur: 3.0, amp: 0.025 },
          { freq: 293.66, offset: 3.2, dur: 4.4, amp: 0.028, bell: true },
        ],
      ],
      '007': [
        [
          { freq: 196.0, offset: 0.0, dur: 3.0, amp: 0.031, celloFreq: 110.0 },
          { freq: 261.63, offset: 1.45, dur: 2.7, amp: 0.028 },
          { freq: 233.08, offset: 2.9, dur: 2.9, amp: 0.027, celloFreq: 116.54 },
          { freq: 220.0, offset: 4.35, dur: 4.2, amp: 0.03, celloFreq: 146.83 },
        ],
      ],
      '008': [
        // Intimate warm solo felt piano + gentle cello cadence
        [
          { freq: 293.66, offset: 0.0, dur: 2.8, amp: 0.036, celloFreq: 146.83 },
          { freq: 349.23, offset: 1.35, dur: 2.5, amp: 0.032 },
          { freq: 329.63, offset: 2.7, dur: 2.8, amp: 0.031, celloFreq: 130.81 },
          { freq: 261.63, offset: 4.15, dur: 2.9, amp: 0.029 },
          { freq: 220.0, offset: 5.6, dur: 4.4, amp: 0.032, celloFreq: 146.83 },
        ],
        themeB,
      ],
      '009': [
        // Spacious, hushed intervals honoring the empty adult chair
        [
          { freq: 220.0, offset: 0.0, dur: 4.0, amp: 0.023, celloFreq: 146.83 },
          { freq: 293.66, offset: 2.1, dur: 3.8, amp: 0.022, bell: true },
          { freq: 329.63, offset: 4.2, dur: 4.6, amp: 0.02 },
        ],
      ],
      '010': [
        // Very quiet open intervals keeping full vocal headroom for the low door
        [
          { freq: 220.0, offset: 0.0, dur: 3.8, amp: 0.016 },
          { freq: 261.63, offset: 2.2, dur: 4.2, amp: 0.015 },
        ],
      ],
      '011': [themeB, themeA],
      '012': [themeA, themeB],
      '013': [
        [
          { freq: 220.0, offset: 0.0, dur: 3.8, amp: 0.022 },
          { freq: 293.66, offset: 2.0, dur: 4.0, amp: 0.022 },
        ],
      ],
      '014': [themeA, themeB],
      '015': [themeB, themeA],
      '016': [themeB, themeA],
      '017': [themeA, themeB],
    };

    const phrases = phraseBanks[this.morningVariation] ?? [themeA, themeB];
    const phrase = phrases[this.motifPhraseIndex % phrases.length];
    this.motifPhraseIndex += 1;

    const moodAttenuation =
      this.musicalMood === 'permanencia' || this.musicalMood === 'despedida'
        ? 0.78
        : this.musicalMood === 'manifestacao' || this.musicalMood === 'aproximacao_porao'
          ? 0.86
          : 1.0;

    // 1. Lyrical Bowed Cello Counter-Line (warm mid-low cello 110–196Hz, never heavy sub-bass drone)
    for (const note of phrase) {
      if (!note.celloFreq) continue;
      const start = now + note.offset + 0.08;
      const dur = Math.max(2.2, note.dur + 0.6);
      const celloOsc = ctx.createOscillator();
      const celloOver = ctx.createOscillator();
      const celloFilter = ctx.createBiquadFilter();
      const celloGain = ctx.createGain();
      const overGain = ctx.createGain();

      celloOsc.type = 'sawtooth';
      celloOsc.frequency.value = note.celloFreq;
      celloOver.type = 'triangle';
      celloOver.frequency.value =
        this.ruptureMusicLayer >= 2 ? note.celloFreq * 1.414 : note.celloFreq * 1.498;
      overGain.gain.value = 0.28;

      celloFilter.type = 'lowpass';
      celloFilter.frequency.value = this.musicalMood === 'aproximacao_porao' ? 250 : 340;
      celloFilter.Q.value = 0.8;

      const peak = 0.017 * moodAttenuation;
      celloGain.gain.setValueAtTime(0.0003, start);
      celloGain.gain.exponentialRampToValueAtTime(peak, start + 0.75);
      celloGain.gain.exponentialRampToValueAtTime(0.0003, start + dur);

      celloOsc.connect(celloFilter);
      celloOver.connect(overGain);
      overGain.connect(celloFilter);
      celloFilter.connect(celloGain);
      celloGain.connect(this.musicGain);

      celloOsc.start(start);
      celloOver.start(start);
      celloOsc.stop(start + dur + 0.1);
      celloOver.stop(start + dur + 0.1);
    }

    // 2. Gentle Distant Chapel Harmonium Breath (only on arrival/manifestation or every 2nd phrase, never in 010)
    if (
      this.morningVariation !== '010' &&
      (this.musicalMood === 'chegada' ||
        this.musicalMood === 'manifestacao' ||
        this.motifPhraseIndex % 2 === 0)
    ) {
      const harmoniumChord = [146.83, 220.0, 293.66]; // Warm open D5 voicing
      harmoniumChord.forEach((hz, idx) => {
        const orgOsc = ctx.createOscillator();
        const orgFilter = ctx.createBiquadFilter();
        const orgGain = ctx.createGain();
        orgOsc.type = 'sine';
        orgOsc.frequency.value = hz;
        orgFilter.type = 'lowpass';
        orgFilter.frequency.value = 480;
        const peak = (idx === 1 ? 0.009 : 0.0065) * moodAttenuation;
        orgGain.gain.setValueAtTime(0.0003, now + 0.4);
        orgGain.gain.exponentialRampToValueAtTime(peak, now + 2.3);
        orgGain.gain.exponentialRampToValueAtTime(0.0003, now + 7.4);
        orgOsc.connect(orgFilter);
        orgFilter.connect(orgGain);
        orgGain.connect(this.musicGain!);
        orgOsc.start(now + 0.4);
        orgOsc.stop(now + 7.6);
      });
    }

    const startCutoff =
      this.morningVariation === '002'
        ? 1120
        : this.musicalMood === 'aproximacao_porao'
          ? 700
          : 940;

    // 3. Warm Felt Piano Melody + Rare Delicate Celesta Shimmer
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
      filter.frequency.exponentialRampToValueAtTime(340, start + note.dur);

      const harmGain = ctx.createGain();
      harmGain.gain.value = this.morningVariation === '002' ? 0.21 : 0.16;

      gain.gain.setValueAtTime(0.0004, start);
      gain.gain.exponentialRampToValueAtTime(note.amp * moodAttenuation, start + 0.045);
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

      if (note.bell && this.musicalMood !== 'aproximacao_porao' && this.morningVariation !== '010') {
        const bellOsc = ctx.createOscillator();
        const bellGain = ctx.createGain();
        bellOsc.type = 'sine';
        bellOsc.frequency.value = note.freq * 2;
        bellGain.gain.setValueAtTime(0.0003, start + 0.02);
        bellGain.gain.exponentialRampToValueAtTime(0.009 * moodAttenuation, start + 0.055);
        bellGain.gain.exponentialRampToValueAtTime(0.0003, start + 1.9);
        bellOsc.connect(bellGain);
        bellGain.connect(this.musicGain);
        bellOsc.start(start + 0.02);
        bellOsc.stop(start + 1.95);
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
        if (!this.playRecordedSfxIfReady('sfx_cellar_drop', 0.28, 0.08, this.cellarEchoGain)) {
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
      }
      this.scheduleNextCellarDrop();
    }, waitMs);
  }

  private scheduleNextHomeAmbienceCue(): void {
    if (typeof window === 'undefined') return;
    if (this.homeAmbienceTimer !== null) {
      window.clearTimeout(this.homeAmbienceTimer);
    }
    // Cozy domestic rhythm with subtle raindrop patters against the apartment window (5–9.5s)
    const waitMs = 5000 + Math.floor(Math.random() * 4500);
    this.homeAmbienceTimer = window.setTimeout(() => {
      if (
        !this.isAudioOutputBlocked() &&
        this.ctx &&
        this.ambienceGain &&
        this.currentEnv === 'home'
      ) {
        const now = this.ctx.currentTime;
        const cueType = this.homeCueIndex % 4;
        this.homeCueIndex += 1;

        if (cueType === 0 || cueType === 2) {
          // Soft clustered raindrops pattering against the wet apartment windowpane
          const dropCount = cueType === 0 ? 3 : 2;
          for (let d = 0; d < dropCount; d++) {
            const offset = d * (0.11 + Math.random() * 0.16);
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            const base = 540 + Math.random() * 340;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base, now + offset);
            osc.frequency.exponentialRampToValueAtTime(base * 0.68, now + offset + 0.055);
            filter.type = 'bandpass';
            filter.frequency.value = base * 1.1;
            filter.Q.value = 1.6;
            const peak = 0.022 + Math.random() * 0.014;
            g.gain.setValueAtTime(0.0003, now + offset);
            g.gain.exponentialRampToValueAtTime(peak, now + offset + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0003, now + offset + 0.11);
            osc.connect(filter);
            filter.connect(g);
            g.connect(this.ambienceGain);
            osc.start(now + offset);
            osc.stop(now + offset + 0.13);
          }
        } else if (cueType === 1) {
          // Soft distant nocturnal tone drifting over wet city roofs (non-café)
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(196.0, now);
          osc.frequency.linearRampToValueAtTime(194.2, now + 3.4);
          filter.type = 'lowpass';
          filter.frequency.value = 360;
          g.gain.setValueAtTime(0.0003, now);
          g.gain.exponentialRampToValueAtTime(0.014, now + 1.2);
          g.gain.exponentialRampToValueAtTime(0.0003, now + 3.6);
          osc.connect(filter);
          filter.connect(g);
          g.connect(this.ambienceGain);
          osc.start(now);
          osc.stop(now + 3.7);
        } else {
          // Subtle domestic wooden floor / furniture settle in quiet room
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(118, now);
          osc.frequency.exponentialRampToValueAtTime(84, now + 0.24);
          filter.type = 'bandpass';
          filter.frequency.value = 180;
          filter.Q.value = 2.4;
          g.gain.setValueAtTime(0.0003, now);
          g.gain.exponentialRampToValueAtTime(0.012, now + 0.035);
          g.gain.exponentialRampToValueAtTime(0.0003, now + 0.28);
          osc.connect(filter);
          filter.connect(g);
          g.connect(this.ambienceGain);
          osc.start(now);
          osc.stop(now + 0.3);
        }
      }
      this.scheduleNextHomeAmbienceCue();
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

    const initialRainHz = resolveRainFilterHzForEnvironment(initialEnv);
    this.currentRainFilterHz = initialRainHz;
    this.currentRecordedRainFilterHz = initialRainHz;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = initialRainHz;
    rainFilter.Q.value = 0.7;
    this.rainFilter = rainFilter;

    if (!this.recordedRainFilter) {
      const recFilter = ctx.createBiquadFilter();
      recFilter.type = 'lowpass';
      recFilter.frequency.value = initialRainHz;
      recFilter.Q.value = 0.7;
      recFilter.connect(this.ambienceGain);
      this.recordedRainFilter = recFilter;
    }

    const rainLevel = ctx.createGain();
    rainLevel.gain.value =
      initialEnv === 'desert'
        ? 0.002
        : initialEnv === 'street'
          ? 0.145
          : initialEnv === 'interior'
            ? 0.068
            : initialEnv === 'home'
              ? 0.115
              : initialEnv === 'cellar'
                ? 0.018
                : 0.048;
    this.rainLevelGain = rainLevel;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainLevel);
    rainLevel.connect(this.ambienceGain);
    rainSource.start();

    // 2. Cold Morning Street / Desert / Distant Night Wind Layer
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
      initialEnv === 'desert'
        ? 0.125
        : initialEnv === 'street'
          ? 0.05
          : initialEnv === 'home'
            ? 0.008
            : 0.004;
    this.windLevelGain = windLevel;

    windSource.connect(windFilter);
    windFilter.connect(windLevel);
    windLevel.connect(this.ambienceGain);
    windSource.start();

    // 3. Sheltered Wooden Café Room Tone (subdued in domestic 'home' so café ambience is not reused)
    const roomOsc = ctx.createOscillator();
    roomOsc.type = 'sine';
    roomOsc.frequency.value = 73.42;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 130;
    const roomGain = ctx.createGain();
    roomGain.gain.value = initialEnv === 'street' ? 0.001 : initialEnv === 'home' ? 0.002 : 0.012;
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
    this.scheduleNextHomeAmbienceCue();
    this.activateRecordedAmbienceAndMusic();
  }

  private setUnifiedRainFilterFrequency(hz: number, tau: number): void {
    const clampedHz = Math.max(120, Math.min(8000, Math.round(hz)));
    this.currentRainFilterHz = clampedHz;
    this.currentRecordedRainFilterHz = clampedHz;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.rainFilter) {
      this.rainFilter.frequency.setTargetAtTime(clampedHz, now, tau);
    }
    if (this.recordedRainFilter) {
      this.recordedRainFilter.frequency.setTargetAtTime(clampedHz, now, tau);
    }
  }

  public getUnifiedRainFilterDiagnostics(): {
    proceduralHz: number;
    recordedHz: number;
    env: AcousticEnvironment;
  } {
    return {
      proceduralHz: this.currentRainFilterHz,
      recordedHz: this.currentRecordedRainFilterHz,
      env: this.currentEnv,
    };
  }

  public setAcousticEnvironment(env: AcousticEnvironment): void {
    this.currentEnv = env;
    const targetRainHz = resolveRainFilterHzForEnvironment(env);
    this.setUnifiedRainFilterFrequency(targetRainHz, 0.65);
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.65;

    const mix = this.getActiveFallbackMix();
    this.updateRecordedRainMix(tau);
    this.updateRecordedMusicMix(0.9);

    if (this.rainFilter && this.rainLevelGain && this.windLevelGain && this.roomToneGain) {
      const rainTarget = mix.useProceduralRain ? this.getProceduralRainTarget(env) : 0;
      if (env === 'desert') {
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.125, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.004, now, tau);
      } else if (env === 'street') {
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.052, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.001, now, tau);
      } else if (env === 'home') {
        // Domestic sanctuary: clearly audible cozy rain against the apartment windowpane, soft night air
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.014, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.002, now, tau);
      } else if (env === 'interior') {
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.004, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.012, now, tau);
      } else if (env === 'cellar') {
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.001, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.02, now, tau);
      } else {
        this.rainLevelGain.gain.setTargetAtTime(rainTarget, now, tau);
        this.windLevelGain.gain.setTargetAtTime(0.002, now, tau);
        this.roomToneGain.gain.setTargetAtTime(0.014, now, tau);
      }
    }

    if (this.cellarEchoGain) {
      this.cellarEchoGain.gain.setTargetAtTime(env === 'cellar' ? 0.85 : 0.0, now, tau);
    }
  }

  /**
   * Part VI (Item 24): Smoothly opens the unified rain filter and presence as the player
   * approaches an exterior doorway threshold before crossing out onto the rainy street.
   */
  public applyDepartureThresholdRainPresence(
    env: AcousticEnvironment,
    thresholdOpenness: number
  ): void {
    const open = Math.max(0, Math.min(1, thresholdOpenness));
    if (this.currentEnv !== env) {
      this.setAcousticEnvironment(env);
    }
    const baseHz = resolveRainFilterHzForEnvironment(env);
    const streetHz = resolveRainFilterHzForEnvironment('street');
    const blendedHz = baseHz + (streetHz - baseHz) * open * 0.65;
    this.setUnifiedRainFilterFrequency(blendedHz, 0.42);
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.42;
    if (env === 'interior' && open > 0.01) {
      const mix = this.getActiveFallbackMix();
      if (this.rainLevelGain && mix.useProceduralRain) {
        const baseRain = this.getProceduralRainTarget('interior');
        this.rainLevelGain.gain.setTargetAtTime(baseRain * (1 + open * 0.55), now, tau);
      }
      if (this.recordedRainWindowGain && this.recordedRainWindowLoaded) {
        this.recordedRainWindowGain.gain.setTargetAtTime(0.24 + open * 0.14, now, tau);
      }
      if (this.recordedRainStreetGain && this.recordedRainStreetLoaded) {
        this.recordedRainStreetGain.gain.setTargetAtTime(open * 0.12, now, tau);
      }
    }
  }

  /**
   * Continuous 4-stage acoustic descent from the café table down into Ruptura I's stone chamber (Items 22 & 25).
   * Applies the EXACT same low-pass frequency muffling to BOTH procedural and MP3 rain tracks.
   */
  public applyRuptura1TraversalAcoustics(profile: {
    rainFilterHz: number;
    rainGainScale: number;
    cellarEchoLevel: number;
    roomToneLevel: number;
  }): void {
    const unifiedHz = Math.max(120, Math.min(600, profile.rainFilterHz));
    this.setUnifiedRainFilterFrequency(unifiedHz, 0.28);
    if (this.isAudioOutputBlocked() || !this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const tau = 0.28;
    if (this.rainLevelGain) {
      const mix = this.getActiveFallbackMix();
      const baseRain = mix.useProceduralRain ? this.getProceduralRainTarget('table') : 0;
      this.rainLevelGain.gain.setTargetAtTime(
        Math.max(0, baseRain * profile.rainGainScale),
        now,
        tau
      );
    }
    if (this.recordedRainWindowGain && this.recordedRainWindowLoaded) {
      this.recordedRainWindowGain.gain.setTargetAtTime(
        Math.max(0.015, 0.14 * profile.rainGainScale),
        now,
        tau
      );
    }
    if (this.roomToneGain) {
      this.roomToneGain.gain.setTargetAtTime(profile.roomToneLevel, now, tau);
    }
    if (this.cellarEchoGain) {
      this.cellarEchoGain.gain.setTargetAtTime(profile.cellarEchoLevel, now, tau);
    }
  }

  /**
   * Part VI (Item 26): Cancels all pending delayed traversal cues (such as the 430ms second stair step)
   * when a traversal ends, is skipped, or unmounts so no orphaned audio fires outside its scene.
   */
  public cancelRuptura1TraversalCues(): void {
    for (const cancel of this.pendingTraversalCueCancels) {
      try {
        cancel();
      } catch {
        // Ignore
      }
    }
    this.pendingTraversalCueCancels.clear();
  }

  public getPendingTraversalCueCount(): number {
    return this.pendingTraversalCueCancels.size;
  }

  /**
   * Authentic per-stage acoustic cue marking each architectural threshold during the Ruptura I descent (Items 22, 23 & 26).
   * Uses `wood_floor` in the hall, `cellar_stone` on the subterranean stairs, and pause-safe cancellable `experienceClock` timing.
   */
  public playRuptura1TraversalStageCue(
    stageId: 'approach_door' | 'cellar_threshold' | 'stair_descent' | 'chamber_entry'
  ): void {
    if (stageId === 'chamber_entry') {
      // Entering or skipping straight into the chamber cancels any lingering delayed stair footstep
      this.cancelRuptura1TraversalCues();
    }
    if (this.isAudioOutputBlocked()) return;
    if (stageId === 'approach_door') {
      this.playPrologueFootstep('wood_floor', 0.48);
      return;
    }
    if (stageId === 'cellar_threshold') {
      // Cold cellar threshold breath & latch stillness
      this.playWoodCreak();
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.65);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.024, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.76);
      return;
    }
    if (stageId === 'stair_descent') {
      // Measured dry cellar stone steps descending into reverberant subterranean space (pause-safe & cancellable)
      this.playPrologueFootstep('cellar_stone', 0.72);
      let cancelHandle: (() => void) | null = null;
      cancelHandle = experienceClock.setTimeout(() => {
        if (cancelHandle) {
          this.pendingTraversalCueCancels.delete(cancelHandle);
        }
        if (!this.isAudioOutputBlocked()) {
          this.playPrologueFootstep('cellar_stone', 0.56);
        }
      }, 430);
      this.pendingTraversalCueCancels.add(cancelHandle);
      return;
    }
    // chamber_entry: deep resonant subterranean air bloom
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.95);
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  public setPrologueRainBlend(blend: number, tau = 0.85): void {
    const t = Math.max(0, Math.min(1.35, blend));
    const norm = Math.min(1, t);
    this.currentEnv = norm >= 0.75 ? 'street' : 'desert';
    if (!this.ctx || !this.isStarted) return;
    const now = this.ctx.currentTime;
    const streetReady = this.recordedRainStreetLoaded;
    if (this.recordedRainStreetGain) {
      this.recordedRainStreetGain.gain.setTargetAtTime(streetReady ? t * 0.36 : 0, now, tau);
    }
    if (this.recordedRainWindowGain) {
      this.recordedRainWindowGain.gain.setTargetAtTime(
        streetReady && this.recordedRainWindowLoaded ? norm * 0.02 : 0,
        now,
        tau
      );
    }
    this.setUnifiedRainFilterFrequency(160 + t * 2800, tau);
    if (this.rainFilter && this.rainLevelGain && this.windLevelGain && this.roomToneGain) {
      this.rainLevelGain.gain.setTargetAtTime(streetReady ? 0 : 0.002 + t * 0.155, now, tau);
      this.windLevelGain.gain.setTargetAtTime(Math.max(0.032, 0.132 - norm * 0.078), now, tau);
      this.roomToneGain.gain.setTargetAtTime(0.004 - norm * 0.003, now, tau);
    }
  }

  public getFootstepDiagnostics(): {
    lastSurface: FootstepSurface | null;
    history: readonly FootstepSurface[];
  } {
    return {
      lastSurface: this.lastFootstepSurface,
      history: [...this.footstepHistory],
    };
  }

  public resetFootstepDiagnosticsForTest(): void {
    this.lastFootstepSurface = null;
    this.footstepHistory = [];
  }

  /**
   * Surface-differentiated footstep foley (Part VI — Item 23):
   * - `wood_floor`: muffled interior tread + subtle short wooden board resonance
   * - `cellar_stone`: dry, weighty stone contact + discreet subterranean slapback reflection
   * - `wet_cobble`: damp exterior stone + brief rainwater droplet micro-splash
   * - `desert_sand`: muffled hoof weight + dry granular sand shift under desert wind
   */
  public playPrologueFootstep(
    surface: FootstepSurface,
    proximity = 1
  ): void {
    if (this.isAudioOutputBlocked()) return;
    this.lastFootstepSurface = surface;
    this.footstepHistory.push(surface);
    if (this.footstepHistory.length > 32) {
      this.footstepHistory.shift();
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const atten = Math.max(0.28, Math.min(1, proximity));
    const surfaceAssetMap: Record<FootstepSurface, RecordedAudioAssetKey> = {
      wood_floor: 'sfx_footstep_wood',
      cellar_stone: 'sfx_footstep_stone',
      wet_cobble: 'sfx_footstep_wet',
      desert_sand: 'sfx_footstep_sand',
    };
    if (this.playRecordedSfxIfReady(surfaceAssetMap[surface], 0.36 * atten, 0.07)) {
      return;
    }
    const profile = resolveFootstepAcousticProfile(surface);
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // 1. Grounded surface impact thud
    const thudOsc = ctx.createOscillator();
    const thudFilter = ctx.createBiquadFilter();
    const thudGain = ctx.createGain();
    thudOsc.type = profile.thudWave;
    thudOsc.frequency.setValueAtTime(profile.thudStartHz * jitter, now);
    thudOsc.frequency.exponentialRampToValueAtTime(profile.thudEndHz * jitter, now + 0.09);

    thudFilter.type = 'lowpass';
    thudFilter.frequency.value = profile.thudLowpassHz;

    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(profile.thudPeak * atten, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

    thudOsc.connect(thudFilter);
    thudFilter.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.13);

    // 2. Surface-specific texture grit
    const durSec = profile.gritDurSec;
    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * durSec));
    const noiseBuf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(profile.gritBandStartHz * jitter, now);
    band.frequency.exponentialRampToValueAtTime(profile.gritBandEndHz * jitter, now + durSec);
    band.Q.value = profile.gritQ;

    const gritGain = ctx.createGain();
    gritGain.gain.setValueAtTime(0.0001, now);
    gritGain.gain.linearRampToValueAtTime(
      profile.gritPeak * atten,
      now + (surface === 'desert_sand' ? 0.045 : surface === 'cellar_stone' ? 0.009 : 0.018)
    );
    gritGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

    noiseSrc.connect(band);
    band.connect(gritGain);
    gritGain.connect(this.sfxGain);
    noiseSrc.start(now);
    noiseSrc.stop(now + durSec + 0.02);

    // 3. Surface signature harmonics: wood creak / cellar stone reflection / exterior wet droplet splash
    if (profile.woodCreakHz) {
      const creakOsc = ctx.createOscillator();
      const creakFilter = ctx.createBiquadFilter();
      const creakGain = ctx.createGain();
      creakOsc.type = 'sawtooth';
      creakOsc.frequency.setValueAtTime(profile.woodCreakHz * jitter, now + 0.025);
      creakOsc.frequency.exponentialRampToValueAtTime(profile.woodCreakHz * 0.78 * jitter, now + 0.16);
      creakFilter.type = 'bandpass';
      creakFilter.frequency.value = 410;
      creakFilter.Q.value = 3.2;
      creakGain.gain.setValueAtTime(0.0001, now + 0.025);
      creakGain.gain.linearRampToValueAtTime(0.011 * atten, now + 0.055);
      creakGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);
      creakOsc.connect(creakFilter);
      creakFilter.connect(creakGain);
      creakGain.connect(this.sfxGain);
      creakOsc.start(now + 0.025);
      creakOsc.stop(now + 0.18);
    }

    if (profile.stoneEchoDelaySec) {
      const echoStart = now + profile.stoneEchoDelaySec;
      const echoSrc = ctx.createBufferSource();
      echoSrc.buffer = noiseBuf;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'bandpass';
      echoFilter.frequency.value = 980;
      echoFilter.Q.value = 2.0;
      const echoGain = ctx.createGain();
      echoGain.gain.setValueAtTime(0.0001, echoStart);
      echoGain.gain.linearRampToValueAtTime(profile.gritPeak * profile.stoneEchoGain * atten, echoStart + 0.01);
      echoGain.gain.exponentialRampToValueAtTime(0.0001, echoStart + durSec * 1.15);
      echoSrc.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(this.sfxGain);
      echoSrc.start(echoStart);
      echoSrc.stop(echoStart + durSec * 1.2);
    }

    if (profile.wetSplashHz) {
      const splashDur = 0.07;
      const splashLen = Math.max(128, Math.floor(ctx.sampleRate * splashDur));
      const splashBuf = ctx.createBuffer(1, splashLen, ctx.sampleRate);
      const sData = splashBuf.getChannelData(0);
      for (let i = 0; i < splashLen; i++) {
        sData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / splashLen, 1.8);
      }
      const splashSrc = ctx.createBufferSource();
      splashSrc.buffer = splashBuf;
      const splashFilter = ctx.createBiquadFilter();
      splashFilter.type = 'highpass';
      splashFilter.frequency.value = profile.wetSplashHz;
      const splashGain = ctx.createGain();
      splashGain.gain.setValueAtTime(0.0001, now + 0.008);
      splashGain.gain.linearRampToValueAtTime(0.016 * atten, now + 0.016);
      splashGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.008 + splashDur);
      splashSrc.connect(splashFilter);
      splashFilter.connect(splashGain);
      splashGain.connect(this.sfxGain);
      splashSrc.start(now + 0.008);
      splashSrc.stop(now + 0.012 + splashDur);
    }
  }

  /**
   * Hushed, organic heavy exhalation ("um ar mais pesado") synced to O Bode's periodic
   * deep breathing sighs across the oak table. Kept deliberately intimate and restrained
   * so it blends naturally with the morning rain without ever sounding theatrical.
   */
  public playBodeHeavyBreath(intensity = 1): void {
    if (this.isAudioOutputBlocked()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const level = Math.max(0.25, Math.min(1.2, intensity));
    const now = ctx.currentTime;
    const durSec = 1.55;

    // 1. Soft low-passed warm air exhale (sweeping gently downward as lungs empty)
    const sampleCount = Math.max(512, Math.floor(ctx.sampleRate * durSec));
    const breathBuf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = breathBuf.getChannelData(0);
    let lastSample = 0;
    for (let i = 0; i < sampleCount; i++) {
      const u = i / sampleCount;
      // Soft pink/brown air smoothing with asymmetric sigh envelope
      const white = Math.random() * 2 - 1;
      lastSample = lastSample * 0.86 + white * 0.14;
      const attack = Math.min(1, u / 0.18);
      const decay = Math.pow(Math.max(0, 1 - u), 1.45);
      data[i] = lastSample * attack * decay * 2.2;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = breathBuf;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(480, now);
    band.frequency.exponentialRampToValueAtTime(195, now + durSec);
    band.Q.value = 0.85;

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, now);
    airGain.gain.linearRampToValueAtTime(0.036 * level, now + 0.24);
    airGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

    noiseSrc.connect(band);
    band.connect(airGain);
    airGain.connect(this.sfxGain);
    noiseSrc.start(now);
    noiseSrc.stop(now + durSec + 0.04);

    // 2. Barely-audible low chest/muzzle warm resonance underneath the exhale
    const chestOsc = ctx.createOscillator();
    const chestFilter = ctx.createBiquadFilter();
    const chestGain = ctx.createGain();
    chestOsc.type = 'sine';
    chestOsc.frequency.setValueAtTime(92, now);
    chestOsc.frequency.exponentialRampToValueAtTime(66, now + durSec * 0.85);
    chestFilter.type = 'lowpass';
    chestFilter.frequency.value = 140;

    chestGain.gain.setValueAtTime(0.0001, now);
    chestGain.gain.linearRampToValueAtTime(0.011 * level, now + 0.22);
    chestGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.9);

    chestOsc.connect(chestFilter);
    chestFilter.connect(chestGain);
    chestGain.connect(this.sfxGain);
    chestOsc.start(now);
    chestOsc.stop(now + durSec);
  }

  /**
   * Subtle, sober ritual breath marking passage between prologue movements.
   * Reinforces the shift from dry desert wind toward rainy threshold / interior hush
   * without abrupt UI clicks or melodramatic stingers.
   */
  public playPrologueMovementTransition(
    fromEnv: AcousticEnvironment,
    toEnv: AcousticEnvironment,
    rainBlend: number
  ): void {
    if (this.isAudioOutputBlocked()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const envChanged = fromEnv !== toEnv;
    const baseFreq = toEnv === 'street' ? 110 : 87.31; // A2 (rain threshold) vs F2 (desert)

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (rainBlend >= 0.45 ? 1.03 : 0.98), now + 1.05);
    harm.frequency.setValueAtTime(baseFreq * 1.5, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(envChanged ? 360 : 240, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 1.15);

    const peak = envChanged ? 0.048 : 0.026;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

    osc.connect(filter);
    harm.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 1.24);
    harm.stop(now + 1.24);
  }

  public playDepartureSequence(): void {
    this.setMusicalMood('despedida');
    this.setAcousticEnvironment('street');
    if (this.isAudioOutputBlocked()) return;
    this.playWoodCreak();
  }

  public playHomeArrival(): void {
    this.setAcousticEnvironment('home');
    if (this.isAudioOutputBlocked()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    // Soft quiet apartment latch closing behind the protagonist
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.14);
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    g.gain.setValueAtTime(0.0005, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public getAcousticEnvironment(): AcousticEnvironment {
    return this.currentEnv;
  }

  public setMorningVariation(variation: MorningAudioVariation | EpisodeId): void {
    const valid =
      variation >= '001' && variation <= '017'
        ? (variation as MorningAudioVariation)
        : '001';
    this.morningVariation = valid;
    this.updateRecordedMusicMix();
  }

  public getMorningVariation(): MorningAudioVariation {
    return this.morningVariation;
  }

  public setVolumes(next: Partial<AudioVolumes>): void {
    if (typeof next.master === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, next.master));
    }
    this.volumes = {
      ambience: Math.max(0, Math.min(1, next.ambience ?? this.volumes.ambience)),
      music: Math.max(0, Math.min(1, next.music ?? this.volumes.music)),
      sfx: Math.max(0, Math.min(1, next.sfx ?? this.volumes.sfx)),
      voice: Math.max(0, Math.min(1, next.voice ?? this.volumes.voice)),
      textSfx: Math.max(0, Math.min(1, next.textSfx ?? this.volumes.textSfx)),
    };
    this.syncLiveGainNodes();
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
    this.syncLiveGainNodes();
  }

  private getSfxTarget(): GainNode | null {
    if (this.isAudioOutputBlocked() || this.getEffectiveChannelGain('sfx') <= 0.005) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    return this.sfxGain;
  }

  private getVoiceTarget(): GainNode | null {
    if (this.isAudioOutputBlocked() || this.getEffectiveChannelGain('voice') <= 0.005) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return null;
    return this.voiceGain;
  }

  /** Subtle warm mahogany/brass menu click usable even from Title Screen (never fires when muted or SFX off) */
  public playUiTick(): void {
    if (this.isMuted || this.masterVolume <= 0.001 || this.getEffectiveChannelGain('sfx') <= 0.005) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (ctx.state === 'suspended' && this.isPaused) {
      // Allow delicate UI confirmation cue without resuming world ambience loops
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.045);
    g.gain.setValueAtTime(0.0006, now);
    g.gain.exponentialRampToValueAtTime(0.026, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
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
      voiceDuckingActive: this.voiceDuckingActive,
      charIndex,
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
    if (material === 'ceramic' && this.playRecordedSfxIfReady('sfx_porcelain_contact', 0.44, 0.05)) {
      return;
    }
    if (material === 'silver' && this.playRecordedSfxIfReady('sfx_silver_touch', 0.36, 0.05)) {
      return;
    }
    if (material === 'cloth' && this.playRecordedSfxIfReady('sfx_cloth_gather', 0.34, 0.06)) {
      return;
    }
    if (material === 'brass_glass' && this.playRecordedSfxIfReady('sfx_lantern_soft', 0.34, 0.05)) {
      return;
    }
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
    if (this.playRecordedSfxIfReady('sfx_cork_pop', 0.48, 0.04)) {
      return;
    }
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

    let cancelHandle: (() => void) | null = null;
    cancelHandle = experienceClock.setTimeout(() => {
      if (cancelHandle) this.pendingTransientCueCancels.delete(cancelHandle);
      if (!this.isAudioOutputBlocked()) this.playMaterialTouch('brass_glass');
    }, 65);
    this.pendingTransientCueCancels.add(cancelHandle);
  }

  /**
   * Part VII (Item 27): Dedicated material foley for Cup 002's burgundy cloth gather —
   * progressive woven linen friction sweep across the oak tabletop.
   */
  public playClothGather002(): void {
    if (this.playRecordedSfxIfReady('sfx_cloth_gather', 0.42, 0.05)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const durSec = 0.34;
    const len = Math.max(256, Math.floor(ctx.sampleRate * durSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      smooth = smooth * 0.62 + (Math.random() * 2 - 1) * 0.38;
      const env = Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(u * Math.PI * 3));
      data[i] = smooth * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(640, now);
    band.frequency.linearRampToValueAtTime(980, now + durSec * 0.48);
    band.frequency.linearRampToValueAtTime(510, now + durSec);
    band.Q.value = 1.25;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0004, now);
    gain.gain.linearRampToValueAtTime(0.044, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + durSec);
    src.connect(band);
    band.connect(gain);
    gain.connect(target);
    src.start(now);
    src.stop(now + durSec + 0.02);
  }

  /**
   * Part VII (Item 27): Dedicated material foley for Cup 002's folded cloth settling —
   * gentle linen fold crease + muffled cloth-on-oak contact (never a wood creak).
   */
  public playClothFoldSettle002(): void {
    if (this.playRecordedSfxIfReady('sfx_cloth_fold', 0.42, 0.05)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Short fold-crease brush
    const durSec = 0.22;
    const len = Math.max(256, Math.floor(ctx.sampleRate * durSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      smooth = smooth * 0.7 + (Math.random() * 2 - 1) * 0.3;
      data[i] = smooth * Math.pow(Math.sin(u * Math.PI), 1.3);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(760, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + durSec);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0004, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + durSec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
    src.stop(now + durSec + 0.02);

    // 2. Soft muffled cloth-on-wood settle thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, now + 0.07);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.17);
    thumpGain.gain.setValueAtTime(0.0004, now + 0.07);
    thumpGain.gain.linearRampToValueAtTime(0.026, now + 0.088);
    thumpGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.18);
    thump.connect(thumpGain);
    thumpGain.connect(target);
    thump.start(now + 0.07);
    thump.stop(now + 0.19);
  }

  /**
   * Part VII (Item 27): Distinct cork seating & pressure seal for Cup 003 farewell —
   * downward cork-against-glass friction + snug air-compression thud (distinct from `playCorkPop`).
   */
  public playCorkSeat003(): void {
    if (this.playRecordedSfxIfReady('sfx_cork_seat', 0.46, 0.04)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Tight cork-in-glass-neck downward pressure friction
    const friction = ctx.createOscillator();
    const frictionFilter = ctx.createBiquadFilter();
    const frictionGain = ctx.createGain();
    friction.type = 'triangle';
    friction.frequency.setValueAtTime(450, now);
    friction.frequency.exponentialRampToValueAtTime(215, now + 0.12);
    frictionFilter.type = 'bandpass';
    frictionFilter.frequency.value = 340;
    frictionFilter.Q.value = 2.6;
    frictionGain.gain.setValueAtTime(0.0005, now);
    frictionGain.gain.linearRampToValueAtTime(0.042, now + 0.025);
    frictionGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);
    friction.connect(frictionFilter);
    frictionFilter.connect(frictionGain);
    frictionGain.connect(target);
    friction.start(now);
    friction.stop(now + 0.14);

    // 2. Damped snug seal thud (descending pressure lock, opposite of upward uncork pop)
    const seal = ctx.createOscillator();
    const sealGain = ctx.createGain();
    seal.type = 'sine';
    seal.frequency.setValueAtTime(168, now + 0.075);
    seal.frequency.exponentialRampToValueAtTime(86, now + 0.17);
    sealGain.gain.setValueAtTime(0.0005, now + 0.075);
    sealGain.gain.linearRampToValueAtTime(0.056, now + 0.092);
    sealGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.185);
    seal.connect(sealGain);
    sealGain.connect(target);
    seal.start(now + 0.075);
    seal.stop(now + 0.195);
  }

  /**
   * Part VII (Item 27): Weighty dark glass bottle contacting the wooden shelf in Cup 003 —
   * solid wooden shelf body + thick-glass low-mid resonance without excessive metallic ring.
   */
  public playGlassJarOnWood003(): void {
    if (this.playRecordedSfxIfReady('sfx_glass_wood', 0.48, 0.04)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Solid wooden shelf impact weight
    const wood = ctx.createOscillator();
    const woodFilter = ctx.createBiquadFilter();
    const woodGain = ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(148, now);
    wood.frequency.exponentialRampToValueAtTime(72, now + 0.095);
    woodFilter.type = 'lowpass';
    woodFilter.frequency.value = 290;
    woodGain.gain.setValueAtTime(0.0005, now);
    woodGain.gain.linearRampToValueAtTime(0.068, now + 0.01);
    woodGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.12);
    wood.connect(woodFilter);
    woodFilter.connect(woodGain);
    woodGain.connect(target);
    wood.start(now);
    wood.stop(now + 0.13);

    // 2. Restrained thick dark-glass bottle tone (warm, short decay — never ringing brass)
    [485, 890].forEach((freq, idx) => {
      const glass = ctx.createOscillator();
      const glassGain = ctx.createGain();
      glass.type = 'sine';
      glass.frequency.setValueAtTime(freq, now);
      glass.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.11);
      glassGain.gain.setValueAtTime(0.0004, now);
      glassGain.gain.linearRampToValueAtTime(idx === 0 ? 0.028 : 0.011, now + 0.006);
      glassGain.gain.exponentialRampToValueAtTime(0.0004, now + (idx === 0 ? 0.13 : 0.09));
      glass.connect(glassGain);
      glassGain.connect(target);
      glass.start(now);
      glass.stop(now + 0.14);
    });
  }

  /**
   * Part VII (Item 27): Quiet single metal-off-oak contact when Bode lifts the clean knife in Cup 015.
   */
  public playKnifeTableLift015(): void {
    if (this.playRecordedSfxIfReady('sfx_knife_lift', 0.42, 0.04)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const steel = ctx.createOscillator();
    const steelGain = ctx.createGain();
    steel.type = 'sine';
    steel.frequency.setValueAtTime(1580, now);
    steel.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    steelGain.gain.setValueAtTime(0.0004, now);
    steelGain.gain.linearRampToValueAtTime(0.022, now + 0.009);
    steelGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.11);
    steel.connect(steelGain);
    steelGain.connect(target);
    steel.start(now);
    steel.stop(now + 0.12);

    const woodRelease = ctx.createOscillator();
    const woodGain = ctx.createGain();
    woodRelease.type = 'triangle';
    woodRelease.frequency.setValueAtTime(185, now);
    woodRelease.frequency.exponentialRampToValueAtTime(112, now + 0.065);
    woodGain.gain.setValueAtTime(0.0004, now);
    woodGain.gain.linearRampToValueAtTime(0.026, now + 0.008);
    woodGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.075);
    woodRelease.connect(woodGain);
    woodGain.connect(target);
    woodRelease.start(now);
    woodRelease.stop(now + 0.085);
  }

  /**
   * Part VII (Item 27): Muted stow settle when Bode puts the clean knife away in Cup 015 (never a wood creak).
   */
  public playKnifeStore015(): void {
    if (this.playRecordedSfxIfReady('sfx_knife_store', 0.42, 0.04)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const rest = ctx.createOscillator();
    const restFilter = ctx.createBiquadFilter();
    const restGain = ctx.createGain();
    rest.type = 'triangle';
    rest.frequency.setValueAtTime(220, now);
    rest.frequency.exponentialRampToValueAtTime(118, now + 0.095);
    restFilter.type = 'lowpass';
    restFilter.frequency.value = 380;
    restGain.gain.setValueAtTime(0.0004, now);
    restGain.gain.linearRampToValueAtTime(0.032, now + 0.012);
    restGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.11);
    rest.connect(restFilter);
    restFilter.connect(restGain);
    restGain.connect(target);
    rest.start(now);
    rest.stop(now + 0.12);

    const hush = ctx.createOscillator();
    const hushGain = ctx.createGain();
    hush.type = 'sine';
    hush.frequency.setValueAtTime(1140, now + 0.01);
    hush.frequency.exponentialRampToValueAtTime(920, now + 0.075);
    hushGain.gain.setValueAtTime(0.0003, now + 0.01);
    hushGain.gain.linearRampToValueAtTime(0.012, now + 0.018);
    hushGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.085);
    hush.connect(hushGain);
    hushGain.connect(target);
    hush.start(now + 0.01);
    hush.stop(now + 0.095);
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
    if (this.playRecordedSfxIfReady('sfx_coffee_pour', 0.56, 0.04)) {
      return;
    }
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
    if (this.playRecordedSfxIfReady('sfx_porcelain_crack_006', 0.44, 0.03)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    // Crisp hairline ceramic micro-snap transient (§5)
    const snapLen = Math.floor(this.ctx.sampleRate * 0.018);
    const snapBuf = this.ctx.createBuffer(1, snapLen, this.ctx.sampleRate);
    const snapData = snapBuf.getChannelData(0);
    for (let i = 0; i < snapLen; i++) {
      const env = Math.pow(1 - i / snapLen, 2.2);
      snapData[i] = (Math.random() * 2 - 1) * env;
    }
    const snapSrc = this.ctx.createBufferSource();
    snapSrc.buffer = snapBuf;
    const snapFilter = this.ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.value = 3400;
    snapFilter.Q.value = 2.6;
    const snapGain = this.ctx.createGain();
    snapGain.gain.setValueAtTime(0.095, now);
    snapSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(target);
    snapSrc.start(now);

    [2140, 1480].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.038);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + i * 0.038 + 0.065);
      gain.gain.setValueAtTime(0.001, now + i * 0.038);
      gain.gain.exponentialRampToValueAtTime(0.085, now + i * 0.038 + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.038 + 0.095);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + i * 0.038);
      osc.stop(now + i * 0.038 + 0.11);
    });
  }

  /** Manual wooden/brass hand coffee bean grinder foley (recorded primary + procedural fallback) */
  public playHandGrinder(): void {
    if (this.playRecordedSfxIfReady('sfx_hand_grinder', 0.52, 0.05)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.34);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.sin(t * 24));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.052, now);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  public playWoodCreak(): void {
    if (this.playRecordedSfxIfReady('sfx_wood_creak', 0.48, 0.04)) {
      return;
    }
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
    if (this.playRecordedSfxIfReady('sfx_chalk_write', 0.40, 0.06)) {
      return;
    }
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

  private ensureVinylChannelBus(): GainNode | null {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return null;
    if (!this.vinylBusGain) {
      const bus = this.ctx.createGain();
      bus.gain.setValueAtTime(1.0, this.ctx.currentTime);
      bus.connect(target);
      this.vinylBusGain = bus;
    }
    return this.vinylBusGain;
  }

  private trackVinylSource(src: AudioScheduledSourceNode): void {
    this.vinylActiveSources.add(src);
    src.onended = () => {
      this.vinylActiveSources.delete(src);
    };
  }

  /**
   * Part VI (Item 22): Immediately fades and cancels every active and future-scheduled gramophone source
   * on the dedicated vinyl bus without touching café rain, room tone, or other ambient channels.
   */
  private stopAndCancelAllVinylSources(fadeOutSec = 0.032): void {
    this.vinylInterruptGeneration += 1;
    this.vinylScheduledLogicalCount = 0;

    const bus = this.vinylBusGain;
    this.vinylBusGain = null;
    const sources = Array.from(this.vinylActiveSources);
    this.vinylActiveSources.clear();

    if (this.ctx) {
      const now = this.ctx.currentTime;
      const stopAt = now + fadeOutSec + 0.008;
      if (bus) {
        try {
          bus.gain.cancelScheduledValues(now);
          const currentVal = Math.max(0.0002, bus.gain.value);
          bus.gain.setValueAtTime(currentVal, now);
          bus.gain.exponentialRampToValueAtTime(0.0001, now + fadeOutSec);
        } catch {
          // Ignore ramp edge cases on closed AudioContext
        }
        window.setTimeout(() => {
          try {
            bus.disconnect();
          } catch {
            // Ignore
          }
        }, Math.round((fadeOutSec + 0.025) * 1000));
      }
      for (const src of sources) {
        try {
          src.stop(stopAt);
        } catch {
          // Source may already have ended or been stopped
        }
      }
    }
  }

  public playVinylScratchTick(destination?: AudioNode): void {
    const target = destination ?? this.getSfxTarget();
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
    if (destination && destination === this.vinylBusGain) {
      this.trackVinylSource(src);
    }
    src.start(now);
  }

  /**
   * Recognizable repeating 1930s parlor waltz motif played by Cup 006's vintage gramophone (§8).
   * D-minor descending music-box/parlor phrase cut slightly short by the stuck groove skip.
   */
  public getVinylGroovePhraseSpec(): {
    cycleDurationMs: number;
    key: string;
    notes: ReadonlyArray<{ label: string; freqHz: number; offsetSec: number; durSec: number }>;
  } {
    return {
      cycleDurationMs: 2400,
      key: 'D minor (78rpm parlor waltz)',
      notes: [
        { label: 'D4', freqHz: 293.66, offsetSec: 0.14, durSec: 0.36 },
        { label: 'F4', freqHz: 349.23, offsetSec: 0.50, durSec: 0.34 },
        { label: 'A4', freqHz: 440.0, offsetSec: 0.86, durSec: 0.42 },
        { label: 'G4', freqHz: 392.0, offsetSec: 1.30, durSec: 0.32 },
        { label: 'F4', freqHz: 349.23, offsetSec: 1.64, durSec: 0.32 },
        { label: 'E4', freqHz: 329.63, offsetSec: 1.96, durSec: 0.34 }, // caught right before resolving to D4
      ],
    };
  }

  /**
   * Diegetic vintage gramophone loop for Cup 006 (§8 & Item 22):
   * Routes EVERY scheduled note, bass pulse, scratch tick, and shellac crackle through the
   * dedicated `vinylBusGain` and tracks every source so interruption cancels all future notes cleanly.
   */
  private playDiegeticVinylGrooveCycle(): void {
    const phrase = this.getVinylGroovePhraseSpec();
    // Logical scheduled count (3 bass + 6*2 melody/overtone + 1 dust + 1 tick = 17 sources per cycle)
    this.vinylScheduledLogicalCount = 3 + phrase.notes.length * 2 + 2;

    const vinylBus = this.ensureVinylChannelBus();
    if (!this.ctx || !vinylBus) {
      this.vinylStepIndex += 1;
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Groove-end needle skip click on the dedicated vinyl bus
    this.playVinylScratchTick(vinylBus);

    // 2. Vintage brass horn acoustic bandpass chain (warm midrange resonance, rolled-off highs/lows)
    const hornBand = ctx.createBiquadFilter();
    hornBand.type = 'bandpass';
    hornBand.frequency.value = 1180;
    hornBand.Q.value = 1.45;
    const hornWarmth = ctx.createBiquadFilter();
    hornWarmth.type = 'peaking';
    hornWarmth.frequency.value = 720;
    hornWarmth.gain.value = 3.5;
    hornBand.connect(hornWarmth);
    hornWarmth.connect(vinylBus);

    // Subtle waltz downbeat accompaniment (D3 + A3 soft parlor chord)
    const wow = 1 + (this.vinylStepIndex % 2 === 0 ? 0.0045 : -0.0035);
    [
      { freq: 146.83, offset: 0.14, dur: 0.72, amp: 0.016 },
      { freq: 220.0, offset: 0.86, dur: 0.48, amp: 0.012 },
      { freq: 174.61, offset: 1.30, dur: 0.68, amp: 0.014 },
    ].forEach((b) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(b.freq * wow, now + b.offset);
      g.gain.setValueAtTime(0.0004, now + b.offset);
      g.gain.exponentialRampToValueAtTime(b.amp, now + b.offset + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0004, now + b.offset + b.dur);
      osc.connect(g);
      g.connect(hornBand);
      this.trackVinylSource(osc);
      osc.start(now + b.offset);
      osc.stop(now + b.offset + b.dur + 0.03);
    });

    // 3. Recognizable 6-note vintage melody with gentle harmonic shimmer
    for (const n of phrase.notes) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      const drift = wow * (1 + Math.sin(n.offsetSec * 4) * 0.002);
      osc.frequency.setValueAtTime(n.freqHz * drift, now + n.offsetSec);
      overtone.frequency.setValueAtTime(n.freqHz * 2 * drift, now + n.offsetSec);

      g.gain.setValueAtTime(0.0004, now + n.offsetSec);
      g.gain.exponentialRampToValueAtTime(0.026, now + n.offsetSec + 0.028);
      g.gain.exponentialRampToValueAtTime(0.0004, now + n.offsetSec + n.durSec);

      og.gain.setValueAtTime(0.0002, now + n.offsetSec);
      og.gain.exponentialRampToValueAtTime(0.007, now + n.offsetSec + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0002, now + n.offsetSec + n.durSec * 0.72);

      osc.connect(g);
      overtone.connect(og);
      g.connect(hornBand);
      og.connect(hornBand);
      this.trackVinylSource(osc);
      this.trackVinylSource(overtone);
      osc.start(now + n.offsetSec);
      osc.stop(now + n.offsetSec + n.durSec + 0.03);
      overtone.start(now + n.offsetSec);
      overtone.stop(now + n.offsetSec + n.durSec + 0.03);
    }

    // 4. Soft shellac surface crackle & dust hiss across the cycle
    const len = Math.floor(ctx.sampleRate * 2.15);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.9965 ? 0.92 : 0.12);
    }
    const dustSrc = ctx.createBufferSource();
    dustSrc.buffer = buf;
    const dustFilter = ctx.createBiquadFilter();
    dustFilter.type = 'bandpass';
    dustFilter.frequency.value = 2350;
    dustFilter.Q.value = 1.35;
    const dustGain = ctx.createGain();
    dustGain.gain.value = 0.011;
    dustSrc.connect(dustFilter);
    dustFilter.connect(dustGain);
    dustGain.connect(vinylBus);
    this.trackVinylSource(dustSrc);
    dustSrc.start(now + 0.06);

    this.vinylStepIndex += 1;
  }

  private vinylStylusLiftCount = 0;
  private vinylGrooveListeners = new Set<(cycleIndex: number) => void>();
  private spatialProximity: 'table' | 'hall_mid' | 'cellar_threshold' | 'behind_chair_door' = 'table';

  public subscribeVinylGrooveTick(listener: (cycleIndex: number) => void): () => void {
    this.vinylGrooveListeners.add(listener);
    return () => {
      this.vinylGrooveListeners.delete(listener);
    };
  }

  private notifyVinylGrooveTick(): void {
    for (const cb of this.vinylGrooveListeners) {
      try {
        cb(this.vinylStepIndex);
      } catch {
        // Ignore subscriber error
      }
    }
  }

  /** Brief mechanical stylus lift thud marking the release from Cup 006's stuck groove into open silence (§5, §8 & Item 22). */
  private playVinylStylusLift(): void {
    this.vinylStylusLiftCount += 1;
    if (this.playRecordedSfxIfReady('sfx_vinyl_needle_lift', 0.46, 0.03)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.042, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.085);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /**
   * Controls Cup 006's diegetic stuck vinyl groove loop (§8 & Item 22).
   * - Stops and cancels ALL active and future-scheduled gramophone sources immediately on its own channel.
   * - `playVinylStylusLift()` fires strictly ONCE when stopped by the authentic hairline crack
   *   (`reason: 'crack_stop'`) — NEVER on pause, mute, cleanup, unmount, or episode exit.
   * - Preserves rain, room tone, and wooden café ambience untouched.
   */
  public setVinylScratchLoop(
    active: boolean,
    options?: { reason?: 'crack_stop' | 'cleanup' | 'pause' }
  ): void {
    if (active === this.vinylLoopActive) return;
    const wasActive = this.vinylLoopActive;
    this.vinylLoopActive = active;
    if (typeof window !== 'undefined' && this.vinylLoopTimer !== null) {
      window.clearInterval(this.vinylLoopTimer);
      this.vinylLoopTimer = null;
    }
    if (active) {
      this.ensureVinylChannelBus();
      const cycleMs = this.getVinylGroovePhraseSpec().cycleDurationMs;
      if (!this.isAudioOutputBlocked()) {
        this.playDiegeticVinylGrooveCycle();
        this.notifyVinylGrooveTick();
      }
      if (typeof window !== 'undefined') {
        this.vinylLoopTimer = window.setInterval(() => {
          if (!this.isAudioOutputBlocked() && this.vinylLoopActive) {
            this.playDiegeticVinylGrooveCycle();
            this.notifyVinylGrooveTick();
          }
        }, cycleMs);
      }
    } else {
      // Cancel all active & future-scheduled vinyl notes cleanly with a short 32ms fade (Item 22)
      this.stopAndCancelAllVinylSources(0.032);
      if (wasActive && options?.reason === 'crack_stop' && !this.isAudioOutputBlocked()) {
        this.playVinylStylusLift();
      }
    }
    this.updateRecordedMusicMix(0.65);
  }

  public getVinylChannelDiagnostics(): {
    active: boolean;
    activeSources: number;
    scheduledLogicalSources: number;
    interruptGeneration: number;
    stylusLiftCount: number;
  } {
    return {
      active: this.vinylLoopActive,
      activeSources: this.vinylActiveSources.size,
      scheduledLogicalSources: this.vinylScheduledLogicalCount,
      interruptGeneration: this.vinylInterruptGeneration,
      stylusLiftCount: this.vinylStylusLiftCount,
    };
  }

  public getVinylStylusLiftCount(): number {
    return this.vinylStylusLiftCount;
  }

  public isVinylScratchLoopActive(): boolean {
    return this.vinylLoopActive;
  }

  /** Subtle ceramic-and-silver spoon stir SFX for Cup 008 & everyday free coffee preparation (§11 & §14). */
  public playSpoonStir(): void {
    if (this.playRecordedSfxIfReady('sfx_sugar_stir', 0.42, 0.05)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    // Two gentle porcelain-silver brush ticks
    [0, 0.14].forEach((offset, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 1860 : 2120, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 1620 : 1890, now + offset + 0.05);
      gain.gain.setValueAtTime(0.0005, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.018, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + offset + 0.065);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  /**
   * Computes proximity-dependent wooden-door voice acoustics for Cup 010 (§13):
   * At the table, the voice is more muffled & distant; near the low door behind the chair,
   * upper harmonics open subtly and rain recedes into the background.
   */
  public getSpatialVoiceAcoustics(
    proximity: 'table' | 'behind_chair_door' = this.spatialProximity === 'behind_chair_door'
      ? 'behind_chair_door'
      : 'table'
  ): SpatialDoorAcousticsProfile {
    return resolveSpatialDoorAcoustics(proximity);
  }

  /**
   * Smoothly adjusts spatial listening proximity across Cup 007 (table -> hall_mid -> cellar_threshold)
   * and Cup 010 (table <-> behind_chair_door) (§10 & §13).
   */
  public setSpatialProximity(
    zone: 'table' | 'hall_mid' | 'cellar_threshold' | 'behind_chair_door'
  ): void {
    this.spatialProximity = zone;
    if (zone === 'cellar_threshold') {
      this.setAcousticEnvironment('cellar');
    } else if (zone === 'hall_mid' || zone === 'behind_chair_door') {
      this.setAcousticEnvironment('interior');
    } else {
      this.setAcousticEnvironment('table');
    }
  }

  public getSpatialProximity(): 'table' | 'hall_mid' | 'cellar_threshold' | 'behind_chair_door' {
    return this.spatialProximity;
  }

  public playKnifeSharpen(): void {
    if (this.playRecordedSfxIfReady('sfx_knife_sharpen', 0.42, 0.05)) {
      return;
    }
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

  private lastLock007CueMs: Record<string, number> = {};

  /**
   * Specific physical acoustics for Cup 007's Observation & Containment Instrument (Part II — Item 16).
   * Distinguishes key engagement, rotational friction, initial cover play, interference stop,
   * guide sliding, internal linkage movement, and final heavy iron batente contact without
   * spamming on every pointer update or emitting gamey reward chimes.
   */
  public playLock007Cue(
    kind:
      | 'key_engage'
      | 'key_friction'
      | 'cover_play'
      | 'interference_hit'
      | 'cover_slide'
      | 'linkage_move'
      | 'batente_stop'
      | 'key_withdraw'
  ): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target || this.isAudioOutputBlocked()) return;
    const nowMs = Date.now();
    const minIntervalMs =
      kind === 'key_friction'
        ? 95
        : kind === 'cover_slide' || kind === 'linkage_move'
          ? 110
          : kind === 'interference_hit' || kind === 'batente_stop'
            ? 150
            : 80;
    const prevMs = this.lastLock007CueMs[kind] ?? 0;
    if (nowMs - prevMs < minIntervalMs) return;
    this.lastLock007CueMs[kind] = nowMs;

    const now = this.ctx.currentTime;

    if (kind === 'key_engage' || kind === 'key_withdraw') {
      const startFreq = kind === 'key_engage' ? 420 : 310;
      const endFreq = kind === 'key_engage' ? 215 : 240;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.048, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (kind === 'key_friction' || kind === 'linkage_move') {
      const dur = kind === 'key_friction' ? 0.075 : 0.09;
      const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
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
      filter.frequency.setValueAtTime(kind === 'key_friction' ? 1180 : 690, now);
      filter.Q.value = kind === 'key_friction' ? 4.8 : 3.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(kind === 'key_friction' ? 0.024 : 0.03, now);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      src.start(now);
      return;
    }

    if (kind === 'cover_play' || kind === 'cover_slide') {
      const dur = kind === 'cover_play' ? 0.065 : 0.11;
      const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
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
      filter.frequency.setValueAtTime(kind === 'cover_play' ? 540 : 880, now);
      filter.frequency.linearRampToValueAtTime(kind === 'cover_play' ? 410 : 720, now + dur);
      filter.Q.value = 3.5;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(kind === 'cover_play' ? 0.028 : 0.034, now);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      src.start(now);
      return;
    }

    if (kind === 'interference_hit') {
      // Crisp dead-stop metallic clink against the interference plate
      [540, 210].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = idx === 0 ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.68, now + 0.055);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.022 : 0.042, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
        osc.connect(gain);
        gain.connect(target);
        osc.start(now);
        osc.stop(now + 0.08);
      });
      return;
    }

    // 'batente_stop': heavy solid wrought-iron bolt striking immovable iron batente
    [126, 365].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.072 : 0.034, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
      osc.connect(gain);
      gain.connect(target);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  public playDoorScratch(options?: { proximity?: 'table' | 'behind_chair_door' }): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const acoustics = this.getSpatialVoiceAcoustics(options?.proximity);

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
    filter.frequency.value = acoustics.scratchBandpassHz;
    filter.Q.value = 3.0;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = acoustics.lowpassHz * 1.15;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.044 * acoustics.gainMultiplier, now);

    src.connect(filter);
    filter.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /**
   * Builds a shared wooden-door acoustic chain (muffled oak lowpass + warm cabinet
   * resonance + subtle early wood reflection) used for both drop-in studio recordings
   * and provisional vocal synthesis in Cup 010 (§9).
   */
  private createWoodenDoorAcousticBus(
    target: GainNode,
    proximity?: 'table' | 'behind_chair_door'
  ): AudioNode {
    const ctx = this.ctx!;
    const acoustics = this.getSpatialVoiceAcoustics(proximity);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = acoustics.lowpassHz;
    lowpass.Q.value = 0.85;

    const cabinet = ctx.createBiquadFilter();
    cabinet.type = 'peaking';
    cabinet.frequency.value = 165;
    cabinet.Q.value = 1.6;
    cabinet.gain.value = 5.2;

    const proximityGain = ctx.createGain();
    proximityGain.gain.value = acoustics.gainMultiplier;

    const reflectionDelay = ctx.createDelay(0.1);
    reflectionDelay.delayTime.value = acoustics.reflectionDelaySec;
    const reflectionGain = ctx.createGain();
    reflectionGain.gain.value = acoustics.reflectionGain;

    lowpass.connect(cabinet);
    cabinet.connect(proximityGain);
    proximityGain.connect(target);
    proximityGain.connect(reflectionDelay);
    reflectionDelay.connect(reflectionGain);
    reflectionGain.connect(target);
    return lowpass;
  }

  /**
   * Non-blocking loader for optional drop-in studio voice recordings in `/assets/runtime/audio/`.
   * Can prefetch raw audio bytes even before AudioContext is unlocked, then decode immediately
   * once AudioContext is available so studio recordings play from the very first manifestation (§8).
   */
  private async tryLoadStudioDoorVoice(line: DoorVoiceLine010): Promise<AudioBuffer | null> {
    if (this.studioVoiceBuffers.has(line)) {
      return this.studioVoiceBuffers.get(line) ?? null;
    }
    const existingFlight = this.studioVoiceInFlight.get(line);
    if (existingFlight) return existingFlight;

    if (typeof fetch === 'undefined') {
      return null;
    }

    const work = (async (): Promise<AudioBuffer | null> => {
      try {
        let rawBytes = this.studioVoiceRawBytes.get(line);
        if (!this.studioVoiceChecked.has(line)) {
          this.studioVoiceChecked.add(line);
          const res = await fetch(AUDIO_ASSET_SLOTS[line]);
          if (!res.ok) {
            this.studioVoiceRawBytes.set(line, null);
            this.studioVoiceBuffers.set(line, null);
            return null;
          }
          const contentType = res.headers.get('content-type') ?? '';
          if (!contentType.includes('audio') && !contentType.includes('octet-stream')) {
            this.studioVoiceRawBytes.set(line, null);
            this.studioVoiceBuffers.set(line, null);
            return null;
          }
          rawBytes = await res.arrayBuffer();
          if (!rawBytes || rawBytes.byteLength === 0) {
            this.studioVoiceRawBytes.set(line, null);
            this.studioVoiceBuffers.set(line, null);
            return null;
          }
          this.studioVoiceRawBytes.set(line, rawBytes);
        }

        if (!rawBytes || rawBytes.byteLength === 0) {
          this.studioVoiceRawBytes.set(line, null);
          this.studioVoiceBuffers.set(line, null);
          return null;
        }
        const ctx = this.ctx ?? this.ensureContext();
        if (!ctx) {
          // Keep raw bytes cached until AudioContext unlocks on first user gesture
          return null;
        }
        const decoded = await ctx.decodeAudioData(rawBytes.slice(0));
        this.studioVoiceBuffers.set(line, decoded);
        return decoded;
      } catch {
        // Clear unreadable bytes so future plays immediately use reliable fallback synthesis (§8)
        this.studioVoiceRawBytes.set(line, null);
        this.studioVoiceBuffers.set(line, null);
        return null;
      } finally {
        this.studioVoiceInFlight.delete(line);
      }
    })();

    this.studioVoiceInFlight.set(line, work);
    return work;
  }

  /**
   * Proactively preloads all three Cup 010 studio vocal recordings (`nao`, `chega`, `eu_avisei`)
   * ahead of time (e.g., on Cup 010 entry) so real recordings play immediately on the very first
   * manifestation whenever files exist, keeping filtered synthesis strictly as fallback (§8).
   */
  public async preloadDoorVoices010(): Promise<Record<DoorVoiceLine010, boolean>> {
    const lines: DoorVoiceLine010[] = ['nao', 'chega', 'eu_avisei'];
    const results = await Promise.all(lines.map((line) => this.tryLoadStudioDoorVoice(line)));
    return {
      nao: Boolean(results[0] || this.studioVoiceRawBytes.get('nao')),
      chega: Boolean(results[1] || this.studioVoiceRawBytes.get('chega')),
      eu_avisei: Boolean(results[2] || this.studioVoiceRawBytes.get('eu_avisei')),
    };
  }

  public getDoorVoicePreloadState010(): Record<DoorVoiceLine010, 'decoded' | 'fetched' | 'fallback' | 'unchecked'> {
    const inspect = (line: DoorVoiceLine010): 'decoded' | 'fetched' | 'fallback' | 'unchecked' => {
      if (this.studioVoiceBuffers.get(line)) return 'decoded';
      if (this.studioVoiceRawBytes.get(line)) return 'fetched';
      if (this.studioVoiceChecked.has(line)) return 'fallback';
      return 'unchecked';
    };
    return {
      nao: inspect('nao'),
      chega: inspect('chega'),
      eu_avisei: inspect('eu_avisei'),
    };
  }

  /**
   * Reliable wood-muffled formant synthesis + subtle pt-BR spoken fallback for Cup 010 (§8).
   * Guaranteed to play whenever a studio drop-in recording is absent, unreadable, or fails decode.
   */
  private playSynthesizedDoorVoice010(
    line: DoorVoiceLine010,
    doorBus: AudioNode,
    proximity?: 'table' | 'behind_chair_door'
  ): void {
    if (!this.ctx || this.getEffectiveVoiceOutputLevel() <= 0.01) return;
    const acoustics = this.getSpatialVoiceAcoustics(proximity);

    const now = this.ctx.currentTime + 0.02;
    const contours: Record<
      DoorVoiceLine010,
      Array<{ offset: number; dur: number; f0Start: number; f0End: number; f1: number; f2: number }>
    > = {
      nao: [{ offset: 0.0, dur: 0.68, f0Start: 112, f0End: 86, f1: 320, f2: 760 }],
      chega: [
        { offset: 0.0, dur: 0.36, f0Start: 118, f0End: 102, f1: 420, f2: 1120 },
        { offset: 0.34, dur: 0.48, f0Start: 98, f0End: 82, f1: 310, f2: 740 },
      ],
      eu_avisei: [
        { offset: 0.0, dur: 0.25, f0Start: 108, f0End: 100, f1: 360, f2: 1080 },
        { offset: 0.25, dur: 0.3, f0Start: 114, f0End: 104, f1: 410, f2: 960 },
        { offset: 0.55, dur: 0.54, f0Start: 102, f0End: 80, f1: 295, f2: 880 },
      ],
    };

    for (const syl of contours[line]) {
      const start = now + syl.offset;
      const osc = this.ctx.createOscillator();
      const formant1 = this.ctx.createBiquadFilter();
      const formant2 = this.ctx.createBiquadFilter();
      const gain1 = this.ctx.createGain();
      const gain2 = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(syl.f0Start, start);
      osc.frequency.exponentialRampToValueAtTime(syl.f0End, start + syl.dur);

      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(syl.f1, start);
      formant1.Q.value = 4.4;

      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(syl.f2, start);
      formant2.Q.value = 5.2;

      gain1.gain.setValueAtTime(0.0004, start);
      gain1.gain.exponentialRampToValueAtTime(0.04, start + Math.min(0.11, syl.dur * 0.32));
      gain1.gain.exponentialRampToValueAtTime(0.0004, start + syl.dur);

      gain2.gain.setValueAtTime(0.0003, start);
      gain2.gain.exponentialRampToValueAtTime(0.018, start + Math.min(0.11, syl.dur * 0.32));
      gain2.gain.exponentialRampToValueAtTime(0.0003, start + syl.dur);

      osc.connect(formant1);
      osc.connect(formant2);
      formant1.connect(gain1);
      formant2.connect(gain2);
      gain1.connect(doorBus);
      gain2.connect(doorBus);

      osc.start(start);
      osc.stop(start + syl.dur + 0.04);
    }

    const effectiveVoice = this.getEffectiveChannelGain('voice') * this.masterVolume;
    if (effectiveVoice > 0.01 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(DOOR_VOICE_010_TEXT[line]);
        utter.lang = 'pt-BR';
        utter.rate = line === 'nao' ? 0.72 : line === 'chega' ? 0.74 : 0.78;
        utter.pitch = 0.62;
        utter.volume = Math.max(
          0.06,
          Math.min(0.76, effectiveVoice * acoustics.speechVolumeScale)
        );
        utter.onend = () => this.setVoiceDucking(false);
        utter.onerror = () => this.setVoiceDucking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback silently to formant cadence if speechSynthesis is unavailable
      }
    }
  }

  /**
   * Three distinct, weary, wood-muffled vocal lines behind the low door in Cup 010 (§8).
   * Opens acoustic headroom via `setVoiceDucking(true)`, plays an optional drop-in studio
   * recording through the wooden-door acoustic bus when available (including prefetched bytes),
   * and ALWAYS falls back cleanly to dual-formant wooden-door synthesis + gentle pt-BR muffled voice
   * if decoding, loading, or studio playback fails — a manifestation never goes silent.
   */
  public playDoorVoice010(
    line: DoorVoiceLine010,
    options?: { proximity?: 'table' | 'behind_chair_door' }
  ): void {
    const target = this.getVoiceTarget();
    if (!this.ctx || !target || this.getEffectiveChannelGain('voice') <= 0.01) return;

    const releaseMs = line === 'nao' ? 1450 : line === 'chega' ? 1750 : 2150;
    this.setVoiceDucking(true);
    if (typeof window !== 'undefined') {
      if (this.voiceDuckTimer !== null) {
        window.clearTimeout(this.voiceDuckTimer);
      }
      this.voiceDuckTimer = window.setTimeout(() => {
        this.setVoiceDucking(false);
      }, releaseMs);
    }

    const doorBus = this.createWoodenDoorAcousticBus(target, options?.proximity);
    const cachedStudio = this.studioVoiceBuffers.get(line);
    if (cachedStudio) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = cachedStudio;
        src.connect(doorBus);
        src.start(this.ctx.currentTime + 0.02);
        return;
      } catch {
        this.playSynthesizedDoorVoice010(line, doorBus, options?.proximity);
        return;
      }
    }

    // If raw studio audio bytes were already prefetched before AudioContext unlocked,
    // decode and play right away — and ALWAYS fall back to synthesis if decode fails or returns null!
    const prefetchedRaw = this.studioVoiceRawBytes.get(line);
    if (prefetchedRaw) {
      void this.tryLoadStudioDoorVoice(line)
        .then((decoded) => {
          if (decoded && this.ctx && !this.isAudioOutputBlocked()) {
            try {
              const src = this.ctx.createBufferSource();
              src.buffer = decoded;
              src.connect(doorBus);
              src.start(this.ctx.currentTime + 0.01);
              return;
            } catch {
              // Fall through to synthesized fallback below
            }
          }
          this.playSynthesizedDoorVoice010(line, doorBus, options?.proximity);
        })
        .catch(() => {
          this.playSynthesizedDoorVoice010(line, doorBus, options?.proximity);
        });
      return;
    }

    // Opportunistically warm-check optional drop-in studio file if not yet preloaded
    if (!this.studioVoiceChecked.has(line)) {
      void this.tryLoadStudioDoorVoice(line);
    }

    this.playSynthesizedDoorVoice010(line, doorBus, options?.proximity);
  }

  public playWearyVoiceMurmur(): void {
    this.playDoorVoice010('nao');
  }

  public playDoorKnock(options?: { proximity?: 'table' | 'behind_chair_door' }): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const acoustics = this.getSpatialVoiceAcoustics(options?.proximity);

    const osc = this.ctx.createOscillator();
    const lowpass = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    lowpass.type = 'lowpass';
    lowpass.frequency.value = acoustics.lowpassHz * 0.72;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.088 * acoustics.gainMultiplier, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.22);
    osc.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private lastPenScratchAtMs = 0;

  /** Delicate rag-paper rustle for flipping pages or opening loose sheets (§9) */
  public playPaperRustle(): void {
    if (this.playRecordedSfxIfReady('sfx_page_turn', 0.44, 0.05)) {
      return;
    }
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const dur = 0.24;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * 14));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + dur);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.036, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Soft crisp crease whisper when folding a paper sheet or closing an envelope flap (§9) */
  public playPaperFold(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const dur = 0.16;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(Math.sin(t * Math.PI), 0.7) * (1 - t * 0.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + dur);
    filter.Q.value = 1.7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.042, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Gentle fibrous cotton-paper tear for symbolic separation (§9) */
  public playPaperTear(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const dur = 0.34;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const grain = 0.55 + 0.45 * Math.sin(t * 58) * Math.cos(t * 23);
      const env = Math.sin(t * Math.PI) * grain;
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2750, now);
    filter.frequency.exponentialRampToValueAtTime(1480, now + dur);
    filter.Q.value = 1.25;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.046, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Quiet rate-limited nib/graphite scratch during writing or freehand drawing (§9) */
  public playPenScratch(): void {
    const nowMs = Date.now();
    if (nowMs - this.lastPenScratchAtMs < 115) return;
    this.lastPenScratchAtMs = nowMs;

    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;
    const dur = 0.065;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3100 + Math.random() * 450;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  /** Warm muted press of a brass signet stamping warm sealing wax (§9) */
  public playWaxSeal(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.065, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Soft leather-bound thump when closing the Caderno do Porão (§9) */
  public playNotebookClose(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(124, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.072, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Soft, hesitant water lapping in shallow ceramic bowl for Cup 011 wounded animal */
  public playAnimalDrink(): void {
    const target = this.getSfxTarget();
    if (!this.ctx || !target) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const laps = [0, 0.24, 0.52, 0.86];
    laps.forEach((offset, idx) => {
      const t = now + offset;
      // Soft filtered water droplet / lap pulse
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const baseFreq = 420 + (idx % 2) * 55;
      osc.frequency.setValueAtTime(baseFreq * 0.78, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, t + 0.11);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 680;
      filter.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.exponentialRampToValueAtTime(0.036, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.14);
    });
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
      case 'animal_drink':
        this.playAnimalDrink();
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
      case 'lock_key_engage':
        this.playLock007Cue('key_engage');
        return;
      case 'lock_key_friction':
        this.playLock007Cue('key_friction');
        return;
      case 'lock_cover_play':
        this.playLock007Cue('cover_play');
        return;
      case 'lock_interference_hit':
        this.playLock007Cue('interference_hit');
        return;
      case 'lock_cover_slide':
        this.playLock007Cue('cover_slide');
        return;
      case 'lock_linkage_move':
        this.playLock007Cue('linkage_move');
        return;
      case 'lock_batente_stop':
        this.playLock007Cue('batente_stop');
        return;
      case 'lock_key_withdraw':
        this.playLock007Cue('key_withdraw');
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
