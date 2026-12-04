import { ASSETS } from './assets';
import { AcousticEnvironment } from './types';

export type PrologueVisualKind =
  | 'sacred_two_goats'
  | 'hands_burden'
  | 'approved_desert'
  | 'bode_return'
  | 'cafe_table'
  | 'portal_title_card';

export interface PrologueMovement {
  id: string;
  orderLabel: string;
  title: string;
  subtitle?: string;
  visualKind: PrologueVisualKind;
  /** Optional approved creative-direction illustration plate for drop-in rendering */
  plateAssetSrc?: string | null;
  acousticEnv: AcousticEnvironment;
  /** Progress 0..1 blending desert wind into rainy morning street */
  rainBlend: number;
  lines: string[];
  /** Accessible alt / literary scene description */
  imageAlt: string;
  /** Primary button label on this movement */
  continueLabel: string;
}

/**
 * Prólogo da Nigredo — O Bode no Deserto.
 * Five narrative movements + Portal I — Luz e Sombra opening card leading into the rainy street.
 * Preserves verbatim the central literary passages of the revised prologue and Portal I inscription.
 * Movements 1 & 2 expose clean drop-in artwork slots (`plateAssetSrc`) without incompatible vector placeholders.
 */
export const PROLOGUE_MOVEMENTS: readonly PrologueMovement[] = [
  {
    id: 'm1_dois_bodes',
    orderLabel: 'I · O Sagrado',
    title: 'Os dois bodes diante do sagrado',
    visualKind: 'sacred_two_goats',
    plateAssetSrc: ASSETS.prologoDoisBodes,
    acousticEnv: 'desert',
    rainBlend: 0,
    lines: [
      'Aquilo que se explica demais perde os cascos.',
      'No rito antigo, dois bodes eram postos diante do sagrado: um permanecia junto ao altar; o outro era apartado para atravessar a fronteira onde ninguém desejava olhar.',
    ],
    imageAlt:
      'Claro-escuro crepuscular em ocre e cinza evocando os dois bodes diante do sagrado sob o céu antigo',
    continueLabel: 'Continuar',
  },
  {
    id: 'm2_maos_faltas',
    orderLabel: 'II · O Peso',
    title: 'As mãos sobre o animal vivo',
    visualKind: 'hands_burden',
    plateAssetSrc: ASSETS.prologoMaosFaltas,
    acousticEnv: 'desert',
    rainBlend: 0,
    lines: [
      'Mãos humanas pousavam sobre a cabeça do animal vivo para depositar ali suas faltas, seus medos e o que a cidade não suportava nomear.',
      'Não por ser o mais culpado.',
    ],
    imageAlt:
      'Composição em claro-escuro sombrio evocando o silêncio do peso depositado sobre o animal vivo antes do exílio',
    continueLabel: 'Continuar',
  },
  {
    id: 'm3_deserto',
    orderLabel: 'III · O Exílio',
    title: 'O Bode sozinho no deserto',
    visualKind: 'approved_desert',
    plateAssetSrc: ASSETS.prologoDeserto,
    acousticEnv: 'desert',
    rainBlend: 0.08,
    lines: [
      'Foi conduzido para longe dos muros, onde a pedra seca se abre sob o céu em brasa.',
      'Mas aqui o Bode não será expulso. Aqui ele volta.',
    ],
    imageAlt:
      'O bode caminhando sozinho de costas pelo deserto de pedras ocres em direção a ruínas distantes sob um céu incendiado ao pôr do sol',
    continueLabel: 'Continuar',
  },
  {
    id: 'm4_retorno',
    orderLabel: 'IV · O Retorno',
    title: 'A interrupção do exílio',
    visualKind: 'bode_return',
    plateAssetSrc: ASSETS.bodeAlegorico,
    acousticEnv: 'desert',
    rainBlend: 0.48,
    lines: [
      'A Nigredo começa aqui. Não como castigo da sombra. Como interrupção do exílio.',
      'Há uma diferença profunda entre dar trono ao escuro e oferecer uma cadeira ao que foi banido.',
    ],
    imageAlt:
      'O Bode retornando da penumbra com dignidade ancestral, segurando uma lamparina acesa enquanto o vento do deserto cede lugar à chuva',
    continueLabel: 'Continuar',
  },
  {
    id: 'm5_cadeira_xicara',
    orderLabel: 'V · A Mesa',
    title: 'A cadeira e a xícara',
    visualKind: 'cafe_table',
    plateAssetSrc: ASSETS.cafeteriaHabitada,
    acousticEnv: 'street',
    rainBlend: 0.85,
    lines: [
      'Numa esquina sem placa, uma cadeira foi posta diante da mesa de carvalho e o café escuro foi passado sem pressa.',
      'O deserto entrou na cafeteria. E o Bode, enfim, não está mais sozinho.',
    ],
    imageAlt:
      'A cafeteria silenciosa sob luz âmbar, com uma cadeira de madeira e uma xícara fumegante aguardando sobre a mesa',
    continueLabel: 'Atravessar o limiar',
  },
  {
    id: 'm6_portal_abertura',
    orderLabel: 'Livro I · Nigredo',
    title: 'Café com o Bode',
    subtitle: 'Portal I — Luz e Sombra',
    visualKind: 'portal_title_card',
    plateAssetSrc: ASSETS.ruaChuvosa,
    acousticEnv: 'street',
    rainBlend: 1,
    lines: [
      'Não entre para vencer a sombra.',
      'Entre para descobrir de que luz ela foi expulsa.',
    ],
    imageAlt: 'Abertura da Nigredo — Portal I: Luz e Sombra sob chuva da manhã',
    continueLabel: 'Seguir para a rua chuvosa',
  },
];

export function getPrologueMovement(index: number): PrologueMovement {
  const clamped = Math.max(0, Math.min(PROLOGUE_MOVEMENTS.length - 1, index));
  return PROLOGUE_MOVEMENTS[clamped];
}

export function nextPrologueIndex(current: number): number {
  return Math.min(PROLOGUE_MOVEMENTS.length - 1, current + 1);
}

export function prevPrologueIndex(current: number): number {
  return Math.max(0, current - 1);
}

export function isFinalPrologueMovement(index: number): boolean {
  return index >= PROLOGUE_MOVEMENTS.length - 1;
}
