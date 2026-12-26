import {
  BodePose,
  CameraFraming,
  CoffeeRingMark,
  EpisodeId,
  KettleServiceState,
  MusicalMood,
  WorldState,
} from './types';
import { EncounterAudioCue, MIN_DRINKABLE_VOLUME } from './encounterEngine';
import { transferKettleLiquidToCup } from './liquidTransfer';
import { createCoffeeDrink } from './simulation';
import {
  applyWorkshopBrewIdentityAndDose,
  checkWorkshopBrewDose,
  getCoffeeWorkshopAvailability,
  isWorkshopBrewActive,
} from './coffeeWorkshop';
import {
  applyCup004ComparisonRecognition,
  isCup006FullInspectionReady,
  resolveNonOverlappingCupPosition004,
} from './progressiveHintsHelpers';

/**
 * Unified contextual acting & living-world rules for Café com o Bode — Nigredo.
 * Purely deterministic acting, tabletop persistence, micro-puzzle clarity, and
 * autonomous pacing — zero LLM, zero scoring, zero forced timers.
 */
export type BodeLivingActivityId =
  | 'repouso_atento'
  | 'olhar_chuva'
  | 'beber_cafe'
  | 'observar_xicara'
  | 'olhar_cadeira_009'
  | 'escutar_porta_010'
  | 'escuta_quieta'
  | 'maos_recolhidas'
  | 'respirar_fundo';

export interface BodeLivingActivitySpec {
  id: BodeLivingActivityId;
  pose: BodePose;
  /** Subtle visual orientation offset in px/deg applied only to Bode's actor frame */
  subtleShiftX: number;
  subtleTiltDeg: number;
  /** Discreet accessible/diegetic description (never shown as loud HUD chatter) */
  quietCue: string;
  /** Optional very soft physical sound when Bode sips his own cup */
  softAudio: 'ceramic' | 'none';
  /** True when Bode raises his own cup so the tabletop cup sprite visually syncs with his gesture */
  syncsBodeCup: boolean;
}

