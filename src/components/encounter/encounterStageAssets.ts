import { resolveBodePoseAsset } from '../../game/assets';
import { BodePose, CameraFraming } from '../../game/types';

/** Shared virtual world-space stage dimensions — every architectural & tabletop element lives here */
export const STAGE_W = 1600;
export const STAGE_H = 900;

/** Canonical oak tabletop rear edge calibrated from encontro_principal_canonico (y=606, 294px tall) */
export const TABLE_TOP_Y = 606;
export const TABLE_HEIGHT_PX = STAGE_H - TABLE_TOP_Y;

export const DOOR_STAGE_RECT = { left: 1215, top: 276, width: 255, height: 424 };
/** Recalibrated jointly with y=606 oak surface and dialogue-band clearance */
export const BODE_CUP_STAGE_POS = { x: 584, y: 654 };
export const CANDLE_STAGE_POS = { x: 1288, y: 688 };
/**
 * Unified 4:3 (1120x840) seated Bode placement on the 1600x900 stage:
 * - Sprite top = 900 - 248 - 558 = 94px (horns unclipped at y≈102 even under plano_aproximado at 1280x720)
 * - Torso table horizon (772/840) lands at y=606.8px (pixel-locked to mesa_frontal rear edge)
 * - Overhanging forearms/claws reach smoothly onto the oak surface from y=600..652px via *_frente.webp
 */
export const SEATED_BODE_STAGE_RECT = { left: 428, bottom: 248, width: 744, height: 558 };

/** Normalized copper kettle spout lip coordinate inside 1120x840 bode_sentado_servindo.webp */
export const SEATED_KETTLE_SPOUT_NORM = { x: 463 / 1120, y: 550 / 840 };
/** Normalized cast-iron kettle spout lip coordinate inside 1120x840 bode_sentado_servindo_ferro.webp */
export const SEATED_IRON_KETTLE_SPOUT_NORM = { x: 455 / 1120, y: 551 / 840 };
/** Subtle serving lean applied consistently to both body & foreground layers of servir_cafe */
export const SEATED_SERVING_LEAN_PX = { dx: 36, dy: 4 };
/** Maximum natural horizontal offset between kettle spout lip and target cup meniscus for a realistic gravity-driven pour */
export const MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX = 54;
/** Maximum subtle torso lean Bode can extend horizontally without sliding artificially across the table */
export const MAX_BODE_SERVING_REACH_PX = { min: -28, max: 44 };

export type SeatedKettleVariant = 'copper' | 'iron';
export type PourSequencePhase = 'idle' | 'approaching' | 'pouring' | 'retreating';

export const POUR_SEQUENCE_TIMINGS_MS = {
  standard: {
    approaching: 640,
    pouring: 1080,
    retreating: 640,
  },
  silent009: {
    approaching: 680,
    pouring: 1580,
    retreating: 680,
  },
} as const;

export interface StagePoint {
  x: number;
  y: number;
}

export interface StageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Single authoritative geometric reference for Xícara 009 (empty adult chair, untouched second cup,
 * cup opening/meniscus, steam origin, and resting cast-iron kettle on the oak table).
 * Shared directly by Portal1StageProps, MorningEncounterView, and unit tests.
 */
export const CUP_009_STAGE_GEOMETRY = {
  adultChairRect: { left: 1126, top: 318, width: 186, height: 284 } as StageRect,
  adultChairCenterX: 1219,
  secondCupRect: { left: 1094, top: 582, width: 134, height: 110 } as StageRect,
  secondCupCenter: { x: 1161, y: 637 } as StagePoint,
  secondCupMeniscus: { x: 1161, y: 612 } as StagePoint,
  secondCupSteamOrigin: { x: 1161, y: 596 } as StagePoint,
  ironKettleRestRect: { left: 584, top: 618, width: 108, height: 98 } as StageRect,
} as const;

