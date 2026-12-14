/**
 * Organic living presence & breathing engine for O Bode (inspired by quiet café companionship,
 * grounded in Café com o Bode's sober gothic Nigredo aesthetics).
 *
 * Pure deterministic evaluator so both live animation loops and unit tests share exact physics:
 * - Asymmetric natural breathing cycle (shorter inhale, brief crest pause, longer calm exhale)
 * - Periodic heavier sigh ("respiração que às vezes sai um ar mais pesado") every ~24s:
 *   deeper chest rise, eyelids softly lowering, longer weighted settle, warm exhale mist wisp,
 *   and a single deterministic `sighIndex` edge trigger for hushed low exhale audio
 * - Natural sporadic eye blinks (including occasional soft double-blink) when frontal face is visible
 * - Ultra-restrained speech-cadence presence when Bode is actively speaking
 * - 100% static neutral output when `reducedMotion === true`
 */

export const BODE_NORMAL_BREATH_SEC = 6.8;
export const BODE_HEAVY_SIGH_EVERY_N_CYCLES = 4;

export type BodeSighPhase = 'none' | 'inhale' | 'exhale' | 'settle';

export interface BodeVitalityOptions {
  reducedMotion?: boolean;
  /** True when Bode's seated pose has a frontal head matching the blink overlay */
  canBlink?: boolean;
  /** True while Bode's dialogue line is actively revealing */
  isSpeaking?: boolean;
  /** Continuous [0..1] smoothed speaking weight (overrides binary isSpeaking ramp when provided) */
  speakingWeight?: number;
  /** True during silence/lingering where slightly deeper contemplative breaths fit naturally */
  isContemplative?: boolean;
  /** Suppress heavy sigh mist/eyes while actively pouring coffee or drinking from his cup */
  suppressHeavySigh?: boolean;
  /** Continuous [0..1] heavy-sigh allowance blend (1 = allowed, 0 = smoothly suppressed) */
  heavySighBlend?: number;
  /** Continuous [0..1] blink-overlay allowance blend for smooth eyelid release on head turns */
  blinkBlend?: number;
  /** True during tense/sacred narrative moments where Bode holds calm dramatic stillness */
  dramaticStillness?: boolean;
  /** Continuous [0..1] stillness blend (0 = normal breathing, 1 = quiet restrained stillness) */
  stillnessBlend?: number;
  /** Subtle organic vertical weight-settle offset (px) during a calm posture transition */
  postureSettleY?: number;
}

export interface BodeVitalityFrame {
  /** Vertical chest/head breathing displacement in stage pixels (negative = rise on inhale) */
  breathY: number;
  /** Subtle ribcage vertical expansion scale around 1.0 */
  breathScaleY: number;
  /** Subtle shoulder/ribcage horizontal balance scale around 1.0 */
  breathScaleX: number;
  /** Ultra-restrained organic tilt in degrees (never cartoon rocking) */
  breathTiltDeg: number;
  /** Opacity [0..1] of the closed-eyelid overlay (blinks + heavy sigh) */
  blinkOpacity: number;
  /** True while Bode is inside a deeper heavy-breath cycle */
  isHeavySigh: boolean;
  /** Current sub-phase of a heavy breath cycle */
  sighPhase: BodeSighPhase;
  /** Monotonic integer incrementing once at the exact onset of each heavy exhale */
  sighIndex: number;
  /** Soft translucent warm exhale mist opacity [0..1] drifting from Bode's muzzle */
  exhaleMistOpacity: number;
  /** Normalized progress [0..1] of the current exhale vapor plume */
  exhaleMistProgress: number;
}

