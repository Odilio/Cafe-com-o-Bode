import { NormalizedPaintingRect } from '../utils/coverFrame';
import { mapCupToStageCoords, mapSpoon002ToStageCoords } from './livingWorld';
import { RECURRING_MEDO_JAR_STAGE_LAYOUT } from './progressiveHintsHelpers';
import { WorldState } from './types';
import {
  MorningDepartureBackdropKey,
  MorningDepartureSettingKind,
} from './visitLifecycle';

// ============================================================================
// PART VI — ARCHITECTURAL CONTINUITY OF DEPARTURES (Items 23–25)
// ============================================================================

export type DepartureRouteStageBackdropKey =
  | 'poraoDegraus016'
  | 'porao'
  | 'sala'
  | 'portaBaixaAnimal011'
  | 'ruaChuvosa';

export type DepartureRouteAudioCue =
  | 'footstep_stone'
  | 'footstep_wood'
  | 'door_creak'
  | 'rain_open';

export interface DepartureExitRouteStage {
  id: string;
  backdropKey: DepartureRouteStageBackdropKey;
  durationMs: number;
  caption: string;
  origin: string;
  startScale: number;
  endScale: number;
  audioCue: DepartureRouteAudioCue;
}

export interface DepartureBackdropArchitecture {
  settingKind: MorningDepartureSettingKind;
  backdropKey: MorningDepartureBackdropKey;
  /**
   * True ONLY when the current painting genuinely depicts a usable cafeteria exit door.
   * Never fabricates an invisible exit hitbox over a gothic rain window or cellar stone wall.
   */
  hasVisibleExitDoor: boolean;
  /**
   * Exact normalized painting rectangle [0..1] of the visible exit doorway for `projectCoverRect`.
   * Strictly `null` when `hasVisibleExitDoor` is false.
   */
  normalizedExitDoorRect: NormalizedPaintingRect | null;
  /** Coherent single-decision architectural passage leading out to the rainy street */
  exitRouteStages: DepartureExitRouteStage[];
  /** Quiet label describing the spatial passage triggered by one exit decision */
  exitActionLabel: string;
}

/**
 * Exact normalized rectangle of the open wooden street doorway painted in `porta_baixa_animal_011.webp`.
 * Projected through `projectCoverRect` so its hitbox tracks the rendered painting across all aspect ratios.
 */
export const DOORWAY_011_EXIT_DOOR_RECT: NormalizedPaintingRect = {
  x: 0.65,
  y: 0.02,
  width: 0.2,
  height: 0.75,
};

/**
 * Part VI (Items 23–25): Maps every departure space to its true architectural geometry
 * and coherent return route to the rainy street, without ever placing a fake exit door
 * over gothic windows (`encontroFundo`, `cenarioManha003`) or stone walls (`porao`, `poraoDegraus016`).
 */
