import { commitEpisodeConclusion } from './dramaturgia';
import {
  applyBodeIdleCycle,
  consumeCupLiquidWithReport,
  EncounterAudioCue,
  EncounterBeatView,
  EncounterTransitionResult,
  enterDwellingSilence,
  exitDwellingSilence,
  normalizeEmptiedCupState,
  replenishKettleFreshBrew,
  transferCoffeeFromKettleToCup,
  validateEncounterChoice,
} from './encounterEngine';
import { updateNarrativeObject } from './narrativeObjects';
import { createCoffeeDrink, createInitialTableObjects, moveTableObject } from './simulation';
import {
  CameraFraming,
  Encounter001State,
  Encounter001StepId,
  WorldState,
} from './types';

export type { EncounterAudioCue, EncounterTransitionResult };
export type Encounter001StepView = EncounterBeatView<Encounter001StepId>;
export { applyBodeIdleCycle, enterDwellingSilence, exitDwellingSilence };

export function createInitialEncounter001State(): Encounter001State {
  return {
    stepId: 'mov1_rua',
    framing: 'plano_amplo',
    bodePose: 'servir_cafe',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    coffeeOfferStatus: 'unoffered',
    earlySteamForeshadowed: false,
    devilQuestionAsked: false,
    coffeeServedInEncounter: false,
    cupTouched: false,
    sipsTaken: 0,
    cupMovedInEncounter: false,
    cupGestureOrigin: null,
    bodeRefillCount: 0,
    pourEventCount: 0,
    sipAnimationNonce: 0,
    steamManifestationReady: false,
    steamManifestationPhase: 'idle',
    steamStaircaseActive: false,
    steamSource: 'none',
    doorAttentionDirected: false,
    doorDiscovered: false,
    cupPushedCloser: false,
    conversationFinished: false,
    goleDeSilencioNote: '',
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export interface EverydayTopic001 {
  id: string;
  question: string;
  reply: string;
  pose: 'olhar_janela' | 'olhar_xicara' | 'sorriso_discreto';
}

/**
 * Optional, non-mandatory everyday micro-conversations (Seção 10).
 * Coherent with Bode's serene, dry persona; never alters or hijacks the canonical spine.
 */
export const EVERYDAY_TOPICS_001: readonly EverydayTopic001[] = [
  {
    id: 'chuva_manha',
    question: '— A chuva desta manhã não dá trégua.',
    reply:
      '— Manhã assim espanta quem só passa com pressa. Quem entra fica tempo bastante para o café esfriar no ritmo certo.',
    pose: 'olhar_janela',
  },
  {
    id: 'bule_cobre',
    question: '— Esse bule de cobre já está aqui há muito tempo?',
    reply:
      '— Mais do que eu me importo em contar. Cobre guarda calor sem fazer discurso sobre isso.',
    pose: 'olhar_xicara',
  },
  {
    id: 'sem_placa',
    question: '— Por que não há placa na porta lá fora?',
    reply:
      '— Quem precisa da cafeteria encontra pela luz no vidro. Placa só atrai quem procura cardápio rápido.',
    pose: 'sorriso_discreto',
  },
];

export function askEverydayTopicInEncounter001(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  const enc = world.encounter001;
  if (
    world.dramaturgia.activeEpisodeId !== '001' ||
    enc.stepId === 'mov1_rua' ||
    enc.isDwellingInSilence
  ) {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'Conversa cotidiana disponível apenas dentro da primeira manhã fora do modo silêncio.',
    };
  }
  const topic = EVERYDAY_TOPICS_001.find((t) => t.id === topicId);
  if (!topic) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  const nextExplored = enc.exploredEverydayTopics.includes(topic.id)
    ? enc.exploredEverydayTopics
    : [...enc.exploredEverydayTopics, topic.id];

  return {
    world: {
      ...world,
      lastObservation: topic.reply,
      encounter001: {
        ...enc,
        bodeIdleBehavior: topic.pose,
        exploredEverydayTopics: nextExplored,
        activeEverydayReply: topic.reply,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Cleanly resets Xícara 001 inside an isolated Sandbox revisit so the player can replay
 * from the beginning without touching or mutating the saved main campaign.
 */
export function resetEncounter001ForSandbox(world: WorldState): WorldState {
  const freshObjects = createInitialTableObjects();
  return {
    ...world,
    perspective: 'sala',
    currentDrink: null,
    coffeeRings: [],
    tableObjects: freshObjects,
    lastObservation:
      'A chuva escura da manhã bate nos vidros altos. Sob a lâmpada baixa, o bule de cobre aquece devagar.',
    visit: {
      ...world.visit,
      episodeId: '001',
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
    dramaturgia: {
      ...world.dramaturgia,
      activeEpisodeId: '001',
      completedEpisodes: world.dramaturgia.completedEpisodes.filter((id) => id !== '001'),
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: false,
        scene001SteamStairsObserved: false,
        cellarDoorDiscovered: false,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
    encounter001: {
      ...createInitialEncounter001State(),
      stepId: 'mov2_limiar',
      framing: 'plano_amplo',
      bodePose: 'servir_cafe',
    },
  };
}

function makeFirstEncounterCoffee() {
  return createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    customName: 'Café da Manhã Escura',
    prepMode: 'artesanal',
    grindFineness: 68,
    pourRhythm: 72,
    aromaInfusion: true,
    origin: 'narrative_bode',
  });
}

function pourEncounterCoffeeConserved(
  world: WorldState,
  isRefill: boolean
): { world: WorldState; audioCue: EncounterAudioCue; poured: boolean; brewedFresh: boolean } {
  let workingObjects = world.tableObjects;
  let brewedFresh = false;
  const cupWasEmpty = workingObjects.xicara.fill <= 0.001;

  // If the kettle is empty, Bode visibly brews a fresh kettle before pouring — never invents mass invisibly
  if (workingObjects.bule.fill < 0.14) {
    workingObjects = replenishKettleFreshBrew(workingObjects);
    brewedFresh = true;
  }

  const targetPour = isRefill ? 0.65 : 0.88;
  const transfer = transferCoffeeFromKettleToCup(workingObjects, targetPour);

  if (transfer.transferred <= 0.01) {
    return {
      world: {
        ...world,
        lastObservation: 'A xícara já está cheia até a borda.',
      },
      audioCue: 'ceramic',
      poured: false,
      brewedFresh,
    };
  }

  const drink = cupWasEmpty
    ? makeFirstEncounterCoffee()
    : (world.currentDrink ?? makeFirstEncounterCoffee());
  const nextRings =
    world.coffeeRings.length > 0
      ? world.coffeeRings
      : [{ x: transfer.objects.xicara.x, y: transfer.objects.xicara.y, opacity: 0.22 }];

  const nextObjects = {
    ...transfer.objects,
    xicara: {
      ...transfer.objects.xicara,
      name: 'Primeira Xícara',
      subtitle: 'Café escuro servido pelo Bode',
    },
  };

  const nextWorld: WorldState = {
    ...world,
    hasMetBode: true,
    currentDrink: drink,
    coffeeRings: nextRings,
    tableObjects: nextObjects,
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_primeira', {
      present: true,
      status: isRefill
        ? 'Reabastecida de café quente pelo Bode durante a conversa'
        : 'Cheia de café escuro e quente, servida pelo Bode na mesa',
      removeProperties: ['vazia'],
      addProperties: ['quente', 'servida_pelo_bode'],
      event: {
        episodeId: '001',
        text: isRefill
          ? brewedFresh
            ? 'O Bode preparou novo café no bule de cobre e renovou a primeira xícara.'
            : 'O Bode renovou o café quente na primeira xícara a partir do bule de cobre.'
          : 'Recebeu o primeiro café servido pelo Bode ao sentar-se à mesa.',
      },
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: true,
      },
    },
    encounter001: {
      ...world.encounter001,
      coffeeOfferStatus: 'served',
      coffeeServedInEncounter: true,
      pourEventCount: world.encounter001.pourEventCount + 1,
      bodeRefillCount: isRefill
        ? world.encounter001.bodeRefillCount + 1
        : world.encounter001.bodeRefillCount,
    },
  };

  return {
    world: nextWorld,
    audioCue: brewedFresh ? 'kettle_brew' : 'pour',
    poured: true,
    brewedFresh,
  };
}

/** Enters the café from the rainy morning street into Movimento II — O limiar */
export function enterCafeIntoEncounter001(world: WorldState): EncounterTransitionResult {
  const next: WorldState = {
    ...world,
    perspective: 'sala',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
      },
    },
    encounter001: {
      ...world.encounter001,
      stepId:
        world.encounter001.stepId === 'mov1_rua' ? 'mov2_limiar' : world.encounter001.stepId,
      framing:
        world.encounter001.stepId === 'mov1_rua' ? 'plano_amplo' : world.encounter001.framing,
      bodePose:
        world.encounter001.stepId === 'mov1_rua' ? 'servir_cafe' : world.encounter001.bodePose,
      isDwellingInSilence: false,
      bodeIdleBehavior: null,
    },
    lastObservation:
      'A porta fecha atrás de você. A chuva da manhã fica abafada nos vidros, e lá dentro alguém prepara café sem pressa.',
  };

  return { world: next, audioCue: 'threshold', changed: true };
}

/** Switches camera framing smoothly without EVER resetting conversation or encounter state */
export function setEncounter001Framing(
  world: WorldState,
  framing: CameraFraming
): EncounterTransitionResult {
  if (world.encounter001.framing === framing) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      perspective: framing === 'vista_superior' ? 'mesa' : 'sala',
      encounter001: {
        ...world.encounter001,
        framing,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Separates steam staircase readiness (`mov6_escutar_trono`) from execution.
 * Can be triggered organically in-scene by a real cup gesture (meaningful slide or deliberate touch),
 * by contemplative observation, or by the direct observation choice — with automatic fallback to
 * Bode's steaming cup if the player declined coffee or their cup is empty/cold (zero softlock).
 */
export function triggerSteamStaircaseManifestationInEncounter001(
  world: WorldState,
  trigger: 'cup_gesture' | 'cup_touch' | 'contemplation' | 'direct_choice'
): EncounterTransitionResult {
  const enc = world.encounter001;
  if (
    world.dramaturgia.activeEpisodeId !== '001' ||
    enc.stepId !== 'mov6_escutar_trono' ||
    enc.steamStaircaseActive
  ) {
    return { world, audioCue: 'none', changed: false };
  }

  const playerCupHot =
    enc.coffeeServedInEncounter &&
    world.tableObjects.xicara.fill >= 0.14 &&
    world.tableObjects.xicara.heat >= 0.3;
  const source = playerCupHot ? 'player_cup' : 'bode_cup';

  const obs =
    source === 'player_cup'
      ? trigger === 'cup_gesture' || trigger === 'cup_touch'
        ? 'Ao tocar a cerâmica, o vapor da sua xícara hesita sobre a mesa e começa a se dobrar em degraus lentos.'
        : 'Sem aviso, o vapor que sobe da sua xícara hesita no ar e desenha degraus lentos.'
      : 'Do café quente diante do Bode, o vapor hesita sobre a madeira e desenha degraus lentos no ar.';

  return {
    world: {
      ...world,
      lastObservation: obs,
      portal1: {
        ...world.portal1,
        observedSteamStairs: true,
      },
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene001SteamStairsObserved: true,
        },
      },
      encounter001: {
        ...enc,
        isDwellingInSilence: false,
        bodeIdleBehavior: null,
        activeEverydayReply: null,
        cupGestureOrigin: null,
        steamManifestationReady: true,
        steamManifestationPhase: 'hesitating',
        steamStaircaseActive: true,
        steamSource: source,
        stepId: 'mov7_vapor_escada',
        framing: 'plano_encontro',
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'steam_presence',
    changed: true,
  };
}

/** Finalizes the staged visual transition (normal steam -> hesitation -> staircase formed). */
export function completeSteamStaircaseFormationInEncounter001(world: WorldState): WorldState {
  if (world.encounter001.steamManifestationPhase !== 'hesitating') return world;
  return {
    ...world,
    encounter001: {
      ...world.encounter001,
      steamManifestationPhase: 'formed',
    },
  };
}

function describeCupWarmth001(cup: WorldState['tableObjects']['xicara']): string {
  if (cup.fill <= 0.05) {
    return 'A cerâmica está vazia e fria sob os dedos, aguardando sobre o pires.';
  }
  if (cup.heat > 0.55) {
    return 'A cerâmica está quente sob os dedos. O calor atravessa a palma devagar.';
  }
  return 'A cerâmica guarda um calor calmo, quase morno, sob a ponta dos dedos.';
}

/**
 * Shared single-authority warm porcelain contact transition (Part I — Item 1).
 * Unifies direct physical touch (`touchCupInEncounter001`) and its textual equivalent
 * (`advanceEncounter001` at `mov6_cao_trancado` / `mov6_resistencia_sombra`) so both record
 * contact, produce ceramic audio & warmth observation, frame `plano_detalhe`, and progress cleanly.
 */
function applyWarmCupContactInEncounter001(
  world: WorldState,
  baseEncOverride?: Encounter001State
): EncounterTransitionResult {
  const enc = baseEncOverride ?? world.encounter001;
  const warmthDesc = describeCupWarmth001(world.tableObjects.xicara);
  return {
    world: {
      ...world,
      lastObservation: warmthDesc,
      encounter001: {
        ...enc,
        isDwellingInSilence: false,
        bodeIdleBehavior: null,
        activeEverydayReply: null,
        cupGestureOrigin: null,
        cupTouched: true,
        stepId: 'mov6_toque_xicara',
        framing: 'plano_detalhe',
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

/** Player touches the ceramic cup directly on the table during the encounter */
export function touchCupInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  const cup = world.tableObjects.xicara;
  const warmthDesc = describeCupWarmth001(cup);

  // Part I — Item 1: When the narrative beat legitimately invites resting fingers on the warm cup,
  // direct physical contact performs the exact same unified transition as the textual choice —
  // never hijacking dialogue decisions on any other beat.
  if (
    world.dramaturgia.activeEpisodeId === '001' &&
    !enc.isDwellingInSilence &&
    enc.coffeeServedInEncounter &&
    (enc.stepId === 'mov6_cao_trancado' || enc.stepId === 'mov6_resistencia_sombra')
  ) {
    return applyWarmCupContactInEncounter001(world);
  }

  const updated: WorldState = {
    ...world,
    lastObservation: warmthDesc,
    encounter001: {
      ...enc,
      cupTouched: true,
      cupGestureOrigin: null,
    },
  };

  // Etapa 2: At mov6_escutar_trono, deliberate cup contact organically triggers the steam staircase manifestation
  if (
    world.dramaturgia.activeEpisodeId === '001' &&
    enc.stepId === 'mov6_escutar_trono' &&
    !enc.steamStaircaseActive &&
    !enc.isDwellingInSilence
  ) {
    return triggerSteamStaircaseManifestationInEncounter001(updated, 'cup_touch');
  }

  return { world: updated, audioCue: 'ceramic', changed: true };
}

/** Player takes a sip directly from the shared tableObjects.xicara during the encounter */
export function sipCupInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  const cup = world.tableObjects.xicara;
  const consumption = consumeCupLiquidWithReport(cup, 0.24);
  if (!enc.coffeeServedInEncounter || !consumption.hadLiquid) {
    return {
      world: normalizeEmptiedCupState({
        ...world,
        lastObservation:
          enc.coffeeOfferStatus === 'waiting'
            ? 'A xícara está vazia sobre o pires. Se quiser café agora, basta pedir ao Bode.'
            : 'A xícara está vazia. Se quiser outro café, basta pedir ao Bode ou usar o bule.',
      }),
      audioCue: 'ceramic',
      changed: false,
    };
  }

  const nextFill = Number(consumption.cup.fill.toFixed(4));
  const obs =
    nextFill <= 0.08
      ? 'Você toma o último gole. O amargor quente permanece na garganta e a xícara repousa vazia.'
      : 'Você ergue a xícara e bebe um gole devagar. O café é escuro, firme e aquece por dentro.';

  const updated: WorldState = normalizeEmptiedCupState({
    ...world,
    lastObservation: obs,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...consumption.cup,
        fill: nextFill,
      },
    },
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_primeira', {
      status:
        nextFill <= 0.08
          ? 'Vazia após os goles da primeira conversa'
          : 'Com café escuro, já provado na mesa',
      event:
        enc.sipsTaken === 0
          ? { episodeId: '001', text: 'Você bebeu o primeiro gole diante do Bode.' }
          : undefined,
    }),
    encounter001: {
      ...enc,
      cupTouched: true,
      cupGestureOrigin: null,
      sipsTaken: enc.sipsTaken + 1,
      sipAnimationNonce: enc.sipAnimationNonce + 1,
    },
  });

  return { world: updated, audioCue: 'sip', changed: true };
}

/** Reference net displacement (logical table units) for meaningful cup gesture recognition */
export const ENCOUNTER001_STEAM_GESTURE_THRESHOLD = 18;

/** Player drags/slides the cup directly on the oak surface, mutating shared tableObjects.xicara */
export function moveCupInEncounter001(
  world: WorldState,
  logicalX: number,
  logicalY: number,
  options?: { gestureOrigin?: { x: number; y: number } }
): EncounterTransitionResult {
  const prevCup = world.tableObjects.xicara;
  const origin = options?.gestureOrigin ??
    world.encounter001.cupGestureOrigin ?? { x: prevCup.x, y: prevCup.y };
  const movedObjs = moveTableObject(world.tableObjects, 'xicara', logicalX, logicalY);
  const nextCup = movedObjs.xicara;
  const stepDist = Math.hypot(nextCup.x - prevCup.x, nextCup.y - prevCup.y);
  // Part I — Item 2: Measure effective net displacement from the porcelain's material position at
  // gesture start (respecting table limits/collisions), never depending on pointer sampling rate,
  // never summing back-and-forth micro-oscillations, and never accumulating across separate gestures.
  const netGestureDist = Math.hypot(nextCup.x - origin.x, nextCup.y - origin.y);

  const wasResting = !prevCup.liftedInDrag;
  const liftedNow = netGestureDist > 6 || stepDist > 6;
  const nextRings =
    wasResting && prevCup.fill > 0.25 && (netGestureDist > 14 || stepDist > 14)
      ? [...world.coffeeRings.slice(-5), { x: origin.x, y: origin.y, opacity: 0.16 }]
      : world.coffeeRings;

  const prevMoved = world.dramaturgia.sceneRuntime.movedObjectsInScene;
  const movedList = prevMoved.includes('xicara')
    ? prevMoved
    : ([...prevMoved, 'xicara'] as typeof prevMoved);

  const movedWorld: WorldState = {
    ...world,
    coffeeRings: nextRings,
    tableObjects: {
      ...movedObjs,
      xicara: {
        ...nextCup,
        liftedInDrag: prevCup.liftedInDrag || liftedNow,
      },
    },
    lastObservation: 'A cerâmica desliza com peso quieto sobre a madeira de carvalho.',
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        movedObjectsInScene: movedList,
      },
    },
    encounter001: {
      ...world.encounter001,
      cupTouched: true,
      cupMovedInEncounter: true,
      cupGestureOrigin: origin,
    },
  };

  // Part I — Item 2: Meaningful net cup displacement (>= 18 logical units from gesture origin)
  // triggers the steam staircase manifestation organically in-scene during mov6_escutar_trono,
  // regardless of whether the player slides delicately (20x2) or briskly (1x40).
  if (
    world.dramaturgia.activeEpisodeId === '001' &&
    world.encounter001.stepId === 'mov6_escutar_trono' &&
    !world.encounter001.steamStaircaseActive &&
    !world.encounter001.isDwellingInSilence &&
    netGestureDist >= ENCOUNTER001_STEAM_GESTURE_THRESHOLD
  ) {
    return triggerSteamStaircaseManifestationInEncounter001(movedWorld, 'cup_gesture');
  }

  return {
    world: movedWorld,
    audioCue: wasResting && (netGestureDist > 8 || stepDist > 8) ? 'cup_slide' : 'none',
    changed: stepDist > 0.5,
  };
}