export const BODE_LIVING_ACTIVITIES: Record<BodeLivingActivityId, BodeLivingActivitySpec> = {
  repouso_atento: {
    id: 'repouso_atento',
    pose: 'repouso',
    subtleShiftX: 0,
    subtleTiltDeg: 0,
    quietCue: 'O Bode repousa as mãos quietas sobre o balcão.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  olhar_chuva: {
    id: 'olhar_chuva',
    pose: 'olhar_janela',
    subtleShiftX: -6,
    subtleTiltDeg: -1.4,
    quietCue: 'O Bode acompanha por um instante a chuva nos vidros altos.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  beber_cafe: {
    id: 'beber_cafe',
    pose: 'beber',
    subtleShiftX: -2,
    subtleTiltDeg: 0.6,
    quietCue: 'O Bode toma um gole calmo da própria xícara.',
    softAudio: 'ceramic',
    syncsBodeCup: true,
  },
  observar_xicara: {
    id: 'observar_xicara',
    pose: 'olhar_xicara',
    subtleShiftX: 2,
    subtleTiltDeg: 0.9,
    quietCue: 'O Bode observa o vapor perder força sobre a madeira.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  olhar_cadeira_009: {
    id: 'olhar_cadeira_009',
    pose: 'inclinacao_cabeca',
    subtleShiftX: 7,
    subtleTiltDeg: 1.8,
    quietCue: 'O Bode pousa o olhar sereno sobre a cadeira vazia ao seu lado.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  escutar_porta_010: {
    id: 'escutar_porta_010',
    pose: 'escuta',
    subtleShiftX: 6,
    subtleTiltDeg: 1.5,
    quietCue: 'O Bode inclina levemente a cabeça na direção da porta baixa.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  escuta_quieta: {
    id: 'escuta_quieta',
    pose: 'escuta',
    subtleShiftX: 0,
    subtleTiltDeg: 0.5,
    quietCue: 'O Bode escuta a chuva e o silêncio da sala sem pressa.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  maos_recolhidas: {
    id: 'maos_recolhidas',
    pose: 'maos_juntas',
    subtleShiftX: 0,
    subtleTiltDeg: -0.35,
    quietCue: 'O Bode entrelaça as mãos escuras sobre a madeira, em calma paciente.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
  respirar_fundo: {
    id: 'respirar_fundo',
    pose: 'respiracao_pesada',
    subtleShiftX: 0,
    subtleTiltDeg: 0.3,
    quietCue: 'O Bode fecha os olhos por um instante e solta um ar mais demorado.',
    softAudio: 'none',
    syncsBodeCup: false,
  },
};

const PROTECTED_DRAMATIC_POSES: readonly BodePose[] = [
  'servir_cafe',
  'manipular_objeto',
  'direcionar_porta',
  'empurrar_xicara',
];

export function getBodeActivitySequenceForEpisode(
  episodeId: EpisodeId
): readonly BodeLivingActivityId[] {
  if (episodeId === '009') {
    return ['repouso_atento', 'olhar_cadeira_009', 'respirar_fundo', 'olhar_chuva', 'maos_recolhidas', 'escuta_quieta'];
  }
  if (episodeId === '010') {
    return ['escutar_porta_010', 'escuta_quieta', 'respirar_fundo', 'observar_xicara', 'maos_recolhidas', 'olhar_chuva'];
  }
  if (episodeId === '004') {
    return ['repouso_atento', 'observar_xicara', 'maos_recolhidas', 'olhar_chuva', 'beber_cafe', 'respirar_fundo'];
  }
  return ['repouso_atento', 'olhar_chuva', 'beber_cafe', 'maos_recolhidas', 'observar_xicara', 'respirar_fundo'];
}

export interface UnifiedBodeActingInput {
  episodeId: EpisodeId;
  stepId: string;
  basePose: BodePose;
  currentActivityId: BodeLivingActivityId | null;
  /** Memory of the last completed acting activity so finishing a 3-phase arc advances variety instead of repeating sequence[1] (§3) */
  lastActivityId?: BodeLivingActivityId | null;
  isTextRevealing: boolean;
  isDwellingInSilence: boolean;
  isFreeLingering: boolean;
  framing: CameraFraming;
  isPouring: boolean;
  /** §6: Additional coordinator guards so autonomous acting never collides with real interactions */
  isCoffeeServiceActive?: boolean;
  isManipulatingObject?: boolean;
  hasProtectedManifestation?: boolean;
  isPaused?: boolean;
}

/**
 * Single authoritative contextual acting coordinator for O Bode (§3, §6 & §8).
 * Replaces competing idle/living timers so Bode's posture always respects:
 * - pause state, coffee service in progress, or active pointer manipulation
 * - active pouring, protected dramatic poses, or protected manifestations
 * - active dialogue text reveal (never fidgets mid-sentence)
 * - behind-counter knife sharpening in 007 arrival
 * - synchronized tabletop object cues (e.g. Bode's own cup lifting when drinking)
 * - organic variety across completed acting arcs via `lastActivityId` without immediate repeats
 */
export function selectUnifiedBodeActing(
  input: UnifiedBodeActingInput
): BodeLivingActivitySpec | null {
  if (input.isPaused) return null;
  if (input.isPouring) return null;
  if (input.isCoffeeServiceActive) return null;
  if (input.isManipulatingObject) return null;
  if (input.hasProtectedManifestation) return null;
  if (PROTECTED_DRAMATIC_POSES.includes(input.basePose)) return null;
  // Never override Bode while he is actively sharpening the knife behind the counter in 007
  if (input.episodeId === '007' && input.stepId === 'm007_chegada_faca') return null;
  // Hold still while active dialogue lines are still revealing (§6)
  if (input.isTextRevealing) {
    return null;
  }

  const sequence = getBodeActivitySequenceForEpisode(input.episodeId);
  const anchorId = input.currentActivityId ?? input.lastActivityId ?? null;
  if (!anchorId) {
    return BODE_LIVING_ACTIVITIES[sequence[1] ?? sequence[0]];
  }
  const idx = sequence.indexOf(anchorId);
  const nextId = idx === -1 ? sequence[0] : sequence[(idx + 1) % sequence.length];
  return BODE_LIVING_ACTIVITIES[nextId];
}

/**
 * §6: Deterministic variable autonomous cadence avoiding mechanical fixed intervals.
 */
export function getAutonomousCafeIntervalMs(cycleIndex: number, isDwellingInSilence: boolean): number {
  const basePattern = isDwellingInSilence
    ? [7200, 9600, 8100, 10800]
    : [9400, 12200, 10400, 13400];
  return basePattern[Math.abs(cycleIndex) % basePattern.length];
}

export type BodeActingPhase = 'inicio' | 'desenvolvimento' | 'retorno';

export interface BodeActingPhaseTransform {
  shiftX: number;
  shiftY: number;
  tiltDeg: number;
  scale: number;
  cupLifted: boolean;
}

/**
 * Three-phase physical acting arc (`inicio` -> `desenvolvimento` -> `retorno`) so
 * Bode's gestures (especially lifting and sipping his own cup) unfold continuously
 * instead of snapping abruptly between static poses.
 */
export function getBodeActingPhaseTransform(
  activity: BodeLivingActivitySpec | null,
  phase: BodeActingPhase
): BodeActingPhaseTransform {
  if (!activity) {
    return { shiftX: 0, shiftY: 0, tiltDeg: 0, scale: 1, cupLifted: false };
  }
  if (activity.id === 'beber_cafe') {
    if (phase === 'inicio') {
      return { shiftX: -1, shiftY: 2.5, tiltDeg: 0.35, scale: 1.004, cupLifted: true };
    }
    if (phase === 'desenvolvimento') {
      return { shiftX: -2.5, shiftY: -2, tiltDeg: 0.75, scale: 1.01, cupLifted: true };
    }
    return { shiftX: -0.5, shiftY: 1, tiltDeg: 0.15, scale: 1.002, cupLifted: false };
  }

  const factor = phase === 'inicio' ? 0.48 : phase === 'desenvolvimento' ? 1 : 0.28;
  return {
    shiftX: Number((activity.subtleShiftX * factor).toFixed(2)),
    shiftY: phase === 'desenvolvimento' ? -1 : 0,
    tiltDeg: Number((activity.subtleTiltDeg * factor).toFixed(2)),
    scale: phase === 'desenvolvimento' ? 1.005 : 1,
    cupLifted: false,
  };
}

/**
 * Single authoritative source of truth for whether Bode's own tabletop cup is lifted (§4).
 * When a 3-phase acting activity is active, `beber_cafe` defers strictly to the current
 * phase transform (`inicio`/`desenvolvimento` = lifted, `retorno` = cleanly set back down),
 * eliminating the desync where `activePose === 'beber'` kept the cup hidden during `retorno`.
 */
export function isBodeCupLifted(
  basePose: BodePose,
  activity: BodeLivingActivitySpec | null,
  phase: BodeActingPhase
): boolean {
  if (activity) {
    return getBodeActingPhaseTransform(activity, phase).cupLifted;
  }
  return basePose === 'beber';
}

export interface BodeReadingUnitCue {
  speakerRole: 'bode' | 'protagonist' | 'narrator' | 'door_voice' | 'manifestation';
  text: string;
  isSensoryContext: boolean;
}

export type BodeCupCyclePhase = 'abertura' | 'mesa' | 'aprofundamento' | 'permanencia';

export interface BodeCupCyclePhaseInput {
  episodeId: EpisodeId;
  stepId: string;
  coffeeServed?: boolean;
  isDwellingInSilence?: boolean;
  isFreeLingering?: boolean;
}

/**
 * Maps the current stage of the morning/cup into a natural atmospheric rhythm for O Bode.
 * Instead of reacting abruptly to every click, Bode's calm organic posture cycle evolves
 * gracefully as the morning unfolds from arrival -> table -> deepening -> lingering.
 */
export function resolveBodeCupCyclePhase(input: BodeCupCyclePhaseInput): BodeCupCyclePhase {
  const step = (input.stepId || '').toLowerCase();
  if (
    input.isDwellingInSilence ||
    input.isFreeLingering ||
    step.includes('silencio') ||
    step.includes('despedida') ||
    step.includes('encerramento') ||
    step.includes('permanencia') ||
    step.includes('final')
  ) {
    return 'permanencia';
  }
  if (
    step.includes('escada') ||
    step.includes('vapor') ||
    step.includes('porta') ||
    step.includes('nome') ||
    step.includes('medo') ||
    step.includes('manifesta') ||
    step.includes('reflexo') ||
    step.includes('sombra') ||
    step.includes('faca') ||
    step.includes('corte') ||
    step.includes('limite') ||
    step.includes('marca') ||
    step.includes('ruptura') ||
    step.includes('descer') ||
    step.includes('mov6') ||
    step.includes('mov7') ||
    step.includes('mov8')
  ) {
    return 'aprofundamento';
  }
  if (
    step.includes('limiar') ||
    step.includes('chegada') ||
    step.includes('abertura') ||
    step.includes('entrada') ||
    step.includes('mov1') ||
    step.includes('mov2') ||
    step.includes('mov3') ||
    (input.episodeId === '001' && input.coffeeServed === false)
  ) {
    return 'abertura';
  }
  return 'mesa';
}

/**
 * Returns the calm, unhurried pose cycle suited to the current part of the cup.
 * Poses flow organically on Bode's own natural tempo rather than firing on player clicks.
 */
export function getBodeCupCyclePoses(
  phase: BodeCupCyclePhase,
  options: { canSipOwnCup?: boolean } = {}
): readonly BodePose[] {
  const canSip = options.canSipOwnCup ?? true;
  switch (phase) {
    case 'abertura':
      return ['repouso', 'escuta', 'maos_juntas', 'olhar_janela'];
    case 'mesa':
      return canSip
        ? ['repouso', 'maos_juntas', 'olhar_xicara', 'beber', 'sorriso_discreto']
        : ['repouso', 'maos_juntas', 'olhar_xicara', 'sorriso_discreto'];
    case 'aprofundamento':
      return ['escuta', 'maos_juntas', 'respiracao_pesada', 'olhar_xicara'];
    case 'permanencia':
      return canSip
        ? ['repouso', 'olhar_janela', 'beber', 'respiracao_pesada', 'maos_juntas']
        : ['repouso', 'olhar_janela', 'respiracao_pesada', 'maos_juntas'];
  }
}

/**
 * Unhurried, non-mechanical cadence (14–20s) for Bode's natural seated posture cycle.
 */
export function getBodeCupCycleIntervalMs(cycleIndex: number, phase: BodeCupCyclePhase): number {
  const patterns: Record<BodeCupCyclePhase, readonly number[]> = {
    abertura: [14800, 17400, 15900, 18600],
    mesa: [13900, 16800, 15200, 17900],
    aprofundamento: [16400, 19600, 17800, 20800],
    permanencia: [15400, 18800, 16900, 20100],
  };
  const arr = patterns[phase];
  return arr[Math.abs(cycleIndex) % arr.length];
}

export interface SynchronizedBodePoseInput {
  episodeId: EpisodeId;
  stepId: string;
  basePose: BodePose;
  /** Retained for backward compatibility; routine reading clicks no longer force abrupt pose cuts */
  activeUnit?: BodeReadingUnitCue | null;
  hasProtectedManifestation?: boolean;
  servicePoseOverride?: BodePose | null;
  isPouring?: boolean;
  autonomousPose?: BodePose | null;
  /** Calm pose from Bode's own natural cup-phase cycle (independent of clicks) */
  naturalCyclePose?: BodePose | null;
  isDwellingInSilence?: boolean;
  isFreeLingering?: boolean;
}

/**
 * Resolves O Bode's active pose prioritizing stillness and organic being over click reactions:
 * 1. Protected narrative manifestation (steam staircase, door reveal, 009 silent pour)
 * 2. Physically necessary dramatic actions (serving coffee, pushing cup, pointing to door, handling object)
 * 3. Active coffee service / pouring
 * 4. Autonomous living activity (e.g. calm 3-phase sip)
 * 5. Natural cup-phase living cycle (evolves gently with the part of the cup, NOT per click)
 * 6. Base / rest pose
 */
export function resolveSynchronizedBodePose(input: SynchronizedBodePoseInput): BodePose {
  // 1. Protected narrative manifestation or necessary physical/dramatic pose
  if (input.hasProtectedManifestation) {
    return input.basePose;
  }
  if (
    PROTECTED_DRAMATIC_POSES.includes(input.basePose) &&
    input.stepId !== 'm002_chegada' &&
    input.stepId !== 'm002_explorar_colher'
  ) {
    return input.basePose;
  }

  // 2. Active material coffee service or pouring
  if (input.servicePoseOverride) {
    return input.servicePoseOverride;
  }
  if (input.isPouring) {
    return 'servir_cafe';
  }

  // 3. Autonomous living activity (3-phase calm action)
  if (input.autonomousPose) {
    return input.autonomousPose;
  }

  // 4. Natural cup-phase living cycle (calm, unhurried, click-independent)
  if (input.naturalCyclePose) {
    return input.naturalCyclePose;
  }

  // 5. Base / rest
  return input.basePose ?? 'repouso';
}

/**
 * Four living behavioral regimes for O Bode (§15 & §17):
 * - `cotidiano`: ordinary breathing, resting, sipping, gazing out the window
 * - `atencao`: quiet shift of attention following a player's material change or nearing discovery
 * - `manifestacao`: meaningful stillness suspending competing everyday gestures during key events
 * - `retorno`: calm resumption of ordinary presence once a manifestation has settled
 */
export type BodeBehavioralRegime = 'cotidiano' | 'atencao' | 'manifestacao' | 'retorno';

export interface BodeBehavioralRegimeOptions {
  isLampFlickering?: boolean;
  isSilentPourAnimating009?: boolean;
  isManipulating?: boolean;
  isFreeLingering?: boolean;
}

export function resolveBodeBehavioralRegime(
  world: WorldState,
  options: BodeBehavioralRegimeOptions = {}
): BodeBehavioralRegime {
  const ep = world.dramaturgia.activeEpisodeId;

  if (options.isLampFlickering || options.isSilentPourAnimating009) {
    return 'manifestacao';
  }

  if (ep === '001') {
    const enc = world.encounter001;
    if (
      enc.stepId === 'mov7_vapor_escada' ||
      enc.stepId === 'mov7_olhar_porta' ||
      enc.steamManifestationPhase === 'hesitating'
    ) {
      return 'manifestacao';
    }
    if (enc.stepId === 'mov8_silencio_livre' || options.isFreeLingering) {
      return 'retorno';
    }
    if (
      enc.stepId === 'mov2_limiar' ||
      enc.stepId === 'mov6_escutar_trono' ||
      options.isManipulating
    ) {
      return 'atencao';
    }
    return 'cotidiano';
  }

  if (ep === '002') {
    const enc = world.encounter002;
    const rawCoverage = enc.clothCoverage ?? (enc.clothOnLamp ? 1 : 0);
    if (enc.reflectionSmileState === 'settled_true' || enc.stepId === 'm002_silencio_livre' || options.isFreeLingering) {
      return 'retorno';
    }
    const study002 = evaluateLightReflectionStudy002(world);
    if (
      enc.lampFlickered ||
      study002.isLegibleForDiscovery ||
      enc.stepId === 'm002_filtrar_luz' ||
      enc.stepId === 'm002_comparacao'
    ) {
      return 'manifestacao';
    }
    if (rawCoverage >= 0.22 || enc.spoonObserved || options.isManipulating) {
      return 'atencao';
    }
    return 'cotidiano';
  }

  if (ep === '003') {
    const enc = world.encounter003;
    if (enc.jarPlacedOnShelf || enc.stepId === 'm003_silencio_livre' || options.isFreeLingering) {
      return 'retorno';
    }
    if (
      (enc.medoReappeared && !enc.medoSpokenByProtagonist) ||
      enc.cupLeaking ||
      enc.stepId === 'm003_resistencia_xicara'
    ) {
      return 'manifestacao';
    }
    if (
      enc.openedJars.includes('medo_escuro') ||
      enc.chalkErasedWords.length > 0 ||
      enc.boardObservedIndependently ||
      options.isManipulating
    ) {
      return 'atencao';
    }
    return 'cotidiano';
  }

  if (ep === '004') {
    const enc = world.encounter004;
    if (enc.stepId === 'm004_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (enc.cupsCompared || enc.reflectionPhase >= 3) return 'manifestacao';
    if (enc.reflectionPhase >= 1 || options.isManipulating) return 'atencao';
    return 'cotidiano';
  }

  if (ep === '006') {
    const enc = world.encounter006;
    if (enc.stepId === 'm006_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (enc.stepId === 'm006_estalo_silencio') return 'manifestacao';
    if (enc.cupInspected || enc.mirrorInspected || options.isManipulating) return 'atencao';
    return 'cotidiano';
  }

  if (ep === '007') {
    const enc = world.encounter007;
    if (enc.stepId === 'm007_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      enc.spatialStage === 'cellar_threshold' ||
      enc.stepId === 'm007_limiar_porta' ||
      enc.stepId === 'm007_decisao_limiar'
    ) {
      return 'manifestacao';
    }
    if (!enc.blackLidOnCup || enc.doorRecognized || options.isManipulating) return 'atencao';
    return 'cotidiano';
  }

  if (ep === '009') {
    const enc = world.encounter009;
    if (enc.stepId === 'm009_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (enc.stepId === 'm009_silencio_rangido' || enc.chairCreaked) return 'manifestacao';
    if (enc.secondCupServed || options.isManipulating) return 'atencao';
    return 'cotidiano';
  }

  if (ep === '010') {
    const enc = world.encounter010;
    if (enc.stepId === 'm010_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      enc.listeningSessionActive ||
      enc.stepId.includes('voz') ||
      enc.stepId.includes('escuta') ||
      enc.stepId.includes('porta')
    ) {
      return 'manifestacao';
    }
    return options.isManipulating ? 'atencao' : 'cotidiano';
  }

  if (ep === '011') {
    const enc = world.encounter011;
    if (enc.stepId === 'm011_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      enc.animalState === 'sniffing' ||
      enc.animalState === 'drinking' ||
      enc.animalState === 'retreated' ||
      enc.stepId.includes('animal') ||
      enc.stepId.includes('aproxima')
    ) {
      return 'manifestacao';
    }
    if (enc.bowlPlacedNearDoor || enc.clothPlacedBesideBowl || options.isManipulating) {
      return 'atencao';
    }
    return 'cotidiano';
  }

  if (ep === '012') {
    const enc = world.encounter012;
    if (enc.stepId === 'm012_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      enc.boundaryStage === 'resistance' ||
      enc.boundaryStage === 'oscillation' ||
      enc.stepId.includes('sal') ||
      enc.stepId.includes('limite') ||
      enc.stepId.includes('fronteira')
    ) {
      return 'manifestacao';
    }
    return options.isManipulating ? 'atencao' : 'cotidiano';
  }

  if (ep === '015') {
    const enc = world.encounter015;
    if (enc.stepId === 'm015_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      (enc.pullTestedAgainstCord && !enc.cordCut) ||
      enc.stepId.includes('corte') ||
      enc.stepId.includes('corda')
    ) {
      return 'manifestacao';
    }
    return options.isManipulating ? 'atencao' : 'cotidiano';
  }

  if (ep === '016') {
    const enc = world.encounter016;
    if (enc.stepId === 'm016_silencio_livre' || options.isFreeLingering) return 'retorno';
    if (
      enc.descentView !== 'table' ||
      enc.stepId.includes('escada') ||
      enc.stepId.includes('porao') ||
      enc.stepId.includes('descer')
    ) {
      return 'manifestacao';
    }
    if (enc.lanternLit || options.isManipulating) return 'atencao';
    return 'cotidiano';
  }

  if (ep === 'ruptura_1') {
    if (world.dramaturgia.ruptura1Stage === 'manifested' || world.dramaturgia.ruptura1Stage === 'concluded') {
      return 'retorno';
    }
    return 'manifestacao';
  }

  if (options.isFreeLingering) return 'retorno';
  return options.isManipulating ? 'atencao' : 'cotidiano';
}

export const BODE_ACTING_TIMING = {
  inicioEndMs: 750,
  desenvolvimentoEndMs: 5200,
  retornoEndMs: 6350,
} as const;

export interface BodeActingTimelineState {
  phase: BodeActingPhase;
  completed: boolean;
  nextTransitionInMs: number | null;
}

/**
 * Pure deterministic phase & completion evaluator for Bode's 3-phase acting arc (§5).
 * Supports pausing/resuming from the exact prior elapsed time and cleanly finishing the
 * gesture after `retorno` so Bode never stays stuck in a gesture pose.
 */
export function computeBodeActingTimeline(elapsedMs: number): BodeActingTimelineState {
  const clamped = Math.max(0, elapsedMs);
  if (clamped < BODE_ACTING_TIMING.inicioEndMs) {
    return {
      phase: 'inicio',
      completed: false,
      nextTransitionInMs: BODE_ACTING_TIMING.inicioEndMs - clamped,
    };
  }
  if (clamped < BODE_ACTING_TIMING.desenvolvimentoEndMs) {
    return {
      phase: 'desenvolvimento',
      completed: false,
      nextTransitionInMs: BODE_ACTING_TIMING.desenvolvimentoEndMs - clamped,
    };
  }
  if (clamped < BODE_ACTING_TIMING.retornoEndMs) {
    return {
      phase: 'retorno',
      completed: false,
      nextTransitionInMs: BODE_ACTING_TIMING.retornoEndMs - clamped,
    };
  }
  return {
    phase: 'retorno',
    completed: true,
    nextTransitionInMs: null,
  };
}

/**
 * Backward-compatible wrapper preserved for existing callers and unit tests.
 */
export function selectNextAutonomousBodeActivity(
  episodeId: EpisodeId,
  basePose: BodePose,
  currentActivityId: BodeLivingActivityId | null
): BodeLivingActivitySpec | null {
  return selectUnifiedBodeActing({
    episodeId,
    stepId: '',
    basePose,
    currentActivityId,
    isTextRevealing: false,
    isDwellingInSilence: false,
    isFreeLingering: false,
    framing: 'plano_encontro',
    isPouring: false,
  });
}

/**
 * Tactile, zero-reward physical feedback when the player interacts directly
 * with matter on the frontal oak tabletop (Mesa Viva principle).
 */
export type TabletopMaterialGesture =
  | 'warm_hands_on_cup'
  | 'nudge_cup_on_oak'
  | 'touch_untouched_cup_009'
  | 'touch_iron_kettle_009'
  | 'touch_floor_cup_010'
  | 'gaze_rain_window';

export interface MaterialSensoryFeedback {
  impression: string;
  audioCue: 'ceramic' | 'wood_creak' | 'none';
  rippleCoffee: boolean;
  leavesSubtleRing: boolean;
}

/**
 * Evaluates pure material/tactile feedback grounded in actual physical state
 * (cup fill, real coffee temperature, 009/010 service state) without ever
 * concluding an episode or inventing supernatural rewards.
 */
export function evaluateTabletopMaterialGesture(
  world: WorldState,
  episodeId: EpisodeId,
  gesture: TabletopMaterialGesture
): MaterialSensoryFeedback {
  const cup = world.tableObjects.xicara;

  switch (gesture) {
    case 'warm_hands_on_cup': {
      if (cup.fill <= 0.08) {
        return {
          impression: 'A cerâmica vazia conserva apenas o peso seco e morno da manhã.',
          audioCue: 'ceramic',
          rippleCoffee: false,
          leavesSubtleRing: false,
        };
      }
      if (cup.heat >= 0.58) {
        return {
          impression: 'O calor vivo da porcelana sobe pelas palmas devagar; o café responde em anéis sutis.',
          audioCue: 'ceramic',
          rippleCoffee: true,
          leavesSubtleRing: false,
        };
      }
      if (cup.heat >= 0.28) {
        return {
          impression: 'A xícara já perdeu o primeiro ardor — repousa morna contra os dedos.',
          audioCue: 'ceramic',
          rippleCoffee: true,
          leavesSubtleRing: false,
        };
      }
      return {
        impression: 'O café esfriou junto à madeira; a superfície escura quase não se move ao toque.',
        audioCue: 'ceramic',
        rippleCoffee: true,
        leavesSubtleRing: false,
      };
    }

    case 'nudge_cup_on_oak': {
      const canRing = cup.fill > 0.14 && cup.heat > 0.25;
      return {
        impression: canRing
          ? 'O pires desliza sobre o carvalho antigo e deixa um halo tênue onde estava pousado.'
          : 'A cerâmica desliza devagar sobre o veio gasto da mesa.',
        audioCue: 'ceramic',
        rippleCoffee: cup.fill > 0.08,
        leavesSubtleRing: canRing,
      };
    }

    case 'touch_untouched_cup_009':
      if (!world.encounter009.secondCupServed) {
        return {
          impression:
            'A segunda xícara ainda está vazia diante da cadeira ao seu lado, aguardando em silêncio.',
          audioCue: 'none',
          rippleCoffee: false,
          leavesSubtleRing: false,
        };
      }
      return {
        impression:
          'Você detém a mão junto à borda. A segunda xícara permanece servida e intocada diante da cadeira vazia.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };

    case 'touch_iron_kettle_009':
      return {
        impression: 'O ferro fosco do bule é pesado e denso — guarda o calor sem devolver ruído.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };

    case 'touch_floor_cup_010': {
      if (!world.encounter010.doorCupServed) {
        return {
          impression:
            'Uma xícara ainda vazia repousa sobre a soleira diante da porta baixa atrás da cadeira.',
          audioCue: 'none',
          rippleCoffee: false,
          leavesSubtleRing: false,
        };
      }
      const stage = world.encounter010.doorCupReductionStage;
      return {
        impression:
          stage >= 2
            ? 'Da mesa, nota-se apenas o fundo escuro restante na xícara diante da soleira baixa.'
            : stage === 1
              ? 'Sem que ninguém se aproximasse, o café diante da porta baixa já desceu quase à metade.'
              : 'A xícara pousada no chão solta um fio quieto de vapor diante da madeira fechada.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };
    }

    case 'gaze_rain_window':
      return {
        impression:
          episodeId === '009'
            ? 'A chuva escorre pelos vidros altos; lá dentro, o silêncio ao lado da cadeira vazia não pede nada.'
            : 'Os fios de chuva descem devagar pelo vidro embaçado enquanto a sala respira no próprio ritmo.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };
  }
}

/**
 * True Mesa Viva persistence for nudging/sliding the cup across the shared oak tabletop (§9).
 * Updates `world.tableObjects.xicara` directly AND anchors any newly formed coffee ring mark
 * at the EXACT `(origX, origY)` coordinates where the saucer rested before moving!
 */
export function nudgeCupOnOakTable(
  world: WorldState,
  deltaLogicalX?: number
): { world: WorldState; feedback: MaterialSensoryFeedback; ringAdded: CoffeeRingMark | null } {
  const cup = world.tableObjects.xicara;
  const feedback = evaluateTabletopMaterialGesture(world, world.dramaturgia.activeEpisodeId, 'nudge_cup_on_oak');

  const origX = Math.round(cup.x);
  const origY = Math.round(cup.y);
  const stepX =
    typeof deltaLogicalX === 'number'
      ? deltaLogicalX
      : origX > 520
        ? -26
        : 26;
  const nextX = Math.max(220, Math.min(800, origX + stepX));

  let nextRings = world.coffeeRings;
  let ringAdded: CoffeeRingMark | null = null;
  if (feedback.leavesSubtleRing) {
    const alreadyNear = world.coffeeRings.some(
      (r) => Math.hypot(r.x - origX, r.y - origY) < 12
    );
    if (!alreadyNear) {
      ringAdded = {
        x: origX,
        y: origY,
        opacity: Number(Math.min(0.45, 0.16 + cup.heat * 0.18).toFixed(2)),
      };
      nextRings = [...world.coffeeRings, ringAdded].slice(-14);
    }
  }

  return {
    world: {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          x: nextX,
        },
      },
      coffeeRings: nextRings,
    },
    feedback,
    ringAdded,
  };
}

// ============================================================================
// SHARED MESA VIVA MATERIAL GRAMMAR (§6 & §9)
// ============================================================================

/**
 * Shared physical rule: a vessel covered by a lid cannot be drunk from directly
 * until the lid is lifted away (§6 & §9).
 */
export function isVesselCoveredForDrinking(world: WorldState): boolean {
  return world.dramaturgia.activeEpisodeId === '007' && world.encounter007.blackLidOnCup;
}

/**
 * Shared physical rule: computes an independent resting coordinate on the oak tabletop
 * beside the cup when a cover/lid is lifted off its supporting vessel (§6 & §9).
 */
export function computeDetachedLidPosition007(cupPos: { x: number; y: number }): {
  x: number;
  y: number;
} {
  return {
    x: Math.max(180, Math.round(cupPos.x - 175)),
    y: Math.min(540, Math.round(cupPos.y + 26)),
  };
}

/**
 * Shared physical rule: an object resting on a support moves with its support while attached,
 * and preserves its own independent tabletop coordinates once separated (§6 & §9).
 */
export function resolveSupportedObjectPosition(
  attached: boolean,
  supportPos: { x: number; y: number },
  independentPos: { x: number; y: number } | null | undefined,
  fallbackDetachedOffset: { dx: number; dy: number } = { dx: -175, dy: 26 }
): { x: number; y: number } {
  if (attached) {
    return { x: Math.round(supportPos.x), y: Math.round(supportPos.y) };
  }
  if (independentPos) {
    return { x: Math.round(independentPos.x), y: Math.round(independentPos.y) };
  }
  return {
    x: Math.max(180, Math.round(supportPos.x + fallbackDetachedOffset.dx)),
    y: Math.min(540, Math.round(supportPos.y + fallbackDetachedOffset.dy)),
  };
}

/**
 * Maps direct clicking/listening at the low door behind the chair in Cup 010
 * to the natural next listening choice.
 */
export function getDirectDoorListenChoiceFor010(world: WorldState): string | null {
  switch (world.encounter010.stepId) {
    case 'm010_chegada_porta_atras':
      return 'escutar_arranhao_010';
    case 'm010_arranhao':
      return 'escutar_nao_010';
    case 'm010_nao':
      return 'escutar_chega_010';
    case 'm010_chega':
      return 'escutar_eu_avisei_010';
    case 'm010_eu_avisei':
      return 'escutar_ultima_batida_010';
    default:
      return null;
  }
}

/**
 * Autonomous listening-session progression for Cup 010.
 * Advances only on pure single-continuation listening pauses (`m010_arranhao`, `m010_chega`)
 * and pauses respectfully whenever the beat offers personal spoken reactions or decisions
 * (`m010_nao`, `m010_eu_avisei`, `m010_ultima_batida`, `m010_guardanapo_escuta`).
 */
export function getNextAutonomousListeningChoice010(
  world: WorldState,
  paused = false
): string | null {
  if (paused) return null;
  if (world.dramaturgia.activeEpisodeId !== '010') return null;
  const enc = world.encounter010;
  if (enc.isDwellingInSilence) return null;
  if (!enc.listeningSessionActive) return null;

  switch (enc.stepId) {
    case 'm010_arranhao':
      return 'escutar_nao_010';
    case 'm010_chega':
      return 'escutar_eu_avisei_010';
    // Pause respectfully whenever personal spoken choices/questions or napkin options are present:
    case 'm010_nao':
    case 'm010_eu_avisei':
    case 'm010_ultima_batida':
    case 'm010_guardanapo_escuta':
    default:
      return null;
  }
}

/**
 * Resolves the exact replayable audio cue & caption for the most recent off-stage event
 * heard in Cup 010 so players can re-listen if they missed a subtle whisper (§12).
 */
export function getReplayEventFor010(
  world: WorldState
): { audioCue: EncounterAudioCue; caption: string } | null {
  const events = world.encounter010.heardEvents;
  if (events.length === 0) return null;
  const last = events[events.length - 1];
  switch (last) {
    case 'scratch':
      return {
        audioCue: 'door_scratch',
        caption: 'Som atrás da porta baixa: arranhão lento na madeira.',
      };
    case 'nao':
      return {
        audioCue: 'voice_nao',
        caption: 'Voz cansada atrás da porta baixa: “Não.”',
      };
    case 'chega':
      return {
        audioCue: 'voice_chega',
        caption: 'Voz cansada atrás da porta baixa: “Chega.”',
      };
    case 'eu_avisei':
      return {
        audioCue: 'voice_eu_avisei',
        caption: 'Voz antiga atrás da porta baixa: “Eu avisei.”',
      };
    case 'final_knock':
      return {
        audioCue: 'door_knock',
        caption: 'Som atrás da porta baixa: uma única batida cansada na madeira.',
      };
  }
}

/**
 * In Cup 009 (A Cadeira Vazia), O Bode may naturally initiate the silent iron-kettle pour
 * on arrival without waiting for explicit textual permission, unless paused or dwelling in silence.
 */
export function shouldTriggerAutonomousSilentPourIn009(
  world: WorldState,
  paused = false
): boolean {
  if (paused) return false;
  if (world.dramaturgia.activeEpisodeId !== '009') return false;
  const enc = world.encounter009;
  if (enc.isDwellingInSilence) return false;
  if (enc.secondCupServed) return false;
  return enc.stepId === 'm009_chegada_cadeira_lado';
}

/**
 * In Cup 009 (A Cadeira Vazia), dwelling genuinely in silence or stillness AFTER the
 * silent iron-kettle pour can organically let the wooden chair creak once.
 * Strictly requires `secondCupServed === true` and `chairCreaked === false` (§11).
 */
export function shouldTriggerAutonomousChairCreakIn009(world: WorldState): boolean {
  const enc = world.encounter009;
  if (world.dramaturgia.activeEpisodeId !== '009') return false;
  if (!enc.secondCupServed) return false;
  if (enc.chairCreaked) return false;
  return (
    enc.stepId === 'm009_bule_ferro_silencioso' ||
    enc.stepId === 'm009_silencio_rangido' ||
    enc.isDwellingInSilence
  );
}

/**
 * Protected Bode poses that carry material continuity (kettle in hand, cup at lips,
 * active tool/cloth manipulation, doorway direction, pushing cup, heavy sigh, window gaze)
 * and MUST NEVER be interrupted or overwritten by a generic player-manipulation glance (Item 17).
 */
export const PROTECTED_BODE_ACTION_POSES: ReadonlySet<BodePose> = new Set<BodePose>([
  'servir_cafe',
  'beber',
  'manipular_objeto',
  'direcionar_porta',
  'empurrar_xicara',
  'respiracao_pesada',
  'olhar_janela',
]);

export interface LegitimateSipCheckResult {
  canSip: boolean;
  reason?:
    | 'bode_service_active'
    | 'cup_empty'
    | 'not_served_001'
    | 'not_at_table_001'
    | 'lid_covered_007'
    | 'dwelling_silence_014'
    | 'orientation_pending_014'
    | 'away_from_table';
}

/**
 * Single shared domain guard for legitimate coffee consumption across Encounter 001 and
 * Mornings 002–017 (Part I — Item 3).
 * Used identically by direct click-to-sip, pull-to-sip drag intent, DialogueBand availability,
 * and unified sip apex commit so UI animations and `selfTriggeredSipNonceRef` NEVER fire on a
 * rejected sip (e.g., Cup 007 black lid, Cup 014 pre-orientation, Cup 001 unserved, or active Bode service).
 */
export function canLegitimatelySipInActiveScene(world: WorldState): LegitimateSipCheckResult {
  if (world.bodeCoffeeService?.active) {
    return { canSip: false, reason: 'bode_service_active' };
  }
  const cup = world.tableObjects.xicara;
  if (!cup || cup.fill < MIN_DRINKABLE_VOLUME) {
    return { canSip: false, reason: 'cup_empty' };
  }
  const active = world.dramaturgia.activeEpisodeId;
  if (active === '001') {
    const enc = world.encounter001;
    if (enc.stepId === 'mov1_rua' || enc.stepId === 'mov2_limiar') {
      return { canSip: false, reason: 'not_at_table_001' };
    }
    if (!enc.coffeeServedInEncounter) {
      return { canSip: false, reason: 'not_served_001' };
    }
    return { canSip: true };
  }
  if (active === '007') {
    if (world.encounter007.blackLidOnCup) {
      return { canSip: false, reason: 'lid_covered_007' };
    }
    if (world.encounter007.spatialStage && world.encounter007.spatialStage !== 'table') {
      return { canSip: false, reason: 'away_from_table' };
    }
    return { canSip: true };
  }
  if (active === '014') {
    const enc14 = world.encounter014;
    if (enc14.isDwellingInSilence) {
      return { canSip: false, reason: 'dwelling_silence_014' };
    }
    if (
      enc14.stepId !== 'm014_decisao_uso' &&
      enc14.stepId !== 'm014_gesto_beber' &&
      enc14.stepId !== 'm014_fechamento'
    ) {
      return { canSip: false, reason: 'orientation_pending_014' };
    }
    return { canSip: true };
  }
  if (active === '011' && world.encounter011.doorPerspectiveActive) {
    return { canSip: false, reason: 'away_from_table' };
  }
  if (
    active === '016' &&
    world.encounter016.descentView &&
    world.encounter016.descentView !== 'table'
  ) {
    return { canSip: false, reason: 'away_from_table' };
  }
  return { canSip: true };
}

/**
 * Pure sensory refusal note for rejected sip attempts (Part I — Item 1).
 * Keeps visual refusal strictly decoupled from material consumption (`onSipCup`),
 * returning a quiet diegetic cue without mutating world state or advancing sip nonces.
 */
export function getRejectedSipObservation(
  reason?: LegitimateSipCheckResult['reason']
): string | null {
  switch (reason) {
    case 'lid_covered_007':
      return 'A tampa preta ainda repousa sobre a borda da xícara; antes de beber, é preciso erguê-la.';
    case 'cup_empty':
      return 'A porcelana está vazia; resta apenas o calor fino no fundo da xícara.';
    case 'not_served_001':
      return 'A xícara ainda espera o café quente do bule.';
    case 'orientation_pending_014':
      return 'A alça continua voltada para o outro lado; você gira a porcelana antes de levá-la aos lábios.';
    case 'dwelling_silence_014':
      return 'Você deixa a porcelana repousar no silêncio final desta manhã.';
    default:
      return null;
  }
}

/**
 * Single authoritative effective visual pose resolver for O Bode (Item 17 & Part III Item 9).
 * The returned pose governs sprite image, breathing motion, foreground table-crossing layer,
 * object visibility (cup attached to hand while drinking, kettle while pouring), and acting motion.
 * - Never interrupts a protected pose (`servir_cafe`, `beber`, `manipular_objeto`, etc.).
 * - Responds to dramatic significance (meaningful shared-cup lift/pour, 003 cork/Medo, 009 chair creak,
 *   010 acoustic halt) rather than mechanically twitching to every routine cup nudge or spoon test.
 */
export function resolveUnifiedBodeEffectivePose(input: {
  synchronizedPose: BodePose;
  isPouringAny: boolean;
  isBodeBehindCounter: boolean;
  isManipulatingPlayerCup: boolean;
  /** Distinguishes routine tabletop sliding ('routine') from a clear lift/pour/shared-cup gesture ('meaningful') */
  cupInteractionSignificance?: 'routine' | 'meaningful';
  /** Optional dramatic scene cue (e.g., cork uncorked, chair creak, bell interruption) */
  dramaticAttentionPose?: BodePose | null;
  acousticInterruptionHalt?: boolean;
}): BodePose {
  if (input.isPouringAny || input.synchronizedPose === 'servir_cafe') {
    return 'servir_cafe';
  }
  if (input.isBodeBehindCounter) {
    return input.synchronizedPose;
  }
  if (input.acousticInterruptionHalt && !PROTECTED_BODE_ACTION_POSES.has(input.synchronizedPose)) {
    return 'escuta';
  }
  if (PROTECTED_BODE_ACTION_POSES.has(input.synchronizedPose)) {
    return input.synchronizedPose;
  }
  if (input.dramaticAttentionPose) {
    return input.dramaticAttentionPose;
  }
  const significance = input.cupInteractionSignificance ?? 'meaningful';
  if (input.isManipulatingPlayerCup && significance === 'meaningful') {
    return 'olhar_xicara';
  }
  return input.synchronizedPose;
}

/**
 * Sole situational acoustic event scheduler for Cup 010 (Item 19):
 * Preserves the exact 5-sound order (scratch -> "Não." -> "Chega." -> "Eu avisei." -> final knock)
 * without conditioning every environmental sound universally on text completion (`textFullyRevealed`)
 * or a rigid 3800ms post-reading wait.
 * - The first scratch can organically interrupt ordinary table activity shortly after arrival.
 * - Turning attention toward the low door accelerates perception of the next sound naturally.
 * - Respects personal spoken choices (`m010_nao`, `m010_eu_avisei`) with generous calm breathing room
 *   unless the player directs attention right to the door.
 */
export function resolveSituationalAcoustic010(
  world: WorldState,
  options?: { paused?: boolean; playerInteractedOnTable?: boolean }
): { choiceId: string; delayMs: number } | null {
  if (options?.paused) return null;
  if (world.dramaturgia.activeEpisodeId !== '010') return null;
  const enc = world.encounter010;
  if (enc.isDwellingInSilence) return null;

  const focusedAtDoor = enc.spatialZone === 'behind_chair_door';
  switch (enc.stepId) {
    case 'm010_chegada_porta_atras':
      return {
        choiceId: 'escutar_arranhao_010',
        delayMs: focusedAtDoor ? 1100 : options?.playerInteractedOnTable ? 950 : 2100,
      };
    case 'm010_arranhao':
      return {
        choiceId: 'escutar_nao_010',
        delayMs: focusedAtDoor ? 1800 : 2600,
      };
    case 'm010_nao':
      // Allow player spoken reflection, or let the door continue organically if listening at the door / after stillness
      return {
        choiceId: 'escutar_chega_010',
        delayMs: focusedAtDoor ? 2400 : 4800,
      };
    case 'm010_chega':
      return {
        choiceId: 'escutar_eu_avisei_010',
        delayMs: focusedAtDoor ? 1900 : 2700,
      };
    case 'm010_eu_avisei':
      return {
        choiceId: 'escutar_ultima_batida_010',
        delayMs: focusedAtDoor ? 2400 : 4800,
      };
    default:
      return null;
  }
}

export type OpticalContourClarity002 =
  | 'obscured_by_glare'
  | 'obscured_by_darkness'
  | 'glare_deflected'
  | 'filtered_legible'
  | 'settled_honest';

export type OpticalExpressionRead002 =
  | 'serene_glare'
  | 'tense_smile_exposed'
  | 'settled_calm';

/**
 * Multi-factor playable optical discovery evaluator for Cup 002 (§2):
 * Combines light incidence (harsh overhead white vs burgundy cloth filtering vs post-flicker),
 * forgiving curved-spoon orientation (deflecting specular glare across a generous arc without
 * arbitrary pinpoint locks), and coffee surface stillness/ripple.
 * Filtering & angle improve perceptual clarity; the lamp flicker manifestation transforms
 * the expression itself (`settled_calm`).
 */
export const CUP002_PEAK_GLARE_ANGLE_DEG = -24;
export const CUP002_RECOGNITION_Q_THRESHOLD = 0.78;
export const CUP002_CLOTH_PARTICIPATION_MIN = 0.30;
export const CUP002_CLOTH_DRAPE_THRESHOLD = 0.50;
export const CUP002_OPTIMAL_CLOTH_COVERAGE = 0.65;
export const CUP002_LEGIBLE_HOLD_MS = 680;

/** Canonical Cup 002 tabletop coordinate mapping (shared between optical evaluator and stage renderer) */
export const CUP002_SPOON_DEFAULT_LOGICAL = { x: 545, y: 425 } as const;
export const CUP002_SPOON_DEFAULT_STAGE = { x: 1256, y: 634 } as const;
export const CUP002_SPOON_LOGICAL_BOUNDS = {
  minX: 340,
  maxX: 675,
  minY: 360,
  maxY: 520,
} as const;

/** Projected cloth-light boundary normal (sweeping gently from rear-left oak edge toward front-right) */
export const CUP002_LIGHT_EDGE_NORMAL = { x: 0.12, y: 0.9928 } as const;
export const CUP002_LIGHT_PENUMBRA_HALF_WIDTH_PX = 210;
export const CUP002_LIGHT_TRANSITION_WIDTH_PX = CUP002_LIGHT_PENUMBRA_HALF_WIDTH_PX * 2;
export const CUP002_LIGHT_FRONTIER_ORIGIN = CUP002_SPOON_DEFAULT_STAGE;

export type OpticalLightRegime002 = 'overexposed' | 'legible' | 'too_dark';

function clampUnitOptical(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep01(t: number): number {
  const c = clampUnitOptical(t);
  return c * c * (3 - 2 * c);
}

/**
 * Single shared logical-table (1000x750) <-> seated stage (1600x900) porcelain transform authority
 * (Part I — Item 3 & Cup 002 spatial optics).
 */
export const CUP_STAGE_TRANSFORM = {
  logicalWidth: 1000,
  logicalHeight: 750,
  normXMin: 0.18,
  normXMax: 0.84,
  normYMin: 0.24,
  normYMax: 0.88,
  originStageX: 775,
  originStageY: 644,
  spanStageX: 510,
  spanStageY: 114,
} as const;

export function mapCupToStageCoordsFloat(logicalX: number, logicalY: number): { x: number; y: number } {
  const normX = Math.max(
    CUP_STAGE_TRANSFORM.normXMin,
    Math.min(CUP_STAGE_TRANSFORM.normXMax, logicalX / CUP_STAGE_TRANSFORM.logicalWidth)
  );
  const normY = Math.max(
    CUP_STAGE_TRANSFORM.normYMin,
    Math.min(CUP_STAGE_TRANSFORM.normYMax, logicalY / CUP_STAGE_TRANSFORM.logicalHeight)
  );
  return {
    x: CUP_STAGE_TRANSFORM.originStageX + (normX - CUP_STAGE_TRANSFORM.normXMin) * CUP_STAGE_TRANSFORM.spanStageX,
    y: CUP_STAGE_TRANSFORM.originStageY + (normY - CUP_STAGE_TRANSFORM.normYMin) * CUP_STAGE_TRANSFORM.spanStageY,
  };
}

/**
 * Single canonical logical-table (1000x750) -> seated stage (1600x900) porcelain mapping.
 * Shared across visual rendering (encounterStageAssets) and Cup 002 spatial optics (Item 26).
 */
export function mapCupToStageCoords(logicalX: number, logicalY: number): { x: number; y: number } {
  const exact = mapCupToStageCoordsFloat(logicalX, logicalY);
  return {
    x: Math.round(exact.x),
    y: Math.round(exact.y),
  };
}

/**
 * Exact inverse of `mapCupToStageCoords` (Part I — Item 3): converts desired 1600x900 stage coordinates
 * back into 1000x750 logical table coordinates so horizontal and vertical pointer travel stay 1:1
 * with the visible porcelain contact point (within legitimate table bounds & collisions).
 */
export function mapStageCoordsToCupLogical(stageX: number, stageY: number): { x: number; y: number } {
  const rawNormX =
    CUP_STAGE_TRANSFORM.normXMin +
    (stageX - CUP_STAGE_TRANSFORM.originStageX) / CUP_STAGE_TRANSFORM.spanStageX;
  const rawNormY =
    CUP_STAGE_TRANSFORM.normYMin +
    (stageY - CUP_STAGE_TRANSFORM.originStageY) / CUP_STAGE_TRANSFORM.spanStageY;
  const normX = Math.max(CUP_STAGE_TRANSFORM.normXMin, Math.min(CUP_STAGE_TRANSFORM.normXMax, rawNormX));
  const normY = Math.max(CUP_STAGE_TRANSFORM.normYMin, Math.min(CUP_STAGE_TRANSFORM.normYMax, rawNormY));
  return {
    x: Math.round(normX * CUP_STAGE_TRANSFORM.logicalWidth),
    y: Math.round(normY * CUP_STAGE_TRANSFORM.logicalHeight),
  };
}

export interface Cup002LocalStagePoints {
  bodyCenter: { x: number; y: number };
  openingCenter: { x: number; y: number };
  coffeeSurface: { x: number; y: number };
  rim: { x: number; y: number };
  contactRegion: { x: number; y: number };
}

/**
 * Derives localized 1600x900 stage evaluation points on Cup 002's porcelain directly from
 * the canonical cup position (166x136 plate centered at seatedCupStagePos).
 */
export function computeCup002LocalStagePoints(logical: { x: number; y: number }): Cup002LocalStagePoints {
  const bodyCenter = mapCupToStageCoords(logical.x, logical.y);
  // In the 166x136 porcelain plate centered at bodyCenter:
  // center=(83,68), coffee meniscus=(80,40) -> (-3, -28), rim front/top=(80,31) -> (-3, -37),
  // porcelain handle/contact region=(124,64) -> (+41, -4)
  return {
    bodyCenter,
    openingCenter: { x: bodyCenter.x - 3, y: bodyCenter.y - 29 },
    coffeeSurface: { x: bodyCenter.x - 3, y: bodyCenter.y - 28 },
    rim: { x: bodyCenter.x - 3, y: bodyCenter.y - 37 },
    contactRegion: { x: bodyCenter.x + 41, y: bodyCenter.y - 4 },
  };
}

export interface LightFrontierDefinition002 {
  clothCoverage: number;
  active: boolean;
  origin: { x: number; y: number };
  /** Unit normal pointing from the filtered (upper/back) side toward the direct-light (front) side */
  normal: { x: number; y: number };
  /** Signed offset u along normal from origin where localFiltration === 0.5 */
  edgeU: number;
  /** Exact 1600x900 stage point lying on the frontier centerline at origin.x */
  boundaryCenterStage: { x: number; y: number };
  /** Rotation angle in degrees of the frontier line on screen */
  tiltDeg: number;
  /** Shared total transition band width (420px) used identically by math and visual projection */
  totalTransitionWidthPx: number;
  halfTransitionWidthPx: number;
  /** Sign convention: +1 means (edgeU - pointU) > 0 lies inside the filtered region */
  filteredSideSign: 1;
}

/**
 * Single shared frontier definition consumed by BOTH evaluateSpatialLightAtPoint002
 * and the tabletop visual projection in MorningEncounterView (Item 25).
 */
export function computeLightFrontier002(clothCoverage: number): LightFrontierDefinition002 {
  const c = clampUnitOptical(clothCoverage);
  const edgeU = Number((-215 + 430 * c).toFixed(1));
  const boundaryStageY = Number(
    (CUP002_LIGHT_FRONTIER_ORIGIN.y + edgeU / CUP002_LIGHT_EDGE_NORMAL.y).toFixed(1)
  );
  const tiltDeg = Number(
    ((-Math.atan2(CUP002_LIGHT_EDGE_NORMAL.x, CUP002_LIGHT_EDGE_NORMAL.y) * 180) / Math.PI).toFixed(1)
  );
  return {
    clothCoverage: c,
    active: c > 0.005,
    origin: { ...CUP002_LIGHT_FRONTIER_ORIGIN },
    normal: { ...CUP002_LIGHT_EDGE_NORMAL },
    edgeU,
    boundaryCenterStage: { x: CUP002_LIGHT_FRONTIER_ORIGIN.x, y: boundaryStageY },
    tiltDeg,
    totalTransitionWidthPx: CUP002_LIGHT_TRANSITION_WIDTH_PX,
    halfTransitionWidthPx: CUP002_LIGHT_PENUMBRA_HALF_WIDTH_PX,
    filteredSideSign: 1,
  };
}

/**
 * Continuous filtration function f(P) in [0, 1] evaluated directly from LightFrontierDefinition002.
 */
export function evaluateLightFiltrationOnFrontier002(
  frontier: LightFrontierDefinition002,
  stagePoint: { x: number; y: number }
): { signedDistancePx: number; localFiltration: number; edgeU: number } {
  const pointU =
    (stagePoint.x - frontier.origin.x) * frontier.normal.x +
    (stagePoint.y - frontier.origin.y) * frontier.normal.y;
  const signedDistancePx = frontier.filteredSideSign * (frontier.edgeU - pointU);
  if (!frontier.active) {
    return { signedDistancePx: -999, localFiltration: 0, edgeU: frontier.edgeU };
  }
  const halfW = frontier.halfTransitionWidthPx;
  const t = (signedDistancePx + halfW) / frontier.totalTransitionWidthPx;
  const localFiltration = Number(smoothstep01(t).toFixed(4));
  return {
    signedDistancePx: Number(signedDistancePx.toFixed(1)),
    localFiltration,
    edgeU: frontier.edgeU,
  };
}

export function mapSpoon002ToStageCoords(logical: { x: number; y: number }): { x: number; y: number } {
  const cx = Math.max(
    CUP002_SPOON_LOGICAL_BOUNDS.minX,
    Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxX, logical.x)
  );
  const cy = Math.max(
    CUP002_SPOON_LOGICAL_BOUNDS.minY,
    Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxY, logical.y)
  );
  return {
    x: Number((CUP002_SPOON_DEFAULT_STAGE.x + (cx - CUP002_SPOON_DEFAULT_LOGICAL.x) * 1.45).toFixed(1)),
    y: Number((CUP002_SPOON_DEFAULT_STAGE.y + (cy - CUP002_SPOON_DEFAULT_LOGICAL.y) * 1.05).toFixed(1)),
  };
}

export function mapStageCoordsToSpoon002(stage: { x: number; y: number }): { x: number; y: number } {
  const rawX = CUP002_SPOON_DEFAULT_LOGICAL.x + (stage.x - CUP002_SPOON_DEFAULT_STAGE.x) / 1.45;
  const rawY = CUP002_SPOON_DEFAULT_LOGICAL.y + (stage.y - CUP002_SPOON_DEFAULT_STAGE.y) / 1.05;
  return {
    x: Math.round(
      Math.max(CUP002_SPOON_LOGICAL_BOUNDS.minX, Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxX, rawX))
    ),
    y: Math.round(
      Math.max(CUP002_SPOON_LOGICAL_BOUNDS.minY, Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxY, rawY))
    ),
  };
}

export type Spoon002ContactRegion = 'bowl' | 'handle';

export interface Spoon002LocalContactResult {
  region: Spoon002ContactRegion;
  mode: 'move' | 'rotate';
  /** Pointer offset in spoon-local stage pixels (origin at spoon center, +x toward handle tip, -x toward bowl) */
  localPoint: { x: number; y: number };
  insideExactShape: boolean;
}

/**
 * Classifies a pointer contact on Cup 002's silver spoon in SPOON-LOCAL coordinates
 * after inverse-rotating around the spoon center (Items 27–28).
 * Spoon geometry in 142x88 local plate centered at (71, 44):
 * - Concave bowl ellipse: center (-27, -2), rx = 28, ry = 18
 * - Slim neck + handle capsule: x in [2, 67], y = 0, radius = 14
 */
export function classifySpoon002LocalContact(params: {
  pointerClientX: number;
  pointerClientY: number;
  spoonCenterClientX: number;
  spoonCenterClientY: number;
  spoonAngleDeg: number;
  stagePixelScale: number;
  forceMove?: boolean;
}): Spoon002LocalContactResult {
  const scale = Math.max(0.25, params.stagePixelScale);
  const dxStage = (params.pointerClientX - params.spoonCenterClientX) / scale;
  const dyStage = (params.pointerClientY - params.spoonCenterClientY) / scale;
  const rad = (params.spoonAngleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  // Inverse rotation R(-theta) from stage offset to spoon-local offset
  const rawLocalX = dxStage * cosA + dyStage * sinA;
  const rawLocalY = -dxStage * sinA + dyStage * cosA;
  // Clamp recorded local grab anchor to the physical silhouette so hands stay on silver
  const clampedLocalX = Number(Math.max(-56, Math.min(66, rawLocalX)).toFixed(1));
  const clampedLocalY = Number(Math.max(-22, Math.min(22, rawLocalY)).toFixed(1));

  // Bowl ellipse test: center (-27, -2), rx=28, ry=18
  const bowlNorm =
    Math.pow((rawLocalX - -27) / 28, 2) + Math.pow((rawLocalY - -2) / 18, 2);
  const inBowlEllipse = bowlNorm <= 1;

  // Handle capsule test: segment x in [4, 67], y = 0, radius = 14
  const segX = Math.max(4, Math.min(67, rawLocalX));
  const distToHandle = Math.hypot(rawLocalX - segX, rawLocalY);
  const inHandleCapsule = distToHandle <= 14;

  let region: Spoon002ContactRegion;
  let insideExactShape = true;
  if (inBowlEllipse && !inHandleCapsule) {
    region = 'bowl';
  } else if (inHandleCapsule && !inBowlEllipse) {
    region = 'handle';
  } else if (inBowlEllipse && inHandleCapsule) {
    region = rawLocalX < 2 ? 'bowl' : 'handle';
  } else {
    insideExactShape = false;
    region = rawLocalX < 2 ? 'bowl' : 'handle';
  }

  const mode: 'move' | 'rotate' =
    params.forceMove || region === 'bowl' ? 'move' : 'rotate';

  return {
    region,
    mode,
    localPoint: { x: clampedLocalX, y: clampedLocalY },
    insideExactShape,
  };
}

/**
 * Maps a preserved spoon-local point (lx, ly) into live 1600x900 stage coordinates
 * given current spoon center and orientation angle (Item 28).
 */
export function transformSpoon002LocalToStage(
  spoonStagePos: { x: number; y: number },
  spoonAngleDeg: number,
  localPoint: { x: number; y: number }
): { x: number; y: number } {
  const rad = (spoonAngleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  return {
    x: Number((spoonStagePos.x + localPoint.x * cosA - localPoint.y * sinA).toFixed(1)),
    y: Number((spoonStagePos.y + localPoint.x * sinA + localPoint.y * cosA).toFixed(1)),
  };
}

/**
 * Evaluates local filtration f in [0, 1] at any 1600x900 tabletop point using
 * the single shared LightFrontierDefinition002 (Item 25).
 * Single optical authority: NEVER double-multiplied by global clothCoverage.
 */
export function evaluateSpatialLightAtPoint002(
  stagePoint: { x: number; y: number },
  clothCoverage: number
): { signedDistancePx: number; localFiltration: number; edgeU: number } {
  const frontier = computeLightFrontier002(clothCoverage);
  return evaluateLightFiltrationOnFrontier002(frontier, stagePoint);
}

export interface LightReflectionStudy002 {
  glareLevel: number;
  glareOnCoffee: number;
  glareOnSpoon: number;
  surfaceStillness: number;
  spoonDeflectsGlare: boolean;
  contourClarity: OpticalContourClarity002;
  expressionRead: OpticalExpressionRead002;
  coffeeExpressionPlate: OpticalExpressionRead002;
  spoonExpressionPlate: OpticalExpressionRead002;
  spoonAngleNormalized: number;
  spoonReflectShiftPx: number;
  /** Signed normalized specular glide (-1..1) across the curved spoon bowl derived from sin(theta - theta0) */
  specularShiftNorm: number;
  /** Perceptual optical model variables (strictly internal — never displayed as numbers to player) */
  clothCoverage: number;
  candleStateV: 0 | 1;
  overheadLampOn: boolean;
  luminanceL: number;
  specularIncidenceG: number;
  contrastB: number;
  spoonLegibilityQ: number;
  coffeeLegibility: number;
  lightRegime: OpticalLightRegime002;
  clothParticipates: boolean;
  isLegibleForDiscovery: boolean;
  /** Shared spatial light frontier definition (Item 25) */
  lightFrontier: LightFrontierDefinition002;
  /** Spatial localized filtration & tabletop boundary geometry (Part IV — Items 25–31) */
  spoonStagePos: { x: number; y: number };
  cupLocalPoints: Cup002LocalStagePoints;
  projectedBoundaryEdgeU: number;
  projectedBoundaryStageY: number;
  projectedBoundaryTiltDeg: number;
  localFiltrationSmile: number;
  localFiltrationBowl: number;
  localFiltrationBowlFront: number;
  localFiltrationBowlRear: number;
  localFiltrationHandle: number;
  localFiltrationCup: number;
  localFiltrationCupRim: number;
  localFiltrationCupBody: number;
  localFiltrationCupContact: number;
  coffeeLuminanceL: number;
  coffeeContrastB: number;
  spoonLightSplitDelta: number;
  bowlLightGradientDelta: number;
  lightBoundaryCrossesSpoon: boolean;
  /** Common cast shadow governed strictly by lamp luminance, cloth diffusion, and spoon orientation */
  commonShadowAngleDeg: number;
  commonShadowLengthPx: number;
  commonShadowBlurPx: number;
  commonShadowOpacity: number;
  commonShadowOffsetX: number;
  commonShadowOffsetY: number;
  /** Progressive clarity (0..1) of the anomalous forced smile embedded inside the silver spoon surface */
  anomalousElementClarity: number;
  /** Current optical study phase for before/during/after filtering comparison */
  comparisonPhase: 'before' | 'during' | 'after';
  opticalObservation: string;
}

export function evaluateLightReflectionStudy002(
  world: WorldState,
  isCoffeeRippling = false
): LightReflectionStudy002 {
  const enc = world.encounter002;
  const angle = ((world.tableObjects.colher.angle % 360) + 360) % 360;
  const surfaceStillness = isCoffeeRippling ? 0.35 : 1;

  // Independent physical variables:
  // c in [0, 1] (lamp cloth position/coverage), v in {0, 1} (candle state),
  // theta (spoon orientation), and tabletop coordinates of spoon & cup
  const clothCoverage =
    typeof enc.clothCoverage === 'number'
      ? clampUnitOptical(enc.clothCoverage)
      : enc.clothOnLamp
        ? CUP002_OPTIMAL_CLOTH_COVERAGE
        : 0;
  const candleStateV: 0 | 1 = world.tableObjects.vela.active ? 1 : 0;
  const overheadLampOn = world.opticalControls?.overheadOn !== false;

  const thetaRad = (angle * Math.PI) / 180;
  const theta0Rad = (CUP002_PEAK_GLARE_ANGLE_DEG * Math.PI) / 180;
  const deltaThetaRad = thetaRad - theta0Rad;

  // Shared frontier authority used identically by evaluation & tabletop projection (Item 25)
  const lightFrontier = computeLightFrontier002(clothCoverage);

  // Sample relevant tabletop points in 1600x900 stage coordinates
  const spoonStagePos = mapSpoon002ToStageCoords(world.tableObjects.colher);
  // Local spoon points: bowl front (-44, -2), bowl center (-27, -3), smile (-23, +2), bowl rear (-10, -2), handle (+46, 0)
  const spoonBowlFrontStage = transformSpoon002LocalToStage(spoonStagePos, angle, { x: -44, y: -2 });
  const spoonBowlStage = transformSpoon002LocalToStage(spoonStagePos, angle, { x: -27, y: -3 });
  const spoonSmileStage = transformSpoon002LocalToStage(spoonStagePos, angle, { x: -23, y: 2 });
  const spoonBowlRearStage = transformSpoon002LocalToStage(spoonStagePos, angle, { x: -10, y: -2 });
  const spoonHandleStage = transformSpoon002LocalToStage(spoonStagePos, angle, { x: 46, y: 0 });

  // Single canonical cup coordinates + localized porcelain regions (Item 26)
  const cupLocalPoints = computeCup002LocalStagePoints(world.tableObjects.xicara);

  // Single-authority local filtration f in [0, 1] via signed distance to shared frontier
  const smileSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, spoonSmileStage);
  const bowlSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, spoonBowlStage);
  const bowlFrontSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, spoonBowlFrontStage);
  const bowlRearSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, spoonBowlRearStage);
  const handleSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, spoonHandleStage);
  const cupCoffeeSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, cupLocalPoints.coffeeSurface);
  const cupRimSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, cupLocalPoints.rim);
  const cupBodySpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, cupLocalPoints.bodyCenter);
  const cupContactSpatial = evaluateLightFiltrationOnFrontier002(lightFrontier, cupLocalPoints.contactRegion);

  const localFiltrationSmile = smileSpatial.localFiltration;
  const localFiltrationBowl = bowlSpatial.localFiltration;
  const localFiltrationBowlFront = bowlFrontSpatial.localFiltration;
  const localFiltrationBowlRear = bowlRearSpatial.localFiltration;
  const localFiltrationHandle = handleSpatial.localFiltration;
  const localFiltrationCup = cupCoffeeSpatial.localFiltration;
  const localFiltrationCupRim = cupRimSpatial.localFiltration;
  const localFiltrationCupBody = cupBodySpatial.localFiltration;
  const localFiltrationCupContact = cupContactSpatial.localFiltration;

  const spoonLightSplitDelta = Number(Math.abs(localFiltrationBowl - localFiltrationHandle).toFixed(3));
  const bowlLightGradientDelta = Number(
    (localFiltrationBowlFront - localFiltrationBowlRear).toFixed(3)
  );
  const lightBoundaryCrossesSpoon =
    clothCoverage > 0.05 &&
    ((localFiltrationBowl > 0.14 && localFiltrationBowl < 0.88) ||
      (localFiltrationHandle > 0.14 && localFiltrationHandle < 0.88)) &&
    spoonLightSplitDelta >= 0.06;

  // Projected visual boundary parameters derived strictly from lightFrontier
  const projectedBoundaryEdgeU = lightFrontier.edgeU;
  const projectedBoundaryStageY = lightFrontier.boundaryCenterStage.y;
  const projectedBoundaryTiltDeg = lightFrontier.tiltDeg;

  // Stylized luminance L, specular incidence G, available contrast B, spoon legibility Q (smile region)
  const lampTerm = overheadLampOn ? 0.82 * (1 - localFiltrationSmile) : 0;
  const luminanceL = Number((0.08 + lampTerm + 0.10 * candleStateV).toFixed(4));
  const specularIncidenceG = Number(Math.abs(Math.cos(deltaThetaRad)).toFixed(4));
  const contrastB = Number(
    clampUnitOptical(Math.min((luminanceL - 0.12) / 0.23, (0.90 - luminanceL) / 0.32)).toFixed(4)
  );
  const spoonLegibilityQ = Number(
    (contrastB * (0.5 + 0.5 * (1 - specularIncidenceG))).toFixed(4)
  );

  // Localized coffee-cup optics evaluated strictly at the cup's rendered coffee surface coordinates
  const cupLampTerm = overheadLampOn ? 0.82 * (1 - localFiltrationCup) : 0;
  const coffeeLuminanceL = Number((0.08 + cupLampTerm + 0.10 * candleStateV).toFixed(4));
  const coffeeContrastB = Number(
    clampUnitOptical(
      Math.min((coffeeLuminanceL - 0.12) / 0.23, (0.90 - coffeeLuminanceL) / 0.32)
    ).toFixed(4)
  );
  const coffeeLegibility = Number((coffeeContrastB * surfaceStillness).toFixed(4));

  const lightRegime: OpticalLightRegime002 =
    luminanceL < 0.35 && contrastB < 0.72
      ? 'too_dark'
      : luminanceL > 0.58 && contrastB < 0.72
        ? 'overexposed'
        : 'legible';

  // Cloth participation MUST hold physically (moving the spoon alone never bypasses the cloth!)
  const clothParticipates =
    clothCoverage >= CUP002_CLOTH_PARTICIPATION_MIN && localFiltrationSmile >= 0.18;
  const isSettled = enc.reflectionSmileState === 'settled_true';
  const isLegibleForDiscovery =
    !isSettled && clothParticipates && spoonLegibilityQ >= CUP002_RECOGNITION_Q_THRESHOLD;

  const specularShiftNorm = Number(Math.sin(deltaThetaRad).toFixed(3));
  const shiftPx = Number((specularShiftNorm * 12).toFixed(1));
  const spoonDeflectsGlare = !isSettled && specularIncidenceG < 0.58 && luminanceL >= 0.28;

  // Continuous glare responses driven directly by local luminance L and specular incidence G
  // (continues responding naturally even after settled_true discovery!)
  const glareLevel = Number(clampUnitOptical((luminanceL - 0.12) / 0.88).toFixed(2));
  const glareOnSpoon = Number(
    clampUnitOptical(0.06 + luminanceL * (0.28 + 0.64 * specularIncidenceG)).toFixed(2)
  );
  const glareOnCoffee = Number(
    clampUnitOptical(0.04 + cupLampTerm * (isCoffeeRippling ? 0.96 : 0.82)).toFixed(2)
  );

  // Common cast shadow physically follows spoon orientation, local filtration diffusion, and light availability
  const rad = thetaRad;
  const commonShadowAngleDeg = Number((angle + 4 + Math.sin(rad) * 9).toFixed(1));
  const diffusionFactor = overheadLampOn ? clampUnitOptical(localFiltrationSmile * 0.92) : 0.95;
  const lightStrengthFactor = clampUnitOptical((luminanceL - 0.08) / 0.92);
  const commonShadowLengthPx = Number(
    ((26 - diffusionFactor * 10 + Math.abs(Math.cos(rad)) * 6) * (0.72 + lightStrengthFactor * 0.28)).toFixed(1)
  );
  const commonShadowBlurPx = Number(
    (2.4 + diffusionFactor * 11.8 + (1 - lightStrengthFactor) * 4.5).toFixed(1)
  );
  const commonShadowOpacity = Number(
    Math.max(0.12, (0.64 - diffusionFactor * 0.30) * (0.32 + lightStrengthFactor * 0.68)).toFixed(2)
  );
  const commonShadowOffsetX = Number(
    (6 + Math.cos(rad) * (commonShadowLengthPx * 0.24)).toFixed(1)
  );
  const commonShadowOffsetY = Number(
    (9 + (1 - diffusionFactor * 0.45) * 7 + Math.abs(Math.sin(rad)) * 3).toFixed(1)
  );

  const comparisonPhase: 'before' | 'during' | 'after' =
    isSettled || (enc.hadFilteredLamp && !clothParticipates)
      ? 'after'
      : clothParticipates || enc.clothOnLamp
        ? 'during'
        : 'before';

  if (isSettled) {
    return {
      glareLevel,
      glareOnCoffee,
      glareOnSpoon,
      surfaceStillness,
      spoonDeflectsGlare: false,
      contourClarity: 'settled_honest',
      expressionRead: 'settled_calm',
      coffeeExpressionPlate: 'settled_calm',
      spoonExpressionPlate: 'settled_calm',
      spoonAngleNormalized: angle,
      spoonReflectShiftPx: shiftPx,
      specularShiftNorm,
      clothCoverage,
      candleStateV,
      overheadLampOn,
      luminanceL,
      specularIncidenceG,
      contrastB,
      spoonLegibilityQ,
      coffeeLegibility,
      lightRegime,
      clothParticipates,
      isLegibleForDiscovery: false,
      lightFrontier,
      spoonStagePos,
      cupLocalPoints,
      projectedBoundaryEdgeU,
      projectedBoundaryStageY,
      projectedBoundaryTiltDeg,
      localFiltrationSmile,
      localFiltrationBowl,
      localFiltrationBowlFront,
      localFiltrationBowlRear,
      localFiltrationHandle,
      localFiltrationCup,
      localFiltrationCupRim,
      localFiltrationCupBody,
      localFiltrationCupContact,
      coffeeLuminanceL,
      coffeeContrastB,
      spoonLightSplitDelta,
      bowlLightGradientDelta,
      lightBoundaryCrossesSpoon,
      commonShadowAngleDeg,
      commonShadowLengthPx,
      commonShadowBlurPx,
      commonShadowOpacity,
      commonShadowOffsetX,
      commonShadowOffsetY,
      anomalousElementClarity: 0,
      comparisonPhase,
      opticalObservation: isCoffeeRippling
        ? 'A superfície escura ondula de leve e volta a assentar o mesmo rosto sem pose.'
        : 'Após a oscilação da lâmpada, o café e a prata devolvem um rosto calmo e sem esforço.',
    };
  }

  // Anomalous smile clarity tracks Q continuously; slight arrival floor in glare preserves subtle curiosity glint,
  // while excessive darkness collapses clarity just as harsh direct glare does.
  const anomalousElementClarity = Number(
    (lightRegime === 'too_dark'
      ? Math.max(0.05, spoonLegibilityQ * 0.85)
      : Math.max(0.14 + (1 - specularIncidenceG) * 0.08, spoonLegibilityQ)
    ).toFixed(2)
  );

  const contourClarity: OpticalContourClarity002 =
    lightRegime === 'too_dark'
      ? 'obscured_by_darkness'
      : isLegibleForDiscovery
        ? 'filtered_legible'
        : contrastB >= 0.25 || spoonDeflectsGlare
          ? 'glare_deflected'
          : 'obscured_by_glare';

  const expressionRead: OpticalExpressionRead002 =
    contourClarity === 'obscured_by_darkness'
      ? 'serene_glare'
      : contourClarity === 'filtered_legible' || contourClarity === 'glare_deflected' || enc.spoonRotationCount > 0
        ? 'tense_smile_exposed'
        : 'serene_glare';

  const opticalObservation =
    contourClarity === 'obscured_by_darkness'
      ? 'Com pouca luz alcançando a prata, o escuro apaga os contornos no metal quase tanto quanto o clarão direto.'
      : contourClarity === 'filtered_legible'
        ? isCoffeeRippling
          ? 'Na luz contida pelo pano bordô, a sombra comum suaviza enquanto a ondulação quebra a pose no café.'
          : 'No contraste equilibrado sob a borda filtrada do pano bordô, a sombra comum recua — mas o sorriso forçado dentro da prata fica nítido.'
        : contourClarity === 'glare_deflected'
          ? clothParticipates
            ? 'O pano bordô filtra a região da mesa, mas o brilho direto na concha da prata ainda disputa o contorno.'
            : 'Fora do eixo direto da lâmpada, o brilho corre pela curva da colher, embora a luz alta ainda achate o contraste.'
          : isCoffeeRippling
            ? 'O toque agita o café escuro, mas o clarão branco logo volta a achatar a superfície.'
            : 'A luz branca incide direto: a sombra na madeira é dura e o clarão quase apaga o contorno na prata.';

  return {
    glareLevel,
    glareOnCoffee,
    glareOnSpoon,
    surfaceStillness,
    spoonDeflectsGlare,
    contourClarity,
    expressionRead,
    coffeeExpressionPlate: 'serene_glare',
    spoonExpressionPlate:
      contourClarity === 'obscured_by_darkness' ? 'serene_glare' : 'tense_smile_exposed',
    spoonAngleNormalized: angle,
    spoonReflectShiftPx: shiftPx,
    specularShiftNorm,
    clothCoverage,
    candleStateV,
    overheadLampOn,
    luminanceL,
    specularIncidenceG,
    contrastB,
    spoonLegibilityQ,
    coffeeLegibility,
    lightRegime,
    clothParticipates,
    isLegibleForDiscovery,
    lightFrontier,
    spoonStagePos,
    cupLocalPoints,
    projectedBoundaryEdgeU,
    projectedBoundaryStageY,
    projectedBoundaryTiltDeg,
    localFiltrationSmile,
    localFiltrationBowl,
    localFiltrationBowlFront,
    localFiltrationBowlRear,
    localFiltrationHandle,
    localFiltrationCup,
    localFiltrationCupRim,
    localFiltrationCupBody,
    localFiltrationCupContact,
    coffeeLuminanceL,
    coffeeContrastB,
    spoonLightSplitDelta,
    bowlLightGradientDelta,
    lightBoundaryCrossesSpoon,
    commonShadowAngleDeg,
    commonShadowLengthPx,
    commonShadowBlurPx,
    commonShadowOpacity,
    commonShadowOffsetX,
    commonShadowOffsetY,
    anomalousElementClarity,
    comparisonPhase,
    opticalObservation,
  };
}

