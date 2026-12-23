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
  /** True when rendered on the second cup (fades residual strange face as correspondence clarifies) */
  isSecondCup: boolean;
  /** True once comparison has been discovered — traits remain belonging to each surface even when separated */
  cupsCompared: boolean;
  /** Disables CSS transitions during active pointer dragging for crisp direct manipulation */
  isDragging?: boolean;
  /** Optional reduced-motion flag */
  reducedMotion?: boolean;
}

/**
 * Dedicated shared pictorial eyebrow reflection layer for Cup 004 (Item 13).
 * Both cups derive from ONE identical facial eyebrow identity (`linha das sobrancelhas`)
 * embedded directly inside each dark coffee meniscus:
 * - Perspective & scale track each cup's tabletop depth (`cupLogicalY`), so mismatched depths
 *   visibly diverge while aligned depths lock into visual correspondence.
 * - Ripples (`surfaceStillness < 1`) gently soften/fragment the reflected brow until the liquid calms.
 * - Never renders during disdain (phase 1) or envy (phase 2), and never fabricates a reflection on an empty cup.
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
    ? Math.max(0.35, correspondence.surfaceStillness || 1)
    : correspondence.surfaceStillness;
  const clarity = correspondence.comparisonClarity;

  // Perspective scale & foreshortening coupled to tabletop depth y in [250..545]
  const depthNorm = Math.max(0, Math.min(1, (cupLogicalY - 250) / (545 - 250)));
  const perspectiveScaleX = Number((0.91 + depthNorm * 0.16).toFixed(3));
  const perspectiveScaleY = Number((0.88 + depthNorm * 0.2).toFixed(3));

  // Ripple softness: crisp when calm, gently fragmented/blurred while liquid moves
  const rippleInstability = Math.max(0, 1 - stillness);
  const blurPx = Number((rippleInstability * 1.9 + (1 - clarity) * 0.45).toFixed(2));
  const rippleSpreadX = Number((1 + rippleInstability * 0.08).toFixed(3));

  // Even after cups are moved apart post-discovery, each cup preserves its own shared eyebrow identity
  const baseOpacityFloor = cupsCompared ? 0.36 : 0.22;
  const portraitOpacity = Number(
    Math.min(0.74, (baseOpacityFloor + clarity * 0.42) * (0.58 + stillness * 0.42)).toFixed(2)
  );
  const browStrokeOpacity = Number(
    Math.min(0.84, (cupsCompared ? 0.40 : 0.24) + clarity * 0.50 - rippleInstability * 0.28).toFixed(2)
  );

  // Shared anatomical brow coordinates normalized to the meniscus ellipse
  const imgW = rx * 2.18;
  const imgH = ry * 4.85;
  const imgX = cx - imgW / 2;
  const imgY = cy - imgH * 0.5;
  const vignetteGradId = `${clipId}_vignette`;

  return (
    <g
      clipPath={`url(#${clipId})`}
      data-testid={isSecondCup ? 'shared-eyebrow-second-cup-004' : 'shared-eyebrow-player-cup-004'}
      data-eyebrow-identity="protagonist_brow_004"
      data-depth-scale={perspectiveScaleX}
      data-stillness={stillness.toFixed(2)}
    >
      <defs>
        <radialGradient id={vignetteGradId} cx="50%" cy="46%" r="54%">
          <stop offset="52%" stopColor="#120905" stopOpacity="0" />
          <stop offset="84%" stopColor="#120905" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#0D0603" stopOpacity="0.82" />
        </radialGradient>
      </defs>

      {/* On the second cup, residual strange face recedes smoothly as shared correspondence clarifies */}
      {isSecondCup && (
        <image
          href={ASSETS.reflexo004Rosto2}
          x={imgX + 2}
          y={imgY - 1}
          width={imgW - 4}
          height={imgH - 2}
          preserveAspectRatio="xMidYMid slice"
          opacity={Number(Math.max(0.05, (1 - clarity) * 0.50 * (cupsCompared ? 0.42 : 1)).toFixed(2))}
          style={{
            filter: `sepia(0.36) contrast(1.08) brightness(0.72) blur(${(0.4 + clarity * 1.1).toFixed(2)}px)`,
            transition: isDragging || reducedMotion ? 'none' : 'opacity 320ms ease-out',
          }}
        />
      )}

      {/* Unified painterly protagonist portrait reflection anchored to the same brow identity */}
      <image
        href={ASSETS.reflexo004TracoProprio}
        x={imgX}
        y={imgY}
        width={imgW}
        height={imgH}
        preserveAspectRatio="xMidYMid slice"
        opacity={portraitOpacity}
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          transform: `scale(${(perspectiveScaleX * rippleSpreadX).toFixed(3)}, ${perspectiveScaleY})`,
          filter: `sepia(0.42) contrast(${(1.06 + clarity * 0.14).toFixed(2)}) brightness(${(0.68 + clarity * 0.14).toFixed(2)}) blur(${blurPx}px)`,
          transition: isDragging || reducedMotion ? 'none' : 'opacity 300ms ease-out, filter 300ms ease-out, transform 240ms ease-out',
        }}
      />

      {/* Shared pictorial eyebrow line ("a linha tensa das suas próprias sobrancelhas") — identical geometry in both cups */}
      <g
        opacity={Math.max(0.12, browStrokeOpacity)}
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          transform: `scale(${(perspectiveScaleX * rippleSpreadX).toFixed(3)}, ${perspectiveScaleY})`,
          filter: blurPx > 0.35 ? `blur(${(blurPx * 0.55).toFixed(2)}px)` : 'none',
          transition: isDragging || reducedMotion ? 'none' : 'opacity 300ms ease-out, transform 240ms ease-out',
        }}
      >
        {/* Left eyebrow arch with subtle inner furrow */}
        <path
          d={`M ${(cx - rx * 0.56).toFixed(1)} ${(cy - ry * 0.04).toFixed(1)} Q ${(cx - rx * 0.30).toFixed(1)} ${(cy - ry * 0.36).toFixed(1)}, ${(cx - rx * 0.09).toFixed(1)} ${(cy - ry * 0.06).toFixed(1)}`}
          fill="none"
          stroke="#DFBE8B"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.86"
        />
        {/* Right eyebrow arch matching exact twin contour */}
        <path
          d={`M ${(cx + rx * 0.09).toFixed(1)} ${(cy - ry * 0.06).toFixed(1)} Q ${(cx + rx * 0.30).toFixed(1)} ${(cy - ry * 0.36).toFixed(1)}, ${(cx + rx * 0.56).toFixed(1)} ${(cy - ry * 0.04).toFixed(1)}`}
          fill="none"
          stroke="#DFBE8B"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.86"
        />
        {/* Subtle glabella tension crease shared between the two brows */}
        <path
          d={`M ${(cx - rx * 0.04).toFixed(1)} ${(cy - ry * 0.14).toFixed(1)} L ${(cx - rx * 0.02).toFixed(1)} ${(cy + ry * 0.14).toFixed(1)} M ${(cx + rx * 0.04).toFixed(1)} ${(cy - ry * 0.14).toFixed(1)} L ${(cx + rx * 0.02).toFixed(1)} ${(cy + ry * 0.14).toFixed(1)}`}
          fill="none"
          stroke="#C29A67"
          strokeWidth="0.72"
          strokeLinecap="round"
          opacity="0.62"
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
        fill={`rgba(196,148,88,${(clarity * 0.10).toFixed(3)})`}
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
        stroke={`rgba(216,181,121,${(0.14 + clarity * 0.34).toFixed(2)})`}
        strokeWidth="0.9"
      />
    </g>
  );
};
