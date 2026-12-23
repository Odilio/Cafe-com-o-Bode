/**
 * Pure kinematic model for Cup 007's Containment Lock (Part V — Items 26–37).
 *
 * All 8 separated physical pieces share ONE unified SVG coordinate space (`360 × 300`):
 *   1. Placa fixa          (wrought-iron escutcheon mounted to the cellar door)
 *   2. Tampa de inspeção   (small sliding iron cover obscuring the internal recess)
 *   3. Disco               (slotted rotary disk driven by the rusty key)
 *   4. Articulação         (internal linkage arm coupling the disk to the bolt)
 *   5. Ferrolho            (heavy iron sliding bolt — always stopped by the immovable batente)
 *   6. Alavanca            (external wrought-iron lever restricted by `Limite = 0.20 + 0.80 * K`)
 *   7. Batente             (immovable solid iron stop block permanently preventing bolt withdrawal)
 *   8. Chave               (rusty iron key engaged strictly via its real bit/tip point)
 */

export const LOCK007_SVG_WIDTH = 360;
export const LOCK007_SVG_HEIGHT = 300;

/** Keyhole center in the unified 360×300 lock SVG coordinate space */
export const LOCK007_KEYHOLE_POS = { x: 112, y: 152 } as const;

/** Key resting bow position (to the right of the plate, held in the player's reach at threshold) */
export const LOCK007_KEY_REST_BOW_POS = { x: 296, y: 214 } as const;

/**
 * Vector from the rusty key's bow center (where fingers pinch) to its real bit/tip point
 * when oriented horizontally toward the keyhole at rest.
 */
export const LOCK007_KEY_TIP_OFFSET_FROM_BOW = { dx: -76, dy: 4 } as const;

/** Generous ergonomic catch radius around the keyhole center evaluated strictly at the key's real tip/bit */
export const LOCK007_KEY_ENGAGE_RADIUS_PX = 46;

/** Mechanical angular travel of the rusty key inside the disk (`0..65°`) */
export const LOCK007_KEY_MAX_DEG = 65;

/** Base lever travel available before turning the key (`20%`) */
export const LOCK007_LEVER_BASE_LIMIT = 0.2;

/** Progressive inspection-cover reveal threshold at which the immovable stop (`batente`) is clearly exposed */
export const LOCK007_REVEAL_THRESHOLD = 0.85;

/** Fixed position of the external lever pivot in the unified 360×300 SVG coordinate space */
export const LOCK007_LEVER_PIVOT = { x: 222, y: 184 } as const;

export interface Point2D {
  x: number;
  y: number;
}

export interface KeyTipEngagement007 {
  keyTipPos: Point2D;
  distancePx: number;
  withinEngageRadius: boolean;
}

export interface ContainmentLock007Input {
  keyEngaged: boolean;
  keyAngleDeg: number;
  /** Desired normalized lever pull intent in `[0..1]` */
  leverIntent: number;
}

