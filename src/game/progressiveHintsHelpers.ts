import {
  Encounter006State,
  Encounter010VoiceEventId,
  EpisodeId,
  PerspectiveId,
  VisitPhase,
  WorldState,
} from './types';

/**
 * Stage transform ratios matching `mapCupToStageCoords` (1000x750 logical -> 1600x900 stage):
 * dx_stage = 0.51 * dx_logical, dy_stage = 0.152 * dy_logical.
 * Effective porcelain saucer clearances prevent visual overlap of both cups (166x136 & 152x124 plates).
 */
export const CUP004_STAGE_SCALE_X = 0.51;
export const CUP004_STAGE_SCALE_Y = 0.152;
export const CUP004_MIN_STAGE_RX = 104;
export const CUP004_MIN_STAGE_RY = 40;
/** Horizontal equivalent logical separation (~204 logical units = 104 stage px saucer clearance) */
export const CUP004_MIN_SEPARATION_DIST = Math.ceil(CUP004_MIN_STAGE_RX / CUP004_STAGE_SCALE_X);
/** Clear visual correspondence threshold (~0.72+ clarity, never ambiguous while comfortably outside saucer overlap >= 1.0) */
export const CUP004_COMPARISON_MAX_STAGE_RATIO = 1.38;

export function computeCup004StageSeparationRatio(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dxStage = (a.x - b.x) * CUP004_STAGE_SCALE_X;
  const dyStage = (a.y - b.y) * CUP004_STAGE_SCALE_Y;
  return Math.hypot(dxStage / CUP004_MIN_STAGE_RX, dyStage / CUP004_MIN_STAGE_RY);
}

/**
 * Resolves a non-overlapping tabletop position for either cup in Cup 004 against the other cup,
 * strictly preserving the stage-space saucer ellipse clearance even when near table boundaries.
 */
export function resolveNonOverlappingCupPosition004(
  desired: { x: number; y: number },
  anchor: { x: number; y: number },
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number }
): { x: number; y: number } {
  const clamped = {
    x: Math.max(bounds.xMin, Math.min(bounds.xMax, Math.round(desired.x))),
    y: Math.max(bounds.yMin, Math.min(bounds.yMax, Math.round(desired.y))),
  };
  if (computeCup004StageSeparationRatio(clamped, anchor) >= 1) {
    return clamped;
  }

  const dxStage = (clamped.x - anchor.x) * CUP004_STAGE_SCALE_X;
  const dyStage = (clamped.y - anchor.y) * CUP004_STAGE_SCALE_Y;
  const baseAngle =
    Math.hypot(dxStage, dyStage) > 0.001
      ? Math.atan2(dyStage / CUP004_MIN_STAGE_RY, dxStage / CUP004_MIN_STAGE_RX)
      : 0;

  // Search perimeter points on the non-overlap ellipse (preferring closest angle to user intent)
  // so table clamping NEVER collapses the two saucers back into overlap.
  const margin = 1.02;
  let bestCandidate: { x: number; y: number } | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let step = 0; step < 72; step += 1) {
    const offset = step === 0 ? 0 : (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 36);
    const theta = baseAngle + offset;
    const candX = Math.round(anchor.x + (Math.cos(theta) * CUP004_MIN_STAGE_RX * margin) / CUP004_STAGE_SCALE_X);
    const candY = Math.round(anchor.y + (Math.sin(theta) * CUP004_MIN_STAGE_RY * margin) / CUP004_STAGE_SCALE_Y);
    if (
      candX < bounds.xMin ||
      candX > bounds.xMax ||
      candY < bounds.yMin ||
      candY > bounds.yMax
    ) {
      continue;
    }
    if (computeCup004StageSeparationRatio({ x: candX, y: candY }, anchor) < 1) {
      continue;
    }
    const distToDesired = Math.hypot(candX - clamped.x, candY - clamped.y);
    if (distToDesired < bestScore) {
      bestScore = distToDesired;
      bestCandidate = { x: candX, y: candY };
    }
  }

  if (bestCandidate) {
    return bestCandidate;
  }

  // Absolute fallback: push to whichever horizontal side of anchor has more room inside bounds
  const roomRight = bounds.xMax - anchor.x;
  const roomLeft = anchor.x - bounds.xMin;
  const fallbackX =
    roomRight >= roomLeft
      ? Math.min(bounds.xMax, Math.round(anchor.x + CUP004_MIN_SEPARATION_DIST + 4))
      : Math.max(bounds.xMin, Math.round(anchor.x - CUP004_MIN_SEPARATION_DIST - 4));
  return { x: fallbackX, y: clamped.y };
}

export const CUP004_MAX_DEPTH_DIFF_STAGE_PX = 18;
export const CUP004_DEPTH_CLARITY_RANGE_PX = 42;
export const CUP004_MIN_STILLNESS_FOR_CONFIRM = 0.75;
export const CUP004_MIN_OBSERVABLE_LIQUID_FILL = 0.14;

export interface Cup004CorrespondenceEvaluation {
  canRevealFamiliarTrace: boolean;
  distanceBetweenCups: number;
  stageSeparationRatio: number;
  /** Vertical depth difference between the two cups in stage pixels: D = |dyStage| */
  depthDiffStagePx: number;
  /** Depth clarity factor: clamp01(1 - D / 42) */
  depthClarity: number;
  /** Proximity clarity factor: clamp01((2.25 - stageSeparationRatio) / 1.20) */
  proximityClarity: number;
  /** Effective coffee surface stillness (0..1; 0 when player cup lacks observable liquid) */
  surfaceStillness: number;
  /** True when player's cup holds enough dark coffee to sustain a real surface reflection */
  hasObservableLiquid: boolean;
  /** Composite perceptual clarity: depthClarity * proximityClarity * surfaceStillness */
  comparisonClarity: number;
  /** True when depth difference satisfies D <= 18 stage px */
  inDepthRange: boolean;
  /** True when separation ratio is within [1.0, 1.38] and depth difference satisfies D <= 18 */
  inComparisonRange: boolean;
  /** True when all spatial, narrative, stillness, and liquid requirements allow confirming comparison */
  canConfirmComparison: boolean;
  /** 0..1 live continuous visual clarity of the shared reflection correspondence */
  correspondenceStrength: number;
}

