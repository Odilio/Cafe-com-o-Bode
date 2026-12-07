/**
 * Shared lightweight manipulation grammar for Cups 001–010 (§1).
 *
 * Strictly separates visual movement in progress from definitive material
 * transformation on contact/completion — without introducing a physics engine.
 * Works identically for pointer dragging and accessible click / keyboard fallbacks.
 */

export interface LogicalPoint {
  x: number;
  y: number;
}

export interface LogicalRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type ManipulationPhase = 'idle' | 'selected' | 'dragging' | 'committed' | 'cancelled';

export type MaterialTargetKind =
  | 'table'
  | 'cup'
  | 'second_cup'
  | 'sugar_bowl'
  | 'sugar_stain'
  | 'chalkboard_line'
  | 'lamp'
  | 'lock'
  | 'cork'
  | 'kettle_pour_zone';

export type MaterialRelationKind =
  | 'none'
  | 'reposition'
  | 'compare_reflections'
  | 'wipe_stain'
  | 'erase_chalk'
  | 'filter_light'
  | 'uncover_cup'
  | 'cover_cup'
  | 'test_lock'
  | 'load_sugar'
  | 'sweeten_cup'
  | 'stir_cup'
  | 'pour_coffee';

export interface ManipulationTargetArea {
  kind: MaterialTargetKind;
  rect: LogicalRect;
}

export interface ManipulationGesture {
  objectId: string;
  startPos: LogicalPoint;
  currentPos: LogicalPoint;
  phase: ManipulationPhase;
  displacement: number;
  /** True once pointer displacement exceeds dragThreshold, suppressing trailing click events */
  hasDragged: boolean;
  contactTarget: MaterialTargetKind | null;
  contactOverlapRatio: number;
  possibleRelation: MaterialRelationKind;
  /** Tracks whether a single-shot material event already fired during this drag */
  materialCommittedInDrag: boolean;
}

export interface AreaOverlapResult {
  overlapping: boolean;
  overlapArea: number;
  overlapRatio: number;
  centerDist: number;
}

/** Canonical logical tabletop dimensions (matching simulation.ts 1000x750 space) */
export const STAGE_LOGICAL_WIDTH = 1000;
export const STAGE_LOGICAL_HEIGHT = 750;

/** Cup 005 canonical logical stain & napkin contact geometry (0..100 stage % or 0..1000 logical) */
export const CUP005_STAIN_RECT: LogicalRect = {
  minX: 430,
  maxX: 590,
  minY: 420,
  maxY: 540,
};
export const CUP005_NAPKIN_SIZE = { width: 112, height: 82 };

/** Cup 007 canonical detachment threshold for lifting the black porcelain lid off the cup */
export const CUP007_LID_DETACH_THRESHOLD = 54;

/** Cup 007 canonical keyhole contact rect in logical stage coordinates */
export const CUP007_LOCK_RECT: LogicalRect = {
  minX: 455,
  maxX: 555,
  minY: 270,
  maxY: 405,
};

/** Cup 004 default resting coordinates for the second cup beside the player's cup */
export const CUP004_SECOND_CUP_DEFAULT_POS: LogicalPoint = { x: 645, y: 455 };
export const CUP004_COMPARE_CONTACT_DIST = 148;

/** Cup 005 chalkboard segment count per line for authentic region-masked erasing */
export const CUP005_CHALK_SEGMENTS_PER_LINE = 6;

export function rectFromCenter(
  cx: number,
  cy: number,
  width: number,
  height: number
): LogicalRect {
  const hw = width / 2;
  const hh = height / 2;
  return {
    minX: cx - hw,
    maxX: cx + hw,
    minY: cy - hh,
    maxY: cy + hh,
  };
}

export function checkAreaOverlap(a: LogicalRect, b: LogicalRect): AreaOverlapResult {
  const xOverlap = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX));
  const yOverlap = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));
  const overlapArea = xOverlap * yOverlap;
  const areaA = Math.max(1, (a.maxX - a.minX) * (a.maxY - a.minY));
  const areaB = Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY));
  const minArea = Math.min(areaA, areaB);
  const aCx = (a.minX + a.maxX) / 2;
  const aCy = (a.minY + a.maxY) / 2;
  const bCx = (b.minX + b.maxX) / 2;
  const bCy = (b.minY + b.maxY) / 2;
  return {
    overlapping: overlapArea > 0,
    overlapArea,
    overlapRatio: Math.min(1, overlapArea / minArea),
    centerDist: Math.hypot(aCx - bCx, aCy - bCy),
  };
}

