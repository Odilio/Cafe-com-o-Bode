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
/** Subtle serving lean applied consistently to both body & foreground layers of servir_cafe */
export const SEATED_SERVING_LEAN_PX = { dx: 36, dy: 4 };

export interface StagePoint {
  x: number;
  y: number;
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

/**
 * Computes the exact stage-space (1600x900) copper kettle spout tip when O Bode
 * is rendered in `bode_sentado_servindo.webp` at SEATED_BODE_STAGE_RECT.
 */
export function getSeatedKettleSpoutStagePos(
  extraShift: { dx?: number; dy?: number } = {}
): StagePoint {
  const spriteTop = STAGE_H - SEATED_BODE_STAGE_RECT.bottom - SEATED_BODE_STAGE_RECT.height;
  return {
    x:
      SEATED_BODE_STAGE_RECT.left +
      SEATED_BODE_STAGE_RECT.width * SEATED_KETTLE_SPOUT_NORM.x +
      SEATED_SERVING_LEAN_PX.dx +
      (extraShift.dx ?? 0),
    y:
      spriteTop +
      SEATED_BODE_STAGE_RECT.height * SEATED_KETTLE_SPOUT_NORM.y +
      SEATED_SERVING_LEAN_PX.dy +
      (extraShift.dy ?? 0),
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
  // Parabolic gravity curve: leaves spout with horizontal momentum, drops nearly vertically into cup
  const ctrlX = Number((startX + dx * 0.72).toFixed(1));
  const ctrlY = Number((startY + dy * 0.18).toFixed(1));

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
    transformStyle: 'translate3d(0px, 2px, 0) scale(1)',
    altPose: 'escutando com atenção serena do outro lado da mesa',
  },
  olhar_xicara: {
    src: resolveBodePoseAsset('olhar_xicara', undefined, 'seated'),
    transformStyle: 'translate3d(2px, 4px, 0) scale(1) rotate(0.5deg)',
    altPose: 'baixando o olhar com calma para a mesa de carvalho',
  },
  olhar_janela: {
    src: resolveBodePoseAsset('olhar_janela', undefined, 'seated'),
    transformStyle: 'translate3d(-3px, 1px, 0) scale(1)',
    altPose: 'olhando calmamente pela janela alta sob a chuva da manhã',
  },
  sorriso_discreto: {
    src: resolveBodePoseAsset('sorriso_discreto', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 1px, 0) scale(1)',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinacao_cabeca: {
    src: resolveBodePoseAsset('inclinacao_cabeca', undefined, 'seated'),
    transformStyle: 'translate3d(-1px, 2px, 0) scale(1) rotate(-0.9deg)',
    altPose: 'inclinando levemente a cabeça sobre a mesa',
  },
  servir_cafe: {
    src: resolveBodePoseAsset('servir_cafe', undefined, 'seated'),
    transformStyle: `translate3d(${SEATED_SERVING_LEAN_PX.dx}px, ${SEATED_SERVING_LEAN_PX.dy}px, 0) scale(1)`,
    altPose: 'servindo café escuro com o bule',
  },
  empurrar_xicara: {
    src: resolveBodePoseAsset('empurrar_xicara', undefined, 'seated'),
    transformStyle: 'translate3d(4px, 2px, 0) scale(1)',
    altPose: 'empurrando suavemente a xícara em sua direção sobre o carvalho',
  },
  beber: {
    src: resolveBodePoseAsset('beber', undefined, 'seated'),
    transformStyle: 'translate3d(-2px, 0px, 0) scale(1)',
    altPose: 'segurando a própria xícara de café com calma',
  },
  direcionar_porta: {
    src: resolveBodePoseAsset('direcionar_porta', undefined, 'seated'),
    transformStyle: 'translate3d(3px, 0px, 0) scale(1)',
    altPose: 'voltando o olhar em direção à porta entreaberta ao fundo',
  },
  manipular_objeto: {
    src: resolveBodePoseAsset('manipular_objeto', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'segurando o pano com calma junto à mesa',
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
