import { ASSETS } from './assets';

export type PlayerHandGestureKind =
  | 'idle'
  | 'cup_approach'
  | 'cup_embrace'
  | 'cup_drag_hold'
  | 'cup_sip_hold'
  | 'pinch_hold'
  | 'fingertip_touch'
  | 'saucer_nudge';

export type PlayerHandPhase = 'idle' | 'entering' | 'resting' | 'retreating';

export type PlayerHandSpriteKey =
  | 'leftCup'
  | 'rightCup'
  | 'rightTouch'
  | 'rightPinch'
  | 'rightFabric'
  | 'rightKnife'
  | 'rightLantern';

export type PlayerHandLandmarkKey =
  | 'palmContact'
  | 'thumbIndexPinch'
  | 'indexTip'
  | 'wristOrigin';

export type PlayerHandObjectKind =
  | 'cup'
  | 'spoon'
  | 'cork'
  | 'key'
  | 'black_lid'
  | 'napkin'
  | 'knife'
  | 'lantern'
  | 'cloth_002'
  | 'mirror_cloth';

export type PlayerHandContactRegion =
  | 'handle'
  | 'side_wall'
  | 'rim'
  | 'crack'
  | 'saucer_rim'
  | 'object_pinch'
  | 'object_tip';

export interface NormalizedPoint {
  readonly x: number;
  readonly y: number;
}

export interface HandSpriteLandmarks {
  readonly src: string;
  readonly palmContact: NormalizedPoint;
  readonly thumbIndexPinch: NormalizedPoint;
  readonly indexTip: NormalizedPoint;
  readonly wristOrigin: NormalizedPoint;
}

/**
 * Measured normalized [0..1] anatomical landmarks on the actual 512×512 painted RGBA hand sprites.
 * Used directly to align palms, thumb-index pinch cavities, and fingertips to real object contact
 * regions instead of guessing from sprite centers. Zero visible markers are ever rendered.
 */
export const HAND_SPRITE_LANDMARKS: Readonly<Record<PlayerHandSpriteKey, HandSpriteLandmarks>> = {
  leftCup: {
    src: ASSETS.maoJogadorEsquerdaXicara,
    palmContact: { x: 0.445, y: 0.465 },
    thumbIndexPinch: { x: 0.635, y: 0.375 },
    indexTip: { x: 0.58, y: 0.17 },
    wristOrigin: { x: 0.175, y: 0.855 },
  },
  rightCup: {
    src: ASSETS.maoJogadorDireitaXicara,
    palmContact: { x: 0.555, y: 0.465 },
    thumbIndexPinch: { x: 0.365, y: 0.375 },
    indexTip: { x: 0.42, y: 0.17 },
    wristOrigin: { x: 0.825, y: 0.855 },
  },
  rightTouch: {
    src: ASSETS.maoJogadorDireitaToque,
    palmContact: { x: 0.5, y: 0.48 },
    thumbIndexPinch: { x: 0.3, y: 0.46 },
    indexTip: { x: 0.19, y: 0.285 },
    wristOrigin: { x: 0.785, y: 0.765 },
  },
  rightPinch: {
    src: ASSETS.maoJogadorDireitaPinca,
    palmContact: { x: 0.52, y: 0.48 },
    thumbIndexPinch: { x: 0.305, y: 0.435 },
    indexTip: { x: 0.275, y: 0.275 },
    wristOrigin: { x: 0.805, y: 0.825 },
  },
  rightFabric: {
    src: ASSETS.maoJogadorDireitaTecido,
    palmContact: { x: 0.49, y: 0.5 },
    thumbIndexPinch: { x: 0.315, y: 0.43 },
    indexTip: { x: 0.285, y: 0.28 },
    wristOrigin: { x: 0.785, y: 0.78 },
  },
  rightKnife: {
    src: ASSETS.maoJogadorDireitaFaca,
    palmContact: { x: 0.46, y: 0.46 },
    thumbIndexPinch: { x: 0.415, y: 0.42 },
    indexTip: { x: 0.39, y: 0.26 },
    wristOrigin: { x: 0.785, y: 0.78 },
  },
  rightLantern: {
    src: ASSETS.maoJogadorDireitaLamparina,
    palmContact: { x: 0.46, y: 0.48 },
    thumbIndexPinch: { x: 0.33, y: 0.425 },
    indexTip: { x: 0.31, y: 0.38 },
    wristOrigin: { x: 0.785, y: 0.78 },
  },
} as const;

/**
 * Measured normalized [0..1] porcelain landmarks on `xicara.webp` (512×512) and
 * `xicara_014_marcada.webp` (640×560).
 */
export const PORCELAIN_LANDMARKS = {
  handle: { x: 0.835, y: 0.415 },
  leftSideWall: { x: 0.255, y: 0.485 },
  rightSideWall: { x: 0.725, y: 0.485 },
  rim: { x: 0.485, y: 0.215 },
  crack: { x: 0.635, y: 0.425 },
  saucerRimRight: { x: 0.855, y: 0.645 },
  liquidCenter: { x: 0.485, y: 0.295 },
} as const;

export interface PlayerHandAnchorPoint {
  /** Center X of target cup/object inside the 1600×900 stage */
  x: number;
  /** Center Y of target cup/object inside the 1600×900 stage */
  y: number;
  /** Rendered visual width (px) of the target cup sprite in stage space (188 in 001, 166 in mornings) */
  cupWidthPx?: number;
  /** Rendered visual height (px) of the target cup sprite if non-square */
  cupHeightPx?: number;
  /** Semantic active object targeted by the hand (defaults to 'cup') */
  objectKind?: PlayerHandObjectKind;
  /** Specific contact region on the porcelain or prop */
  contactRegion?: PlayerHandContactRegion;
  /** Optional grab-point offset preserved relative to the object center during pointer drags */
  grabOffsetX?: number;
  grabOffsetY?: number;
  /** Optional object rotation (deg) to align hand posture (e.g. tilted spoon or slicing knife) */
  objectRotateDeg?: number;
  /** True while player is actively pointer-dragging this object */
  activeDrag?: boolean;
  /** True when gesture is halted mid-air by an interruption (e.g. Episode 013 brass bell) */
  suspendedMidAir?: boolean;
  /** Subtle coupled effort offset (px) when pulling against a physical restraint without detaching from handle */
  strainDx?: number;
  /** Subtle coupled effort offset (px) when pulling against a physical restraint without detaching from handle */
  strainDy?: number;
  /** Subtle wrist strain angle (deg) when pulling against a taut tether */
  strainRotateDeg?: number;
  /** 0..1 pull-toward-self lift intent ratio separating tabletop slide from poised drinking grip */
  liftIntentRatio?: number;
}

export interface PlayerHandTimedTrigger {
  gesture: Exclude<PlayerHandGestureKind, 'idle'>;
  nonce: number;
  /** Duration to remain resting on the object before softly withdrawing (ms) */
  holdMs?: number;
  /** Optional object/region target override for this specific one-shot tactile gesture */
  targetOverride?: PlayerHandAnchorPoint;
}

export interface SingleHandVisualTransform {
  visible: boolean;
  spriteKey: PlayerHandSpriteKey;
  src: string;
  /** Stage left (px) for the hand image center */
  centerX: number;
  /** Stage top (px) for the hand image center */
  centerY: number;
  /** Width & height (px) of the square hand sprite */
  sizePx: number;
  /** Offset X relative to resting contact position (px) */
  translateX: number;
  /** Offset Y relative to resting contact position (px) */
  translateY: number;
  /** Gentle rotation (deg) */
  rotateDeg: number;
  /** Subtle scale factor */
  scale: number;
  /** Visual opacity 0..1 */
  opacity: number;
  /** Stage wrist position (px) computed from measured wristOrigin for forearm continuity */
  wristStageX: number;
  wristStageY: number;
  /** Whether fingers wrap partly behind porcelain requiring subtle back-occlusion depth */
  wrapsBehindPorcelain: boolean;
}

