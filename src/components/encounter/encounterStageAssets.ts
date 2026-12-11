import { resolveBodePoseAsset } from '../../game/assets';
import { BodePose, CameraFraming } from '../../game/types';

/** Shared virtual world-space stage dimensions — every architectural & tabletop element lives here */
export const STAGE_W = 1600;
export const STAGE_H = 900;

export const DOOR_STAGE_RECT = { left: 1215, top: 280, width: 255, height: 470 };
/** Recalibrated for the canonical 38%-height oak tabletop & seated pouring coffee stream alignment */
export const BODE_CUP_STAGE_POS = { x: 788, y: 638 };
export const CANDLE_STAGE_POS = { x: 1358, y: 668 };
/** Unified 4:3 (1120x840) seated Bode placement on the 1600x900 stage so torso meets y=558 table edge cleanly */
export const SEATED_BODE_STAGE_RECT = { left: 422, bottom: 294, width: 756, height: 567 };

export type NarrativeFocusTarget = 'default' | 'cup' | 'door' | 'shelf';

/**
 * Unified dark gothic Nigredo Bode pose library shared across 001–010, 014, and SalaView.
 * All 7 poses use dedicated 820x1080 sprites with harmonized head scale & shoulder height
 * so transitions feel continuous rather than snapping between different camera distances.
 */
export const SHARED_BODE_POSE_MAP: Record<
  BodePose,
  { src: string; transformStyle: string; altPose: string }
> = {
  repouso: {
    src: resolveBodePoseAsset('repouso'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'sentado em repouso calmo diante da mesa',
  },
  escuta: {
    src: resolveBodePoseAsset('escuta'),
    transformStyle: 'translate3d(0px, 2px, 0) scale(1.01)',
    altPose: 'escutando com atenção serena do outro lado da mesa',
  },
  olhar_xicara: {
    src: resolveBodePoseAsset('olhar_xicara'),
    transformStyle: 'translate3d(2px, 6px, 0) scale(1.014) rotate(0.7deg)',
    altPose: 'baixando o olhar com calma para a mesa de carvalho',
  },
  olhar_janela: {
    src: resolveBodePoseAsset('olhar_janela'),
    transformStyle: 'translate3d(-4px, 3px, 0) scale(0.994) rotate(-0.7deg)',
    altPose: 'olhando calmamente pela janela alta sob a chuva da manhã',
  },
  sorriso_discreto: {
    src: resolveBodePoseAsset('sorriso_discreto'),
    transformStyle: 'translate3d(0px, 1px, 0) scale(1.004)',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinacao_cabeca: {
    src: resolveBodePoseAsset('inclinacao_cabeca'),
    transformStyle: 'translate3d(-1px, 3px, 0) scale(1.008) rotate(-1.3deg)',
    altPose: 'inclinando levemente a cabeça sobre a mesa',
  },
  servir_cafe: {
    src: resolveBodePoseAsset('servir_cafe', undefined, 'seated'),
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'servindo café escuro com o bule',
  },
  empurrar_xicara: {
    src: resolveBodePoseAsset('empurrar_xicara', undefined, 'seated'),
    transformStyle: 'translate3d(4px, 2px, 0) scale(1.006)',
    altPose: 'empurrando suavemente a xícara em sua direção sobre o carvalho',
  },
  beber: {
    src: resolveBodePoseAsset('beber'),
    transformStyle: 'translate3d(-2px, 0px, 0) scale(1.004) rotate(0.4deg)',
    altPose: 'segurando a própria xícara de café com calma',
  },
  direcionar_porta: {
    src: resolveBodePoseAsset('direcionar_porta'),
    transformStyle: 'translate3d(4px, 0px, 0) scale(1)',
    altPose: 'voltando o olhar em direção à porta entreaberta ao fundo',
  },
  manipular_objeto: {
    src: resolveBodePoseAsset('manipular_objeto'),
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
      return `scale(${(1.04 + z).toFixed(3)}) translate3d(0px, 8px, 0)`;
    case 'plano_aproximado':
      if (focusTarget === 'door') {
        return `scale(${(1.13 + z).toFixed(3)}) translate3d(-64px, 12px, 0)`;
      }
      if (focusTarget === 'shelf') {
        return `scale(${(1.12 + z).toFixed(3)}) translate3d(-18px, 26px, 0)`;
      }
      return `scale(${(1.13 + z).toFixed(3)}) translate3d(0px, 26px, 0)`;
    case 'plano_detalhe':
      if (focusTarget === 'door') {
        return `scale(${(1.18 + z).toFixed(3)}) translate3d(-108px, 8px, 0)`;
      }
      if (focusTarget === 'shelf') {
        return `scale(${(1.18 + z).toFixed(3)}) translate3d(-34px, 38px, 0)`;
      }
      return `scale(${(1.2 + z).toFixed(3)}) translate3d(-84px, -68px, 0)`;
    case 'vista_superior':
    default:
      return `scale(${(1.04 + z).toFixed(3)}) translate3d(0px, 8px, 0)`;
  }
}

export function mapCupToStageCoords(logicalX: number, logicalY: number): { x: number; y: number } {
  const normX = Math.max(0.18, Math.min(0.84, logicalX / 1000));
  const normY = Math.max(0.24, Math.min(0.88, logicalY / 750));
  return {
    x: Math.round(880 + (normX - 0.18) * 500),
    y: Math.round(608 + (normY - 0.24) * 116),
  };
}
