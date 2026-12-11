/**
 * Pure staging, framing, layered parallax, atmospheric microanimation,
 * and ritual transition configuration for the 6 movements of the Nigredo Prologue.
 *
 * Kept pure and DOM-free so every framing coordinate, parallax multiplier,
 * and safety bound (especially preserving Bode's head and horns in m4_retorno
 * across 1280x720, 1440x900, and 1920x1080) is deterministically unit-tested.
 */

export interface ParallaxDepthSpec {
  /** Max horizontal displacement in CSS px when pointer is at viewport edge */
  maxX: number;
  /** Max vertical displacement in CSS px when pointer is at viewport edge */
  maxY: number;
}

export interface BreathingLightSpec {
  /** Horizontal focal center in % of stage width */
  xPct: number;
  /** Vertical focal center in % of stage height */
  yPct: number;
  /** Soft radial width in % of stage */
  radiusXPct: number;
  /** Soft radial height in % of stage */
  radiusYPct: number;
  /** Warm/cool CSS rgba core color */
  coreColor: string;
  /** Secondary softer outer color */
  midColor: string;
  /** Subtle opacity breathing range (sober, gothic — never loud or neon) */
  minOpacity: number;
  maxOpacity: number;
  /** Period in seconds */
  periodSec: number;
}

export interface CameraDriftSpec {
  /** Horizontal slow drift amplitude in px */
  dxPx: number;
  /** Vertical slow drift amplitude in px (strictly 0 for top-critical frames like m4_retorno) */
  dyPx: number;
  /** Additional subtle scale breath (e.g. 0.012 = 1.2%) */
  scaleDelta: number;
  /** Full breathing cycle duration in seconds */
  periodSec: number;
}

export type PrologueRainZone = 'none' | 'full' | 'right_half' | 'left_window';

export interface PrologueAtmosphereSpec {
  /** Desert dust density 0..1 */
  dustStrength: number;
  /** Rain streak visibility 0..1 (stronger, clearly perceptible on rainy movements) */
  rainStrength: number;
  /** Spatial distribution of rain streaks matching the painting's architecture */
  rainZone: PrologueRainZone;
  /** Foreground mist/fog ribbon opacity 0..1 */
  mistStrength: number;
  /** Indoor/ritual curling smoke wisps opacity 0..1 */
  smokeStrength: number;
  /** Optional coffee steam origin in normalized viewport % (for m5_cadeira_xicara cup) */
  steamOrigin: { xPct: number; yPct: number; widthPct: number } | null;
}

export interface PrologueMovementStaging {
  movementId: string;
  /** CSS object-position tailored to preserve critical composition subjects across aspect ratios */
  objectPosition: string;
  /** CSS transform-origin aligned so scale/drift never clips top-critical subjects */
  transformOrigin: string;
  /** Resting scale factor to guarantee zero edge bleed during layered parallax & drift */
  baseScale: number;
  /** Extra top-scrim restraint so upper subjects (like Bode's horns) stay luminous and unobstructed */
  topScrimStyle: 'standard' | 'gentle';
  /** Distinct mouse-parallax travel per visual plane (background < midground < foreground) */
  parallax: {
    background: ParallaxDepthSpec;
    midground: ParallaxDepthSpec;
    foreground: ParallaxDepthSpec;
  };
  /** Contemplative slow camera drift */
  cameraDrift: CameraDriftSpec;
  /** Breathing light sources anchored to the painting's real fire, candle, lantern, or window */
  lights: readonly BreathingLightSpec[];
  /** Atmospheric particle, rain, mist, and indoor steam profile */
  atmosphere: PrologueAtmosphereSpec;
}

export interface ComputedLayerTransform {
  x: number;
  y: number;
  scale: number;
  transformOrigin: string;
  cssTransform: string;
}

export interface PrologueLayerTransforms {
  background: ComputedLayerTransform;
  midground: ComputedLayerTransform;
  foreground: ComputedLayerTransform;
}