export interface PlayerHandsRenderGeometry {
  gesture: PlayerHandGestureKind;
  phase: PlayerHandPhase;
  leftHand: SingleHandVisualTransform;
  rightHand: SingleHandVisualTransform;
  /** Intentionally false (Item 8): warmth is communicated via posture, steam, sound & text, never a golden halo */
  showWarmthGlow: boolean;
  warmthOpacity: number;
  /** Grounded subtle wrist/hand shadow over the dark oak tabletop */
  showTableShadow: boolean;
  tableShadowOpacity: number;
}

export const PLAYER_HAND_TIMINGS_MS = {
  entering: 420,
  dragEntering: 135,
  retreating: 540,
  releaseLinger: 320,
  defaultHoldByGesture: {
    cup_approach: 1650,
    cup_embrace: 2150,
    cup_drag_hold: 340,
    cup_sip_hold: 1850,
    pinch_hold: 1150,
    fingertip_touch: 1650,
    saucer_nudge: 1050,
  } as const,
} as const;

/**
 * Total duration of the unified ceramic sip ceremony (hand reaches handle -> cup lifts off grounded
 * saucer -> coffee level decreases at sip apex -> cup returns to saucer -> hand withdraws).
 */
export const UNIFIED_SIP_DURATION_MS = 1850;
export const UNIFIED_SIP_REDUCED_DURATION_MS = 950;

