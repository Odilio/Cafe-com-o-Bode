import {
  PerspectiveId,
  PortalCupId,
  PortalMovementId,
  TableSimulationSnapshot,
  WorldState,
} from './types';
import { distanceBetween } from './simulation';

export interface PortalMovement {
  id: PortalMovementId;
  roman: string;
  rangeLabel: string;
  title: string;
  summary: string;
  cupIds: PortalCupId[];
}

export interface PortalCupDefinition {
  id: PortalCupId;
  numberLabel: string;
  title: string;
  movementId: PortalMovementId;
  perspective: PerspectiveId;
  capacity: string;
  /** Step 1: Xícara Literária */
  literaryExcerpt: string;
  /** Step 2: Situação Jogável */
  situation: string;
  /** Step 3: Gesto do Jogador */
  gesturePrompt: string;
  /** Optional direct action label when the gesture is an in-scene verb */
  actionLabel?: string;
  /** Step 4: Transformação */
  transformation: string;
  /** Step 5: Vestígio */
  vestigeTitle: string;
  vestigeNote: string;
}

export const PORTAL1_MOVEMENTS: PortalMovement[] = [
  {
    id: 'reconhecimento',
    roman: 'I',
    rangeLabel: 'Xícaras 001–003',
    title: 'O reconhecimento',
    summary:
      'A chegada à cafeteria, a descoberta das propriedades da luz e a primeira tentativa de nomear aquilo que permanece oculto.',
    cupIds: ['001', '002', '003'],
  },
  {
    id: 'mascaras',
    roman: 'II',
    rangeLabel: 'Xícaras 004–006',
    title: 'As máscaras',
    summary:
      'Reflexos que não correspondem à aparência, projeções, açúcar, superfícies e contradições entre interior e exterior.',
    cupIds: ['004', '005', '006'],
  },
  {
    id: 'presenca_oculto',
    roman: 'III',
    rangeLabel: 'Xícaras 007–010',
    title: 'A presença do oculto',
    summary:
      'A porta, a experiência do amargo, a cadeira vazia e a voz que começa a manifestar-se.',
    cupIds: ['007', '008', '009', '010'],
  },
  {
    id: 'recuperacao',
    roman: 'IV',
    rangeLabel: 'Xícaras 011–015',
    title: 'A recuperação das capacidades',
    summary:
      'O animal ferido, os limites, o primeiro não, a xícara marcada e a força recuperada como ferramenta.',
    cupIds: ['011', '012', '013', '014', '015'],
  },
  {
    id: 'descida_reacao',
    roman: 'V',
    rangeLabel: 'Xícaras 016–017',
    title: 'A descida e a reação',
    summary:
      'Iluminar parte do porão e enfrentar o risco de transformar a compreensão adquirida em uma nova prisão.',
    cupIds: ['016', '017'],
  },
];

