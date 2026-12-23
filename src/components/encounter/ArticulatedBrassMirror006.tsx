import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';
import {
  clampMirror006Axes,
  evaluateArticulatedMirror006,
  MIRROR006_PITCH_MAX,
  MIRROR006_PITCH_MIN,
  MIRROR006_YAW_MAX,
  MIRROR006_YAW_MIN,
  resolveMirror006AxesFromState,
} from '../../game/progressiveHintsHelpers';
import { Encounter006State } from '../../game/types';

interface ArticulatedBrassMirror006Props {
  enc006: Encounter006State;
  visualSoftened: boolean;
  mirrorObserved: boolean;
  hintHighlight: boolean;
  paused?: boolean;
  stageScale: number;
  onAdjustMirrorAxes006: (deltaYawDeg: number, deltaPitchDeg: number) => void;
  onInterruptAssistedHint?: () => void;
  onFocusDetailTarget?: (target: 'mirror') => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

type ActiveMirrorGrabPart = 'base' | 'top_rim' | 'bottom_rim' | null;

/** Stage coordinates (1920×1080 logical stage) matching existing detail camera focus `(1228, 600)` */
const MIRROR_STAGE_LEFT = 1138;
const MIRROR_STAGE_TOP = 502;
const MIRROR_STAGE_SIZE = 180;

export const ArticulatedBrassMirror006: React.FC<ArticulatedBrassMirror006Props> = ({
  enc006,
  visualSoftened,
  mirrorObserved,
  hintHighlight,
  paused = false,
  stageScale,
  onAdjustMirrorAxes006,
  onInterruptAssistedHint,
  onFocusDetailTarget,
  onHandTargetChange,
}) => {
  const axes = resolveMirror006AxesFromState(enc006);
  const evaluation = evaluateArticulatedMirror006({
    yawDeg: axes.yawDeg,
    pitchDeg: axes.pitchDeg,
    expression: enc006.mirrorExpression,
    visualSoftened,
  });

  const [activeGrab, setActiveGrab] = useState<ActiveMirrorGrabPart>(null);
  const [limitResistance, setLimitResistance] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const dragRef = useRef<{
    part: Exclude<ActiveMirrorGrabPart, null>;
    pointerId: number;
    lastClientX: number;
    lastClientY: number;
    accumYaw: number;
    accumPitch: number;
    moved: boolean;
    liveYaw: number;
    livePitch: number;
  } | null>(null);

  // Keep live ref synced whenever external state (e.g. assisted hint) changes
  useEffect(() => {
    if (dragRef.current) {
      dragRef.current.liveYaw = axes.yawDeg;
      dragRef.current.livePitch = axes.pitchDeg;
    }
  }, [axes.yawDeg, axes.pitchDeg]);

  // Report physical first-person hand anchor tracking the exact manipulated region (base vs top/bottom rim)
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (!activeGrab) {
      onHandTargetChange(null);
      return;
    }
    const yawOffsetPx = (axes.yawDeg / MIRROR006_YAW_MAX) * 14;
    const pitchRimOffsetPx = (axes.pitchDeg / MIRROR006_PITCH_MAX) * 6;
    if (activeGrab === 'base') {
      onHandTargetChange({
        x: MIRROR_STAGE_LEFT + 92 + yawOffsetPx,
        y: MIRROR_STAGE_TOP + 150,
        objectKind: 'mirror_cloth',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: Number((axes.yawDeg * 0.25).toFixed(1)),
        strainDx: limitResistance.dx,
        strainDy: 0,
      });
      return;
    }
    const isTop = activeGrab === 'top_rim';
    onHandTargetChange({
      x: MIRROR_STAGE_LEFT + 90 + yawOffsetPx * 0.65,
      y: MIRROR_STAGE_TOP + (isTop ? 30 + pitchRimOffsetPx : 118 - pitchRimOffsetPx),
      objectKind: 'mirror_cloth',
      contactRegion: 'object_pinch',
      activeDrag: true,
      objectRotateDeg: isTop ? -14 : 12,
      strainDx: 0,
      strainDy: limitResistance.dy,
    });
  }, [
    activeGrab,
    axes.yawDeg,
    axes.pitchDeg,
    limitResistance.dx,
    limitResistance.dy,
    onHandTargetChange,
  ]);

  useEffect(() => {
    return () => {
      onHandTargetChange?.(null);
    };
  }, [onHandTargetChange]);

  const startPartDrag = (
    part: Exclude<ActiveMirrorGrabPart, null>,
    e: React.PointerEvent<Element>
  ) => {
    if (paused) return;
    e.stopPropagation();
    onInterruptAssistedHint?.();
    onFocusDetailTarget?.('mirror');
    dragRef.current = {
      part,
      pointerId: e.pointerId,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      accumYaw: 0,
      accumPitch: 0,
      moved: false,
      liveYaw: axes.yawDeg,
      livePitch: axes.pitchDeg,
    };
    setActiveGrab(part);
    setLimitResistance({ dx: 0, dy: 0 });
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const movePartDrag = (e: React.PointerEvent<Element>) => {
    const drag = dragRef.current;
    if (paused || !drag || e.pointerId !== drag.pointerId || e.buttons === 0) return;
    e.stopPropagation();
    const scale = Math.max(0.25, stageScale);
    const dx = (e.clientX - drag.lastClientX) / scale;
    const dy = (e.clientY - drag.lastClientY) / scale;
    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;

    if (Math.hypot(dx, dy) > 1.2) {
      drag.moved = true;
    }

    if (drag.part === 'base') {
      // Grabbing the brass base swivels horizontally around the vertical stem
      const deltaYaw = dx * 0.58;
      const proposed = drag.liveYaw + deltaYaw;
      const clamped = clampMirror006Axes(proposed, drag.livePitch);
      if (clamped.hitYawLimit) {
        const pushSign = clamped.hitYawLimit === 'max' ? 1 : -1;
        setLimitResistance({ dx: pushSign * 2.2, dy: 0 });
      } else {
        setLimitResistance({ dx: 0, dy: 0 });
      }
      const appliedDelta = Number((clamped.yawDeg - drag.liveYaw).toFixed(1));
      if (Math.abs(appliedDelta) >= 0.4) {
        drag.liveYaw = clamped.yawDeg;
        onAdjustMirrorAxes006(appliedDelta, 0);
      }
      return;
    }

    // Grabbing top or bottom oval rim tilts the mirror around the side pivots.
    // Dragging the top rim toward the viewer (downward) tilts the reflective face downward (pitch decreases),
    // while pulling the bottom rim upward also tilts the mirror downward (natural lever torque around the side pivots).
    const torqueSign = drag.part === 'top_rim' ? -1 : 1;
    const deltaPitch = dy * torqueSign * 0.46;
    const proposedPitch = drag.livePitch + deltaPitch;
    const clamped = clampMirror006Axes(drag.liveYaw, proposedPitch);
    if (clamped.hitPitchLimit) {
      const pushSign = dy >= 0 ? 1 : -1;
      setLimitResistance({ dx: 0, dy: pushSign * 2.1 });
    } else {
      setLimitResistance({ dx: 0, dy: 0 });
    }
    const appliedPitch = Number((clamped.pitchDeg - drag.livePitch).toFixed(1));
    if (Math.abs(appliedPitch) >= 0.4) {
      drag.livePitch = clamped.pitchDeg;
      onAdjustMirrorAxes006(0, appliedPitch);
    }
  };

  const endPartDrag = (e: React.PointerEvent<Element>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    setActiveGrab(null);
    setLimitResistance({ dx: 0, dy: 0 });
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleKeyboardAdjust = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (paused) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onFocusDetailTarget?.('mirror');
      onAdjustMirrorAxes006(-6, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onFocusDetailTarget?.('mirror');
      onAdjustMirrorAxes006(6, 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onFocusDetailTarget?.('mirror');
      onAdjustMirrorAxes006(0, 5);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onInterruptAssistedHint?.();
      onFocusDetailTarget?.('mirror');
      onAdjustMirrorAxes006(0, -5);
    }
  };

  // Pure mechanical kinematics in 180×180 SVG space
  const yawNorm = axes.yawDeg / MIRROR006_YAW_MAX; // -1..+1
  const pitchNorm = axes.pitchDeg / MIRROR006_PITCH_MAX; // -1..+1

  const archHalfSpan = Number((43 * evaluation.frameScaleX).toFixed(2));
  const frameOuterRx = Number((35.5 * evaluation.frameScaleX).toFixed(2));
  const frameOuterRy = Number((46.5 * evaluation.frameScaleY).toFixed(2));
  const glassRx = Number((30 * evaluation.frameScaleX).toFixed(2));
  const glassRy = Number((41.5 * evaluation.frameScaleY).toFixed(2));

  // Center of the two side pivots on the arch cradle (frame rotates around this fixed horizontal axis y=74)
  const pivotY = 74;
  const leftPivotX = Number((90 - archHalfSpan).toFixed(2));
  const rightPivotX = Number((90 + archHalfSpan).toFixed(2));
  const leftRimX = Number((90 - frameOuterRx).toFixed(2));
  const rightRimX = Number((90 + frameOuterRx).toFixed(2));

  // Subtle brass bevel rim thickness shift conveying physical 3D tilt (never intersects the base below y=126)
  const bezelDepthDx = Number((yawNorm * 3.8).toFixed(2));
  const bezelDepthDy = Number((-pitchNorm * 4.4).toFixed(2));

  // Calibrated portrait position inside the oval clip (center 90, 74)
  // Portrait square 88×88 centered at (90, 74) when reflectPan = (0, 0) frames BOTH forehead (upper) & jaw (lower) cleanly.
  const portraitSize = 88;
  const portraitX = Number((90 - portraitSize / 2 + evaluation.reflectPanX).toFixed(2));
  const portraitY = Number((pivotY - portraitSize / 2 + evaluation.reflectPanY).toFixed(2));

  // Tarnish smudge fixed on the antique silvered glass plane itself (foreshortens with frame, never slides with face)
  const fixedSmudgeX = Number((90 + (evaluation.smudgeFixedX - 90) * evaluation.frameScaleX).toFixed(2));
  const fixedSmudgeY = Number((pivotY + (evaluation.smudgeFixedY - pivotY) * evaluation.frameScaleY).toFixed(2));
  const fixedSmudgeRx = Number((17 * evaluation.frameScaleX).toFixed(2));
  const fixedSmudgeRy = Number((7.2 * evaluation.frameScaleY).toFixed(2));

  // Base pedestal highlight shifts subtly with yaw so swiveling the base has crisp tactile feedback
  const baseHighlightX = Number((90 + yawNorm * 14).toFixed(2));

  // Subtle ambient patina opacity on the antique glass
  const smudgeOpacity = visualSoftened ? 0.16 : 0.27;

  return (
    <div
      role="application"
      tabIndex={0}
      aria-label="Espelho de latão articulado sobre a mesa. Arraste a base para girar lateralmente ou a borda superior e inferior da moldura para inclinar. Setas do teclado também ajustam."
      data-testid="smudged-mirror-006"
      data-art-slot="espelhoManchado006"
      data-expression={enc006.mirrorExpression}
      data-mirror-perspective={evaluation.perspective}
      data-mirror-yaw={axes.yawDeg.toFixed(1)}
      data-mirror-pitch={axes.pitchDeg.toFixed(1)}
      data-both-observable={evaluation.bothRegionsObservable ? 'true' : 'false'}
      data-jaw-tension={evaluation.jawTensionOpacity.toFixed(2)}
      data-perspective-mirror={mirrorObserved ? 'true' : 'false'}
      onKeyDown={handleKeyboardAdjust}
      style={{
        left: `${MIRROR_STAGE_LEFT}px`,
        top: `${MIRROR_STAGE_TOP}px`,
        width: `${MIRROR_STAGE_SIZE}px`,
        height: `${MIRROR_STAGE_SIZE}px`,
      }}
      className={`group absolute touch-none select-none focus-visible:outline-2 focus-visible:outline-[#D8B579] rounded-sm z-[22] ${
        hintHighlight ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]' : ''
      }`}
    >
      {/* Grounded oak tabletop contact shadow beneath the weighted brass base */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 bottom-[8px] w-[116px] h-[22px] -translate-x-1/2 rounded-full bg-black/78 blur-[7px]"
      />

      <svg
        viewBox="0 0 180 180"
        className="relative w-full h-full overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.82)]"
        style={{
          transform: `translate(${limitResistance.dx}px, ${limitResistance.dy}px)`,
          transition: activeGrab ? 'transform 90ms ease-out' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <defs>
          {/* Antique aged brass gradients — subtle tarnished patina, never glossy chrome */}
          <linearGradient id="brassBaseGrad006" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#46331b" />
            <stop offset="28%" stopColor="#94713e" />
            <stop offset="52%" stopColor="#c59f5f" />
            <stop offset="76%" stopColor="#7b5c31" />
            <stop offset="100%" stopColor="#352513" />
          </linearGradient>
          <linearGradient id="brassArchGrad006" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#b89254" />
            <stop offset="48%" stopColor="#7a5a2d" />
            <stop offset="100%" stopColor="#3f2d16" />
          </linearGradient>
          <linearGradient id="brassRimGrad006" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#cfb072" />
            <stop offset="34%" stopColor="#8f6c39" />
            <stop offset="72%" stopColor="#5e4421" />
            <stop offset="100%" stopColor="#9d7944" />
          </linearGradient>
          <radialGradient id="glassSilverSheen006" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="rgba(244,234,212,0.18)" />
            <stop offset="58%" stopColor="rgba(180,172,158,0.03)" />
            <stop offset="100%" stopColor="rgba(14,11,8,0.52)" />
          </radialGradient>
          <radialGradient id="fixedTarnishSmudge006" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={`rgba(188,191,182,${(smudgeOpacity * 1.05).toFixed(2)})`} />
            <stop offset="58%" stopColor={`rgba(154,151,140,${(smudgeOpacity * 0.62).toFixed(2)})`} />
            <stop offset="100%" stopColor="rgba(120,116,105,0)" />
          </radialGradient>

          {/* Oval inner glass aperture clip strictly matching rendered frame */}
          <clipPath id="mirrorOvalGlassClip006">
            <ellipse cx="90" cy={pivotY} rx={glassRx} ry={glassRy} />
          </clipPath>

          {/* Localized lower-face mask keeping forehead, brows, eyes & hair continuously serene while jaw clenches */}
          <linearGradient id="mirrorJawMaskGrad006" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="black" />
            <stop offset="52%" stopColor="black" />
            <stop offset="68%" stopColor="white" />
            <stop offset="100%" stopColor="white" />
          </linearGradient>
          <mask id="mirrorJawMask006">
            <rect
              x={portraitX}
              y={portraitY}
              width={portraitSize}
              height={portraitSize}
              fill="url(#mirrorJawMaskGrad006)"
            />
          </mask>
        </defs>

        {/* ============================================================ */}
        {/* 1. BASE DE LATÃO (weighted stepped brass pedestal + stem)    */}
        {/* ============================================================ */}
        <g data-part="base">
          {/* Lower pedestal foot */}
          <ellipse cx="90" cy="158" rx="41" ry="11" fill="#2c1f10" />
          <ellipse
            cx="90"
            cy="155"
            rx="39"
            ry="10"
            fill="url(#brassBaseGrad006)"
            stroke="#c9a566"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          {/* Stepped middle brass collar */}
          <ellipse cx="90" cy="149" rx="28" ry="7.2" fill="#4f391d" />
          <ellipse
            cx="90"
            cy="147.2"
            rx="26.5"
            ry="6.6"
            fill="url(#brassBaseGrad006)"
            stroke="#d8b97c"
            strokeOpacity="0.32"
            strokeWidth="0.8"
          />
          {/* Specular patina mark that visibly rotates across the base as the user swivels yaw */}
          <ellipse
            cx={baseHighlightX}
            cy="152.5"
            rx="8.5"
            ry="2.2"
            fill="rgba(245,222,172,0.34)"
          />
          {/* Short turned vertical swivel stem connecting pedestal to the arch cradle */}
          <path
            d="M84.5 145 L86 129.5 L94 129.5 L95.5 145 Z"
            fill="url(#brassBaseGrad006)"
            stroke="#2a1d0f"
            strokeWidth="0.7"
          />
          <ellipse cx="90" cy="134" rx="6.6" ry="2.4" fill="#9a7540" stroke="#362512" strokeWidth="0.6" />
        </g>

        {/* ============================================================ */}
        {/* 2. SUPORTE EM ARCO (cast brass cradle rising to side pivots) */}
        {/* ============================================================ */}
        <g data-part="arch">
          {/* Outer cast brass U-arch sweeping under the frame (y=129) up to the two side pivot bosses (y=74) */}
          <path
            d={`M ${leftPivotX} ${pivotY} C ${leftPivotX - 1.5} 118, ${90 - archHalfSpan * 0.54} 131, 90 131 C ${
              90 + archHalfSpan * 0.54
            } 131, ${rightPivotX + 1.5} 118, ${rightPivotX} ${pivotY}`}
            fill="none"
            stroke="#271b0e"
            strokeWidth="7.4"
            strokeLinecap="round"
          />
          <path
            d={`M ${leftPivotX} ${pivotY} C ${leftPivotX - 1.5} 118, ${90 - archHalfSpan * 0.54} 131, 90 131 C ${
              90 + archHalfSpan * 0.54
            } 131, ${rightPivotX + 1.5} 118, ${rightPivotX} ${pivotY}`}
            fill="none"
            stroke="url(#brassArchGrad006)"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          {/* Subtle inner ridge highlight on arch */}
          <path
            d={`M ${leftPivotX + 0.8} ${pivotY + 2} C ${leftPivotX - 0.5} 115, ${
              90 - archHalfSpan * 0.52
            } 129, 90 129 C ${90 + archHalfSpan * 0.52} 129, ${rightPivotX + 0.5} 115, ${
              rightPivotX - 0.8
            } ${pivotY + 2}`}
            fill="none"
            stroke="rgba(235,204,145,0.3)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>

        {/* ============================================================ */}
        {/* 3. DOIS PIVÔS LATERAIS (solid pins joining arch to frame)    */}
        {/* ============================================================ */}
        <g data-part="pivots">
          {/* Left pivot axle + knurled thumb-screw head */}
          <line
            x1={leftPivotX - 3.2}
            y1={pivotY}
            x2={leftRimX + 1.5}
            y2={pivotY}
            stroke="#362613"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <line
            x1={leftPivotX - 2.6}
            y1={pivotY}
            x2={leftRimX + 1.5}
            y2={pivotY}
            stroke="#b58d4e"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={leftPivotX - 3.2} cy={pivotY} r="3.4" fill="#8b6735" stroke="#2c1e0f" strokeWidth="0.9" />
          <circle cx={leftPivotX - 3.6} cy={pivotY - 0.8} r="1.1" fill="#e2c388" opacity="0.65" />

          {/* Right pivot axle + knurled thumb-screw head */}
          <line
            x1={rightRimX - 1.5}
            y1={pivotY}
            x2={rightPivotX + 3.2}
            y2={pivotY}
            stroke="#362613"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <line
            x1={rightRimX - 1.5}
            y1={pivotY}
            x2={rightPivotX + 2.6}
            y2={pivotY}
            stroke="#b58d4e"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={rightPivotX + 3.2} cy={pivotY} r="3.4" fill="#8b6735" stroke="#2c1e0f" strokeWidth="0.9" />
          <circle cx={rightPivotX + 2.8} cy={pivotY - 0.8} r="1.1" fill="#e2c388" opacity="0.65" />
        </g>

        {/* ============================================================ */}
        {/* 4. MOLDURA OVAL + 5. SUPERFÍCIE REFLETORA                    */}
        {/* ============================================================ */}
        <g data-part="oval-frame">
          {/* Back thickness shell conveying physical brass depth as yaw & pitch change */}
          <ellipse
            cx={90 + bezelDepthDx}
            cy={pivotY + bezelDepthDy}
            rx={frameOuterRx + 1.2}
            ry={frameOuterRy + 1.2}
            fill="#2b1e10"
            stroke="#4c351a"
            strokeWidth="1.2"
          />
          {/* Primary beveled antique brass oval frame */}
          <ellipse
            cx="90"
            cy={pivotY}
            rx={frameOuterRx}
            ry={frameOuterRy}
            fill="url(#brassRimGrad006)"
            stroke="#2a1d0e"
            strokeWidth="1.4"
          />
          {/* Fine inner molded brass lip */}
          <ellipse
            cx="90"
            cy={pivotY}
            rx={glassRx + 2.2}
            ry={glassRy + 2.2}
            fill="none"
            stroke="#e0c082"
            strokeOpacity="0.34"
            strokeWidth="0.9"
          />

          {/* 5. Reflective glass plane clipped strictly inside oval bezel */}
          <g clipPath="url(#mirrorOvalGlassClip006)">
            <rect x="44" y="20" width="92" height="108" fill="#13100d" />

            {/* Continuous single-person base reflection (serene upper face / softened whole after release) */}
            <image
              href={ASSETS.reflexo006Sereno}
              x={portraitX}
              y={portraitY}
              width={portraitSize}
              height={portraitSize}
              preserveAspectRatio="xMidYMid slice"
              opacity="0.96"
              style={{
                filter:
                  evaluation.releaseWarmth > 0
                    ? 'sepia(0.14) brightness(0.98) contrast(1.02)'
                    : 'brightness(0.97) contrast(1.06) saturate(0.86)',
              }}
            />

            {/* Same individual's clenched jaw/masseter tension revealed smoothly through lower-face mask */}
            <image
              href={ASSETS.reflexo006MandibulaTensa}
              x={portraitX}
              y={portraitY}
              width={portraitSize}
              height={portraitSize}
              preserveAspectRatio="xMidYMid slice"
              mask="url(#mirrorJawMask006)"
              opacity={evaluation.jawTensionOpacity}
              style={{
                filter: 'brightness(0.97) contrast(1.08) saturate(0.86)',
              }}
            />

            {/* FIXED antique tarnish smudge anchored to the glass surface — reflection glides behind it */}
            <g data-part="fixed-smudge">
              <ellipse
                cx={fixedSmudgeX}
                cy={fixedSmudgeY}
                rx={fixedSmudgeRx}
                ry={fixedSmudgeRy}
                fill="url(#fixedTarnishSmudge006)"
                transform={`rotate(-14 ${fixedSmudgeX} ${fixedSmudgeY})`}
              />
              <ellipse
                cx={fixedSmudgeX + 7 * evaluation.frameScaleX}
                cy={fixedSmudgeY - 12 * evaluation.frameScaleY}
                rx={9.5 * evaluation.frameScaleX}
                ry={4.2 * evaluation.frameScaleY}
                fill="url(#fixedTarnishSmudge006)"
                opacity="0.58"
                transform={`rotate(-22 ${fixedSmudgeX + 7 * evaluation.frameScaleX} ${
                  fixedSmudgeY - 12 * evaluation.frameScaleY
                })`}
              />
            </g>

            {/* Aged silvered-glass sheen & deep bezel vignette */}
            <ellipse cx="90" cy={pivotY} rx={glassRx} ry={glassRy} fill="url(#glassSilverSheen006)" />
            <ellipse
              cx="90"
              cy={pivotY}
              rx={glassRx}
              ry={glassRy}
              fill="none"
              stroke="rgba(14,10,7,0.68)"
              strokeWidth="3.4"
            />
          </g>
        </g>

        {/* ============================================================ */}
        {/* DIRECT MANIPULATION HIT ZONES (no labelled control buttons!) */}
        {/* ============================================================ */}
        {/* Top oval rim drag zone -> tilts mirror around side pivots */}
        <path
          data-testid="mirror-006-rim-top"
          d={`M ${90 - frameOuterRx - 2} ${pivotY - 8} A ${frameOuterRx + 4} ${frameOuterRy + 4} 0 0 1 ${
            90 + frameOuterRx + 2
          } ${pivotY - 8} L ${90 + glassRx * 0.72} ${pivotY - 16} A ${glassRx * 0.72} ${
            glassRy * 0.65
          } 0 0 0 ${90 - glassRx * 0.72} ${pivotY - 16} Z`}
          fill="transparent"
          className={activeGrab === 'top_rim' ? 'cursor-grabbing' : 'cursor-ns-resize'}
          onPointerDown={(e) => startPartDrag('top_rim', e)}
          onPointerMove={movePartDrag}
          onPointerUp={endPartDrag}
          onPointerCancel={endPartDrag}
        >
          <title>Segurar a borda superior da moldura para inclinar o espelho</title>
        </path>

        {/* Bottom oval rim drag zone -> tilts mirror around side pivots */}
        <path
          data-testid="mirror-006-rim-bottom"
          d={`M ${90 - frameOuterRx - 2} ${pivotY + 8} A ${frameOuterRx + 4} ${frameOuterRy + 4} 0 0 0 ${
            90 + frameOuterRx + 2
          } ${pivotY + 8} L ${90 + glassRx * 0.72} ${pivotY + 16} A ${glassRx * 0.72} ${
            glassRy * 0.65
          } 0 0 1 ${90 - glassRx * 0.72} ${pivotY + 16} Z`}
          fill="transparent"
          className={activeGrab === 'bottom_rim' ? 'cursor-grabbing' : 'cursor-ns-resize'}
          onPointerDown={(e) => startPartDrag('bottom_rim', e)}
          onPointerMove={movePartDrag}
          onPointerUp={endPartDrag}
          onPointerCancel={endPartDrag}
        >
          <title>Segurar a borda inferior da moldura para inclinar o espelho</title>
        </path>

        {/* Weighted brass base drag zone -> swivels mirror horizontally around vertical axis */}
        <rect
          data-testid="mirror-006-base-handle"
          x="42"
          y="128"
          width="96"
          height="46"
          rx="12"
          fill="transparent"
          className={activeGrab === 'base' ? 'cursor-grabbing' : 'cursor-ew-resize'}
          onPointerDown={(e) => startPartDrag('base', e)}
          onPointerMove={movePartDrag}
          onPointerUp={endPartDrag}
          onPointerCancel={endPartDrag}
        >
          <title>Segurar a base de latão para girar o espelho</title>
        </rect>
      </svg>

      {/* Quiet diegetic hover tooltip — never displays angle numbers, percentages, or solution hints */}
      <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
        {visualSoftened
          ? 'Espelho de latão: mandíbula enfim solta'
          : evaluation.bothRegionsObservable
            ? 'Testa serena, mandíbula rígida'
            : 'Espelho de latão articulado'}
      </span>
    </div>
  );
};