export function resolveDepartureBackdropArchitecture(
  settingKind: MorningDepartureSettingKind,
  backdropKey: MorningDepartureBackdropKey
): DepartureBackdropArchitecture {
  if (settingKind === 'doorway_crack' && backdropKey === 'portaBaixaAnimal011') {
    return {
      settingKind,
      backdropKey,
      hasVisibleExitDoor: true,
      normalizedExitDoorRect: { ...DOORWAY_011_EXIT_DOOR_RECT },
      exitActionLabel: 'Sair pela soleira para a chuva',
      exitRouteStages: [
        {
          id: 'doorway_threshold',
          backdropKey: 'portaBaixaAnimal011',
          durationMs: 740,
          caption: 'Você passa devagar pela soleira aberta, sem perturbar a tigela de água.',
          origin: '75% 42%',
          startScale: 1.0,
          endScale: 1.15,
          audioCue: 'door_creak',
        },
        {
          id: 'street_exit',
          backdropKey: 'ruaChuvosa',
          durationMs: 700,
          caption: 'A chuva fina envolve a rua silenciosa do lado de fora.',
          origin: '26% 52%',
          startScale: 1.06,
          endScale: 1.0,
          audioCue: 'rain_open',
        },
      ],
    };
  }

  if (settingKind === 'cellar_surface' || backdropKey === 'poraoDegraus016') {
    return {
      settingKind,
      backdropKey,
      hasVisibleExitDoor: false,
      normalizedExitDoorRect: null,
      exitActionLabel: 'Subir ao salão e sair para a chuva',
      exitRouteStages: [
        {
          id: 'cellar_ascent',
          backdropKey: 'poraoDegraus016',
          durationMs: 760,
          caption: 'Você sobe os degraus de pedra de volta ao andar da cafeteria.',
          origin: '42% 28%',
          startScale: 1.04,
          endScale: 1.13,
          audioCue: 'footstep_stone',
        },
        {
          id: 'cellar_threshold',
          backdropKey: 'porao',
          durationMs: 680,
          caption: 'Passa pelo arco da porta do porão rumo ao salão.',
          origin: '52% 48%',
          startScale: 1.05,
          endScale: 1.0,
          audioCue: 'door_creak',
        },
        {
          id: 'salon_crossing',
          backdropKey: 'sala',
          durationMs: 720,
          caption: 'Atravessa o salão de madeira em direção à porta da rua.',
          origin: '50% 52%',
          startScale: 1.0,
          endScale: 1.08,
          audioCue: 'footstep_wood',
        },
        {
          id: 'street_exit',
          backdropKey: 'ruaChuvosa',
          durationMs: 720,
          caption: 'Sai para a rua úmida diante da esquina sem placa.',
          origin: '26% 52%',
          startScale: 1.06,
          endScale: 1.0,
          audioCue: 'rain_open',
        },
      ],
    };
  }

  if (settingKind === 'cellar_threshold' || backdropKey === 'porao') {
    return {
      settingKind,
      backdropKey,
      hasVisibleExitDoor: false,
      normalizedExitDoorRect: null,
      exitActionLabel: 'Voltar pelo salão e sair',
      exitRouteStages: [
        {
          id: 'salon_crossing',
          backdropKey: 'sala',
          durationMs: 760,
          caption: 'Você deixa o limiar fechado do porão e atravessa o salão.',
          origin: '50% 50%',
          startScale: 1.02,
          endScale: 1.09,
          audioCue: 'footstep_wood',
        },
        {
          id: 'doorway_threshold',
          backdropKey: 'portaBaixaAnimal011',
          durationMs: 720,
          caption: 'Alcança a soleira da cafeteria aberta para a chuva.',
          origin: '75% 42%',
          startScale: 1.0,
          endScale: 1.12,
          audioCue: 'door_creak',
        },
        {
          id: 'street_exit',
          backdropKey: 'ruaChuvosa',
          durationMs: 700,
          caption: 'A porta fecha-se com calma atrás de você sob a chuva.',
          origin: '26% 52%',
          startScale: 1.06,
          endScale: 1.0,
          audioCue: 'rain_open',
        },
      ],
    };
  }

  // `table_room` (`encontroFundo`) & `shelf_counter` (`cenarioManha003`):
  // Left side is gothic rain window, right side is cellar door — NO street exit door in painting.
  return {
    settingKind,
    backdropKey,
    hasVisibleExitDoor: false,
    normalizedExitDoorRect: null,
    exitActionLabel: 'Sair para a rua chuvosa',
    exitRouteStages: [
      {
        id: 'salon_crossing',
        backdropKey: 'sala',
        durationMs: 720,
        caption: 'Você se afasta da mesa e atravessa o salão tranquilo.',
        origin: '50% 52%',
        startScale: 1.0,
        endScale: 1.08,
        audioCue: 'footstep_wood',
      },
      {
        id: 'doorway_threshold',
        backdropKey: 'portaBaixaAnimal011',
        durationMs: 700,
        caption: 'Passa pela soleira de madeira rumo à rua.',
        origin: '75% 42%',
        startScale: 1.0,
        endScale: 1.13,
        audioCue: 'door_creak',
      },
      {
        id: 'street_exit',
        backdropKey: 'ruaChuvosa',
        durationMs: 680,
        caption: 'A chuva recebe você diante da fachada sem placa.',
        origin: '26% 52%',
        startScale: 1.06,
        endScale: 1.0,
        audioCue: 'rain_open',
      },
    ],
  };
}

