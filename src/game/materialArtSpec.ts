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
    /**
     * Standing position beside the overhead ceiling lamp in Farewell 002 when the cloth
     * was left draped high on the shade (`coverage >= 0.55`), placing the standing right
     * shoulder socket within natural anatomical reach of the visible right hanging hem.
     */
    lampReachStageRect: { left: 868, bottom: 238, width: 424, height: 578 },
    lampReachShoulderStage: { x: 1033, y: 344 },
    lampReachMaxArmPx: 295,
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

// ============================================================================
// VERSION 43 — SHARED MATERIAL & SENSORIAL CONTINUITY HELPERS (Items 1–21)
// ============================================================================

export type Cup002ClothCondition = 'resting' | 'suspended' | 'draped_lamp' | 'folded';

/**
 * Measured natural pixel dimensions of the 4 burgundy linen condition paintings,
 * used identically for object-contain projection, stain anchoring, and visible hem contact.
 */
export const CUP002_CLOTH_NATURAL_DIMS: Record<
  Cup002ClothCondition,
  { width: number; height: number }
> = {
  resting: { width: 385, height: 390 },
  suspended: { width: 358, height: 524 },
  draped_lamp: { width: 473, height: 524 },
  folded: { width: 524, height: 398 },
};

/**
 * Visible opaque grasp points on the lower edge of each cloth condition (normalized 0..1 inside
 * the painted sprite). For `draped_lamp`, targets the opaque RIGHT hanging leg hem (`x=0.798, y=0.89`)
 * closest to Bode — NEVER the empty transparent cutout in the center of the arch!
 */
export const CUP002_CLOTH_VISIBLE_HEM_ANCHORS: Record<
  Cup002ClothCondition,
  { normX: number; normY: number }
> = {
  resting: { normX: 0.64, normY: 0.84 },
  suspended: { normX: 0.64, normY: 0.88 },
  draped_lamp: { normX: 0.798, normY: 0.89 },
  folded: { normX: 0.62, normY: 0.86 },
};

export interface Cup002ClothStainAnchorSpec {
  /** Normalized position inside the painted sprite (`0..100` percent) */
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  rotateDeg: number;
  baseOpacity: number;
}

/**
 * Single authoritative fabric-local coffee stain position across all 4 cloth conditions:
 * consistently anchored to the lower-left quadrant of the burgundy linen so the stain
 * moves coherently with the cloth from resting -> suspended -> lamp-draped -> folded
 * (where folding partially conceals it).
 */
export const CUP002_CLOTH_STAIN_ANCHORS: Record<Cup002ClothCondition, Cup002ClothStainAnchorSpec> = {
  resting: {
    xPercent: 34,
    yPercent: 66,
    widthPercent: 27,
    heightPercent: 22,
    rotateDeg: -8,
    baseOpacity: 0.9,
  },
  suspended: {
    xPercent: 35,
    yPercent: 78,
    widthPercent: 26,
    heightPercent: 18,
    rotateDeg: -5,
    baseOpacity: 0.88,
  },
  draped_lamp: {
    xPercent: 19,
    yPercent: 78,
    widthPercent: 19,
    heightPercent: 18,
    rotateDeg: -4,
    baseOpacity: 0.86,
  },
  folded: {
    xPercent: 36,
    yPercent: 76,
    widthPercent: 22,
    heightPercent: 13,
    rotateDeg: -10,
    baseOpacity: 0.36,
  },
};

export interface Cup002ClothCompositeLayer {
  condition: Cup002ClothCondition;
  opacity: number;
  blendMode: 'normal' | 'plus-lighter';
}

/**
 * V43 Part I (Item 2): Isolated `plus-lighter` solid-opacity compositing for Cup 002's
 * 4 burgundy linen conditions, preventing oak wood/background bleed-through during crossfades
 * while preserving the legitimate warm backlit glow on `draped_lamp`.
 */
export function computeCup002ClothSolidComposite(weights: {
  restingWeight: number;
  suspendedWeight: number;
  drapedLampWeight: number;
  foldedWeight?: number;
}): {
  layers: Cup002ClothCompositeLayer[];
  solidLinearAlpha: number;
  backgroundBleedThrough: number;
  compositingMode: 'plus-lighter';
} {
  const result = computeSolidPorcelainComposite([
    { id: 'resting', weight: weights.restingWeight, pixelAlpha: 1 },
    { id: 'suspended', weight: weights.suspendedWeight, pixelAlpha: 1 },
    { id: 'draped_lamp', weight: weights.drapedLampWeight, pixelAlpha: 1 },
    { id: 'folded', weight: weights.foldedWeight ?? 0, pixelAlpha: 1 },
  ]);

  return {
    layers: result.activeLayers.map((layer) => ({
      condition: layer.id as Cup002ClothCondition,
      opacity: layer.opacity,
      blendMode: layer.blendMode,
    })),
    solidLinearAlpha: result.solidLinearAlpha,
    backgroundBleedThrough: result.backgroundBleedThrough,
    compositingMode: 'plus-lighter',
  };
}

