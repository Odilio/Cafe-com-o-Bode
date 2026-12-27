import {
  ChairPlacementKind009,
  Encounter006State,
  Encounter010VoiceEventId,
  EpisodeId,
  PerspectiveId,
  VisitPhase,
  WorldState,
} from './types';
import { getPersistedChair009Position } from './materialObjects';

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
    clipEllipse: { cx: 256, cy: 266, rx: 126, ry: 98 },
    // Occluded by outer white wall: delicate hairline rim-lip nick strictly inside opaque upper-right lip (opaque y=[160..365] at x=295)
    primaryPath: 'M294 166 L297 173 L295 180',
    branchPath: null,
    occludedToRimHint: true,
    maxOpacity: 0.44,
  },
  rim_contrast: {
    clipEllipse: { cx: 256, cy: 184, rx: 128, ry: 72 },
    // Recalibrated strictly inside the opaque dark inner glaze wall of saucer-free xicara_006_copo_borda.webp (dark y=[114..246] at x=295 -> [133..224] at x=355)
    primaryPath: 'M294 116 L305 134 L318 152 L336 168 L352 184',
    branchPath: 'M318 152 L308 168 L302 180',
    occludedToRimHint: false,
    maxOpacity: 0.92,
  },
  interior_dark: {
    clipEllipse: { cx: 256, cy: 250, rx: 132, ry: 128 },
    // Top-down inner cavity strictly inside opaque dark glaze of saucer-free xicara_006_copo_interior.webp
    primaryPath: 'M286 130 L300 150 L320 168 L344 186 L364 208',
    branchPath: 'M300 150 L282 160 L266 166',
    occludedToRimHint: false,
    maxOpacity: 0.94,
  },
};

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Maps a continuous opening-exposure factor `depth ∈ [0, 1]` (e.g. `Dd` or `Dr`) into crisp
 * 3-view porcelain turnaround weights (`exterior_white`, `rim_contrast`, `interior_dark`)
 * with tight smoothstep transitions preventing prolonged double handles or ghosted saucers.
 */
