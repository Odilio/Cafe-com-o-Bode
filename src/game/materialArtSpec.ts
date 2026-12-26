/**
 * Declarative Material Art Specification for Portal I — Café com o Bode.
 *
 * Single pure, unit-testable geometric authority uniting painted sprites,
 * reflective surfaces, cast silhouettes, coordinated fabric states, and
 * Bode's articulated pictorial acting anatomy — without introducing a new
 * animation engine or altering any existing optical/narrative models.
 */

export type PictorialAssetNature =
  | 'environment_painting'
  | 'material_painting'
  | 'acting_painting';

export type Cloth002Condition = 'resting' | 'suspended' | 'draped_lamp' | 'folded';

export type BodeActingHandPose = 'approach' | 'grasp' | 'rest';

/**
 * Item 2: Explicit classification of Portal I's three distinct pictorial resource natures
 * so environment paintings, manipulable material objects, and articulated character acting
 * sprites never mix incompatible composition conventions.
 */
export const PICTORIAL_ASSET_NATURE_REGISTRY: Readonly<Record<string, PictorialAssetNature>> = {
  // Environment paintings (full atmospheric 16:9 plates, architectural perspective)
  cafeteriaHabitada: 'environment_painting',
  cenarioManha003: 'environment_painting',
  ruaChuvosa: 'environment_painting',
  sala: 'environment_painting',
  porao: 'environment_painting',
  poraoDegraus016: 'environment_painting',
  portaBaixaAnimal011: 'environment_painting',
  mesaFrontal: 'environment_painting',

  // Material paintings (tightly trimmed RGBA sprites aligned to physical local origins)
  colherSprite: 'material_painting',
  colherSilhuetaMask: 'material_painting',
  colherConchaMask: 'material_painting',
  reflexoCafe002: 'material_painting',
  reflexoColher002: 'material_painting',
  reflexoAssentado002: 'material_painting',
  reflexoPrataAssentado002: 'material_painting',
  panoSprite: 'material_painting',
  pano002Suspenso: 'material_painting',
  pano002Luminaria: 'material_painting',
  pano002Dobrado: 'material_painting',
  xicara: 'material_painting',
  xicaraVazia: 'material_painting',
  pires006: 'material_painting',
  xicara006CopoExterior: 'material_painting',
  xicara006CopoBorda: 'material_painting',
  xicara006CopoInterior: 'material_painting',
  xicara014Marcada: 'material_painting',
  xicara014Obliqua: 'material_painting',
  xicara014Intacta: 'material_painting',
  xicara014VersoParcial: 'material_painting',
  facaLimpa015: 'material_painting',

  // Acting paintings (canonical 1120x840 seated / 820x1080 standing bases + articulated limbs)
  bodeSentadoRepouso: 'acting_painting',
  bodeSentadoAtuacaoBase: 'acting_painting',
  bodeRepouso: 'acting_painting',
  bodeEmPeAtuacaoBase: 'acting_painting',
  bodeMangaArticulada: 'acting_painting',
  bodeMaoAproximacao: 'acting_painting',
  bodeMaoPreensao: 'acting_painting',
  bodeMaoRepouso: 'acting_painting',
} as const;

export function getPictorialAssetNature(assetKey: string): PictorialAssetNature | null {
  return PICTORIAL_ASSET_NATURE_REGISTRY[assetKey] ?? null;
}

// ============================================================================
// PART II — SPOON 002 MATERIAL PLATE (Items 3–7)
// ============================================================================

/**
 * Coordinated Cup 002 Spoon Material Plate.
 * All layers — base silver painting (`colher.webp`), bitmap shadow silhouette
 * (`colher_silhueta_mask.webp`), and inner concave bowl mask (`colher_concha_mask.webp`) —
 * share this exact 142x88 local coordinate frame centered at (71, 44):
 * - Concave silver bowl on LEFT (negative local X, matching `evaluateLightReflectionStudy002`)
 * - Ornate silver handle on RIGHT (positive local X, matching `classifySpoon002LocalContact`)
 */
