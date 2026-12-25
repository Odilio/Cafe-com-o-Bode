/**
 * Pure kinematic model for Cup 007's Observation & Containment Instrument (Part II — Items 3–11).
 *
 * Adapted directly from the functional prototype `Estudo_Mecanismo_de_Observacao.html`
 * inside one unified `500 × 300` mechanical coordinate space, combining TWO distinct circuits:
 *
 * 1. Containment Circuit (limited travel, permanently arrested by the fixed `batente`):
 *    - Key (`Chave`, engaged strictly via real bit/tip contact, rotating around `O = (112, 130)` in `[0°, 65°]`)
 *    - Rotary brass disk (`Disco`, crank radius `r = 24`)
 *    - Rigid connecting rod (`Articulação`, constant length `ℓ = 70`, horizontal cursor `Qy = 130`)
 *    - Forged iron bolt (`Ferrolho`, derived strictly from `Qx`)
 *    - Immovable stop (`Batente`, fixed at `endX = geo(65).lug - 14`, contact determined strictly by `gapPx`)
 *
 * 2. Observation Circuit (reveals the internal containment without ever opening the door):
 *    - Fixed witness aperture (`[-12, +12]`, width `24`)
 *    - Moving brass witness plate driven by `d = 0.8 * (θ - 32.5)`, slot `[d - 9, d + 9]`, width `18`
 *    - Effective overlap `C = max(0, min(12, d + 9) - max(-12, d - 9)) / 18`
 *    - Sliding iron cover (`Cobertura deslizante`, `slide ∈ [0, 133]`) with three zones:
 *        * `[0, 12]`: initial free play
 *        * `(12, 36)`: interference zone requiring `C >= 0.85` (`θ ∈ [25.375°, 39.625°]`)
 *        * `[36, 133]`: free travel exposing the internal mechanism
 *    - Mutual geometric coherence (Items 4–5):
 *        * While cover occupies `(12, 36)`, key rotation is bounded strictly to `[25.375°, 39.625°]`
 *          at full floating-point precision AND key withdrawal is physically blocked.
 *        * Once cover passes `>= 36`, full `[0°, 65°]` key rotation and withdrawal are restored.
 *    - Physical key orientation continuity (Item 6):
 *        * Free key and seated key share the exact same bow-to-tip vector `{ dx: +71, dy: 0 }`:
 *          approaching from the left seats the tip at `(112, 130)` with bow at `(41, 130)` — zero flip.
 */

export const LOCK007_SVG_WIDTH = 500;
export const LOCK007_SVG_HEIGHT = 300;

/** Keyhole / rotary disk center `O = (112, 130)` in unified `500 × 300` coordinates */
export const LOCK007_KEYHOLE_POS = { x: 112, y: 130 } as const;

/**
 * Exact bow-to-tip offset shared continuously before AND after engagement (Item 6):
 * Bow sits 71 units to the left of the tip/bit (`bow = (41, 130)` when tip seats at `O = (112, 130)` at `0°`).
 */
export const LOCK007_KEY_TIP_OFFSET_FROM_BOW = { dx: 71, dy: 0 } as const;

/**
 * Key resting bow position on the lower-left door planks, oriented identically to the seated `0°` key
 * so dragging straight up-right seats the bit into `(112, 130)` with zero orientation inversion.
 */
export const LOCK007_KEY_REST_BOW_POS = { x: 34, y: 236 } as const;

/** Seated bow position at `θ = 0°` — mathematically identical to `KEYHOLE_POS - KEY_TIP_OFFSET_FROM_BOW` */
export const LOCK007_KEY_SEATED_BOW_ZERO_POS = {
  x: LOCK007_KEYHOLE_POS.x - LOCK007_KEY_TIP_OFFSET_FROM_BOW.dx,
  y: LOCK007_KEYHOLE_POS.y - LOCK007_KEY_TIP_OFFSET_FROM_BOW.dy,
} as const;

/** Generous ergonomic catch radius around the keyhole center evaluated strictly at the key's real tip/bit */
export const LOCK007_KEY_ENGAGE_RADIUS_PX = 46;

