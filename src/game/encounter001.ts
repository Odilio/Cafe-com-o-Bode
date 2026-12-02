import { concludeEpisode } from './dramaturgia';
import { updateNarrativeObject } from './narrativeObjects';
import { createCoffeeDrink, moveTableObject } from './simulation';
import {
  BodePose,
  CameraFraming,
  Encounter001State,
  Encounter001StepId,
  WorldState,
} from './types';

export type EncounterAudioCue =
  | 'threshold'
  | 'pour'
  | 'cup_slide'
  | 'sip'
  | 'ceramic'
  | 'steam_presence'
  | 'wood_creak'
  | 'none';

export interface Encounter001Choice {
  id: string;
  label: string;
  kind: 'speech' | 'action' | 'silence';
  nextStepId?: Encounter001StepId;
}

export interface Encounter001StepView {
  stepId: Encounter001StepId;
  movement: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  movementTitle: string;
  speaker: 'O Bode' | 'Você' | 'Silêncio' | null;
  stageDirection?: string;
  lines: string[];
  bodePose: BodePose;
  recommendedFraming: CameraFraming;
  choices: Encounter001Choice[];
  canManipulateCup: boolean;
  canInspectDoor: boolean;
  showSteamStaircase: boolean;
  isFreeLingering: boolean;
}

export interface EncounterTransitionResult {
  world: WorldState;
  audioCue: EncounterAudioCue;
  changed: boolean;
}

export function createInitialEncounter001State(): Encounter001State {
  return {
    stepId: 'mov1_rua',
    framing: 'plano_amplo',
    bodePose: 'servindo',
    devilQuestionAsked: false,
    coffeeServedInEncounter: false,
    cupTouched: false,
    sipsTaken: 0,
    cupMovedInEncounter: false,
    bodeRefillCount: 0,
    steamStaircaseActive: false,
    doorAttentionDirected: false,
    doorDiscovered: false,
    cupPushedCloser: false,
    silentContemplationUsed: false,
    silenceChoicesCount: 0,
    conversationFinished: false,
    goleDeSilencioNote: '',
  };
}

function makeFirstEncounterCoffee() {
  return createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    customName: 'Café da Chegada',
    prepMode: 'artesanal',
    grindFineness: 68,
    pourRhythm: 72,
    aromaInfusion: true,
  });
}

function serveCoffeeIntoWorld(world: WorldState, isRefill: boolean): WorldState {
  const drink = world.currentDrink ?? makeFirstEncounterCoffee();
  const nextRings =
    world.coffeeRings.length > 0
      ? world.coffeeRings
      : [{ x: world.tableObjects.xicara.x, y: world.tableObjects.xicara.y, opacity: 0.22 }];

  return {
    ...world,
    hasMetBode: true,
    currentDrink: drink,
    coffeeRings: nextRings,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        name: 'Primeira Xícara',
        subtitle: 'Café escuro servido pelo Bode',
        fill: isRefill ? 0.88 : Math.max(0.9, world.tableObjects.xicara.fill),
        heat: 0.94,
        active: true,
      },
      bule: {
        ...world.tableObjects.bule,
        fill: Math.max(0.45, world.tableObjects.bule.fill - 0.14),
        heat: 0.95,
        active: true,
      },
    },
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
          ? 'O Bode renovou o café quente na primeira xícara para manter o calor vivo.'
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
  };
}

/** Enters the café from the rainy street into Movimento II — O limiar */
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
        world.encounter001.stepId === 'mov1_rua' ? 'servindo' : world.encounter001.bodePose,
    },
    lastObservation:
      'A porta fecha atrás de você. A chuva fica abafada nos vidros, e lá dentro alguém prepara café sem pressa.',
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

/** Player touches the ceramic cup directly on the table during the encounter */
export function touchCupInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  if (!enc.coffeeServedInEncounter && world.tableObjects.xicara.fill <= 0.05) {
    return { world, audioCue: 'none', changed: false };
  }

  const warmthDesc =
    world.tableObjects.xicara.heat > 0.55
      ? 'A cerâmica está quente sob os dedos. O calor atravessa a palma devagar.'
      : 'A cerâmica guarda um calor calmo, quase morno, sob a ponta dos dedos.';

  const updated: WorldState = {
    ...world,
    lastObservation: warmthDesc,
    encounter001: {
      ...enc,
      cupTouched: true,
    },
  };

  return { world: updated, audioCue: 'ceramic', changed: true };
}