function clampUnit004(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Evaluates Cup 004's live spatial correspondence in stage space.
 * Combines horizontal/elliptical separation (`stageSeparationRatio`), tabletop depth alignment
 * (`D = |dyStage|`), liquid stillness (`surfaceStillness`), and real liquid availability.
 * Strictly separates narrative discovery memory (`enc.cupsCompared`) from live visual clarity,
 * and NEVER anticipates the familiar trace during disdain (phase 1) or envy (phase 2).
 */
export function evaluateCup004Correspondence(
  world: WorldState,
  options?: { surfaceStillness?: number }
): Cup004CorrespondenceEvaluation {
  const enc = world.encounter004;
  const playerCup = world.tableObjects.xicara;
  const secondCup = enc.secondCupPos ?? { x: 645, y: 455 };
  const distanceBetweenCups = Math.hypot(secondCup.x - playerCup.x, secondCup.y - playerCup.y);
  const stageSeparationRatio = Number(
    computeCup004StageSeparationRatio(secondCup, playerCup).toFixed(3)
  );
  const depthDiffStagePx = Number(
    Math.abs((secondCup.y - playerCup.y) * CUP004_STAGE_SCALE_Y).toFixed(2)
  );

  // Never anticipate the familiar trace during disdain (phase 1) or envy (phase 2)
  const canRevealFamiliarTrace =
    enc.reflectionPhase >= 3 ||
    enc.stepId === 'm004_reflexo_traco' ||
    enc.stepId === 'm004_comparacao' ||
    enc.stepId === 'm004_silencio_livre';

  const hasObservableLiquid = (playerCup.fill ?? 0) >= CUP004_MIN_OBSERVABLE_LIQUID_FILL;
  const rawStillness = clampUnit004(options?.surfaceStillness ?? 1);
  const surfaceStillness = hasObservableLiquid ? Number(rawStillness.toFixed(3)) : 0;

  // Part V (Items 38 & 40): Plateau clarity = 1.0 throughout the comfortable confirmation band
  // (depthDiffStagePx <= 18px and stageSeparationRatio <= 1.38) with gradual smooth falloff outside,
  // ensuring visual legibility never contradicts confirmation readiness.
  const depthExcessPx = Math.max(0, depthDiffStagePx - CUP004_MAX_DEPTH_DIFF_STAGE_PX);
  const depthClarity = Number(
    clampUnit004(1 - depthExcessPx / CUP004_DEPTH_CLARITY_RANGE_PX).toFixed(3)
  );
  const proximityExcess = Math.max(0, stageSeparationRatio - CUP004_COMPARISON_MAX_STAGE_RATIO);
  const proximityClarity = Number(clampUnit004(1 - proximityExcess / 0.68).toFixed(3));
  const comparisonClarity = Number(
    (depthClarity * proximityClarity * surfaceStillness).toFixed(3)
  );

  const inDepthRange = depthDiffStagePx <= CUP004_MAX_DEPTH_DIFF_STAGE_PX;
  const inProximityRange =
    stageSeparationRatio >= 0.99 && stageSeparationRatio <= CUP004_COMPARISON_MAX_STAGE_RATIO;
  const inComparisonRange = inProximityRange && inDepthRange;
  const canConfirmComparison =
    canRevealFamiliarTrace &&
    inComparisonRange &&
    hasObservableLiquid &&
    surfaceStillness >= CUP004_MIN_STILLNESS_FOR_CONFIRM;

  return {
    canRevealFamiliarTrace,
    distanceBetweenCups,
    stageSeparationRatio,
    depthDiffStagePx,
    depthClarity,
    proximityClarity,
    surfaceStillness,
    hasObservableLiquid,
    comparisonClarity,
    inDepthRange,
    inComparisonRange,
    canConfirmComparison,
    correspondenceStrength: canRevealFamiliarTrace ? Number(comparisonClarity.toFixed(2)) : 0,
  };
}

/**
 * Single authoritative Cup 004 comparison confirmation evaluator shared identically by
 * `moveSecondCupIn004`, `moveTabletopCupFreely`, and ripple-settle confirmation.
 * Works symmetrically regardless of which cup moves or which side (left/right) it occupies.
 */
export function applyCup004ComparisonRecognition(
  world: WorldState,
  options?: { surfaceStillness?: number; allowStepAdvance?: boolean }
): {
  evaluation: Cup004CorrespondenceEvaluation;
  confirmedNow: boolean;
  shouldAdvance: boolean;
  encounter004: WorldState['encounter004'];
  dramaturgia: WorldState['dramaturgia'];
  observation: string | null;
} {
  const evaluation = evaluateCup004Correspondence(world, {
    surfaceStillness: options?.surfaceStillness,
  });
  const enc = world.encounter004;
  const confirmedNow = evaluation.canConfirmComparison && !enc.cupsCompared;
  const shouldAdvance =
    Boolean(options?.allowStepAdvance) && confirmedNow && enc.stepId === 'm004_reflexo_traco';

  if (!confirmedNow) {
    return {
      evaluation,
      confirmedNow: false,
      shouldAdvance: false,
      encounter004: enc,
      dramaturgia: world.dramaturgia,
      observation: null,
    };
  }

  return {
    evaluation,
    confirmedNow: true,
    shouldAdvance,
    encounter004: {
      ...enc,
      cupsCompared: true,
      stepId: shouldAdvance ? 'm004_comparacao' : enc.stepId,
      bodePose: shouldAdvance ? 'repouso' : enc.bodePose,
    },
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene004CupsCompared: true,
      },
    },
    observation:
      'Lado a lado no mesmo plano do carvalho, as duas superfícies escuras devolvem enfim o mesmo traço.',
  };
}

export function isCup004CorrespondenceReady(world: WorldState): boolean {
  return Boolean(world.encounter004.cupsCompared);
}

/**
 * Determines which porcelain perspective of Cup 006 is currently visible for a given rotation angle:
 * - 'exterior_white': smooth white outer glaze facing front (315..45 or 0..55 / 305..360)
 * - 'rim_contrast': oblique view showing both white outer rim and dark inner rim (55..135 or 225..305)
 * - 'interior_dark': tilted/rotated angle revealing the dark interior depth (135..225)
 */
export type ContrastCupPerspective006 = 'exterior_white' | 'rim_contrast' | 'interior_dark';

export function resolveContrastCupPerspective006(angleDeg: number): ContrastCupPerspective006 {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm >= 125 && norm <= 235) return 'interior_dark';
  if (norm >= 55 && norm <= 305) return 'rim_contrast';
  return 'exterior_white';
}

/**
 * Common transparent RGBA canvas shared by all 3 normalized Cup 006 porcelain sprites
 * (`xicara_006_{exterior,borda,interior}.webp`), preserving invariant saucer diameter (440px)
 * and central axis (x=256) across perspectives (BLOCO II — Item 4).
 */
export const CUP006_CANVAS = {
  width: 512,
  height: 512,
  saucerDiameterPx: 440,
  centerAxisX: 256,
} as const;

export interface Cup006CrackViewSpec {
  /** Strict porcelain clip ellipse in 512×512 normalized coordinates (never overflows onto saucer or background) */
  clipEllipse: { cx: number; cy: number; rx: number; ry: number };
  /** Primary hairline path aligned to the physical upper-right inner glaze wall (12:45 -> 2:15) */
  primaryPath: string;
  /** Subtle secondary branch strictly inside the same porcelain surface */
  branchPath: string | null;
  /** True when the crack is mostly occluded from this angle (exterior side-on view shows only a subtle rim hint) */
  occludedToRimHint: boolean;
  /** Maximum stroke opacity for this perspective once `hairlineCrackHeard` is true */
  maxOpacity: number;
}

/**
 * Per-perspective surface-mapped hairline crack geometry in 512×512 canvas space (BLOCO II — Item 5).
 * Keeps the fissure anchored to the exact physical upper-right inner wall across all 3 views.
 */
export const CUP006_CRACK_GEOMETRY: Record<ContrastCupPerspective006, Cup006CrackViewSpec> = {
  exterior_white: {
    clipEllipse: { cx: 256, cy: 266, rx: 138, ry: 88 },
    // Occluded by outer white wall: only a delicate hairline rim-lip nick at upper-right lip (x≈298, y≈183..197)
    primaryPath: 'M294 183 L297 190 L295 196',
    branchPath: null,
    occludedToRimHint: true,
    maxOpacity: 0.44,
  },
  rim_contrast: {
    clipEllipse: { cx: 256, cy: 166, rx: 135, ry: 74 },
    // Aligned along the upper-right dark inner glaze wall descending from the 12:45 rim lip
    primaryPath: 'M290 94 L301 117 L312 139 L333 158 L354 175',
    branchPath: 'M312 139 L302 156 L296 168',
    occludedToRimHint: false,
    maxOpacity: 0.92,
  },
  interior_dark: {
    clipEllipse: { cx: 256, cy: 256, rx: 136, ry: 136 },
    // Top-down inner cavity: same physical 12:45 -> 2:15 upper-right quadrant fissure
    primaryPath: 'M284 123 L297 146 L318 164 L344 182 L370 206',
    branchPath: 'M297 146 L278 156 L262 161',
    occludedToRimHint: false,
    maxOpacity: 0.94,
  },
};

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Resolves crisp 3-view turnaround opacities for Cup 006 (BLOCO II — Item 4).
 * Restricts cross-blending to narrow transition bands so canonical angles display a single
 * crisp porcelain silhouette with zero prolonged double handles or double saucers.
 */
