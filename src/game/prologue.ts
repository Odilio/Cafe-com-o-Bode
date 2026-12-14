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
  chapterLabel?: string;
  portalLabel?: string;
  visualKind: PrologueVisualKind;
  /** Optional approved creative-direction illustration plate for drop-in rendering */
  plateAssetSrc?: string | null;
  acousticEnv: AcousticEnvironment;
  /** Progress 0..1 blending desert wind into rainy morning street */
  rainBlend: number;
  /** Verbatim literary fragments displayed sequentially over the same movement illustration */
  fragments: readonly (readonly string[])[];
  /** Flattened verbatim lines for accessibility/narration/testing */
  lines: readonly string[];
  /** Accessible alt / literary scene description */
  imageAlt: string;
  /** Primary button label when completing this movement */
  continueLabel: string;
}

function makeMovement(
  spec: Omit<PrologueMovement, 'lines'>
): PrologueMovement {
  return {
    ...spec,
    lines: spec.fragments.flat(),
  };
}

/**
 * Prólogo da Nigredo — O Bode no Deserto.
 * Texto literário integral preservado verbatim em seis movimentos,
 * fragmentado em blocos curtos e legíveis sobre cada ilustração.
 */
export const PROLOGUE_MOVEMENTS: readonly PrologueMovement[] = [
  makeMovement({
    id: 'm1_dois_bodes',
    orderLabel: 'I · O Sagrado',
    title: 'Os dois bodes diante do sagrado',
    visualKind: 'sacred_two_goats',
    plateAssetSrc: ASSETS.prologoDoisBodes,
    acousticEnv: 'desert',
    rainBlend: 0,
    fragments: [
      [
        'Antes da primeira xícara, é preciso falar do Bode.',
        'Não para explicá-lo por inteiro.',
        'Aquilo que se explica demais perde os cascos.',
      ],
      [
        'Houve um tempo em que dois bodes eram colocados diante do sagrado.',
      ],
      [
        'A sorte destinava um ao altar.',
        'O outro ficava vivo.',
      ],
    ],
    imageAlt:
      'Claro-escuro crepuscular em ocre e cinza evocando os dois bodes diante do sagrado sob o céu antigo',
    continueLabel: 'Continuar',
  }),
  makeMovement({
    id: 'm2_maos_faltas',
    orderLabel: 'II · O Peso',
    title: 'As mãos sobre o animal vivo',
    visualKind: 'hands_burden',
    plateAssetSrc: ASSETS.prologoMaosFaltas,
    acousticEnv: 'desert',
    rainBlend: 0,
    fragments: [
      [
        'Sobre ele, mãos humanas depositavam faltas, culpas, impurezas, vergonhas e tudo aquilo de que a comunidade precisava se purificar.',
      ],
      [
        'Depois, esse bode era enviado ao deserto.',
        'Não por ser o mais culpado.',
      ],
    ],
    imageAlt:
      'Composição em claro-escuro sombrio evocando o silêncio do peso depositado sobre o animal vivo antes do exílio',
    continueLabel: 'Continuar',
  }),
  makeMovement({
    id: 'm3_deserto',
    orderLabel: 'III · O Exílio',
    title: 'O Bode sozinho no deserto',
    visualKind: 'approved_desert',
    plateAssetSrc: ASSETS.prologoDeserto,
    acousticEnv: 'desert',
    rainBlend: 0.08,
    fragments: [
      [
        'Há algo nessa antiga imagem que ainda nos pertence: a facilidade com que mandamos para longe aquilo que não suportamos reconhecer como nosso.',
      ],
      [
        'Mas aqui o Bode não será expulso.',
        'Aqui ele volta.',
        'Volta com areia presa ao pelo, os cascos gastos, os olhos antigos de quem atravessou longe demais carregando o que não era só seu.',
      ],
    ],
    imageAlt:
      'O bode caminhando sozinho de costas pelo deserto de pedras ocres em direção a ruínas distantes sob um céu incendiado ao pôr do sol',
    continueLabel: 'Continuar',
  }),
  makeMovement({
    id: 'm4_retorno',
    orderLabel: 'IV · O Retorno',
    title: 'A interrupção do exílio',
    visualKind: 'bode_return',
    plateAssetSrc: ASSETS.prologoRetorno,
    acousticEnv: 'desert',
    rainBlend: 0.48,
    fragments: [
      [
        'E, em vez de ser mandado outra vez para fora, ele se senta à mesa.',
        'Porque talvez a sombra seja isto:',
        'Aquilo que carregou para o deserto o que não soubemos olhar.',
      ],
      [
        'A raiva que não recebeu nome.',
        'O desejo chamado de pecado antes de ser escutado.',
        'A criança deixada do lado de fora para que o adulto parecesse forte.',
        'O Bode é o animal que voltou do exílio.',
      ],
    ],
    imageAlt:
      'O Bode retornando da penumbra com dignidade ancestral enquanto o vento do deserto cede lugar à chuva',
    continueLabel: 'Continuar',
  }),
  makeMovement({
    id: 'm5_cadeira_xicara',
    orderLabel: 'V · A Mesa',
    title: 'A cadeira e a xícara',
    visualKind: 'cafe_table',
    plateAssetSrc: ASSETS.prologoMesaCadeiraAdulta,
    acousticEnv: 'street',
    rainBlend: 0.85,
    fragments: [
      [
        'Há uma diferença profunda entre dar trono ao escuro e oferecer uma cadeira ao que foi banido.',
        'A Nigredo começa aqui.',
        'Não como castigo da sombra.',
        'Como interrupção do exílio.',
      ],
      [
        'A xícara está servida.',
        'O deserto entrou na cafeteria.',
        'E o Bode, enfim, não está mais sozinho.',
      ],
    ],
    imageAlt:
      'O salão silencioso da cafeteria sob luz âmbar, com cadeiras adultas ao redor da mesa de carvalho e uma xícara fumegante servida',
    continueLabel: 'Atravessar o limiar',
  }),
  makeMovement({
    id: 'm6_portal_abertura',
    orderLabel: 'VI · O Limiar',
    title: 'Café com o Bode',
    subtitle: 'A Cafeteria do Limiar',
    chapterLabel: 'Nigredo — A Descida ao Porão',
    portalLabel: 'Portal I — Luz e Sombra',
    visualKind: 'portal_title_card',
    plateAssetSrc: ASSETS.ruaChuvosa,
    acousticEnv: 'street',
    rainBlend: 1,
    fragments: [
      [
        'Não entre para vencer a sombra.',
        'Entre para descobrir de que luz ela foi expulsa.',
      ],
    ],
    imageAlt: 'Abertura da Nigredo — Portal I: Luz e Sombra sob chuva da manhã',
    continueLabel: 'Seguir para a rua chuvosa',
  }),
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

export interface PrologueCursor {
  movementIndex: number;
  fragmentIndex: number;
}

export function advancePrologueCursor(cursor: PrologueCursor): {
  cursor: PrologueCursor;
  completed: boolean;
} {
  const movement = getPrologueMovement(cursor.movementIndex);
  if (cursor.fragmentIndex < movement.fragments.length - 1) {
    return {
      cursor: {
        movementIndex: cursor.movementIndex,
        fragmentIndex: cursor.fragmentIndex + 1,
      },
      completed: false,
    };
  }
  if (isFinalPrologueMovement(cursor.movementIndex)) {
    return { cursor, completed: true };
  }
  return {
    cursor: {
      movementIndex: nextPrologueIndex(cursor.movementIndex),
      fragmentIndex: 0,
    },
    completed: false,
  };
}

export function retreatPrologueCursor(cursor: PrologueCursor): PrologueCursor {
  if (cursor.fragmentIndex > 0) {
    return {
      movementIndex: cursor.movementIndex,
      fragmentIndex: cursor.fragmentIndex - 1,
    };
  }
  if (cursor.movementIndex <= 0) {
    return cursor;
  }
  const prevMovementIndex = prevPrologueIndex(cursor.movementIndex);
  const prevMovement = getPrologueMovement(prevMovementIndex);
  return {
    movementIndex: prevMovementIndex,
    fragmentIndex: Math.max(0, prevMovement.fragments.length - 1),
  };
}
