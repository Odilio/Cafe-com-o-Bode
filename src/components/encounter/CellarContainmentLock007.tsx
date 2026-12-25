import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import {
  advanceAssistedCoverSlide007,
  AssistedCoverSlideState007,
  canWithdrawKey007,
  createAssistedCoverSlide007,
  evaluateContainmentLock007,
  evaluateKeyTipEngagement007,
  LOCK007_ASSISTED_COVER_SLIDE_MS,
  LOCK007_COVER_GATE_END,
  LOCK007_COVER_GATE_START,
  LOCK007_COVER_MAX_SLIDE,
  LOCK007_KEY_MAX_DEG,
  LOCK007_KEY_REST_BOW_POS,
  LOCK007_KEY_TIP_OFFSET_FROM_BOW,
  LOCK007_KEYHOLE_POS,
  LOCK007_SVG_HEIGHT,
  LOCK007_SVG_WIDTH,
  LOCK007_WITNESS_CENTER_DEG,
  Point2D,
  stepCoverSlide007,
  stepKeyRotation007,
} from '../../game/lockMechanism007';
import { ContainmentLock007Action } from '../../game/morningsPortal1';
import { Encounter007State } from '../../game/types';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';
import { cafeAudio } from '../../game/audio';

interface CellarContainmentLock007Props {
  enc007: Encounter007State;
  paused?: boolean;
  reducedMotion?: boolean;
  stageScale: number;
  hintHighlight?: boolean;
  onUpdateLock: (action: ContainmentLock007Action) => void;
  onInterruptAssistedHint?: () => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

/** Mounted stage placement in 1920×1080 logical stage space (exact 500:300 ratio, scale 1.58) */
const LOCK_STAGE_LEFT = 550;
const LOCK_STAGE_TOP = 300;
const LOCK_STAGE_SCALE = 1.58;
const LOCK_STAGE_WIDTH = Math.round(LOCK007_SVG_WIDTH * LOCK_STAGE_SCALE);
const LOCK_STAGE_HEIGHT = Math.round(LOCK007_SVG_HEIGHT * LOCK_STAGE_SCALE);

const KEY_SHAFT_LEN = LOCK007_KEY_TIP_OFFSET_FROM_BOW.dx; // 71 SVG units (identical before & after seating)
const ASSISTED_COVER_SLIDE_MS = LOCK007_ASSISTED_COVER_SLIDE_MS;

type ActiveLockDrag =
  | {
      kind: 'key_free';
      pointerId: number;
      startSvg: Point2D;
      startBow: Point2D;
      moved: boolean;
    }
  | {
      kind: 'key_turn';
      pointerId: number;
      startSvg: Point2D;
      startPointerAngleDeg: number;
      startKeyAngleDeg: number;
      moved: boolean;
    }
  | {
      kind: 'cover';
      pointerId: number;
      startSvgX: number;
      startSlidePx: number;
      moved: boolean;
    };

function angleDegFromCenter(p: Point2D): number {
  return (Math.atan2(p.y - LOCK007_KEYHOLE_POS.y, p.x - LOCK007_KEYHOLE_POS.x) * 180) / Math.PI;
}

function normalizeAngleDelta(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

/**
 * Shared painterly forged-iron key geometry anchored at bow center `(0, 0)` with shaft and bit
 * extending right to `(+71, 0)`. Used identically for both the free key and the seated key so
 * engagement preserves exact physical orientation, silhouette, bit position, and hand grip (Item 6).
 */
const RustyKeyGeometry007: React.FC<{ seated: boolean; highlightGlow?: boolean }> = ({
  seated,
  highlightGlow,
}) => (
  <g filter="url(#lockDropShadow007)">
    {/* Ornate forged gothic bow ring (centered at 0, 0) */}
    <ellipse
      cx="0"
      cy="0"
      rx="16.5"
      ry="14.5"
      fill="url(#forgedIronKeyTex007)"
      stroke="#1A1511"
      strokeWidth="1.6"
    />
    <ellipse
      cx="0"
      cy="0"
      rx="15"
      ry="13"
      fill="none"
      stroke="url(#ironRimHighlight007)"
      strokeWidth="1.1"
      opacity="0.72"
    />
    {/* Hollow trefoil-inspired bow cutout */}
    <ellipse
      cx="-1.5"
      cy="0"
      rx="8.2"
      ry="6.8"
      fill="#0A0908"
      stroke="#4E3F32"
      strokeWidth="1"
    />
    {/* Forged decorative waist collar where bow joins shaft */}
    <rect
      x="13.5"
      y="-5.8"
      width="7.5"
      height="11.6"
      rx="2.6"
      fill="url(#forgedIronKeyTex007)"
      stroke="#241D17"
      strokeWidth="1.1"
    />
    <line
      x1="16.5"
      y1="-5"
      x2="16.5"
      y2="5"
      stroke="rgba(218,186,142,0.34)"
      strokeWidth="1"
    />
    {/* Forged cylindrical shaft reaching from bow collar (+20) to tip (+71) */}
    <rect
      x="20"
      y="-3.6"
      width={seated ? KEY_SHAFT_LEN - 24 : KEY_SHAFT_LEN - 20}
      height="7.2"
      rx="2.4"
      fill="url(#forgedIronKeyTex007)"
      stroke="#191410"
      strokeWidth="1.1"
    />
    {/* Specular top ridge along forged shaft */}
    <line
      x1="21"
      y1="-1.9"
      x2={seated ? KEY_SHAFT_LEN - 6 : KEY_SHAFT_LEN - 2}
      y2="-1.9"
      stroke="rgba(214,196,174,0.42)"
      strokeWidth="1.15"
      strokeLinecap="round"
    />
    {/* Rust patina specks along shaft & collar */}
    <ellipse cx="32" cy="1.2" rx="4.2" ry="1.6" fill="#6F3C21" opacity="0.52" />
    <ellipse cx="48" cy="-0.8" rx="3.5" ry="1.4" fill="#7C4323" opacity="0.46" />
    <circle cx="-8" cy="-8" r="2.2" fill="#6E3B20" opacity="0.48" />
    {/* Stepped antique warded bit teeth at the real tip (+56..+71); partially recessed into keyhole when seated */}
    {!seated ? (
      <g>
        <path
          d="M55 3.2 L69.5 3.2 L69.5 14.5 L64.5 14.5 L64.5 9.8 L60.8 9.8 L60.8 14.5 L55 14.5 Z"
          fill="url(#forgedIronKeyTex007)"
          stroke="#191410"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <line
          x1="56.5"
          y1="5.2"
          x2="68"
          y2="5.2"
          stroke="rgba(214,190,156,0.34)"
          strokeWidth="0.9"
        />
        {/* Worn brass-rubbed tip nose at exact (71, 0) */}
        <circle cx={KEY_SHAFT_LEN - 1.5} cy="0" r="2.2" fill="#8C7456" opacity="0.62" />
      </g>
    ) : (
      /* Collar flange flush against keyhole escutcheon when seated */
      <rect
        x={KEY_SHAFT_LEN - 12}
        y="-5.2"
        width="6"
        height="10.4"
        rx="1.6"
        fill="url(#forgedIronKeyTex007)"
        stroke="#1A1511"
        strokeWidth="1"
      />
    )}
    {highlightGlow && (
      <ellipse
        cx="0"
        cy="0"
        rx="20"
        ry="18"
        fill="none"
        stroke="#D8B579"
        strokeWidth="1.3"
        strokeDasharray="4 4"
        opacity="0.62"
      />
    )}
  </g>
);

export const CellarContainmentLock007: React.FC<CellarContainmentLock007Props> = ({
  enc007,
  paused = false,
  reducedMotion = false,
  stageScale,
  hintHighlight,
  onUpdateLock,
  onInterruptAssistedHint,
  onHandTargetChange,
}) => {
  const effectiveCoverSlide =
    typeof enc007.lockCoverSlidePx === 'number'
      ? enc007.lockCoverSlidePx
      : typeof enc007.lockLeverIntent === 'number'
        ? enc007.lockLeverIntent * LOCK007_COVER_MAX_SLIDE
        : 0;

  const lockState = evaluateContainmentLock007({
    keyEngaged: Boolean(enc007.lockKeyEngaged),
    keyAngleDeg: typeof enc007.lockKeyAngleDeg === 'number' ? enc007.lockKeyAngleDeg : 0,
    coverSlidePx: effectiveCoverSlide,
  });

  const [freeKeyBow, setFreeKeyBow] = useState<Point2D>(LOCK007_KEY_REST_BOW_POS);
  const [activeDragKind, setActiveDragKind] = useState<'none' | 'key_free' | 'key_turn' | 'cover'>('none');
  const [resistanceNudge, setResistanceNudge] = useState<{ coverDx: number; keyDeg: number }>({
    coverDx: 0,
    keyDeg: 0,
  });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<ActiveLockDrag | null>(null);
  const coverAnimRef = useRef<number | null>(null);
  const assistedAnimRef = useRef<AssistedCoverSlideState007 | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const nudgeTimerRef = useRef<number | null>(null);
  const lastRailAudioSlideRef = useRef<number>(lockState.coverSlidePx);
  const lastAudioAtRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;
  const liveLockRef = useRef(lockState);
  liveLockRef.current = lockState;

  const playRailAudioCue = useCallback((kind: 'slide' | 'stop') => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minInterval = kind === 'stop' ? 180 : 210;
    if (now - lastAudioAtRef.current < minInterval) return;
    lastAudioAtRef.current = now;
    if (kind === 'stop') {
      cafeAudio.playWoodCreak();
    } else {
      cafeAudio.playMaterialTouch('brass_glass');
    }
  }, []);

  const stopCoverAnimFrame = useCallback(() => {
    if (coverAnimRef.current !== null) {
      cancelAnimationFrame(coverAnimRef.current);
      coverAnimRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const cancelCoverAnimation = useCallback(() => {
    stopCoverAnimFrame();
    assistedAnimRef.current = null;
  }, [stopCoverAnimFrame]);

  const triggerResistanceNudge = useCallback(
    (coverDx: number, keyDeg: number) => {
      if (!mountedRef.current) return;
      setResistanceNudge({ coverDx, keyDeg });
      playRailAudioCue('stop');
      if (nudgeTimerRef.current !== null) {
        window.clearTimeout(nudgeTimerRef.current);
      }
      nudgeTimerRef.current = window.setTimeout(() => {
        nudgeTimerRef.current = null;
        if (!mountedRef.current) return;
        setResistanceNudge({ coverDx: 0, keyDeg: 0 });
      }, 180);
    },
    [playRailAudioCue]
  );

  // Reset free key rest position whenever key is disengaged
  useEffect(() => {
    if (!lockState.keyEngaged && activeDragKind !== 'key_free') {
      setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
    }
  }, [lockState.keyEngaged, activeDragKind]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelCoverAnimation();
      if (nudgeTimerRef.current !== null) {
        window.clearTimeout(nudgeTimerRef.current);
        nudgeTimerRef.current = null;
      }
      onHandTargetChange?.(null);
    };
  }, [cancelCoverAnimation, onHandTargetChange]);

  const clientToSvgPoint = (clientX: number, clientY: number): Point2D => {
    const svg = svgRef.current;
    if (svg) {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) {
        return {
          x: ((clientX - rect.left) / rect.width) * LOCK007_SVG_WIDTH,
          y: ((clientY - rect.top) / rect.height) * LOCK007_SVG_HEIGHT,
        };
      }
    }
    const scale = Math.max(0.25, stageScale * LOCK_STAGE_SCALE);
    return { x: clientX / scale, y: clientY / scale };
  };

  // Engaged key bow position on its exact circular orbit around O = (112, 130)
  // At θ = 0°, bow sits at (41, 130) — exact radius 71 to the left of keyhole, matching free key!
  const effectiveDisplayAngle = lockState.keyAngleDeg + resistanceNudge.keyDeg;
  const engagedKeyRad = ((180 + effectiveDisplayAngle) * Math.PI) / 180;
  const engagedBowX = LOCK007_KEYHOLE_POS.x + Math.cos(engagedKeyRad) * KEY_SHAFT_LEN;
  const engagedBowY = LOCK007_KEYHOLE_POS.y + Math.sin(engagedKeyRad) * KEY_SHAFT_LEN;
  const currentBowPos: Point2D = lockState.keyEngaged
    ? { x: engagedBowX, y: engagedBowY }
    : freeKeyBow;

  // Free key has exact 0° orientation (bit pointing right toward keyhole) for seamless continuity (Item 6)
  const freeTipCheck = !lockState.keyEngaged ? evaluateKeyTipEngagement007(freeKeyBow, 0) : null;

  // Cover handle (`puxador`) physical grip center in unified 500×300 space
  const visualCoverSlide = Math.max(
    0,
    Math.min(LOCK007_COVER_MAX_SLIDE + 3, lockState.coverSlidePx + resistanceNudge.coverDx)
  );
  const handleCenterX = 220 + visualCoverSlide;
  const handleCenterY = 136;

  // Report live first-person pinch hand anchor tracking the EXACT physical piece (Item 7)
  // Stops cleanly at mechanical limits and expresses subtle tension strain when blocked.
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (activeDragKind === 'key_free' || activeDragKind === 'key_turn') {
      const tangentX = lockState.keyEngaged ? -Math.sin(engagedKeyRad) : 0;
      const tangentY = lockState.keyEngaged ? Math.cos(engagedKeyRad) : 0;
      const strainMag = resistanceNudge.keyDeg * 1.4;
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + currentBowPos.x * LOCK_STAGE_SCALE,
        y: LOCK_STAGE_TOP + currentBowPos.y * LOCK_STAGE_SCALE,
        cupWidthPx: 158,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: lockState.keyEngaged
          ? Number((-10 + lockState.keyAngleDeg * 0.55).toFixed(1))
          : freeTipCheck?.withinEngageRadius
            ? -12
            : -10,
        strainDx: Number((tangentX * strainMag).toFixed(1)),
        strainDy: Number((tangentY * strainMag).toFixed(1)),
      });
      return;
    }
    if (activeDragKind === 'cover') {
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + handleCenterX * LOCK_STAGE_SCALE,
        y: LOCK_STAGE_TOP + (handleCenterY + 2) * LOCK_STAGE_SCALE,
        cupWidthPx: 154,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: -5,
        strainDx: Number((resistanceNudge.coverDx * 1.6).toFixed(1)),
        strainDy: 0,
      });
      return;
    }
    onHandTargetChange(null);
  }, [
    activeDragKind,
    currentBowPos.x,
    currentBowPos.y,
    engagedKeyRad,
    handleCenterX,
    handleCenterY,
    lockState.keyEngaged,
    lockState.keyAngleDeg,
    freeTipCheck?.withinEngageRadius,
    resistanceNudge.coverDx,
    resistanceNudge.keyDeg,
    onHandTargetChange,
  ]);

  /**
   * Pause-aware rAF loop driving the ~540ms assisted cover slide (Portal I Consolidation — Item 3).
   * Freezes cleanly when `paused === true`, resumes from exact reached physical position on unpause,
   * and aborts immediately on unmount or scene exit without emitting late updates.
   */
  const scheduleAssistedCoverFrame = useCallback(() => {
    if (!mountedRef.current || pausedRef.current || !assistedAnimRef.current?.active) return;
    if (coverAnimRef.current !== null) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;

    const tick = (now: number) => {
      coverAnimRef.current = null;
      if (!mountedRef.current) {
        assistedAnimRef.current = null;
        return;
      }
      const anim = assistedAnimRef.current;
      if (!anim || !anim.active) return;
      if (pausedRef.current) {
        lastFrameTimeRef.current = null;
        return;
      }

      const prevNow = lastFrameTimeRef.current ?? now;
      lastFrameTimeRef.current = now;
      const deltaMs = Math.max(0, now - prevNow);
      const cur = liveLockRef.current;

      const result = advanceAssistedCoverSlide007(
        anim,
        {
          keyEngaged: cur.keyEngaged,
          keyAngleDeg: cur.keyAngleDeg,
          coverSlidePx: cur.coverSlidePx,
        },
        deltaMs,
        false
      );

      assistedAnimRef.current = result.nextAnim;

      if (result.shouldEmitUpdate) {
        onUpdateLock({ type: 'slide_cover', slidePx: result.desiredSlidePx });
        if (Math.abs(result.desiredSlidePx - lastRailAudioSlideRef.current) >= 18) {
          lastRailAudioSlideRef.current = result.desiredSlidePx;
          playRailAudioCue('slide');
        }
      }

      if (result.blockedBy !== 'none') {
        assistedAnimRef.current = null;
        lastFrameTimeRef.current = null;
        triggerResistanceNudge(result.blockedBy === 'gate_opening' ? 2.8 : -2.8, 0);
        return;
      }

      if (!result.finished && result.nextAnim.active && !pausedRef.current && mountedRef.current) {
        coverAnimRef.current = window.requestAnimationFrame(tick);
      } else {
        assistedAnimRef.current = null;
        lastFrameTimeRef.current = null;
      }
    };

    coverAnimRef.current = window.requestAnimationFrame(tick);
  }, [onUpdateLock, playRailAudioCue, triggerResistanceNudge]);

  // Freeze assisted slide & active drag cleanly on pause; resume from exact reached progress on unpause
  useEffect(() => {
    if (paused) {
      stopCoverAnimFrame();
      if (dragRef.current) {
        dragRef.current = null;
        setActiveDragKind('none');
        setResistanceNudge({ coverDx: 0, keyDeg: 0 });
      }
      return;
    }
    if (assistedAnimRef.current?.active) {
      scheduleAssistedCoverFrame();
    }
  }, [paused, scheduleAssistedCoverFrame, stopCoverAnimFrame]);

  /**
   * Smooth assisted cover glide on legitimate click (Item 8 & Portal I Item 3):
   * Animates progressively over ~540ms via pause-aware rAF, stepping through `stepCoverSlide007`
   * on each frame so it slides naturally along the rails, never teleports, and stops with real
   * tactile resistance if it reaches an incompatible interference zone.
   */
  const startAssistedCoverSlide = useCallback(
    (targetSlide: number) => {
      if (pausedRef.current || !mountedRef.current) return;
      cancelCoverAnimation();
      const startState = liveLockRef.current;
      const startSlide = startState.coverSlidePx;
      if (Math.abs(targetSlide - startSlide) < 0.5) return;

      if (reducedMotion || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
        const directCheck = stepCoverSlide007(
          {
            keyEngaged: startState.keyEngaged,
            keyAngleDeg: startState.keyAngleDeg,
            coverSlidePx: startSlide,
          },
          targetSlide
        );
        onUpdateLock({ type: 'slide_cover', slidePx: targetSlide });
        if (directCheck.blockedBy === 'gate_opening') triggerResistanceNudge(2.8, 0);
        if (directCheck.blockedBy === 'gate_closing') triggerResistanceNudge(-2.8, 0);
        return;
      }

      lastRailAudioSlideRef.current = startSlide;
      assistedAnimRef.current = createAssistedCoverSlide007(
        startSlide,
        targetSlide,
        ASSISTED_COVER_SLIDE_MS
      );
      lastFrameTimeRef.current = null;
      playRailAudioCue('slide');
      scheduleAssistedCoverFrame();
    },
    [cancelCoverAnimation, onUpdateLock, playRailAudioCue, reducedMotion, scheduleAssistedCoverFrame, triggerResistanceNudge]
  );

  const attemptWithdrawKey = useCallback(() => {
    const cur = liveLockRef.current;
    const check = canWithdrawKey007({
      keyEngaged: cur.keyEngaged,
      keyAngleDeg: cur.keyAngleDeg,
      coverSlidePx: cur.coverSlidePx,
    });
    onUpdateLock({ type: 'withdraw_key' });
    if (!check.allowed) {
      triggerResistanceNudge(0, 2.2);
    }
  }, [onUpdateLock, triggerResistanceNudge]);

  const handleKeyPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    e.preventDefault();
    cancelCoverAnimation();
    onInterruptAssistedHint?.();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (lockState.keyEngaged) {
      dragRef.current = {
        kind: 'key_turn',
        pointerId: e.pointerId,
        startSvg: pt,
        startPointerAngleDeg: angleDegFromCenter(pt),
        startKeyAngleDeg: lockState.keyAngleDeg,
        moved: false,
      };
      setActiveDragKind('key_turn');
    } else {
      dragRef.current = {
        kind: 'key_free',
        pointerId: e.pointerId,
        startSvg: pt,
        startBow: { ...freeKeyBow },
        moved: false,
      };
      setActiveDragKind('key_free');
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleKeyPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (paused || !drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);

    if (drag.kind === 'key_free') {
      const dx = pt.x - drag.startSvg.x;
      const dy = pt.y - drag.startSvg.y;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      const nextBow: Point2D = {
        x: Math.max(20, Math.min(410, drag.startBow.x + dx)),
        y: Math.max(30, Math.min(272, drag.startBow.y + dy)),
      };
      setFreeKeyBow(nextBow);
      const tipCheck = evaluateKeyTipEngagement007(nextBow, 0);
      if (tipCheck.withinEngageRadius) {
        dragRef.current = {
          kind: 'key_turn',
          pointerId: e.pointerId,
          startSvg: pt,
          startPointerAngleDeg: angleDegFromCenter(pt),
          startKeyAngleDeg: 0,
          moved: true,
        };
        setActiveDragKind('key_turn');
        onUpdateLock({ type: 'engage_key' });
      }
      return;
    }

    if (drag.kind === 'key_turn') {
      if (Math.hypot(pt.x - drag.startSvg.x, pt.y - drag.startSvg.y) > 3) {
        drag.moved = true;
      }
      const curAngle = angleDegFromCenter(pt);
      const deltaDeg = normalizeAngleDelta(curAngle, drag.startPointerAngleDeg);
      const requestedDeg = drag.startKeyAngleDeg + deltaDeg;
      const live = liveLockRef.current;
      const step = stepKeyRotation007(
        {
          keyEngaged: true,
          keyAngleDeg: live.keyAngleDeg,
          coverSlidePx: live.coverSlidePx,
        },
        requestedDeg
      );
      if (step.blockedBy === 'cover_interference_on_key' || step.blockedBy === 'batente_stop') {
        const pushSign = requestedDeg >= step.nextKeyAngleDeg ? 1 : -1;
        setResistanceNudge({ coverDx: 0, keyDeg: pushSign * 1.9 });
      } else if (resistanceNudge.keyDeg !== 0) {
        setResistanceNudge({ coverDx: 0, keyDeg: 0 });
      }
      if (step.changed) {
        onUpdateLock({ type: 'turn_key', angleDeg: requestedDeg });
      }
    }
  };

  const handleKeyPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    if (paused) return;

    if (drag.kind === 'key_free') {
      if (!drag.moved) {
        // Accessible single-click inserts key smoothly into keyhole
        onUpdateLock({ type: 'engage_key' });
      } else {
        const tipCheck = evaluateKeyTipEngagement007(freeKeyBow, 0);
        if (tipCheck.withinEngageRadius) {
          onUpdateLock({ type: 'engage_key' });
        } else {
          setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
        }
      }
    } else if (drag.kind === 'key_turn' && !drag.moved) {
      // Single click on seated key gently turns toward witness alignment or toward batente once open
      const live = liveLockRef.current;
      const nextTarget = live.interiorExposed
        ? live.keyAngleDeg < LOCK007_KEY_MAX_DEG - 4
          ? LOCK007_KEY_MAX_DEG
          : LOCK007_WITNESS_CENTER_DEG
        : Math.abs(live.keyAngleDeg - LOCK007_WITNESS_CENTER_DEG) > 4
          ? LOCK007_WITNESS_CENTER_DEG
          : LOCK007_KEY_MAX_DEG;
      onUpdateLock({ type: 'turn_key', angleDeg: nextTarget });
    }
  };

  /**
   * Pointer cancel / lost-capture handler for the key (Portal I Consolidation — Item 3):
   * preserves the exact reached physical state and releases capture without interpreting
   * cancellation as a click or triggering unintended engagement/rotation.
   */
  const handleKeyPointerCancel = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || (drag.kind !== 'key_free' && drag.kind !== 'key_turn') || drag.pointerId !== e.pointerId) {
      return;
    }
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleCoverPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    e.preventDefault();
    cancelCoverAnimation();
    onInterruptAssistedHint?.();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    dragRef.current = {
      kind: 'cover',
      pointerId: e.pointerId,
      startSvgX: pt.x,
      startSlidePx: lockState.coverSlidePx,
      moved: false,
    };
    lastRailAudioSlideRef.current = lockState.coverSlidePx;
    setActiveDragKind('cover');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleCoverPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (paused || !drag || drag.kind !== 'cover' || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const dx = pt.x - drag.startSvgX;
    if (Math.abs(dx) > 3) drag.moved = true;
    const requestedSlide = drag.startSlidePx + dx;
    const live = liveLockRef.current;
    const step = stepCoverSlide007(
      {
        keyEngaged: live.keyEngaged,
        keyAngleDeg: live.keyAngleDeg,
        coverSlidePx: live.coverSlidePx,
      },
      requestedSlide
    );

    if (step.blockedBy === 'gate_opening') {
      setResistanceNudge({ coverDx: 2.5, keyDeg: 0 });
      playRailAudioCue('stop');
    } else if (step.blockedBy === 'gate_closing') {
      setResistanceNudge({ coverDx: -2.5, keyDeg: 0 });
      playRailAudioCue('stop');
    } else if (resistanceNudge.coverDx !== 0) {
      setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    }

    if (step.changed) {
      if (Math.abs(step.nextCoverSlidePx - lastRailAudioSlideRef.current) >= 16) {
        lastRailAudioSlideRef.current = step.nextCoverSlidePx;
        playRailAudioCue('slide');
      }
      onUpdateLock({ type: 'slide_cover', slidePx: requestedSlide });
    }
  };

  const handleCoverPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.kind !== 'cover' || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    if (paused) return;

    if (!drag.moved) {
      // Legitimate click: smooth assisted glide along the rails via pause-aware rAF
      const live = liveLockRef.current;
      const targetSlide =
        live.coverSlidePx < LOCK007_COVER_MAX_SLIDE * 0.5 ? LOCK007_COVER_MAX_SLIDE : 0;
      startAssistedCoverSlide(targetSlide);
    }
  };

  /**
   * Dedicated pointer cancel / lost-capture handler for the sliding cover (Portal I Consolidation — Item 3):
   * preserves the exact reached physical slide position, releases capture cleanly, and NEVER
   * launches the ~540ms assisted slide animation.
   */
  const handleCoverPointerCancel = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.kind !== 'cover' || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleKeyKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (paused) return;
    cancelCoverAnimation();
    if (!lockState.keyEngaged && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onUpdateLock({ type: 'engage_key' });
      return;
    }
    if (!lockState.keyEngaged) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onUpdateLock({
        type: 'turn_key',
        angleDeg: Math.min(LOCK007_KEY_MAX_DEG, lockState.keyAngleDeg + 5.5),
      });
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onUpdateLock({
        type: 'turn_key',
        angleDeg: Math.max(0, lockState.keyAngleDeg - 5.5),
      });
    } else if (e.key === 'Escape' || e.key === 'Backspace') {
      e.preventDefault();
      attemptWithdrawKey();
    }
  };

  const handleCoverKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (paused) return;
    cancelCoverAnimation();
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onUpdateLock({
        type: 'slide_cover',
        slidePx: Math.min(LOCK007_COVER_MAX_SLIDE, lockState.coverSlidePx + 18),
      });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onUpdateLock({
        type: 'slide_cover',
        slidePx: Math.max(0, lockState.coverSlidePx - 18),
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target =
        lockState.coverSlidePx < LOCK007_COVER_MAX_SLIDE * 0.5 ? LOCK007_COVER_MAX_SLIDE : 0;
      startAssistedCoverSlide(target);
    }
  };

  const { crankSlider } = lockState;
  const batenteLeftX = lockState.batenteContactX - 18;
  const batenteWidth = 18;
  const witnessWarmth = lockState.correspondenceAligned ? 1 : Math.max(0.28, lockState.correspondenceC * 0.72);
  const coverLeftEdgeX = 135 + visualCoverSlide;

  return (
    <div
      data-testid="containment-lock-007"
      data-key-engaged={lockState.keyEngaged ? 'true' : 'false'}
      data-key-angle={lockState.keyAngleDeg.toFixed(3)}
      data-cover-slide={lockState.coverSlidePx.toFixed(2)}
      data-correspondence-c={lockState.correspondenceC.toFixed(3)}
      data-correspondence-aligned={lockState.correspondenceAligned ? 'true' : 'false'}
      data-can-withdraw-key={lockState.canWithdrawKey ? 'true' : 'false'}
      data-rod-length={crankSlider.rodLength.toFixed(2)}
      data-batente-gap={lockState.gapPx.toFixed(2)}
      data-interior-exposed={lockState.interiorExposed ? 'true' : 'false'}
      data-bolt-contact={lockState.boltPressedAgainstStop ? 'true' : 'false'}
      data-stop-revealed={lockState.stopRevealed ? 'true' : 'false'}
      data-door-closed="true"
      className="pointer-events-auto absolute select-none touch-none"
      style={{
        left: `${LOCK_STAGE_LEFT}px`,
        top: `${LOCK_STAGE_TOP}px`,
        width: `${LOCK_STAGE_WIDTH}px`,
        height: `${LOCK_STAGE_HEIGHT}px`,
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${LOCK007_SVG_WIDTH} ${LOCK007_SVG_HEIGHT}`}
        className="w-full h-full overflow-visible"
        aria-label="Mecanismo de observação e contenção fixado na porta do porão"
      >
        <defs>
          {/* Painterly hammered wrought-iron texture for fixed plate & forged iron parts (Item 9) */}
          <pattern
            id="forgedIronPlateTex007"
            patternUnits="userSpaceOnUse"
            width="230"
            height="230"
            x="44"
            y="42"
          >
            <image
              href={ASSETS.ferroForjado007}
              width="230"
              height="230"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Distinct offset wrought-iron grain moving organically with the sliding cover */}
          <pattern
            id="forgedIronCoverTex007"
            patternUnits="userSpaceOnUse"
            width="195"
            height="195"
            x="110"
            y="84"
          >
            <image
              href={ASSETS.ferroForjado007}
              width="195"
              height="195"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Fine dark hammered iron texture for the rusty key & forged bolt */}
          <pattern
            id="forgedIronKeyTex007"
            patternUnits="userSpaceOnUse"
            width="120"
            height="120"
            x="-30"
            y="-40"
          >
            <image
              href={ASSETS.ferroForjado007}
              width="120"
              height="120"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Painterly radially brushed antique tarnished brass for the rotary disk */}
          <pattern
            id="agedBrassDiskTex007"
            patternUnits="userSpaceOnUse"
            width="92"
            height="92"
            x={LOCK007_KEYHOLE_POS.x - 46}
            y={LOCK007_KEYHOLE_POS.y - 46}
          >
            <image
              href={ASSETS.lataoEnvelhecido007}
              width="92"
              height="92"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Aged hammered bronze/brass for batente, witness strip, and cast cover handle */}
          <pattern
            id="agedBrassHardwareTex007"
            patternUnits="userSpaceOnUse"
            width="135"
            height="135"
            x="120"
            y="60"
          >
            <image
              href={ASSETS.lataoEnvelhecido007}
              width="135"
              height="135"
              preserveAspectRatio="xMidYMid slice"
            />
          </pattern>

          {/* Sculpted directional light/shadow glazes over hammered wrought iron */}
          <linearGradient id="plateGlaze007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(162,174,186,0.16)" />
            <stop offset="38%" stopColor="rgba(22,20,18,0.12)" />
            <stop offset="76%" stopColor="rgba(14,11,9,0.44)" />
            <stop offset="100%" stopColor="rgba(6,5,5,0.68)" />
          </linearGradient>

          <linearGradient id="coverGlaze007" x1="0%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="rgba(186,192,196,0.22)" />
            <stop offset="45%" stopColor="rgba(28,24,20,0.16)" />
            <stop offset="100%" stopColor="rgba(10,8,7,0.58)" />
          </linearGradient>

          <linearGradient id="ironRimHighlight007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(196,184,166,0.52)" />
            <stop offset="48%" stopColor="rgba(116,96,74,0.24)" />
            <stop offset="100%" stopColor="rgba(22,18,15,0.68)" />
          </linearGradient>

          <linearGradient id="cavityDepthShadow007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(4,4,6,0.88)" />
            <stop offset="22%" stopColor="rgba(9,10,13,0.42)" />
            <stop offset="78%" stopColor="rgba(11,10,12,0.36)" />
            <stop offset="100%" stopColor="rgba(3,3,5,0.84)" />
          </linearGradient>

          <linearGradient id="coverEdgeCastShadow007" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(2,2,4,0.86)" />
          </linearGradient>

          <linearGradient id="forgedRodBevel007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9D9385" />
            <stop offset="35%" stopColor="#5C5349" />
            <stop offset="80%" stopColor="#2E2924" />
            <stop offset="100%" stopColor="#171412" />
          </linearGradient>

          <linearGradient id="boltFaceBevel007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(198,192,182,0.28)" />
            <stop offset="45%" stopColor="rgba(42,38,34,0.18)" />
            <stop offset="100%" stopColor="rgba(8,7,7,0.65)" />
          </linearGradient>

          <linearGradient id="batenteGlaze007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(218,182,124,0.28)" />
            <stop offset="55%" stopColor="rgba(54,36,18,0.22)" />
            <stop offset="100%" stopColor="rgba(16,10,6,0.62)" />
          </linearGradient>

          <radialGradient id="rivetCap007" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#8A7E70" />
            <stop offset="46%" stopColor="#3B342D" />
            <stop offset="88%" stopColor="#1B1714" />
            <stop offset="100%" stopColor="#0D0B09" />
          </radialGradient>

          <radialGradient id="brassPinCap007" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#E4C892" />
            <stop offset="55%" stopColor="#94713F" />
            <stop offset="100%" stopColor="#3B2A14" />
          </radialGradient>

          <radialGradient id="rustPatinaWash007" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(124,62,28,0.42)" />
            <stop offset="65%" stopColor="rgba(88,42,18,0.2)" />
            <stop offset="100%" stopColor="rgba(88,42,18,0)" />
          </radialGradient>

          <filter id="lockDropShadow007" x="-18%" y="-18%" width="145%" height="145%">
            <feDropShadow dx="2" dy="5" stdDeviation="4.5" floodColor="#040406" floodOpacity="0.82" />
          </filter>

          <filter id="plateDoorAo007" x="-14%" y="-16%" width="132%" height="138%">
            <feDropShadow dx="3" dy="8" stdDeviation="8" floodColor="#030305" floodOpacity="0.92" />
          </filter>

          <filter id="coverShadow007" x="-20%" y="-18%" width="144%" height="146%">
            <feDropShadow dx="-2" dy="4" stdDeviation="3.8" floodColor="#020204" floodOpacity="0.88" />
          </filter>

          {/* Exact upper witness aperture clip (24×12 centered at 156, 86) */}
          <clipPath id="witnessClip007">
            <rect x="144" y="80" width="24" height="12" rx="2" />
          </clipPath>

          {/* Exact recessed internal cavity clip (135..268, 106..166) */}
          <clipPath id="cavityClip007">
            <rect x="135" y="106" width="133" height="60" rx="3" />
          </clipPath>
        </defs>

        {/* Recessed oak door mortise & wood-grain shadow seating the wrought-iron lock plate into the planks (Item 4) */}
        <g pointerEvents="none" aria-hidden="true">
          <rect
            x="48"
            y="43"
            width="374"
            height="178"
            rx="11"
            fill="rgba(11,7,5,0.44)"
            stroke="rgba(54,36,22,0.34)"
            strokeWidth="1.2"
          />
          <line x1="52" y1="45" x2="418" y2="45" stroke="rgba(128,92,58,0.16)" strokeWidth="1" />
          <line x1="52" y1="220" x2="418" y2="220" stroke="rgba(0,0,0,0.72)" strokeWidth="1.8" />
        </g>

        {/* Grounded ambient occlusion shadow seating the iron lock plate into the oak door planks */}
        <rect
          x="55"
          y="53"
          width="366"
          height="168"
          rx="10"
          fill="rgba(4,4,6,0.72)"
          filter="url(#plateDoorAo007)"
        />

        {/* =================================================================== */}
        {/* 1. FIXED WROUGHT-IRON LOCK PLATE (placa-fixa)                       */}
        {/* =================================================================== */}
        <g data-lock-part="placa_fixa">
          {/* Outer dark forged iron bevel flange */}
          <rect
            x="54"
            y="48"
            width="362"
            height="166"
            rx="8"
            fill="#110F0E"
            stroke="#080707"
            strokeWidth="2"
          />
          {/* Main oil-painted hammered wrought-iron body */}
          <rect
            x="57"
            y="51"
            width="356"
            height="160"
            rx="6"
            fill="url(#forgedIronPlateTex007)"
          />
          {/* Directional cellar-draft lighting & darkened shadow glaze */}
          <rect
            x="57"
            y="51"
            width="356"
            height="160"
            rx="6"
            fill="url(#plateGlaze007)"
            stroke="url(#ironRimHighlight007)"
            strokeWidth="1.4"
          />
          {/* Subtle hand-forged recessed border line */}
          <rect
            x="64"
            y="58"
            width="342"
            height="146"
            rx="4"
            fill="none"
            stroke="rgba(16,13,11,0.72)"
            strokeWidth="1.2"
          />
          {/* Subtle organic oxidation/rust washes near fasteners & lower edge */}
          <ellipse cx="76" cy="196" rx="22" ry="12" fill="url(#rustPatinaWash007)" />
          <ellipse cx="390" cy="68" rx="24" ry="14" fill="url(#rustPatinaWash007)" />
          <ellipse cx="144" cy="96" rx="18" ry="10" fill="url(#rustPatinaWash007)" />

          {/* Upper & lower iron guide rail channels extending to x = 402 so cover slides cleanly along visible tracks */}
          <rect
            x="133"
            y="98"
            width="270"
            height="8"
            rx="2"
            fill="#121010"
            stroke="#3C342D"
            strokeWidth="0.9"
          />
          <rect
            x="133"
            y="166"
            width="270"
            height="8"
            rx="2"
            fill="#121010"
            stroke="#3C342D"
            strokeWidth="0.9"
          />
          {/* Burnished metallic wear scratches inside rails where the iron cover has rubbed over decades */}
          <line
            x1="138"
            y1="102"
            x2="396"
            y2="102"
            stroke="rgba(182,172,158,0.24)"
            strokeWidth="1.1"
            strokeDasharray="24 9 14 7"
          />
          <line
            x1="138"
            y1="170"
            x2="396"
            y2="170"
            stroke="rgba(182,172,158,0.22)"
            strokeWidth="1.1"
            strokeDasharray="19 11 28 6"
          />

          {/* Recessed rotary keyhole collar & worn iron escutcheon around O = (112, 130) */}
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="34"
            fill="#13100E"
            stroke="url(#ironRimHighlight007)"
            strokeWidth="1.4"
          />
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="30.5"
            fill="url(#forgedIronPlateTex007)"
            stroke="rgba(14,12,10,0.85)"
            strokeWidth="1.3"
          />
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="30.5"
            fill="rgba(10,9,10,0.34)"
          />
          {/* Subtle circular scratch marks left by years of turning keys */}
          <path
            d="M89 116 A28 28 0 0 1 114 102 M86 138 A26 26 0 0 1 97 109"
            fill="none"
            stroke="rgba(202,188,166,0.2)"
            strokeWidth="0.85"
            strokeLinecap="round"
          />

          {/* 4 Hand-forged hammered iron corner rivets */}
          {[
            { x: 70, y: 65 },
            { x: 398, y: 65 },
            { x: 70, y: 196 },
            { x: 398, y: 196 },
          ].map((rivet, idx) => (
            <g key={idx}>
              <circle cx={rivet.x + 1.2} cy={rivet.y + 1.8} r="6.2" fill="rgba(0,0,0,0.68)" />
              <circle
                cx={rivet.x}
                cy={rivet.y}
                r="5.6"
                fill="url(#rivetCap007)"
                stroke="#14110E"
                strokeWidth="1.1"
              />
              <path
                d={`M${rivet.x - 2.6} ${rivet.y - 1.2} L${rivet.x + 2.6} ${rivet.y + 1.2}`}
                stroke="rgba(10,8,7,0.68)"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>

        {/* =================================================================== */}
        {/* 2. UPPER WITNESS APERTURE & MOVING BRASS STRIP (abertura-testemunha)*/}
        {/* =================================================================== */}
        <g
          data-testid="lock007-witness-window"
          data-correspondence-c={lockState.correspondenceC.toFixed(3)}
          data-aligned={lockState.correspondenceAligned ? 'true' : 'false'}
        >
          {/* Riveted dark forged iron bezel surrounding the witness slot */}
          <rect
            x="139"
            y="75"
            width="34"
            height="22"
            rx="3.5"
            fill="#141110"
            stroke="url(#ironRimHighlight007)"
            strokeWidth="1.1"
          />
          <circle cx="141.5" cy="86" r="1.7" fill="url(#rivetCap007)" />
          <circle cx="170.5" cy="86" r="1.7" fill="url(#rivetCap007)" />
          {/* Deep dark slot recess */}
          <rect x="144" y="80" width="24" height="12" rx="2" fill="#070606" />
          {/* Moving aged-brass witness plate inside the fixed 24px window */}
          <g clipPath="url(#witnessClip007)">
            <g transform={`translate(${lockState.witnessPlateTranslateX.toFixed(2)}, 0)`}>
              {/* Surrounding blackened iron bar on either side of the brass witness strip */}
              <rect x="92" y="80" width="128" height="12" fill="#141213" />
              {/* Moving 18px aged-brass witness band */}
              <rect
                x="147"
                y="80.5"
                width="18"
                height="11"
                rx="1"
                fill="url(#agedBrassHardwareTex007)"
                opacity={witnessWarmth}
              />
              {/* Subtle warm candle specular highlight when witness aligns cleanly */}
              <rect
                x="147"
                y="80.5"
                width="18"
                height="11"
                rx="1"
                fill={
                  lockState.correspondenceAligned
                    ? 'rgba(232,196,128,0.28)'
                    : 'rgba(18,14,10,0.34)'
                }
              />
              {/* Fine engraved center witness hair-mark on the brass strip */}
              <line
                x1="156"
                y1="81"
                x2="156"
                y2="91"
                stroke="#2C1D0D"
                strokeWidth="1.2"
                opacity="0.72"
              />
            </g>
          </g>
          {/* Inner lip shadow along top edge of witness slot */}
          <rect
            x="144"
            y="80"
            width="24"
            height="12"
            rx="2"
            fill="none"
            stroke="rgba(0,0,0,0.78)"
            strokeWidth="1.3"
          />
        </g>

        {/* =================================================================== */}
        {/* 3. INTERNAL MECHANISM CAVITY — PROGRESSIVELY UNVEILED BY COVER      */}
        {/*    (Item 10: strictly masked by physical cavity & moving cover)     */}
        {/* =================================================================== */}
        <g clipPath="url(#cavityClip007)" data-testid="lock007-internal-cavity">
          {/* Recessed hammered dark-iron cavity backplate */}
          <rect x="135" y="106" width="133" height="60" fill="url(#forgedIronPlateTex007)" />
          <rect x="135" y="106" width="133" height="60" fill="rgba(7,7,10,0.68)" />
          {/* Internal machined guide tracks where the iron bolt travels */}
          <rect x="135" y="114" width="133" height="3.5" fill="rgba(0,0,0,0.64)" />
          <rect x="135" y="154.5" width="133" height="3.5" fill="rgba(0,0,0,0.64)" />
          <line
            x1="142"
            y1="130"
            x2="262"
            y2="130"
            stroke="rgba(162,152,138,0.14)"
            strokeWidth="1"
            strokeDasharray="10 6"
          />

          {/* Rotary antique brass disk (`disco-rotativo`, coupled 1:1 with seated key) */}
          <g
            data-testid="lock007-disk"
            transform={`rotate(${effectiveDisplayAngle.toFixed(3)} ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y})`}
          >
            <circle
              cx={LOCK007_KEYHOLE_POS.x}
              cy={LOCK007_KEYHOLE_POS.y}
              r="32"
              fill="url(#agedBrassDiskTex007)"
              stroke="#2C2012"
              strokeWidth="1.5"
            />
            <circle
              cx={LOCK007_KEYHOLE_POS.x}
              cy={LOCK007_KEYHOLE_POS.y}
              r="31"
              fill="rgba(22,16,9,0.22)"
            />
            {/* Turned lathe groove rings on the antique brass disk */}
            <circle
              cx={LOCK007_KEYHOLE_POS.x}
              cy={LOCK007_KEYHOLE_POS.y}
              r="26"
              fill="none"
              stroke="rgba(232,198,136,0.28)"
              strokeWidth="0.9"
            />
            <circle
              cx={LOCK007_KEYHOLE_POS.x}
              cy={LOCK007_KEYHOLE_POS.y}
              r="18"
              fill="none"
              stroke="rgba(34,22,10,0.52)"
              strokeWidth="1"
            />
          </g>

          {/* Immovable riveted bronze/iron stop (`batente`, right contact face at exact batenteContactX) */}
          <g data-testid="lock007-batente">
            {/* Grounded shadow behind the heavy block */}
            <rect
              x={batenteLeftX + 1.5}
              y="112"
              width={batenteWidth + 1}
              height="40"
              rx="2.5"
              fill="rgba(0,0,0,0.72)"
            />
            {/* Solid bronze-iron stop block */}
            <rect
              x={batenteLeftX}
              y="110"
              width={batenteWidth}
              height="40"
              rx="2"
              fill="url(#agedBrassHardwareTex007)"
              stroke="#1A120A"
              strokeWidth="1.4"
            />
            <rect
              x={batenteLeftX}
              y="110"
              width={batenteWidth}
              height="40"
              rx="2"
              fill="url(#batenteGlaze007)"
            />
            {/* Burnished contact edge where the bolt nose repeatedly strikes at 65° */}
            <line
              x1={lockState.batenteContactX - 0.6}
              y1="112"
              x2={lockState.batenteContactX - 0.6}
              y2="148"
              stroke={lockState.boltPressedAgainstStop ? '#E8CFA0' : 'rgba(214,184,132,0.45)'}
              strokeWidth={lockState.boltPressedAgainstStop ? '1.8' : '1.1'}
            />
            {/* Two heavy structural rivets anchoring the batente permanently to the frame */}
            <circle cx={batenteLeftX + batenteWidth / 2} cy="119" r="3.1" fill="url(#rivetCap007)" stroke="#120E0B" strokeWidth="0.8" />
            <circle cx={batenteLeftX + batenteWidth / 2} cy="141" r="3.1" fill="url(#rivetCap007)" stroke="#120E0B" strokeWidth="0.8" />
          </g>

          {/* Forged iron bolt (`ferrolho`, driven strictly by exact rigid crank-slider geometry) */}
          <g
            data-testid="lock007-bolt"
            transform={`translate(${crankSlider.boltTranslateX.toFixed(3)}, 0)`}
          >
            {/* Bolt drop shadow on cavity floor */}
            <rect x="193" y="117" width="66" height="30" rx="2.5" fill="rgba(0,0,0,0.68)" />
            {/* Forged hammered iron bolt body (nose at local x = 192 -> world x = boltNoseX) */}
            <rect
              x="192"
              y="115"
              width="66"
              height="30"
              rx="2"
              fill="url(#forgedIronKeyTex007)"
              stroke="#151210"
              strokeWidth="1.4"
            />
            <rect
              x="192"
              y="115"
              width="66"
              height="30"
              rx="2"
              fill="url(#boltFaceBevel007)"
            />
            {/* Polished horizontal steel wear lines along the bolt guide face */}
            <line
              x1="194"
              y1="117.5"
              x2="256"
              y2="117.5"
              stroke="rgba(218,210,196,0.34)"
              strokeWidth="1.1"
            />
            <line
              x1="194"
              y1="142.5"
              x2="256"
              y2="142.5"
              stroke="rgba(192,182,166,0.22)"
              strokeWidth="1"
            />
            {/* Chamfered bolt impact nose */}
            <line
              x1="193.2"
              y1="117"
              x2="193.2"
              y2="143"
              stroke={lockState.boltPressedAgainstStop ? '#DFC89F' : 'rgba(182,174,162,0.38)'}
              strokeWidth="1.4"
            />
            {/* Lug boss housing the slider pivot pin at local (206, 130) */}
            <circle cx="206" cy="130" r="7.5" fill="#1D1916" stroke="#5A4F44" strokeWidth="1.1" />
          </g>

          {/* Rigid forged linkage rod (`articulacao`, constant length ℓ = 70 between P and Q) */}
          <g data-testid="lock007-rod">
            {/* Rod shadow */}
            <line
              x1={crankSlider.pinX.toFixed(2)}
              y1={(crankSlider.pinY + 2.5).toFixed(2)}
              x2={crankSlider.lugX.toFixed(2)}
              y2={(crankSlider.lugY + 2.5).toFixed(2)}
              stroke="rgba(0,0,0,0.74)"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            {/* Forged steel rod body */}
            <line
              x1={crankSlider.pinX.toFixed(2)}
              y1={crankSlider.pinY.toFixed(2)}
              x2={crankSlider.lugX.toFixed(2)}
              y2={crankSlider.lugY.toFixed(2)}
              stroke="url(#forgedRodBevel007)"
              strokeWidth="7.2"
              strokeLinecap="round"
            />
            {/* Machined metallic spine highlight along rod */}
            <line
              x1={crankSlider.pinX.toFixed(2)}
              y1={(crankSlider.pinY - 1.3).toFixed(2)}
              x2={crankSlider.lugX.toFixed(2)}
              y2={(crankSlider.lugY - 1.3).toFixed(2)}
              stroke="rgba(222,208,186,0.34)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Brass crank pin P on rotary disk */}
            <circle
              cx={crankSlider.pinX.toFixed(2)}
              cy={crankSlider.pinY.toFixed(2)}
              r="4.5"
              fill="url(#brassPinCap007)"
              stroke="#1B130A"
              strokeWidth="1.1"
            />
            {/* Brass slider pin Q on forged bolt lug */}
            <circle
              cx={crankSlider.lugX.toFixed(2)}
              cy={crankSlider.lugY.toFixed(2)}
              r="4.5"
              fill="url(#brassPinCap007)"
              stroke="#1B130A"
              strokeWidth="1.1"
            />
          </g>

          {/* Subtle recessed cavity wall ambient occlusion shadow */}
          <rect
            x="135"
            y="106"
            width="133"
            height="60"
            fill="url(#cavityDepthShadow007)"
            pointerEvents="none"
          />

          {/* Physical cast shadow thrown onto the cavity interior by the sliding cover's left edge (Item 10) */}
          <rect
            x={Math.max(135, coverLeftEdgeX - 18)}
            y="106"
            width="18"
            height="60"
            fill="url(#coverEdgeCastShadow007)"
            pointerEvents="none"
          />
        </g>

        {/* Crisp beveled dark recessed cavity frame edge with top inner shadow & burnished lower sill (Item 4) */}
        <g pointerEvents="none">
          <rect
            x="135"
            y="106"
            width="133"
            height="7"
            fill="rgba(0,0,0,0.68)"
          />
          <rect
            x="135"
            y="106"
            width="7"
            height="60"
            fill="rgba(0,0,0,0.52)"
          />
          <line
            x1="136"
            y1="165.4"
            x2="267"
            y2="165.4"
            stroke="rgba(196,178,150,0.28)"
            strokeWidth="1"
          />
          <rect
            x="135"
            y="106"
            width="133"
            height="60"
            rx="3"
            fill="none"
            stroke="rgba(182,168,148,0.26)"
            strokeWidth="1.2"
          />
        </g>

        {/* =================================================================== */}
        {/* 4. SLIDING WROUGHT-IRON INSPECTION COVER & CAST BRASS HANDLE        */}
        {/* =================================================================== */}
        <g
          data-testid="lock007-cover-group"
          data-cover-slide={lockState.coverSlidePx.toFixed(2)}
          role="slider"
          tabIndex={0}
          aria-label="Cobertura deslizante do mecanismo"
          aria-valuemin={0}
          aria-valuemax={LOCK007_COVER_MAX_SLIDE}
          aria-valuenow={Math.round(lockState.coverSlidePx)}
          onPointerDown={handleCoverPointerDown}
          onPointerMove={handleCoverPointerMove}
          onPointerUp={handleCoverPointerUp}
          onPointerCancel={handleCoverPointerCancel}
          onLostPointerCapture={handleCoverPointerCancel}
          onKeyDown={handleCoverKeyDown}
          transform={`translate(${visualCoverSlide.toFixed(2)}, 0)`}
          className="cursor-grab active:cursor-grabbing focus:outline-none"
          filter="url(#coverShadow007)"
        >
          {/* Physical forged thickness chamfer beneath & along left leading edge of sliding cover (Item 4) */}
          <rect
            x="133"
            y="105"
            width="137"
            height="68"
            rx="4"
            fill="#0A0908"
            opacity="0.88"
          />
          {/* Forged iron sliding plate covering x = 135..268 at slide = 0 */}
          <rect
            x="134"
            y="102"
            width="135"
            height="68"
            rx="3.5"
            fill="url(#forgedIronCoverTex007)"
            stroke="#13100E"
            strokeWidth="1.6"
          />
          <rect
            x="134"
            y="102"
            width="135"
            height="68"
            rx="3.5"
            fill="url(#coverGlaze007)"
            stroke="url(#ironRimHighlight007)"
            strokeWidth="1.15"
          />
          {/* Worn metallic top-left catch-light along forged cover chamfer */}
          <line
            x1="136"
            y1="103.2"
            x2="266"
            y2="103.2"
            stroke="rgba(220,206,184,0.3)"
            strokeWidth="1"
          />
          {/* Forged recessed decorative panel grooves on cover face */}
          <rect
            x="141"
            y="109"
            width="121"
            height="54"
            rx="2"
            fill="none"
            stroke="rgba(12,10,9,0.68)"
            strokeWidth="1.2"
          />
          <line
            x1="142"
            y1="110.2"
            x2="261"
            y2="110.2"
            stroke="rgba(196,186,170,0.22)"
            strokeWidth="0.9"
          />
          {/* Subtle aged patina & worn thumb sheen near handle */}
          <ellipse cx="220" cy="136" rx="22" ry="18" fill="rgba(182,152,110,0.08)" />
          <ellipse cx="152" cy="154" rx="16" ry="8" fill="url(#rustPatinaWash007)" />

          {/* Corner rivets securing the sliding cover's rear guide shoes */}
          {[
            { x: 146, y: 114 },
            { x: 256, y: 114 },
            { x: 146, y: 158 },
            { x: 256, y: 158 },
          ].map((r, i) => (
            <circle
              key={i}
              cx={r.x}
              cy={r.y}
              r="2.6"
              fill="url(#rivetCap007)"
              stroke="#120F0D"
              strokeWidth="0.7"
            />
          ))}

          {/* Cast tarnished-brass vertical pull grip (`puxador`) centered at (220, 136) */}
          <g data-testid="lock007-cover-handle">
            {/* Deep shadow cast by the raised brass grip */}
            <rect x="215.5" y="116" width="13" height="44" rx="5.5" fill="rgba(0,0,0,0.78)" />
            {/* Base mounting escutcheon */}
            <rect
              x="212"
              y="112"
              width="16"
              height="48"
              rx="5"
              fill="#191410"
              stroke="rgba(194,162,112,0.34)"
              strokeWidth="0.9"
            />
            {/* Cast aged-brass handle bar */}
            <rect
              x="214.5"
              y="115"
              width="11"
              height="42"
              rx="4.8"
              fill="url(#agedBrassHardwareTex007)"
              stroke="#24190D"
              strokeWidth="1.2"
            />
            {/* Warm vertical highlight ridge along brass handle */}
            <line
              x1="217.6"
              y1="119"
              x2="217.6"
              y2="153"
              stroke="rgba(242,216,164,0.52)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Top & bottom handle mounting screws */}
            <circle cx="220" cy="118.5" r="1.8" fill="#2A1E11" />
            <circle cx="220" cy="153.5" r="1.8" fill="#2A1E11" />
          </g>
        </g>

        {/* =================================================================== */}
        {/* 5. KEYHOLE SLOT AT O = (112, 130)                                   */}
        {/* =================================================================== */}
        <g data-testid="lock007-keyhole">
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="9.2"
            fill="#070606"
            stroke="rgba(164,146,122,0.34)"
            strokeWidth="1.2"
          />
          <path
            d={`M ${LOCK007_KEYHOLE_POS.x - 3.6} ${LOCK007_KEYHOLE_POS.y + 4} L ${LOCK007_KEYHOLE_POS.x + 3.6} ${LOCK007_KEYHOLE_POS.y + 4} L ${LOCK007_KEYHOLE_POS.x + 5.2} ${LOCK007_KEYHOLE_POS.y + 18} L ${LOCK007_KEYHOLE_POS.x - 5.2} ${LOCK007_KEYHOLE_POS.y + 18} Z`}
            fill="#050506"
            stroke="rgba(138,120,98,0.24)"
            strokeWidth="0.9"
          />
          {/* Subtle invitation halo only when approaching with the real key tip */}
          {!lockState.keyEngaged && (freeTipCheck?.withinEngageRadius || hintHighlight) && (
            <circle
              cx={LOCK007_KEYHOLE_POS.x}
              cy={LOCK007_KEYHOLE_POS.y}
              r="18"
              fill="none"
              stroke="#D8B579"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity={freeTipCheck?.withinEngageRadius ? 0.72 : 0.36}
            />
          )}
        </g>

        {/* =================================================================== */}
        {/* 6. RUSTY FORGED KEY — CONTINUOUS PHYSICAL ORIENTATION (Item 6)      */}
        {/*    Bow at left, bit pointing right into (112, 130) before & after!  */}
        {/* =================================================================== */}
        <g
          data-testid="lock007-key-group"
          data-key-engaged={lockState.keyEngaged ? 'true' : 'false'}
          data-key-bow-x={currentBowPos.x.toFixed(1)}
          data-key-bow-y={currentBowPos.y.toFixed(1)}
          role="slider"
          tabIndex={0}
          aria-label={
            lockState.keyEngaged
              ? 'Chave enferrujada encaixada na fechadura — arraste em arco para girar ou clique duas vezes para retirar'
              : 'Chave enferrujada — arraste a ponta até o encaixe da fechadura'
          }
          aria-valuemin={0}
          aria-valuemax={LOCK007_KEY_MAX_DEG}
          aria-valuenow={Math.round(lockState.keyAngleDeg)}
          onPointerDown={handleKeyPointerDown}
          onPointerMove={handleKeyPointerMove}
          onPointerUp={handleKeyPointerUp}
          onPointerCancel={handleKeyPointerCancel}
          onLostPointerCapture={handleKeyPointerCancel}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (!paused && lockState.keyEngaged) {
              attemptWithdrawKey();
            }
          }}
          onKeyDown={handleKeyKeyDown}
          transform={
            lockState.keyEngaged
              ? `translate(${LOCK007_KEYHOLE_POS.x}, ${LOCK007_KEYHOLE_POS.y}) rotate(${effectiveDisplayAngle.toFixed(3)}) translate(${-KEY_SHAFT_LEN}, 0)`
              : `translate(${freeKeyBow.x.toFixed(1)}, ${freeKeyBow.y.toFixed(1)})`
          }
          className="cursor-grab active:cursor-grabbing focus:outline-none"
        >
          {/* Generous invisible pointer hit region covering bow & shaft cleanly */}
          <rect x="-24" y="-22" width={KEY_SHAFT_LEN + 34} height="44" rx="14" fill="transparent" />
          <RustyKeyGeometry007
            seated={lockState.keyEngaged}
            highlightGlow={Boolean(!lockState.keyEngaged && hintHighlight)}
          />
        </g>
      </svg>
    </div>
  );
};