/** Mechanical angular travel of the rusty key inside the disk (`0..65°`) */
export const LOCK007_KEY_MAX_DEG = 65;

/** Midpoint angle where the moving witness slot centers cleanly inside the fixed aperture (`C = 1`) */
export const LOCK007_WITNESS_CENTER_DEG = 32.5;

/** Fixed witness aperture half-width (`24 / 2 = 12`) and moving slot half-width (`18 / 2 = 9`) */
export const LOCK007_WITNESS_FIXED_HALF = 12;
export const LOCK007_WITNESS_MOVING_HALF = 9;
export const LOCK007_WITNESS_DISP_PER_DEG = 0.8;

/** Minimum witness overlap required to traverse the cover interference zone (`C >= 0.85`) */
export const LOCK007_CORRESPONDENCE_THRESHOLD = 0.85;

/** Exact angular bounds where `C >= 0.85`: `[25.375°, 39.625°]` */
export const LOCK007_COMPATIBLE_ANGLE_MIN = 25.375;
export const LOCK007_COMPATIBLE_ANGLE_MAX = 39.625;

/** Cover rail travel constants in unified `500 × 300` prototype coordinates */
export const LOCK007_COVER_GATE_START = 12;
export const LOCK007_COVER_GATE_END = 36;
export const LOCK007_COVER_MAX_SLIDE = 133;

/** Slide position beyond which the internal cavity and batente are clearly exposed to observation */
export const LOCK007_INTERIOR_EXPOSED_SLIDE = 72;

/** Rigid crank-slider linkage geometry (`O = (112, 130)`, `r = 24`, `ℓ = 70`) */
export const LOCK007_CRANK_RADIUS = 24;
export const LOCK007_ROD_LENGTH = 70;
export const LOCK007_BOLT_LOCAL_LUG_X = 206;
export const LOCK007_BOLT_NOSE_OFFSET_FROM_LUG = 14;

/** Surface-contact numerical tolerance preventing floating-point jitter without fabricating premature contact */
export const LOCK007_CONTACT_GAP_TOLERANCE_PX = 0.05;

/** Legacy alias kept for compatibility with callers referencing lever pivot / base threshold */
export const LOCK007_REVEAL_THRESHOLD = LOCK007_CORRESPONDENCE_THRESHOLD;
export const LOCK007_LEVER_PIVOT = { x: 220, y: 136 } as const;

export interface Point2D {
  x: number;
  y: number;
}

export interface KeyTipEngagement007 {
  keyTipPos: Point2D;
  distancePx: number;
  withinEngageRadius: boolean;
}

export interface CrankSliderGeometry007 {
  /** Crank pin on the rotating disk (`Px, Py`) */
  pinX: number;
  pinY: number;
  /** Slider lug on the bolt constrained to `y = 130` (`Qx, Qy`) */
  lugX: number;
  lugY: number;
  /** Verified rigid distance `hypot(Qx - Px, Qy - Py)` — always equal to `70` */
  rodLength: number;
  /** World X coordinate of the bolt's left contact face (`lugX - 14`) */
  boltNoseX: number;
  /** Horizontal SVG translation applied to the bolt group (`lugX - 206`) */
  boltTranslateX: number;
}

export interface ContainmentLock007Input {
  keyEngaged: boolean;
  keyAngleDeg: number;
  /** Current effective horizontal slide of the inspection cover in `[0..133]` (never blocked intent!) */
  coverSlidePx: number;
}

