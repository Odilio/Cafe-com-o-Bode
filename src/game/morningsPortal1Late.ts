import { commitEpisodeConclusion } from './dramaturgia';
import {
  ChoicePresentation,
  ConductionOwner,
  consumeCupLiquidWithReport,
  EncounterBeatView,
  EncounterTransitionResult,
  MIN_DRINKABLE_VOLUME,
  normalizeEmptiedCupState,
  replenishKettleFreshBrew,
  StagingAuthority,
  transferCoffeeFromKettleToCup,
  validateEncounterChoice,
} from './encounterEngine';
import { computeLantern016RigGeometry } from './materialArtSpec';
import { updateNarrativeObject } from './narrativeObjects';
import {
  BodePose,
  CameraFraming,
  CellarShelfItemId016,
  Encounter011State,
  Encounter012State,
  Encounter013State,
  Encounter015State,
  Encounter016DescentView,
  Encounter016State,
  Encounter017State,
  Portal1ObjectId017,
  SugarAfterNoDecision013,
  WorldState,
} from './types';

export type Portal1LateMorningId = '011' | '012' | '013' | '015' | '016' | '017';

export const PORTAL1_LATE_MORNING_IDS: readonly Portal1LateMorningId[] = [
  '011',
  '012',
  '013',
  '015',
  '016',
  '017',
] as const;

export function isPortal1LateMorningId(id: string): id is Portal1LateMorningId {
  return (PORTAL1_LATE_MORNING_IDS as readonly string[]).includes(id);
}

export interface Portal1LateEverydayTopic {
  id: string;
  question: string;
  reply: string;
  pose: BodePose;
}

export const INITIAL_017_RIGID_ROW: Record<Portal1ObjectId017, { x: number; y: number }> = {
  xicara_marcada: { x: 14, y: 54 },
  faca_limpa: { x: 28, y: 54 },
  guardanapo_nao: { x: 43, y: 54 },
  tigela_agua: { x: 58, y: 54 },
  lampiao: { x: 73, y: 54 },
  sal: { x: 86, y: 54 },
};

// ============================================================================
// SPATIAL TARGET ZONES & GEOMETRY HELPERS (011, 012, 015, 016)
// ============================================================================

/**
 * Architectural doorway floor bounds for the Cup 011 animal's body center during drinking
 * (strictly inside the wooden planks of `porta_baixa_animal_011.webp` with zero off-stage clipping).
 */
export const ANIMAL_011_DRINK_STAGE_BOUNDS = {
  leftMin: 56,
  leftMax: 89.5,
  topMin: 56,
  topMax: 82.5,
} as const;

/**
 * Water meniscus contact offset relative to bowl center (`tigela_agua_011.webp`) in 16:9 stage %.
 */
export const BOWL_WATER_CONTACT_OFFSET_011 = {
  dx: 1.0,
  dy: -0.6,
} as const;

export function isValidDoorZone011(pos: { x: number; y: number }): boolean {
  const b = DOOR_ZONE_REACHABLE_BOUNDS_011;
  return pos.x >= b.xMin && pos.x <= b.xMax && pos.y >= b.yMin && pos.y <= b.yMax;
}

export function isValidClothZone011(
  pos: { x: number; y: number },
  enc: Pick<Encounter011State, 'bowlPlacedNearDoor' | 'bowlPos' | 'bowlFloorPos'>
): boolean {
  // The clean cloth sits beside the bowl on the doorway wooden floor (the animal's muzzle
  // anchors to the water bowl, not the cloth, so the cloth may rest right beside an edge bowl).
  const inDoorFloor = pos.x >= 46 && pos.x <= 92 && pos.y >= 62 && pos.y <= 92;
  if (!inDoorFloor) return false;
  const bowlRef = enc.bowlFloorPos ?? enc.bowlPos;
  if (enc.bowlPlacedNearDoor && bowlRef) {
    const dx = pos.x - bowlRef.x;
    const dy = pos.y - bowlRef.y;
    return Math.hypot(dx, dy) <= 22;
  }
  return true;
}

export type Animal011SpriteKey =
  | 'sombra'
  | 'defesa'
  | 'observando'
  | 'aproximando'
  | 'bebendo';

/**
 * Common transparent RGBA canvas shared by all 5 normalized Cup 011 undefined-animal sprites
 * (BLOCO I — Items 1 & 2). Aspect ratio 4:3 matches 21.6% × 28.8% on the 16:9 doorway stage.
 */
export const ANIMAL_011_CANVAS = {
  width: 640,
  height: 480,
  stageWidthPct: 21.6,
  stageHeightPct: 28.8,
} as const;

export interface Animal011AnatomicalAnchors {
  /** Normalized 0..1 forepaw ground support on the wooden floorboard (locked across all 5 sprites) */
  pawSupport: { x: number; y: number };
  /** Normalized 0..1 visible body vertical span */
  bodyHeight: number;
  /** Normalized 0..1 eye gaze region */
  eyeRegion: { x: number; y: number };
  /** Normalized 0..1 snout / blunt muzzle tip */
  muzzlePos: { x: number; y: number };
  /** Normalized 0..1 mouth/muzzle contact point against the offered water meniscus */
  waterContactPoint: { x: number; y: number };
}

/**
 * Internal anatomical reference anchors (never rendered as debug UI) derived from the
 * normalized 640×480 RGBA sprites so posture transitions preserve scale, ground support,
 * and exact muzzle-to-bowl contact during consumption.
 */
export const ANIMAL_011_ANCHORS: Record<Animal011SpriteKey, Animal011AnatomicalAnchors> = {
  sombra: {
    pawSupport: { x: 0.355, y: 0.854 },
    bodyHeight: 0.704,
    eyeRegion: { x: 0.305, y: 0.34 },
    muzzlePos: { x: 0.17, y: 0.529 },
    waterContactPoint: { x: 0.17, y: 0.56 },
  },
  defesa: {
    pawSupport: { x: 0.35, y: 0.854 },
    bodyHeight: 0.729,
    eyeRegion: { x: 0.295, y: 0.335 },
    muzzlePos: { x: 0.158, y: 0.514 },
    waterContactPoint: { x: 0.158, y: 0.55 },
  },
  observando: {
    pawSupport: { x: 0.34, y: 0.854 },
    bodyHeight: 0.723,
    eyeRegion: { x: 0.278, y: 0.345 },
    muzzlePos: { x: 0.142, y: 0.517 },
    waterContactPoint: { x: 0.142, y: 0.56 },
  },
  aproximando: {
    pawSupport: { x: 0.325, y: 0.854 },
    bodyHeight: 0.719,
    eyeRegion: { x: 0.252, y: 0.39 },
    muzzlePos: { x: 0.103, y: 0.578 },
    waterContactPoint: { x: 0.11, y: 0.62 },
  },
  bebendo: {
    pawSupport: { x: 0.345, y: 0.858 },
    bodyHeight: 0.721,
    eyeRegion: { x: 0.262, y: 0.525 },
    muzzlePos: { x: 0.122, y: 0.648 },
    waterContactPoint: { x: 0.145, y: 0.798 },
  },
};

/**
 * Single authoritative reachable bowl zone derived mathematically from `ANIMAL_011_DRINK_STAGE_BOUNDS`,
 * `ANIMAL_011_ANCHORS.bebendo.waterContactPoint`, `ANIMAL_011_CANVAS`, and `BOWL_WATER_CONTACT_OFFSET_011`
 * (BLOCO II — Item 10). Guarantees that NO bowl position accepted by `isValidDoorZone011` can ever clamp
 * or detach the drinking muzzle from the water meniscus while keeping the floor zone comfortably wide.
 */
export const DOOR_ZONE_REACHABLE_BOUNDS_011 = (() => {
  const drinkAnchor = ANIMAL_011_ANCHORS.bebendo.waterContactPoint;
  const xOffset = BOWL_WATER_CONTACT_OFFSET_011.dx + (0.5 - drinkAnchor.x) * ANIMAL_011_CANVAS.stageWidthPct;
  const yOffset = BOWL_WATER_CONTACT_OFFSET_011.dy + (0.5 - drinkAnchor.y) * ANIMAL_011_CANVAS.stageHeightPct;
  return {
    xMin: Math.ceil(ANIMAL_011_DRINK_STAGE_BOUNDS.leftMin - xOffset),
    xMax: Math.floor(ANIMAL_011_DRINK_STAGE_BOUNDS.leftMax - xOffset),
    yMin: Math.ceil(ANIMAL_011_DRINK_STAGE_BOUNDS.topMin - yOffset),
    yMax: Math.floor(ANIMAL_011_DRINK_STAGE_BOUNDS.topMax - yOffset),
  } as const;
})();

export interface Animal011StagePlacement {
  spriteKey: Animal011SpriteKey;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  scale: number;
  opacity: number;
  /** Architectural doorway shadow concealment stop % from the right edge (0 = uncovered, higher = deeper in jamb shadow) */
  shadowMaskStopPct: number;
  /** Resulting stage % coordinate of the animal's muzzle/water-contact point */
  muzzleStagePos: { x: number; y: number };
  /** Target stage % coordinate of the offered bowl's live water meniscus */
  bowlWaterSurfacePos: { x: number; y: number };
  /** True when placement is physically linked to `activeBowlPos` (approaching / active consumption only) */
  isBowlAnchored: boolean;
}

/**
 * Computes the Cup 011 wounded animal's stage placement in normalized 16:9 doorway coordinates
 * (BLOCO II — Items 9–11):
 * - Uses shared `ANIMAL_011_DRINK_STAGE_BOUNDS` & `ANIMAL_011_ANCHORS` so every accepted bowl
 *   position yields exact zero-gap muzzle-to-water contact during active consumption.
 * - Supports continuous `approachProgress` [0..1] along the floor vector toward the bowl.
 * - Decouples animal placement from the bowl once `consumptionSettled` is true so moving the
 *   bowl after drinking finishes never drags the animal across the room.
 */
export function computeAnimal011StagePlacement(
  stage: 'observing' | 'perceiving_water' | 'defensive_retreat' | 'approaching' | 'consumption',
  activeBowlPos: { x: number; y: number },
  options?: {
    eyesVisible?: boolean;
    /** Continuous [0..1] floor displacement during `approaching` (defaults to 0.56) */
    approachProgress?: number;
    /** True once drinking has completed & settled — decouples the resting animal from later bowl moves */
    consumptionSettled?: boolean;
  }
): Animal011StagePlacement {
  const widthPct = ANIMAL_011_CANVAS.stageWidthPct;
  const heightPct = ANIMAL_011_CANVAS.stageHeightPct;
  const eyesVisible = options?.eyesVisible ?? stage !== 'defensive_retreat';
  const approachProgress = Math.max(
    0,
    Math.min(1, Number.isFinite(options?.approachProgress) ? options!.approachProgress! : 0.56)
  );
  const consumptionSettled = Boolean(options?.consumptionSettled);

  // Water meniscus contact rim on the right side of the stoneware bowl (`tigela_agua_011.webp`)
  const bowlWaterSurfacePos = {
    x: Number((activeBowlPos.x + BOWL_WATER_CONTACT_OFFSET_011.dx).toFixed(2)),
    y: Number((activeBowlPos.y + BOWL_WATER_CONTACT_OFFSET_011.dy).toFixed(2)),
  };

  // Solve drinking placement so `bebendo.waterContactPoint` lands directly on `bowlWaterSurfacePos`
  const drinkAnchor = ANIMAL_011_ANCHORS.bebendo.waterContactPoint;
  const rawDrinkLeft = bowlWaterSurfacePos.x + (0.5 - drinkAnchor.x) * widthPct;
  const rawDrinkTop = bowlWaterSurfacePos.y + (0.5 - drinkAnchor.y) * heightPct;
  const drinkLeft = Number(
    Math.max(
      ANIMAL_011_DRINK_STAGE_BOUNDS.leftMin,
      Math.min(ANIMAL_011_DRINK_STAGE_BOUNDS.leftMax, rawDrinkLeft)
    ).toFixed(2)
  );
  const drinkTop = Number(
    Math.max(
      ANIMAL_011_DRINK_STAGE_BOUNDS.topMin,
      Math.min(ANIMAL_011_DRINK_STAGE_BOUNDS.topMax, rawDrinkTop)
    ).toFixed(2)
  );

  const thresholdOrigin = { x: 81.2, y: 67.6 };

  let spriteKey: Animal011SpriteKey;
  let leftPct: number;
  let topPct: number;
  let scale: number;
  let opacity: number;
  let shadowMaskStopPct: number;
  let isBowlAnchored = false;

  if (stage === 'consumption') {
    if (consumptionSettled) {
      // Decoupled quiet rest back near the doorway threshold — moving the bowl later never drags the animal
      spriteKey = 'observando';
      leftPct = 79.4;
      topPct = 67.8;
      scale = 0.98;
      opacity = 0.94;
      shadowMaskStopPct = 36;
      isBowlAnchored = false;
    } else {
      spriteKey = 'bebendo';
      leftPct = drinkLeft;
      topPct = drinkTop;
      scale = 1;
      opacity = 1;
      shadowMaskStopPct = 6;
      isBowlAnchored = true;
    }
  } else if (stage === 'approaching') {
    spriteKey = 'aproximando';
    leftPct = Number(
      (thresholdOrigin.x + (drinkLeft - thresholdOrigin.x) * approachProgress).toFixed(2)
    );
    topPct = Number(
      (thresholdOrigin.y + (drinkTop - thresholdOrigin.y) * approachProgress).toFixed(2)
    );
    scale = 1;
    opacity = 0.99;
    shadowMaskStopPct = Math.round(48 - approachProgress * 36);
    isBowlAnchored = true;
  } else if (stage === 'perceiving_water') {
    spriteKey = 'observando';
    leftPct = thresholdOrigin.x;
    topPct = thresholdOrigin.y;
    scale = 0.98;
    opacity = eyesVisible ? 0.96 : 0.46;
    shadowMaskStopPct = 50;
  } else if (stage === 'defensive_retreat') {
    spriteKey = 'defesa';
    leftPct = 85.8;
    topPct = 66.2;
    scale = 0.88;
    opacity = 0.72;
    shadowMaskStopPct = 70;
  } else {
    spriteKey = 'sombra';
    leftPct = 83.4;
    topPct = 66.8;
    scale = 0.96;
    opacity = eyesVisible ? 0.9 : 0.44;
    shadowMaskStopPct = 62;
  }

  const activeAnchor = ANIMAL_011_ANCHORS[spriteKey].waterContactPoint;
  const muzzleStagePos = {
    x: Number((leftPct + (activeAnchor.x - 0.5) * widthPct * scale).toFixed(2)),
    y: Number((topPct + (activeAnchor.y - 0.5) * heightPct * scale).toFixed(2)),
  };

  return {
    spriteKey,
    leftPct,
    topPct,
    widthPct,
    heightPct,
    scale,
    opacity,
    shadowMaskStopPct,
    muzzleStagePos,
    bowlWaterSurfacePos,
    isBowlAnchored,
  };
}

export const SALT_BOUNDARY_X_012 = 54;
export const SALT_CONTACT_THRESHOLD_012 = SALT_BOUNDARY_X_012 - 8; // Leftmost visible scattered salt grains + saucer outer rim
export const SALT_CUP_RADIUS_X_012 = 4.8; // Physical porcelain saucer clearance + leading scattered salt grains
export const SALT_REST_CUP_X_012 = SALT_BOUNDARY_X_012 - SALT_CUP_RADIUS_X_012; // Flush against the dense visible salt ridge
export const CUP012_DEFAULT_X = 28;
export const CUP012_DEFAULT_Y = 79;
export const CUP012_TABLE_BOUNDS = {
  minX: 16,
  maxX: 84,
  minY: 72,
  maxY: 88,
} as const;

export interface SaltContourSample012 {
  saltX: number;
  maxCupX: number;
  contactThresholdX: number;
  /** Unit tangent in 16:9 aspect-balanced coordinates pointing down along the salt ridge */
  tangent: { x: number; y: number };
  /** Unit normal in 16:9 aspect-balanced coordinates pointing right across the salt ridge */
  normal: { x: number; y: number };
}

/**
 * Evaluates the exact rendered S-curved salt spine (`M56 12 Q62 58 53 104 Q48 148 59 188`
 * inside the 108x196 salt layer centered at 54%, 80% on the oak tabletop of the 1600x900 stage)
 * at any tabletop Y%. Guarantees the cup's physical porcelain rim never visually crosses the granular salt contour.
 */
export function evaluateSaltContourAtY012(yPct: number): SaltContourSample012 {
  const y = Math.max(CUP012_TABLE_BOUNDS.minY, Math.min(CUP012_TABLE_BOUNDS.maxY, yPct));
  const yTop = 70.42;
  const yMid = 80.44;
  const yBot = 89.59;
  const widthScale = 6.75 / 112;

  let sx = 56;
  let dsxDy = 0;
  if (y <= yMid) {
    const span = yMid - yTop;
    const u = Math.max(0, Math.min(1, (y - yTop) / span));
    const oneMinus = 1 - u;
    sx = oneMinus * oneMinus * 56 + 2 * oneMinus * u * 62 + u * u * 53;
    const dsxDu = 2 * oneMinus * (62 - 56) + 2 * u * (53 - 62);
    dsxDy = dsxDu / span;
  } else {
    const span = yBot - yMid;
    const u = Math.max(0, Math.min(1, (y - yMid) / span));
    const oneMinus = 1 - u;
    sx = oneMinus * oneMinus * 53 + 2 * oneMinus * u * 48 + u * u * 59;
    const dsxDu = 2 * oneMinus * (48 - 53) + 2 * u * (59 - 48);
    dsxDy = dsxDu / span;
  }

  const saltX = Number((SALT_BOUNDARY_X_012 + (sx - 56) * widthScale).toFixed(2));
  const dSaltXDy = dsxDy * widthScale;
  // Aspect-balanced (16:9) tangent & outward crossing normal
  const rawTx = 16 * dSaltXDy;
  const rawTy = 9;
  const tLen = Math.hypot(rawTx, rawTy) || 1;
  const tx = rawTx / tLen;
  const ty = rawTy / tLen;
  // Normal pointing right (+X) across the salt ridge
  const nx = ty;
  const ny = -tx;

  return {
    saltX,
    maxCupX: Number((saltX - SALT_CUP_RADIUS_X_012).toFixed(2)),
    contactThresholdX: Number((saltX - 8).toFixed(2)),
    tangent: { x: Number(tx.toFixed(4)), y: Number(ty.toFixed(4)) },
    normal: { x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) },
  };
}