export interface Cup002ClothStainLayerState {
  condition: Cup002ClothCondition;
  visible: boolean;
  opacity: number;
  anchor: Cup002ClothStainAnchorSpec;
}

/**
 * V43 Part I (Item 3): Computes the unified coffee stain visibility strictly from `hasStain`
 * (`world.dramaturgia.sceneRuntime.clothStained`) across all 4 cloth conditions.
 * Never renders any stain before `hasStain === true`, and progressively conceals the stain
 * as the cloth folds into `pano_002_dobrado.webp`.
 */
export function computeCup002ClothStainState(input: {
  hasStain: boolean;
  restingWeight: number;
  suspendedWeight: number;
  drapedLampWeight: number;
  foldedWeight?: number;
  foldOcclusionProgress?: number;
}): {
  hasStain: boolean;
  effectiveOpacity: number;
  byCondition: Record<Cup002ClothCondition, Cup002ClothStainLayerState>;
} {
  const foldOcc = clamp01(input.foldOcclusionProgress ?? 0);
  const foldedWeight = clamp01(input.foldedWeight ?? 0);

  const build = (condition: Cup002ClothCondition, weight: number): Cup002ClothStainLayerState => {
    const anchor = CUP002_CLOTH_STAIN_ANCHORS[condition];
    if (!input.hasStain || weight <= 0.005) {
      return { condition, visible: false, opacity: 0, anchor };
    }
    const foldFactor =
      condition === 'resting'
        ? 1 - foldOcc * 0.62
        : condition === 'folded'
          ? Math.max(0.28, 1 - foldOcc * 0.45)
          : 1;
    const opacity = Number(clamp01(anchor.baseOpacity * weight * foldFactor).toFixed(3));
    return {
      condition,
      visible: opacity > 0.01,
      opacity,
      anchor,
    };
  };

  const byCondition: Record<Cup002ClothCondition, Cup002ClothStainLayerState> = {
    resting: build('resting', input.restingWeight),
    suspended: build('suspended', input.suspendedWeight),
    draped_lamp: build('draped_lamp', input.drapedLampWeight),
    folded: build('folded', foldedWeight),
  };

  const effectiveOpacity = Number(
    Math.min(
      1,
      byCondition.resting.opacity +
        byCondition.suspended.opacity +
        byCondition.draped_lamp.opacity +
        byCondition.folded.opacity
    ).toFixed(3)
  );

  return {
    hasStain: input.hasStain,
    effectiveOpacity,
    byCondition,
  };
}

/**
 * Computes the exact stage `(x, y)` of the visible opaque cloth grasp point on the active
 * burgundy cloth painting, accounting for `object-contain` projection inside `(widthPx, heightPx)`.
 */
export function computeCup002ClothGraspPoint(cloth: {
  centerX: number;
  centerY: number;
  widthPx: number;
  heightPx: number;
  restingWeight: number;
  suspendedWeight: number;
  drapedLampWeight: number;
  foldedWeight?: number;
}): { x: number; y: number; activeCondition: Cup002ClothCondition } {
  const weights: Array<{ cond: Cup002ClothCondition; w: number }> = [
    { cond: 'resting', w: Math.max(0, cloth.restingWeight) },
    { cond: 'suspended', w: Math.max(0, cloth.suspendedWeight) },
    { cond: 'draped_lamp', w: Math.max(0, cloth.drapedLampWeight) },
    { cond: 'folded', w: Math.max(0, cloth.foldedWeight ?? 0) },
  ];
  const totalW = weights.reduce((s, item) => s + item.w, 0) || 1;
  const dominant = weights.reduce((a, b) => (b.w > a.w ? b : a), weights[0]).cond;

  const boxLeft = cloth.centerX - cloth.widthPx / 2;
  const boxTop = cloth.centerY - cloth.heightPx / 2;

  let accX = 0;
  let accY = 0;
  for (const { cond, w } of weights) {
    if (w <= 0.0001) continue;
    const nat = CUP002_CLOTH_NATURAL_DIMS[cond];
    const containScale = Math.min(cloth.widthPx / nat.width, cloth.heightPx / nat.height);
    const paintedW = nat.width * containScale;
    const paintedH = nat.height * containScale;
    const offsetX = (cloth.widthPx - paintedW) / 2;
    const offsetY = (cloth.heightPx - paintedH) / 2;
    const hem = CUP002_CLOTH_VISIBLE_HEM_ANCHORS[cond];
    const px = boxLeft + offsetX + hem.normX * paintedW;
    const py = boxTop + offsetY + hem.normY * paintedH;
    accX += px * (w / totalW);
    accY += py * (w / totalW);
  }

  return {
    x: Number(accX.toFixed(1)),
    y: Number(accY.toFixed(1)),
    activeCondition: dominant,
  };
}

