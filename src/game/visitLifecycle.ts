import {
  enterEpisode,
  getEpisode,
  getNextEpisodeId,
  hasEpisodeLegitimateClosure,
  NigredoRuptureId,
} from './dramaturgia';
import { resetEncounter001ForSandbox } from './encounter001';
import { createInitialNarrativeObjects, updateNarrativeObject } from './narrativeObjects';
import { prepareMorningVisitState, canEnterRuptura1Chamber } from './scenes';
import { createInitialWorldState } from './storage';
import {
  CameraFraming,
  EpisodeId,
  EpisodeOutcomeMode,
  NarrativeObjectId,
  NarrativeObjectState,
  PortalCupId,
  WorldState,
} from './types';

export type EpisodeStagingRegime = 'xicara_cotidiana' | 'ruptura_transformacao';

export interface EpisodeStagingProfile {
  episodeId: EpisodeId | NigredoRuptureId;
  regime: EpisodeStagingRegime;
  requiresVisitDepartureCycle: boolean;
  allowsCustomFraming: boolean;
  allowsEnvironmentProtagonism: boolean;
  allowsAbsentBode: boolean;
  allowsRepurposedObjects: boolean;
  allowsUnconventionalEnding: boolean;
  isCampaignFinale: boolean;
}

const ALL_NIGREDO_RUPTURES: readonly NigredoRuptureId[] = [
  'ruptura_1',
  'ruptura_2',
  'ruptura_3',
  'ruptura_4',
  'ruptura_5',
];

/**
 * Structural distinction between everyday hospitality visits (xícaras) and
 * transformative threshold scenes (all 5 Nigredo rupturas). Never forces the
 * arrival -> shared table -> conversation -> farewell loop onto ruptures, and
 * supports alternate framing, environment protagonism, absent Bode, repurposed
 * objects, and unconventional endings (with Ruptura V as Nigredo's campaign finale).
 */
export function getEpisodeStagingProfile(
  episodeId: EpisodeId | NigredoRuptureId
): EpisodeStagingProfile {
  if (ALL_NIGREDO_RUPTURES.includes(episodeId as NigredoRuptureId)) {
    return {
      episodeId,
      regime: 'ruptura_transformacao',
      requiresVisitDepartureCycle: false,
      allowsCustomFraming: true,
      allowsEnvironmentProtagonism: true,
      allowsAbsentBode: true,
      allowsRepurposedObjects: true,
      allowsUnconventionalEnding: true,
      isCampaignFinale: episodeId === 'ruptura_5',
    };
  }
  return {
    episodeId,
    regime: 'xicara_cotidiana',
    requiresVisitDepartureCycle:
      episodeId === '001' || episodeId === '002' || episodeId === '003',
    allowsCustomFraming: true,
    allowsEnvironmentProtagonism: false,
    allowsAbsentBode: false,
    allowsRepurposedObjects: true,
    allowsUnconventionalEnding: false,
    isCampaignFinale: false,
  };
}

export interface IsolatedRevisitSession {
  campaignBackup: WorldState;
  revisitWorld: WorldState;
}

function deepCloneWorld(world: WorldState): WorldState {
  return JSON.parse(JSON.stringify(world)) as WorldState;
}

function filterRecordByAllowedEpisodes<T>(
  record: Partial<Record<EpisodeId, T>>,
  allowed: readonly EpisodeId[]
): Partial<Record<EpisodeId, T>> {
  const next: Partial<Record<EpisodeId, T>> = {};
  for (const epId of allowed) {
    if (record[epId] !== undefined) {
      next[epId] = record[epId];
    }
  }
  return next;
}

function preservePriorHistoryOnly(
  source: Record<NarrativeObjectId, NarrativeObjectState>,
  fresh: Record<NarrativeObjectId, NarrativeObjectState>,
  allowedEpisodes: readonly EpisodeId[],
  keepIds: readonly NarrativeObjectId[]
): Record<NarrativeObjectId, NarrativeObjectState> {
  const next: Record<NarrativeObjectId, NarrativeObjectState> = { ...fresh };
  for (const objId of keepIds) {
    const priorHistory = (source[objId]?.history ?? []).filter((h) =>
      allowedEpisodes.includes(h.episodeId)
    );
    if (priorHistory.length > 0) {
      next[objId] = {
        ...next[objId],
        history: priorHistory,
      };
    }
  }
  return next;
}