export const BODE_PUSH_PROXIMITY_Y_001 = 620;
export const BODE_PUSH_NUDGE_DELTA_Y_001 = 36;

/**
 * Pure material evaluator for Bode's closing cup-push gesture in Morning 001 (Part I — Item 4).
 * - Never pushes the porcelain AWAY from the player when already at or beyond Y = 620.
 * - Respects table boundaries and vessel collisions; if forward advance is blocked, preserves position.
 * - Reports exact effective displacement so slide audio & `cupPushedCloser` reflect genuine motion only.
 */
export function computeBodePushCloserCup001(
  objects: WorldState['tableObjects']
): {
  objects: WorldState['tableObjects'];
  moved: boolean;
  deltaY: number;
  alreadyWithinProximity: boolean;
} {
  const curCup = objects.xicara;
  if (curCup.y >= BODE_PUSH_PROXIMITY_Y_001) {
    return {
      objects,
      moved: false,
      deltaY: 0,
      alreadyWithinProximity: true,
    };
  }
  const desiredY = Math.min(BODE_PUSH_PROXIMITY_Y_001, curCup.y + BODE_PUSH_NUDGE_DELTA_Y_001);
  const candidate = moveTableObject(objects, 'xicara', curCup.x, desiredY);
  const deltaY = candidate.xicara.y - curCup.y;
  // Never accept a collision resolution that retreats the cup away from the player
  if (deltaY <= 0.5) {
    return {
      objects,
      moved: false,
      deltaY: 0,
      alreadyWithinProximity: false,
    };
  }
  return {
    objects: candidate,
    moved: true,
    deltaY: Number(deltaY.toFixed(2)),
    alreadyWithinProximity: false,
  };
}