export interface Cup012BoundaryMoveResult {
  x: number;
  y: number;
  hitBoundary: boolean;
  contactReached: boolean;
  slidingAlongBoundary: boolean;
  parallelTravel: number;
  perpendicularBlocked: number;
}

/**
 * Resolves a 2D tabletop movement attempt for Cup 012 against the curved salt boundary (Part VI — Items 42–43).
 * - Movement on the allowed left side of the salt line is completely free in 2D.
 * - Pushing horizontally or diagonally into the salt line decomposes the displacement into
 *   perpendicular (arrested flush against the contour + porcelain radius) and parallel
 *   (preserved as smooth sliding along the salt ridge).
 */
export function resolveCup012BoundaryMove(
  prev: { x: number; y: number },
  target: { x: number; y: number }
): Cup012BoundaryMoveResult {
  const clampedTargetY = Math.max(
    CUP012_TABLE_BOUNDS.minY,
    Math.min(CUP012_TABLE_BOUNDS.maxY, target.y)
  );
  const clampedTargetX = Math.max(
    CUP012_TABLE_BOUNDS.minX,
    Math.min(CUP012_TABLE_BOUNDS.maxX, target.x)
  );
  const targetContour = evaluateSaltContourAtY012(clampedTargetY);

  // Free 2D movement on the allowed side of the salt line (including retreating away from the ridge)
  if (clampedTargetX <= targetContour.maxCupX) {
    return {
      x: Number(clampedTargetX.toFixed(1)),
      y: Number(clampedTargetY.toFixed(1)),
      hitBoundary: false,
      contactReached: clampedTargetX >= targetContour.contactThresholdX,
      slidingAlongBoundary: false,
      parallelTravel: 0,
      perpendicularBlocked: 0,
    };
  }

  // Decompose displacement into perpendicular (blocked by salt) vs parallel (slides smoothly along contour)
  const prevContour = evaluateSaltContourAtY012(prev.y);
  const dx = clampedTargetX - prev.x;
  const dy = clampedTargetY - prev.y;
  const vPar = 16 * dx * prevContour.tangent.x + 9 * dy * prevContour.tangent.y;
  const vPerp = 16 * dx * prevContour.normal.x + 9 * dy * prevContour.normal.y;

  const projectedY = Math.max(
    CUP012_TABLE_BOUNDS.minY,
    Math.min(CUP012_TABLE_BOUNDS.maxY, prev.y + (vPar * prevContour.tangent.y) / 9)
  );
  const finalContour = evaluateSaltContourAtY012(projectedY);
  const finalX = finalContour.maxCupX;
  const parallelTravel = Number(Math.abs(projectedY - prev.y).toFixed(2));
  const perpendicularBlocked = Number(
    Math.max(0, clampedTargetX - finalX, vPerp > 0 ? vPerp / 16 : 0).toFixed(2)
  );

  return {
    x: Number(finalX.toFixed(1)),
    y: Number(projectedY.toFixed(1)),
    hitBoundary: true,
    contactReached: true,
    slidingAlongBoundary: parallelTravel >= 0.4,
    parallelTravel,
    perpendicularBlocked,
  };
}

export const KNIFE_SPRITE_GEOMETRY_015 = {
  /** Unified 1600x900 stage reference dimensions matching MorningEncounterView */
  stageWidthPx: 1600,
  stageHeightPx: 900,
  /** Natural dimensions of faca_limpa_015.webp (512x198, aspect 2.5859) */
  naturalWidthPx: 512,
  naturalHeightPx: 198,
  /** Rendered knife wrapper box dimensions in stage pixels (used identically by Portal1LateStageProps) */
  spriteWidthPx: 142,
  spriteHeightPx: 58,
  /** Actual painted image footprint inside 142x58 box with CSS object-contain (142 / (512/198) = 54.91px) */
  renderedImageWidthPx: 142,
  renderedImageHeightPx: 54.91,
  /** Equivalent stage percentage dimensions (142/1600 = 8.875%, 58/900 = 6.444%) */
  widthPct: 8.875,
  heightPct: 6.444,
  restAngleDeg: -8,
  dragAngleDeg: -24,
  cleaningAngleDeg: 14,
  restScale: 1,
  dragScale: 1.08,
  cleaningScale: 0.94,
  /**
   * Honest isotropic contact tolerance in real 1600x900 stage pixels (BLOCO III — Item 19):
   * calibrated to the actual painted steel blade edge + braided hemp cord thickness (~24px)
   * so cutting feels responsive without ever accepting visibly distant cuts.
   */
  cordContactTolerancePx: 24,
  /** Equivalent reference horizontal percentage (24 / 1600 * 100 = 1.5%) */
  cordContactTolerancePct: 1.5,
  /**
   * Normalized local sprite coordinates (-0.5..+0.5 from sprite center) along the painted steel cutting edge
   * of `faca_limpa_015.webp` rendered horizontally mirrored (`scaleX(-1)`) so the handle sits on the right
   * and the steel blade points left directly toward the cord.
   */
  bladeTipLocal: { u: -0.45, v: -0.26 },
  bladeUpperEdgeLocal: { u: -0.36, v: -0.12 },
  bladeEdgeLocal: { u: -0.26, v: 0.03 },
  bladeLowerEdgeLocal: { u: -0.16, v: 0.11 },
  bladeHeelLocal: { u: -0.07, v: 0.15 },
} as const;

export const CORD_ANCHOR_015 = { x: 74, y: 42 } as const;
export const CORD_MAX_LENGTH_015 = 42;

export function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  return Math.hypot(px - projX, py - projY);
}

export interface CordGeometry015 {
  start: { x: number; y: number };
  end: { x: number; y: number };
  controlPoint: { x: number; y: number };
  midpoint: { x: number; y: number };
  /** Exact point at t=0.5 ON the quadratic Bézier cord curve */
  curveMidpoint: { x: number; y: number };
  length: number;
  /** 0 = fully slack, 1 = pulled taut at anchor limit */
  extensionRatio: number;
  isTaut: boolean;
}

/**
 * Samples a point at parameter t in [0, 1] on the quadratic Bézier cord curve.
 */
export function sampleCordCurvePoint015(
  geo: Pick<CordGeometry015, 'start' | 'controlPoint' | 'end'>,
  t: number
): { x: number; y: number } {
  const clampedT = Math.max(0, Math.min(1, t));
  const u = 1 - clampedT;
  return {
    x: Number(
      (
        u * u * geo.start.x +
        2 * u * clampedT * geo.controlPoint.x +
        clampedT * clampedT * geo.end.x
      ).toFixed(2)
    ),
    y: Number(
      (
        u * u * geo.start.y +
        2 * u * clampedT * geo.controlPoint.y +
        clampedT * clampedT * geo.end.y
      ).toFixed(2)
    ),
  };
}

/**
 * Computes continuous rope curvature between cup handle and chair-leg anchor in Cup 015.
 * Slack rope hangs with natural catenary sag; extending the cup straightens the curve progressively.
 */
export function computeCordGeometry015(
  enc: Pick<Encounter015State, 'cupX' | 'cupY' | 'cordCut'>
): CordGeometry015 {
  const start = { x: enc.cupX ?? 38, y: enc.cupY ?? 58 };
  const end = { x: CORD_ANCHOR_015.x, y: CORD_ANCHOR_015.y };
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const extensionRatio = enc.cordCut
    ? 0
    : Math.max(0, Math.min(1, (length - 16) / (CORD_MAX_LENGTH_015 - 16)));
  const sag = enc.cordCut ? 18 : Number(((1 - extensionRatio) * 14).toFixed(2));
  const midpoint = {
    x: Number(((start.x + end.x) / 2).toFixed(1)),
    y: Number(((start.y + end.y) / 2).toFixed(1)),
  };
  const controlPoint = {
    x: midpoint.x,
    y: Number((midpoint.y + sag).toFixed(1)),
  };
  const curveMidpoint = sampleCordCurvePoint015({ start, controlPoint, end }, 0.5);
  return {
    start,
    end,
    controlPoint,
    midpoint,
    curveMidpoint,
    length: Number(length.toFixed(1)),
    extensionRatio: Number(extensionRatio.toFixed(2)),
    isTaut: !enc.cordCut && length >= CORD_MAX_LENGTH_015 - 2,
  };
}

export interface KnifeTransform015 {
  angleDeg?: number;
  scale?: number;
  localPoint?: { u: number; v: number };
}

/**
 * Transforms a normalized local point on `faca_limpa_015.webp` (-0.5..+0.5 from sprite center)
 * into stage-container percentage coordinates by rotating in true square pixel coordinates
 * matching the `object-contain` rendered image rectangle (142×54.91 px inside 142×58 px on
 * the 1600×900 stage) before projecting back to stage %, matching CSS `rotate()` 1:1.
 */
export function getKnifeBladeContactPoint015(
  knifeCenter: { x: number; y: number },
  transform: KnifeTransform015 = {}
): { x: number; y: number } {
  const angleDeg = transform.angleDeg ?? KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg;
  const scale = transform.scale ?? KNIFE_SPRITE_GEOMETRY_015.dragScale;
  const local = transform.localPoint ?? KNIFE_SPRITE_GEOMETRY_015.bladeEdgeLocal;
  const px = local.u * KNIFE_SPRITE_GEOMETRY_015.renderedImageWidthPx * scale;
  const py = local.v * KNIFE_SPRITE_GEOMETRY_015.renderedImageHeightPx * scale;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rxPx = px * cos - py * sin;
  const ryPx = px * sin + py * cos;
  const dx = (rxPx / KNIFE_SPRITE_GEOMETRY_015.stageWidthPx) * 100;
  const dy = (ryPx / KNIFE_SPRITE_GEOMETRY_015.stageHeightPx) * 100;
  return {
    x: Number((knifeCenter.x + dx).toFixed(2)),
    y: Number((knifeCenter.y + dy).toFixed(2)),
  };
}

/**
 * Inverse transform: returns the knife center required so the rendered blade cutting edge
 * lands precisely on `targetBladePoint` (shared by assist_015_cut_cord and visual alignment).
 */
export function getKnifeCenterForBladePoint015(
  targetBladePoint: { x: number; y: number },
  transform: KnifeTransform015 = {}
): { x: number; y: number } {
  const offset = getKnifeBladeContactPoint015({ x: 0, y: 0 }, transform);
  return {
    x: Number((targetBladePoint.x - offset.x).toFixed(2)),
    y: Number((targetBladePoint.y - offset.y).toFixed(2)),
  };
}

/**
 * Returns 5 sample points spanning the actual painted steel blade edge (tip to heel)
 * in unified 1600×900 stage percentage coordinates.
 */
export function getKnifeBladeRegionPoints015(
  knifeCenter: { x: number; y: number },
  transform: Omit<KnifeTransform015, 'localPoint'> = {}
): Array<{ x: number; y: number }> {
  return [
    getKnifeBladeContactPoint015(knifeCenter, {
      ...transform,
      localPoint: KNIFE_SPRITE_GEOMETRY_015.bladeTipLocal,
    }),
    getKnifeBladeContactPoint015(knifeCenter, {
      ...transform,
      localPoint: KNIFE_SPRITE_GEOMETRY_015.bladeUpperEdgeLocal,
    }),
    getKnifeBladeContactPoint015(knifeCenter, {
      ...transform,
      localPoint: KNIFE_SPRITE_GEOMETRY_015.bladeEdgeLocal,
    }),
    getKnifeBladeContactPoint015(knifeCenter, {
      ...transform,
      localPoint: KNIFE_SPRITE_GEOMETRY_015.bladeLowerEdgeLocal,
    }),
    getKnifeBladeContactPoint015(knifeCenter, {
      ...transform,
      localPoint: KNIFE_SPRITE_GEOMETRY_015.bladeHeelLocal,
    }),
  ];
}

/**
 * Computes isotropic Euclidean pixel distance on the canonical 1600x900 stage.
 */
export function stageDistancePx015(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dxPx = ((a.x - b.x) / 100) * KNIFE_SPRITE_GEOMETRY_015.stageWidthPx;
  const dyPx = ((a.y - b.y) / 100) * KNIFE_SPRITE_GEOMETRY_015.stageHeightPx;
  return Math.hypot(dxPx, dyPx);
}

/**
 * Finds the closest point along the active curved cord interior (t in [0.16, 0.84]) to a given point,
 * evaluating proximity in true isotropic 1600x900 stage pixels (`distancePx`).
 */
export function closestPointOnCordCurve015(
  point: { x: number; y: number },
  geo: Pick<CordGeometry015, 'start' | 'controlPoint' | 'end'>
): { point: { x: number; y: number }; t: number; distance: number; distancePx: number } {
  let bestT = 0.5;
  let bestPoint = sampleCordCurvePoint015(geo, 0.5);
  let bestDistPx = Infinity;
  let bestDistPct = Infinity;
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = 0.16 + (0.68 * i) / steps;
    const sample = sampleCordCurvePoint015(geo, t);
    const dPx = stageDistancePx015(point, sample);
    if (dPx < bestDistPx) {
      bestDistPx = dPx;
      bestDistPct = Math.hypot(point.x - sample.x, point.y - sample.y);
      bestT = t;
      bestPoint = sample;
    }
  }
  return {
    point: bestPoint,
    t: Number(bestT.toFixed(3)),
    distance: Number(bestDistPct.toFixed(2)),
    distancePx: Number(bestDistPx.toFixed(1)),
  };
}

export function isKnifeOnCordZone015(
  knifePos: { x: number; y: number },
  cupPos: { x: number; y: number },
  transform: Omit<KnifeTransform015, 'localPoint'> = {}
): boolean {
  const geo = computeCordGeometry015({ cupX: cupPos.x, cupY: cupPos.y, cordCut: false });
  const bladePoints = getKnifeBladeRegionPoints015(knifePos, transform);
  let minCurveDistPx = Infinity;
  let bestSample = bladePoints[2];
  for (const pt of bladePoints) {
    const hit = closestPointOnCordCurve015(pt, geo);
    if (hit.distancePx < minCurveDistPx) {
      minCurveDistPx = hit.distancePx;
      bestSample = pt;
    }
  }
  // Real 1600x900 pixel-space blade-to-cord verification (<= 34px) while keeping clear of cup & anchor knot
  const distToCupPx = stageDistancePx015(bestSample, cupPos);
  const distToAnchorPx = stageDistancePx015(bestSample, CORD_ANCHOR_015);
  return (
    minCurveDistPx <= KNIFE_SPRITE_GEOMETRY_015.cordContactTolerancePx &&
    distToCupPx >= 52 &&
    distToAnchorPx >= 52
  );
}

/**
 * BLOCO IV (Item 18): Pure cleanup helper invoked whenever an assisted sequence is
 * interrupted by manual interaction, perspective change, pause/departure, or episode change.
 * Clears temporary assisted flags and transient blade angles while strictly preserving
 * legitimate last object coordinates and NEVER reverting completed irreversible actions.
 */
export function clearTemporaryAssistedStates(world: WorldState): WorldState {
  const enc15 = world.encounter015;
  if (!enc15?.knifeAssistedCutting) {
    return world;
  }
  return {
    ...world,
    encounter015: {
      ...enc15,
      knifeAssistedCutting: false,
      knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.restAngleDeg,
    },
  };
}

export interface RectRegion2D {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

// Aligned in normalized painting coordinates (0..100%) to porta_porao.webp (16:9) — ajar doorway & visible stone steps on the right
export const DOOR_THRESHOLD_STEPS_REGION_016: RectRegion2D = {
  xMin: 56,
  xMax: 68,
  yMin: 50,
  yMax: 88,
};

export const DOOR_THRESHOLD_INITIAL_LANTERN_016 = { x: 46, y: 61 } as const;
export const DOOR_THRESHOLD_STEP_TARGET_016 = { x: 62, y: 63 } as const;
export const CELLAR_STEPS_TARGET_016 = { x: 34, y: 72 } as const;

// Aligned in normalized painting coordinates (0..100%) to porao_degraus_016.webp (16:9)
export const STEPS_REGION_016: RectRegion2D = {
  xMin: 14,
  xMax: 56,
  yMin: 56,
  yMax: 95,
};

export const SHELF_REGION_016: RectRegion2D = {
  xMin: 54,
  xMax: 85,
  yMin: 14,
  yMax: 65,
};

export function getStepsRegionForView016(view: Encounter016DescentView): RectRegion2D {
  return view === 'door_threshold' ? DOOR_THRESHOLD_STEPS_REGION_016 : STEPS_REGION_016;
}

export function getStepTargetForView016(view: Encounter016DescentView): { x: number; y: number } {
  return view === 'door_threshold' ? DOOR_THRESHOLD_STEP_TARGET_016 : CELLAR_STEPS_TARGET_016;
}

// Grounded directly on the painted upper & lower wooden planks of porao_degraus_016.webp
export const SHELF_ITEM_POSITIONS_016: Record<CellarShelfItemId016, { x: number; y: number }> = {
  frasco_medo: { x: 62, y: 20 },
  guardanapo_nao: { x: 75, y: 24 },
  pano_manchado: { x: 63, y: 47 },
  faca_limpa: { x: 74, y: 55 },
};

export type CellarPerceptionStage016 =
  | 'silhouette'
  | 'material_identity'
  | 'detailed_recognition';

export const CELLAR_BEAM_HALF_RADIUS_016 = 138;
export const CELLAR_MATERIAL_IDENTITY_THRESHOLD_016 = 0.28;
export const CELLAR_DETAIL_RECOGNITION_THRESHOLD_016 = 0.48;

export interface LanternFlameOrigin016 {
  /** Unified flame X% (0..100) derived strictly from the transformed painted flame on lamparina_016.webp */
  x: number;
  /** Unified flame Y% (0..100) derived strictly from the transformed painted flame on lamparina_016.webp */
  y: number;
  /** Rendered lantern rig center top% */
  lanternTopPct: number;
  /** Gentle pendulum swing input angle in degrees */
  swingDeg: number;
  /** Applied lantern pendulum swing in radians around the wire bail */
  swingRad: number;
  /** Transformed bail suspension contact point (%) */
  bailX: number;
  bailY: number;
  /** Transformed flat brass base center (%) */
  baseX: number;
  baseY: number;
}

/**
 * Single authoritative flame coordinate calculation for Cup 016 (V43 Part V — Items 23–25).
 * Derives the optical light origin strictly from the real transformed pixel position of the
 * painted flame in `lamparina_016.webp` (240×512) pivoting around its wire bail (`53.64%, 2.15%`),
 * eliminating the ~31 logical pixel vertical divergence while preserving recognition thresholds (0.28 / 0.48).
 */
export function computeLanternFlameOrigin016(
  lanternX: number,
  lanternY: number
): LanternFlameOrigin016 {
  const rig = computeLantern016RigGeometry(lanternX, lanternY);
  const x = Math.max(4, Math.min(96, rig.points.flamePct.x));
  const y = Math.max(8, Math.min(92, rig.points.flamePct.y));
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    lanternTopPct: rig.lanternBoxCenterPct.y,
    swingDeg: rig.swingDeg,
    swingRad: rig.swingRad,
    bailX: rig.points.bailPct.x,
    bailY: rig.points.bailPct.y,
    baseX: rig.points.basePct.x,
    baseY: rig.points.basePct.y,
  };
}

