import { getEpisode, markEpisodeCompleted } from './dramaturgia';
import { createCoffeeDrink } from './simulation';
import { EpisodeId, JarId, PerspectiveId, WorldState } from './types';

export interface SceneGestureCheck {
  id: string;
  label: string;
  done: (world: WorldState) => boolean;
}

export interface SceneBlueprint {
  episodeId: EpisodeId;
  perspective: PerspectiveId;
  initialConditions: string[];
  participatingObjects: string[];
  gestures: SceneGestureCheck[];
  manifestations: string[];
  contextualDialogues: { speaker: string; text: string }[];
  persistentConsequences: string[];
  contemplativeBeats: string[];
}

export interface ApothecaryJarDefinition {
  id: JarId;
  shelfLabel: string;
  labeledName: string;
  glassTint: string;
  sensoryManifestation: string;
  whisper: string;
  revealsMedo?: boolean;
}

export const APOTHECARY_JARS: readonly ApothecaryJarDefinition[] = [
  {
    id: 'cinza_umida',
    shelfLabel: 'Frasco I · Sem rótulo',
    labeledName: 'Cinza Úmida',
    glassTint: '#3a342e',
    sensoryManifestation:
      'Ao retirar a rolha de cortiça, sobe cheiro de pedra lavada por chuva fina. Um grão mineral repousa no fundo.',
    whisper: 'O quadro negro continua escuro.',
  },
  {
    id: 'raiz_fria',
    shelfLabel: 'Frasco II · Sem rótulo',
    labeledName: 'Raiz Fria',
    glassTint: '#2b3228',
    sensoryManifestation:
      'O vidro gelado exala terra de porão e casca de árvore úmida. Um leve tremor percorre os dedos.',
    whisper: 'O giz apagado parece vibrar quase imperceptivelmente.',
  },
  {
    id: 'medo_escuro',
    shelfLabel: 'Frasco III · Escuro, sem rótulo',
    labeledName: 'Medo',
    glassTint: '#171418',
    sensoryManifestation:
      'Um fio de fumaça fria escapa do gargalo escuro. No quadro negro atrás da bancada, letras de giz emergem sozinhas: “MEDO”.',
    whisper: 'O Bode estende uma etiqueta em branco e um lápis — sem pressa e sem julgamento.',
    revealsMedo: true,
  },
  {
    id: 'cedro_antigo',
    shelfLabel: 'Frasco IV · Sem rótulo',
    labeledName: 'Cedro Antigo',
    glassTint: '#3b281c',
    sensoryManifestation:
      'Aroma seco de prateleiras antigas e madeira guardada no escuro. Aquece a respiração sem esconder o frio lá fora.',
    whisper: 'A rolha volta ao lugar com um estalo calmo.',
  },
];

