import { ASSETS } from './assets';
import { TextSpeedMode } from './types';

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

export interface PrologueFragmentPlateOverride {
  /** Stable identifier for this companion storyboard plate */
  id: string;
  /** Runtime painting asset path */
  plateSrc: string;
  /** Accessible scene description tailored to this exact ritual stage */
  imageAlt: string;
  /** Natural pixel dimensions of the companion painting */
  paintingSize: { width: number; height: number };
  /** Tailored CSS object-position preserving critical composition subjects */
  objectPosition: string;
  /** Tailored CSS transform-origin aligned with focal / top-safe point */
  transformOrigin: string;
  /** Optional top scrim restraint (e.g. 'gentle' when Bode's horns sit near the top) */
  topScrimStyle?: 'standard' | 'gentle';
  /** Optional subject safety bounds when top headroom is critical */
  subjectSafety?: PrologueSubjectSafetyTuning;
  /** Optional slow sky cloud bank tint behind/over the painting */
  skyCloudTone?: 'dusk' | 'desert' | 'storm' | 'none';
  /** Breathing light sources measured from this specific companion painting */
  lights: readonly BreathingLightSpec[];
  /** Atmospheric adjustments matching this stage of the ritual */
  atmospherePatch?: Partial<PrologueAtmosphereSpec>;
}

export interface ResolvedPrologueFragmentStaging {
  staging: PrologueMovementStaging;
  fragmentPlate: PrologueFragmentPlateOverride | null;
  visualKey: string;
}

export interface PrologueLightShaftSpec {
  /** Horizontal anchor in % of stage width */
  xPct: number;
  /** Beam width in % of stage width */
  widthPct: number;
  /** Slant angle in degrees */
  angleDeg: number;
  /** Primary volumetric beam tint (soft rgba) */
  color: string;
  /** Peak opacity (subtle cinematic depth, never harsh) */
  opacity: number;
  /** Slow horizontal sway amplitude in px */
  driftPx: number;
  /** Breathing period in seconds */
  periodSec: number;
}

export interface PrologueShotMotionSpec {
  /** Nominal continuous shot travel duration in seconds */
  durationSec: number;
  /** Additive scale offset at start of beat (>= 0.014 so edges never bleed during pan) */
  startScaleDelta: number;
  /** Additive scale offset at end of beat */
  endScaleDelta: number;
  /** Directed horizontal pan from startX -> endX in CSS px */
  startX: number;
  endX: number;
  /** Directed vertical crane/tilt travel from startY -> endY in CSS px (strictly 0 on M4) */
  startY: number;
  endY: number;
  /** Optional subtle diagonal volumetric light beam for moving depth over painted surfaces */
  lightShaft: PrologueLightShaftSpec | null;
  /** Subtle atmospheric cinema color-grade tint */
  filmTint: string;
  /** Warm vs cool foreground bokeh/mote tone for 2.5D depth on single-plate beats */
  bokehTone: 'amber' | 'ochre' | 'rain' | 'hearth';
}

export interface ComputedPrologueShotCamera {
  scaleDelta: number;
  dxPx: number;
  dyPx: number;
  /** 0..1 continuous normalized shot progress */
  progress: number;
  spec: PrologueShotMotionSpec;
}

export const PROLOGUE_TRANSITION_TIMING = {
  /** Seamless overlapping optical lap-dissolve between movements */
  crossfadeMs: 1000,
  /** Seamless overlapping optical dissolve between companion storyboard frames inside the same movement */
  fragmentCrossfadeMs: 960,
  /** Brief contemplative ritual pause before new movement text begins revealing */
  textRevealPauseMs: 320,
  /** Zero vertical slide-drop — smooth optical lap-dissolve keeps horizon & horn tips steady */
  shiftPx: 0,
} as const;

/**
 * Computes the contemplative hold duration (in ms) after a prologue fragment finishes
 * revealing before automatically advancing to the next storyboard beat.
 *
 * - Honors `textSpeed` (`slow`, `normal`, `fast`, `instant`) and `immediate` reveal
 *   (when instant text or reduced motion displays the whole block at once, grants full
 *   comfortable reading time so the viewer is never rushed).
 * - Grants extra breathing room on living scenic beats (M3 desert walking footsteps,
 *   M4 desert-to-rain approach, and M6 Portal I title card) so the visual cinema lands.
 */