export type OpticalAssistTier002 =
  | 'already_sufficient'
  | 'cloth_only'
  | 'spoon_angle_only'
  | 'spoon_and_cloth'
  | 'fallback_extended'
  | 'already_settled';

export interface OpticalAssistPlan002 {
  tier: OpticalAssistTier002;
  needsOverheadOn: boolean;
  needsCandle: boolean;
  targetSpoonPos: { x: number; y: number } | null;
  targetSpoonAngle: number | null;
  targetSpoonDeltaDeg: number;
  targetClothCoverage: number | null;
  expectedStudy: LightReflectionStudy002;
}

function normalizeDeg360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function shortestSignedAngleDelta(fromDeg: number, toDeg: number): number {
  return ((normalizeDeg360(toDeg) - normalizeDeg360(fromDeg) + 540) % 360) - 180;
}

function buildOpticalCandidateWorld002(
  world: WorldState,
  overrides: {
    clothCoverage?: number;
    spoonAngle?: number;
    spoonPos?: { x: number; y: number };
    candleActive?: boolean;
    overheadOn?: boolean;
  }
): WorldState {
  const clothCoverage =
    typeof overrides.clothCoverage === 'number'
      ? Number(clampUnitOptical(overrides.clothCoverage).toFixed(3))
      : typeof world.encounter002.clothCoverage === 'number'
        ? world.encounter002.clothCoverage
        : world.encounter002.clothOnLamp
          ? CUP002_OPTIMAL_CLOTH_COVERAGE
          : 0;
  const spoonAngle =
    typeof overrides.spoonAngle === 'number'
      ? normalizeDeg360(overrides.spoonAngle)
      : world.tableObjects.colher.angle;
  const spoonPos = overrides.spoonPos ?? {
    x: world.tableObjects.colher.x,
    y: world.tableObjects.colher.y,
  };
  const candleActive =
    typeof overrides.candleActive === 'boolean'
      ? overrides.candleActive
      : world.tableObjects.vela.active;
  const overheadOn =
    typeof overrides.overheadOn === 'boolean'
      ? overrides.overheadOn
      : world.opticalControls?.overheadOn !== false;

  return {
    ...world,
    opticalControls: {
      ...(world.opticalControls ?? { overheadOn: true, clothOcclusion: clothCoverage }),
      overheadOn,
      clothOcclusion: clothCoverage,
    },
    tableObjects: {
      ...world.tableObjects,
      vela: { ...world.tableObjects.vela, active: candleActive },
      colher: {
        ...world.tableObjects.colher,
        x: spoonPos.x,
        y: spoonPos.y,
        angle: spoonAngle,
      },
    },
    encounter002: {
      ...world.encounter002,
      clothCoverage,
      clothOnLamp: clothCoverage >= CUP002_CLOTH_DRAPE_THRESHOLD,
    },
  };
}