export function resolveContrastCup006RenderStateFromDepth(rawDepth: number): {
  perspective: ContrastCupPerspective006;
  depthTilt: number;
  wExterior: number;
  wRim: number;
  wInterior: number;
  /** Subtle perspective foreshortening feedback during transition */
  tiltScaleY: number;
} {
  const depthTilt = Number(Math.max(0, Math.min(1, rawDepth)).toFixed(3));
  const extToRim = smoothstep01(0.18, 0.32, depthTilt);
  const rimToInt = smoothstep01(0.68, 0.82, depthTilt);

  const wExterior = Number((1 - extToRim).toFixed(3));
  const wInterior = Number(rimToInt.toFixed(3));
  const wRim = Number(Math.max(0, extToRim - rimToInt).toFixed(3));

  const perspective: ContrastCupPerspective006 =
    depthTilt >= 0.75 ? 'interior_dark' : depthTilt >= 0.25 ? 'rim_contrast' : 'exterior_white';

  const midBump =
    Math.sin(extToRim * Math.PI) * 0.024 + Math.sin(rimToInt * Math.PI) * 0.024;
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
  const depthTilt = (1 - Math.cos((norm * Math.PI) / 180)) / 2;
  const base = resolveContrastCup006RenderStateFromDepth(depthTilt);

  return {
    ...base,
    perspective,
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
export const CUP006_DEFAULT_YAW_DEG = 28;
/** Legitimate oak tabletop movement bounds for Cup 006 porcelain (1920×1080 stage center coordinates) */
export const CUP006_TABLE_BOUNDS = {
  minX: 780,
  maxX: 1175,
  minY: 532,
  maxY: 678,
  mirrorBaseCenterX: 1228,
  mirrorBaseCenterY: 612,
  minDistFromMirrorBase: 136,
} as const;

export function clampCup006StagePos(
  rawX: number,
  rawY: number
): { x: number; y: number } {
  let x = Math.max(
    CUP006_TABLE_BOUNDS.minX,
    Math.min(CUP006_TABLE_BOUNDS.maxX, Number.isFinite(rawX) ? rawX : CUP006_DEFAULT_STAGE_POS.x)
  );
  let y = Math.max(
    CUP006_TABLE_BOUNDS.minY,
    Math.min(CUP006_TABLE_BOUNDS.maxY, Number.isFinite(rawY) ? rawY : CUP006_DEFAULT_STAGE_POS.y)
  );

  // Prevent porcelain saucer from overlapping the antique brass mirror base
  const dx = x - CUP006_TABLE_BOUNDS.mirrorBaseCenterX;
  const dy = y - CUP006_TABLE_BOUNDS.mirrorBaseCenterY;
  const dist = Math.hypot(dx, dy);
  if (dist < CUP006_TABLE_BOUNDS.minDistFromMirrorBase) {
    const ux = dist > 0.001 ? dx / dist : -1;
    const uy = dist > 0.001 ? dy / dist : 0;
    x = Math.max(
      CUP006_TABLE_BOUNDS.minX,
      Math.min(
        CUP006_TABLE_BOUNDS.maxX,
        CUP006_TABLE_BOUNDS.mirrorBaseCenterX + ux * CUP006_TABLE_BOUNDS.minDistFromMirrorBase
      )
    );
    y = Math.max(
      CUP006_TABLE_BOUNDS.minY,
      Math.min(
        CUP006_TABLE_BOUNDS.maxY,
        CUP006_TABLE_BOUNDS.mirrorBaseCenterY + uy * CUP006_TABLE_BOUNDS.minDistFromMirrorBase
      )
    );
  }

  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

export function resolveCup006StagePosFromState(enc: Encounter006State): { x: number; y: number } {
  if (enc.cupPos && typeof enc.cupPos.x === 'number' && typeof enc.cupPos.y === 'number') {
    return clampCup006StagePos(enc.cupPos.x, enc.cupPos.y);
  }
  return { ...CUP006_DEFAULT_STAGE_POS };
}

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
    yawDeg: Number(Math.max(MIRROR006_YAW_MIN, Math.min(MIRROR006_YAW_MAX, rawYawDeg)).toFixed(2)),
    pitchDeg: Number(Math.max(MIRROR006_PITCH_MIN, Math.min(MIRROR006_PITCH_MAX, rawPitchDeg)).toFixed(2)),
    hitYawLimit,
    hitPitchLimit,
  };
}

/**
 * Pure zero-loss mirror drag step accumulator (Part III — Items 21 & 22).
 * Computes angular transform from gesture origin in unified 1920×1080 logical stage coordinates
 * so sequences of tiny pointer movements (`< 0.4°`) never lose travel and match large drags identically.
 */
export function stepMirrorPointerDrag006(input: {
  part: 'base' | 'frame';
  startClientX: number;
  startClientY: number;
  currentClientX: number;
  currentClientY: number;
  startYawDeg: number;
  startPitchDeg: number;
  lastAppliedYawDeg: number;
  lastAppliedPitchDeg: number;
  /** Effective pixels-per-stage-unit scale (rendered mirror width / 260 stage px) */
  stagePixelScale: number;
}): {
  deltaYawDeg: number;
  deltaPitchDeg: number;
  nextAppliedYawDeg: number;
  nextAppliedPitchDeg: number;
  hitLimit: 'min' | 'max' | null;
  shouldApply: boolean;
} {
  const safeScale = Math.max(0.15, input.stagePixelScale);
  const totalStageDx = (input.currentClientX - input.startClientX) / safeScale;
  const totalStageDy = (input.currentClientY - input.startClientY) / safeScale;

  if (input.part === 'base') {
    const rawTargetYaw = input.startYawDeg + totalStageDx * 0.46;
    const clamped = clampMirror006Axes(rawTargetYaw, input.startPitchDeg);
    const deltaYawDeg = clamped.yawDeg - input.lastAppliedYawDeg;
    const shouldApply = Math.abs(deltaYawDeg) >= 0.05;
    return {
      deltaYawDeg: shouldApply ? deltaYawDeg : 0,
      deltaPitchDeg: 0,
      nextAppliedYawDeg: shouldApply ? clamped.yawDeg : input.lastAppliedYawDeg,
      nextAppliedPitchDeg: input.lastAppliedPitchDeg,
      hitLimit: clamped.hitYawLimit,
      shouldApply,
    };
  }

  const rawTargetPitch = input.startPitchDeg + totalStageDy * 0.38;
  const clamped = clampMirror006Axes(input.startYawDeg, rawTargetPitch);
  const deltaPitchDeg = clamped.pitchDeg - input.lastAppliedPitchDeg;
  const shouldApply = Math.abs(deltaPitchDeg) >= 0.05;
  return {
    deltaYawDeg: 0,
    deltaPitchDeg: shouldApply ? deltaPitchDeg : 0,
    nextAppliedYawDeg: input.lastAppliedYawDeg,
    nextAppliedPitchDeg: shouldApply ? clamped.pitchDeg : input.lastAppliedPitchDeg,
    hitLimit: clamped.hitPitchLimit,
    shouldApply,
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

export interface Mirror006PorcelainReflection {
  /** True when the 2.5D reflection ray r = 2(n·v)n - v intercepts the teacup's angular aperture */
  visible: boolean;
  /** 0..1 smooth entry visibility inside the silvered oval glass */
  visibility: number;
  /** Angular deviation in degrees between reflected ray r and mirror->porcelain direction u */
  angularErrorDeg: number;
  /** Reflected ray unit vector r = 2(n·v)n - v */
  reflectedRay: { x: number; y: number; z: number };
  /** Unit direction vector u = normalize(P - M) from mirror glass center to teacup */
  cupDirection: { x: number; y: number; z: number };
  /** True 2.5D spatial distance ||P - M|| (eliminating fixed hardcoded depth; Item 16) */
  distance25D: number;
  /** Apparent angular size scale inside the mirror inversely proportional to ||P - M|| */
  apparentScale: number;
  /** Projected teacup center offset inside the oval glass (SVG units relative to glass center) */
  cupReflectOffsetX: number;
  cupReflectOffsetY: number;
  /** Exact reflected porcelain center and occlusion radii inside mirror SVG coordinates */
  cupGlassCx: number;
  cupGlassCy: number;
  cupOccludeRx: number;
  cupOccludeRy: number;
  /** Unit 3D opening normal nCup of the porcelain vessel */
  cupOpeningNormal: { x: number; y: number; z: number };
  /** Direct observer exposure Dd = max(0, dot(nCup, vd)) */
  directDotDd: number;
  /** Mirror reflected exposure Dr = max(0, dot(nCup, vr)) */
  reflectedDotDr: number;
  /** Independent direct surface representation derived from Dd (Item 17–18) */
  directRender: ReturnType<typeof resolveContrastCup006RenderStateFromDepth>;
  /** Independent reflected surface representation derived from Dr (Item 17–18) */
  reflectedRender: ReturnType<typeof resolveContrastCup006RenderStateFromDepth>;
  /** True when direct view shows exterior while angled mirror simultaneously reveals dark interior/rim */
  complementaryInteriorInMirror: boolean;
}

function normalize3(x: number, y: number, z: number): { x: number; y: number; z: number; len: number } {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len, len };
}

/**
 * Evaluates unified 2.5D reflection geometry (`M`, `E`, `P`, `n`, `v`, `r`, `u`, `||P - M||`) and
 * independent direct (`Dd`) vs reflected (`Dr`) porcelain surface observations for Cup 006
 * (Part III — Items 16–19). Strictly optional; never required to conclude Morning 006.
 */
export function evaluateMirror006PorcelainReflection(input: {
  yawDeg: number;
  pitchDeg: number;
  mirrorStagePos?: { x: number; y: number };
  cupStagePos?: { x: number; y: number };
  cupAngleDeg?: number;
  cupYawDeg?: number;
}): Mirror006PorcelainReflection {
  const { yawDeg, pitchDeg } = clampMirror006Axes(input.yawDeg, input.pitchDeg);
  const mirrorPos = input.mirrorStagePos ?? MIRROR006_DEFAULT_STAGE_POS;
  const cupPos = input.cupStagePos ?? CUP006_DEFAULT_STAGE_POS;
  const cupAngleDeg = typeof input.cupAngleDeg === 'number' ? input.cupAngleDeg : 20;
  const cupYawDeg = typeof input.cupYawDeg === 'number' ? input.cupYawDeg : CUP006_DEFAULT_YAW_DEG;

  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  // 1. Unified 2.5D positions (+X right, +Y up, +Z toward seated observer)
  const M = { x: mirrorPos.x, y: -(mirrorPos.y - 600) + 52, z: 0 }; // default: (1228, 76, 0)
  const E = { x: mirrorPos.x, y: M.y + 56, z: 540 }; // seated observer eye directly before table
  const P = {
    x: cupPos.x,
    y: 18,
    z: Math.max(38, (cupPos.y - 510) * 1.45), // lower on screen (larger y) = closer to observer (+Z)
  };

  // 2. Mirror normal n(yaw, pitch), observer direction v = normalize(E - M), reflected ray r = 2(n·v)n - v
  const n = {
    x: Math.sin(yawRad) * Math.cos(pitchRad),
    y: Math.sin(pitchRad),
    z: Math.cos(yawRad) * Math.cos(pitchRad),
  };
  const v = normalize3(E.x - M.x, E.y - M.y, E.z - M.z);
  const dotNV = n.x * v.x + n.y * v.y + n.z * v.z;
  const r = normalize3(
    2 * dotNV * n.x - v.x,
    2 * dotNV * n.y - v.y,
    2 * dotNV * n.z - v.z
  );

  // 3. Mirror-to-porcelain direction u = normalize(P - M) & true 2.5D distance ||P - M||
  const u = normalize3(P.x - M.x, P.y - M.y, P.z - M.z);
  const distance25D = u.len;
  const referenceDistance = 226.57; // default distance at default cup & mirror positions
  const apparentScale = Number(
    Math.max(0.62, Math.min(1.52, referenceDistance / Math.max(85, distance25D))).toFixed(3)
  );

  const cosErr = Math.max(-1, Math.min(1, r.x * u.x + r.y * u.y + r.z * u.z));
  const angularErrorDeg = Number(((Math.acos(cosErr) * 180) / Math.PI).toFixed(2));

  // Smooth entry into oval glass aperture cone (slightly broader when cup moves closer)
  const coneInner = 11 * Math.min(1.18, Math.max(0.88, apparentScale));
  const coneOuter = 24 * Math.min(1.18, Math.max(0.88, apparentScale));
  const visibility = Number((1 - smoothstep01(coneInner, coneOuter, angularErrorDeg)).toFixed(3));
  const visible = visibility >= 0.18;

  // Project horizontal & vertical angular delta into oval glass space so reflected cup glides with mirror rotation
  const rayAzimuth = Math.atan2(r.x, Math.max(0.01, r.z));
  const cupAzimuth = Math.atan2(u.x, Math.max(0.01, u.z));
  const rayElevation = Math.asin(Math.max(-1, Math.min(1, r.y)));
  const cupElevation = Math.asin(Math.max(-1, Math.min(1, u.y)));

  const dAzDeg = ((cupAzimuth - rayAzimuth) * 180) / Math.PI;
  const dElDeg = ((cupElevation - rayElevation) * 180) / Math.PI;

  const cupReflectOffsetX = Number(Math.max(-36, Math.min(36, dAzDeg * 1.15)).toFixed(2));
  const cupReflectOffsetY = Number(Math.max(-44, Math.min(44, -dElDeg * 1.35 + 10)).toFixed(2));
  const cupGlassCx = Number((MIRROR006_GLASS_CX + cupReflectOffsetX).toFixed(2));
  const cupGlassCy = Number((MIRROR006_GLASS_CY + cupReflectOffsetY).toFixed(2));
  const cupOccludeRx = Number((25 * apparentScale).toFixed(2));
  const cupOccludeRy = Number((24 * apparentScale).toFixed(2));

  // 4. Independent direct vs reflected surface perspectives via cup opening normal nCup (Items 17–18 & Portal I Item 1)
  const normAngle = ((cupAngleDeg % 360) + 360) % 360;
  const depthTilt = (1 - Math.cos((normAngle * Math.PI) / 180)) / 2;
  const cupYawRad = (cupYawDeg * Math.PI) / 180;
  const nCup = normalize3(
    Math.sin(cupYawRad) * (1 - 0.52 * depthTilt) * 0.8,
    0.56 + 0.26 * (1 - Math.abs(depthTilt - 0.5) * 2),
    -0.36 + 1.24 * depthTilt
  );

  // Direct view direction vd = normalize(E - P) and reflected view direction vr = normalize(M - P)
  const vd = normalize3(E.x - P.x, E.y - P.y, E.z - P.z);
  const vr = normalize3(M.x - P.x, M.y - P.y, M.z - P.z);

  const directDotDd = Number(Math.max(0, nCup.x * vd.x + nCup.y * vd.y + nCup.z * vd.z).toFixed(4));
  const reflectedDotDr = Number(Math.max(0, nCup.x * vr.x + nCup.y * vr.y + nCup.z * vr.z).toFixed(4));

  const directRender = resolveContrastCup006RenderStateFromDepth(directDotDd);
  const reflectedRender = resolveContrastCup006RenderStateFromDepth(reflectedDotDr);
  const complementaryInteriorInMirror =
    visible &&
    directRender.perspective === 'exterior_white' &&
    (reflectedRender.perspective === 'interior_dark' || reflectedRender.perspective === 'rim_contrast');

  return {
    visible,
    visibility,
    angularErrorDeg,
    reflectedRay: {
      x: Number(r.x.toFixed(4)),
      y: Number(r.y.toFixed(4)),
      z: Number(r.z.toFixed(4)),
    },
    cupDirection: {
      x: Number(u.x.toFixed(4)),
      y: Number(u.y.toFixed(4)),
      z: Number(u.z.toFixed(4)),
    },
    distance25D: Number(distance25D.toFixed(2)),
    apparentScale,
    cupReflectOffsetX,
    cupReflectOffsetY,
    cupGlassCx,
    cupGlassCy,
    cupOccludeRx,
    cupOccludeRy,
    cupOpeningNormal: {
      x: Number(nCup.x.toFixed(4)),
      y: Number(nCup.y.toFixed(4)),
      z: Number(nCup.z.toFixed(4)),
    },
    directDotDd,
    reflectedDotDr,
    directRender,
    reflectedRender,
    complementaryInteriorInMirror,
  };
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
  /** Raw anatomical framing fraction (0..1) inside the rendered oval aperture (before porcelain occlusion) */
  foreheadVisibleRatio: number;
  jawVisibleRatio: number;
  /** Fraction (0..1) of in-aperture anatomical points physically occluded by the reflected porcelain (Item 20) */
  foreheadOccludedRatio: number;
  jawOccludedRatio: number;
  /** Effective unobstructed visibility fraction (0..1) used identically by rendering and narrative recognition */
  effectiveForeheadVisibility: number;
  effectiveJawVisibility: number;
  /** Calibrated visibility booleans derived strictly from unobstructed oval-aperture inclusion (>= 0.70) */
  foreheadVisible: boolean;
  jawVisible: boolean;
  bothRegionsObservable: boolean;
  /** 0..1 warm softness after emotional release */
  releaseWarmth: number;
}

function measureRegionOvalAndOcclusion(
  points: ReadonlyArray<readonly [number, number]>,
  portraitX: number,
  portraitY: number,
  portraitSize: number,
  xc: number,
  yc: number,
  rx: number,
  ry: number,
  occluder: { cx: number; cy: number; rx: number; ry: number } | null
): {
  framedRatio: number;
  occludedRatio: number;
  effectiveRatio: number;
} {
  let inside = 0;
  let occluded = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [u, v] = points[i];
    const x = portraitX + u * portraitSize;
    const y = portraitY + v * portraitSize;
    const dx = (x - xc) / rx;
    const dy = (y - yc) / ry;
    if (dx * dx + dy * dy <= 1) {
      inside += 1;
      if (occluder) {
        const odx = (x - occluder.cx) / occluder.rx;
        const ody = (y - occluder.cy) / occluder.ry;
        if (odx * odx + ody * ody <= 1) {
          occluded += 1;
        }
      }
    }
  }
  const framedRatio = Number((inside / points.length).toFixed(4));
  const occludedRatio = Number((occluded / points.length).toFixed(4));
  const effectiveRatio = Number(((inside - occluded) / points.length).toFixed(4));
  return { framedRatio, occludedRatio, effectiveRatio };
}

/**
 * Real oval-aperture reflection evaluator for Cup 006's articulated brass tabletop mirror (Part III — Items 19–23).
 * - Before emotional release (`!visualSoftened`), the face is a single continuous composite portrait whose
 *   serene upper face and contracted lower jaw are ALWAYS present at constant strength (`jawTensionOpacity = 1`).
 * - Horizontal base swivel `yawDeg ∈ [-45, +45]` and vertical tilt `pitchDeg ∈ [-25, +25]` only pan the
 *   reflection inside the oval opening; they never fade facial tension in or out.
 * - Separates anatomical framing, spatial occlusion by reflected porcelain inside the glass (Item 20),
 *   and effective visibility so visual presentation and `mirrorJawObserved` share one exact authority.
 */
export function evaluateArticulatedMirror006(input: {
  yawDeg: number;
  pitchDeg: number;
  expression: Encounter006State['mirrorExpression'];
  visualSoftened?: boolean;
  cupStagePos?: { x: number; y: number };
  mirrorStagePos?: { x: number; y: number };
  cupReflection?: Mirror006PorcelainReflection;
}): ArticulatedMirrorStudy006 {
  const { yawDeg, pitchDeg } = clampMirror006Axes(input.yawDeg, input.pitchDeg);
  const visualSoftened = input.visualSoftened ?? input.expression === 'softened_honest';

  // Calibrated reflection shifts inside the oval aperture (centered at 90, 74)
  const reflectPanX = Number((-yawDeg * 0.66).toFixed(2));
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

  // Spatial occlusion by reflected porcelain sitting closer to the mirror than the seated protagonist (Item 20)
  const cupRef =
    input.cupReflection ??
    evaluateMirror006PorcelainReflection({
      yawDeg,
      pitchDeg,
      cupStagePos: input.cupStagePos,
      mirrorStagePos: input.mirrorStagePos,
    });
  const occluder =
    cupRef.visible && cupRef.visibility >= 0.25
      ? {
          cx: cupRef.cupGlassCx,
          cy: cupRef.cupGlassCy,
          rx: cupRef.cupOccludeRx,
          ry: cupRef.cupOccludeRy,
        }
      : null;

  const foreheadMeasure = measureRegionOvalAndOcclusion(
    MIRROR006_FOREHEAD_GRID,
    portraitX,
    portraitY,
    portraitSize,
    MIRROR006_GLASS_CX,
    MIRROR006_GLASS_CY,
    glassRx,
    glassRy,
    occluder
  );
  const jawMeasure = measureRegionOvalAndOcclusion(
    MIRROR006_JAW_GRID,
    portraitX,
    portraitY,
    portraitSize,
    MIRROR006_GLASS_CX,
    MIRROR006_GLASS_CY,
    glassRx,
    glassRy,
    occluder
  );

  const foreheadVisible = foreheadMeasure.effectiveRatio >= MIRROR006_REGION_VISIBILITY_THRESHOLD;
  const jawVisible = jawMeasure.effectiveRatio >= MIRROR006_REGION_VISIBILITY_THRESHOLD;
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
      foreheadVisibleRatio: foreheadMeasure.framedRatio,
      jawVisibleRatio: jawMeasure.framedRatio,
      foreheadOccludedRatio: foreheadMeasure.occludedRatio,
      jawOccludedRatio: jawMeasure.occludedRatio,
      effectiveForeheadVisibility: foreheadMeasure.effectiveRatio,
      effectiveJawVisibility: jawMeasure.effectiveRatio,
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
    foreheadVisibleRatio: foreheadMeasure.framedRatio,
    jawVisibleRatio: jawMeasure.framedRatio,
    foreheadOccludedRatio: foreheadMeasure.occludedRatio,
    jawOccludedRatio: jawMeasure.occludedRatio,
    effectiveForeheadVisibility: foreheadMeasure.effectiveRatio,
    effectiveJawVisibility: jawMeasure.effectiveRatio,
    foreheadVisible,
    jawVisible,
    bothRegionsObservable,
    releaseWarmth: 0,
  };
}