export function computePrologueAutoHoldMs(options: {
  movementId: string;
  fragmentIndex: number;
  textLength: number;
  textSpeed?: TextSpeedMode;
  immediate?: boolean;
}): number {
  const len = Math.max(0, options.textLength);
  const speed: TextSpeedMode = options.textSpeed ?? 'normal';
  const isImmediate = Boolean(options.immediate) || speed === 'instant';

  // Scenic breathing bonus on key living-motion plates & the Portal I title card
  let scenicBonusMs = 0;
  if (options.movementId === 'm3_deserto' && options.fragmentIndex === 0) {
    scenicBonusMs = 1500; // let 3+ deliberate 1.3s desert footsteps breathe
  } else if (options.movementId === 'm4_retorno' && options.fragmentIndex === 0) {
    scenicBonusMs = 1100; // let the Bode's approaching stride & lantern sway register
  } else if (options.movementId === 'm5_cadeira_xicara' && options.fragmentIndex === 1) {
    scenicBonusMs = 900; // let the served steaming cup & gothic window rain settle
  } else if (options.movementId === 'm6_portal_abertura') {
    scenicBonusMs = 1700; // solemn gravitas for the Portal I title card before entering rain zoom
  }

  if (isImmediate) {
    // Full reading duration when the entire block appeared instantaneously
    const readingMs = Math.round(2700 + len * 36);
    return Math.min(8800, Math.max(3600, readingMs + scenicBonusMs));
  }

  const speedMultiplier = speed === 'slow' ? 1.26 : speed === 'fast' ? 0.78 : 1.0;
  const postRevealBase = Math.round((2350 + len * 14) * speedMultiplier);
  return Math.min(6800, Math.max(2400, postRevealBase + scenicBonusMs));
}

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
      // Genuine 3-plane depth: distant empty horizon & heavy storm sky < solitary walking goat < foreground desert rocks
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
        coreColor: 'rgba(222, 154, 78, 0.20)',
        midColor: 'rgba(156, 90, 40, 0.07)',
        minOpacity: 0.56,
        maxOpacity: 0.96,
        periodSec: 6.8,
      },
    ],
    atmosphere: {
      dustStrength: 0.94,
      groundSandStrength: 0.96,
      windStreaksStrength: 0.90,
      cloudDriftStrength: 0.88,
      emberStrength: 0,
      emberOrigin: null,
      rainStrength: 0,
      rainZone: 'none',
      mistStrength: 0.36,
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

/**
 * Curated per-fragment companion storyboard plates synchronized with the literary blocks
 * of the Prologue so each stage of the ancient ritual, the exile, the return, and the
 * pouring of the first cup unfolds visually while preserving every approved hero painting
 * and separated depth scene (`m3_deserto`, `m4_retorno`, `m5_cadeira_xicara`) on its anchor beat.
 */
export const PROLOGUE_FRAGMENT_PLATES: Readonly<
  Record<string, Readonly<Partial<Record<number, PrologueFragmentPlateOverride>>>>
> = {
  m1_dois_bodes: {
    0: {
      id: 'm1_f0_cascos_umbral',
      plateSrc: ASSETS.prologoM1CascosUmbral,
      imageAlt:
        'Bode negro solitário emergindo da fumaça de incenso diante de um umbral de pedra antiga, com cascos firmes sobre as lajes rachadas',
      paintingSize: { width: 1376, height: 768 },
      objectPosition: '50% 30%',
      transformOrigin: '50% 30%',
      topScrimStyle: 'standard',
      skyCloudTone: 'dusk',
      lights: [
        {
          // Recessed bronze brazier fire inside the stone threshold
          xPct: 37.8,
          yPct: 60.2,
          plane: 'midground',
          radiusXPct: 24,
          radiusYPct: 28,
          coreColor: 'rgba(244, 158, 68, 0.30)',
          midColor: 'rgba(184, 96, 36, 0.11)',
          minOpacity: 0.54,
          maxOpacity: 1,
          periodSec: 3.4,
        },
        {
          // Stormy twilight sky break above the dark horns
          xPct: 54.0,
          yPct: 22.0,
          plane: 'midground',
          radiusXPct: 30,
          radiusYPct: 22,
          coreColor: 'rgba(156, 182, 206, 0.14)',
          midColor: 'rgba(84, 108, 132, 0.04)',
          minOpacity: 0.52,
          maxOpacity: 0.92,
          periodSec: 7.0,
        },
      ],
      atmospherePatch: {
        dustStrength: 0.46,
        groundSandStrength: 0.14,
        windStreaksStrength: 0.36,
        cloudDriftStrength: 0.44,
        emberStrength: 0.82,
        emberOrigin: { xPct: 37.8, yPct: 59.0, widthPct: 4.4, plane: 'midground' },
        smokeStrength: 0.68,
        smokeOrigin: { xPct: 37.8, yPct: 56.8, widthPct: 8.2, plane: 'midground' },
        mistStrength: 0.24,
      },
    },
    2: {
      id: 'm1_f2_sorte_altar',
      plateSrc: ASSETS.prologoM1SorteAltar,
      imageAlt:
        'Mãos antigas lançando pedras de sorte diante do braseiro aceso enquanto os dois bodes permanecem separados junto ao altar',
      paintingSize: { width: 1376, height: 768 },
      objectPosition: '50% 36%',
      transformOrigin: '50% 36%',
      topScrimStyle: 'standard',
      skyCloudTone: 'dusk',
      lights: [
        {
          // Altar brazier flame on the left cliff ledge
          xPct: 31.4,
          yPct: 51.0,
          plane: 'midground',
          radiusXPct: 24,
          radiusYPct: 28,
          coreColor: 'rgba(246, 160, 68, 0.32)',
          midColor: 'rgba(188, 96, 36, 0.11)',
          minOpacity: 0.52,
          maxOpacity: 1,
          periodSec: 3.2,
        },
        {
          // Warm firelight catching the carved stone lots in the hands
          xPct: 64.0,
          yPct: 60.0,
          plane: 'midground',
          radiusXPct: 22,
          radiusYPct: 24,
          coreColor: 'rgba(232, 162, 86, 0.18)',
          midColor: 'rgba(164, 98, 42, 0.05)',
          minOpacity: 0.56,
          maxOpacity: 0.96,
          periodSec: 4.5,
        },
      ],
      atmospherePatch: {
        dustStrength: 0.52,
        groundSandStrength: 0.18,
        windStreaksStrength: 0.44,
        cloudDriftStrength: 0.52,
        emberStrength: 0.90,
        emberOrigin: { xPct: 31.4, yPct: 49.5, widthPct: 4.6, plane: 'midground' },
        smokeStrength: 0.64,
        smokeOrigin: { xPct: 60.5, yPct: 54.0, widthPct: 8.5, plane: 'midground' },
      },
    },
  },
  m2_maos_faltas: {
    1: {
      id: 'm2_f1_expulsao_portao',
      plateSrc: ASSETS.prologoM2ExpulsaoPortao,
      imageAlt:
        'O bode negro atravessando sozinho o portão de pedra da cidade rumo ao deserto ocre sob o olhar silencioso de vultos com tochas',
      paintingSize: { width: 1376, height: 768 },
      objectPosition: '50% 36%',
      transformOrigin: '50% 36%',
      topScrimStyle: 'standard',
      skyCloudTone: 'storm',
      lights: [
        {
          // Warm torchlight held by distant silhouettes inside the stone archway
          xPct: 24.0,
          yPct: 44.0,
          plane: 'midground',
          radiusXPct: 18,
          radiusYPct: 26,
          coreColor: 'rgba(246, 174, 78, 0.28)',
          midColor: 'rgba(182, 102, 40, 0.10)',
          minOpacity: 0.50,
          maxOpacity: 1,
          periodSec: 3.3,
        },
        {
          // Pale ochre break on the distant desert horizon
          xPct: 70.5,
          yPct: 46.5,
          plane: 'midground',
          radiusXPct: 28,
          radiusYPct: 16,
          coreColor: 'rgba(224, 172, 106, 0.15)',
          midColor: 'rgba(154, 104, 54, 0.05)',
          minOpacity: 0.55,
          maxOpacity: 0.94,
          periodSec: 6.4,
        },
      ],
      atmospherePatch: {
        dustStrength: 0.72,
        groundSandStrength: 0.46,
        windStreaksStrength: 0.52,
        cloudDriftStrength: 0.56,
        emberStrength: 0.34,
        emberOrigin: { xPct: 24.8, yPct: 43.2, widthPct: 8.2, plane: 'midground' },
        smokeStrength: 0.30,
        smokeOrigin: { xPct: 22.8, yPct: 41.0, widthPct: 9.0, plane: 'midground' },
        mistStrength: 0.24,
      },
    },
  },
  m3_deserto: {
    1: {
      id: 'm3_f1_olhos_retorno',
      plateSrc: ASSETS.prologoM3OlhosRetorno,
      imageAlt:
        'O bode negro detido no vento do deserto voltando o rosto antigo e calmo, com areia dourada presa ao pelo escuro e os cascos gastos sobre a pedra',
      paintingSize: { width: 1376, height: 768 },
      objectPosition: '50% 24%',
      transformOrigin: '50% 24%',
      topScrimStyle: 'gentle',
      skyCloudTone: 'desert',
      lights: [
        {
          // Low burning ochre sunset along the left desert horizon
          xPct: 20.0,
          yPct: 38.5,
          plane: 'midground',
          radiusXPct: 36,
          radiusYPct: 26,
          coreColor: 'rgba(236, 168, 86, 0.22)',
          midColor: 'rgba(176, 102, 46, 0.08)',
          minOpacity: 0.58,
          maxOpacity: 1,
          periodSec: 6.2,
        },
        {
          // Subtle warm rim catchlight on the goat's ancient amber gaze
          xPct: 52.0,
          yPct: 34.5,
          plane: 'midground',
          radiusXPct: 14,
          radiusYPct: 14,
          coreColor: 'rgba(242, 184, 96, 0.14)',
          midColor: 'rgba(182, 118, 48, 0.04)',
          minOpacity: 0.52,
          maxOpacity: 0.90,
          periodSec: 5.0,
        },
      ],
      atmospherePatch: {
        dustStrength: 0.88,
        groundSandStrength: 0.84,
        windStreaksStrength: 0.78,
        cloudDriftStrength: 0.68,
        mistStrength: 0.26,
      },
    },
  },
  m4_retorno: {
    1: {
      id: 'm4_f1_limiar_porta',
      plateSrc: ASSETS.prologoM4LimiarPorta,
      imageAlt:
        'O Bode de casaco escuro com a lamparina acesa já na rua gótica de paralelepípedos molhados sob a chuva, diante da porta iluminada da cafeteria',
      paintingSize: { width: 1376, height: 768 },
      // Top-anchored framing + subjectSafety guarantee horn tips stay 100% unclipped across all aspect ratios
      objectPosition: '50% 0%',
      transformOrigin: '50% 0%',
      topScrimStyle: 'gentle',
      subjectSafety: {
        criticalTopYPct: 5.2,
        criticalBottomYPct: 96.2,
        restScale: 0.99,
        restOffsetYPx: 4,
      },
      skyCloudTone: 'storm',
      lights: [
        {
          // Bode's warm glowing brass oil lantern in the rain
          xPct: 63.8,
          yPct: 64.5,
          plane: 'midground',
          radiusXPct: 18,
          radiusYPct: 24,
          coreColor: 'rgba(252, 188, 90, 0.34)',
          midColor: 'rgba(202, 126, 44, 0.13)',
          minOpacity: 0.58,
          maxOpacity: 1,
          periodSec: 3.4,
        },
        {
          // Warm amber leaded-glass café doorway on the right
          xPct: 95.0,
          yPct: 34.5,
          plane: 'midground',
          radiusXPct: 16,
          radiusYPct: 28,
          coreColor: 'rgba(242, 170, 78, 0.28)',
          midColor: 'rgba(184, 110, 40, 0.09)',
          minOpacity: 0.62,
          maxOpacity: 1,
          periodSec: 5.4,
        },
        {
          // Distant warm rain-streaked windows across the cobblestone street on the left
          xPct: 12.0,
          yPct: 48.0,
          plane: 'midground',
          radiusXPct: 18,
          radiusYPct: 24,
          coreColor: 'rgba(232, 160, 76, 0.18)',
          midColor: 'rgba(164, 98, 38, 0.06)',
          minOpacity: 0.55,
          maxOpacity: 0.92,
          periodSec: 6.8,
        },
      ],
      atmospherePatch: {
        // Desert sand has yielded completely to the pouring gothic street rain
        dustStrength: 0.08,
        groundSandStrength: 0,
        windStreaksStrength: 0.44,
        cloudDriftStrength: 0.48,
        rainStrength: 0.92,
        rainZone: 'full',
        mistStrength: 0.46,
        streetReflectionStrength: 0.62,
      },
    },
  },
  m5_cadeira_xicara: {
    0: {
      id: 'm5_f0_servindo_cafe',
      plateSrc: ASSETS.prologoM5ServindoCafe,
      imageAlt:
        'O Bode ao lado da mesa de carvalho servindo silenciosamente o café fumegante do bule de cobre na xícara diante da cadeira adulta vazia',
      paintingSize: { width: 1376, height: 768 },
      objectPosition: '50% 18%',
      transformOrigin: '50% 18%',
      topScrimStyle: 'gentle',
      skyCloudTone: 'none',
      lights: [
        {
          // Hanging brass pendant lamp above the counter
          xPct: 37.0,
          yPct: 36.1,
          plane: 'midground',
          radiusXPct: 24,
          radiusYPct: 28,
          coreColor: 'rgba(248, 182, 88, 0.30)',
          midColor: 'rgba(188, 116, 46, 0.10)',
          minOpacity: 0.60,
          maxOpacity: 1,
          periodSec: 4.6,
        },
        {
          // Warm candle flames glowing along the stone arch on the right behind the Bode
          xPct: 78.6,
          yPct: 34.0,
          plane: 'midground',
          radiusXPct: 14,
          radiusYPct: 20,
          coreColor: 'rgba(250, 192, 98, 0.28)',
          midColor: 'rgba(196, 122, 46, 0.09)',
          minOpacity: 0.54,
          maxOpacity: 1,
          periodSec: 3.1,
        },
        {
          // Cool rainy gothic arched windows on the left
          xPct: 12.2,
          yPct: 42.0,
          plane: 'midground',
          radiusXPct: 20,
          radiusYPct: 44,
          coreColor: 'rgba(168, 198, 224, 0.17)',
          midColor: 'rgba(116, 148, 176, 0.05)',
          minOpacity: 0.52,
          maxOpacity: 0.96,
          periodSec: 6.4,
        },
      ],
      atmospherePatch: {
        dustStrength: 0.36,
        rainStrength: 0,
        rainZone: 'none',
        mistStrength: 0.16,
        // Live steam rises directly from the stoneware cup rim being poured!
        steamOrigin: { xPct: 49.8, yPct: 78.2, widthPct: 5.4, plane: 'midground' },
      },
    },
  },
};

export function getPrologueMovementStaging(movementId: string): PrologueMovementStaging {
  return PROLOGUE_MOVEMENT_STAGING[movementId] ?? FALLBACK_STAGING;
}

export function getPrologueFragmentPlate(
  movementId: string,
  fragmentIndex: number
): PrologueFragmentPlateOverride | null {
  return PROLOGUE_FRAGMENT_PLATES[movementId]?.[fragmentIndex] ?? null;
}

/**
 * Resolves the effective visual staging for a specific `(movementId, fragmentIndex)` beat.
 * - On anchor beats without a fragment override, returns the exact movement staging (preserving
 *   all separated depth layers, M3 walking desert goat, M4 desert-to-street Bode, and M5 masked window rain).
 * - On companion storyboard beats, merges the plate's framing, lighting, and atmosphere cleanly.
 */
export function resolvePrologueEffectiveStaging(
  movementId: string,
  fragmentIndex: number
): ResolvedPrologueFragmentStaging {
  const base = getPrologueMovementStaging(movementId);
  const fragmentPlate = getPrologueFragmentPlate(movementId, fragmentIndex);
  if (!fragmentPlate) {
    return {
      staging: base,
      fragmentPlate: null,
      visualKey: `${movementId}:default`,
    };
  }
  return {
    staging: {
      ...base,
      paintingSize: fragmentPlate.paintingSize,
      separatedLayers: undefined,
      subjectSafety: fragmentPlate.subjectSafety ?? undefined,
      objectPosition: fragmentPlate.objectPosition,
      transformOrigin: fragmentPlate.transformOrigin,
      topScrimStyle: fragmentPlate.topScrimStyle ?? base.topScrimStyle,
      lights: fragmentPlate.lights,
      atmosphere: fragmentPlate.atmospherePatch
        ? { ...base.atmosphere, ...fragmentPlate.atmospherePatch }
        : base.atmosphere,
    },
    fragmentPlate,
    visualKey: `${movementId}:${fragmentPlate.id}`,
  };
}

/**
 * Returns every image URL needed to render a given prologue movement AND all of its
 * fragment storyboard companion plates (for eager zero-flash preloading).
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
  const fragMap = PROLOGUE_FRAGMENT_PLATES[movementId];
  if (fragMap) {
    for (const plate of Object.values(fragMap)) {
      if (plate?.plateSrc) push(plate.plateSrc);
    }
  }
  return urls;
}

/**
 * Returns every image URL across all 6 movements and all 6 companion plates plus
 * the rainy street entrance plate so PrologueView can eagerly decode the full
 * 12-beat sequence on mount with zero transition stutter.
 */
export function getAllPrologueAssetUrls(): string[] {
  const urls: string[] = [];
  const push = (u?: string | null) => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  push(ASSETS.prologoDoisBodes);
  push(ASSETS.prologoMaosFaltas);
  push(ASSETS.prologoDeserto);
  push(ASSETS.prologoRetorno);
  push(ASSETS.prologoMesaCadeiraAdulta);
  push(ASSETS.ruaChuvosa);

  for (const movementId of Object.keys(PROLOGUE_MOVEMENT_STAGING)) {
    for (const u of getPrologueMovementAssetUrls(movementId)) {
      push(u);
    }
  }
  return urls;
}

/**
 * Per-beat directed cinema camera choreography organized into 3 continuous narrative camera arcs
 * so consecutive optical dissolves stitch together like ONE unbroken animated film:
 *
 * - Act I (Ritual & Weight — M1 f0, M1 f1, M1 f2, M2 f0):
 *   Continuous solemn forward push-in deeper into firelight, incense, and ritual weight.
 * - Act II (Exile & Vast Solitude — M2 f1, M3 f0, M3 f1):
 *   Continuous lonely rightward tracking drift leaving the stone gate behind into an infinite
 *   empty wasteland under crushing storm clouds, then steady intimate push-in onto the goat's eyes.
 * - Act III (Return & Sanctuary — M4 f0, M4 f1, M5 f0, M5 f1, M6):
 *   Continuous homing forward push-in out of the storm toward the warm glowing doorway, inside to
 *   the pouring kettle, closer to the steaming cup, and across the rainy street into the entrance zoom.
 *
 * Safety invariants:
 * - `startScaleDelta` & `endScaleDelta` stay >= 0.016 so panning never exposes viewport edges.
 * - `m4_retorno:default` and `m4_retorno:m4_f1_limiar_porta` enforce `startY = endY = 0` so
 *   Bode's horn tips stay 100% unclipped across 1280x720, 1440x900, 1920x1080, and 2560x1080.
 */
export const PROLOGUE_SHOT_CHOREOGRAPHY: Readonly<Record<string, PrologueShotMotionSpec>> = {
  // ── ACT I: Continuous solemn forward push-in into the ancient ritual ──
  'm1_dois_bodes:m1_f0_cascos_umbral': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.092,
    startX: -12,
    endX: 12,
    startY: -6,
    endY: 4,
    lightShaft: {
      xPct: 38,
      widthPct: 26,
      angleDeg: 18,
      color: 'rgba(246, 176, 88, 0.14)',
      opacity: 0.72,
      driftPx: 26,
      periodSec: 9.5,
    },
    filmTint: 'linear-gradient(135deg, rgba(168, 96, 38, 0.09) 0%, rgba(12, 11, 14, 0.02) 55%, rgba(28, 36, 48, 0.10) 100%)',
    bokehTone: 'amber',
  },
  'm1_dois_bodes:default': {
    durationSec: 10.0,
    startScaleDelta: 0.018,
    endScaleDelta: 0.088,
    startX: -14,
    endX: 14,
    startY: -4,
    endY: 4,
    lightShaft: {
      xPct: 34,
      widthPct: 30,
      angleDeg: 16,
      color: 'rgba(242, 164, 76, 0.13)',
      opacity: 0.68,
      driftPx: 28,
      periodSec: 10.2,
    },
    filmTint: 'linear-gradient(125deg, rgba(196, 118, 44, 0.08) 0%, rgba(14, 12, 11, 0) 58%, rgba(20, 26, 36, 0.08) 100%)',
    bokehTone: 'amber',
  },
  'm1_dois_bodes:m1_f2_sorte_altar': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.092,
    startX: -14,
    endX: 14,
    startY: -4,
    endY: 5,
    lightShaft: {
      xPct: 56,
      widthPct: 24,
      angleDeg: 14,
      color: 'rgba(246, 174, 86, 0.14)',
      opacity: 0.68,
      driftPx: 22,
      periodSec: 8.8,
    },
    filmTint: 'linear-gradient(135deg, rgba(188, 108, 40, 0.09) 0%, rgba(10, 10, 12, 0.02) 64%, rgba(18, 22, 30, 0.08) 100%)',
    bokehTone: 'amber',
  },
  'm2_maos_faltas:default': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.090,
    startX: -11,
    endX: 11,
    startY: -3,
    endY: 5,
    lightShaft: {
      xPct: 45,
      widthPct: 24,
      angleDeg: 10,
      color: 'rgba(248, 192, 102, 0.16)',
      opacity: 0.76,
      driftPx: 18,
      periodSec: 8.4,
    },
    filmTint: 'radial-gradient(ellipse 75% 70% at 46% 18%, rgba(214, 146, 62, 0.09) 0%, rgba(10, 9, 10, 0.08) 100%)',
    bokehTone: 'amber',
  },

  // ── ACT II: Continuous lonely rightward exile tracking from the gate into the endless empty wasteland ──
  'm2_maos_faltas:m2_f1_expulsao_portao': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.076,
    startX: 22,
    endX: -22,
    startY: 3,
    endY: -3,
    lightShaft: {
      xPct: 62,
      widthPct: 30,
      angleDeg: 22,
      color: 'rgba(232, 176, 104, 0.13)',
      opacity: 0.66,
      driftPx: 30,
      periodSec: 11.0,
    },
    filmTint: 'linear-gradient(105deg, rgba(164, 96, 38, 0.08) 0%, rgba(14, 12, 11, 0.02) 48%, rgba(36, 44, 56, 0.11) 100%)',
    bokehTone: 'ochre',
  },
  'm3_deserto:default': {
    durationSec: 12.0,
    startScaleDelta: 0.018,
    endScaleDelta: 0.074,
    startX: 24,
    endX: -24,
    startY: 3,
    endY: -3,
    lightShaft: {
      xPct: 24,
      widthPct: 32,
      angleDeg: 24,
      color: 'rgba(226, 162, 86, 0.13)',
      opacity: 0.64,
      driftPx: 34,
      periodSec: 12.0,
    },
    filmTint: 'linear-gradient(115deg, rgba(196, 128, 60, 0.08) 0%, rgba(14, 13, 13, 0.04) 52%, rgba(18, 24, 34, 0.18) 100%)',
    bokehTone: 'ochre',
  },
  'm3_deserto:m3_f1_olhos_retorno': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.096,
    startX: 12,
    endX: -12,
    startY: 4,
    endY: -4,
    lightShaft: {
      xPct: 24,
      widthPct: 28,
      angleDeg: 22,
      color: 'rgba(230, 168, 92, 0.13)',
      opacity: 0.64,
      driftPx: 24,
      periodSec: 10.2,
    },
    filmTint: 'linear-gradient(115deg, rgba(190, 124, 58, 0.08) 0%, rgba(12, 11, 11, 0.03) 56%, rgba(18, 24, 34, 0.16) 100%)',
    bokehTone: 'ochre',
  },

  // ── ACT III: Continuous homing forward push-in out of the storm into the warm sanctuary ──
  'm4_retorno:default': {
    durationSec: 11.5,
    startScaleDelta: 0.02,
    endScaleDelta: 0.064,
    startX: 16,
    endX: -16,
    startY: 0,
    endY: 0,
    lightShaft: {
      xPct: 86,
      widthPct: 24,
      angleDeg: -18,
      color: 'rgba(246, 182, 88, 0.14)',
      opacity: 0.66,
      driftPx: 20,
      periodSec: 9.2,
    },
    filmTint: 'linear-gradient(90deg, rgba(188, 122, 54, 0.08) 0%, rgba(14, 15, 19, 0.02) 48%, rgba(84, 118, 148, 0.10) 100%)',
    bokehTone: 'rain',
  },
  'm4_retorno:m4_f1_limiar_porta': {
    durationSec: 10.5,
    startScaleDelta: 0.016,
    endScaleDelta: 0.056,
    startX: 16,
    endX: -16,
    startY: 0,
    endY: 0,
    lightShaft: {
      xPct: 88,
      widthPct: 26,
      angleDeg: -20,
      color: 'rgba(248, 182, 86, 0.16)',
      opacity: 0.72,
      driftPx: 18,
      periodSec: 8.6,
    },
    filmTint: 'linear-gradient(95deg, rgba(64, 92, 120, 0.09) 0%, rgba(12, 13, 16, 0.02) 55%, rgba(212, 144, 62, 0.10) 100%)',
    bokehTone: 'rain',
  },
  'm5_cadeira_xicara:m5_f0_servindo_cafe': {
    durationSec: 10.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.086,
    startX: 14,
    endX: -14,
    startY: -4,
    endY: 5,
    lightShaft: {
      xPct: 18,
      widthPct: 26,
      angleDeg: 24,
      color: 'rgba(176, 206, 232, 0.13)',
      opacity: 0.66,
      driftPx: 22,
      periodSec: 10.4,
    },
    filmTint: 'linear-gradient(105deg, rgba(96, 132, 164, 0.07) 0%, rgba(18, 14, 11, 0) 46%, rgba(214, 146, 66, 0.09) 100%)',
    bokehTone: 'hearth',
  },
  'm5_cadeira_xicara:default': {
    durationSec: 11.0,
    startScaleDelta: 0.018,
    endScaleDelta: 0.078,
    startX: 14,
    endX: -14,
    startY: 4,
    endY: -4,
    lightShaft: {
      xPct: 16,
      widthPct: 28,
      angleDeg: 26,
      color: 'rgba(174, 206, 232, 0.15)',
      opacity: 0.72,
      driftPx: 24,
      periodSec: 10.8,
    },
    filmTint: 'linear-gradient(108deg, rgba(102, 138, 168, 0.08) 0%, rgba(16, 13, 10, 0) 48%, rgba(214, 146, 66, 0.08) 100%)',
    bokehTone: 'hearth',
  },
  'm6_portal_abertura:default': {
    durationSec: 11.5,
    startScaleDelta: 0.018,
    endScaleDelta: 0.086,
    startX: 14,
    endX: -14,
    startY: 4,
    endY: -4,
    lightShaft: {
      xPct: 50,
      widthPct: 34,
      angleDeg: -10,
      color: 'rgba(226, 186, 122, 0.13)',
      opacity: 0.64,
      driftPx: 26,
      periodSec: 11.2,
    },
    filmTint: 'radial-gradient(ellipse 74% 68% at 50% 42%, rgba(214, 174, 108, 0.07) 0%, rgba(14, 18, 24, 0.12) 100%)',
    bokehTone: 'rain',
  },
};