/** Player takes a sip directly from the shared tableObjects.xicara during the encounter */
export function sipCupInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  const cup = world.tableObjects.xicara;
  if (!enc.coffeeServedInEncounter || cup.fill <= 0.06) {
    return {
      world: {
        ...world,
        lastObservation: 'A xícara guarda apenas um último rastro escuro no fundo.',
      },
      audioCue: 'ceramic',
      changed: false,
    };
  }

  const nextFill = Math.max(0, Number((cup.fill - 0.22).toFixed(2)));
  const obs =
    nextFill <= 0.08
      ? 'Você toma o último gole. O amargor quente permanece na garganta e a xícara repousa quase vazia.'
      : 'Você bebe um gole devagar. O café é escuro, firme e aquece por dentro.';

  const updated: WorldState = {
    ...world,
    lastObservation: obs,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        fill: nextFill,
      },
    },
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_primeira', {
      status:
        nextFill <= 0.08
          ? 'Quase vazia após os goles da primeira conversa'
          : 'Com café escuro, já provado na mesa',
      event:
        enc.sipsTaken === 0
          ? { episodeId: '001', text: 'Você bebeu o primeiro gole diante do Bode.' }
          : undefined,
    }),
    encounter001: {
      ...enc,
      cupTouched: true,
      sipsTaken: enc.sipsTaken + 1,
    },
  };

  return { world: updated, audioCue: 'sip', changed: true };
}

/** Player drags/slides the cup directly on the oak surface, mutating shared tableObjects.xicara */
export function moveCupInEncounter001(
  world: WorldState,
  logicalX: number,
  logicalY: number
): EncounterTransitionResult {
  const prevCup = world.tableObjects.xicara;
  const movedObjs = moveTableObject(world.tableObjects, 'xicara', logicalX, logicalY);
  const nextCup = movedObjs.xicara;
  const dist = Math.hypot(nextCup.x - prevCup.x, nextCup.y - prevCup.y);

  const nextRings =
    prevCup.fill > 0.25 && dist > 22
      ? [...world.coffeeRings.slice(-5), { x: prevCup.x, y: prevCup.y, opacity: 0.16 }]
      : world.coffeeRings;

  const prevMoved = world.dramaturgia.sceneRuntime.movedObjectsInScene;
  const movedList = prevMoved.includes('xicara')
    ? prevMoved
    : ([...prevMoved, 'xicara'] as typeof prevMoved);

  return {
    world: {
      ...world,
      coffeeRings: nextRings,
      tableObjects: movedObjs,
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
      },
    },
    audioCue: dist > 8 ? 'cup_slide' : 'none',
    changed: dist > 1,
  };
}

/** Bode gently refills the cup if the player drank it all or let it cool */
export function refillCupInEncounter001(world: WorldState): EncounterTransitionResult {
  const refilled = serveCoffeeIntoWorld(world, true);
  return {
    world: {
      ...refilled,
      lastObservation:
        'O Bode inclina o bule de cobre sem pressa e renova o café quente na sua xícara.',
      encounter001: {
        ...refilled.encounter001,
        bodePose: 'servindo',
        coffeeServedInEncounter: true,
        bodeRefillCount: refilled.encounter001.bodeRefillCount + 1,
      },
    },
    audioCue: 'pour',
    changed: true,
  };
}

