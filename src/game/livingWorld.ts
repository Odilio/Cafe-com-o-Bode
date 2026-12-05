import {
  BodePose,
  CameraFraming,
  CoffeeRingMark,
  EpisodeId,
  MusicalMood,
  WorldState,
} from './types';
import { EncounterAudioCue } from './encounterEngine';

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
  | 'escuta_quieta';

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
    return ['repouso_atento', 'olhar_cadeira_009', 'olhar_chuva', 'escuta_quieta'];
  }
  if (episodeId === '010') {
    return ['escutar_porta_010', 'escuta_quieta', 'observar_xicara', 'olhar_chuva'];
  }
  if (episodeId === '004') {
    return ['repouso_atento', 'observar_xicara', 'olhar_chuva', 'beber_cafe'];
  }
  return ['repouso_atento', 'olhar_chuva', 'beber_cafe', 'observar_xicara'];
}

export interface UnifiedBodeActingInput {
  episodeId: EpisodeId;
  stepId: string;
  basePose: BodePose;
  currentActivityId: BodeLivingActivityId | null;
  isTextRevealing: boolean;
  isDwellingInSilence: boolean;
  isFreeLingering: boolean;
  framing: CameraFraming;
  isPouring: boolean;
}

/**
 * Single authoritative contextual acting coordinator for O Bode (§8).
 * Replaces competing idle/living timers so Bode's posture always respects:
 * - active pouring or protected dramatic poses
 * - active dialogue text reveal (never fidgets mid-sentence)
 * - behind-counter knife sharpening in 007 arrival
 * - synchronized tabletop object cues (e.g. Bode's own cup lifting when drinking)
 */
export function selectUnifiedBodeActing(
  input: UnifiedBodeActingInput
): BodeLivingActivitySpec | null {
  if (input.isPouring) return null;
  if (PROTECTED_DRAMATIC_POSES.includes(input.basePose)) return null;
  // Never override Bode while he is actively sharpening the knife behind the counter in 007
  if (input.episodeId === '007' && input.stepId === 'm007_chegada_faca') return null;
  // Hold still while active dialogue lines are still revealing (unless inhabiting silence/lingering)
  if (input.isTextRevealing && !input.isDwellingInSilence && !input.isFreeLingering) {
    return null;
  }

  const sequence = getBodeActivitySequenceForEpisode(input.episodeId);
  if (!input.currentActivityId) {
    return BODE_LIVING_ACTIVITIES[sequence[1] ?? sequence[0]];
  }
  const idx = sequence.indexOf(input.currentActivityId);
  const nextId = idx === -1 ? sequence[0] : sequence[(idx + 1) % sequence.length];
  return BODE_LIVING_ACTIVITIES[nextId];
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
 * Demonstrative optical-study clarity evaluator for Cup 002 (§5–6).
 * Forgiving (no exact pinpoint angle needed), zero scoring, always legible:
 * filtering the white lamp with the burgundy cloth immediately improves contour clarity
 * across any spoon orientation, while post-flicker `settled_true` remains distinct.
 */
export function evaluateLightReflectionStudy002(world: WorldState): {
  glareLevel: number;
  contourClarity: 'obscured_by_glare' | 'filtered_legible' | 'settled_honest';
  spoonAngleNormalized: number;
  spoonReflectShiftPx: number;
} {
  const enc = world.encounter002;
  const angle = ((world.tableObjects.colher.angle % 360) + 360) % 360;
  const shiftPx = Number((Math.sin((angle * Math.PI) / 180) * 12).toFixed(1));
  if (enc.reflectionSmileState === 'settled_true') {
    return {
      glareLevel: 0.42,
      contourClarity: 'settled_honest',
      spoonAngleNormalized: angle,
      spoonReflectShiftPx: shiftPx,
    };
  }
  if (enc.clothOnLamp) {
    return {
      glareLevel: 0.24,
      contourClarity: 'filtered_legible',
      spoonAngleNormalized: angle,
      spoonReflectShiftPx: shiftPx,
    };
  }
  return {
    glareLevel: enc.lampHarshness,
    contourClarity: 'obscured_by_glare',
    spoonAngleNormalized: angle,
    spoonReflectShiftPx: shiftPx,
  };
}

/**
 * Demonstrative perspective-study evaluator for Cup 006 (§5–6).
 * Multi-angle exploration without rigid lock angles; always remains solvable and clear.
 */
export function evaluatePerspectiveStudy006(world: WorldState): {
  contrastObserved: boolean;
  mirrorObserved: boolean;
  releaseReached: boolean;
  cupWarmNow: boolean;
} {
  const enc = world.encounter006;
  const cup = world.tableObjects.xicara;
  return {
    contrastObserved: enc.cupInspected || enc.stepId !== 'm006_chegada',
    mirrorObserved: enc.mirrorInspected || enc.stepId !== 'm006_chegada',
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