function scoreOpticalCandidate002(
  study: LightReflectionStudy002,
  clothDelta: number,
  angleDeltaAbsDeg: number,
  posDist = 0
): number {
  if (!study.isLegibleForDiscovery) return -Infinity;
  // Prefer comfortable legibility margin over right-at-threshold configs (Part II — Item 8)
  const comfortable =
    study.spoonLegibilityQ >= 0.85 &&
    study.clothCoverage >= 0.34 &&
    study.localFiltrationSmile >= 0.24;
  const comfortBonus = comfortable ? 10 : 0;
  const cappedQ = Math.min(study.spoonLegibilityQ, 0.94);
  const clothMargin = Math.min(study.localFiltrationSmile - 0.18, 0.42);
  const movePenalty = clothDelta * 0.45 + (angleDeltaAbsDeg / 180) * 0.55 + (posDist / 260) * 1.2;
  return comfortBonus + cappedQ * 4.2 + clothMargin * 0.55 - movePenalty;
}

/**
 * Configuration-sensitive optical assist planner for Cup 002 (Part II — Items 6–9).
 * Uses `evaluateLightReflectionStudy002` as sole authority and obeys the strict minimal-intervention order:
 * 0. Current config already sufficient -> touch nothing (observe stability interval only).
 * 1. Cloth coverage only (preserving spoon position & orientation).
 * 2. Spoon orientation only (preserving spoon position & cloth coverage).
 * 3. Spoon orientation + cloth coverage (preserving spoon position).
 * 4. Extended fallback (lamp/candle, and only if strictly impossible at current spot, nearest spoon position).
 */