/**
 * Player asks Bode for coffee (either after initially waiting or to refill an empty/cooled cup).
 * Strictly conserves liquid from bule -> xicara, brewing fresh coffee only when bule is empty.
 */
export function requestOrRefillCoffeeInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  if (
    world.dramaturgia.activeEpisodeId !== '001' ||
    enc.stepId === 'mov1_rua' ||
    enc.stepId === 'mov2_limiar' ||
    enc.isDwellingInSilence
  ) {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'O café só pode ser pedido ou renovado à mesa diante do Bode fora do silêncio.',
    };
  }
  const isRefill = enc.coffeeServedInEncounter;
  const res = pourEncounterCoffeeConserved(world, isRefill);
  if (!res.poured) {
    return { world: res.world, audioCue: res.audioCue, changed: false };
  }

  return {
    world: {
      ...res.world,
      lastObservation: res.brewedFresh
        ? 'O Bode prepara café novo no bule de cobre e serve uma medida quente na sua xícara.'
        : isRefill
          ? 'O Bode inclina o bule de cobre sem pressa e renova o café quente na sua xícara.'
          : 'O Bode inclina o bule de cobre e serve o café escuro na sua xícara. Ainda está quente.',
      encounter001: {
        ...res.world.encounter001,
        bodePose: 'servir_cafe',
        bodeIdleBehavior: null,
        steamSource:
          res.world.encounter001.steamStaircaseActive
            ? 'player_cup'
            : res.world.encounter001.steamSource,
      },
    },
    audioCue: res.audioCue,
    changed: true,
  };
}