/**
 * V43 Part V (Item 25): Computes the exact `(lanternX, lanternY)` placement whose effective
 * transformed flame origin lands directly on `(targetX, targetY)`, used by assisted demonstrations.
 */
export function solveLanternPositionForFlameTarget016(
  targetX: number,
  targetY: number
): { x: number; y: number } {
  let lx = targetX;
  let ly = targetY;
  for (let iter = 0; iter < 3; iter++) {
    const f = computeLanternFlameOrigin016(lx, ly);
    lx = Math.max(8, Math.min(92, lx + (targetX - f.x)));
    ly = Math.max(12, Math.min(92, ly + (targetY - f.y)));
  }
  return {
    x: Math.round(lx),
    y: Math.round(ly),
  };
}

/**
 * V43 Part VII (Item 31): Explicit editorial registry of authorial pending resolutions.
 * The full external manuscript of the 16th morning is not present in this repository, and the
 * in-repo authorial text (`anatomiaInvisivel.ts`) refers solely to "O pano." without choosing
 * between Cup 002's coffee-stained dark cloth and Cup 011's cloth beside the water bowl.
 * Per editorial discipline, neither existing reference is arbitrarily erased or fabricated.
 */
export const AUTHORIAL_PENDING_RESOLUTIONS = [
  {
    id: 'cup_016_cellar_cloth_origin',
    episodeId: '016',
    status: 'pending_authorial_manuscript_confirmation' as const,
    existingReferences: {
      shelfMeta016: 'O pano escuro manchado de café da manhã da luz forte.',
      inspectCellarShelfItemIn016: 'O pano manchado da tigela de água guarda a marca escura sem vergonha.',
      anatomiaInvisivel: 'O pano.',
    },
    editorialNote:
      'Aguardando conferência no manuscrito autoral integral da décima sexta manhã para confirmar se o pano da prateleira remete exclusivamente à Xícara 002, à Xícara 011 ou a uma condensação simbólica entre ambas.',
  },
] as const;

export function isPointInRegion2D(x: number, y: number, region: RectRegion2D): boolean {
  return x >= region.xMin && x <= region.xMax && y >= region.yMin && y <= region.yMax;
}

export type CellarMaterialKind016 = 'glass' | 'steel' | 'cloth' | 'paper';

export interface CellarMaterialResponse016 {
  materialKind: CellarMaterialKind016;
  /** Signed horizontal direction from flame to object (-1..+1), drives glint side & contact shadow shift */
  flameRelativeDx: number;
  /** Signed vertical direction from flame to object (-1..+1) */
  flameRelativeDy: number;
  /** Specular glint intensity (high & sharp on steel/glass, soft/matte on cloth/paper) */
  specularGlintFactor: number;
  /** Matte surface fold/crease relief emerging before fine detail (strongest on cloth/paper) */
  textureReliefFactor: number;
  /** Directional highlight offset in local pixels (-6..+6) shifting naturally as lantern passes */
  glintShiftPx: number;
  /** Subtle directional contact shadow shift away from flame (-5..+5 px) */
  contactShadowOffsetX: number;
}

export interface CellarObjectReveal016 {
  /** Current local light intensity I(d) = 1 / (1 + (d / r)^2) in [0, 1] strictly from current lantern flame */
  lightIntensity: number;
  /** Alias for visual clarity driven strictly by current lighting (NEVER floored by historical recognition) */
  revealClarity: number;
  /** Aspect-correct 16:9 distance from the unified flame origin to the shelf object */
  aspectDistance: number;
  /** Three continuous perceptual conditions: silhouette -> material_identity -> detailed_recognition */
  perceptionStage: CellarPerceptionStage016;
  /** Continuous material-form reveal factor (glass/cork, cloth folds, blade glint, folded paper) */
  materialIdentityFactor: number;
  /** Continuous fine-detail reveal factor ("Medo" label, dark stain, clean blade/handle, "Não" writing) */
  detailFactor: number;
  /** True strictly when current local light reaches detailed recognition (no SHELF_REGION fallback!) */
  inBeamRange: boolean;
  /** Monotonic historical memory of whether this vestige was already recognized */
  recognized: boolean;
  /** Material-specific optical reaction under the SAME radial lantern flame (Versão 35 — Item 39) */
  materialResponse: CellarMaterialResponse016;
}

const SHELF_ITEM_MATERIAL_KIND_016: Record<CellarShelfItemId016, CellarMaterialKind016> = {
  frasco_medo: 'glass',
  faca_limpa: 'steel',
  pano_manchado: 'cloth',
  guardanapo_nao: 'paper',
};

function computeMaterialResponse016(
  itemId: CellarShelfItemId016,
  lightIntensity: number,
  materialIdentityFactor: number,
  dxPct: number,
  dyPct: number
): CellarMaterialResponse016 {
  const materialKind = SHELF_ITEM_MATERIAL_KIND_016[itemId];
  const flameRelativeDx = Number(Math.max(-1, Math.min(1, dxPct / 24)).toFixed(2));
  const flameRelativeDy = Number(Math.max(-1, Math.min(1, dyPct / 24)).toFixed(2));
  // Glint leans toward the lantern flame (-flameRelativeDx); cast contact shadow shifts away (+flameRelativeDx)
  const glintShiftPx = Number((-flameRelativeDx * 5.5).toFixed(1));
  const contactShadowOffsetX = Number((flameRelativeDx * 4.2).toFixed(1));

  let specularGlintFactor = 0;
  let textureReliefFactor = 0;
  if (materialKind === 'steel') {
    // Narrow steel edge catches light early and crisply under the same radial flame
    specularGlintFactor = Number(
      Math.max(0, Math.min(1, (lightIntensity - 0.14) / 0.34)).toFixed(2)
    );
    textureReliefFactor = Number((materialIdentityFactor * 0.45).toFixed(2));
  } else if (materialKind === 'glass') {
    // Curved dark glass shoulder catches a warm amber contour rim before the parchment label reads
    specularGlintFactor = Number(
      Math.max(0, Math.min(1, (lightIntensity - 0.16) / 0.38)).toFixed(2)
    );
    textureReliefFactor = Number((materialIdentityFactor * 0.58).toFixed(2));
  } else if (materialKind === 'cloth') {
    // Matte folded cloth absorbs specular glare while revealing soft fabric folds early
    specularGlintFactor = Number((materialIdentityFactor * 0.16).toFixed(2));
    textureReliefFactor = Number(
      Math.max(0, Math.min(1, (lightIntensity - 0.15) / 0.34)).toFixed(2)
    );
  } else {
    // Matte folded paper clarifies pale contour & central crease cleanly without metallic shine
    specularGlintFactor = Number((materialIdentityFactor * 0.22).toFixed(2));
    textureReliefFactor = Number(
      Math.max(0, Math.min(1, (lightIntensity - 0.16) / 0.32)).toFixed(2)
    );
  }

  return {
    materialKind,
    flameRelativeDx,
    flameRelativeDy,
    specularGlintFactor,
    textureReliefFactor,
    glintShiftPx,
    contactShadowOffsetX,
  };
}

/**
 * Progressive physical cellar lighting evaluator for Cup 016 (Part VII — Items 45–50 & Versão 35 Item 39).
 * - Uses the unified visual flame origin (`computeLanternFlameOrigin016`).
 * - Measures aspect-correct 16:9 distance `d = sqrt((16 * dx)^2 + (9 * dy)^2)` and smooth
 *   inverse-square falloff `I(d) = 1 / (1 + (d / r)^2)`.
 * - Separates historical memory (`recognized`) strictly from current lighting (`lightIntensity`,
 *   `revealClarity`, `perceptionStage`), so moving the lantern away returns objects to shadow.
 */
export function evaluateCellarObjectReveal016(
  enc: Pick<Encounter016State, 'lanternLit' | 'descentView' | 'lanternX' | 'lanternY' | 'inspectedShelfItems'>,
  itemId: CellarShelfItemId016
): CellarObjectReveal016 {
  const recognized = enc.inspectedShelfItems.includes(itemId);
  if (!enc.lanternLit || (enc.descentView ?? 'table') !== 'cellar_steps') {
    return {
      lightIntensity: 0,
      revealClarity: 0.02,
      aspectDistance: 9999,
      perceptionStage: 'silhouette',
      materialIdentityFactor: 0,
      detailFactor: 0,
      inBeamRange: false,
      recognized,
      materialResponse: computeMaterialResponse016(itemId, 0, 0, 0, 0),
    };
  }
  const flame = computeLanternFlameOrigin016(enc.lanternX, enc.lanternY);
  const pos = SHELF_ITEM_POSITIONS_016[itemId];
  const dx = pos.x - flame.x;
  const dy = pos.y - flame.y;
  const aspectDistance = Math.hypot(16 * dx, 9 * dy);
  const r = CELLAR_BEAM_HALF_RADIUS_016;
  const lightIntensity = Number((1 / (1 + (aspectDistance / r) ** 2)).toFixed(3));
  const revealClarity = Number(Math.max(0.02, lightIntensity).toFixed(2));

  const perceptionStage: CellarPerceptionStage016 =
    lightIntensity >= CELLAR_DETAIL_RECOGNITION_THRESHOLD_016
      ? 'detailed_recognition'
      : lightIntensity >= CELLAR_MATERIAL_IDENTITY_THRESHOLD_016
        ? 'material_identity'
        : 'silhouette';

  const materialIdentityFactor = Number(
    Math.max(0, Math.min(1, (lightIntensity - 0.18) / 0.28)).toFixed(2)
  );
  const detailFactor = Number(
    Math.max(0, Math.min(1, (lightIntensity - 0.42) / 0.28)).toFixed(2)
  );

  return {
    lightIntensity,
    revealClarity,
    aspectDistance: Number(aspectDistance.toFixed(1)),
    perceptionStage,
    materialIdentityFactor,
    detailFactor,
    inBeamRange: lightIntensity >= CELLAR_DETAIL_RECOGNITION_THRESHOLD_016,
    recognized,
    materialResponse: computeMaterialResponse016(itemId, lightIntensity, materialIdentityFactor, dx, dy),
  };
}

export interface CellarPlankShadow016 {
  opacity: number;
  dropPx: number;
  offsetX: number;
}

export interface CellarArchitectureLight016 {
  flame: LanternFlameOrigin016;
  /** Mineral damp masonry response on rear cellar wall (cooler, rougher bounce than wood) */
  stoneWallLight: number;
  /** Damp stone steps grazing luminance */
  stepsLight: number;
  /** Warm matte oak luminance along upper shelf plank (y ~ 26%) */
  upperPlankLight: number;
  /** Warm matte oak luminance along lower shelf plank (y ~ 53%) */
  lowerPlankLight: number;
  /** Vertical shelf frame timber catchlight */
  shelfUprightLight: number;
  /** Directional cast shadow below upper wooden plank driven by flame height & angle */
  upperPlankUndersideShadow: CellarPlankShadow016;
  /** Directional cast shadow below lower wooden plank driven by flame height & angle */
  lowerPlankUndersideShadow: CellarPlankShadow016;
  /** Subtle near-plane stone archway occlusion framing the cellar depth */
  foregroundArchwayOcclusion: number;
}

function sampleRadialCellarLight016(
  flame: LanternFlameOrigin016,
  targetX: number,
  targetY: number,
  radius: number
): number {
  const d = Math.hypot(16 * (targetX - flame.x), 9 * (targetY - flame.y));
  return Number((1 / (1 + (d / radius) ** 2)).toFixed(3));
}

function computePlankUndersideShadow016(
  flame: LanternFlameOrigin016,
  plankCenterX: number,
  plankY: number,
  plankLight: number
): CellarPlankShadow016 {
  // When flame is above or near plank level, wood plank casts a crisp downward shadow underneath;
  // when flame dips well below the plank, the underside receives direct upward warm light so shadow softens.
  const heightAbovePlank = plankY - flame.y; // > 0 when flame is higher on screen (smaller Y%)
  const directionalCast = Math.max(0.18, Math.min(1, 0.56 + heightAbovePlank / 38));
  const opacity = Number(Math.max(0.08, Math.min(0.84, plankLight * 0.92 * directionalCast)).toFixed(2));
  const dropPx = Number(Math.max(8, Math.min(34, 14 + heightAbovePlank * 0.42)).toFixed(1));
  const offsetX = Number(Math.max(-14, Math.min(14, (plankCenterX - flame.x) * 0.45)).toFixed(1));
  return { opacity, dropPx, offsetX };
}

/**
 * Evaluates separated architectural depth layers in Cup 016's cellar using the EXACT SAME
 * computeLanternFlameOrigin016 radial flame origin (Versão 35 — Items 37–38).
 */
export function evaluateCellarArchitectureLight016(
  enc: Pick<Encounter016State, 'lanternLit' | 'descentView' | 'lanternX' | 'lanternY'>
): CellarArchitectureLight016 {
  const flame = computeLanternFlameOrigin016(enc.lanternX, enc.lanternY);
  if (!enc.lanternLit || (enc.descentView ?? 'table') !== 'cellar_steps') {
    return {
      flame,
      stoneWallLight: 0,
      stepsLight: 0,
      upperPlankLight: 0,
      lowerPlankLight: 0,
      shelfUprightLight: 0,
      upperPlankUndersideShadow: { opacity: 0, dropPx: 14, offsetX: 0 },
      lowerPlankUndersideShadow: { opacity: 0, dropPx: 14, offsetX: 0 },
      foregroundArchwayOcclusion: 0.72,
    };
  }
  const stoneWallLight = sampleRadialCellarLight016(flame, 44, 38, 220);
  const stepsLight = sampleRadialCellarLight016(flame, 34, 72, 195);
  const upperPlankLight = sampleRadialCellarLight016(flame, 68, 26, 175);
  const lowerPlankLight = sampleRadialCellarLight016(flame, 68, 53, 175);
  const shelfUprightLight = sampleRadialCellarLight016(flame, 55, 39, 185);
  const archProximity = sampleRadialCellarLight016(flame, 14, 24, 210);
  const foregroundArchwayOcclusion = Number(Math.max(0.32, Math.min(0.84, 0.78 - archProximity * 0.34)).toFixed(2));

  return {
    flame,
    stoneWallLight,
    stepsLight,
    upperPlankLight,
    lowerPlankLight,
    shelfUprightLight,
    upperPlankUndersideShadow: computePlankUndersideShadow016(flame, 68, 26, upperPlankLight),
    lowerPlankUndersideShadow: computePlankUndersideShadow016(flame, 68, 53, lowerPlankLight),
    foregroundArchwayOcclusion,
  };
}

export function isShelfItemIlluminated016(
  enc: Pick<Encounter016State, 'lanternLit' | 'descentView' | 'lanternX' | 'lanternY' | 'shelfIlluminated'> & {
    inspectedShelfItems?: CellarShelfItemId016[];
  },
  itemId: CellarShelfItemId016
): boolean {
  const reveal = evaluateCellarObjectReveal016(
    {
      lanternLit: enc.lanternLit,
      descentView: enc.descentView,
      lanternX: enc.lanternX,
      lanternY: enc.lanternY,
      inspectedShelfItems: enc.inspectedShelfItems ?? [],
    },
    itemId
  );
  return reveal.inBeamRange;
}

// ============================================================================
// INITIAL STATES FOR PORTAL I LATE MORNINGS (011, 012, 013, 015, 016, 017)
// ============================================================================