export const PORTAL1_CUPS: PortalCupDefinition[] = [
  {
    id: '001',
    numberLabel: '001',
    title: 'O Porão da Luz',
    movementId: 'reconhecimento',
    perspective: 'mesa',
    capacity: 'Observar manifestações',
    literaryExcerpt:
      'Antes que qualquer porta apareça na pedra, o vapor já conhece a forma dos degraus.',
    situation:
      'Sobre a Mesa Viva, o vapor quente da xícara sobe devagar e desenha na penumbra o contorno de uma escada que desce.',
    gesturePrompt:
      'Mantenha a xícara quente e cheia sobre a Mesa Viva e observe atentamente a escada desenhada no vapor.',
    actionLabel: 'Observar a escada no vapor',
    transformation:
      'O vapor fixa por um instante o traço de degraus antigos. A passagem do porão deixa de parecer uma parede comum.',
    vestigeTitle: 'Percepção do Vapor',
    vestigeNote: 'O vapor da xícara revelou os degraus antes invisíveis rumo ao porão.',
  },
  {
    id: '002',
    numberLabel: '002',
    title: 'A Máscara da Luz',
    movementId: 'reconhecimento',
    perspective: 'mesa',
    capacity: 'Controlar incidência e contraste',
    literaryExcerpt:
      'Nem tudo o que a chama ilumina se revela; às vezes é preciso diminuir a luz para ver o que permanece.',
    situation:
      'A vela projeta sombras comuns, mas a colher de prata e a superfície do café guardam reflexos que desafiam a iluminação.',
    gesturePrompt:
      'Altere a iluminação na Mesa Viva: apague ou reacenda a vela, ou bloqueie a chama com o pano bordô.',
    transformation:
      'No contraste entre claridade e penumbra, a segunda sombra da colher e o brilho profundo do café se distinguem.',
    vestigeTitle: 'Contraste da Chama',
    vestigeNote: 'Alterar a incidência da luz separou o que obedece à chama daquilo que permanece por conta própria.',
  },
  {
    id: '003',
    numberLabel: '003',
    title: 'O Nome no Escuro',
    movementId: 'reconhecimento',
    perspective: 'mesa',
    capacity: 'Identificar e registrar',
    literaryExcerpt:
      'O que fica sem nome ocupa a sala inteira. Quando ganha nome real, cabe num vidro pequeno.',
    situation:
      'Na lousa escura, seis palavras são escritas em giz e apagadas sob o feltro; sobre a mesa aguardam um frasco escuro com rolha sem rótulo e a xícara com uma fissura fina.',
    gesturePrompt:
      'Observe o quadro negro, retire a rolha do frasco escuro e acompanhe a resposta da lousa e da fissura na xícara até reconhecer a palavra “Medo” e ver o frasco rotulado à mão.',
    transformation:
      'Ao pronunciar “Medo” sem máscara, a fissura cessa de vazar, o frasco recebe rótulo escrito à mão e a porta ao fundo distingue-se melhor.',
    vestigeTitle: 'O Rótulo “Medo”',
    vestigeNote: 'Reconhecer a palavra que voltou sozinha devolveu ao frasco seu tamanho real na prateleira.',
  },
  {
    id: '004',
    numberLabel: '004',
    title: 'A Sombra no Outro',
    movementId: 'mascaras',
    perspective: 'mesa',
    capacity: 'Distinguir imagens e procedências',
    literaryExcerpt:
      'O que dói no outro não prova que você é igual a ele — mas aponta onde o vidro já estava riscado antes de ele entrar.',
    situation:
      'Duas xícaras escuras repousam sobre o carvalho ao lado de uma cadeira adulta vazia, enquanto um gato preto fareja três gotas de café num pires baixo.',
    gesturePrompt:
      'Observe o reflexo da segunda xícara atravessar o desprezo e a inveja até o traço próprio e aproxime as duas xícaras lado a lado para comparar seus reflexos.',
    transformation:
      'Lado a lado sobre a madeira, os rostos alheios dissolvem-se num mesmo traço familiar devolvido pelas duas superfícies escuras.',
    vestigeTitle: 'Duas Xícaras, Mesmo Traço',
    vestigeNote: 'Comparar as duas xícaras mostrou o traço conhecido sob o que antes parecia apenas alheio.',
  },
  {
    id: '005',
    numberLabel: '005',
    title: 'A Bondade como Máscara',
    movementId: 'mascaras',
    perspective: 'mesa',
    capacity: 'Limpar, cobrir e distinguir',
    literaryExcerpt:
      'Bondade que nasce do medo de desagradar não adoça ninguém; só deixa a conta grudada no fundo da xícara.',
    situation:
      'Açúcar derramado gruda sobre o carvalho junto a um guardanapo fino, enquanto o quadro negro exibe “Sim.” e, em letra menor, “mesmo quando queria dizer não.”',
    gesturePrompt:
      'Experimente o guardanapo sobre o açúcar pegajoso, apague primeiro a linha menor e depois o “Sim.” no quadro negro e escolha livremente entre beber puro ou adoçar o café.',
    actionLabel: 'Limpar o açúcar com o guardanapo',
    transformation:
      'Doçura demais encobria a sede real — com o quadro limpo, o açucareiro retorna sem culpa e o café pode ser bebido puro ou adoçado.',
    vestigeTitle: 'Guardanapo Rasgado',
    vestigeNote: 'Apagar a desculpa sob o “Sim.” devolveu ao açúcar o lugar simples de tempero, não de esconderijo.',
  },
  {
    id: '006',
    numberLabel: '006',
    title: 'A Sombra do Iluminado',
    movementId: 'mascaras',
    perspective: 'mesa',
    capacity: 'Observar interior e exterior',
    literaryExcerpt:
      'Disciplina não é mutilar o fogo. É construir uma lareira.',
    situation:
      'Ao fundo, um disco de vinil risca o último sulco sem avançar. Sobre a mesa aguardam uma xícara branca por fora e escura por dentro e o espelho de latão manchado.',
    gesturePrompt:
      'Gire a porcelana bicolor e oriente o espelho manchado para observar exterior, interior e a tensão da mandíbula antes de envolver a xícara com as duas mãos.',
    transformation:
      'Uma trinca fina atravessa o esmalte sem quebrar a peça, o disco riscado silencia e o calor verdadeiro alcança as palmas.',
    vestigeTitle: 'Interior e Superfície',
    vestigeNote: 'Observar a porcelana por dentro e por fora desfez a pose de perfeição e abriu espaço ao calor real.',
  },
  {
    id: '007',
    numberLabel: '007',
    title: 'A Porta do Porão',
    movementId: 'presenca_oculto',
    perspective: 'limiar',
    capacity: 'Aproximar-se do limiar sem forçar a entrada',
    literaryExcerpt:
      'Algumas portas não pedem para ser abertas na primeira visita; basta reconhecer que existem e sentir o peso do ferro nas mãos.',
    situation:
      'Sob uma tampa preta de porcelana, o vapor escuro inclina-se para os fundos da cafeteria enquanto uma chave enferrujada repousa sobre a madeira.',
    gesturePrompt:
      'Destampe a xícara, acompanhe o vapor escuro até a porta do porão e teste o trinco ou permaneça no limiar sem forçar a descida.',
    actionLabel: 'Aproximar-se da porta do porão',
    transformation:
      'O ferro da chave e do trinco responde com peso firme sem se abrir. A porta do porão passa a ser reconhecida sem pressa de descer.',
    vestigeTitle: 'Limiar Reconhecido',
    vestigeNote:
      'A porta do porão permaneceu fechada nesta manhã, reconhecida pela presença do vapor escuro e pelo peso da chave enferrujada.',
  },
  {
    id: '008',
    numberLabel: '008',
    title: 'O Café Amargo',
    movementId: 'presenca_oculto',
    perspective: 'bancada',
    capacity: 'Conhecer antes de transformar',
    literaryExcerpt:
      'Antes de corrigir o que incomoda, prove o gole exatamente como chegou à xícara.',
    situation:
      'Um café escuro e intenso aguarda na Bancada sem açúcar nem disfarce. O Bode observa em silêncio.',
    gesturePrompt:
      'Na Bancada (ou neste registro), prove o café amargo puro antes de alterar suas propriedades.',
    actionLabel: 'Provar o café amargo puro',
    transformation:
      'Passado o primeiro impacto, o amargo revela notas de cedro, terra molhada e nitidez.',
    vestigeTitle: 'Paladar sem Disfarce',
    vestigeNote: 'Provar o amargo antes de modificá-lo abriu espaço para conhecer a matéria como ela é.',
  },
  {
    id: '009',
    numberLabel: '009',
    title: 'A Cadeira Vazia',
    movementId: 'presenca_oculto',
    perspective: 'sala',
    capacity: 'Disponibilizar espaço',
    literaryExcerpt:
      'Preparar um lugar sem ocupá-lo é o gesto mais discreto de hospitalidade que existe.',
    situation:
      'Na Sala, uma cadeira vazia adulta repousa ao lado da mesa enquanto o Bode serve a segunda xícara.',
    gesturePrompt:
      'Na Sala, disponibilize a Cadeira Vazia adulta junto à mesa sem obrigar ninguém a sentar-se.',
    transformation:
      'A madeira range de leve enquanto a segunda xícara esfria devagar. O espaço agora acolhe sem exigir presença.',
    vestigeTitle: 'Lugar Disponível',
    vestigeNote: 'A cadeira vazia adulta permanece à mesa, oferecendo espaço sem pressa nem posse.',
  },
  {
    id: '010',
    numberLabel: '010',
    title: 'A Voz Atrás da Porta',
    movementId: 'presenca_oculto',
    perspective: 'limiar',
    capacity: 'Escutar sem abrir nem obedecer',
    literaryExcerpt:
      'Escutar o que fala atrás da madeira não exige abrir a porta nem obedecer ao susto — exige distinguir o cansaço do comando.',
    situation:
      'Atrás da cadeira vazia, uma porta baixa fechada deixa escapar cinco sinais contidos enquanto a xícara pousada na soleira diminui em silêncio.',
    gesturePrompt:
      'Aproxime-se da porta baixa atrás da cadeira para acompanhar os cinco sinais sem forçar a tranca.',
    actionLabel: 'Escutar junto à porta baixa',
    transformation:
      'Entre o arranhão, as três falas cansadas e a última batida na madeira, a escuta sustenta a porta fechada sem confundir dor com ordem.',
    vestigeTitle: 'Escuta na Soleira',
    vestigeNote:
      'Cinco sinais foram ouvidos atrás da porta baixa fechada; a xícara na soleira baixou sem contato visível.',
  },
  {
    id: '011',
    numberLabel: '011',
    title: 'O Animal Ferido',
    movementId: 'recuperacao',
    perspective: 'mesa',
    capacity: 'Criar condições sem controlar',
    literaryExcerpt:
      'O que foi machucado não confia em quem avança depressa; confia em quem deixa água e recua um passo.',
    situation:
      'Na margem sombreada da Mesa Viva, uma presença arisca observa de longe. Luz direta demais a faz recuar.',
    gesturePrompt:
      'Na Mesa Viva, aproxime o Pano Bordô da Xícara (ou da Planta úmida) mantendo a Vela afastada ou apagada.',
    transformation:
      'Na penumbra calma, a presença aceita o abrigo de água e tecido sem precisar ser tocada ou contida.',
    vestigeTitle: 'Cuidado sem Controle',
    vestigeNote: 'Sustentar água, abrigo e distância respeitosa bastou para que a desconfiança cedesse.',
  },
  {
    id: '012',
    numberLabel: '012',
    title: 'A Raiva que Guardava o Limite',
    movementId: 'recuperacao',
    perspective: 'mesa',
    capacity: 'Estabelecer fronteiras',
    literaryExcerpt:
      'A chama que queima sem contorno destrói a sala; a chama cercada de sal define onde o calor pertence.',
    situation:
      'Com a vela acesa na Mesa Viva, um punhado de sal grosso permite desenhar uma fronteira clara ao redor do fogo.',
    gesturePrompt:
      'Na Mesa Viva, com a Vela acesa, trace o círculo de sal ao redor da chama.',
    actionLabel: 'Traçar fronteira de sal e fogo',
    transformation:
      'Um anel fino de cristais de sal envolve o castiçal de latão. A luz fica mais estável, firme e contida.',
    vestigeTitle: 'Fronteira de Sal e Fogo',
    vestigeNote: 'Sal e chama compuseram um limite claro: força firme que protege sem invadir.',
  },
  {
    id: '013',
    numberLabel: '013',
    title: 'O Primeiro Não',
    movementId: 'recuperacao',
    perspective: 'sala',
    capacity: 'Interromper uma ação',
    literaryExcerpt:
      'Nem toda transformação proposta merece acontecer. Um sino tocado na hora certa devolve o leme às mãos.',
    situation:
      'Um pequeno sino de latão repousa sobre o balcão enquanto uma mistura apressada ameaça seguir por inércia.',
    gesturePrompt:
      'Toque o Sino de Latão para interromper deliberadamente a transformação — exercendo o primeiro não.',
    actionLabel: 'Tocar o Sino de Latão',
    transformation:
      'O timbre limpo de latão percorre a sala e suspende o gesto automático. O silêncio seguinte é leve, não culpado.',
    vestigeTitle: 'O Sino da Interrupção',
    vestigeNote: 'Interromper uma ação com clareza devolveu autonomia ao ritmo da cafeteria.',
  },
  {
    id: '014',
    numberLabel: '014',
    title: 'A Marca na Xícara',
    movementId: 'recuperacao',
    perspective: 'mesa',
    capacity: 'Reorientar sem substituir',
    literaryExcerpt:
      'A lasca na borda não inutiliza a cerâmica; basta girar a xícara para beber do lado inteiro.',
    situation:
      'A xícara de cerâmica traz uma lasca antiga na borda voltada para frente. Não é preciso trocá-la por outra.',
    gesturePrompt:
      'Na Mesa Viva, selecione a Xícara Rachada e gire-a (Roda do mouse, Q/E ou botões Girar) até alinhar o lado intacto.',
    transformation:
      'A marca continua visível como parte da história da peça, mas o gesto de beber reencontra suavidade.',
    vestigeTitle: 'Reorientação sem Descarte',
    vestigeNote: 'Girar a xícara lascada preservou a história do objeto sem perder sua hospitalidade.',
  },
  {
    id: '015',
    numberLabel: '015',
    title: 'A Faca Limpa',
    movementId: 'recuperacao',
    perspective: 'mesa',
    capacity: 'Recuperar a função de uma ferramenta',
    literaryExcerpt:
      'O medo da lâmina transforma um instrumento de libertação em objeto proibido. Limpa, ela apenas corta o nó.',
    situation:
      'Uma corda áspera envolve a alça da xícara sobre a Mesa Viva, restringindo o movimento.',
    gesturePrompt:
      'Na Mesa Viva, use a faca limpa para cortar a corda que prende a xícara com um gesto preciso.',
    actionLabel: 'Libertar xícara com a faca limpa',
    transformation:
      'O nó se desfaz em um corte seco e limpo. A xícara volta a deslizar livremente sobre a madeira.',
    vestigeTitle: 'Ferramenta Recuperada',
    vestigeNote: 'A lâmina limpa libertou o que estava amarrado sem deixar ferida na madeira.',
  },
  {
    id: '016',
    numberLabel: '016',
    title: 'A Luz que Desce',
    movementId: 'descida_reacao',
    perspective: 'limiar',
    capacity: 'Transportar iluminação',
    literaryExcerpt:
      'Não é preciso iluminar o porão inteiro de uma só vez; uma lamparina basta para os primeiros degraus.',
    situation:
      'No Limiar, a escadaria de pedra desce na sombra fria. Uma lamparina de latão aguarda junto ao batente.',
    gesturePrompt:
      'No Limiar, acenda a lamparina e ilumine os primeiros degraus do porão (ou desperte o Espelho do Porão).',
    actionLabel: 'Acender a lamparina nos degraus',
    transformation:
      'Um halo âmbar percorre os primeiros degraus de pedra e acorda o reflexo prateado do Espelho do Porão.',
    vestigeTitle: 'Lamparina Portátil',
    vestigeNote: 'A luz própria desceu os primeiros degraus sem precisar apagar o mistério do porão.',
  },
  {
    id: '017',
    numberLabel: '017',
    title: 'Antes da Ordem',
    movementId: 'descida_reacao',
    perspective: 'mesa',
    capacity: 'Preservar relações sem imobilizá-las',
    literaryExcerpt:
      'O maior risco depois de compreender uma sombra é transformá-la em nova gaiola chamada ordem.',
    situation:
      'Os objetos acumulados durante todo o Portal I repousam sobre a Mesa Viva, prontos para uma disposição sua — livre e mutável.',
    gesturePrompt:
      'Na Mesa Viva, organize os objetos como desejar e consagre a mesa como espaço vivo, sem fixar regras rígidas.',
    actionLabel: 'Preservar relações em liberdade',
    transformation:
      'Um brilho sereno percorre a madeira e os objetos. O Portal I — Luz e Sombra completa-se sem fechar a cafeteria.',
    vestigeTitle: 'Portal I — Luz e Sombra',
    vestigeNote:
      'A mesa permanece viva: luz e sombra, ordem e mudança coexistem sem que nenhuma precise vencer a outra.',
  },
];

