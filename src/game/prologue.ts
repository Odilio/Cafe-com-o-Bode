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
 * Five narrative movements + brief Portal I — Luz e Sombra title card leading into the rainy street.
 * Preserves the ancestral dignity of O Bode without mechanics tutorials or aggressive horror.
 * Visual slots for Movements 1 & 2 are structured so approved creative-direction plates drop straight in.
 */
export const PROLOGUE_MOVEMENTS: readonly PrologueMovement[] = [
  {
    id: 'm1_dois_bodes',
    orderLabel: 'I · O Sagrado',
    title: 'Os dois bodes diante do altar',
    visualKind: 'sacred_two_goats',
    acousticEnv: 'desert',
    rainBlend: 0,
    lines: [
      'No rito antigo, dois bodes eram postos lado a lado diante da pedra silenciosa.',
      'Um permanecia junto ao altar de luz; o outro era apartado para atravessar a fronteira onde ninguém desejava olhar.',
    ],
    imageAlt:
      'Gravura em claro-escuro ocre e cinza de dois bodes diante de um altar de pedra antiga sob o crepúsculo',
    continueLabel: 'Continuar',
  },
  {
    id: 'm2_maos_faltas',
    orderLabel: 'II · O Peso',
    title: 'As mãos sobre o animal vivo',
    visualKind: 'hands_burden',
    acousticEnv: 'desert',
    rainBlend: 0,
    lines: [
      'Mãos humanas pousaram sobre sua cabeça para depositar ali o medo, a culpa e tudo aquilo que a cidade preferiu chamar de erro.',
      'Ele recebeu o fardo sem se debater — não por fraqueza, mas porque alguém precisava suportar o que ninguém conseguia nomear.',
    ],
    imageAlt:
      'Composição em claro-escuro de mãos humanas repousadas sobre a fronte do bode sob poeira e luz baixa',
    continueLabel: 'Continuar',
  },
  {
    id: 'm3_deserto',
    orderLabel: 'III · O Exílio',
    title: 'O Bode sozinho no deserto',
    visualKind: 'approved_desert',
    acousticEnv: 'desert',
    rainBlend: 0.08,
    lines: [
      'Foi conduzido para além dos muros, onde a pedra seca se abre sob o céu em brasa.',
      'Acreditaram que o deserto o apagaria. Mas o deserto não destrói o que aprende a caminhar sem pressa.',
    ],
    imageAlt:
      'O bode caminhando sozinho de costas pelo deserto de pedras ocres em direção a ruínas distantes sob um céu incendiado ao pôr do sol',
    continueLabel: 'Continuar',
  },
  {
    id: 'm4_retorno',
    orderLabel: 'IV · O Retorno',
    title: 'A volta da figura exilada',
    visualKind: 'bode_return',
    acousticEnv: 'desert',
    rainBlend: 0.48,
    lines: [
      'Ele voltou. Não como acusação nem como espanto, mas trazendo inteiro tudo o que lhe entregaram.',
      'Em vez de castigo, aprendeu o ofício da vigília: uma lamparina baixa para a sombra e café escuro para quem atravessa o frio.',
    ],
    imageAlt:
      'O Bode retornando da penumbra com dignidade ancestral, segurando uma lamparina acesa e uma xícara fumegante enquanto o vento cede lugar à chuva',
    continueLabel: 'Continuar',
  },
  {
    id: 'm5_cadeira_xicara',
    orderLabel: 'V · A Mesa',
    title: 'A cadeira e a xícara',
    visualKind: 'cafe_table',
    acousticEnv: 'street',
    rainBlend: 0.85,
    lines: [
      'Numa esquina sem placa, entre a dúvida e o desejo, deixou a porta de madeira entreaberta.',
      'Ajeitou uma cadeira vazia diante da mesa de carvalho e passou café fresco — esperando quem um dia parasse de fugir da própria chuva.',
    ],
    imageAlt:
      'A mesa de carvalho sob luz âmbar na cafeteria silenciosa, com uma xícara fumegante e um lugar aguardando quem chega da chuva',
    continueLabel: 'Atravessar o limiar',
  },
  {
    id: 'm6_portal_abertura',
    orderLabel: 'Livro I · Nigredo',
    title: 'Café com o Bode',
    subtitle: 'Portal I — Luz e Sombra',
    visualKind: 'portal_title_card',
    acousticEnv: 'street',
    rainBlend: 1,
    lines: [
      'A chuva da manhã desce sobre as calçadas escuras.',
      'Reconhecer o que permanece à margem da claridade começa diante de uma porta sem placa.',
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