export interface UnifiedSipTrajectorySample {
  /** Normalized 0..1 progress through the complete sip ceremony */
  progress: number;
  phase: 'reaching' | 'lifting' | 'sipping' | 'returning' | 'releasing';
  /** 0 = foreground off-table, 1 = firmly gripping cup handle */
  handEngagement: number;
  /** Horizontal cup displacement relative to resting saucer center (px) */
  cupOffsetX: number;
  /** Vertical cup lift relative to resting saucer center (px, negative = upward) */
  cupLiftY: number;
  /** Cup tilt angle toward lips (deg, negative = tilting left/toward viewer) */
  cupRotateDeg: number;
  /** Subtle perspective scale as cup approaches viewer */
  cupScale: number;
  /** 0 = resting on saucer, 1 = fully lifted off saucer (saucer remains grounded on oak) */
  saucerDetachedRatio: number;
  /** 0 before sip apex, transitions smoothly 0 -> 1 during sip so coffee level decreases naturally */
  liquidSipDropRatio: number;
  /** True once cup has crossed the sip apex (triggers liquid drop / audio confirmation once) */
  hasCrossedSipApex: boolean;
  /** Live steam origin offset from resting cup center (follows the lifted cup rim) */
  steamOffsetX: number;
  steamOffsetY: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export interface UnifiedSipEntryOrigin {
  liftY: number;
  tiltDeg: number;
  scale: number;
  offsetX?: number;
}

/**
 * Single authoritative sip trajectory shared between porcelain cup, liquid level, steam origin,
 * grounded saucer, and first-person right hand. Driven strictly by `experienceClock` progress [0..1].
 * When `entryOrigin` is supplied (committing a pull-to-sip from a live drag gesture), the lifting phase
 * (`0.20..0.44`) continues directly from the exact lift/tilt/scale already reached by the player's hand
 * with zero snap-back or positional jump.
 */
export function evaluateUnifiedSipTrajectory(
  rawProgress: number,
  options?: {
    reducedMotion?: boolean;
    cupWidthPx?: number;
    entryOrigin?: UnifiedSipEntryOrigin | null;
  }
): UnifiedSipTrajectorySample {
  const p = clamp01(rawProgress);
  const reduced = Boolean(options?.reducedMotion);
  const scaleRatio = (options?.cupWidthPx ?? 188) / 188;
  const entry = options?.entryOrigin ?? null;

  const maxLiftPx = (reduced ? 18 : 82) * scaleRatio;
  const maxOffsetXPx = (reduced ? -4 : -18) * scaleRatio;
  const maxTiltDeg = reduced ? -3.5 : -12.5;
  const maxScaleBoost = reduced ? 0.02 : 0.075;

  let phase: UnifiedSipTrajectorySample['phase'] = 'reaching';
  let handEngagement = 0;
  let liftT = 0;
  let tiltT = 0;
  let cupLiftY = 0;
  let cupOffsetX = 0;
  let cupRotateDeg = 0;
  let cupScale = 1;
  let saucerDetachedRatio = 0;

  if (p < 0.2) {
    phase = 'reaching';
    handEngagement = easeOutCubic(p / 0.2);
    liftT = 0;
    tiltT = 0;
    cupLiftY = 0;
    cupOffsetX = 0;
    cupRotateDeg = 0;
    cupScale = 1;
    saucerDetachedRatio = 0;
  } else if (p < 0.44) {
    phase = 'lifting';
    handEngagement = 1;
    const localLiftT = easeInOutCubic((p - 0.2) / 0.24);
    const localTiltT = easeInOutCubic((p - 0.24) / 0.24);
    const targetApexLiftY = -maxLiftPx;
    const targetApexOffsetX = maxOffsetXPx;
    const targetApexTiltDeg = 0.72 * maxTiltDeg;
    const targetApexScale = 1 + maxScaleBoost;

    if (entry) {
      const entryOffsetX = entry.offsetX ?? 0;
      const entryDetach = clamp01(Math.abs(entry.liftY) / Math.max(1, maxLiftPx * 0.35));
      cupLiftY = entry.liftY + (targetApexLiftY - entry.liftY) * localLiftT;
      cupOffsetX = entryOffsetX + (targetApexOffsetX - entryOffsetX) * localLiftT;
      cupRotateDeg = entry.tiltDeg + (targetApexTiltDeg - entry.tiltDeg) * localLiftT;
      cupScale = entry.scale + (targetApexScale - entry.scale) * localLiftT;
      saucerDetachedRatio = Math.max(entryDetach, clamp01(Math.abs(cupLiftY) / Math.max(1, maxLiftPx)));
    } else {
      liftT = localLiftT;
      tiltT = localTiltT * 0.72;
      cupLiftY = -liftT * maxLiftPx;
      cupOffsetX = liftT * maxOffsetXPx;
      cupRotateDeg = tiltT * maxTiltDeg;
      cupScale = 1 + liftT * maxScaleBoost;
      saucerDetachedRatio = clamp01(liftT);
    }
  } else if (p < 0.64) {
    phase = 'sipping';
    handEngagement = 1;
    const apexWave = Math.sin(((p - 0.44) / 0.2) * Math.PI);
    liftT = 1 + apexWave * 0.06;
    tiltT = 0.72 + apexWave * 0.28;
    cupLiftY = -liftT * maxLiftPx;
    cupOffsetX = liftT * maxOffsetXPx;
    cupRotateDeg = tiltT * maxTiltDeg;
    cupScale = 1 + liftT * maxScaleBoost;
    saucerDetachedRatio = 1;
  } else if (p < 0.84) {
    phase = 'returning';
    handEngagement = 1;
    const downT = 1 - easeInOutCubic((p - 0.64) / 0.2);
    liftT = downT;
    tiltT = downT * 0.72;
    cupLiftY = -liftT * maxLiftPx;
    cupOffsetX = liftT * maxOffsetXPx;
    cupRotateDeg = tiltT * maxTiltDeg;
    cupScale = 1 + liftT * maxScaleBoost;
    saucerDetachedRatio = clamp01(liftT);
  } else {
    phase = 'releasing';
    handEngagement = 1 - easeInOutCubic((p - 0.84) / 0.16);
    liftT = 0;
    tiltT = 0;
    cupLiftY = 0;
    cupOffsetX = 0;
    cupRotateDeg = 0;
    cupScale = 1;
    saucerDetachedRatio = 0;
  }

  cupLiftY = Number(cupLiftY.toFixed(2));
  cupOffsetX = Number(cupOffsetX.toFixed(2));
  cupRotateDeg = Number(cupRotateDeg.toFixed(2));
  cupScale = Number(cupScale.toFixed(4));
  saucerDetachedRatio = Number(clamp01(saucerDetachedRatio).toFixed(3));
  const liquidSipDropRatio = Number(clamp01((p - 0.46) / 0.16).toFixed(3));
  const hasCrossedSipApex = p >= 0.54;

  // Steam follows the tilted cup opening continuously
  const rimShiftFromTiltX = Math.sin((cupRotateDeg * Math.PI) / 180) * (36 * scaleRatio);
  const steamOffsetX = Number((cupOffsetX + rimShiftFromTiltX).toFixed(2));
  const steamOffsetY = Number(cupLiftY.toFixed(2));

  return {
    progress: p,
    phase,
    handEngagement: Number(handEngagement.toFixed(3)),
    cupOffsetX,
    cupLiftY,
    cupRotateDeg,
    cupScale,
    saucerDetachedRatio,
    liquidSipDropRatio,
    hasCrossedSipApex,
    steamOffsetX,
    steamOffsetY,
  };
}

export interface CupDragSipIntentInput {
  startStageX: number;
  startStageY: number;
  curStageX: number;
  curStageY: number;
  canSip: boolean;
  reducedMotion?: boolean;
  /**
   * True when the scene invites side-by-side cup comparison (e.g., Cup 004).
   * Prevents casual downward repositioning from triggering an involuntary sip while still allowing
   * a deliberate vertical lift toward the foreground edge.
   */
  isComparingCups?: boolean;
}

export interface CupDragSipIntentResult {
  /** 0 = pure table slide / rearrangement, 0..1 = progressive pull-toward-self lift intent */
  intentRatio: number;
  /** Distinct physical stage: sliding across oak -> detaching off saucer -> poised to sip */
  liftStage: 'sliding' | 'detaching' | 'poised_to_sip';
  /** 0..1 visual detachment of cup bowl from grounded saucer during pull-to-sip */
  saucerDetachedRatio: number;
  /** True once the player has clearly pulled the cup toward themselves enough to commit a sip on release */
  readyToSip: boolean;
  /** Subtle upward cup preview lift while pulling toward self (px, negative = upward) */
  previewLiftY: number;
  /** Subtle rim tilt toward the viewer during pull-to-sip preview (deg) */
  previewTiltDeg: number;
  /** Subtle perspective scale boost during pull-to-sip preview */
  previewScale: number;
}

/**
 * Pure material classifier separating normal lateral/rearrangement cup movement on the oak table from
 * an intentional pull-toward-self gesture to drink (Part I — Item 2).
 * Moving sideways, upward, or gently rearranging cups (especially during Cup 004 two-cup comparison)
 * yields `intentRatio = 0` (`liftStage: 'sliding'`) so there is never an involuntary sip;
 * pulling distinctly downward toward the foreground progressively detaches the porcelain off its saucer
 * and tilts it into a clear, cancelable lift posture without requiring any confirmation dialog.
 */
export function evaluateCupDragSipIntent(input: CupDragSipIntentInput): CupDragSipIntentResult {
  const neutral: CupDragSipIntentResult = {
    intentRatio: 0,
    liftStage: 'sliding',
    saucerDetachedRatio: 0,
    readyToSip: false,
    previewLiftY: 0,
    previewTiltDeg: 0,
    previewScale: 1,
  };
  if (!input.canSip) {
    return neutral;
  }
  const dx = input.curStageX - input.startStageX;
  const dy = input.curStageY - input.startStageY;
  const absDx = Math.abs(dx);

  // During two-cup comparison (Cup 004), require a clearly deliberate vertical pull near the foreground rim
  // so aligning or bringing the player's cup closer to compare never fires an accidental sip.
  const minPullDy = input.isComparingCups ? 48 : 26;
  const verticalDominance = input.isComparingCups ? 1.65 : 1.25;
  const edgeDominance = input.isComparingCups ? 1.35 : 0.95;
  const edgeMinY = input.isComparingCups ? 736 : 724;
  const edgeMinDy = input.isComparingCups ? 52 : 34;

  const isTowardSelf =
    dy > minPullDy &&
    (dy >= absDx * verticalDominance ||
      (input.curStageY >= edgeMinY && dy >= edgeMinDy && dy >= absDx * edgeDominance));
  if (!isTowardSelf) {
    return neutral;
  }

  // Smooth ramp from minPullDy -> minPullDy + 58px downward pull (or reaching lower foreground edge)
  const rampSpan = input.isComparingCups ? 62 : 56;
  const pullProgress = clamp01((dy - minPullDy) / rampSpan);
  const edgeBoost =
    input.curStageY >= edgeMinY + 8
      ? clamp01((input.curStageY - (edgeMinY + 8)) / 38) * (input.isComparingCups ? 0.2 : 0.3)
      : 0;
  const intentRatio = Number(clamp01(pullProgress + edgeBoost).toFixed(3));
  const readyToSip = intentRatio >= 0.85;
  const motionScale = input.reducedMotion ? 0.35 : 1;
  const saucerDetachedRatio = Number(clamp01((intentRatio - 0.16) / 0.54).toFixed(3));
  const liftStage: CupDragSipIntentResult['liftStage'] = readyToSip
    ? 'poised_to_sip'
    : intentRatio >= 0.18
      ? 'detaching'
      : 'sliding';

  return {
    intentRatio,
    liftStage,
    saucerDetachedRatio,
    readyToSip,
    previewLiftY: Number((-intentRatio * 28 * motionScale).toFixed(2)),
    previewTiltDeg: Number((-intentRatio * 6.8 * motionScale).toFixed(2)),
    previewScale: Number((1 + intentRatio * 0.048 * motionScale).toFixed(4)),
  };
}

export interface HandOcclusionMasks {
  hasBackOcclusion: boolean;
  backClipPath?: string;
  frontClipPath?: string;
}

/**
 * Returns strictly complementary, non-overlapping anatomical clip-paths for the back-occlusion layer
 * (`z-[19]`, fingers curling behind the porcelain handle/wall) and the foreground layer (`z-[23]`,
 * thumb, outer palm, wrist, and wool cuff). Both layers share the EXACT same CSS transform so zero
 * fingers are ever duplicated (Part I — Item 3).
 */
export function computeHandOcclusionMasks(
  spriteKey: PlayerHandSpriteKey,
  wrapsBehindPorcelain: boolean
): HandOcclusionMasks {
  if (!wrapsBehindPorcelain) {
    return { hasBackOcclusion: false };
  }
  if (spriteKey === 'rightCup') {
    return {
      hasBackOcclusion: true,
      backClipPath: 'polygon(28% 0%, 57% 0%, 58% 47%, 42% 47%, 28% 43%)',
      frontClipPath:
        'polygon(0% 0%, 28% 0%, 28% 43%, 42% 47%, 58% 47%, 57% 0%, 100% 0%, 100% 100%, 0% 100%)',
    };
  }
  if (spriteKey === 'leftCup') {
    return {
      hasBackOcclusion: true,
      backClipPath: 'polygon(43% 0%, 72% 0%, 72% 43%, 58% 47%, 42% 47%)',
      frontClipPath:
        'polygon(0% 0%, 43% 0%, 42% 47%, 58% 47%, 72% 43%, 72% 0%, 100% 0%, 100% 100%, 0% 100%)',
    };
  }
  return { hasBackOcclusion: false };
}

/**
 * Resolves a porcelain contact landmark into exact 1600×900 stage coordinates using the rendered cup box.
 */
export function resolvePorcelainContactPoint(
  anchor: Pick<PlayerHandAnchorPoint, 'x' | 'y' | 'cupWidthPx' | 'cupHeightPx'>,
  region: keyof typeof PORCELAIN_LANDMARKS
): { x: number; y: number } {
  const w = anchor.cupWidthPx ?? 188;
  const h = anchor.cupHeightPx ?? w;
  const lm = PORCELAIN_LANDMARKS[region];
  return {
    x: Number((anchor.x + (lm.x - 0.5) * w).toFixed(2)),
    y: Number((anchor.y + (lm.y - 0.5) * h).toFixed(2)),
  };
}

export interface HandSpriteTransformParams {
  /** Rotation in degrees applied around `origin` */
  rotateDeg?: number;
  /** Uniform scale factor applied around `origin` */
  scale?: number;
  /** Optional horizontal mirror applied around `origin` */
  flipX?: boolean;
  /** Optional vertical mirror applied around `origin` */
  flipY?: boolean;
  /** Normalized [0..1] transform origin inside the hand sprite (defaults to geometric center 0.5, 0.5) */
  origin?: NormalizedPoint;
}

/**
 * Transforms a normalized [0..1] local landmark on a `sizePx × sizePx` hand sprite into its
 * stage-space offset from the sprite's geometric center after exact scale, mirror (`flipX`/`flipY`),
 * and rotation around `origin`. Matches CSS `rotate(θ) scale(sx, sy)` around `transform-origin`.
 */
export function transformHandLocalPointOffset(
  landmark: NormalizedPoint,
  sizePx: number,
  transform?: HandSpriteTransformParams
): { dx: number; dy: number } {
  const scale = transform?.scale ?? 1;
  const sx = scale * (transform?.flipX ? -1 : 1);
  const sy = scale * (transform?.flipY ? -1 : 1);
  const ox = transform?.origin?.x ?? 0.5;
  const oy = transform?.origin?.y ?? 0.5;

  const u0 = (landmark.x - ox) * sizePx;
  const v0 = (landmark.y - oy) * sizePx;
  const u1 = u0 * sx;
  const v1 = v0 * sy;

  const rad = ((transform?.rotateDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = u1 * cos - v1 * sin;
  const ry = u1 * sin + v1 * cos;

  return {
    dx: rx + (ox - 0.5) * sizePx,
    dy: ry + (oy - 0.5) * sizePx,
  };
}

/**
 * Evaluates the exact rendered stage-space position of any anatomical landmark (`palmContact`,
 * `thumbIndexPinch`, `indexTip`, or `wristOrigin`) on a transformed hand pose.
 */
export function computeRenderedHandLandmarkStagePos(
  pose: Pick<
    SingleHandVisualTransform,
    'spriteKey' | 'centerX' | 'centerY' | 'sizePx' | 'translateX' | 'translateY' | 'rotateDeg' | 'scale'
  > & { flipX?: boolean; flipY?: boolean; origin?: NormalizedPoint },
  landmarkKey: PlayerHandLandmarkKey
): { x: number; y: number } {
  const lm = HAND_SPRITE_LANDMARKS[pose.spriteKey][landmarkKey];
  const off = transformHandLocalPointOffset(lm, pose.sizePx, {
    rotateDeg: pose.rotateDeg,
    scale: pose.scale,
    flipX: pose.flipX,
    flipY: pose.flipY,
    origin: pose.origin,
  });
  return {
    x: Number((pose.centerX + pose.translateX + off.dx).toFixed(2)),
    y: Number((pose.centerY + pose.translateY + off.dy).toFixed(2)),
  };
}

/**
 * Aligns a hand sprite so its measured anatomical contact landmark (`palmContact`, `thumbIndexPinch`,
 * or `indexTip`) sits directly on `targetStagePoint` AFTER applying the hand's exact scale, mirror,
 * and rotation transform (`imageCenter = desiredContact - transform(localContactOffset)`).
 * Also computes the exact post-transform wrist stage coordinates for gap-free sleeve continuity.
 */
export function alignHandSpriteToContact(
  spriteKey: PlayerHandSpriteKey,
  landmarkKey: PlayerHandLandmarkKey,
  targetStagePoint: { x: number; y: number },
  sizePx: number,
  extraOffset?: { dx?: number; dy?: number },
  transform?: HandSpriteTransformParams
): {
  centerX: number;
  centerY: number;
  wristStageX: number;
  wristStageY: number;
} {
  const lm = HAND_SPRITE_LANDMARKS[spriteKey][landmarkKey];
  const wrist = HAND_SPRITE_LANDMARKS[spriteKey].wristOrigin;
  const contactOff = transformHandLocalPointOffset(lm, sizePx, transform);
  const wristOff = transformHandLocalPointOffset(wrist, sizePx, transform);
  const centerX = targetStagePoint.x - contactOff.dx + (extraOffset?.dx ?? 0);
  const centerY = targetStagePoint.y - contactOff.dy + (extraOffset?.dy ?? 0);
  return {
    centerX: Number(centerX.toFixed(2)),
    centerY: Number(centerY.toFixed(2)),
    wristStageX: Number((centerX + wristOff.dx).toFixed(2)),
    wristStageY: Number((centerY + wristOff.dy).toFixed(2)),
  };
}

export interface ResolveEncounter001HandsInput {
  stepId: string;
  showWideHallScene: boolean;
  showPlayerCup: boolean;
  isDraggingCup: boolean;
  isSippingAnim: boolean;
  bodeServingOrDrinking: boolean;
}

/**
 * Resolves sustained (ambient/narrative-driven + live drag) first-person hand presence in Episode 001.
 * - Item 1: Dragging the cup keeps the player's hand actively holding and tracking the cup (`cup_drag_hold`).
 * - Item 5: Sipping drives `cup_sip_hold` synchronized to `evaluateUnifiedSipTrajectory`.
 * - During `mov6_toque_xicara`, both hands naturally glide in and cradle the warm porcelain.
 */
export function resolveEncounter001SustainedHandGesture(
  input: ResolveEncounter001HandsInput
): PlayerHandGestureKind {
  if (input.showWideHallScene || !input.showPlayerCup || input.bodeServingOrDrinking) {
    return 'idle';
  }
  if (input.isSippingAnim) {
    return 'cup_sip_hold';
  }
  if (input.isDraggingCup) {
    return 'cup_drag_hold';
  }
  if (input.stepId === 'mov6_toque_xicara') {
    return 'cup_embrace';
  }
  return 'idle';
}

export interface ResolveMorningHandsInput {
  episodeId: string;
  stepId: string;
  isHallContemplation: boolean;
  isAwayFromTable: boolean;
  isDraggingCup: boolean;
  isSippingAnim: boolean;
  bodeServingOrDrinking: boolean;
  cupHeldBothHands006?: boolean;
  /** Optional active tabletop prop interaction (spoon, cork, cloth, lid, napkin, knife, lantern) */
  activeObjectTarget?: PlayerHandAnchorPoint | null;
}

/**
 * Resolves sustained (narrative-driven + live physical manipulation) hand presence across Mornings 002–017.
 * - Live drags on cup (`cup_drag_hold`) or tabletop props (`pinch_hold`) NEVER hide the hand.
 * - Episode 013 bell freeze (`suspendedMidAir`) visibly keeps the pinching hand halted mid-air.
 */
export function resolveMorningSustainedHandGesture(
  input: ResolveMorningHandsInput
): PlayerHandGestureKind {
  if (input.isHallContemplation || input.bodeServingOrDrinking) {
    return 'idle';
  }
  // Active tabletop prop drag or mid-air bell suspension (can even occur at cellar threshold for key/lantern)
  if (input.activeObjectTarget && (input.activeObjectTarget.activeDrag || input.activeObjectTarget.suspendedMidAir)) {
    if (input.activeObjectTarget.objectKind === 'cup') {
      return 'cup_drag_hold';
    }
    if (input.activeObjectTarget.contactRegion === 'object_tip') {
      return 'fingertip_touch';
    }
    return 'pinch_hold';
  }
  if (input.isAwayFromTable) {
    return 'idle';
  }
  if (input.isSippingAnim) {
    return 'cup_sip_hold';
  }
  if (input.isDraggingCup) {
    return 'cup_drag_hold';
  }
  if (input.episodeId === '006') {
    if (input.stepId === 'm006_rosto_mandibula') {
      return 'cup_approach';
    }
    if (
      input.stepId === 'm006_estalo_silencio' ||
      (input.stepId === 'm006_calor_lareira' && Boolean(input.cupHeldBothHands006))
    ) {
      return 'cup_embrace';
    }
  }
  return 'idle';
}

/**
 * Resolves the exact target object anchor in the 1600×900 stage for MorningEncounterView.
 * Accepts an optional active material object override (spoon, cork, cloth, lid, napkin, knife,
 * lantern, crack touch) so every gesture targets its real physical object instead of cup center.
 */
export function resolveMorningHandAnchor(
  episodeId: string,
  seatedCupStagePos: { x: number; y: number },
  cupAlignDx: number = 0,
  choseOtherCup014: boolean = false,
  objectOverride?: PlayerHandAnchorPoint | null,
  cup006StagePos?: { x: number; y: number } | null
): PlayerHandAnchorPoint {
  if (objectOverride) {
    return objectOverride;
  }
  if (episodeId === '006') {
    const pos = cup006StagePos ?? { x: 1065, y: 611 };
    return { x: pos.x, y: pos.y, cupWidthPx: 166, objectKind: 'cup' };
  }
  if (episodeId === '014') {
    // marked-cup-014 is centered horizontally at left: 1060px (or 975px when other cup is beside), top: 506px, height: 196px
    return {
      x: choseOtherCup014 ? 975 : 1060,
      y: 506 + 98,
      cupWidthPx: 204,
      cupHeightPx: 196,
      objectKind: 'cup',
    };
  }
  return {
    x: seatedCupStagePos.x + cupAlignDx,
    y: seatedCupStagePos.y,
    cupWidthPx: 166,
    objectKind: 'cup',
  };
}

/**
 * Computes exact deterministic pixel positions, entry/rest/retreat transforms,
 * wrist anchor coordinates, and shadow opacity for the first-person painted human hands
 * using real measured anatomical landmarks (no sprite-center guessing, no golden warmth halo).
 */
export function computePlayerHandTransforms(
  gesture: PlayerHandGestureKind,
  phase: PlayerHandPhase,
  anchor: PlayerHandAnchorPoint,
  options?: {
    reducedMotion?: boolean;
    cupHeat?: number;
    cupFill?: number;
    sipSample?: UnifiedSipTrajectorySample | null;
  }
): PlayerHandsRenderGeometry {
  const reducedMotion = Boolean(options?.reducedMotion);
  const scaleRatio = (anchor.cupWidthPx ?? 188) / 188;

  const baseHandSize = Math.round(284 * scaleRatio);
  const touchHandSize = Math.round(258 * scaleRatio);
  const pinchHandSize = Math.round(256 * Math.max(0.84, Math.min(1.08, scaleRatio)));

  const leftWallPt = resolvePorcelainContactPoint(anchor, 'leftSideWall');
  const rightWallPt = resolvePorcelainContactPoint(anchor, 'rightSideWall');
  const leftAlignDefault = alignHandSpriteToContact('leftCup', 'palmContact', leftWallPt, baseHandSize);
  const rightAlignDefault = alignHandSpriteToContact('rightCup', 'palmContact', rightWallPt, baseHandSize);

  const hiddenLeft: SingleHandVisualTransform = {
    visible: false,
    spriteKey: 'leftCup',
    src: ASSETS.maoJogadorEsquerdaXicara,
    centerX: leftAlignDefault.centerX,
    centerY: leftAlignDefault.centerY,
    sizePx: baseHandSize,
    translateX: -Math.round(92 * scaleRatio),
    translateY: Math.round(138 * scaleRatio),
    rotateDeg: -10,
    scale: 0.96,
    opacity: 0,
    wristStageX: leftAlignDefault.wristStageX,
    wristStageY: leftAlignDefault.wristStageY,
    wrapsBehindPorcelain: false,
  };

  const hiddenRight: SingleHandVisualTransform = {
    visible: false,
    spriteKey: 'rightCup',
    src: ASSETS.maoJogadorDireitaXicara,
    centerX: rightAlignDefault.centerX,
    centerY: rightAlignDefault.centerY,
    sizePx: baseHandSize,
    translateX: Math.round(92 * scaleRatio),
    translateY: Math.round(138 * scaleRatio),
    rotateDeg: 10,
    scale: 0.96,
    opacity: 0,
    wristStageX: rightAlignDefault.wristStageX,
    wristStageY: rightAlignDefault.wristStageY,
    wrapsBehindPorcelain: false,
  };

  if (gesture === 'idle' || phase === 'idle') {
    return {
      gesture: 'idle',
      phase: 'idle',
      leftHand: hiddenLeft,
      rightHand: hiddenRight,
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: false,
      tableShadowOpacity: 0,
    };
  }

  const isVisible = phase === 'entering' || phase === 'resting';
  const isSettled = phase === 'resting' || (reducedMotion && isVisible);
  const isRetreating = phase === 'retreating';

  // 1. TWO-HANDED CRADLE (`cup_embrace`) or POISED APPROACH (`cup_approach`)
  if (gesture === 'cup_embrace' || gesture === 'cup_approach') {
    const isApproach = gesture === 'cup_approach';
    const cradleOutward = Math.round(28 * scaleRatio);
    const cradleDrop = Math.round(10 * scaleRatio);
    const approachSpread = isApproach ? Math.round(32 * scaleRatio) : 0;
    const approachDrop = isApproach ? Math.round(14 * scaleRatio) : 0;

    const entryOffsetX = reducedMotion ? 0 : Math.round(68 * scaleRatio);
    const entryOffsetY = reducedMotion ? 0 : Math.round(112 * scaleRatio);
    const retreatOffsetX = reducedMotion ? 0 : Math.round(58 * scaleRatio);
    const retreatOffsetY = reducedMotion ? 0 : Math.round(104 * scaleRatio);

    const txMag = isSettled ? 0 : isRetreating ? retreatOffsetX : entryOffsetX;
    const tyMag = isSettled ? 0 : isRetreating ? retreatOffsetY : entryOffsetY;
    const rotMag = isSettled ? (isApproach ? 3 : 0) : isRetreating ? 8 : 9;
    const leftRot = rotMag === 0 ? 0 : -rotMag;
    const rightRot = rotMag;
    const scaleVal = isSettled ? 1 : 0.97;
    const opacityVal = isRetreating ? 0 : isSettled ? (isApproach ? 0.92 : 0.98) : 0.01;

    const leftAlign = alignHandSpriteToContact(
      'leftCup',
      'palmContact',
      leftWallPt,
      baseHandSize,
      {
        dx: -(cradleOutward + approachSpread),
        dy: cradleDrop + approachDrop,
      },
      { rotateDeg: leftRot, scale: scaleVal }
    );
    const rightAlign = alignHandSpriteToContact(
      'rightCup',
      'palmContact',
      rightWallPt,
      baseHandSize,
      {
        dx: cradleOutward + approachSpread,
        dy: cradleDrop + approachDrop,
      },
      { rotateDeg: rightRot, scale: scaleVal }
    );

    return {
      gesture,
      phase,
      leftHand: {
        visible: true,
        spriteKey: 'leftCup',
        src: ASSETS.maoJogadorEsquerdaXicara,
        centerX: leftAlign.centerX,
        centerY: leftAlign.centerY,
        sizePx: baseHandSize,
        translateX: txMag === 0 ? 0 : -txMag,
        translateY: tyMag,
        rotateDeg: leftRot,
        scale: scaleVal,
        opacity: opacityVal,
        wristStageX: leftAlign.wristStageX,
        wristStageY: leftAlign.wristStageY,
        wrapsBehindPorcelain: !isApproach,
      },
      rightHand: {
        visible: true,
        spriteKey: 'rightCup',
        src: ASSETS.maoJogadorDireitaXicara,
        centerX: rightAlign.centerX,
        centerY: rightAlign.centerY,
        sizePx: baseHandSize,
        translateX: txMag,
        translateY: tyMag,
        rotateDeg: rightRot,
        scale: scaleVal,
        opacity: opacityVal,
        wristStageX: rightAlign.wristStageX,
        wristStageY: rightAlign.wristStageY,
        wrapsBehindPorcelain: !isApproach,
      },
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: isSettled,
      tableShadowOpacity: isSettled ? (isApproach ? 0.36 : 0.54) : 0,
    };
  }

  // 2. LIVE CUP DRAG HOLD (`cup_drag_hold`) — preserves actual grab point with exact post-transform contact alignment
  if (gesture === 'cup_drag_hold') {
    const handlePt = resolvePorcelainContactPoint(anchor, 'handle');
    // Blend the player's actual grab spot on the porcelain toward the natural handle/side grip without snapping the cup
    const rawGrabX = anchor.x + (anchor.grabOffsetX ?? (handlePt.x - anchor.x));
    const rawGrabY = anchor.y + (anchor.grabOffsetY ?? (handlePt.y - anchor.y));
    const liftIntent = clamp01(anchor.liftIntentRatio ?? 0);
    // As liftIntent increases, fingers gather smoothly onto the handle/support grip so transition into cup_sip_hold is seamless
    const grabBlend = 0.52 * (1 - liftIntent * 0.78);
    const maxReachX = Math.round(32 * scaleRatio);
    const maxReachY = Math.round(24 * scaleRatio);
    const settledDx = Math.max(-maxReachX, Math.min(maxReachX, (rawGrabX - handlePt.x) * grabBlend));
    const settledDy = Math.max(-maxReachY, Math.min(maxReachY, (rawGrabY - handlePt.y) * grabBlend));
    const strainDx = Math.max(-6, Math.min(6, anchor.strainDx ?? 0));
    const strainDy = Math.max(-6, Math.min(6, anchor.strainDy ?? 0));
    const contactTarget = {
      x: handlePt.x + settledDx + strainDx,
      y: handlePt.y + settledDy + strainDy,
    };
    const entryTx = reducedMotion ? 0 : Math.round(48 * scaleRatio);
    const entryTy = reducedMotion ? 0 : Math.round(74 * scaleRatio);
    const tx = isSettled ? 0 : entryTx;
    const ty = isSettled ? 0 : entryTy;
    const objectTilt = Math.max(-14, Math.min(14, (anchor.objectRotateDeg ?? 0) * (0.85 + liftIntent * 0.15)));
    const strainRot = Math.max(-7, Math.min(7, anchor.strainRotateDeg ?? 0));
    const baseDragRot = -4 * (1 - liftIntent);
    const rot = isSettled ? Number((baseDragRot + objectTilt + strainRot).toFixed(2)) : 6;
    const dragScale = isSettled ? Number((1.01 + liftIntent * 0.038).toFixed(4)) : 0.97;
    const opacityVal = isRetreating ? 0 : isSettled ? 0.97 : 0.01;

    const rightAlign = alignHandSpriteToContact(
      'rightCup',
      'thumbIndexPinch',
      contactTarget,
      baseHandSize,
      {
        dx: -Math.round((8 - liftIntent * 2) * scaleRatio),
        dy: Math.round((4 - liftIntent * 2) * scaleRatio),
      },
      { rotateDeg: rot, scale: dragScale }
    );

    return {
      gesture,
      phase,
      leftHand: hiddenLeft,
      rightHand: {
        visible: true,
        spriteKey: 'rightCup',
        src: ASSETS.maoJogadorDireitaXicara,
        centerX: rightAlign.centerX,
        centerY: rightAlign.centerY,
        sizePx: baseHandSize,
        translateX: tx,
        translateY: ty,
        rotateDeg: rot,
        scale: dragScale,
        opacity: opacityVal,
        wristStageX: rightAlign.wristStageX,
        wristStageY: rightAlign.wristStageY,
        wrapsBehindPorcelain: true,
      },
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: isSettled && liftIntent < 0.45,
      tableShadowOpacity: isSettled ? Number((0.42 * (1 - liftIntent)).toFixed(2)) : 0,
    };
  }

  // 3. UNIFIED SINGLE-TRAJECTORY SIP (`cup_sip_hold`)
  if (gesture === 'cup_sip_hold') {
    const sip = options?.sipSample ?? null;
    const handlePt = resolvePorcelainContactPoint(anchor, 'handle');

    if (sip) {
      const withdrawFactor = 1 - sip.handEngagement;
      const entryTx = reducedMotion ? 0 : withdrawFactor * Math.round(76 * scaleRatio);
      const entryTy = reducedMotion ? 0 : withdrawFactor * Math.round(118 * scaleRatio);
      const sipHandRot = Number((sip.cupRotateDeg + withdrawFactor * 9).toFixed(2));
      const sipHandScale = Number((sip.cupScale - withdrawFactor * 0.04).toFixed(4));

      // Compute the exact stage position of the porcelain handle after the cup's own lift/tilt/scale
      const handleRelX = (handlePt.x - anchor.x) * sip.cupScale;
      const handleRelY = (handlePt.y - anchor.y) * sip.cupScale;
      const cupRad = (sip.cupRotateDeg * Math.PI) / 180;
      const liveHandleTarget = {
        x: anchor.x + sip.cupOffsetX + (handleRelX * Math.cos(cupRad) - handleRelY * Math.sin(cupRad)),
        y: anchor.y + sip.cupLiftY + (handleRelX * Math.sin(cupRad) + handleRelY * Math.cos(cupRad)),
      };

      const rightAlign = alignHandSpriteToContact(
        'rightCup',
        'thumbIndexPinch',
        liveHandleTarget,
        baseHandSize,
        { dx: -Math.round(6 * scaleRatio), dy: Math.round(2 * scaleRatio) },
        { rotateDeg: sipHandRot, scale: sipHandScale }
      );

      return {
        gesture,
        phase: sip.phase === 'releasing' ? 'retreating' : sip.phase === 'reaching' ? 'entering' : 'resting',
        leftHand: hiddenLeft,
        rightHand: {
          visible: sip.handEngagement > 0.01,
          spriteKey: 'rightCup',
          src: ASSETS.maoJogadorDireitaXicara,
          centerX: rightAlign.centerX,
          centerY: rightAlign.centerY,
          sizePx: baseHandSize,
          translateX: Number(entryTx.toFixed(2)),
          translateY: Number(entryTy.toFixed(2)),
          rotateDeg: sipHandRot,
          scale: sipHandScale,
          opacity: Number((Math.min(1, sip.handEngagement * 1.15) * 0.97).toFixed(3)),
          wristStageX: rightAlign.wristStageX,
          wristStageY: rightAlign.wristStageY,
          wrapsBehindPorcelain: true,
        },
        showWarmthGlow: false,
        warmthOpacity: 0,
        showTableShadow: false,
        tableShadowOpacity: 0,
      };
    }

    const tx = isSettled ? 0 : reducedMotion ? 0 : Math.round(64 * scaleRatio);
    const ty = isSettled ? -Math.round(24 * scaleRatio) : reducedMotion ? 0 : Math.round(92 * scaleRatio);
    const rot = isSettled ? -7 : 8;
    const sipScale = isSettled ? 1.03 : 0.97;
    const opacityVal = isRetreating ? 0 : isSettled ? 0.96 : 0.01;
    const rightAlign = alignHandSpriteToContact(
      'rightCup',
      'thumbIndexPinch',
      handlePt,
      baseHandSize,
      { dx: -Math.round(6 * scaleRatio), dy: Math.round(2 * scaleRatio) },
      { rotateDeg: rot, scale: sipScale }
    );

    return {
      gesture,
      phase,
      leftHand: hiddenLeft,
      rightHand: {
        visible: true,
        spriteKey: 'rightCup',
        src: ASSETS.maoJogadorDireitaXicara,
        centerX: rightAlign.centerX,
        centerY: rightAlign.centerY,
        sizePx: baseHandSize,
        translateX: tx,
        translateY: ty,
        rotateDeg: rot,
        scale: sipScale,
        opacity: opacityVal,
        wristStageX: rightAlign.wristStageX,
        wristStageY: rightAlign.wristStageY,
        wrapsBehindPorcelain: true,
      },
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: false,
      tableShadowOpacity: 0,
    };
  }

  // 4. OBJECT-SPECIFIC PRECISION GRIP (`pinch_hold` — fabric edge, knife handle, lantern bail, spoon/cork/key/lid/napkin pinch)
  if (gesture === 'pinch_hold') {
    const clampedGrabX = Math.max(-24, Math.min(24, (anchor.grabOffsetX ?? 0) * 0.56));
    const clampedGrabY = Math.max(-20, Math.min(20, (anchor.grabOffsetY ?? 0) * 0.56));
    const contactPoint =
      anchor.objectKind === 'cup' || !anchor.objectKind
        ? resolvePorcelainContactPoint(anchor, 'rim')
        : {
            x: anchor.x + clampedGrabX + Math.max(-5, Math.min(5, anchor.strainDx ?? 0)),
            y: anchor.y + clampedGrabY + Math.max(-5, Math.min(5, anchor.strainDy ?? 0)),
          };

    const gripSpriteKey: PlayerHandSpriteKey =
      anchor.objectKind === 'cloth_002' || anchor.objectKind === 'mirror_cloth'
        ? 'rightFabric'
        : anchor.objectKind === 'knife'
          ? 'rightKnife'
          : anchor.objectKind === 'lantern'
            ? 'rightLantern'
            : 'rightPinch';

    const gripSizePx =
      gripSpriteKey === 'rightLantern'
        ? Math.round(pinchHandSize * 1.06)
        : gripSpriteKey === 'rightFabric'
          ? Math.round(pinchHandSize * 1.04)
          : pinchHandSize;

    const entryTx = reducedMotion ? 0 : Math.round(54 * scaleRatio);
    const entryTy = reducedMotion ? 0 : Math.round(86 * scaleRatio);
    const tx = isSettled ? 0 : entryTx;
    const ty = isSettled ? 0 : entryTy;
    const baseRot = Math.max(-22, Math.min(22, (anchor.objectRotateDeg ?? 0) * 0.32));
    const rot = Number((isSettled ? baseRot : baseRot + 9).toFixed(2));
    const gripScale = isSettled ? 1 : 0.96;
    const opacityVal = isRetreating ? 0 : isSettled ? 0.97 : 0.01;

    // Exact post-rotation & post-scale alignment so thumb-index pinch lands directly on the object contact point
    const rightAlign = alignHandSpriteToContact(
      gripSpriteKey,
      'thumbIndexPinch',
      contactPoint,
      gripSizePx,
      undefined,
      { rotateDeg: rot, scale: gripScale }
    );

    return {
      gesture,
      phase,
      leftHand: hiddenLeft,
      rightHand: {
        visible: true,
        spriteKey: gripSpriteKey,
        src: HAND_SPRITE_LANDMARKS[gripSpriteKey].src,
        centerX: rightAlign.centerX,
        centerY: rightAlign.centerY,
        sizePx: gripSizePx,
        translateX: tx,
        translateY: ty,
        rotateDeg: rot,
        scale: gripScale,
        opacity: opacityVal,
        wristStageX: rightAlign.wristStageX,
        wristStageY: rightAlign.wristStageY,
        wrapsBehindPorcelain: false,
      },
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: isSettled && !anchor.suspendedMidAir && anchor.objectKind !== 'lantern' && anchor.objectKind !== 'mirror_cloth',
      tableShadowOpacity:
        isSettled && !anchor.suspendedMidAir && anchor.objectKind !== 'lantern' && anchor.objectKind !== 'mirror_cloth'
          ? 0.36
          : 0,
    };
  }

  // 5. SINGLE RIGHT-HAND FINGERTIP TOUCH (`fingertip_touch` — 003/014 crack, rim, lid) & SAUCER NUDGE (`saucer_nudge`)
  const isNudge = gesture === 'saucer_nudge';
  let touchTargetPoint: { x: number; y: number };
  if (anchor.objectKind && anchor.objectKind !== 'cup') {
    touchTargetPoint = { x: anchor.x, y: anchor.y };
  } else if (isNudge || anchor.contactRegion === 'saucer_rim') {
    touchTargetPoint = resolvePorcelainContactPoint(anchor, 'saucerRimRight');
  } else if (anchor.contactRegion === 'crack') {
    touchTargetPoint = resolvePorcelainContactPoint(anchor, 'crack');
  } else if (anchor.contactRegion === 'handle') {
    touchTargetPoint = resolvePorcelainContactPoint(anchor, 'handle');
  } else if (anchor.contactRegion === 'rim') {
    touchTargetPoint = resolvePorcelainContactPoint(anchor, 'rim');
  } else {
    touchTargetPoint = resolvePorcelainContactPoint(anchor, 'rightSideWall');
  }

  const entryTx = reducedMotion ? 0 : Math.round(70 * scaleRatio);
  const entryTy = reducedMotion ? 0 : Math.round(82 * scaleRatio);
  const tx = isSettled ? 0 : entryTx;
  const ty = isSettled ? 0 : entryTy;
  const rot = isSettled ? (isNudge ? 4 : -2) : 9;
  const touchScale = isSettled ? 1 : 0.96;
  const opacityVal = isRetreating ? 0 : isSettled ? 0.97 : 0.01;

  const rightAlign = alignHandSpriteToContact(
    'rightTouch',
    'indexTip',
    touchTargetPoint,
    touchHandSize,
    undefined,
    { rotateDeg: rot, scale: touchScale }
  );

  return {
    gesture,
    phase,
    leftHand: hiddenLeft,
    rightHand: {
      visible: true,
      spriteKey: 'rightTouch',
      src: ASSETS.maoJogadorDireitaToque,
      centerX: rightAlign.centerX,
      centerY: rightAlign.centerY,
      sizePx: touchHandSize,
      translateX: tx,
      translateY: ty,
      rotateDeg: rot,
      scale: touchScale,
      opacity: opacityVal,
      wristStageX: rightAlign.wristStageX,
      wristStageY: rightAlign.wristStageY,
      wrapsBehindPorcelain: false,
    },
    showWarmthGlow: false,
    warmthOpacity: 0,
    showTableShadow: isSettled,
    tableShadowOpacity: isSettled ? 0.44 : 0,
  };
}

/**
 * Pause-safe, `experienceClock`-driven interpolated hand pose state (Item 6).
 * Replacing CSS transitions with explicit per-frame interpolation ensures that when global
 * `data-stage-paused` freezes animations, every hand stays frozen on its exact sub-pixel frame
 * without jumping to its target transform.
 */
export interface InterpolatedHandPose {
  visible: boolean;
  spriteKey: PlayerHandSpriteKey;
  src: string;
  centerX: number;
  centerY: number;
  sizePx: number;
  translateX: number;
  translateY: number;
  rotateDeg: number;
  scale: number;
  opacity: number;
  wristStageX: number;
  wristStageY: number;
  wrapsBehindPorcelain: boolean;
  /** True once hand has established firm physical contact on a manipulated object (zero lag on object transform) */
  contactLocked?: boolean;
}

export interface HandAnimationPlaybackState {
  left: InterpolatedHandPose;
  right: InterpolatedHandPose;
  tableShadowOpacity: number;
}

function expApproach(current: number, target: number, dtMs: number, halfLifeMs: number): number {
  if (dtMs <= 0) return current;
  if (halfLifeMs <= 1) return target;
  const alpha = 1 - Math.exp((-Math.LN2 * dtMs) / halfLifeMs);
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < 0.01 ? target : next;
}

function clampDelta(value: number, target: number, maxDrift: number): number {
  const diff = value - target;
  if (Math.abs(diff) <= maxDrift) return value;
  return target + Math.sign(diff) * maxDrift;
}

function advanceSingleHandPose(
  prev: InterpolatedHandPose,
  target: SingleHandVisualTransform,
  dtMs: number,
  options: {
    fastTrack?: boolean;
    contactLock?: boolean;
    directDrive?: boolean;
    reducedMotion?: boolean;
  }
): InterpolatedHandPose {
  if (dtMs <= 0) {
    return prev;
  }
  if (options.directDrive) {
    return { ...target, contactLocked: target.visible };
  }
  if (!prev.visible && target.visible && prev.opacity <= 0.015) {
    // First visible frame of a newly entering hand: start at entry offset so it glides smoothly in
    if (options.reducedMotion) {
      return {
        ...target,
        opacity: Math.min(target.opacity, 0.98),
        contactLocked: Boolean(options.contactLock),
      };
    }
    const entryScale = options.contactLock ? 0.55 : 1;
    return {
      ...target,
      translateX:
        target.translateX === 0
          ? Math.round((target.spriteKey === 'leftCup' ? -64 : 64) * entryScale)
          : target.translateX,
      translateY: target.translateY === 0 ? Math.round(104 * entryScale) : target.translateY,
      rotateDeg: target.rotateDeg + (target.spriteKey === 'leftCup' ? -7 : 7),
      scale: 0.97,
      opacity: options.contactLock ? 0.22 : 0.02,
      contactLocked: false,
    };
  }

  const posHalfLife = options.reducedMotion ? 1 : options.contactLock ? 20 : options.fastTrack ? 36 : 92;
  const rotHalfLife = options.reducedMotion ? 1 : options.contactLock ? 28 : options.fastTrack ? 48 : 105;
  const opHalfLife = options.reducedMotion ? 45 : options.contactLock ? 26 : options.fastTrack ? 42 : 95;

  const nextOpacity = expApproach(prev.opacity, target.visible ? target.opacity : 0, dtMs, opHalfLife);
  const nextVisible = target.visible || nextOpacity > 0.015;

  if (!target.visible) {
    // Smoothly retreat toward foreground edge while fading out
    const retreatTargetX = target.spriteKey === 'leftCup' ? -58 : 58;
    const retreatTargetY = 104;
    return {
      ...prev,
      visible: nextVisible,
      translateX: expApproach(prev.translateX, retreatTargetX, dtMs, 110),
      translateY: expApproach(prev.translateY, retreatTargetY, dtMs, 110),
      rotateDeg: expApproach(prev.rotateDeg, target.spriteKey === 'leftCup' ? -8 : 8, dtMs, 115),
      scale: expApproach(prev.scale, 0.96, dtMs, 115),
      opacity: nextVisible ? nextOpacity : 0,
      wrapsBehindPorcelain: prev.wrapsBehindPorcelain && nextOpacity > 0.25,
      contactLocked: false,
    };
  }

  // PART I — Item 1: Separate approach (interpolated) from established physical contact (direct 1:1 tracking).
  // Once contact is engaged during an active drag, centerX/centerY/sizePx/rotateDeg/scale derive
  // directly from the manipulated object's live transform with ZERO exponential lag; subtle damping
  // remains only on wrist/forearm continuity.
  if (options.contactLock) {
    if (prev.contactLocked || options.reducedMotion) {
      const lockedPose: InterpolatedHandPose = {
        visible: true,
        spriteKey: target.spriteKey,
        src: target.src,
        centerX: target.centerX,
        centerY: target.centerY,
        sizePx: target.sizePx,
        translateX: target.translateX,
        translateY: target.translateY,
        rotateDeg: target.rotateDeg,
        scale: target.scale,
        opacity: nextOpacity,
        wristStageX: target.wristStageX,
        wristStageY: target.wristStageY,
        wrapsBehindPorcelain: target.wrapsBehindPorcelain,
        contactLocked: true,
      };
      const exactWrist = computeRenderedHandLandmarkStagePos(
        { ...lockedPose, translateX: 0, translateY: 0 },
        'wristOrigin'
      );
      lockedPose.wristStageX = exactWrist.x;
      lockedPose.wristStageY = exactWrist.y;
      return lockedPose;
    }

    // Approach phase into an active drag: anchor directly to live object position immediately while
    // rapidly closing the entry offset so the player never has to wait before dragging!
    const nextTx = expApproach(prev.translateX, target.translateX, dtMs, posHalfLife);
    const nextTy = expApproach(prev.translateY, target.translateY, dtMs, posHalfLife);
    const hasSettledOnObject = Math.hypot(nextTx - target.translateX, nextTy - target.translateY) <= 7 && nextOpacity >= 0.72;
    const nextRot = hasSettledOnObject ? target.rotateDeg : expApproach(prev.rotateDeg, target.rotateDeg, dtMs, rotHalfLife);
    const nextScale = hasSettledOnObject ? target.scale : expApproach(prev.scale, target.scale, dtMs, rotHalfLife);
    const exactWrist = computeRenderedHandLandmarkStagePos(
      {
        spriteKey: target.spriteKey,
        centerX: target.centerX,
        centerY: target.centerY,
        sizePx: target.sizePx,
        translateX: 0,
        translateY: 0,
        rotateDeg: nextRot,
        scale: nextScale,
      },
      'wristOrigin'
    );
    return {
      visible: nextVisible,
      spriteKey: target.spriteKey,
      src: target.src,
      centerX: target.centerX,
      centerY: target.centerY,
      sizePx: target.sizePx,
      translateX: hasSettledOnObject ? target.translateX : nextTx,
      translateY: hasSettledOnObject ? target.translateY : nextTy,
      rotateDeg: nextRot,
      scale: nextScale,
      opacity: nextOpacity,
      wristStageX: exactWrist.x,
      wristStageY: exactWrist.y,
      wrapsBehindPorcelain: target.wrapsBehindPorcelain,
      contactLocked: hasSettledOnObject,
    };
  }

  const centerHalfLife = options.fastTrack ? 12 : 70;
  const nextCenterX = expApproach(prev.centerX, target.centerX, dtMs, centerHalfLife);
  const nextCenterY = expApproach(prev.centerY, target.centerY, dtMs, centerHalfLife);
  const nextSizePx = expApproach(prev.sizePx, target.sizePx, dtMs, posHalfLife);
  const nextTranslateX = expApproach(prev.translateX, target.translateX, dtMs, posHalfLife);
  const nextTranslateY = expApproach(prev.translateY, target.translateY, dtMs, posHalfLife);
  const nextRotateDeg = expApproach(prev.rotateDeg, target.rotateDeg, dtMs, rotHalfLife);
  const nextScaleVal = expApproach(prev.scale, target.scale, dtMs, rotHalfLife);
  const exactWrist = computeRenderedHandLandmarkStagePos(
    {
      spriteKey: target.spriteKey,
      centerX: nextCenterX,
      centerY: nextCenterY,
      sizePx: nextSizePx,
      translateX: 0,
      translateY: 0,
      rotateDeg: nextRotateDeg,
      scale: nextScaleVal,
    },
    'wristOrigin'
  );
  return {
    visible: nextVisible,
    spriteKey: target.spriteKey,
    src: target.src,
    centerX: nextCenterX,
    centerY: nextCenterY,
    sizePx: nextSizePx,
    translateX: nextTranslateX,
    translateY: nextTranslateY,
    rotateDeg: nextRotateDeg,
    scale: nextScaleVal,
    opacity: nextOpacity,
    wristStageX: exactWrist.x,
    wristStageY: exactWrist.y,
    wrapsBehindPorcelain: target.wrapsBehindPorcelain,
    contactLocked: false,
  };
}

export function createInitialHandPlaybackState(
  initial: PlayerHandsRenderGeometry
): HandAnimationPlaybackState {
  return {
    left: { ...initial.leftHand, contactLocked: false },
    right: { ...initial.rightHand, contactLocked: false },
    tableShadowOpacity: initial.tableShadowOpacity,
  };
}

/**
 * Pure per-frame step function driven by `experienceClock` delta (ms).
 * When `dtMs === 0` (paused), returns `prev` identically so ZERO pixels jump on pause.
 */
export function advanceHandAnimationState(
  prev: HandAnimationPlaybackState,
  target: PlayerHandsRenderGeometry,
  dtMs: number,
  options?: {
    fastTrack?: boolean;
    contactLock?: boolean;
    directDrive?: boolean;
    reducedMotion?: boolean;
  }
): HandAnimationPlaybackState {
  if (dtMs <= 0) {
    return prev;
  }
  const clampedDt = Math.min(dtMs, 80);
  const opts = {
    fastTrack: Boolean(options?.fastTrack),
    contactLock: Boolean(options?.contactLock),
    directDrive: Boolean(options?.directDrive),
    reducedMotion: Boolean(options?.reducedMotion),
  };
  return {
    left: advanceSingleHandPose(prev.left, target.leftHand, clampedDt, opts),
    right: advanceSingleHandPose(prev.right, target.rightHand, clampedDt, opts),
    tableShadowOpacity: expApproach(
      prev.tableShadowOpacity,
      target.showTableShadow ? target.tableShadowOpacity : 0,
      clampedDt,
      opts.reducedMotion ? 40 : 100
    ),
  };
}
