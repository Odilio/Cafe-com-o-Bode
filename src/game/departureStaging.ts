import { NormalizedPaintingRect } from '../utils/coverFrame';
import { mapCupToStageCoords, mapSpoon002ToStageCoords } from './livingWorld';
import {
  BODE_ACTING_ANATOMY_SPEC,
  BodeActingHandPose,
  computeBodeArticulatedElbow,
  computeCup002ClothGraspPoint,
  computeCup002ClothVisualState,
  CUP002_CLOTH_CONDITION_SIZES,
  Cup002ClothVisualState,
} from './materialArtSpec';
import {
  evaluateCup006UnifiedMaterialState,
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolveCup006StagePosFromState,
  resolveMirror006AxesFromState,
} from './progressiveHintsHelpers';
import { EpisodeId, WorldState } from './types';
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

/**
 * Shared single source of truth for Cup 002 cloth center coordinates in 1600x900 stage space.
 * Mirrors MorningEncounterView's interactive cloth box (`left = 765 - c*21`, `top = 612 - c*568`, `154x94`):
 * - 0%: (842, 659) resting on the oak table
 * - 50%: (831.5, 375) midway up toward the overhead lamp
 * - 100%: (821, 91) draped fully over the harsh white lamp
 */
export function computeCup002ClothStageCenter(coverage: number): { x: number; y: number } {
  const c = clamp01(coverage);
  return {
    x: Number((765 - c * 21 + 77).toFixed(1)),
    y: Number((612 - c * 568 + 47).toFixed(1)),
  };
}

/** Canonical painted sleeve-origin anchors inside SEATED_BODE_STAGE_RECT (1120x840) */
export const BODE_SEATED_RIGHT_SHOULDER = BODE_ACTING_ANATOMY_SPEC.seated.rightShoulderStage;
export const BODE_SEATED_LEFT_SHOULDER = BODE_ACTING_ANATOMY_SPEC.seated.leftShoulderStage;

/**
 * Canonical painted shoulder-origin anchors inside standing `bode_nigredo_repouso.webp` (820x1080)
 * rendered at `left: 900, bottom: 214, width: 410, height: 560` (`object-contain object-bottom`):
 * - `BODE_STANDING_RIGHT_SHOULDER` (viewer-left, x:1068, y:408) reaches toward table & shelf in Cup 003
 * - `BODE_STANDING_LEFT_SHOULDER` (viewer-right, x:1184, y:416)
 */
export const BODE_STANDING_RIGHT_SHOULDER = BODE_ACTING_ANATOMY_SPEC.standing.rightShoulderStage;
export const BODE_STANDING_LEFT_SHOULDER = BODE_ACTING_ANATOMY_SPEC.standing.leftShoulderStage;

export type Departure002HeightRegime = 'resting' | 'partial_suspended' | 'elevated_lamp';

export interface Departure002Snapshot {
  /** Real ending spoon position in 1600x900 stage coordinates (never teleported) */
  spoonStagePos: { x: number; y: number };
  /** Real ending spoon rotation in degrees */
  spoonAngleDeg: number;
  /** Real ending cloth coverage [0..1] */
  initialClothCoverage: number;
  /** Explicit cloth elevation regime driving Bode's seated vs standing posture (V43 Item 6) */
  heightRegime: Departure002HeightRegime;
  /** Posture adopted by Bode so his reach legitimately matches the cloth's elevation */
  bodePosture: 'seated' | 'standing';
  /** True when the cloth ended draped high over/near the overhead lamp */
  startedHighOnLamp: boolean;
  /** Exact morning visual state at farewell entry (guarantees 100% size/position continuity) */
  initialClothVisual: Cup002ClothVisualState;
  /** Initial cloth center on stage derived verbatim from MorningEncounterView's real cloth box */
  clothStartPos: { x: number; y: number };
  /** Final folded cloth resting center on the oak table continuous with its morning zone */
  clothEndPos: { x: number; y: number };
  /** Preserves whether the overhead lamp had already flickered at morning conclusion */
  lampFlickered: boolean;
  /** Preserves whether the overhead lamp was on at morning conclusion */
  overheadLampOn: boolean;
  /** Preserves the dark coffee stain anchored directly to the fabric */
  hasStain: boolean;
}