export interface Cup006UnifiedMaterialState {
  axes: ArticulatedMirrorAxes006;
  cupStagePos: { x: number; y: number };
  cupReflection: Mirror006PorcelainReflection;
  mirrorStudy: ArticulatedMirrorStudy006;
  directRender: ReturnType<typeof resolveContrastCup006RenderStateFromDepth>;
  reflectedRender: ReturnType<typeof resolveContrastCup006RenderStateFromDepth>;
}

/**
 * Single authoritative material evaluation for Cup 006 (Portal I Consolidation — Item 1):
 * unifies direct porcelain presentation (`directRender`), reflected porcelain presentation
 * (`reflectedRender`), and articulated mirror anatomical visibility (`mirrorStudy`) from
 * effective tabletop position, cup orientation/inclination, observer direction, and mirror axes.
 */
export function evaluateCup006UnifiedMaterialState(
  enc: Encounter006State,
  options?: {
    visualSoftened?: boolean;
    mirrorStagePos?: { x: number; y: number };
    cupStagePos?: { x: number; y: number };
  }
): Cup006UnifiedMaterialState {
  const axes = resolveMirror006AxesFromState(enc);
  const cupStagePos = options?.cupStagePos ?? resolveCup006StagePosFromState(enc);
  const mirrorStagePos = options?.mirrorStagePos ?? MIRROR006_DEFAULT_STAGE_POS;
  const cupReflection = evaluateMirror006PorcelainReflection({
    yawDeg: axes.yawDeg,
    pitchDeg: axes.pitchDeg,
    mirrorStagePos,
    cupStagePos,
    cupAngleDeg: enc.cupAngle,
    cupYawDeg: enc.cupYawDeg,
  });
  const mirrorStudy = evaluateArticulatedMirror006({
    yawDeg: axes.yawDeg,
    pitchDeg: axes.pitchDeg,
    expression: enc.mirrorExpression,
    visualSoftened: options?.visualSoftened,
    mirrorStagePos,
    cupStagePos,
    cupReflection,
  });

  return {
    axes,
    cupStagePos,
    cupReflection,
    mirrorStudy,
    directRender: cupReflection.directRender,
    reflectedRender: cupReflection.reflectedRender,
  };
}