export function planOpticalAssist002(world: WorldState): OpticalAssistPlan002 {
  const currentStudy = evaluateLightReflectionStudy002(world, false);
  const curAngle = normalizeDeg360(world.tableObjects.colher.angle);
  const curCoverage = currentStudy.clothCoverage;
  const curPos = { x: world.tableObjects.colher.x, y: world.tableObjects.colher.y };

  if (world.encounter002.reflectionSmileState === 'settled_true') {
    return {
      tier: 'already_settled',
      needsOverheadOn: false,
      needsCandle: false,
      targetSpoonPos: null,
      targetSpoonAngle: null,
      targetSpoonDeltaDeg: 0,
      targetClothCoverage: null,
      expectedStudy: currentStudy,
    };
  }

  // Tier 0: Situação inicial — current configuration already satisfies discovery rules
  if (currentStudy.isLegibleForDiscovery) {
    return {
      tier: 'already_sufficient',
      needsOverheadOn: false,
      needsCandle: false,
      targetSpoonPos: null,
      targetSpoonAngle: null,
      targetSpoonDeltaDeg: 0,
      targetClothCoverage: null,
      expectedStudy: currentStudy,
    };
  }

  // Tier 1: Primeira possibilidade — keep spoon position & angle; adjust cloth coverage only
  {
    let bestC: number | null = null;
    let bestScore = -Infinity;
    let bestStudy: LightReflectionStudy002 | null = null;

    const evalCloth = (cRaw: number) => {
      const c = Number(clampUnitOptical(cRaw).toFixed(3));
      const study = evaluateLightReflectionStudy002(
        buildOpticalCandidateWorld002(world, { clothCoverage: c }),
        false
      );
      const score = scoreOpticalCandidate002(study, Math.abs(c - curCoverage), 0);
      if (score > bestScore) {
        bestScore = score;
        bestC = c;
        bestStudy = study;
      }
    };

    for (let i = 0; i <= 35; i += 1) {
      evalCloth(CUP002_CLOTH_PARTICIPATION_MIN + i * 0.02);
    }
    if (bestC !== null) {
      const anchor = bestC;
      for (let d = -0.03; d <= 0.031; d += 0.005) {
        evalCloth(anchor + d);
      }
      return {
        tier: 'cloth_only',
        needsOverheadOn: false,
        needsCandle: false,
        targetSpoonPos: null,
        targetSpoonAngle: null,
        targetSpoonDeltaDeg: 0,
        targetClothCoverage: bestC,
        expectedStudy: bestStudy!,
      };
    }
  }

  // Tier 2: Segunda possibilidade — keep spoon position & cloth coverage; adjust spoon angle only
  if (curCoverage >= CUP002_CLOTH_PARTICIPATION_MIN) {
    let bestAngle: number | null = null;
    let bestScore = -Infinity;
    let bestStudy: LightReflectionStudy002 | null = null;

    const evalAngle = (degRaw: number) => {
      const deg = normalizeDeg360(degRaw);
      const study = evaluateLightReflectionStudy002(
        buildOpticalCandidateWorld002(world, { spoonAngle: deg }),
        false
      );
      const deltaAbs = Math.abs(shortestSignedAngleDelta(curAngle, deg));
      const score = scoreOpticalCandidate002(study, 0, deltaAbs);
      if (score > bestScore) {
        bestScore = score;
        bestAngle = deg;
        bestStudy = study;
      }
    };

    for (let deg = 0; deg < 360; deg += 5) {
      evalAngle(deg);
    }
    if (bestAngle !== null) {
      const anchor = bestAngle;
      for (let d = -6; d <= 6; d += 1) {
        evalAngle(anchor + d);
      }
      return {
        tier: 'spoon_angle_only',
        needsOverheadOn: false,
        needsCandle: false,
        targetSpoonPos: null,
        targetSpoonAngle: bestAngle,
        targetSpoonDeltaDeg: Number(shortestSignedAngleDelta(curAngle, bestAngle).toFixed(1)),
        targetClothCoverage: null,
        expectedStudy: bestStudy!,
      };
    }
  }

  // Helper to search joint (spoonAngle, clothCoverage) at a fixed spoonPos & lighting state
  const searchJointAngleAndCloth = (
    spoonPos: { x: number; y: number },
    overheadOn: boolean,
    candleActive: boolean
  ): {
    angle: number;
    coverage: number;
    study: LightReflectionStudy002;
    score: number;
  } | null => {
    let best: { angle: number; coverage: number; study: LightReflectionStudy002; score: number } | null = null;
    const posDist = Math.hypot(spoonPos.x - curPos.x, spoonPos.y - curPos.y);

    const evalPair = (degRaw: number, cRaw: number) => {
      const deg = normalizeDeg360(degRaw);
      const c = Number(clampUnitOptical(cRaw).toFixed(3));
      const study = evaluateLightReflectionStudy002(
        buildOpticalCandidateWorld002(world, {
          spoonPos,
          spoonAngle: deg,
          clothCoverage: c,
          overheadOn,
          candleActive,
        }),
        false
      );
      const deltaAbs = Math.abs(shortestSignedAngleDelta(curAngle, deg));
      const score = scoreOpticalCandidate002(study, Math.abs(c - curCoverage), deltaAbs, posDist);
      if (score > (best?.score ?? -Infinity)) {
        best = { angle: deg, coverage: c, study, score };
      }
    };

    for (let deg = 0; deg < 360; deg += 12) {
      for (let c = CUP002_CLOTH_PARTICIPATION_MIN; c <= 1.001; c += 0.04) {
        evalPair(deg, c);
      }
    }
    if (best) {
      const anchorAngle = (best as { angle: number; coverage: number }).angle;
      const anchorC = (best as { angle: number; coverage: number }).coverage;
      for (let dA = -12; dA <= 12; dA += 2) {
        for (let dC = -0.04; dC <= 0.041; dC += 0.01) {
          evalPair(anchorAngle + dA, anchorC + dC);
        }
      }
    }
    return best;
  };

  // Tier 3: Terceira possibilidade — preserve spoon position, find joint (angle, clothCoverage)
  const curOverheadOn = world.opticalControls?.overheadOn !== false;
  const curCandleActive = Boolean(world.tableObjects.vela.active);
  const tier3 = searchJointAngleAndCloth(curPos, curOverheadOn, curCandleActive);
  if (tier3) {
    return {
      tier: 'spoon_and_cloth',
      needsOverheadOn: false,
      needsCandle: false,
      targetSpoonPos: null,
      targetSpoonAngle: tier3.angle,
      targetSpoonDeltaDeg: Number(shortestSignedAngleDelta(curAngle, tier3.angle).toFixed(1)),
      targetClothCoverage: tier3.coverage,
      expectedStudy: tier3.study,
    };
  }

  // Tier 4a: Quarta possibilidade — try enabling overhead lamp / candle FIRST while preserving spoon position
  const lampTry = searchJointAngleAndCloth(curPos, true, curCandleActive);
  if (lampTry) {
    return {
      tier: 'fallback_extended',
      needsOverheadOn: !curOverheadOn,
      needsCandle: false,
      targetSpoonPos: null,
      targetSpoonAngle: lampTry.angle,
      targetSpoonDeltaDeg: Number(shortestSignedAngleDelta(curAngle, lampTry.angle).toFixed(1)),
      targetClothCoverage: lampTry.coverage,
      expectedStudy: lampTry.study,
    };
  }
  const candleTry = searchJointAngleAndCloth(curPos, true, true);
  if (candleTry) {
    return {
      tier: 'fallback_extended',
      needsOverheadOn: !curOverheadOn,
      needsCandle: !curCandleActive,
      targetSpoonPos: null,
      targetSpoonAngle: candleTry.angle,
      targetSpoonDeltaDeg: Number(shortestSignedAngleDelta(curAngle, candleTry.angle).toFixed(1)),
      targetClothCoverage: candleTry.coverage,
      expectedStudy: candleTry.study,
    };
  }

  // Tier 4b: Only if current spoon spot has zero valid configuration, pick closest valid tabletop spot
  let bestFallback: {
    pos: { x: number; y: number };
    angle: number;
    coverage: number;
    study: LightReflectionStudy002;
    dist: number;
  } | null = null;
  for (let x = CUP002_SPOON_LOGICAL_BOUNDS.minX; x <= CUP002_SPOON_LOGICAL_BOUNDS.maxX; x += 35) {
    for (let y = CUP002_SPOON_LOGICAL_BOUNDS.minY; y <= CUP002_SPOON_LOGICAL_BOUNDS.maxY; y += 30) {
      const dist = Math.hypot(x - curPos.x, y - curPos.y);
      if (bestFallback && dist >= bestFallback.dist) continue;
      const found = searchJointAngleAndCloth({ x, y }, true, true);
      if (found) {
        bestFallback = {
          pos: { x, y },
          angle: found.angle,
          coverage: found.coverage,
          study: found.study,
          dist,
        };
      }
    }
  }

  if (bestFallback) {
    return {
      tier: 'fallback_extended',
      needsOverheadOn: !curOverheadOn,
      needsCandle: !curCandleActive,
      targetSpoonPos: bestFallback.pos,
      targetSpoonAngle: bestFallback.angle,
      targetSpoonDeltaDeg: Number(shortestSignedAngleDelta(curAngle, bestFallback.angle).toFixed(1)),
      targetClothCoverage: bestFallback.coverage,
      expectedStudy: bestFallback.study,
    };
  }

  return {
    tier: 'fallback_extended',
    needsOverheadOn: !curOverheadOn,
    needsCandle: !curCandleActive,
    targetSpoonPos: null,
    targetSpoonAngle: normalizeDeg360(CUP002_PEAK_GLARE_ANGLE_DEG + 72),
    targetSpoonDeltaDeg: Number(
      shortestSignedAngleDelta(curAngle, CUP002_PEAK_GLARE_ANGLE_DEG + 72).toFixed(1)
    ),
    targetClothCoverage: CUP002_OPTIMAL_CLOTH_COVERAGE,
    expectedStudy: currentStudy,
  };
}

/**
 * Computes the shortest comfortable spoon rotation delta to deflect overhead glare in Cup 002.
 */
export function planSpoonDeflectAngle002(world: WorldState): {
  targetAngleDeg: number;
  deltaDeg: number;
} {
  const curAngle = normalizeDeg360(world.tableObjects.colher.angle);
  // Two symmetric non-glare axes perpendicular to peak glare (-24°): 66° and 246°
  const optA = normalizeDeg360(CUP002_PEAK_GLARE_ANGLE_DEG + 90);
  const optB = normalizeDeg360(CUP002_PEAK_GLARE_ANGLE_DEG - 90);
  const dA = shortestSignedAngleDelta(curAngle, optA);
  const dB = shortestSignedAngleDelta(curAngle, optB);
  const chosenDelta = Math.abs(dA) <= Math.abs(dB) ? dA : dB;
  // If already right on a non-glare angle, still turn gently by 36° to demonstrate the reflection shift
  if (Math.abs(chosenDelta) < 16) {
    return { targetAngleDeg: normalizeDeg360(curAngle + 36), deltaDeg: 36 };
  }
  return {
    targetAngleDeg: normalizeDeg360(curAngle + chosenDelta),
    deltaDeg: Number(chosenDelta.toFixed(1)),
  };
}

/**
 * Zero-loss angular drag step accumulator for Cup 002's silver spoon (Part II — Item 10).
 * Preserves angular continuity across ±180° wrap and preserves sub-threshold tiny movements
 * (e.g. 40 x 0.3° = 12.0°) while keeping the central pivot safety radius and overall sensitivity intact.
 */
