import { getEpisode, getNextEpisodeId } from './dramaturgia';
import { prepareMorningVisitState, canEnterRuptura1Chamber } from './scenes';
import { CameraFraming, EpisodeId, WorldState } from './types';

export interface AuthoredReturnOpening {
  episodeId: EpisodeId;
  initialFraming: CameraFraming;
  startsInWideHall: boolean;
  focalMotivation: string;
}

export interface VisitDepartureScript {
  completedEpisodeId: EpisodeId;
  nextEpisodeId: EpisodeId | null;
  farewellHeading: string;
  bodeFarewellLines: string[];
  bodeFarewellObservation: string;
  intervalHeading: string;
  intervalProse: string[];
  continuityTraces: string[];
  returnButtonLabel: string | null;
}

/**
 * Authored contextual return framing per morning visit (never random, never forcing
 * repetition of the entire first arrival sequence on visits 2 and 3).
 */
export function getAuthoredReturnOpening(episodeId: EpisodeId): AuthoredReturnOpening {
  switch (episodeId) {
    case '001':
      return {
        episodeId: '001',
        initialFraming: 'plano_amplo',
        startsInWideHall: true,
        focalMotivation: 'Estabelecimento arquitetônico do salão inteiro com o Bode ao balcão.',
      };
    case '002':
      return {
        episodeId: '002',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A familiaridade da cafeteria transformada pela luminária excessivamente branca enquanto o Bode pole a colher de prata.',
      };
    case '003':
      return {
        episodeId: '003',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A sala discretamente mais próxima, com o quadro negro fosco e os frascos escuros sem rótulo na prateleira.',
      };
    default:
      return {
        episodeId,
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'Retorno à mesa conhecida na continuidade da Nigredo.',
      };
  }
}

/**
 * True ONLY after the active morning's legitimate narrative closure has occurred.
 * Changing perspective or lingering NEVER bypasses this check.
 */
export function canDepartCurrentVisit(world: WorldState): boolean {
  const activeId = world.dramaturgia.activeEpisodeId;
  return world.dramaturgia.completedEpisodes.includes(activeId);
}

/**
 * Resolves the next available visit in this consolidation sequence without expanding
 * beyond 003 prematurely unless the player is already further along in the campaign.
 */
export function resolveNextAvailableMorning(world: WorldState): EpisodeId | null {
  const activeId = world.dramaturgia.activeEpisodeId;
  if (!world.dramaturgia.completedEpisodes.includes(activeId)) {
    return null;
  }
  if (activeId === '001') return '002';
  if (activeId === '002') return '003';
  if (activeId === '003') return null; // Consolidation vertical slice rests after Third Morning; 004+ remain preserved in Sandbox/Portal Map
  const nextEp = getNextEpisodeId(activeId);
  if (!nextEp) return null;
  if (nextEp === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return null;
  }
  return nextEp;
}

/**
 * Voluntary departure from the café after a completed morning.
 * Preserves the completed visit, records `phase: 'departed'` and `pendingNextEpisodeId`,
 * and NEVER auto-starts the next morning!
 */
export function departCurrentVisit(world: WorldState): WorldState {
  if (!canDepartCurrentVisit(world)) {
    return world;
  }
  const nextEp = resolveNextAvailableMorning(world);
  return {
    ...world,
    visit: {
      ...world.visit,
      episodeId: world.dramaturgia.activeEpisodeId,
      phase: 'departed',
      lingeredAfterConclusion: true,
      pendingNextEpisodeId: nextEp,
      farewellCompleted: false,
    },
  };
}

/**
 * Completes the brief farewell beat inside the café and steps into the rainy street temporal interval.
 * Saving in this state preserves `pendingNextEpisodeId` so reloading returns to the interval without auto-starting!
 */
export function completeFarewellToInterval(world: WorldState): WorldState {
  if (world.visit.phase !== 'departed') {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      farewellCompleted: true,
    },
  };
}

/**
 * If the player chooses to remain a little longer during the farewell beat,
 * returns seamlessly to the exact same visit in `lingering` phase without losing any trace.
 */
export function returnToSameVisitFromFarewell(world: WorldState): WorldState {
  if (world.visit.phase !== 'departed') {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      phase: 'lingering',
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
  };
}

/**
 * Starts the next morning visit ONCE and ONLY ONCE from the departed temporal interval,
 * strictly after the previous episode's legitimate completion.
 */
