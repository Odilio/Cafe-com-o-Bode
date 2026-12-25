export type Ruptura1ClothStage =
  | 'full_cover'
  | 'first_fold'
  | 'partial_shift'
  | 'partially_revealed'
  | 'uncovered';

export interface Ruptura1ClothVisualState {
  stage: Ruptura1ClothStage;
  /** Clamped [0..1] cloth displacement ratio */
  pullRatio: number;
  /** Fraction [0..1] of the antique mirror glass revealed behind the peeling cloth */
  glassRevealFraction: number;
  /** Fold shadow intensity along the heavy cloth crease [0..1] */
  foldShadowOpacity: number;
  /** Heavy cloth translation & subtle shear while peeling */
  translateXPx: number;
  translateYPx: number;
  rotateDeg: number;
  scaleY: number;
  /** Whether the removed cloth is now resting draped beside the mirror frame */
  restingBesideFrame: boolean;
}

/**
 * Pure deterministic model for the 5-stage heavy dark linen cloth removal over the cellar mirror (Item 21):
 * `full_cover` -> `first_fold` -> `partial_shift` -> `partially_revealed` -> `uncovered`.
 *
 * - Never makes the cloth disappear instantaneously.
 * - Matches revealed mirror glass area directly to cloth displacement.
 * - After removal (`uncovered`), keeps the cloth materially draped beside the mirror frame.
 */
export function resolveRuptura1ClothState(
  rawPullRatio: number,
  isUncovered: boolean
): Ruptura1ClothVisualState {
  if (isUncovered) {
    return {
      stage: 'uncovered',
      pullRatio: 1,
      glassRevealFraction: 1,
      foldShadowOpacity: 0.48,
      translateXPx: 0,
      translateYPx: 0,
      rotateDeg: 0,
      scaleY: 1,
      restingBesideFrame: true,
    };
  }

  const r = Number.isFinite(rawPullRatio) ? Math.max(0, Math.min(1, rawPullRatio)) : 0;

  let stage: Ruptura1ClothStage;
  if (r >= 0.98) {
    stage = 'uncovered';
  } else if (r >= 0.68) {
    stage = 'partially_revealed';
  } else if (r >= 0.38) {
    stage = 'partial_shift';
  } else if (r >= 0.14) {
    stage = 'first_fold';
  } else {
    stage = 'full_cover';
  }

  // Heavy linen inertia: early pull creates a fold crease before exposing larger glass spans
  const glassRevealFraction = Number(Math.pow(r, 1.15).toFixed(4));
  const foldShadowOpacity = Number((0.18 + Math.sin(r * Math.PI) * 0.56).toFixed(3));

  return {
    stage,
    pullRatio: Number(r.toFixed(4)),
    glassRevealFraction,
    foldShadowOpacity,
    translateXPx: Number((r * 64).toFixed(1)),
    translateYPx: Number((r * 148).toFixed(1)),
    rotateDeg: Number((r * 7.5).toFixed(2)),
    scaleY: Number((1 - r * 0.14).toFixed(3)),
    restingBesideFrame: stage === 'uncovered',
  };
}

/**
 * Staged pull checkpoints used by the assisted cloth removal action so it undergoes the
 * exact same 5-stage physical transformation as dragging by hand (Item 21).
 */
export const RUPTURA1_ASSISTED_CLOTH_STAGES: ReadonlyArray<{
  ratio: number;
  delayMs: number;
}> = [
  { ratio: 0.22, delayMs: 0 },
  { ratio: 0.50, delayMs: 210 },
  { ratio: 0.80, delayMs: 430 },
  { ratio: 1.0, delayMs: 680 },
];

export type Ruptura1CadenceKind =
  | 'decisive_cut'
  | 'spacious_absence'
  | 'gradual_light'
  | 'naming_breath'
  | 'fracture_warmth'
  | 'filtered_veil'
  | 'unhurried_silence'
  | 'quiet_boundary';

export interface Ruptura1ManifestRhythm {
  objectId: string;
  cadence: Ruptura1CadenceKind;
  moment1Ms: number;
  moment2Ms: number;
  confirmMs: number;
  transitionMs: number;
  abbreviatable: boolean;
}

/**
 * Distinct per-vestige visual unfolding cadence inside the cellar mirror (Item 25).
 * Replaces uniform hardcoded timers so each vestige honors its own material tempo:
 * - Clean knife: brisk, decisive cut
 * - Empty chair: slow, spacious absence
 * - Lantern: gradual warm illumination expanding over stone
 * - Silence: unhurried progressive emergence across fragments
 * Respects `reducedMotion` by settling calmly without jarring jumps.
 */
