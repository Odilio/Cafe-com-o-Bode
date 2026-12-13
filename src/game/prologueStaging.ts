import { ASSETS } from './assets';

/**
 * Pure staging, separated-layer composition, painting-to-stage coordinate projection,
 * single-transform parallax, atmospheric microanimation, and ritual transition
 * configuration for the 6 movements of the Nigredo Prologue.
 *
 * Kept pure and DOM-free so every framing coordinate, separated asset mapping,
 * projection, and visibility bound (especially preserving Bode's head and horns in
 * m4_retorno across 1280x720, 1440x900, 1920x1080, and 2560x1080 plus all 4 pointer
 * extremes) is deterministically unit-tested.
 */

export type ProloguePlaneName = 'background' | 'midground' | 'foreground';

export interface ParallaxDepthSpec {
  /** Max horizontal displacement in CSS px when pointer is at viewport edge */
  maxX: number;
  /** Max vertical displacement in CSS px when pointer is at viewport edge */
  maxY: number;
}

export interface BreathingLightSpec {
  /** Horizontal focal center in % of original painting width */
  xPct: number;
  /** Vertical focal center in % of original painting height */
  yPct: number;
  /** Which separated depth plane this light physically belongs to */
  plane: ProloguePlaneName;
  /** Soft radial width in % of rendered painting width */
  radiusXPct: number;
  /** Soft radial height in % of rendered painting height */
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
  /** Additional subtle scale breath (e.g. 0.01 = 1%) */
  scaleDelta: number;
  /** Full breathing cycle duration in seconds */
  periodSec: number;
}

export type PrologueRainZone = 'none' | 'full' | 'right_half' | 'window_masked';

export interface PaintingAnchoredOrigin {
  /** Normalized X in % of source painting width */
  xPct: number;
  /** Normalized Y in % of source painting height */
  yPct: number;
  /** Spread width in % of source painting width */
  widthPct: number;
  /** Depth plane whose live transform this emitter follows */
  plane: ProloguePlaneName;
}

export interface PrologueAtmosphereSpec {
  /** Desert dust / ground sand density 0..1 */
  dustStrength: number;
  /** Low-hugging desert sand ribbon drift strength 0..1 (m3_deserto & m4_retorno) */
  groundSandStrength: number;
  /** Sweeping translucent wind current streaks across the scene 0..1 (m1, m3, m4) */
  windStreaksStrength: number;
  /** Slow high-altitude cloud drift strength 0..1 (m1_dois_bodes, m3_deserto, m4_retorno) */
  cloudDriftStrength: number;
  /** Rising fire embers & sparks strength 0..1 (m1 altar brazier, subtle candle sparks on m2) */
  emberStrength: number;
  /** Optional painting-anchored origin for crackling fire/candle embers */
  emberOrigin: PaintingAnchoredOrigin | null;
  /** Rain streak visibility 0..1 */
  rainStrength: number;
  /** Spatial distribution of rain streaks matching the painting's architecture */
  rainZone: PrologueRainZone;
  /** Foreground mist/fog ribbon opacity 0..1 */
  mistStrength: number;
  /** Ritual curling smoke wisps opacity 0..1 (anchored to fire/candle when smokeOrigin is set) */
  smokeStrength: number;
  /** Optional painting-anchored origin for fire/candle smoke wisps (m1, m2) */
  smokeOrigin: PaintingAnchoredOrigin | null;
  /** Optional coffee steam origin anchored to the cup opening in painting coordinates (m5) */
  steamOrigin: PaintingAnchoredOrigin | null;
  /** Subtle wet-street rain reflection shimmer on m6_portal_abertura */
  streetReflectionStrength: number;
}

export interface PrologueWindState {
  /** Overall normalized wind strength 0.3..1.0 */
  intensity: number;
  /** Organic wind gust surge 0..1 (peaks during gusts, subsides in lulls) */
  gustPulse: number;
  /** Horizontal drift direction (+1 rightward desert wind, -1 leftward street wind) */
  directionX: number;
  /** Rain/wind slant factor (dx / dy) */
  slantRatio: number;
}

export interface PrologueSubjectMotion {
  /** Horizontal subject displacement in CSS px */
  dxPx: number;
  /** Vertical subject displacement in CSS px (strictly >= 0 on top-critical m4_retorno) */
  dyPx: number;
  /** Multiplicative subject scale (<= 1.0 on m4_retorno so horn headroom is strictly preserved) */
  scaleFactor: number;
  /** Subtle body tilt in degrees (strictly 0 on M3/M4 so silhouettes NEVER rock like a cutout) */
  rotateDeg: number;
  /** CSS transform-origin aligned with the character's hooves or safe crown anchor */
  transformOrigin: string;
  /** Composed single CSS transform string for the animated subject wrapper */
  cssTransform: string;
  /** 0..1 normalized journey progress along the movement's path */
  walkProgress: number;
  /** Integer counter incrementing once on every discrete planted footstep (drives audio & hoof dust) */
  stepIndex: number;
  /** True while actively transferring weight into a step; false during grounded stillness */
  isStepping: boolean;
  /** 0..1 hoof-strike impulse used to kick up subtle desert hoof dust */
  hoofStrikePulse: number;
  /** Normalized painting-space anchor for grounded contact shadow / wet reflection */
  groundAnchorPct: { xPct: number; yPct: number } | null;
}