export function getCup009EffectivePositions(cupAlignDx = 0): {
  cupRect: StageRect;
  cupCenter: StagePoint;
  meniscus: StagePoint;
  steamOrigin: StagePoint;
} {
  return {
    cupRect: {
      left: CUP_009_STAGE_GEOMETRY.secondCupRect.left + cupAlignDx,
      top: CUP_009_STAGE_GEOMETRY.secondCupRect.top,
      width: CUP_009_STAGE_GEOMETRY.secondCupRect.width,
      height: CUP_009_STAGE_GEOMETRY.secondCupRect.height,
    },
    cupCenter: {
      x: CUP_009_STAGE_GEOMETRY.secondCupCenter.x + cupAlignDx,
      y: CUP_009_STAGE_GEOMETRY.secondCupCenter.y,
    },
    meniscus: {
      x: CUP_009_STAGE_GEOMETRY.secondCupMeniscus.x + cupAlignDx,
      y: CUP_009_STAGE_GEOMETRY.secondCupMeniscus.y,
    },
    steamOrigin: {
      x: CUP_009_STAGE_GEOMETRY.secondCupSteamOrigin.x + cupAlignDx,
      y: CUP_009_STAGE_GEOMETRY.secondCupSteamOrigin.y,
    },
  };
}

export interface DynamicPourArcGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  pathD: string;
  highlightPathD: string;
}

export interface PourServingGeometry {
  /** Extra horizontal shift applied identically to Bode body sprite, foreground hand layer, and spout origin */
  bodeShiftX: number;
  /** Extra vertical shift applied identically to Bode body sprite, foreground hand layer, and spout origin */
  bodeShiftY: number;
  /** Temporary visual alignment shift applied to a far-away cup during pouring so liquid always obeys gravity */
  cupAlignDx: number;
  /** Effective stage-space spout tip after applying SEATED_SERVING_LEAN_PX + bodeShift */
  spout: StagePoint;
  /** Effective stage-space cup opening meniscus after applying cupAlignDx */
  targetMeniscus: StagePoint;
  /** Gravity-curved SVG pour ribbon from spout tip directly into effective targetMeniscus */
  arc: DynamicPourArcGeometry;
}

export interface ResolvedPourPhaseState {
  phase: PourSequencePhase;
  /** True throughout approaching -> pouring -> retreating */
  isActive: boolean;
  /** True strictly during 'pouring' after Bode and cup finish approaching */
  showLiquidStream: boolean;
  /** Effective Bode serving torso shift for the current phase */
  bodeShiftX: number;
  bodeShiftY: number;
  /** Effective temporary cup alignment shift for the current phase */
  cupAlignDx: number;
  /** Effective cup opening meniscus matching visual cup position */
  effectiveMeniscus: StagePoint;
  /** Effective steam origin matching visual cup position */
  effectiveSteamOrigin: StagePoint;
}

/**
 * Resolves synchronized Bode shift, cup alignment, liquid-stream visibility, and steam origin
 * across the 3-phase pour lifecycle (`approaching` -> `pouring` -> `retreating`).
 */