/** Backwards-compatible alias used by App & tests */
export const refillCupInEncounter001 = requestOrRefillCoffeeInEncounter001;

/** Player looks at / clicks the narrow dark ajar cellar door in the background shadows */
export function inspectCellarDoorInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  if (
    !enc.doorAttentionDirected &&
    enc.stepId !== 'mov7_olhar_porta' &&
    enc.stepId !== 'mov7_luz_desce' &&
    enc.stepId !== 'mov8_empurra_xicara' &&
    enc.stepId !== 'mov8_silencio_livre'
  ) {
    return {
      world: {
        ...world,
        lastObservation:
          'No fundo à direita a parede mergulha em sombra funda. Algo ali ainda não pediu seu olhar.',
      },
      audioCue: 'none',
      changed: false,
    };
  }

  const next: WorldState = {
    ...world,
    lastObservation:
      'Na parede ao fundo à direita, uma porta estreita de madeira escura está apenas entreaberta — como se sempre tivesse estado ali.',
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
      present: true,
      status: 'Porta estreita e entreaberta percebida ao fundo da sala',
      addProperties: ['descoberta_no_encontro', 'entreaberta'],
      event: !enc.doorDiscovered
        ? {
            episodeId: '001',
            text: 'Percebida entreaberta ao fundo da cafeteria quando o vapor se elevou em degraus.',
          }
        : undefined,
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        cellarDoorDiscovered: true,
      },
    },
    encounter001: {
      ...enc,
      isDwellingInSilence: false,
      bodeIdleBehavior: null,
      doorDiscovered: true,
      // Discovering the door NEVER concludes Xícara 001 prematurely —
      // it flows into Bode's canonical line "A luz de verdade não posa de santa lá em cima. Desce."
      stepId: enc.stepId === 'mov7_olhar_porta' ? 'mov7_luz_desce' : enc.stepId,
      framing: enc.stepId === 'mov7_olhar_porta' ? 'plano_aproximado' : enc.framing,
      bodePose: enc.stepId === 'mov7_olhar_porta' ? 'inclinacao_cabeca' : enc.bodePose,
    },
  };

  return {
    world: next,
    audioCue: enc.doorDiscovered ? 'wood_creak' : 'steam_presence',
    changed: true,
  };
}

/** Save optional personal reflection note from "Gole de Silêncio" (never compulsory) */
export function setGoleDeSilencioNote(world: WorldState, note: string): WorldState {
  return {
    ...world,
    encounter001: {
      ...world.encounter001,
      goleDeSilencioNote: note,
    },
  };
}