export const DEEP_SCENES: Partial<Record<EpisodeId, SceneBlueprint>> = {
  '001': {
    episodeId: '001',
    perspective: 'sala',
    initialConditions: [
      'Rua chuvosa diante da fachada sem placa; luz âmbar vaza pela porta entreaberta.',
      'O Bode aguarda na Sala junto ao balcão de madeira escura.',
      'A porta estreita do porão ainda não é percebida até o vapor da primeira xícara desenhá-la.',
    ],
    participatingObjects: ['Porta sem placa', 'O Bode', 'Xícara Rachada', 'Vapor quente', 'Porta estreita ao fundo'],
    gestures: [
      {
        id: 'arrive_from_rain',
        label: 'Atravessar a rua chuvosa e entrar pela porta sem placa',
        done: (w) => w.dramaturgia.sceneRuntime.arrivedFromRain,
      },
      {
        id: 'meet_bode_coffee',
        label: 'Encontrar o Bode e receber o primeiro café',
        done: (w) =>
          w.hasMetBode &&
          (w.dramaturgia.sceneRuntime.scene001FirstCoffeeServed || w.currentDrink !== null),
      },
      {
        id: 'observe_steam_stairs',
        label: 'Observar na Mesa Viva o vapor desenhar degraus estreitos',
        done: (w) => w.dramaturgia.sceneRuntime.scene001SteamStairsObserved || w.portal1.observedSteamStairs,
      },
      {
        id: 'discover_cellar_door',
        label: 'Perceber na Sala a porta estreita revelada ao fundo',
        done: (w) => w.dramaturgia.sceneRuntime.cellarDoorDiscovered,
      },
    ],
    manifestations: [
      'Fio ascendente de vapor que assume por instantes o contorno de degraus estreitos.',
      'Fresta de luz mineral e corrente fria revelando a porta estreita ao fundo da Sala.',
    ],
    contextualDialogues: [
      {
        speaker: 'O Bode',
        text: '— Não há placa lá fora porque quem precisa encontrar esta porta não lê letreiros. Sente-se. O primeiro café já está quente.',
      },
      {
        speaker: 'O Bode',
        text: '— Sou aquilo que você aprendeu a temer antes de conhecer. Olhe para onde o vapor sobe na mesa — e depois olhe novamente para o fundo da sala.',
      },
    ],
    persistentConsequences: [
      'Chegada registrada; primeiro café servido na Xícara Rachada.',
      'Porta estreita do porão descoberta e acessível como ponto de observação no Limiar.',
    ],
    contemplativeBeats: [
      'Lá fora, a chuva escorre pelo calçamento escuro diante de uma porta de madeira sem placa. Você empurra a folha úmida e entra no calor baixo da cafeteria.',
      'O Bode ergue os olhos por cima do balcão sem perguntar seu nome. Ele pousa uma xícara rachada e fumegante à sua frente: “Sou aquilo que você aprendeu a temer antes de conhecer.”',
      'Sobre a madeira da mesa, o vapor quente sobe devagar e desenha, por alguns segundos nítidos, a silhueta de degraus estreitos apontando para o fundo da sala.',
      'Ao erguer o olhar para a parede dos fundos, você enfim distingue a porta estreita do porão — silenciosa, reconhecida, ainda sem exigir descida.',
    ],
  },

  '002': {
    episodeId: '002',
    perspective: 'mesa',
    initialConditions: [
      'Uma lâmpada branca excessiva incide diretamente sobre a Mesa Viva, ofuscando contrastes.',
      'A superfície escura do café devolve um rosto sereno; a colher polida devolve um sorriso tenso.',
      'O Pano Bordô e a Vela estão ao alcance para filtrar ou reduzir o brilho.',
    ],
    participatingObjects: ['Lâmpada excessiva', 'Colher de Prata', 'Xícara Rachada', 'Pano Bordô', 'Vela de Cera'],
    gestures: [
      {
        id: 'inspect_spoon_002',
        label: 'Girar e examinar a Colher de Prata sob o brilho excessivo',
        done: (w) => w.dramaturgia.sceneRuntime.scene002SpoonInspected,
      },
      {
        id: 'filter_glare_002',
        label: 'Filtrar a luz excessiva com o Pano Bordô ou reduzir a iluminação',
        done: (w) => w.dramaturgia.sceneRuntime.scene002GlareFiltered,
      },
      {
        id: 'compare_reflections_002',
        label: 'Distinguir o rosto no café e o reflexo honesto na prata após filtrar a luz',
        done: (w) => w.dramaturgia.sceneRuntime.scene002ReflectionsCompared,
      },
    ],
    manifestations: [
      'Reflexo divergente: serenidade imóvel no café versus sorriso rígido na prata polida.',
      'Ao filtrar a claridade excessiva, o reflexo perde a rigidez e o Pano Bordô conserva uma mancha escura.',
    ],
    contextualDialogues: [
      {
        speaker: 'O Bode',
        text: '— Máscara também brilha quando está bem polida. Vire a colher na luz branca e veja se o rosto que sorri nela é o mesmo que repousa no café.',
      },
      {
        speaker: 'O Bode',
        text: '— Luz demais não esclarece; apenas obriga a superfície a posar. Use o pano para diminuir o clarão.',
      },
    ],
    persistentConsequences: [
      'Pano Bordô conserva mancha escura de filtragem, visível nas cenas seguintes.',
      'Contraste filtrado registrado como descoberta permanente para 006 e 016.',
    ],
    contemplativeBeats: [
      'Uma luz branca excessiva cai sobre a mesa, deixando a prata da colher quase ofuscante. O Bode observa sem tocar nos objetos: “Máscara também brilha quando está bem polida.”',
      'Você inclina a colher devagar: na superfície escura do café há um rosto quieto e cansado; na curvatura polida da prata, um sorriso tenso insiste em parecer intacto.',
      'O Pano Bordô é estendido contra o clarão excessivo. A claridade cede lugar a uma penumbra respirável — e o sorriso rígido dissolve-se no metal, deixando apenas o rosto real.',
      'O pano guarda uma marca escura na trama. Nada foi acusado; apenas a diferença entre brilho e clareza ficou visível.',
    ],
  },

  '003': {
    episodeId: '003',
    perspective: 'bancada',
    initialConditions: [
      'Quatro frascos escuros sem rótulo alinham-se na prateleira da Bancada diante do quadro negro apagado.',
      'O giz antigo ainda deixa marcas quase invisíveis na ardósia.',
      'A Xícara Rachada aguarda ao lado do bule de cobre.',
    ],
    participatingObjects: ['Frascos escuros sem rótulo', 'Quadro negro apagado', 'Etiqueta e lápis', 'Xícara Rachada'],
    gestures: [
      {
        id: 'open_jars_003',
        label: 'Abrir frascos na prateleira e sentir suas manifestações',
        done: (w) => w.dramaturgia.sceneRuntime.scene003OpenedJars.length >= 1,
      },
      {
        id: 'reveal_medo_chalk',
        label: 'Abrir o frasco escuro que faz “Medo” reaparecer no quadro negro',
        done: (w) => w.dramaturgia.sceneRuntime.scene003ChalkMedoVisible,
      },
      {
        id: 'label_medo_jar',
        label: 'Atribuir o rótulo “Medo” ao frasco e registrá-lo sem julgamento',
        done: (w) => w.dramaturgia.sceneRuntime.scene003MedoNamed && w.dramaturgia.medoLabeled,
      },
    ],
    manifestations: [
      'Aromas e vapores sutis ao destampar cada frasco de vidro escuro.',
      'A palavra “MEDO” reaparecendo em traço de giz no quadro negro ao abrir o terceiro frasco.',
    ],
    contextualDialogues: [
      {
        speaker: 'O Bode',
        text: '— Enquanto um frasco fica sem nome, o cheiro dele se mistura com toda a prateleira. Abra devagar. Veja o que sobe.',
      },
      {
        speaker: 'O Bode',
        text: '— Então alguma coisa em você vai parar de usar máscara para ser ouvida. Cole a etiqueta sem pedir desculpas ao vidro.',
      },
    ],
    persistentConsequences: [
      'Frasco etiquetado como “Medo” permanece visível na Bancada e na prateleira do porão.',
      'A palavra “Medo” segue legível no quadro negro; reaparece em 016, 017 e Ruptura I.',
    ],
    contemplativeBeats: [
      'Diante da Bancada, quatro frascos escuros sem rótulo refletem a penumbra. Atrás deles, o quadro negro parece limpo, exceto por marcas gastas de giz apagado.',
      'Ao destampar os vidros, cheiros de pedra molhada e raiz fria sobem em silêncio. Quando a rolha do frasco mais escuro cede, um vapor frio atravessa o balcão.',
      'Sem nenhuma mão tocá-lo, o quadro negro deixa reaparecer em giz claro uma única palavra: MEDO.',
      'O Bode pousa a etiqueta escrita à mão sobre o vidro escuro: “Então alguma coisa em você vai parar de usar máscara para ser ouvida.” O frasco nomeado volta à prateleira, e a porta ao fundo ganha nitidez.',
    ],
  },
};