export interface EvaluatedDepartureExitRoute {
  stage: DepartureExitRouteStage;
  stageIndex: number;
  stageProgress: number;
  totalProgress: number;
  totalMs: number;
  completed: boolean;
  scale: number;
}

export function evaluateDepartureExitRoute(
  stages: readonly DepartureExitRouteStage[],
  elapsedMs: number,
  reducedMotion: boolean
): EvaluatedDepartureExitRoute {
  const safeStages = stages.length > 0 ? stages : resolveDepartureBackdropArchitecture('table_room', 'encontroFundo').exitRouteStages;
  const totalMs = safeStages.reduce((sum, s) => sum + s.durationMs, 0);

  if (reducedMotion || totalMs <= 0 || elapsedMs >= totalMs) {
    const last = safeStages[safeStages.length - 1];
    return {
      stage: last,
      stageIndex: safeStages.length - 1,
      stageProgress: 1,
      totalProgress: 1,
      totalMs,
      completed: true,
      scale: last.endScale,
    };
  }

  const clamped = Math.max(0, elapsedMs);
  let cursor = 0;
  for (let i = 0; i < safeStages.length; i++) {
    const stage = safeStages[i];
    const end = cursor + stage.durationMs;
    if (clamped < end || i === safeStages.length - 1) {
      const stageProgress = stage.durationMs > 0 ? Math.min(1, Math.max(0, (clamped - cursor) / stage.durationMs)) : 1;
      const eased = easeInOutSine(stageProgress);
      return {
        stage,
        stageIndex: i,
        stageProgress,
        totalProgress: Math.min(1, clamped / totalMs),
        totalMs,
        completed: false,
        scale: Number((stage.startScale + (stage.endScale - stage.startScale) * eased).toFixed(4)),
      };
    }
    cursor = end;
  }

  const last = safeStages[safeStages.length - 1];
  return {
    stage: last,
    stageIndex: safeStages.length - 1,
    stageProgress: 1,
    totalProgress: 1,
    totalMs,
    completed: true,
    scale: last.endScale,
  };
}

// ============================================================================
// PART VII — THREE MATERIALIZED BODE DEPARTURES (Items 26–30 & 32)
// ============================================================================

export type MaterializedDepartureEpisodeId = '002' | '003' | '015';

