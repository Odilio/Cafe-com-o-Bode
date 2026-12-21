import { ASSETS } from './assets';

export type PlayerHandGestureKind =
  | 'idle'
  | 'cup_approach'
  | 'cup_embrace'
  | 'cup_sip_hold'
  | 'fingertip_touch'
  | 'saucer_nudge';

export type PlayerHandPhase = 'idle' | 'entering' | 'resting' | 'retreating';

export interface PlayerHandAnchorPoint {
  /** Center X of target cup/object inside the 1600×900 stage */
  x: number;
  /** Center Y of target cup/object inside the 1600×900 stage */
  y: number;
  /** Rendered visual width (px) of the target cup sprite in stage space (188 in 001, 166 in mornings) */
  cupWidthPx?: number;
}

export interface PlayerHandTimedTrigger {
  gesture: Exclude<PlayerHandGestureKind, 'idle'>;
  nonce: number;
  /** Duration to remain resting on the object before softly withdrawing (ms) */
  holdMs?: number;
}

export interface SingleHandVisualTransform {
  visible: boolean;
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
}

export interface PlayerHandsRenderGeometry {
  gesture: PlayerHandGestureKind;
  phase: PlayerHandPhase;
  leftHand: SingleHandVisualTransform;
  rightHand: SingleHandVisualTransform;
  /** Warmth aura rendered between palms & hot cup when cradling */
  showWarmthGlow: boolean;
  warmthOpacity: number;
  /** Grounded subtle wrist/hand shadow over the dark oak tabletop */
  showTableShadow: boolean;
  tableShadowOpacity: number;
}

export const PLAYER_HAND_TIMINGS_MS = {
  entering: 540,
  retreating: 660,
  defaultHoldByGesture: {
    cup_approach: 1650,
    cup_embrace: 2150,
    cup_sip_hold: 860,
    fingertip_touch: 1750,
    saucer_nudge: 1050,
  } as const,
} as const;

export interface ResolveEncounter001HandsInput {
  stepId: string;
  showWideHallScene: boolean;
  showPlayerCup: boolean;
  isDraggingCup: boolean;
  isSippingAnim: boolean;
  bodeServingOrDrinking: boolean;
}

/**
 * Resolves sustained (ambient/narrative-driven) first-person hand presence in Episode 001.
 * - During `mov6_toque_xicara` ("O calor da cerâmica sobe devagar pelas palmas."),
 *   both hands naturally glide in and rest around the warm cup for the whole beat.
 * - During `isSippingAnim`, the right hand rises smoothly with the ceramic cup.
 */
