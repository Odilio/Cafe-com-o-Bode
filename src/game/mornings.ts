import { concludeEpisode } from './dramaturgia';
import {
  EncounterAudioCue,
  EncounterBeatView,
  EncounterTransitionResult,
  replenishKettleFreshBrew,
  transferCoffeeFromKettleToCup,
  validateEncounterChoice,
} from './encounterEngine';
import { updateNarrativeObject } from './narrativeObjects';
import { APOTHECARY_JARS_003 } from './scenes';
import { createCoffeeDrink, normalizeAngle } from './simulation';
import {
  BodePose,
  CameraFraming,
  Encounter002State,
  Encounter002StepId,
  Encounter003State,
  Encounter003StepId,
  Encounter014Decision,
  Encounter014State,
  Encounter014StepId,
  JarId,
  WorldState,
} from './types';

export interface EverydayTopicSpec {
  id: string;
  question: string;
  reply: string;
  pose: BodePose;
}

// ============================================================================
// INITIAL STATES FOR MORNINGS 002, 003 AND ISOLATED 014
// ============================================================================

export function createInitialEncounter002State(): Encounter002State {
  return {
    stepId: 'm002_chegada',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    lampHarshness: 1.0,
    clothOnLamp: false,
    clothReturnedToTable: false,
    spoonObserved: false,
    spoonRotationCount: 0,
    coffeeReflectionObserved: false,
    bodeAdjustedCloth: false,
    reflectionsCompared: false,
    coffeeServed: true,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    pourEventCount: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter003State(): Encounter003State {
  return {
    stepId: 'm003_chegada',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    chalkWord: 'Calma',
    chalkErasedWords: [],
    medoReappeared: false,
    openedJars: [],
    crackTouched: false,
    cupLeaking: false,
    labelWrittenByBode: false,
    playerParticipatedLabel: false,
    jarPlacedOnShelf: false,
    coffeeServed: true,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    pourEventCount: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter014State(): Encounter014State {
  return {
    stepId: 'm014_chegada',
    framing: 'plano_detalhe',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    cupAngle: 12, // Chip & stain start visibly oriented at front-right
    markExamined: false,
    intactRimFound: false,
    rotationCount: 0,
    orientationDecision: 'none',
    sipTakenIn014: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

// ============================================================================
// EVERYDAY TOPICS & DRY HUMOR (NON-DIDACTIC, COHERENT WITH BODE PERSONA)
// ============================================================================

export const EVERYDAY_TOPICS_002: readonly EverydayTopicSpec[] = [
  {
    id: 'lampada_branca',
    question: '— Você trocou a lâmpada desde ontem?',
    reply:
      '— O bulbo antigo queimou de madrugada. Coloquei o único que havia na gaveta. Fica parecendo consultório, eu sei.',
    pose: 'sorriso_discreto',
  },
  {
    id: 'colher_polida',
    question: '— Essa colher está mais brilhante que a mesa inteira.',
    reply:
      '— Prata velha adora exagerar quando recebe luz branca demais. Basta mexer o ângulo para ver o quanto ela exagera.',
    pose: 'olhar_xicara',
  },
  {
    id: 'pano_bordo',
    question: '— Esse pano bordô serve para limpar o balcão?',
    reply:
      '— Serve para café derramado, para segurar bule quente e, quando precisa, para lembrar a lâmpada de baixar a voz.',
    pose: 'manipular_objeto',
  },
];

export const EVERYDAY_TOPICS_003: readonly EverydayTopicSpec[] = [
  {
    id: 'sala_menor',
    question: '— A cafeteria parece menor hoje, ou é impressão minha?',
    reply:
      '— Em manhã fechada as paredes chegam mais perto do café. A arquitetura não encolheu; só sobrou menos espaço para desviar o assunto.',
    pose: 'olhar_janela',
  },
  {
    id: 'frascos_sem_nome',
    question: '— Por que quase nenhum desses frascos tem etiqueta?',
    reply:
      '— Porque metade das etiquetas antigas descolou com a umidade, e a outra metade prometia coisa que nunca esteve dentro do vidro.',
    pose: 'sorriso_discreto',
  },
  {
    id: 'giz_quadro',
    question: '— Você escreve o cardápio do dia nesse quadro?',
    reply:
      '— Já tentei escrever “café coado”. No dia seguinte alguém apagou e deixou só a palavra que estava evitando.',
    pose: 'manipular_objeto',
  },
];

export const EVERYDAY_TOPICS_014: readonly EverydayTopicSpec[] = [
  {
    id: 'porcelana_antiga',
    question: '— Há quanto tempo essa xícara tem essa lasca?',
    reply:
      '— Desde um inverno em que alguém bateu o pires com pressa demais. Não quebrou; só aprendeu onde foi tocada.',
    pose: 'olhar_xicara',
  },
  {
    id: 'nao_jogar_fora',
    question: '— Por que você não a jogou fora?',
    reply:
      '— Se eu descartasse tudo que guarda uma lasca, servia café na palma da mão.',
    pose: 'sorriso_discreto',
  },
];

// ============================================================================
// XÍCARA 002 — A MÁSCARA DA LUZ
// ============================================================================

export function getEncounter002Step(world: WorldState): EncounterBeatView<Encounter002StepId> {
  const enc = world.encounter002;
  const refusedYesterday = world.preferences.refusedFirstCoffeeInitially;

  switch (enc.stepId) {
    case 'm002_chegada':
      return {
        stepId: 'm002_chegada',
        movement: 1,
        movementTitle: 'Segunda Manhã · Luz Excessiva',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A lâmpada branca pende forte demais sobre o carvalho. A colher de prata devolve um clarão seco ao lado da xícara fumegante.',
        lines: refusedYesterday
          ? [
              '— Voltou cedo. Desta vez deixei o café à mesa sem perguntar antes — mas ele continua sabendo esperar, se preferir.',
              '— Só peço desculpa pela lâmpada de hoje. Clara demais para uma manhã que ainda nem terminou de acordar.',
            ]
          : [
              '— Bom dia. O café já está na xícara, e a chuva lá fora resolveu insistir mais um pouco.',
              '— Hoje a lâmpada branca resolveu iluminar tudo de uma vez. Quando há luz demais, a gente acha que está vendo melhor.',
            ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_mesa_002',
            label: '— Essa claridade toda cansa a vista. Até a colher parece brilhar demais.',
            kind: 'speech',
          },
          {
            id: 'olhar_cafe_002',
            label: 'Inclinar-se sobre a xícara e a colher polida',
            kind: 'action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm002_luz_excessiva':
      return {
        stepId: 'm002_luz_excessiva',
        movement: 2,
        movementTitle: 'O Rosto no Café e a Colher Polida',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Na superfície escura do café o reflexo parece calmo demais; na curva polida da colher, o mesmo rosto se estica num sorriso tenso e duro.',
        lines: [
          '— Repare nos dois reflexos. No café escuro, tudo parece sereno e composto.',
          '— Agora gire a colher de prata sob essa lâmpada branca. Veja o que o polimento devolve quando tenta agradar a luz.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'girar_colher_002',
            label: 'Girar a colher de prata sob o facho branco',
            kind: 'action',
          },
          {
            id: 'perguntar_sorriso_002',
            label: '— Por que o reflexo na colher parece um sorriso forçado?',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm002_explorar_colher':
      return {
        stepId: 'm002_explorar_colher',
        movement: 3,
        movementTitle: 'Brilho e Anteparo',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.clothOnLamp
          ? 'O pano bordô suavizou a claridade branca sem apagar a sala. Os contornos na superfície do café e na prata estão mais calmos.'
          : 'A luz branca achata o rosto no café e endurece o clarão metálico da colher. Ao lado da mesa repousa o pano bordô.',
        lines: enc.clothOnLamp
          ? [
              '— Viu o que aconteceu assim que tiramos o excesso de brilho? A sala não ficou às escuras; só parou de ofuscar.',
              '— Olhe de novo para o café e para a colher agora que a luz baixou o tom.',
            ]
          : [
              '— Luz demais não revela; achata. O brilho branco faz qualquer superfície polida parecer impecável enquanto esconde o cansaço real.',
              '— Se quiser, podemos usar o pano bordô como anteparo junto à luminária — sem encostar na lâmpada — só para quebrar esse clarão.',
            ],
        bodePose: enc.clothOnLamp ? 'inclinacao_cabeca' : 'manipular_objeto',
        recommendedFraming: 'plano_encontro',
        choices: enc.clothOnLamp
          ? [
              {
                id: 'observar_contraste_002',
                label: 'Comparar agora o reflexo no café e na colher',
                kind: 'action',
              },
            ]
          : [
              {
                id: 'erguer_pano_002',
                label: 'Posicionar o pano bordô junto à luz para filtrar o clarão',
                kind: 'action',
              },
              {
                id: 'pedir_bode_pano_002',
                label: '— Você pode diminuir esse brilho com o pano?',
                kind: 'speech',
              },
            ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm002_filtrar_luz':
      return {
        stepId: 'm002_filtrar_luz',
        movement: 4,
        movementTitle: 'Luz Filtrada',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'O tecido bordô guarda uma mancha escura do calor próximo à cúpula. A claridade clínica cede lugar a um âmbar legível; na prata, o sorriso tenso se desfaz.',
        lines: [
          'Com o clarão amortecido, o brilho metálico recua. Na superfície do café, os traços cansados enfim se distinguem, sem pose.',
        ],
        bodePose: 'manipular_objeto',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'observar_contraste_002',
            label: 'Observar a diferença entre o brilho direto e a luz filtrada',
            kind: 'action',
          },
          {
            id: 'comentar_desapareceu_002',
            label: '— O sorriso na colher sumiu quando a luz abaixou.',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm002_comparacao':
      return {
        stepId: 'm002_comparacao',
        movement: 5,
        movementTitle: 'A Máscara Polida',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O Bode olha com serenidade para a colher fosca e para o pano bordô agora marcado pelo uso.',
        lines: [
          '— Máscara também brilha quando está bem polida.',
          '— Quando a luz baixa um pouco, o rosto para de fazer força para parecer sereno. Fica só verdadeiro.',
        ],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'devolver_pano_mesa_002',
            label: 'Devolver o pano bordô manchado à mesa',
            kind: 'action',
          },
          {
            id: 'permanecer_manha_002',
            label: '— Acho que prefiro a mesa assim, com menos clarão.',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm002_silencio_livre':
    default:
      return {
        stepId: 'm002_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Segunda Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'A segunda manhã repousa em luz suave. O pano bordô conserva a mancha escura; você pode beber, explorar a Mesa Viva ou sair quando quiser.',
        lines: [
          'A colher descansa ao lado do pires sem ofuscar. Não há pressa para encerrar esta manhã.',
        ],
        bodePose: enc.bodeIdleBehavior ?? 'beber',
        recommendedFraming: 'plano_encontro',
        choices: [],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: true,
      };
  }
}

export function rotateSpoonIn002(world: WorldState, deltaDeg = 28): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const nextAngle = normalizeAngle(world.tableObjects.colher.angle + deltaDeg);
  const enc = world.encounter002;
  const filtered = enc.clothOnLamp || world.dramaturgia.sceneRuntime.scene002GlareFiltered;
  const obs = filtered
    ? 'A colher gira na luz filtrada: o sorriso tenso cedeu lugar a um contorno discreto e calmo.'
    : 'A colher de prata gira sob a lâmpada branca. O metal polido insiste num sorriso tenso demais para o rosto no café.';

  const next: WorldState = {
    ...world,
    lastObservation: obs,
    tableObjects: {
      ...world.tableObjects,
      colher: { ...world.tableObjects.colher, angle: nextAngle },
    },
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'colher_prata', {
      status: filtered
        ? 'Prata em luz suave, livre do brilho ofuscante'
        : 'Devolvendo um sorriso tenso sob a lâmpada branca',
      event: {
        episodeId: '002',
        text: 'Girada sob a lâmpada branca, revelando um reflexo tenso distinto da calma do café.',
      },
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene002SpoonInspected: true,
      },
    },
    encounter002: {
      ...enc,
      spoonObserved: true,
      spoonRotationCount: enc.spoonRotationCount + 1,
      bodePose: 'olhar_xicara',
      stepId:
        enc.stepId === 'm002_chegada' || enc.stepId === 'm002_luz_excessiva'
          ? 'm002_explorar_colher'
          : enc.stepId,
    },
  };
  return { world: next, audioCue: 'ceramic', changed: true };
}

/**
 * Filtering the harsh white overhead lamp in 002 NEVER auto-concludes the episode.
 * It transforms the light and reflections pictorially and stains the burgundy cloth.
 */
export function toggleClothFilterIn002(
  world: WorldState,
  byBode = false
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  const nextOnLamp = !enc.clothOnLamp;
  const obs = nextOnLamp
    ? byBode
      ? 'O Bode ergue o pano bordô como anteparo junto à cúpula, sem tocar a lâmpada. O clarão branco recua e o pano guarda uma mancha escura.'
      : 'Você posiciona o pano bordô junto à luz para quebrar o facho branco. A mesa volta a respirar; o tecido ganha uma mancha escura.'
    : 'Você recolhe o pano bordô de volta à madeira de carvalho. A mancha escura permanece no linho.';

  const next: WorldState = {
    ...world,
    lastObservation: obs,
    tableObjects: {
      ...world.tableObjects,
      pano: { ...world.tableObjects.pano, active: nextOnLamp },
    },
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'pano_bordo', {
      status: nextOnLamp
        ? 'Ergue-se como anteparo suave à luz branca, manchado de leve'
        : 'Devolvido à mesa com uma mancha escura de uso',
      addProperties: ['manchado'],
      event: {
        episodeId: '002',
        text: 'Usado para amortecer o clarão branco sobre a xícara e a colher.',
      },
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene002GlareActive: !nextOnLamp,
        scene002GlareFiltered: true,
        clothStained: true,
      },
    },
    encounter002: {
      ...enc,
      lampHarshness: nextOnLamp ? 0.26 : 0.72,
      clothOnLamp: nextOnLamp,
      clothReturnedToTable: !nextOnLamp && enc.clothOnLamp ? true : enc.clothReturnedToTable,
      bodeAdjustedCloth: enc.bodeAdjustedCloth || byBode,
      bodePose: byBode ? 'manipular_objeto' : 'inclinacao_cabeca',
      stepId:
        nextOnLamp &&
        (enc.stepId === 'm002_chegada' ||
          enc.stepId === 'm002_luz_excessiva' ||
          enc.stepId === 'm002_explorar_colher')
          ? 'm002_filtrar_luz'
          : enc.stepId,
    },
  };
  return { world: next, audioCue: 'cup_slide', changed: true };
}

export function advanceEncounter002(
  world: WorldState,
  choiceId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  const beat = getEncounter002Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter002;
  const baseEnc: Encounter002State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
  };

  switch (choiceId) {
    case 'olhar_mesa_002':
    case 'olhar_cafe_002':
      return {
        world: {
          ...world,
          encounter002: {
            ...baseEnc,
            coffeeReflectionObserved: true,
            stepId: 'm002_luz_excessiva',
            bodePose: 'olhar_xicara',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'girar_colher_002':
    case 'perguntar_sorriso_002': {
      const spun = rotateSpoonIn002(
        { ...world, encounter002: { ...baseEnc, stepId: 'm002_explorar_colher' } },
        32
      );
      return {
        ...spun,
        world: {
          ...spun.world,
          encounter002: {
            ...spun.world.encounter002,
            stepId: 'm002_explorar_colher',
            bodePose: 'manipular_objeto',
          },
        },
      };
    }

    case 'erguer_pano_002':
      return toggleClothFilterIn002({ ...world, encounter002: baseEnc }, false);

    case 'pedir_bode_pano_002':
      return toggleClothFilterIn002({ ...world, encounter002: baseEnc }, true);

    case 'observar_contraste_002':
    case 'comentar_desapareceu_002':
      return {
        world: {
          ...world,
          lastObservation:
            'Sob a luz filtrada pelo pano bordô, o sorriso forçado da prata cede e o rosto na superfície do café enfim se distingue.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene002SpoonInspected: true,
              scene002GlareFiltered: true,
              scene002ReflectionsCompared: true,
              clothStained: true,
            },
          },
          encounter002: {
            ...baseEnc,
            reflectionsCompared: true,
            stepId: 'm002_comparacao',
            bodePose: 'sorriso_discreto',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'steam_presence',
        changed: true,
      };

    case 'devolver_pano_mesa_002':
    case 'permanecer_manha_002': {
      const returnedCloth = choiceId === 'devolver_pano_mesa_002';
      const staged: WorldState = {
        ...world,
        tableObjects: {
          ...world.tableObjects,
          pano: {
            ...world.tableObjects.pano,
            active: returnedCloth ? false : world.tableObjects.pano.active,
          },
        },
        visit: {
          ...world.visit,
          episodeId: '002',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene002GlareActive: false,
            scene002SpoonInspected: true,
            scene002GlareFiltered: true,
            scene002ReflectionsCompared: true,
            clothStained: true,
          },
        },
        encounter002: {
          ...baseEnc,
          clothOnLamp: returnedCloth ? false : baseEnc.clothOnLamp,
          clothReturnedToTable: returnedCloth ? true : baseEnc.clothReturnedToTable,
          lampHarshness: 0.3,
          conversationFinished: true,
          stepId: 'm002_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const concluded = concludeEpisode(staged, '002', {
        variation: returnedCloth ? 'cloth_returned_after_filter' : 'kept_filtered_light',
        customObservation:
          '“Máscara também brilha quando está bem polida.” A segunda manhã permanece tranquila para ficar o quanto quiser.',
        outcomeMode: 'realized',
      });
      return { world: concluded, audioCue: returnedCloth ? 'cup_slide' : 'none', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

export function askEverydayTopicIn002(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const topic = EVERYDAY_TOPICS_002.find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  const enc = world.encounter002;
  const explored = enc.exploredEverydayTopics.includes(topic.id)
    ? enc.exploredEverydayTopics
    : [...enc.exploredEverydayTopics, topic.id];
  return {
    world: {
      ...world,
      lastObservation: topic.reply,
      encounter002: {
        ...enc,
        bodeIdleBehavior: topic.pose,
        exploredEverydayTopics: explored,
        activeEverydayReply: topic.reply,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

// ============================================================================
// XÍCARA 003 — O NOME NO ESCURO
// ============================================================================

export function getEncounter003Step(world: WorldState): EncounterBeatView<Encounter003StepId> {
  const enc = world.encounter003;

  switch (enc.stepId) {
    case 'm003_chegada':
      return {
        stepId: 'm003_chegada',
        movement: 1,
        movementTitle: 'Terceira Manhã · Paredes Mais Próximas',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A cafeteria parece discretamente menor esta manhã. Na prateleira ao fundo alinham-se frascos escuros sem rótulo junto a um quadro negro fosco.',
        lines: [
          '— Terceira manhã. Você já entra sem olhar duas vezes para a maçaneta.',
          '— Hoje a sala amanheceu mais perto da mesa. E aquela xícara aí na sua frente já veio com um fio fino na porcelana.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'notar_quadro_003',
            label: '— O que você está escrevendo e apagando no quadro atrás de nós?',
            kind: 'speech',
          },
          {
            id: 'olhar_frascos_003',
            label: 'Observar a prateleira de frascos sem rótulo',
            kind: 'action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm003_quadro_palavras':
      return {
        stepId: 'm003_quadro_palavras',
        movement: 2,
        movementTitle: 'Palavras Apagadas',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.medoReappeared
          ? 'O Bode passa o apagador de feltro pela lousa. A poeira branca assenta e, no centro escuro do quadro, reaparece uma única palavra: “Medo”.'
          : `No quadro negro lê-se em giz gasto a palavra “${enc.chalkWord}”. Os frascos escuros descansam em silêncio ao lado.`,
        lines: enc.medoReappeared
          ? [
              '— Eu escrevo “calma”, apago. Escrevo “ordem”, apago. E ela volta sozinha do mesmo jeito.',
              '— Olhe para a prateleira. Há um frasco sem rótulo esperando que alguém lhe devolva o nome.',
            ]
          : [
              '— Passo a manhã testando palavras bonitas na lousa. Nenhuma aguenta dez minutos sem virar pó.',
              '— Veja o que acontece quando eu passo o apagador mais uma vez.',
            ],
        bodePose: 'manipular_objeto',
        recommendedFraming: 'plano_encontro',
        choices: enc.medoReappeared
          ? [
              {
                id: 'examinar_frascos_003',
                label: 'Aproximar-se dos frascos sem rótulo na prateleira',
                kind: 'action',
              },
            ]
          : [
              {
                id: 'apagar_quadro_003',
                label: 'Acompanhar o Bode apagando o giz do quadro negro',
                kind: 'action',
              },
            ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm003_frascos_prateleira': {
      const openedMedo = enc.openedJars.includes('medo_escuro');
      return {
        stepId: 'm003_frascos_prateleira',
        movement: 3,
        movementTitle: 'Frascos Sem Rótulo',
        voiceKind: openedMedo ? 'narration' : 'bode_speech',
        speaker: openedMedo ? null : 'O Bode',
        sensoryProse: openedMedo
          ? 'Uma névoa fria e discreta escapa do frasco escuro destampado. No quadro negro, “Medo” acende-se em giz nítido.'
          : 'Quatro frascos escuros aguardam na prateleira sem etiqueta. Nenhum exige pressa ou ordem obrigatória.',
        lines: openedMedo
          ? [
              'O ar esfria um instante ao redor da mesa. No quadro negro, a palavra “Medo” não treme mais.',
            ]
          : [
              '— Não é um teste nem um inventário. Destampe o frasco que chamar sua mão — ou fique aqui comigo olhando o vidro escuro.',
            ],
        bodePose: openedMedo ? 'escuta' : 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: openedMedo
          ? [
              {
                id: 'resistir_nome_003',
                label: '— Não é medo. É só cansaço desta semana.',
                kind: 'speech',
              },
              {
                id: 'hesitar_nome_003',
                label: '— Talvez seja só apreensão… não precisa desse nome tão grande.',
                kind: 'speech',
              },
            ]
          : [
              {
                id: 'abrir_frasco_escuro_003',
                label: 'Destampar o frasco mais escuro da prateleira',
                kind: 'action',
              },
              {
                id: 'pedir_bode_abrir_003',
                label: '— Pode abrir aquele vidro escuro você mesmo?',
                kind: 'speech',
              },
            ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };
    }

    case 'm003_resistencia_xicara':
      return {
        stepId: 'm003_resistencia_xicara',
        movement: 4,
        movementTitle: 'A Rachadura na Xícara',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Enquanto o personagem recua diante da palavra, um fio escuro de café atravessa devagar a fissura da xícara e pousa no pires.',
        lines: [
          '— Repare na xícara diante de você. Ela não está julgando ninguém; só deixou passar o que o verniz já não segurava.',
          '— Nomear no escuro não obriga confissão. Só devolve contorno ao que andava solto pela sala.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'tocar_fissura_003',
            label: 'Tocar de leve a rachadura quente da xícara',
            kind: 'action',
          },
          {
            id: 'acompanhar_rotulo_003',
            label: '— Então escreva o nome no frasco.',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm003_rotulo_medo':
      return {
        stepId: 'm003_rotulo_medo',
        movement: 5,
        movementTitle: 'O Rótulo “Medo”',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O Bode escreve “Medo” à mão numa tira de papel pardo com letra firme e sem solenidade. Ao fundo, o contorno da porta estreita parece um pouco mais nítido.',
        lines: [
          '— Pronto. “Medo”, escrito à mão, sem letras garrafais nem alarme.',
          '— Então alguma coisa em você vai parar de usar máscara para ser ouvida.',
        ],
        bodePose: 'manipular_objeto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'fixar_frasco_prateleira_003',
            label: 'Ajudar a fixar o rótulo e devolver o frasco entre os demais',
            kind: 'action',
          },
          {
            id: 'observar_bode_guardar_003',
            label: 'Observar o Bode recolocar o frasco rotulado na prateleira',
            kind: 'action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm003_silencio_livre':
    default:
      return {
        stepId: 'm003_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Terceira Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'O frasco “Medo” repousa entre os demais vidros escuros na prateleira. A palavra permanece calma no quadro negro e a porta ao fundo distingue-se melhor.',
        lines: [
          'O café escuro assenta no pires e a chuva segue nos vidros altos. Você pode permanecer aqui ou explorar a cafeteria livremente.',
        ],
        bodePose: enc.bodeIdleBehavior ?? 'beber',
        recommendedFraming: 'plano_encontro',
        choices: [],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: true,
      };
  }
}

export function openJarIn003(world: WorldState, jarId: JarId): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const jar = APOTHECARY_JARS_003.find((j) => j.id === jarId);
  if (!jar) return { world, audioCue: 'none', changed: false };
  const enc = world.encounter003;
  const nextOpened = enc.openedJars.includes(jarId) ? enc.openedJars : [...enc.openedJars, jarId];
  const isMedo = Boolean(jar.triggersChalkMedo);

  const next: WorldState = {
    ...world,
    lastObservation: jar.sensoryText,
    narrativeObjects: isMedo
      ? updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
          present: true,
          status: 'Destampado na prateleira; o quadro negro exibiu “Medo”',
          event: { episodeId: '003', text: 'Destampado na terceira manhã; “Medo” surgiu no quadro.' },
        })
      : world.narrativeObjects,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene003OpenedJars: nextOpened,
        scene003ChalkMedoVisible:
          world.dramaturgia.sceneRuntime.scene003ChalkMedoVisible || isMedo,
      },
    },
    encounter003: {
      ...enc,
      openedJars: nextOpened,
      chalkWord: isMedo ? 'Medo' : enc.chalkWord,
      medoReappeared: enc.medoReappeared || isMedo,
      bodePose: isMedo ? 'escuta' : 'olhar_xicara',
      stepId:
        enc.stepId === 'm003_chegada' || enc.stepId === 'm003_quadro_palavras'
          ? 'm003_frascos_prateleira'
          : enc.stepId,
    },
  };
  return { world: next, audioCue: isMedo ? 'steam_presence' : 'ceramic', changed: true };
}

export function touchCrackIn003(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter003;
  const next: WorldState = {
    ...world,
    lastObservation:
      'A fissura fina na porcelana está morna sob os dedos; uma gota escura escorre devagar até o pires.',
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
      present: true,
      status: 'Com fissura fina aquecida e rastro discreto de café no pires',
      addProperties: ['fissura_fina'],
      event: { episodeId: '003', text: 'Fissura percebida durante a conversa da terceira manhã.' },
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene003CrackTouched: true,
      },
    },
    encounter003: {
      ...enc,
      crackTouched: true,
      bodePose: 'manipular_objeto',
      stepId: enc.stepId === 'm003_resistencia_xicara' ? 'm003_rotulo_medo' : enc.stepId,
      labelWrittenByBode: enc.stepId === 'm003_resistencia_xicara' ? true : enc.labelWrittenByBode,
    },
  };
  return { world: next, audioCue: 'ceramic', changed: true };
}

export function advanceEncounter003(
  world: WorldState,
  choiceId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  const beat = getEncounter003Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter003;
  const baseEnc: Encounter003State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
  };

  switch (choiceId) {
    case 'notar_quadro_003':
    case 'olhar_frascos_003':
      return {
        world: {
          ...world,
          encounter003: {
            ...baseEnc,
            stepId: 'm003_quadro_palavras',
            bodePose: 'manipular_objeto',
            chalkWord: 'Ordem',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'apagar_quadro_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O feltro apaga “Ordem”. Na lousa úmida de giz, a palavra “Medo” volta a aparecer em traço quieto.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene003ChalkMedoVisible: true,
            },
          },
          encounter003: {
            ...baseEnc,
            chalkErasedWords: [...baseEnc.chalkErasedWords, baseEnc.chalkWord],
            chalkWord: 'Medo',
            medoReappeared: true,
            bodePose: 'manipular_objeto',
          },
        },
        audioCue: 'steam_presence',
        changed: true,
      };

    case 'examinar_frascos_003':
      return {
        world: {
          ...world,
          encounter003: {
            ...baseEnc,
            stepId: 'm003_frascos_prateleira',
            bodePose: 'olhar_xicara',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'abrir_frasco_escuro_003':
    case 'pedir_bode_abrir_003':
      return openJarIn003({ ...world, encounter003: baseEnc }, 'medo_escuro');

    case 'resistir_nome_003':
    case 'hesitar_nome_003':
      return {
        world: {
          ...world,
          lastObservation:
            'No instante em que o personagem recua diante da palavra, um fio fino de café vaza pela rachadura da xícara até o pires.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
            present: true,
            status: 'Vazou um fio fino de café durante a hesitação diante do nome',
            addProperties: ['fissura_fina', 'rastro_cafe'],
            event: {
              episodeId: '003',
              text: 'Um fio de café escorreu pela rachadura na terceira manhã.',
            },
          }),
          encounter003: {
            ...baseEnc,
            cupLeaking: true,
            stepId: 'm003_resistencia_xicara',
            bodePose: 'olhar_xicara',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };

    case 'tocar_fissura_003':
      return touchCrackIn003({ ...world, encounter003: baseEnc });

    case 'acompanhar_rotulo_003':
      return {
        world: {
          ...world,
          encounter003: {
            ...baseEnc,
            labelWrittenByBode: true,
            stepId: 'm003_rotulo_medo',
            bodePose: 'manipular_objeto',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'fixar_frasco_prateleira_003':
    case 'observar_bode_guardar_003': {
      const participated = choiceId === 'fixar_frasco_prateleira_003';
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '003',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
          present: true,
          status: 'Mais nítida nos fundos da cafeteria após a nomeação no escuro',
          addProperties: ['nitida_003'],
          event: {
            episodeId: '003',
            text: 'Seu contorno ficou discretamente mais nítido após o frasco “Medo” receber rótulo.',
          },
        }),
        dramaturgia: {
          ...world.dramaturgia,
          medoLabeled: true,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene003OpenedJars: baseEnc.openedJars.includes('medo_escuro')
              ? baseEnc.openedJars
              : [...baseEnc.openedJars, 'medo_escuro'],
            scene003ChalkMedoVisible: true,
            scene003MedoNamed: true,
          },
        },
        encounter003: {
          ...baseEnc,
          labelWrittenByBode: true,
          playerParticipatedLabel: participated,
          jarPlacedOnShelf: true,
          conversationFinished: true,
          stepId: 'm003_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const concluded = concludeEpisode(staged, '003', {
        variation: participated ? 'player_assisted_medo_label' : 'bode_placed_medo_jar',
        customObservation:
          'O frasco “Medo” retorna à prateleira entre os demais. Ao fundo, a porta estreita mostra seu contorno com mais clareza.',
        outcomeMode: 'realized',
      });
      return { world: concluded, audioCue: 'steam_presence', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

export function askEverydayTopicIn003(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const topic = EVERYDAY_TOPICS_003.find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  const enc = world.encounter003;
  const explored = enc.exploredEverydayTopics.includes(topic.id)
    ? enc.exploredEverydayTopics
    : [...enc.exploredEverydayTopics, topic.id];
  return {
    world: {
      ...world,
      lastObservation: topic.reply,
      encounter003: {
        ...enc,
        bodeIdleBehavior: topic.pose,
        exploredEverydayTopics: explored,
        activeEverydayReply: topic.reply,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

// ============================================================================
// XÍCARA 014 — A MARCA NA XÍCARA (ISOLATED MATERIAL LANGUAGE VALIDATION)
// ============================================================================

export function isIntactRimOriented(angleDeg: number): boolean {
  const norm = normalizeAngle(angleDeg);
  return norm >= 120 && norm <= 255;
}

export function getEncounter014Step(world: WorldState): EncounterBeatView<Encounter014StepId> {
  const enc = world.encounter014;
  const intactNow = isIntactRimOriented(enc.cupAngle);

  switch (enc.stepId) {
    case 'm014_chegada':
      return {
        stepId: 'm014_chegada',
        movement: 1,
        movementTitle: 'A Porcelana Marcada',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Sobre o pires repousa uma xícara antiga, cheia de café quente. Na borda frontal vê-se uma lasca, uma mancha antiga de café e uma rachadura fina.',
        lines: [
          '— Essa porcelana passou por alguns invernos aqui dentro. Tem lasca na borda, mancha antiga e um fio fino descendo pelo lado.',
          '— Antes de decidir o que fazer com ela, pegue devagar e gire a xícara. Veja o que ficou marcado e o que continua inteiro.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'iniciar_exame_014',
            label: 'Examinar a porcelana de perto e girar a xícara',
            kind: 'action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm014_examinar_porcelana':
      return {
        stepId: 'm014_examinar_porcelana',
        movement: 2,
        movementTitle: 'Exploração Livre da Borda',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: intactNow
          ? 'Ao girar a porcelana, o lado oposto revela uma borda lisa e inteira voltada para você — enquanto a lasca, a mancha e a rachadura continuam ali do outro lado.'
          : 'A lasca, a mancha de café e a fissura fina permanecem visíveis na borda frontal. Você pode girar a xícara livremente quantas vezes quiser sem pressa.',
        lines: intactNow
          ? [
              'Você encontrou o setor intacto da borda. A marca não desapareceu — apenas deixou de ocupar o lugar onde os lábios encostam.',
            ]
          : [
              'Gire a xícara sobre o pires para percorrer toda a borda. Girar apenas explora o objeto; a escolha vem depois.',
            ],
        bodePose: 'escuta',
        recommendedFraming: 'plano_detalhe',
        choices: enc.markExamined
          ? [
              {
                id: 'passar_decisao_014',
                label: 'Decidir como usar esta xícara',
                kind: 'action',
              },
            ]
          : [],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm014_decisao_uso':
      return {
        stepId: 'm014_decisao_uso',
        movement: 3,
        movementTitle: 'Decisão de Uso',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A xícara continua cheia e quente sobre o pires. Nenhuma gota foi bebida ainda; a marca segue presente.',
        lines: [
          '— Você viu a borda inteira e viu a lasca. Como prefere usar a xícara hoje?',
        ],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'decidir_borda_intacta_014',
            label: 'Orientar pela borda intacta, deixando a marca existir sem escondê-la',
            kind: 'action',
          },
          {
            id: 'decidir_marca_vista_014',
            label: 'Manter a marca à vista diante de mim sem dramatizar',
            kind: 'action',
          },
          {
            id: 'decidir_outra_xicara_014',
            label: '— Prefiro pedir outra xícara desta vez.',
            kind: 'speech',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm014_gesto_beber':
      return {
        stepId: 'm014_gesto_beber',
        movement: 4,
        movementTitle: 'O Gole',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          enc.orientationDecision === 'other_cup'
            ? 'O Bode traz outra porcelana limpa e deixa a xícara marcada em repouso ao lado — intacta em sua história.'
            : 'A porcelana está posicionada conforme sua escolha. O café continua quente e aguarda o gesto real de beber.',
        lines: [
          enc.orientationDecision === 'intact_rim'
            ? 'A borda lisa repousa voltada para você; do outro lado, a lasca e a mancha seguem presentes. Erga a xícara quando quiser beber.'
            : enc.orientationDecision === 'mark_visible'
              ? 'A marca permanece voltada para você, serena e legível. O café aguarda o primeiro gole.'
              : 'A outra xícara está servida ao lado da antiga, sem que nada tenha sido apagado ou jogado fora.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'beber_gole_014',
            label: 'Erguer a xícara e beber um gole de café',
            kind: 'action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm014_fechamento':
    default:
      return {
        stepId: 'm014_fechamento',
        movement: 5,
        movementTitle: 'Memória Sem Coroa',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O nível do café baixou após o gole. A lasca, a mancha e a rachadura fina permanecem visíveis na porcelana — nunca apagadas nem consertadas à força.',
        lines: [
          '— A cicatriz tem memória. Não tem coroa.',
          '— A peça não precisou fingir que nunca lascou para continuar servindo café quente.',
        ],
        bodePose: enc.bodeIdleBehavior ?? 'sorriso_discreto',
        recommendedFraming: 'plano_encontro',
        choices: [],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: false,
        canInspectDoor: false,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: true,
      };
  }
}

/**
 * Pure material exploration in Xícara 014:
 * Rotating the porcelain cup updates cupAngle, marks markExamined / intactRimFound,
 * and NEVER auto-concludes 014, NEVER locks a narrative decision, and NEVER consumes liquid!
 */
export function rotateCupIn014(world: WorldState, deltaDeg: number): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '014' || world.encounter014.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter014;
  const nextAngle = normalizeAngle(enc.cupAngle + deltaDeg);
  const intactNow = isIntactRimOriented(nextAngle);

  const obs = intactNow
    ? 'Você girou a porcelana até a borda lisa e intacta ficar voltada para você; a lasca, a mancha e a fissura seguem visíveis no lado oposto.'
    : 'Você gira a xícara devagar sobre o pires, percorrendo a lasca na borda, a mancha antiga e a rachadura fina.';

  const next: WorldState = {
    ...world,
    lastObservation: obs,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        angle: nextAngle,
        // STRICT INVARIANT: Rotating NEVER consumes liquid!
      },
    },
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene014MarkExamined: true,
      },
    },
    encounter014: {
      ...enc,
      cupAngle: nextAngle,
      markExamined: true,
      intactRimFound: enc.intactRimFound || intactNow,
      rotationCount: enc.rotationCount + 1,
      stepId: enc.stepId === 'm014_chegada' ? 'm014_examinar_porcelana' : enc.stepId,
    },
  };
  return { world: next, audioCue: 'ceramic', changed: true };
}

/**
 * Explicit drinking gesture in Xícara 014:
 * ONLY this physical gesture reduces liquid fill and closes into Bode's canonical line.
 */
export function sipCupIn014(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '014' || world.encounter014.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter014;
  if (enc.stepId !== 'm014_gesto_beber' && enc.stepId !== 'm014_fechamento') {
    return {
      world: {
        ...world,
        lastObservation:
          'Antes de beber, examine a porcelana e decida como prefere orientar a borda.',
      },
      audioCue: 'none',
      changed: false,
      rejected: true,
    };
  }
  const cup = world.tableObjects.xicara;
  if (cup.fill <= 0.06) {
    return {
      world: {
        ...world,
        lastObservation: 'Resta apenas o último rastro escuro no fundo da porcelana marcada.',
      },
      audioCue: 'ceramic',
      changed: false,
    };
  }

  const nextFill = Math.max(0, Number((cup.fill - 0.24).toFixed(2)));
  const facingCode =
    enc.orientationDecision === 'mark_visible' ? 'mark_toward_self' : 'intact_toward_self';

  const staged: WorldState = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        fill: nextFill,
      },
    },
    visit: {
      ...world.visit,
      episodeId: '014',
      phase: 'lingering',
      lingeredAfterConclusion: true,
    },
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene014MarkExamined: true,
        scene014FacingChoice: facingCode,
      },
    },
    encounter014: {
      ...enc,
      sipTakenIn014: true,
      sipsTaken: enc.sipsTaken + 1,
      sipAnimationNonce: enc.sipAnimationNonce + 1,
      conversationFinished: true,
      stepId: 'm014_fechamento',
      bodePose: 'sorriso_discreto',
      framing: 'plano_encontro',
    },
  };

  const concluded = concludeEpisode(staged, '014', {
    variation: enc.orientationDecision,
    customObservation:
      '“A cicatriz tem memória. Não tem coroa.” O café desceu quente e a marca permanece íntegra na porcelana.',
    outcomeMode: 'realized',
  });
  return { world: concluded, audioCue: 'sip', changed: true };
}

export function advanceEncounter014(
  world: WorldState,
  choiceId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '014' || world.encounter014.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  const beat = getEncounter014Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter014;
  const baseEnc: Encounter014State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
  };

  switch (choiceId) {
    case 'iniciar_exame_014':
      return {
        world: {
          ...world,
          encounter014: {
            ...baseEnc,
            stepId: 'm014_examinar_porcelana',
            bodePose: 'escuta',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };

    case 'passar_decisao_014':
      return {
        world: {
          ...world,
          encounter014: {
            ...baseEnc,
            stepId: 'm014_decisao_uso',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'decidir_borda_intacta_014':
    case 'decidir_marca_vista_014':
    case 'decidir_outra_xicara_014': {
      const decision: Encounter014Decision =
        choiceId === 'decidir_borda_intacta_014'
          ? 'intact_rim'
          : choiceId === 'decidir_marca_vista_014'
            ? 'mark_visible'
            : 'other_cup';
      const targetAngle =
        decision === 'intact_rim'
          ? 188
          : decision === 'mark_visible'
            ? 14
            : baseEnc.cupAngle;
      return {
        world: {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: {
              ...world.tableObjects.xicara,
              angle: targetAngle,
            },
          },
          lastObservation:
            decision === 'intact_rim'
              ? 'A borda intacta fica orientada para você sem apagar a lasca nem a mancha. O café ainda aguarda o gesto de beber.'
              : decision === 'mark_visible'
                ? 'A marca permanece à vista diante de você. O café quente aguarda seu gole.'
                : 'O Bode serve outra xícara limpa e conserva a peça marcada sobre a mesa.',
          encounter014: {
            ...baseEnc,
            cupAngle: targetAngle,
            intactRimFound: baseEnc.intactRimFound || decision === 'intact_rim',
            orientationDecision: decision,
            stepId: 'm014_gesto_beber',
            bodePose: decision === 'other_cup' ? 'servir_cafe' : 'repouso',
          },
        },
        audioCue: decision === 'other_cup' ? 'pour' : 'cup_slide',
        changed: true,
      };
    }

    case 'beber_gole_014':
      return sipCupIn014({ ...world, encounter014: baseEnc });

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

export function askEverydayTopicIn014(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '014' || world.encounter014.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const topic = EVERYDAY_TOPICS_014.find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  const enc = world.encounter014;
  const explored = enc.exploredEverydayTopics.includes(topic.id)
    ? enc.exploredEverydayTopics
    : [...enc.exploredEverydayTopics, topic.id];
  return {
    world: {
      ...world,
      lastObservation: topic.reply,
      encounter014: {
        ...enc,
        bodeIdleBehavior: topic.pose,
        exploredEverydayTopics: explored,
        activeEverydayReply: topic.reply,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

// ============================================================================
// SHARED MORNING COFFEE SIP & REFILL HELPERS FOR 002 / 003
// ============================================================================

export function sipCoffeeInActiveMorning(world: WorldState): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  if (active === '014') return sipCupIn014(world);
  if (active !== '002' && active !== '003') {
    return { world, audioCue: 'none', changed: false };
  }
  const cup = world.tableObjects.xicara;
  if (cup.fill <= 0.06) {
    return {
      world: {
        ...world,
        lastObservation: 'A xícara guarda apenas um último rastro escuro. Pode pedir mais ao Bode quando quiser.',
      },
      audioCue: 'ceramic',
      changed: false,
    };
  }
  const nextFill = Math.max(0, Number((cup.fill - 0.24).toFixed(2)));
  const obs =
    nextFill <= 0.08
      ? 'Você toma o último gole da manhã. O calor repousa no fundo da cerâmica.'
      : 'Você ergue a xícara e bebe devagar. O café escuro acompanha o ritmo calmo da mesa.';

  if (active === '002') {
    return {
      world: {
        ...world,
        lastObservation: obs,
        tableObjects: { ...world.tableObjects, xicara: { ...cup, fill: nextFill } },
        encounter002: {
          ...world.encounter002,
          sipsTaken: world.encounter002.sipsTaken + 1,
          sipAnimationNonce: world.encounter002.sipAnimationNonce + 1,
        },
      },
      audioCue: 'sip',
      changed: true,
    };
  }
  return {
    world: {
      ...world,
      lastObservation: obs,
      tableObjects: { ...world.tableObjects, xicara: { ...cup, fill: nextFill } },
      encounter003: {
        ...world.encounter003,
        sipsTaken: world.encounter003.sipsTaken + 1,
        sipAnimationNonce: world.encounter003.sipAnimationNonce + 1,
      },
    },
    audioCue: 'sip',
    changed: true,
  };
}

export function refillCoffeeInActiveMorning(world: WorldState): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  if (active !== '002' && active !== '003') {
    return { world, audioCue: 'none', changed: false };
  }
  let objects = world.tableObjects;
  let brewedFresh = false;
  if (objects.bule.fill <= 0.06) {
    objects = replenishKettleFreshBrew(objects);
    brewedFresh = true;
  }
  const transfer = transferCoffeeFromKettleToCup(objects, 0.84);
  if (transfer.transferred <= 0) {
    return {
      world: {
        ...world,
        lastObservation: 'A xícara ainda está cheia diante de você.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const obs = brewedFresh
    ? 'O Bode prepara café novo no bule de cobre e renova sua xícara sem pressa.'
    : 'O Bode inclina o bule de cobre e serve mais café quente na sua xícara.';
  const drink =
    world.currentDrink ??
    createCoffeeDrink({
      grain: 'meia_noite',
      aroma: 'cedro_fumaca',
      method: 'bule_cobre',
      customName: active === '002' ? 'Café da Segunda Manhã' : 'Café da Terceira Manhã',
      prepMode: 'artesanal',
    });

  if (active === '002') {
    return {
      world: {
        ...world,
        currentDrink: drink,
        lastObservation: obs,
        tableObjects: transfer.objects,
        encounter002: {
          ...world.encounter002,
          coffeeServed: true,
          bodePose: 'servir_cafe',
          bodeIdleBehavior: null,
          pourEventCount: world.encounter002.pourEventCount + 1,
        },
      },
      audioCue: brewedFresh ? 'kettle_brew' : 'pour',
      changed: true,
    };
  }
  return {
    world: {
      ...world,
      currentDrink: drink,
      lastObservation: obs,
      tableObjects: transfer.objects,
      encounter003: {
        ...world.encounter003,
        coffeeServed: true,
        bodePose: 'servir_cafe',
        bodeIdleBehavior: null,
        pourEventCount: world.encounter003.pourEventCount + 1,
      },
    },
    audioCue: brewedFresh ? 'kettle_brew' : 'pour',
    changed: true,
  };
}

export function setActiveMorningFraming(
  world: WorldState,
  framing: CameraFraming
): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  const nextPrefs = {
    ...world.preferences,
    preferredFraming: framing === 'vista_superior' ? world.preferences.preferredFraming : framing,
  };
  if (active === '002') {
    return {
      world: {
        ...world,
        perspective: framing === 'vista_superior' ? 'mesa' : 'sala',
        preferences: nextPrefs,
        encounter002: { ...world.encounter002, framing },
      },
      audioCue: 'none',
      changed: true,
    };
  }
  if (active === '003') {
    return {
      world: {
        ...world,
        perspective: framing === 'vista_superior' ? 'mesa' : 'sala',
        preferences: nextPrefs,
        encounter003: { ...world.encounter003, framing },
      },
      audioCue: 'none',
      changed: true,
    };
  }
  if (active === '014') {
    return {
      world: {
        ...world,
        perspective: framing === 'vista_superior' ? 'mesa' : 'sala',
        preferences: nextPrefs,
        encounter014: { ...world.encounter014, framing },
      },
      audioCue: 'none',
      changed: true,
    };
  }
  return { world, audioCue: 'none', changed: false };
}