/**
 * Reconstructs the historically appropriate narrative world for the opening moment of
 * an isolated revisit of 001, 002, or 003 without inheriting later episodes' labels,
 * outcomes, observation records, or object histories (e.g., revisiting 003 after completion
 * restores `medoLabeled: false` and an unlabeled `frasco_medo` with zero post-003 history).
 */
function buildHistoricallyCoherentMorningRevisit(
  campaignWorking: WorldState,
  targetEpisodeId: '001' | '002' | '003'
): WorldState {
  const fresh = createInitialWorldState();
  const baseSettings: Partial<WorldState> = {
    muted: campaignWorking.muted,
    ambienceVolume: campaignWorking.ambienceVolume,
    musicVolume: campaignWorking.musicVolume,
    sfxVolume: campaignWorking.sfxVolume,
    largeText: campaignWorking.largeText,
    reducedMotion: campaignWorking.reducedMotion,
    showCompanionAid: campaignWorking.showCompanionAid,
    prologueSeen: campaignWorking.prologueSeen,
    prologueSkipped: campaignWorking.prologueSkipped,
  };

  if (targetEpisodeId === '001') {
    const clean001Base: WorldState = {
      ...fresh,
      ...baseSettings,
      narrativeObjects: createInitialNarrativeObjects(),
    };
    return resetEncounter001ForSandbox(clean001Base);
  }

  const priorEpisodes: EpisodeId[] = targetEpisodeId === '002' ? ['001'] : ['001', '002'];
  const priorCompleted = priorEpisodes.filter((id) =>
    campaignWorking.dramaturgia.completedEpisodes.includes(id)
  );
  // If revisiting 002/003 from a campaign where prior mornings weren't logged yet, establish canonical prior presence
  const effectiveCompleted: EpisodeId[] =
    priorCompleted.length > 0 ? priorCompleted : [...priorEpisodes];
  const effectiveOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>> =
    filterRecordByAllowedEpisodes(
      campaignWorking.dramaturgia.sceneRuntime.episodeOutcomes,
      priorEpisodes
    );
  for (const id of effectiveCompleted) {
    if (!effectiveOutcomes[id]) {
      effectiveOutcomes[id] = 'realized';
    }
  }
  const effectiveVariations = filterRecordByAllowedEpisodes(
    campaignWorking.dramaturgia.episodeVariations,
    priorEpisodes
  );
  const effectiveVerified = campaignWorking.dramaturgia.sceneRuntime.contemplativeVerifiedEpisodes.filter(
    (id) => priorEpisodes.includes(id)
  );
  const effectivePortal1Cups = effectiveCompleted.filter(
    (id): id is PortalCupId => id === '001' || id === '002'
  );

  // Start from fresh initial narrativeObjects and apply ONLY strictly pre-target vestiges
  let objs = createInitialNarrativeObjects();
  const refusedCoffee001 = campaignWorking.preferences.refusedFirstCoffeeInitially;
  objs = updateNarrativeObject(objs, 'porta_porao', {
    present: true,
    status: 'Entrevida na penumbra dos fundos através do vapor (001)',
    addProperties: ['avistada_no_vapor'],
  });
  if (!refusedCoffee001) {
    objs = updateNarrativeObject(objs, 'xicara_primeira', {
      present: true,
      status: 'Servida na primeira manhã e guardada à mesa',
      removeProperties: ['vazia'],
      addProperties: ['quente', 'cafe_escuro'],
    });
  }
  if (targetEpisodeId === '003') {
    objs = updateNarrativeObject(objs, 'pano_bordo', {
      present: true,
      status: 'Conserva uma mancha escura discreta da luminária da segunda manhã',
      addProperties: ['manchado_de_luz'],
    });
  }
  objs = preservePriorHistoryOnly(
    campaignWorking.narrativeObjects,
    objs,
    priorEpisodes,
    targetEpisodeId === '003'
      ? ['xicara_primeira', 'porta_porao', 'colher_prata', 'pano_bordo']
      : ['xicara_primeira', 'porta_porao']
  );

  const preTargetWorld: WorldState = {
    ...fresh,
    ...baseSettings,
    hasMetBode: true,
    preferences: {
      ...fresh.preferences,
      refusedFirstCoffeeInitially: campaignWorking.preferences.refusedFirstCoffeeInitially,
      coffeeHabit: campaignWorking.preferences.coffeeHabit,
      preferredFraming: campaignWorking.preferences.preferredFraming,
    },
    narrativeObjects: objs,
    portal1: {
      ...fresh.portal1,
      activeCupId: targetEpisodeId,
      completedCups: effectivePortal1Cups,
      lastCompletedCupId:
        effectivePortal1Cups.length > 0
          ? effectivePortal1Cups[effectivePortal1Cups.length - 1]
          : null,
      observedSteamStairs: true,
    },
    dramaturgia: {
      ...fresh.dramaturgia,
      activeEpisodeId: targetEpisodeId,
      completedEpisodes: effectiveCompleted,
      episodeVariations: effectiveVariations,
      // Explicitly guarantee 003+ flags are unspoiled before entering 002 or 003
      medoLabeled: false,
      sceneRuntime: {
        ...fresh.dramaturgia.sceneRuntime,
        episodeOutcomes: effectiveOutcomes,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: !refusedCoffee001,
        scene001SteamStairsObserved: true,
        cellarDoorDiscovered: true,
        scene002GlareActive: targetEpisodeId === '002',
        scene002SpoonInspected: targetEpisodeId === '003',
        scene002GlareFiltered: targetEpisodeId === '003',
        scene002ReflectionsCompared: targetEpisodeId === '003',
        clothStained: targetEpisodeId === '003',
        // Explicitly clear all 003+ runtime flags and contemplative state
        scene003OpenedJars: [],
        scene003CrackTouched: false,
        scene003ChalkMedoVisible: false,
        scene003MedoNamed: false,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
        contemplativeVerifiedEpisodes: effectiveVerified,
      },
    },
  };

  const authoredOpening = getAuthoredReturnOpening(targetEpisodeId);
  const prepared = prepareMorningVisitState(
    preTargetWorld,
    targetEpisodeId,
    authoredOpening.initialFraming
  );

  return {
    ...prepared,
    visit: {
      visitNumber: targetEpisodeId === '002' ? 2 : 3,
      episodeId: targetEpisodeId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
  };
}

/**
 * Launches a strictly isolated revisit of any episode (including an already-completed cup
 * during another active morning visit) without modifying the main campaign state or
 * desynchronizing activeEpisodeId and visit.episodeId.
 * For 001, 002, and 003, restores historically coherent pre-episode narrative conditions.
 */
export function createIsolatedRevisitSession(
  campaignWorld: WorldState,
  targetEpisodeId: EpisodeId
): IsolatedRevisitSession {
  const campaignBackup = deepCloneWorld(campaignWorld);
  const working = deepCloneWorld(campaignWorld);

  if (targetEpisodeId === '001' || targetEpisodeId === '002' || targetEpisodeId === '003') {
    const revisitWorld = buildHistoricallyCoherentMorningRevisit(working, targetEpisodeId);
    return { campaignBackup, revisitWorld };
  }

  if (targetEpisodeId === '014') {
    const authoredOpening = getAuthoredReturnOpening(targetEpisodeId);
    const prepared = prepareMorningVisitState(working, targetEpisodeId, authoredOpening.initialFraming);
    const revisitWorld: WorldState = {
      ...prepared,
      visit: {
        ...prepared.visit,
        episodeId: targetEpisodeId,
        phase: 'active',
        lingeredAfterConclusion: false,
        pendingNextEpisodeId: null,
        farewellCompleted: false,
      },
      dramaturgia: {
        ...prepared.dramaturgia,
        completedEpisodes: prepared.dramaturgia.completedEpisodes.filter(
          (id) => id !== targetEpisodeId
        ),
        sceneRuntime: {
          ...prepared.dramaturgia.sceneRuntime,
          contemplativeActive: false,
          contemplativeEpisodeId: null,
          contemplativeBeatIndex: 0,
          scene014MarkExamined: false,
          scene014FacingChoice: 'none',
        },
      },
    };
    return { campaignBackup, revisitWorld };
  }

  const ep = getEpisode(targetEpisodeId);
  let entered = enterEpisode(working, targetEpisodeId);
  if (targetEpisodeId === 'ruptura_1') {
    entered = {
      ...entered,
      dramaturgia: {
        ...entered.dramaturgia,
        completedEpisodes: entered.dramaturgia.completedEpisodes.filter(
          (id) => id !== 'ruptura_1'
        ),
        ruptura1Uncovered: false,
        ruptura1ChosenObject: null,
      },
    };
  }
  const revisitWorld: WorldState = {
    ...entered,
    perspective: ep.perspective,
    visit: {
      ...entered.visit,
      episodeId: targetEpisodeId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
    dramaturgia: {
      ...entered.dramaturgia,
      sceneRuntime: {
        ...entered.dramaturgia.sceneRuntime,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
    lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
  };
  return { campaignBackup, revisitWorld };
}

/**
 * Restores the exact main campaign state after exiting an isolated revisit session.
 */
export function exitIsolatedRevisitSession(campaignBackup: WorldState): WorldState {
  return deepCloneWorld(campaignBackup);
}

export interface CompanionAdvanceRouteResult {
  world: WorldState;
  routedToVisitFlow: boolean;
  enteredDirectly: boolean;
  rejected?: boolean;
  reason?: string;
}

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
 * Delegates directly to the shared narrative authority (`hasEpisodeLegitimateClosure`) —
 * zero competing condition layers.
 */
export function canDepartCurrentVisit(world: WorldState): boolean {
  const activeId = world.dramaturgia.activeEpisodeId;
  return hasEpisodeLegitimateClosure(world, activeId);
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
 * If the player chooses to remain a little longer during the farewell beat (BEFORE farewell completion),
 * returns seamlessly to the exact same visit in `lingering` phase without losing any trace.
 * After farewell completion (inside the street interval), returning to the café starts the next authorized visit instead.
 */
export function returnToSameVisitFromFarewell(world: WorldState): WorldState {
  if (world.visit.phase !== 'departed' || world.visit.farewellCompleted) {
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
 * Unified advance router for the optional PortalCupCompanion panel.
 * - For the first three mornings (001, 002, 003), closes the alternative jump shortcut
 *   by routing into the shared farewell -> interval -> return visit lifecycle.
 * - For all other episodes (004–036, Ruptura I/II), preserves direct episode progression.
 */
export function routeCompanionAdvance(
  world: WorldState,
  targetEpisodeId: EpisodeId
): CompanionAdvanceRouteResult {
  const activeId = world.dramaturgia.activeEpisodeId;
  const profile = getEpisodeStagingProfile(activeId);

  if (profile.requiresVisitDepartureCycle) {
    if (!canDepartCurrentVisit(world)) {
      return {
        world,
        routedToVisitFlow: false,
        enteredDirectly: false,
        rejected: true,
        reason: 'Conclua legitimamente esta manhã à mesa antes de partir da cafeteria.',
      };
    }
    const departed = departCurrentVisit(world);
    return {
      world: departed,
      routedToVisitFlow: true,
      enteredDirectly: false,
    };
  }

  if (targetEpisodeId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return {
      world,
      routedToVisitFlow: false,
      enteredDirectly: false,
      rejected: true,
      reason: 'A câmara da Ruptura I ainda não foi destravada na campanha.',
    };
  }

  const ep = getEpisode(targetEpisodeId);
  const entered = enterEpisode(world, targetEpisodeId);
  return {
    world: {
      ...entered,
      perspective: targetEpisodeId === '001' ? 'sala' : ep.perspective,
      lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
    },
    routedToVisitFlow: false,
    enteredDirectly: true,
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