export function resolveEncounter001SustainedHandGesture(
  input: ResolveEncounter001HandsInput
): PlayerHandGestureKind {
  if (
    input.showWideHallScene ||
    !input.showPlayerCup ||
    input.isDraggingCup ||
    input.bodeServingOrDrinking
  ) {
    return 'idle';
  }
  if (input.isSippingAnim) {
    return 'cup_sip_hold';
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
}

/**
 * Resolves sustained (narrative-driven) first-person hand presence across Mornings 002–017.
 * - Episode 006 `aproximar_maos_006`: hands poised gently approaching the white-and-dark cup.
 * - Episode 006 `segurar_duas_maos_006` (or `cupHeldBothHands006` while on holding beat):
 *   both hands visibly cradle the contrast porcelain cup.
 * - Any seated sip (`isSippingAnim`): right hand holds and lifts gently with the cup.
 */
export function resolveMorningSustainedHandGesture(
  input: ResolveMorningHandsInput
): PlayerHandGestureKind {
  if (
    input.isHallContemplation ||
    input.isAwayFromTable ||
    input.isDraggingCup ||
    input.bodeServingOrDrinking
  ) {
    return 'idle';
  }
  if (input.isSippingAnim) {
    return 'cup_sip_hold';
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
 * Resolves the exact target cup anchor in the 1600×900 stage for MorningEncounterView.
 * Accounts for Episode 006's dedicated white-and-dark contrast cup (`contrast-cup-006`)
 * and Episode 014's marked porcelain cup (`marked-cup-014`).
 */
export function resolveMorningHandAnchor(
  episodeId: string,
  seatedCupStagePos: { x: number; y: number },
  cupAlignDx: number = 0,
  choseOtherCup014: boolean = false
): PlayerHandAnchorPoint {
  if (episodeId === '006') {
    // contrast-cup-006 is rendered at left: 982px, top: 528px, width: 166px, height: 166px
    return { x: 982 + 83, y: 528 + 83, cupWidthPx: 166 };
  }
  if (episodeId === '014') {
    // marked-cup-014 is centered horizontally at left: 1060px (or 975px when other cup is beside), top: 506px, height: 196px
    return { x: choseOtherCup014 ? 975 : 1060, y: 506 + 98, cupWidthPx: 204 };
  }
  return {
    x: seatedCupStagePos.x + cupAlignDx,
    y: seatedCupStagePos.y,
    cupWidthPx: 166,
  };
}

/**
 * Computes exact deterministic pixel positions, entry/rest/retreat transforms,
 * warmth aura, and shadow opacity for the first-person painted human hands.
 * Pure & DOM-free so choreography is 100% unit-testable.
 */
export function computePlayerHandTransforms(
  gesture: PlayerHandGestureKind,
  phase: PlayerHandPhase,
  anchor: PlayerHandAnchorPoint,
  options?: {
    reducedMotion?: boolean;
    cupHeat?: number;
    cupFill?: number;
  }
): PlayerHandsRenderGeometry {
  const reducedMotion = Boolean(options?.reducedMotion);
  const cupHeat = Math.max(0, Math.min(1, options?.cupHeat ?? 0.65));
  const cupFill = Math.max(0, Math.min(1, options?.cupFill ?? 0.7));
  const scaleRatio = (anchor.cupWidthPx ?? 188) / 188;

  const baseHandSize = Math.round(292 * scaleRatio);
  const touchHandSize = Math.round(272 * scaleRatio);

  const hiddenLeft: SingleHandVisualTransform = {
    visible: false,
    src: ASSETS.maoJogadorEsquerdaXicara,
    centerX: anchor.x - Math.round(80 * scaleRatio),
    centerY: anchor.y + Math.round(44 * scaleRatio),
    sizePx: baseHandSize,
    translateX: -Math.round(92 * scaleRatio),
    translateY: Math.round(138 * scaleRatio),
    rotateDeg: -11,
    scale: 0.96,
    opacity: 0,
  };

  const hiddenRight: SingleHandVisualTransform = {
    visible: false,
    src: ASSETS.maoJogadorDireitaXicara,
    centerX: anchor.x + Math.round(80 * scaleRatio),
    centerY: anchor.y + Math.round(44 * scaleRatio),
    sizePx: baseHandSize,
    translateX: Math.round(92 * scaleRatio),
    translateY: Math.round(138 * scaleRatio),
    rotateDeg: 11,
    scale: 0.96,
    opacity: 0,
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
  const isHotCup = cupHeat > 0.3 && cupFill > 0.06;

  // 1. TWO-HANDED CRADLE (`cup_embrace`) or POISED APPROACH (`cup_approach`)
  if (gesture === 'cup_embrace' || gesture === 'cup_approach') {
    const isApproach = gesture === 'cup_approach';
    const restDx = isApproach ? Math.round(118 * scaleRatio) : Math.round(78 * scaleRatio);
    const restDy = isApproach ? Math.round(62 * scaleRatio) : Math.round(44 * scaleRatio);

    // Offsets relative to resting contact point
    const entryOffsetX = reducedMotion ? 0 : Math.round(74 * scaleRatio);
    const entryOffsetY = reducedMotion ? 0 : Math.round(118 * scaleRatio);
    const retreatOffsetX = reducedMotion ? 0 : Math.round(62 * scaleRatio);
    const retreatOffsetY = reducedMotion ? 0 : Math.round(108 * scaleRatio);

    const txMag = isSettled ? 0 : isRetreating ? retreatOffsetX : entryOffsetX;
    const tyMag = isSettled ? 0 : isRetreating ? retreatOffsetY : entryOffsetY;
    const rotMag = isSettled ? (isApproach ? 3.5 : 0) : isRetreating ? 8.5 : 9.5;
    const scaleVal = isSettled ? 1 : 0.97;
    const opacityVal = isRetreating ? 0 : isSettled ? (isApproach ? 0.92 : 0.98) : 0.01;

    const showWarmthGlow = !isApproach && isSettled && isHotCup;
    const warmthOpacity = showWarmthGlow ? Number((0.26 + cupHeat * 0.24).toFixed(2)) : 0;

    return {
      gesture,
      phase,
      leftHand: {
        visible: true,
        src: ASSETS.maoJogadorEsquerdaXicara,
        centerX: anchor.x - restDx,
        centerY: anchor.y + restDy,
        sizePx: baseHandSize,
        translateX: txMag === 0 ? 0 : -txMag,
        translateY: tyMag,
        rotateDeg: rotMag === 0 ? 0 : -rotMag,
        scale: scaleVal,
        opacity: opacityVal,
      },
      rightHand: {
        visible: true,
        src: ASSETS.maoJogadorDireitaXicara,
        centerX: anchor.x + restDx,
        centerY: anchor.y + restDy,
        sizePx: baseHandSize,
        translateX: txMag,
        translateY: tyMag,
        rotateDeg: rotMag,
        scale: scaleVal,
        opacity: opacityVal,
      },
      showWarmthGlow,
      warmthOpacity,
      showTableShadow: isSettled,
      tableShadowOpacity: isSettled ? (isApproach ? 0.42 : 0.62) : 0,
    };
  }

  // 2. SINGLE RIGHT-HAND LIFTING / HOLDING CUP ON SIP (`cup_sip_hold`)
  if (gesture === 'cup_sip_hold') {
    const restDx = Math.round(86 * scaleRatio);
    const restDy = Math.round(6 * scaleRatio);
    const tx = isSettled ? 0 : reducedMotion ? 0 : Math.round(64 * scaleRatio);
    const ty = isSettled ? -Math.round(24 * scaleRatio) : reducedMotion ? 0 : Math.round(92 * scaleRatio);
    const rot = isSettled ? -7 : 8;
    const opacityVal = isRetreating ? 0 : isSettled ? 0.96 : 0.01;

    return {
      gesture,
      phase,
      leftHand: hiddenLeft,
      rightHand: {
        visible: true,
        src: ASSETS.maoJogadorDireitaXicara,
        centerX: anchor.x + restDx,
        centerY: anchor.y + restDy,
        sizePx: baseHandSize,
        translateX: tx,
        translateY: ty,
        rotateDeg: rot,
        scale: isSettled ? 1.03 : 0.97,
        opacity: opacityVal,
      },
      showWarmthGlow: false,
      warmthOpacity: 0,
      showTableShadow: false,
      tableShadowOpacity: 0,
    };
  }

  // 3. SINGLE RIGHT-HAND FINGERTIP TOUCH (`fingertip_touch` — 003 crack, 007 lid, 014 mark, 002 reflection)
  //    AND SAUCER NUDGE (`saucer_nudge`)
  const isNudge = gesture === 'saucer_nudge';
  const restDx = Math.round((isNudge ? 128 : 114) * scaleRatio);
  const restDy = Math.round((isNudge ? 56 : 36) * scaleRatio);
  const entryTx = reducedMotion ? 0 : Math.round(78 * scaleRatio);
  const entryTy = reducedMotion ? 0 : Math.round(88 * scaleRatio);

  const tx = isSettled ? 0 : entryTx;
  const ty = isSettled ? 0 : entryTy;
  const rot = isSettled ? (isNudge ? 4 : -2) : 9;
  const opacityVal = isRetreating ? 0 : isSettled ? 0.97 : 0.01;

  return {
    gesture,
    phase,
    leftHand: hiddenLeft,
    rightHand: {
      visible: true,
      src: ASSETS.maoJogadorDireitaToque,
      centerX: anchor.x + restDx,
      centerY: anchor.y + restDy,
      sizePx: touchHandSize,
      translateX: tx,
      translateY: ty,
      rotateDeg: rot,
      scale: isSettled ? 1 : 0.96,
      opacity: opacityVal,
    },
    showWarmthGlow: !isNudge && isSettled && isHotCup,
    warmthOpacity: !isNudge && isSettled && isHotCup ? 0.22 : 0,
    showTableShadow: isSettled,
    tableShadowOpacity: isSettled ? 0.5 : 0,
  };
}