/** Player looks at / clicks the cellar door in the background shadows */
export function inspectCellarDoorInEncounter001(world: WorldState): EncounterTransitionResult {
  const enc = world.encounter001;
  // Before Movimento VII, noticing the back wall only produces a quiet impression without breaking causality
  if (!enc.doorAttentionDirected && enc.stepId !== 'mov7_olhar_porta' && enc.stepId !== 'mov8_silencio_livre') {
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

  let next: WorldState = {
    ...world,
    lastObservation:
      'Na parede ao fundo, sob o arco escuro, uma porta de madeira antiga se destaca — como se sempre tivesse estado ali.',
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
      present: true,
      status: 'Percebida ao fundo da sala; fechada por enquanto',
      addProperties: ['descoberta_no_encontro'],
      event: !enc.doorDiscovered
        ? {
            episodeId: '001',
            text: 'Percebida ao fundo da cafeteria quando o vapor se elevou em degraus.',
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
      doorDiscovered: true,
      // Discovering the door in mov7_olhar_porta NEVER ends the conversation prematurely —
      // it flows into Bode's canonical line "A luz de verdade não posa de santa lá em cima. Desce."
      stepId: enc.stepId === 'mov7_olhar_porta' ? 'mov7_luz_desce' : enc.stepId,
      framing: enc.stepId === 'mov7_olhar_porta' ? 'plano_aproximado' : enc.framing,
      bodePose: enc.stepId === 'mov7_olhar_porta' ? 'inclinando' : enc.bodePose,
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

/** Deterministic state transitions for all 8 movements of Xícara 001 */
export function advanceEncounter001(
  world: WorldState,
  choiceId: string
): EncounterTransitionResult {
  const enc = world.encounter001;
  const isSilenceChoice = choiceId.includes('silencio');
  const nextSilenceCount = isSilenceChoice ? enc.silenceChoicesCount + 1 : enc.silenceChoicesCount;
  const nextSilentUsed = enc.silentContemplationUsed || isSilenceChoice;

  const baseEnc: Encounter001State = {
    ...enc,
    silenceChoicesCount: nextSilenceCount,
    silentContemplationUsed: nextSilentUsed,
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
            'Você se aproxima do brilho baixo da lâmpada. O anfitrião não se sobressalta com sua entrada.',
          encounter001: {
            ...baseEnc,
            stepId: 'mov3_contato_preparo',
            framing: 'plano_encontro',
            bodePose: 'servindo',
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
            bodePose: 'escutando',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov3_pergunta_diabo': {
      // CAUSAL RULE: Bode's answer ONLY unlocks after the devil question is explicitly asked (or perceived in silence)
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            devilQuestionAsked: true,
            stepId: 'mov3_resposta_bode',
            framing: 'plano_aproximado',
            bodePose: 'sorrindo',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov3_resposta_bode': {
      // Safety guard: never proceed without devilQuestionAsked
      if (!enc.devilQuestionAsked) {
        return { world, audioCue: 'none', changed: false };
      }
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov4_mesa_oferece',
            framing: 'plano_encontro',
            bodePose: 'servindo',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov4_mesa_oferece': {
      const served = serveCoffeeIntoWorld(world, false);
      return {
        world: {
          ...served,
          lastObservation:
            'O café escuro preenche a cerâmica quente. Você pode tocá-la, beber um gole ou movê-la sobre a madeira.',
          encounter001: {
            ...baseEnc,
            stepId: 'mov4_mesa_servida',
            framing: 'plano_encontro',
            bodePose: 'repouso',
            coffeeServedInEncounter: true,
          },
        },
        audioCue: 'pour',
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
            bodePose: 'escutando',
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
            bodePose: 'escutando',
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
            bodePose: 'inclinando',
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
            bodePose: 'escutando',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_cao_trancado': {
      return {
        world: {
          ...world,
          encounter001: {
            ...baseEnc,
            stepId: 'mov6_toque_xicara',
            framing: 'plano_detalhe',
            bodePose: 'repouso',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov6_toque_xicara': {
      const touched = choiceId === 'tocar_xicara' ? true : baseEnc.cupTouched;
      return {
        world: {
          ...world,
          lastObservation:
            choiceId === 'tocar_xicara'
              ? 'Você envolve a xícara com as mãos. O calor da cerâmica ancora o silêncio.'
              : world.lastObservation,
          encounter001: {
            ...baseEnc,
            cupTouched: touched,
            stepId: 'mov6_aceitar_pergunta',
            framing: 'plano_encontro',
            bodePose: 'escutando',
          },
        },
        audioCue: choiceId === 'tocar_xicara' ? 'ceramic' : 'none',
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
            bodePose: 'sorrindo',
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
      // ANTI-SOFTLOCK: If the cup cooled down or was emptied before Movimento VII,
      // Bode naturally pours fresh hot coffee so the steam staircase always manifests organically.
      const needsRefill =
        world.tableObjects.xicara.fill < 0.22 || world.tableObjects.xicara.heat < 0.38;
      const prepared = needsRefill ? serveCoffeeIntoWorld(world, true) : world;

      return {
        world: {
          ...prepared,
          lastObservation: needsRefill
            ? 'O Bode renova o café quente. Do líquido escuro, o vapor sobe formando degraus lentos no ar.'
            : 'Sem aviso, o vapor que sobe da sua xícara deixa de se dispersar e desenha degraus lentos no ar.',
          portal1: {
            ...prepared.portal1,
            observedSteamStairs: true,
          },
          dramaturgia: {
            ...prepared.dramaturgia,
            sceneRuntime: {
              ...prepared.dramaturgia.sceneRuntime,
              scene001SteamStairsObserved: true,
            },
          },
          encounter001: {
            ...baseEnc,
            coffeeServedInEncounter: true,
            bodeRefillCount: needsRefill ? baseEnc.bodeRefillCount + 1 : baseEnc.bodeRefillCount,
            steamStaircaseActive: true,
            stepId: 'mov7_vapor_escada',
            framing: 'plano_encontro',
            bodePose: needsRefill ? 'servindo' : 'repouso',
          },
        },
        audioCue: needsRefill ? 'pour' : 'steam_presence',
        changed: true,
      };
    }

    case 'mov7_vapor_escada': {
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode desvia o olhar devagar para o fundo à direita da sala, onde a sombra guarda uma porta de madeira.',
          encounter001: {
            ...baseEnc,
            steamStaircaseActive: true,
            doorAttentionDirected: true,
            stepId: 'mov7_olhar_porta',
            framing: 'plano_amplo',
            bodePose: 'olhando_porta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'mov7_olhar_porta': {
      // Both clicking the door directly and choosing to follow Bode's gaze run the exact same state update
      return inspectCellarDoorInEncounter001({
        ...world,
        encounter001: baseEnc,
      });
    }

    case 'mov7_luz_desce': {
      // Movimento VIII: Bode gently pushes the cup a little closer across the oak surface
      const curCup = world.tableObjects.xicara;
      const nudgedObjs = moveTableObject(
        world.tableObjects,
        'xicara',
        curCup.x,
        Math.min(620, curCup.y + 38)
      );

      return {
        world: {
          ...world,
          tableObjects: nudgedObjs,
          lastObservation: 'O Bode empurra a xícara alguns centímetros em sua direção sobre o carvalho.',
          encounter001: {
            ...baseEnc,
            cupPushedCloser: true,
            stepId: 'mov8_empurra_xicara',
            framing: 'plano_encontro',
            bodePose: 'repouso',
          },
        },
        audioCue: 'cup_slide',
        changed: true,
      };
    }

    case 'mov8_empurra_xicara': {
      // Conclude Xícara 001 naturally — NEVER auto-advance to 002, NEVER show victory/score
      const outcomeMode =
        baseEnc.silenceChoicesCount >= 4 || choiceId === 'permanecer_silencio_final'
          ? 'observed'
          : 'realized';

      const concluded = concludeEpisode(
        {
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              arrivedFromRain: true,
              scene001FirstCoffeeServed: true,
              scene001SteamStairsObserved: true,
              cellarDoorDiscovered: true,
            },
          },
          encounter001: {
            ...baseEnc,
            conversationFinished: true,
            stepId: 'mov8_silencio_livre',
            framing: 'plano_encontro',
            bodePose: 'repouso',
          },
        },
        '001',
        { outcomeMode }
      );

      return {
        world: {
          ...concluded,
          lastObservation:
            'A chuva continua lá fora. Você pode permanecer à mesa quanto quiser, terminar o café ou abrir o Caderno.',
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

/** Pure selector returning exact literary lines, acting direction, pose, framing, and choices for each beat */
export function getEncounter001Step(world: WorldState): Encounter001StepView {
  const enc = world.encounter001;
  const cup = world.tableObjects.xicara;

  switch (enc.stepId) {
    case 'mov1_rua':
      return {
        stepId: 'mov1_rua',
        movement: 1,
        movementTitle: 'A rua',
        speaker: null,
        lines: ['Entrei porque chovia.', 'Não do lado de fora.', 'Dentro.'],
        bodePose: 'servindo',
        recommendedFraming: 'plano_amplo',
        choices: [{ id: 'entrar_porta', label: 'Empurrar a porta sem placa', kind: 'action' }],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov2_limiar':
      return {
        stepId: 'mov2_limiar',
        movement: 2,
        movementTitle: 'O limiar',
        speaker: null,
        stageDirection:
          'A chuva fica para trás, abafada nos vidros altos. Sob uma lâmpada baixa, uma figura de chifres curvos prepara café antes de dizer qualquer palavra.',
        lines: [
          'O ar cheira a grão escuro, madeira antiga e lã molhada.',
          'Ele ainda não se virou, mas parece já saber que há alguém na porta.',
        ],
        bodePose: 'servindo',
        recommendedFraming: 'plano_amplo',
        choices: [
          { id: 'aproximar_mesa', label: 'Aproximar-se e sentar à mesa', kind: 'action' },
          { id: 'observar_limiar_silencio', label: 'Permanecer em silêncio por um instante', kind: 'silence' },
        ],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov3_contato_preparo':
      return {
        stepId: 'mov3_contato_preparo',
        movement: 3,
        movementTitle: 'O primeiro contato',
        speaker: 'O Bode',
        stageDirection:
          'Um fio fino de vapor sobe do bule de cobre e se dobra no ar como algo que hesita antes de desaparecer.',
        lines: ['— A chuva sempre traz quem cansou de fingir que está seco. Sente-se.'],
        bodePose: 'servindo',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'sentar_diante', label: 'Sentar-se diante dele', kind: 'action' },
          { id: 'sentar_silencio', label: 'Sentar-se em silêncio', kind: 'silence' },
        ],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov3_pergunta_diabo':
      return {
        stepId: 'mov3_pergunta_diabo',
        movement: 3,
        movementTitle: 'O primeiro contato',
        speaker: 'Você',
        stageDirection:
          'A luz âmbar pousa nos chifres escuros e nos olhos serenos do outro lado da mesa. A pergunta escapa antes da prudência.',
        lines: ['— Você é o diabo?'],
        bodePose: 'escutando',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'perguntar_diabo', label: 'Sustentar o olhar e esperar a resposta', kind: 'speech' },
          { id: 'perguntar_diabo_silencio', label: 'Deixar a pergunta suspensa em silêncio', kind: 'silence' },
        ],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov3_resposta_bode':
      return {
        stepId: 'mov3_resposta_bode',
        movement: 3,
        movementTitle: 'O primeiro contato',
        speaker: 'O Bode',
        stageDirection: 'Ele sorri sem pressa. Não há triunfo nem ofensa no gesto.',
        lines: ['— Sou aquilo que você aprendeu a temer antes de conhecer.'],
        bodePose: 'sorrindo',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'ouvir_mais', label: '“E por que esta porta estava aberta?”', kind: 'speech' },
          { id: 'permanecer_silencio_mov3', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov4_mesa_oferece':
      return {
        stepId: 'mov4_mesa_oferece',
        movement: 4,
        movementTitle: 'A mesa',
        speaker: 'O Bode',
        stageDirection: 'Ele ergue o bule de cobre martelado com calma antiga.',
        lines: ['— Porque a noite lá fora não escuta ninguém. Aceita um café?'],
        bodePose: 'servindo',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'aceitar_cafe', label: '“Aceito.”', kind: 'speech' },
          { id: 'aceitar_silencio', label: 'Assentir em silêncio', kind: 'silence' },
        ],
        canManipulateCup: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov4_mesa_servida':
      return {
        stepId: 'mov4_mesa_servida',
        movement: 4,
        movementTitle: 'A mesa',
        speaker: 'O Bode',
        stageDirection:
          'O café escuro repousa diante de você. A xícara é real sobre a madeira — você pode tocá-la, deslizar o pires ou beber um gole enquanto conversa.',
        lines: ['— Sem açúcar por enquanto. O calor ajuda a dizer o que veio apertando o peito.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'falar_esforco',
            label: '“Eu tento ser bom, calmo… mas existe algo aqui dentro que não cede.”',
            kind: 'speech',
          },
          {
            id: 'falar_silencio_mov4',
            label: 'Permanecer em silêncio diante da xícara',
            kind: 'silence',
          },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov5_pergunta_humana_1':
      return {
        stepId: 'mov5_pergunta_humana_1',
        movement: 5,
        movementTitle: 'A pergunta humana',
        speaker: 'Você',
        stageDirection: 'A voz sai mais baixa do que você esperava, acompanhada pela chuva nos vidros.',
        lines: [
          '— Eu tento ficar leve, decente, em paz.',
          '— Mas a raiva volta. O medo volta. A vontade de fugir e os pensamentos que eu não queria ter.',
        ],
        bodePose: 'escutando',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'perguntar_arrancar', label: '“Como eu arranco isso de mim?”', kind: 'speech' },
          { id: 'silencio_mov5_1', label: 'Abaixar o olhar em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov5_pergunta_humana_2':
      return {
        stepId: 'mov5_pergunta_humana_2',
        movement: 5,
        movementTitle: 'A pergunta humana',
        speaker: enc.silentContemplationUsed ? 'O Bode' : 'Você',
        stageDirection: enc.silentContemplationUsed
          ? 'Ele observa o peso nas suas mãos sobre a madeira e dá voz ao que você calou.'
          : 'O silêncio da sala devolve a pergunta inteira, sem disfarce.',
        lines: enc.silentContemplationUsed
          ? ['— Eu conheço esse silêncio. Você quer saber como arrancar essa parte de dentro.']
          : ['— Como eu arranco isso de mim?'],
        bodePose: 'escutando',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'esperar_resposta_raizes', label: 'Escutar', kind: 'action' },
          { id: 'silencio_mov5_2', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_raizes':
      return {
        stepId: 'mov6_raizes',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: 'O Bode',
        stageDirection: 'Ele inclina o tronco um pouco para frente, sem erguer o tom de voz.',
        lines: ['— Arrancar? Você já viu uma árvore arrancar as próprias raízes para ficar mais pura?'],
        bodePose: 'inclinando',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'continuar_cao', label: 'Continuar ouvindo', kind: 'action' },
          { id: 'silencio_mov6_1', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_cao_trancado':
      return {
        stepId: 'mov6_cao_trancado',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: 'O Bode',
        stageDirection: 'O silêncio entre as frases tem peso próprio.',
        lines: ['— Sua sombra não é lixo. É o cão que você trancou. Agora rosna até para você.'],
        bodePose: 'escutando',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'pausa_calor', label: 'Pousar os dedos na xícara', kind: 'action' },
          { id: 'silencio_mov6_2', label: 'Deixar a frase assentar em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_toque_xicara':
      return {
        stepId: 'mov6_toque_xicara',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: null,
        stageDirection:
          cup.heat > 0.35
            ? 'O calor da cerâmica sobe pelas pontas dos dedos. O Bode espera sem pressa.'
            : 'A cerâmica repousa quieta sobre a madeira escura. O Bode espera sem pressa.',
        lines: ['O calor na palma lembra que ainda há algo vivo aqui.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_detalhe',
        choices: [
          { id: 'tocar_xicara', label: 'Sentir o calor e perguntar', kind: 'action' },
          { id: 'silencio_mov6_toque', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_aceitar_pergunta':
      return {
        stepId: 'mov6_aceitar_pergunta',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: 'Você',
        stageDirection: 'A palavra sai como uma tentativa de acordo limpo.',
        lines: ['— Então eu devo aceitar tudo em mim?'],
        bodePose: 'escutando',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'ouvir_riso', label: 'Aguardar a resposta dele', kind: 'speech' },
          { id: 'silencio_mov6_aceitar', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_aceitar_riso':
      return {
        stepId: 'mov6_aceitar_riso',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: 'O Bode',
        stageDirection: 'Um riso curto, seco e manso escapa antes da frase.',
        lines: ['— Aceitar… Você ainda quer palavra bonita para não descer.'],
        bodePose: 'sorrindo',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'ouvir_trono', label: '“E o que seria descer?”', kind: 'speech' },
          { id: 'silencio_mov6_riso', label: 'Sustentar a pausa em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov6_escutar_trono':
      return {
        stepId: 'mov6_escutar_trono',
        movement: 6,
        movementTitle: 'A resposta',
        speaker: 'O Bode',
        stageDirection: 'A voz dele baixa meio tom e firma-se como madeira velha.',
        lines: ['— Escutar não é obedecer. Dar cadeira não é entregar o trono.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'olhar_xicara_vapor', label: 'Olhar para a xícara', kind: 'action' },
          { id: 'silencio_mov6_trono', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: false,
        isFreeLingering: false,
      };

    case 'mov7_vapor_escada':
      return {
        stepId: 'mov7_vapor_escada',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        speaker: null,
        stageDirection:
          enc.bodeRefillCount > 0
            ? 'Com o café recém-renovado, o vapor volta a subir firme — e, sem se desfazer, desenha degraus lentos no ar.'
            : 'O vapor da xícara não se desfaz no ar. Ele se organiza em degraus tênues que parecem descer para além da luz.',
        lines: ['O Bode acompanha o desenho do vapor com calma, como quem já conhece o caminho.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'seguir_olhar_bode', label: 'Seguir o gesto dele', kind: 'action' },
          { id: 'silencio_mov7_vapor', label: 'Ficar em silêncio diante do vapor', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: false,
        showSteamStaircase: true,
        isFreeLingering: false,
      };

    case 'mov7_olhar_porta':
      return {
        stepId: 'mov7_olhar_porta',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        speaker: 'O Bode',
        stageDirection:
          'Ele volta o rosto devagar para o fundo à direita da cafeteria e ergue ligeiramente a mão. Na parede sombreada, uma porta antiga de madeira emerge do escuro.',
        lines: ['— Ali atrás. Você não tinha reparado nela quando entrou, tinha?'],
        bodePose: 'olhando_porta',
        recommendedFraming: 'plano_amplo',
        choices: [
          { id: 'olhar_porta_fundo', label: 'Fixar o olhar na porta do fundo', kind: 'action' },
          { id: 'silencio_mov7_porta', label: 'Acompanhar o olhar dele em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: true,
        showSteamStaircase: true,
        isFreeLingering: false,
      };

    case 'mov7_luz_desce':
      return {
        stepId: 'mov7_luz_desce',
        movement: 7,
        movementTitle: 'O vapor e a porta',
        speaker: 'O Bode',
        stageDirection:
          'A porta permanece fechada ao fundo — não há pressa nem ordem de descer hoje.',
        lines: ['— A luz de verdade não posa de santa lá em cima. Desce.'],
        bodePose: 'inclinando',
        recommendedFraming: 'plano_aproximado',
        choices: [
          { id: 'continuar_final', label: 'Assentir devagar', kind: 'action' },
          { id: 'silencio_mov7_desce', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: true,
        showSteamStaircase: true,
        isFreeLingering: false,
      };

    case 'mov8_empurra_xicara':
      return {
        stepId: 'mov8_empurra_xicara',
        movement: 8,
        movementTitle: 'O silêncio',
        speaker: 'O Bode',
        stageDirection:
          'Com um toque leve de dois dedos na borda do pires, ele empurra a xícara um pouco mais para perto de você.',
        lines: ['— Sem plateia. Sem nojo. Sem pressa de sair limpa.'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          { id: 'ficar_a_mesa', label: 'Ficar à mesa em silêncio', kind: 'action' },
          { id: 'permanecer_silencio_final', label: 'Permanecer em silêncio', kind: 'silence' },
        ],
        canManipulateCup: true,
        canInspectDoor: true,
        showSteamStaircase: true,
        isFreeLingering: false,
      };

    case 'mov8_silencio_livre':
    default:
      return {
        stepId: 'mov8_silencio_livre',
        movement: 8,
        movementTitle: 'O silêncio',
        speaker: null,
        lines: [],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [],
        canManipulateCup: true,
        canInspectDoor: true,
        showSteamStaircase: cup.fill > 0.12 && cup.heat > 0.35,
        isFreeLingering: true,
      };
  }
}