export const PROLOGUE_TRANSITION_TIMING = {
  /** Overlapping visual fade & subtle depth shift between movements */
  crossfadeMs: 740,
  /** Brief contemplative ritual pause before new movement text begins revealing */
  textRevealPauseMs: 440,
  /** Subtle vertical travel on outgoing/incoming movement layers (px) */
  shiftPx: 10,
} as const;

export const PROLOGUE_MOVEMENT_STAGING: Record<string, PrologueMovementStaging> = {
  m1_dois_bodes: {
    movementId: 'm1_dois_bodes',
    objectPosition: '50% 34%',
    transformOrigin: '50% 34%',
    baseScale: 1.036,
    topScrimStyle: 'standard',
    parallax: {
      background: { maxX: 4, maxY: 2.5 },
      midground: { maxX: 9, maxY: 4.5 },
      foreground: { maxX: 18, maxY: 9 },
    },
    cameraDrift: { dxPx: 5, dyPx: 2.5, scaleDelta: 0.012, periodSec: 22 },
    lights: [
      {
        xPct: 31.5,
        yPct: 50,
        radiusXPct: 24,
        radiusYPct: 28,
        coreColor: 'rgba(232, 144, 62, 0.24)',
        midColor: 'rgba(182, 92, 34, 0.08)',
        minOpacity: 0.55,
        maxOpacity: 1,
        periodSec: 4.8,
      },
    ],
    atmosphere: {
      dustStrength: 0.72,
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.22,
      smokeStrength: 0.28,
      steamOrigin: null,
    },
  },
  m2_maos_faltas: {
    movementId: 'm2_maos_faltas',
    objectPosition: '50% 24%',
    transformOrigin: '50% 24%',
    baseScale: 1.036,
    topScrimStyle: 'gentle',
    parallax: {
      background: { maxX: 4, maxY: 2 },
      midground: { maxX: 8.5, maxY: 4 },
      foreground: { maxX: 17, maxY: 8.5 },
    },
    cameraDrift: { dxPx: 4, dyPx: 2, scaleDelta: 0.011, periodSec: 20 },
    lights: [
      {
        xPct: 44.5,
        yPct: 14,
        radiusXPct: 26,
        radiusYPct: 32,
        coreColor: 'rgba(238, 174, 86, 0.22)',
        midColor: 'rgba(176, 108, 42, 0.07)',
        minOpacity: 0.52,
        maxOpacity: 1,
        periodSec: 4.2,
      },
    ],
    atmosphere: {
      dustStrength: 0.45,
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.16,
      smokeStrength: 0.62,
      steamOrigin: null,
    },
  },
  m3_deserto: {
    movementId: 'm3_deserto',
    objectPosition: '50% 42%',
    transformOrigin: '50% 42%',
    baseScale: 1.038,
    topScrimStyle: 'standard',
    parallax: {
      background: { maxX: 5, maxY: 2.5 },
      midground: { maxX: 10.5, maxY: 5 },
      foreground: { maxX: 21, maxY: 10 },
    },
    cameraDrift: { dxPx: 7, dyPx: 2.5, scaleDelta: 0.014, periodSec: 24 },
    lights: [
      {
        xPct: 24,
        yPct: 40,
        radiusXPct: 34,
        radiusYPct: 26,
        coreColor: 'rgba(226, 156, 78, 0.18)',
        midColor: 'rgba(164, 96, 44, 0.06)',
        minOpacity: 0.6,
        maxOpacity: 1,
        periodSec: 7.2,
      },
    ],
    atmosphere: {
      dustStrength: 0.92,
      rainStrength: 0.08,
      rainZone: 'right_half',
      mistStrength: 0.25,
      smokeStrength: 0,
      steamOrigin: null,
    },
  },
  m4_retorno: {
    movementId: 'm4_retorno',
    // Top-anchored framing: horns sit at ~5.5% from top of the 1920x1080 plate.
    // Anchoring object-position near top (50% 4%) and transform-origin near top (50% 10%)
    // with bounded vertical parallax ensures the head and horns are NEVER clipped
    // across 1280x720, 1440x900, 1920x1080, or wider aspect ratios.
    objectPosition: '50% 4%',
    transformOrigin: '50% 10%',
    baseScale: 1.03,
    topScrimStyle: 'gentle',
    parallax: {
      background: { maxX: 5, maxY: 1.5 },
      midground: { maxX: 11, maxY: 2.5 },
      foreground: { maxX: 24, maxY: 9 },
    },
    // Zero vertical camera drift so horn headroom remains strictly constant
    cameraDrift: { dxPx: 6, dyPx: 0, scaleDelta: 0.01, periodSec: 22 },
    lights: [
      {
        // Bode's held oil lantern on the right-center cobblestone threshold
        xPct: 63.8,
        yPct: 61.5,
        radiusXPct: 18,
        radiusYPct: 24,
        coreColor: 'rgba(244, 178, 84, 0.28)',
        midColor: 'rgba(196, 120, 42, 0.1)',
        minOpacity: 0.58,
        maxOpacity: 1,
        periodSec: 4.6,
      },
      {
        // Warm glowing café window on the right street facade
        xPct: 94.5,
        yPct: 37,
        radiusXPct: 14,
        radiusYPct: 24,
        coreColor: 'rgba(232, 162, 74, 0.2)',
        midColor: 'rgba(176, 106, 38, 0.06)',
        minOpacity: 0.65,
        maxOpacity: 1,
        periodSec: 6.1,
      },
    ],
    atmosphere: {
      dustStrength: 0.68,
      rainStrength: 0.72,
      rainZone: 'right_half',
      mistStrength: 0.44,
      smokeStrength: 0,
      steamOrigin: null,
    },
  },
  m5_cadeira_xicara: {
    movementId: 'm5_cadeira_xicara',
    objectPosition: '50% 44%',
    transformOrigin: '50% 46%',
    baseScale: 1.038,
    topScrimStyle: 'standard',
    parallax: {
      background: { maxX: 5, maxY: 2.5 },
      midground: { maxX: 11.5, maxY: 5 },
      foreground: { maxX: 23, maxY: 11 },
    },
    cameraDrift: { dxPx: 5.5, dyPx: 2.5, scaleDelta: 0.012, periodSec: 23 },
    lights: [
      {
        // Hanging amber pendant lamp above the apothecary counter
        xPct: 36.8,
        yPct: 35.5,
        radiusXPct: 22,
        radiusYPct: 26,
        coreColor: 'rgba(242, 176, 86, 0.25)',
        midColor: 'rgba(186, 114, 46, 0.08)',
        minOpacity: 0.62,
        maxOpacity: 1,
        periodSec: 5.4,
      },
      {
        // Cool rainy gothic window light along the left wall
        xPct: 12,
        yPct: 44,
        radiusXPct: 20,
        radiusYPct: 42,
        coreColor: 'rgba(164, 194, 218, 0.14)',
        midColor: 'rgba(116, 148, 176, 0.04)',
        minOpacity: 0.55,
        maxOpacity: 0.95,
        periodSec: 7.8,
      },
    ],
    atmosphere: {
      dustStrength: 0.34,
      rainStrength: 0.65,
      rainZone: 'left_window',
      mistStrength: 0.28,
      smokeStrength: 0.18,
      // Anchored directly over the steaming ceramic cup on the oak table
      steamOrigin: { xPct: 50.2, yPct: 75.5, widthPct: 5.5 },
    },
  },
  m6_portal_abertura: {
    movementId: 'm6_portal_abertura',
    objectPosition: '50% 44%',
    transformOrigin: '50% 50%',
    baseScale: 1.045,
    topScrimStyle: 'standard',
    parallax: {
      background: { maxX: 6.5, maxY: 3.5 },
      midground: { maxX: 13, maxY: 6.5 },
      foreground: { maxX: 26, maxY: 12 },
    },
    cameraDrift: { dxPx: 7.5, dyPx: 3, scaleDelta: 0.015, periodSec: 24 },
    lights: [
      {
        xPct: 50,
        yPct: 41,
        radiusXPct: 38,
        radiusYPct: 32,
        coreColor: 'rgba(224, 184, 118, 0.18)',
        midColor: 'rgba(164, 116, 54, 0.06)',
        minOpacity: 0.6,
        maxOpacity: 1,
        periodSec: 6.4,
      },
    ],
    atmosphere: {
      dustStrength: 0.1,
      rainStrength: 1.0,
      rainZone: 'full',
      mistStrength: 0.52,
      smokeStrength: 0,
      steamOrigin: null,
    },
  },
};