export function getSceneBlueprint(id: EpisodeId): SceneBlueprint | null {
  return DEEP_SCENES[id] ?? null;
}

export function getContemplativeBeats(id: EpisodeId): string[] {
  const deep = DEEP_SCENES[id];
  if (deep) return deep.contemplativeBeats;
  const ep = getEpisode(id);
  return [
    `${ep.codeLabel} — ${ep.title}. ${ep.situation}`,
    `“${ep.originalQuote}” — você permanece em silêncio e acompanha o gesto da cena sem pressa.`,
    `${ep.outcome}`,
  ];
}

// ─── Pure In-Scene State Transitions for 001, 002, 003 ────────────────────

export function completeArrivalFromRain(world: WorldState): WorldState {
  if (world.dramaturgia.sceneRuntime.arrivedFromRain) return world;
  return {
    ...world,
    perspective: 'sala',
    lastObservation:
      'Você empurra a porta de madeira sem placa. A chuva fica abafada lá fora; o cheiro de café recém-passado enche a penumbra.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
      },
    },
  };
}

export function receiveFirstCoffeeFromBode(world: WorldState): WorldState {
  const firstDrink =
    world.currentDrink ??
    createCoffeeDrink({
      grain: 'meia_noite',
      aroma: 'cedro_fumaca',
      method: 'bule_cobre',
      customName: 'Primeiro Café da Noite',
    });

  return {
    ...world,
    hasMetBode: true,
    currentDrink: firstDrink,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        fill: Math.max(0.88, world.tableObjects.xicara.fill),
        heat: Math.max(0.94, world.tableObjects.xicara.heat),
        active: true,
      },
    },
    lastObservation:
      'O Bode serve a primeira xícara fumegante. Na Mesa Viva, o vapor sobe desenhando formas lentas no ar.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: true,
      },
    },
  };
}