export function stepSpoonPointerRotate002(input: {
  pointerClientX: number;
  pointerClientY: number;
  centerClientX: number;
  centerClientY: number;
  lastPointerAngleDeg: number;
  lastClientX: number;
  accumulatedDeltaDeg: number;
  pivotSafeRadiusPx?: number;
}): {
  appliedDeltaDeg: number;
  shouldApply: boolean;
  nextPointerAngleDeg: number;
  nextClientX: number;
  nextAccumulatedDeltaDeg: number;
} {
  const safeRadius = input.pivotSafeRadiusPx ?? 14;
  const dxFromCenter = input.pointerClientX - input.centerClientX;
  const dyFromCenter = input.pointerClientY - input.centerClientY;
  const dist = Math.hypot(dxFromCenter, dyFromCenter);

  let rawDelta = 0;
  let nextPointerAngleDeg = input.lastPointerAngleDeg;

  if (dist > safeRadius) {
    const curAngleDeg = (Math.atan2(dyFromCenter, dxFromCenter) * 180) / Math.PI;
    rawDelta = curAngleDeg - input.lastPointerAngleDeg;
    if (rawDelta > 180) rawDelta -= 360;
    if (rawDelta < -180) rawDelta += 360;
    nextPointerAngleDeg = curAngleDeg;
  } else {
    rawDelta = (input.pointerClientX - input.lastClientX) * 1.15;
  }

  const totalPending = input.accumulatedDeltaDeg + rawDelta;
  if (Math.abs(totalPending) >= 0.1) {
    const appliedDeltaDeg = Number(totalPending.toFixed(2));
    const remainder = Number((totalPending - appliedDeltaDeg).toFixed(4));
    return {
      appliedDeltaDeg,
      shouldApply: appliedDeltaDeg !== 0,
      nextPointerAngleDeg,
      nextClientX: input.pointerClientX,
      nextAccumulatedDeltaDeg: remainder,
    };
  }

  return {
    appliedDeltaDeg: 0,
    shouldApply: false,
    nextPointerAngleDeg,
    nextClientX: input.pointerClientX,
    nextAccumulatedDeltaDeg: totalPending,
  };
}

/** Calibrated angular sensitivity for Cup 003 jar rotation at 1:1 logical stage scale (Item 19) */
export const JAR_003_DEG_PER_STAGE_PX = 0.9;

/** Calibrated angular sensitivity for Cup 014 marked porcelain rotation at 1:1 logical stage scale (Item 20: 22° per 18 stage px) */
export const CUP_014_DEG_PER_STAGE_PX = 22 / 18;

export interface ContinuousRotationStepInput {
  pointerClientX: number;
  lastClientX: number;
  stagePixelScale: number;
  accumulatedDeltaDeg: number;
  totalStageTravelPx?: number;
  degPerStagePx?: number;
  emitThresholdDeg?: number;
}

export interface ContinuousRotationStepResult {
  appliedDeltaDeg: number;
  shouldApply: boolean;
  nextClientX: number;
  nextAccumulatedDeltaDeg: number;
  stageDx: number;
  nextTotalStageTravelPx: number;
}

function stepLinearStageRotation(
  input: ContinuousRotationStepInput,
  defaultDegPerStagePx: number
): ContinuousRotationStepResult {
  const safeScale = Number.isFinite(input.stagePixelScale) && input.stagePixelScale > 0.05
    ? input.stagePixelScale
    : 1;
  const degPerStagePx = input.degPerStagePx ?? defaultDegPerStagePx;
  const emitThreshold = input.emitThresholdDeg ?? 0.5;
  const stageDx = (input.pointerClientX - input.lastClientX) / safeScale;
  const nextTotalStageTravelPx = (input.totalStageTravelPx ?? 0) + Math.abs(stageDx);
  const totalPending = input.accumulatedDeltaDeg + stageDx * degPerStagePx;

  if (Math.abs(totalPending) >= emitThreshold) {
    const appliedDeltaDeg = Number(totalPending.toFixed(2));
    const remainder = Number((totalPending - appliedDeltaDeg).toFixed(6));
    return {
      appliedDeltaDeg,
      shouldApply: appliedDeltaDeg !== 0,
      nextClientX: input.pointerClientX,
      nextAccumulatedDeltaDeg: remainder,
      stageDx,
      nextTotalStageTravelPx,
    };
  }

  return {
    appliedDeltaDeg: 0,
    shouldApply: false,
    nextClientX: input.pointerClientX,
    nextAccumulatedDeltaDeg: Number(totalPending.toFixed(6)),
    stageDx,
    nextTotalStageTravelPx,
  };
}

/**
 * Part V (Item 19): Resolution-independent, fractional-accumulating rotation for Cup 003's glass jar.
 * Converts window client delta into logical stage pixels via live stage scale and preserves
 * sub-degree displacements so small motions never vanish under Math.round.
 */
export function stepJar003PointerRotation(
  input: ContinuousRotationStepInput
): ContinuousRotationStepResult {
  return stepLinearStageRotation(input, JAR_003_DEG_PER_STAGE_PX);
}

/**
 * Part V (Item 20): Event-count-independent, displacement-based rotation for Cup 014's marked porcelain.
 * Guarantees that equivalent material trajectories in logical stage coordinates yield the exact same
 * rotation regardless of whether the browser fires one 72px pointer event, four 18px events, or 72 micro-events.
 */
export function stepCup014PointerRotation(
  input: ContinuousRotationStepInput
): ContinuousRotationStepResult {
  return stepLinearStageRotation(input, CUP_014_DEG_PER_STAGE_PX);
}

/**
 * Playable perspective-study evaluator for Cup 006 (§3).
 * Strictly distinguishes presenting the objects from actually observing them:
 * `contrastObserved` and `mirrorObserved` only become true after real inspection/rotation,
 * never merely because the dialogue moved past `m006_chegada`.
 */
export function evaluatePerspectiveStudy006(world: WorldState): {
  contrastObserved: boolean;
  mirrorObserved: boolean;
  soundRelationObserved: boolean;
  discoveredRelationsCount: number;
  releaseReached: boolean;
  cupWarmNow: boolean;
} {
  const enc = world.encounter006;
  const cup = world.tableObjects.xicara;
  const inspection = isCup006FullInspectionReady(enc);
  const contrastObserved = inspection.exteriorAndInteriorSeen;
  const mirrorObserved = inspection.mirrorSeen;
  const soundRelationObserved = Boolean(enc.hairlineCrackHeard || !enc.vinylScratchActive);
  const discoveredRelationsCount =
    (contrastObserved ? 1 : 0) + (mirrorObserved ? 1 : 0) + (soundRelationObserved ? 1 : 0);
  return {
    contrastObserved,
    mirrorObserved,
    soundRelationObserved,
    discoveredRelationsCount,
    releaseReached: enc.hairlineCrackHeard && !enc.vinylScratchActive,
    cupWarmNow: cup.heat > 0.25 && cup.fill > 0.05,
  };
}

/**
 * Maps current encounter context to the appropriate gothic Nigredo MusicalMood (§4).
 */
export function resolveMusicalMoodForEncounter(params: {
  episodeId: EpisodeId;
  stepId: string;
  isFreeLingering: boolean;
  isDwellingInSilence: boolean;
  isCellarZone?: boolean;
}): MusicalMood {
  if (params.isCellarZone) return 'aproximacao_porao';
  if (params.isFreeLingering || params.isDwellingInSilence) return 'permanencia';
  if (params.stepId.includes('chegada') || params.stepId === 'mov2_limiar') return 'chegada';
  if (
    params.stepId.includes('vapor') ||
    params.stepId.includes('reaparece') ||
    params.stepId.includes('estalo') ||
    params.stepId.includes('silencio_rangido') ||
    params.stepId.includes('arranhao') ||
    params.stepId.includes('nao') ||
    params.stepId.includes('chega') ||
    params.stepId.includes('eu_avisei')
  ) {
    return 'manifestacao';
  }
  if (
    params.stepId.includes('colher') ||
    params.stepId.includes('filtrar') ||
    params.stepId.includes('frasco') ||
    params.stepId.includes('espelho') ||
    params.stepId.includes('reflexo') ||
    params.stepId.includes('tampa')
  ) {
    return 'investigacao';
  }
  return 'convivencia';
}

// ============================================================================
// SEQUENTIAL READING UNITS FOR REDESIGNED BOTTOM DIALOGUE BAND (§1)
// ============================================================================

export type DialogueUnitSpeakerRole =
  | 'bode'
  | 'protagonist'
  | 'narrator'
  | 'manifestation'
  | 'door_voice';

export interface DialogueReadingUnit {
  id: string;
  speakerRole: DialogueUnitSpeakerRole;
  speakerLabel: string;
  text: string;
  isSensoryContext: boolean;
}

export interface DialogueStepInput {
  stepId: string;
  speaker: string | null;
  voiceKind?: 'bode_speech' | 'protagonist_speech' | 'narration' | 'player_thought' | null;
  sensoryProse?: string;
  lines: string[];
  lineSpeakers?: ReadonlyArray<DialogueUnitSpeakerRole>;
}

function labelForSpeakerRole(role: DialogueUnitSpeakerRole, fallbackSpeaker: string | null): string {
  switch (role) {
    case 'bode':
      return 'O Bode';
    case 'protagonist':
      return 'Você';
    case 'door_voice':
    case 'manifestation':
      return 'Atrás da porta';
    case 'narrator':
    default:
      return fallbackSpeaker === 'Observação' ? 'Observação' : 'Na mesa';
  }
}

function inferRoleFromLine(
  line: string,
  beat: DialogueStepInput,
  index: number
): DialogueUnitSpeakerRole {
  const explicit = beat.lineSpeakers?.[index];
  if (explicit) return explicit;
  const trimmed = line.trim();
  if (/^Você\s*:/i.test(trimmed)) return 'protagonist';
  if (/^O Bode\s*:/i.test(trimmed)) return 'bode';
  if (trimmed.startsWith('—')) {
    if (beat.voiceKind === 'player_thought' || beat.voiceKind === 'protagonist_speech') {
      return 'protagonist';
    }
    if (beat.speaker === 'Você') return 'protagonist';
    return 'bode';
  }
  if (beat.voiceKind === 'player_thought' || beat.voiceKind === 'protagonist_speech') {
    return 'protagonist';
  }
  if (beat.speaker === 'O Bode' && beat.voiceKind === 'bode_speech') return 'bode';
  return 'narrator';
}

function stripRedundantSpeakerPrefix(text: string): string {
  return text.replace(/^(?:Você|O Bode)\s*:\s*/i, '').trim();
}

/**
 * Splits a narrative beat (`sensoryProse` + `lines`) into small, readable sequential units (§1),
 * each carrying its exact speaker identity (`O Bode`, `Você`, `Na mesa`, `Atrás da porta`).
 * Zero literary text is removed or shortened — long beats breathe cleanly one intervention at a time.
 */
export function buildDialogueUnits(beat: DialogueStepInput): DialogueReadingUnit[] {
  const units: DialogueReadingUnit[] = [];
  const trimmedSensory = beat.sensoryProse?.trim() ?? '';

  if (trimmedSensory.length > 0) {
    units.push({
      id: `${beat.stepId}:sensory`,
      speakerRole: 'narrator',
      speakerLabel: 'Na mesa',
      text: trimmedSensory,
      isSensoryContext: true,
    });
  }

  // Group consecutive lines from the same speaker into coherent reading blocks (<= 280 chars),
  // and coalesce narrator sensoryProse + narrator continuation describing the same material event
  // (<= 440 chars) so a single material event reads smoothly without artificial micro-clicks,
  // while preserving 100% of the authorial manuscript verbatim and splitting on speaker changes.
  const MAX_GROUPED_UNIT_CHARS = 280;
  const MAX_COALESCED_NARRATOR_CHARS = 440;
  beat.lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const role = inferRoleFromLine(trimmed, beat, idx);
    const cleaned = stripRedundantSpeakerPrefix(trimmed) || trimmed;
    const speakerLabel = labelForSpeakerRole(role, beat.speaker);
    const prev = units[units.length - 1];

    if (
      prev &&
      prev.isSensoryContext &&
      role === 'narrator' &&
      prev.speakerRole === 'narrator' &&
      prev.text.length + 1 + cleaned.length <= MAX_COALESCED_NARRATOR_CHARS
    ) {
      prev.text = `${prev.text}\n${cleaned}`;
      return;
    }

    if (
      prev &&
      !prev.isSensoryContext &&
      prev.speakerRole === role &&
      prev.speakerLabel === speakerLabel &&
      prev.text.length + 1 + cleaned.length <= MAX_GROUPED_UNIT_CHARS
    ) {
      prev.text = `${prev.text}\n${cleaned}`;
      return;
    }

    units.push({
      id: `${beat.stepId}:line:${idx}`,
      speakerRole: role,
      speakerLabel,
      text: cleaned,
      isSensoryContext: false,
    });
  });

  if (units.length === 0) {
    units.push({
      id: `${beat.stepId}:empty`,
      speakerRole: 'narrator',
      speakerLabel: 'Na mesa',
      text: 'A chuva segue calma nos vidros altos.',
      isSensoryContext: true,
    });
  }

  return units;
}

/**
 * Preserves unread reading units from the previous beat when a direct material
 * manipulation advances the scene before the player finished clicking through (§2).
 */
export function mergePendingDialogueUnits(
  prevUnits: readonly DialogueReadingUnit[],
  prevIndex: number,
  prevCurrentRevealed: boolean,
  nextUnits: readonly DialogueReadingUnit[]
): DialogueReadingUnit[] {
  const startUnread = prevCurrentRevealed ? prevIndex + 1 : prevIndex;
  const unreadPrev = prevUnits.slice(Math.max(0, startUnread));
  if (unreadPrev.length === 0) {
    return [...nextUnits];
  }
  const seenIds = new Set(unreadPrev.map((u) => u.id));
  const freshNext = nextUnits.filter((u) => !seenIds.has(u.id));
  return [...unreadPrev, ...freshNext];
}

// ============================================================================
// SHARED TABLETOP DRAG, CONTACT & FREE EVERYDAY COFFEE PREPARATION (§1, §10, §11)
// ============================================================================

export function isWithinTabletopContact(
  a: { x: number; y: number },
  b: { x: number; y: number },
  threshold = 72
): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= threshold;
}

/**
 * Moves the shared player cup continuously across the oak tabletop during any seated morning (§1).
 * Records at most ONE coffee ring per lift — anchored at the original resting spot where the cup
 * was lifted — and NEVER emits a continuous trail of rings while dragging in flight.
 * Call `settleTabletopCup(world)` on drag end so a future lift from the new resting spot can leave a new mark.
 */
export function moveTabletopCupFreely(
  world: WorldState,
  logicalX: number,
  logicalY: number,
  options?: { surfaceStillness?: number; allowStepAdvance?: boolean }
): { world: WorldState; ringAdded: CoffeeRingMark | null; moved: boolean } {
  const cup = world.tableObjects.xicara;
  let nextX = Math.max(190, Math.min(820, Math.round(logicalX)));
  let nextY = Math.max(250, Math.min(545, Math.round(logicalY)));

  // Bilateral saucer non-overlap in Cup 004: moving the player's cup respects the second cup's footprint too
  if (world.dramaturgia.activeEpisodeId === '004') {
    const secondCup = world.encounter004.secondCupPos ?? { x: 645, y: 455 };
    const resolved = resolveNonOverlappingCupPosition004(
      { x: nextX, y: nextY },
      secondCup,
      { xMin: 190, xMax: 820, yMin: 250, yMax: 545 }
    );
    nextX = resolved.x;
    nextY = resolved.y;
  }

  const dist = Math.hypot(nextX - cup.x, nextY - cup.y);
  if (dist < 4) {
    return { world, ringAdded: null, moved: false };
  }

  let nextRings = world.coffeeRings;
  let ringAdded: CoffeeRingMark | null = null;
  let nextLifted = Boolean(cup.liftedInDrag);

  if (!nextLifted && dist >= 14) {
    nextLifted = true;
    if (cup.fill > 0.14 && cup.heat > 0.25) {
      const alreadyNear = world.coffeeRings.some(
        (r) => Math.hypot(r.x - cup.x, r.y - cup.y) < 14
      );
      if (!alreadyNear) {
        ringAdded = {
          x: Math.round(cup.x),
          y: Math.round(cup.y),
          opacity: Number(Math.min(0.42, 0.15 + cup.heat * 0.16).toFixed(2)),
        };
        nextRings = [...world.coffeeRings, ringAdded].slice(-14);
      }
    }
  }

  const nextKettleService =
    world.kettleService && world.kettleService.phase !== 'resting'
      ? (() => {
          const overCup = isKettleSpoutOverCup(
            { x: world.kettleService.x, y: world.kettleService.y },
            { x: nextX, y: nextY }
          );
          return {
            ...world.kettleService,
            overCup,
            phase: overCup ? world.kettleService.phase : ('held' as const),
            tiltDeg: overCup ? world.kettleService.tiltDeg : 0,
          };
        })()
      : world.kettleService;

  let nextEncounter004 = world.encounter004;
  let nextDramaturgia = world.dramaturgia;
  let nextObservation = world.lastObservation;
  if (world.dramaturgia.activeEpisodeId === '004') {
    const candidateWorld: WorldState = {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        xicara: { ...cup, x: nextX, y: nextY },
      },
    };
    const recognition = applyCup004ComparisonRecognition(candidateWorld, options);
    if (recognition.confirmedNow) {
      nextEncounter004 = recognition.encounter004;
      nextDramaturgia = recognition.dramaturgia;
      if (recognition.observation) {
        nextObservation = recognition.observation;
      }
    }
  }

  return {
    world: {
      ...world,
      lastObservation: nextObservation,
      coffeeRings: nextRings,
      dramaturgia: nextDramaturgia,
      encounter004: nextEncounter004,
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          x: nextX,
          y: nextY,
          liftedInDrag: nextLifted,
        },
      },
      kettleService: nextKettleService,
    },
    ringAdded,
    moved: true,
  };
}

/**
 * Settles the player cup back onto the oak tabletop after a drag completes (§1),
 * allowing a future lift from the new resting position to record a fresh coffee ring.
 */
export function settleTabletopCup(world: WorldState): WorldState {
  const hasOrigin = Boolean(world.encounter001.cupGestureOrigin);
  if (!world.tableObjects.xicara.liftedInDrag && !hasOrigin) return world;
  return {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        liftedInDrag: false,
      },
    },
    encounter001: hasOrigin
      ? {
          ...world.encounter001,
          cupGestureOrigin: null,
        }
      : world.encounter001,
  };
}

/**
 * Evaluates whether free everyday sugar addition is narratively permitted in the active morning (§10).
 * Strictly honors each episode's narrative truth:
 * - Cup 005: only after the sugar bowl returns (`sugarBowlPosition === 'returned'`)
 * - Cup 007: blocked while black porcelain lid covers the cup
 * - Cup 008: only after the sugar bowl arrives (`sugarBowlArrived === true`)
 */