export const SPOON_002_MATERIAL_PLATE = {
  plateWidthPx: 142,
  plateHeightPx: 88,
  originX: 71,
  originY: 44,
  /** Natural pixel dimensions of normalized colher.webp / colher_silhueta_mask.webp / colher_concha_mask.webp */
  spriteNaturalWidth: 424,
  spriteNaturalHeight: 108,
  /** Exact painted rectangle inside the 142x88 plate preserving 424:108 (3.93:1) aspect ratio */
  paintedRect: {
    leftPx: 14,
    topPx: 29,
    widthPx: 118,
    heightPx: 30,
  },
  /**
   * Inner concave bowl reflection region in 142x88 plate coordinates,
   * derived directly from `colher_concha_mask.webp` bounds (x=[4.0%..34.7%], y=[15.7%..83.3%])
   * strictly inside >90% opaque silver pixels with a ~2.2px metallic silver rim margin.
   */
  bowlReflectionBox: {
    cx: 36.8,
    cy: 43.9,
    rx: 18.1,
    ry: 10.1,
    x: 18.7,
    y: 33.7,
    width: 36.2,
    height: 20.3,
  },
  /** Local optical sample coordinates relative to origin (71, 44) — aligned with `opticalLab.ts` */
  localOpticalSamples: {
    bowlFront: { x: -44, y: -2 },
    bowlCenter: { x: -27, y: -3 },
    smile: { x: -23, y: 2 },
    bowlRear: { x: -10, y: -2 },
    handle: { x: 46, y: 0 },
  },
  /** Local anatomical finger grasp anchors relative to origin (71, 44) */
  localGraspAnchors: {
    handlePinch: { x: 34, y: 0 },
    bowlSlideRim: { x: -30, y: 0 },
  },
} as const;

// ============================================================================
// PART III — CUP 002 UNIFIED CLOTH CONTINUITY (Items 11–14)
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Canonical natural dimensions & rendered stage sizes for all 4 burgundy linen conditions,
 * preserving each oil-painted sprite's true aspect ratio (zero `object-fill` stretching!).
 */
export const CUP002_CLOTH_CONDITION_SIZES = {
  resting: { widthPx: 93, heightPx: 94, naturalAspect: 385 / 390 },
  suspended: { widthPx: 114, heightPx: 166, naturalAspect: 358 / 524 },
  draped_lamp: { widthPx: 148, heightPx: 164, naturalAspect: 473 / 524 },
  folded: { widthPx: 124, heightPx: 94, naturalAspect: 524 / 398 },
} as const;

export interface Cup002ClothVisualState {
  coverage: number;
  /** Exact stage center shared identically by Morning 002 and Departure 002 frame 0 */
  centerX: number;
  centerY: number;
  /** Exact rendered bounding dimensions preserving painted fabric proportion */
  widthPx: number;
  heightPx: number;
  /** Dominant condition for semantics/accessibility/debugging */
  dominantCondition: Exclude<Cloth002Condition, 'folded'>;
  /** Strictly complementary crossfade weights summing to 1.000 (ONE single cloth mass at all times) */
  restingWeight: number;
  suspendedWeight: number;
  drapedLampWeight: number;
  /** Subtle organic tilt during drag or lift */
  rotateDeg: number;
  /** Guaranteed single physical cloth instance */
  renderedClothCount: 1;
}

/**
 * Single geometric & pictorial authority for Cup 002's burgundy cloth across BOTH
 * Morning 002 (`MorningEncounterView`) and Departure 002 (`VisitIntervalView` frame 0).
 *
 * Guarantees:
 * - Zero size/position jump between Morning 002 and Departure 002
 * - Zero simultaneous double-cloth rendering between 30% and 50% coverage
 * - Natural proportion preservation across resting -> suspended -> draped over lamp
 */