/**
 * Shared recognition evaluator for Cup 006 (Portal I Consolidation — Items 1 & 2).
 * Invoked identically by `adjustMirrorAxesIn006`, `moveContrastCupIn006`, and `rotateContrastCupIn006`
 * so removing porcelain occlusion or updating the direct porcelain surface immediately updates
 * `mirrorJawObserved` and `observedCupPerspectives` without requiring redundant follow-up gestures.
 */
export function evaluateCup006Recognition(
  candidateEnc: Encounter006State,
  options?: {
    recordDirectCupPerspective?: boolean;
    previousDirectPerspective?: ContrastCupPerspective006;
  }
): {
  unified: Cup006UnifiedMaterialState;
  nextObservedCupPerspectives: ContrastCupPerspective006[] | undefined;
  contrastReallyObserved: boolean;
  nextMirrorJawObserved: boolean;
  mirrorReallyObserved: boolean;
  jawNewlyObserved: boolean;
  nextMirrorAngle: number;
} {
  const unified = evaluateCup006UnifiedMaterialState(candidateEnc);
  const { axes, mirrorStudy, directRender } = unified;

  let nextObservedCupPerspectives = candidateEnc.observedCupPerspectives;
  if (options?.recordDirectCupPerspective) {
    const seedPerspective = options.previousDirectPerspective ?? directRender.perspective;
    const seenBase =
      candidateEnc.observedCupPerspectives && candidateEnc.observedCupPerspectives.length > 0
        ? candidateEnc.observedCupPerspectives
        : [seedPerspective];
    nextObservedCupPerspectives = seenBase.includes(directRender.perspective)
      ? seenBase
      : [...seenBase, directRender.perspective];
  }

  const nextMirrorJawObserved =
    Boolean(candidateEnc.mirrorJawObserved) ||
    mirrorStudy.bothRegionsObservable ||
    mirrorStudy.perspective === 'softened_whole';
  const jawNewlyObserved = !Boolean(candidateEnc.mirrorJawObserved) && nextMirrorJawObserved;

  const normalizedSereneAngle =
    (((Math.round(32 + axes.yawDeg * 0.35 - (axes.pitchDeg - MIRROR006_PITCH_INITIAL) * 0.4) % 360) + 360) %
      360);
  const nextMirrorAngle = mirrorStudy.bothRegionsObservable
    ? Math.round(108 + axes.yawDeg * 0.5)
    : normalizedSereneAngle;

  const evaluatedEnc: Encounter006State = {
    ...candidateEnc,
    observedCupPerspectives: nextObservedCupPerspectives,
    mirrorJawObserved: nextMirrorJawObserved,
    mirrorAngle: nextMirrorAngle,
  };
  const insp = isCup006FullInspectionReady(evaluatedEnc);

  return {
    unified,
    nextObservedCupPerspectives,
    contrastReallyObserved: insp.exteriorAndInteriorSeen,
    nextMirrorJawObserved,
    mirrorReallyObserved: insp.mirrorSeen,
    jawNewlyObserved,
    nextMirrorAngle,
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
 * Planning comfort margins for Cup 006 porcelain assistance (Part III — Item 15).
 * Recognition thresholds remain untouched at 0.25 (exterior) and 0.75 (interior).
 */
export const CUP006_ASSIST_EXTERIOR_MAX_DD = 0.2;
export const CUP006_ASSIST_INTERIOR_MIN_DD = 0.8;

export interface Cup006PorcelainAssistPlan {
  targetPerspective: 'exterior_white' | 'interior_dark';
  needsReposition: boolean;
  startPos: { x: number; y: number };
  targetPos: { x: number; y: number };
  repositionDistancePx: number;
  targetAngleDeg: number;
  angleDeltaDeg: number;
  expectedDirectDotDd: number;
}

function normalizeAngle006(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function shortestSignedDelta006(fromDeg: number, toDeg: number): number {
  return ((normalizeAngle006(toDeg) - normalizeAngle006(fromDeg) + 540) % 360) - 180;
}

function satisfiesCup006AssistComfort(
  target: 'exterior_white' | 'interior_dark',
  unified: Cup006UnifiedMaterialState
): boolean {
  if (target === 'interior_dark') {
    return (
      unified.directRender.perspective === 'interior_dark' &&
      unified.cupReflection.directDotDd >= CUP006_ASSIST_INTERIOR_MIN_DD
    );
  }
  return (
    unified.directRender.perspective === 'exterior_white' &&
    unified.cupReflection.directDotDd <= CUP006_ASSIST_EXTERIOR_MAX_DD
  );
}

function findBestComfortableAngleAtPos006(
  enc: Encounter006State,
  pos: { x: number; y: number },
  target: 'exterior_white' | 'interior_dark',
  stepDeg = 2
): { angleDeg: number; deltaDeg: number; directDotDd: number } | null {
  const curNorm = normalizeAngle006(enc.cupAngle);
  let best: { angleDeg: number; deltaDeg: number; directDotDd: number; score: number } | null = null;

  for (let deg = 0; deg < 360; deg += stepDeg) {
    const unified = evaluateCup006UnifiedMaterialState(
      { ...enc, cupAngle: deg, cupPos: pos },
      { cupStagePos: pos }
    );
    if (!satisfiesCup006AssistComfort(target, unified)) continue;

    const dd = unified.cupReflection.directDotDd;
    const signedDelta = shortestSignedDelta006(curNorm, deg);
    const absDelta = Math.abs(signedDelta);
    // Margin past comfort boundary (capped so small travel wins once comfortably visible)
    const margin =
      target === 'interior_dark'
        ? Math.min(0.12, dd - CUP006_ASSIST_INTERIOR_MIN_DD)
        : Math.min(0.12, CUP006_ASSIST_EXTERIOR_MAX_DD - dd);
    // Prefer comfortable visibility margin combined with minimal comfortable angular travel
    const score = margin * 8.0 - (absDelta / 180) * 1.4;
    if (!best || score > best.score) {
      best = {
        angleDeg: deg,
        deltaDeg: Number(signedDelta.toFixed(1)),
        directDotDd: dd,
        score,
      };
    }
  }

  return best
    ? { angleDeg: best.angleDeg, deltaDeg: best.deltaDeg, directDotDd: best.directDotDd }
    : null;
}

/**
 * Perspective-aware porcelain assist planner for Cup 006 (Part III — Items 12–16).
 * - Evaluates actual direct exposure via `evaluateCup006UnifiedMaterialState` rather than fixed angles.
 * - Prefers rotating at the player's current porcelain position whenever a comfortable orientation exists.
 * - Only plans a minimal nearby tabletop slide within `CUP006_TABLE_BOUNDS` (respecting mirror clearance)
 *   when the desired surface cannot be comfortably observed from the current position.
 */
export function planCup006PorcelainAssist(enc: Encounter006State): Cup006PorcelainAssistPlan {
  const seen = enc.observedCupPerspectives ?? [];
  const startPos = resolveCup006StagePosFromState(enc);
  const currentUnified = evaluateCup006UnifiedMaterialState(enc, { cupStagePos: startPos });
  const currentPerspective = currentUnified.directRender.perspective;
  const inspection = isCup006FullInspectionReady(enc);

  let targetPerspective: 'exterior_white' | 'interior_dark';
  if (!inspection.interiorSeen && currentPerspective !== 'interior_dark') {
    targetPerspective = 'interior_dark';
  } else if (!inspection.exteriorSeen && currentPerspective !== 'exterior_white') {
    targetPerspective = 'exterior_white';
  } else if (!seen.includes('interior_dark') && currentPerspective !== 'interior_dark') {
    targetPerspective = 'interior_dark';
  } else if (!seen.includes('exterior_white') && currentPerspective !== 'exterior_white') {
    targetPerspective = 'exterior_white';
  } else {
    targetPerspective = currentPerspective === 'interior_dark' ? 'exterior_white' : 'interior_dark';
  }

  // 1. Try current porcelain position first — zero unnecessary repositioning (Item 14)
  const atCurrent = findBestComfortableAngleAtPos006(enc, startPos, targetPerspective, 2);
  if (atCurrent) {
    return {
      targetPerspective,
      needsReposition: false,
      startPos,
      targetPos: startPos,
      repositionDistancePx: 0,
      targetAngleDeg: atCurrent.angleDeg,
      angleDeltaDeg: atCurrent.deltaDeg,
      expectedDirectDotDd: atCurrent.directDotDd,
    };
  }

  // 2. Reposition ONLY when current location cannot comfortably reveal the unobserved surface (Item 15).
  // Search nearest valid tabletop position within legitimate bounds & mirror clearance (never reset to default).
  const probeAngle = targetPerspective === 'interior_dark' ? 180 : 0;
  type Candidate006 = {
    pos: { x: number; y: number };
    dist: number;
    angleDeg: number;
    deltaDeg: number;
    directDotDd: number;
  };
  const bestBox: { current: Candidate006 | null } = { current: null };

  const evaluateCandidatePos = (rawX: number, rawY: number, angleStep: number) => {
    const pos = clampCup006StagePos(rawX, rawY);
    const dist = Math.hypot(pos.x - startPos.x, pos.y - startPos.y);
    const cur = bestBox.current;
    if (cur && dist > cur.dist + 18) return;
    // Fast pre-check at extrema orientation before scanning full angles
    const quick = evaluateCup006UnifiedMaterialState(
      { ...enc, cupAngle: probeAngle, cupPos: pos },
      { cupStagePos: pos }
    );
    const quickLikely =
      targetPerspective === 'interior_dark'
        ? quick.cupReflection.directDotDd >= CUP006_ASSIST_INTERIOR_MIN_DD - 0.04
        : quick.cupReflection.directDotDd <= CUP006_ASSIST_EXTERIOR_MAX_DD + 0.04;
    if (!quickLikely) return;

    const angleMatch = findBestComfortableAngleAtPos006(enc, pos, targetPerspective, angleStep);
    if (!angleMatch) return;

    const latest = bestBox.current;
    if (
      !latest ||
      dist < latest.dist - 0.5 ||
      (Math.abs(dist - latest.dist) <= 0.5 && Math.abs(angleMatch.deltaDeg) < Math.abs(latest.deltaDeg))
    ) {
      bestBox.current = {
        pos,
        dist,
        angleDeg: angleMatch.angleDeg,
        deltaDeg: angleMatch.deltaDeg,
        directDotDd: angleMatch.directDotDd,
      };
    }
  };

  for (let x = CUP006_TABLE_BOUNDS.minX; x <= CUP006_TABLE_BOUNDS.maxX; x += 15) {
    for (let y = CUP006_TABLE_BOUNDS.minY; y <= CUP006_TABLE_BOUNDS.maxY; y += 12) {
      evaluateCandidatePos(x, y, 6);
    }
  }

  if (bestBox.current) {
    const anchor = bestBox.current.pos;
    for (let dx = -15; dx <= 15; dx += 3) {
      for (let dy = -12; dy <= 12; dy += 3) {
        evaluateCandidatePos(anchor.x + dx, anchor.y + dy, 2);
      }
    }
    const finalPick = bestBox.current;
    return {
      targetPerspective,
      needsReposition: true,
      startPos,
      targetPos: finalPick.pos,
      repositionDistancePx: Number(finalPick.dist.toFixed(1)),
      targetAngleDeg: finalPick.angleDeg,
      angleDeltaDeg: finalPick.deltaDeg,
      expectedDirectDotDd: finalPick.directDotDd,
    };
  }

  // Ultimate fallback (should never be reached within CUP006_TABLE_BOUNDS)
  const fallbackPos = { ...CUP006_DEFAULT_STAGE_POS };
  const fallbackAngle =
    findBestComfortableAngleAtPos006(enc, fallbackPos, targetPerspective, 2) ?? {
      angleDeg: probeAngle,
      deltaDeg: Number(shortestSignedDelta006(enc.cupAngle, probeAngle).toFixed(1)),
      directDotDd: evaluateCup006UnifiedMaterialState(
        { ...enc, cupAngle: probeAngle, cupPos: fallbackPos },
        { cupStagePos: fallbackPos }
      ).cupReflection.directDotDd,
    };
  return {
    targetPerspective,
    needsReposition: Math.hypot(fallbackPos.x - startPos.x, fallbackPos.y - startPos.y) > 1,
    startPos,
    targetPos: fallbackPos,
    repositionDistancePx: Number(Math.hypot(fallbackPos.x - startPos.x, fallbackPos.y - startPos.y).toFixed(1)),
    targetAngleDeg: fallbackAngle.angleDeg,
    angleDeltaDeg: fallbackAngle.deltaDeg,
    expectedDirectDotDd: fallbackAngle.directDotDd,
  };
}

/**
 * Computes a geometry-aware rotation delta guiding Cup 006 smoothly to the next UNOBSERVED porcelain perspective
 * using `planCup006PorcelainAssist` (evaluated via `evaluateCup006UnifiedMaterialState`).
 */
export function getNextUnobservedCupAngleDelta006(enc: Encounter006State): number {
  const plan = planCup006PorcelainAssist(enc);
  if (Math.abs(plan.angleDeltaDeg) >= 8) {
    return plan.angleDeltaDeg;
  }
  const curNorm = normalizeAngle006(enc.cupAngle);
  const positiveDelta = (plan.targetAngleDeg - curNorm + 360) % 360;
  return positiveDelta < 12 ? positiveDelta + 90 : positiveDelta;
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
 * Single shared stage anchor for the recurring authorial Medo jar on the café shelf
 * (Portal I Consolidation — Item 7), uniting visible sprite, hit region, and camera focus
 * while eliminating any duplicate decorative shelf jar.
 */
export const RECURRING_MEDO_JAR_STAGE_LAYOUT = {
  leftPx: 534,
  topPx: 312,
  widthPx: 54,
  heightPx: 74,
  focalX: 561,
  focalY: 349,
  cameraScale: 1.48,
} as const;

export interface RecurringAdultChairStageLayout {
  position: ChairPlacementKind009;
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  scale: number;
  rotateDeg: number;
  shadowWidthPx: number;
  focalX: number;
  focalY: number;
  cameraScale: number;
  subtitle: string;
  observationNote: string;
  continuityNote: string;
  ariaLabel: string;
  whisper: string;
}

/**
 * Single shared stage layout for the recurring adult empty chair across mornings
 * (Portal I Consolidation — Item 8), driven directly by `getPersistedChair009Position(world)`
 * so position, orientation, scale, shadow, hit region, and camera focus stay unified.
 */
export function resolveRecurringAdultChairStageLayout(
  world: WorldState
): RecurringAdultChairStageLayout {
  const position = getPersistedChair009Position(world);
  const completed009 = world.dramaturgia.completedEpisodes.includes('009');

  if (position === 'inclinada_janela') {
    return {
      position,
      leftPx: 118,
      topPx: 440,
      widthPx: 142,
      heightPx: 220,
      scale: 0.99,
      rotateDeg: -6,
      shadowWidthPx: 112,
      focalX: 189,
      focalY: 544,
      cameraScale: 1.38,
      subtitle: 'Inclinada para a janela chuvosa',
      observationNote:
        'Encosto alto de madeira escura, ligeiramente voltado para a luz fria da janela, com o assento livre.',
      continuityNote: completed009
        ? 'Permanece inclinada para a janela exatamente como ficou na nona manhã.'
        : 'Permanece voltada de lado para a janela chuvosa do salão.',
      ariaLabel: 'Aproximar e observar a cadeira adulta vazia inclinada para a janela',
      whisper:
        'A cadeira adulta continua levemente inclinada para a janela chuvosa, guardando a posição escolhida.',
    };
  }

  if (position === 'afastada') {
    return {
      position,
      leftPx: 226,
      topPx: 454,
      widthPx: 142,
      heightPx: 220,
      scale: 0.94,
      rotateDeg: 4,
      shadowWidthPx: 102,
      focalX: 297,
      focalY: 556,
      cameraScale: 1.38,
      subtitle: 'Afastada a um passo da mesa',
      observationNote:
        'Encosto alto de madeira escura recuado a um passo discreto do carvalho, deixando a passagem livre.',
      continuityNote: completed009
        ? 'Continua recuada ao lado da mesa na mesma distância escolhida na nona manhã.'
        : 'Continua posta a um passo discreto da mesa.',
      ariaLabel: 'Aproximar e observar a cadeira adulta vazia afastada ao lado da mesa',
      whisper:
        'A cadeira adulta segue afastada a um passo discreto da mesa, respeitando o espaço deixado.',
    };
  }

  return {
    position: 'junto_mesa',
    leftPx: 168,
    topPx: 448,
    widthPx: 142,
    heightPx: 220,
    scale: 1,
    rotateDeg: 0,
    shadowWidthPx: 110,
    focalX: 239,
    focalY: 550,
    cameraScale: 1.38,
    subtitle: 'Junto à mesa de carvalho',
    observationNote:
      'Encosto alto de madeira escura, assento vazio e os pés apoiados nas tábuas do salão.',
    continuityNote: completed009
      ? 'O lugar segue posto ao lado da mesa, sem pressa de ser ocupado.'
      : 'Conserva o mesmo entalhe e a mesma posição junto à mesa.',
    ariaLabel: 'Aproximar e observar a cadeira adulta vazia junto à mesa',
    whisper: completed009
      ? 'A cadeira adulta permanece posta junto à mesa, com o lugar aberto e sem pressa de ser ocupado.'
      : 'A cadeira adulta vazia continua encostada junto à mesa, intacta desde a manhã das duas xícaras.',
  };
}

/**
 * Resolves optional, non-blocking persistent environmental Points of Interest (BLOCO III #17 & Portal I Items 7–10)
 * so previously encountered objects and regions remain quietly observable inside the café
 * without mutating progression, duplicating objects, or creating secondary quests.
 */
export function resolvePersistentCafePOIs(
  world: WorldState,
  episodeId: EpisodeId
): PersistentCafePOIState {
  const completed = new Set(world.dramaturgia.completedEpisodes);

  // Suppress recurring shelf Medo jar when the active morning has its own authorial staging (Cup 003 tabletop, Cup 014 close-up)
  const showMedoShelfJar =
    episodeId !== '003' &&
    episodeId !== '014' &&
    Boolean(world.dramaturgia.medoLabeled || world.encounter003.jarPlacedOnShelf);

  const medoShelfWhisper =
    completed.has('016')
      ? 'Na estante ao fundo, o frasco escuro fechado conserva o rótulo manuscrito “Medo” — o mesmo gesto guardado também lá embaixo.'
      : 'Na estante ao fundo, o frasco escuro fechado com rolha conserva o rótulo manuscrito “Medo” em seu lugar.';

  // Adult chair is narratively authorized once Cup 004 or Cup 009 has established it;
  // omitted on mornings where a scripted interactive adult chair already occupies the scene (004, 009, 010, 015, 017)
  const scriptedChairEpisodes = new Set<EpisodeId>(['004', '009', '010', '015', '017']);
  const showAdultChair =
    !scriptedChairEpisodes.has(episodeId) &&
    episodeId !== '014' &&
    (completed.has('004') || completed.has('009') || Boolean(world.dramaturgia.adultChairPlaced));

  const chairLayout = resolveRecurringAdultChairStageLayout(world);
  const adultChairWhisper = chairLayout.whisper;

  // Cellar door region becomes quietly observable once noticed (after 001/003 or medoLabeled);
  // omitted on mornings whose own interactive door stage controls occupy DOOR_STAGE_RECT (007, 016, 017)
  const scriptedDoorEpisodes = new Set<EpisodeId>(['007', '016', '017']);
  const showCellarDoorRegion =
    !scriptedDoorEpisodes.has(episodeId) &&
    episodeId !== '014' &&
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
 * BLOCO VI (Item 27) & Portal I Consolidation (Items 7, 8, 10):
 * Resolves a camera-focused, non-blocking environmental inspection for persistent café POIs
 * (single shelf Medo jar, persisted adult chair placement, arched cellar door) so the player
 * can observe each object's lived identity and placement without mutating progression or
 * reactivating its original morning's mechanics.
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
        : 'Permanece fechado no mesmo ponto da estante, com o rótulo firme e seco.',
      focalX: RECURRING_MEDO_JAR_STAGE_LAYOUT.focalX,
      focalY: RECURRING_MEDO_JAR_STAGE_LAYOUT.focalY,
      cameraScale: RECURRING_MEDO_JAR_STAGE_LAYOUT.cameraScale,
      preservedLabel: 'Medo',
    };
  }

  if (poiId === 'adult_chair') {
    if (!pois.showAdultChair) return null;
    const chairLayout = resolveRecurringAdultChairStageLayout(world);
    return {
      id: 'adult_chair',
      title: 'Cadeira adulta vazia',
      subtitle: chairLayout.subtitle,
      observationNote: chairLayout.observationNote,
      continuityNote: chairLayout.continuityNote,
      focalX: chairLayout.focalX,
      focalY: chairLayout.focalY,
      cameraScale: chairLayout.cameraScale,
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





