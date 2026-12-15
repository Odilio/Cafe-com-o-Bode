import { Encounter006State, WorldState } from './types';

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

/**
 * Evaluates Cup 004's live visual reflection correspondence in stage space.
 * Strictly separates narrative discovery memory (`enc.cupsCompared`) from the live
 * visual condition (`correspondenceStrength`): pulling the cups apart reduces visual
 * correspondence naturally even if the discovery was already recorded.
 * Never anticipates the familiar trace during disdain (phase 1) or envy (phase 2).
 */
export function evaluateCup004Correspondence(world: WorldState): {
  canRevealFamiliarTrace: boolean;
  distanceBetweenCups: number;
  stageSeparationRatio: number;
  inComparisonRange: boolean;
  /** 0..1 live continuous visual clarity of the shared reflection correspondence */
  correspondenceStrength: number;
} {
  const enc = world.encounter004;
  const playerCup = world.tableObjects.xicara;
  const secondCup = enc.secondCupPos ?? { x: 645, y: 455 };
  const distanceBetweenCups = Math.hypot(secondCup.x - playerCup.x, secondCup.y - playerCup.y);
  const stageSeparationRatio = Number(
    computeCup004StageSeparationRatio(secondCup, playerCup).toFixed(3)
  );

  // Never anticipate the familiar trace during disdain (phase 1) or envy (phase 2)
  const canRevealFamiliarTrace =
    enc.reflectionPhase >= 3 ||
    enc.stepId === 'm004_reflexo_traco' ||
    enc.stepId === 'm004_comparacao' ||
    enc.stepId === 'm004_silencio_livre';

  // Side-by-side comparison range: within 1.48x saucer clearance (rim-to-rim up to ~50px gap)
  const inComparisonRange = stageSeparationRatio <= 1.48;
  if (!canRevealFamiliarTrace) {
    return {
      canRevealFamiliarTrace: false,
      distanceBetweenCups,
      stageSeparationRatio,
      inComparisonRange,
      correspondenceStrength: 0,
    };
  }

  // Smooth live ramp from ratio 2.25 (far apart -> 0) down to 1.05 (flush side-by-side -> 1.0)
  const raw = (2.25 - stageSeparationRatio) / (2.25 - 1.05);
  const clamped = Math.max(0, Math.min(1, raw));
  return {
    canRevealFamiliarTrace: true,
    distanceBetweenCups,
    stageSeparationRatio,
    inComparisonRange,
    correspondenceStrength: Number(clamped.toFixed(2)),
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

export type MirrorPerspective006 = 'serene_forehead' | 'tense_jaw' | 'softened_whole';

export function resolveMirrorPerspective006(
  angleDeg: number,
  expression: Encounter006State['mirrorExpression']
): MirrorPerspective006 {
  if (expression === 'softened_honest') return 'softened_whole';
  const norm = ((angleDeg % 360) + 360) % 360;
  // Tilting mirror into the candid angle (roughly 55..175 or 210..320) exposes the tense jaw beneath the serene forehead
  if ((norm >= 55 && norm <= 175) || (norm >= 210 && norm <= 320)) {
    return 'tense_jaw';
  }
  return 'serene_forehead';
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
 * Computes a gentle tilt delta guiding Cup 006's smudged mirror into the unobserved jaw-revealing angle.
 */
export function getNextUnobservedMirrorAngleDelta006(enc: Encounter006State): number {
  const currentNorm = ((enc.mirrorAngle % 360) + 360) % 360;
  const currentPerspective = resolveMirrorPerspective006(currentNorm, enc.mirrorExpression);
  if (currentPerspective !== 'tense_jaw' && !enc.mirrorJawObserved) {
    const rawDelta = (108 - currentNorm + 360) % 360;
    return rawDelta < 15 ? 48 : rawDelta;
  }
  return 34;
}