/** Deterministic, choice-validated state transitions for all 8 movements of Xícara 001 */
export function advanceEncounter001(
  world: WorldState,
  choiceId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '001') {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'A Xícara 001 não é o episódio ativo.',
    };
  }
  const enc = world.encounter001;
  if (enc.isDwellingInSilence && enc.stepId !== 'mov1_rua') {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'Retome a conversa antes de escolher uma fala no silêncio.',
    };
  }
  const beat = getEncounter001Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return {
      world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: validation.reason,
    };
  }

  const baseEnc: Encounter001State = {
    ...enc,
    isDwellingInSilence: false,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    cupGestureOrigin: null,
  };

  switch (enc.stepId) {
    case 'mov1_rua':
      return enterCafeIntoEncounter001(world);

    case 'mov2_limiar': {
      return {
        world: {
          ...world,
          hasMetBode: true,
          lastObservation:
            'Você se aproxima do brilho baixo da lâmpada. O vapor do bule de cobre hesita no ar em um desenho breve antes de se desfazer.',
          encounter001: {
            ...baseEnc,
            earlySteamForeshadowed: true,
            stepId: 'mov3_contato_preparo',
            framing: 'plano_encontro',
            bodePose: 'servir_cafe',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }

    case 'mov3_contato_preparo': {
      return {
        world: {
          ...world,
          hasMetBode: true,
          encounter001: {
            ...baseEnc,
            stepId: 'mov3_pergunta_diabo',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov3_pergunta_diabo': {
      // CAUSAL RULE: Bode's answer ONLY unlocks after the devil question is explicitly asked
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            devilQuestionAsked: true,
            stepId: 'mov3_resposta_bode',
            framing: 'plano_aproximado',
            bodePose: 'sorriso_discreto',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov3_resposta_bode': {
      // Safety guard: never proceed without devilQuestionAsked
      if (!enc.devilQuestionAsked) {
        return {
          world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'A resposta exige que a pergunta tenha ocorrido antes.',
        };
      }
      if (choiceId === 'retrucar_enigma') {
        return {
          world: {
            ...world,
            encounter001: {
              ...baseEnc,
              stepId: 'mov3_retruca_enigma',
              framing: 'plano_aproximado',
              bodePose: 'sorriso_discreto',
            },
          },
          audioCue: 'none',
          changed: true,
        };
      }
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov3_pergunta_lugar',
            framing: 'plano_amplo',
            bodePose: 'olhar_janela',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov3_retruca_enigma':
    case 'mov3_pergunta_lugar': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            coffeeOfferStatus: 'offered',
            stepId: 'mov4_oferta_cafe',
            framing: 'plano_encontro',
            bodePose: 'servir_cafe',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov4_oferta_cafe': {
      if (choiceId === 'aceitar_cafe') {
        const served = pourEncounterCoffeeConserved(world, false);
        return {
          world: {
            ...served.world,
            preferences: {
              ...served.world.preferences,
              coffeeHabit: 'aceita_logo',
            },
            lastObservation:
              'O café escuro preenche a cerâmica quente. Você pode tocá-la, beber um gole ou deslizar o pires sobre o carvalho.',
            encounter001: {
              ...served.world.encounter001,
              isDwellingInSilence: false,
              bodeIdleBehavior: null,
              stepId: 'mov4_mesa_servida',
              framing: 'plano_encontro',
              bodePose: 'repouso',
            },
          },
          audioCue: served.audioCue,
          changed: true,
        };
      }

      if (choiceId === 'perguntar_que_cafe') {
        // Offering coffee does NOT imply acceptance — cup remains EMPTY
        return {
          world: {
            ...world,
            encounter001: {
              ...baseEnc,
              coffeeOfferStatus: 'asked_about',
              stepId: 'mov4_que_cafe',
              framing: 'plano_aproximado',
              bodePose: 'sorriso_discreto',
            },
          },
          audioCue: 'none',
          changed: true,
        };
      }

      // choiceId === 'esperar_cafe' — Bode respects waiting; cup remains EMPTY and personal preference is remembered
      return {
        world: {
          ...world,
          preferences: {
            ...world.preferences,
            refusedFirstCoffeeInitially: true,
            coffeeHabit: 'espera_antes',
          },
          lastObservation:
            'A xícara permanece vazia sobre a madeira. O bule de cobre segue quente ao alcance.',
          encounter001: {
            ...baseEnc,
            coffeeOfferStatus: 'waiting',
            stepId: 'mov4_aguardar_cafe',
            framing: 'plano_encontro',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov4_que_cafe': {
      if (choiceId === 'aceitar_cafe') {
        const served = pourEncounterCoffeeConserved(world, false);
        return {
          world: {
            ...served.world,
            preferences: {
              ...served.world.preferences,
              coffeeHabit: 'aceita_logo',
            },
            lastObservation:
              'O café escuro preenche a cerâmica quente. Você pode tocá-la, beber um gole ou deslizar o pires sobre o carvalho.',
            encounter001: {
              ...served.world.encounter001,
              isDwellingInSilence: false,
              bodeIdleBehavior: null,
              stepId: 'mov4_mesa_servida',
              framing: 'plano_encontro',
              bodePose: 'repouso',
            },
          },
          audioCue: served.audioCue,
          changed: true,
        };
      }
      // choiceId === 'esperar_cafe'
      return {
        world: {
          ...world,
          preferences: {
            ...world.preferences,
            refusedFirstCoffeeInitially: true,
            coffeeHabit: 'espera_antes',
          },
          lastObservation:
            'A xícara permanece vazia sobre a madeira. Você pode pedir café ao Bode quando quiser.',
          encounter001: {
            ...baseEnc,
            coffeeOfferStatus: 'waiting',
            stepId: 'mov4_aguardar_cafe',
            framing: 'plano_encontro',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov4_aguardar_cafe': {
      if (choiceId === 'pedir_cafe_agora') {
        const served = pourEncounterCoffeeConserved(world, false);
        return {
          world: {
            ...served.world,
            lastObservation:
              'O café escuro preenche a cerâmica quente. Você pode tocá-la, beber um gole ou deslizar o pires sobre o carvalho.',
            encounter001: {
              ...served.world.encounter001,
              isDwellingInSilence: false,
              bodeIdleBehavior: null,
              stepId: 'mov4_mesa_servida',
              framing: 'plano_encontro',
              bodePose: 'repouso',
            },
          },
          audioCue: served.audioCue,
          changed: true,
        };
      }
      // Continue conversation cleanly with an empty cup (NEVER forces coffee!)
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov5_pergunta_humana_1',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov4_mesa_servida': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov5_pergunta_humana_1',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov5_pergunta_humana_1': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov5_pergunta_humana_2',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov5_pergunta_humana_2': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_raizes',
            framing: 'plano_aproximado',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_raizes': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_cao_trancado',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_cao_trancado': {
      if (choiceId === 'resistir_sombra') {
        return {
          world: {
            ...world,
            encounter001: {
              ...baseEnc,
              stepId: 'mov6_resistencia_sombra',
              framing: 'plano_aproximado',
              bodePose: 'inclinacao_cabeca',
            },
          },
          audioCue: 'none',
          changed: true,
        };
      }
      if (enc.coffeeServedInEncounter) {
        return applyWarmCupContactInEncounter001(world, baseEnc);
      }
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_aceitar_pergunta',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_resistencia_sombra': {
      if (enc.coffeeServedInEncounter && choiceId === 'pousar_dedos_xicara') {
        return applyWarmCupContactInEncounter001(world, baseEnc);
      }
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_aceitar_pergunta',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_toque_xicara': {
      return {
        world: {
          ...world,
          lastObservation:
            'Você envolve a xícara com as mãos. O calor da cerâmica ancora o silêncio.',
          encounter001: {
            ...baseEnc,
            cupTouched: true,
            stepId: 'mov6_aceitar_pergunta',
            framing: 'plano_encontro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };
    }

    case 'mov6_aceitar_pergunta': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_aceitar_riso',
            framing: 'plano_aproximado',
            bodePose: 'sorriso_discreto',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_aceitar_riso': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            steamManifestationReady: true,
            steamManifestationPhase: 'ready',
            stepId: 'mov6_escutar_trono',
            framing: 'plano_encontro',
            bodePose: 'repouso',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_escutar_trono': {
      // ANTI-SOFTLOCK WITHOUT VIOLATING MATERIAL TRUTH:
      // Separate readiness from execution — either direct cup gesture/touch OR observing the steam executes the same transition.
      return triggerSteamStaircaseManifestationInEncounter001(
        { ...world, encounter001: baseEnc },
        'direct_choice'
      );
    }

    case 'mov7_vapor_escada': {
      return {
        world: {
          ...world,
          lastObservation:
            'No fundo à direita da cafeteria, entre a estante e a parede sombreada, uma porta estreita de madeira escura está entreaberta.',
          encounter001: {
            ...baseEnc,
            steamManifestationReady: true,
            steamManifestationPhase: 'formed',
            steamStaircaseActive: true,
            doorAttentionDirected: true,
            stepId: 'mov7_olhar_porta',
            framing: 'plano_amplo',
            bodePose: 'direcionar_porta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov7_olhar_porta': {
      // Clicking the ajar door directly OR following Bode's gaze executes the exact same mutation
      return inspectCellarDoorInEncounter001({
        ...world,
        encounter001: baseEnc,
      });
    }

    case 'mov7_luz_desce': {
      // Movimento VIII (Part I — Item 4): if the player's cup was served, Bode gently nudges it closer
      // across the oak ONLY when legitimate forward space exists — never pulling it away or playing slide audio without motion.
      if (enc.coffeeServedInEncounter) {
        const push = computeBodePushCloserCup001(world.tableObjects);
        return {
          world: {
            ...world,
            tableObjects: push.objects,
            lastObservation: push.moved
              ? 'A xícara desliza alguns centímetros em sua direção sobre o carvalho.'
              : push.alreadyWithinProximity
                ? 'A xícara já repousa perto das suas mãos sobre o carvalho; o Bode apenas pousa o olhar sobre ela.'
                : 'A xícara encosta no limite da madeira; o Bode deixa a porcelana exatamente onde encontrou repouso.',
            encounter001: {
              ...baseEnc,
              cupPushedCloser: push.moved,
              stepId: 'mov8_empurra_xicara',
              framing: 'plano_encontro',
              bodePose: push.moved ? 'empurrar_xicara' : 'repouso',
            },
          },
          audioCue: push.moved ? 'cup_slide' : 'none',
          changed: true,
        };
      }

      return {
        world: {
          ...world,
          lastObservation: 'A manhã segue chuvosa lá fora. A mesa permanece quieta entre vocês.',
          encounter001: {
            ...baseEnc,
            cupPushedCloser: false,
            stepId: 'mov8_empurra_xicara',
            framing: 'plano_encontro',
            bodePose: 'repouso',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov8_empurra_xicara': {
      // SINGLE AUTHORITY: Conclusion NEVER retroactively fabricates events that did not occur!
      // - scene001FirstCoffeeServed reflects ONLY whether coffee was actually served.
      // - cellarDoorDiscovered reflects ONLY whether the door was actually discovered.
      // - NEVER auto-advances to Xícara 002.
      const preConclude: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '001',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            arrivedFromRain: true,
            scene001FirstCoffeeServed: baseEnc.coffeeServedInEncounter,
            scene001SteamStairsObserved: baseEnc.steamStaircaseActive,
            cellarDoorDiscovered: baseEnc.doorDiscovered,
          },
        },
        encounter001: {
          ...baseEnc,
          conversationFinished: true,
          stepId: 'mov8_silencio_livre',
          framing: 'plano_encontro',
          bodePose: 'repouso',
        },
      };

      const committed = commitEpisodeConclusion(world, preConclude, '001', {
        outcomeMode: 'realized',
        missingObservation:
          'A porta estreita e o vapor ainda aguardam ser reconhecidos antes de encerrar a primeira manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_001_material_events',
        };
      }

      return {
        world: {
          ...committed.world,
          lastObservation:
            'A chuva continua lá fora. Você pode permanecer à mesa quanto quiser, beber o café ou abrir o Caderno.',
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov8_silencio_livre':
    default:
      return { world, audioCue: 'none', changed: false };
  }
}

/**
 * Pure authorial selector returning strictly separated voices (narration vs protagonist vs Bode),
 * internal acting metadata (actingCue), genuine choices (zero redundant fakes), and scene flags.
 */
export function getEncounter001Step(world: WorldState): Encounter001StepView {
  const enc = world.encounter001;
  const cup = world.tableObjects.xicara;
  const cupServed = enc.coffeeServedInEncounter;
  const canAskForCoffeeNow =
    enc.coffeeOfferStatus === 'waiting' ||
    (cupServed && (cup.fill <= 0.16 || cup.heat <= 0.3));

  switch (enc.stepId) {
    case 'mov1_rua':
      return {
        stepId: 'mov1_rua',
        movement: 1,
        movementTitle: 'A rua',
        beatKind: 'material_action',
        voiceKind: 'narration',
        speaker: null,
        lines: ['Entrei porque chovia.', 'Não do lado de fora.', 'Dentro.'],
        bodePose: 'servir_cafe',
        recommendedFraming: 'plano_amplo',
        choices: [{ id: 'entrar_porta', label: 'Empurrar a porta sem placa', kind: 'action' }],
        allowDwellingSilence: false,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov2_limiar':
      return {
        stepId: 'mov2_limiar',
        movement: 2,
        movementTitle: 'O limiar',
        beatKind: 'reading_advance',
        voiceKind: 'narration',
        speaker: null,
        actingCue: 'bode_preparo_fundo_sem_virar',
        lines: [
          'A manhã escura fica abafada nos vidros altos.',
          'O ar cheira a grão moído, madeira antiga e chuva fria.',
        ],
        bodePose: 'servir_cafe',
        recommendedFraming: 'plano_amplo',
        choices: [{ id: 'aproximar_mesa', label: 'Aproximar-se da mesa', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov3_contato_preparo':
      return {
        stepId: 'mov3_contato_preparo',
        movement: 3,
        movementTitle: 'O primeiro contato',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'preparo_vapor_breve_escada',
        sensoryProse:
          'Por um instante, o fio de vapor do bule parece dobrar-se no ar antes de se desfazer.',
        lines: ['— A chuva desta manhã sempre traz quem cansou de fingir que está seco. Sente-se.'],
        bodePose: 'servir_cafe',
        recommendedFraming: 'plano_encontro',
        choices: [{ id: 'sentar_diante', label: 'Sentar-se diante dele', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: true,
        isFreeLingering: false,
      };

    case 'mov3_pergunta_diabo':
      return {
        stepId: 'mov3_pergunta_diabo',
        movement: 3,
        movementTitle: 'O primeiro contato',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'perguntar_diabo',
        autonomousDelayMs: 1450,
        voiceKind: 'protagonist_speech',
        speaker: 'Você',
        actingCue: 'olhar_frontal_pergunta_direta',
        lines: ['— Você é o diabo?'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'perguntar_diabo',
            label: 'Aguardar a resposta',
            kind: 'action',
            presentation: 'world_action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov3_resposta_bode':
      return {
        stepId: 'mov3_resposta_bode',
        movement: 3,
        movementTitle: 'O primeiro contato',
        beatKind: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'sorriso_seco_sem_triunfo',
        lines: ['— Sou aquilo que você aprendeu a temer antes de conhecer.'],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'retrucar_enigma', label: '— Isso não responde nada.', kind: 'speech' },
          { id: 'perguntar_lugar', label: '— Que lugar é este?', kind: 'speech' },
        ],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov3_retruca_enigma':
      return {
        stepId: 'mov3_retruca_enigma',
        movement: 3,
        movementTitle: 'O primeiro contato',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'humor_seco_olhar_calmo',
        lines: [
          '— Responde, sim. Só não traz o rótulo fácil que você esperava pendurar na minha testa.',
        ],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [{ id: 'seguir_para_mesa', label: 'Continuar', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov3_pergunta_lugar':
      return {
        stepId: 'mov3_pergunta_lugar',
        movement: 3,
        movementTitle: 'O primeiro contato',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'olhar_janela_chuva_manha',
        lines: [
          '— Uma cafeteria sem placa numa manhã escura demais. Entra quem cansou de correr do próprio barulho.',
        ],
        bodePose: 'olhar_janela',
        recommendedFraming: 'plano_amplo',
        choices: [{ id: 'seguir_para_mesa', label: 'Continuar', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov4_oferta_cafe':
      return {
        stepId: 'mov4_oferta_cafe',
        movement: 4,
        movementTitle: 'A mesa',
        beatKind: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'ergue_bule_oferece_sem_insistir',
        lines: ['— Café?'],
        bodePose: 'servir_cafe',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'aceitar_cafe', label: '— Aceito.', kind: 'speech' },
          { id: 'perguntar_que_cafe', label: '— O que tem nesse café?', kind: 'speech' },
          { id: 'esperar_cafe', label: '— Prefiro esperar um pouco.', kind: 'speech' },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov4_que_cafe':
      return {
        stepId: 'mov4_que_cafe',
        movement: 4,
        movementTitle: 'A mesa',
        beatKind: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'resposta_seca_sem_presumir_aceite',
        lines: ['— Água, grão escuro e tempo. O resto quem traz é você.'],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'aceitar_cafe', label: '— Então aceito.', kind: 'speech' },
          { id: 'esperar_cafe', label: '— Prefiro esperar um pouco.', kind: 'speech' },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov4_aguardar_cafe':
      return {
        stepId: 'mov4_aguardar_cafe',
        movement: 4,
        movementTitle: 'A mesa',
        beatKind: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'respeita_espera_bule_fica',
        lines: ['— Fica no bule, então. Quando quiser, peça.'],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'seguir_sem_cafe',
            label: '— Eu tento ficar leve, em paz… mas existe algo aqui dentro que não cede.',
            kind: 'speech',
          },
          { id: 'pedir_cafe_agora', label: '— Mudei de ideia. Aceito o café.', kind: 'speech' },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov4_mesa_servida':
      return {
        stepId: 'mov4_mesa_servida',
        movement: 4,
        movementTitle: 'A mesa',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'repouso_apos_servir',
        lines: ['— Ainda está quente. Sem açúcar por enquanto.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'falar_esforco',
            label: '— Eu tento ficar leve, em paz… mas existe algo aqui dentro que não cede.',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov5_pergunta_humana_1':
      return {
        stepId: 'mov5_pergunta_humana_1',
        movement: 5,
        movementTitle: 'A pergunta humana',
        beatKind: 'reading_advance',
        voiceKind: 'protagonist_speech',
        speaker: 'Você',
        actingCue: 'bode_escuta_calma',
        lines: [
          '— Eu tento ficar leve, decente, em paz.',
          '— Mas a raiva volta. O medo volta. E os pensamentos que eu não queria ter.',
        ],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'perguntar_arrancar', label: '— Como eu arranco isso de mim?', kind: 'speech' },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov5_pergunta_humana_2':
      return {
        stepId: 'mov5_pergunta_humana_2',
        movement: 5,
        movementTitle: 'A pergunta humana',
        beatKind: 'reading_advance',
        voiceKind: 'protagonist_speech',
        speaker: 'Você',
        actingCue: 'silencio_devolve_pergunta',
        lines: ['— Como eu arranco isso de mim?'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [{ id: 'esperar_resposta_raizes', label: 'Escutar', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_raizes':
      return {
        stepId: 'mov6_raizes',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'inclinacao_suave_voz_baixa',
        lines: ['— Arrancar? Você já viu uma árvore arrancar as próprias raízes para ficar mais pura?'],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: [{ id: 'continuar_cao', label: 'Continuar ouvindo', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_cao_trancado':
      return {
        stepId: 'mov6_cao_trancado',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'peso_da_frase',
        lines: ['— Sua sombra não é lixo. É o cão que você trancou. Agora rosna até para você.'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'resistir_sombra',
            label: '— Mas eu não quero alimentar o que me destrói.',
            kind: 'speech',
          },
          cupServed
            ? { id: 'pausa_calor', label: 'Pousar os dedos na xícara', kind: 'action' }
            : {
                id: 'perguntar_aceitar_direto',
                label: '— Então eu devo aceitar tudo em mim?',
                kind: 'speech',
              },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_resistencia_sombra':
      return {
        stepId: 'mov6_resistencia_sombra',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: cupServed ? 'personal_decision' : 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'resposta_firme_sem_sermao',
        lines: [
          '— Trancar no escuro não enfraquece bicho nenhum. Só deixa o bicho cego e faminto. Dar ar não é soltar a coleira.',
        ],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: cupServed
          ? [
              { id: 'pousar_dedos_xicara', label: 'Pousar os dedos na xícara', kind: 'action' },
              {
                id: 'perguntar_aceitar_apos_resistir',
                label: '— Então eu devo aceitar tudo em mim?',
                kind: 'speech',
              },
            ]
          : [
              {
                id: 'perguntar_aceitar_apos_resistir',
                label: '— Então eu devo aceitar tudo em mim?',
                kind: 'speech',
              },
            ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_toque_xicara':
      return {
        stepId: 'mov6_toque_xicara',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'reading_advance',
        voiceKind: 'narration',
        speaker: null,
        actingCue: 'detalhe_calor_ceramica',
        lines: [
          cup.heat > 0.35
            ? 'O calor da cerâmica sobe devagar pelas palmas.'
            : 'A cerâmica repousa firme e quieta sob as palmas.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'tocar_xicara',
            label: '— Então eu devo aceitar tudo em mim?',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_aceitar_pergunta':
      return {
        stepId: 'mov6_aceitar_pergunta',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'ouvir_riso',
        autonomousDelayMs: 1400,
        voiceKind: 'protagonist_speech',
        speaker: 'Você',
        actingCue: 'tentativa_de_acordo_limpo',
        lines: ['— Então eu devo aceitar tudo em mim?'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [{ id: 'ouvir_riso', label: 'Aguardar', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_aceitar_riso':
      return {
        stepId: 'mov6_aceitar_riso',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'riso_curto_seco_manso',
        lines: ['— Aceitar… Você ainda quer palavra bonita para não descer.'],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [{ id: 'ouvir_trono', label: '— E o que seria descer?', kind: 'speech' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov6_escutar_trono':
      return {
        stepId: 'mov6_escutar_trono',
        movement: 6,
        movementTitle: 'A resposta',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'olhar_xicara_vapor',
        autonomousDelayMs: 2200,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'voz_firme_madeira_velha',
        sensoryProse:
          enc.coffeeServedInEncounter && cup.fill >= 0.14 && cup.heat >= 0.3
            ? 'Sobre a sua xícara quente, o vapor parece hesitar no ar parado entre vocês.'
            : 'Sobre o café quente diante do Bode, o vapor parece hesitar no ar parado entre vocês.',
        lines: ['— Escutar não é obedecer. Dar cadeira não é entregar o trono.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_xicara_vapor',
            label: 'Olhar para o vapor na mesa',
            kind: 'action',
            presentation: 'world_action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov7_vapor_escada':
      return {
        stepId: 'mov7_vapor_escada',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'seguir_olhar_bode',
        autonomousDelayMs: 2600,
        voiceKind: 'narration',
        speaker: null,
        actingCue: 'vapor_organiza_em_degraus',
        lines: [
          enc.steamSource === 'bode_cup'
            ? enc.earlySteamForeshadowed
              ? 'Da xícara quente diante do Bode, o mesmo vapor que hesitou mais cedo deixa de se desfazer e desenha degraus lentos no ar.'
              : 'Da xícara quente diante do Bode, o vapor deixa de se desfazer e desenha degraus lentos no ar.'
            : enc.earlySteamForeshadowed
              ? 'O mesmo vapor que você viu hesitar mais cedo deixa de se desfazer sobre a sua xícara e desenha degraus lentos no ar.'
              : 'O vapor da sua xícara deixa de se desfazer e desenha degraus lentos no ar.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'seguir_olhar_bode',
            label: 'Acompanhar o silêncio',
            kind: 'action',
            presentation: 'world_action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: false,
        showSteamStaircase: true,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov7_olhar_porta':
      return {
        stepId: 'mov7_olhar_porta',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'direcionar_porta_entreaberta_fundo_direita',
        lines: ['— Ali atrás. Você não tinha reparado nela quando entrou, tinha?'],
        bodePose: 'direcionar_porta',
        recommendedFraming: 'plano_amplo',
        choices: [
          {
            id: 'olhar_porta_fundo',
            label: 'Olhar para a porta entreaberta ao fundo',
            kind: 'action',
            presentation: 'world_action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: true,
        showSteamStaircase: true,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov7_luz_desce':
      return {
        stepId: 'mov7_luz_desce',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'porta_entreaberta_sem_ordem_de_descer',
        lines: ['— A luz de verdade não posa de santa lá em cima. Desce.'],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: [{ id: 'continuar_final', label: 'Continuar', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: true,
        showSteamStaircase: true,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov8_empurra_xicara':
      return {
        stepId: 'mov8_empurra_xicara',
        movement: 8,
        movementTitle: 'O silêncio',
        beatKind: 'reading_advance',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        actingCue: 'empurra_xicara_fechamento_sereno',
        lines: ['— Sem plateia. Sem nojo. Sem pressa de lavar o que viu.'],
        bodePose: enc.coffeeServedInEncounter && enc.cupPushedCloser ? 'empurrar_xicara' : 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [{ id: 'ficar_a_mesa', label: 'Ficar à mesa', kind: 'action' }],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: true,
        showSteamStaircase: true,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'mov8_silencio_livre':
    default:
      return {
        stepId: 'mov8_silencio_livre',
        movement: 8,
        movementTitle: 'O silêncio',
        beatKind: 'contemplative_observation',
        voiceKind: null,
        speaker: null,
        lines: [],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [],
        allowDwellingSilence: false,
        canManipulateCup: true,
        canAskForCoffee: canAskForCoffeeNow,
        canInspectDoor: true,
        showSteamStaircase:
          enc.steamStaircaseActive &&
          ((enc.steamSource === 'player_cup' && cup.fill > 0.12 && cup.heat > 0.3) ||
            enc.steamSource === 'bode_cup'),
        steamForeshadowPulse: false,
        isFreeLingering: true,
      };
  }
}