export function computeCup002ClothVisualState(
  coverage: number,
  isDragging = false
): Cup002ClothVisualState {
  const c = clamp01(coverage);

  // Canonical stage center matching `computeCup002ClothStageCenter`:
  // 0%: (842, 659) resting on oak table | 50%: (831.5, 375) | 100%: (821, 91) draped over lamp
  const centerX = Number((765 - c * 21 + 77).toFixed(1));
  const centerY = Number((612 - c * 568 + 47).toFixed(1));

  // Smooth complementary transitions across the 3 morning fabric conditions:
  // [0.00..0.24]: resting -> suspended
  // [0.24..0.58]: suspended
  // [0.58..0.84]: suspended -> draped_lamp
  // [0.84..1.00]: draped_lamp
  let restingWeight = 0;
  let suspendedWeight = 0;
  let drapedLampWeight = 0;

  if (c <= 0.24) {
    const t = c / 0.24;
    restingWeight = 1 - t;
    suspendedWeight = t;
  } else if (c < 0.58) {
    suspendedWeight = 1;
  } else if (c <= 0.84) {
    const t = (c - 0.58) / 0.26;
    suspendedWeight = 1 - t;
    drapedLampWeight = t;
  } else {
    drapedLampWeight = 1;
  }

  // Round cleanly while ensuring sum === 1.000
  const rW = Number(restingWeight.toFixed(3));
  const dW = Number(drapedLampWeight.toFixed(3));
  const sW = Number(Math.max(0, 1 - rW - dW).toFixed(3));

  const widthPx = Number(
    (
      CUP002_CLOTH_CONDITION_SIZES.resting.widthPx * rW +
      CUP002_CLOTH_CONDITION_SIZES.suspended.widthPx * sW +
      CUP002_CLOTH_CONDITION_SIZES.draped_lamp.widthPx * dW
    ).toFixed(1)
  );
  const heightPx = Number(
    (
      CUP002_CLOTH_CONDITION_SIZES.resting.heightPx * rW +
      CUP002_CLOTH_CONDITION_SIZES.suspended.heightPx * sW +
      CUP002_CLOTH_CONDITION_SIZES.draped_lamp.heightPx * dW
    ).toFixed(1)
  );

  const dominantCondition: Exclude<Cloth002Condition, 'folded'> =
    dW >= 0.5 ? 'draped_lamp' : sW >= 0.5 ? 'suspended' : 'resting';

  const rotateDeg = isDragging
    ? Number(lerp(-2.2, 2.3, c).toFixed(2))
    : c > 0.04 && c < 0.82
      ? Number(lerp(-1.2, 1.0, c).toFixed(2))
      : 0;

  return {
    coverage: c,
    centerX,
    centerY,
    widthPx,
    heightPx,
    dominantCondition,
    restingWeight: rW,
    suspendedWeight: sW,
    drapedLampWeight: dW,
    rotateDeg,
    renderedClothCount: 1,
  };
}

// ============================================================================
// PART IV — BODE PICTORIAL ACTING ANATOMY (Items 15–20)
// ============================================================================

/**
 * Canonical anatomical registration for Bode's seated (1120x840) and standing (820x1080)
 * acting sprites and articulated painted limbs (`bode_manga_articulada.webp`,
 * `bode_mao_aproximacao.webp`, `bode_mao_preensao.webp`, `bode_mao_repouso.webp`).
 */