export function canAddSugarFreelyInActiveEpisode(world: WorldState): boolean {
  const ep = world.dramaturgia.activeEpisodeId;
  if (isVesselCoveredForDrinking(world)) return false;
  if (ep === '005') return world.encounter005.sugarBowlPosition === 'returned';
  if (ep === '008') return world.encounter008.sugarBowlArrived;
  if (ep === '009' || ep === '010') return true;
  return false;
}

/**
 * Single canonical sugar-to-cup operation shared across all three entry paths in Cup 008
 * (dialogue choice `adocar_agora_008`, free tabletop control, and spoon drag transfer)
 * as well as everyday sweetening in Cups 005/009/010 (§10).
 */
export function applyUnifiedSugarToCup(
  world: WorldState,
  options?: { allowStepAdvance?: boolean; clearSpoonCargo?: boolean }
): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  if (!canAddSugarFreelyInActiveEpisode(world)) {
    return {
      world,
      changed: false,
      impression: isVesselCoveredForDrinking(world)
        ? 'A tampa preta ainda cobre a borda da xícara.'
        : 'Não há açucareiro disponível sobre a mesa neste momento.',
    };
  }
  const cup = world.tableObjects.xicara;
  if (cup.fill < 0.08) {
    return {
      world,
      changed: false,
      impression: 'A xícara está vazia — não há café para dissolver o açúcar.',
    };
  }

  const ep = world.dramaturgia.activeEpisodeId;
  const nextScoops = (cup.sugarScoops ?? 0) + 1;
  const nextColher = options?.clearSpoonCargo
    ? { ...world.tableObjects.colher, spoonHasSugar: false }
    : world.tableObjects.colher;

  let nextWorld: WorldState = {
    ...world,
    lastObservation:
      nextScoops === 1
        ? 'Uma medida discreta de açúcar cai devagar no café escuro.'
        : 'Mais uma pequena medida de açúcar assenta no fundo quente da porcelana.',
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        sugarScoops: nextScoops,
        stirred: false,
      },
      colher: nextColher,
    },
  };

  if (ep === '008') {
    const enc = world.encounter008;
    const encScoops = Math.max((enc.sugarScoopsAdded ?? 0) + 1, nextScoops);
    const shouldAdvance =
      Boolean(options?.allowStepAdvance ?? true) && enc.stepId === 'm008_acucareiro_chega';
    const nextCompleted = shouldAdvance
      ? world.dramaturgia.completedEpisodes.includes('008')
        ? world.dramaturgia.completedEpisodes
        : ([...world.dramaturgia.completedEpisodes, '008'] as EpisodeId[])
      : world.dramaturgia.completedEpisodes;
    const nextPortalCompleted = shouldAdvance
      ? world.portal1.completedCups.includes('008')
        ? world.portal1.completedCups
        : ([...world.portal1.completedCups, '008'] as WorldState['portal1']['completedCups'])
      : world.portal1.completedCups;

    nextWorld = {
      ...nextWorld,
      dramaturgia: {
        ...nextWorld.dramaturgia,
        sugarSweetenedAfter: true,
        completedEpisodes: nextCompleted,
        episodeVariations: {
          ...nextWorld.dramaturgia.episodeVariations,
          '008': 'sweetened_after_bitter',
        },
        sceneRuntime: {
          ...nextWorld.dramaturgia.sceneRuntime,
          scene008SugarArrived: true,
          scene008SweetenerChoice: 'sweetened',
        },
      },
      portal1: {
        ...nextWorld.portal1,
        completedCups: nextPortalCompleted,
        lastCompletedCupId: shouldAdvance ? '008' : nextWorld.portal1.lastCompletedCupId,
      },
      visit: shouldAdvance
        ? {
            ...nextWorld.visit,
            episodeId: '008',
            phase: 'lingering',
            lingeredAfterConclusion: true,
            pendingNextEpisodeId: '009',
          }
        : nextWorld.visit,
      encounter008: {
        ...enc,
        stepId: shouldAdvance ? 'm008_silencio_livre' : enc.stepId,
        bodePose: shouldAdvance ? 'beber' : enc.bodePose,
        framing: shouldAdvance ? 'plano_encontro' : enc.framing,
        conversationFinished: shouldAdvance ? true : enc.conversationFinished,
        sugarBowlArrived: true,
        sugarScoopsAdded: encScoops,
        sweetenerChoice: 'sweetened',
      },
    };
  } else if (ep === '005') {
    nextWorld = {
      ...nextWorld,
      dramaturgia: {
        ...nextWorld.dramaturgia,
        sceneRuntime: {
          ...nextWorld.dramaturgia.sceneRuntime,
          scene005SweetenerChoice: 'sweetened',
        },
      },
      encounter005: {
        ...nextWorld.encounter005,
        sweetenerChoice: 'sweetened',
      },
    };
  }

  return {
    world: nextWorld,
    changed: true,
    impression:
      nextScoops === 1
        ? 'O açúcar desliza para o fundo quente da xícara.'
        : 'Mais açúcar se deposita devagar na porcelana.',
  };
}

/**
 * Free everyday coffee sweetening directly on the tabletop (§10):
 * Delegates to the single canonical `applyUnifiedSugarToCup` so Cup 008 stays 100% unified.
 */
export function sweetenFreeCoffeeOnTable(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  return applyUnifiedSugarToCup(world, {
    allowStepAdvance: options?.allowStepAdvance ?? true,
    clearSpoonCargo: false,
  });
}

/**
 * Loads one scoop of sugar onto the empty silver spoon from the sugar bowl (§10).
 * Repeatable indefinitely once the sugar bowl is narratively present on the table.
 */
export function loadSugarOntoSpoon(world: WorldState): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  if (!canAddSugarFreelyInActiveEpisode(world)) {
    return {
      world,
      changed: false,
      impression: 'O açucareiro ainda não está ao alcance sobre a mesa.',
    };
  }
  if (world.tableObjects.colher.spoonHasSugar) {
    return {
      world,
      changed: false,
      impression: 'A colher já carrega uma medida de açúcar pronta para a xícara.',
    };
  }
  return {
    world: {
      ...world,
      lastObservation: 'A colher recolhe uma pequena medida branca de açúcar do açucareiro.',
      tableObjects: {
        ...world.tableObjects,
        colher: {
          ...world.tableObjects.colher,
          spoonHasSugar: true,
        },
      },
    },
    changed: true,
    impression: 'A colher recolheu uma pequena medida de açúcar.',
  };
}

/**
 * Transfers the sugar currently resting on the spoon into the cup and empties the spoon (§10),
 * leaving the spoon ready either to stir or to collect another scoop.
 */
export function transferSpoonSugarToCup(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  if (!world.tableObjects.colher.spoonHasSugar) {
    return {
      world,
      changed: false,
      impression: 'A colher está vazia — toque o açucareiro para recolher açúcar ou mexa o café.',
    };
  }
  return applyUnifiedSugarToCup(world, {
    allowStepAdvance: options?.allowStepAdvance ?? true,
    clearSpoonCargo: true,
  });
}

/**
 * Free everyday coffee stirring directly on the tabletop (§10):
 * Empty spoon ALWAYS stirs the coffee regardless of how many scoops were previously added.
 */
export function stirFreeCoffeeOnTable(world: WorldState): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  if (isVesselCoveredForDrinking(world)) {
    return {
      world,
      changed: false,
      impression: 'A tampa preta cobre a xícara — retire-a antes de mexer o café.',
    };
  }
  const cup = world.tableObjects.xicara;
  if (cup.fill < 0.08) {
    return {
      world,
      changed: false,
      impression: 'A colher toca apenas a porcelana vazia.',
    };
  }
  const hadSugar = (cup.sugarScoops ?? 0) > 0;
  const ep = world.dramaturgia.activeEpisodeId;
  return {
    world: {
      ...world,
      lastObservation: hadSugar
        ? 'Você mexe devagar o café com a colher; o açúcar dissolve-se em círculos calmos.'
        : 'Você gira devagar a superfície escura do café; anéis suaves sobem até a borda.',
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          stirred: true,
        },
      },
      encounter008:
        ep === '008'
          ? {
              ...world.encounter008,
              stirCount: (world.encounter008.stirCount ?? 0) + 1,
            }
          : world.encounter008,
    },
    changed: true,
    impression: hadSugar
      ? 'A colher dissolve o açúcar em ondas quietas na superfície escura.'
      : 'A colher desperta um leve redemoinho quente no café.',
  };
}

/**
 * Unified spoon-to-cup gesture: if loaded with sugar, transfers sugar and empties spoon;
 * if empty, stirs the coffee regardless of prior sugar count (§10).
 */
export function useSpoonOnCup(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): {
  world: WorldState;
  changed: boolean;
  action: 'sweetened' | 'stirred' | 'none';
  impression: string;
} {
  if (world.tableObjects.colher.spoonHasSugar) {
    const res = transferSpoonSugarToCup(world, options);
    return { ...res, action: res.changed ? 'sweetened' : 'none' };
  }
  const res = stirFreeCoffeeOnTable(world);
  return { ...res, action: res.changed ? 'stirred' : 'none' };
}

// ============================================================================
// OPTIONAL EVERYDAY FREE KETTLE COFFEE SERVICE (§11)
// ============================================================================

export function createRestingKettleService(world: WorldState): KettleServiceState {
  return {
    phase: 'resting',
    x: world.tableObjects.bule.x,
    y: world.tableObjects.bule.y,
    overCup: false,
    tiltDeg: 0,
  };
}

/**
 * Checks whether the player can freely pick up and pour from the copper kettle
 * without overriding Bode-owned authorial pours (§11):
 * - Cup 001: only after the first coffee has been served by Bode
 * - Cup 007: blocked while the black porcelain lid covers the cup
 * - Cup 009: blocked until Bode's silent iron-kettle pour has occurred
 * - Non-table spatial zones (007 cellar threshold, 010 behind-chair door): blocked
 */
export function canUseFreeKettleService(world: WorldState): boolean {
  return getCoffeeWorkshopAvailability(world).allowed;
}

export function isKettleSpoutOverCup(
  kettlePos: { x: number; y: number },
  cupPos: { x: number; y: number }
): boolean {
  return Math.hypot(kettlePos.x - cupPos.x, kettlePos.y - cupPos.y) <= 108;
}

export function pickUpKettle(world: WorldState): {
  world: WorldState;
  changed: boolean;
  impression: string;
} {
  if (!canUseFreeKettleService(world)) {
    return {
      world,
      changed: false,
      impression: isVesselCoveredForDrinking(world)
        ? 'A tampa preta cobre a xícara — retire-a antes de servir café.'
        : 'O bule descansa reservado neste instante.',
    };
  }
  const bule = world.tableObjects.bule;
  const cup = world.tableObjects.xicara;
  const overCup = isKettleSpoutOverCup({ x: bule.x, y: bule.y }, { x: cup.x, y: cup.y });
  return {
    world: {
      ...world,
      kettleService: {
        phase: 'held',
        x: bule.x,
        y: bule.y,
        overCup,
        tiltDeg: overCup ? 12 : 0,
      },
    },
    changed: true,
    impression:
      bule.fill <= 0.01
        ? 'Você ergue o bule de cobre — está leve e quase sem café.'
        : 'Você ergue o bule quente pelo cabo de cobre.',
  };
}

export function moveHeldKettle(
  world: WorldState,
  logicalX: number,
  logicalY: number
): { world: WorldState; overCup: boolean } {
  const current = world.kettleService ?? createRestingKettleService(world);
  if (current.phase === 'resting') {
    return { world, overCup: false };
  }
  const nextX = Math.max(160, Math.min(840, Math.round(logicalX)));
  const nextY = Math.max(180, Math.min(545, Math.round(logicalY)));
  const cup = world.tableObjects.xicara;
  const overCup = isKettleSpoutOverCup({ x: nextX, y: nextY }, { x: cup.x, y: cup.y });
  const nextPhase = overCup ? current.phase : 'held';
  return {
    world: {
      ...world,
      kettleService: {
        phase: nextPhase,
        x: nextX,
        y: nextY,
        overCup,
        tiltDeg: nextPhase === 'pouring' ? 36 : overCup ? 14 : 0,
        pourMode: nextPhase === 'pouring' ? current.pourMode : undefined,
      },
    },
    overCup,
  };
}

export function tiltKettleForPour(
  world: WorldState,
  pouring: boolean,
  options?: { workshopBrewMode?: boolean }
): { world: WorldState; pouring: boolean; impression: string } {
  const current = world.kettleService ?? createRestingKettleService(world);
  if (world.bodeCoffeeService?.active) {
    return {
      world: {
        ...world,
        kettleService: {
          ...current,
          phase: current.phase === 'pouring' ? 'held' : current.phase,
          tiltDeg: 0,
          pourMode: undefined,
        },
      },
      pouring: false,
      impression: 'O Bode está segurando a xícara; aguarde ela voltar à madeira.',
    };
  }
  if (!canUseFreeKettleService(world) || current.phase === 'resting') {
    return { world, pouring: false, impression: 'Segure o bule antes de incliná-lo.' };
  }
  if (!pouring) {
    return {
      world: {
        ...world,
        kettleService: {
          ...current,
          phase: 'held',
          tiltDeg: current.overCup ? 12 : 0,
          pourMode: undefined,
        },
      },
      pouring: false,
      impression: 'Você endireita o bule e interrompe o fio de café.',
    };
  }
  const realCup = world.tableObjects.xicara;
  const actuallyOverCup = isKettleSpoutOverCup(
    { x: current.x, y: current.y },
    { x: realCup.x, y: realCup.y }
  );
  if (!actuallyOverCup) {
    return {
      world: {
        ...world,
        kettleService: {
          ...current,
          phase: 'held',
          overCup: false,
          tiltDeg: 0,
          pourMode: undefined,
        },
      },
      pouring: false,
      impression: 'Aproxime o bico do bule acima da xícara antes de inclinar.',
    };
  }
  if (world.tableObjects.bule.fill <= 0.005) {
    return {
      world: {
        ...world,
        kettleService: { ...current, phase: 'held', overCup: true, tiltDeg: 10, pourMode: undefined },
      },
      pouring: false,
      impression: 'O bule está vazio — não resta café para despejar.',
    };
  }
  if (realCup.fill >= 0.99) {
    return {
      world: {
        ...world,
        kettleService: { ...current, phase: 'held', overCup: true, tiltDeg: 10, pourMode: undefined },
      },
      pouring: false,
      impression: 'A xícara já está cheia até a borda.',
    };
  }

  const nextPourMode: 'serve_brewed' | 'workshop_brew' = options?.workshopBrewMode
    ? 'workshop_brew'
    : 'serve_brewed';

  if (nextPourMode === 'workshop_brew' && world.tableObjects.bule.kettleContent?.kind !== 'water') {
    return {
      world: {
        ...world,
        kettleService: { ...current, phase: 'held', overCup: true, tiltDeg: 10, pourMode: undefined },
      },
      pouring: false,
      impression:
        'O bule contém café pronto, não água quente — reabasteça o bule com água quente antes de iniciar uma nova infusão.',
    };
  }

  if (nextPourMode === 'workshop_brew' && !isWorkshopBrewActive(world) && realCup.fill > 0.001) {
    return {
      world: {
        ...world,
        kettleService: { ...current, phase: 'held', overCup: true, tiltDeg: 10, pourMode: undefined },
      },
      pouring: false,
      impression: 'A xícara já contém líquido — termine ou esvazie-a antes de iniciar uma nova infusão.',
    };
  }

  return {
    world: {
      ...world,
      kettleService: {
        ...current,
        phase: 'pouring',
        overCup: true,
        tiltDeg: 36,
        pourMode: nextPourMode,
      },
    },
    pouring: true,
    impression:
      nextPourMode === 'workshop_brew'
        ? 'A água quente começa a descer do bule para a infusão na xícara.'
        : 'Um fio escuro e morno começa a cair do bule para a xícara.',
  };
}

/**
 * Progressive, strictly volume-conserving kettle-to-cup pour step (§11, §3 & §5):
 * - Blocked while `world.bodeCoffeeService?.active` is true.
 * - Re-verifies real cup (x, y) coordinates on every tick so moving the cup out from under
 *   the spout stops the pour cleanly without phantom filling.
 * - Distinguishes two clear modes:
 *   1. `options?.workshopBrewMode === true`: preparing a new workshop infusion requires
 *      `>= REQUIRED_BREW_DOSE_GRAMS` (8 g) of freshly ground coffee when the cup is empty,
 *      consumes 8 g ONCE, and establishes real drink identity via `applyWorkshopBrewIdentityAndDose`.
 *   2. Default (`!options?.workshopBrewMode`): serving already-brewed coffee from the kettle
 *      does NOT require grinding, while keeping `currentDrink` fill/heat synchronized if present.
 */