export interface PrologueEntranceZoomState {
  /** 0..1 normalized progress through the wordless café entrance observation scene */
  progress: number;
  /** Camera zoom factor advancing smoothly toward the half-open wooden door */
  scale: number;
  /** CSS transform-origin locked onto the café doorway in rua_chuvosa.webp */
  transformOrigin: string;
  /** Composed single CSS transform string */
  cssTransform: string;
  /** Rising rain acoustic blend (swells as the camera nears the entrance) */
  rainBlend: number;
  /** Soft closing dark veil opacity (0 until final moment, then fades smoothly to 1) */
  closingVeilOpacity: number;
  /** True once the observational zoom has reached the doorway threshold */
  completed: boolean;
}

export const PROLOGUE_DESERT_STEP_SEC = 1.3;
export const PROLOGUE_RETURN_STEP_SEC = 1.65;
export const PROLOGUE_ENTRANCE_APPROACH_SEC = 8.0;

export interface PrologueSeparatedLayers {
  /** Clean background painting without the separated midground/foreground subjects */
  backgroundSrc: string;
  /** Optional isolated transparent midground subject (e.g. goat in m3, canonical Bode+lantern in m4) */
  midgroundSrc?: string;
  /** Optional isolated transparent foreground element (e.g. desert rocks in m3, oak table+chair+cup in m5) */
  foregroundSrc?: string;
  /** Optional architectural window glass alpha mask for placing rain strictly behind window mullions (m5) */
  windowMaskSrc?: string;
}

export interface PrologueSubjectSafetyTuning {
  /** Top-most critical subject coordinate in % of source painting height (e.g. Bode horn tips = 3.89%) */
  criticalTopYPct: number;
  /** Bottom-most primary subject coordinate in % of source painting height */
  criticalBottomYPct: number;
  /** Fine resting scale adjustment on the isolated subject layer (1.0 preserves exact composition) */
  restScale: number;
  /** Fine resting vertical offset in px (positive moves gently downward for headroom) */
  restOffsetYPx: number;
}