export const BODE_ACTING_ANATOMY_SPEC = {
  seated: {
    naturalWidth: 1120,
    naturalHeight: 840,
    /** Exact SEATED_BODE_STAGE_RECT in 1600x900 stage space (uniform scale = 0.664286) */
    stageRect: { left: 428, top: 94, width: 744, height: 558 },
    /** Viewer-left (anatomical right) sleeve origin */
    rightShoulderStage: { x: 648, y: 576 },
    /** Viewer-right (anatomical left) sleeve origin */
    leftShoulderStage: { x: 954, y: 576 },
    maxAnatomicalReachPx: 370,
  },
  standing: {
    naturalWidth: 820,
    naturalHeight: 1080,
    /**
     * Exact rendered image box inside VisitIntervalView's standing figure container
     * (`left: 900, bottom: 214, width: 410, height: 560` with `object-contain object-bottom`):
     * uniform scale = 410 / 820 = 0.5000, rendered height = 540px, top = 900 - 214 - 540 = 146px.
     */
    stageRect: { left: 900, top: 146, width: 410, height: 540 },
    /**
     * Viewer-left (anatomical right) shoulder/sleeve origin in `bode_nigredo_repouso.webp`
     * (pixel ix=336, iy=524 -> stageX = 900 + 168 = 1068, stageY = 146 + 262 = 408).
     * Reaches naturally left toward the table jar (819, 586) and shelf (561, 349).
     */
    rightShoulderStage: { x: 1068, y: 408 },
    /**
     * Viewer-right (anatomical left) shoulder/sleeve origin in `bode_nigredo_repouso.webp`
     * (pixel ix=568, iy=540 -> stageX = 900 + 284 = 1184, stageY = 146 + 270 = 416).
     */
    leftShoulderStage: { x: 1184, y: 416 },
    maxAnatomicalReachPx: 540,
  },
  sleeveSprite: {
    naturalWidth: 648,
    naturalHeight: 292,
    /** Normalized attachment anchor on shoulder side (left edge) and wrist cuff end (right edge) */
    shoulderAnchorRatioX: 0.06,
    wristAnchorRatioX: 0.94,
    centerRatioY: 0.5,
  },
  handSprites: {
    approach: { naturalWidth: 488, naturalHeight: 208, wristAnchorRatioX: 0.12, contactRatioX: 0.86, centerRatioY: 0.52 },
    grasp: { naturalWidth: 488, naturalHeight: 260, wristAnchorRatioX: 0.12, contactRatioX: 0.78, centerRatioY: 0.54 },
    rest: { naturalWidth: 491, naturalHeight: 237, wristAnchorRatioX: 0.12, contactRatioX: 0.82, centerRatioY: 0.52 },
  },
} as const;

// ============================================================================
// PART V — CUP 006 SEPARATED SAUCER & SOLID-OPACITY PORCELAIN (Items 21–28)
// ============================================================================

/**
 * Declarative material registration for Cup 006's separated saucer (`pires_006.webp`)
 * and saucer-free porcelain vessel surfaces (`xicara_006_copo_{exterior,borda,interior}.webp`).
 *
 * - All 4 layers share the exact 512x512 coordinate frame centered on x=256.
 * - `pires_006.webp` stays grounded on the oak tabletop when only the porcelain cup rotates/tilts,
 *   and translates with the cup when the player drags the base to move the whole set.
 * - All 3 cup-only surfaces share the exact 278px vessel body diameter and contain ZERO premature
 *   baked-in crack so the hairline fissure appears strictly after the authorial *estalo*.
 */
export const CUP006_SEPARATED_MATERIAL_SPEC = {
  canvasSize: { width: 512, height: 512 },
  centerAxisX: 256,
  saucerDiameterPx: 440,
  saucerGroundedSeatY: 441,
  cupBodyDiameterPx: 278,
  cupWellSeatY: 367,
  saucerStaysGroundedOnCupRotation: true,
  movesTogetherOnWholeSetDrag: true,
  compositingMode: 'plus-lighter' as const,
} as const;

export interface SolidPorcelainLayerInput {
  id: string;
  weight: number;
  /** Pixel opacity of this layer at a tested sample point (0..1) */
  pixelAlpha: number;
}

export interface SolidPorcelainCompositeResult {
  /** Combined alpha under conventional source-over stacking (drops to 0.75 at 50/50 -> translucent!) */
  conventionalSourceOverAlpha: number;
  /** Combined alpha under isolated premultiplied linear `plus-lighter` compositing (1.000 in shared solid region!) */
  solidLinearAlpha: number;
  /** Wood/background bleed-through under solid linear compositing (0.000 in shared porcelain body!) */
  backgroundBleedThrough: number;
  /** Normalized per-layer rendering schedule for isolated `plus-lighter` CSS/SVG composition */
  activeLayers: Array<{
    id: string;
    opacity: number;
    blendMode: 'normal' | 'plus-lighter';
  }>;
}

