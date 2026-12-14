import { Encounter006State, WorldState } from './types';

/**
 * Evaluates whether Cup 004's two cups are physically near enough (without overlapping)
 * AND the literary phase has reached the familiar trace (never anticipating during disdain/envy).
 */
export function evaluateCup004Correspondence(world: WorldState): {
  canRevealFamiliarTrace: boolean;
  distanceBetweenCups: number;
  inComparisonRange: boolean;
  /** 0..1 continuous visual clarity of the shared reflection correspondence */
  correspondenceStrength: number;
} {
  const enc = world.encounter004;
  const playerCup = world.tableObjects.xicara;
  const secondCup = enc.secondCupPos ?? { x: 640, y: 405 };
  const distanceBetweenCups = Math.hypot(secondCup.x - playerCup.x, secondCup.y - playerCup.y);

  // Never anticipate the familiar trace during disdain (phase 1) or envy (phase 2)
  const canRevealFamiliarTrace =
    enc.reflectionPhase >= 3 ||
    enc.stepId === 'm004_reflexo_traco' ||
    enc.stepId === 'm004_comparacao' ||
    enc.stepId === 'm004_silencio_livre';

  const inComparisonRange = distanceBetweenCups <= 145;
  if (!canRevealFamiliarTrace) {
    return {
      canRevealFamiliarTrace: false,
      distanceBetweenCups,
      inComparisonRange,
      correspondenceStrength: 0,
    };
  }

  // Smooth ramp from 240px down to 110px (non-overlapping side-by-side placement)
  const raw = (240 - distanceBetweenCups) / (240 - 110);
  const clamped = Math.max(0, Math.min(1, raw));
  return {
    canRevealFamiliarTrace: true,
    distanceBetweenCups,
    inComparisonRange,
    correspondenceStrength: enc.cupsCompared ? Math.max(0.88, clamped) : Number(clamped.toFixed(2)),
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
 * (both exterior and interior/rim contrast + mirror reflection), rather than a single arbitrary click.
 */
export function isCup006FullInspectionReady(enc: Encounter006State): {
  exteriorSeen: boolean;
  interiorSeen: boolean;
  exteriorAndInteriorSeen: boolean;
  mirrorSeen: boolean;
  cupPerspectivesSeen: number;
  allComplementarySurfacesSeen: boolean;
} {
  const seen = enc.observedCupPerspectives ?? [];
  const exteriorSeen =
    seen.includes('exterior_white') ||
    seen.includes('rim_contrast') ||
    enc.cupInspected;
  const interiorSeen = seen.includes('interior_dark') || enc.cupInspected;
  const mirrorSeen =
    Boolean(enc.mirrorJawObserved) || enc.mirrorInspected;
  const cupPerspectivesSeen =
    seen.length > 0 ? seen.length : enc.cupInspected ? 2 : 0;
  return {
    exteriorSeen,
    interiorSeen,
    exteriorAndInteriorSeen: exteriorSeen && interiorSeen,
    mirrorSeen,
    cupPerspectivesSeen,
    allComplementarySurfacesSeen: exteriorSeen && interiorSeen && mirrorSeen,
  };
}
