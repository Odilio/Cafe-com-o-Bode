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
  adultChairRect: { left: 1126, top: 382, width: 186, height: 284 } as StageRect,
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

export type NarrativeFocusTarget = 'default' | 'cup' | 'door' | 'shelf' | 'chair';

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

export interface ContextualDetailOption {
  id: string;
  label: string;
  /** Discreet material/perceptual observation cue (never numeric angles, percentages, or spoilers) */
  observationCue?: string;
}

export interface ResolvedContextualCamera {
  transform: string;
  scale: number;
  translateX: number;
  translateY: number;
  activeTargetId: string;
  activeTargetLabel: string;
  activeObservationCue?: string;
  availableTargets: ContextualDetailOption[];
}

const DETAIL_OPTIONS_BY_EPISODE: Partial<Record<string, ContextualDetailOption[]>> = {
  '002': [
    {
      id: 'spoon',
      label: 'Colher e reflexo',
      observationCue: 'A prata curva devolve o reflexo enquanto a sombra comum acompanha a inclinação.',
    },
    {
      id: 'candle',
      label: 'Vela e chama',
      observationCue: 'A chama baixa aquece a borda sem apagar a sombra sobre o carvalho.',
    },
    {
      id: 'lamp',
      label: 'Luminária e pano',
      observationCue: 'O clarão branco lava os contornos até que o tecido filtre a queda de luz.',
    },
  ],
  '003': [
    {
      id: 'board',
      label: 'Lousa',
      observationCue: 'O pó de giz aguarda o nome claro na ardósia escura.',
    },
    {
      id: 'jar',
      label: 'Frasco escuro',
      observationCue: 'O vidro âmbar retém a névoa fria sob a rolha de cortiça.',
    },
    {
      id: 'crack',
      label: 'Fissura na xícara',
      observationCue: 'A porcelana responde ao ar frio com um fio de fissura perceptível.',
    },
  ],
  '004': [
    {
      id: 'both',
      label: 'Ambas as xícaras',
      observationCue: 'Aproximar as superfícies escuras permite perceber o que já se correspondia.',
    },
    {
      id: 'cup1',
      label: 'Primeira xícara',
      observationCue: 'A superfície escura diante de você sustenta o próprio traço em silêncio.',
    },
    {
      id: 'cup2',
      label: 'Segunda xícara',
      observationCue: 'Na xícara diante da cadeira vazia, o reflexo muda conforme se deixa olhar.',
    },
  ],
  '006': [
    {
      id: 'porcelain',
      label: 'Porcelana bicolor',
      observationCue: 'Branca por fora e escura por dentro, a borda guarda o contraste sem se partir.',
    },
    {
      id: 'mirror',
      label: 'Espelho de latão',
      observationCue: 'O vidro manchado reflete a postura enquanto a inclinação revela a tensão.',
    },
  ],
  '011': [
    {
      id: 'door',
      label: 'Porta baixa',
      observationCue: 'Na fresta escura, a presença mede cada passo antes de confiar.',
    },
    {
      id: 'bowl',
      label: 'Tigela e pano',
      observationCue: 'Água limpa e pano pousados perto da soleira oferecem espaço sem pressa.',
    },
  ],
  '012': [
    {
      id: 'salt',
      label: 'Linha de sal e chama',
      observationCue: 'Os cristais foscos marcam a fronteira entre a oscilação do café e a calma da chama.',
    },
  ],
  '014': [
    {
      id: 'mark',
      label: 'Borda e lasca',
      observationCue: 'A marca permanece visível na porcelana enquanto a xícara continua servindo.',
    },
  ],
  '015': [
    {
      id: 'cord',
      label: 'Corda e ancoragem',
      observationCue: 'A fibra áspera retesa entre a alça da xícara e a perna da cadeira vazia.',
    },
    {
      id: 'blade',
      label: 'Faca limpa',
      observationCue: 'A lâmina limpa repousa sobre o carvalho, pronta para tocar a corda tensa.',
    },
  ],
};

