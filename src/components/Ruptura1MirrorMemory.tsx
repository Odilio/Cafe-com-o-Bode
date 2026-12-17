import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ASSETS } from '../game/assets';
import {
  computeMirrorCanvasCoverTransform,
  evaluateSilenceMontageTimeline,
  MIRROR_CANVAS_HEIGHT,
  MIRROR_CANVAS_WIDTH,
  resolveRuptura1MirrorMemorySpec,
  resolveSilenceMirrorSequence,
  SILENCE_MONTAGE_FRAGMENTS,
  SilenceFragmentId,
} from '../game/ruptura1Helpers';

export type MirrorVisualMoment = 0 | 1 | 2;

export interface Ruptura1MirrorMemoryProps {
  objectId: string;
  sealed: boolean;
  moment: MirrorVisualMoment;
  /** Continuous [0..1] timeline progress driven strictly by experienceClock */
  progress?: number;
  /** Continuous [0..1] Moment 0 -> Moment 1 blend */
  moment0To1?: number;
  /** Continuous [0..1] Moment 1 -> Moment 2 blend */
  moment1To2?: number;
  transitionMs: number;
  paused: boolean;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

interface SubSceneParams {
  p: number;
  t1: number;
  t2: number;
  sealed: boolean;
  /** True when embedded inside Silence montage to prevent duplicate top-level testids */
  embedded?: boolean;
}

/**
 * Pure 600×800 internal scene renderer shared by both individual mirror memories
 * AND the 7-fragment Silence montage (BLOCO I — Items 1–8).
 *
 * Every background oil plate, sprite, SVG path, mask, shadow, chalk stroke, and reflection
 * uses literal 600×800 canvas coordinates inside a single shared transform group so zero
 * drift can ever occur between layers across viewport aspect ratios or camera zooms.
 */
function renderMemoryCanvas600x800(
  memoryId: string,
  { p, t1, t2, sealed, embedded = false }: SubSceneParams
): React.ReactNode {
  switch (memoryId) {
    // =====================================================================
    // ITEM 2 — A FACA LIMPA (Cup 015):
    // Clean oak table + carved chair (`memoria015FundoLimpo`) + SINGLE Cup 015 stoneware cup
    // (`ASSETS.xicara`) + exact 600×800 material anchor coordinates (chair post, cup handle,
    // blade cut point) -> taut hemp cord -> steel blade cuts fiber -> TWO severed cord segments
    // stay attached to chair post & cup handle -> SAME single cup glides into freed left oak space.
    // =====================================================================
    case 'faca_limpa': {
      const camScale = lerp(1.01, 1.05, t1 * (1 - t2 * 0.65));
      const camTxPx = lerp(0, -8, t1) + lerp(0, 14, t2);
      const camTyPx = lerp(0, -6, t1) + lerp(0, 6, t2);

      // Verified 600×800 material anchors on `memoria_015_fundo_limpo.webp`
      const chairPostX = 362;
      const chairPostY = 298;

      // Single Cup 015 identity gliding from tethered right spot (418, 492) to freed left oak spot (216, 536)
      const cupCenterX = lerp(418, 216, t2);
      const cupCenterY = lerp(492, 536, t2);
      const cupScale = lerp(1.0, 1.06, t2);
      // Cup handle knot anchor tracks the single cup continuously
      const cupHandleX = cupCenterX - 30;
      const cupHandleY = cupCenterY - 8;

      // Cut point sits directly on the taut cord midpoint between chair post and tethered cup handle
      const cutPointX = 377;
      const cutPointY = 392;

      // Knife enters along t1 so its steel cutting edge lands precisely on (cutPointX, cutPointY), then recedes cleanly
      const knifePresence = t1 * (1 - clamp01((t2 - 0.05) / 0.65));
      const knifeCenterX = lerp(520, cutPointX + 74, t1) + lerp(0, 86, t2);
      const knifeCenterY = lerp(312, cutPointY - 10, t1) + lerp(0, -48, t2);
      const knifeRot = lerp(6, 19, t1) - lerp(0, 10, t2);

      // Cord splits continuously without cut-flash replacement
      const cordIntactOpacity = 1 - clamp01((t2 - 0.02) / 0.14);
      const cordSeveredOpacity = clamp01((t2 - 0.04) / 0.18);
      const glintOpacity = clamp01((t1 - 0.45) / 0.55) * (1 - clamp01(t2 * 2.6)) * 0.88;

      // Upper severed segment hangs limp from the chair post; lower segment trails from the moving cup handle
      const upperEndX = lerp(cutPointX, chairPostX - 8, t2);
      const upperEndY = lerp(cutPointY, chairPostY + 86, t2);
      const upperCtrlX = lerp(372, chairPostX - 10, t2);
      const upperCtrlY = lerp(346, chairPostY + 48, t2);

      const lowerEndX = cupHandleX + lerp(16, 98, t2);
      const lowerEndY = cupHandleY + lerp(-84, 34, t2);
      const lowerCtrlX = cupHandleX + lerp(10, 52, t2);
      const lowerCtrlY = cupHandleY + lerp(-42, 46, t2);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-single-cup-identity={!embedded ? 'true' : undefined}
          data-cup-asset={!embedded ? 'xicara' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `translate(${camTxPx.toFixed(1)}px, ${camTyPx.toFixed(1)}px) scale(${camScale.toFixed(4)})`,
              transformOrigin: '300px 430px',
            }}
          >
            {/* Clean 600×800 oak table, carved chair, and candle — zero painted background cup or cord */}
            <img
              src={ASSETS.memoria015FundoLimpo}
              alt={embedded ? '' : 'Memória da mesa de carvalho e cadeira sob luz de vela'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.76, 0.94, t2).toFixed(3)}) contrast(${lerp(1.12, 1.04, t2).toFixed(3)}) sepia(${lerp(0.06, 0.14, t2).toFixed(3)})`,
              }}
            />

            {/* Subtle warm candlelight opening over the newly reachable left oak space */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: (t2 * 0.84).toFixed(3),
                background:
                  'radial-gradient(ellipse 320px 260px at 216px 536px, rgba(232, 184, 108, 0.22) 0%, rgba(24, 16, 10, 0.12) 55%, rgba(7, 5, 4, 0.36) 100%)',
              }}
            />

            {/* Exact 600×800 cord, knots, cut catchlight, and grounded saucer shadow */}
            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
            >
              {/* Grounded saucer contact shadow anchored directly beneath the single cup on oak */}
              <ellipse
                cx={cupCenterX.toFixed(1)}
                cy={(cupCenterY + 54).toFixed(1)}
                rx={(84 * cupScale).toFixed(1)}
                ry={(24 * cupScale).toFixed(1)}
                fill="rgba(5, 3, 2, 0.80)"
                style={{ filter: 'blur(7px)' }}
              />

              {/* Moment 0 -> 1: Taut braided hemp cord connecting carved chair post (362, 298) to cup handle */}
              <g opacity={cordIntactOpacity.toFixed(3)}>
                <path
                  d={`M${chairPostX + 3} ${chairPostY + 5} Q${cutPointX + 4} ${cutPointY + 6} ${cupHandleX + 4} ${cupHandleY + 6}`}
                  fill="none"
                  stroke="rgba(6, 4, 3, 0.72)"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                <path
                  d={`M${chairPostX} ${chairPostY} Q${cutPointX} ${cutPointY} ${cupHandleX} ${cupHandleY}`}
                  fill="none"
                  stroke="#6f5538"
                  strokeWidth="5.4"
                  strokeLinecap="round"
                />
                <path
                  d={`M${chairPostX} ${chairPostY} Q${cutPointX} ${cutPointY} ${cupHandleX} ${cupHandleY}`}
                  fill="none"
                  stroke="#9c7e56"
                  strokeWidth="1.9"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                />
                <path
                  d={`M${chairPostX - 7} ${chairPostY - 2} Q${chairPostX} ${chairPostY + 3} ${chairPostX + 7} ${chairPostY - 1}`}
                  fill="none"
                  stroke="#634b31"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <ellipse cx={cupHandleX} cy={cupHandleY} rx="5.2" ry="3.6" fill="#5e462d" stroke="#8b6e49" strokeWidth="1.1" />
              </g>

              {/* Moment 1: Metallic catchlight right where the steel edge meets the hemp fibers */}
              <g opacity={glintOpacity.toFixed(3)}>
                <line
                  x1={cutPointX - 24}
                  y1={cutPointY + 12}
                  x2={cutPointX + 26}
                  y2={cutPointY - 12}
                  stroke="rgba(248, 246, 240, 0.88)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx={cutPointX} cy={cutPointY} r="7.5" fill="rgba(246, 228, 192, 0.34)" />
              </g>

              {/* Moment 2: TWO severed cord segments — upper attached to chair post, lower attached to cup handle */}
              <g
                opacity={cordSeveredOpacity.toFixed(3)}
                data-testid={!embedded ? 'ruptura1-faca-severed-cord' : undefined}
              >
                {/* Upper severed cord segment hanging softly from carved chair spindle */}
                <path
                  d={`M${chairPostX + 2} ${chairPostY + 4} Q${(upperCtrlX + 2).toFixed(1)} ${(upperCtrlY + 4).toFixed(1)} ${(upperEndX + 2).toFixed(1)} ${(upperEndY + 4).toFixed(1)}`}
                  fill="none"
                  stroke="rgba(6, 4, 3, 0.68)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  d={`M${chairPostX} ${chairPostY} Q${upperCtrlX.toFixed(1)} ${upperCtrlY.toFixed(1)} ${upperEndX.toFixed(1)} ${upperEndY.toFixed(1)}`}
                  fill="none"
                  stroke="#6b5236"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
                <path
                  d={`M${chairPostX} ${chairPostY} Q${upperCtrlX.toFixed(1)} ${upperCtrlY.toFixed(1)} ${upperEndX.toFixed(1)} ${upperEndY.toFixed(1)}`}
                  fill="none"
                  stroke="#9a7d56"
                  strokeWidth="1.7"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                />
                {/* Matte wrapped lashing around chair spindle + frayed cut fibers */}
                <path
                  d={`M${chairPostX - 6.5} ${chairPostY - 2} Q${chairPostX} ${chairPostY + 3} ${chairPostX + 6.5} ${chairPostY - 1}`}
                  fill="none"
                  stroke="#5b442b"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d={`M${upperEndX.toFixed(1)} ${upperEndY.toFixed(1)} l-3 6 M${upperEndX.toFixed(1)} ${upperEndY.toFixed(1)} l2.5 5.5`}
                  fill="none"
                  stroke="#8b6f4a"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />

                {/* Lower severed cord segment still knotted to the cup handle, resting slack on the oak */}
                <path
                  d={`M${(cupHandleX + 2).toFixed(1)} ${(cupHandleY + 5).toFixed(1)} Q${(lowerCtrlX + 2).toFixed(1)} ${(lowerCtrlY + 5).toFixed(1)} ${(lowerEndX + 2).toFixed(1)} ${(lowerEndY + 5).toFixed(1)}`}
                  fill="none"
                  stroke="rgba(6, 4, 3, 0.66)"
                  strokeWidth="6.8"
                  strokeLinecap="round"
                />
                <path
                  d={`M${cupHandleX.toFixed(1)} ${cupHandleY.toFixed(1)} Q${lowerCtrlX.toFixed(1)} ${lowerCtrlY.toFixed(1)} ${lowerEndX.toFixed(1)} ${lowerEndY.toFixed(1)}`}
                  fill="none"
                  stroke="#6b5236"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                />
                <path
                  d={`M${cupHandleX.toFixed(1)} ${cupHandleY.toFixed(1)} Q${lowerCtrlX.toFixed(1)} ${lowerCtrlY.toFixed(1)} ${lowerEndX.toFixed(1)} ${lowerEndY.toFixed(1)}`}
                  fill="none"
                  stroke="#9a7d56"
                  strokeWidth="1.6"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                />
                <ellipse cx={cupHandleX.toFixed(1)} cy={cupHandleY.toFixed(1)} rx="5" ry="3.4" fill="#5e462d" stroke="#8b6e49" strokeWidth="1.1" />
              </g>
            </svg>

            {/* SINGLE Cup 015 dark stoneware cup (`ASSETS.xicara`) preserving exact cup identity */}
            <div
              data-testid={!embedded ? 'ruptura1-faca-single-cup' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: `${cupCenterX.toFixed(1)}px`,
                top: `${cupCenterY.toFixed(1)}px`,
                width: '214px',
                transform: `translate(-50%, -50%) scale(${cupScale.toFixed(4)})`,
              }}
            >
              <img
                src={ASSETS.xicara}
                alt={embedded ? '' : 'Xícara da manhã 015 livre sobre a mesa de carvalho'}
                draggable={false}
                className="relative w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.92)]"
                style={{
                  filter: `brightness(${lerp(0.84, 0.98, t2).toFixed(3)}) contrast(1.06)`,
                }}
              />
            </div>

            {/* Clean steel knife meeting the taut cord at (377, 392), then withdrawing cleanly */}
            <img
              src={ASSETS.facaLimpa015}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute object-contain"
              style={{
                left: `${knifeCenterX.toFixed(1)}px`,
                top: `${knifeCenterY.toFixed(1)}px`,
                width: '306px',
                opacity: knifePresence.toFixed(3),
                transform: `translate(-50%, -50%) scaleX(-1) rotate(${knifeRot.toFixed(2)}deg) scale(${lerp(0.92, 1.03, t1 * (1 - t2 * 0.45)).toFixed(3)})`,
                filter: `brightness(${lerp(0.86, 1.05, t1 * (1 - t2)).toFixed(3)}) drop-shadow(0 10px 18px rgba(0,0,0,0.92))`,
              }}
            />
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 4 — FRASCO MEDO (Cup 003):
    // Unified 600×800 plane locks `memoria003FrascoLousa` 1:1 with chalk "Medo" inside the slate
    // (406, 363), curved kraft parchment label wrapped onto the amber bottle body (233, 424),
    // and foreground porcelain cup hairline crack (394..398, 624..668) + coffee drop ceasing at M2.
    // Chalk recognition clearly precedes the bottle label settling; crack is NEVER erased.
    // =====================================================================
    case 'frasco_medo': {
      const camScale = lerp(1.06, 1.0, t2);
      const camTxPx = lerp(14, 0, t1 * 0.7 + t2 * 0.3);
      const camTyPx = lerp(10, 0, t1 * 0.7 + t2 * 0.3);
      // Chalk recognition on slate precedes the kraft label settling onto the amber glass
      const chalkOpacity = clamp01(t1 * 1.45) * lerp(0.95, 0.86, t2);
      const labelOpacity = clamp01((t1 - 0.34) / 0.66) * lerp(0.84, 1.0, t2);
      const dropY = lerp(638, 672, clamp01(t1 * 1.12));
      const dropOpacity = (1 - t2) * (0.48 + t1 * 0.5);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0807]"
          data-shared-coordinate-lock={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `translate(${camTxPx.toFixed(1)}px, ${camTyPx.toFixed(1)}px) scale(${camScale.toFixed(4)})`,
              transformOrigin: '300px 420px',
            }}
          >
            <img
              src={ASSETS.memoria003FrascoLousa}
              alt={embedded ? '' : 'Memória da estante com o frasco escuro, a lousa e a xícara em primeiro plano'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.68, 0.94, t1 * 0.5 + t2 * 0.5).toFixed(3)}) contrast(${lerp(1.15, 1.05, t2).toFixed(3)}) sepia(${lerp(0.04, 0.12, t2).toFixed(3)})`,
              }}
            />

            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
            >
              {/* Moment 0: cool unrest around foreground porcelain cup rim (410, 622) */}
              <g opacity={lerp(0.74, 0.08, t1 * 0.55 + t2 * 0.45).toFixed(3)}>
                <ellipse
                  cx="410"
                  cy="622"
                  rx="68"
                  ry="16"
                  fill="none"
                  stroke="rgba(210, 218, 228, 0.36)"
                  strokeWidth="2.2"
                  strokeDasharray="7 9"
                />
              </g>

              {/* Chalkboard inner slate area (x: 307..506, y: 285..441) — chalk "Medo" appears first */}
              <g
                opacity={chalkOpacity.toFixed(3)}
                data-testid={!embedded ? 'ruptura1-frasco-chalk-medo' : undefined}
              >
                <text
                  x="406"
                  y="366"
                  textAnchor="middle"
                  fontFamily="Georgia, serif"
                  fontStyle="italic"
                  fontSize="44"
                  letterSpacing="2.2"
                  fill="rgba(238, 232, 218, 0.90)"
                  style={{ filter: 'blur(0.4px)' }}
                >
                  Medo
                </text>
                <path
                  d="M348 386 Q406 380 462 388"
                  fill="none"
                  stroke="rgba(226, 218, 204, 0.44)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Amber bottle body (x: 206..260, y: 408..438) — curved parchment label wrapped onto the glass */}
              <g
                opacity={labelOpacity.toFixed(3)}
                data-testid={!embedded ? 'ruptura1-frasco-bottle-label' : undefined}
              >
                <defs>
                  <linearGradient id={`kraftWrap003_${embedded ? 'emb' : 'main'}`} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(146, 118, 82, 0.92)" />
                    <stop offset="44%" stopColor="rgba(228, 206, 166, 0.95)" />
                    <stop offset="76%" stopColor="rgba(196, 170, 130, 0.92)" />
                    <stop offset="100%" stopColor="rgba(116, 90, 58, 0.90)" />
                  </linearGradient>
                </defs>
                <path
                  d="M207 409 Q233 417 259 409 L259 437 Q233 445 207 437 Z"
                  fill={`url(#kraftWrap003_${embedded ? 'emb' : 'main'})`}
                  stroke="rgba(78, 56, 32, 0.78)"
                  strokeWidth="1.5"
                />
                <text
                  x="233"
                  y="429"
                  textAnchor="middle"
                  fontFamily="Georgia, serif"
                  fontStyle="italic"
                  fontSize="15"
                  fill="#24160b"
                >
                  Medo
                </text>
              </g>

              {/* Foreground porcelain cup hairline crack (ALWAYS preserved) + single coffee drop ceasing at M2 */}
              <g data-testid={!embedded ? 'ruptura1-frasco-crack' : undefined}>
                <path
                  d="M394 624 L397 638 L393 650 L397 666"
                  fill="none"
                  stroke="rgba(42, 24, 14, 0.84)"
                  strokeWidth="2.0"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={lerp(0.90, 0.74, t2).toFixed(3)}
                />
                <path
                  d={`M395 ${(dropY - 7).toFixed(1)} C399 ${dropY.toFixed(1)}, 400 ${(dropY + 6).toFixed(1)}, 395 ${(dropY + 8).toFixed(1)} C390 ${(dropY + 6).toFixed(1)}, 391 ${dropY.toFixed(1)}, 395 ${(dropY - 7).toFixed(1)} Z`}
                  fill="rgba(54, 26, 11, 0.92)"
                  opacity={dropOpacity.toFixed(3)}
                />
              </g>

              {/* Moment 2: Quiet warm settle over the porcelain cup */}
              <ellipse
                cx="410"
                cy="648"
                rx="88"
                ry="34"
                fill="rgba(238, 190, 112, 0.16)"
                opacity={t2.toFixed(3)}
              />
            </svg>
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 3 — PANO ESCURO (Cup 002):
    // Preserves `memoria002FundoLimpo` & `memoria002LuzColher` on the 600×800 canvas.
    // Uses REAL pictorial suspended burgundy linen (`ASSETS.pano002Suspenso`) approaching the
    // light shaft -> LOCALIZED filtration cone over the harsh overhead beam & coffee surface
    // (NOT a uniform brightness drop) -> concealed reflection emerges in the coffee ellipse
    // (318, 372) -> same cloth withdraws and settles folded onto the oak keeping its dark stain.
    // =====================================================================
    case 'pano_escuro': {
      const camScale = lerp(1.05, 1.0, t1 * 0.5 + t2 * 0.5);
      // Localized glare attenuation across the beam & coffee surface as suspended cloth intercepts the light
      const glareOpacity = 1 - clamp01(t1 * 1.08);
      // Suspended pictorial cloth approaches from upper-left into the light shaft (M0->M1), then withdraws downward-left (M2)
      const clothApproach = clamp01(t1 * 1.15);
      const clothWithdraw = clamp01(t2 * 1.15);
      const suspendedOpacity = clamp01(0.18 + clothApproach * 0.82) * (1 - clothWithdraw * 0.92);
      const suspendedX = lerp(96, 286, clothApproach) - lerp(0, 126, clothWithdraw);
      const suspendedY = lerp(-40, 152, clothApproach) + lerp(0, 290, clothWithdraw);
      const suspendedRot = lerp(-12, -3, clothApproach) - lerp(0, 14, clothWithdraw);
      const suspendedScale = lerp(0.92, 1.08, clothApproach) * lerp(1, 0.72, clothWithdraw);

      // Localized shadow/filtration cone cast directly beneath the suspended cloth onto the coffee & spoon region
      const localizedFilterOpacity = clothApproach * (1 - clothWithdraw * 0.75) * 0.72;

      // Concealed reflection emerges cleanly inside the verified coffee surface ellipse (cx=318, cy=372)
      const reflectionOpacity = clamp01((t1 - 0.18) / 0.75) * 0.78 + t2 * 0.18;

      // Same burgundy cloth settles folded on the lower-left oak table keeping its dark stain
      const foldedClothOpacity = clamp01((t2 - 0.12) / 0.62);
      const foldedX = lerp(146, 168, t2);
      const foldedY = lerp(590, 668, t2);

      return (
        <div className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0807]">
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `scale(${camScale.toFixed(4)})`,
              transformOrigin: '318px 390px',
            }}
          >
            {/* Clean candlelit base plate (cup at 318,372 and silver spoon at 492,456) */}
            <img
              src={ASSETS.memoria002FundoLimpo}
              alt={embedded ? '' : 'Memória da xícara escura e da colher de prata sob luz filtrada'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.92, 0.97, t2).toFixed(3)}) contrast(1.05)`,
              }}
            />

            {/* Independent harsh white overhead glare plate localized at Moment 0 -> vanishes as cloth filters the beam */}
            <img
              src={ASSETS.memoria002LuzColher}
              alt=""
              aria-hidden="true"
              draggable={false}
              data-testid={!embedded ? 'ruptura1-pano-glare-layer' : undefined}
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                opacity: glareOpacity.toFixed(3),
                filter: 'brightness(1.12) contrast(1.12)',
              }}
            />

            {/* Localized burgundy filtration veil cast specifically over the glare cone & coffee surface (NOT uniform full-frame dimming) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: localizedFilterOpacity.toFixed(3),
                background:
                  'radial-gradient(ellipse 260px 210px at 316px 354px, rgba(58, 16, 15, 0.56) 0%, rgba(34, 12, 11, 0.28) 58%, transparent 100%)',
              }}
            />

            {/* Previously concealed reflection emerging directly inside the exact 600×800 coffee meniscus (318, 372) */}
            <div
              data-testid={!embedded ? 'ruptura1-pano-coffee-reflection' : undefined}
              className="pointer-events-none absolute overflow-hidden rounded-full"
              style={{
                left: '318px',
                top: '372px',
                width: '144px',
                height: '44px',
                transform: 'translate(-50%, -50%)',
                opacity: reflectionOpacity.toFixed(3),
                boxShadow: 'inset 0 0 12px rgba(10, 6, 4, 0.94)',
              }}
            >
              <img
                src={ASSETS.reflexoAssentado002}
                alt={embedded ? '' : 'Reflexo revelado na superfície do café após filtrar o clarão'}
                draggable={false}
                className="h-full w-full object-cover opacity-86 sepia-[0.22]"
              />
            </div>

            {/* Subtle metallic reflection glint inside the silver spoon bowl (492, 456) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute overflow-hidden rounded-full"
              style={{
                left: '492px',
                top: '456px',
                width: '62px',
                height: '38px',
                transform: 'translate(-50%, -50%) rotate(-38deg)',
                opacity: (reflectionOpacity * 0.42).toFixed(3),
                boxShadow: 'inset 0 0 8px rgba(14, 10, 8, 0.85)',
              }}
            >
              <img
                src={ASSETS.reflexoColher002}
                alt=""
                draggable={false}
                className="h-full w-full object-cover opacity-80 sepia-[0.28] brightness-[0.82]"
              />
            </div>

            {/* REAL pictorial suspended dark burgundy linen cloth intercepting the upper light shaft */}
            <div
              data-testid={!embedded ? 'ruptura1-pano-filter-drape' : undefined}
              data-pictorial-cloth={!embedded ? 'pano002Suspenso' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: `${suspendedX.toFixed(1)}px`,
                top: `${suspendedY.toFixed(1)}px`,
                width: '410px',
                height: '410px',
                opacity: suspendedOpacity.toFixed(3),
                transform: `translate(-50%, -50%) rotate(${suspendedRot.toFixed(1)}deg) scale(${suspendedScale.toFixed(3)})`,
                filter: 'drop-shadow(0 18px 26px rgba(6, 3, 3, 0.88))',
              }}
            >
              <img
                src={ASSETS.pano002Suspenso}
                alt={embedded ? '' : 'Pano bordô suspenso filtrando a luz excessiva'}
                draggable={false}
                className="h-full w-full object-contain"
                style={{
                  filter: `brightness(${lerp(0.82, 0.96, clothApproach).toFixed(3)}) contrast(1.06)`,
                }}
              />
            </div>

            {/* Same burgundy cloth settled folded on the lower-left oak planks keeping its dark coffee stain */}
            <div
              data-testid={!embedded ? 'ruptura1-pano-stained-cloth' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: `${foldedX.toFixed(1)}px`,
                top: `${foldedY.toFixed(1)}px`,
                width: '236px',
                opacity: foldedClothOpacity.toFixed(3),
                transform: `translate(-50%, -50%) rotate(${lerp(-11, -5, t2).toFixed(1)}deg)`,
              }}
            >
              <img
                src={ASSETS.panoSprite}
                alt={embedded ? '' : 'Pano escuro repousando sobre a madeira com a mancha conservada'}
                draggable={false}
                className="w-full object-contain brightness-[0.80] sepia-[0.24] drop-shadow-[0_10px_18px_rgba(0,0,0,0.92)]"
              />
              <svg viewBox="0 0 80 54" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                <ellipse cx="44" cy="29" rx="14" ry="8" fill="rgba(54, 24, 11, 0.76)" />
                <ellipse cx="40" cy="27" rx="8" ry="4.5" fill="rgba(32, 14, 7, 0.68)" />
              </svg>
            </div>
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 12 (v46 preserved on unified 600×800) — CADEIRA VAZIA (Cup 009):
    // Clean empty chair & bare oak tabletop -> served cup arrives -> discreet organic warm steam.
    // STRICTLY NO human figure or apparition.
    // =====================================================================
    case 'cadeira_vazia': {
      const camScale = lerp(1.1, 1.0, t1 * 0.65 + t2 * 0.35);
      const camTxPx = lerp(38, 0, t1 * 0.7 + t2 * 0.3);
      const cupArriveOpacity = t1;
      const cupDropTyPx = lerp(-24, 0, t1);
      const steamOpacity = t2 * 0.92;
      const steamFloatTyPx = lerp(26, -12, t2);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-human-apparition={!embedded ? 'none' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `translate(${camTxPx.toFixed(1)}px, 0px) scale(${camScale.toFixed(4)})`,
              transformOrigin: '252px 416px',
            }}
          >
            <img
              src={ASSETS.memoria009FundoLimpo}
              alt={embedded ? '' : 'Memória da cadeira adulta vazia diante da mesa preparada'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.68, 0.96, t1 * 0.55 + t2 * 0.45).toFixed(3)}) contrast(${lerp(1.14, 1.04, t2).toFixed(3)})`,
              }}
            />

            <img
              src={ASSETS.memoria009CadeiraVapor}
              alt={embedded ? '' : 'Segunda xícara servida diante da cadeira vazia'}
              draggable={false}
              data-testid={!embedded ? 'ruptura1-cadeira-served-cup' : undefined}
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                opacity: cupArriveOpacity.toFixed(3),
                transform: `translateY(${cupDropTyPx.toFixed(1)}px)`,
                WebkitMaskImage:
                  'radial-gradient(ellipse 146px 112px at 432px 480px, rgba(0,0,0,1) 54%, rgba(0,0,0,0.65) 76%, transparent 100%)',
                maskImage:
                  'radial-gradient(ellipse 146px 112px at 432px 480px, rgba(0,0,0,1) 54%, rgba(0,0,0,0.65) 76%, transparent 100%)',
              }}
            />

            <img
              src={ASSETS.memoria009CadeiraVapor}
              alt=""
              aria-hidden="true"
              draggable={false}
              data-testid={!embedded ? 'ruptura1-cadeira-steam' : undefined}
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                opacity: steamOpacity.toFixed(3),
                transform: `translateY(${steamFloatTyPx.toFixed(1)}px)`,
                WebkitMaskImage:
                  'radial-gradient(ellipse 98px 192px at 426px 296px, rgba(0,0,0,0.92) 25%, rgba(0,0,0,0.45) 62%, transparent 100%)',
                maskImage:
                  'radial-gradient(ellipse 98px 192px at 426px 296px, rgba(0,0,0,0.92) 25%, rgba(0,0,0,0.45) 62%, transparent 100%)',
              }}
            />
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 13 (v46 preserved on unified 600×800) — XÍCARA MARCADA (Cup 014):
    // Clean oak table staging the actual canonical Cup 014 turnaround without repairing the mark.
    // =====================================================================
    case 'xicara_rachada': {
      const stageScale = lerp(1.38, 1.0, t1 * 0.65 + t2 * 0.35);
      const stageTxPx = lerp(48, 0, t1 * 0.7 + t2 * 0.3);
      const stageTyPx = lerp(-34, 0, t1 * 0.7 + t2 * 0.3);

      // Sharpened turnaround crossfade to avoid prolonged double handles
      const marcadaOpacity = 1 - clamp01((t1 - 0.15) / 0.55);
      const obliquaOpacity = clamp01((t1 - 0.12) / 0.45) * (1 - clamp01((t2 - 0.12) / 0.5));
      const intactaOpacity = clamp01((t2 - 0.15) / 0.55);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-canonical-cup014={!embedded ? 'true' : undefined}
          data-mark-preserved={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `translate(${stageTxPx.toFixed(1)}px, ${stageTyPx.toFixed(1)}px) scale(${stageScale.toFixed(4)})`,
              transformOrigin: '286px 448px',
            }}
          >
            <img
              src={ASSETS.memoria014FundoLimpo}
              alt={embedded ? '' : 'Mesa de carvalho à luz de vela'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.76, 0.96, t1 * 0.45 + t2 * 0.55).toFixed(3)}) contrast(1.06)`,
              }}
            />

            {/* Grounded elliptical saucer shadow in literal 600×800 px */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full bg-black/82 blur-[10px]"
              style={{
                left: '288px',
                top: '548px',
                width: '312px',
                height: '64px',
                transform: 'translate(-50%, -50%)',
              }}
            />

            <div
              data-testid={!embedded ? 'ruptura1-xicara014-turnaround' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: '288px',
                top: '448px',
                width: '348px',
                height: '304px',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <img
                src={ASSETS.xicara014Marcada}
                alt={embedded ? '' : 'Xícara 014 evidenciando a lasca e a fissura na porcelana'}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                style={{ opacity: marcadaOpacity.toFixed(3), filter: 'brightness(0.88) contrast(1.06)' }}
              />
              <img
                src={ASSETS.xicara014Obliqua}
                alt={embedded ? '' : 'Xícara 014 girando em ângulo oblíquo mantendo a marca'}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                style={{ opacity: obliquaOpacity.toFixed(3), filter: 'brightness(0.92) contrast(1.04)' }}
              />
              <img
                src={ASSETS.xicara014Intacta}
                alt={embedded ? '' : 'Xícara 014 inteira continuando a servir café quente sem apagar sua marca'}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                style={{ opacity: intactaOpacity.toFixed(3), filter: 'brightness(0.96) contrast(1.04)' }}
              />
            </div>

            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
              style={{ opacity: (t1 * 0.25 + t2 * 0.55).toFixed(3), filter: 'blur(4px)' }}
            >
              <path
                d="M274 342 C250 278, 306 232, 270 166"
                fill="none"
                stroke="rgba(246, 224, 184, 0.36)"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M308 338 C330 280, 284 234, 316 160"
                fill="none"
                stroke="rgba(236, 206, 158, 0.26)"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 14 (v46 preserved on unified 600×800) — LAMPARINA (Cup 016):
    // Clean cellar steps & wooden shelf + 4 canonical Portal I objects resting underneath
    // the expanding radial lantern darkness mask.
    // =====================================================================
    case 'lamparina': {
      const camScale = lerp(1.05, 1.0, t1 * 0.55 + t2 * 0.45);
      const lightCenterX = lerp(204, 336, t1 * 0.6 + t2 * 0.4);
      const lightCenterY = lerp(416, 336, t1 * 0.6 + t2 * 0.4);
      const innerRx = lerp(108, 540, t1 * 0.46 + t2 * 0.54);
      const innerRy = lerp(128, 660, t1 * 0.46 + t2 * 0.54);
      const midDarkAlpha = lerp(0.95, 0.16, t1 * 0.48 + t2 * 0.52);
      const edgeDarkAlpha = lerp(0.99, 0.56, t1 * 0.42 + t2 * 0.58);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#050403]"
          data-lantern-reveals-existing={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `scale(${camScale.toFixed(4)})`,
              transformOrigin: '324px 368px',
            }}
          >
            <img
              src={ASSETS.memoria016PrateleiraLimpa}
              alt={embedded ? '' : 'Memória da escadaria de pedra úmida e prateleira de madeira do porão'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
            />

            <div
              data-testid={!embedded ? 'ruptura1-lamparina-shelf-vestiges' : undefined}
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
            >
              {/* Upper plank left: Frasco Medo */}
              <div className="absolute flex flex-col items-center" style={{ left: '324px', top: '100px', width: '84px' }}>
                <span aria-hidden="true" className="absolute -bottom-1 h-2.5 w-[92%] rounded-full bg-black/90 blur-[3px]" />
                <img
                  src={ASSETS.frascoEscuroAberto003}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="relative w-full object-contain brightness-[0.86] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
                />
                <span
                  aria-hidden="true"
                  className="relative -mt-4 rounded-[1px] bg-[#e4d2b2]/90 px-1.5 font-serif text-[9px] italic font-semibold text-[#231910]"
                >
                  Medo
                </span>
              </div>

              {/* Upper plank right: Guardanapo com "Não" */}
              <div
                className="absolute"
                style={{
                  left: '444px',
                  top: '164px',
                  width: '90px',
                  transform: 'rotate(11deg) skewY(6deg) scaleY(0.84)',
                }}
              >
                <span aria-hidden="true" className="absolute bottom-0 inset-x-[8%] h-2 rounded-full bg-black/88 blur-[3px]" />
                <svg viewBox="0 0 60 44" aria-hidden="true" className="relative w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.92)]">
                  <path d="M6 12 L48 8 L54 32 L38 30 L32 39 L12 36 Z" fill="#d8cab0" stroke="#7e6344" strokeWidth="1.6" />
                  <text x="27" y="26" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="12" fill="#322215">
                    Não
                  </text>
                </svg>
              </div>

              {/* Lower plank left: Pano escuro dobrado */}
              <div
                className="absolute"
                style={{
                  left: '294px',
                  top: '376px',
                  width: '120px',
                  transform: 'rotate(14deg) skewY(8deg) scaleY(0.7)',
                }}
              >
                <span aria-hidden="true" className="absolute bottom-0 inset-x-[6%] h-2.5 rounded-full bg-black/92 blur-[4px]" />
                <img
                  src={ASSETS.panoSprite}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="relative w-full object-contain brightness-[0.74] sepia-[0.28] drop-shadow-[0_4px_8px_rgba(0,0,0,0.95)]"
                />
              </div>

              {/* Lower plank right: Faca limpa pousada na madeira */}
              <div
                className="absolute"
                style={{
                  left: '414px',
                  top: '444px',
                  width: '144px',
                  transform: 'rotate(14deg)',
                }}
              >
                <span aria-hidden="true" className="absolute bottom-0 inset-x-[8%] h-2 rounded-full bg-black/92 blur-[4px]" />
                <img
                  src={ASSETS.facaLimpa015}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="relative w-full object-contain brightness-[0.86] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
                />
              </div>
            </div>

            {/* Expanding chiaroscuro lantern darkness mask ABOVE room & shelf objects */}
            <div
              aria-hidden="true"
              data-testid={!embedded ? 'ruptura1-lamparina-light-mask' : undefined}
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse ${innerRx.toFixed(1)}px ${innerRy.toFixed(1)}px at ${lightCenterX.toFixed(1)}px ${lightCenterY.toFixed(1)}px, rgba(246, 194, 102, ${(0.18 + t2 * 0.06).toFixed(3)}) 0%, rgba(12, 8, 5, ${midDarkAlpha.toFixed(3)}) 52%, rgba(4, 3, 2, ${edgeDarkAlpha.toFixed(3)}) 100%)`,
              }}
            />
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 5 — GUARDANAPO RASGADO (Cup 005):
    // True material transformation on unified 600×800 canvas:
    // - Prior state: bare dark oak with sticky coffee/sugar puddle (`memoria005FundoAcucar`)
    //   + intact folded cream paper napkin (`guardanapo005Integro`) descending onto the spill.
    // - Moment 1: napkin touches sugar, brown stain wicks through fibers, lateral drag smears
    //   matter across wood, paper resists & tears along soaked fold.
    // - Moment 2: resolves cleanly into `memoria005GuardanapoRasgado` (final torn napkin with
    //   "Não" & soaked paper fragments beside the brass bell).
    // =====================================================================
    case 'guardanapo_rasgado': {
      const camScale = lerp(1.12, 1.0, t1 * 0.45 + t2 * 0.55);
      const camTyPx = lerp(-18, 0, t1 * 0.5 + t2 * 0.5);

      // Moment 0 -> 1: intact napkin descends onto sticky sugar spill (330, 488), then drags/strains
      const touchProgress = clamp01(t1 * 1.25);
      const tearResolve = clamp01((t2 - 0.05) / 0.65);

      const intactOpacity = 1 - tearResolve;
      const napkinX = lerp(248, 326, touchProgress) + lerp(0, 26, clamp01((t1 - 0.45) / 0.55));
      const napkinY = lerp(398, 484, touchProgress) + lerp(0, 14, clamp01((t1 - 0.5) / 0.5));
      const napkinRot = lerp(-16, -5, touchProgress) + lerp(0, 9, clamp01((t1 - 0.55) / 0.45));
      const napkinSkewX = lerp(0, -11, clamp01((t1 - 0.45) / 0.55));
      const soakIntensity = clamp01((t1 - 0.25) / 0.75);
      const tearSeamOpacity = clamp01((t1 - 0.58) / 0.42) * (1 - tearResolve * 0.85);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-material-napkin-tear={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `translate(0px, ${camTyPx.toFixed(1)}px) scale(${camScale.toFixed(4)})`,
              transformOrigin: '320px 490px',
            }}
          >
            {/* Prior state base plate: dark oak planks, brass bell, candle, glistening spilled coffee & sugar — NO torn napkin yet */}
            <img
              src={ASSETS.memoria005FundoAcucar}
              alt={embedded ? '' : 'Mesa de carvalho com café e açúcar pegajoso antes do guardanapo rasgar'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.84, 0.94, t1).toFixed(3)}) contrast(1.06)`,
              }}
            />

            {/* Sticky stain smear spreading on the oak planks during lateral wiping resistance */}
            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
              style={{ opacity: (soakIntensity * (1 - tearResolve * 0.7)).toFixed(3) }}
            >
              <ellipse
                cx={(316 + soakIntensity * 34).toFixed(1)}
                cy="538"
                rx={(104 + soakIntensity * 58).toFixed(1)}
                ry={(34 + soakIntensity * 14).toFixed(1)}
                fill="rgba(54, 24, 9, 0.56)"
                style={{ filter: 'blur(6px)' }}
              />
            </svg>

            {/* Intact folded cream napkin touching sugar, soaking up dark coffee, straining & tearing */}
            <div
              data-testid={!embedded ? 'ruptura1-guardanapo-intact-layer' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: `${napkinX.toFixed(1)}px`,
                top: `${napkinY.toFixed(1)}px`,
                width: '304px',
                height: '240px',
                opacity: intactOpacity.toFixed(3),
                transform: `translate(-50%, -50%) rotate(${napkinRot.toFixed(1)}deg) skewX(${napkinSkewX.toFixed(1)}deg)`,
              }}
            >
              <img
                src={ASSETS.guardanapo005Integro}
                alt={embedded ? '' : 'Guardanapo de papel íntegro ao tocar a mancha de açúcar'}
                draggable={false}
                className="h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.88)]"
                style={{
                  filter: `brightness(${lerp(0.96, 0.84, soakIntensity).toFixed(3)}) sepia(${(0.08 + soakIntensity * 0.34).toFixed(3)})`,
                }}
              />
              {/* Dark wicking stain soaking upward into the paper fibers + tearing stress seam */}
              <svg viewBox="0 0 240 190" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                <ellipse
                  cx="132"
                  cy="128"
                  rx={(36 + soakIntensity * 48).toFixed(1)}
                  ry={(18 + soakIntensity * 26).toFixed(1)}
                  fill="rgba(78, 38, 15, 0.72)"
                  opacity={soakIntensity.toFixed(3)}
                  style={{ filter: 'blur(7px)' }}
                />
                <path
                  d="M92 126 L112 114 L126 125 L146 111 L168 128"
                  fill="none"
                  stroke="rgba(32, 16, 8, 0.86)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={tearSeamOpacity.toFixed(3)}
                />
              </svg>
            </div>

            {/* Final torn pictorial condition (`memoria005GuardanapoRasgado`) with soaked torn fragments & "Não" */}
            <img
              src={ASSETS.memoria005GuardanapoRasgado}
              alt={embedded ? '' : 'Memória do guardanapo rasgado com a palavra Não sobre o açúcar derramado junto à campainha de latão'}
              draggable={false}
              data-testid={!embedded ? 'ruptura1-guardanapo-torn-final' : undefined}
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                opacity: tearResolve.toFixed(3),
                filter: `brightness(${lerp(0.86, 0.96, t2).toFixed(3)}) contrast(1.04)`,
              }}
            />

            {/* Moment 2 warm amber candlelight settling over the torn matter & quiet brass bell */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: (t2 * 0.72).toFixed(3),
                background:
                  'radial-gradient(ellipse 390px 330px at 318px 426px, rgba(232, 184, 108, 0.14) 0%, transparent 72%)',
              }}
            />
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 6 — SAL (Cup 012):
    // Decomposed 600×800 scene using `memoria012FundoLimpo` (oak table, stone wall, chair,
    // diagonal matte coarse salt boundary (50,520)->(590,318), brass candlestick with dark wick,
    // ZERO painted foreground cup & ZERO frozen flame!).
    // - Moment 0: Dark cup approaches the diagonal matte salt line from lower-right.
    // - Moment 1: Cup halts at boundary resistance; dark coffee surface visibly oscillates while
    //   the candle flame trembles & bends sideways under draft.
    // - Moment 2: Oscillation subsides FIRST, then candle flame genuinely straightens into calm
    //   upright stillness; salt remains natural matte mineral (never a glowing barrier).
    // =====================================================================
    case 'sal': {
      const camScale = lerp(1.08, 1.0, t1 * 0.5 + t2 * 0.5);

      // Cup approaches the diagonal salt boundary during M0->M1, then rests cleanly on its side of the salt
      const approachT = clamp01(t1 * 1.18);
      const cupX = lerp(478, 434, approachT);
      const cupY = lerp(552, 508, approachT);
      // Slight tremor while resisting boundary at Moment 1; fully still at Moment 2
      const tremorPhase = Math.sin(p * Math.PI * 10);
      const resistanceIntensity = clamp01(t1 * 1.3) * (1 - clamp01(t2 * 1.35));
      const cupJitterX = tremorPhase * resistanceIntensity * 2.2;

      // Liquid oscillation peaks at Moment 1 and subsides BEFORE flame finishes straightening
      const rippleOpacity = (1 - clamp01(t2 * 1.45)) * lerp(0.55, 0.92, t1);
      const rippleScale = 1 + Math.sin(p * Math.PI * 8) * 0.06 * resistanceIntensity;

      // Flame genuinely shifts from tilted draft (-22deg, flickering) to steady upright calm (0deg) AFTER liquid stabilizes
      const flameCalmT = clamp01((t2 - 0.18) / 0.82);
      const flameTiltDeg = lerp(-21, 0, flameCalmT) + tremorPhase * (1 - flameCalmT) * 3.8;
      const flameStretchY = lerp(1.16, 1.0, flameCalmT) + Math.cos(p * Math.PI * 9) * (1 - flameCalmT) * 0.06;
      const flameHaloShiftX = lerp(-18, 0, flameCalmT);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-decomposed-salt-flame={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `scale(${camScale.toFixed(4)})`,
              transformOrigin: '320px 440px',
            }}
          >
            {/* Clean decomposed 600×800 plate: stone wall, oak planks, brass candlestick (no flame), matte diagonal salt line (no cup) */}
            <img
              src={ASSETS.memoria012FundoLimpo}
              alt={embedded ? '' : 'Memória da linha de sal mineral sobre a mesa diante do castiçal de latão'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.80, 0.96, t1 * 0.4 + t2 * 0.6).toFixed(3)}) contrast(${lerp(1.12, 1.04, t2).toFixed(3)})`,
              }}
            />

            {/* Reactive candlelight cast onto wall & oak shifting cleanly with flame tilt -> upright stillness */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 220px 230px at ${(306 + flameHaloShiftX).toFixed(1)}px 206px, rgba(246, 188, 92, ${lerp(0.24, 0.34, flameCalmT).toFixed(3)}) 0%, rgba(214, 134, 48, 0.10) 44%, transparent 78%)`,
              }}
            />

            {/* Decomposed stoneware cup approaching and resting before the diagonal matte salt line */}
            <div
              data-testid={!embedded ? 'ruptura1-sal-cup' : undefined}
              className="pointer-events-none absolute"
              style={{
                left: `${(cupX + cupJitterX).toFixed(1)}px`,
                top: `${cupY.toFixed(1)}px`,
                width: '218px',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] bottom-[4%] h-7 rounded-full bg-black/84 blur-[8px]"
              />
              <img
                src={ASSETS.xicara}
                alt={embedded ? '' : 'Xícara escura diante da linha de sal'}
                draggable={false}
                className="relative w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.92)]"
                style={{
                  filter: `brightness(${lerp(0.84, 0.96, t2).toFixed(3)}) contrast(1.06)`,
                }}
              />
            </div>

            {/* Live coffee surface oscillations & genuinely reactive candle flame anchored to wick (306, 214) */}
            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
            >
              <defs>
                <radialGradient id={`flameOuter012_${embedded ? 'emb' : 'main'}`} cx="50%" cy="62%" r="54%">
                  <stop offset="0%" stopColor="rgba(255, 248, 224, 0.98)" />
                  <stop offset="38%" stopColor="rgba(250, 202, 102, 0.94)" />
                  <stop offset="76%" stopColor="rgba(218, 118, 36, 0.68)" />
                  <stop offset="100%" stopColor="rgba(186, 76, 18, 0)" />
                </radialGradient>
              </defs>

              {/* Liquid oscillation rings locked directly onto the moving cup's dark coffee surface */}
              <g
                opacity={rippleOpacity.toFixed(3)}
                style={{
                  transformOrigin: `${(cupX + cupJitterX).toFixed(1)}px ${(cupY - 30).toFixed(1)}px`,
                  transform: `scale(${rippleScale.toFixed(4)})`,
                }}
              >
                <ellipse
                  cx={(cupX + cupJitterX).toFixed(1)}
                  cy={(cupY - 30).toFixed(1)}
                  rx="48"
                  ry="14"
                  fill="none"
                  stroke="rgba(232, 198, 144, 0.48)"
                  strokeWidth="2.1"
                  strokeDasharray="9 7"
                />
                <ellipse
                  cx={(cupX + cupJitterX).toFixed(1)}
                  cy={(cupY - 30).toFixed(1)}
                  rx="28"
                  ry="8"
                  fill="none"
                  stroke="rgba(244, 216, 168, 0.36)"
                  strokeWidth="1.6"
                  strokeDasharray="6 6"
                />
              </g>

              {/* Actual dynamic candle flame rooted at the candle wick (306, 215): bent & restless -> upright calm */}
              <g
                data-testid={!embedded ? 'ruptura1-sal-flame' : undefined}
                style={{
                  transformOrigin: '306px 215px',
                  transform: `rotate(${flameTiltDeg.toFixed(2)}deg) scaleY(${flameStretchY.toFixed(3)})`,
                }}
              >
                <ellipse cx="306" cy="186" rx="22" ry="36" fill={`url(#flameOuter012_${embedded ? 'emb' : 'main'})`} opacity="0.72" />
                <path
                  d="M306 156 C315 174, 319 194, 313 209 C310 215, 302 215, 299 209 C293 194, 297 174, 306 156 Z"
                  fill="rgba(248, 186, 82, 0.94)"
                />
                <path
                  d="M306 171 C311 183, 313 196, 309 207 C307 211, 305 211, 303 207 C299 196, 301 183, 306 171 Z"
                  fill="rgba(255, 250, 232, 0.96)"
                />
              </g>
            </svg>
          </div>
        </div>
      );
    }

    // =====================================================================
    // ITEM 7 — GOTA DE CAFÉ (Cup 004):
    // Preserves `memoria004GotaCafe` on the exact 600×800 canvas.
    // Manifests the ACTUAL Cup 004 comparative recognition relationship across both exact
    // elliptical coffee surfaces:
    // - Left foreground cup surface: cx=178, cy=447, rx=84, ry=23 (rim drop at 132, 492)
    // - Right background cup surface: cx=415, cy=380, rx=72, ry=19 (beside empty adult chair)
    // Progresses from guarded distance/contrast (M0) -> comparative warmth & rim drop gleam (M1)
    // -> shared recognizable human trait emerging coherently in BOTH dark coffee surfaces (M2).
    // =====================================================================
    case 'gota_cafe': {
      const camScale = lerp(1.07, 1.0, t1 * 0.5 + t2 * 0.5);
      const distanceFaceOpacity = lerp(0.54, 0.14, t1 * 0.65 + t2 * 0.35);
      const sharedRecognitionOpacity = clamp01((t1 - 0.18) / 0.82) * 0.42 + t2 * 0.38;
      const dropHighlightOpacity = lerp(0.32, 0.94, t1 * 0.6 + t2 * 0.4);

      return (
        <div
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
          data-comparative-recognition={!embedded ? 'true' : undefined}
        >
          <div
            className="relative h-[800px] w-[600px]"
            style={{
              transform: `scale(${camScale.toFixed(4)})`,
              transformOrigin: '296px 432px',
            }}
          >
            <img
              src={ASSETS.memoria004GotaCafe}
              alt={embedded ? '' : 'Memória das duas xícaras escuras e da gota de café brilhando sobre a borda'}
              draggable={false}
              className="absolute inset-0 h-[800px] w-[600px] object-fill"
              style={{
                filter: `brightness(${lerp(0.74, 0.96, t1 * 0.45 + t2 * 0.55).toFixed(3)}) contrast(${lerp(1.14, 1.04, t2).toFixed(3)})`,
              }}
            />

            {/* Left foreground cup coffee meniscus (verified exact 600×800 ellipse: cx=178, cy=447, 168×46) */}
            <div
              data-testid={!embedded ? 'ruptura1-gota-left-surface' : undefined}
              className="pointer-events-none absolute overflow-hidden rounded-full"
              style={{
                left: '178px',
                top: '447px',
                width: '164px',
                height: '44px',
                transform: 'translate(-50%, -50%)',
                boxShadow: 'inset 0 0 12px rgba(8, 5, 3, 0.95)',
              }}
            >
              <img
                src={ASSETS.reflexo004Rosto1}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover brightness-[0.76] contrast-[1.12] saturate-[0.72]"
                style={{ opacity: distanceFaceOpacity.toFixed(3) }}
              />
              <img
                src={ASSETS.reflexo004TracoProprio}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover sepia-[0.34] brightness-[0.84]"
                style={{ opacity: (sharedRecognitionOpacity * 0.88).toFixed(3) }}
              />
            </div>

            {/* Right background cup coffee meniscus (verified exact 600×800 ellipse: cx=415, cy=380, 144×38) */}
            <div
              data-testid={!embedded ? 'ruptura1-gota-right-surface' : undefined}
              className="pointer-events-none absolute overflow-hidden rounded-full"
              style={{
                left: '415px',
                top: '380px',
                width: '142px',
                height: '38px',
                transform: 'translate(-50%, -50%)',
                boxShadow: 'inset 0 0 12px rgba(8, 5, 3, 0.95)',
              }}
            >
              <img
                src={ASSETS.reflexo004Rosto2}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover brightness-[0.72] contrast-[1.15] hue-rotate-[-12deg]"
                style={{ opacity: distanceFaceOpacity.toFixed(3) }}
              />
              <img
                src={ASSETS.reflexo004TracoProprio}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover sepia-[0.34] brightness-[0.86]"
                style={{ opacity: sharedRecognitionOpacity.toFixed(3) }}
              />
            </div>

            {/* Subtle optical link between both dark coffee surfaces & glistening foreground rim drop (132, 492) */}
            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
            >
              {/* Soft elliptical warm sheen uniting both surfaces during recognition */}
              <ellipse
                cx="178"
                cy="447"
                rx="82"
                ry="22"
                fill="none"
                stroke="rgba(232, 186, 114, 0.32)"
                strokeWidth="1.6"
                opacity={sharedRecognitionOpacity.toFixed(3)}
              />
              <ellipse
                cx="415"
                cy="380"
                rx="70"
                ry="19"
                fill="none"
                stroke="rgba(232, 186, 114, 0.30)"
                strokeWidth="1.5"
                opacity={sharedRecognitionOpacity.toFixed(3)}
              />
              {/* Specular amber catchlight on the exact hanging coffee drop at (132, 492) */}
              <circle
                cx="132"
                cy="492"
                r="5.5"
                fill="rgba(246, 206, 134, 0.36)"
                opacity={dropHighlightOpacity.toFixed(3)}
              />
              <circle
                cx="131"
                cy="490"
                r="2.1"
                fill="rgba(255, 240, 208, 0.85)"
                opacity={dropHighlightOpacity.toFixed(3)}
              />
            </svg>
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}

/**
 * Maps each of the 7 Silence montage fragments (BLOCO I — Item 8) to the ACTUAL decomposed
 * live memory composition & moment slice rather than bare clean backgrounds:
 * 1. escada -> cellar staircase emerging under quiet lantern warmth
 * 2. contencao -> Cup 015 single dark cup held taut by braided hemp cord to carved chair
 * 3. nome -> Cup 003 chalkboard "Medo" & wrapped amber bottle label emerging
 * 4. marca -> Cup 014 canonical marked porcelain showing chip & crack
 * 5. ausencia -> Cup 009 empty carved adult chair before served steaming cup
 * 6. possibilidade -> Cup 015 SAME dark cup freed onto open oak planks with severed cord
 * 7. luz -> Cup 002 burgundy cloth filtering harsh glare to reveal calm reflection
 */
function renderSilenceFragmentComposition(
  fragmentId: SilenceFragmentId,
  localP: number,
  sealed: boolean
): React.ReactNode {
  const lp = clamp01(localP);
  switch (fragmentId) {
    case 'escada':
      return renderMemoryCanvas600x800('lamparina', {
        p: lerp(0.18, 0.44, lp),
        t1: lerp(0.24, 0.62, lp),
        t2: lerp(0.0, 0.16, lp),
        sealed,
        embedded: true,
      });
    case 'contencao':
      return renderMemoryCanvas600x800('faca_limpa', {
        p: lerp(0.08, 0.42, lp),
        t1: lerp(0.1, 0.72, lp),
        t2: 0,
        sealed,
        embedded: true,
      });
    case 'nome':
      return renderMemoryCanvas600x800('frasco_medo', {
        p: lerp(0.36, 0.82, lp),
        t1: lerp(0.55, 1.0, lp),
        t2: lerp(0.15, 0.65, lp),
        sealed,
        embedded: true,
      });
    case 'marca':
      return renderMemoryCanvas600x800('xicara_rachada', {
        p: lerp(0.1, 0.56, lp),
        t1: lerp(0.05, 0.68, lp),
        t2: lerp(0.0, 0.18, lp),
        sealed,
        embedded: true,
      });
    case 'ausencia':
      return renderMemoryCanvas600x800('cadeira_vazia', {
        p: lerp(0.45, 0.94, lp),
        t1: lerp(0.75, 1.0, lp),
        t2: lerp(0.3, 0.92, lp),
        sealed,
        embedded: true,
      });
    case 'possibilidade':
      return renderMemoryCanvas600x800('faca_limpa', {
        p: lerp(0.62, 1.0, lp),
        t1: 1,
        t2: lerp(0.48, 1.0, lp),
        sealed,
        embedded: true,
      });
    case 'luz':
    default:
      return renderMemoryCanvas600x800('pano_escuro', {
        p: lerp(0.42, 1.0, lp),
        t1: lerp(0.72, 1.0, lp),
        t2: lerp(0.25, 1.0, lp),
        sealed,
        embedded: true,
      });
  }
}

/**
 * BLOCO I (Items 1–8):
 * Unified 600×800 mirror composition canvas rendered strictly INSIDE the painted antique
 * mirror glass of `espelho_porao_r1.webp`.
 *
 * Computes ONE single cover transform (`computeMirrorCanvasCoverTransform`) from the
 * measured mirror glass rect to the canonical 600×800 coordinate plane so ALL plates,
 * sprites, masks, shadows, reflections, chalk strokes, cords, and lantern beams remain
 * locked in 1:1 registration across every viewport and zoom level.
 */
export const Ruptura1MirrorMemory: React.FC<Ruptura1MirrorMemoryProps> = ({
  objectId,
  sealed,
  moment,
  progress,
  moment0To1,
  moment1To2,
  transitionMs,
  paused,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Deterministic fallback matching the 16:9 painted glass aspect ratio (380.8×549) prior to layout measurement
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 381, h: 549 });

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      setBoxSize({ w: rect.width, h: rect.height });
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w > 4 && h > 4) {
        setBoxSize((prev) =>
          Math.abs(prev.w - w) < 0.5 && Math.abs(prev.h - h) < 0.5 ? prev : { w, h }
        );
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cover = computeMirrorCanvasCoverTransform(
    boxSize.w,
    boxSize.h,
    MIRROR_CANVAS_WIDTH,
    MIRROR_CANVAS_HEIGHT
  );

  const spec = resolveRuptura1MirrorMemorySpec(objectId);
  const p = clamp01(progress ?? (moment === 2 ? 1 : moment === 1 ? 0.5 : 0));
  const t1 = clamp01(moment0To1 ?? (moment >= 1 ? 1 : 0));
  const t2 = clamp01(moment1To2 ?? (moment >= 2 ? 1 : 0));
  const activeMomentStage = spec.momentStages[moment];
  const isReducedMotionSettled = transitionMs === 0 && p >= 0.99;

  const renderUnified600x800Scene = (): React.ReactNode => {
    if (objectId === 'silencio' || !(objectId in {
      faca_limpa: 1,
      frasco_medo: 1,
      pano_escuro: 1,
      cadeira_vazia: 1,
      xicara_rachada: 1,
      lamparina: 1,
      guardanapo_rasgado: 1,
      sal: 1,
      gota_cafe: 1,
    })) {
      const seq = resolveSilenceMirrorSequence(moment);
      const montage = evaluateSilenceMontageTimeline(p);
      const synthesisAlpha = isReducedMotionSettled ? 1 : montage.synthesisWeight;

      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id="silencio"
          data-mirror-moment={moment}
          data-mirror-progress={p.toFixed(3)}
          data-mirror-stage={activeMomentStage}
          data-silence-stage={seq.stageName}
          data-silence-fragment={montage.activeFragmentId}
          data-silence-visible-count={montage.simultaneousVisibleCount}
          data-silence-live-compositions="true"
          data-silence-synthesis={synthesisAlpha > 0.1 ? 'true' : 'false'}
          data-relational-composition={spec.compositionId}
          data-decomposed-layers="true"
          data-pictorial-silence="true"
          className="relative h-[800px] w-[600px] overflow-hidden bg-[#060504]"
        >
          {/* Deep velvet stillness base warming gently across the 7 lived fragments */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 460px 560px at 300px 384px, rgba(226, 178, 102, ${(0.08 + p * 0.16).toFixed(3)}) 0%, rgba(18, 13, 9, 0.64) 56%, rgba(5, 4, 3, 0.96) 100%)`,
            }}
          />

          {/* 7 sequential fragments reusing the ACTUAL decomposed live memory compositions */}
          {!isReducedMotionSettled &&
            SILENCE_MONTAGE_FRAGMENTS.map((frag) => {
              const frame = montage.fragments[frag.id];
              if (!frame || frame.opacity <= 0.005) return null;
              const innerStop = Math.max(12, frame.aperturePct * 0.58);
              const outerStop = Math.min(100, frame.aperturePct);
              const fxPx = Math.round((frag.focusX / 100) * 600);
              const fyPx = Math.round((frag.focusY / 100) * 800);
              const mask = `radial-gradient(circle at ${fxPx}px ${fyPx}px, rgba(0,0,0,1) 0%, rgba(0,0,0,0.90) ${innerStop.toFixed(1)}%, rgba(0,0,0,0) ${outerStop.toFixed(1)}%)`;

              return (
                <div
                  key={frag.id}
                  data-silence-layer={frag.id}
                  aria-hidden={frag.id !== montage.activeFragmentId}
                  className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
                  style={{
                    opacity: (frame.opacity * (frag.id === 'luz' ? 0.94 : 0.9)).toFixed(3),
                    transform: `scale(${frame.scale.toFixed(4)})`,
                    transformOrigin: `${fxPx}px ${fyPx}px`,
                    WebkitMaskImage: mask,
                    maskImage: mask,
                  }}
                >
                  {renderSilenceFragmentComposition(frag.id, frame.localProgress, sealed)}
                </div>
              );
            })}

          {/* Culminating visual synthesis (and reducedMotion equivalent): calm filtered light uniting chair, freed cup & warmth — NEVER a crowded collage */}
          {synthesisAlpha > 0.01 && (
            <div
              data-testid="ruptura1-silence-synthesis"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
              style={{ opacity: synthesisAlpha.toFixed(3) }}
            >
              {/* Warm filtered candlelit base with cup & spoon */}
              <img
                src={ASSETS.memoria002FundoLimpo}
                alt="Síntese silenciosa: a xícara, a mesa e a luz filtrada em calma"
                draggable={false}
                className="absolute inset-0 h-[800px] w-[600px] object-fill"
                style={{ filter: `brightness(${sealed ? 0.92 : 0.88}) contrast(1.04) sepia(0.12)` }}
              />
              {/* Quiet echo of the prepared adult chair in the upper-left shadow */}
              <img
                src={ASSETS.memoria009FundoLimpo}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 h-[800px] w-[600px] object-fill"
                style={{
                  opacity: 0.34,
                  WebkitMaskImage:
                    'radial-gradient(ellipse 260px 300px at 176px 266px, rgba(0,0,0,0.9) 24%, transparent 86%)',
                  maskImage:
                    'radial-gradient(ellipse 260px 300px at 176px 266px, rgba(0,0,0,0.9) 24%, transparent 86%)',
                }}
              />
              {/* Calm settled reflection inside the dark coffee meniscus (318, 372) */}
              <div
                aria-hidden="true"
                className="absolute overflow-hidden rounded-full"
                style={{
                  left: '318px',
                  top: '372px',
                  width: '142px',
                  height: '42px',
                  transform: 'translate(-50%, -50%)',
                  opacity: 0.72,
                  boxShadow: 'inset 0 0 12px rgba(10, 6, 4, 0.94)',
                }}
              >
                <img
                  src={ASSETS.reflexoAssentado002}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover opacity-86 sepia-[0.22]"
                />
              </div>
              {/* Discreet folded burgundy cloth resting on lower-left oak */}
              <img
                src={ASSETS.panoSprite}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute object-contain brightness-[0.76] sepia-[0.22] drop-shadow-[0_10px_18px_rgba(0,0,0,0.92)]"
                style={{
                  left: '144px',
                  top: '672px',
                  width: '198px',
                  transform: 'translate(-50%, -50%) rotate(-6deg)',
                  opacity: 0.86,
                }}
              />
              {/* Gentle warm amber hush uniting the final stillness */}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 400px 380px at 310px 388px, rgba(238, 192, 114, 0.14) 0%, rgba(12, 9, 7, 0.24) 68%, rgba(4, 3, 2, 0.66) 100%)',
                }}
              />
            </div>
          )}

          {/* Opening contemplative spark before the 7 lived fragments unfold */}
          {!isReducedMotionSettled && p < 0.14 && (
            <svg
              viewBox="0 0 600 800"
              width="600"
              height="800"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-[800px] w-[600px]"
              style={{ opacity: ((1 - p / 0.14) * 0.56).toFixed(3) }}
            >
              <circle cx="300" cy="370" r="9" fill="rgba(248, 214, 146, 0.85)" />
              <ellipse cx="300" cy="390" rx="112" ry="172" fill="none" stroke="rgba(222, 196, 152, 0.26)" strokeWidth="2.8" />
            </svg>
          )}
        </div>
      );
    }

    return (
      <div
        data-testid="ruptura1-mirror-manifestation"
        data-manifest-id={objectId}
        data-mirror-moment={moment}
        data-mirror-progress={p.toFixed(3)}
        data-mirror-stage={activeMomentStage}
        data-relational-composition={spec.compositionId}
        data-decomposed-layers="true"
        className="relative h-[800px] w-[600px] overflow-hidden bg-[#0a0806]"
      >
        {renderMemoryCanvas600x800(objectId, { p, t1, t2, sealed })}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      data-transition-ms={paused ? 0 : Math.max(0, transitionMs)}
      data-mirror-progress={p.toFixed(3)}
      data-mirror-glass-integrated="true"
      data-unified-canvas="600x800"
      data-canvas-scale={cover.scale.toFixed(4)}
      className="relative h-full w-full overflow-hidden bg-[#060504]"
    >
      {/* SINGLE unified 600×800 internal coordinate plane scaled uniformly into the painted mirror glass */}
      <div
        data-testid="ruptura1-mirror-unified-600x800"
        style={{
          position: 'absolute',
          left: `${cover.offsetX}px`,
          top: `${cover.offsetY}px`,
          width: `${MIRROR_CANVAS_WIDTH}px`,
          height: `${MIRROR_CANVAS_HEIGHT}px`,
          transform: `scale(${cover.scale})`,
          transformOrigin: '0 0',
        }}
      >
        {renderUnified600x800Scene()}
      </div>

      {/* Authentic antique mirror glass integration layer: depth, residual darkness, oblique reflections, and candle catchlight */}
      <div
        aria-hidden="true"
        data-testid="ruptura1-mirror-glass-optics"
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: sealed
            ? 'inset 0 0 28px rgba(4, 3, 2, 0.86), inset 0 0 8px rgba(0, 0, 0, 0.92), inset 0 0 42px rgba(226, 178, 98, 0.12)'
            : 'inset 0 0 30px rgba(4, 3, 2, 0.90), inset 0 0 9px rgba(0, 0, 0, 0.94)',
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(126deg, rgba(244, 228, 198, 0.09) 0%, rgba(244, 228, 198, 0.02) 22%, transparent 34%, rgba(232, 216, 188, 0.05) 52%, transparent 64%, rgba(10, 8, 7, 0.22) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 66% at 50% 48%, transparent 48%, rgba(8, 6, 5, 0.48) 84%, rgba(4, 3, 3, 0.78) 100%), radial-gradient(circle at 12% 78%, rgba(238, 184, 96, 0.14) 0%, transparent 46%)',
          }}
        />
      </div>
    </div>
  );
};