export function resolvePourPhaseState(
  phase: PourSequencePhase,
  rawMeniscus: StagePoint,
  rawSteamOrigin: StagePoint,
  geometry: PourServingGeometry | null
): ResolvedPourPhaseState {
  if (phase === 'idle' || !geometry) {
    return {
      phase: 'idle',
      isActive: false,
      showLiquidStream: false,
      bodeShiftX: 0,
      bodeShiftY: 0,
      cupAlignDx: 0,
      effectiveMeniscus: rawMeniscus,
      effectiveSteamOrigin: rawSteamOrigin,
    };
  }
  if (phase === 'approaching') {
    return {
      phase,
      isActive: true,
      showLiquidStream: false,
      bodeShiftX: geometry.bodeShiftX,
      bodeShiftY: geometry.bodeShiftY,
      cupAlignDx: geometry.cupAlignDx,
      effectiveMeniscus: geometry.targetMeniscus,
      effectiveSteamOrigin: {
        x: rawSteamOrigin.x + geometry.cupAlignDx,
        y: rawSteamOrigin.y,
      },
    };
  }
  if (phase === 'pouring') {
    return {
      phase,
      isActive: true,
      showLiquidStream: true,
      bodeShiftX: geometry.bodeShiftX,
      bodeShiftY: geometry.bodeShiftY,
      cupAlignDx: geometry.cupAlignDx,
      effectiveMeniscus: geometry.targetMeniscus,
      effectiveSteamOrigin: {
        x: rawSteamOrigin.x + geometry.cupAlignDx,
        y: rawSteamOrigin.y,
      },
    };
  }
  // 'retreating': stream stops cleanly while Bode & cup glide back to resting positions
  return {
    phase: 'retreating',
    isActive: true,
    showLiquidStream: false,
    bodeShiftX: 0,
    bodeShiftY: 0,
    cupAlignDx: 0,
    effectiveMeniscus: rawMeniscus,
    effectiveSteamOrigin: rawSteamOrigin,
  };
}

/**
 * Computes the exact stage-space (1600x900) kettle spout tip when O Bode
 * is rendered in `bode_sentado_servindo.webp` (copper) or `bode_sentado_servindo_ferro.webp` (iron)
 * at SEATED_BODE_STAGE_RECT.
 */
export function getSeatedKettleSpoutStagePos(
  extraShift: { dx?: number; dy?: number } = {},
  kettleVariant: SeatedKettleVariant = 'copper'
): StagePoint {
  const spriteTop = STAGE_H - SEATED_BODE_STAGE_RECT.bottom - SEATED_BODE_STAGE_RECT.height;
  const norm = kettleVariant === 'iron' ? SEATED_IRON_KETTLE_SPOUT_NORM : SEATED_KETTLE_SPOUT_NORM;
  return {
    x:
      SEATED_BODE_STAGE_RECT.left +
      SEATED_BODE_STAGE_RECT.width * norm.x +
      SEATED_SERVING_LEAN_PX.dx +
      (extraShift.dx ?? 0),
    y:
      spriteTop +
      SEATED_BODE_STAGE_RECT.height * norm.y +
      SEATED_SERVING_LEAN_PX.dy +
      (extraShift.dy ?? 0),
  };
}

/**
 * Computes a coordinated, gravity-faithful pour geometry:
 * 1. Leans Bode subtly within seated reach bounds so the spout approaches directly above the target cup opening.
 * 2. If the player dragged the cup unusually far across the oak table, smoothly brings the cup closer during the pour
 *    so the liquid falls steeply under gravity instead of forming an impossible diagonal jet.
 * 3. Guarantees identical geometric shift (`bodeShiftX`, `bodeShiftY`) across Bode body, foreground hands, and spout.
 */
export function computePourServingGeometry(
  rawTargetMeniscus: StagePoint,
  options: {
    kettleVariant?: SeatedKettleVariant;
    baseShiftX?: number;
    baseShiftY?: number;
    allowCupAlign?: boolean;
  } = {}
): PourServingGeometry {
  const kettleVariant = options.kettleVariant ?? 'copper';
  const baseShiftX = options.baseShiftX ?? 0;
  const baseShiftY = options.baseShiftY ?? 0;
  const allowCupAlign = options.allowCupAlign ?? true;

  const baseSpout = getSeatedKettleSpoutStagePos(
    { dx: baseShiftX, dy: baseShiftY },
    kettleVariant
  );
  // Ideal slight forward offset: spout sits ~28px to the left of the cup center (kettle points right)
  const idealSpoutOffset = 28;
  const desiredExtraBodeShiftX = rawTargetMeniscus.x - (baseSpout.x + idealSpoutOffset);
  const clampedExtraBodeShiftX = Math.max(
    MAX_BODE_SERVING_REACH_PX.min,
    Math.min(MAX_BODE_SERVING_REACH_PX.max, Math.round(desiredExtraBodeShiftX))
  );

  const bodeShiftX = baseShiftX + clampedExtraBodeShiftX;
  const bodeShiftY = baseShiftY;
  const spout = getSeatedKettleSpoutStagePos({ dx: bodeShiftX, dy: bodeShiftY }, kettleVariant);

  let cupAlignDx = 0;
  const remainingDx = rawTargetMeniscus.x - spout.x;
  if (allowCupAlign && Math.abs(remainingDx) > MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX) {
    const desiredEndX =
      spout.x + Math.sign(remainingDx) * MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX;
    cupAlignDx = Math.round(desiredEndX - rawTargetMeniscus.x);
  }

  const targetMeniscus: StagePoint = {
    x: rawTargetMeniscus.x + cupAlignDx,
    y: rawTargetMeniscus.y,
  };
  const arc = computeDynamicPourArc(spout, targetMeniscus);

  return {
    bodeShiftX,
    bodeShiftY,
    cupAlignDx,
    spout,
    targetMeniscus,
    arc,
  };
}