export function getContextualDetailOptionsForEpisode(episodeId: string): ContextualDetailOption[] {
  return DETAIL_OPTIONS_BY_EPISODE[episodeId] ?? [];
}

export interface StageBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function computeRotatedBoxStageBounds(
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  angleDeg: number,
  padding = 0
): StageBounds {
  const rad = (angleDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const halfW = (width * absCos + height * absSin) / 2 + padding;
  const halfH = (width * absSin + height * absCos) / 2 + padding;
  return {
    minX: centerX - halfW,
    maxX: centerX + halfW,
    minY: centerY - halfH,
    maxY: centerY + halfH,
  };
}

/**
 * Computes dynamic detail framing for Cup 002's spoon from its live stage position and orientation.
 * Keeps the entire rotated 142x88 utensil comfortably inside the visible frame even near edges.
 */
export function computeCup002SpoonDetailFraming(
  spoonStagePos: { x: number; y: number } = { x: 918, y: 576 },
  spoonAngleDeg = 0
): { focalX: number; focalY: number; detailScale: number; bounds: StageBounds } {
  const bounds = computeRotatedBoxStageBounds(
    spoonStagePos.x,
    spoonStagePos.y,
    142,
    88,
    spoonAngleDeg,
    36
  );
  const rad = (spoonAngleDeg * Math.PI) / 180;
  const verticality = Math.abs(Math.sin(rad));
  const edgeProximityX = Math.max(0, Math.abs(spoonStagePos.x - STAGE_W / 2) - 240) / 360;
  const edgeProximityY = Math.max(0, Math.abs(spoonStagePos.y - STAGE_H / 2) - 180) / 220;
  const edgeFactor = Math.min(1, Math.max(edgeProximityX, edgeProximityY));
  const detailScale = Number(
    Math.max(1.18, Math.min(1.3, 1.3 - verticality * 0.05 - edgeFactor * 0.08)).toFixed(3)
  );
  return {
    focalX: Math.round(spoonStagePos.x),
    focalY: Math.round(spoonStagePos.y),
    detailScale,
    bounds,
  };
}

/**
 * Computes the visible stage-coordinate rectangle for a given viewport and camera transform.
 */
export function computeVisibleStageRect(params: {
  scale: number;
  translateX: number;
  translateY: number;
  viewportW: number;
  viewportH: number;
  paddingPx?: number;
}): StageBounds {
  const { scale, translateX, translateY, viewportW, viewportH, paddingPx = 0 } = params;
  const stageScale = Math.max(viewportW / STAGE_W, viewportH / STAGE_H);
  const totalScale = Math.max(0.1, stageScale * scale);
  const halfVisW = Math.max(10, viewportW / 2 - paddingPx) / totalScale;
  const halfVisH = Math.max(10, viewportH / 2 - paddingPx) / totalScale;
  return {
    minX: STAGE_W / 2 - translateX - halfVisW,
    maxX: STAGE_W / 2 - translateX + halfVisW,
    minY: STAGE_H / 2 - translateY - halfVisH,
    maxY: STAGE_H / 2 - translateY + halfVisH,
  };
}

/**
 * Contextual viewport safe-area framing adjustment (Part IV — Item 17).
 * Never shrinks or alters standard 16:9 compositions when required interactive bounds are already visible.
 * On narrower desktop ratios (e.g. 1280x960, 1440x900) where edge objects would be cropped, pans cleanly
 * within the overscanned stage margin first and only gently reduces camera zoom if required to fit the full bounds.
 */
export function computeViewportSafeCameraAdjustment(params: {
  scale: number;
  translateX: number;
  translateY: number;
  viewportW: number;
  viewportH: number;
  requiredBounds: StageBounds | null | undefined;
  paddingPx?: number;
  minScale?: number;
}): {
  scale: number;
  translateX: number;
  translateY: number;
  transform: string;
  adjusted: boolean;
} {
  const {
    scale,
    translateX,
    translateY,
    viewportW,
    viewportH,
    requiredBounds,
    paddingPx = 22,
    minScale = 1,
  } = params;

  if (!requiredBounds || viewportW <= 0 || viewportH <= 0) {
    return {
      scale,
      translateX,
      translateY,
      transform: `scale(${scale.toFixed(3)}) translate3d(${Math.round(translateX)}px, ${Math.round(translateY)}px, 0)`,
      adjusted: false,
    };
  }

  const initialVis = computeVisibleStageRect({
    scale,
    translateX,
    translateY,
    viewportW,
    viewportH,
    paddingPx,
  });

  const fitsInitially =
    requiredBounds.minX >= initialVis.minX &&
    requiredBounds.maxX <= initialVis.maxX &&
    requiredBounds.minY >= initialVis.minY &&
    requiredBounds.maxY <= initialVis.maxY;

  if (fitsInitially) {
    return {
      scale,
      translateX,
      translateY,
      transform: `scale(${scale.toFixed(3)}) translate3d(${Math.round(translateX)}px, ${Math.round(translateY)}px, 0)`,
      adjusted: false,
    };
  }

  const stageScale = Math.max(viewportW / STAGE_W, viewportH / STAGE_H);
  const reqWidth = Math.max(1, requiredBounds.maxX - requiredBounds.minX);
  const reqHeight = Math.max(1, requiredBounds.maxY - requiredBounds.minY);
  const usableW = Math.max(40, viewportW - paddingPx * 2);
  const usableH = Math.max(40, viewportH - paddingPx * 2);

  let nextScale = scale;
  const maxScaleForW = usableW / (stageScale * reqWidth);
  const maxScaleForH = usableH / (stageScale * reqHeight);
  const fitScale = Math.min(maxScaleForW, maxScaleForH);
  if (fitScale < nextScale) {
    nextScale = Number(Math.max(minScale, Math.min(nextScale, fitScale)).toFixed(3));
  }

  const totalScale = Math.max(0.1, stageScale * nextScale);
  const halfVisW = usableW / (2 * totalScale);
  const halfVisH = usableH / (2 * totalScale);

  // Max pan that still covers the entire viewport without exposing any empty backdrop edge
  const maxEdgeTx = Math.max(0, STAGE_W / 2 - viewportW / (2 * totalScale));
  const maxEdgeTy = Math.max(0, STAGE_H / 2 - viewportH / (2 * totalScale));

  let nextTx = translateX;
  const curMinX = STAGE_W / 2 - nextTx - halfVisW;
  const curMaxX = STAGE_W / 2 - nextTx + halfVisW;
  if (requiredBounds.minX < curMinX && requiredBounds.maxX <= curMaxX) {
    nextTx += curMinX - requiredBounds.minX;
  } else if (requiredBounds.maxX > curMaxX && requiredBounds.minX >= curMinX) {
    nextTx -= requiredBounds.maxX - curMaxX;
  } else if (requiredBounds.minX < curMinX && requiredBounds.maxX > curMaxX) {
    nextTx = STAGE_W / 2 - (requiredBounds.minX + requiredBounds.maxX) / 2;
  }

  let nextTy = translateY;
  const curMinY = STAGE_H / 2 - nextTy - halfVisH;
  const curMaxY = STAGE_H / 2 - nextTy + halfVisH;
  if (requiredBounds.minY < curMinY && requiredBounds.maxY <= curMaxY) {
    nextTy += curMinY - requiredBounds.minY;
  } else if (requiredBounds.maxY > curMaxY && requiredBounds.minY >= curMinY) {
    nextTy -= requiredBounds.maxY - curMaxY;
  } else if (requiredBounds.minY < curMinY && requiredBounds.maxY > curMaxY) {
    nextTy = STAGE_H / 2 - (requiredBounds.minY + requiredBounds.maxY) / 2;
  }

  nextTx = Math.round(Math.max(-maxEdgeTx, Math.min(maxEdgeTx, nextTx)));
  nextTy = Math.round(Math.max(-maxEdgeTy, Math.min(maxEdgeTy, nextTy)));

  return {
    scale: nextScale,
    translateX: nextTx,
    translateY: nextTy,
    transform: `scale(${nextScale.toFixed(3)}) translate3d(${nextTx}px, ${nextTy}px, 0)`,
    adjusted:
      nextScale !== scale ||
      Math.round(nextTx) !== Math.round(translateX) ||
      Math.round(nextTy) !== Math.round(translateY),
  };
}

/**
 * Converts a client pointer position to exact 1600x900 stage coordinates using the live rendered
 * bounding rect of the camera-transformed stage element — remaining exact even mid-1050ms CSS transitions.
 */
export function clientPointToStageCoordsFromRect(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  stageW = STAGE_W,
  stageH = STAGE_H
): { x: number; y: number; scaleX: number; scaleY: number } {
  const scaleX = rect.width > 0 ? rect.width / stageW : 1;
  const scaleY = rect.height > 0 ? rect.height / stageH : 1;
  return {
    x: (clientX - rect.left) / scaleX,
    y: (clientY - rect.top) / scaleY,
    scaleX,
    scaleY,
  };
}

/**
 * Extracts the exact live uniform pixel scale from the camera-transformed stage element's bounding rect.
 */
export function computeLiveStageScaleFromRect(
  rect: { width: number; height: number } | null | undefined,
  fallbackScale: number,
  stageW = STAGE_W,
  stageH = STAGE_H
): number {
  if (!rect || rect.width <= 10 || rect.height <= 10) {
    return Math.max(0.25, fallbackScale);
  }
  const sx = rect.width / stageW;
  const sy = rect.height / stageH;
  return Math.max(0.25, (sx + sy) / 2);
}

/**
 * Computes a stage-space camera transform targeting a specific focal point (x, y) within the 1600x900 stage.
 * Translation is applied after `scale(s)` with center origin `(800, 450)`, clamped so edges never expose empty background.
 */
export function buildStageFocalCameraTransform(
  focalX: number,
  focalY: number,
  scale: number
): { transform: string; scale: number; translateX: number; translateY: number } {
  const maxTx = ((scale - 1) * STAGE_W) / (2 * scale);
  const maxTy = ((scale - 1) * STAGE_H) / (2 * scale);
  const rawTx = (STAGE_W / 2 - focalX) * 0.72;
  const rawTy = (STAGE_H / 2 - focalY) * 0.72;
  const translateX = Math.round(Math.max(-maxTx, Math.min(maxTx, rawTx)));
  const translateY = Math.round(Math.max(-maxTy, Math.min(maxTy, rawTy)));
  return {
    transform: `scale(${scale.toFixed(3)}) translate3d(${translateX}px, ${translateY}px, 0)`,
    scale,
    translateX,
    translateY,
  };
}

const buildFocalDetailTransform = buildStageFocalCameraTransform;

/**
 * Resolves the exact contextual camera transform and scale for any morning framing.
 * For `plano_detalhe`, targets the selected object/region dynamically (live Cup 002 spoon position & angle,
 * live Cup 006 porcelain position, board/jar/crack in 003, cup1/cup2/both in 004, etc.) and applies
 * viewport safe-area adjustment only when a narrow desktop ratio would crop active interactive bounds.
 */
export function resolveContextualDetailCamera(params: {
  episodeId: string;
  framing: CameraFraming;
  intimateZoomOffset?: number;
  focusTarget?: NarrativeFocusTarget;
  selectedDetailTarget?: string | null;
  playerCupStagePos?: { x: number; y: number };
  secondCupStagePos?: { x: number; y: number };
  spoon002StagePos?: { x: number; y: number };
  spoon002AngleDeg?: number;
  cup006StagePos?: { x: number; y: number };
  viewportSize?: { w: number; h: number };
  safeAreaBounds?: StageBounds | null;
}): ResolvedContextualCamera {
  const {
    episodeId,
    framing,
    intimateZoomOffset = 0,
    focusTarget = 'default',
    selectedDetailTarget = null,
    playerCupStagePos = { x: 960, y: 650 },
    secondCupStagePos = { x: 1105, y: 650 },
    spoon002StagePos = { x: 918, y: 576 },
    spoon002AngleDeg = 0,
    cup006StagePos = { x: 1065, y: 611 },
    viewportSize,
    safeAreaBounds = null,
  } = params;

  const availableTargets = getContextualDetailOptionsForEpisode(episodeId);
  const resolvedTarget =
    availableTargets.find((t) => t.id === selectedDetailTarget) ??
    availableTargets[0] ?? { id: 'default', label: 'Detalhes da mesa' };

  if (framing !== 'plano_detalhe') {
    const transform = getSharedCameraTransform(framing, intimateZoomOffset, focusTarget);
    const scaleMatch = /scale\(([0-9.]+)\)/.exec(transform);
    const baseScale = scaleMatch ? Number(scaleMatch[1]) : 1;
    const txMatch = /translate3d\((-?[0-9.]+)px,\s*(-?[0-9.]+)px/.exec(transform);
    const baseTx = txMatch ? Number(txMatch[1]) : 0;
    const baseTy = txMatch ? Number(txMatch[2]) : 0;
    const safe =
      viewportSize && safeAreaBounds
        ? computeViewportSafeCameraAdjustment({
            scale: baseScale,
            translateX: baseTx,
            translateY: baseTy,
            viewportW: viewportSize.w,
            viewportH: viewportSize.h,
            requiredBounds: safeAreaBounds,
            paddingPx: 20,
            minScale: 1,
          })
        : null;
    return {
      transform: safe ? safe.transform : transform,
      scale: safe ? safe.scale : baseScale,
      translateX: safe ? safe.translateX : baseTx,
      translateY: safe ? safe.translateY : baseTy,
      activeTargetId: resolvedTarget.id,
      activeTargetLabel: resolvedTarget.label,
      activeObservationCue: resolvedTarget.observationCue,
      availableTargets,
    };
  }

  let focalX = 940;
  let focalY = 580;
  let detailScale = 1.24 + intimateZoomOffset;
  let detailRequiredBounds: StageBounds | null = safeAreaBounds;

  if (episodeId === '002') {
    if (resolvedTarget.id === 'lamp') {
      focalX = 800;
      focalY = 235;
      detailScale = 1.26;
    } else if (resolvedTarget.id === 'candle') {
      focalX = CANDLE_STAGE_POS.x + 12;
      focalY = CANDLE_STAGE_POS.y - 10;
      detailScale = 1.28;
    } else {
      const dynamicSpoon = computeCup002SpoonDetailFraming(spoon002StagePos, spoon002AngleDeg);
      focalX = dynamicSpoon.focalX;
      focalY = dynamicSpoon.focalY;
      detailScale = dynamicSpoon.detailScale;
      detailRequiredBounds = dynamicSpoon.bounds;
    }
  } else if (episodeId === '003') {
    if (resolvedTarget.id === 'board') {
      focalX = 1167;
      focalY = 415;
      detailScale = 1.3;
    } else if (resolvedTarget.id === 'jar') {
      focalX = 819;
      focalY = 538;
      detailScale = 1.3;
    } else {
      focalX = playerCupStagePos.x;
      focalY = playerCupStagePos.y - 24;
      detailScale = 1.3;
    }
  } else if (episodeId === '004') {
    if (resolvedTarget.id === 'cup1') {
      focalX = playerCupStagePos.x;
      focalY = playerCupStagePos.y - 26;
      detailScale = 1.32;
    } else if (resolvedTarget.id === 'cup2') {
      focalX = secondCupStagePos.x;
      focalY = secondCupStagePos.y - 26;
      detailScale = 1.32;
    } else {
      const spanX = Math.abs(secondCupStagePos.x - playerCupStagePos.x);
      focalX = Math.round((playerCupStagePos.x + secondCupStagePos.x) / 2);
      focalY = Math.round((playerCupStagePos.y + secondCupStagePos.y) / 2) - 24;
      detailScale = Number(Math.max(1.12, Math.min(1.26, 1.28 - spanX / 1500)).toFixed(3));
    }
  } else if (episodeId === '006') {
    if (resolvedTarget.id === 'mirror') {
      focalX = 1228;
      focalY = 600;
      detailScale = 1.32;
    } else {
      focalX = Math.round(cup006StagePos.x);
      focalY = Math.round(cup006StagePos.y);
      detailScale = 1.3;
      detailRequiredBounds = {
        minX: cup006StagePos.x - 108,
        maxX: cup006StagePos.x + 108,
        minY: cup006StagePos.y - 102,
        maxY: cup006StagePos.y + 92,
      };
    }
  } else if (episodeId === '011') {
    if (resolvedTarget.id === 'bowl') {
      focalX = 1040;
      focalY = 665;
      detailScale = 1.26;
    } else {
      focalX = 1245;
      focalY = 470;
      detailScale = 1.24;
    }
  } else if (episodeId === '012') {
    focalX = 820;
    focalY = 588;
    detailScale = 1.25;
  } else if (episodeId === '014') {
    focalX = 1060;
    focalY = 595;
    detailScale = 1.3;
  } else if (episodeId === '015') {
    if (resolvedTarget.id === 'blade') {
      focalX = 1005;
      focalY = 570;
      detailScale = 1.28;
    } else {
      focalX = 845;
      focalY = 585;
      detailScale = 1.26;
    }
  } else if (focusTarget === 'door') {
    focalX = 1230;
    focalY = 420;
    detailScale = 1.22;
  } else if (focusTarget === 'shelf') {
    focalX = 1120;
    focalY = 340;
    detailScale = 1.22;
  }

  const built = buildFocalDetailTransform(focalX, focalY, detailScale);
  const safe =
    viewportSize && detailRequiredBounds
      ? computeViewportSafeCameraAdjustment({
          scale: built.scale,
          translateX: built.translateX,
          translateY: built.translateY,
          viewportW: viewportSize.w,
          viewportH: viewportSize.h,
          requiredBounds: detailRequiredBounds,
          paddingPx: 24,
          minScale: 1.04,
        })
      : null;

  return {
    transform: safe ? safe.transform : built.transform,
    scale: safe ? safe.scale : built.scale,
    translateX: safe ? safe.translateX : built.translateX,
    translateY: safe ? safe.translateY : built.translateY,
    activeTargetId: resolvedTarget.id,
    activeTargetLabel: resolvedTarget.label,
    activeObservationCue: resolvedTarget.observationCue,
    availableTargets,
  };
}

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
      if (focusTarget === 'chair') {
        return `scale(${(1.055 + z).toFixed(3)}) translate3d(-40px, 8px, 0)`;
      }
      return `scale(${(1.03 + z).toFixed(3)}) translate3d(0px, 6px, 0)`;
    case 'plano_aproximado':
      if (focusTarget === 'chair') {
        return `scale(${(1.095 + z).toFixed(3)}) translate3d(-52px, 14px, 0)`;
      }
      if (focusTarget === 'door') {
        return `scale(${(1.12 + z).toFixed(3)}) translate3d(-64px, 10px, 0)`;
      }
      if (focusTarget === 'shelf') {
        return `scale(${(1.11 + z).toFixed(3)}) translate3d(-18px, 22px, 0)`;
      }
      return `scale(${(1.12 + z).toFixed(3)}) translate3d(0px, 22px, 0)`;
    case 'plano_detalhe':
      if (focusTarget === 'chair') {
        return `scale(${(1.16 + z).toFixed(3)}) translate3d(-86px, -6px, 0)`;
      }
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

export { mapCupToStageCoords } from '../../game/livingWorld';