export interface ContainmentLock007State {
  keyEngaged: boolean;
  /** Clamped key rotation in `[0..65]` degrees (full floating-point precision, Item 5) */
  keyAngleDeg: number;
  /** Normalized key rotation `keyAngleDeg / 65` */
  keyTurnRatio: number;
  /** Current effective horizontal slide of the inspection cover in `[0..133]` (full floating-point precision) */
  coverSlidePx: number;
  /** Normalized cover opening `[0..1]` */
  coverOpenRatio: number;
  /** Witness slot displacement `d = 0.8 * (θ - 32.5)` */
  witnessDisplacement: number;
  /** Exact witness overlap correspondence `C ∈ [0, 1]` */
  correspondenceC: number;
  /** True strictly when `C >= 0.85` (`θ ∈ [25.375°, 39.625°]`) */
  correspondenceAligned: boolean;
  /** True while the sliding cover physically occupies the interference band `(12, 36)` */
  coverInInterferenceZone: boolean;
  /** True when the key may be physically withdrawn without colliding with the sliding cover (Item 4) */
  canWithdrawKey: boolean;
  /** True once the sliding cover has moved far enough (`>= 72`) to expose the internal cavity */
  interiorExposed: boolean;
  /** Exact rigid crank-slider geometry (`ℓ = 70`) */
  crankSlider: CrankSliderGeometry007;
  /** Fixed X coordinate of the immovable `batente`'s right contact face (`geo(65).lugX - 14`) */
  batenteContactX: number;
  /** Effective physical clearance in SVG units between bolt nose and fixed `batente` (`>= 0`) */
  gapPx: number;
  /** True strictly when the bolt surface physically touches the fixed `batente` (`gapPx <= 0.05`) */
  boltPressedAgainstStop: boolean;
  /** True when the player can visually witness the bolt contacting the fixed `batente` (cavity open + contact) */
  stopRevealed: boolean;
  /** Disk rotation angle in degrees (coupled 1:1 to seated key) */
  diskAngleDeg: number;
  /** Witness brass plate horizontal translation (`3 * d`) inside the upper aperture */
  witnessPlateTranslateX: number;
  /** Always true on Morning 007 — containment is understood, never opened */
  doorRemainsClosed: true;
}