export const PORTAL1_CUP_MAP: Record<PortalCupId, PortalCupDefinition> = Object.fromEntries(
  PORTAL1_CUPS.map((cup) => [cup.id, cup])
) as Record<PortalCupId, PortalCupDefinition>;

export function getPortalCup(id: PortalCupId): PortalCupDefinition {
  return PORTAL1_CUP_MAP[id];
}

export function getMovementForCup(id: PortalCupId): PortalMovement {
  const cup = getPortalCup(id);
  return PORTAL1_MOVEMENTS.find((m) => m.id === cup.movementId) ?? PORTAL1_MOVEMENTS[0];
}

export function getNextPortalCupId(id: PortalCupId): PortalCupId | null {
  const idx = PORTAL1_CUPS.findIndex((c) => c.id === id);
  if (idx < 0 || idx >= PORTAL1_CUPS.length - 1) return null;
  return PORTAL1_CUPS[idx + 1].id;
}

/**
 * Pure evaluator checking whether the player's organic actions in the world
 * satisfy the active Xícara's playable gesture automatically.
 */
export function isCupGestureSatisfiedByWorld(
  cupId: PortalCupId,
  world: WorldState,
  snap: TableSimulationSnapshot
): boolean {
  const objs = world.tableObjects;
  const p = world.portal1;

  switch (cupId) {
    case '001':
      return p.observedSteamStairs;
    case '002':
      return (
        !objs.vela.active ||
        snap.blockedFromCandle.colher ||
        snap.blockedFromCandle.xicara ||
        snap.mirrorLit
      );
    case '003':
      return (
        world.encounter003.medoSpokenByProtagonist ||
        world.dramaturgia.medoLabeled ||
        world.savedDrinks.length > 0
      );
    case '004':
      return (
        world.encounter004.cupsCompared ||
        world.dramaturgia.sceneRuntime.scene004CupsCompared ||
        distanceBetween(objs.xicara, objs.espelho) < 210
      );
    case '005':
      return (
        world.encounter005.chalkStage === 'erased' ||
        world.encounter005.sweetenerChoice !== 'none' ||
        p.sugarCleaned
      );
    case '006':
      return (
        world.encounter006.hairlineCrackHeard ||
        (world.encounter006.cupInspected && world.encounter006.mirrorInspected) ||
        snap.manifestations.inscricao_vapor.active
      );
    case '007':
      return (
        world.encounter007.outcome !== 'none' ||
        world.encounter007.latchTested ||
        p.cellarKeyTurned ||
        world.limiarMirrorAwakened
      );
    case '008':
      return p.tastedBitterCoffee || world.encounter008.observedWithoutDrinking;
    case '009':
      return world.dramaturgia.adultChairPlaced;
    case '010':
      return p.heardDoorVoice || world.encounter010.heardEvents.length >= 5;
    case '011': {
      const clothNearCupOrPlant =
        distanceBetween(objs.pano, objs.xicara) < 175 ||
        distanceBetween(objs.pano, objs.planta) < 175;
      const candleRespectfulDistance =
        !objs.vela.active || distanceBetween(objs.vela, objs.pano) > 220;
      return clothNearCupOrPlant && candleRespectfulDistance;
    }
    case '012':
      return p.saltRingDrawn && objs.vela.active;
    case '013':
      return p.rangNoBell;
    case '014': {
      // Intact side is reached after rotating the cracked ceramic cup noticeably away from 0 deg
      const norm = ((objs.xicara.angle % 360) + 360) % 360;
      return norm >= 45 && norm <= 315;
    }
    case '015':
      return p.ropeCut;
    case '016':
      return p.lanternLitOnStairs || world.limiarMirrorAwakened;
    case '017':
      return p.tableReorganizedFreely;
    default:
      return false;
  }
}

/**
 * Pure helper to mark a Portal I cup as completed (idempotent), conserving its vestige.
 */
export function markPortalCupCompleted(
  world: WorldState,
  cupId: PortalCupId
): WorldState {
  if (world.portal1.completedCups.includes(cupId)) {
    return world;
  }
  const cup = getPortalCup(cupId);
  return {
    ...world,
    lastObservation: cup.transformation,
    portal1: {
      ...world.portal1,
      completedCups: [...world.portal1.completedCups, cupId],
      lastCompletedCupId: cupId,
    },
  };
}