/**
 * Item 25 & Item 30: Pure solid-opacity compositing contract shared by Cup 006 (direct + mirror)
 * and Cup 014.
 *
 * When two opaque porcelain views crossfade with weights summing to 1.0 inside an isolated
 * compositing group (`isolation: isolate`), rendering the first active view with `normal` and
 * subsequent active views with `mix-blend-mode: plus-lighter` computes exact linear premultiplied
 * RGBA addition (`A_out = min(1, Σ w_i * α_i)`):
 * - Shared solid porcelain pixels (`α_i = 1`) remain **100% opaque (`1.000`)** -> ZERO oak bleed-through.
 * - Outgoing non-overlapping silhouettes fade proportionally (`w_i`) -> ZERO stacked double silhouettes.
 */
export function computeSolidPorcelainComposite(
  layers: readonly SolidPorcelainLayerInput[],
  epsilon = 0.005
): SolidPorcelainCompositeResult {
  const active = layers.filter((l) => l.weight > epsilon);
  const weightSum = active.reduce((acc, l) => acc + l.weight, 0);
  const norm = weightSum > 0 ? weightSum : 1;

  let sourceOverTransparent = 1;
  let linearAlphaSum = 0;

  const activeLayers: SolidPorcelainCompositeResult['activeLayers'] = [];
  active.forEach((layer, idx) => {
    const w = clamp01(layer.weight / norm);
    const a = clamp01(layer.pixelAlpha);
    sourceOverTransparent *= 1 - w * a;
    linearAlphaSum += w * a;
    activeLayers.push({
      id: layer.id,
      opacity: Number(w.toFixed(3)),
      blendMode: idx === 0 ? 'normal' : 'plus-lighter',
    });
  });

  const conventionalSourceOverAlpha = Number((1 - sourceOverTransparent).toFixed(4));
  const solidLinearAlpha = Number(Math.min(1, linearAlphaSum).toFixed(4));
  const backgroundBleedThrough = Number(Math.max(0, 1 - solidLinearAlpha).toFixed(4));

  return {
    conventionalSourceOverAlpha,
    solidLinearAlpha,
    backgroundBleedThrough,
    activeLayers,
  };
}

// ============================================================================
// PART VI — CUP 014 MARKED PORCELAIN CONTINUITY & HANDLE AUTHORITY (Items 29–33)
// ============================================================================

/**
 * Canonical 640x560 registration for Cup 014's four normalized stoneware paintings
 * aligned strictly with `resolveMarkedCupPerspective014`'s angular authority:
 * - 0° (`marcada`): chip front, handle on RIGHT (`handleSin = +1`, `handleBehindBody = false`)
 * - 90° (`obliqua`): chip right-oblique, handle BEHIND body (`handleSin = 0`, `handleBehindBody = true`)
 * - 180° (`intacta`): chip concealed at back, handle on LEFT (`handleSin = -1`, `handleBehindBody = false`)
 * - 270° (`verso_parcial`): chip far-left returning, handle IN FRONT projecting toward viewer (`handleSin = 0`, `handleBehindBody = false`)
 */
export const CUP014_HANDLE_TRAJECTORY_SPEC = {
  canvasSize: { width: 640, height: 560 },
  saucerDiameterPx: 580,
  baseSeatYRange: { min: 530, max: 532 },
  compositingMode: 'plus-lighter' as const,
  quadrants: {
    0: { key: 'xicara014Marcada', handleZone: 'right', handleBehindBody: false },
    90: { key: 'xicara014Obliqua', handleZone: 'behind', handleBehindBody: true },
    180: { key: 'xicara014Intacta', handleZone: 'left', handleBehindBody: false },
    270: { key: 'xicara014VersoParcial', handleZone: 'front', handleBehindBody: false },
  },
} as const;