export function resolveContrastCup006RenderState(angleDeg: number): {
  perspective: ContrastCupPerspective006;
  depthTilt: number;
  wExterior: number;
  wRim: number;
  wInterior: number;
  /** Subtle perspective foreshortening feedback during transition */
  tiltScaleY: number;
} {
  const norm = ((angleDeg % 360) + 360) % 360;
  const perspective = resolveContrastCupPerspective006(norm);
  const depthTilt = Number(((1 - Math.cos((norm * Math.PI) / 180)) / 2).toFixed(3));

  // Tight smoothstep windows around depthTilt = 0.25 (exterior <-> rim) and 0.75 (rim <-> interior)
  // preventing prolonged double handles or ghosted saucers while preserving crisp center alignment (Item 17)
  const extToRim = smoothstep01(0.21, 0.29, depthTilt);
  const rimToInt = smoothstep01(0.71, 0.79, depthTilt);

  const wExterior = Number((1 - extToRim).toFixed(3));
  const wInterior = Number(rimToInt.toFixed(3));
  const wRim = Number(Math.max(0, extToRim - rimToInt).toFixed(3));

  // Brief subtle vertical compression peak right at transition midpoints for physical tilt feel
  const midBump =
    Math.sin(extToRim * Math.PI) * 0.025 + Math.sin(rimToInt * Math.PI) * 0.025;
  const tiltScaleY = Number((1 - midBump).toFixed(4));

  return {
    perspective,
    depthTilt,
    wExterior,
    wRim,
    wInterior,
    tiltScaleY,
  };
}

export type MirrorPerspective006 = 'serene_forehead' | 'tense_jaw' | 'softened_whole';

export const MIRROR006_YAW_MIN = -45;
export const MIRROR006_YAW_MAX = 45;
export const MIRROR006_YAW_INITIAL = -24;

export const MIRROR006_PITCH_MIN = -25;
export const MIRROR006_PITCH_MAX = 25;
export const MIRROR006_PITCH_INITIAL = 16;

/** Reference frontal orientation used by assistive guidance and pan zero-point */
export const MIRROR006_TARGET_YAW_DEG = 0;
export const MIRROR006_YAW_TOLERANCE_DEG = 12;
export const MIRROR006_TARGET_PITCH_DEG = -6;
export const MIRROR006_PITCH_TOLERANCE_DEG = 10;

/** Rendered SVG aperture & unified composite portrait geometry shared by evaluator and renderer */
export const MIRROR006_GLASS_CX = 90;
export const MIRROR006_GLASS_CY = 74;
export const MIRROR006_GLASS_BASE_RX = 30;
export const MIRROR006_GLASS_BASE_RY = 41.5;
export const MIRROR006_PORTRAIT_SIZE = 104;
/** Minimum fraction of representative anatomical points inside the oval aperture to confirm visibility */
export const MIRROR006_REGION_VISIBILITY_THRESHOLD = 0.7;

/** Representative normalized (u, v) sampling grids on the unified composite face */
export const MIRROR006_FOREHEAD_GRID: ReadonlyArray<readonly [number, number]> = [
  [0.34, 0.18], [0.44, 0.18], [0.56, 0.18], [0.66, 0.18],
  [0.34, 0.24], [0.44, 0.24], [0.56, 0.24], [0.66, 0.24],
  [0.34, 0.30], [0.44, 0.30], [0.56, 0.30], [0.66, 0.30],
];

export const MIRROR006_JAW_GRID: ReadonlyArray<readonly [number, number]> = [
  [0.33, 0.68], [0.44, 0.68], [0.56, 0.68], [0.67, 0.68],
  [0.33, 0.75], [0.44, 0.75], [0.56, 0.75], [0.67, 0.75],
  [0.33, 0.82], [0.44, 0.82], [0.56, 0.82], [0.67, 0.82],
];

/** Default 1920×1080 logical stage centers of the mirror oval glass and contrast teacup */
export const MIRROR006_DEFAULT_STAGE_POS = { x: 1228, y: 576 } as const;
export const CUP006_DEFAULT_STAGE_POS = { x: 1065, y: 611 } as const;

export interface ArticulatedMirrorAxes006 {
  yawDeg: number;
  pitchDeg: number;
}

export interface ClampedMirrorAxes006 extends ArticulatedMirrorAxes006 {
  hitYawLimit: 'min' | 'max' | null;
  hitPitchLimit: 'min' | 'max' | null;
}

export function clampMirror006Axes(rawYawDeg: number, rawPitchDeg: number): ClampedMirrorAxes006 {
  const hitYawLimit: 'min' | 'max' | null =
    rawYawDeg <= MIRROR006_YAW_MIN
      ? 'min'
      : rawYawDeg >= MIRROR006_YAW_MAX
        ? 'max'
        : null;
  const hitPitchLimit: 'min' | 'max' | null =
    rawPitchDeg <= MIRROR006_PITCH_MIN
      ? 'min'
      : rawPitchDeg >= MIRROR006_PITCH_MAX
        ? 'max'
        : null;
  return {
    yawDeg: Number(Math.max(MIRROR006_YAW_MIN, Math.min(MIRROR006_YAW_MAX, rawYawDeg)).toFixed(1)),
    pitchDeg: Number(Math.max(MIRROR006_PITCH_MIN, Math.min(MIRROR006_PITCH_MAX, rawPitchDeg)).toFixed(1)),
    hitYawLimit,
    hitPitchLimit,
  };
}

/**
 * Resolves the two independent mechanical axes of Cup 006's antique brass mirror
 * from `Encounter006State`, seamlessly hydrating legacy saves that only stored scalar `mirrorAngle`.
 */
export function resolveMirror006AxesFromState(enc: Encounter006State): ArticulatedMirrorAxes006 {
  if (typeof enc.mirrorYawDeg === 'number' && typeof enc.mirrorPitchDeg === 'number') {
    const clamped = clampMirror006Axes(enc.mirrorYawDeg, enc.mirrorPitchDeg);
    return { yawDeg: clamped.yawDeg, pitchDeg: clamped.pitchDeg };
  }
  const legacyNorm = ((enc.mirrorAngle % 360) + 360) % 360;
  const legacyInCandidArc =
    (legacyNorm >= 55 && legacyNorm <= 175) || (legacyNorm >= 210 && legacyNorm <= 320);
  if (enc.mirrorJawObserved || enc.mirrorExpression === 'softened_honest' || legacyInCandidArc) {
    return { yawDeg: MIRROR006_TARGET_YAW_DEG, pitchDeg: MIRROR006_TARGET_PITCH_DEG };
  }
  return { yawDeg: MIRROR006_YAW_INITIAL, pitchDeg: MIRROR006_PITCH_INITIAL };
}

export interface ArticulatedMirrorStudy006 {
  yawDeg: number;
  pitchDeg: number;
  perspective: MirrorPerspective006;
  /** Lateral shift (SVG units inside oval glass) driven by horizontal base swivel */
  reflectPanX: number;
  /** Vertical shift (SVG units inside oval glass) driven by vertical frame tilt around side pivots */
  reflectPanY: number;
  /** Exact SVG square size & top-left origin of the unified composite portrait */
  portraitSize: number;
  portraitX: number;
  portraitY: number;
  /** Effective foreshortened oval aperture semi-axes in SVG units */
  glassRx: number;
  glassRy: number;
  /** Fixed tarnish smudge coordinates anchored to the antique glass itself (NEVER moving with face) */
  smudgeFixedX: number;
  smudgeFixedY: number;
  /** Relative offset between reflected face center and fixed glass smudge (communicating genuine reflection depth) */
  smudgeRelativeOffsetX: number;
  smudgeRelativeOffsetY: number;
  /**
   * Constant composite jaw tension state (1 before authorial release, 0 after release).
   * NEVER modulated by mirror angle — moving the mirror only frames/clips existing facial anatomy.
   */
  jawTensionOpacity: number;
  /** Subtle 3D horizontal foreshortening of the oval frame as the brass base swivels */
  frameScaleX: number;
  /** Subtle 3D vertical foreshortening of the oval frame as it tilts around side pivots */
  frameScaleY: number;
  /** Fraction (0..1) of representative anatomical points inside the rendered oval aperture */
  foreheadVisibleRatio: number;
  jawVisibleRatio: number;
  /** Calibrated visibility booleans derived strictly from oval-aperture point inclusion (>= 0.70) */
  foreheadVisible: boolean;
  jawVisible: boolean;
  bothRegionsObservable: boolean;
  /** 0..1 warm softness after emotional release */
  releaseWarmth: number;
}

function measureRegionOvalInclusion(
  points: ReadonlyArray<readonly [number, number]>,
  portraitX: number,
  portraitY: number,
  portraitSize: number,
  xc: number,
  yc: number,
  rx: number,
  ry: number
): number {
  let inside = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [u, v] = points[i];
    const x = portraitX + u * portraitSize;
    const y = portraitY + v * portraitSize;
    const dx = (x - xc) / rx;
    const dy = (y - yc) / ry;
    if (dx * dx + dy * dy <= 1) {
      inside += 1;
    }
  }
  return Number((inside / points.length).toFixed(4));
}

