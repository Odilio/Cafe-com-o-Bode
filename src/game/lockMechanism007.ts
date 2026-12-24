/**
 * Pure kinematic model for Cup 007's Observation & Containment Instrument (Part II — Items 4–18).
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
 *    - Mutual geometric coherence: while cover occupies `(12, 36)`, key rotation is bounded to `[25.375°, 39.625°]`;
 *      once cover passes `>= 36`, full `[0°, 65°]` key rotation is restored so the player can watch the bolt hit the stop!
 */

export const LOCK007_SVG_WIDTH = 500;
export const LOCK007_SVG_HEIGHT = 300;

/** Keyhole / rotary disk center `O = (112, 130)` in unified `500 × 300` coordinates */
export const LOCK007_KEYHOLE_POS = { x: 112, y: 130 } as const;

/** Key resting bow position to the right of the cover within comfortable reach at the cellar threshold */
export const LOCK007_KEY_REST_BOW_POS = { x: 422, y: 222 } as const;

/**
 * Vector from the rusty key's bow center (where fingers pinch) to its real bit/tip point
 * when oriented horizontally toward the keyhole at rest.
 */
export const LOCK007_KEY_TIP_OFFSET_FROM_BOW = { dx: -72, dy: 4 } as const;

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
  /** Clamped key rotation in `[0..65]` degrees */
  keyAngleDeg: number;
  /** Normalized key rotation `keyAngleDeg / 65` */
  K: number;
  /** Center displacement of the moving witness slot `d = 0.8 * (θ - 32.5)` */
  witnessDisplacement: number;
  /** Witness slot overlap correspondence `C ∈ [0, 1]` */
  correspondenceC: number;
  /** True when `C >= 0.85` (`θ ∈ [25.375°, 39.625°]`) */
  correspondenceAligned: boolean;
  /** Current effective cover horizontal slide in `[0..133]` */
  coverSlidePx: number;
  /** Normalized cover slide in `[0..1]` */
  coverSlideNormalized: number;
  /** True while cover physically occupies the interference passage `(12, 36)` */
  coverInInterferenceZone: boolean;
  /** True once cover has cleared the interference zone (`>= 36`) */
  coverClearedGate: boolean;
  /** True when cover is slid far enough (`>= 72`) to clearly observe the internal mechanism */
  interiorExposed: boolean;
  /** Rigid crank-slider coordinates for disk pin, linkage rod (`ℓ = 70`), and bolt */
  geometry: CrankSliderGeometry007;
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

function round3(value: number): number {
  return Number(value.toFixed(3));
}

/**
 * Computes the exact witness aperture overlap correspondence `C ∈ [0, 1]` for a given key angle `θ ∈ [0, 65]`:
 *   d = 0.8 * (θ - 32.5)
 *   Fixed aperture:  [-12, 12]
 *   Moving aperture: [d - 9, d + 9]
 *   C = max(0, min(12, d + 9) - max(-12, d - 9)) / 18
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
    displacement: round3(d),
    correspondenceC: round3(C),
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
    pinX: round3(pinX),
    pinY: round3(pinY),
    lugX: round3(lugX),
    lugY,
    rodLength: round3(rodLength),
    boltNoseX: round3(boltNoseX),
    boltTranslateX: round3(boltTranslateX),
  };
}

/** Fixed X coordinate of the immovable `batente`'s right contact face, reached strictly at `θ = 65°` */
export const LOCK007_BATENTE_CONTACT_X = computeCrankSliderGeometry007(LOCK007_KEY_MAX_DEG).boltNoseX;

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
 * Pure constrained transition when the player turns the engaged key toward `proposedAngleDeg`.
 * - Enforces `[0°, 65°]` physical limits (contact with fixed `batente` at `65°`).
 * - While the cover occupies the interference zone `(12, 36)`, clamps key rotation strictly
 *   to `[25.375°, 39.625°]` so pieces never pass through each other.
 * - Never moves the cover autonomously when the key turns.
 */