const FALLBACK_STAGING: PrologueMovementStaging = PROLOGUE_MOVEMENT_STAGING.m1_dois_bodes;

export function getPrologueMovementStaging(movementId: string): PrologueMovementStaging {
  return PROLOGUE_MOVEMENT_STAGING[movementId] ?? FALLBACK_STAGING;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

/**
 * Computes distinct 3-plane parallax transforms (`background`, `midground`, `foreground`)
 * from normalized pointer coordinates `nx, ny` in [-1, 1] and optional slow camera drift phase.
 *
 * Guarantees:
 * - Strict depth ordering: |bg| < |mid| < |fg| whenever pointer is off-center.
 * - `reducedMotion = true` zeroes displacement and drift cleanly.
 * - `m4_retorno` preserves top-anchored transformOrigin and bounded vertical displacement.
 */
export function computePrologueLayerTransforms(
  movementId: string,
  pointerNorm: { nx: number; ny: number },
  options: {
    reducedMotion?: boolean;
    driftSeconds?: number;
  } = {}
): PrologueLayerTransforms {
  const staging = getPrologueMovementStaging(movementId);
  const reducedMotion = Boolean(options.reducedMotion);
  const nx = reducedMotion ? 0 : clampUnit(pointerNorm.nx);
  const ny = reducedMotion ? 0 : clampUnit(pointerNorm.ny);
  const t = reducedMotion ? 0 : Math.max(0, options.driftSeconds ?? 0);

  const driftOmega = (Math.PI * 2) / Math.max(1, staging.cameraDrift.periodSec);
  const driftSin = reducedMotion ? 0 : Math.sin(t * driftOmega);
  const driftCos = reducedMotion ? 0 : Math.cos(t * driftOmega * 0.72);
  const driftScale = reducedMotion
    ? 0
    : ((Math.sin(t * driftOmega * 0.5 - Math.PI / 2) + 1) * 0.5) * staging.cameraDrift.scaleDelta;

  const buildLayer = (
    spec: ParallaxDepthSpec,
    driftMultiplier: number,
    scaleMultiplier: number
  ): ComputedLayerTransform => {
    const rawX = -nx * spec.maxX + driftSin * staging.cameraDrift.dxPx * driftMultiplier;
    const rawY = -ny * spec.maxY + driftCos * staging.cameraDrift.dyPx * driftMultiplier;
    const x = round1(rawX);
    const y = round1(rawY);
    const scale = Number(
      (reducedMotion ? 1.01 : staging.baseScale + driftScale * scaleMultiplier).toFixed(4)
    );
    return {
      x,
      y,
      scale,
      transformOrigin: staging.transformOrigin,
      cssTransform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
    };
  };

  return {
    background: buildLayer(staging.parallax.background, 0.45, 0.6),
    midground: buildLayer(staging.parallax.midground, 1.0, 1.0),
    foreground: buildLayer(staging.parallax.foreground, 1.45, 1.15),
  };
}
