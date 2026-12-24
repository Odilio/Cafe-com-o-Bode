import React, { useEffect, useRef, useState } from 'react';
import {
  computeKeyTipPos007,
  evaluateContainmentLock007,
  evaluateKeyTipEngagement007,
  LOCK007_BATENTE_CONTACT_X,
  LOCK007_COVER_MAX_SLIDE,
  LOCK007_KEY_MAX_DEG,
  LOCK007_KEY_REST_BOW_POS,
  LOCK007_KEYHOLE_POS,
  LOCK007_SVG_HEIGHT,
  LOCK007_SVG_WIDTH,
  Point2D,
  stepCoverSlide007,
  stepKeyRotation007,
} from '../../game/lockMechanism007';
import { ContainmentLock007Action } from '../../game/morningsPortal1';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';
import { Encounter007State } from '../../game/types';

interface CellarContainmentLock007Props {
  enc007: Encounter007State;
  paused?: boolean;
  stageScale: number;
  hintHighlight: boolean;
  onUpdateLock: (action: ContainmentLock007Action) => void;
  onInterruptAssistedHint?: () => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

/**
 * Mounted squarely on the heavy wooden cellar door planks of `porta_porao.webp`
 * between the upper and lower black wrought-iron strap hinges in 1920×1080 logical stage space.
 * Proportional scale `0.90` preserves exact `500 × 300` prototype geometry while keeping
 * even the fully opened sliding cover cleanly anchored on the wooden door leaf.
 */
const LOCK_STAGE_SCALE = 0.79;
const LOCK_STAGE_LEFT = 550;
const LOCK_STAGE_TOP = 428;
const LOCK_STAGE_WIDTH = Math.round(LOCK007_SVG_WIDTH * LOCK_STAGE_SCALE);
const LOCK_STAGE_HEIGHT = Math.round(LOCK007_SVG_HEIGHT * LOCK_STAGE_SCALE);

type ActiveLockDrag =
  | {
      kind: 'key_free';
      pointerId: number;
      startSvg: Point2D;
      originBow: Point2D;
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

export const CellarContainmentLock007: React.FC<CellarContainmentLock007Props> = ({
  enc007,
  paused = false,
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
        ? Number((enc007.lockLeverIntent * LOCK007_COVER_MAX_SLIDE).toFixed(2))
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
  const liveLockRef = useRef(lockState);
  liveLockRef.current = lockState;

  // Reset free key rest position whenever key is disengaged
  useEffect(() => {
    if (!lockState.keyEngaged && activeDragKind !== 'key_free') {
      setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
    }
  }, [lockState.keyEngaged, activeDragKind]);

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
  // At θ = 0°, bow sits at (41, 130) (`radius = 71` to the left of keyhole, matching prototype HTML!)
  const engagedKeyRad = ((180 + lockState.keyAngleDeg) * Math.PI) / 180;
  const engagedBowX = Number((LOCK007_KEYHOLE_POS.x + Math.cos(engagedKeyRad) * 71).toFixed(1));
  const engagedBowY = Number((LOCK007_KEYHOLE_POS.y + Math.sin(engagedKeyRad) * 71).toFixed(1));
  const currentBowPos: Point2D = lockState.keyEngaged
    ? { x: engagedBowX, y: engagedBowY }
    : freeKeyBow;

  const freeTipCheck = !lockState.keyEngaged
    ? evaluateKeyTipEngagement007(freeKeyBow, activeDragKind === 'key_free' ? -8 : 0)
    : null;

  // Cover handle (`puxador`) physical grip center in unified 500×300 space
  const handleCenterX = Number((220 + lockState.coverSlidePx + resistanceNudge.coverDx).toFixed(1));
  const handleCenterY = 136;

  // Report live first-person pinch hand anchor tracking the EXACT physical piece (stops cleanly at limits!)
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (activeDragKind === 'key_free' || activeDragKind === 'key_turn') {
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + currentBowPos.x * LOCK_STAGE_SCALE,
        y: LOCK_STAGE_TOP + currentBowPos.y * LOCK_STAGE_SCALE,
        cupWidthPx: 158,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: lockState.keyEngaged
          ? Number((-12 + lockState.keyAngleDeg * 0.55).toFixed(1))
          : freeTipCheck?.withinEngageRadius
            ? -18
            : -10,
        strainDx: 0,
        strainDy: resistanceNudge.keyDeg * 0.9,
      });
      return;
    }
    if (activeDragKind === 'cover') {
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + handleCenterX * LOCK_STAGE_SCALE,
        y: LOCK_STAGE_TOP + handleCenterY * LOCK_STAGE_SCALE,
        cupWidthPx: 156,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: -6,
        strainDx: resistanceNudge.coverDx,
        strainDy: 0,
      });
      return;
    }
    onHandTargetChange(null);
  }, [
    activeDragKind,
    currentBowPos.x,
    currentBowPos.y,
    handleCenterX,
    handleCenterY,
    lockState.keyEngaged,
    lockState.keyAngleDeg,
    freeTipCheck?.withinEngageRadius,
    resistanceNudge.coverDx,
    resistanceNudge.keyDeg,
    onHandTargetChange,
  ]);

  useEffect(() => {
    return () => {
      onHandTargetChange?.(null);
    };
  }, [onHandTargetChange]);

  const handleKeyPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    e.preventDefault();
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
        originBow: { ...freeKeyBow },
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
    if (paused || !drag || e.pointerId !== drag.pointerId || e.buttons === 0) return;
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);

    if (drag.kind === 'key_free') {
      const dx = pt.x - drag.startSvg.x;
      const dy = pt.y - drag.startSvg.y;
      const nextBow: Point2D = {
        x: Math.max(84, Math.min(468, drag.originBow.x + dx)),
        y: Math.max(54, Math.min(266, drag.originBow.y + dy)),
      };
      setFreeKeyBow(nextBow);
      const check = evaluateKeyTipEngagement007(nextBow, -8);
      if (check.withinEngageRadius) {
        // Real key tip reached the keyhole: seat cleanly on the axis and transition into rotational turning
        onUpdateLock({ type: 'engage_key' });
        dragRef.current = {
          kind: 'key_turn',
          pointerId: drag.pointerId,
          startSvg: pt,
          startPointerAngleDeg: angleDegFromCenter(pt),
          startKeyAngleDeg: 0,
          moved: true,
        };
        setActiveDragKind('key_turn');
      }
      return;
    }

    if (drag.kind === 'key_turn') {
      const dist = Math.hypot(pt.x - drag.startSvg.x, pt.y - drag.startSvg.y);
      if (dist > 3) drag.moved = true;

      const deltaAngle = normalizeAngleDelta(angleDegFromCenter(pt), drag.startPointerAngleDeg);
      const proposedDeg = drag.startKeyAngleDeg + deltaAngle;

      const step = stepKeyRotation007(
        {
          keyEngaged: true,
          keyAngleDeg: liveLockRef.current.keyAngleDeg,
          coverSlidePx: liveLockRef.current.coverSlidePx,
        },
        proposedDeg
      );

      if (step.blockedBy === 'cover_interference_on_key') {
        const pushSign = proposedDeg > step.nextKeyAngleDeg ? 1 : -1;
        setResistanceNudge({ coverDx: 0, keyDeg: pushSign * 1.4 });
      } else if (step.blockedBy === 'batente_stop' && proposedDeg > LOCK007_KEY_MAX_DEG) {
        setResistanceNudge({ coverDx: 0, keyDeg: 1.3 });
      } else {
        setResistanceNudge({ coverDx: 0, keyDeg: 0 });
      }

      if (
        Math.abs(step.nextKeyAngleDeg - liveLockRef.current.keyAngleDeg) >= 0.4 ||
        step.blockedBy !== 'none'
      ) {
        onUpdateLock({ type: 'turn_key', angleDeg: proposedDeg });
      }
    }
  };

  const handleKeyPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    if (drag.kind === 'key_free') {
      const check = evaluateKeyTipEngagement007(freeKeyBow, -8);
      if (check.withinEngageRadius) {
        onUpdateLock({ type: 'engage_key' });
      } else {
        setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
      }
    }
    // Keep seated key held in the keyhole when released so single-pointer play can operate the cover handle
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
  };

  const handleCoverPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    e.preventDefault();
    onInterruptAssistedHint?.();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    dragRef.current = {
      kind: 'cover',
      pointerId: e.pointerId,
      startSvgX: pt.x,
      startSlidePx: lockState.coverSlidePx,
      moved: false,
    };
    setActiveDragKind('cover');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleCoverPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (paused || !drag || drag.kind !== 'cover' || e.pointerId !== drag.pointerId || e.buttons === 0) {
      return;
    }
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const dx = pt.x - drag.startSvgX;
    if (Math.abs(dx) > 2.5) drag.moved = true;

    const proposedSlide = drag.startSlidePx + dx;
    const step = stepCoverSlide007(
      {
        keyEngaged: liveLockRef.current.keyEngaged,
        keyAngleDeg: liveLockRef.current.keyAngleDeg,
        coverSlidePx: liveLockRef.current.coverSlidePx,
      },
      proposedSlide
    );

    if (step.blockedBy === 'gate_opening') {
      setResistanceNudge({ coverDx: 1.6, keyDeg: 0 });
    } else if (step.blockedBy === 'gate_closing') {
      setResistanceNudge({ coverDx: -1.6, keyDeg: 0 });
    } else {
      setResistanceNudge({ coverDx: 0, keyDeg: 0 });
    }

    if (
      Math.abs(step.nextCoverSlidePx - liveLockRef.current.coverSlidePx) >= 0.4 ||
      step.blockedBy !== 'none'
    ) {
      onUpdateLock({ type: 'slide_cover', slidePx: proposedSlide });
    }
  };

  const handleCoverPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.kind !== 'cover' || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    // Single-click physical nudge: feels initial play or opens smoothly if already aligned
    if (!drag.moved) {
      const nextTarget =
        lockState.coverSlidePx < 20
          ? lockState.correspondenceAligned
            ? LOCK007_COVER_MAX_SLIDE
            : 24
          : 0;
      onUpdateLock({ type: 'slide_cover', slidePx: nextTarget });
    }
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ coverDx: 0, keyDeg: 0 });
  };

  const freeKeyTip = computeKeyTipPos007(freeKeyBow, activeDragKind === 'key_free' ? -8 : 0);
  const { pinX, pinY, lugX, lugY, boltTranslateX, rodLength } = lockState.geometry;

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (paused || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onUpdateLock({ type: lockState.keyEngaged ? 'withdraw_key' : 'engage_key' });
    } else if (e.key === 'ArrowUp' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      if (!lockState.keyEngaged) {
        onUpdateLock({ type: 'engage_key' });
      } else {
        onUpdateLock({
          type: 'turn_key',
          angleDeg: Math.min(LOCK007_KEY_MAX_DEG, lockState.keyAngleDeg + 5.5),
        });
      }
    } else if (e.key === 'ArrowDown' || e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      if (lockState.keyEngaged) {
        onUpdateLock({
          type: 'turn_key',
          angleDeg: Math.max(0, lockState.keyAngleDeg - 5.5),
        });
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onUpdateLock({
        type: 'slide_cover',
        slidePx: Math.min(LOCK007_COVER_MAX_SLIDE, lockState.coverSlidePx + 18),
      });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onUpdateLock({
        type: 'slide_cover',
        slidePx: Math.max(0, lockState.coverSlidePx - 18),
      });
    }
  };

  return (
    <div
      role="application"
      tabIndex={0}
      aria-label="Mecanismo antigo de contenção e observação na porta do porão. Enter encaixa ou retira a chave; setas cima e baixo giram a chave; setas esquerda e direita deslizam a cobertura."
      onKeyDown={handleContainerKeyDown}
      data-testid="cellar-door-lock-007"
      data-key-engaged={lockState.keyEngaged ? 'true' : 'false'}
      data-key-angle={lockState.keyAngleDeg.toFixed(2)}
      data-witness-correspondence={lockState.correspondenceC.toFixed(3)}
      data-correspondence-aligned={lockState.correspondenceAligned ? 'true' : 'false'}
      data-cover-slide={lockState.coverSlidePx.toFixed(2)}
      data-interior-exposed={lockState.interiorExposed ? 'true' : 'false'}
      data-rod-length={rodLength.toFixed(3)}
      data-batente-gap={lockState.gapPx.toFixed(3)}
      data-bolt-pressed={lockState.boltPressedAgainstStop ? 'true' : 'false'}
      data-stop-revealed={lockState.stopRevealed ? 'true' : 'false'}
      data-key-contact={
        lockState.keyEngaged || freeTipCheck?.withinEngageRadius ? 'true' : 'false'
      }
      style={{
        left: `${LOCK_STAGE_LEFT}px`,
        top: `${LOCK_STAGE_TOP}px`,
        width: `${LOCK_STAGE_WIDTH}px`,
        height: `${LOCK_STAGE_HEIGHT}px`,
      }}
      className="pointer-events-auto absolute z-[24] touch-none select-none focus-visible:outline-1 focus-visible:outline-[#D8B579]/70 rounded-sm"
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${LOCK007_SVG_WIDTH} ${LOCK007_SVG_HEIGHT}`}
        aria-label="Instrumento antigo de contenção e observação na porta do porão"
        className="w-full h-full overflow-visible drop-shadow-[0_16px_26px_rgba(0,0,0,0.88)]"
      >
        <defs>
          {/* Subtle aged forged-iron surface patina (harmonized with dark Nigredo cellar door) */}
          <filter id="ironPatina007" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="7" result="noise" />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.08  0 0 0 0 0.06  0 0 0 0 0.05  0 0 0 0.16 0"
              in="noise"
              result="grain"
            />
            <feComposite in="grain" in2="SourceGraphic" operator="atop" />
          </filter>
          <filter id="pieceShadow007" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.4" floodColor="#070605" floodOpacity="0.72" />
          </filter>

          {/* Forged hammered wrought-iron plate gradient */}
          <linearGradient id="ironPlateGrad007" x1="0%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#3c3731" />
            <stop offset="28%" stopColor="#272420" />
            <stop offset="72%" stopColor="#191714" />
            <stop offset="100%" stopColor="#2c2823" />
          </linearGradient>

          {/* Sliding cover hammered iron */}
          <linearGradient id="ironCoverGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#464039" />
            <stop offset="46%" stopColor="#2a2622" />
            <stop offset="100%" stopColor="#181513" />
          </linearGradient>

          {/* Aged oxidized antique brass (witness plate, disk, batente, grip) */}
          <linearGradient id="agedBrassGrad007" x1="0%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#b9975e" />
            <stop offset="42%" stopColor="#7f633b" />
            <stop offset="100%" stopColor="#3e301d" />
          </linearGradient>

          {/* Gleaming brass reveal band inside witness aperture */}
          <linearGradient id="witnessBrassStrip007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a7864e" />
            <stop offset="45%" stopColor="#d8ba80" />
            <stop offset="100%" stopColor="#7c6035" />
          </linearGradient>

          {/* Heavy forged steel bolt */}
          <linearGradient id="forgedBoltGrad007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6b655c" />
            <stop offset="48%" stopColor="#413c36" />
            <stop offset="100%" stopColor="#23201c" />
          </linearGradient>

          {/* Rusty antique iron key */}
          <linearGradient id="rustyKeyGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#b0754d" />
            <stop offset="50%" stopColor="#73452a" />
            <stop offset="100%" stopColor="#3c2215" />
          </linearGradient>

          {/* Strict witness & internal cavity clips matching prototype geometry */}
          <clipPath id="witnessClip007">
            <rect x="300" y="62" width="72" height="26" rx="2" />
          </clipPath>
          <clipPath id="cavityClip007">
            <rect x="137" y="102" width="129" height="70" rx="3" />
          </clipPath>
        </defs>

        {/* Subtle warm hint halo ONLY when player explicitly requests progressive assistance */}
        {hintHighlight && (
          <rect
            x="35"
            y="26"
            width="430"
            height="248"
            rx="16"
            fill="none"
            stroke="#D8B579"
            strokeWidth="2.4"
            strokeOpacity="0.62"
            strokeDasharray="8 6"
          />
        )}

        {/* ================================================================ */}
        {/* 1. PLACA ENVELHECIDA DE FERRO (mounted directly onto door wood)  */}
        {/* ================================================================ */}
        <g data-part="placa-fixa">
          {/* Deep cast contact shadow on the dark timber planks */}
          <rect x="38" y="31" width="424" height="243" rx="14" fill="rgba(5,4,3,0.78)" />
          {/* Primary forged wrought-iron escutcheon */}
          <rect
            x="43"
            y="34"
            width="413"
            height="232"
            rx="11"
            fill="url(#ironPlateGrad007)"
            stroke="#736350"
            strokeOpacity="0.68"
            strokeWidth="1.8"
            filter="url(#ironPatina007)"
          />
          {/* Subtle inner beveled frame & oxidation wear lines */}
          <rect
            x="53"
            y="44"
            width="393"
            height="212"
            rx="7"
            fill="none"
            stroke="#13110f"
            strokeWidth="1.4"
          />
          <path
            d="M64 46 H436"
            stroke="rgba(216,192,152,0.14)"
            strokeWidth="1"
          />
          {/* Four corner hand-forged rivets */}
          {[
            [62, 53],
            [437, 53],
            [62, 247],
            [437, 247],
          ].map(([rx, ry]) => (
            <g key={`${rx}-${ry}`}>
              <circle cx={rx} cy={ry} r="6.2" fill="#171411" />
              <circle cx={rx} cy={ry} r="5.1" fill="#5d4e3d" stroke="#181411" strokeWidth="1" />
              <circle cx={rx - 1.3} cy={ry - 1.3} r="1.4" fill="rgba(230,204,160,0.34)" />
            </g>
          ))}
        </g>

        {/* ================================================================ */}
        {/* 2. ABERTURA DE OBSERVAÇÃO & PLACA MÓVEL (Circuit 2 Witness)      */}
        {/* ================================================================ */}
        <g data-part="abertura-observacao" data-testid="lock-007-witness-aperture">
          {/* Forged iron recessed bezel around the upper witness opening */}
          <rect
            x="290"
            y="53"
            width="92"
            height="45"
            rx="4"
            fill="#191815"
            stroke="#7d6b54"
            strokeWidth="1.3"
          />
          {/* Deep dark recessed aperture slot */}
          <rect x="300" y="62" width="72" height="26" rx="2" fill="#0d0d0b" />
          <g clipPath="url(#witnessClip007)">
            {/* Illuminated warm aged-brass core visible strictly through the overlapping moving slot */}
            <rect x="300" y="62" width="72" height="26" fill="url(#witnessBrassStrip007)" />
            {/* Moving iron/tarnished-brass shutter plate with central 18-unit opening (`309..363` scaled ×3) */}
            <g
              data-part="placa-movel-observacao"
              transform={`translate(${lockState.witnessPlateTranslateX} 0)`}
            >
              <path
                d="M202 60 H309 V90 H202 Z M363 60 H470 V90 H363 Z"
                fill="#1d1a16"
                stroke="#6b583e"
                strokeWidth="1.1"
              />
              {/* Subtle beveled metallic edges flanking the moving slot */}
              <line x1="309" y1="62" x2="309" y2="88" stroke="#b99860" strokeOpacity="0.65" strokeWidth="1.2" />
              <line x1="363" y1="62" x2="363" y2="88" stroke="#b99860" strokeOpacity="0.65" strokeWidth="1.2" />
            </g>
            {/* Subtle interior shadow vignette & fine center hairline */}
            <rect
              x="300"
              y="62"
              width="72"
              height="26"
              fill="none"
              stroke="rgba(0,0,0,0.68)"
              strokeWidth="3.5"
            />
            <path d="M336 63 V87" stroke="rgba(42,33,20,0.45)" strokeWidth="1" />
          </g>
          {/* Small hand-filed alignment witness notches above & below aperture (no text/numbers!) */}
          <path d="M336 48 v5 M336 98 v5" stroke="#a7916f" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* ================================================================ */}
        {/* 3. GUIAS DA COBERTURA & CAVIDADE INTERNA                         */}
        {/* ================================================================ */}
        <g data-part="guias-e-cavidade">
          {/* Forged iron horizontal guide rails carrying the sliding inspection cover */}
          <path d="M134 96 H398 M134 178 H398" stroke="#131210" strokeWidth="6" strokeLinecap="round" />
          <path d="M134 94 H398 M134 180 H398" stroke="#6f6250" strokeOpacity="0.6" strokeWidth="1.1" />
          {/* Deep recessed internal mechanism chamber */}
          <rect
            x="135"
            y="100"
            width="133"
            height="74"
            rx="4"
            fill="#0e0e0c"
            stroke="#786852"
            strokeWidth="1.3"
          />
        </g>

        {/* ================================================================ */}
        {/* 4. DISCO DE LATÃO (Circuit 1 Rotary Disk centered at 112, 130)   */}
        {/* ================================================================ */}
        <g data-part="disco-housing">
          <circle cx={LOCK007_KEYHOLE_POS.x} cy={LOCK007_KEYHOLE_POS.y} r="35" fill="#171613" stroke="#6e5d47" strokeWidth="1.4" />
          <circle cx={LOCK007_KEYHOLE_POS.x} cy={LOCK007_KEYHOLE_POS.y} r="29.5" fill="url(#agedBrassGrad007)" stroke="#9f8254" strokeWidth="1.2" />
        </g>
        <g
          data-part="disco"
          data-testid="lock-007-disk"
          transform={`rotate(${lockState.diskAngleDeg} ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y})`}
        >
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="22.5"
            fill="none"
            stroke="#42331f"
            strokeWidth="1.2"
            strokeDasharray="4 5"
          />
          {/* Crank arm cast into the rotary bronze disk */}
          <path
            d={`M ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y} H ${LOCK007_KEYHOLE_POS.x + 24}`}
            stroke="#a58755"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle
            cx={LOCK007_KEYHOLE_POS.x + 24}
            cy={LOCK007_KEYHOLE_POS.y}
            r="4.2"
            fill="#d4b57d"
            stroke="#3a2c1a"
            strokeWidth="1"
          />
          {/* Traditional dark iron keyhole ward centered on O = (112, 130) */}
          <circle cx={LOCK007_KEYHOLE_POS.x} cy={LOCK007_KEYHOLE_POS.y - 3} r="5.2" fill="#0d0b09" />
          <path
            d={`M ${LOCK007_KEYHOLE_POS.x - 3} ${LOCK007_KEYHOLE_POS.y - 1} L ${LOCK007_KEYHOLE_POS.x + 3} ${LOCK007_KEYHOLE_POS.y - 1} L ${LOCK007_KEYHOLE_POS.x + 4.4} ${LOCK007_KEYHOLE_POS.y + 11.5} L ${LOCK007_KEYHOLE_POS.x - 4.4} ${LOCK007_KEYHOLE_POS.y + 11.5} Z`}
            fill="#0d0b09"
          />
        </g>

        {/* ================================================================ */}
        {/* 5. CAVIDADE INTERNA: BATENTE, FERROLHO & ARTICULAÇÃO RÍGIDA      */}
        {/* ================================================================ */}
        <g clipPath="url(#cavityClip007)">
          {/* Oil-darkened interior horizontal bolt channels */}
          <path d="M139 119 H266 M139 151 H266" stroke="#2c2b26" strokeWidth="3.5" />
          <path d="M139 120 H266 M139 152 H266" stroke="#4f4a40" strokeOpacity="0.45" strokeWidth="1" />

          {/* IMMOVABLE FIXED IRON/BRONZE STOP (`Batente`) — right face strictly at LOCK007_BATENTE_CONTACT_X */}
          <g data-part="batente" data-testid="lock-007-batente">
            <rect
              x={LOCK007_BATENTE_CONTACT_X - 17}
              y="114"
              width="17"
              height="43"
              rx="2"
              fill="url(#agedBrassGrad007)"
              stroke="#9a7d50"
              strokeWidth="1.2"
            />
            {/* Two solid iron rivets anchoring the batente permanently to the plate */}
            <circle cx={LOCK007_BATENTE_CONTACT_X - 8.5} cy="123" r="2.2" fill="#211910" stroke="#a08354" strokeWidth="0.6" />
            <circle cx={LOCK007_BATENTE_CONTACT_X - 8.5} cy="148" r="2.2" fill="#211910" stroke="#a08354" strokeWidth="0.6" />
            {/* Contact seam highlight intensifying strictly when physical surface gapPx <= 0.05 */}
            <path
              d={`M ${LOCK007_BATENTE_CONTACT_X} 115 V 156`}
              stroke="#e6c486"
              strokeOpacity={lockState.boltPressedAgainstStop ? 0.85 : 0.16}
              strokeWidth={lockState.boltPressedAgainstStop ? 2.2 : 1.1}
            />
          </g>

          {/* HEAVY FORGED BOLT (`Ferrolho`) — position derived strictly from crank-slider `Qx` */}
          <g
            data-part="ferrolho"
            data-testid="lock-007-bolt"
            transform={`translate(${boltTranslateX} 0)`}
          >
            <rect
              x="192"
              y="122"
              width="64"
              height="26"
              rx="3"
              fill="url(#forgedBoltGrad007)"
              stroke="#938c7e"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <line x1="196" y1="125.5" x2="251" y2="125.5" stroke="rgba(232,216,184,0.2)" strokeWidth="1" />
            <circle cx="206" cy="130" r="4.3" fill="#181714" stroke="#857c6c" strokeWidth="0.9" />
          </g>

          {/* RIGID CONNECTING ROD (`Articulação`) — strictly constant length ℓ = 70 between (Px,Py) and (Qx,130) */}
          <g data-part="articulacao" data-testid="lock-007-linkage">
            <line
              x1={pinX}
              y1={pinY}
              x2={lugX}
              y2={lugY}
              stroke="#0c0b09"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <line
              x1={pinX}
              y1={pinY}
              x2={lugX}
              y2={lugY}
              stroke="#a88f68"
              strokeWidth="5.8"
              strokeLinecap="round"
            />
            <line
              x1={pinX}
              y1={pinY - 1}
              x2={lugX}
              y2={lugY - 1}
              stroke="rgba(238,215,172,0.34)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Pivot pin on bolt cursor (Qx, Qy) */}
            <circle cx={lugX} cy={lugY} r="4.2" fill="#d4b886" stroke="#362b1c" strokeWidth="1.1" />
          </g>
        </g>

        {/* ================================================================ */}
        {/* 6. COBERTURA DESLIZANTE & PUXADOR (Circuit 2 Sliding Cover)      */}
        {/* ================================================================ */}
        <g
          data-part="cobertura-deslizante"
          data-testid="lock-007-cover"
          role="slider"
          tabIndex={0}
          aria-label="Puxador da cobertura de inspeção da fechadura; arraste para a direita ou use setas esquerda e direita"
          aria-valuemin={0}
          aria-valuemax={LOCK007_COVER_MAX_SLIDE}
          aria-valuenow={Math.round(lockState.coverSlidePx)}
          onPointerDown={handleCoverPointerDown}
          onPointerMove={handleCoverPointerMove}
          onPointerUp={handleCoverPointerUp}
          onPointerCancel={handleCoverPointerUp}
          onKeyDown={(e) => {
            if (paused) return;
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              onInterruptAssistedHint?.();
              onUpdateLock({
                type: 'slide_cover',
                slidePx: Math.min(LOCK007_COVER_MAX_SLIDE, lockState.coverSlidePx + 18),
              });
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              onInterruptAssistedHint?.();
              onUpdateLock({
                type: 'slide_cover',
                slidePx: Math.max(0, lockState.coverSlidePx - 18),
              });
            }
          }}
          transform={`translate(${Number((lockState.coverSlidePx + resistanceNudge.coverDx).toFixed(2))} 0)`}
          className={`${activeDragKind === 'cover' ? 'cursor-grabbing' : 'cursor-grab'} outline-none focus:outline-none focus-visible:outline-none`}
        >
          <title>Arrastar o puxador da cobertura de inspeção pelas guias</title>
          {/* Generous invisible hit area across the cover and grip handle */}
          <rect x="135" y="94" width="134" height="86" fill="transparent" />
          {/* Forged iron sliding shutter */}
          <rect
            x="135"
            y="99"
            width="133"
            height="76"
            rx="4"
            fill="url(#ironCoverGrad007)"
            stroke="#8a7a64"
            strokeOpacity="0.72"
            strokeWidth="1.5"
            filter="url(#pieceShadow007)"
          />
          <rect
            x="143"
            y="108"
            width="117"
            height="58"
            rx="3"
            fill="none"
            stroke="#161411"
            strokeWidth="1.2"
          />
          <path d="M150 112 H250" stroke="rgba(218,196,158,0.22)" strokeWidth="1" />
          {/* Recessed forged brass grip handle (`Puxador`) */}
          <rect
            data-testid="lock-007-handle"
            x="195"
            y="125"
            width="50"
            height="22"
            rx="7"
            fill="#181613"
            stroke="#7f6d55"
            strokeWidth="1.2"
          />
          <rect
            x="203"
            y="130"
            width="34"
            height="11"
            rx="4"
            fill="url(#agedBrassGrad007)"
            stroke="#caa973"
            strokeOpacity="0.6"
            strokeWidth="1"
          />
        </g>

        {/* Subtle warm metallic contact cue when the REAL key tip enters keyhole engagement reach */}
        {!lockState.keyEngaged && freeTipCheck?.withinEngageRadius && (
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="19"
            fill="rgba(216,181,121,0.14)"
            stroke="rgba(216,181,121,0.62)"
            strokeWidth="1.3"
          />
        )}

        {/* ================================================================ */}
        {/* 7. CHAVE ENFERRUJADA (real tip approach -> fixed axis rotation)  */}
        {/* ================================================================ */}
        {enc007.keyPresented && (
          <g
            data-part="chave"
            data-testid="threshold-rusty-key-007"
            data-key-tip-x={freeKeyTip.x}
            data-key-tip-y={freeKeyTip.y}
            role="button"
            tabIndex={0}
            aria-label={
              lockState.keyEngaged
                ? 'Chave enferrujada encaixada na fechadura; arraste em arco ou use setas esquerda e direita para girar, Backspace para retirar'
                : 'Chave enferrujada; arraste a ponta metálica até o orifício do disco ou pressione Enter para encaixar'
            }
            onPointerDown={handleKeyPointerDown}
            onPointerMove={handleKeyPointerMove}
            onPointerUp={handleKeyPointerUp}
            onPointerCancel={handleKeyPointerUp}
            onKeyDown={(e) => {
              if (paused) return;
              if (!lockState.keyEngaged && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({ type: 'engage_key' });
              } else if (lockState.keyEngaged && (e.key === 'ArrowRight' || e.key === 'ArrowUp')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({
                  type: 'turn_key',
                  angleDeg: Math.min(LOCK007_KEY_MAX_DEG, lockState.keyAngleDeg + 6.5),
                });
              } else if (lockState.keyEngaged && (e.key === 'ArrowLeft' || e.key === 'ArrowDown')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({
                  type: 'turn_key',
                  angleDeg: Math.max(0, lockState.keyAngleDeg - 6.5),
                });
              } else if (lockState.keyEngaged && (e.key === 'Backspace' || e.key === 'Escape')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({ type: 'withdraw_key' });
              }
            }}
            transform={
              lockState.keyEngaged
                ? `rotate(${Number((lockState.keyAngleDeg + resistanceNudge.keyDeg).toFixed(2))} ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y})`
                : `translate(${freeKeyBow.x} ${freeKeyBow.y}) rotate(${activeDragKind === 'key_free' ? -8 : 0})`
            }
            className={`${
              activeDragKind === 'key_free' || activeDragKind === 'key_turn'
                ? 'cursor-grabbing'
                : 'cursor-grab'
            } outline-none focus:outline-none focus-visible:outline-none`}
          >
            <title>
              {lockState.keyEngaged
                ? 'Girar a chave em torno do eixo da fechadura'
                : 'Arrastar a ponta da chave enferrujada até o orifício'}
            </title>

            {lockState.keyEngaged ? (
              /* Seated in keyhole O = (112, 130): bow extends to the left (41, 130) matching prototype rotation */
              <g filter="url(#pieceShadow007)">
                <path
                  d={`M ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y} H 47`}
                  stroke="#1f140d"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y} H 47`}
                  stroke="url(#rustyKeyGrad007)"
                  strokeWidth="7.6"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="41"
                  cy={LOCK007_KEYHOLE_POS.y}
                  rx="17"
                  ry="13"
                  fill="#1e1712"
                  stroke="#362013"
                  strokeWidth="8.5"
                />
                <ellipse
                  cx="41"
                  cy={LOCK007_KEYHOLE_POS.y}
                  rx="17"
                  ry="13"
                  fill="none"
                  stroke="url(#rustyKeyGrad007)"
                  strokeWidth="5.4"
                />
                <circle
                  cx={LOCK007_KEYHOLE_POS.x}
                  cy={LOCK007_KEYHOLE_POS.y}
                  r="7"
                  fill="#875434"
                  stroke="#cca076"
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                />
                {/* Generous grip hit target over bow and shaft */}
                <ellipse cx="41" cy={LOCK007_KEYHOLE_POS.y} rx="28" ry="26" fill="transparent" />
                <rect x="44" y={LOCK007_KEYHOLE_POS.y - 16} width="74" height="32" fill="transparent" />
              </g>
            ) : (
              /* Unengaged rusty key: bow centered at (0,0), shaft & forged bit/teeth extending to (-72, +4) */
              <g filter="url(#pieceShadow007)">
                <rect x="-82" y="-24" width="108" height="48" rx="16" fill="transparent" />
                <rect
                  x="-72"
                  y="-3.4"
                  width="60"
                  height="6.8"
                  rx="2.4"
                  fill="url(#rustyKeyGrad007)"
                  stroke="#26150c"
                  strokeWidth="0.9"
                />
                {/* Forged key bit teeth at tip (-72..-54) */}
                <rect x="-70" y="3.2" width="6" height="12" rx="1" fill="#6b3f28" stroke="#26150c" strokeWidth="0.8" />
                <rect x="-60" y="3.2" width="5.5" height="9.5" rx="1" fill="#6b3f28" stroke="#26150c" strokeWidth="0.8" />
                <rect x="-52" y="3.2" width="4" height="6.5" rx="0.8" fill="#6b3f28" stroke="#26150c" strokeWidth="0.7" />
                {/* Forged antique bow */}
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="#26150c" strokeWidth="7.4" />
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="url(#rustyKeyGrad007)" strokeWidth="4.8" />
                <circle
                  cx="0"
                  cy="0"
                  r="14.5"
                  fill="none"
                  stroke="#cc9268"
                  strokeOpacity="0.38"
                  strokeWidth="1"
                  strokeDasharray="5 4"
                />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* Quiet secondary action to withdraw the seated key cleanly (never explains solution) */}
      {lockState.keyEngaged && (
        <button
          type="button"
          data-testid="lock-007-withdraw-key"
          onClick={() => {
            onInterruptAssistedHint?.();
            onUpdateLock({ type: 'withdraw_key' });
          }}
          className="absolute left-[72px] top-[248px] px-2.5 py-1 text-[11px] text-[#D8C6AB] bg-[#15171D]/88 hover:bg-[#232630] border border-[#B17D43]/34 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.68)] cursor-pointer transition-colors"
        >
          Retirar chave
        </button>
      )}
    </div>
  );
};