export interface ContainmentLock007State {
  keyEngaged: boolean;
  /** Clamped key rotation in `[0..65]` degrees */
  keyAngleDeg: number;
  /** `K = clamp01(keyAngleDeg / 65)` */
  K: number;
  /** Desired normalized lever intent in `[0..1]` */
  leverIntent: number;
  /** `Limite = 0.20 + 0.80 * K` */
  leverLimit: number;
  /** `Aefetivo = min(leverIntent, Limite)` */
  Aefetivo: number;
  /** True when the player pushes the lever into its current mechanical stop */
  leverHittingLimit: boolean;
  /** `R = K * Aefetivo` (`0..1`), governing the sliding inspection cover */
  R: number;
  /** True once `R >= 0.85` — inspection cover has slid far enough to clearly expose the immovable `batente` */
  stopRevealed: boolean;
  /** True whenever key reaches its mechanical resistance limit (`>= 64°`) */
  keyAtResistanceLimit: boolean;
  /** Separated piece kinematics in unified 360×300 SVG coordinates */
  diskAngleDeg: number;
  linkagePivotAngleDeg: number;
  /** Horizontal bolt shift in SVG px (positive = toward left/retracting, permanently arrested before crossing batente) */
  boltTravelPx: number;
  /** Bolt is physically pressing against the immovable `batente` (door remains closed on Morning 007) */
  boltPressedAgainstStop: boolean;
  /** External lever angle in degrees (0° resting horizontal -> -48° fully pulled) */
  leverAngleDeg: number;
  /** Inspection cover horizontal slide in SVG px (`0` fully closed -> `84` slid open exposing internal stop) */
  inspectionCoverSlidePx: number;
  /** Always true on Morning 007 — containment is revealed, never bypassed */
  doorRemainsClosed: true;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function round3(value: number): number {
  return Number(value.toFixed(3));
}

/**
 * Computes the physical tip/bit coordinate of the rusty key from its bow center and rotation angle.
 */
export function computeKeyTipPos007(bowPos: Point2D, rotationDeg = 0): Point2D {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const ox = LOCK007_KEY_TIP_OFFSET_FROM_BOW.dx;
  const oy = LOCK007_KEY_TIP_OFFSET_FROM_BOW.dy;
  return {
    x: Number((bowPos.x + ox * cos - oy * sin).toFixed(1)),
    y: Number((bowPos.y + ox * sin + oy * cos).toFixed(1)),
  };
}

/**
 * Evaluates whether the real key tip/bit is positioned inside the keyhole engagement zone.
 * Rejects false engagements where only the key's handle/bow hovers near the escutcheon.
 */
export function evaluateKeyTipEngagement007(
  bowPos: Point2D,
  rotationDeg = 0
): KeyTipEngagement007 {
  const keyTipPos = computeKeyTipPos007(bowPos, rotationDeg);
  const distancePx = Number(
    Math.hypot(
      keyTipPos.x - LOCK007_KEYHOLE_POS.x,
      keyTipPos.y - LOCK007_KEYHOLE_POS.y
    ).toFixed(1)
  );
  return {
    keyTipPos,
    distancePx,
    withinEngageRadius: distancePx <= LOCK007_KEY_ENGAGE_RADIUS_PX,
  };
}

/**
 * Evaluates the exact coupled kinematics of Cup 007's Containment Lock:
 * - `K = clamp01(keyAngleDeg / 65)` (0 when key is not seated in the keyhole)
 * - `Limite = 0.20 + 0.80 * K`
 * - `Aefetivo = min(A, Limite)`
 * - `R = K * Aefetivo`
 * - `stopRevealed = R >= 0.85`
 */
export function evaluateContainmentLock007(
  input: ContainmentLock007Input
): ContainmentLock007State {
  const keyEngaged = Boolean(input.keyEngaged);
  const keyAngleDeg = keyEngaged
    ? Number(Math.max(0, Math.min(LOCK007_KEY_MAX_DEG, input.keyAngleDeg)).toFixed(1))
    : 0;
  const K = round3(clamp01(keyAngleDeg / LOCK007_KEY_MAX_DEG));

  const leverIntent = round3(clamp01(input.leverIntent));
  const leverLimit = round3(LOCK007_LEVER_BASE_LIMIT + (1 - LOCK007_LEVER_BASE_LIMIT) * K);
  const Aefetivo = round3(Math.min(leverIntent, leverLimit));
  const leverHittingLimit = leverIntent > leverLimit + 0.015;

  const R = round3(K * Aefetivo);
  const stopRevealed = R >= LOCK007_REVEAL_THRESHOLD;
  const keyAtResistanceLimit = keyEngaged && keyAngleDeg >= LOCK007_KEY_MAX_DEG - 1;

  // Separated mechanical responses inside the shared coordinate space:
  // 1. Disk rotates smoothly with the seated key (`0..65°`)
  const diskAngleDeg = keyAngleDeg;
  // 2. Internal linkage swings to push the bolt right against the immovable `batente`
  const linkagePivotAngleDeg = Number((K * 34 + Aefetivo * 10).toFixed(2));
  // 3. Bolt translates only up to 16px, where its squared nose makes solid iron contact with the fixed `batente`
  const boltTravelPx = Number(Math.min(16, K * 11.5 + Aefetivo * 4.5).toFixed(2));
  const boltPressedAgainstStop = boltTravelPx >= 11.2 || K >= 0.85;
  // 4. External lever swings upward from 0° to -48° proportionally to `Aefetivo`
  const leverAngleDeg = Number((-Aefetivo * 48).toFixed(2));
  // 5. Small sliding inspection cover opens progressively with `R = K * Aefetivo` (`0..84px`)
  const inspectionCoverSlidePx = Number((R * 84).toFixed(2));

  return {
    keyEngaged,
    keyAngleDeg,
    K,
    leverIntent,
    leverLimit,
    Aefetivo,
    leverHittingLimit,
    R,
    stopRevealed,
    keyAtResistanceLimit,
    diskAngleDeg,
    linkagePivotAngleDeg,
    boltTravelPx,
    boltPressedAgainstStop,
    leverAngleDeg,
    inspectionCoverSlidePx,
    doorRemainsClosed: true,
  };
}