/**
 * V43 Part II (Item 8): Two-segment anatomical elbow IK solver for `BodeArticulatedReachArm`.
 * Produces a natural elbow bend between shoulder and wrist so the sleeve never collapses into
 * a single overstretched rigid bar.
 */
export function computeBodeArticulatedElbow(params: {
  shoulder: { x: number; y: number };
  wrist: { x: number; y: number };
  upperArmPx?: number;
  forearmPx?: number;
  bendDirection?: 1 | -1;
}): {
  elbowX: number;
  elbowY: number;
  upperLengthPx: number;
  forearmLengthPx: number;
  upperAngleDeg: number;
  forearmAngleDeg: number;
  stretchRatio: number;
} {
  const dx = params.wrist.x - params.shoulder.x;
  const dy = params.wrist.y - params.shoulder.y;
  const dist = Math.max(12, Math.hypot(dx, dy));

  const nominalUpper = params.upperArmPx ?? 138;
  const nominalForearm = params.forearmPx ?? 128;
  const totalNominal = nominalUpper + nominalForearm;
  const stretchRatio = Number((dist / totalNominal).toFixed(3));

  // If reach slightly exceeds nominal, gently scale segments proportionally instead of snapping
  const scale = dist > totalNominal * 0.985 ? dist / (totalNominal * 0.985) : 1;
  const L1 = nominalUpper * scale;
  const L2 = nominalForearm * scale;

  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const baseAngle = Math.atan2(dy, dx);
  const offsetAngle = Math.acos(cosA);

  // Natural gravity-downward elbow bend (`+Y` in screen space): pick whichever perpendicular has larger Y
  const bendSign =
    params.bendDirection ??
    (Math.sin(baseAngle + offsetAngle) >= Math.sin(baseAngle - offsetAngle) ? 1 : -1);

  const upperRad = baseAngle + bendSign * offsetAngle;
  const elbowX = params.shoulder.x + Math.cos(upperRad) * L1;
  const elbowY = params.shoulder.y + Math.sin(upperRad) * L1;
  const forearmRad = Math.atan2(params.wrist.y - elbowY, params.wrist.x - elbowX);

  return {
    elbowX: Number(elbowX.toFixed(1)),
    elbowY: Number(elbowY.toFixed(1)),
    upperLengthPx: Number(L1.toFixed(1)),
    forearmLengthPx: Number(Math.hypot(params.wrist.x - elbowX, params.wrist.y - elbowY).toFixed(1)),
    upperAngleDeg: Number(((upperRad * 180) / Math.PI).toFixed(2)),
    forearmAngleDeg: Number(((forearmRad * 180) / Math.PI).toFixed(2)),
    stretchRatio,
  };
}

// ============================================================================
// V43 PART III — UNIFIED SHARED SPOON BOWL GEOMETRY (Items 10–15)
// ============================================================================

export interface SpoonPresentationTransform {
  boxLeft: number;
  boxTop: number;
  boxWidth: number;
  boxHeight: number;
  fit?: 'contain' | 'fill';
  /** True when rendered mirrored (`scale-x-[-1]`, placing the concave silver bowl on the RIGHT) */
  flipX?: boolean;
  rotateDeg?: number;
  scale?: number;
  translateX?: number;
  translateY?: number;
  originRatioX?: number;
  originRatioY?: number;
}

export interface ResolvedSpoonBowlGeometry {
  /** Exact rendered rect of `colher.webp` inside `(boxWidth, boxHeight)` */
  paintedRectInBox: { left: number; top: number; width: number; height: number };
  /** Exact bounding box of `colher_concha_mask.webp` inside `(boxWidth, boxHeight)` respecting `flipX` */
  bowlRectInBox: { left: number; top: number; width: number; height: number };
  /** Bowl centroid inside `(boxWidth, boxHeight)` before box-level rotation/translation */
  bowlCenterLocal: { x: number; y: number };
  /** Exact transformed 2D position of the silver bowl centroid in stage/client coordinates */
  bowlCenterStage: { x: number; y: number };
}

/**
 * V43 Part III (Items 10–15): Single authoritative geometric resolver for `ASSETS.colherSprite`
 * (`424×108`, bowl LEFT) and `ASSETS.colherConchaMask` (`x=[4.01%..34.20%]`, `y=[15.74%..83.33%]`).
 * Shared across Morning 002, Farewell 002, Cup 008, TabletopCoffeeWorkshop, and TableObjectArt
 * so sugar crystals, metallic glints, and proximity hit-tests always coincide with the visible bowl.
 */
