import React from 'react';
import { ASSETS } from '../../game/assets';
import { Cup004CorrespondenceEvaluation } from '../../game/progressiveHintsHelpers';

export interface Cup004SharedEyebrowTraceProps {
  /** Unique SVG clipPath ID for this cup's dark coffee meniscus */
  clipId: string;
  /** Meniscus ellipse coordinates inside the parent SVG viewBox */
  meniscus: { cx: number; cy: number; rx: number; ry: number };
  /** Logical tabletop Y position (250..545) driving natural perspective scale & foreshortening */
  cupLogicalY: number;
  /** Live spatial correspondence evaluation shared by both cups */
  correspondence: Cup004CorrespondenceEvaluation;
  /** True when rendered on the second cup (preserves distinct envy face while integrating the shared brow trace) */
  isSecondCup: boolean;
  /** True once comparison has been discovered — traits remain belonging to each surface even when separated */
  cupsCompared: boolean;
  /** Disables CSS transitions during active pointer dragging for crisp direct manipulation */
  isDragging?: boolean;
  /** Optional reduced-motion flag */
  reducedMotion?: boolean;
}

/**
 * Dedicated shared pictorial eyebrow reflection layer for Cup 004 (Part V — Items 36–40).
 * - Preserves distinct facial identities on each cup (never morphs the second face into the first):
 *   * Player cup shows the protagonist's own reflection (`reflexo_002_tenso.jpg`).
 *   * Second cup keeps its distinct face (`reflexo_004_rosto2.jpg`) with the protagonist's
 *     unmistakable tense eyebrow ridge integrated anatomically into its upper brow geometry.
 * - Separates trace existence from comparison quality: once `canRevealFamiliarTrace` holds,
 *   the familiar eyebrow trace stays clearly present on each cup individually even when separated;
 *   bringing the cups side-by-side at matching depth aligns perspective scale and refines sharpness.
 * - Never renders during disdain (phase 1) or envy (phase 2), and never fabricates on an empty cup.
 */