/**
 * Real oval-aperture reflection evaluator for Cup 006's articulated brass tabletop mirror (Part III — Items 19–23).
 * - Before emotional release (`!visualSoftened`), the face is a single continuous composite portrait whose
 *   serene upper face and contracted lower jaw are ALWAYS present at constant strength (`jawTensionOpacity = 1`).
 * - Horizontal base swivel `yawDeg ∈ [-45, +45]` and vertical tilt `pitchDeg ∈ [-25, +25]` only pan the
 *   reflection inside the oval opening; they never fade facial tension in or out.
 * - Forehead & jaw observability are computed strictly by testing representative anatomical point grids
 *   against the rendered oval equation `((x - xc)/rx)² + ((y - yc)/ry)² <= 1` (`>= 70%` inside).
 * - Glass smudge stays fixed on the silvered glass plane while the reflection glides behind it.
 */
export function evaluateArticulatedMirror006(input: {
  yawDeg: number;
  pitchDeg: number;
  expression: Encounter006State['mirrorExpression'];
  visualSoftened?: boolean;
}): ArticulatedMirrorStudy006 {
  const { yawDeg, pitchDeg } = clampMirror006Axes(input.yawDeg, input.pitchDeg);
  const visualSoftened = input.visualSoftened ?? input.expression === 'softened_honest';

  // Calibrated reflection shifts inside the oval aperture (centered at 90, 74)
  // yawDeg = -24 -> reflectPanX = +15.84 (face shifted off to the side); yawDeg = 0 -> reflectPanX = 0
  const reflectPanX = Number((-yawDeg * 0.66).toFixed(2));
  // pitchDeg = +16 -> reflectPanY = +25.3 (face pushed low, forehead visible, jaw clipped below bottom rim)
  // pitchDeg = -6  -> reflectPanY = 0     (both forehead & clenched jaw framed cleanly inside oval)
  const reflectPanY = Number(((pitchDeg - MIRROR006_TARGET_PITCH_DEG) * 1.15).toFixed(2));

  // Fixed tarnish smudge anchored directly to the glass plane
  const smudgeFixedX = 83;
  const smudgeFixedY = 82;
  const smudgeRelativeOffsetX = Number((reflectPanX - (smudgeFixedX - MIRROR006_GLASS_CX)).toFixed(2));
  const smudgeRelativeOffsetY = Number((reflectPanY - (smudgeFixedY - MIRROR006_GLASS_CY)).toFixed(2));

  // Physical perspective foreshortening of the swiveling arch/oval frame
  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const frameScaleX = Number((0.86 + 0.14 * Math.cos(yawRad)).toFixed(3));
  const frameScaleY = Number((0.91 + 0.09 * Math.cos(pitchRad)).toFixed(3));

  const glassRx = Number((MIRROR006_GLASS_BASE_RX * frameScaleX).toFixed(2));
  const glassRy = Number((MIRROR006_GLASS_BASE_RY * frameScaleY).toFixed(2));
  const portraitSize = MIRROR006_PORTRAIT_SIZE;
  const portraitX = Number((MIRROR006_GLASS_CX - portraitSize / 2 + reflectPanX).toFixed(2));
  const portraitY = Number((MIRROR006_GLASS_CY - portraitSize / 2 + reflectPanY).toFixed(2));

  // Real oval-aperture point-inclusion testing on the exact rendered portrait coordinates
  const foreheadVisibleRatio = measureRegionOvalInclusion(
    MIRROR006_FOREHEAD_GRID,
    portraitX,
    portraitY,
    portraitSize,
    MIRROR006_GLASS_CX,
    MIRROR006_GLASS_CY,
    glassRx,
    glassRy
  );
  const jawVisibleRatio = measureRegionOvalInclusion(
    MIRROR006_JAW_GRID,
    portraitX,
    portraitY,
    portraitSize,
    MIRROR006_GLASS_CX,
    MIRROR006_GLASS_CY,
    glassRx,
    glassRy
  );

  const foreheadVisible = foreheadVisibleRatio >= MIRROR006_REGION_VISIBILITY_THRESHOLD;
  const jawVisible = jawVisibleRatio >= MIRROR006_REGION_VISIBILITY_THRESHOLD;
  const bothRegionsObservable = foreheadVisible && jawVisible;

  if (visualSoftened) {
    return {
      yawDeg,
      pitchDeg,
      perspective: 'softened_whole',
      reflectPanX,
      reflectPanY,
      portraitSize,
      portraitX,
      portraitY,
      glassRx,
      glassRy,
      smudgeFixedX,
      smudgeFixedY,
      smudgeRelativeOffsetX,
      smudgeRelativeOffsetY,
      jawTensionOpacity: 0,
      frameScaleX,
      frameScaleY,
      foreheadVisibleRatio,
      jawVisibleRatio,
      foreheadVisible,
      jawVisible,
      bothRegionsObservable,
      releaseWarmth: 1,
    };
  }

  // Constant composite jaw tension prior to authorial release: angle NEVER fades tension
  const jawTensionOpacity = 1;
  const perspective: MirrorPerspective006 = bothRegionsObservable ? 'tense_jaw' : 'serene_forehead';

  return {
    yawDeg,
    pitchDeg,
    perspective,
    reflectPanX,
    reflectPanY,
    portraitSize,
    portraitX,
    portraitY,
    glassRx,
    glassRy,
    smudgeFixedX,
    smudgeFixedY,
    smudgeRelativeOffsetX,
    smudgeRelativeOffsetY,
    jawTensionOpacity,
    frameScaleX,
    frameScaleY,
    foreheadVisibleRatio,
    jawVisibleRatio,
    foreheadVisible,
    jawVisible,
    bothRegionsObservable,
    releaseWarmth: 0,
  };
}

export interface Mirror006PorcelainReflection {
  /** True when the simplified reflection ray R = 2(V·N)N - V intercepts the teacup's angular cone */
  visible: boolean;
  /** 0..1 smooth reflection visibility inside the silvered oval glass */
  visibility: number;
  /** Angular deviation in degrees between reflected ray R and mirror->cup direction D_cup */
  angularErrorDeg: number;
  /** Reflected ray unit vector R = 2(V·N)N - V */
  reflectedRay: { x: number; y: number; z: number };
  /** Unit direction vector from mirror glass center to teacup */
  cupDirection: { x: number; y: number; z: number };
  /** Projected teacup center offset inside the oval glass (SVG units relative to glass center) */
  cupReflectOffsetX: number;
  cupReflectOffsetY: number;
}

/**
 * Evaluates optional complementary reflection of Cup 006's porcelain teacup inside the articulated brass mirror
 * using simplified 3D reflection geometry `R = 2(V·N)N - V` evaluated against the teacup's actual relative
 * tabletop position (Part III — Item 24). Strictly optional; never required for narrative completion.
 */