export interface EvaluatedDeparture002Gesture {
  phase: Departure002Phase;
  totalProgress: number;
  totalMs: number;
  completed: boolean;
  /** Active cloth elevation regime and dynamic Bode posture (V44 Items 22–23) */
  heightRegime: Departure002HeightRegime;
  bodePosture: 'seated' | 'standing';
  /** Smooth posture crossfade weights summing to 1.000 (standing -> seated when lowering from lamp) */
  standingPostureWeight: number;
  seatedPostureWeight: number;
  /** 0 = fully standing beside lamp, 1 = fully seated at oak tabletop */
  postureTransitionProgress: number;
  /** Exact 2-segment anatomical arm stretch ratio (`dist / (upper + forearm)`) matching BodeArticulatedReachArm */
  armStretchRatio: number;
  /** Live cloth coverage [0..1] driving progressive ceiling lamp lighting & glare (V43 Item 7) */
  effectiveClothCoverage: number;
  /** Live cloth center coordinates in 1600x900 stage space */
  clothX: number;
  clothY: number;
  /** Live silhouette dimensions preserving natural painted proportions (zero arbitrary stretching) */
  clothWidthPx: number;
  clothHeightPx: number;
  /** Exact visible opaque grasp point on the current cloth painting (V43 Item 5) */
  visibleGraspPoint: { x: number; y: number };
  /** True once Bode's fingers have contacted the visible cloth hem (BEFORE any cloth descent!) */
  handContactEstablished: boolean;
  /** Exact Euclidean distance (px) between hand contact point and visible cloth hem (0px during gather & active fold!) */
  handToVisibleClothGapPx: number;
  /** Articulated upper-flap fold angle [0..180] deg */
  upperFlapFoldDeg: number;
  /** Secondary horizontal fold ratio [0..1] */
  sideFoldProgress: number;
  /** Crossfade ratio [0..1] for elevated/lamp cloth plates descending onto tabletop */
  useSuspendedLampPlateRatio: number;
  /** Complementary pictorial plate weights across all 4 coordinated burgundy linen conditions */
  drapedLampWeight: number;
  suspendedWeight: number;
  restingWeight: number;
  foldedWeight: number;
  /** Progressive occlusion [0..1] as the cloth folds neatly into pano_002_dobrado.webp */
  foldOcclusionProgress: number;
  /** Stain remains visibly anchored to the cloth fabric throughout folding */
  stainOffsetYPercent: number;
  stainOpacity: number;
  /** Bode's hand trajectory meeting the cloth's real visible opaque hem within natural anatomical reach */
  handX: number;
  handY: number;
  handRotateDeg: number;
  handOpacity: number;
  handPose: BodeActingHandPose;
  /** Bode's shoulder anchor matching active posture (seated vs standing) and torso lean */
  shoulderAnchor: { x: number; y: number };
  bodeLeanX: number;
  bodeLeanY: number;
  bodeLeanRotateDeg: number;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'cloth_gather_002' | 'cloth_fold_rest_002'>;
}

export const DEPARTURE_002_TOTAL_MS = 1560;

/**
 * V44 Item 24: Single unified material authority for Cup 002's coffee stain across
 * Morning 002, Departure 002, and Mesa Viva. Never fabricates a stain from coverage alone.
 */
export function resolveCup002ClothStained(world: WorldState): boolean {
  return Boolean(world.dramaturgia.sceneRuntime.clothStained);
}