const FALLBACK_SHOT_SPEC: PrologueShotMotionSpec = PROLOGUE_SHOT_CHOREOGRAPHY['m1_dois_bodes:default'];

export function getPrologueShotSpec(visualKey: string): PrologueShotMotionSpec {
  return PROLOGUE_SHOT_CHOREOGRAPHY[visualKey] ?? FALLBACK_SHOT_SPEC;
}

/**
 * Computes continuous, directed film-camera motion for the active prologue beat.
 *
 * Uses a silky cinema curve (smooth initial glide + gentle tail momentum past `durationSec`
 * via asymptotic easing) so the frame feels alive like a real camera dolly shot and NEVER
 * hits a sudden mechanical stop even if the viewer pauses reading.
 */
export function computePrologueShotCamera(
  visualKey: string,
  beatElapsedSec: number,
  reducedMotion = false
): ComputedPrologueShotCamera {
  const spec = getPrologueShotSpec(visualKey);
  if (reducedMotion) {
    return {
      scaleDelta: 0,
      dxPx: 0,
      dyPx: 0,
      progress: 0,
      spec,
    };
  }

  const t = Math.max(0, beatElapsedSec);
  const dur = Math.max(1, spec.durationSec);
  const rawU = t / dur;
  // Blend smooth S-curve within 0..1 with gentle asymptotic continuation beyond durationSec
  // so camera motion stays velvety and never snaps to a dead halt.
  let eased: number;
  if (rawU <= 1) {
    const smooth = 0.5 - 0.5 * Math.cos(Math.PI * rawU);
    eased = rawU * 0.32 + smooth * 0.68;
  } else {
    const overflow = rawU - 1;
    eased = 1 + 0.14 * (1 - Math.exp(-overflow * 0.85));
  }

  const scaleDelta = Number((spec.startScaleDelta + (spec.endScaleDelta - spec.startScaleDelta) * eased).toFixed(4));
  const dxPx = round2(spec.startX + (spec.endX - spec.startX) * eased);
  const dyPx = round2(spec.startY + (spec.endY - spec.startY) * eased);

  return {
    scaleDelta,
    dxPx,
    dyPx,
    progress: Number(Math.min(1, rawU).toFixed(4)),
    spec,
  };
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

    // Follow the lonely rocky desert trail into the vast empty horizon — slightly smaller
    // against the crushing storm sky so solitude and weight dominate the frame, ZERO rotation!
    const dxPx = round2(walkProgress * 108);
    const dyPx = round2(-walkProgress * 46 + subtleWeightSettleY);
    const scaleFactor = Number((0.90 - walkProgress * 0.22).toFixed(4));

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
    stagingOverride?: PrologueMovementStaging;
    /** Optional per-beat visual key & elapsed time to drive directed film-camera motion */
    visualKey?: string;
    beatElapsedSec?: number;
  } = {}
): PrologueLayerTransforms {
  const staging = options.stagingOverride ?? getPrologueMovementStaging(movementId);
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

  // Optional directed cinema shot choreography (active whenever beatElapsedSec is supplied by live RAF)
  const hasShotClock = !reducedMotion && typeof options.beatElapsedSec === 'number';
  const shotCamera = hasShotClock
    ? computePrologueShotCamera(options.visualKey ?? `${movementId}:default`, options.beatElapsedSec!, false)
    : null;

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
    scaleMultiplier: number,
    shotPanMultiplier: number,
    shotScaleMultiplier: number
  ): ComputedLayerTransform => {
    const isBodeSubject = Boolean(staging.subjectSafety && plane === 'midground');
    const isPortalTitleCard = movementId === 'm6_portal_abertura' && plane === 'midground';

    const restOffsetY = isBodeSubject ? (staging.subjectSafety?.restOffsetYPx ?? 0) : 0;
    const shotDx = shotCamera && !isPortalTitleCard ? shotCamera.dxPx * shotPanMultiplier : 0;
    // Strictly zero vertical shot travel on top-critical Bode subject or Portal title card
    const shotDy =
      shotCamera && !isPortalTitleCard && !isBodeSubject && staging.cameraDrift.dyPx > 0
        ? shotCamera.dyPx * shotPanMultiplier
        : 0;
    const shotScale = shotCamera && !isPortalTitleCard ? shotCamera.scaleDelta * shotScaleMultiplier : 0;

    const rawX =
      -nx * spec.maxX +
      driftSin * staging.cameraDrift.dxPx * driftMultiplier +
      fragPanX * driftMultiplier +
      shotDx;
    const rawY =
      -ny * spec.maxY +
      driftCos * staging.cameraDrift.dyPx * driftMultiplier +
      shotDy +
      restOffsetY;

    const x = round2(rawX);
    const y = round2(rawY);

    let baseLayerScale: number;
    if (reducedMotion) {
      baseLayerScale = isBodeSubject ? (staging.subjectSafety?.restScale ?? 1) : 1;
    } else if (isBodeSubject) {
      // Strictly bounded top-safe scale so Bode's horn tips keep full headroom across all viewports
      baseLayerScale = (staging.subjectSafety?.restScale ?? 1) + driftScale * 0.45 + Math.min(0.012, shotScale * 0.22);
    } else if (isPortalTitleCard) {
      // Keep Portal I title typography completely crisp & stable (no zoom wobble)
      baseLayerScale = 1;
    } else {
      baseLayerScale = staging.baseScale + (driftScale + fragScaleBoost) * scaleMultiplier + shotScale;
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
    background: buildLayer('background', staging.parallax.background, 0.45, 0.65, 0.56, 0.72),
    midground: buildLayer('midground', staging.parallax.midground, 1.0, 1.0, 1.0, 1.0),
    foreground: buildLayer('foreground', staging.parallax.foreground, 1.48, 1.18, 1.45, 1.2),
  };
}