export function evaluateMirror006PorcelainReflection(input: {
  yawDeg: number;
  pitchDeg: number;
  mirrorStagePos?: { x: number; y: number };
  cupStagePos?: { x: number; y: number };
}): Mirror006PorcelainReflection {
  const { yawDeg, pitchDeg } = clampMirror006Axes(input.yawDeg, input.pitchDeg);
  const mirrorPos = input.mirrorStagePos ?? MIRROR006_DEFAULT_STAGE_POS;
  const cupPos = input.cupStagePos ?? CUP006_DEFAULT_STAGE_POS;

  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  // Mirror surface normal N oriented by horizontal base yaw and vertical pivot pitch
  const nx = Math.sin(yawRad) * Math.cos(pitchRad);
  const ny = Math.sin(pitchRad);
  const nz = Math.cos(yawRad) * Math.cos(pitchRad);

  // Observer direction V = (0, 0, 1) -> reflected viewing ray R = 2(V·N)N - V
  const dotVN = nz;
  const rx = 2 * dotVN * nx;
  const ry = 2 * dotVN * ny;
  const rz = 2 * dotVN * nz - 1;

  // Actual 3D vector from mirror glass center to teacup resting on the oak tabletop (+X right, +Y up, +Z toward viewer)
  const rawDx = cupPos.x - mirrorPos.x;
  const rawDy = -(cupPos.y - mirrorPos.y) - 34;
  const rawDz = 135;
  const dist = Math.hypot(rawDx, rawDy, rawDz) || 1;
  const cx = rawDx / dist;
  const cy = rawDy / dist;
  const cz = rawDz / dist;

  const cosErr = Math.max(-1, Math.min(1, rx * cx + ry * cy + rz * cz));
  const angularErrorDeg = Number(((Math.acos(cosErr) * 180) / Math.PI).toFixed(2));

  // Natural smooth reflection visibility inside a 24° cone around exact reflection alignment
  const visibility = Number((1 - smoothstep01(11, 24, angularErrorDeg)).toFixed(3));
  const visible = visibility >= 0.18;

  // Project horizontal & vertical angular delta into oval glass space so the reflected cup glides with mirror rotation
  const rayAzimuth = Math.atan2(rx, Math.max(0.01, rz));
  const cupAzimuth = Math.atan2(cx, Math.max(0.01, cz));
  const rayElevation = Math.asin(Math.max(-1, Math.min(1, ry)));
  const cupElevation = Math.asin(Math.max(-1, Math.min(1, cy)));

  const dAzDeg = ((cupAzimuth - rayAzimuth) * 180) / Math.PI;
  const dElDeg = ((cupElevation - rayElevation) * 180) / Math.PI;

  const cupReflectOffsetX = Number(Math.max(-36, Math.min(36, dAzDeg * 1.15)).toFixed(2));
  const cupReflectOffsetY = Number(Math.max(-44, Math.min(44, -dElDeg * 1.35 + 4)).toFixed(2));

  return {
    visible,
    visibility,
    angularErrorDeg,
    reflectedRay: {
      x: Number(rx.toFixed(4)),
      y: Number(ry.toFixed(4)),
      z: Number(rz.toFixed(4)),
    },
    cupDirection: {
      x: Number(cx.toFixed(4)),
      y: Number(cy.toFixed(4)),
      z: Number(cz.toFixed(4)),
    },
    cupReflectOffsetX,
    cupReflectOffsetY,
  };
}

export function resolveMirrorPerspective006(
  angleDeg: number,
  expression: Encounter006State['mirrorExpression'],
  axes?: ArticulatedMirrorAxes006
): MirrorPerspective006 {
  if (axes) {
    return evaluateArticulatedMirror006({
      yawDeg: axes.yawDeg,
      pitchDeg: axes.pitchDeg,
      expression,
    }).perspective;
  }
  if (expression === 'softened_honest') return 'softened_whole';
  const norm = ((angleDeg % 360) + 360) % 360;
  // Tilting mirror into the candid angle (roughly 55..175 or 210..320) exposes the tense jaw beneath the serene forehead
  if ((norm >= 55 && norm <= 175) || (norm >= 210 && norm <= 320)) {
    return 'tense_jaw';
  }
  return 'serene_forehead';
}

/**
 * Resolves the localized lower-jaw tension state inside the SAME portrait face for Cup 006's
 * smudged brass mirror. Before authorial release, jaw tension is constantly present (`1`)
 * while mirror axes pan which anatomical region sits inside the oval glass aperture.
 */
export function resolveMirror006JawReveal(
  angleDeg: number,
  expression: Encounter006State['mirrorExpression'],
  visualSoftened = expression === 'softened_honest',
  axes?: ArticulatedMirrorAxes006
): {
  perspective: MirrorPerspective006;
  /** 0..1 localized opacity of the clenched lower-jaw/mouth layer over the serene base face */
  jawTensionOpacity: number;
  /** Vertical pan inside the oval glass */
  verticalPanPx: number;
  /** Fixed vertical center ratio of the antique glass tarnish smudge */
  smudgeVerticalRatio: number;
  /** 0..1 warm softness after emotional release */
  releaseWarmth: number;
} {
  if (axes) {
    const study = evaluateArticulatedMirror006({
      yawDeg: axes.yawDeg,
      pitchDeg: axes.pitchDeg,
      expression,
      visualSoftened,
    });
    return {
      perspective: study.perspective,
      jawTensionOpacity: study.jawTensionOpacity,
      verticalPanPx: study.reflectPanY,
      smudgeVerticalRatio: 0.62,
      releaseWarmth: study.releaseWarmth,
    };
  }

  if (visualSoftened) {
    return {
      perspective: 'softened_whole',
      jawTensionOpacity: 0,
      verticalPanPx: 0,
      smudgeVerticalRatio: 0.62,
      releaseWarmth: 1,
    };
  }

  const norm = ((angleDeg % 360) + 360) % 360;
  const perspective = resolveMirrorPerspective006(norm, expression);
  const arcA =
    smoothstep01(38, 66, norm) * (1 - smoothstep01(164, 192, norm));
  const arcB =
    smoothstep01(194, 222, norm) * (1 - smoothstep01(308, 336, norm));
  const revealFactor = Math.max(arcA, arcB);
  const verticalPanPx = Number((12 - revealFactor * 12).toFixed(2));

  return {
    perspective,
    jawTensionOpacity: 1,
    verticalPanPx,
    smudgeVerticalRatio: 0.62,
    releaseWarmth: 0,
  };
}

/**
 * Checks whether the player has genuinely observed complementary surfaces in Cup 006
 * (both exterior and dark interior + mirror jaw reflection), rather than a single arbitrary click.
 * Preserves legacy save compatibility when `observedCupPerspectives` / `mirrorJawObserved` are undefined,
 * while strictly refusing to auto-mark `interior_dark` as seen in fresh games.
 */
export function isCup006FullInspectionReady(enc: Encounter006State): {
  exteriorSeen: boolean;
  rimSeen: boolean;
  interiorSeen: boolean;
  exteriorAndInteriorSeen: boolean;
  mirrorSeen: boolean;
  cupPerspectivesSeen: number;
  allComplementarySurfacesSeen: boolean;
} {
  const isLegacyCupSave = enc.observedCupPerspectives === undefined;
  const seen = enc.observedCupPerspectives ?? [];
  const exteriorSeen = isLegacyCupSave
    ? enc.cupInspected
    : seen.includes('exterior_white') || seen.includes('rim_contrast');
  const rimSeen = isLegacyCupSave ? enc.cupInspected : seen.includes('rim_contrast');
  const interiorSeen = isLegacyCupSave ? enc.cupInspected : seen.includes('interior_dark');

  const isLegacyMirrorSave = enc.mirrorJawObserved === undefined;
  const mirrorSeen = isLegacyMirrorSave ? enc.mirrorInspected : Boolean(enc.mirrorJawObserved);

  const cupPerspectivesSeen = isLegacyCupSave
    ? enc.cupInspected
      ? 2
      : 0
    : seen.length;

  return {
    exteriorSeen,
    rimSeen,
    interiorSeen,
    exteriorAndInteriorSeen: exteriorSeen && interiorSeen,
    mirrorSeen,
    cupPerspectivesSeen,
    allComplementarySurfacesSeen: exteriorSeen && interiorSeen && mirrorSeen,
  };
}

/**
 * Computes a positive rotation delta guiding Cup 006 smoothly to the next UNOBSERVED porcelain perspective
 * (`rim_contrast` -> `interior_dark` -> `exterior_white`) instead of applying a blind fixed increment.
 */
export function getNextUnobservedCupAngleDelta006(enc: Encounter006State): number {
  const seen = enc.observedCupPerspectives ?? [];
  const currentNorm = ((enc.cupAngle % 360) + 360) % 360;
  const currentPerspective = resolveContrastCupPerspective006(currentNorm);

  let targetAngle: number;
  if (!seen.includes('rim_contrast') && currentPerspective !== 'rim_contrast') {
    targetAngle = 92;
  } else if (!seen.includes('interior_dark') && currentPerspective !== 'interior_dark') {
    targetAngle = 180;
  } else if (!seen.includes('exterior_white') && currentPerspective !== 'exterior_white') {
    targetAngle = 16;
  } else {
    // All perspectives observed: gently rotate into the next distinct perspective for inspection
    targetAngle =
      currentPerspective === 'exterior_white'
        ? 92
        : currentPerspective === 'rim_contrast'
          ? 180
          : 16;
  }

  const rawDelta = (targetAngle - currentNorm + 360) % 360;
  return rawDelta < 18 ? rawDelta + 90 : rawDelta;
}