export function createDeparture002Snapshot(world: WorldState): Departure002Snapshot {
  const spoonStagePos = mapSpoon002ToStageCoords(world.tableObjects.colher);
  const coverage = clamp01(
    world.encounter002.clothCoverage ?? (world.encounter002.clothOnLamp ? 1 : 0)
  );
  const heightRegime: Departure002HeightRegime =
    coverage >= 0.55
      ? 'elevated_lamp'
      : coverage >= 0.2
        ? 'partial_suspended'
        : 'resting';
  const bodePosture: 'seated' | 'standing' =
    heightRegime === 'elevated_lamp' ? 'standing' : 'seated';
  const initialClothVisual = computeCup002ClothVisualState(coverage, false);
  const clothStartPos = { x: initialClothVisual.centerX, y: initialClothVisual.centerY };
  const hasStain = resolveCup002ClothStained(world);
  return {
    spoonStagePos,
    spoonAngleDeg: world.tableObjects.colher.angle ?? 0,
    initialClothCoverage: coverage,
    heightRegime,
    bodePosture,
    startedHighOnLamp: coverage >= 0.45,
    initialClothVisual,
    clothStartPos,
    // Rests continuously on the right-center oak tabletop beside Bode's hand rather than jumping far left
    clothEndPos: { x: 742, y: 654 },
    lampFlickered: Boolean(world.encounter002.lampFlickered),
    overheadLampOn: (world.encounter002.lampHarshness ?? 1) > 0.05,
    hasStain,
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

  // Stage boundaries: approach [0..340] (cloth stays 100% motionless until contact!),
  // gather [340..880] (hand locked 0px onto visible hem while descending), fold [880..1560]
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

  // V43 Item 5: Cloth NEVER moves during `approach` (`eGather === 0`). Movement starts strictly
  // AFTER Bode's hand has established 0px contact with the visible opaque cloth hem!
  const clothX = Number(lerp(snapshot.clothStartPos.x, snapshot.clothEndPos.x, eGather).toFixed(1));
  const clothY = Number(lerp(snapshot.clothStartPos.y, snapshot.clothEndPos.y, eGather).toFixed(1));

  // Part III (Items 11 & 13): Frame 0 matches Morning 002's exact painted dimensions verbatim,
  // then glides through resting -> neatly folded `pano_002_dobrado.webp` preserving natural proportions!
  const initVis = snapshot.initialClothVisual;
  const restingSize = CUP002_CLOTH_CONDITION_SIZES.resting;
  const foldedSize = CUP002_CLOTH_CONDITION_SIZES.folded;

  // V43 Item 7: Live effectiveClothCoverage remains locked at initialClothCoverage until contact,
  // then decreases monotonically as Bode physically lowers the cloth from the lamp!
  const effectiveClothCoverage = Number(
    clamp01(snapshot.initialClothCoverage * (1 - eGather)).toFixed(3)
  );
  const liveDescentVisual = computeCup002ClothVisualState(effectiveClothCoverage, false);

  const foldedWeight = Number(eFold.toFixed(3));
  const openScale = 1 - foldedWeight;
  const drapedLampWeight = Number((liveDescentVisual.drapedLampWeight * openScale).toFixed(3));
  const suspendedWeight = Number((liveDescentVisual.suspendedWeight * openScale).toFixed(3));
  const restingWeight = Number(
    Math.max(0, 1 - foldedWeight - drapedLampWeight - suspendedWeight).toFixed(3)
  );

  const gatheredW = lerp(initVis.widthPx, restingSize.widthPx, eGather);
  const gatheredH = lerp(initVis.heightPx, restingSize.heightPx, eGather);
  const clothWidthPx = Number(lerp(gatheredW, foldedSize.widthPx, eFold).toFixed(1));
  const clothHeightPx = Number(lerp(gatheredH, foldedSize.heightPx, eFold).toFixed(1));

  const upperFlapFoldDeg = Number((eFold * 168).toFixed(1));
  const sideFoldProgress = Number(eFold.toFixed(3));
  const useSuspendedLampPlateRatio = snapshot.startedHighOnLamp
    ? Number(clamp01(1 - eGather * 1.18).toFixed(3))
    : 0;
  const foldOcclusionProgress = Number(clamp01((upperFlapFoldDeg - 72) / 96).toFixed(3));

  // Stain stays physically anchored on the lower fabric surface as the upper linen flap folds down over it
  const stainOffsetYPercent = Number(lerp(56, 62, eFold).toFixed(1));
  const stainOpacity = snapshot.hasStain
    ? Number(lerp(0.64, 0.44, eFold).toFixed(3))
    : 0;

  // V44 Items 22–23: Coherent 4-stage departure posture & anatomical reach:
  // 1. Retirada (approach + early gather): standing beside lamp if cloth started high (`elevated_lamp`).
  // 2. Aproximação da mesa & Mudança de postura (mid-to-late gather): Bode smoothly transitions from
  //    standing -> seated as the cloth descends to tabletop height, moving the shoulder socket from
  //    `standing.lampReachShoulderStage` to `BODE_SEATED_LEFT_SHOULDER` so arm stretch NEVER exceeds ~1.0.
  // 3. Dobra (fold, pFold < 0.66): Bode is fully seated with hand locked at 0.0px on `liveGrasp`.
  // 4. Liberação explícita (fold, pFold >= 0.66 -> settled): `handContactEstablished = false`,
  //    `handPose = 'rest'`, smooth withdrawal to seated rest cuff.
  const startedStanding = snapshot.bodePosture === 'standing';
  const postureTransitionProgress = startedStanding
    ? reducedMotion || phase === 'fold' || phase === 'settled'
      ? 1
      : phase === 'gather'
        ? easeInOutSine(clamp01((pGather - 0.18) / 0.78))
        : 0
    : 1;
  const seatedPostureWeight = Number(postureTransitionProgress.toFixed(3));
  const standingPostureWeight = Number((1 - seatedPostureWeight).toFixed(3));
  const bodePosture: 'seated' | 'standing' =
    postureTransitionProgress >= 0.5 ? 'seated' : 'standing';

  const standingShoulder = BODE_ACTING_ANATOMY_SPEC.standing.lampReachShoulderStage;
  const seatedShoulder = BODE_SEATED_LEFT_SHOULDER;
  const shoulderAnchor = {
    x: Number(lerp(standingShoulder.x, seatedShoulder.x, postureTransitionProgress).toFixed(1)),
    y: Number(lerp(standingShoulder.y, seatedShoulder.y, postureTransitionProgress).toFixed(1)),
  };

  // Compute the exact visible opaque grasp point on the cloth at start & at current frame
  const startGrasp = computeCup002ClothGraspPoint({
    centerX: snapshot.clothStartPos.x,
    centerY: snapshot.clothStartPos.y,
    widthPx: initVis.widthPx,
    heightPx: initVis.heightPx,
    restingWeight: initVis.restingWeight,
    suspendedWeight: initVis.suspendedWeight,
    drapedLampWeight: initVis.drapedLampWeight,
  });

  const liveGrasp = computeCup002ClothGraspPoint({
    centerX: clothX,
    centerY: clothY,
    widthPx: clothWidthPx,
    heightPx: clothHeightPx,
    restingWeight,
    suspendedWeight,
    drapedLampWeight,
    foldedWeight,
  });

  const approachRestCuffX = startedStanding ? standingShoulder.x - 28 : seatedShoulder.x - 16;
  const approachRestCuffY = startedStanding ? standingShoulder.y + 92 : seatedShoulder.y + 72;
  const seatedRestCuffX = seatedShoulder.x - 16;
  const seatedRestCuffY = seatedShoulder.y + 72;

  const FOLD_RELEASE_START = 0.66;
  const isActivelyFolding = phase === 'fold' && pFold < FOLD_RELEASE_START;
  const releaseProgress =
    phase === 'settled'
      ? 1
      : phase === 'fold' && pFold >= FOLD_RELEASE_START
        ? easeInOutSine(clamp01((pFold - FOLD_RELEASE_START) / (1 - FOLD_RELEASE_START)))
        : 0;

  const handX =
    phase === 'approach'
      ? lerp(approachRestCuffX, startGrasp.x, eApproach)
      : phase === 'gather' || isActivelyFolding
        ? liveGrasp.x
        : lerp(liveGrasp.x, seatedRestCuffX - 10, releaseProgress);
  const handY =
    phase === 'approach'
      ? lerp(approachRestCuffY, startGrasp.y, eApproach)
      : phase === 'gather' || isActivelyFolding
        ? liveGrasp.y
        : lerp(liveGrasp.y, seatedRestCuffY + 10, releaseProgress);

  const handContactEstablished = !reducedMotion && (phase === 'gather' || isActivelyFolding);
  const handToVisibleClothGapPx = Number(
    Math.hypot(handX - liveGrasp.x, handY - liveGrasp.y).toFixed(1)
  );

  const handRotateDeg =
    phase === 'approach'
      ? lerp(
          -14,
          startedStanding ? -36 : snapshot.heightRegime === 'partial_suspended' ? -24 : -8,
          eApproach
        )
      : phase === 'gather'
        ? lerp(
            startedStanding ? -36 : snapshot.heightRegime === 'partial_suspended' ? -24 : -8,
            8,
            eGather
          )
        : isActivelyFolding
          ? lerp(8, 2, pFold / FOLD_RELEASE_START)
          : lerp(2, -10, releaseProgress);
  const handOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach'
        ? Number(lerp(0, 0.96, eApproach).toFixed(3))
        : phase === 'fold' && pFold >= FOLD_RELEASE_START
          ? Number(lerp(0.96, 0, releaseProgress).toFixed(3))
          : 0.96;
  const handPose: BodeActingHandPose =
    phase === 'approach' ? 'approach' : handContactEstablished ? 'grasp' : 'rest';

  // Proportional torso lean smoothly blending standing reach into seated tabletop posture
  const leanActivity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach'
        ? eApproach
        : phase === 'gather'
          ? 1
          : isActivelyFolding
            ? 1 - (pFold / FOLD_RELEASE_START) * 0.28
            : (1 - releaseProgress) * 0.72;
  const highReachBoost =
    snapshot.heightRegime !== 'resting' ? clamp01(1 - eGather * 1.15) : 0;

  const standingLeanX = -18 * highReachBoost - 8 * (1 - highReachBoost);
  const seatedLeanX =
    snapshot.heightRegime === 'partial_suspended'
      ? -12 * highReachBoost + 4 * (1 - highReachBoost)
      : 6;
  const standingLeanY = -14 * highReachBoost + 10 * (1 - highReachBoost);
  const seatedLeanY =
    snapshot.heightRegime === 'partial_suspended'
      ? -22 * highReachBoost + 8 * (1 - highReachBoost)
      : 8;
  const standingLeanRot = -2.2 * highReachBoost + 1.0 * (1 - highReachBoost);
  const seatedLeanRot =
    snapshot.heightRegime === 'partial_suspended'
      ? -1.6 * highReachBoost + 1.1 * (1 - highReachBoost)
      : 1.2;

  const bodeLeanX = Number(
    (leanActivity * lerp(standingLeanX, seatedLeanX, postureTransitionProgress)).toFixed(1)
  );
  const bodeLeanY = Number(
    (leanActivity * lerp(standingLeanY, seatedLeanY, postureTransitionProgress)).toFixed(1)
  );
  const bodeLeanRotateDeg = Number(
    (leanActivity * lerp(standingLeanRot, seatedLeanRot, postureTransitionProgress)).toFixed(2)
  );

  // Exact anatomical arm stretch ratio matching BodeArticulatedReachArm (`136 + 126` sleeve + hand pullback)
  const effShoulderX = shoulderAnchor.x + bodeLeanX;
  const effShoulderY = shoulderAnchor.y + bodeLeanY;
  const armDx = handX - effShoulderX;
  const armDy = handY - effShoulderY;
  const armDist = Math.max(44, Math.hypot(armDx, armDy));
  const handLengthPx = handPose === 'grasp' ? 72 : 76;
  const wristPullback = handLengthPx * 0.62;
  const wristX = handX - (armDx / armDist) * wristPullback;
  const wristY = handY - (armDy / armDist) * wristPullback;
  const armStretchRatio = computeBodeArticulatedElbow({
    shoulder: { x: effShoulderX, y: effShoulderY },
    wrist: { x: wristX, y: wristY },
    upperArmPx: 136,
    forearmPx: 126,
  }).stretchRatio;

  const reachedCueIds: Array<'cloth_gather_002' | 'cloth_fold_rest_002'> = [];
  if (tMs >= 360) reachedCueIds.push('cloth_gather_002');
  if (tMs >= 1380) reachedCueIds.push('cloth_fold_rest_002');

  return {
    phase,
    totalProgress,
    totalMs,
    completed: tMs >= totalMs,
    heightRegime: snapshot.heightRegime,
    bodePosture,
    standingPostureWeight,
    seatedPostureWeight,
    postureTransitionProgress: Number(postureTransitionProgress.toFixed(3)),
    armStretchRatio,
    effectiveClothCoverage,
    clothX,
    clothY,
    clothWidthPx,
    clothHeightPx,
    visibleGraspPoint: { x: liveGrasp.x, y: liveGrasp.y },
    handContactEstablished,
    handToVisibleClothGapPx,
    upperFlapFoldDeg,
    sideFoldProgress,
    useSuspendedLampPlateRatio,
    drapedLampWeight,
    suspendedWeight,
    restingWeight,
    foldedWeight,
    foldOcclusionProgress,
    stainOffsetYPercent,
    stainOpacity,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handRotateDeg: Number(handRotateDeg.toFixed(1)),
    handOpacity,
    handPose,
    shoulderAnchor,
    bodeLeanX,
    bodeLeanY,
    bodeLeanRotateDeg,
    reachedCueIds,
  };
}

// --- Cup 006: Preserves player's last Cup 006 porcelain orientation, position, crack & vinyl silence (V43 Item 20) ---

export interface Departure006Snapshot {
  /** Stage coordinates (1600×900) derived continuously from the player's last Morning 006 cup position */
  cupStagePos: { x: number; y: number };
  cupAngleDeg: number;
  cupYawDeg: number;
  directRender: ReturnType<typeof evaluateCup006UnifiedMaterialState>['directRender'];
  hairlineCrackHeard: boolean;
  vinylSilencePreserved: boolean;
  mirrorYawDeg: number;
  mirrorPitchDeg: number;
}

export function createDeparture006Snapshot(world: WorldState): Departure006Snapshot {
  const enc = world.encounter006;
  const unified = evaluateCup006UnifiedMaterialState(enc);
  const rawPos1920 = resolveCup006StagePosFromState(enc);
  // Map Morning 006 1920×1080 logical tabletop coordinates continuously into Farewell's 1600×900 stage
  const stageX = Number(Math.max(710, Math.min(1015, (rawPos1920.x / 1920) * 1600)).toFixed(1));
  const stageY = Number(Math.max(552, Math.min(622, (rawPos1920.y / 1080) * 900 + 78)).toFixed(1));
  const axes = resolveMirror006AxesFromState(enc);

  return {
    cupStagePos: { x: stageX, y: stageY },
    cupAngleDeg: enc.cupAngle ?? 0,
    cupYawDeg: enc.cupYawDeg ?? 28,
    directRender: unified.directRender,
    hairlineCrackHeard: Boolean(enc.hairlineCrackHeard),
    vinylSilencePreserved: Boolean(!enc.vinylScratchActive || enc.hairlineCrackHeard),
    mirrorYawDeg: axes.yawDeg,
    mirrorPitchDeg: axes.pitchDeg,
  };
}

// --- Cup 003: Bode respects 3 real morning states (open on table / closed on table / already on shelf) ---

export type Departure003Phase =
  | 'approach'
  | 'cork_close'
  | 'lift_to_shelf'
  | 'settle_on_shelf'
  | 'settled';

export interface Departure003Snapshot {
  /** True ONLY when the jar ended uncorked on the table and still requires closing */
  needsCorking: boolean;
  /** True when the jar was already corked legitimately (skips redundant cork closing) */
  alreadyCorked: boolean;
  /** True when the jar was ALREADY placed on the shelf during Morning 003 (skips table-to-shelf replay!) */
  alreadyOnShelf: boolean;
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
  /** True when the jar was already on the shelf before farewell began (no pickup/shelving replay) */
  skippedAlreadyOnShelf: boolean;
  /** Bode's hand coordinates carrying the single jar */
  handX: number;
  handY: number;
  handOpacity: number;
  handPose: BodeActingHandPose;
  /** Standing Bode's real shoulder anchor (`BODE_STANDING_RIGHT_SHOULDER`) and subtle torso lean */
  shoulderAnchor: { x: number; y: number };
  bodeLeanX: number;
  bodeLeanY: number;
  bodeLeanRotateDeg: number;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'cork_seat_003' | 'glass_on_wood_003'>;
}

export function createDeparture003Snapshot(world: WorldState): Departure003Snapshot {
  const enc = world.encounter003;
  const alreadyOnShelf = Boolean(enc.jarPlacedOnShelf);
  const openedMedo = enc.openedJars.includes('medo_escuro');
  // In Cup 003, Bode reseals the jar when writing the label (`labelWrittenByBode`) or shelving it.
  // If uncorked on the table and not yet resealed, departure visibly seats the cork once before shelving.
  const alreadyCorked = alreadyOnShelf || Boolean(enc.labelWrittenByBode) || !openedMedo;
  const needsCorking = !alreadyCorked;

  return {
    needsCorking,
    alreadyCorked,
    alreadyOnShelf,
    labelText: enc.labelWrittenByBode || world.dramaturgia.medoLabeled ? 'Medo' : '',
    // Canonical tabletop jar center in Morning 003 (`left: 819, top: 538` area)
    jarStartPos: { x: 819, y: 586 },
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
  // Part IV (Item 18): Cup 003 departure renders Bode STANDING (`bode_nigredo_repouso.webp`, 820x1080)
  // at `left: 900, bottom: 214, width: 410, height: 560`. Anchor strictly to his true standing shoulder!
  const shoulderAnchor = { ...BODE_STANDING_RIGHT_SHOULDER };

  // State 3 (Item 3): Jar was ALREADY placed on the shelf during Morning 003 — preserve quietly in place.
  if (snapshot.alreadyOnShelf) {
    return {
      phase: 'settled',
      totalProgress: 1,
      totalMs: 0,
      completed: true,
      renderedJarCount: 1,
      jarX: Number(snapshot.jarShelfPos.x.toFixed(1)),
      jarY: Number(snapshot.jarShelfPos.y.toFixed(1)),
      jarScale: 1,
      corkOffsetYPx: 0,
      corkSeated: true,
      corkClosingSkipped: true,
      skippedAlreadyOnShelf: true,
      handX: Number(snapshot.jarShelfPos.x.toFixed(1)),
      handY: Number(snapshot.jarShelfPos.y.toFixed(1)),
      handOpacity: 0,
      handPose: 'rest',
      shoulderAnchor,
      bodeLeanX: 0,
      bodeLeanY: 0,
      bodeLeanRotateDeg: 0,
      reachedCueIds: [],
    };
  }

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

  // Hand rises naturally from standing Bode's real viewer-left shoulder/sleeve toward the table jar,
  // corks it if needed, carries it smoothly up-left onto the shelf, and withdraws calmly.
  const handStartX = shoulderAnchor.x - 24;
  const handStartY = shoulderAnchor.y + 116;
  const handX =
    phase === 'approach'
      ? lerp(handStartX, snapshot.jarStartPos.x + 14, eApproach)
      : phase === 'cork_close'
        ? snapshot.jarStartPos.x + 4
        : phase === 'lift_to_shelf'
          ? jarX + 10
          : lerp(snapshot.jarShelfPos.x + 10, handStartX + 12, eSettle);
  const handY =
    phase === 'approach'
      ? lerp(handStartY, snapshot.jarStartPos.y - 10, eApproach)
      : phase === 'cork_close'
        ? snapshot.jarStartPos.y - 34 + corkOffsetYPx * 0.5
        : phase === 'lift_to_shelf'
          ? jarY + 4
          : lerp(snapshot.jarShelfPos.y + 4, handStartY - 8, eSettle);
  const handOpacity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach'
        ? Number(lerp(0, 0.94, eApproach).toFixed(3))
        : phase === 'settle_on_shelf'
          ? Number(lerp(0.94, 0, eSettle).toFixed(3))
          : 0.94;
  const handPose: BodeActingHandPose =
    phase === 'approach'
      ? 'approach'
      : phase === 'cork_close' || phase === 'lift_to_shelf'
        ? 'grasp'
        : 'rest';

  const leanTowardShelf =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'lift_to_shelf'
        ? eLift
        : phase === 'settle_on_shelf'
          ? 1 - eSettle
          : 0.28 * eApproach;
  // Standing Bode leans gently viewer-left toward the shelf as his arm carries the jar
  const bodeLeanX = Number((-leanTowardShelf * 18).toFixed(1));
  const bodeLeanY = Number((-leanTowardShelf * 6).toFixed(1));
  const bodeLeanRotateDeg = Number((-leanTowardShelf * 1.8).toFixed(2));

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
    skippedAlreadyOnShelf: false,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handOpacity,
    handPose,
    shoulderAnchor,
    bodeLeanX,
    bodeLeanY,
    bodeLeanRotateDeg,
    reachedCueIds,
  };
}

// --- Cup 015: Bode collects the knife by its handle ONLY if not already put away during morning ---

export type Departure015Phase = 'approach_handle' | 'grasp_and_lift' | 'carry_away' | 'settled';

export interface Departure015Snapshot {
  /** Real post-cut porcelain cup coordinates in 1600x900 stage space (preserved untouched!) */
  cupStagePos: { x: number; y: number };
  /** Cut cord stays visibly cut and resting — NEVER restored! */
  cordRemainsCut: true;
  /** True when Bode already stored the knife during Morning 015 (`bodePutKnifeAway === true`) */
  knifeAlreadyStored: boolean;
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
  /** True when knife was already put away in morning — knife never reappears on table */
  knifeSkippedAlreadyStored: boolean;
  /** Live knife center coordinates in 1600x900 stage space */
  knifeX: number;
  knifeY: number;
  knifeRotateDeg: number;
  knifeOpacity: number;
  /** Bode's hand tracking strictly the knife handle */
  handX: number;
  handY: number;
  handOpacity: number;
  handPose: BodeActingHandPose;
  /** Bode's shoulder anchor and subtle torso lean accompanying the knife pickup */
  shoulderAnchor: { x: number; y: number };
  bodeLeanX: number;
  bodeLeanY: number;
  bodeLeanRotateDeg: number;
  /** Free cup and cut cord never move or restore */
  cupPreservedAt: { x: number; y: number };
  cordRemainsCut: true;
  /** Idempotent one-shot foley trigger ids reached up to current elapsedMs */
  reachedCueIds: ReadonlyArray<'knife_pickup_015' | 'knife_stored_015'>;
}

export const DEPARTURE_015_TOTAL_MS = 1480;

export function createDeparture015Snapshot(world: WorldState): Departure015Snapshot {
  const enc = world.encounter015;
  // Convert percentage stage coords (0..100) into the 1600x900 VisitIntervalView oak tabletop band
  // (tabletop begins around y=608px; resting cups sit at y=644..748px so props never float over the back shelf).
  const cupNormY =
    typeof enc.cupY === 'number'
      ? Math.max(0, Math.min(1, (Math.max(44, Math.min(82, enc.cupY)) - 44) / 38))
      : null;
  const cupStagePos =
    typeof enc.cupX === 'number' && cupNormY !== null
      ? {
          x: Number(((Math.max(18, Math.min(82, enc.cupX)) / 100) * 1600).toFixed(1)),
          y: Number((644 + cupNormY * 104).toFixed(1)),
        }
      : mapCupToStageCoords(world.tableObjects.xicara.x, world.tableObjects.xicara.y);

  const rawKnife = enc.knifePos ?? { x: 64, y: 74 };
  const knifeNormY = Math.max(0, Math.min(1, (Math.max(48, Math.min(82, rawKnife.y)) - 48) / 34));
  const knifeStartPos = {
    x: Number(((Math.max(24, Math.min(82, rawKnife.x)) / 100) * 1600).toFixed(1)),
    y: Number((652 + knifeNormY * 96).toFixed(1)),
  };

  return {
    cupStagePos,
    cordRemainsCut: true,
    knifeAlreadyStored: Boolean(enc.bodePutKnifeAway),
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
  const shoulderAnchor = { ...BODE_SEATED_LEFT_SHOULDER };

  // Item 4: Respect `world.encounter015.bodePutKnifeAway` — NEVER reappear a knife already put away!
  if (snapshot.knifeAlreadyStored) {
    return {
      phase: 'settled',
      totalProgress: 1,
      totalMs: 0,
      completed: true,
      knifeSkippedAlreadyStored: true,
      knifeX: snapshot.knifeEndPos.x,
      knifeY: snapshot.knifeEndPos.y,
      knifeRotateDeg: -28,
      knifeOpacity: 0,
      handX: snapshot.knifeEndPos.x + snapshot.handleOffsetPx.x,
      handY: snapshot.knifeEndPos.y + snapshot.handleOffsetPx.y,
      handOpacity: 0,
      handPose: 'rest',
      shoulderAnchor,
      bodeLeanX: 0,
      bodeLeanY: 0,
      bodeLeanRotateDeg: 0,
      cupPreservedAt: { ...snapshot.cupStagePos },
      cordRemainsCut: true,
      reachedCueIds: [],
    };
  }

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
  const handStartX = shoulderAnchor.x - 10;
  const handStartY = shoulderAnchor.y + 72;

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
        ? Number(lerp(0, 0.94, eApproach).toFixed(3))
        : knifeOpacity;
  const handPose: BodeActingHandPose =
    phase === 'approach_handle'
      ? 'approach'
      : phase === 'grasp_and_lift' || phase === 'carry_away'
        ? 'grasp'
        : 'rest';

  const leanActivity =
    reducedMotion || phase === 'settled'
      ? 0
      : phase === 'approach_handle'
        ? eApproach
        : phase === 'grasp_and_lift'
          ? 1
          : 1 - eCarry;
  const bodeLeanX = Number((leanActivity * 10).toFixed(1));
  const bodeLeanY = Number((leanActivity * 8).toFixed(1));
  const bodeLeanRotateDeg = Number((leanActivity * 1.5).toFixed(2));

  const reachedCueIds: Array<'knife_pickup_015' | 'knife_stored_015'> = [];
  if (tMs >= 420) reachedCueIds.push('knife_pickup_015');
  if (tMs >= 1340) reachedCueIds.push('knife_stored_015');

  return {
    phase,
    totalProgress,
    totalMs,
    completed: tMs >= totalMs,
    knifeSkippedAlreadyStored: false,
    knifeX: Number(knifeX.toFixed(1)),
    knifeY: Number(knifeY.toFixed(1)),
    knifeRotateDeg: Number(knifeRotateDeg.toFixed(1)),
    knifeOpacity,
    handX: Number(handX.toFixed(1)),
    handY: Number(handY.toFixed(1)),
    handOpacity,
    handPose,
    shoulderAnchor,
    bodeLeanX,
    bodeLeanY,
    bodeLeanRotateDeg,
    cupPreservedAt: { ...snapshot.cupStagePos },
    cordRemainsCut: true,
    reachedCueIds,
  };
}

/**
 * Subtle camera framing accompaniment during materialized departures (Part I — Item 5).
 * Gently follows high-draped cloth descent (Cup 002) or shelf placement (Cup 003) without snapping.
 */
export function evaluateDepartureCameraFraming(params: {
  episodeId: EpisodeId;
  eval002: EvaluatedDeparture002Gesture;
  eval003: EvaluatedDeparture003Gesture;
  eval015: EvaluatedDeparture015Gesture;
  reducedMotion: boolean;
}): { scale: number; translateX: number; translateY: number; transform: string } {
  const { episodeId, eval002, eval003, reducedMotion } = params;
  if (reducedMotion) {
    return { scale: 1, translateX: 0, translateY: 0, transform: 'scale(1.000) translate3d(0px, 0px, 0)' };
  }

  if (episodeId === '002' && eval002.clothY < 420 && !eval002.completed) {
    const highRatio = clamp01((420 - eval002.clothY) / 330);
    const scale = Number((1 + highRatio * 0.024).toFixed(3));
    const ty = Math.round(highRatio * 18);
    return {
      scale,
      translateX: 0,
      translateY: ty,
      transform: `scale(${scale.toFixed(3)}) translate3d(0px, ${ty}px, 0)`,
    };
  }

  if (episodeId === '003' && !eval003.skippedAlreadyOnShelf && !eval003.completed) {
    const shelfAccompany =
      eval003.phase === 'lift_to_shelf'
        ? clamp01(eval003.totalProgress)
        : eval003.phase === 'settle_on_shelf'
          ? 0.5
          : 0.15;
    const scale = Number((1 + shelfAccompany * 0.022).toFixed(3));
    const tx = Math.round(-shelfAccompany * 14);
    const ty = Math.round(shelfAccompany * 10);
    return {
      scale,
      translateX: tx,
      translateY: ty,
      transform: `scale(${scale.toFixed(3)}) translate3d(${tx}px, ${ty}px, 0)`,
    };
  }

  return { scale: 1, translateX: 0, translateY: 0, transform: 'scale(1.000) translate3d(0px, 0px, 0)' };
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