export function observeSteamStairsInScene001(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  if (rt.scene001SteamStairsObserved) return world;
  const next: WorldState = {
    ...world,
    portal1: {
      ...world.portal1,
      observedSteamStairs: true,
    },
    lastObservation:
      'O vapor quente da xícara desenha degraus estreitos no ar escuro, apontando para o fundo da Sala.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: true,
        scene001SteamStairsObserved: true,
      },
    },
  };
  if (next.dramaturgia.sceneRuntime.cellarDoorDiscovered) {
    return markEpisodeCompleted(next, '001', 'lived_001', undefined, 'realized');
  }
  return next;
}

export function discoverCellarDoorInScene001(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  const next: WorldState = {
    ...world,
    portal1: {
      ...world.portal1,
      observedSteamStairs: true,
    },
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: true,
        scene001SteamStairsObserved: true,
        cellarDoorDiscovered: true,
      },
    },
  };
  return markEpisodeCompleted(
    next,
    '001',
    'door_discovered',
    'Entre a penumbra da parede dos fundos, você distingue enfim a porta estreita do porão. Ela não pede pressa — apenas foi vista.',
    'realized'
  );
}

export function inspectSpoonInScene002(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  const next: WorldState = {
    ...world,
    lastObservation: rt.scene002GlareFiltered
      ? 'Na penumbra filtrada, o sorriso tenso cedeu na prata. O reflexo da colher e o do café enfim respiram juntos.'
      : 'Sob a luz branca forte, o café mostra um rosto sereno — mas a colher polida devolve um sorriso tenso e rígido.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        scene002SpoonInspected: true,
      },
    },
  };
  return next;
}

export function filterGlareInScene002(world: WorldState, method: 'cloth' | 'candle'): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  const next: WorldState = {
    ...world,
    tableObjects:
      method === 'cloth'
        ? {
            ...world.tableObjects,
            pano: { ...world.tableObjects.pano, active: true },
          }
        : {
            ...world.tableObjects,
            vela: { ...world.tableObjects.vela, active: false },
          },
    lastObservation:
      method === 'cloth'
        ? 'O Pano Bordô filtra o clarão branco e absorve uma mancha escura. O brilho excessivo cede lugar ao contraste real.'
        : 'Com a chama reduzida e o clarão quebrado, os reflexos deixam de ofuscar a madeira.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        scene002GlareActive: false,
        scene002GlareFiltered: true,
        clothStained: true,
      },
    },
  };
  return next;
}

export function compareReflectionsInScene002(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  const next: WorldState = {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        scene002SpoonInspected: true,
        scene002GlareFiltered: true,
        scene002GlareActive: false,
        scene002ReflectionsCompared: true,
        clothStained: true,
      },
    },
  };
  return markEpisodeCompleted(
    next,
    '002',
    'reflections_compared',
    'Com o brilho filtrado, você compara o rosto no café e na prata sem máscara: a diferença entre polidez e presença fica nítida.',
    'realized'
  );
}

export function openApothecaryJarInScene003(world: WorldState, jarId: JarId): WorldState {
  const jar = APOTHECARY_JARS.find((j) => j.id === jarId);
  if (!jar) return world;
  const rt = world.dramaturgia.sceneRuntime;
  const opened = rt.scene003OpenedJars.includes(jarId)
    ? rt.scene003OpenedJars
    : [...rt.scene003OpenedJars, jarId];

  return {
    ...world,
    lastObservation: jar.sensoryManifestation,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...rt,
        scene003OpenedJars: opened,
        scene003ChalkMedoVisible: rt.scene003ChalkMedoVisible || Boolean(jar.revealsMedo),
      },
    },
  };
}