/**
 * Computes a gentle tilt delta guiding Cup 006's articulated mirror into the unobserved jaw-revealing pose.
 */
export function getNextUnobservedMirrorAngleDelta006(enc: Encounter006State): number {
  const axes = resolveMirror006AxesFromState(enc);
  const study = evaluateArticulatedMirror006({
    yawDeg: axes.yawDeg,
    pitchDeg: axes.pitchDeg,
    expression: enc.mirrorExpression,
  });
  if (!study.bothRegionsObservable && !enc.mirrorJawObserved) {
    return 75;
  }
  return 24;
}

/**
 * Origin snapshot for an active progressive-help assisted sequence.
 * Checked before every scheduled step so manual manipulation, episode transitions,
 * visit phase changes, or incompatible perspective switches cancel stale steps cleanly.
 */
export interface AssistedSequenceOrigin {
  runId: number;
  episodeId: EpisodeId;
  perspective: PerspectiveId;
  visitPhase: VisitPhase;
}

export function shouldApplyAssistedStep(
  origin: AssistedSequenceOrigin,
  currentRunId: number,
  world: WorldState,
  options?: { allowPerspectiveChange?: boolean }
): boolean {
  if (origin.runId !== currentRunId) return false;
  if (world.dramaturgia.activeEpisodeId !== origin.episodeId) return false;
  if (world.visit.phase !== origin.visitPhase) return false;
  if (!options?.allowPerspectiveChange && world.perspective !== origin.perspective) {
    return false;
  }
  return true;
}

/**
 * Grab-offset preservation for direct pointer manipulation (§2):
 * Records the offset between the object's anchor position and the pointer down coordinate,
 * so dragging starts smoothly from where the player actually touched the object without jumping.
 */
export function computeGrabOffset(
  objectPos: { x: number; y: number },
  pointerPos: { x: number; y: number }
): { dx: number; dy: number } {
  return {
    dx: objectPos.x - pointerPos.x,
    dy: objectPos.y - pointerPos.y,
  };
}

export function applyGrabOffset(
  pointerPos: { x: number; y: number },
  offset: { dx: number; dy: number },
  bounds?: { xMin: number; xMax: number; yMin: number; yMax: number }
): { x: number; y: number } {
  const rawX = pointerPos.x + offset.dx;
  const rawY = pointerPos.y + offset.dy;
  if (!bounds) {
    return { x: rawX, y: rawY };
  }
  return {
    x: Math.max(bounds.xMin, Math.min(bounds.xMax, rawX)),
    y: Math.max(bounds.yMin, Math.min(bounds.yMax, rawY)),
  };
}

/**
 * Progressive material wear stage for Cup 005's fine paper napkin (§26):
 * Guarantees the napkin visibly stains, creases, and frays during wiping before tearing.
 */
export type Cup005NapkinWearStage = 'dry' | 'stained' | 'creased' | 'fraying' | 'torn';

export function resolveCup005NapkinWearStage(
  wipeProgress: number,
  napkinState: 'intact' | 'torn_sticky'
): Cup005NapkinWearStage {
  if (napkinState === 'torn_sticky' || wipeProgress >= 0.88) return 'torn';
  if (wipeProgress >= 0.6) return 'fraying';
  if (wipeProgress >= 0.32) return 'creased';
  if (wipeProgress >= 0.08) return 'stained';
  return 'dry';
}

/**
 * Accessible spatial & acoustic quality descriptor for Cup 010's 5 off-stage sound events (§31).
 * Enables following origin, proximity, timbre, and sequence order without audio or stereo.
 */
export interface Cup010AccessibleSoundDescriptor {
  originLabel: string;
  qualityLabel: string;
  sequenceLabel: string;
  stepNumber: number;
  totalSteps: 5;
}

const CUP010_EVENT_DESCRIPTORS: Record<
  Encounter010VoiceEventId,
  { stepNumber: number; qualityFar: string; qualityNear: string }
> = {
  scratch: {
    stepNumber: 1,
    qualityFar: 'Atrito seco e lento na madeira, abafado à distância',
    qualityNear: 'Atrito lento de unha ou madeira rente ao painel baixo',
  },
  nao: {
    stepNumber: 2,
    qualityFar: 'Voz baixa e cansada atravessando a porta fechada',
    qualityNear: 'Voz seca e exausta logo atrás da madeira',
  },
  chega: {
    stepNumber: 3,
    qualityFar: 'Sussurro contido e fatigado, vindo da soleira',
    qualityNear: 'Fala breve e pesada, quase sem ar, atrás do batente',
  },
  eu_avisei: {
    stepNumber: 4,
    qualityFar: 'Timbre antigo e abafado, sem pressa nem grito',
    qualityNear: 'Voz antiga e cansada encostada à porta baixa',
  },
  final_knock: {
    stepNumber: 5,
    qualityFar: 'Uma única batida surda na madeira, seguida de silêncio',
    qualityNear: 'Impacto seco e único no painel baixo; depois, silêncio completo',
  },
};

export function describeCup010SoundEvent(
  eventId: Encounter010VoiceEventId | null,
  spatialZone: 'table' | 'behind_chair_door'
): Cup010AccessibleSoundDescriptor {
  const isNear = spatialZone === 'behind_chair_door';
  const originLabel = isNear
    ? 'Próximo à madeira · atrás da porta baixa'
    : 'Abafado à distância · atrás da porta baixa';
  if (!eventId) {
    return {
      originLabel,
      qualityLabel: isNear
        ? 'Silêncio atento rente à porta fechada'
        : 'Som contido atrás da cadeira vazia',
      sequenceLabel: 'Escuta na soleira',
      stepNumber: 0,
      totalSteps: 5,
    };
  }
  const meta = CUP010_EVENT_DESCRIPTORS[eventId];
  return {
    originLabel,
    qualityLabel: isNear ? meta.qualityNear : meta.qualityFar,
    sequenceLabel: `Sinal ${meta.stepNumber} de 5`,
    stepNumber: meta.stepNumber,
    totalSteps: 5,
  };
}

export type MarkedCupPerspective014 = 'marked_front' | 'oblique_transition' | 'intact_front';

/**
 * Coherent cylindrical projection of Cup 014's marked porcelain (BLOCO B #9).
 * The chip, hairline crack, and old stain stay physically fixed at 0° on the cup rim,
 * while the handle stays physically fixed at +90° — smoothly orbiting as the player turns the cup.
 */
export function resolveMarkedCupPerspective014(angleDeg: number): {
  perspective: MarkedCupPerspective014;
  normAngle: number;
  /** -1 (far left rim) .. 0 (center) .. +1 (far right rim) */
  chipSin: number;
  /** +1 (directly facing viewer) .. -1 (opposite far rim) */
  chipCos: number;
  /** True when the chip sits on the front-facing arc of the rim */
  chipOnFrontArc: boolean;
  /** 0..1 visual prominence of the chip/crack on the visible porcelain face */
  chipFrontOpacity: number;
  /** 0..1 subtle visibility of the chip on the opposite far rim when intact side faces viewer */
  chipBackRimHint: number;
  /** Handle horizontal side (-1 left .. +1 right) and whether it passes behind the cup body */
  handleSin: number;
  handleBehindBody: boolean;
} {
  const normAngle = ((angleDeg % 360) + 360) % 360;
  const rad = (normAngle * Math.PI) / 180;
  const chipSin = Number(Math.sin(rad).toFixed(3));
  const chipCos = Number(Math.cos(rad).toFixed(3));
  const handleRad = ((normAngle + 90) * Math.PI) / 180;
  const handleSin = Number(Math.sin(handleRad).toFixed(3));
  const handleBehindBody = Math.cos(handleRad) < -0.15;

  const perspective: MarkedCupPerspective014 =
    normAngle >= 120 && normAngle <= 240
      ? 'intact_front'
      : normAngle <= 60 || normAngle >= 300
        ? 'marked_front'
        : 'oblique_transition';

  const chipOnFrontArc = chipCos > -0.12;
  const chipFrontOpacity = chipOnFrontArc
    ? Number(Math.max(0, Math.min(1, (chipCos + 0.12) / 1.12)).toFixed(2))
    : 0;
  const chipBackRimHint =
    !chipOnFrontArc ? Number(Math.max(0.18, Math.min(0.68, Math.abs(chipCos) * 0.65)).toFixed(2)) : 0;

  return {
    perspective,
    normAngle,
    chipSin,
    chipCos,
    chipOnFrontArc,
    chipFrontOpacity,
    chipBackRimHint,
    handleSin,
    handleBehindBody,
  };
}