export function stepFreeKettlePour(
  world: WorldState,
  dtSec: number,
  options?: { workshopBrewMode?: boolean }
): {
  world: WorldState;
  transferred: number;
  stoppedReason:
    | 'none'
    | 'cup_full'
    | 'kettle_empty'
    | 'kettle_not_water'
    | 'not_pouring'
    | 'insufficient_grounds'
    | 'cup_not_empty';
} {
  const service = world.kettleService;
  if (world.bodeCoffeeService?.active) {
    return {
      world:
        service && service.phase === 'pouring'
          ? {
              ...world,
              kettleService: { ...service, phase: 'held', tiltDeg: 0 },
            }
          : world,
      transferred: 0,
      stoppedReason: 'not_pouring',
    };
  }

  const cup = world.tableObjects.xicara;
  const actuallyOverCup =
    Boolean(service) &&
    isKettleSpoutOverCup({ x: service!.x, y: service!.y }, { x: cup.x, y: cup.y });
  if (!service || service.phase !== 'pouring' || !actuallyOverCup || !canUseFreeKettleService(world)) {
    if (service && service.phase === 'pouring' && !actuallyOverCup) {
      return {
        world: {
          ...world,
          kettleService: { ...service, phase: 'held', overCup: false, tiltDeg: 0 },
        },
        transferred: 0,
        stoppedReason: 'not_pouring',
      };
    }
    return { world, transferred: 0, stoppedReason: 'not_pouring' };
  }

  // Zero or negative dtSec produces zero transfer and zero state mutation (§1).
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return { world, transferred: 0, stoppedReason: 'none' };
  }

  const workshopBrewMode =
    typeof options?.workshopBrewMode === 'boolean'
      ? options.workshopBrewMode
      : service.pourMode === 'workshop_brew';
  const needsNewBrew = !isWorkshopBrewActive(world);
  const cupWasEmpty = cup.fill <= 0.001;

  const bule = world.tableObjects.bule;

  if (workshopBrewMode && bule.fill > 0.001 && bule.kettleContent?.kind !== 'water') {
    const note =
      'O bule contém café pronto, não água quente. Encha o bule com água quente na bancada ou na oficina antes de passar uma nova infusão.';
    return {
      world: {
        ...world,
        lastObservation: note,
        kettleService: { ...service, phase: 'held', tiltDeg: 8, pourMode: undefined },
      },
      transferred: 0,
      stoppedReason: 'kettle_not_water',
    };
  }

  if (workshopBrewMode && needsNewBrew && !cupWasEmpty) {
    const note =
      'A xícara já contém líquido. Termine ou esvazie a xícara antes de iniciar uma nova infusão na oficina.';
    return {
      world: {
        ...world,
        lastObservation: note,
        kettleService: { ...service, phase: 'held', tiltDeg: 8, pourMode: undefined },
      },
      transferred: 0,
      stoppedReason: 'cup_not_empty',
    };
  }

  if (workshopBrewMode && needsNewBrew) {
    const doseCheck = checkWorkshopBrewDose(world);
    if (!doseCheck.ok) {
      return {
        world: {
          ...world,
          lastObservation: doseCheck.note,
          kettleService: { ...service, phase: 'held', tiltDeg: 8, pourMode: undefined },
        },
        transferred: 0,
        stoppedReason: 'insufficient_grounds',
      };
    }
  }
  const clampedDt = Math.min(0.6, dtSec);
  const desiredCupFraction = clampedDt * 0.34;

  const transfer = transferKettleLiquidToCup({
    buleFill: bule.fill,
    buleHeat: bule.heat,
    cupFill: cup.fill,
    cupHeat: cup.heat,
    desiredCupFraction,
  });

  if (transfer.transferredCupFraction <= 0) {
    return {
      world: {
        ...world,
        kettleService: { ...service, phase: 'held', tiltDeg: 8, pourMode: undefined },
      },
      transferred: 0,
      stoppedReason: transfer.stoppedReason === 'none' ? 'not_pouring' : transfer.stoppedReason,
    };
  }

  const stoppedReason = transfer.stoppedReason;
  const reachedFull = stoppedReason === 'cup_full';
  const reachedEmpty = stoppedReason === 'kettle_empty';

  const brewUpdate = workshopBrewMode
    ? applyWorkshopBrewIdentityAndDose(world, {
        cupWasEmpty: needsNewBrew,
        nextCupFill: transfer.nextCupFill,
        nextCupHeat: transfer.nextCupHeat,
      })
    : null;

  const effectiveKettleContent =
    bule.kettleContent ?? (bule.fill > 0.001 ? { kind: 'narrative_bode' as const } : null);

  let syncedDrink = world.currentDrink;
  if (brewUpdate) {
    syncedDrink = brewUpdate.nextDrink;
  } else if (cupWasEmpty) {
    if (effectiveKettleContent?.kind === 'authorial_coffee') {
      syncedDrink = {
        ...effectiveKettleContent.drink,
        initialFill: transfer.nextCupFill,
        initialHeat: transfer.nextCupHeat,
        steamStrength: Number(Math.max(0, Math.min(1, transfer.nextCupHeat)).toFixed(2)),
      };
    } else if (effectiveKettleContent?.kind === 'water') {
      syncedDrink = null;
    } else if (effectiveKettleContent?.kind === 'narrative_bode') {
      const baseBode =
        effectiveKettleContent.drink ??
        createCoffeeDrink({
          grain: 'meia_noite',
          aroma: 'cedro_fumaca',
          method: 'bule_cobre',
          customName: 'Café da Cafeteria',
          prepMode: 'rapido',
          origin: 'narrative_bode',
        });
      syncedDrink = {
        ...baseBode,
        origin: 'narrative_bode',
        initialFill: transfer.nextCupFill,
        initialHeat: transfer.nextCupHeat,
        steamStrength: Number(Math.max(0, Math.min(1, transfer.nextCupHeat)).toFixed(2)),
      };
    } else {
      syncedDrink = null;
    }
  } else if (world.currentDrink) {
    syncedDrink = {
      ...world.currentDrink,
      initialFill: transfer.nextCupFill,
      initialHeat: transfer.nextCupHeat,
      steamStrength: Number(Math.max(0, Math.min(1, transfer.nextCupHeat)).toFixed(2)),
    };
  }

  return {
    world: {
      ...world,
      currentDrink: syncedDrink,
      coffeeWorkshopTable: brewUpdate ? brewUpdate.nextWorkshop : world.coffeeWorkshopTable,
      lastObservation: reachedFull
        ? 'O café escuro alcança a borda da xícara; você endireita o bule com calma.'
        : reachedEmpty
          ? 'As últimas gotas caem do bule de cobre; o reservatório agora está vazio.'
          : world.lastObservation,
      tableObjects: {
        ...world.tableObjects,
        bule: {
          ...bule,
          fill: transfer.nextBuleFill,
          active: transfer.nextBuleFill > 0.02,
          kettleContent: transfer.nextBuleFill <= 0.001 ? null : bule.kettleContent,
        },
        xicara: {
          ...cup,
          fill: transfer.nextCupFill,
          heat: transfer.nextCupHeat,
          active: transfer.nextCupFill > 0.001,
          subtitle: brewUpdate
            ? brewUpdate.cupSubtitle
            : cupWasEmpty && effectiveKettleContent?.kind === 'water'
              ? 'Água quente na porcelana'
              : cup.subtitle,
        },
      },
      kettleService: {
        ...service,
        phase: stoppedReason === 'none' ? 'pouring' : 'held',
        tiltDeg: stoppedReason === 'none' ? 36 : 10,
        pourMode:
          stoppedReason === 'none'
            ? workshopBrewMode
              ? 'workshop_brew'
              : 'serve_brewed'
            : undefined,
      },
    },
    transferred: transfer.transferredCupFraction,
    stoppedReason,
  };
}

export function setDownKettle(world: WorldState): WorldState {
  const bule = world.tableObjects.bule;
  return {
    ...world,
    kettleService: {
      phase: 'resting',
      x: bule.x,
      y: bule.y,
      overCup: false,
      tiltDeg: 0,
      pourMode: undefined,
    },
  };
}

// ============================================================================
// SPONTANEOUS LIVING CAFÉ PRESENCE MOMENTS (§5)
// ============================================================================

export type LivingCafeMomentId =
  | 'beber_juntos'
  | 'olhar_chuva_juntos'
  | 'brincar_sombras'
  | 'aproximar_objetos'
  | 'examinar_desenhos'
  | 'permanecer_chama'
  | 'presenca_gato';

export interface LivingCafeMomentOption {
  id: LivingCafeMomentId;
  label: string;
  subtleCue: string;
}

export interface LivingCafeMomentOutcome {
  id: LivingCafeMomentId;
  impression: string;
  bodePose: BodePose;
  catNote: string | null;
  audioCue: 'ceramic' | 'paper' | 'flame' | 'none';
}

export function isBlackCatPresentInCafe(world: WorldState): boolean {
  const activeId = world.dramaturgia.activeEpisodeId;
  // Item 10: Distinct from the wounded animal behind the low door in Cup 011
  // and absent during the subterranean cellar descent in Cup 016.
  if (activeId === '011') return false;
  if (activeId === '016' && world.encounter016?.descentView === 'cellar_steps') return false;

  const epNum = Number.parseInt(activeId, 10);
  return (
    world.encounter004.saucerDropsPoured ||
    activeId === '004' ||
    world.dramaturgia.completedEpisodes.includes('004') ||
    (Number.isFinite(epNum) && epNum >= 4)
  );
}

/**
 * Returns spontaneous, zero-pressure, unscripted moments available between dialogues
 * based strictly on what physically exists in the café right now (§5).
 */
export function getAvailableLivingCafeMoments(world: WorldState): LivingCafeMomentOption[] {
  const moments: LivingCafeMomentOption[] = [];
  const cup = world.tableObjects.xicara;
  const vela = world.tableObjects.vela;
  const nb = world.personalNotebook;

  if (cup.fill > 0.1) {
    moments.push({
      id: 'beber_juntos',
      label: 'Beber em companhia',
      subtleCue: 'Tomar um gole calmo enquanto o Bode ergue a própria xícara',
    });
  }

  moments.push({
    id: 'olhar_chuva_juntos',
    label: 'Acompanhar a chuva',
    subtleCue: 'Ficar em silêncio diante das gotas nos vidros altos',
  });

  if (vela.active) {
    moments.push({
      id: 'brincar_sombras',
      label: 'Observar as sombras',
      subtleCue: 'Inclinar os objetos sob a vela e ver a madeira responder',
    });
    moments.push({
      id: 'permanecer_chama',
      label: 'Demorar diante da chama',
      subtleCue: 'Permanecer sem tarefa diante da luz baixa da vela',
    });
  }

  moments.push({
    id: 'aproximar_objetos',
    label: 'Aproximar objetos',
    subtleCue: 'Pousar xícara, colher e espelho em conversa silenciosa',
  });

  const hasDrawings =
    world.journalEntries.length > 0 ||
    (nb?.writings ?? []).some((w) => (w.strokes?.length ?? 0) > 0) ||
    (nb?.creativePieces ?? []).length > 0;
  if (hasDrawings) {
    moments.push({
      id: 'examinar_desenhos',
      label: 'Rever traços no caderno',
      subtleCue: 'Folhear um desenho guardado enquanto a sala respira',
    });
  }

  if (isBlackCatPresentInCafe(world)) {
    moments.push({
      id: 'presenca_gato',
      label: 'Acompanhar o gato preto',
      subtleCue: 'Observar o gato rondar a madeira morna sem chamá-lo',
    });
  }

  return moments;
}

/**
 * Evaluates a quiet living café moment with intrinsic atmospheric value (zero score,
 * zero diagnostic commentary, zero mandatory progression) (§5).
 */
export function evaluateLivingCafeMoment(
  world: WorldState,
  momentId: LivingCafeMomentId
): LivingCafeMomentOutcome {
  const catPresent = isBlackCatPresentInCafe(world);
  const cup = world.tableObjects.xicara;
  const vela = world.tableObjects.vela;

  switch (momentId) {
    case 'beber_juntos':
      return {
        id: momentId,
        impression:
          cup.heat >= 0.55
            ? 'Vocês erguem as xícaras quase ao mesmo tempo; o calor desce devagar enquanto a chuva sustenta o silêncio.'
            : 'O café já está morno; o Bode bebe no seu ritmo e devolve a porcelana ao pires sem ruído.',
        bodePose: 'beber',
        catNote: catPresent
          ? 'O gato preto fecha os olhos por um segundo ao ouvir a porcelana tocar o carvalho.'
          : null,
        audioCue: 'ceramic',
      };
    case 'olhar_chuva_juntos':
      return {
        id: momentId,
        impression:
          'O Bode volta o olhar para as janelas altas. Fios lentos de chuva escorrem pelo vidro escuro sem pressa alguma.',
        bodePose: 'olhar_janela',
        catNote: catPresent
          ? 'O gato acompanha uma gota mais larga pela vidraça antes de se encolher junto ao pé da cadeira.'
          : null,
        audioCue: 'none',
      };
    case 'brincar_sombras':
      return {
        id: momentId,
        impression:
          'A chama oscila de leve e as sombras da xícara e da colher se alongam juntas pelo tampo de carvalho.',
        bodePose: 'olhar_xicara',
        catNote: catPresent
          ? 'O gato preto ergue a pata devagar diante da sombra comprida da colher sobre o chão.'
          : null,
        audioCue: 'flame',
      };
    case 'aproximar_objetos':
      return {
        id: momentId,
        impression:
          'Os objetos sobre a madeira parecem conversar por distância: o metal, a porcelana e o vidro guardam o mesmo calor baixo.',
        bodePose: 'inclinacao_cabeca',
        catNote: catPresent
          ? 'O gato fareja a borda da mesa onde a porcelana encostou perto do pano bordô.'
          : null,
        audioCue: 'ceramic',
      };
    case 'examinar_desenhos':
      return {
        id: momentId,
        impression:
          'Você abre uma folha marcada pelos seus traços; o Bode não comenta nem julga — apenas respeita o tempo do papel aberto.',
        bodePose: 'escuta',
        catNote: catPresent
          ? 'O gato inclina as orelhas ao som seco da folha de algodão virando.'
          : null,
        audioCue: 'paper',
      };
    case 'presenca_gato':
      return {
        id: momentId,
        impression:
          'O gato preto atravessa o halo de luz da mesa, roça o flanco na perna da cadeira vazia e se deita em silêncio.',
        bodePose: 'sorriso_discreto',
        catNote: 'O gato repousa sereno, respirando no compasso lento da cafeteria.',
        audioCue: 'none',
      };
    case 'permanecer_chama':
    default:
      return {
        id: 'permanecer_chama',
        impression: vela.active
          ? 'A chama pequena queima firme no ar úmido; por alguns instantes, não existe nenhuma tarefa além de permanecer.'
          : 'A penumbra fria da chuva ocupa a sala inteira; o silêncio não pede nada em troca.',
        bodePose: 'repouso',
        catNote: catPresent
          ? 'Os olhos âmbar do gato refletem a chama pequena sem piscar.'
          : null,
        audioCue: vela.active ? 'flame' : 'none',
      };
  }
}

/**
 * §6: Autonomous in-scene black cat roaming states after the cat has joined the café (Cup 004+).
 * Never interrupts scripted manifestations or walks through tabletop objects.
 */
export type AutonomousCatBehaviorId =
  | 'resting_under_table'
  | 'observing_window'
  | 'sniffing_chair'
  | 'walking_floor';

export interface AutonomousCatBehaviorSpec {
  id: AutonomousCatBehaviorId;
  poseKind: 'curled' | 'walking' | 'sitting';
  leftPx: number;
  topPx: number;
  widthPx: number;
  flipX: boolean;
  ariaLabel: string;
}

export const AUTONOMOUS_CAT_BEHAVIORS: Record<
  AutonomousCatBehaviorId,
  AutonomousCatBehaviorSpec
> = {
  resting_under_table: {
    id: 'resting_under_table',
    poseKind: 'curled',
    leftPx: 1036,
    topPx: 506,
    widthPx: 146,
    flipX: false,
    ariaLabel: 'O gato preto repousa enrolado sobre as tábuas escuras ao lado do balcão',
  },
  observing_window: {
    id: 'observing_window',
    poseKind: 'sitting',
    leftPx: 148,
    topPx: 366,
    widthPx: 136,
    flipX: false,
    ariaLabel: 'O gato preto observa a chuva escorrer apoiado junto à janela alta',
  },
  sniffing_chair: {
    id: 'sniffing_chair',
    poseKind: 'walking',
    leftPx: 1188,
    topPx: 484,
    widthPx: 146,
    flipX: true,
    ariaLabel: 'O gato preto fareja em silêncio junto aos pés da cadeira entalhada',
  },
  walking_floor: {
    id: 'walking_floor',
    poseKind: 'walking',
    leftPx: 416,
    topPx: 498,
    widthPx: 144,
    flipX: false,
    ariaLabel: 'O gato preto caminha devagar sobre a madeira escura do salão',
  },
};

const AUTONOMOUS_CAT_ORDER: readonly AutonomousCatBehaviorId[] = [
  'resting_under_table',
  'observing_window',
  'walking_floor',
  'sniffing_chair',
];

export function selectNextAutonomousCatBehavior(
  world: WorldState,
  currentId: AutonomousCatBehaviorId | null,
  guards: {
    isPaused: boolean;
    isTextRevealing: boolean;
    hasProtectedManifestation: boolean;
    isCoffeeServiceActive: boolean;
    isManipulatingObject: boolean;
  }
): AutonomousCatBehaviorSpec | null {
  if (!isBlackCatPresentInCafe(world)) return null;
  if (
    guards.isPaused ||
    guards.isTextRevealing ||
    guards.hasProtectedManifestation ||
    guards.isCoffeeServiceActive ||
    guards.isManipulatingObject
  ) {
    return null;
  }
  const idx = currentId ? AUTONOMOUS_CAT_ORDER.indexOf(currentId) : -1;
  const nextId =
    idx === -1
      ? AUTONOMOUS_CAT_ORDER[1]
      : AUTONOMOUS_CAT_ORDER[(idx + 1) % AUTONOMOUS_CAT_ORDER.length];
  return AUTONOMOUS_CAT_BEHAVIORS[nextId];
}

// =============================================================================
// PART V — ITEM 16: DEVICE-INDEPENDENT NAPKIN ADHESION & PAPER TENSION CREASES
// =============================================================================

export interface NapkinPoint005 {
  x: number;
  y: number;
}

/**
 * Advances the sugar-adhered region of Cup 005's paper napkin strictly as a function of
 * effective displacement (`stepStageDist`) and elapsed time (`dtMs`), avoiding pointer-event
 * polling rate differences between 60Hz trackpads and 240Hz mice.
 *
 * Uses continuous exponential decay `1 - exp(-(dist / distScale + dt / timeScale))` so
 * moving 80px in 2 events or 32 events yields consistent damp-sugar adhesion creep.
 */
export function advanceNapkinAdhesionAnchor005(
  prevAnchor: NapkinPoint005 | null,
  targetPos: NapkinPoint005,
  stepStageDist: number,
  dtMs: number
): NapkinPoint005 {
  if (!prevAnchor) {
    return {
      x: Number(targetPos.x.toFixed(1)),
      y: Number(targetPos.y.toFixed(1)),
    };
  }
  const safeDist = Math.max(0, Number.isFinite(stepStageDist) ? stepStageDist : 0);
  const safeDt = Math.max(0, Math.min(120, Number.isFinite(dtMs) ? dtMs : 0));
  const decayArg = safeDist / 72 + safeDt / 540;
  const alpha = Math.max(0, Math.min(0.65, 1 - Math.exp(-decayArg)));
  return {
    x: Number((prevAnchor.x + (targetPos.x - prevAnchor.x) * alpha).toFixed(1)),
    y: Number((prevAnchor.y + (targetPos.y - prevAnchor.y) * alpha).toFixed(1)),
  };
}

export interface NapkinTensionCrease005 {
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  x2: number;
  y2: number;
  opacity: number;
  strokeWidth: number;
}

/**
 * Generates directional paper-surface fold & fiber tension creases rendered directly across
 * the 104x78 napkin texture, replacing any external elastic SVG tether line.
 */
export function computeNapkinTensionCreases005(
  pullDx: number,
  pullDy: number,
  tension: number
): NapkinTensionCrease005[] {
  const clampedTension = Math.max(0, Math.min(1, tension));
  const mag = Math.hypot(pullDx, pullDy);
  if (clampedTension < 0.08 || mag < 4) return [];

  const ux = pullDx / mag;
  const uy = pullDy / mag;
  const px = -uy;
  const py = ux;

  const anchorX = 52 - ux * 26;
  const anchorY = 39 - uy * 18;
  const spread = 12 + clampedTension * 10;

  return [-1, 0, 1].map((lane, idx) => {
    const startX = anchorX + px * lane * 4.5;
    const startY = anchorY + py * lane * 3.5;
    const endX = anchorX + ux * (28 + clampedTension * 24) + px * lane * spread;
    const endY = anchorY + uy * (20 + clampedTension * 16) + py * lane * (spread * 0.72);
    const midX = (startX + endX) * 0.5 + px * lane * 2.2;
    const midY = (startY + endY) * 0.5 + py * lane * 1.8;
    return {
      x1: Number(startX.toFixed(1)),
      y1: Number(startY.toFixed(1)),
      cx: Number(midX.toFixed(1)),
      cy: Number(midY.toFixed(1)),
      x2: Number(endX.toFixed(1)),
      y2: Number(endY.toFixed(1)),
      opacity: Number(((idx === 1 ? 0.56 : 0.38) * clampedTension).toFixed(2)),
      strokeWidth: idx === 1 ? 1.35 : 0.95,
    };
  });
}