export interface LockStepResult007 {
  nextKeyAngleDeg: number;
  nextCoverSlidePx: number;
  blockedBy: 'none' | 'cover_interference_on_key' | 'gate_opening' | 'gate_closing' | 'batente_stop';
  changed: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function isCoverInsideInterferenceBand(slidePx: number): boolean {
  return slidePx > LOCK007_COVER_GATE_START + 1e-6 && slidePx < LOCK007_COVER_GATE_END - 1e-6;
}

/**
 * Computes the exact witness aperture overlap correspondence `C ∈ [0, 1]` for a given key angle `θ ∈ [0, 65]`:
 *   d = 0.8 * (θ - 32.5)
 *   Fixed aperture:  [-12, 12]
 *   Moving aperture: [d - 9, d + 9]
 *   C = max(0, min(12, d + 9) - max(-12, d - 9)) / 18
 *
 * Preserves full IEEE-754 floating-point precision so boundary angles `25.375°` and `39.625°`
 * evaluate to exact `C = 0.85` without rounding distortion (Item 5).
 */
export function computeWitnessCorrespondence007(angleDeg: number): {
  displacement: number;
  correspondenceC: number;
  aligned: boolean;
} {
  const theta = clamp(angleDeg, 0, LOCK007_KEY_MAX_DEG);
  const d = LOCK007_WITNESS_DISP_PER_DEG * (theta - LOCK007_WITNESS_CENTER_DEG);
  const overlapWidth = Math.max(
    0,
    Math.min(LOCK007_WITNESS_FIXED_HALF, d + LOCK007_WITNESS_MOVING_HALF) -
      Math.max(-LOCK007_WITNESS_FIXED_HALF, d - LOCK007_WITNESS_MOVING_HALF)
  );
  const C = overlapWidth / (LOCK007_WITNESS_MOVING_HALF * 2);
  return {
    displacement: d,
    correspondenceC: C,
    aligned: C >= LOCK007_CORRESPONDENCE_THRESHOLD - 1e-9,
  };
}

/**
 * Exact rigid crank-slider geometry for the containment circuit (`O = (112, 130)`, `r = 24`, `ℓ = 70`).
 * Guarantees `hypot(Qx - Px, Qy - Py) === 70` at every angle `θ ∈ [0, 65]`.
 */
export function computeCrankSliderGeometry007(angleDeg: number): CrankSliderGeometry007 {
  const theta = clamp(angleDeg, 0, LOCK007_KEY_MAX_DEG);
  const rad = (theta * Math.PI) / 180;
  const pinX = LOCK007_KEYHOLE_POS.x + LOCK007_CRANK_RADIUS * Math.cos(rad);
  const pinY = LOCK007_KEYHOLE_POS.y + LOCK007_CRANK_RADIUS * Math.sin(rad);
  const dy = LOCK007_KEYHOLE_POS.y - pinY;
  const dx = Math.sqrt(Math.max(0, LOCK007_ROD_LENGTH * LOCK007_ROD_LENGTH - dy * dy));
  const lugX = pinX + dx;
  const lugY = LOCK007_KEYHOLE_POS.y;
  const rodLength = Math.hypot(lugX - pinX, lugY - pinY);
  const boltNoseX = lugX - LOCK007_BOLT_NOSE_OFFSET_FROM_LUG;
  const boltTranslateX = lugX - LOCK007_BOLT_LOCAL_LUG_X;
  return {
    pinX,
    pinY,
    lugX,
    lugY,
    rodLength,
    boltNoseX,
    boltTranslateX,
  };
}

/** Fixed X coordinate of the immovable `batente`'s right contact face, reached strictly at `θ = 65°` */
export const LOCK007_BATENTE_CONTACT_X = computeCrankSliderGeometry007(LOCK007_KEY_MAX_DEG).boltNoseX;

/**
 * Computes the physical tip/bit coordinate of the rusty key from its bow center and rotation angle.
 * Uses the exact same orientation (`dx = +71, dy = 0`) before and after seating (Item 6).
 */
export function computeKeyTipPos007(bowPos: Point2D, rotationDeg = 0): Point2D {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const ox = LOCK007_KEY_TIP_OFFSET_FROM_BOW.dx;
  const oy = LOCK007_KEY_TIP_OFFSET_FROM_BOW.dy;
  return {
    x: bowPos.x + ox * cos - oy * sin,
    y: bowPos.y + ox * sin + oy * cos,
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
  const distancePx = Math.hypot(
    keyTipPos.x - LOCK007_KEYHOLE_POS.x,
    keyTipPos.y - LOCK007_KEYHOLE_POS.y
  );
  return {
    keyTipPos,
    distancePx,
    withinEngageRadius: distancePx <= LOCK007_KEY_ENGAGE_RADIUS_PX,
  };
}

/**
 * Authoritative geometric check governing whether the seated key may be withdrawn (Item 4).
 * While the sliding cover occupies the interference zone `(12, 36)`, the key is physically captured
 * by the observation gate and cannot be removed until the cover clears `<= 12` or `>= 36`.
 */
export function canWithdrawKey007(input: ContainmentLock007Input): {
  allowed: boolean;
  blockedBy: 'none' | 'cover_interference_on_key';
} {
  const slide = clamp(input.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  if (input.keyEngaged && isCoverInsideInterferenceBand(slide)) {
    return { allowed: false, blockedBy: 'cover_interference_on_key' };
  }
  return { allowed: true, blockedBy: 'none' };
}

/**
 * Steps key rotation toward `targetAngleDeg` while strictly respecting mutual geometric coherence
 * with the sliding cover:
 * - While `coverSlidePx ∈ (12, 36)`, key rotation is bounded strictly to `[25.375°, 39.625°]` at full precision.
 * - Once `coverSlidePx <= 12` or `coverSlidePx >= 36`, full `[0°, 65°]` travel is free up to the fixed `batente`.
 */
export function stepKeyRotation007(
  input: ContainmentLock007Input,
  targetAngleDeg: number
): LockStepResult007 {
  const currentAngle = clamp(input.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const currentSlide = clamp(input.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);

  if (!input.keyEngaged) {
    return {
      nextKeyAngleDeg: currentAngle,
      nextCoverSlidePx: currentSlide,
      blockedBy: 'none',
      changed: false,
    };
  }

  const clampedRequested = clamp(targetAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const coverInInterference = isCoverInsideInterferenceBand(currentSlide);

  let nextAngle = clampedRequested;
  let blockedBy: LockStepResult007['blockedBy'] = 'none';

  if (coverInInterference) {
    if (nextAngle < LOCK007_COMPATIBLE_ANGLE_MIN) {
      nextAngle = LOCK007_COMPATIBLE_ANGLE_MIN;
      blockedBy = 'cover_interference_on_key';
    } else if (nextAngle > LOCK007_COMPATIBLE_ANGLE_MAX) {
      nextAngle = LOCK007_COMPATIBLE_ANGLE_MAX;
      blockedBy = 'cover_interference_on_key';
    }
  } else if (targetAngleDeg >= LOCK007_KEY_MAX_DEG - 0.05) {
    blockedBy = 'batente_stop';
  }

  return {
    nextKeyAngleDeg: nextAngle,
    nextCoverSlidePx: currentSlide,
    blockedBy,
    changed: Math.abs(nextAngle - currentAngle) > 1e-6 || blockedBy !== 'none',
  };
}

/**
 * Steps sliding cover translation toward `targetSlidePx` while strictly enforcing the interference
 * zone `(12, 36)` WITHOUT ever storing blocked intent:
 * - Opening (`current <= 12` -> `target > 12`) requires `keyEngaged && C >= 0.85`; otherwise stops cleanly at `12`.
 * - Closing (`current >= 36` -> `target < 36`) requires `keyEngaged && C >= 0.85`; otherwise stops cleanly at `36`.
 * - Safety hardening (Item 4): if `current` is already inside `(12, 36)` and `(!keyEngaged || C < 0.85)`,
 *   refuses incompatible travel instead of allowing escape past the gate.
 */
export function stepCoverSlide007(
  input: ContainmentLock007Input,
  targetSlidePx: number
): LockStepResult007 {
  const currentAngle = clamp(input.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const currentSlide = clamp(input.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  const requested = clamp(targetSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  const witness = computeWitnessCorrespondence007(currentAngle);
  const gateOpen = input.keyEngaged && witness.aligned;

  let nextSlide = requested;
  let blockedBy: LockStepResult007['blockedBy'] = 'none';

  if (isCoverInsideInterferenceBand(currentSlide) && !gateOpen) {
    // Physical containment invariant: never allow the cover to slide out of the interference zone
    // when the key/witness is no longer in a compatible configuration.
    nextSlide = currentSlide;
    blockedBy = requested >= currentSlide ? 'gate_opening' : 'gate_closing';
  } else if (currentSlide <= LOCK007_COVER_GATE_START + 1e-6 && requested > LOCK007_COVER_GATE_START) {
    if (!gateOpen) {
      nextSlide = LOCK007_COVER_GATE_START;
      blockedBy = 'gate_opening';
    }
  } else if (currentSlide >= LOCK007_COVER_GATE_END - 1e-6 && requested < LOCK007_COVER_GATE_END) {
    if (!gateOpen) {
      nextSlide = LOCK007_COVER_GATE_END;
      blockedBy = 'gate_closing';
    }
  }

  return {
    nextKeyAngleDeg: currentAngle,
    nextCoverSlidePx: nextSlide,
    blockedBy,
    changed: Math.abs(nextSlide - currentSlide) > 1e-6 || blockedBy !== 'none',
  };
}

/**
 * Pure deterministic evaluator for Cup 007's Observation & Containment Instrument.
 * All visual pieces, witness overlap, bolt contact, and narrative observations derive strictly from this output.
 */
export function evaluateContainmentLock007(
  input: ContainmentLock007Input
): ContainmentLock007State {
  const keyEngaged = Boolean(input.keyEngaged);
  const keyAngleDeg = clamp(input.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const coverSlidePx = clamp(input.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);

  const witness = computeWitnessCorrespondence007(keyAngleDeg);
  const crankSlider = computeCrankSliderGeometry007(keyAngleDeg);
  const gapPx = Math.max(0, crankSlider.boltNoseX - LOCK007_BATENTE_CONTACT_X);
  const boltPressedAgainstStop = gapPx <= LOCK007_CONTACT_GAP_TOLERANCE_PX;

  const coverInInterferenceZone = isCoverInsideInterferenceBand(coverSlidePx);
  const canWithdrawKey = !keyEngaged || !coverInInterferenceZone;
  const interiorExposed = coverSlidePx >= LOCK007_INTERIOR_EXPOSED_SLIDE;
  const stopRevealed = interiorExposed && boltPressedAgainstStop;

  return {
    keyEngaged,
    keyAngleDeg,
    keyTurnRatio: keyAngleDeg / LOCK007_KEY_MAX_DEG,
    coverSlidePx,
    coverOpenRatio: coverSlidePx / LOCK007_COVER_MAX_SLIDE,
    witnessDisplacement: witness.displacement,
    correspondenceC: witness.correspondenceC,
    correspondenceAligned: witness.aligned,
    coverInInterferenceZone,
    canWithdrawKey,
    interiorExposed,
    crankSlider,
    batenteContactX: LOCK007_BATENTE_CONTACT_X,
    gapPx,
    boltPressedAgainstStop,
    stopRevealed,
    diskAngleDeg: keyAngleDeg,
    witnessPlateTranslateX: witness.displacement * 3,
    doorRemainsClosed: true,
  };
}

/** Duration in ms of the assisted cover rail glide triggered on a legitimate click (not pointer cancel) */
export const LOCK007_ASSISTED_COVER_SLIDE_MS = 540;

export interface AssistedCoverSlideState007 {
  active: boolean;
  startSlidePx: number;
  targetSlidePx: number;
  elapsedMs: number;
  durationMs: number;
}

function easeInOutCubicLock007(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function createAssistedCoverSlide007(
  startSlidePx: number,
  targetSlidePx: number,
  durationMs = LOCK007_ASSISTED_COVER_SLIDE_MS
): AssistedCoverSlideState007 {
  const clampedStart = clamp(startSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  const clampedTarget = clamp(targetSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  return {
    active: Math.abs(clampedTarget - clampedStart) >= 0.5,
    startSlidePx: clampedStart,
    targetSlidePx: clampedTarget,
    elapsedMs: 0,
    durationMs: Math.max(1, durationMs),
  };
}

/**
 * Pure pause-aware stepper for Cup 007's ~540ms assisted cover slide (Portal I Consolidation — Item 3).
 * - While `paused === true`, freezes `elapsedMs` and emits zero updates.
 * - On unpause, resumes smoothly from the exact reached physical position without jumping.
 * - Stops immediately with mechanical resistance when `stepCoverSlide007` encounters an interference gate.
 */
export function advanceAssistedCoverSlide007(
  anim: AssistedCoverSlideState007,
  input: ContainmentLock007Input,
  deltaMs: number,
  paused: boolean
): {
  nextAnim: AssistedCoverSlideState007;
  desiredSlidePx: number;
  step: LockStepResult007 | null;
  shouldEmitUpdate: boolean;
  finished: boolean;
  blockedBy: LockStepResult007['blockedBy'];
} {
  if (!anim.active) {
    return {
      nextAnim: anim,
      desiredSlidePx: input.coverSlidePx,
      step: null,
      shouldEmitUpdate: false,
      finished: true,
      blockedBy: 'none',
    };
  }

  if (paused) {
    return {
      nextAnim: anim,
      desiredSlidePx: input.coverSlidePx,
      step: null,
      shouldEmitUpdate: false,
      finished: false,
      blockedBy: 'none',
    };
  }

  const safeDelta = Number.isFinite(deltaMs) ? Math.max(0, Math.min(120, deltaMs)) : 0;
  const nextElapsed = Math.min(anim.durationMs, anim.elapsedMs + safeDelta);
  const progress = Math.min(1, nextElapsed / anim.durationMs);
  const eased = easeInOutCubicLock007(progress);
  const desiredSlidePx = anim.startSlidePx + (anim.targetSlidePx - anim.startSlidePx) * eased;

  const step = stepCoverSlide007(input, desiredSlidePx);
  const hitGate = step.blockedBy !== 'none';
  const finished = hitGate || progress >= 1;

  return {
    nextAnim: {
      ...anim,
      elapsedMs: nextElapsed,
      active: !finished,
    },
    desiredSlidePx,
    step,
    shouldEmitUpdate: true,
    finished,
    blockedBy: step.blockedBy,
  };
}