const NEUTRAL_VITALITY_FRAME: BodeVitalityFrame = {
  breathY: 0,
  breathScaleY: 1,
  breathScaleX: 1,
  breathTiltDeg: 0,
  blinkOpacity: 0,
  isHeavySigh: false,
  sighPhase: 'none',
  sighIndex: 0,
  exhaleMistOpacity: 0,
  exhaleMistProgress: 0,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Frame-rate-independent exponential smoothing (critically damped feel, zero overshoot)
 * so reactive state changes (speaking start/stop, sigh suppression, pose settles) never jolt.
 */
export function stepDampedScalar(
  current: number,
  target: number,
  dtSec: number,
  tauSec: number
): number {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return current;
  if (!Number.isFinite(tauSec) || tauSec <= 0.0001) return target;
  const alpha = 1 - Math.exp(-dtSec / tauSec);
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < 0.0005 ? target : next;
}

/**
 * Computes a gentle, dignified vertical weight-shift cushion (px) when Bode transitions
 * between seated poses, eliminating rigid cutout snap feelings.
 * - `elapsedSinceChangeSec` in [0..0.68s]: soft 1.8px downward settle peaking around 0.2s,
 *   then smoothly releasing back to 0.
 */
export function computePostureSettleOffsetY(
  elapsedSinceChangeSec: number,
  reducedMotion = false
): number {
  if (reducedMotion || !Number.isFinite(elapsedSinceChangeSec) || elapsedSinceChangeSec <= 0) {
    return 0;
  }
  const durationSec = 0.68;
  if (elapsedSinceChangeSec >= durationSec) return 0;
  const u = elapsedSinceChangeSec / durationSec;
  // Asymmetric gentle sink & release: sin(pi * u^0.72) peaks softly at u ≈ 0.38
  const envelope = Math.sin(Math.PI * Math.pow(u, 0.72));
  return Number((1.75 * envelope).toFixed(2));
}

/**
 * Evaluates a natural sporadic blink schedule (average ~5.6–7.9s between blinks,
 * with a gentle double-blink every 5th slot) strictly in [0..1].
 */
function computeSporadicBlinkOpacity(elapsedSec: number): number {
  // Deterministic varied intervals totaling 33.4s per repeating macro-window
  const blinkOnsets = [4.2, 10.6, 17.8, 23.1, 23.52, 29.7];
  const macroPeriod = 33.4;
  const localT = ((elapsedSec % macroPeriod) + macroPeriod) % macroPeriod;
  const blinkDuration = 0.21;

  for (const onset of blinkOnsets) {
    const dt = localT - onset;
    if (dt >= 0 && dt <= blinkDuration) {
      // Smooth quick close (0..0.38), brief full close (0.38..0.58), smooth open (0.58..1.0)
      const u = dt / blinkDuration;
      if (u < 0.38) return easeInOutSine(u / 0.38);
      if (u < 0.58) return 1;
      return 1 - easeInOutSine((u - 0.58) / 0.42);
    }
  }
  return 0;
}

/**
 * Computes O Bode's live breathing, heavy-sigh exhalation, eyelid blink, and subtle speech presence
 * for a given elapsed simulation time (seconds).
 */
export function computeBodeVitalityFrame(
  elapsedSec: number,
  options: BodeVitalityOptions = {}
): BodeVitalityFrame {
  if (options.reducedMotion) {
    return NEUTRAL_VITALITY_FRAME;
  }

  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const canBlink = options.canBlink ?? true;
  const blinkBlend = clamp01(options.blinkBlend ?? (canBlink ? 1 : 0));
  const isContemplative = Boolean(options.isContemplative);
  const dramaticStillness = Boolean(options.dramaticStillness);
  const stillnessBlend = clamp01(options.stillnessBlend ?? (dramaticStillness ? 1 : 0));
  const suppressHeavySigh = Boolean(options.suppressHeavySigh) || dramaticStillness;
  const heavySighBlend =
    clamp01(options.heavySighBlend ?? (suppressHeavySigh ? 0 : 1)) * (1 - stillnessBlend);
  const postureSettleY = Number.isFinite(options.postureSettleY) ? (options.postureSettleY as number) : 0;

  // Each breath cycle runs BODE_NORMAL_BREATH_SEC (6.8s).
  // Every Nth cycle (index 2, 6, 10... so first heavy sigh arrives organically ~13.6s in, then every ~27.2s)
  // becomes a noticeably deeper, heavier breath unless suppressed by pouring/drinking or dramatic stillness.
  const cycleIndex = Math.floor(t / BODE_NORMAL_BREATH_SEC);
  const cycleU = (t - cycleIndex * BODE_NORMAL_BREATH_SEC) / BODE_NORMAL_BREATH_SEC; // 0..1

  const isHeavyCycleSlot =
    cycleIndex >= 1 &&
    (cycleIndex - 2 + BODE_HEAVY_SIGH_EVERY_N_CYCLES) % BODE_HEAVY_SIGH_EVERY_N_CYCLES === 0;
  const isHeavySlot = !suppressHeavySigh && heavySighBlend > 0.05 && isHeavyCycleSlot;

  // Count how many heavy exhales have begun up to time `t` (exhale starts at cycleU === 0.44)
  const completedMacroBlocks = Math.floor((cycleIndex + 2) / BODE_HEAVY_SIGH_EVERY_N_CYCLES);
  const priorHeavySlots = Math.max(
    0,
    completedMacroBlocks - (isHeavyCycleSlot ? 1 : 0)
  );
  const currentHeavyExhaleStarted = isHeavySlot && cycleU >= 0.44 ? 1 : 0;
  const sighIndex = suppressHeavySigh ? 0 : priorHeavySlots + currentHeavyExhaleStarted;

  // Always compute calm ordinary breath baseline so blending heavy sighs or stillness is 100% continuous
  let calmLevel = 0;
  if (cycleU < 0.40) {
    calmLevel = easeInOutSine(cycleU / 0.40);
  } else if (cycleU < 0.48) {
    calmLevel = 1;
  } else if (cycleU < 0.92) {
    calmLevel = 1 - easeInOutSine((cycleU - 0.48) / 0.44);
  } else {
    calmLevel = 0;
  }
  const stillnessDamp = 1 - stillnessBlend * 0.56;
  const calmAmp = (isContemplative ? 1.12 : 1) * stillnessDamp;
  const calmBreathY = -2.35 * calmAmp * calmLevel;
  const calmScaleY = 1 + 0.0062 * calmAmp * calmLevel;
  const calmScaleX = 1 + 0.0022 * stillnessDamp * calmLevel;
  const calmTiltDeg = 0.14 * stillnessDamp * calmLevel;

  let breathY = calmBreathY;
  let breathScaleY = calmScaleY;
  let breathScaleX = calmScaleX;
  let breathTiltDeg = calmTiltDeg;
  let sighPhase: BodeSighPhase = 'none';
  let sighEyeClose = 0;
  let exhaleMistOpacity = 0;
  let exhaleMistProgress = 0;

  if (isHeavyCycleSlot && heavySighBlend > 0.001) {
    const depthBoost = isContemplative ? 1.15 : 1;
    let heavyY = 0;
    let heavyScaleY = 1;
    let heavyScaleX = 1;
    let heavyTiltDeg = 0;

    if (cycleU < 0.36) {
      // Deep, slow inhale (0.00..0.36 -> ~2.45s): chest lifts visibly, shoulders broaden slightly
      sighPhase = 'inhale';
      const p = easeInOutSine(cycleU / 0.36);
      heavyY = -4.8 * depthBoost * p;
      heavyScaleY = 1 + 0.0145 * depthBoost * p;
      heavyScaleX = 1 + 0.005 * p;
      heavyTiltDeg = -0.18 * p;
      sighEyeClose = p > 0.45 ? easeInOutSine((p - 0.45) / 0.55) * 0.96 : 0;
    } else if (cycleU < 0.44) {
      // Brief full-lung crest pause (~0.54s) with eyes gently shut
      sighPhase = 'inhale';
      heavyY = -4.8 * depthBoost;
      heavyScaleY = 1 + 0.0145 * depthBoost;
      heavyScaleX = 1 + 0.005;
      heavyTiltDeg = -0.18;
      sighEyeClose = 0.96;
    } else if (cycleU < 0.84) {
      // Long, heavier weighted exhale (~2.72s): shoulders drop lower than baseline + visible warm breath vapor
      sighPhase = 'exhale';
      const p = (cycleU - 0.44) / 0.40;
      const eased = easeOutCubic(p);
      heavyY = (-4.8 + 7.2 * eased) * depthBoost; // rises from -4.8 down to +2.4px settled drop
      heavyScaleY = 1 + (0.0145 - 0.0195 * eased) * depthBoost; // settles to ~0.995
      heavyScaleX = 1 + (0.005 - 0.007 * eased);
      heavyTiltDeg = -0.18 + 0.46 * eased; // gentle downward/side release +0.28deg
      // Eyes stay peacefully closed during early heavy exhale, then softly reopen
      sighEyeClose = p < 0.52 ? 0.96 : 0.96 * (1 - easeInOutSine((p - 0.52) / 0.48));
      // Warm breath mist emerges from muzzle right as the heavier air leaves, drifting & fading out
      exhaleMistProgress = p;
      const mistFadeIn = Math.min(1, p / 0.22);
      const mistFadeOut = p > 0.58 ? 1 - (p - 0.58) / 0.42 : 1;
      exhaleMistOpacity = Math.max(0, Math.min(1, mistFadeIn * mistFadeOut)) * heavySighBlend;
    } else {
      // Calm return to neutral poise (0.84..1.00 -> ~1.08s)
      sighPhase = 'settle';
      const p = easeInOutSine((cycleU - 0.84) / 0.16);
      heavyY = 2.4 * depthBoost * (1 - p);
      heavyScaleY = 1 - 0.005 * depthBoost * (1 - p);
      heavyScaleX = 1 - 0.002 * (1 - p);
      heavyTiltDeg = 0.28 * (1 - p);
      sighEyeClose = 0;
    }

    // Smoothly blend between calm breath and heavy sigh so toggling suppressHeavySigh on click never jolts
    breathY = calmBreathY + (heavyY - calmBreathY) * heavySighBlend;
    breathScaleY = calmScaleY + (heavyScaleY - calmScaleY) * heavySighBlend;
    breathScaleX = calmScaleX + (heavyScaleX - calmScaleX) * heavySighBlend;
    breathTiltDeg = calmTiltDeg + (heavyTiltDeg - calmTiltDeg) * heavySighBlend;
    sighEyeClose *= heavySighBlend;
    if (!isHeavySlot) {
      sighPhase = 'none';
    }
  }

  // Add subtle dignified weight-shift settle only if explicitly supplied
  breathY += postureSettleY;

  const sporadicBlink = computeSporadicBlinkOpacity(t);
  const blinkOpacity = Math.max(sporadicBlink, sighEyeClose) * blinkBlend;

  return {
    breathY: Number(breathY.toFixed(2)),
    breathScaleY: Number(breathScaleY.toFixed(4)),
    breathScaleX: Number(breathScaleX.toFixed(4)),
    breathTiltDeg: Number(breathTiltDeg.toFixed(3)),
    blinkOpacity: Number(blinkOpacity.toFixed(3)),
    isHeavySigh: isHeavySlot,
    sighPhase,
    sighIndex,
    exhaleMistOpacity: Number(exhaleMistOpacity.toFixed(3)),
    exhaleMistProgress: Number(exhaleMistProgress.toFixed(3)),
  };
}