export const Cup004SharedEyebrowTrace: React.FC<Cup004SharedEyebrowTraceProps> = ({
  clipId,
  meniscus,
  cupLogicalY,
  correspondence,
  isSecondCup,
  cupsCompared,
  isDragging = false,
  reducedMotion = false,
}) => {
  if (!correspondence.canRevealFamiliarTrace) return null;
  if (!isSecondCup && !correspondence.hasObservableLiquid) return null;

  const { cx, cy, rx, ry } = meniscus;
  const stillness = isSecondCup
    ? Math.max(0.38, correspondence.surfaceStillness || 1)
    : correspondence.surfaceStillness;
  const clarity = correspondence.comparisonClarity;

  // Perspective scale & foreshortening coupled to tabletop depth y in [250..545]
  const depthNorm = Math.max(0, Math.min(1, (cupLogicalY - 250) / (545 - 250)));
  const perspectiveScaleX = Number((0.91 + depthNorm * 0.16).toFixed(3));
  const perspectiveScaleY = Number((0.88 + depthNorm * 0.2).toFixed(3));

  // Ripple softness: crisp when calm, gently fragmented/blurred while liquid moves;
  // separation only adds a very subtle peripheral softness (never erases the trace!)
  const rippleInstability = Math.max(0, 1 - stillness);
  const blurPx = Number((rippleInstability * 1.75 + (1 - clarity) * 0.28).toFixed(2));
  const rippleSpreadX = Number((1 + rippleInstability * 0.07).toFixed(3));

  // Item 39: Individual trace presence belongs permanently to each cup's dark coffee once phase 3 begins,
  // independent of whether the other cup is currently nearby.
  const baseFaceOpacity = Number(
    Math.min(0.86, (isSecondCup ? 0.64 : 0.62) + stillness * 0.20).toFixed(2)
  );
  const browIntegrationOpacity = Number(
    Math.min(
      0.94,
      ((cupsCompared ? 0.66 : 0.60) + clarity * 0.28) * (0.68 + stillness * 0.32)
    ).toFixed(2)
  );
  const browStrokeOpacity = Number(
    Math.min(
      0.90,
      Math.max(0.46, (cupsCompared ? 0.62 : 0.56) + clarity * 0.28 - rippleInstability * 0.24)
    ).toFixed(2)
  );

  // Normalized portrait framing inside the meniscus ellipse
  const imgW = rx * 2.18;
  const imgH = ry * 4.85;
  const imgX = cx - imgW / 2;
  const imgY = cy - imgH * 0.5;
  const vignetteGradId = `${clipId}_vignette`;
  const browFeatheredMaskId = `${clipId}_brow_feather_mask`;
  const browFeatheredGradId = `${clipId}_brow_feather_grad`;

  // Subtle anatomical adaptation per distinct face (Item 37):
  // Second face has slightly narrower eye spacing & gentle leftward head tilt while keeping the exact shared brow tension.
  const secondFaceTiltDeg = isSecondCup ? -2.2 : 0;
  const browSpanScaleX = isSecondCup ? 0.94 : 1.0;
  const browOffsetY = isSecondCup ? -ry * 0.06 : 0;

  return (
    <g
      clipPath={`url(#${clipId})`}
      data-testid={isSecondCup ? 'shared-eyebrow-second-cup-004' : 'shared-eyebrow-player-cup-004'}
      data-eyebrow-identity="protagonist_brow_004"
      data-distinct-face={isSecondCup ? 'envy_with_familiar_brow' : 'protagonist_own_reflection'}
      data-trace-persistent="true"
      data-depth-scale={perspectiveScaleX}
      data-stillness={stillness.toFixed(2)}
      data-comparison-clarity={clarity.toFixed(2)}
    >
      <defs>
        <radialGradient id={vignetteGradId} cx="50%" cy="46%" r="54%">
          <stop offset="52%" stopColor="#120905" stopOpacity="0" />
          <stop offset="84%" stopColor="#120905" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#0D0603" stopOpacity="0.82" />
        </radialGradient>
        {/* Soft anatomical upper-brow mask so only the protagonist's eyebrow ridge integrates into the second distinct face */}
        <radialGradient id={browFeatheredGradId} cx="50%" cy="44%" r="48%">
          <stop offset="0%" stopColor="white" stopOpacity="0.96" />
          <stop offset="58%" stopColor="white" stopOpacity="0.72" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={browFeatheredMaskId}>
          <rect x={cx - rx * 1.2} y={cy - ry * 1.2} width={rx * 2.4} height={ry * 2.4} fill="black" />
          <ellipse
            cx={cx}
            cy={cy - ry * 0.10 + browOffsetY}
            rx={rx * 0.66}
            ry={ry * 0.34}
            fill={`url(#${browFeatheredGradId})`}
          />
        </mask>
      </defs>

      {/* Primary distinct portrait in each cup: NEVER morphed into one identical face (Item 36) */}
      <image
        data-testid={isSecondCup ? 'cup004-second-distinct-face' : 'cup004-player-distinct-face'}
        href={isSecondCup ? ASSETS.reflexo004Rosto2 : ASSETS.reflexo004TracoProprio}
        x={imgX}
        y={imgY}
        width={imgW}
        height={imgH}
        preserveAspectRatio="xMidYMid slice"
        opacity={baseFaceOpacity}
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          transform: `scale(${(perspectiveScaleX * rippleSpreadX).toFixed(3)}, ${perspectiveScaleY})`,
          filter: isSecondCup
            ? `sepia(0.32) contrast(${(1.08 + clarity * 0.08).toFixed(2)}) brightness(${(0.74 + clarity * 0.08).toFixed(2)}) blur(${blurPx}px)`
            : `sepia(0.38) contrast(${(1.08 + clarity * 0.10).toFixed(2)}) brightness(${(0.72 + clarity * 0.10).toFixed(2)}) blur(${blurPx}px)`,
          transition:
            isDragging || reducedMotion
              ? 'none'
              : 'opacity 280ms ease-out, filter 280ms ease-out, transform 240ms ease-out',
        }}
      />

      {/* On the second distinct face, feather ONLY the protagonist's eyebrow ridge region into the upper brow anatomy (Item 37) */}
      {isSecondCup && (
        <g
          mask={`url(#${browFeatheredMaskId})`}
          opacity={browIntegrationOpacity}
          style={{
            transformOrigin: `${cx}px ${cy}px`,
            transform: `scale(${(perspectiveScaleX * rippleSpreadX * browSpanScaleX).toFixed(3)}, ${perspectiveScaleY}) rotate(${secondFaceTiltDeg}deg)`,
            transition:
              isDragging || reducedMotion
                ? 'none'
                : 'opacity 280ms ease-out, transform 240ms ease-out',
          }}
        >
          <image
            href={ASSETS.reflexo004TracoProprio}
            x={imgX}
            y={imgY + browOffsetY}
            width={imgW}
            height={imgH}
            preserveAspectRatio="xMidYMid slice"
            style={{
              filter: `sepia(0.34) contrast(${(1.12 + clarity * 0.12).toFixed(2)}) brightness(${(0.76 + clarity * 0.10).toFixed(2)}) blur(${blurPx}px)`,
            }}
          />
        </g>
      )}

      {/* Anatomically adapted shared eyebrow signature ("a linha tensa das suas próprias sobrancelhas")
          — persistently legible on each cup individually, refined in simultaneous alignment when brought together */}
      <g
        data-testid={isSecondCup ? 'cup004-second-brow-signature' : 'cup004-player-brow-signature'}
        opacity={browStrokeOpacity}
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          transform: `translate(0px, ${browOffsetY.toFixed(2)}px) scale(${(perspectiveScaleX * rippleSpreadX * browSpanScaleX).toFixed(3)}, ${perspectiveScaleY}) rotate(${secondFaceTiltDeg}deg)`,
          filter: blurPx > 0.35 ? `blur(${(blurPx * 0.48).toFixed(2)}px)` : 'none',
          transition:
            isDragging || reducedMotion
              ? 'none'
              : 'opacity 280ms ease-out, transform 240ms ease-out',
        }}
      >
        {/* Left eyebrow arch with distinctive inner tension inflection */}
        <path
          d={`M ${(cx - rx * 0.56).toFixed(1)} ${(cy - ry * 0.04).toFixed(1)} Q ${(cx - rx * 0.30).toFixed(1)} ${(cy - ry * (isSecondCup ? 0.33 : 0.36)).toFixed(1)}, ${(cx - rx * 0.09).toFixed(1)} ${(cy - ry * 0.06).toFixed(1)}`}
          fill="none"
          stroke={isSecondCup ? '#D8B683' : '#DFBE8B'}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.88"
        />
        {/* Right eyebrow arch carrying the unmistakable twin contour */}
        <path
          d={`M ${(cx + rx * 0.09).toFixed(1)} ${(cy - ry * 0.06).toFixed(1)} Q ${(cx + rx * 0.30).toFixed(1)} ${(cy - ry * (isSecondCup ? 0.34 : 0.36)).toFixed(1)}, ${(cx + rx * 0.56).toFixed(1)} ${(cy - ry * 0.04).toFixed(1)}`}
          fill="none"
          stroke={isSecondCup ? '#D8B683' : '#DFBE8B'}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.88"
        />
        {/* Glabella vertical tension furrow shared identically across both faces */}
        <path
          d={`M ${(cx - rx * 0.04).toFixed(1)} ${(cy - ry * 0.14).toFixed(1)} L ${(cx - rx * 0.02).toFixed(1)} ${(cy + ry * 0.14).toFixed(1)} M ${(cx + rx * 0.04).toFixed(1)} ${(cy - ry * 0.14).toFixed(1)} L ${(cx + rx * 0.02).toFixed(1)} ${(cy + ry * 0.14).toFixed(1)}`}
          fill="none"
          stroke="#C29A67"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.68"
        />
      </g>

      {/* Curved dark-espresso meniscus vignette so reflection sits inside liquid rather than floating over rim */}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${vignetteGradId})`} />

      {/* Gentle surface warmth & rim sheen responding continuously to live spatial correspondence */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx * 0.88}
        ry={ry * 0.82}
        fill={`rgba(196,148,88,${(0.03 + clarity * 0.09).toFixed(3)})`}
        style={{
          transition: isDragging || reducedMotion ? 'none' : 'fill 300ms ease-out',
        }}
      />

      {/* Subtle ripple rings visible whenever the liquid surface is still settling */}
      {rippleInstability > 0.18 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx * 0.78}
          ry={ry * 0.68}
          fill="none"
          stroke="#DFBE8B"
          strokeWidth="0.85"
          strokeDasharray="6 4"
          opacity={Number(Math.min(0.55, rippleInstability * 0.68).toFixed(2))}
        />
      )}

      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={`rgba(216,181,121,${(0.18 + clarity * 0.30).toFixed(2)})`}
        strokeWidth="0.9"
      />
    </g>
  );
};