export function beginManipulationGesture(
  objectId: string,
  startPos: LogicalPoint
): ManipulationGesture {
  return {
    objectId,
    startPos: { x: startPos.x, y: startPos.y },
    currentPos: { x: startPos.x, y: startPos.y },
    phase: 'selected',
    displacement: 0,
    hasDragged: false,
    contactTarget: null,
    contactOverlapRatio: 0,
    possibleRelation: 'none',
    materialCommittedInDrag: false,
  };
}

export function updateManipulationGesture(
  gesture: ManipulationGesture,
  currentPos: LogicalPoint,
  objectFootprint: { width: number; height: number },
  targets: readonly ManipulationTargetArea[],
  resolveRelation: (target: MaterialTargetKind | null, overlapRatio: number, displacement: number) => MaterialRelationKind,
  dragThreshold = 6
): ManipulationGesture {
  const displacement = Math.hypot(
    currentPos.x - gesture.startPos.x,
    currentPos.y - gesture.startPos.y
  );
  const hasDragged = gesture.hasDragged || displacement >= dragThreshold;
  const objRect = rectFromCenter(
    currentPos.x,
    currentPos.y,
    objectFootprint.width,
    objectFootprint.height
  );

  let bestTarget: MaterialTargetKind | null = null;
  let bestRatio = 0;

  for (const t of targets) {
    const res = checkAreaOverlap(objRect, t.rect);
    if (res.overlapping && res.overlapRatio > bestRatio) {
      bestTarget = t.kind;
      bestRatio = res.overlapRatio;
    }
  }

  const possibleRelation = resolveRelation(bestTarget, bestRatio, displacement);

  return {
    ...gesture,
    currentPos: { x: currentPos.x, y: currentPos.y },
    phase: hasDragged ? 'dragging' : 'selected',
    displacement,
    hasDragged,
    contactTarget: bestTarget,
    contactOverlapRatio: Number(bestRatio.toFixed(3)),
    possibleRelation,
  };
}

export function markGestureMaterialCommitted(
  gesture: ManipulationGesture
): ManipulationGesture {
  return {
    ...gesture,
    materialCommittedInDrag: true,
  };
}

export function completeManipulationGesture(gesture: ManipulationGesture): {
  gesture: ManipulationGesture;
  committed: boolean;
  relation: MaterialRelationKind;
  target: MaterialTargetKind | null;
  wasDrag: boolean;
  displacement: number;
} {
  const committed = gesture.possibleRelation !== 'none';
  return {
    gesture: {
      ...gesture,
      phase: committed ? 'committed' : 'cancelled',
    },
    committed,
    relation: gesture.possibleRelation,
    target: gesture.contactTarget,
    wasDrag: gesture.hasDragged,
    displacement: gesture.displacement,
  };
}

export function cancelManipulationGesture(gesture: ManipulationGesture): ManipulationGesture {
  return {
    ...gesture,
    phase: 'cancelled',
    possibleRelation: 'none',
    contactTarget: null,
    contactOverlapRatio: 0,
  };
}

export interface IncrementalMotionResult {
  nextProgress: number;
  deltaAdded: number;
  stepDistance: number;
  moved: boolean;
  completed: boolean;
}

/**
 * Accumulates motion-based gestures (napkin wiping, chalk erasing, spoon stirring) across
 * multiple small incremental drags while strictly refusing to advance when holding still (§5).
 */
export function accumulateIncrementalMotion(
  currentProgress: number,
  prevPos: LogicalPoint,
  nextPos: LogicalPoint,
  options: {
    inContactArea: boolean;
    distanceForFullProgress: number;
    minStepPx?: number;
    maxSingleStepProgress?: number;
  }
): IncrementalMotionResult {
  const safeCurrent = Math.max(0, Math.min(1, Number.isFinite(currentProgress) ? currentProgress : 0));
  const stepDistance = Math.hypot(nextPos.x - prevPos.x, nextPos.y - prevPos.y);
  const minStep = options.minStepPx ?? 1.5;

  if (!options.inContactArea || stepDistance < minStep) {
    return {
      nextProgress: safeCurrent,
      deltaAdded: 0,
      stepDistance,
      moved: false,
      completed: safeCurrent >= 1,
    };
  }

  const fullDist = Math.max(10, options.distanceForFullProgress);
  const rawDelta = stepDistance / fullDist;
  const maxStep = options.maxSingleStepProgress ?? 0.35;
  const deltaAdded = Math.min(maxStep, rawDelta);
  const nextProgress = Math.min(1, Number((safeCurrent + deltaAdded).toFixed(4)));

  return {
    nextProgress,
    deltaAdded,
    stepDistance,
    moved: true,
    completed: nextProgress >= 0.999,
  };
}