/**
 * Common transparent RGBA canvas shared by all 4 normalized Cup 014 porcelain sprites
 * (`xicara_014_{marcada,obliqua,intacta,verso_parcial}.webp`), locking saucer diameter (580px)
 * and base seat (y=532) across the full 360° turnaround (BLOCO II — Item 7).
 */
export const CUP014_CANVAS = {
  width: 640,
  height: 560,
  saucerDiameterPx: 580,
  baseSeatY: 532,
} as const;

function angularDistanceDeg(a: number, b: number): number {
  const d = Math.abs(((a - b + 540) % 360) - 180);
  return d;
}

/**
 * Resolves sharpened 4-view turnaround weights and physical 3D rim-ellipse chip coordinates
 * for Cup 014's marked porcelain (BLOCO II — Item 7).
 * - Eliminates prolonged double handles by holding 100% single-view dominance around each
 *   canonical angle (0°, 90°, 180°, 270°) with a brief smoothstep handoff only in the mid-arc.
 * - Orbits the rim chip physically along the porcelain rim ellipse and hides it behind the
 *   far lip when the intact side faces the viewer.
 */
export function resolveMarkedCup014RenderState(angleDeg: number): ReturnType<
  typeof resolveMarkedCupPerspective014
> & {
  wMarked: number;
  wOblique: number;
  wIntact: number;
  wBack: number;
  /** Physical rim-ellipse horizontal % inside the 640×560 canvas */
  chipRimXPct: number;
  /** Physical rim-ellipse vertical % inside the 640×560 canvas */
  chipRimYPct: number;
} {
  const base = resolveMarkedCupPerspective014(angleDeg);
  const norm = base.normAngle;

  // Tightened dominance (Item 17): 1.0 within ±34° of each canonical quadrant, crisp 22° smoothstep handoff (34°..56°)
  const weightFor = (centerDeg: number): number => {
    const dist = angularDistanceDeg(norm, centerDeg);
    if (dist <= 34) return 1;
    if (dist >= 56) return 0;
    return 1 - smoothstep01(34, 56, dist);
  };

  const r0 = weightFor(0);
  const r90 = weightFor(90);
  const r180 = weightFor(180);
  const r270 = weightFor(270);
  const sum = r0 + r90 + r180 + r270 || 1;

  // Physical rim ellipse matching normalized 640×560 plates (chip sits at +28° front-right at 0°)
  const rimTheta = ((norm + 28) * Math.PI) / 180;
  const chipRimXPct = Number((49.0 + Math.sin(rimTheta) * 26.2).toFixed(2));
  const chipRimYPct = Number((24.6 + Math.cos(rimTheta) * 10.6).toFixed(2));

  return {
    ...base,
    wMarked: Number((r0 / sum).toFixed(3)),
    wOblique: Number((r90 / sum).toFixed(3)),
    wIntact: Number((r180 / sum).toFixed(3)),
    wBack: Number((r270 / sum).toFixed(3)),
    chipRimXPct,
    chipRimYPct,
  };
}

export type PerspectiveTransitionDirection = 'forward' | 'back' | 'left' | 'right' | 'down' | 'up';

export type ArchitecturalAnchorKey =
  | 'ruaChuvosa'
  | 'sala'
  | 'cafeteriaHabitada'
  | 'bancada'
  | 'porao'
  | 'poraoDegraus016'
  | 'espelhoPoraoR1';

export interface PerspectiveTransitionSpec {
  from: string;
  to: string;
  direction: PerspectiveTransitionDirection;
  /** CSS linear-gradient sweep direction echoing physical architectural movement */
  gradientAngle: string;
  /** Subtle parallax offset applied briefly during displacement */
  shiftTransform: string;
  /** Painted architectural room plate being departed so the transition conveys real spatial displacement */
  sourceAnchorAsset: ArchitecturalAnchorKey;
  /** Shared architectural focal point (doorway, table, counter, cellar steps) used as CSS transform-origin */
  focalOrigin: string;
  /** Directional camera travel transform on the departing architectural layer */
  departTransform: string;
  /** Architectural corridor descriptor connecting the two views */
  architecturalBridge: string;
  /** Duration in ms */
  durationMs: number;
}

function resolveAnchorAssetForPerspective(perspective: string): ArchitecturalAnchorKey {
  switch (perspective) {
    case 'rua':
      return 'ruaChuvosa';
    case 'sala':
      return 'sala';
    case 'bancada':
      return 'bancada';
    case 'limiar':
      return 'porao';
    case 'porao':
      return 'poraoDegraus016';
    case 'camara':
      return 'espelhoPoraoR1';
    case 'mesa':
    default:
      return 'cafeteriaHabitada';
  }
}

/**
 * Maps architectural transitions between café perspectives to real spatial displacement
 * anchored on shared architectural landmarks (doorway, table, counter, cellar door, steps),
 * never collapsing into a generic flat dark fade (BLOCO III #16).
 */
export function resolvePerspectiveTransition(
  from: string,
  to: string
): PerspectiveTransitionSpec {
  let direction: PerspectiveTransitionDirection = 'forward';
  let focalOrigin = '50% 50%';
  let departTransform = 'scale(1.06) translate3d(0, -4px, 0)';
  let architecturalBridge = 'salao_mesa';

  if (from === 'rua' && to !== 'rua') {
    direction = 'forward';
    focalOrigin = '54% 56%';
    departTransform = 'scale(1.09) translate3d(-10px, -4px, 0)';
    architecturalBridge = 'entrada_salao';
  } else if (to === 'rua' && from !== 'rua') {
    direction = 'back';
    focalOrigin = '52% 54%';
    departTransform = 'scale(0.95) translate3d(8px, 4px, 0)';
    architecturalBridge = 'salao_entrada';
  } else if (from === 'limiar' && to === 'porao') {
    direction = 'down';
    focalOrigin = '62% 68%';
    departTransform = 'scale(1.08) translate3d(-8px, -24px, 0)';
    architecturalBridge = 'soleira_escadaria';
  } else if (from === 'porao' && to === 'camara') {
    direction = 'down';
    focalOrigin = '50% 54%';
    departTransform = 'scale(1.08) translate3d(0, -22px, 0)';
    architecturalBridge = 'escadaria_camara';
  } else if (to === 'limiar' || to === 'porao') {
    direction = 'forward';
    focalOrigin = '82% 54%';
    departTransform = 'scale(1.09) translate3d(-26px, -6px, 0)';
    architecturalBridge = 'salao_porta_porao';
  } else if (from === 'limiar' || from === 'porao') {
    direction = 'back';
    focalOrigin = '50% 42%';
    departTransform = 'scale(0.95) translate3d(18px, 12px, 0)';
    architecturalBridge = 'porta_porao_salao';
  } else if (from === 'mesa' && to === 'bancada') {
    direction = 'left';
    focalOrigin = '18% 50%';
    departTransform = 'translate3d(44px, 0, 0) scale(1.02)';
    architecturalBridge = 'mesa_bancada';
  } else if (from === 'bancada' && to === 'mesa') {
    direction = 'right';
    focalOrigin = '82% 52%';
    departTransform = 'translate3d(-44px, 0, 0) scale(1.02)';
    architecturalBridge = 'bancada_mesa';
  } else if (from === 'sala' && to === 'bancada') {
    direction = 'left';
    focalOrigin = '24% 48%';
    departTransform = 'translate3d(38px, 0, 0) scale(1.03)';
    architecturalBridge = 'salao_bancada';
  } else if (from === 'bancada' && to === 'sala') {
    direction = 'right';
    focalOrigin = '78% 48%';
    departTransform = 'translate3d(-38px, 0, 0) scale(1.03)';
    architecturalBridge = 'bancada_salao';
  } else if (from === 'sala' && to === 'mesa') {
    direction = 'forward';
    focalOrigin = '48% 58%';
    departTransform = 'scale(1.08) translate3d(0, -8px, 0)';
    architecturalBridge = 'salao_mesa';
  } else if (from === 'mesa' && to === 'sala') {
    direction = 'back';
    focalOrigin = '50% 56%';
    departTransform = 'scale(0.95) translate3d(0, 8px, 0)';
    architecturalBridge = 'mesa_salao';
  }

  const map: Record<
    PerspectiveTransitionDirection,
    { gradientAngle: string; shiftTransform: string; durationMs: number }
  > = {
    forward: {
      gradientAngle: '180deg',
      shiftTransform: 'scale(1.018)',
      durationMs: 300,
    },
    back: {
      gradientAngle: '0deg',
      shiftTransform: 'scale(0.986)',
      durationMs: 280,
    },
    left: {
      gradientAngle: '90deg',
      shiftTransform: 'translateX(14px)',
      durationMs: 270,
    },
    right: {
      gradientAngle: '270deg',
      shiftTransform: 'translateX(-14px)',
      durationMs: 270,
    },
    down: {
      gradientAngle: '180deg',
      shiftTransform: 'translateY(-12px) scale(1.015)',
      durationMs: 320,
    },
    up: {
      gradientAngle: '0deg',
      shiftTransform: 'translateY(12px) scale(0.99)',
      durationMs: 290,
    },
  };

  return {
    from,
    to,
    direction,
    sourceAnchorAsset: resolveAnchorAssetForPerspective(from),
    focalOrigin,
    departTransform,
    architecturalBridge,
    ...map[direction],
  };
}

