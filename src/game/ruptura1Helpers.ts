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
      moment1Ms: 920,
      moment2Ms: 1980,
      confirmMs: 2940,
      transitionMs: 920,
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
  momentStages: readonly [string, string, string];
  /** Guarantees no human apparition is ever depicted for cadeira_vazia (Item 24) and no porcelain repair for xicara_rachada (Item 25) */
  preservesAuthorialConstraint: boolean;
}

const MIRROR_MEMORY_SPECS: Record<string, Omit<Ruptura1MirrorMemorySpec, 'objectId'>> = {
  faca_limpa: {
    compositionId: 'cord_cut_and_recovered_space',
    usesPaintedPlate: true,
    momentStages: ['cord_taut_to_chair', 'blade_meets_fiber', 'freed_cup_in_open_space'],
    preservesAuthorialConstraint: true,
  },
  frasco_medo: {
    compositionId: 'jar_chalkboard_and_settled_porcelain',
    usesPaintedPlate: true,
    momentStages: ['unlabeled_jar_and_mist', 'medo_emerges_on_slate_and_label', 'porcelain_settled_in_warmth'],
    preservesAuthorialConstraint: true,
  },
  pano_escuro: {
    compositionId: 'glare_filtered_into_reflection_and_stain',
    usesPaintedPlate: true,
    momentStages: ['blinding_glare_surface', 'cloth_filters_beam_reveals_face', 'reflection_clear_stain_kept'],
    preservesAuthorialConstraint: true,
  },
  cadeira_vazia: {
    compositionId: 'empty_chair_served_cup_and_steam',
    usesPaintedPlate: true,
    momentStages: ['empty_chair_in_shadow', 'second_cup_served_beside', 'rising_steam_settled_place'],
    preservesAuthorialConstraint: true,
  },
  xicara_rachada: {
    compositionId: 'marked_porcelain_intact_continuity',
    usesPaintedPlate: true,
    momentStages: ['close_on_rim_mark', 'reframe_whole_vessel', 'intact_serving_warm_coffee'],
    preservesAuthorialConstraint: true,
  },
  lamparina: {
    compositionId: 'lantern_reveals_cellar_stone_and_shelf',
    usesPaintedPlate: true,
    momentStages: ['dark_subterranean_stone', 'lantern_reveals_stone_and_wood', 'known_vestiges_grounded_on_shelf'],
    preservesAuthorialConstraint: true,
  },
  silencio: {
    compositionId: 'contemplative_silence_fragments_sequence',
    usesPaintedPlate: true,
    momentStages: ['darkness_and_warm_spark', 'lived_fragments_dissolve', 'shared_contemplative_stillness'],
    preservesAuthorialConstraint: true,
  },
  guardanapo_rasgado: {
    compositionId: 'torn_napkin_matter_and_boundary',
    usesPaintedPlate: true,
    momentStages: ['folded_paper_and_sugar', 'soaked_fibers_tear_with_nao', 'torn_matter_beside_bell'],
    preservesAuthorialConstraint: true,
  },
  sal: {
    compositionId: 'salt_boundary_and_flame_stabilization',
    usesPaintedPlate: true,
    momentStages: ['rippled_coffee_tilted_flame', 'matte_mineral_salt_ridge', 'still_surface_upright_flame'],
    preservesAuthorialConstraint: true,
  },
  gota_cafe: {
    compositionId: 'paired_cups_coffee_surface_recognition',
    usesPaintedPlate: true,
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