/**
 * Computes a gravity-curved SVG pour ribbon strictly from the kettle spout lip
 * straight into a target cup's interior liquid meniscus.
 */
export function computeDynamicPourArc(
  spout: StagePoint,
  targetMeniscus: StagePoint
): DynamicPourArcGeometry {
  const padX = 18;
  const padTop = 8;
  const padBottom = 14;
  const minX = Math.min(spout.x, targetMeniscus.x);
  const maxX = Math.max(spout.x, targetMeniscus.x);
  const left = Math.round(minX - padX);
  const top = Math.round(Math.min(spout.y, targetMeniscus.y) - padTop);
  const width = Math.max(36, Math.round(maxX - minX + padX * 2));
  const height = Math.max(48, Math.round(Math.abs(targetMeniscus.y - spout.y) + padTop + padBottom));

  const startX = Number((spout.x - left).toFixed(1));
  const startY = Number((spout.y - top).toFixed(1));
  const endX = Number((targetMeniscus.x - left).toFixed(1));
  const endY = Number((targetMeniscus.y - top).toFixed(1));
  const dx = endX - startX;
  const dy = endY - startY;
  // Steep parabolic gravity curve: brief horizontal exit momentum followed by near-vertical gravitational drop
  const ctrlX = Number((startX + dx * 0.84).toFixed(1));
  const ctrlY = Number((startY + dy * 0.14).toFixed(1));

  return {
    left,
    top,
    width,
    height,
    startX,
    startY,
    ctrlX,
    ctrlY,
    endX,
    endY,
    pathD: `M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`,
    highlightPathD: `M ${(startX - 0.6).toFixed(1)} ${startY} Q ${(ctrlX - 0.6).toFixed(1)} ${ctrlY} ${(endX - 0.6).toFixed(1)} ${endY}`,
  };
}

export type NarrativeFocusTarget = 'default' | 'cup' | 'door' | 'shelf';

/**
 * Unified dark gothic Nigredo Bode pose library shared across 001–017.
 * All 7 seated poses share identical 1120x840 head-center & horn-top alignment so
 * transitions preserve constant scale with zero camera jumps.
 */
export const SHARED_BODE_POSE_MAP: Record<
  BodePose,
  { src: string; transformStyle: string; altPose: string }