export function stepKeyRotation007(
  current: ContainmentLock007Input,
  proposedAngleDeg: number
): LockStepResult007 {
  const currentSlide = clamp(current.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  if (!current.keyEngaged) {
    return {
      nextKeyAngleDeg: 0,
      nextCoverSlidePx: currentSlide,
      blockedBy: 'none',
      changed: false,
    };
  }
  const currentAngle = clamp(current.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const rawClamped = clamp(proposedAngleDeg, 0, LOCK007_KEY_MAX_DEG);
  const inInterference =
    currentSlide > LOCK007_COVER_GATE_START + 0.001 &&
    currentSlide < LOCK007_COVER_GATE_END - 0.001;

  let nextAngle = rawClamped;
  let blockedBy: LockStepResult007['blockedBy'] = 'none';

  if (inInterference) {
    const gated = clamp(rawClamped, LOCK007_COMPATIBLE_ANGLE_MIN, LOCK007_COMPATIBLE_ANGLE_MAX);
    if (Math.abs(gated - rawClamped) > 1e-6) {
      blockedBy = 'cover_interference_on_key';
    }
    nextAngle = gated;
  } else if (proposedAngleDeg >= LOCK007_KEY_MAX_DEG - 0.01) {
    const geom = computeCrankSliderGeometry007(nextAngle);
    const gap = Math.max(0, geom.boltNoseX - LOCK007_BATENTE_CONTACT_X);
    if (gap <= LOCK007_CONTACT_GAP_TOLERANCE_PX) {
      blockedBy = 'batente_stop';
    }
  }

  const roundedAngle = Number(nextAngle.toFixed(2));
  return {
    nextKeyAngleDeg: roundedAngle,
    nextCoverSlidePx: Number(currentSlide.toFixed(2)),
    blockedBy,
    changed: Math.abs(roundedAngle - currentAngle) > 1e-4 || blockedBy !== 'none',
  };
}

/**
 * Pure constrained transition when the player slides the inspection cover handle toward `proposedSlidePx`.
 * - If `C < 0.85`:
 *     * Opening from `<= 12` stops strictly at `12` (`gate_opening`) and NEVER stores blocked intent.
 *     * Closing from `>= 36` stops strictly at `36` (`gate_closing`) until the key returns to `[25.375°, 39.625°]`.
 * - If `C >= 0.85`, slides freely across `[0, 133]`.
 */
export function stepCoverSlide007(
  current: ContainmentLock007Input,
  proposedSlidePx: number
): LockStepResult007 {
  const currentAngle = current.keyEngaged
    ? clamp(current.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG)
    : 0;
  const currentSlide = clamp(current.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  let target = clamp(proposedSlidePx, 0, LOCK007_COVER_MAX_SLIDE);
  const witness = computeWitnessCorrespondence007(currentAngle);
  let blockedBy: LockStepResult007['blockedBy'] = 'none';

  if (!witness.aligned) {
    if (currentSlide <= LOCK007_COVER_GATE_START + 0.001 && target > LOCK007_COVER_GATE_START) {
      target = LOCK007_COVER_GATE_START;
      blockedBy = 'gate_opening';
    } else if (currentSlide >= LOCK007_COVER_GATE_END - 0.001 && target < LOCK007_COVER_GATE_END) {
      target = LOCK007_COVER_GATE_END;
      blockedBy = 'gate_closing';
    }
  }

  const roundedSlide = Number(target.toFixed(2));
  return {
    nextKeyAngleDeg: Number(currentAngle.toFixed(2)),
    nextCoverSlidePx: roundedSlide,
    blockedBy,
    changed: Math.abs(roundedSlide - currentSlide) > 1e-4 || blockedBy !== 'none',
  };
}

/**
 * Evaluates the full geometric & mechanical state of Cup 007's Observation Instrument.
 */
export function evaluateContainmentLock007(
  input: ContainmentLock007Input
): ContainmentLock007State {
  const keyEngaged = Boolean(input.keyEngaged);
  const keyAngleDeg = keyEngaged
    ? Number(clamp(input.keyAngleDeg, 0, LOCK007_KEY_MAX_DEG).toFixed(2))
    : 0;
  const coverSlidePx = Number(clamp(input.coverSlidePx, 0, LOCK007_COVER_MAX_SLIDE).toFixed(2));
  const K = round3(keyAngleDeg / LOCK007_KEY_MAX_DEG);

  const witness = computeWitnessCorrespondence007(keyAngleDeg);
  const geometry = computeCrankSliderGeometry007(keyAngleDeg);
  const gapPx = round3(Math.max(0, geometry.boltNoseX - LOCK007_BATENTE_CONTACT_X));
  const boltPressedAgainstStop = keyEngaged && gapPx <= LOCK007_CONTACT_GAP_TOLERANCE_PX;

  const coverInInterferenceZone =
    coverSlidePx > LOCK007_COVER_GATE_START + 0.001 &&
    coverSlidePx < LOCK007_COVER_GATE_END - 0.001;
  const coverClearedGate = coverSlidePx >= LOCK007_COVER_GATE_END - 0.001;
  const interiorExposed = coverSlidePx >= LOCK007_INTERIOR_EXPOSED_SLIDE;
  const stopRevealed = interiorExposed && boltPressedAgainstStop;

  return {
    keyEngaged,
    keyAngleDeg,
    K,
    witnessDisplacement: witness.displacement,
    correspondenceC: witness.correspondenceC,
    correspondenceAligned: witness.aligned,
    coverSlidePx,
    coverSlideNormalized: round3(coverSlidePx / LOCK007_COVER_MAX_SLIDE),
    coverInInterferenceZone,
    coverClearedGate,
    interiorExposed,
    geometry,
    batenteContactX: LOCK007_BATENTE_CONTACT_X,
    gapPx,
    boltPressedAgainstStop,
    stopRevealed,
    diskAngleDeg: keyAngleDeg,
    witnessPlateTranslateX: round3(3 * witness.displacement),
    doorRemainsClosed: true,
  };
}