export function resolveSpoonBowlGeometry(
  transform: SpoonPresentationTransform
): ResolvedSpoonBowlGeometry {
  const natW = SPOON_002_MATERIAL_PLATE.spriteNaturalWidth;
  const natH = SPOON_002_MATERIAL_PLATE.spriteNaturalHeight;
  const fit = transform.fit ?? 'contain';

  let paintedW = transform.boxWidth;
  let paintedH = transform.boxHeight;
  let paintedLeft = 0;
  let paintedTop = 0;

  if (fit === 'contain') {
    const containScale = Math.min(transform.boxWidth / natW, transform.boxHeight / natH);
    paintedW = natW * containScale;
    paintedH = natH * containScale;
    paintedLeft = (transform.boxWidth - paintedW) / 2;
    paintedTop = (transform.boxHeight - paintedH) / 2;
  }

  // Exact normalized bounds of colher_concha_mask.webp (17..145 / 424, 17..90 / 108)
  const normMinX = 17 / natW;
  const normMaxX = 145 / natW;
  const normMinY = 17 / natH;
  const normMaxY = 90 / natH;
  const normCx = 82 / natW; // ~0.1934 (measured concave bowl center)
  const normCy = 53.5 / natH; // ~0.4954

  const effMinX = transform.flipX ? 1 - normMaxX : normMinX;
  const effMaxX = transform.flipX ? 1 - normMinX : normMaxX;
  const effCx = transform.flipX ? 1 - normCx : normCx;

  const bowlLeft = paintedLeft + effMinX * paintedW;
  const bowlTop = paintedTop + normMinY * paintedH;
  const bowlWidth = (effMaxX - effMinX) * paintedW;
  const bowlHeight = (normMaxY - normMinY) * paintedH;

  const localCx = paintedLeft + effCx * paintedW;
  const localCy = paintedTop + normCy * paintedH;

  const originRatioX = transform.originRatioX ?? 0.5;
  const originRatioY = transform.originRatioY ?? 0.5;
  const originLocalX = transform.boxWidth * originRatioX;
  const originLocalY = transform.boxHeight * originRatioY;

  const scale = transform.scale ?? 1;
  const rad = ((transform.rotateDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const relX = (localCx - originLocalX) * scale;
  const relY = (localCy - originLocalY) * scale;

  const rotX = relX * cos - relY * sin;
  const rotY = relX * sin + relY * cos;

  const stageX = transform.boxLeft + originLocalX + (transform.translateX ?? 0) + rotX;
  const stageY = transform.boxTop + originLocalY + (transform.translateY ?? 0) + rotY;

  return {
    paintedRectInBox: {
      left: Number(paintedLeft.toFixed(2)),
      top: Number(paintedTop.toFixed(2)),
      width: Number(paintedW.toFixed(2)),
      height: Number(paintedH.toFixed(2)),
    },
    bowlRectInBox: {
      left: Number(bowlLeft.toFixed(2)),
      top: Number(bowlTop.toFixed(2)),
      width: Number(bowlWidth.toFixed(2)),
      height: Number(bowlHeight.toFixed(2)),
    },
    bowlCenterLocal: {
      x: Number(localCx.toFixed(2)),
      y: Number(localCy.toFixed(2)),
    },
    bowlCenterStage: {
      x: Number(stageX.toFixed(2)),
      y: Number(stageY.toFixed(2)),
    },
  };
}

// ============================================================================
// V43 PART IV — CUP 006 CONTINUOUS CRACK LAYERS (Items 18–20)
// ============================================================================

export interface Cup006CrackLayerOpacity {
  exteriorOpacity: number;
  rimOpacity: number;
  interiorOpacity: number;
  totalOpacity: number;
}

/**
 * V43 Part IV (Item 18): Continuous crack progression shared verbatim by direct porcelain
 * (`Portal1StageProps.tsx`), mirror reflection (`ArticulatedBrassMirror006.tsx`), and
 * Farewell 006 (`VisitIntervalView.tsx`). Eliminates abrupt threshold jumps at 24%->25% and 74%->75%.
 */
export function computeCup006CrackLayers(params: {
  hairlineCrackHeard: boolean;
  wExterior: number;
  wRim: number;
  wInterior: number;
  maxOpacities?: {
    exterior_white: number;
    rim_contrast: number;
    interior_dark: number;
  };
  visibilityMultiplier?: number;
}): Cup006CrackLayerOpacity {
  if (!params.hairlineCrackHeard) {
    return { exteriorOpacity: 0, rimOpacity: 0, interiorOpacity: 0, totalOpacity: 0 };
  }
  const vis = clamp01(params.visibilityMultiplier ?? 1);
  const maxExt = params.maxOpacities?.exterior_white ?? 0.44;
  const maxRim = params.maxOpacities?.rim_contrast ?? 0.92;
  const maxInt = params.maxOpacities?.interior_dark ?? 0.94;

  const exteriorOpacity = Number((clamp01(params.wExterior) * maxExt * vis).toFixed(3));
  const rimOpacity = Number((clamp01(params.wRim) * maxRim * vis).toFixed(3));
  const interiorOpacity = Number((clamp01(params.wInterior) * maxInt * vis).toFixed(3));
  const totalOpacity = Number(
    Math.min(1, exteriorOpacity + rimOpacity + interiorOpacity).toFixed(3)
  );

  return { exteriorOpacity, rimOpacity, interiorOpacity, totalOpacity };
}

// ============================================================================
// V43 PARTS V–VI — LANTERN 016 & RUPTURA I MATERIAL GEOMETRY (Items 22–29)
// ============================================================================

/**
 * Measured local material references on `lamparina_016.webp` and `lamparina_016_apagada.webp`
 * (240 × 512 px, opaque bbox: x=[6..233], y=[6..505]).
 * Preserves the existing paintings untouched while providing exact local anchors for:
 * - `flameCenter`: glowing wick chamber origin inside the glass globe
 * - `bailContact`: top apex of the wire suspension bail grasped by the hand
 * - `baseCenter`: bottom flat brass base resting on oak table or damp cellar stone
 */
export const LANTERN_016_MATERIAL_ANCHORS = {
  naturalWidth: 240,
  naturalHeight: 512,
  aspectRatio: 240 / 512,
  opaqueBBox: { minX: 6, minY: 6, maxX: 233, maxY: 505 },
  flameCenter: { normX: 0.4773, normY: 0.6434 },
  bailContact: { normX: 0.5364, normY: 0.0215 },
  baseCenter: { normX: 0.4979, normY: 0.9805 },
  /** Rendered height (px) of the held lantern in Cup 016's 1600×900 cellar stage */
  cellarRenderHeightPx: 142,
  /** Rendered height (px) of the lantern vestige in Ruptura I's 1600×900 chamber stage (h-14) */
  rupturaRenderHeightPx: 56,
  /** Measured anatomical landmarks of `mao_jogador_direita_lamparina.webp` (512×512) */
  defaultHandLandmarks: {
    thumbIndexPinch: { x: 0.33, y: 0.425 },
    wristOrigin: { x: 0.785, y: 0.78 },
  },
} as const;

export interface LanternTransformedPoints {
  renderWidthPx: number;
  renderHeightPx: number;
  centerStage: { x: number; y: number };
  pivotStage: { x: number; y: number };
  flameStage: { x: number; y: number };
  bailStage: { x: number; y: number };
  baseStage: { x: number; y: number };
  flamePct: { x: number; y: number };
  bailPct: { x: number; y: number };
  basePct: { x: number; y: number };
}

/**
 * Pure rigid-body 2D transformation for `lamparina_016.webp` in 1600×900 stage space.
 * Derives exact transformed stage & percent positions of flame, bail, and base from
 * translation, scale, rotation/pendulum angle, pivot origin, and real painting aspect ratio.
 */
export function computeLanternTransformedPoints(params: {
  centerStageX: number;
  centerStageY: number;
  renderHeightPx?: number;
  scale?: number;
  rotateDeg?: number;
  pivotMode?: 'bail' | 'center' | 'base';
  stageWidth?: number;
  stageHeight?: number;
}): LanternTransformedPoints {
  const stageW = params.stageWidth ?? 1600;
  const stageH = params.stageHeight ?? 900;
  const scale = params.scale ?? 1;
  const renderHeightPx = (params.renderHeightPx ?? LANTERN_016_MATERIAL_ANCHORS.cellarRenderHeightPx) * scale;
  const renderWidthPx = renderHeightPx * LANTERN_016_MATERIAL_ANCHORS.aspectRatio;
  const rad = ((params.rotateDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const pivotNorm =
    params.pivotMode === 'center'
      ? { normX: 0.5, normY: 0.5 }
      : params.pivotMode === 'base'
        ? LANTERN_016_MATERIAL_ANCHORS.baseCenter
        : LANTERN_016_MATERIAL_ANCHORS.bailContact;

  const pivotLocalX = (pivotNorm.normX - 0.5) * renderWidthPx;
  const pivotLocalY = (pivotNorm.normY - 0.5) * renderHeightPx;
  const pivotStageX = params.centerStageX + pivotLocalX;
  const pivotStageY = params.centerStageY + pivotLocalY;

  const transformLocal = (norm: { normX: number; normY: number }) => {
    const lx = (norm.normX - 0.5) * renderWidthPx - pivotLocalX;
    const ly = (norm.normY - 0.5) * renderHeightPx - pivotLocalY;
    const sx = pivotStageX + (lx * cos - ly * sin);
    const sy = pivotStageY + (lx * sin + ly * cos);
    return {
      stage: { x: Number(sx.toFixed(2)), y: Number(sy.toFixed(2)) },
      pct: {
        x: Number(((sx / stageW) * 100).toFixed(2)),
        y: Number(((sy / stageH) * 100).toFixed(2)),
      },
    };
  };

  const flame = transformLocal(LANTERN_016_MATERIAL_ANCHORS.flameCenter);
  const bail = transformLocal(LANTERN_016_MATERIAL_ANCHORS.bailContact);
  const base = transformLocal(LANTERN_016_MATERIAL_ANCHORS.baseCenter);

  return {
    renderWidthPx: Number(renderWidthPx.toFixed(2)),
    renderHeightPx: Number(renderHeightPx.toFixed(2)),
    centerStage: { x: Number(params.centerStageX.toFixed(2)), y: Number(params.centerStageY.toFixed(2)) },
    pivotStage: { x: Number(pivotStageX.toFixed(2)), y: Number(pivotStageY.toFixed(2)) },
    flameStage: flame.stage,
    bailStage: bail.stage,
    baseStage: base.stage,
    flamePct: flame.pct,
    bailPct: bail.pct,
    basePct: base.pct,
  };
}

export interface Lantern016RigGeometry {
  lanternBoxCenterPct: { x: number; y: number };
  lanternBoxCenterStage: { x: number; y: number };
  lanternRenderWidthPx: number;
  lanternRenderHeightPx: number;
  /** Gentle pendulum swing input (deg) */
  swingDeg: number;
  /** Applied CSS rotation of the lantern body around its wire bail (deg) */
  lanternRotateDeg: number;
  /** Applied CSS rotation in radians */
  swingRad: number;
  /** Exact transformed points of flame, bail, and base */
  points: LanternTransformedPoints;
  /** Steady protagonist hand aligned 0.0px onto the bail (NEVER oscillates independently of the bail!) */
  hand: {
    sizePx: number;
    centerStageX: number;
    centerStageY: number;
    /** Offset relative to lanternBoxCenterStage for rig-local rendering */
    localOffsetX: number;
    localOffsetY: number;
    rotateDeg: number;
    pinchStageX: number;
    pinchStageY: number;
    wristStageX: number;
    wristStageY: number;
    /** Residual distance between hand thumbIndexPinch and lantern bailContact (always 0.00px) */
    pinchToBailGapPx: number;
  };
  /** Protagonist wool coat sleeve anchored continuously onto the hand's wrist cuff */
  sleeve: {
    originStageX: number;
    originStageY: number;
    localOffsetX: number;
    localOffsetY: number;
    widthPx: number;
    heightPx: number;
    rotateDeg: number;
    /** Residual gap between sleeve cuff origin and hand wrist origin (always 0.00px) */
    sleeveToWristGapPx: number;
  };
}

/**
 * V43 Part V (Items 23–27): Single unified geometry solver for Cup 016's held lantern rig.
 * - Pivots the lantern body & painted flame rigidly around `bailContact` (`53.64%, 2.15%`).
 * - Locks `HAND_SPRITE_LANDMARKS.rightLantern.thumbIndexPinch` to `bailStage` with 0.00px error
 *   WITHOUT independent hand pendulum wobble.
 * - Connects the dark wool sleeve (`mangaTecidoJogador`) directly onto the transformed `wristOrigin`
 *   pointing naturally toward the lower-right foreground shoulder.
 */
export function computeLantern016RigGeometry(
  lanternX: number,
  lanternY: number,
  options?: {
    handSizePx?: number;
    handLandmarks?: {
      thumbIndexPinch: { x: number; y: number };
      wristOrigin: { x: number; y: number };
    };
  }
): Lantern016RigGeometry {
  const stageW = 1600;
  const stageH = 900;
  const lanternTopPct = Number(Math.min(85, lanternY + 1.8).toFixed(2));
  const swingDeg = Number(Math.max(-9, Math.min(9, (lanternX - 50) * 0.16)).toFixed(2));
  const lanternRotateDeg = Number((-swingDeg * 0.55).toFixed(3));
  const swingRad = (lanternRotateDeg * Math.PI) / 180;

  const boxCenterX = (lanternX / 100) * stageW;
  const boxCenterY = (lanternTopPct / 100) * stageH;

  const points = computeLanternTransformedPoints({
    centerStageX: boxCenterX,
    centerStageY: boxCenterY,
    renderHeightPx: LANTERN_016_MATERIAL_ANCHORS.cellarRenderHeightPx,
    scale: 1,
    rotateDeg: lanternRotateDeg,
    pivotMode: 'bail',
    stageWidth: stageW,
    stageHeight: stageH,
  });

  const handSizePx = options?.handSizePx ?? 248;
  const lm = options?.handLandmarks ?? LANTERN_016_MATERIAL_ANCHORS.defaultHandLandmarks;

  // Hand angle stays steady on the bail (no independent pendulum wobble!); only subtle ergonomic reach angle
  const shoulderAnchorX = stageW * 0.94;
  const shoulderAnchorY = stageH * 1.06;
  const bailToShoulderRad = Math.atan2(
    shoulderAnchorY - points.bailStage.y,
    shoulderAnchorX - points.bailStage.x
  );
  const naturalArmRad = Math.atan2(
    lm.wristOrigin.y - lm.thumbIndexPinch.y,
    lm.wristOrigin.x - lm.thumbIndexPinch.x
  );
  // Blend gently around the sprite's natural painted arm angle so wrist stays anatomically relaxed
  const handRotateDeg = Number(
    Math.max(-14, Math.min(14, (((bailToShoulderRad - naturalArmRad) * 180) / Math.PI) * 0.35)).toFixed(2)
  );
  const handRad = (handRotateDeg * Math.PI) / 180;
  const hCos = Math.cos(handRad);
  const hSin = Math.sin(handRad);

  // Solve hand center so rotated thumbIndexPinch lands at EXACT bailStage (0.00px error)
  const pinchLocalX = (lm.thumbIndexPinch.x - 0.5) * handSizePx;
  const pinchLocalY = (lm.thumbIndexPinch.y - 0.5) * handSizePx;
  const rotPinchX = pinchLocalX * hCos - pinchLocalY * hSin;
  const rotPinchY = pinchLocalX * hSin + pinchLocalY * hCos;

  const handCenterX = points.bailStage.x - rotPinchX;
  const handCenterY = points.bailStage.y - rotPinchY;

  // Exact verification of transformed pinch & wrist points in stage coordinates
  const pinchStageX = handCenterX + rotPinchX;
  const pinchStageY = handCenterY + rotPinchY;
  const wristLocalX = (lm.wristOrigin.x - 0.5) * handSizePx;
  const wristLocalY = (lm.wristOrigin.y - 0.5) * handSizePx;
  const wristStageX = handCenterX + (wristLocalX * hCos - wristLocalY * hSin);
  const wristStageY = handCenterY + (wristLocalX * hSin + wristLocalY * hCos);

  // Sleeve starts seamlessly at wristStageX/Y and extends toward lower-right foreground shoulder
  const sleeveDx = shoulderAnchorX - wristStageX;
  const sleeveDy = shoulderAnchorY - wristStageY;
  const sleeveDist = Math.max(260, Math.hypot(sleeveDx, sleeveDy));
  const sleeveAngleDeg = Number(((Math.atan2(sleeveDy, sleeveDx) * 180) / Math.PI).toFixed(2));
  const sleeveWidthPx = Math.round(Math.max(420, sleeveDist + 140));
  const sleeveHeightPx = 116;

  return {
    lanternBoxCenterPct: { x: Number(lanternX.toFixed(2)), y: lanternTopPct },
    lanternBoxCenterStage: { x: Number(boxCenterX.toFixed(2)), y: Number(boxCenterY.toFixed(2)) },
    lanternRenderWidthPx: points.renderWidthPx,
    lanternRenderHeightPx: points.renderHeightPx,
    swingDeg,
    lanternRotateDeg,
    swingRad,
    points,
    hand: {
      sizePx: handSizePx,
      centerStageX: Number(handCenterX.toFixed(2)),
      centerStageY: Number(handCenterY.toFixed(2)),
      localOffsetX: Number((handCenterX - boxCenterX).toFixed(2)),
      localOffsetY: Number((handCenterY - boxCenterY).toFixed(2)),
      rotateDeg: handRotateDeg,
      pinchStageX: Number(pinchStageX.toFixed(2)),
      pinchStageY: Number(pinchStageY.toFixed(2)),
      wristStageX: Number(wristStageX.toFixed(2)),
      wristStageY: Number(wristStageY.toFixed(2)),
      pinchToBailGapPx: Number(
        Math.hypot(pinchStageX - points.bailStage.x, pinchStageY - points.bailStage.y).toFixed(3)
      ),
    },
    sleeve: {
      originStageX: Number(wristStageX.toFixed(2)),
      originStageY: Number(wristStageY.toFixed(2)),
      localOffsetX: Number((wristStageX - boxCenterX).toFixed(2)),
      localOffsetY: Number((wristStageY - boxCenterY).toFixed(2)),
      widthPx: sleeveWidthPx,
      heightPx: sleeveHeightPx,
      rotateDeg: sleeveAngleDeg,
      sleeveToWristGapPx: 0,
    },
  };
}

export interface Ruptura1LanternResolvedState {
  /** Authoritative center position (%) shared identically by the painted lantern and its flame glow */
  lanternCenterPct: { x: number; y: number };
  /** Exact transformed flame origin (%) derived from `LANTERN_016_MATERIAL_ANCHORS.flameCenter` */
  flameOriginPct: { x: number; y: number };
  /** Effective rendered scale of the lantern vestige */
  effectiveScale: number;
  /** Effective rotation (deg) of the lantern vestige */
  rotateDeg: number;
  /** True while actively illuminating the mirror glass (dragged, gliding, approached, or in zone) */
  isActivelyIlluminating: boolean;
  /** Active phase for observability and pause/resume continuity */
  motionState: 'resting' | 'repositioned' | 'dragging' | 'assisted_glide' | 'approached';
}

/**
 * V43 Part VI (Item 28): Single authoritative position & flame resolver for Ruptura I's lantern.
 * Guarantees that the painted lantern sprite and `ruptura1-lantern-live-glow` ALWAYS derive from
 * the exact same live position across rest, manual drag, assisted glide, repositioning, pause,
 * and resume — never letting the light arrive at the mirror before the lantern itself.
 */
export function resolveRuptura1LanternState(params: {
  basePos: { x: number; y: number };
  depthScale: number;
  dragScale: number;
  restRotateDeg: number;
  approachTarget: { x: number; y: number };
  mirrorUncovered: boolean;
  isDragging: boolean;
  dragPos?: { x: number; y: number } | null;
  persistedPos?: { x: number; y: number } | null;
  persistedInMirrorZone: boolean;
  isApproachedToMirror: boolean;
  assistedGlide?: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    progress: number;
  } | null;
  isInMirrorObservationZone: (pos: { x: number; y: number }) => boolean;
}): Ruptura1LanternResolvedState {
  let center: { x: number; y: number };
  let motionState: Ruptura1LanternResolvedState['motionState'];
  let effectiveScale = params.depthScale;
  let rotateDeg = params.restRotateDeg;

  if (params.isDragging && params.dragPos) {
    center = { x: params.dragPos.x, y: params.dragPos.y };
    motionState = 'dragging';
    effectiveScale = params.depthScale * params.dragScale;
    rotateDeg = 0;
  } else if (params.assistedGlide) {
    const p = clamp01(params.assistedGlide.progress);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    center = {
      x: params.assistedGlide.from.x + (params.assistedGlide.to.x - params.assistedGlide.from.x) * eased,
      y: params.assistedGlide.from.y + (params.assistedGlide.to.y - params.assistedGlide.from.y) * eased,
    };
    motionState = 'assisted_glide';
    effectiveScale = params.depthScale * (1 + 0.05 * eased);
    rotateDeg = params.restRotateDeg * (1 - eased);
  } else if (params.isApproachedToMirror) {
    center =
      params.persistedPos && params.persistedInMirrorZone
        ? { x: params.persistedPos.x, y: params.persistedPos.y }
        : { x: params.approachTarget.x, y: params.approachTarget.y };
    motionState = 'approached';
    effectiveScale = params.depthScale * 1.05;
    rotateDeg = 0;
  } else if (params.persistedPos) {
    center = { x: params.persistedPos.x, y: params.persistedPos.y };
    motionState = 'repositioned';
    effectiveScale = params.depthScale;
    rotateDeg = params.restRotateDeg;
  } else {
    center = { x: params.basePos.x, y: params.basePos.y };
    motionState = 'resting';
    effectiveScale = params.depthScale;
    rotateDeg = params.restRotateDeg;
  }

  const transformed = computeLanternTransformedPoints({
    centerStageX: (center.x / 100) * 1600,
    centerStageY: (center.y / 100) * 900,
    renderHeightPx: LANTERN_016_MATERIAL_ANCHORS.rupturaRenderHeightPx,
    scale: effectiveScale,
    rotateDeg,
    pivotMode: 'center',
  });

  const isActivelyIlluminating =
    params.mirrorUncovered &&
    (motionState === 'dragging' ||
      motionState === 'assisted_glide' ||
      motionState === 'approached' ||
      params.isInMirrorObservationZone(center));

  return {
    lanternCenterPct: {
      x: Number(center.x.toFixed(2)),
      y: Number(center.y.toFixed(2)),
    },
    flameOriginPct: transformed.flamePct,
    effectiveScale: Number(effectiveScale.toFixed(3)),
    rotateDeg: Number(rotateDeg.toFixed(2)),
    isActivelyIlluminating,
    motionState,
  };
}