export function isMaterializedDepartureEpisode(
  episodeId: string
): episodeId is MaterializedDepartureEpisodeId {
  return episodeId === '002' || episodeId === '003' || episodeId === '015';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

// --- Cup 002: Bode folds the stained burgundy cloth beside the saucer ---

export type Departure002Phase = 'approach' | 'gather' | 'fold' | 'settled';

export interface Departure002Snapshot {
  /** Real ending spoon position in 1600x900 stage coordinates (never teleported) */
  spoonStagePos: { x: number; y: number };
  /** Real ending spoon rotation in degrees */
  spoonAngleDeg: number;
  /** Real ending cloth coverage [0..1] */
  initialClothCoverage: number;
  /** Initial cloth center on stage derived from real ending coverage */
  clothStartPos: { x: number; y: number };
  /** Final folded cloth resting center beside the saucer on the oak table */
  clothEndPos: { x: number; y: number };
  /** Preserves the dark coffee stain anchored directly to the fabric */
  hasStain: boolean;
}

export interface EvaluatedDeparture002Gesture {
  phase: Departure002Phase;
  totalProgress: number;
  totalMs: number;
  completed: boolean;
  /** Live cloth center coordinates in 1600x900 stage space */
  clothX: number;
  clothY: number;
  /** Live silhouette dimensions transforming from gathered/spread fabric to folded square */
  clothWidthPx: number;
  clothHeightPx: number;
  /** Articulated upper-flap fold angle [0..180] deg (real fold geometry, not crossfade) */
  upperFlapFoldDeg: number;
  /** Secondary horizontal fold ratio [0..1] */
  sideFoldProgress: number;
  /** Stain remains visibly anchored to the cloth fabric throughout folding */
  stainOffsetYPercent: number;
  stainOpacity: number;
  /** Bode's hand trajectory */
  handX: number;
  handY: number;
  handRotateDeg: number;
  handOpacity: number;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'cloth_gather_002' | 'cloth_fold_rest_002'>;
}

export const DEPARTURE_002_TOTAL_MS = 1560;

export function createDeparture002Snapshot(world: WorldState): Departure002Snapshot {
  const spoonStagePos = mapSpoon002ToStageCoords(world.tableObjects.colher);
  const coverage = clamp01(world.encounter002.clothCoverage ?? 0.55);
  // Higher coverage means cloth ended draped higher/closer to the lamp; lower means closer to table edge
  const clothStartPos = {
    x: Number(lerp(470, 560, coverage).toFixed(1)),
    y: Number(lerp(618, 468, coverage).toFixed(1)),
  };
  return {
    spoonStagePos,
    spoonAngleDeg: world.tableObjects.colher.angle ?? 0,
    initialClothCoverage: coverage,
    clothStartPos,
    clothEndPos: { x: 428, y: 654 },
    hasStain: true,
  };
}

export function evaluateDeparture002Timeline(
  snapshot: Departure002Snapshot,
  elapsedMs: number,
  reducedMotion: boolean
): EvaluatedDeparture002Gesture {
  const totalMs = DEPARTURE_002_TOTAL_MS;
  const tMs = reducedMotion ? totalMs : Math.max(0, Math.min(totalMs, elapsedMs));
  const totalProgress = clamp01(tMs / totalMs);

  // Stage boundaries: approach [0..340], gather [340..880], fold [880..1560]
  const pApproach = clamp01(tMs / 340);
  const pGather = clamp01((tMs - 340) / 540);
  const pFold = clamp01((tMs - 880) / 680);

  const eApproach = easeInOutSine(pApproach);
  const eGather = easeInOutSine(pGather);
  const eFold = easeInOutSine(pFold);

  const phase: Departure002Phase =
    tMs >= totalMs
      ? 'settled'
      : tMs >= 880
        ? 'fold'
        : tMs >= 340
          ? 'gather'
          : 'approach';

  const clothX = Number(lerp(snapshot.clothStartPos.x, snapshot.clothEndPos.x, eGather).toFixed(1));
  const clothY = Number(lerp(snapshot.clothStartPos.y, snapshot.clothEndPos.y, eGather).toFixed(1));

  // Real geometric transformation: open/gathered cloth (~214x156) -> gathered (~178x122) -> neatly folded (~138x88)
  const gatheredW = lerp(214, 178, eGather);
  const gatheredH = lerp(156, 122, eGather);
  const clothWidthPx = Number(lerp(gatheredW, 138, eFold).toFixed(1));
  const clothHeightPx = Number(lerp(gatheredH, 88, eFold).toFixed(1));

  const upperFlapFoldDeg = Number((eFold * 168).toFixed(1));
  const sideFoldProgress = Number(eFold.toFixed(3));
  // Stain stays physically anchored on the fabric surface as the cloth folds inward
  const stainOffsetYPercent = Number(lerp(42, 54, eFold).toFixed(1));
  const stainOpacity = snapshot.hasStain ? Number(lerp(0.62, 0.56, eFold).toFixed(3)) : 0;

  // Hand approaches from upper-center (Bode's side), grips cloth during gather, smooths fold, then retreats softly
  const handEntryX = 640;
  const handEntryY = 420;
  const handX =
    phase === 'approach'
      ? lerp(handEntryX, snapshot.clothStartPos.x + 28, eApproach)
      : phase === 'gather'
        ? lerp(snapshot.clothStartPos.x + 28, snapshot.clothEndPos.x + 22, eGather)
        : lerp(snapshot.clothEndPos.x + 22, snapshot.clothEndPos.x + 68, eFold);
  const handY =
    phase === 'approach'
      ? lerp(handEntryY, snapshot.clothStartPos.y - 10, eApproach)
      : phase === 'gather'
        ? lerp(snapshot.clothStartPos.y - 10, snapshot.clothEndPos.y - 6, eGather)
        : lerp(snapshot.clothEndPos.y - 6, snapshot.clothEndPos.y - 52, eFold);
  const handRotateDeg =
    phase === 'approach'
      ? lerp(-18, -8, eApproach)
      : phase === 'gather'
        ? lerp(-8, 6, eGather)
        : lerp(6, -12, eFold);
  const handOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach'
        ? Number(lerp(0, 0.92, eApproach).toFixed(3))
        : phase === 'fold'
          ? Number(lerp(0.92, 0, Math.max(0, (pFold - 0.65) / 0.35)).toFixed(3))
          : 0.92;

  const reachedCueIds: Array<'cloth_gather_002' | 'cloth_fold_rest_002'> = [];
  if (tMs >= 360) reachedCueIds.push('cloth_gather_002');
  if (tMs >= 1380) reachedCueIds.push('cloth_fold_rest_002');

  return {
    phase,
    totalProgress,
    totalMs,
    completed: tMs >= totalMs,
    clothX,
    clothY,
    clothWidthPx,
    clothHeightPx,
    upperFlapFoldDeg,
    sideFoldProgress,
    stainOffsetYPercent,
    stainOpacity,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handRotateDeg: Number(handRotateDeg.toFixed(1)),
    handOpacity,
    reachedCueIds,
  };
}

// --- Cup 003: Bode corks (only if open!) and places the single Medo jar on the shelf ---

export type Departure003Phase =
  | 'approach'
  | 'cork_close'
  | 'lift_to_shelf'
  | 'settle_on_shelf'
  | 'settled';

export interface Departure003Snapshot {
  /** True ONLY when the jar ended uncorked and still requires closing */
  needsCorking: boolean;
  /** True when the jar was already corked legitimately (skips redundant cork closing) */
  alreadyCorked: boolean;
  /** Label text preserved verbatim ("Medo") */
  labelText: string;
  /** Starting table/counter coordinates of the single jar */
  jarStartPos: { x: number; y: number };
  /** Exact canonical shelf destination from RECURRING_MEDO_JAR_STAGE_LAYOUT */
  jarShelfPos: { x: number; y: number };
  /** Exact canonical shelf jar dimensions */
  jarShelfWidthPx: number;
  jarShelfHeightPx: number;
}

export interface EvaluatedDeparture003Gesture {
  phase: Departure003Phase;
  totalProgress: number;
  totalMs: number;
  completed: boolean;
  /** Strictly ONE single jar rendered at all times */
  renderedJarCount: 1;
  /** Live jar center coordinates in 1600x900 stage space */
  jarX: number;
  jarY: number;
  /** Smooth scale shrink from tabletop foreground to background shelf perspective */
  jarScale: number;
  /** Cork vertical offset above jar neck in px (0 = seated flush in neck) */
  corkOffsetYPx: number;
  /** True once cork is seated flush in the neck */
  corkSeated: boolean;
  /** True if cork_close phase was legitimately skipped because jar was already closed */
  corkClosingSkipped: boolean;
  /** Bode's hand coordinates carrying the single jar */
  handX: number;
  handY: number;
  handOpacity: number;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'cork_seat_003' | 'glass_on_wood_003'>;
}

export function createDeparture003Snapshot(world: WorldState): Departure003Snapshot {
  const enc = world.encounter003;
  const openedMedo = enc.openedJars.includes('medo_escuro');
  // In Cup 003, Bode reseals the jar when writing the label (`labelWrittenByBode`).
  // If uncorked and not yet resealed, departure must visibly seat the cork once before shelving.
  const alreadyCorked = Boolean(enc.labelWrittenByBode) || !openedMedo;
  const needsCorking = !alreadyCorked;

  return {
    needsCorking,
    alreadyCorked,
    labelText: enc.labelWrittenByBode || world.dramaturgia.medoLabeled ? 'Medo' : '',
    jarStartPos: { x: 748, y: 632 },
    jarShelfPos: {
      x: RECURRING_MEDO_JAR_STAGE_LAYOUT.leftPx + RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx / 2,
      y: RECURRING_MEDO_JAR_STAGE_LAYOUT.topPx + RECURRING_MEDO_JAR_STAGE_LAYOUT.heightPx / 2,
    },
    jarShelfWidthPx: RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx,
    jarShelfHeightPx: RECURRING_MEDO_JAR_STAGE_LAYOUT.heightPx,
  };
}

export function evaluateDeparture003Timeline(
  snapshot: Departure003Snapshot,
  elapsedMs: number,
  reducedMotion: boolean
): EvaluatedDeparture003Gesture {
  const approachMs = 320;
  const corkMs = snapshot.needsCorking ? 460 : 0;
  const liftMs = 700;
  const settleMs = 260;
  const totalMs = approachMs + corkMs + liftMs + settleMs;

  const tMs = reducedMotion ? totalMs : Math.max(0, Math.min(totalMs, elapsedMs));
  const totalProgress = clamp01(tMs / totalMs);

  const corkStart = approachMs;
  const liftStart = corkStart + corkMs;
  const settleStart = liftStart + liftMs;

  const pApproach = clamp01(tMs / approachMs);
  const pCork = corkMs > 0 ? clamp01((tMs - corkStart) / corkMs) : 1;
  const pLift = clamp01((tMs - liftStart) / liftMs);
  const pSettle = clamp01((tMs - settleStart) / settleMs);

  const eApproach = easeInOutSine(pApproach);
  const eCork = easeInOutSine(pCork);
  const eLift = easeInOutSine(pLift);
  const eSettle = easeInOutSine(pSettle);

  let phase: Departure003Phase;
  if (tMs >= totalMs) {
    phase = 'settled';
  } else if (tMs >= settleStart) {
    phase = 'settle_on_shelf';
  } else if (tMs >= liftStart) {
    phase = 'lift_to_shelf';
  } else if (snapshot.needsCorking && tMs >= corkStart) {
    phase = 'cork_close';
  } else {
    phase = 'approach';
  }

  // Curved natural hand carry arc from table to canonical shelf position
  const arcLiftPx = Math.sin(eLift * Math.PI) * 46;
  const jarX = Number(lerp(snapshot.jarStartPos.x, snapshot.jarShelfPos.x, eLift).toFixed(1));
  const jarY = Number((lerp(snapshot.jarStartPos.y, snapshot.jarShelfPos.y, eLift) - arcLiftPx).toFixed(1));
  const jarScale = Number(lerp(1.75, 1.0, eLift).toFixed(3));

  const corkOffsetYPx = snapshot.needsCorking
    ? Number(lerp(-30, 0, eCork).toFixed(1))
    : 0;
  const corkSeated = !snapshot.needsCorking || pCork >= 0.96;

  // Hand approaches jar, guides cork if needed, carries jar to shelf, then releases softly
  const handStartX = 870;
  const handStartY = 500;
  const handX =
    phase === 'approach'
      ? lerp(handStartX, snapshot.jarStartPos.x + 18, eApproach)
      : phase === 'cork_close'
        ? snapshot.jarStartPos.x + 6
        : phase === 'lift_to_shelf'
          ? jarX + 12
          : lerp(snapshot.jarShelfPos.x + 12, snapshot.jarShelfPos.x + 56, eSettle);
  const handY =
    phase === 'approach'
      ? lerp(handStartY, snapshot.jarStartPos.y - 12, eApproach)
      : phase === 'cork_close'
        ? snapshot.jarStartPos.y - 36 + corkOffsetYPx * 0.5
        : phase === 'lift_to_shelf'
          ? jarY + 6
          : lerp(snapshot.jarShelfPos.y + 6, snapshot.jarShelfPos.y + 38, eSettle);
  const handOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach'
        ? Number(lerp(0, 0.9, eApproach).toFixed(3))
        : phase === 'settle_on_shelf'
          ? Number(lerp(0.9, 0, eSettle).toFixed(3))
          : 0.9;

  const reachedCueIds: Array<'cork_seat_003' | 'glass_on_wood_003'> = [];
  if (snapshot.needsCorking && tMs >= corkStart + corkMs * 0.85) {
    reachedCueIds.push('cork_seat_003');
  }
  // Glass-on-wood foley coincides strictly with shelf contact (start of settle_on_shelf)
  if (tMs >= settleStart) {
    reachedCueIds.push('glass_on_wood_003');
  }

  return {
    phase,
    totalProgress,
    totalMs,
    completed: tMs >= totalMs,
    renderedJarCount: 1,
    jarX,
    jarY,
    jarScale,
    corkOffsetYPx,
    corkSeated,
    corkClosingSkipped: !snapshot.needsCorking,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handOpacity,
    reachedCueIds,
  };
}

// --- Cup 015: Bode collects the knife by its handle; cut cord & free cup stay untouched ---

export type Departure015Phase = 'approach_handle' | 'grasp_and_lift' | 'carry_away' | 'settled';

export interface Departure015Snapshot {
  /** Real post-cut porcelain cup coordinates in 1600x900 stage space (preserved untouched!) */
  cupStagePos: { x: number; y: number };
  /** Cut cord stays visibly cut and resting — NEVER restored! */
  cordRemainsCut: true;
  /** Real post-cut knife resting position in 1600x900 stage space */
  knifeStartPos: { x: number; y: number };
  /** Handle offset from knife center so Bode's hand grasps strictly the handle, never the blade */
  handleOffsetPx: { x: number; y: number };
  /** Off-table resting destination where Bode sets the knife away */
  knifeEndPos: { x: number; y: number };
}

export interface EvaluatedDeparture015Gesture {
  phase: Departure015Phase;
  totalProgress: number;
  totalMs: number;
  completed: boolean;
  /** Live knife center coordinates in 1600x900 stage space */
  knifeX: number;
  knifeY: number;
  knifeRotateDeg: number;
  knifeOpacity: number;
  /** Bode's hand tracking strictly the knife handle */
  handX: number;
  handY: number;
  handOpacity: number;
  /** Free cup and cut cord never move or restore */
  cupPreservedAt: { x: number; y: number };
  cordRemainsCut: true;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'knife_pickup_015' | 'knife_stored_015'>;
}

export const DEPARTURE_015_TOTAL_MS = 1480;

export function createDeparture015Snapshot(world: WorldState): Departure015Snapshot {
  const enc = world.encounter015;
  // Convert percentage stage coords (0..100) to 1600x900 stage pixels; fallback to canonical cup mapping
  const cupStagePos =
    typeof enc.cupX === 'number' && typeof enc.cupY === 'number'
      ? {
          x: Number(((Math.max(18, Math.min(82, enc.cupX)) / 100) * 1600).toFixed(1)),
          y: Number(((Math.max(44, Math.min(82, enc.cupY)) / 100) * 900).toFixed(1)),
        }
      : mapCupToStageCoords(world.tableObjects.xicara.x, world.tableObjects.xicara.y);

  const rawKnife = enc.knifePos ?? { x: 64, y: 74 };
  const knifeStartPos = {
    x: Number(((Math.max(24, Math.min(82, rawKnife.x)) / 100) * 1600).toFixed(1)),
    y: Number(((Math.max(48, Math.min(82, rawKnife.y)) / 100) * 900).toFixed(1)),
  };

  return {
    cupStagePos,
    cordRemainsCut: true,
    knifeStartPos,
    handleOffsetPx: { x: -44, y: 26 },
    knifeEndPos: { x: 1086, y: 458 },
  };
}

export function evaluateDeparture015Timeline(
  snapshot: Departure015Snapshot,
  elapsedMs: number,
  reducedMotion: boolean
): EvaluatedDeparture015Gesture {
  const totalMs = DEPARTURE_015_TOTAL_MS;
  const tMs = reducedMotion ? totalMs : Math.max(0, Math.min(totalMs, elapsedMs));
  const totalProgress = clamp01(tMs / totalMs);

  // approach_handle [0..360], grasp_and_lift [360..920], carry_away [920..1480]
  const pApproach = clamp01(tMs / 360);
  const pLift = clamp01((tMs - 360) / 560);
  const pCarry = clamp01((tMs - 920) / 560);

  const eApproach = easeInOutSine(pApproach);
  const eLift = easeInOutSine(pLift);
  const eCarry = easeInOutSine(pCarry);

  const phase: Departure015Phase =
    tMs >= totalMs
      ? 'settled'
      : tMs >= 920
        ? 'carry_away'
        : tMs >= 360
          ? 'grasp_and_lift'
          : 'approach_handle';

  const liftedX = snapshot.knifeStartPos.x + 18;
  const liftedY = snapshot.knifeStartPos.y - 44;

  const knifeX =
    phase === 'approach_handle'
      ? snapshot.knifeStartPos.x
      : phase === 'grasp_and_lift'
        ? lerp(snapshot.knifeStartPos.x, liftedX, eLift)
        : lerp(liftedX, snapshot.knifeEndPos.x, eCarry);
  const knifeY =
    phase === 'approach_handle'
      ? snapshot.knifeStartPos.y
      : phase === 'grasp_and_lift'
        ? lerp(snapshot.knifeStartPos.y, liftedY, eLift)
        : lerp(liftedY, snapshot.knifeEndPos.y, eCarry);
  const knifeRotateDeg =
    phase === 'approach_handle'
      ? -8
      : phase === 'grasp_and_lift'
        ? lerp(-8, -19, eLift)
        : lerp(-19, -28, eCarry);
  const knifeOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'carry_away'
        ? Number(lerp(0.95, 0, Math.max(0, (pCarry - 0.55) / 0.45)).toFixed(3))
        : 0.95;

  const targetHandleX = snapshot.knifeStartPos.x + snapshot.handleOffsetPx.x;
  const targetHandleY = snapshot.knifeStartPos.y + snapshot.handleOffsetPx.y;
  const handStartX = Math.min(1320, targetHandleX + 110);
  const handStartY = Math.max(360, targetHandleY - 125);

  const handX =
    phase === 'approach_handle'
      ? lerp(handStartX, targetHandleX, eApproach)
      : knifeX + snapshot.handleOffsetPx.x;
  const handY =
    phase === 'approach_handle'
      ? lerp(handStartY, targetHandleY, eApproach)
      : knifeY + snapshot.handleOffsetPx.y;
  const handOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach_handle'
        ? Number(lerp(0, 0.92, eApproach).toFixed(3))
        : knifeOpacity;

  const reachedCueIds: Array<'knife_pickup_015' | 'knife_stored_015'> = [];
  if (tMs >= 420) reachedCueIds.push('knife_pickup_015');
  if (tMs >= 1340) reachedCueIds.push('knife_stored_015');

  return {
    phase,
    totalProgress,
    totalMs,
    completed: tMs >= totalMs,
    knifeX: Number(knifeX.toFixed(1)),
    knifeY: Number(knifeY.toFixed(1)),
    knifeRotateDeg: Number(knifeRotateDeg.toFixed(1)),
    knifeOpacity,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handOpacity,
    cupPreservedAt: { ...snapshot.cupStagePos },
    cordRemainsCut: true,
    reachedCueIds,
  };
}

/**
 * Pure idempotency collector for departure foley/state cues (Part VIII — Item 32).
 * Guarantees that pausing mid-gesture and resuming NEVER replays or duplicates an already-triggered cue.
 */
export function collectNewlyTriggeredDepartureCues<T extends string>(
  alreadyFired: Set<T>,
  reachedCues: readonly T[]
): T[] {
  const newlyFired: T[] = [];
  for (const cue of reachedCues) {
    if (!alreadyFired.has(cue)) {
      alreadyFired.add(cue);
      newlyFired.push(cue);
    }
  }
  return newlyFired;
}
