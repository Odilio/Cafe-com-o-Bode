import { ASSETS } from '../../game/assets';
import { BodePose, CameraFraming } from '../../game/types';

/** Shared virtual world-space stage dimensions — every architectural & tabletop element lives here */
export const STAGE_W = 1600;
export const STAGE_H = 900;

export const DOOR_STAGE_RECT = { left: 1195, top: 240, width: 245, height: 510 };
export const BODE_CUP_STAGE_POS = { x: 615, y: 552 };

/**
 * Unified everyday dark-apron Bode pose library shared across 001, 002, 003, and 014.
 * Uses real dedicated serving and object-manipulation sprites (no provisional composite).
 */
export const SHARED_BODE_POSE_MAP: Record<
  BodePose,
  { src: string; transformStyle: string; altPose: string }
> = {
  repouso: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'sentado em repouso calmo diante da mesa',
  },
  escuta: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(0px, 3px, 0) scale(1.016)',
    altPose: 'escutando com atenção serena do outro lado da mesa',
  },
  olhar_xicara: {
    src: ASSETS.bodeManipulando,
    transformStyle: 'translate3d(2px, 6px, 0) scale(1.018)',
    altPose: 'baixando o olhar com calma para a xícara sobre a madeira',
  },
  olhar_janela: {
    src: ASSETS.bodeJanela,
    transformStyle: 'translate3d(-10px, 2px, 0) scale(1.006) rotate(-1.2deg)',
    altPose: 'olhando calmamente pela janela alta sob a chuva da manhã',
  },
  sorriso_discreto: {
    src: ASSETS.bodeSorriso,
    transformStyle: 'translate3d(0px, 2px, 0) scale(1.012)',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinacao_cabeca: {
    src: ASSETS.bodeSorriso,
    transformStyle: 'translate3d(0px, 6px, 0) scale(1.028) rotate(-1.0deg)',
    altPose: 'inclinando levemente a cabeça sobre a mesa',
  },
  servir_cafe: {
    src: ASSETS.bodeServindo,
    transformStyle: 'translate3d(0px, 4px, 0) scale(1.014)',
    altPose: 'servindo café escuro com o bule de cobre martelado',
  },
  empurrar_xicara: {
    src: ASSETS.bodeManipulando,
    transformStyle: 'translate3d(6px, 10px, 0) scale(1.032)',
    altPose: 'empurrando suavemente a xícara em sua direção sobre o carvalho',
  },
  beber: {
    src: ASSETS.bodeBebendo,
    transformStyle: 'translate3d(-4px, 5px, 0) scale(1.018) rotate(0.8deg)',
    altPose: 'segurando a própria xícara de café com calma',
  },
  direcionar_porta: {
    src: ASSETS.bodePorta,
    transformStyle: 'translate3d(5px, 2px, 0) scale(1.01)',
    altPose: 'voltando o olhar e a mão aberta em direção à porta entreaberta ao fundo',
  },
  manipular_objeto: {
    src: ASSETS.bodeManipulando,
    transformStyle: 'translate3d(0px, 6px, 0) scale(1.022)',
    altPose: 'inclinando-se de leve para ajustar um objeto sobre a mesa com calma',
  },
};

export function getSharedCameraTransform(
  framing: CameraFraming,
  intimateZoomOffset = 0
): string {
  const z = intimateZoomOffset;
  switch (framing) {
    case 'plano_amplo':
      return `scale(${(1 + z).toFixed(3)}) translate3d(0px, 0px, 0)`;
    case 'plano_encontro':
      return `scale(${(1.04 + z).toFixed(3)}) translate3d(0px, 8px, 0)`;
    case 'plano_aproximado':
      return `scale(${(1.15 + z).toFixed(3)}) translate3d(0px, 34px, 0)`;
    case 'plano_detalhe':
      return `scale(${(1.22 + z).toFixed(3)}) translate3d(-85px, -74px, 0)`;
    case 'vista_superior':
    default:
      return `scale(${(1.04 + z).toFixed(3)}) translate3d(0px, 8px, 0)`;
  }
}

export function mapCupToStageCoords(logicalX: number, logicalY: number): { x: number; y: number } {
  const normX = Math.max(0.18, Math.min(0.84, logicalX / 1000));
  const normY = Math.max(0.24, Math.min(0.88, logicalY / 750));
  return {
    x: Math.round(860 + (normX - 0.18) * 520),
    y: Math.round(575 + (normY - 0.24) * 195),
  };
}