> = {
  repouso: {
    src: resolveBodePoseAsset('repouso', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'sentado em repouso calmo diante da mesa',
  },
  escuta: {
    src: resolveBodePoseAsset('escuta', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'escutando com atenção serena do outro lado da mesa',
  },
  olhar_xicara: {
    src: resolveBodePoseAsset('olhar_xicara', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'baixando o olhar com calma para a mesa de carvalho',
  },
  olhar_janela: {
    src: resolveBodePoseAsset('olhar_janela', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'olhando calmamente pela janela alta sob a chuva da manhã',
  },
  sorriso_discreto: {
    src: resolveBodePoseAsset('sorriso_discreto', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinacao_cabeca: {
    src: resolveBodePoseAsset('inclinacao_cabeca', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'inclinando levemente a cabeça sobre a mesa',
  },
  servir_cafe: {
    src: resolveBodePoseAsset('servir_cafe', undefined, 'seated'),
    transformStyle: `translate3d(${SEATED_SERVING_LEAN_PX.dx}px, ${SEATED_SERVING_LEAN_PX.dy}px, 0) scale(1)`,
    altPose: 'servindo café escuro com o bule',
  },
  empurrar_xicara: {
    src: resolveBodePoseAsset('empurrar_xicara', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'empurrando suavemente a xícara em sua direção sobre o carvalho',
  },
  beber: {
    src: resolveBodePoseAsset('beber', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'segurando a própria xícara de café com calma',
  },
  direcionar_porta: {
    src: resolveBodePoseAsset('direcionar_porta', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'voltando o olhar em direção à porta entreaberta ao fundo',
  },
  manipular_objeto: {
    src: resolveBodePoseAsset('manipular_objeto', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'segurando o pano com calma junto à mesa',
  },
  respiracao_pesada: {
    src: resolveBodePoseAsset('respiracao_pesada', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'de olhos fechados por um instante, soltando uma respiração mais funda e lenta',
  },
  maos_juntas: {
    src: resolveBodePoseAsset('maos_juntas', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'com as mãos escuras entrelaçadas com calma sobre a borda da mesa',
  },
};

/**
 * Narrative camera direction transform:
 * - plano_amplo: wide architectural establishing view (full room, rain window, lamp, door, Bode in space)
 * - plano_encontro: predominant seated oak table framing (Bode + table balanced, zero horn clipping)
 * - plano_aproximado: subtle intimate lean for conversation or manifestations
 * - plano_detalhe: motivated close-up on tabletop props, shelf, or cellar door
 */
export function getSharedCameraTransform(
  framing: CameraFraming,
  intimateZoomOffset = 0,
  focusTarget: NarrativeFocusTarget = 'default'
): string {
  const z = intimateZoomOffset;
  switch (framing) {
    case 'plano_amplo':
      return `scale(${(1 + z * 0.45).toFixed(3)}) translate3d(0px, 0px, 0)`;
    case 'plano_encontro':
      return `scale(${(1.03 + z).toFixed(3)}) translate3d(0px, 6px, 0)`;
    case 'plano_aproximado':
      if (focusTarget === 'door') {
        return `scale(${(1.12 + z).toFixed(3)}) translate3d(-64px, 10px, 0)`;
      }
      if (focusTarget === 'shelf') {
        return `scale(${(1.11 + z).toFixed(3)}) translate3d(-18px, 22px, 0)`;
      }
      return `scale(${(1.12 + z).toFixed(3)}) translate3d(0px, 22px, 0)`;
    case 'plano_detalhe':
      if (focusTarget === 'door') {
        return `scale(${(1.17 + z).toFixed(3)}) translate3d(-108px, 8px, 0)`;
      }
      if (focusTarget === 'shelf') {
        return `scale(${(1.17 + z).toFixed(3)}) translate3d(-34px, 34px, 0)`;
      }
      return `scale(${(1.19 + z).toFixed(3)}) translate3d(-84px, -62px, 0)`;
    case 'vista_superior':
    default:
      return `scale(${(1.03 + z).toFixed(3)}) translate3d(0px, 6px, 0)`;
  }
}

export function mapCupToStageCoords(logicalX: number, logicalY: number): { x: number; y: number } {
  const normX = Math.max(0.18, Math.min(0.84, logicalX / 1000));
  const normY = Math.max(0.24, Math.min(0.88, logicalY / 750));
  return {
    x: Math.round(775 + (normX - 0.18) * 510),
    y: Math.round(644 + (normY - 0.24) * 114),
  };
}