export function createInitialEncounter011State(): Encounter011State {
  return {
    stepId: 'm011_chegada_marcas',
    framing: 'plano_encontro',
    bodePose: 'direcionar_porta',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    bowlPlacedNearDoor: false,
    clothPlacedBesideBowl: false,
    abruptApproachCount: 0,
    gaveSpace: false,
    animalState: 'watching',
    doorPerspectiveActive: false,
    waterLevel: 1,
    bowlSurface: 'table',
    clothSurface: 'table',
    bowlTablePos: { x: 42.5, y: 75 },
    clothTablePos: { x: 68.5, y: 76 },
    bowlFloorPos: { x: 75, y: 74 },
    clothFloorPos: { x: 84, y: 76 },
    bowlPos: { x: 40, y: 74 },
    clothPos: { x: 56, y: 76 },
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter012State(): Encounter012State {
  return {
    stepId: 'm012_chegada_sal',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    // Salt boundary already exists over the table on arrival (Item 3 — zero mandatory 4-click bar)
    saltSegmentsTraced: 4,
    cupStoppedAtBoundary: false,
    flameStabilized: false,
    matchesLitByBode: false,
    voiceSpokeCalmly: false,
    cupPositionX: CUP012_DEFAULT_X,
    cupPositionY: CUP012_DEFAULT_Y,
    cupOscillationNonce: 0,
    optionalSaltSprinkles: 0,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter013State(): Encounter013State {
  return {
    stepId: 'm013_chegada_acucareiro',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    sugarActionStarted: false,
    bellRung: false,
    napkinNoticed: false,
    sugarDecision: 'none',
    voiceThanked: false,
    sugarSpoonLifted: false,
    spoonPos: { x: 64, y: 74 },
    spoonHasSugar: false,
    sugarInterruptedAtPos: null,
    coffeeSweetenedLater: false,
    bellRingNonce: 0,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter015State(): Encounter015State {
  return {
    stepId: 'm015_chegada_corda',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    pullTestedAgainstCord: false,
    cordCut: false,
    cutBy: 'none',
    cupMovedFreelyAfterCut: false,
    bodePutKnifeAway: false,
    cupX: 38,
    cupY: 58,
    knifePos: { x: 64, y: 74 },
    bodeKnifeStage: 'on_table',
    cordStretchIntensity: 0,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter016State(): Encounter016State {
  return {
    stepId: 'm016_chegada_lampiao',
    framing: 'plano_encontro',
    bodePose: 'direcionar_porta',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    lanternLit: false,
    lanternX: 46,
    lanternY: 62,
    descentView: 'table',
    stepsDescended: 0,
    stepsIlluminated: false,
    shelfIlluminated: false,
    inspectedShelfItems: [],
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter017State(): Encounter017State {
  return {
    stepId: 'm017_chegada_fileira',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    objectPositions: {
      xicara_marcada: { ...INITIAL_017_RIGID_ROW.xicara_marcada },
      faca_limpa: { ...INITIAL_017_RIGID_ROW.faca_limpa },
      guardanapo_nao: { ...INITIAL_017_RIGID_ROW.guardanapo_nao },
      tigela_agua: { ...INITIAL_017_RIGID_ROW.tigela_agua },
      lampiao: { ...INITIAL_017_RIGID_ROW.lampiao },
      sal: { ...INITIAL_017_RIGID_ROW.sal },
    },
    reorganizedCount: 0,
    leftAsIsChosen: false,
    markedCupRotated: false,
    bodeCupRotated: false,
    bodeShiftedAdultChair: false,
    bodeKnifePushedAside: false,
    bodeCupNudgedOutOfLine: false,
    bodeLastAction: 'none',
    adultChairOffsetX: 0,
    smallChairNoticedImmobile: false,
    voiceHeardNotLocked: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export const PORTAL1_LATE_MORNING_EVERYDAY_TOPICS: Record<
  Portal1LateMorningId,
  Portal1LateEverydayTopic[]
> = {
  '011': [
    {
      id: 't011_agua',
      question: 'Ele sempre vem beber aqui?',
      reply: 'Só quando ninguém finge que a ferida já virou enfeite.',
      pose: 'direcionar_porta',
    },
    {
      id: 't011_pano',
      question: 'Por que deixar o pano limpo no chão?',
      reply: 'Para ficar ao alcance de quem sangra, não na mão de quem quer domar.',
      pose: 'olhar_xicara',
    },
  ],
  '012': [
    {
      id: 't012_fosforos',
      question: 'Você acende fósforos só para apagá-los?',
      reply: 'Para lembrar que o fogo também obedece ao instante em que termina.',
      pose: 'olhar_xicara',
    },
    {
      id: 't012_sal',
      question: 'O sal afasta o que está atrás da porta?',
      reply: 'Não. O sal apenas desenha onde começa a mesa e onde começa o resto.',
      pose: 'escuta',
    },
  ],
  '013': [
    {
      id: 't013_sineta',
      question: 'Essa sineta estava no balcão ontem?',
      reply: 'Sempre esteve. Só não tinha quem a ouvisse antes de inventar desculpa.',
      pose: 'repouso',
    },
    {
      id: 't013_acucar',
      question: 'Posso adoçar o café depois?',
      reply: 'Pode. O não de agora não é sentença sobre a manhã inteira.',
      pose: 'olhar_xicara',
    },
  ],
  '015': [
    {
      id: 't015_corda',
      question: 'Quem amarrou a xícara na cadeira?',
      reply: 'O hábito de chamar de vínculo aquilo que apenas impede de andar.',
      pose: 'olhar_xicara',
    },
    {
      id: 't015_faca',
      question: 'A faca volta para a mesa?',
      reply: 'Quando termina o corte limpo, ferramenta descansa guardada.',
      pose: 'repouso',
    },
  ],
  '016': [
    {
      id: 't016_lampiao',
      question: 'O lampião ilumina o porão inteiro?',
      reply: 'Não. Quem ilumina tudo de uma vez costuma esconder o primeiro degrau.',
      pose: 'direcionar_porta',
    },
    {
      id: 't016_prateleira',
      question: 'Os objetos da prateleira são os mesmos daqui?',
      reply: 'A casa inteira conversa pelos mesmos vestígios.',
      pose: 'escuta',
    },
  ],
  '017': [
    {
      id: 't017_cadeira_pequena',
      question: 'Por que a Cadeira Pequena não sai da parede?',
      reply: 'Porque há lugares que não se arrumam empurrando móveis.',
      pose: 'direcionar_porta',
    },
    {
      id: 't017_ordem',
      question: 'Existe uma disposição certa para a mesa?',
      reply: 'Nenhuma. A única falsidade aqui era fingir que a fileira era paz.',
      pose: 'escuta',
    },
  ],
};

// ============================================================================
// BEAT VIEWS (MANUSCRIPT-FAITHFUL LITERARY VOICES — ZERO GAMEPLAY INSTRUCTIONS FROM BODE)
// ============================================================================

interface LateBeatSpec {
  stepId: string;
  beatKind: 'reading_advance' | 'personal_decision' | 'material_action' | 'contemplative_observation';
  conductionOwner?: ConductionOwner;
  autonomousAdvanceChoiceId?: string;
  autonomousDelayMs?: number;
  stagingAuthority?: StagingAuthority;
  speaker: 'O Bode' | 'Você' | null;
  lines: string[];
  bodePose: BodePose;
  framing: 'plano_encontro' | 'plano_aproximado' | 'plano_detalhe' | 'plano_amplo' | 'vista_superior';
  choices: Array<{ id: string; label: string; kind?: 'speech' | 'action'; presentation?: ChoicePresentation }>;
  isFreeLingering: boolean;
}

const LATE_MORNING_TITLES: Record<Portal1LateMorningId, string> = {
  '011': 'O Animal Ferido',
  '012': 'A Raiva que Guardava o Limite',
  '013': 'O Primeiro Não',
  '015': 'A Faca Limpa',
  '016': 'A Luz que Desce',
  '017': 'Antes da Ordem',
};

function toLateBeat(spec: LateBeatSpec, episodeId: Portal1LateMorningId): EncounterBeatView {
  return {
    stepId: spec.stepId,
    movement: 1,
    movementTitle: LATE_MORNING_TITLES[episodeId],
    voiceKind:
      spec.speaker === 'O Bode'
        ? 'bode_speech'
        : spec.speaker === 'Você'
          ? 'protagonist_speech'
          : 'narration',
    speaker: spec.speaker,
    lines: spec.lines,
    bodePose: spec.bodePose,
    recommendedFraming: spec.framing,
    choices: spec.choices.map((c) => ({
      id: c.id,
      label: c.label,
      kind: c.kind ?? 'action',
      presentation: c.presentation,
    })),
    beatKind: spec.beatKind,
    conductionOwner: spec.conductionOwner,
    autonomousAdvanceChoiceId: spec.autonomousAdvanceChoiceId,
    autonomousDelayMs: spec.autonomousDelayMs,
    stagingAuthority: spec.stagingAuthority,
    allowDwellingSilence: !spec.isFreeLingering,
    canManipulateCup: true,
    canAskForCoffee: true,
    canInspectDoor: episodeId === '016' || episodeId === '017',
    showSteamStaircase: false,
    steamForeshadowPulse: false,
    isFreeLingering: spec.isFreeLingering,
  };
}

function getEncounter011Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter011;
  switch (enc.stepId) {
    case 'm011_chegada_marcas':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Três marcas secas e escuras repousam nas tábuas junto à porta baixa entreaberta.',
          'Na fresta, dois olhos claros e a ponta de uma pata observam a sala sem rosnar.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_olhar_tigela',
            label: 'Olhar a tigela de água e o pano limpo',
          },
        ],
        isFreeLingering: false,
      };

    case 'm011_tigela_pano': {
      const ready = enc.bowlPlacedNearDoor && enc.clothPlacedBesideBowl;
      return {
        stepId: enc.stepId,
        beatKind: ready ? 'reading_advance' : 'material_action',
        conductionOwner: ready ? 'environment_event' : 'player_action',
        autonomousAdvanceChoiceId: ready ? 'c011_ir_espaco' : undefined,
        autonomousDelayMs: ready ? 2200 : undefined,
        speaker: ready ? 'O Bode' : null,
        lines: ready
          ? [
              'Deixe a água onde está.',
              'Quem sangra desconfia mais da pressa do que da sede.',
            ]
          : [
              'Sobre a madeira repousam uma tigela rasa de água limpa e um pano dobrado.',
              enc.bowlPlacedNearDoor
                ? 'A tigela já espera perto da soleira baixa; o pano limpo ainda está sobre a mesa.'
                : 'A fresta baixa permanece quieta do outro lado da sala.',
            ],
        bodePose: ready ? 'inclinacao_cabeca' : 'olhar_xicara',
        framing: 'plano_encontro',
        choices: ready
          ? [
              {
                id: 'c011_ir_espaco',
                label: 'Observar a abertura em silêncio',
              },
            ]
          : [
              ...(enc.bowlPlacedNearDoor
                ? []
                : [
                    {
                      id: 'c011_mover_tigela',
                      label: 'Levar a tigela de água para perto da fresta' as const,
                      presentation: 'world_action' as const,
                    },
                  ]),
              ...(enc.clothPlacedBesideBowl
                ? []
                : [
                    {
                      id: 'c011_colocar_pano',
                      label: 'Pousar o pano limpo ao lado da tigela' as const,
                      presentation: 'world_action' as const,
                    },
                  ]),
            ],
        isFreeLingering: false,
      };
    }

    case 'm011_aproximacao_espaco':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: enc.animalState === 'retreated' ? 'O Bode' : null,
        lines:
          enc.animalState === 'retreated'
            ? [
                'Deixe a água onde está.',
                'Quando você avança depressa, ele volta para o escuro sem precisar rosnar.',
              ]
            : [
                'Na soleira úmida, o animal mede em silêncio a distância entre você e a tigela.',
                'A água quieta reflete um fio de luz da sala.',
              ],
        bodePose: enc.animalState === 'retreated' ? 'inclinacao_cabeca' : 'escuta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_recuar_dar_espaco',
            label: 'Voltar para a mesa com o café',
            presentation: 'world_action',
          },
          ...(enc.abruptApproachCount < 2
            ? [
                {
                  id: 'c011_aproximar_brusco',
                  label: 'Aproximar-se depressa da fresta' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
        ],
        isFreeLingering: false,
      };

    case 'm011_animal_bebe': {
      const drinkingNow = enc.animalState === 'drinking';
      return {
        stepId: enc.stepId,
        beatKind: drinkingNow ? 'reading_advance' : 'contemplative_observation',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: drinkingNow ? 'c011_concluir' : undefined,
        autonomousDelayMs: drinkingNow ? 3600 : undefined,
        speaker: drinkingNow ? 'O Bode' : null,
        lines: drinkingNow
          ? [
              'Pare de negar água ao que tentou manter você vivo.',
              'Deixe a água onde está.',
            ]
          : [
              'Quando o salão sossega, o animal desprende-se devagar da sombra e avança pelo assoalho até a tigela.',
              'O focinho aproxima-se em silêncio da borda úmida da cerâmica.',
            ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        // Never allow concluding Cup 011 before autonomous drinking actually completes
        choices: drinkingNow
          ? [
              {
                id: 'c011_concluir',
                label: 'Permanecer à mesa sem apressar nada',
              },
            ]
          : [],
        isFreeLingering: false,
      };
    }

    case 'm011_silencio_livre':
    default:
      return {
        stepId: 'm011_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A tigela ficou pela metade junto à soleira. A respiração atrás da porta segue calma.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter012Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter012;
  switch (enc.stepId) {
    case 'm012_chegada_sal':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'c012_examinar_sal',
        autonomousDelayMs: 2800,
        speaker: null,
        lines: [
          'O Bode risca um fósforo, observa a chama curta e o apaga entre os dedos antes que queime a madeira.',
          'Um fio fino de sal já atravessa a mesa entre a sua xícara e a cadeira vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_examinar_sal',
            label: 'Observar a linha de sal sobre o carvalho',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_tracar_limite':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'O contorno de sal demarca a borda em torno da vela sem fechar a porta nem expulsar ninguém.',
          'A xícara repousa deste lado do risco branco, sob a luz que ainda vacila.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c012_mover_xicara_fronteira',
            label: 'Deslizar a xícara até a linha de sal',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_xicara_fronteira':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'c012_ouvir_bode',
        autonomousDelayMs: 3000,
        speaker: null,
        lines: [
          'A porcelana detém-se rente ao sal; o café oscila um instante e a chama da vela sobe reta.',
          'Atrás da passagem ainda aberta, a voz volta sem gritar: “Eu disse para parar.” “Eu avisei.”',
        ],
        bodePose: 'escuta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_ouvir_bode',
            label: 'Escutar o Bode diante da chama firme',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_chama_firme':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        speaker: 'O Bode',
        lines: [
          'A raiva costuma chegar tarde quando o limite foi ignorado cedo.',
          'Quando o contorno é nítido antes do estrago, o fogo ilumina sem devorar a casa.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_concluir',
            label: 'Deixar a chama firme sobre a mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_silencio_livre':
    default:
      return {
        stepId: 'm012_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'O fio de sal segue intacto entre a xícara e a cadeira. A porta continua aberta sem invasão.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter013Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter013;
  switch (enc.stepId) {
    case 'm013_chegada_acucareiro':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'Sobre a mesa repousam a sineta de latão, o açucareiro e um guardanapo dobrado onde se lê uma só palavra: “Não”.',
          'A manhã parece comum até a mão se estender no gesto automático de sempre.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pegar_acucareiro',
            label: 'Alcançar o açucareiro no gesto habitual',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_gesto_interrompido':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'A colher sobe com açúcar no meio do movimento costumeiro.',
          'Ao alcance da outra mão, a sineta de latão espera em repouso sobre a madeira.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c013_tocar_sineta',
            label: 'Tocar a sineta de latão no meio do gesto',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_silencio_sineta':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'c013_escutar_porta',
        autonomousDelayMs: 2600,
        speaker: 'O Bode',
        lines: [
          'Para ouvir um não antes de justificá-lo.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_escutar_porta',
            label: 'Permanecer no silêncio que a sineta abriu',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_hoje_nao':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        speaker: null,
        lines: [
          '“Hoje não.”',
          'Depois de um instante leve, a voz agradece baixo por não ter precisado explicar o porquê.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pousar_acucareiro',
            label: 'Pousar o açucareiro e deixar o café puro',
            presentation: 'dialogue',
          },
          {
            id: 'c013_usar_depois',
            label: 'Pousar o açucareiro sabendo que poderá usá-lo depois',
            presentation: 'dialogue',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_silencio_livre':
    default:
      return {
        stepId: 'm013_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'O guardanapo escrito “Não” permanece dobrado ao lado da sineta. Nenhum castigo, nenhuma desculpa.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter015Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter015;
  switch (enc.stepId) {
    case 'm015_chegada_corda':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'Uma corda áspera amarra a alça da sua xícara à perna da cadeira adulta vazia.',
          'Sobre a madeira repousa uma faca pequena e limpa. Atrás da porta, a voz pede um corte.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_testar_corda',
            label: 'Puxar a xícara pela mesa',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_tensao_corda':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: 'O Bode',
        lines: [
          'Ferramenta na mesa. Não trono no centro.',
          'Não se destrói a cadeira para soltar a alça.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c015_cortar_corda_jogador',
            label: 'Usar a faca limpa sobre o ponto tenso da corda',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'c015_pedir_ajuda_bode',
            label: 'Pedir ao Bode que corte a corda',
            kind: 'speech',
            presentation: 'dialogue',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_corte_limpo':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          enc.cutBy === 'bode'
            ? 'O Bode segura a faca com precisão calma e separa as fibras num único corte limpo.'
            : 'A lâmina pequena separa as fibras tensas sem ferir a madeira nem ninguém.',
          'As duas pontas caem frouxas sobre a mesa. A cadeira vazia continua inteira no lugar, mas não retém mais a porcelana.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_mover_xicara_livre',
            label: 'Deslizar a xícara solta pela madeira',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_xicara_livre':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: enc.bodePutKnifeAway ? 'reading' : 'bode_action',
        autonomousAdvanceChoiceId: enc.bodePutKnifeAway ? undefined : 'c015_aguardar_faca',
        autonomousDelayMs: enc.bodePutKnifeAway ? undefined : 2200,
        stagingAuthority:
          !enc.bodePutKnifeAway && enc.bodeKnifeStage === 'cleaning' ? 'scene' : undefined,
        speaker: 'O Bode',
        lines: [
          'Ferramenta na mesa. Não trono no centro.',
          'Quando o nó se parte limpo, a lâmina volta a descansar guardada.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: enc.bodePutKnifeAway
          ? [
              {
                id: 'c015_concluir',
                label: 'Segurar a xícara solta em silêncio',
              },
            ]
          : [
              {
                id: 'c015_aguardar_faca',
                label: 'Aguardar o Bode limpar e guardar a faca pequena',
                presentation: 'world_action',
              },
            ],
        isFreeLingering: false,
      };

    case 'm015_silencio_livre':
    default:
      return {
        stepId: 'm015_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A xícara desliza sem resistência. A faca limpa já foi guardada.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter016Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter016;
  const inCellar = (enc.descentView ?? 'table') === 'cellar_steps';
  switch (enc.stepId) {
    case 'm016_chegada_lampiao':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'Um lampião de latão apagado repousa sobre a madeira. Ao fundo, a porta do porão está entreaberta.',
          'O escuro lá embaixo não pede conquista — apenas olhos dispostos a enxergar o que já existe.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_acender_lampiao',
            label: 'Acender o lampião de latão',
            presentation: 'world_action',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_acender_lampiao': {
      const atThreshold = (enc.descentView ?? 'table') === 'door_threshold';
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: atThreshold ? null : 'O Bode',
        lines: atThreshold
          ? [
              'Na soleira da porta entreaberta, o ar fresco do porão sobe devagar sobre a pedra úmida.',
              enc.stepsIlluminated
                ? 'O primeiro degrau aparece firme dentro do círculo baixo de luz.'
                : 'Abaixe o lampião para enxergar o primeiro degrau antes de descer.',
            ]
          : [
              'Mostrando sem mentir.',
              'A luz curta não inventa claridade onde ainda existe pedra úmida.',
            ],
        bodePose: atThreshold ? 'direcionar_porta' : 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: atThreshold
          ? enc.stepsIlluminated
            ? [
                {
                  id: 'c016_descer_degraus',
                  label: 'Descer os primeiros degraus com o lampião',
                  presentation: 'world_action',
                },
              ]
            : [
                {
                  id: 'c016_iluminar_degrau',
                  label: 'Baixar o facho até o primeiro degrau de pedra',
                  presentation: 'world_action',
                },
              ]
          : [
              {
                id: 'c016_aproximar_soleira',
                label: 'Aproximar-se da porta entreaberta com o lampião aceso',
                presentation: 'world_action',
              },
            ],
        isFreeLingering: false,
      };
    }

    case 'm016_descer_degrau':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        speaker: null,
        lines: [
          'A chama baixa ilumina o primeiro degrau de pedra, a poeira fina e a umidade escura descendo para o silêncio.',
          'Na parede de pedra à direita, uma prateleira de madeira aguarda no limite do círculo de luz.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: inCellar
          ? [
              {
                id: 'c016_iluminar_prateleira',
                label: 'Aproximar o lampião da prateleira na parede',
                presentation: 'world_action',
              },
            ]
          : [
              {
                id: 'c016_descer_degraus',
                label: 'Descer até os degraus de pedra',
                presentation: 'world_action',
              },
            ],
        isFreeLingering: false,
      };

    case 'm016_prateleira_porao': {
      const hasRecognizedVestige = enc.inspectedShelfItems.length > 0;
      return {
        stepId: enc.stepId,
        beatKind: hasRecognizedVestige ? 'reading_advance' : 'material_action',
        conductionOwner: hasRecognizedVestige ? 'reading' : 'player_action',
        speaker: inCellar ? null : 'O Bode',
        lines: inCellar
          ? [
              'Na luz morna surgem vestígios guardados sobre a madeira úmida da prateleira.',
              hasRecognizedVestige
                ? 'Nada ali ataca; os degraus de volta à mesa permanecem livres atrás de você.'
                : 'Percorra a prateleira com a luz baixa e reconheça o que já conhece.',
            ]
          : [
              'Conseguir descer sem cuspir em si mesmo.',
              'Mostrando sem mentir.',
            ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: hasRecognizedVestige
          ? [
              {
                id: 'c016_concluir',
                label: inCellar
                  ? 'Subir de volta à mesa com o lampião aceso'
                  : 'Permanecer à mesa com a luz baixa',
                presentation: 'dialogue',
              },
            ]
          : [
              {
                id: 'c016_observar_vestigio',
                label: 'Observar o frasco “Medo” sobre a prateleira iluminada',
                presentation: 'world_action',
              },
            ],
        isFreeLingering: false,
      };
    }

    case 'm016_silencio_livre':
    default:
      return {
        stepId: 'm016_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'Conseguir descer sem cuspir em si mesmo. O lampião segue aceso em fogo baixo.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter017Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter017;
  switch (enc.stepId) {
    case 'm017_chegada_fileira':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'c017_aproximar_mesa',
        autonomousDelayMs: 3000,
        speaker: null,
        lines: [
          'Sobre a mesa, os vestígios das manhãs anteriores estão dispostos numa fileira rígida e simétrica.',
          'A xícara marcada oculta a lasca para longe. Junto à parede, a Cadeira Pequena permanece voltada para a madeira — distinta da cadeira adulta vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_aproximar_mesa',
            label: 'Observar os objetos alinhados sobre a mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_reorganizar_mesa':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        speaker: 'O Bode',
        lines: [
          enc.reorganizedCount > 0
            ? 'Os objetos já não guardam a mesma linha sobre a madeira.'
            : 'O Bode gira devagar a xícara marcada até a lasca aparecer sob a luz da manhã.',
          'Ordem rígida costuma parecer paz apenas para quem ainda teme o quarto escuro.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c017_seguir_xicara_marcada',
            label:
              enc.reorganizedCount > 0
                ? 'Observar a mesa aberta diante da manhã'
                : 'Deixar a mesa como está',
            presentation: 'dialogue',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_xicara_marcada':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'c017_ouvir_voz_porta',
        autonomousDelayMs: 3200,
        speaker: null,
        lines: [
          'O Bode afasta a faca pequena para a borda, quebrando a simetria quieta da fileira.',
          'Junto à parede, a Cadeira Pequena não se move um centímetro.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          ...(enc.markedCupRotated
            ? []
            : [
                {
                  id: 'c017_girar_xicara_marcada',
                  label: 'Girar a xícara marcada para ver a lasca' as const,
                  presentation: 'world_action' as const,
                },
              ]),
          {
            id: 'c017_ouvir_voz_porta',
            label: 'Escutar a voz perto da porta entreaberta',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_cadeiras_e_voz':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        speaker: 'O Bode',
        lines: [
          'Você ainda pensa em grade ou abandono.',
          'O Bode desloca um pouco a cadeira adulta vazia; atrás dela, a porta permanece entreaberta sem tranca.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_concluir',
            label: 'Encerrar a mesa diante da passagem aberta',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_silencio_livre':
    default:
      return {
        stepId: 'm017_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A porta do porão permanece entreaberta. O Espelho do Porão aguarda na câmara de baixo.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

export function getPortal1LateMorningStep(
  world: WorldState,
  episodeId: Portal1LateMorningId
): EncounterBeatView {
  switch (episodeId) {
    case '011':
      return toLateBeat(getEncounter011Step(world), '011');
    case '012':
      return toLateBeat(getEncounter012Step(world), '012');
    case '013':
      return toLateBeat(getEncounter013Step(world), '013');
    case '015':
      return toLateBeat(getEncounter015Step(world), '015');
    case '016':
      return toLateBeat(getEncounter016Step(world), '016');
    case '017':
      return toLateBeat(getEncounter017Step(world), '017');
  }
}

// ============================================================================
// DIRECT TACTILE MANIPULATION ACTIONS (REAL TARGET VALIDATION & NO SHORTCUTS)
// ============================================================================

export function toggleDoorPerspectiveIn011(
  world: WorldState,
  active: boolean
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (Boolean(enc.doorPerspectiveActive) === active) {
    return { world, audioCue: 'none', changed: false };
  }

  const bowlRef = enc.bowlFloorPos ?? enc.bowlPos;
  const clothRef = enc.clothFloorPos ?? enc.clothPos;
  const bowlLiveValid =
    enc.bowlPlacedNearDoor &&
    (enc.bowlSurface ?? 'floor') === 'floor' &&
    Boolean(bowlRef) &&
    isValidDoorZone011(bowlRef!);
  const clothLiveValid =
    enc.clothPlacedBesideBowl &&
    (enc.clothSurface ?? 'floor') === 'floor' &&
    Boolean(clothRef) &&
    isValidClothZone011(clothRef!, {
      bowlPlacedNearDoor: bowlLiveValid,
      bowlPos: bowlRef,
      bowlFloorPos: bowlRef,
    });

  const drinkingAlreadyCompleted =
    enc.animalState === 'drinking' ||
    enc.stepId === 'm011_silencio_livre';

  if (active) {
    // Approaching the low doorway
    if (drinkingAlreadyCompleted) {
      return {
        world: {
          ...world,
          lastObservation:
            'Você se aproxima da soleira baixa; a borda molhada da tigela preserva o sinal quieto da água já bebida.',
          encounter011: {
            ...enc,
            doorPerspectiveActive: true,
            playerProximity: 'near_door',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    // Returning to the doorway while the animal is approaching triggers a coherent defensive retreat
    // without undoing bowl/cloth placements or completed events
    if (enc.gaveSpace && enc.animalState === 'sniffing') {
      return {
        world: {
          ...world,
          lastObservation:
            'Ao voltar para perto da porta durante a aproximação, o animal recolhe o focinho e a pata para dentro da sombra — a tigela e o pano permanecem no lugar, aguardando espaço.',
          encounter011: {
            ...enc,
            doorPerspectiveActive: true,
            playerProximity: 'near_door',
            gaveSpace: false,
            animalState: 'retreated',
            abruptApproachCount: enc.abruptApproachCount + 1,
            bodePose: 'direcionar_porta',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }

    const shouldRetreatOnApproach =
      enc.animalState === 'watching' && (bowlLiveValid || enc.abruptApproachCount > 0);
    return {
      world: {
        ...world,
        lastObservation: shouldRetreatOnApproach
          ? 'Você se abaixa junto à porta baixa; sentindo a presença rente à soleira, o vulto recolhe-se um palmo para dentro da sombra.'
          : 'Você se abaixa à altura da porta baixa entreaberta.',
        encounter011: {
          ...enc,
          doorPerspectiveActive: true,
          playerProximity: 'near_door',
          animalState: shouldRetreatOnApproach ? 'retreated' : enc.animalState,
        },
      },
      audioCue: shouldRetreatOnApproach ? 'wood_creak' : 'none',
      changed: true,
    };
  }

  // Stepping back to the table increases real distance
  if (drinkingAlreadyCompleted) {
    return {
      world: {
        ...world,
        lastObservation: 'Você retorna ao campo da mesa; o animal já bebeu em sossego junto à soleira.',
        encounter011: {
          ...enc,
          doorPerspectiveActive: false,
          playerProximity: 'at_table',
        },
      },
      audioCue: 'none',
      changed: true,
    };
  }

  // If bowl & clean cloth are both properly placed near the door, returning to the table naturally
  // offers space so the animal observes the water and begins approaching
  if (bowlLiveValid && clothLiveValid) {
    return {
      world: {
        ...world,
        lastObservation:
          'Você retorna à mesa e devolve o salão ao silêncio. À distância, o animal observa a água e estende o focinho para perto da tigela.',
        encounter011: {
          ...enc,
          stepId: 'm011_animal_bebe',
          doorPerspectiveActive: false,
          playerProximity: 'at_table',
          gaveSpace: true,
          animalState: 'sniffing',
          waterLevel: enc.waterLevel ?? 1,
          bodePose: 'inclinacao_cabeca',
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      lastObservation:
        enc.animalState === 'retreated'
          ? 'Você retorna ao campo da mesa; com a distância restabelecida, os olhos voltam a espiar pela fresta baixa.'
          : 'Você retorna ao campo da mesa.',
      encounter011: {
        ...enc,
        doorPerspectiveActive: false,
        playerProximity: 'at_table',
        animalState: enc.animalState === 'retreated' ? 'watching' : enc.animalState,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

export function placeWaterBowlIn011(
  world: WorldState,
  dropPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  const alreadyDrank =
    enc.animalState === 'drinking' || enc.stepId === 'm011_silencio_livre';
  if (dropPos) {
    const clamped = {
      x: Math.max(8, Math.min(92, Math.round(dropPos.x))),
      y: Math.max(20, Math.min(94, Math.round(dropPos.y))),
    };
    const inDoorView = Boolean(enc.doorPerspectiveActive);
    if (alreadyDrank) {
      return {
        world: {
          ...world,
          lastObservation:
            'Você ajusta a tigela sem pressa; o animal já bebeu e a calma atrás da fresta permanece intacta.',
          encounter011: {
            ...enc,
            bowlSurface: inDoorView ? 'floor' : enc.bowlSurface ?? 'floor',
            bowlPos: clamped,
            ...(inDoorView ? { bowlFloorPos: clamped } : { bowlTablePos: clamped }),
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };
    }
    if (!isValidDoorZone011(clamped)) {
      const wasPlaced = enc.bowlPlacedNearDoor;
      const nextStep =
        wasPlaced && enc.stepId === 'm011_aproximacao_espaco' && !enc.gaveSpace
          ? 'm011_tigela_pano'
          : enc.stepId;
      return {
        world: {
          ...world,
          lastObservation:
            'A tigela ficou longe da fresta. O animal só alcança a água junto à soleira baixa.',
          encounter011: {
            ...enc,
            stepId: nextStep,
            bowlPlacedNearDoor: false,
            clothPlacedBesideBowl: false,
            bowlSurface: inDoorView ? 'floor' : 'table',
            bowlPos: clamped,
            ...(inDoorView ? { bowlFloorPos: clamped } : { bowlTablePos: clamped }),
          },
        },
        audioCue: 'ceramic',
        changed: wasPlaced,
        rejected: true,
        reason: 'bowl_outside_door_zone',
      };
    }
    const nextStep =
      enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
    const existingClothPos = enc.clothFloorPos ?? enc.clothPos;
    const clothStillValid =
      enc.clothPlacedBesideBowl &&
      (enc.clothSurface ?? 'floor') === 'floor' &&
      Boolean(existingClothPos) &&
      isValidClothZone011(existingClothPos!, {
        bowlPlacedNearDoor: true,
        bowlPos: clamped,
        bowlFloorPos: clamped,
      });
    return {
      world: {
        ...world,
        lastObservation: 'A tigela de água limpa repousa quieta junto à fresta da porta baixa.',
        encounter011: {
          ...enc,
          stepId: nextStep,
          bowlPlacedNearDoor: true,
          clothPlacedBesideBowl: clothStillValid,
          bowlSurface: 'floor',
          bowlFloorPos: clamped,
          bowlPos: clamped,
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  if (enc.bowlPlacedNearDoor && (enc.bowlSurface ?? 'floor') === 'floor') {
    return { world, audioCue: 'none', changed: false };
  }
  const defaultFloorPos = { x: 75, y: 74 };
  const nextStep =
    enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
  return {
    world: {
      ...world,
      lastObservation: 'A tigela de água limpa foi aproximada da abertura da porta baixa.',
      encounter011: {
        ...enc,
        stepId: nextStep,
        bowlPlacedNearDoor: true,
        bowlSurface: 'floor',
        bowlFloorPos: defaultFloorPos,
        bowlPos: defaultFloorPos,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function placeCleanClothIn011(
  world: WorldState,
  dropPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  const alreadyDrank =
    enc.animalState === 'drinking' || enc.stepId === 'm011_silencio_livre';
  if (dropPos) {
    const clamped = {
      x: Math.max(8, Math.min(92, Math.round(dropPos.x))),
      y: Math.max(20, Math.min(94, Math.round(dropPos.y))),
    };
    const inDoorView = Boolean(enc.doorPerspectiveActive);
    if (alreadyDrank) {
      return {
        world: {
          ...world,
          lastObservation:
            'Você ajeita o pano dobrado com cuidado; o que já se acalmou atrás da porta não se perde.',
          encounter011: {
            ...enc,
            clothSurface: inDoorView ? 'floor' : enc.clothSurface ?? 'floor',
            clothPos: clamped,
            ...(inDoorView ? { clothFloorPos: clamped } : { clothTablePos: clamped }),
          },
        },
        audioCue: 'cloth',
        changed: true,
      };
    }
    if (!isValidClothZone011(clamped, enc)) {
      const wasPlaced = enc.clothPlacedBesideBowl;
      const nextStep =
        wasPlaced && enc.stepId === 'm011_aproximacao_espaco' && !enc.gaveSpace
          ? 'm011_tigela_pano'
          : enc.stepId;
      return {
        world: {
          ...world,
          lastObservation:
            'O pano limpo ficou afastado da tigela. Pouse-o ao lado da água, perto da soleira.',
          encounter011: {
            ...enc,
            stepId: nextStep,
            clothPlacedBesideBowl: false,
            clothSurface: inDoorView ? 'floor' : 'table',
            clothPos: clamped,
            ...(inDoorView ? { clothFloorPos: clamped } : { clothTablePos: clamped }),
          },
        },
        audioCue: 'cloth',
        changed: wasPlaced,
        rejected: true,
        reason: 'cloth_outside_valid_zone',
      };
    }
    const nextStep =
      enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
    return {
      world: {
        ...world,
        lastObservation: 'O pano limpo repousa dobrado ao lado da tigela de água, sem pressão.',
        encounter011: {
          ...enc,
          stepId: nextStep,
          clothPlacedBesideBowl: true,
          clothSurface: 'floor',
          clothFloorPos: clamped,
          clothPos: clamped,
        },
      },
      audioCue: 'cloth',
      changed: true,
    };
  }

  if (enc.clothPlacedBesideBowl && (enc.clothSurface ?? 'floor') === 'floor') {
    return { world, audioCue: 'none', changed: false };
  }
  const bowlRef = enc.bowlPlacedNearDoor ? (enc.bowlFloorPos ?? enc.bowlPos ?? { x: 75, y: 74 }) : { x: 75, y: 74 };
  const defaultClothPos = {
    x: Math.max(48, Math.min(86, bowlRef.x + 9)),
    y: Math.max(66, Math.min(88, bowlRef.y + 2)),
  };
  const nextStep =
    enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
  return {
    world: {
      ...world,
      lastObservation: 'O pano limpo repousa ao lado da tigela de água, sem pressão.',
      encounter011: {
        ...enc,
        stepId: nextStep,
        clothPlacedBesideBowl: true,
        clothSurface: 'floor',
        clothFloorPos: defaultClothPos,
        clothPos: defaultClothPos,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export type AnimalPresenceStage011 =
  | 'observing'
  | 'perceiving_water'
  | 'defensive_retreat'
  | 'approaching'
  | 'consumption';

/**
 * Maps live player proximity and bowl/cloth state in Cup 011 to the five organic animal behaviors:
 * perceiving water, defensive retreat, quiet observation, cautious approach, and consumption.
 */
export function evaluateAnimalPresence011(world: WorldState): {
  stage: AnimalPresenceStage011;
  playerProximity: 'near_door' | 'mid_room' | 'at_table';
  waterRippleActive: boolean;
} {
  const enc = world.encounter011;
  const playerProximity: 'near_door' | 'mid_room' | 'at_table' =
    enc.playerProximity ??
    (enc.gaveSpace
      ? 'at_table'
      : enc.animalState === 'retreated'
        ? 'near_door'
        : enc.doorPerspectiveActive
          ? 'mid_room'
          : 'at_table');

  if (enc.animalState === 'drinking') {
    return { stage: 'consumption', playerProximity: 'at_table', waterRippleActive: true };
  }
  if (enc.animalState === 'sniffing' && enc.gaveSpace) {
    return { stage: 'approaching', playerProximity: 'at_table', waterRippleActive: false };
  }
  if (enc.animalState === 'retreated') {
    return { stage: 'defensive_retreat', playerProximity: 'near_door', waterRippleActive: false };
  }
  if (enc.bowlPlacedNearDoor && enc.clothPlacedBesideBowl) {
    return { stage: 'perceiving_water', playerProximity, waterRippleActive: false };
  }
  return { stage: 'observing', playerProximity, waterRippleActive: false };
}

export function approachAnimalAbruptlyIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (enc.gaveSpace) return { world, audioCue: 'none', changed: false };
  return {
    world: {
      ...world,
      lastObservation:
        'Ao passo brusco, a pata e os olhos recuam para dentro da sombra — sem punição, apenas lembrando a distância.',
      encounter011: {
        ...enc,
        abruptApproachCount: enc.abruptApproachCount + 1,
        animalState: 'retreated',
        playerProximity: 'near_door',
        bodePose: 'direcionar_porta',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function stepBackAndGiveSpaceIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  // Re-validate LIVE physical positions near the low doorway (never rely on stale booleans!)
  const bowlRef = enc.bowlFloorPos ?? enc.bowlPos;
  const clothRef = enc.clothFloorPos ?? enc.clothPos;
  const bowlLiveValid =
    enc.bowlPlacedNearDoor &&
    (enc.bowlSurface ?? 'floor') === 'floor' &&
    Boolean(bowlRef) &&
    isValidDoorZone011(bowlRef!);
  const clothLiveValid =
    enc.clothPlacedBesideBowl &&
    (enc.clothSurface ?? 'floor') === 'floor' &&
    Boolean(clothRef) &&
    isValidClothZone011(clothRef!, {
      bowlPlacedNearDoor: bowlLiveValid,
      bowlPos: bowlRef,
      bowlFloorPos: bowlRef,
    });
  if (!bowlLiveValid || !clothLiveValid) {
    return {
      world: {
        ...world,
        lastObservation:
          'A tigela de água e o pano limpo ainda precisam estar posicionados juntos na soleira antes de recuar.',
        encounter011: {
          ...enc,
          bowlPlacedNearDoor: bowlLiveValid,
          clothPlacedBesideBowl: clothLiveValid,
        },
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'missing_valid_bowl_or_cloth',
    };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'Você recua e senta-se com o café. Sentindo o salão desocupado, o animal aproxima o focinho da borda úmida da tigela.',
      encounter011: {
        ...enc,
        stepId: 'm011_animal_bebe',
        gaveSpace: true,
        playerProximity: 'at_table',
        doorPerspectiveActive: true,
        animalState: 'sniffing',
        waterLevel: enc.waterLevel ?? 1,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function advanceAnimalDrinkingIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (!enc.gaveSpace || enc.animalState !== 'sniffing') {
    return { world, audioCue: 'none', changed: false };
  }
  // Re-validate LIVE physical positions near the low doorway before lowering waterLevel!
  const bowlRef = enc.bowlFloorPos ?? enc.bowlPos;
  const clothRef = enc.clothFloorPos ?? enc.clothPos;
  const bowlLiveValid =
    enc.bowlPlacedNearDoor &&
    (enc.bowlSurface ?? 'floor') === 'floor' &&
    Boolean(bowlRef) &&
    isValidDoorZone011(bowlRef!);
  const clothLiveValid =
    enc.clothPlacedBesideBowl &&
    (enc.clothSurface ?? 'floor') === 'floor' &&
    Boolean(clothRef) &&
    isValidClothZone011(clothRef!, {
      bowlPlacedNearDoor: bowlLiveValid,
      bowlPos: bowlRef,
      bowlFloorPos: bowlRef,
    });
  if (!bowlLiveValid || !clothLiveValid) {
    return {
      world: {
        ...world,
        lastObservation:
          'O animal recua na penumbra quando a tigela ou o pano se afastam da soleira. A água permanece intacta.',
        encounter011: {
          ...enc,
          stepId: 'm011_tigela_pano',
          gaveSpace: false,
          animalState: 'retreated',
          bowlPlacedNearDoor: bowlLiveValid,
          clothPlacedBesideBowl: clothLiveValid,
        },
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'bowl_or_cloth_moved_before_drinking',
    };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'A superfície da água ondula devagar. O animal bebe metade da tigela por conta própria.',
      encounter011: {
        ...enc,
        animalState: 'drinking',
        waterLevel: 0.54,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'animal_drink',
    changed: true,
  };
}

export function traceSaltSegmentIn012(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  // Optional non-mandatory sprinkle over the already-existing salt boundary (never a required 4-step gate)
  const nextSprinkles = (enc.optionalSaltSprinkles ?? 0) + 1;
  return {
    world: {
      ...world,
      lastObservation:
        'Alguns grãos extras de sal assentam sobre o risco já existente na madeira.',
      encounter012: {
        ...enc,
        saltSegmentsTraced: 4,
        optionalSaltSprinkles: nextSprinkles,
        matchesLitByBode: true,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function moveCupToSaltBoundaryIn012(
  world: WorldState,
  targetX?: number,
  options?: { staged?: boolean; targetY?: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  const prevX = enc.cupPositionX ?? CUP012_DEFAULT_X;
  const prevY = enc.cupPositionY ?? CUP012_DEFAULT_Y;
  const alreadyStabilized =
    (enc.cupStoppedAtBoundary && enc.flameStabilized) || enc.boundaryStage === 'stabilized';

  if (typeof targetX === 'number') {
    const resolved = resolveCup012BoundaryMove(
      { x: prevX, y: prevY },
      { x: targetX, y: typeof options?.targetY === 'number' ? options.targetY : prevY }
    );
    const movedPos = Math.hypot(resolved.x - prevX, resolved.y - prevY) >= 0.4;

    if (alreadyStabilized) {
      // Part VI (Item 44): After stabilization, continue enforcing the 2D salt contour & allowing
      // parallel sliding and free 2D return to the left without re-triggering the full narrative sequence.
      return {
        world: movedPos
          ? {
              ...world,
              encounter012: {
                ...enc,
                cupPositionX: resolved.x,
                cupPositionY: resolved.y,
              },
            }
          : world,
        audioCue: 'none',
        changed: false,
      };
    }
    // If progressive staging is already in motion, never re-trigger resistance
    if (enc.boundaryStage === 'resistance' || enc.boundaryStage === 'oscillation') {
      return { world, audioCue: 'none', changed: false };
    }
    if (!resolved.contactReached) {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            cupPositionX: resolved.x,
            cupPositionY: resolved.y,
          },
        },
        audioCue: 'none',
        changed: movedPos,
      };
    }
    const restContour = evaluateSaltContourAtY012(resolved.y);
    if (options?.staged) {
      // Stage 1: cup encounters resistance at the visible salt line (coffee surface surges; flame remains unmodified until after oscillation)
      return {
        world: {
          ...world,
          portal1: {
            ...world.portal1,
            saltRingDrawn: true,
          },
          lastObservation:
            'A base da xícara encontra resistência rente ao fio branco de sal e o café inclina-se breve contra a borda.',
          encounter012: {
            ...enc,
            cupPositionX: Number(restContour.maxCupX.toFixed(1)),
            cupPositionY: resolved.y,
            cupStoppedAtBoundary: true,
            flameStabilized: false,
            voiceSpokeCalmly: false,
            boundaryStage: 'resistance',
            matchesLitByBode: true,
            bodePose: 'olhar_xicara',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };
    }
    return {
      world: {
        ...world,
        portal1: {
          ...world.portal1,
          saltRingDrawn: true,
        },
        lastObservation:
          'A xícara detém-se rente ao sal. O café oscila leve, a chama firma-se e a voz atrás da porta respira em calma.',
        encounter012: {
          ...enc,
          stepId:
            enc.stepId === 'm012_silencio_livre' ? 'm012_silencio_livre' : 'm012_xicara_fronteira',
          cupPositionX: Number(restContour.maxCupX.toFixed(1)),
          cupPositionY: resolved.y,
          cupOscillationNonce: (enc.cupOscillationNonce ?? 0) + 1,
          cupStoppedAtBoundary: true,
          flameStabilized: true,
          matchesLitByBode: true,
          voiceSpokeCalmly: true,
          boundaryStage: 'stabilized',
          bodePose: 'escuta',
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  if (alreadyStabilized) {
    return { world, audioCue: 'none', changed: false };
  }

  const defaultContour = evaluateSaltContourAtY012(prevY);
  if (options?.staged) {
    if (enc.boundaryStage === 'resistance' || enc.boundaryStage === 'oscillation') {
      return { world, audioCue: 'none', changed: false };
    }
    return {
      world: {
        ...world,
        portal1: {
          ...world.portal1,
          saltRingDrawn: true,
        },
        lastObservation:
          'A base da xícara encontra resistência rente ao fio branco de sal e o café inclina-se breve contra a borda.',
        encounter012: {
          ...enc,
          cupPositionX: Number(defaultContour.maxCupX.toFixed(1)),
          cupPositionY: prevY,
          cupStoppedAtBoundary: true,
          flameStabilized: false,
          voiceSpokeCalmly: false,
          boundaryStage: 'resistance',
          matchesLitByBode: true,
          bodePose: 'olhar_xicara',
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        saltRingDrawn: true,
      },
      lastObservation:
        'A xícara detém-se rente ao sal. A chama da vela firma-se e a voz atrás da porta respira em calma.',
      encounter012: {
        ...enc,
        stepId:
          enc.stepId === 'm012_silencio_livre' ? 'm012_silencio_livre' : 'm012_xicara_fronteira',
        cupPositionX: Number(defaultContour.maxCupX.toFixed(1)),
        cupPositionY: prevY,
        cupOscillationNonce: (enc.cupOscillationNonce ?? 0) + 1,
        cupStoppedAtBoundary: true,
        flameStabilized: true,
        matchesLitByBode: true,
        voiceSpokeCalmly: true,
        boundaryStage: 'stabilized',
        bodePose: 'escuta',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

/**
 * Advances Cup 012's sequential boundary causality one step at a time:
 * resistance -> oscillation (coffee surface ripples) -> stabilized (flame rises straight & voice shifts calmly).
 * Strictly idempotent once 'stabilized'.
 */
export function advanceBoundaryCausalityStageIn012(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  if (enc.boundaryStage === 'resistance') {
    return {
      world: {
        ...world,
        lastObservation:
          'Com a porcelana retida no sal, a superfície escura do café oscila em ondas curtas.',
        encounter012: {
          ...enc,
          cupOscillationNonce: (enc.cupOscillationNonce ?? 0) + 1,
          boundaryStage: 'oscillation',
        },
      },
      audioCue: 'none',
      changed: true,
    };
  }
  if (enc.boundaryStage === 'oscillation') {
    return {
      world: {
        ...world,
        lastObservation:
          'A chama da vela enfim sobe reta e serena; atrás da passagem aberta, a voz abaixa o tom.',
        encounter012: {
          ...enc,
          stepId:
            enc.stepId === 'm012_silencio_livre' ? 'm012_silencio_livre' : 'm012_xicara_fronteira',
          flameStabilized: true,
          voiceSpokeCalmly: true,
          boundaryStage: 'stabilized',
          bodePose: 'escuta',
        },
      },
      audioCue: 'lamp_flicker',
      changed: true,
    };
  }
  return { world, audioCue: 'none', changed: false };
}

export function startSugarActionIn013(
  world: WorldState,
  spoonPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  if (enc.bellRung && enc.sugarDecision === 'none') {
    return { world, audioCue: 'none', changed: false };
  }
  const resolvedPos = spoonPos
    ? {
        x: Math.max(24, Math.min(78, Math.round(spoonPos.x))),
        y: Math.max(36, Math.min(80, Math.round(spoonPos.y))),
      }
    : { x: 56, y: 60 };
  return {
    world: {
      ...world,
      lastObservation: 'A colher sobe do açucareiro carregando açúcar no meio do gesto habitual.',
      encounter013: {
        ...enc,
        stepId:
          enc.stepId === 'm013_chegada_acucareiro' ? 'm013_gesto_interrompido' : enc.stepId,
        sugarActionStarted: true,
        sugarSpoonLifted: true,
        spoonHasSugar: true,
        spoonPos: resolvedPos,
        napkinNoticed: true,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function ringBrassBellIn013(
  world: WorldState,
  liveSpoonPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  // NEVER fabricate sugarActionStarted when ringing the brass bell before reaching for sugar!
  if (!enc.sugarActionStarted) {
    return {
      world: {
        ...world,
        lastObservation:
          'A sineta de latão ressoa limpa sobre a mesa quieta — o açucareiro ainda nem foi tocado.',
        encounter013: {
          ...enc,
          bellRingNonce: (enc.bellRingNonce ?? 0) + 1,
        },
      },
      audioCue: 'silver',
      changed: true,
    };
  }

  const clampedLivePos = liveSpoonPos
    ? {
        x: Number(Math.max(12, Math.min(88, liveSpoonPos.x)).toFixed(2)),
        y: Number(Math.max(20, Math.min(88, liveSpoonPos.y)).toFixed(2)),
      }
    : null;
  const interruptedPos =
    clampedLivePos ?? enc.sugarInterruptedAtPos ?? enc.spoonPos ?? { x: 56, y: 60 };
  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        rangNoBell: true,
      },
      lastObservation: 'A sineta de latão ressoa nítida e suspende a colher no ar.',
      encounter013: {
        ...enc,
        stepId:
          enc.stepId === 'm013_silencio_livre' ? 'm013_silencio_livre' : 'm013_silencio_sineta',
        sugarSpoonLifted: true,
        spoonPos: interruptedPos,
        sugarInterruptedAtPos: interruptedPos,
        bellRung: true,
        bellRingNonce: (enc.bellRingNonce ?? 0) + 1,
        napkinNoticed: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

/**
 * Computes the effective world-percentage position of the silver spoon's bowl (concha)
 * from the spoon element's center (`84×62`px inside `1920×1080` stage, bowl at SVG `(22, 34)`
 * in `88×56` viewBox) and its current tilt angle (`-18°` while lifted/suspended).
 */
export function computeCup013SpoonBowlPos(
  spoonCenterPct: { x: number; y: number },
  rotationDeg = -18
): { x: number; y: number } {
  const localDxPx = -21; // ((22 - 44) / 88) * 84
  const localDyPx = 6.64; // ((34 - 28) / 56) * 62
  const rad = (rotationDeg * Math.PI) / 180;
  const rotDxPx = localDxPx * Math.cos(rad) - localDyPx * Math.sin(rad);
  const rotDyPx = localDxPx * Math.sin(rad) + localDyPx * Math.cos(rad);
  return {
    x: Number((spoonCenterPct.x + rotDxPx / 19.2).toFixed(2)),
    y: Number((spoonCenterPct.y + rotDyPx / 10.8).toFixed(2)),
  };
}

/**
 * Resolves a physical post-bell drop of the suspended silver spoon in Episode 013 (Part VII — Item 42):
 * - Evaluates sugar transfer strictly from the **effective spoon bowl position** (`computeCup013SpoonBowlPos`)
 *   relative to the coffee cup opening and sugar bowl opening — never from handle-only proximity.
 * - Bringing the spoon bowl over the coffee cup opening continues the gesture permitted by the manuscript ('used_later').
 * - Returning the spoon bowl to the sugar bowl opening or setting it calmly down on the oak table completes 'set_down'.
 * - Releasing mid-air between them returns null so the spoon stays poised without forcing any choice.
 */
export function resolveCup013PostBellDropDecision(
  dropPos: { x: number; y: number },
  cupStagePct: { x: number; y: number } = { x: 60, y: 72.2 },
  rotationDeg = -18
): Exclude<SugarAfterNoDecision013, 'none'> | null {
  const bowlPos = computeCup013SpoonBowlPos(dropPos, rotationDeg);
  const sugarBowlOpeningPos = { x: 52, y: 65 };
  const cupOpeningPos = { x: cupStagePct.x, y: cupStagePct.y - 1.4 };

  const distBowlToCupOpening = Math.hypot(
    bowlPos.x - cupOpeningPos.x,
    bowlPos.y - cupOpeningPos.y
  );
  const distBowlToSugarOpening = Math.hypot(
    bowlPos.x - sugarBowlOpeningPos.x,
    bowlPos.y - sugarBowlOpeningPos.y
  );

  // Returning the spoon bowl directly over the sugar bowl opening preserves sugar coherently
  if (distBowlToSugarOpening <= 7.6 && distBowlToSugarOpening <= distBowlToCupOpening) {
    return 'set_down';
  }
  // Bringing the spoon bowl itself over the coffee cup opening continues sweetening (rejects handle-only proximity)
  if (distBowlToCupOpening <= 7.6) {
    return 'used_later';
  }
  // Setting the spoon calmly down on the oak table (clearly lowered onto wood away from the cup opening)
  if (bowlPos.y >= 76.5 || (bowlPos.x <= 46 && bowlPos.y >= 59)) {
    return 'set_down';
  }
  return null;
}

export function chooseSugarAfterNoIn013(
  world: WorldState,
  decision: Exclude<SugarAfterNoDecision013, 'none'>,
  finalSpoonPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  if (!enc.sugarActionStarted || !enc.bellRung) {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'bell_not_rung_during_sugar_action',
    };
  }
  if (enc.sugarDecision !== 'none') {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'sugar_decision_already_recorded',
    };
  }
  const sweetenedLater = decision === 'used_later';
  const clampedFinalPos = finalSpoonPos
    ? {
        x: Math.max(18, Math.min(82, Math.round(finalSpoonPos.x))),
        y: Math.max(56, Math.min(82, Math.round(finalSpoonPos.y))),
      }
    : null;
  const nextCurrentDrink =
    sweetenedLater && world.currentDrink
      ? {
          ...world.currentDrink,
          sugarScoops: Math.min(3, (world.currentDrink.sugarScoops ?? 0) + 1),
        }
      : world.currentDrink;
  const updated: WorldState = {
    ...world,
    currentDrink: nextCurrentDrink,
    tableObjects: sweetenedLater
      ? {
          ...world.tableObjects,
          xicara: {
            ...world.tableObjects.xicara,
            sugarScoops: Math.min(3, (world.tableObjects.xicara.sugarScoops ?? 0) + 1),
            stirred: true,
          },
          colher: { ...world.tableObjects.colher, active: true, spoonHasSugar: false },
        }
      : world.tableObjects,
    lastObservation:
      decision === 'set_down'
        ? 'Você pousa a colher sem justificativa. O não foi ouvido antes de virar culpa.'
        : 'Você prossegue o gesto sem pressa nem culpa, adoçando a xícara em silêncio.',
    encounter013: {
      ...enc,
      stepId: 'm013_silencio_livre',
      sugarDecision: decision,
      sugarSpoonLifted: false,
      spoonHasSugar: false,
      spoonPos: clampedFinalPos ?? (sweetenedLater ? { x: 46, y: 72 } : { x: 52, y: 65 }),
      coffeeSweetenedLater: sweetenedLater,
      voiceThanked: true,
      conversationFinished: true,
      bodePose: 'repouso',
    },
  };
  const committed = commitEpisodeConclusion(world, updated, '013', {
    variation: decision === 'set_down' ? 'acucareiro_pousado' : 'acucareiro_livre_depois',
    outcomeMode: 'realized',
    missingObservation:
      'Inicie o gesto do açucareiro e interrompa-o com a sineta antes de concluir a manhã.',
  });
  if (!committed.accepted) {
    return {
      world: committed.world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'missing_013_material_events',
    };
  }
  return { world: committed.world, audioCue: 'ceramic', changed: true };
}

export function testCupCordTensionIn015(
  world: WorldState,
  dragPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return moveCupFreelyAfterCutIn015(world, dragPos);

  if (dragPos) {
    const dx = dragPos.x - CORD_ANCHOR_015.x;
    const dy = dragPos.y - CORD_ANCHOR_015.y;
    const rawDist = Math.hypot(dx, dy);
    const scale = rawDist > CORD_MAX_LENGTH_015 ? CORD_MAX_LENGTH_015 / rawDist : 1;
    const clampedX = Math.max(14, Math.min(72, Math.round(CORD_ANCHOR_015.x + dx * scale)));
    const clampedY = Math.max(38, Math.min(82, Math.round(CORD_ANCHOR_015.y + dy * scale)));
    const taut = rawDist >= CORD_MAX_LENGTH_015 - 2;
    const intensity = Math.max(0, Math.min(1, (rawDist - 22) / (CORD_MAX_LENGTH_015 - 22)));
    if (!taut) {
      const movedSubLimit = clampedX !== (enc.cupX ?? 38) || clampedY !== (enc.cupY ?? 58);
      return {
        world: {
          ...world,
          lastObservation:
            movedSubLimit && intensity > 0.35
              ? 'A corda ainda cede um pouco, mas o arco das fibras começa a perder folga em direção à cadeira.'
              : world.lastObservation,
          encounter015: {
            ...enc,
            cupX: clampedX,
            cupY: clampedY,
            cordStretchIntensity: Number(intensity.toFixed(2)),
          },
        },
        audioCue: 'none',
        changed: movedSubLimit,
      };
    }
    return {
      world: {
        ...world,
        lastObservation: 'A corda estica no limite e prende a xícara à perna da cadeira adulta vazia.',
        encounter015: {
          ...enc,
          stepId: 'm015_tensao_corda',
          pullTestedAgainstCord: true,
          cupX: clampedX,
          cupY: clampedY,
          cordStretchIntensity: 1,
          bodePose: 'inclinacao_cabeca',
        },
      },
      audioCue: 'wood_creak',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      lastObservation: 'A corda áspera estica e retém a xícara junto à perna da cadeira adulta vazia.',
      encounter015: {
        ...enc,
        stepId: 'm015_tensao_corda',
        pullTestedAgainstCord: true,
        cupX: 32,
        cupY: 58,
        cordStretchIntensity: 1,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function cutCordWithCleanKnifeIn015(
  world: WorldState,
  actor: 'player' | 'bode',
  knifeDropPos?: { x: number; y: number },
  options?: { accessibleShortcut?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return { world, audioCue: 'none', changed: false };

  if (actor === 'player') {
    if (!knifeDropPos && !options?.accessibleShortcut) {
      return {
        world: {
          ...world,
          lastObservation:
            'A faca pequena aguarda sobre a madeira. Leve a lâmina até o trecho tenso da corda para cortar.',
        },
        audioCue: 'none',
        changed: false,
        rejected: true,
        reason: 'knife_drag_required',
      };
    }
    if (knifeDropPos) {
      const clampedKnife = {
        x: Math.max(10, Math.min(90, Math.round(knifeDropPos.x))),
        y: Math.max(20, Math.min(88, Math.round(knifeDropPos.y))),
      };
      const cupPos = { x: enc.cupX ?? 38, y: enc.cupY ?? 58 };
      if (!isKnifeOnCordZone015(clampedKnife, cupPos)) {
        return {
          world: {
            ...world,
            lastObservation:
              'A lâmina pequena pousou fora da fibra. Leve o fio da faca ao trecho tenso da corda.',
            encounter015: {
              ...enc,
              knifePos: clampedKnife,
            },
          },
          audioCue: 'ceramic',
          changed: false,
          rejected: true,
          reason: 'knife_off_cord',
        };
      }
    }
  }

  const cordGeo = computeCordGeometry015({
    cupX: enc.cupX ?? 38,
    cupY: enc.cupY ?? 58,
    cordCut: false,
  });

  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        ropeCut: true,
      },
      lastObservation:
        actor === 'bode'
          ? 'O Bode segura a faca limpa sobre o ponto exato da corda e separa as fibras.'
          : 'A faca limpa parte as fibras tensas no ponto da corda sem arranhar a madeira.',
      encounter015: {
        ...enc,
        stepId: 'm015_corte_limpo',
        // NEVER fabricate pullTestedAgainstCord merely because the cord was cut
        cordCut: true,
        cutBy: actor,
        cordStretchIntensity: 0,
        cutOriginPos: { x: enc.cupX ?? 38, y: enc.cupY ?? 58 },
        postCutTravel: 0,
        knifePos: knifeDropPos
          ? {
              x: Math.max(10, Math.min(90, Number(knifeDropPos.x.toFixed(1)))),
              y: Math.max(20, Math.min(88, Number(knifeDropPos.y.toFixed(1)))),
            }
          : getKnifeCenterForBladePoint015(cordGeo.curveMidpoint),
        knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.restAngleDeg,
        knifeAssistedCutting: false,
        // Do NOT stow the knife before completing the material cup-freedom experience (Item 17)
        bodeKnifeStage: enc.cupMovedFreelyAfterCut ? 'cleaning' : 'on_table',
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export function finishBodeKnifeCleanupIn015(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (!enc.cordCut || !enc.cupMovedFreelyAfterCut || enc.bodeKnifeStage !== 'cleaning') {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      encounter015: {
        ...enc,
        bodePutKnifeAway: true,
        bodeKnifeStage: 'put_away',
        knifeAssistedCutting: false,
        bodePose: 'repouso',
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

/** Minimum perceptible post-cut displacement (in 0..100 stage % units) to register free cup movement in Episode 015. */
export const CUP015_FREE_MOVE_MIN_DISPLACEMENT = 7;

export function moveCupFreelyAfterCutIn015(
  world: WorldState,
  targetPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (!enc.cordCut) return testCupCordTensionIn015(world, targetPos);
  const currentX = enc.cupX ?? 38;
  const currentY = enc.cupY ?? 58;
  const nextX = targetPos ? Math.max(14, Math.min(84, Math.round(targetPos.x))) : 24;
  const nextY = targetPos ? Math.max(36, Math.min(82, Math.round(targetPos.y))) : 62;
  const stepDist = Math.hypot(nextX - currentX, nextY - currentY);
  const cutOrigin = enc.cutOriginPos ?? { x: currentX, y: currentY };
  const distFromCutOrigin = Math.hypot(nextX - cutOrigin.x, nextY - cutOrigin.y);
  const nextTravel = Number(((enc.postCutTravel ?? 0) + stepDist).toFixed(2));
  const distFromAnchor = Math.hypot(nextX - CORD_ANCHOR_015.x, nextY - CORD_ANCHOR_015.y);
  const movedBeyondOldCordLimit = distFromAnchor > CORD_MAX_LENGTH_015 + 2.5 && stepDist > 0.5;
  const perceptibleFreeMove =
    !targetPos ||
    enc.cupMovedFreelyAfterCut ||
    stepDist >= CUP015_FREE_MOVE_MIN_DISPLACEMENT ||
    distFromCutOrigin >= CUP015_FREE_MOVE_MIN_DISPLACEMENT ||
    nextTravel >= CUP015_FREE_MOVE_MIN_DISPLACEMENT * 1.15 ||
    movedBeyondOldCordLimit;

  if (!perceptibleFreeMove) {
    // Allow small physical positioning while accumulating post-cut travel cleanly across gentle pushes
    return {
      world: {
        ...world,
        encounter015: {
          ...enc,
          cupX: nextX,
          cupY: nextY,
          cutOriginPos: enc.cutOriginPos ?? cutOrigin,
          postCutTravel: nextTravel,
        },
      },
      audioCue: 'none',
      changed: stepDist > 0.5,
    };
  }

  const alreadyMovedFreely = Boolean(enc.cupMovedFreelyAfterCut);
  if (alreadyMovedFreely) {
    // Part VII — Item 20: Allow moving the freed porcelain cup again after discovery without
    // restarting narrative steps, re-triggering cleanup, or repeating any announcement.
    return {
      world: {
        ...world,
        encounter015: {
          ...enc,
          cupX: nextX,
          cupY: nextY,
          cutOriginPos: enc.cutOriginPos ?? cutOrigin,
          postCutTravel: nextTravel,
        },
      },
      audioCue: stepDist > 1.5 ? 'ceramic' : 'none',
      changed: stepDist > 0.5,
    };
  }

  const nextKnifeStage = enc.bodePutKnifeAway ? 'put_away' : 'cleaning';
  return {
    world: {
      ...world,
      lastObservation: 'A xícara desliza sem resistência pela madeira.',
      encounter015: {
        ...enc,
        stepId:
          enc.stepId === 'm015_silencio_livre' ? 'm015_silencio_livre' : 'm015_xicara_livre',
        cupX: nextX,
        cupY: nextY,
        cutOriginPos: enc.cutOriginPos ?? cutOrigin,
        postCutTravel: nextTravel,
        cupMovedFreelyAfterCut: true,
        bodePutKnifeAway: Boolean(enc.bodePutKnifeAway),
        bodeKnifeStage: nextKnifeStage,
        bodePose: nextKnifeStage === 'cleaning' ? 'manipular_objeto' : 'inclinacao_cabeca',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function lightLanternIn016(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  if (enc.lanternLit) return { world, audioCue: 'none', changed: false };
  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        lanternLitOnStairs: true,
      },
      lastObservation: 'O lampião de latão acende em luz âmbar baixa — mostrando sem mentir.',
      encounter016: {
        ...enc,
        stepId: 'm016_acender_lampiao',
        lanternLit: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'lamp_flicker',
    changed: true,
  };
}

export function setCellarDescentViewIn016(
  world: WorldState,
  view: Encounter016DescentView
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  const currentView: Encounter016DescentView = enc.descentView ?? 'table';
  if (currentView === view) {
    return { world, audioCue: 'none', changed: false };
  }

  if (view === 'door_threshold' && !enc.lanternLit) {
    return {
      world: {
        ...world,
        lastObservation: 'Acenda o lampião de latão antes de aproximar-se da porta do porão.',
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'lantern_unlit',
    };
  }

  if (view === 'cellar_steps') {
    if (!enc.lanternLit) {
      return {
        world: {
          ...world,
          lastObservation: 'Acenda o lampião de latão antes de descer os degraus de pedra.',
        },
        audioCue: 'none',
        changed: false,
        rejected: true,
        reason: 'lantern_unlit',
      };
    }
    // Validate prior stage: player MUST reach the door threshold (or have already descended before)
    if (currentView !== 'door_threshold' && (enc.stepsDescended ?? 0) < 1) {
      return {
        world: {
          ...world,
          lastObservation:
            'Aproxime-se primeiro da soleira aberta com o lampião aceso antes de descer os degraus.',
        },
        audioCue: 'none',
        changed: false,
        rejected: true,
        reason: 'must_pass_door_threshold_first',
      };
    }
    // Validate threshold step illumination before descending onto the cellar stairs
    if (!enc.stepsIlluminated && (enc.stepsDescended ?? 0) < 1) {
      return {
        world: {
          ...world,
          lastObservation:
            'Ilumine primeiro o degrau visível na soleira entreaberta antes de descer os degraus.',
        },
        audioCue: 'none',
        changed: false,
        rejected: true,
        reason: 'must_illuminate_step_first',
      };
    }
  }

  const nextStepsDescended: 0 | 1 | 2 =
    view === 'cellar_steps'
      ? ((Math.max(enc.stepsDescended ?? 0, 1)) as 0 | 1 | 2)
      : (enc.stepsDescended ?? 0);

  const nextStepId =
    view === 'cellar_steps' && enc.stepId === 'm016_acender_lampiao'
      ? 'm016_descer_degrau'
      : enc.stepId;

  const nextLanternPos =
    view === 'door_threshold'
      ? enc.stepsIlluminated
        ? DOOR_THRESHOLD_STEP_TARGET_016
        : DOOR_THRESHOLD_INITIAL_LANTERN_016
      : view === 'cellar_steps'
        ? CELLAR_STEPS_TARGET_016
        : { x: enc.lanternX, y: enc.lanternY };

  return {
    world: {
      ...world,
      lastObservation:
        view === 'cellar_steps'
          ? 'Você desce os primeiros degraus de pedra úmida carregando a luz baixa.'
          : view === 'door_threshold'
            ? 'Na soleira da porta entreaberta, o ar fresco do porão sobe devagar.'
            : 'Você retorna à mesa do salão com o lampião ainda aceso.',
      encounter016: {
        ...enc,
        stepId: nextStepId,
        descentView: view,
        stepsDescended: nextStepsDescended,
        lanternX: nextLanternPos.x,
        lanternY: nextLanternPos.y,
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function moveLanternBeamIn016(
  world: WorldState,
  x: number,
  y: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  // NEVER silently auto-light the lantern when dragging an unlit lantern!
  if (!enc.lanternLit) {
    return {
      world: {
        ...world,
        lastObservation: 'O lampião ainda está apagado sobre a madeira.',
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'lantern_unlit',
    };
  }

  const currentView: Encounter016DescentView = enc.descentView ?? 'table';
  const clampedX = Math.max(8, Math.min(92, Math.round(x)));
  const clampedY = Math.max(12, Math.min(92, Math.round(y)));

  // Separate illumination strictly from spatial movement: NEVER teleport descentView or stepsDescended!
  if (currentView === 'table') {
    return {
      world: {
        ...world,
        encounter016: {
          ...enc,
          lanternX: clampedX,
          lanternY: clampedY,
        },
      },
      audioCue: 'none',
      changed: false,
    };
  }

  const flame = computeLanternFlameOrigin016(clampedX, clampedY);
  const activeStepsRegion = getStepsRegionForView016(currentView);
  const hitSteps =
    isPointInRegion2D(flame.x, flame.y, activeStepsRegion) ||
    isPointInRegion2D(clampedX, clampedY, activeStepsRegion);
  // Shelf illumination is strictly gated to cellar_steps and tied to the unified flame origin!
  const hitShelf =
    currentView === 'cellar_steps' &&
    (isPointInRegion2D(flame.x, flame.y, SHELF_REGION_016) ||
      (['frasco_medo', 'pano_manchado', 'faca_limpa', 'guardanapo_nao'] as const).some(
        (id) =>
          evaluateCellarObjectReveal016(
            {
              lanternLit: true,
              descentView: currentView,
              lanternX: clampedX,
              lanternY: clampedY,
              inspectedShelfItems: enc.inspectedShelfItems,
            },
            id
          ).inBeamRange
      ));

  const nextSteps = enc.stepsIlluminated || hitSteps;
  const nextShelf = enc.shelfIlluminated || hitShelf;

  let nextStep = enc.stepId;
  if (currentView === 'cellar_steps' && nextSteps && nextShelf && enc.stepId !== 'm016_silencio_livre') {
    nextStep = 'm016_prateleira_porao';
  } else if (currentView === 'cellar_steps' && nextSteps && enc.stepId === 'm016_acender_lampiao') {
    nextStep = 'm016_descer_degrau';
  }

  return {
    world: {
      ...world,
      lastObservation: hitShelf
        ? 'O facho baixo alcança a prateleira de madeira na parede úmida do porão.'
        : hitSteps
          ? 'A luz morna toca o primeiro degrau de pedra, poeira fina e umidade.'
          : world.lastObservation,
      encounter016: {
        ...enc,
        stepId: nextStep,
        descentView: currentView,
        // Illumination updates strictly what was revealed — NEVER mutates protagonist stepsDescended!
        stepsDescended: enc.stepsDescended ?? 0,
        lanternX: clampedX,
        lanternY: clampedY,
        stepsIlluminated: nextSteps,
        shelfIlluminated: nextShelf,
      },
    },
    audioCue: nextStep !== enc.stepId || (hitSteps && !enc.stepsIlluminated) ? 'wood_creak' : 'none',
    changed: true,
  };
}

export function inspectCellarShelfItemIn016(
  world: WorldState,
  itemId: CellarShelfItemId016
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  // Strictly refuse inspection if lantern is unlit, player is not in cellar_steps, or unified flame beam does not illuminate this specific item (Items 45, 49)!
  if (!isShelfItemIlluminated016(enc, itemId)) {
    const reveal = evaluateCellarObjectReveal016(enc, itemId);
    return {
      world: {
        ...world,
        lastObservation: !enc.lanternLit
          ? 'Sem acender o lampião, a prateleira do porão permanece no escuro.'
          : (enc.descentView ?? 'table') !== 'cellar_steps'
            ? 'Desça os degraus com o lampião aceso para enxergar a prateleira do porão.'
            : reveal.perceptionStage === 'material_identity'
              ? 'Na penumbra, o vulto sugere o material sobre a madeira, mas falta aproximar a chama para distingui-lo por inteiro.'
              : 'No escuro da prateleira mal se distingue a silhueta; aproxime a chama do lampião para reconhecer o objeto.',
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'shelf_item_not_illuminated',
    };
  }
  const items = enc.inspectedShelfItems.includes(itemId)
    ? enc.inspectedShelfItems
    : [...enc.inspectedShelfItems, itemId];
  const labels: Record<CellarShelfItemId016, string> = {
    frasco_medo: 'O frasco “Medo” repousa fechado na madeira úmida da prateleira.',
    pano_manchado: 'O pano manchado da tigela de água guarda a marca escura sem vergonha.',
    faca_limpa: 'A faca pequena e limpa descansa deitada, longe do centro.',
    guardanapo_nao: 'O guardanapo escrito “Não” permanece dobrado junto à parede de pedra.',
  };
  return {
    world: {
      ...world,
      lastObservation: labels[itemId],
      encounter016: {
        ...enc,
        stepId:
          enc.stepId === 'm016_silencio_livre' ? 'm016_silencio_livre' : 'm016_prateleira_porao',
        inspectedShelfItems: items,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function moveTableObjectIn017(
  world: WorldState,
  objectId: Portal1ObjectId017,
  x: number,
  y: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  const clampedX = Math.max(10, Math.min(90, Math.round(x)));
  const clampedY = Math.max(24, Math.min(84, Math.round(y)));
  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        tableReorganizedFreely: true,
      },
      lastObservation: 'O objeto assenta em outro ponto da madeira.',
      encounter017: {
        ...enc,
        stepId:
          enc.stepId === 'm017_chegada_fileira' ? 'm017_reorganizar_mesa' : enc.stepId,
        objectPositions: {
          ...enc.objectPositions,
          [objectId]: { x: clampedX, y: clampedY },
        },
        reorganizedCount: enc.reorganizedCount + 1,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

/**
 * Staggered one-shot authorial interventions by Bode in Cup 017:
 * 1. Rotate marked cup ('rotate_cup')
 * 2. Push clean knife aside ('push_knife')
 * 3. Shift empty adult chair ('shift_chair') — Cadeira Pequena stays immobile
 * 4. Nudge marked cup out of rigid alignment ('nudge_cup')
 */
function applyBodeStaggeredAction017(
  enc: Encounter017State,
  action: 'rotate_cup' | 'push_knife' | 'shift_chair' | 'nudge_cup'
): Encounter017State {
  if (action === 'rotate_cup') {
    if (enc.bodeCupRotated) return enc;
    return {
      ...enc,
      markedCupRotated: true,
      bodeCupRotated: true,
      bodeLastAction: 'rotate_cup',
    };
  }
  if (action === 'push_knife') {
    if (enc.bodeKnifePushedAside) return enc;
    return {
      ...enc,
      objectPositions: {
        ...enc.objectPositions,
        faca_limpa: { x: 84, y: 76 },
      },
      bodeKnifePushedAside: true,
      bodeLastAction: 'push_knife',
    };
  }
  if (action === 'shift_chair') {
    if (enc.bodeShiftedAdultChair) return enc;
    return {
      ...enc,
      bodeShiftedAdultChair: true,
      adultChairOffsetX: 22,
      bodeLastAction: 'shift_chair',
    };
  }
  // action === 'nudge_cup'
  if (enc.bodeCupNudgedOutOfLine) return enc;
  const curCup = enc.objectPositions.xicara_marcada;
  return {
    ...enc,
    objectPositions: {
      ...enc.objectPositions,
      xicara_marcada: {
        x: Math.max(14, Math.min(82, curCup.x + 6)),
        y: Math.max(30, Math.min(76, curCup.y - 10)),
      },
    },
    bodeCupNudgedOutOfLine: true,
    bodeLastAction: 'nudge_cup',
  };
}

export function rotateMarkedCupIn017(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  const nextRotated = !enc.markedCupRotated;
  return {
    world: {
      ...world,
      lastObservation: nextRotated
        ? 'A xícara marcada gira até mostrar sua lasca antiga sem esconder nada.'
        : 'A xícara marcada gira novamente sobre o pires.',
      encounter017: {
        ...enc,
        stepId:
          enc.stepId === 'm017_chegada_fileira' || enc.stepId === 'm017_reorganizar_mesa'
            ? 'm017_xicara_marcada'
            : enc.stepId,
        markedCupRotated: true,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function inspectSmallChairIn017(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  return {
    world: {
      ...world,
      lastObservation:
        'A Cadeira Pequena permanece imóvel e voltada para a parede — distinta da cadeira adulta vazia.',
      encounter017: {
        ...enc,
        smallChairNoticedImmobile: true,
        bodePose: 'direcionar_porta',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

// ============================================================================
// MAIN DIALOGUE ADVANCEMENT ENGINE FOR 011, 012, 013, 015, 016, 017
// ============================================================================

export function advancePortal1LateMorning(
  world: WorldState,
  episodeId: Portal1LateMorningId,
  choiceId: string
): EncounterTransitionResult {
  const step = getPortal1LateMorningStep(world, episodeId);
  if (!validateEncounterChoice(step, choiceId)) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }

  if (episodeId === '011') {
    const enc = world.encounter011;
    if (choiceId === 'c011_olhar_tigela') {
      return {
        world: {
          ...world,
          encounter011: { ...enc, stepId: 'm011_tigela_pano', bodePose: 'olhar_xicara' },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c011_mover_tigela') return placeWaterBowlIn011(world);
    if (choiceId === 'c011_colocar_pano') return placeCleanClothIn011(world);
    if (choiceId === 'c011_ir_espaco') {
      return {
        world: {
          ...world,
          encounter011: {
            ...enc,
            stepId: 'm011_aproximacao_espaco',
            doorPerspectiveActive: true,
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c011_aproximar_brusco') return approachAnimalAbruptlyIn011(world);
    if (choiceId === 'c011_recuar_dar_espaco') return stepBackAndGiveSpaceIn011(world);
    if (choiceId === 'c011_concluir') {
      // NEVER fabricate drinking or waterLevel inside c011_concluir!
      if (!enc.gaveSpace || enc.animalState !== 'drinking') {
        return {
          world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'animal_has_not_drunk_yet',
        };
      }
      const updated: WorldState = {
        ...world,
        encounter011: {
          ...enc,
          stepId: 'm011_silencio_livre',
          doorPerspectiveActive: false,
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      const committed = commitEpisodeConclusion(world, updated, '011', {
        variation: enc.abruptApproachCount > 0 ? 'recuo_e_espaco' : 'espaco_imediato',
        outcomeMode: 'realized',
        missingObservation:
          'Deixe a tigela de água, o pano limpo e espaço suficiente para o animal beber antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_011_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }
  }

  if (episodeId === '012') {
    const enc = world.encounter012;
    if (choiceId === 'c012_examinar_sal') {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            stepId: 'm012_tracar_limite',
            matchesLitByBode: true,
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'lamp_flicker',
        changed: true,
      };
    }
    if (choiceId === 'c012_mover_xicara_fronteira') return moveCupToSaltBoundaryIn012(world);
    if (choiceId === 'c012_ouvir_bode') {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            stepId: 'm012_chama_firme',
            framing: 'plano_encontro',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c012_concluir') {
      const updated: WorldState = {
        ...world,
        encounter012: {
          ...enc,
          stepId: 'm012_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      const committed = commitEpisodeConclusion(world, updated, '012', {
        variation: 'fronteira_de_sal',
        outcomeMode: 'realized',
        missingObservation:
          'Teste a fronteira de sal e observe a chama firmar-se antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_012_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }
  }

  if (episodeId === '013') {
    const enc = world.encounter013;
    if (choiceId === 'c013_pegar_acucareiro') return startSugarActionIn013(world);
    if (choiceId === 'c013_tocar_sineta') return ringBrassBellIn013(world);
    if (choiceId === 'c013_escutar_porta') {
      return {
        world: {
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter013: {
            ...enc,
            stepId: 'm013_hoje_nao',
            voiceThanked: true,
            framing: 'plano_encontro',
            bodePose: 'direcionar_porta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c013_pousar_acucareiro') return chooseSugarAfterNoIn013(world, 'set_down');
    if (choiceId === 'c013_usar_depois') return chooseSugarAfterNoIn013(world, 'used_later');
  }

  if (episodeId === '015') {
    const enc = world.encounter015;
    if (choiceId === 'c015_testar_corda') return testCupCordTensionIn015(world);
    if (choiceId === 'c015_cortar_corda_jogador') {
      return cutCordWithCleanKnifeIn015(world, 'player', undefined, { accessibleShortcut: true });
    }
    if (choiceId === 'c015_pedir_ajuda_bode') return cutCordWithCleanKnifeIn015(world, 'bode');
    if (choiceId === 'c015_mover_xicara_livre') return moveCupFreelyAfterCutIn015(world);
    if (choiceId === 'c015_aguardar_faca') return finishBodeKnifeCleanupIn015(world);
    if (choiceId === 'c015_concluir') {
      if (!enc.cordCut || !enc.cupMovedFreelyAfterCut || !enc.bodePutKnifeAway) {
        return {
          world: {
            ...world,
            lastObservation:
              'Aguarde o Bode terminar de limpar e guardar a faca pequena antes de encerrar a manhã.',
          },
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'bode_knife_not_put_away',
        };
      }
      const updated: WorldState = {
        ...world,
        encounter015: {
          ...enc,
          stepId: 'm015_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      const committed = commitEpisodeConclusion(world, updated, '015', {
        variation: enc.cutBy === 'bode' ? 'corte_com_bode' : 'corte_direto',
        outcomeMode: 'realized',
        missingObservation:
          'Corte a corda, experimente mover a xícara livre e aguarde o Bode guardar a faca antes de encerrar.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_015_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }
  }

  if (episodeId === '016') {
    const enc = world.encounter016;
    if (choiceId === 'c016_acender_lampiao') return lightLanternIn016(world);
    if (choiceId === 'c016_aproximar_soleira') return setCellarDescentViewIn016(world, 'door_threshold');
    if (choiceId === 'c016_iluminar_degrau') {
      const target = getStepTargetForView016(enc.descentView ?? 'table');
      const solved = solveLanternPositionForFlameTarget016(target.x, target.y);
      return moveLanternBeamIn016(world, solved.x, solved.y);
    }
    if (choiceId === 'c016_descer_degraus') return setCellarDescentViewIn016(world, 'cellar_steps');
    if (choiceId === 'c016_iluminar_prateleira') {
      const shelfTarget = SHELF_ITEM_POSITIONS_016.frasco_medo;
      const solved = solveLanternPositionForFlameTarget016(shelfTarget.x, shelfTarget.y);
      return moveLanternBeamIn016(world, solved.x, solved.y);
    }
    if (choiceId === 'c016_observar_vestigio') {
      const shelfTarget = SHELF_ITEM_POSITIONS_016.frasco_medo;
      const solved = solveLanternPositionForFlameTarget016(shelfTarget.x, shelfTarget.y);
      const aimed = isShelfItemIlluminated016(enc, 'frasco_medo')
        ? world
        : moveLanternBeamIn016(world, solved.x, solved.y).world;
      return inspectCellarShelfItemIn016(aimed, 'frasco_medo');
    }
    if (choiceId === 'c016_concluir') {
      if (
        !enc.lanternLit ||
        !enc.stepsIlluminated ||
        !enc.shelfIlluminated ||
        enc.inspectedShelfItems.length < 1
      ) {
        return {
          world: {
            ...world,
            lastObservation:
              'Observe ao menos um vestígio iluminado na prateleira do porão antes de voltar à mesa.',
          },
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'shelf_item_not_inspected',
        };
      }
      const updated: WorldState = {
        ...world,
        portal1: {
          ...world.portal1,
          lanternLitOnStairs: true,
        },
        encounter016: {
          ...enc,
          stepId: 'm016_silencio_livre',
          descentView: 'table',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      const committed = commitEpisodeConclusion(world, updated, '016', {
        variation: 'luz_que_desce',
        outcomeMode: 'realized',
        missingObservation:
          'Ilumine os degraus e observe ao menos um vestígio na prateleira do porão antes de encerrar.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_016_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }
  }

  if (episodeId === '017') {
    const enc = world.encounter017;
    if (choiceId === 'c017_aproximar_mesa') {
      // Staggered Bode intervention 1: rotate marked cup to face the light
      const afterRotate = applyBodeStaggeredAction017(enc, 'rotate_cup');
      return {
        world: {
          ...world,
          encounter017: {
            ...afterRotate,
            stepId: 'm017_reorganizar_mesa',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };
    }
    if (choiceId === 'c017_seguir_xicara_marcada') {
      // Staggered Bode intervention 2: push small knife aside (still executes if player left table as-is)
      const afterKnife = applyBodeStaggeredAction017(
        applyBodeStaggeredAction017(enc, 'rotate_cup'),
        'push_knife'
      );
      return {
        world: {
          ...world,
          encounter017: {
            ...afterKnife,
            stepId: 'm017_xicara_marcada',
            leftAsIsChosen: enc.reorganizedCount === 0,
            framing: 'plano_encontro',
          },
        },
        audioCue: 'silver',
        changed: true,
      };
    }
    if (choiceId === 'c017_girar_xicara_marcada') return rotateMarkedCupIn017(world);
    if (choiceId === 'c017_ouvir_voz_porta') {
      // Staggered Bode intervention 3: shift empty adult chair (Cadeira Pequena stays immobile)
      const afterChair = applyBodeStaggeredAction017(
        applyBodeStaggeredAction017(enc, 'push_knife'),
        'shift_chair'
      );
      return {
        world: {
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter017: {
            ...afterChair,
            stepId: 'm017_cadeiras_e_voz',
            voiceHeardNotLocked: true,
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }
    if (choiceId === 'c017_concluir') {
      // Staggered Bode intervention 4: nudge marked cup out of rigid line before concluding
      const afterAllBode = applyBodeStaggeredAction017(
        applyBodeStaggeredAction017(
          applyBodeStaggeredAction017(
            applyBodeStaggeredAction017(enc, 'rotate_cup'),
            'push_knife'
          ),
          'shift_chair'
        ),
        'nudge_cup'
      );
      const nextNarrativeObjects = updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
        present: true,
        status: 'Entreaberta para o Espelho do Porão após a décima sétima manhã.',
        event: {
          episodeId: '017',
          text: 'Permaneceu entreaberta sem tranca, abrindo passagem para a Ruptura I.',
        },
      });
      const updated: WorldState = {
        ...world,
        narrativeObjects: nextNarrativeObjects,
        encounter017: {
          ...afterAllBode,
          stepId: 'm017_silencio_livre',
          conversationFinished: true,
          bodePose: 'direcionar_porta',
        },
      };
      const committed = commitEpisodeConclusion(world, updated, '017', {
        variation: enc.reorganizedCount > 0 ? 'mesa_reorganizada' : 'mesa_mantida',
        outcomeMode: 'realized',
        missingObservation:
          'Acompanhe os objetos dispostos sobre a mesa e a voz junto à porta antes de encerrar.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_017_material_events',
        };
      }
      return { world: committed.world, audioCue: 'ceramic', changed: true };
    }
  }

  return { world, audioCue: 'none', changed: false };
}

// ============================================================================
// SHARED MORNING UTILITY HANDLERS FOR 011, 012, 013, 015, 016, 017
// ============================================================================

function updateLateEncounter(
  world: WorldState,
  id: Portal1LateMorningId,
  updater: <T extends Encounter011State | Encounter012State | Encounter013State | Encounter015State | Encounter016State | Encounter017State>(enc: T) => T
): WorldState {
  switch (id) {
    case '011':
      return { ...world, encounter011: updater(world.encounter011) };
    case '012':
      return { ...world, encounter012: updater(world.encounter012) };
    case '013':
      return { ...world, encounter013: updater(world.encounter013) };
    case '015':
      return { ...world, encounter015: updater(world.encounter015) };
    case '016':
      return { ...world, encounter016: updater(world.encounter016) };
    case '017':
      return { ...world, encounter017: updater(world.encounter017) };
  }
}

export function setPortal1LateMorningFraming(
  world: WorldState,
  framing: CameraFraming
): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({ ...enc, framing })),
    audioCue: 'none',
    changed: true,
  };
}

export function sipCoffeeInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const cup = world.tableObjects.xicara;
  if (cup.fill < MIN_DRINKABLE_VOLUME) {
    const normalized = normalizeEmptiedCupState(world);
    return {
      world: {
        ...normalized,
        lastObservation: 'A xícara está vazia. Você pode enchê-la novamente do bule.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const report = consumeCupLiquidWithReport(cup, 0.24);
  const nextWorld = updateLateEncounter(
    {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        xicara: report.cup,
      },
      lastObservation: 'Você toma um gole morno em silêncio.',
    },
    id,
    (enc) => ({
      ...enc,
      sipsTaken: enc.sipsTaken + 1,
      sipAnimationNonce: enc.sipAnimationNonce + 1,
    })
  );
  return { world: nextWorld, audioCue: 'ceramic', changed: true };
}

export function refillCoffeeInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const baseObjects =
    world.tableObjects.bule.fill < 0.2
      ? replenishKettleFreshBrew(world.tableObjects)
      : world.tableObjects;
  const transfer = transferCoffeeFromKettleToCup(baseObjects, 0.65);
  return {
    world: {
      ...world,
      tableObjects: transfer.objects,
      lastObservation: 'O bule despeja café escuro de volta na xícara.',
    },
    audioCue: 'pour',
    changed: transfer.transferred > 0,
  };
}

export function askEverydayTopicInPortal1LateMorning(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const topic = PORTAL1_LATE_MORNING_EVERYDAY_TOPICS[id].find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      bodePose: topic.pose,
      activeEverydayReply: topic.reply,
      exploredEverydayTopics: enc.exploredEverydayTopics.includes(topicId)
        ? enc.exploredEverydayTopics
        : [...enc.exploredEverydayTopics, topicId],
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function enterSilenceInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      isDwellingInSilence: true,
      bodePose: 'repouso',
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function exitSilenceInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      isDwellingInSilence: false,
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function cycleBodeIdleInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const poses: BodePose[] = ['repouso', 'olhar_xicara', 'escuta', 'direcionar_porta'];
  return {
    world: updateLateEncounter(world, id, (enc) => {
      const idx = poses.indexOf(enc.bodeIdleBehavior ?? enc.bodePose);
      return {
        ...enc,
        bodeIdleBehavior: poses[(idx + 1) % poses.length],
      };
    }),
    audioCue: 'none',
    changed: true,
  };
}