export interface PersistentCafePOIState {
  showMedoShelfJar: boolean;
  medoShelfWhisper: string;
  showAdultChair: boolean;
  adultChairWhisper: string;
  showCellarDoorRegion: boolean;
  cellarDoorWhisper: string;
}

/**
 * Resolves optional, non-blocking persistent environmental Points of Interest (BLOCO III #17)
 * so previously encountered objects and regions remain quietly observable inside the café
 * without mutating progression or creating secondary quests.
 */
export function resolvePersistentCafePOIs(
  world: WorldState,
  episodeId: EpisodeId
): PersistentCafePOIState {
  const completed = new Set(world.dramaturgia.completedEpisodes);

  const showMedoShelfJar =
    episodeId !== '003' && Boolean(world.dramaturgia.medoLabeled);

  const medoShelfWhisper =
    completed.has('016')
      ? 'Na estante ao fundo, o frasco escuro conserva o rótulo manuscrito “Medo” — o mesmo gesto guardado também lá embaixo.'
      : 'Na estante ao fundo, o frasco escuro conserva o rótulo manuscrito “Medo” em seu lugar.';

  // Adult chair is narratively authorized once Cup 004 or Cup 009 has established it;
  // omitted on mornings where a scripted interactive adult chair already occupies the scene (004, 009, 010, 015, 017)
  const scriptedChairEpisodes = new Set<EpisodeId>(['004', '009', '010', '015', '017']);
  const showAdultChair =
    !scriptedChairEpisodes.has(episodeId) &&
    (completed.has('004') || completed.has('009'));

  const adultChairWhisper = completed.has('009')
    ? 'A cadeira adulta permanece posta junto à mesa, com o lugar aberto e sem pressa de ser ocupado.'
    : 'A cadeira adulta vazia continua encostada junto à mesa, intacta desde a manhã das duas xícaras.';

  // Cellar door region becomes quietly observable once noticed (after 001/003 or medoLabeled);
  // omitted on mornings whose own interactive door stage controls occupy DOOR_STAGE_RECT (007, 016, 017)
  const scriptedDoorEpisodes = new Set<EpisodeId>(['007', '016', '017']);
  const showCellarDoorRegion =
    !scriptedDoorEpisodes.has(episodeId) &&
    (completed.has('001') || completed.has('003') || Boolean(world.dramaturgia.medoLabeled));

  const cellarDoorWhisper = completed.has('016')
    ? 'A porta arqueada do porão permanece fechada no fundo do salão; atrás dela, os degraus de pedra ainda guardam o cheiro de umidade.'
    : completed.has('007')
      ? 'A porta arqueada do porão continua ali, imóvel no fundo da sala, com a fechadura silenciosa desde a manhã da chave.'
      : world.dramaturgia.medoLabeled
        ? 'A porta arqueada ao fundo parece mais nítida na penumbra desde que o nome “Medo” foi escrito.'
        : 'Ao fundo do salão, uma porta arqueada de madeira escura permanece fechada na sombra.';

  return {
    showMedoShelfJar,
    medoShelfWhisper,
    showAdultChair,
    adultChairWhisper,
    showCellarDoorRegion,
    cellarDoorWhisper,
  };
}

export type PersistentCafePOIId = 'medo_jar' | 'adult_chair' | 'cellar_door';

export interface PersistentCafePOIInspection {
  id: PersistentCafePOIId;
  title: string;
  subtitle: string;
  observationNote: string;
  continuityNote: string;
  /** Canonical 1600x900 architectural stage focal point for camera close-up */
  focalX: number;
  focalY: number;
  cameraScale: number;
  /** Preserves physical label on the Medo jar when inspected */
  preservedLabel?: string;
}

/**
 * BLOCO VI (Item 27): Resolves a camera-focused, non-blocking environmental inspection
 * for persistent café POIs (Medo jar, empty adult chair, arched cellar door) so the player
 * can genuinely approach and observe each object's lived identity without altering progression
 * or introducing secondary quests.
 */
export function resolvePersistentCafePOIInspection(
  world: WorldState,
  episodeId: EpisodeId,
  poiId: PersistentCafePOIId
): PersistentCafePOIInspection | null {
  const pois = resolvePersistentCafePOIs(world, episodeId);
  const completed = new Set(world.dramaturgia.completedEpisodes);

  if (poiId === 'medo_jar') {
    if (!pois.showMedoShelfJar) return null;
    return {
      id: 'medo_jar',
      title: 'Frasco “Medo”',
      subtitle: 'Estante de madeira ao fundo',
      observationNote:
        'Vidro âmbar escuro fechado com rolha de cortiça e o rótulo de papel claro escrito à mão: “Medo”.',
      continuityNote: completed.has('016')
        ? 'O mesmo rótulo manuscrito permanece legível na prateleira e lá embaixo, no porão.'
        : 'Permanece no mesmo ponto da estante, com o rótulo firme e seco.',
      focalX: 561,
      focalY: 349,
      cameraScale: 1.48,
      preservedLabel: 'Medo',
    };
  }

  if (poiId === 'adult_chair') {
    if (!pois.showAdultChair) return null;
    return {
      id: 'adult_chair',
      title: 'Cadeira adulta vazia',
      subtitle: 'Junto à mesa de carvalho',
      observationNote:
        'Encosto alto de madeira escura, assento vazio e os pés apoiados nas tábuas do salão.',
      continuityNote: completed.has('009')
        ? 'O lugar segue posto ao lado da mesa, sem pressa de ser ocupado.'
        : 'Conserva o mesmo entalhe e a mesma posição junto à mesa.',
      focalX: 239,
      focalY: 550,
      cameraScale: 1.38,
    };
  }

  if (poiId === 'cellar_door') {
    if (!pois.showCellarDoorRegion) return null;
    return {
      id: 'cellar_door',
      title: 'Porta do porão',
      subtitle: 'Fundo do salão',
      observationNote:
        'Arco de madeira escura, batente firme e ferrolho metálico rente à parede do fundo.',
      continuityNote: completed.has('016')
        ? 'Atrás das tábuas fechadas, descem os degraus úmidos de pedra.'
        : completed.has('007')
          ? 'A fechadura e a moldura arqueada continuam imóveis na penumbra.'
          : 'O arco da porta destaca-se limpo na parede escura do fundo.',
      focalX: 1342,
      focalY: 465,
      cameraScale: 1.38,
    };
  }

  return null;
}