export interface PrologueMovementStaging {
  movementId: string;
  /** Natural pixel dimensions of the source painting so object-cover projection is exact */
  paintingSize: { width: number; height: number };
  /** True separated art layers for depth movements (m3, m4, m5); undefined for single-plate movements */
  separatedLayers?: PrologueSeparatedLayers;
  /** Optional subject framing safety bounds (used for m4_retorno Bode visibility guarantees) */
  subjectSafety?: PrologueSubjectSafetyTuning;
  /** CSS object-position tailored to preserve critical composition subjects across aspect ratios */
  objectPosition: string;
  /** CSS transform-origin aligned so scale/drift never clips top-critical subjects */
  transformOrigin: string;
  /** Resting scale factor per plane to prevent edge bleed during parallax & drift */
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
  /** Atmospheric particle, rain, mist, smoke, and indoor steam profile */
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

export interface PaintingCoverRect {
  /** Rendered width of the painting under CSS object-cover before plane transform */
  renderWidth: number;
  /** Rendered height of the painting under CSS object-cover before plane transform */
  renderHeight: number;
  /** Horizontal offset of painting top-left relative to stage top-left */
  offsetX: number;
  /** Vertical offset of painting top-left relative to stage top-left */
  offsetY: number;
  /** Scale factor from natural painting px to stage px */
  coverScale: number;
}

export interface ProjectedStagePoint {
  x: number;
  y: number;
  xPct: number;
  yPct: number;
  pixelScale: number;
}

export const PROLOGUE_TRANSITION_TIMING = {
  /** Overlapping visual fade & subtle depth shift between movements */
  crossfadeMs: 740,
  /** Brief contemplative ritual pause before new movement text begins revealing */
  textRevealPauseMs: 440,
  /** Subtle downward settle travel (strictly non-negative so top-critical subjects never clip) */
  shiftPx: 6,
} as const;

export const PROLOGUE_MOVEMENT_STAGING: Record<string, PrologueMovementStaging> = {
  m1_dois_bodes: {
    movementId: 'm1_dois_bodes',
    paintingSize: { width: 1376, height: 768 },
    objectPosition: '50% 34%',
    transformOrigin: '50% 34%',
    baseScale: 1.055,
    topScrimStyle: 'standard',
    parallax: {
      background: { maxX: 5, maxY: 2.5 },
      midground: { maxX: 11, maxY: 5 },
      foreground: { maxX: 20, maxY: 9 },
    },
    cameraDrift: { dxPx: 14, dyPx: 3.5, scaleDelta: 0.022, periodSec: 20 },
    lights: [
      {
        // Altar brazier fire measured directly from prologue_sacred_two_goats_1796452572626.jpg
        xPct: 31.69,
        yPct: 51.12,
        plane: 'midground',
        radiusXPct: 24,
        radiusYPct: 28,
        coreColor: 'rgba(242, 152, 64, 0.30)',
        midColor: 'rgba(186, 94, 34, 0.11)',
        minOpacity: 0.54,
        maxOpacity: 1,
        periodSec: 3.6,
      },
      {
        // Warm dusk horizon break behind the two goats on the cliff
        xPct: 68.5,
        yPct: 36.0,
        plane: 'midground',
        radiusXPct: 30,
        radiusYPct: 20,
        coreColor: 'rgba(218, 148, 76, 0.14)',
        midColor: 'rgba(148, 86, 38, 0.04)',
        minOpacity: 0.55,
        maxOpacity: 0.95,
        periodSec: 6.8,
      },
    ],
    atmosphere: {
      dustStrength: 0.56,
      groundSandStrength: 0.24,
      windStreaksStrength: 0.58,
      cloudDriftStrength: 0.62,
      emberStrength: 0.88,
      emberOrigin: { xPct: 31.6, yPct: 50.8, widthPct: 4.4, plane: 'midground' },
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.22,
      smokeStrength: 0.56,
      smokeOrigin: { xPct: 31.7, yPct: 49.0, widthPct: 5.2, plane: 'midground' },
      steamOrigin: null,
      streetReflectionStrength: 0,
    },
  },
  m2_maos_faltas: {
    movementId: 'm2_maos_faltas',
    paintingSize: { width: 1376, height: 768 },
    objectPosition: '50% 18%',
    transformOrigin: '50% 18%',
    baseScale: 1.052,
    topScrimStyle: 'gentle',
    parallax: {
      background: { maxX: 4.5, maxY: 2 },
      midground: { maxX: 10, maxY: 4 },
      foreground: { maxX: 19, maxY: 8.5 },
    },
    cameraDrift: { dxPx: 8, dyPx: 2.5, scaleDelta: 0.026, periodSec: 18 },
    lights: [
      {
        // Candle flame measured directly from prologue_hands_burden_1796452573402.jpg
        xPct: 44.52,
        yPct: 3.2,
        plane: 'midground',
        radiusXPct: 28,
        radiusYPct: 38,
        coreColor: 'rgba(246, 182, 88, 0.30)',
        midColor: 'rgba(182, 110, 44, 0.10)',
        minOpacity: 0.50,
        maxOpacity: 1,
        periodSec: 3.1,
      },
    ],
    atmosphere: {
      dustStrength: 0.42,
      groundSandStrength: 0,
      windStreaksStrength: 0.16,
      cloudDriftStrength: 0,
      emberStrength: 0.32,
      emberOrigin: { xPct: 44.5, yPct: 5.5, widthPct: 2.4, plane: 'midground' },
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.20,
      smokeStrength: 0.82,
      smokeOrigin: { xPct: 64.5, yPct: 52.0, widthPct: 14.0, plane: 'midground' },
      steamOrigin: null,
      streetReflectionStrength: 0,
    },
  },
  m3_deserto: {
    movementId: 'm3_deserto',
    paintingSize: { width: 1376, height: 768 },
    separatedLayers: {
      backgroundSrc: ASSETS.prologoDesertoFundo,
      midgroundSrc: ASSETS.prologoDesertoBode,
      foregroundSrc: ASSETS.prologoDesertoPrimeiroPlano,
    },
    objectPosition: '50% 42%',
    transformOrigin: '50% 42%',
    baseScale: 1.058,
    topScrimStyle: 'standard',
    parallax: {
      // Genuine 3-plane depth: distant sky/ruins < walking animal goat < foreground desert rocks
      background: { maxX: 7, maxY: 3 },
      midground: { maxX: 16, maxY: 6 },
      foreground: { maxX: 28, maxY: 11 },
    },
    cameraDrift: { dxPx: 14, dyPx: 3, scaleDelta: 0.022, periodSec: 22 },
    lights: [
      {
        xPct: 22,
        yPct: 39,
        plane: 'background',
        radiusXPct: 38,
        radiusYPct: 28,
        coreColor: 'rgba(232, 162, 82, 0.22)',
        midColor: 'rgba(170, 98, 44, 0.08)',
        minOpacity: 0.58,
        maxOpacity: 1,
        periodSec: 6.4,
      },
    ],
    atmosphere: {
      dustStrength: 0.92,
      groundSandStrength: 0.92,
      windStreaksStrength: 0.88,
      cloudDriftStrength: 0.78,
      emberStrength: 0,
      emberOrigin: null,
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.28,
      smokeStrength: 0,
      smokeOrigin: null,
      steamOrigin: null,
      streetReflectionStrength: 0,
    },
  },
  m4_retorno: {
    movementId: 'm4_retorno',
    paintingSize: { width: 1920, height: 1080 },
    separatedLayers: {
      backgroundSrc: ASSETS.prologoRetornoFundo,
      midgroundSrc: ASSETS.prologoRetornoBode,
    },
    subjectSafety: {
      // Measured directly from prologo_retorno_bode.webp RGBA bounds (minY = 42/1080 = 3.89%)
      criticalTopYPct: 3.89,
      criticalBottomYPct: 96.5,
      // Keep Bode comfortably framed with generous horn clearance across 1280x720, 1440x900, 1920x1080, 2560x1080
      restScale: 0.99,
      restOffsetYPx: 4,
    },
    // Top-anchored object-position & transform-origin guarantee Bode's head and horns
    // stay 100% visible across 1280x720, 1440x900, 1920x1080, and 2560x1080 ultrawide
    // even at all 4 pointer extremes and during subtle camera scale/drift.
    objectPosition: '50% 0%',
    transformOrigin: '50% 0%',
    baseScale: 1.044,
    topScrimStyle: 'gentle',
    parallax: {
      // Distinct velocities: landscape < canonical Bode + lantern < atmospheric sand/rain/mist
      background: { maxX: 7, maxY: 1.5 },
      midground: { maxX: 16, maxY: 3 },
      foreground: { maxX: 29, maxY: 9.5 },
    },
    // Zero vertical camera drift so horn headroom remains strictly bounded
    cameraDrift: { dxPx: 9, dyPx: 0, scaleDelta: 0.011, periodSec: 21 },
    lights: [
      {
        // Bode's oil lantern flame measured directly from prologue_bode_return_1796452576925.jpg
        // Attached to `midground` so the warm glow ALWAYS tracks the lantern's live swaying position!
        xPct: 63.98,
        yPct: 64.5,
        plane: 'midground',
        radiusXPct: 18,
        radiusYPct: 24,
        coreColor: 'rgba(252, 188, 90, 0.34)',
        midColor: 'rgba(202, 126, 44, 0.13)',
        minOpacity: 0.58,
        maxOpacity: 1,
        periodSec: 3.5,
      },
      {
        // Warm glowing diamond-paned door/window on the right facade — attached to `background`
        xPct: 95.2,
        yPct: 31.5,
        plane: 'background',
        radiusXPct: 15,
        radiusYPct: 26,
        coreColor: 'rgba(236, 166, 78, 0.25)',
        midColor: 'rgba(178, 108, 38, 0.08)',
        minOpacity: 0.62,
        maxOpacity: 1,
        periodSec: 5.8,
      },
    ],
    atmosphere: {
      dustStrength: 0.78,
      groundSandStrength: 0.76,
      windStreaksStrength: 0.72,
      cloudDriftStrength: 0.58,
      emberStrength: 0,
      emberOrigin: null,
      rainStrength: 0.86,
      rainZone: 'right_half',
      mistStrength: 0.48,
      smokeStrength: 0,
      smokeOrigin: null,
      steamOrigin: null,
      streetReflectionStrength: 0.34,
    },
  },
  m5_cadeira_xicara: {
    movementId: 'm5_cadeira_xicara',
    paintingSize: { width: 1920, height: 1080 },
    separatedLayers: {
      backgroundSrc: ASSETS.prologoMesaFundo,
      foregroundSrc: ASSETS.prologoMesaFrente,
      windowMaskSrc: ASSETS.prologoMesaJanelasMask,
    },
    objectPosition: '50% 44%',
    transformOrigin: '50% 46%',
    baseScale: 1.052,
    topScrimStyle: 'standard',
    parallax: {
      // Background cafe hall + masked window rain < midground ambient dust < foreground oak table + chair + cup + steam
      background: { maxX: 6.5, maxY: 2.5 },
      midground: { maxX: 13, maxY: 5.5 },
      foreground: { maxX: 23, maxY: 9 },
    },
    cameraDrift: { dxPx: 9, dyPx: 3, scaleDelta: 0.02, periodSec: 22 },
    lights: [
      {
        // Hanging brass oil lamp measured directly from prologue_adult_chair_table_1796452576380.jpg
        xPct: 37.06,
        yPct: 36.12,
        plane: 'background',
        radiusXPct: 25,
        radiusYPct: 29,
        coreColor: 'rgba(248, 182, 88, 0.30)',
        midColor: 'rgba(188, 116, 46, 0.10)',
        minOpacity: 0.60,
        maxOpacity: 1,
        periodSec: 4.8,
      },
      {
        // Cool rainy gothic window glow along left arched panes — attached to `background`
        xPct: 13.2,
        yPct: 40.5,
        plane: 'background',
        radiusXPct: 20,
        radiusYPct: 44,
        coreColor: 'rgba(168, 198, 224, 0.18)',
        midColor: 'rgba(116, 148, 176, 0.06)',
        minOpacity: 0.52,
        maxOpacity: 0.98,
        periodSec: 6.6,
      },
    ],
    atmosphere: {
      dustStrength: 0.38,
      groundSandStrength: 0,
      windStreaksStrength: 0,
      cloudDriftStrength: 0,
      emberStrength: 0,
      emberOrigin: null,
      rainStrength: 0.84,
      rainZone: 'window_masked',
      mistStrength: 0.22,
      smokeStrength: 0,
      smokeOrigin: null,
      // Cup opening measured directly from prologue_adult_chair_table_1796452576380.jpg — follows `foreground` table plane!
      steamOrigin: { xPct: 50.0, yPct: 77.6, widthPct: 5.6, plane: 'foreground' },
      streetReflectionStrength: 0,
    },
  },
  m6_portal_abertura: {
    movementId: 'm6_portal_abertura',
    paintingSize: { width: 1920, height: 1080 },
    objectPosition: '50% 44%',
    transformOrigin: '50% 50%',
    baseScale: 1.056,
    topScrimStyle: 'standard',
    parallax: {
      // Strict 3-plane depth ordering: distant rainy street < Portal I title card < atmospheric rain & reflections
      background: { maxX: 6, maxY: 2.5 },
      midground: { maxX: 9, maxY: 3.5 },
      foreground: { maxX: 25, maxY: 10 },
    },
    cameraDrift: { dxPx: 10, dyPx: 3, scaleDelta: 0.022, periodSec: 23 },
    lights: [
      {
        xPct: 50,
        yPct: 42,
        plane: 'background',
        radiusXPct: 38,
        radiusYPct: 32,
        coreColor: 'rgba(228, 188, 122, 0.22)',
        midColor: 'rgba(164, 116, 54, 0.08)',
        minOpacity: 0.58,
        maxOpacity: 1,
        periodSec: 5.6,
      },
    ],
    atmosphere: {
      dustStrength: 0.08,
      groundSandStrength: 0,
      windStreaksStrength: 0.42,
      cloudDriftStrength: 0.45,
      emberStrength: 0,
      emberOrigin: null,
      rainStrength: 0.96,
      rainZone: 'full',
      mistStrength: 0.52,
      smokeStrength: 0,
      smokeOrigin: null,
      steamOrigin: null,
      streetReflectionStrength: 0.78,
    },
  },
};

const FALLBACK_STAGING: PrologueMovementStaging = PROLOGUE_MOVEMENT_STAGING.m1_dois_bodes;

export function getPrologueMovementStaging(movementId: string): PrologueMovementStaging {
  return PROLOGUE_MOVEMENT_STAGING[movementId] ?? FALLBACK_STAGING;
}

/**
 * Returns every image URL needed to render a given prologue movement (for eager preloading).
 */
export function getPrologueMovementAssetUrls(
  movementId: string,
  fallbackPlateSrc?: string | null
): string[] {
  const staging = getPrologueMovementStaging(movementId);
  const urls: string[] = [];
  const push = (u?: string | null) => {
    if (u && !urls.includes(u)) urls.push(u);
  };
  if (staging.separatedLayers) {
    push(staging.separatedLayers.backgroundSrc);
    push(staging.separatedLayers.midgroundSrc);
    push(staging.separatedLayers.foregroundSrc);
    push(staging.separatedLayers.windowMaskSrc);
  } else if (movementId === 'm6_portal_abertura') {
    push(ASSETS.ruaChuvosa);
  } else {
    push(fallbackPlateSrc);
  }
  return urls;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

/**
 * Computes organic wind gusts & air-current slanting for a given movement and elapsed time.
 * Produces natural swells and lulls (desert wind gusts in M1/M3/M4, rain squalls in M4/M5/M6)
 * instead of static uniform particle drift.
 */
export function computePrologueWindGust(
  elapsedSec: number,
  movementId: string,
  reducedMotion = false
): PrologueWindState {
  const isDesertWind =
    movementId === 'm1_dois_bodes' ||
    movementId === 'm3_deserto' ||
    movementId === 'm4_retorno';
  const directionX = isDesertWind ? 1 : -1;

  if (reducedMotion) {
    return {
      intensity: 0.42,
      gustPulse: 0,
      directionX,
      slantRatio: 0.15,
    };
  }

  const t = Math.max(0, elapsedSec);
  const baseWave = 0.5 + 0.5 * Math.sin(t * 0.42);
  const harmonic = 0.5 + 0.5 * Math.sin(t * 1.07 + 1.3);
  const gustPeak = Math.pow(0.5 + 0.5 * Math.sin(t * 0.29 + 0.6), 3);
  const gustPulse = Number(Math.max(0, Math.min(1, gustPeak * 0.72 + harmonic * 0.28)).toFixed(3));

  const baseStrength =
    movementId === 'm3_deserto'
      ? 0.58
      : movementId === 'm4_retorno'
        ? 0.54
        : movementId === 'm6_portal_abertura'
          ? 0.52
          : movementId === 'm1_dois_bodes'
            ? 0.48
            : 0.34;

  const intensity = Number(Math.min(1, baseStrength + gustPulse * 0.42 + (baseWave - 0.5) * 0.12).toFixed(3));
  const slantRatio = Number((0.14 + gustPulse * 0.15).toFixed(3));

  return {
    intensity,
    gustPulse,
    directionX,
    slantRatio,
  };
}

/**
 * Computes solemn, grounded discrete-step motion for the prologue's separated subjects:
 * - `m3_deserto`: One deliberate step every 1.3 seconds along the desert trail toward the
 *   distant ruins, with genuine stillness between steps (ZERO rocking/wobbling rotation!).
 * - `m4_retorno`: Slow, heavy approaching steps every 1.65 seconds out of the desert storm
 *   (ZERO sideways sway or tilt, strictly `scaleFactor <= 1.0` and `dyPx >= 0` so Bode's
 *   horns never clip across 1280x720, 1440x900, 1920x1080, or 2560x1080).
 */
export function computePrologueSubjectMotion(
  movementId: string,
  options: {
    elapsedSec?: number;
    fragmentIndex?: number;
    reducedMotion?: boolean;
  } = {}
): PrologueSubjectMotion {
  const reducedMotion = Boolean(options.reducedMotion);
  const t = reducedMotion ? 0 : Math.max(0, options.elapsedSec ?? 0);
  const frag = Math.max(0, options.fragmentIndex ?? 0);

  if (movementId === 'm3_deserto') {
    const transformOrigin = '35% 84%';
    if (reducedMotion) {
      return {
        dxPx: 0,
        dyPx: 0,
        scaleFactor: 1,
        rotateDeg: 0,
        transformOrigin,
        cssTransform: 'translate3d(0px, 0px, 0) scale(1)',
        walkProgress: 0,
        stepIndex: 0,
        isStepping: false,
        hoofStrikePulse: 0,
        groundAnchorPct: { xPct: 36.2, yPct: 84.5 },
      };
    }

    // Authentic 1.3-second discrete cadence:
    // 0.00..0.56 (~0.73s) = grounded stillness facing the desert wind (no bob, no rock!)
    // 0.56..1.00 (~0.57s) = single deliberate forward stride along the rocky trail
    const stepPeriod = PROLOGUE_DESERT_STEP_SEC;
    const stanceEnd = 0.56;
    const maxSteps = 14;

    const rawCycle = t / stepPeriod;
    const completedCycles = Math.floor(rawCycle);
    const phase = rawCycle - completedCycles;

    const isStepping = completedCycles < maxSteps && phase >= stanceEnd;
    let stepFrac = 0;
    let hoofStrikePulse = 0;
    let subtleWeightSettleY = 0;

    if (isStepping) {
      const u = (phase - stanceEnd) / (1 - stanceEnd); // 0..1 across active step
      stepFrac = 0.5 - 0.5 * Math.cos(Math.PI * u); // smooth ease-in-out stride
      // Subtle grounded weight drop as the hoof settles into sand (~0.9px max, never bouncy)
      subtleWeightSettleY = Math.sin(Math.PI * u) * 0.9;
      // Hoof-plant impulse peaks gently as weight transfers onto sand near u = 0.85
      const plantDist = Math.abs(u - 0.86);
      hoofStrikePulse = plantDist < 0.22 ? Math.pow(1 - plantDist / 0.22, 2) : 0;
    }

    const effectiveSteps = Math.min(maxSteps, completedCycles + stepFrac);
    // Gentle non-linear perspective easing: slightly smaller apparent strides as goat recedes
    const normalizedSteps = effectiveSteps / maxSteps;
    const stepJourney = 1 - Math.pow(1 - normalizedSteps, 1.35);
    const fragmentPush = frag >= 1 ? 0.14 : 0;
    const walkProgress = Math.min(1, stepJourney * 0.88 + fragmentPush);

    // Integer step count increments strictly once per planted hoof (~1.16s, 2.46s, 3.76s...)
    const plantOffsetSec = stepPeriod * (1 - (stanceEnd + (1 - stanceEnd) * 0.86));
    const stepIndex = Math.min(maxSteps, Math.floor((t + plantOffsetSec) / stepPeriod));

    // Follow the exact desert trail vector from (36%, 84%) toward the sandstone ruins — ZERO rotation!
    const dxPx = round2(walkProgress * 102);
    const dyPx = round2(-walkProgress * 44 + subtleWeightSettleY);
    const scaleFactor = Number((1.0 - walkProgress * 0.165).toFixed(4));

    return {
      dxPx,
      dyPx,
      scaleFactor,
      rotateDeg: 0,
      transformOrigin,
      cssTransform: `translate3d(${dxPx}px, ${dyPx}px, 0) scale(${scaleFactor})`,
      walkProgress: Number(walkProgress.toFixed(3)),
      stepIndex,
      isStepping,
      hoofStrikePulse: Number(hoofStrikePulse.toFixed(3)),
      groundAnchorPct: { xPct: 36.2, yPct: 84.5 },
    };
  }

  if (movementId === 'm4_retorno') {
    // Anchor at top-center (50% 0%) so scaling <= 1.0 & dyPx >= 0 NEVER lifts horn tips above rest!
    const transformOrigin = '50% 0%';
    if (reducedMotion) {
      return {
        dxPx: 0,
        dyPx: 0,
        scaleFactor: 1,
        rotateDeg: 0,
        transformOrigin,
        cssTransform: 'translate3d(0px, 0px, 0) scale(1)',
        walkProgress: 0,
        stepIndex: 0,
        isStepping: false,
        hoofStrikePulse: 0,
        groundAnchorPct: { xPct: 52.8, yPct: 95.8 },
      };
    }

    // Slow, solemn approaching footsteps every 1.65s — ZERO sideways sway, ZERO cutout tilt!
    const stepPeriod = PROLOGUE_RETURN_STEP_SEC;
    const stanceEnd = 0.6;
    const maxSteps = 9;

    const rawCycle = t / stepPeriod;
    const completedCycles = Math.floor(rawCycle);
    const phase = rawCycle - completedCycles;

    const isStepping = completedCycles < maxSteps && phase >= stanceEnd;
    let stepFrac = 0;
    let hoofStrikePulse = 0;
    let stepSettleY = 0;

    if (isStepping) {
      const u = (phase - stanceEnd) / (1 - stanceEnd);
      stepFrac = 0.5 - 0.5 * Math.cos(Math.PI * u);
      stepSettleY = Math.sin(Math.PI * u) * 1.1; // strictly >= 0 downward grounded weight
      const plantDist = Math.abs(u - 0.88);
      hoofStrikePulse = plantDist < 0.2 ? Math.pow(1 - plantDist / 0.2, 2) : 0;
    }

    const effectiveSteps = Math.min(maxSteps, completedCycles + stepFrac);
    const stepJourney = 1 - Math.pow(1 - effectiveSteps / maxSteps, 1.25);
    const fragmentStep = frag >= 1 ? 0.18 : 0;
    const walkProgress = Math.min(1, stepJourney * 0.84 + fragmentStep);

    const plantOffsetSec = stepPeriod * (1 - (stanceEnd + (1 - stanceEnd) * 0.88));
    const stepIndex = Math.min(maxSteps, Math.floor((t + plantOffsetSec) / stepPeriod));

    // Approaches gently from slightly further back (0.958 -> 0.998, strictly <= 1.0!)
    const scaleFactor = Number((0.958 + walkProgress * 0.04).toFixed(4));
    const approachSettleY = (1 - walkProgress) * 7.0;
    const dyPx = round2(Math.max(0, approachSettleY + stepSettleY));

    return {
      dxPx: 0,
      dyPx,
      scaleFactor,
      rotateDeg: 0,
      transformOrigin,
      cssTransform: `translate3d(0px, ${dyPx}px, 0) scale(${scaleFactor})`,
      walkProgress: Number(walkProgress.toFixed(3)),
      stepIndex,
      isStepping,
      hoofStrikePulse: Number(hoofStrikePulse.toFixed(3)),
      groundAnchorPct: { xPct: 52.8, yPct: 95.8 },
    };
  }

  return {
    dxPx: 0,
    dyPx: 0,
    scaleFactor: 1,
    rotateDeg: 0,
    transformOrigin: '50% 50%',
    cssTransform: 'translate3d(0px, 0px, 0) scale(1)',
    walkProgress: 0,
    stepIndex: 0,
    isStepping: false,
    hoofStrikePulse: 0,
    groundAnchorPct: null,
  };
}

/**
 * Pure choreography for the wordless observational café-entrance scene:
 * Zero text on screen, rising rain sound, and a slow hypnotic zoom directly
 * into the half-open wooden café doorway in `rua_chuvosa.webp` (x ≈ 26.5%, y ≈ 52.5%).
 */
export function computePrologueEntranceZoom(
  elapsedSec: number,
  reducedMotion = false
): PrologueEntranceZoomState {
  const duration = reducedMotion ? 2.4 : PROLOGUE_ENTRANCE_APPROACH_SEC;
  const t = Math.max(0, elapsedSec);
  const progress = Math.max(0, Math.min(1, t / duration));
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress);
  const transformOrigin = '26.5% 52.5%';

  const scale = reducedMotion ? 1.0 : Number((1.0 + eased * 0.42).toFixed(4));
  // Smoothly swell rain acoustic blend from 0.85 -> 1.32 as camera nears the rainy threshold
  const rainBlend = Number((0.85 + eased * 0.47).toFixed(3));
  // Gentle fade-out veil only during the final 16% of the approach
  const closingVeilOpacity =
    progress <= 0.84
      ? 0
      : Number(Math.min(1, (progress - 0.84) / 0.16).toFixed(3));

  return {
    progress: Number(progress.toFixed(3)),
    scale,
    transformOrigin,
    cssTransform: `scale(${scale})`,
    rainBlend,
    closingVeilOpacity,
    completed: progress >= 1,
  };
}

/**
 * Parses a CSS percentage pair like `'50% 4%'` into normalized `[0..1, 0..1]` fractions.
 */
export function parseCssPercentPair(pair: string): { xFrac: number; yFrac: number } {
  const parts = pair.trim().split(/\s+/);
  const parsePart = (token: string | undefined, fallback: number): number => {
    if (!token) return fallback;
    if (token === 'left' || token === 'top') return 0;
    if (token === 'center') return 0.5;
    if (token === 'right' || token === 'bottom') return 1;
    const num = Number.parseFloat(token);
    if (!Number.isFinite(num)) return fallback;
    return token.endsWith('%') ? num / 100 : num;
  };
  return {
    xFrac: parsePart(parts[0], 0.5),
    yFrac: parsePart(parts[1], 0.5),
  };
}

/**
 * Computes the exact stage-pixel rectangle of an image rendered with `object-fit: cover`
 * and `object-position` inside a stage of size `(stageWidth, stageHeight)`.
 */
export function computeObjectCoverRect(
  paintingSize: { width: number; height: number },
  stageSize: { width: number; height: number },
  objectPosition: string
): PaintingCoverRect {
  const imgW = Math.max(1, paintingSize.width);
  const imgH = Math.max(1, paintingSize.height);
  const stageW = Math.max(1, stageSize.width);
  const stageH = Math.max(1, stageSize.height);
  const { xFrac, yFrac } = parseCssPercentPair(objectPosition);

  const coverScale = Math.max(stageW / imgW, stageH / imgH);
  const renderWidth = imgW * coverScale;
  const renderHeight = imgH * coverScale;
  const offsetX = (stageW - renderWidth) * xFrac;
  const offsetY = (stageH - renderHeight) * yFrac;

  return {
    renderWidth,
    renderHeight,
    offsetX,
    offsetY,
    coverScale,
  };
}

/**
 * Projects a normalized coordinate `(xPct, yPct)` in the ORIGINAL source painting
 * into live stage coordinates, accounting for:
 * - source painting aspect ratio vs viewport aspect ratio (`object-cover` crop),
 * - CSS `object-position`,
 * - the target plane's active scale, transform-origin, and `(x, y)` displacement.
 *
 * Ensures lantern glow, candle glow, altar fire, coffee cup steam, and window masks
 * never drift off their visual anchors at any screen size or pointer offset.
 */
export function projectPaintingPointToStage(
  paintingPoint: { xPct: number; yPct: number },
  paintingSize: { width: number; height: number },
  stageSize: { width: number; height: number },
  objectPosition: string,
  planeTransform: Pick<ComputedLayerTransform, 'x' | 'y' | 'scale' | 'transformOrigin'>
): ProjectedStagePoint {
  const cover = computeObjectCoverRect(paintingSize, stageSize, objectPosition);
  const baseX = cover.offsetX + (paintingPoint.xPct / 100) * cover.renderWidth;
  const baseY = cover.offsetY + (paintingPoint.yPct / 100) * cover.renderHeight;

  const origin = parseCssPercentPair(planeTransform.transformOrigin);
  const originX = origin.xFrac * stageSize.width;
  const originY = origin.yFrac * stageSize.height;

  const finalX = originX + (baseX - originX) * planeTransform.scale + planeTransform.x;
  const finalY = originY + (baseY - originY) * planeTransform.scale + planeTransform.y;

  return {
    x: finalX,
    y: finalY,
    xPct: (finalX / Math.max(1, stageSize.width)) * 100,
    yPct: (finalY / Math.max(1, stageSize.height)) * 100,
    pixelScale: cover.coverScale * planeTransform.scale,
  };
}

/**
 * Computes single-source-of-truth 3-plane transforms (`background`, `midground`, `foreground`)
 * combining pointer parallax, organic slow camera drift, and gentle fragment-driven dolly
 * in ONE transform per plane.
 *
 * Guarantees:
 * - Zero duplicated parallax: each visual plane applies this transform exactly once.
 * - Strict depth ordering: |bg| < |mid| < |fg| on layered scenes.
 * - `reducedMotion = true` zeroes displacement and drift cleanly and keeps images completely stable.
 * - `m4_retorno` preserves Bode's head and horns completely visible across 1280x720, 1440x900, 1920x1080, and 2560x1080.
 */
export function computePrologueLayerTransforms(
  movementId: string,
  pointerNorm: { nx: number; ny: number },
  options: {
    reducedMotion?: boolean;
    driftSeconds?: number;
    fragmentProgress?: number;
  } = {}
): PrologueLayerTransforms {
  const staging = getPrologueMovementStaging(movementId);
  const reducedMotion = Boolean(options.reducedMotion);
  const nx = reducedMotion ? 0 : clampUnit(pointerNorm.nx);
  const ny = reducedMotion ? 0 : clampUnit(pointerNorm.ny);
  const t = reducedMotion ? 0 : Math.max(0, options.driftSeconds ?? 0);
  const fragProg = reducedMotion ? 0 : Math.max(0, Math.min(1, options.fragmentProgress ?? 0));

  const driftOmega = (Math.PI * 2) / Math.max(1, staging.cameraDrift.periodSec);
  const driftSin = reducedMotion ? 0 : Math.sin(t * driftOmega);
  const driftCos = reducedMotion ? 0 : Math.cos(t * driftOmega * 0.72);
  const driftScale = reducedMotion
    ? 0
    : ((Math.sin(t * driftOmega * 0.5 - Math.PI / 2) + 1) * 0.5) * staging.cameraDrift.scaleDelta;

  // Gentle cinematic camera advance across fragments (e.g. slight pan toward live goat in M1, glide toward cup in M5)
  const fragPanX =
    movementId === 'm1_dois_bodes'
      ? -fragProg * 14
      : movementId === 'm3_deserto'
        ? -fragProg * 10
        : 0;
  const fragScaleBoost =
    movementId === 'm2_maos_faltas'
      ? fragProg * 0.018
      : movementId === 'm5_cadeira_xicara'
        ? fragProg * 0.024
        : movementId === 'm6_portal_abertura'
          ? fragProg * 0.018
          : 0;

  const buildLayer = (
    plane: ProloguePlaneName,
    spec: ParallaxDepthSpec,
    driftMultiplier: number,
    scaleMultiplier: number
  ): ComputedLayerTransform => {
    const isBodeSubject = Boolean(staging.subjectSafety && plane === 'midground');
    const isPortalTitleCard = movementId === 'm6_portal_abertura' && plane === 'midground';

    const restOffsetY = isBodeSubject ? (staging.subjectSafety?.restOffsetYPx ?? 0) : 0;
    const rawX =
      -nx * spec.maxX +
      driftSin * staging.cameraDrift.dxPx * driftMultiplier +
      fragPanX * driftMultiplier;
    const rawY = -ny * spec.maxY + driftCos * staging.cameraDrift.dyPx * driftMultiplier + restOffsetY;

    const x = round2(rawX);
    const y = round2(rawY);

    let baseLayerScale: number;
    if (reducedMotion) {
      baseLayerScale = isBodeSubject ? (staging.subjectSafety?.restScale ?? 1) : 1;
    } else if (isBodeSubject) {
      baseLayerScale = (staging.subjectSafety?.restScale ?? 1) + driftScale * 0.45;
    } else if (isPortalTitleCard) {
      // Keep Portal I title typography completely crisp & stable (no zoom wobble)
      baseLayerScale = 1;
    } else {
      baseLayerScale = staging.baseScale + (driftScale + fragScaleBoost) * scaleMultiplier;
    }

    const scale = Number(baseLayerScale.toFixed(4));
    const transformOrigin = isPortalTitleCard ? '50% 46%' : staging.transformOrigin;

    return {
      x,
      y,
      scale,
      transformOrigin,
      cssTransform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
    };
  };

  return {
    background: buildLayer('background', staging.parallax.background, 0.45, 0.65),
    midground: buildLayer('midground', staging.parallax.midground, 1.0, 1.0),
    foreground: buildLayer('foreground', staging.parallax.foreground, 1.48, 1.18),
  };
}