export function resolveRuptura1ManifestRhythm(
  objectId: string,
  reducedMotion: boolean
): Ruptura1ManifestRhythm {
  const baseByObject: Record<string, Omit<Ruptura1ManifestRhythm, 'objectId' | 'abbreviatable'>> = {
    faca_limpa: {
      cadence: 'decisive_cut',
      moment1Ms: 460,
      moment2Ms: 1020,
      confirmMs: 1580,
      transitionMs: 480,
    },
    cadeira_vazia: {
      cadence: 'spacious_absence',
      moment1Ms: 840,
      moment2Ms: 1820,
      confirmMs: 2700,
      transitionMs: 860,
    },
    lamparina: {
      cadence: 'gradual_light',
      moment1Ms: 760,
      moment2Ms: 1620,
      confirmMs: 2420,
      transitionMs: 780,
    },
    frasco_medo: {
      cadence: 'naming_breath',
      moment1Ms: 700,
      moment2Ms: 1520,
      confirmMs: 2260,
      transitionMs: 720,
    },
    xicara_rachada: {
      cadence: 'fracture_warmth',
      moment1Ms: 680,
      moment2Ms: 1460,
      confirmMs: 2180,
      transitionMs: 700,
    },
    pano_escuro: {
      cadence: 'filtered_veil',
      moment1Ms: 620,
      moment2Ms: 1340,
      confirmMs: 2020,
      transitionMs: 640,
    },
    silencio: {
      cadence: 'unhurried_silence',
      moment1Ms: 2800,
      moment2Ms: 6200,
      confirmMs: 8800,
      transitionMs: 960,
    },
    guardanapo_rasgado: {
      cadence: 'quiet_boundary',
      moment1Ms: 560,
      moment2Ms: 1240,
      confirmMs: 1880,
      transitionMs: 580,
    },
    sal: {
      cadence: 'quiet_boundary',
      moment1Ms: 640,
      moment2Ms: 1400,
      confirmMs: 2100,
      transitionMs: 660,
    },
    gota_cafe: {
      cadence: 'naming_breath',
      moment1Ms: 720,
      moment2Ms: 1560,
      confirmMs: 2300,
      transitionMs: 740,
    },
  };

  const chosen = baseByObject[objectId] ?? baseByObject.pano_escuro;
  if (reducedMotion) {
    return {
      objectId,
      cadence: chosen.cadence,
      moment1Ms: 0,
      moment2Ms: 0,
      confirmMs: 0,
      transitionMs: 0,
      abbreviatable: false,
    };
  }
  return {
    objectId,
    ...chosen,
    confirmMs: Math.max(chosen.confirmMs, chosen.moment2Ms + chosen.transitionMs),
    abbreviatable: true,
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export interface Ruptura1ManifestTimelineState {
  objectId: string;
  cadence: Ruptura1CadenceKind;
  elapsedMs: number;
  totalMs: number;
  /** Continuous [0..1] overall manifest progress governed strictly by experienceClock */
  progress: number;
  moment: 0 | 1 | 2;
  /** Continuous smooth [0..1] blend from Moment 0 -> Moment 1 */
  moment0To1: number;
  /** Continuous smooth [0..1] blend from Moment 1 -> Moment 2 */
  moment1To2: number;
  isConfirmed: boolean;
}

/**
 * BLOCO IV (Item 19): True continuous temporal model for Ruptura I mirror manifestations.
 * Driven by `experienceClock` elapsed milliseconds rather than CSS transition hacks,
 * so pausing freezes at the exact interpolated frame and resuming continues seamlessly.
 */
export function evaluateRuptura1ManifestTimeline(
  objectId: string,
  rawElapsedMs: number,
  reducedMotion: boolean
): Ruptura1ManifestTimelineState {
  const rhythm = resolveRuptura1ManifestRhythm(objectId, reducedMotion);
  if (reducedMotion || rhythm.confirmMs <= 0) {
    return {
      objectId: rhythm.objectId,
      cadence: rhythm.cadence,
      elapsedMs: 0,
      totalMs: 0,
      progress: 1,
      moment: 2,
      moment0To1: 1,
      moment1To2: 1,
      isConfirmed: true,
    };
  }

  const elapsedMs = Math.max(0, Math.min(rhythm.confirmMs, Number.isFinite(rawElapsedMs) ? rawElapsedMs : 0));
  const progress = clamp01(elapsedMs / rhythm.confirmMs);
  const moment: 0 | 1 | 2 =
    elapsedMs >= rhythm.moment2Ms ? 2 : elapsedMs >= rhythm.moment1Ms ? 1 : 0;

  // Smooth continuous phase curves centered cleanly around moment1Ms and moment2Ms
  const m1WindowStart = rhythm.moment1Ms * 0.52;
  const m1WindowEnd = Math.min(rhythm.moment2Ms * 0.94, rhythm.moment1Ms + rhythm.transitionMs * 0.65);
  const m2WindowStart = rhythm.moment2Ms * 0.88;
  const m2WindowEnd = Math.min(rhythm.confirmMs, rhythm.moment2Ms + rhythm.transitionMs * 0.85);

  const moment0To1 = smoothstep01(m1WindowStart, m1WindowEnd, elapsedMs);
  const moment1To2 = smoothstep01(m2WindowStart, m2WindowEnd, elapsedMs);

  return {
    objectId: rhythm.objectId,
    cadence: rhythm.cadence,
    elapsedMs,
    totalMs: rhythm.confirmMs,
    progress: Number(progress.toFixed(4)),
    moment,
    moment0To1: Number(moment0To1.toFixed(4)),
    moment1To2: Number(moment1To2.toFixed(4)),
    isConfirmed: elapsedMs >= rhythm.confirmMs,
  };
}

export interface Ruptura1ClothTimelineState {
  elapsedMs: number;
  totalMs: number;
  pullRatio: number;
  isUncovered: boolean;
  clothState: Ruptura1ClothVisualState;
}

export const RUPTURA1_ASSISTED_CLOTH_DURATION_MS = 740;

/**
 * BLOCO IV (Item 19) & Part VIII (Item 26): Continuous pause-safe cloth peel timeline.
 * Accepts an optional `startPullRatio` captured from manual drag so assisted release
 * continues smoothly from the exact point already reached — never snapping back to 0.
 */
export function evaluateRuptura1ClothTimeline(
  rawElapsedMs: number,
  reducedMotion: boolean,
  startPullRatio = 0
): Ruptura1ClothTimelineState {
  if (reducedMotion) {
    return {
      elapsedMs: 0,
      totalMs: 0,
      pullRatio: 1,
      isUncovered: true,
      clothState: resolveRuptura1ClothState(1, true),
    };
  }
  const clampedStart = clamp01(Number.isFinite(startPullRatio) ? startPullRatio : 0);
  const remainingFraction = Math.max(0.12, 1 - clampedStart);
  const totalMs =
    clampedStart > 0.001
      ? Math.max(220, Math.round(RUPTURA1_ASSISTED_CLOTH_DURATION_MS * remainingFraction))
      : RUPTURA1_ASSISTED_CLOTH_DURATION_MS;
  const elapsedMs = Math.max(0, Math.min(totalMs, Number.isFinite(rawElapsedMs) ? rawElapsedMs : 0));
  const t = clamp01(elapsedMs / totalMs);
  // Heavy linen inertia curve: resumes smoothly from the exact manual pull ratio
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const baselineStart = clampedStart > 0.001 ? clampedStart : 0.16;
  const rawPull = baselineStart + (1 - baselineStart) * eased;
  const pullRatio = Number(Math.max(baselineStart, rawPull).toFixed(4));
  const isUncovered = elapsedMs >= totalMs;
  return {
    elapsedMs,
    totalMs,
    pullRatio: isUncovered ? 1 : pullRatio,
    isUncovered,
    clothState: resolveRuptura1ClothState(isUncovered ? 1 : pullRatio, isUncovered),
  };
}

export type Ruptura1VestigeManipulationMode =
  | 'handheld_lift'
  | 'floor_slide'
  | 'lantern_illuminate'
  | 'surface_observe';

export interface Ruptura1VestigeProfile {
  id: string;
  mode: Ruptura1VestigeManipulationMode;
  /** Natural chamber resting spot when approached to the mirror */
  approachTarget: { x: number; y: number };
  /** Subtle scale while actively held (1.0 for floor furniture & stone traces that never float) */
  dragScale: number;
  /** Whether the vestige can be freely moved/repositioned on the stone chamber */
  allowsFreeReposition: boolean;
  /** Material acoustic family */
  audioKind: 'porcelain' | 'glass' | 'cloth' | 'metal' | 'paper' | 'brass' | 'wood_slide' | 'stone_grain' | 'stone_stain';
  /** Short diegetic action cue */
  actionVerb: string;
  /** Optional movement bounds in 0..100 cover-frame percentages */
  bounds?: { minX: number; maxX: number; minY: number; maxY: number };
}

export const RUPTURA1_VESTIGE_PROFILES: Record<string, Ruptura1VestigeProfile> = {
  xicara_rachada: {
    id: 'xicara_rachada',
    mode: 'handheld_lift',
    approachTarget: { x: 51.8, y: 74.5 },
    dragScale: 1.07,
    allowsFreeReposition: true,
    audioKind: 'porcelain',
    actionVerb: 'Segurar e aproximar do espelho',
    bounds: { minX: 10, maxX: 90, minY: 26, maxY: 88 },
  },
  frasco_medo: {
    id: 'frasco_medo',
    mode: 'handheld_lift',
    approachTarget: { x: 51.4, y: 74.2 },
    dragScale: 1.06,
    allowsFreeReposition: true,
    audioKind: 'glass',
    actionVerb: 'Segurar pelo corpo e aproximar',
    bounds: { minX: 10, maxX: 90, minY: 26, maxY: 88 },
  },
  pano_escuro: {
    id: 'pano_escuro',
    mode: 'handheld_lift',
    approachTarget: { x: 50.8, y: 75.2 },
    dragScale: 1.04,
    allowsFreeReposition: true,
    audioKind: 'cloth',
    actionVerb: 'Recolher e aproximar do espelho',
    bounds: { minX: 10, maxX: 90, minY: 28, maxY: 88 },
  },
  faca_limpa: {
    id: 'faca_limpa',
    mode: 'handheld_lift',
    approachTarget: { x: 52.2, y: 74.8 },
    dragScale: 1.06,
    allowsFreeReposition: true,
    audioKind: 'metal',
    actionVerb: 'Segurar pelo cabo e aproximar',
    bounds: { minX: 10, maxX: 90, minY: 26, maxY: 88 },
  },
  guardanapo_rasgado: {
    id: 'guardanapo_rasgado',
    mode: 'handheld_lift',
    approachTarget: { x: 51.2, y: 74.6 },
    dragScale: 1.05,
    allowsFreeReposition: true,
    audioKind: 'paper',
    actionVerb: 'Trazer próximo ao vidro',
    bounds: { minX: 10, maxX: 90, minY: 26, maxY: 88 },
  },
  lamparina: {
    id: 'lamparina',
    mode: 'lantern_illuminate',
    approachTarget: { x: 47.4, y: 67.8 },
    dragScale: 1.06,
    allowsFreeReposition: true,
    audioKind: 'brass',
    actionVerb: 'Erguer e iluminar o vidro do espelho',
    bounds: { minX: 12, maxX: 88, minY: 22, maxY: 86 },
  },
  cadeira_vazia: {
    id: 'cadeira_vazia',
    mode: 'floor_slide',
    approachTarget: { x: 35.5, y: 78.2 },
    dragScale: 1.0,
    allowsFreeReposition: true,
    audioKind: 'wood_slide',
    actionVerb: 'Arrastar sobre o chão de pedra diante do espelho',
    bounds: { minX: 13, maxX: 66, minY: 71, maxY: 84 },
  },
  sal: {
    id: 'sal',
    mode: 'surface_observe',
    approachTarget: { x: 75.0, y: 79.5 },
    dragScale: 1.0,
    allowsFreeReposition: false,
    audioKind: 'stone_grain',
    actionVerb: 'Tocar a linha de sal sobre a pedra',
  },
  gota_cafe: {
    id: 'gota_cafe',
    mode: 'surface_observe',
    approachTarget: { x: 87.5, y: 80.5 },
    dragScale: 1.0,
    allowsFreeReposition: false,
    audioKind: 'stone_stain',
    actionVerb: 'Inclinar-se sobre a mancha seca na pedra',
  },
};

export function resolveRuptura1VestigeProfile(objectId: string): Ruptura1VestigeProfile {
  return (
    RUPTURA1_VESTIGE_PROFILES[objectId] ?? {
      id: objectId,
      mode: 'handheld_lift',
      approachTarget: { x: 51.8, y: 74.5 },
      dragScale: 1.06,
      allowsFreeReposition: true,
      audioKind: 'porcelain',
      actionVerb: 'Aproximar do espelho',
      bounds: { minX: 10, maxX: 90, minY: 26, maxY: 88 },
    }
  );
}

/**
 * Pure position constraint solver for Ruptura I vestiges (Items 27–30):
 * - `surface_observe` (sal, gota_cafe) remains physically grounded on the stone — never lifts or floats.
 * - `floor_slide` (cadeira_vazia) glides strictly along the stone floor plane (`y ∈ [71..84]%`).
 * - `handheld_lift` and `lantern_illuminate` move freely within chamber bounds while starting from exact visual position.
 */
export function resolveVestigeDragPosition(
  objectId: string,
  pointerPos: { x: number; y: number },
  grabOffset: { dx: number; dy: number },
  originPos: { x: number; y: number }
): { x: number; y: number } {
  const profile = resolveRuptura1VestigeProfile(objectId);
  if (profile.mode === 'surface_observe' || !profile.allowsFreeReposition) {
    return { x: originPos.x, y: originPos.y };
  }
  const b = profile.bounds ?? { minX: 8, maxX: 92, minY: 26, maxY: 90 };
  const rawX = pointerPos.x + grabOffset.dx;
  const rawY = pointerPos.y + grabOffset.dy;
  return {
    x: Number(Math.max(b.minX, Math.min(b.maxX, rawX)).toFixed(2)),
    y: Number(Math.max(b.minY, Math.min(b.maxY, rawY)).toFixed(2)),
  };
}

/**
 * Evaluates whether a vestige's effective chamber coordinates lie inside its natural
 * mirror-observation zone (chair in front of glass along floor, lantern illuminating glass,
 * or handheld object held near the mirror aperture).
 */
export function isVestigeInMirrorObservationZone(
  objectId: string,
  pos: { x: number; y: number }
): boolean {
  const profile = resolveRuptura1VestigeProfile(objectId);
  if (profile.mode === 'floor_slide') {
    // Empty adult chair positioned across the stone floor in front of the mirror
    return pos.x >= 26 && pos.x <= 64 && pos.y >= 70 && pos.y <= 85;
  }
  if (profile.mode === 'lantern_illuminate') {
    // Lantern raised or directed near the mirror glass illuminates the dark reflection
    return pos.x >= 24 && pos.x <= 76 && pos.y >= 16 && pos.y <= 78;
  }
  return pos.x >= 28 && pos.x <= 72 && pos.y >= 16 && pos.y <= 78;
}

export type SilenceFragmentId =
  | 'escada'
  | 'contencao'
  | 'nome'
  | 'marca'
  | 'ausencia'
  | 'possibilidade'
  | 'luz';

export interface SilenceMontageFragmentSpec {
  id: SilenceFragmentId;
  label: string;
  startProgress: number;
  peakProgress: number;
  endProgress: number;
  /** Focus point inside 600x800 canvas for localized dissolve aperture */
  focusX: number;
  focusY: number;
}

/**
 * BLOCO III (Item 16): Dedicated 7-fragment contemplative montage for the Silence path.
 * Each fragment is clearly perceived on its own before dissolving softly into the next:
 * escada -> contencao -> nome -> marca -> ausencia -> possibilidade -> luz.
 */
export const SILENCE_MONTAGE_FRAGMENTS: readonly SilenceMontageFragmentSpec[] = [
  { id: 'escada', label: 'A escada', startProgress: 0.0, peakProgress: 0.07, endProgress: 0.17, focusX: 46, focusY: 60 },
  { id: 'contencao', label: 'A contenção', startProgress: 0.13, peakProgress: 0.21, endProgress: 0.31, focusX: 54, focusY: 48 },
  { id: 'nome', label: 'O reconhecimento do nome', startProgress: 0.27, peakProgress: 0.35, endProgress: 0.45, focusX: 56, focusY: 46 },
  { id: 'marca', label: 'A marca', startProgress: 0.41, peakProgress: 0.49, endProgress: 0.59, focusX: 48, focusY: 54 },
  { id: 'ausencia', label: 'A ausência', startProgress: 0.55, peakProgress: 0.63, endProgress: 0.73, focusX: 42, focusY: 50 },
  { id: 'possibilidade', label: 'A possibilidade recuperada', startProgress: 0.69, peakProgress: 0.77, endProgress: 0.87, focusX: 38, focusY: 62 },
  { id: 'luz', label: 'A luz', startProgress: 0.82, peakProgress: 0.94, endProgress: 1.0, focusX: 50, focusY: 48 },
];

export interface SilenceMontageFragmentFrame {
  id: SilenceFragmentId;
  opacity: number;
  /** Continuous [0..1] internal narrative progress of this fragment while visible */
  localProgress: number;
  /** Localized circular mask radius percentage (expands gently on entry, contracts softly on yield) */
  aperturePct: number;
  scale: number;
}

export interface SilenceMontageTimelineState {
  progress: number;
  activeFragmentId: SilenceFragmentId;
  activeFragmentIndex: number;
  activeLabel: string;
  fragments: Record<SilenceFragmentId, SilenceMontageFragmentFrame>;
  /** Number of fragments with opacity > 0.05 at this instant (strictly <= 2 — never a 6-painting collage) */
  simultaneousVisibleCount: number;
  /** 0..1 gentle final visual synthesis unifying the quiet culmination without visual clutter */
  synthesisWeight: number;
  isSettled: boolean;
}

export function evaluateSilenceMontageTimeline(rawProgress: number): SilenceMontageTimelineState {
  const p = clamp01(rawProgress);
  const fragments = {} as Record<SilenceFragmentId, SilenceMontageFragmentFrame>;
  let activeFragmentId: SilenceFragmentId = 'escada';
  let activeFragmentIndex = 0;
  let maxOpacity = -1;
  let simultaneousVisibleCount = 0;

  for (let i = 0; i < SILENCE_MONTAGE_FRAGMENTS.length; i++) {
    const spec = SILENCE_MONTAGE_FRAGMENTS[i];
    let opacity = 0;
    const span = Math.max(0.001, spec.endProgress - spec.startProgress);
    const localProgress = Number(clamp01((p - spec.startProgress) / span).toFixed(4));
    if (spec.id === 'luz') {
      // Final fragment emerges smoothly and remains serenely settled at progress === 1
      opacity = smoothstep01(spec.startProgress, spec.peakProgress, p);
    } else if (p >= spec.startProgress && p <= spec.endProgress) {
      if (p <= spec.peakProgress) {
        opacity = smoothstep01(spec.startProgress, spec.peakProgress, p);
      } else {
        opacity = 1 - smoothstep01(spec.peakProgress, spec.endProgress, p);
      }
    }
    const clampedOpacity = Number(clamp01(opacity).toFixed(4));
    if (clampedOpacity > 0.05) {
      simultaneousVisibleCount += 1;
    }
    if (clampedOpacity > maxOpacity) {
      maxOpacity = clampedOpacity;
      activeFragmentId = spec.id;
      activeFragmentIndex = i;
    }
    const aperturePct = Number((32 + clampedOpacity * 68).toFixed(1));
    const scale = Number((1.05 - clampedOpacity * 0.04).toFixed(4));
    fragments[spec.id] = {
      id: spec.id,
      opacity: clampedOpacity,
      localProgress,
      aperturePct,
      scale,
    };
  }

  const synthesisWeight = Number(smoothstep01(0.86, 0.99, p).toFixed(4));

  return {
    progress: Number(p.toFixed(4)),
    activeFragmentId,
    activeFragmentIndex,
    activeLabel: SILENCE_MONTAGE_FRAGMENTS[activeFragmentIndex].label,
    fragments,
    simultaneousVisibleCount,
    synthesisWeight,
    isSettled: p >= 0.96,
  };
}

/**
 * BLOCO I (Item 1): Canonical internal coordinate system for ALL Ruptura I mirror memory compositions.
 * All mirror oil paintings, decomposed layers, sprites, masks, contact shadows, chalk labels, cords,
 * and lantern beams share this exact 600×800 geometry and receive ONE single cover transform into
 * the painted mirror glass opening so elements never drift out of registration across viewports.
 */
export const MIRROR_CANVAS_WIDTH = 600;
export const MIRROR_CANVAS_HEIGHT = 800;

export interface MirrorCanvasCoverTransform {
  canvasWidth: number;
  canvasHeight: number;
  containerWidth: number;
  containerHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  scaledWidth: number;
  scaledHeight: number;
}

export function computeMirrorCanvasCoverTransform(
  containerWidth: number,
  containerHeight: number,
  canvasWidth = MIRROR_CANVAS_WIDTH,
  canvasHeight = MIRROR_CANVAS_HEIGHT
): MirrorCanvasCoverTransform {
  const safeW = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : canvasWidth;
  const safeH = Number.isFinite(containerHeight) && containerHeight > 0 ? containerHeight : canvasHeight;
  const scale = Math.max(safeW / canvasWidth, safeH / canvasHeight);
  const scaledWidth = canvasWidth * scale;
  const scaledHeight = canvasHeight * scale;
  const offsetX = (safeW - scaledWidth) / 2;
  const offsetY = (safeH - scaledHeight) / 2;
  return {
    canvasWidth,
    canvasHeight,
    containerWidth: safeW,
    containerHeight: safeH,
    scale: Number(scale.toFixed(6)),
    offsetX: Number(offsetX.toFixed(2)),
    offsetY: Number(offsetY.toFixed(2)),
    scaledWidth: Number(scaledWidth.toFixed(2)),
    scaledHeight: Number(scaledHeight.toFixed(2)),
  };
}

export interface Ruptura1TraversalStageAcoustics {
  stageId: Ruptura1TraversalStageId;
  /** Target acoustic environment mode for cafeAudio */
  environment: 'cafe' | 'cellar';
  /** Low-pass warmth filter (Hz) — warmer at café table, colder & deeper descending stairs */
  reverbDepth: number;
  /** Café hall ambience weight [0..1] */
  tableAmbienceWeight: number;
  /** Subterranean cold air & stone resonance weight [0..1] */
  subterraneanWeight: number;
  /** Discrete architectural foley cue triggered upon entering this stage */
  entryCue: 'table_recede' | 'threshold_air' | 'stone_steps' | 'chamber_resonance';
}

/**
 * BLOCO IV (Item 22): 4-stage acoustic continuity profile for the direct passage from Cup 017
 * into Ruptura I's cellar mirror chamber (table ambience recedes -> cold cellar threshold ->
 * reverberant stone/wood descent -> deep subterranean rupture chamber resonance).
 */
export function resolveRuptura1TraversalStageAcoustics(
  stageId: Ruptura1TraversalStageId,
  stageProgress = 0.5
): Ruptura1TraversalStageAcoustics {
  const sp = clamp01(stageProgress);
  switch (stageId) {
    case 'approach_door':
      return {
        stageId,
        environment: 'cafe',
        reverbDepth: Number((0.12 + sp * 0.16).toFixed(3)),
        tableAmbienceWeight: Number((1 - sp * 0.55).toFixed(3)),
        subterraneanWeight: Number((sp * 0.22).toFixed(3)),
        entryCue: 'table_recede',
      };
    case 'cellar_threshold':
      return {
        stageId,
        environment: 'cellar',
        reverbDepth: Number((0.36 + sp * 0.22).toFixed(3)),
        tableAmbienceWeight: Number((0.45 * (1 - sp)).toFixed(3)),
        subterraneanWeight: Number((0.32 + sp * 0.34).toFixed(3)),
        entryCue: 'threshold_air',
      };
    case 'stair_descent':
      return {
        stageId,
        environment: 'cellar',
        reverbDepth: Number((0.64 + sp * 0.22).toFixed(3)),
        tableAmbienceWeight: 0,
        subterraneanWeight: Number((0.68 + sp * 0.2).toFixed(3)),
        entryCue: 'stone_steps',
      };
    case 'chamber_entry':
    default:
      return {
        stageId: 'chamber_entry',
        environment: 'cellar',
        reverbDepth: Number((0.88 + sp * 0.12).toFixed(3)),
        tableAmbienceWeight: 0,
        subterraneanWeight: Number((0.88 + sp * 0.12).toFixed(3)),
        entryCue: 'chamber_resonance',
      };
  }
}

export type Ruptura1TraversalStageId =
  | 'approach_door'
  | 'cellar_threshold'
  | 'stair_descent'
  | 'chamber_entry';

export interface Ruptura1TraversalStageSpec {
  id: Ruptura1TraversalStageId;
  durationMs: number;
  caption: string;
}

/**
 * BLOCO IV (Item 20) & Part VIII (Item 25): Architectural 4-stage passage (~6.8s total)
 * from Cup 017 down to Ruptura I. Preserves genuine spatial & acoustic displacement
 * (wood -> stone, receding rain & hall, rising subterranean stillness) without adding a puzzle.
 */
export const RUPTURA1_TRAVERSAL_STAGES: readonly Ruptura1TraversalStageSpec[] = [
  {
    id: 'approach_door',
    durationMs: 1650,
    caption: 'A mesa fica para trás enquanto a porta entreaberta aos fundos do salão se aproxima.',
  },
  {
    id: 'cellar_threshold',
    durationMs: 1650,
    caption: 'O assoalho de madeira cede à pedra úmida da soleira; a chuva e o salão recuam atrás de você.',
  },
  {
    id: 'stair_descent',
    durationMs: 1850,
    caption: 'Os degraus de pedra descem devagar até o silêncio mais fundo do porão.',
  },
  {
    id: 'chamber_entry',
    durationMs: 1650,
    caption: 'No centro da câmara, o espelho antigo aguarda coberto pelo pano escuro.',
  },
];

export const RUPTURA1_TRAVERSAL_TOTAL_MS = RUPTURA1_TRAVERSAL_STAGES.reduce(
  (sum, stage) => sum + stage.durationMs,
  0
);

export interface Ruptura1TraversalTimelineState {
  elapsedMs: number;
  totalMs: number;
  totalProgress: number;
  stageId: Ruptura1TraversalStageId;
  stageIndex: number;
  stageProgress: number;
  caption: string;
  /** Ambient café acoustic attenuation [1 -> 0] across the passage */
  cafeAudioGain: number;
  /** Subterranean stillness presence [0 -> 1] across the passage */
  cellarAudioGain: number;
  isComplete: boolean;
}

export function evaluateRuptura1TraversalTimeline(
  rawElapsedMs: number,
  reducedMotion: boolean
): Ruptura1TraversalTimelineState {
  if (reducedMotion) {
    const last = RUPTURA1_TRAVERSAL_STAGES[RUPTURA1_TRAVERSAL_STAGES.length - 1];
    return {
      elapsedMs: 0,
      totalMs: 0,
      totalProgress: 1,
      stageId: last.id,
      stageIndex: RUPTURA1_TRAVERSAL_STAGES.length - 1,
      stageProgress: 1,
      caption: last.caption,
      cafeAudioGain: 0,
      cellarAudioGain: 1,
      isComplete: true,
    };
  }

  const totalMs = RUPTURA1_TRAVERSAL_TOTAL_MS;
  const elapsedMs = Math.max(0, Math.min(totalMs, Number.isFinite(rawElapsedMs) ? rawElapsedMs : 0));
  const totalProgress = clamp01(elapsedMs / totalMs);

  let cursor = 0;
  let stageIndex = RUPTURA1_TRAVERSAL_STAGES.length - 1;
  let stageProgress = 1;
  for (let i = 0; i < RUPTURA1_TRAVERSAL_STAGES.length; i++) {
    const s = RUPTURA1_TRAVERSAL_STAGES[i];
    if (elapsedMs < cursor + s.durationMs) {
      stageIndex = i;
      stageProgress = clamp01((elapsedMs - cursor) / s.durationMs);
      break;
    }
    cursor += s.durationMs;
  }

  const activeStage = RUPTURA1_TRAVERSAL_STAGES[stageIndex];
  const cafeAudioGain = Number((1 - smoothstep01(0.05, 0.55, totalProgress)).toFixed(3));
  const cellarAudioGain = Number(smoothstep01(0.32, 0.88, totalProgress).toFixed(3));

  return {
    elapsedMs,
    totalMs,
    totalProgress: Number(totalProgress.toFixed(4)),
    stageId: activeStage.id,
    stageIndex,
    stageProgress: Number(stageProgress.toFixed(4)),
    caption: activeStage.caption,
    cafeAudioGain,
    cellarAudioGain,
    isComplete: elapsedMs >= totalMs,
  };
}

export interface SilenceMirrorSequenceOpacities {
  stageName: 'stillness_and_light' | 'emerging_fragments' | 'settled_recognition';
  stillnessRipples: number;
  lanternEcho: number;
  jarEcho: number;
  clothEcho: number;
  knifeEcho: number;
  chairEcho: number;
  cupEcho: number;
}

/**
 * Progressive non-simultaneous fragment composition for the Silence path in Ruptura I (Item 24).
 * Rather than displaying all sprites at once, fragments emerge and gently yield across
 * Moment 0 -> Moment 1 -> Moment 2 inside the dark glass.
 */
export function resolveSilenceMirrorSequence(
  moment: 0 | 1 | 2
): SilenceMirrorSequenceOpacities {
  if (moment === 0) {
    return {
      stageName: 'stillness_and_light',
      stillnessRipples: 0.62,
      lanternEcho: 0.44,
      jarEcho: 0,
      clothEcho: 0.14,
      knifeEcho: 0,
      chairEcho: 0,
      cupEcho: 0,
    };
  }
  if (moment === 1) {
    return {
      stageName: 'emerging_fragments',
      stillnessRipples: 0.28,
      lanternEcho: 0.18,
      jarEcho: 0.48,
      clothEcho: 0.34,
      knifeEcho: 0.42,
      chairEcho: 0.12,
      cupEcho: 0.16,
    };
  }
  return {
    stageName: 'settled_recognition',
    stillnessRipples: 0.12,
    lanternEcho: 0.22,
    jarEcho: 0.14,
    clothEcho: 0.12,
    knifeEcho: 0.14,
    chairEcho: 0.46,
    cupEcho: 0.64,
  };
}

export interface Ruptura1StoneGrounding {
  x: number;
  y: number;
  plane: 'left_ledge' | 'left_floor' | 'right_ledge' | 'right_floor';
  /** Subtle depth-coherent scale (higher on ledge = slightly further back) */
  depthScale: number;
  /** Subtle organic resting angle on uneven cellar stone */
  restRotateDeg: number;
  shadowWidthPx: number;
}

/**
 * Perspective-coherent resting coordinates on the left/right damp cellar stone ledges and floor (Item 20),
 * strictly outside the antique mirror glass (x: 36..68%) and above the bottom cinematic caption band.
 */
export const RUPTURA1_STONE_GROUNDING: Record<string, Ruptura1StoneGrounding> = {
  xicara_rachada: {
    x: 15.0,
    y: 73.5,
    plane: 'left_ledge',
    depthScale: 0.94,
    restRotateDeg: -2,
    shadowWidthPx: 46,
  },
  frasco_medo: {
    x: 22.0,
    y: 75.5,
    plane: 'left_ledge',
    depthScale: 0.96,
    restRotateDeg: 1.5,
    shadowWidthPx: 40,
  },
  guardanapo_rasgado: {
    x: 12.8,
    y: 82.0,
    plane: 'left_floor',
    depthScale: 1.03,
    restRotateDeg: -5,
    shadowWidthPx: 44,
  },
  faca_limpa: {
    x: 25.2,
    y: 83.2,
    plane: 'left_floor',
    depthScale: 1.04,
    restRotateDeg: -7,
    shadowWidthPx: 58,
  },
  lamparina: {
    x: 75.5,
    y: 73.8,
    plane: 'right_ledge',
    depthScale: 0.96,
    restRotateDeg: 1,
    shadowWidthPx: 44,
  },
  pano_escuro: {
    x: 83.5,
    y: 75.0,
    plane: 'right_ledge',
    depthScale: 0.98,
    restRotateDeg: 4,
    shadowWidthPx: 52,
  },
  cadeira_vazia: {
    x: 91.2,
    y: 71.8,
    plane: 'right_ledge',
    depthScale: 0.95,
    restRotateDeg: -1.5,
    shadowWidthPx: 54,
  },
  sal: {
    x: 76.2,
    y: 82.6,
    plane: 'right_floor',
    depthScale: 1.02,
    restRotateDeg: 2,
    shadowWidthPx: 50,
  },
  gota_cafe: {
    x: 86.2,
    y: 83.2,
    plane: 'right_floor',
    depthScale: 1.02,
    restRotateDeg: 0,
    shadowWidthPx: 42,
  },
};

export interface Ruptura1MirrorMemorySpec {
  objectId: string;
  compositionId: string;
  usesPaintedPlate: boolean;
  usesDecomposedLayers: boolean;
  momentStages: readonly [string, string, string];
  /** Guarantees no human apparition is ever depicted for cadeira_vazia (Item 12) and no porcelain repair for xicara_rachada (Item 13) */
  preservesAuthorialConstraint: boolean;
}

const MIRROR_MEMORY_SPECS: Record<string, Omit<Ruptura1MirrorMemorySpec, 'objectId'>> = {
  faca_limpa: {
    compositionId: 'cord_cut_and_recovered_space',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['cord_taut_to_chair', 'blade_meets_fiber', 'freed_cup_in_open_space'],
    preservesAuthorialConstraint: true,
  },
  frasco_medo: {
    compositionId: 'jar_chalkboard_and_settled_porcelain',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['unlabeled_jar_and_mist', 'medo_emerges_on_slate_and_label', 'porcelain_settled_in_warmth'],
    preservesAuthorialConstraint: true,
  },
  pano_escuro: {
    compositionId: 'glare_filtered_into_reflection_and_stain',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['blinding_glare_surface', 'cloth_filters_beam_reveals_face', 'reflection_clear_stain_kept'],
    preservesAuthorialConstraint: true,
  },
  cadeira_vazia: {
    compositionId: 'empty_chair_served_cup_and_steam',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['empty_chair_in_shadow', 'second_cup_served_beside', 'rising_steam_settled_place'],
    preservesAuthorialConstraint: true,
  },
  xicara_rachada: {
    compositionId: 'marked_porcelain_intact_continuity',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['close_on_rim_mark', 'reframe_whole_vessel', 'intact_serving_warm_coffee'],
    preservesAuthorialConstraint: true,
  },
  lamparina: {
    compositionId: 'lantern_reveals_cellar_stone_and_shelf',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['dark_subterranean_stone', 'lantern_reveals_stone_and_wood', 'known_vestiges_grounded_on_shelf'],
    preservesAuthorialConstraint: true,
  },
  silencio: {
    compositionId: 'contemplative_silence_fragments_sequence',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['darkness_and_warm_spark', 'lived_fragments_dissolve', 'shared_contemplative_stillness'],
    preservesAuthorialConstraint: true,
  },
  guardanapo_rasgado: {
    compositionId: 'torn_napkin_matter_and_boundary',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['folded_paper_and_sugar', 'soaked_fibers_tear_with_nao', 'torn_matter_beside_bell'],
    preservesAuthorialConstraint: true,
  },
  sal: {
    compositionId: 'salt_boundary_and_flame_stabilization',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['rippled_coffee_tilted_flame', 'matte_mineral_salt_ridge', 'still_surface_upright_flame'],
    preservesAuthorialConstraint: true,
  },
  gota_cafe: {
    compositionId: 'paired_cups_coffee_surface_recognition',
    usesPaintedPlate: true,
    usesDecomposedLayers: true,
    momentStages: ['two_distant_dark_cups', 'cups_draw_into_shared_light', 'recognizable_trace_in_coffee'],
    preservesAuthorialConstraint: true,
  },
};

export function resolveRuptura1MirrorMemorySpec(objectId: string): Ruptura1MirrorMemorySpec {
  const key = objectId in MIRROR_MEMORY_SPECS ? objectId : 'silencio';
  return {
    objectId: key,
    ...MIRROR_MEMORY_SPECS[key],
  };
}

/**
 * Part IX (Item 34): Clicking "Permanecer na câmara" from the `sealed` stage must conclude
 * Ruptura I AND immediately enter chamber lingering in a single click — zero redundant confirmation.
 */
export function resolveRuptura1LingerOnConclude(params: {
  isSandbox: boolean;
  hasDesvelamentoHandler: boolean;
}): { shouldConclude: true; enterLingeringImmediately: boolean } {
  return {
    shouldConclude: true,
    enterLingeringImmediately: !params.isSandbox && params.hasDesvelamentoHandler,
  };
}

/**
 * Part IX (Item 35): Preserves reached vestige coordinates across pause/resume even if
 * the pointer was released while the pause menu was open, preventing any silent snap-back.
 */
export function preserveVestigePositionsOnPauseRelease(
  currentPositions: Record<string, { x: number; y: number }>,
  activeDrag: { objectId: string; x: number; y: number } | null
): Record<string, { x: number; y: number }> {
  if (!activeDrag) return currentPositions;
  const profile = resolveRuptura1VestigeProfile(activeDrag.objectId);
  if (!profile.allowsFreeReposition) return currentPositions;
  return {
    ...currentPositions,
    [activeDrag.objectId]: {
      x: activeDrag.x,
      y: activeDrag.y,
    },
  };
}