export function labelMedoJarInScene003(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  const opened = rt.scene003OpenedJars.includes('medo_escuro')
    ? rt.scene003OpenedJars
    : ([...rt.scene003OpenedJars, 'medo_escuro'] as JarId[]);

  const next: WorldState = {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      medoLabeled: true,
      sceneRuntime: {
        ...rt,
        scene003OpenedJars: opened,
        scene003ChalkMedoVisible: true,
        scene003MedoNamed: true,
      },
    },
  };
  return markEpisodeCompleted(
    next,
    '003',
    'medo_named_in_scene',
    'A etiqueta escrita à mão repousa no frasco escuro: “Medo”. A palavra permanece no quadro negro sem julgamento, e a porta ao fundo ganha nitidez.',
    'realized'
  );
}

// ─── Contemplative Mode ("Observar em silêncio") ──────────────────────────

export function beginContemplativeScene(world: WorldState, id: EpisodeId): WorldState {
  const beats = getContemplativeBeats(id);
  return {
    ...world,
    perspective: getEpisode(id).perspective,
    lastObservation: beats[0] ?? getEpisode(id).situation,
    dramaturgia: {
      ...world.dramaturgia,
      activeEpisodeId: id,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        contemplativeActive: true,
        contemplativeEpisodeId: id,
        contemplativeBeatIndex: 0,
      },
    },
  };
}

/**
 * Applies indispensable narrative facts & persistent vestiges when an episode is
 * concluded through contemplative observation, while clearly recording 'observed'.
 */
function applyIndispensableFactsForObserved(world: WorldState, id: EpisodeId): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  switch (id) {
    case '001':
      return {
        ...world,
        hasMetBode: true,
        portal1: { ...world.portal1, observedSteamStairs: true },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...rt,
            arrivedFromRain: true,
            scene001FirstCoffeeServed: true,
            scene001SteamStairsObserved: true,
            cellarDoorDiscovered: true,
          },
        },
      };
    case '002':
      return {
        ...world,
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...rt,
            scene002GlareActive: false,
            scene002GlareFiltered: true,
            clothStained: true,
          },
        },
      };
    case '003':
      return {
        ...world,
        dramaturgia: {
          ...world.dramaturgia,
          medoLabeled: true,
          sceneRuntime: {
            ...rt,
            scene003ChalkMedoVisible: true,
            scene003MedoNamed: true,
          },
        },
      };
    case 'ruptura_1':
      return {
        ...world,
        limiarMirrorAwakened: true,
        dramaturgia: {
          ...world.dramaturgia,
          ruptura1Uncovered: true,
          ruptura1ChosenObject: world.dramaturgia.ruptura1ChosenObject ?? 'silencio',
        },
      };
    case 'ruptura_2':
      return {
        ...world,
        dramaturgia: {
          ...world.dramaturgia,
          ruptura2Seated: true,
          cadeiraPequenaSideways: true,
        },
      };
    default:
      return world;
  }
}

export function advanceContemplativeScene(world: WorldState): WorldState {
  const rt = world.dramaturgia.sceneRuntime;
  if (!rt.contemplativeActive || !rt.contemplativeEpisodeId) return world;

  const id = rt.contemplativeEpisodeId;
  const beats = getContemplativeBeats(id);
  const nextIdx = rt.contemplativeBeatIndex + 1;

  if (nextIdx < beats.length) {
    return {
      ...world,
      lastObservation: beats[nextIdx],
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...rt,
          contemplativeBeatIndex: nextIdx,
        },
      },
    };
  }

  // Final beat finished: preserve indispensable narrative facts and mark as 'observed' (NOT 'realized')
  const withFacts = applyIndispensableFactsForObserved(world, id);
  const closed: WorldState = {
    ...withFacts,
    dramaturgia: {
      ...withFacts.dramaturgia,
      sceneRuntime: {
        ...withFacts.dramaturgia.sceneRuntime,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
  };
  const ep = getEpisode(id);
  return markEpisodeCompleted(
    closed,
    id,
    'observed',
    `Você contemplou ${ep.codeLabel} em silêncio. ${ep.outcome}`,
    'observed'
  );
}
