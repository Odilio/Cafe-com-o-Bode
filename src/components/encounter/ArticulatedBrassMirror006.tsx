import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import {
  computeCup006CrackLayers,
  computeSolidPorcelainComposite,
} from '../../game/materialArtSpec';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';
import {
  CUP006_CRACK_GEOMETRY,
  CUP006_DEFAULT_STAGE_POS,
  evaluateCup006UnifiedMaterialState,
  MIRROR006_GLASS_CX,
  MIRROR006_GLASS_CY,
  MIRROR006_PITCH_MAX,
  MIRROR006_YAW_MAX,
  stepMirrorPointerDrag006,
} from '../../game/progressiveHintsHelpers';
import { Encounter006State } from '../../game/types';

interface ArticulatedBrassMirror006Props {
  enc006: Encounter006State;
  visualSoftened: boolean;
  mirrorObserved: boolean;
  hintHighlight: boolean;
  paused?: boolean;
  stageScale: number;
  /** Live 1920×1080 logical stage center of Cup 006's porcelain teacup for optional reflection geometry */
  cupStagePos?: { x: number; y: number };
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
  cupStagePos = CUP006_DEFAULT_STAGE_POS,
  onAdjustMirrorAxes006,
  onInterruptAssistedHint,
  onFocusDetailTarget,
  onHandTargetChange,
}) => {
  const mirrorGlassStagePos = {
    x: MIRROR_STAGE_LEFT + MIRROR006_GLASS_CX,
    y: MIRROR_STAGE_TOP + MIRROR006_GLASS_CY,
  };

  const unified = evaluateCup006UnifiedMaterialState(enc006, {
    visualSoftened,
    mirrorStagePos: mirrorGlassStagePos,
    cupStagePos,
  });
  const { axes, cupReflection, mirrorStudy: evaluation, reflectedRender: reflectedCupRender } = unified;

  const [activeGrab, setActiveGrab] = useState<ActiveMirrorGrabPart>(null);
  const [limitResistance, setLimitResistance] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    part: Exclude<ActiveMirrorGrabPart, null>;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startYawDeg: number;
    startPitchDeg: number;
    lastAppliedYawDeg: number;
    lastAppliedPitchDeg: number;
    moved: boolean;
  } | null>(null);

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

  const resolveEffectiveStageScale = (): number => {
    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 12) {
        return rect.width / MIRROR_STAGE_SIZE;
      }
    }
    return Math.max(0.2, stageScale);
  };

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
      startClientX: e.clientX,
      startClientY: e.clientY,
      startYawDeg: axes.yawDeg,
      startPitchDeg: axes.pitchDeg,
      lastAppliedYawDeg: axes.yawDeg,
      lastAppliedPitchDeg: axes.pitchDeg,
      moved: false,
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
    const effScale = resolveEffectiveStageScale();
    if (Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) > 1.2) {
      drag.moved = true;
    }

    // Grabbing top rim downward tilts reflective face downward (pitch decreases),
    // while pulling bottom rim upward also tilts downward (natural lever torque around side pivots).
    const torqueClientY =
      drag.part === 'top_rim'
        ? drag.startClientY - (e.clientY - drag.startClientY)
        : e.clientY;

    // Origin-anchored zero-loss step accumulator (Items 21 & 22): tiny sub-degree moves accumulate identically!
    const step = stepMirrorPointerDrag006({
      part: drag.part === 'base' ? 'base' : 'frame',
      startClientX: drag.startClientX,
      startClientY: drag.startClientY,
      currentClientX: e.clientX,
      currentClientY: torqueClientY,
      startYawDeg: drag.startYawDeg,
      startPitchDeg: drag.startPitchDeg,
      lastAppliedYawDeg: drag.lastAppliedYawDeg,
      lastAppliedPitchDeg: drag.lastAppliedPitchDeg,
      stagePixelScale: effScale,
    });

    if (drag.part === 'base') {
      if (step.hitLimit) {
        const pushSign = step.hitLimit === 'max' ? 1 : -1;
        setLimitResistance({ dx: pushSign * 2.2, dy: 0 });
      } else {
        setLimitResistance({ dx: 0, dy: 0 });
      }
      if (step.shouldApply) {
        drag.lastAppliedYawDeg = step.nextAppliedYawDeg;
        onAdjustMirrorAxes006(step.deltaYawDeg, 0);
      }
      return;
    }

    if (step.hitLimit) {
      const pushSign = e.clientY >= drag.startClientY ? 1 : -1;
      setLimitResistance({ dx: 0, dy: pushSign * 2.1 });
    } else {
      setLimitResistance({ dx: 0, dy: 0 });
    }
    if (step.shouldApply) {
      drag.lastAppliedPitchDeg = step.nextAppliedPitchDeg;
      onAdjustMirrorAxes006(0, step.deltaPitchDeg);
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

  // Pure mechanical kinematics in 180×180 SVG space — shared directly with evaluateArticulatedMirror006
  const yawNorm = axes.yawDeg / MIRROR006_YAW_MAX; // -1..+1
  const pitchNorm = axes.pitchDeg / MIRROR006_PITCH_MAX; // -1..+1

  const pivotY = MIRROR006_GLASS_CY;
  const archHalfSpan = Number((43 * evaluation.frameScaleX).toFixed(2));
  const frameOuterRx = Number((35.5 * evaluation.frameScaleX).toFixed(2));
  const frameOuterRy = Number((46.5 * evaluation.frameScaleY).toFixed(2));
  const glassRx = evaluation.glassRx;
  const glassRy = evaluation.glassRy;

  const leftPivotX = Number((MIRROR006_GLASS_CX - archHalfSpan).toFixed(2));
  const rightPivotX = Number((MIRROR006_GLASS_CX + archHalfSpan).toFixed(2));
  const leftRimX = Number((MIRROR006_GLASS_CX - frameOuterRx).toFixed(2));
  const rightRimX = Number((MIRROR006_GLASS_CX + frameOuterRx).toFixed(2));

  // Subtle brass bevel rim thickness shift conveying physical 3D tilt (never intersects the base below y=126)
  const bezelDepthDx = Number((yawNorm * 3.8).toFixed(2));
  const bezelDepthDy = Number((-pitchNorm * 4.4).toFixed(2));

  // Unified composite portrait coordinates computed directly by the aperture evaluator
  const { portraitSize, portraitX, portraitY } = evaluation;

  // Optional porcelain cup reflection positioning & true 2.5D apparent angular size inside the oval glass clip
  const reflectedCupSize = Number((58 * cupReflection.apparentScale).toFixed(2));
  const reflectedCupCx = cupReflection.cupGlassCx;
  const reflectedCupCy = cupReflection.cupGlassCy;
  const reflectedCupX = Number((reflectedCupCx - reflectedCupSize / 2).toFixed(2));
  const reflectedCupY = Number((reflectedCupCy - reflectedCupSize / 2).toFixed(2));

  // Tarnish smudge fixed on the antique silvered glass plane itself (foreshortens with frame, never slides with face)
  const fixedSmudgeX = Number(
    (MIRROR006_GLASS_CX + (evaluation.smudgeFixedX - MIRROR006_GLASS_CX) * evaluation.frameScaleX).toFixed(2)
  );
  const fixedSmudgeY = Number(
    (pivotY + (evaluation.smudgeFixedY - pivotY) * evaluation.frameScaleY).toFixed(2)
  );
  const fixedSmudgeRx = Number((17 * evaluation.frameScaleX).toFixed(2));
  const fixedSmudgeRy = Number((7.2 * evaluation.frameScaleY).toFixed(2));

  // Base pedestal highlight shifts subtly with yaw so swiveling the base has crisp tactile feedback
  const baseHighlightX = Number((MIRROR006_GLASS_CX + yawNorm * 14).toFixed(2));

  // Subtle ambient patina opacity on the antique glass
  const smudgeOpacity = visualSoftened ? 0.16 : 0.27;
  // Item 20: NEVER globally dissolve the face when porcelain enters a corner of the oval —
  // reflected porcelain sits physically in front of the face with localized spatial occlusion.
  const portraitBaseOpacity = 0.96;

  return (
    <div
      ref={containerRef}
      role="application"
      tabIndex={0}
      aria-label="Espelho de latão articulado sobre a mesa. Arraste a base para girar lateralmente ou a borda superior e inferior da moldura para inclinar. Setas do teclado também ajustam."
      data-testid="smudged-mirror-006"
      data-art-slot="espelhoManchado006"
      data-expression={enc006.mirrorExpression}
      data-mirror-perspective={evaluation.perspective}
      data-mirror-yaw={axes.yawDeg.toFixed(2)}
      data-mirror-pitch={axes.pitchDeg.toFixed(2)}
      data-forehead-ratio={evaluation.foreheadVisibleRatio.toFixed(2)}
      data-jaw-ratio={evaluation.jawVisibleRatio.toFixed(2)}
      data-effective-forehead-vis={evaluation.effectiveForeheadVisibility.toFixed(2)}
      data-effective-jaw-vis={evaluation.effectiveJawVisibility.toFixed(2)}
      data-jaw-occluded={evaluation.jawOccludedRatio.toFixed(2)}
      data-both-observable={evaluation.bothRegionsObservable ? 'true' : 'false'}
      data-jaw-tension={evaluation.jawTensionOpacity.toFixed(2)}
      data-porcelain-reflected={cupReflection.visible ? 'true' : 'false'}
      data-porcelain-visibility={cupReflection.visibility.toFixed(2)}
      data-porcelain-scale={cupReflection.apparentScale.toFixed(2)}
      data-reflected-cup-perspective={reflectedCupRender.perspective}
      data-direct-cup-perspective={cupReflection.directRender.perspective}
      data-porcelain-complementary={cupReflection.complementaryInteriorInMirror ? 'true' : 'false'}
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
      {/* Grounded oak tabletop contact occlusion & warm bounce beneath the weighted brass base */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 bottom-[6px] w-[124px] h-[25px] -translate-x-1/2 rounded-full bg-black/84 blur-[8px]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 bottom-[11px] w-[86px] h-[12px] -translate-x-1/2 rounded-full bg-[#24160a]/75 blur-[3px]"
      />

      <svg
        viewBox="0 0 180 180"
        className="relative w-full h-full overflow-visible drop-shadow-[0_13px_18px_rgba(0,0,0,0.85)]"
        style={{
          transform: `translate(${limitResistance.dx}px, ${limitResistance.dy}px)`,
          transition: activeGrab ? 'transform 90ms ease-out' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <defs>
          {/* Painterly aged-brass grain filter — subtle mottled tarnish & brush oxidation */}
          <filter id="agedBrassPatina006" x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.16 0.24"
              numOctaves="3"
              seed="14"
              result="grain"
            />
            <feColorMatrix
              in="grain"
              type="matrix"
              values="0.22 0 0 0 0.16  0 0.19 0 0 0.12  0 0 0.12 0 0.06  0 0 0 0.22 0"
              result="tintedGrain"
            />
            <feComposite in="tintedGrain" in2="SourceAlpha" operator="in" result="clippedGrain" />
            <feBlend in="SourceGraphic" in2="clippedGrain" mode="multiply" />
          </filter>

          {/* Antique aged brass gradients — warm café window light upper-left, tarnished umber lower-right */}
          <linearGradient id="brassBaseGrad006" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#382714" />
            <stop offset="22%" stopColor="#896637" />
            <stop offset="46%" stopColor="#ba9456" />
            <stop offset="70%" stopColor="#6f5129" />
            <stop offset="100%" stopColor="#2a1d0e" />
          </linearGradient>
          <linearGradient id="brassArchGrad006" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#af884c" />
            <stop offset="42%" stopColor="#705127" />
            <stop offset="78%" stopColor="#463218" />
            <stop offset="100%" stopColor="#2c1e0e" />
          </linearGradient>
          <linearGradient id="brassRimGrad006" x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#c9a768" />
            <stop offset="28%" stopColor="#8d6a37" />
            <stop offset="64%" stopColor="#523b1c" />
            <stop offset="86%" stopColor="#77582c" />
            <stop offset="100%" stopColor="#3c2a13" />
          </linearGradient>
          <radialGradient id="glassSilverSheen006" cx="35%" cy="24%" r="76%">
            <stop offset="0%" stopColor="rgba(242,231,208,0.16)" />
            <stop offset="48%" stopColor="rgba(166,158,144,0.03)" />
            <stop offset="82%" stopColor="rgba(22,18,14,0.28)" />
            <stop offset="100%" stopColor="rgba(12,9,7,0.62)" />
          </radialGradient>
          <radialGradient id="fixedTarnishSmudge006" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={`rgba(182,185,174,${(smudgeOpacity * 1.05).toFixed(2)})`} />
            <stop offset="56%" stopColor={`rgba(146,143,131,${(smudgeOpacity * 0.62).toFixed(2)})`} />
            <stop offset="100%" stopColor="rgba(114,110,98,0)" />
          </radialGradient>
          <radialGradient id="antiqueFoxingEdge006" cx="50%" cy="50%" r="50%">
            <stop offset="74%" stopColor="rgba(34,27,19,0)" />
            <stop offset="93%" stopColor="rgba(48,38,24,0.34)" />
            <stop offset="100%" stopColor="rgba(24,18,12,0.72)" />
          </radialGradient>

          {/* Oval inner glass aperture clip strictly matching evaluateArticulatedMirror006 */}
          <clipPath id="mirrorOvalGlassClip006">
            <ellipse cx={MIRROR006_GLASS_CX} cy={pivotY} rx={glassRx} ry={glassRy} />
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
          {/* Soft vertical edge feather dissolving top/bottom portrait borders smoothly into dark silvered glass */}
          <linearGradient id="mirrorPortraitFeatherGrad006" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="black" />
            <stop offset="14%" stopColor="white" />
            <stop offset="88%" stopColor="white" />
            <stop offset="100%" stopColor="black" />
          </linearGradient>
          <mask id="mirrorPortraitEdgeMask006">
            <rect
              x={portraitX}
              y={portraitY}
              width={portraitSize}
              height={portraitSize}
              fill="url(#mirrorPortraitFeatherGrad006)"
            />
          </mask>
        </defs>

        {/* ============================================================ */}
        {/* 1. BASE DE LATÃO (weighted stepped brass pedestal + stem)    */}
        {/* ============================================================ */}
        <g data-part="base" filter="url(#agedBrassPatina006)">
          {/* Lower pedestal foot + dark oxidation rim */}
          <ellipse cx="90" cy="158.5" rx="41.5" ry="11.2" fill="#23180c" />
          <ellipse
            cx="90"
            cy="155"
            rx="39"
            ry="10"
            fill="url(#brassBaseGrad006)"
            stroke="#bfa063"
            strokeOpacity="0.26"
            strokeWidth="0.9"
          />
          {/* Subtle verdigris/umber patina shadow around collar seat */}
          <ellipse cx="90" cy="151.6" rx="30.5" ry="7.8" fill="rgba(26,18,9,0.58)" />
          {/* Stepped middle brass collar */}
          <ellipse cx="90" cy="149" rx="28" ry="7.2" fill="#433018" />
          <ellipse
            cx="90"
            cy="147.2"
            rx="26.5"
            ry="6.6"
            fill="url(#brassBaseGrad006)"
            stroke="#d4b578"
            strokeOpacity="0.3"
            strokeWidth="0.8"
          />
          {/* Specular patina mark that visibly rotates across the base as the user swivels yaw */}
          <ellipse
            cx={baseHighlightX}
            cy="152.5"
            rx="8.5"
            ry="2.1"
            fill="rgba(242,216,162,0.32)"
          />
          {/* Short turned vertical swivel stem connecting pedestal to the arch cradle */}
          <path
            d="M84.5 145 L86 129.5 L94 129.5 L95.5 145 Z"
            fill="url(#brassBaseGrad006)"
            stroke="#24190c"
            strokeWidth="0.7"
          />
          <ellipse cx="90" cy="134" rx="6.6" ry="2.4" fill="#8f6b38" stroke="#2d1f0f" strokeWidth="0.6" />
        </g>

        {/* ============================================================ */}
        {/* 2. SUPORTE EM ARCO (cast brass cradle rising to side pivots) */}
        {/* ============================================================ */}
        <g data-part="arch" filter="url(#agedBrassPatina006)">
          {/* Outer cast brass U-arch sweeping under the frame (y=129) up to the two side pivot bosses (y=74) */}
          <path
            d={`M ${leftPivotX} ${pivotY} C ${leftPivotX - 1.5} 118, ${90 - archHalfSpan * 0.54} 131, 90 131 C ${
              90 + archHalfSpan * 0.54
            } 131, ${rightPivotX + 1.5} 118, ${rightPivotX} ${pivotY}`}
            fill="none"
            stroke="#22170b"
            strokeWidth="7.6"
            strokeLinecap="round"
          />
          <path
            d={`M ${leftPivotX} ${pivotY} C ${leftPivotX - 1.5} 118, ${90 - archHalfSpan * 0.54} 131, 90 131 C ${
              90 + archHalfSpan * 0.54
            } 131, ${rightPivotX + 1.5} 118, ${rightPivotX} ${pivotY}`}
            fill="none"
            stroke="url(#brassArchGrad006)"
            strokeWidth="4.9"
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
            stroke="rgba(232,199,138,0.28)"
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
            stroke="#2f2110"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <line
            x1={leftPivotX - 2.6}
            y1={pivotY}
            x2={leftRimX + 1.5}
            y2={pivotY}
            stroke="#aa8346"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={leftPivotX - 3.2} cy={pivotY} r="3.4" fill="#826030" stroke="#26190c" strokeWidth="0.9" />
          <circle cx={leftPivotX - 3.6} cy={pivotY - 0.8} r="1.1" fill="#dec085" opacity="0.62" />

          {/* Right pivot axle + knurled thumb-screw head */}
          <line
            x1={rightRimX - 1.5}
            y1={pivotY}
            x2={rightPivotX + 3.2}
            y2={pivotY}
            stroke="#2f2110"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <line
            x1={rightRimX - 1.5}
            y1={pivotY}
            x2={rightPivotX + 2.6}
            y2={pivotY}
            stroke="#aa8346"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={rightPivotX + 3.2} cy={pivotY} r="3.4" fill="#826030" stroke="#26190c" strokeWidth="0.9" />
          <circle cx={rightPivotX + 2.8} cy={pivotY - 0.8} r="1.1" fill="#dec085" opacity="0.62" />
        </g>

        {/* ============================================================ */}
        {/* 4. MOLDURA OVAL + 5. SUPERFÍCIE REFLETORA                    */}
        {/* ============================================================ */}
        <g data-part="oval-frame">
          {/* Back thickness shell conveying physical brass depth as yaw & pitch change */}
          <ellipse
            cx={MIRROR006_GLASS_CX + bezelDepthDx}
            cy={pivotY + bezelDepthDy}
            rx={frameOuterRx + 1.2}
            ry={frameOuterRy + 1.2}
            fill="#24190d"
            stroke="#443017"
            strokeWidth="1.2"
          />
          {/* Primary beveled antique brass oval frame with subtle patina grain */}
          <ellipse
            cx={MIRROR006_GLASS_CX}
            cy={pivotY}
            rx={frameOuterRx}
            ry={frameOuterRy}
            fill="url(#brassRimGrad006)"
            stroke="#24180c"
            strokeWidth="1.4"
            filter="url(#agedBrassPatina006)"
          />
          {/* Inner dark oxidation groove around the glass seat */}
          <ellipse
            cx={MIRROR006_GLASS_CX}
            cy={pivotY}
            rx={glassRx + 3.4}
            ry={glassRy + 3.4}
            fill="none"
            stroke="#2a1d0e"
            strokeOpacity="0.68"
            strokeWidth="1.2"
          />
          {/* Fine inner molded brass lip */}
          <ellipse
            cx={MIRROR006_GLASS_CX}
            cy={pivotY}
            rx={glassRx + 1.8}
            ry={glassRy + 1.8}
            fill="none"
            stroke="#dfc082"
            strokeOpacity="0.34"
            strokeWidth="0.85"
          />

          {/* 5. Reflective glass plane clipped strictly inside oval bezel */}
          <g clipPath="url(#mirrorOvalGlassClip006)">
            <rect x="44" y="20" width="92" height="108" fill="#120f0c" />

            {/* LAYER A — Unified continuous composite portrait (constant tension before authorial release) */}
            <g data-part="reflected-portrait" opacity={portraitBaseOpacity} mask="url(#mirrorPortraitEdgeMask006)">
              <image
                href={ASSETS.reflexo006Sereno}
                x={portraitX}
                y={portraitY}
                width={portraitSize}
                height={portraitSize}
                preserveAspectRatio="xMidYMid slice"
                opacity="0.98"
                style={{
                  filter:
                    evaluation.releaseWarmth > 0
                      ? 'sepia(0.14) brightness(0.98) contrast(1.02)'
                      : 'brightness(0.96) contrast(1.06) saturate(0.84)',
                }}
              />
              {/* Same individual's contracted jaw/lips: ALWAYS present at constant opacity=1 before release; 0 after release */}
              {evaluation.jawTensionOpacity > 0 && (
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
                    filter: 'brightness(0.96) contrast(1.08) saturate(0.84)',
                  }}
                />
              )}
            </g>

            {/* LAYER B — Optional 2.5D complementary porcelain reflection using the exact same separated saucer + solid-opacity cup (Items 25–27) */}
            {cupReflection.visibility > 0.04 && (() => {
              const reflectedSolidCup = computeSolidPorcelainComposite([
                { id: 'exterior', weight: reflectedCupRender.wExterior, pixelAlpha: 1 },
                { id: 'rim', weight: reflectedCupRender.wRim, pixelAlpha: 1 },
                { id: 'interior', weight: reflectedCupRender.wInterior, pixelAlpha: 1 },
              ]);
              const reflectedAssetByLayer: Record<string, string> = {
                exterior: ASSETS.xicara006CopoExterior,
                rim: ASSETS.xicara006CopoBorda,
                interior: ASSETS.xicara006CopoInterior,
              };
              return (
                <g
                  data-part="reflected-porcelain"
                  data-testid="mirror-006-porcelain-reflection"
                  data-reflected-perspective={reflectedCupRender.perspective}
                  data-saucer-separated="true"
                  data-solid-opacity-blend="plus-lighter"
                  opacity={Number(Math.min(0.96, cupReflection.visibility * 1.06).toFixed(3))}
                  transform={`translate(${reflectedCupCx} ${reflectedCupCy}) scale(-1 1) translate(${-reflectedCupCx} ${-reflectedCupCy})`}
                  style={{
                    filter: 'sepia(0.16) brightness(0.86) contrast(1.06) saturate(0.82)',
                  }}
                >
                  {/* Localized grounded saucer shadow beneath the reflected porcelain (never veiling the whole oval!) */}
                  <ellipse
                    cx={reflectedCupCx}
                    cy={reflectedCupCy + 15 * cupReflection.apparentScale}
                    rx={23 * cupReflection.apparentScale}
                    ry={8.5 * cupReflection.apparentScale}
                    fill="rgba(12,8,5,0.78)"
                  />
                  {/* Separated reflected saucer staying steadily grounded under the porcelain vessel */}
                  <image
                    href={ASSETS.pires006}
                    x={reflectedCupX}
                    y={reflectedCupY}
                    width={reflectedCupSize}
                    height={reflectedCupSize}
                    preserveAspectRatio="xMidYMid meet"
                  />
                  {/* Isolated solid-opacity reflected porcelain vessel (zero face/background bleed-through during transition) */}
                  <g style={{ isolation: 'isolate' }}>
                    {reflectedSolidCup.activeLayers.map((layer) => (
                      <image
                        key={layer.id}
                        href={reflectedAssetByLayer[layer.id]}
                        x={reflectedCupX}
                        y={reflectedCupY}
                        width={reflectedCupSize}
                        height={reflectedCupSize}
                        preserveAspectRatio="xMidYMid meet"
                        opacity={layer.opacity}
                        style={{ mixBlendMode: layer.blendMode }}
                      />
                    ))}
                  </g>
                  {/* V43 Items 18–19: Continuous reflected crack progression strictly masked to opaque cup porcelain */}
                  {enc006.hairlineCrackHeard && (() => {
                    const reflectedCrack = computeCup006CrackLayers({
                      hairlineCrackHeard: enc006.hairlineCrackHeard,
                      wExterior: reflectedCupRender.wExterior,
                      wRim: reflectedCupRender.wRim,
                      wInterior: reflectedCupRender.wInterior,
                      maxOpacities: {
                        exterior_white: CUP006_CRACK_GEOMETRY.exterior_white.maxOpacity,
                        rim_contrast: CUP006_CRACK_GEOMETRY.rim_contrast.maxOpacity,
                        interior_dark: CUP006_CRACK_GEOMETRY.interior_dark.maxOpacity,
                      },
                    });
                    const reflectedCrackSpecs = [
                      {
                        id: 'ext',
                        perspective: 'exterior_white' as const,
                        sprite: ASSETS.xicara006CopoExterior,
                        opacity: reflectedCrack.exteriorOpacity,
                        geom: CUP006_CRACK_GEOMETRY.exterior_white,
                        stroke: 'rgba(132,120,106,0.72)',
                        width: 4.2,
                      },
                      {
                        id: 'rim',
                        perspective: 'rim_contrast' as const,
                        sprite: ASSETS.xicara006CopoBorda,
                        opacity: reflectedCrack.rimOpacity,
                        geom: CUP006_CRACK_GEOMETRY.rim_contrast,
                        stroke: 'rgba(225,214,196,0.78)',
                        width: 4.8,
                      },
                      {
                        id: 'int',
                        perspective: 'interior_dark' as const,
                        sprite: ASSETS.xicara006CopoInterior,
                        opacity: reflectedCrack.interiorOpacity,
                        geom: CUP006_CRACK_GEOMETRY.interior_dark,
                        stroke: 'rgba(225,214,196,0.82)',
                        width: 4.8,
                      },
                    ];

                    return (
                      <svg
                        data-testid="mirror-reflected-crack-006"
                        data-crack-continuous="true"
                        x={reflectedCupX}
                        y={reflectedCupY}
                        width={reflectedCupSize}
                        height={reflectedCupSize}
                        viewBox="0 0 512 512"
                        aria-hidden="true"
                      >
                        <defs>
                          <filter id="mirrorCupAlphaToWhite006">
                            <feColorMatrix
                              type="matrix"
                              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"
                            />
                          </filter>
                          {reflectedCrackSpecs.map((spec) => (
                            <mask
                              key={spec.id}
                              id={`mirrorCupCrackMask006-${spec.id}`}
                              x="0"
                              y="0"
                              width="512"
                              height="512"
                              maskUnits="userSpaceOnUse"
                            >
                              <image
                                href={spec.sprite}
                                x="0"
                                y="0"
                                width="512"
                                height="512"
                                preserveAspectRatio="xMidYMid meet"
                                filter="url(#mirrorCupAlphaToWhite006)"
                              />
                            </mask>
                          ))}
                        </defs>
                        {reflectedCrackSpecs.map((spec) => {
                          if (spec.opacity <= 0.01) return null;
                          return (
                            <g
                              key={spec.id}
                              mask={`url(#mirrorCupCrackMask006-${spec.id})`}
                              opacity={spec.opacity}
                              data-reflected-crack-perspective={spec.perspective}
                            >
                              <path
                                d={spec.geom.primaryPath}
                                fill="none"
                                stroke={spec.stroke}
                                strokeWidth={spec.width}
                                strokeLinecap="round"
                              />
                              {spec.geom.branchPath && (
                                <path
                                  d={spec.geom.branchPath}
                                  fill="none"
                                  stroke={spec.stroke}
                                  strokeWidth={spec.width * 0.72}
                                  strokeLinecap="round"
                                  opacity="0.72"
                                />
                              )}
                            </g>
                          );
                        })}
                      </svg>
                    );
                  })()}
                </g>
              );
            })()}

            {/* LAYER C — FIXED antique glass plane: tarnish smudge & silver foxing NEVER move with reflection */}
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
              {/* Subtle antique silver-backing edge foxing specks fixed to the glass rim */}
              <circle
                cx={MIRROR006_GLASS_CX - 21 * evaluation.frameScaleX}
                cy={pivotY - 26 * evaluation.frameScaleY}
                r="1.1"
                fill="rgba(36,28,19,0.52)"
              />
              <circle
                cx={MIRROR006_GLASS_CX + 23 * evaluation.frameScaleX}
                cy={pivotY + 24 * evaluation.frameScaleY}
                r="1.4"
                fill="rgba(34,26,18,0.48)"
              />
              <circle
                cx={MIRROR006_GLASS_CX - 18 * evaluation.frameScaleX}
                cy={pivotY + 29 * evaluation.frameScaleY}
                r="0.9"
                fill="rgba(42,32,21,0.44)"
              />
            </g>

            {/* Aged silvered-glass sheen, edge foxing vignette & recessed bezel shadow */}
            <ellipse
              cx={MIRROR006_GLASS_CX}
              cy={pivotY}
              rx={glassRx}
              ry={glassRy}
              fill="url(#antiqueFoxingEdge006)"
            />
            <ellipse
              cx={MIRROR006_GLASS_CX}
              cy={pivotY}
              rx={glassRx}
              ry={glassRy}
              fill="url(#glassSilverSheen006)"
            />
            <ellipse
              cx={MIRROR006_GLASS_CX}
              cy={pivotY}
              rx={glassRx}
              ry={glassRy}
              fill="none"
              stroke="rgba(12,9,6,0.74)"
              strokeWidth="3.6"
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
          : cupReflection.visible
            ? 'Porcelana refletida no vidro manchado'
            : evaluation.bothRegionsObservable
              ? 'Testa serena, mandíbula rígida'
              : 'Espelho de latão articulado'}
      </span>
    </div>
  );
};
