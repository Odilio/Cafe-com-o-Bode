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
 * Changing perspective, lingering, or raw completedEpisodes flags without lived events NEVER bypass this check.
 */
export function canDepartCurrentVisit(world: WorldState): boolean {
  const activeId = world.dramaturgia.activeEpisodeId;
  if (!world.dramaturgia.completedEpisodes.includes(activeId)) {
    return false;
  }
  const rt = world.dramaturgia.sceneRuntime;
  const outcome = rt.episodeOutcomes[activeId];
  if (outcome === 'observed') {
    return true;
  }
  if (activeId === '001') {
    return (
      (world.encounter001.conversationFinished && rt.cellarDoorDiscovered) ||
      (rt.scene001SteamStairsObserved && rt.cellarDoorDiscovered)
    );
  }
  if (activeId === '002') {
    return (
      (world.encounter002.conversationFinished &&
        rt.scene002GlareFiltered &&
        rt.scene002ReflectionsCompared) ||
      (rt.scene002SpoonInspected && rt.scene002GlareFiltered && rt.scene002ReflectionsCompared)
    );
  }
  if (activeId === '003') {
    return (
      (world.encounter003.conversationFinished && world.encounter003.medoSpokenByProtagonist) ||
      (rt.scene003OpenedJars.includes('medo_escuro') &&
        rt.scene003ChalkMedoVisible &&
        rt.scene003MedoNamed &&
        world.dramaturgia.medoLabeled)
    );
  }
  return true;
}

/**
 * Resolves the next available morning/episode in continuous campaign order without artificially stopping after 003.
 */
export function resolveNextAvailableMorning(world: WorldState): EpisodeId | null {
  const activeId = world.dramaturgia.activeEpisodeId;
  if (!canDepartCurrentVisit(world)) {
    return null;
  }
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
 * strictly after the previous episode's legitimate completion AND after the farewell beat (`farewellCompleted === true`).
 * Applies `getAuthoredReturnOpening(nextEpId)` as the single source of truth for initial camera framing.
 */
export function beginNextVisitFromInterval(world: WorldState): WorldState {
  const nextEpId = world.visit.pendingNextEpisodeId;
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    !nextEpId ||
    !canDepartCurrentVisit(world)
  ) {
    return world;
  }
  if (nextEpId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return world;
  }

  const authoredOpening = getAuthoredReturnOpening(nextEpId);
  const prepared = prepareMorningVisitState(world, nextEpId, authoredOpening.initialFraming);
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
 * Builds understated, everyday farewell cues and a brief purely sensory street interval.
 * Zero philosophical farewell speeches, zero spoilers anticipating the next xícara,
 * zero summary lists of traces (traces are perceived directly inside the café upon returning).
 */
export function getVisitDepartureScript(world: WorldState): VisitDepartureScript {
  const activeId = world.dramaturgia.activeEpisodeId;
  const nextEpisodeId = world.visit.pendingNextEpisodeId;

  const returnLabel = nextEpisodeId ? 'Voltar à cafeteria' : null;

  if (activeId === '001') {
    const refusedCoffee =
      world.preferences.refusedFirstCoffeeInitially && !world.encounter001.coffeeServedInEncounter;
    return {
      completedEpisodeId: '001',
      nextEpisodeId,
      farewellHeading: 'Saída da cafeteria',
      bodeFarewellObservation: refusedCoffee
        ? 'O Bode recolhe o pires ainda seco e apenas acena devagar enquanto você se levanta.'
        : 'O Bode recolhe a xícara devagar e apenas acena com a cabeça enquanto você se levanta.',
      bodeFarewellLines: refusedCoffee ? ['— Vá com cuidado.'] : ['— Até outra manhã.'],
      intervalHeading: 'Lá fora, na chuva',
      intervalProse: [
        'A porta de madeira fecha-se devagar. Lá fora, a chuva segue mansa sobre a calçada enquanto a luz da rua muda aos poucos.',
      ],
      continuityTraces: [],
      returnButtonLabel: returnLabel,
    };
  }

  if (activeId === '002') {
    return {
      completedEpisodeId: '002',
      nextEpisodeId,
      farewellHeading: 'Saída da cafeteria',
      bodeFarewellObservation:
        'O Bode dobra o pano junto ao pires e guarda a colher de prata em silêncio.',
      bodeFarewellLines: ['— Até logo.'],
      intervalHeading: 'Lá fora, na chuva',
      intervalProse: [
        'A porta bate baixo atrás de você. A garoa limpa o vidro da esquina e o ar frio da rua toma conta da manhã.',
      ],
      continuityTraces: [],
      returnButtonLabel: returnLabel,
    };
  }

  if (activeId === '003') {
    return {
      completedEpisodeId: '003',
      nextEpisodeId,
      farewellHeading: 'Saída da cafeteria',
      bodeFarewellObservation:
        'O Bode ajusta a rolha do frasco, coloca-o na prateleira e inclina a cabeça em silêncio.',
      bodeFarewellLines: ['— A porta continua aqui.'],
      intervalHeading: 'Lá fora, na chuva',
      intervalProse: [
        'Você sai outra vez para a calçada úmida. A chuva cai sem pressa diante da porta fechada.',
      ],
      continuityTraces: [],
      returnButtonLabel: returnLabel,
    };
  }

  const ep = getEpisode(activeId);
  return {
    completedEpisodeId: activeId,
    nextEpisodeId,
    farewellHeading: `Saída — ${ep.codeLabel}`,
    bodeFarewellObservation:
      'O Bode recolhe o bule e acompanha sua saída com um aceno breve.',
    bodeFarewellLines: ['— Até a próxima.'],
    intervalHeading: 'Lá fora, na chuva',
    intervalProse: [
      'A porta fecha-se com calma atrás de você. A chuva segue pela rua vazia diante da esquina sem placa.',
    ],
    continuityTraces: [],
    returnButtonLabel: returnLabel,
  };
}