export function beginNextVisitFromInterval(world: WorldState): WorldState {
  const activeId = world.dramaturgia.activeEpisodeId;
  const nextEpId = world.visit.pendingNextEpisodeId;
  if (
    world.visit.phase !== 'departed' ||
    !nextEpId ||
    !world.dramaturgia.completedEpisodes.includes(activeId)
  ) {
    return world;
  }
  if (nextEpId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return world;
  }

  const prepared = prepareMorningVisitState(world, nextEpId);
  return {
    ...prepared,
    visit: {
      visitNumber: world.visit.visitNumber + 1,
      episodeId: nextEpId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
  };
}

/**
 * Builds authored, literary departure & temporal interval copy grounded strictly in lived world traces.
 * Zero scores, zero mission-complete summaries, zero artificial real-time waiting.
 */
export function getVisitDepartureScript(world: WorldState): VisitDepartureScript {
  const activeId = world.dramaturgia.activeEpisodeId;
  const nextEpisodeId = world.visit.pendingNextEpisodeId;
  const rt = world.dramaturgia.sceneRuntime;

  const traces: string[] = [];
  if (rt.cellarDoorDiscovered) {
    traces.push('A porta estreita do porão permanece entreaberta no fundo do salão.');
  }
  if (world.preferences.refusedFirstCoffeeInitially && !world.encounter001.coffeeServedInEncounter) {
    traces.push('O Bode guarda na memória que você preferiu atravessar a primeira manhã sem café.');
  } else if (rt.scene001FirstCoffeeServed) {
    traces.push('O calor discreto da primeira xícara ficou assentado na madeira escura.');
  }
  if (rt.clothStained) {
    traces.push('O pano bordô conserva a mancha escura deixada sob a luminária branca.');
  }
  if (world.dramaturgia.medoLabeled || rt.scene003MedoNamed) {
    traces.push('O frasco escuro repousa na prateleira com o rótulo “Medo” escrito à mão.');
  }

  if (activeId === '001') {
    const refusedCoffee =
      world.preferences.refusedFirstCoffeeInitially && !world.encounter001.coffeeServedInEncounter;
    return {
      completedEpisodeId: '001',
      nextEpisodeId,
      farewellHeading: 'Despedida da Primeira Manhã',
      bodeFarewellObservation:
        'O Bode acompanha seu levantar com um gesto lento de cabeça. Ao fundo, a porta estreita continua exatamente onde você a viu.',
      bodeFarewellLines: refusedCoffee
        ? [
            '— Vá sem pressa. A mesa não fecha atrás de quem sai.',
            '— Quando quiser voltar, talvez o café já faça mais sentido.',
          ]
        : [
            '— A porta lá atrás não vai desaparecer enquanto você estiver na rua.',
            '— Volte quando a manhã pedir outro gole.',
          ],
      intervalHeading: 'Entre a Primeira e a Segunda Manhã',
      intervalProse: [
        'A madeira antiga fecha-se atrás de você e devolve o rumor frio da chuva nas calçadas.',
        'Os dias seguem seu curso fora dali, mas a lembrança da escada no vapor e da fresta ao fundo não se apaga. Na manhã seguinte, quando seus passos o trazem de volta à esquina sem placa, uma claridade excessivamente branca atravessa o vidro da cafeteria.',
      ],
      continuityTraces: traces,
      returnButtonLabel: nextEpisodeId ? 'Retornar na Segunda Manhã (Xícara 002)' : null,
    };
  }

  if (activeId === '002') {
    return {
      completedEpisodeId: '002',
      nextEpisodeId,
      farewellHeading: 'Despedida da Segunda Manhã',
      bodeFarewellObservation:
        'Sobre o carvalho, o pano bordô manchado permanece dobrado ao lado da colher de prata, agora sem exagero no brilho.',
      bodeFarewellLines: [
        '— Deixe o pano aí mesmo. Mancha honesta serve melhor do que linho intocado.',
        '— Até a próxima manhã. A casa continua quieta por aqui.',
      ],
      intervalHeading: 'Entre a Segunda e a Terceira Manhã',
      intervalProse: [
        'Você sai outra vez para o ar úmido da rua, levando nos olhos a diferença entre o brilho que esconde e a luz que revela.',
        'Quando retorna na terceira manhã, a cafeteria parece discretamente menor — mais próxima da mesa, como se as paredes tivessem escutado em silêncio. Atrás do balcão, um quadro negro fosco e frascos escuros sem rótulo aguardam em fileira.',
      ],
      continuityTraces: traces,
      returnButtonLabel: nextEpisodeId ? 'Retornar na Terceira Manhã (Xícara 003)' : null,
    };
  }

  if (activeId === '003') {
    return {
      completedEpisodeId: '003',
      nextEpisodeId: null,
      farewellHeading: 'Despedida da Terceira Manhã',
      bodeFarewellObservation:
        'Na prateleira atrás do Bode, o frasco escuro com o rótulo “Medo” ocupa apenas o tamanho real do vidro. A porta ao fundo desenha-se com nitidez.',
      bodeFarewellLines: [
        '— Agora o que estava no escuro tem nome e lugar. Não precisa ir embora com você na mão.',
        '— A cafeteria continua aberta quando quiser voltar a sentar.',
      ],
      intervalHeading: 'Repouso após as Três Primeiras Manhãs',
      intervalProse: [
        'A chuva continua mansa na esquina sem placa. As três primeiras manhãs da Nigredo foram vividas e conservam seus vestígios intactos dentro da casa.',
        'Você pode encerrar a sessão por hoje ou voltar à cafeteria quando desejar permanecer à mesa.',
      ],
      continuityTraces: traces,
      returnButtonLabel: null,
    };
  }

  const ep = getEpisode(activeId);
  const nextEp = nextEpisodeId ? getEpisode(nextEpisodeId) : null;
  return {
    completedEpisodeId: activeId,
    nextEpisodeId,
    farewellHeading: `Despedida — ${ep.codeLabel}`,
    bodeFarewellObservation: 'O Bode inclina levemente a cabeça enquanto a porta de madeira se entreabre para a rua.',
    bodeFarewellLines: [
      '— A cafeteria não fecha enquanto houver o que escutar.',
      '— Volte no seu ritmo.',
    ],
    intervalHeading: 'Intervalo na Nigredo',
    intervalProse: [
      'A chuva lava a calçada diante da porta sem placa enquanto o tempo passa entre uma visita e outra.',
    ],
    continuityTraces: traces,
    returnButtonLabel: nextEp ? `Retornar para ${nextEp.codeLabel} — ${nextEp.title}` : null,
  };
}
