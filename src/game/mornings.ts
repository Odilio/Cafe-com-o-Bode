import { commitEpisodeConclusion } from './dramaturgia';
import {
  consumeCupLiquidWithReport,
  EncounterAudioCue,
  EncounterBeatView,
  EncounterTransitionResult,
  normalizeEmptiedCupState,
  replenishKettleFreshBrew,
  transferCoffeeFromKettleToCup,
  validateEncounterChoice,
} from './encounterEngine';
import { updateNarrativeObject } from './narrativeObjects';
import {
  CUP002_CLOTH_DRAPE_THRESHOLD,
  CUP002_CLOTH_PARTICIPATION_MIN,
  CUP002_OPTIMAL_CLOTH_COVERAGE,
  CUP002_PEAK_GLARE_ANGLE_DEG,
  CUP002_SPOON_LOGICAL_BOUNDS,
  evaluateLightReflectionStudy002,
} from './livingWorld';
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

export const CANONICAL_WORDS_003 = [
  'Raiva',
  'Inveja',
  'Medo',
  'Desejo',
  'Vergonha',
  'Luto',
] as const;

export function createInitialEncounter002State(): Encounter002State {
  return {
    stepId: 'm002_chegada',
    framing: 'plano_encontro',
    bodePose: 'manipular_objeto',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    lampHarshness: 1.0,
    clothOnLamp: false,
    clothCoverage: 0,
    clothReturnedToTable: false,
    clothPosition: 'table',
    affectedLightSource: 'none',
    hadFilteredLamp: false,
    earlySpoonTouched: false,
    earlyClothTouched: false,
    lampFlickered: false,
    reflectionSmileState: 'harsh_tense',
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
    contextualLeadLine: null,
  };
}

export function createInitialEncounter003State(): Encounter003State {
  return {
    stepId: 'm003_chegada',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    chalkWord: '',
    chalkBoardStage: 'blank',
    chalkWordsWritten: [],
    chalkWordsErased: false,
    chalkErasedWords: [],
    medoReappeared: false,
    jarOfferedOnTable: false,
    jarAngle: 0,
    openedJars: [],
    earlyJarOpened: false,
    crackNoticedEarly: false,
    crackTouched: false,
    resistanceSpoken: false,
    cupLeaking: false,
    leakDropCreated: false,
    leakAmountLost: 0,
    medoSpokenByProtagonist: false,
    cafeBreathed: false,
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
    contextualLeadLine: null,
  };
}

function withLeadLine(lead: string | null | undefined, lines: string[]): string[] {
  if (!lead) return lines;
  return [lead, ...lines];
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
      '— Serve para café derramado, para polir colher e, quando precisa, para lembrar a lâmpada de baixar a voz.',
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
    pose: 'inclinacao_cabeca',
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
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.earlyClothTouched
          ? 'Mesmo com a sua mão já testando o pano bordô, o Bode termina de polir a colher de prata devagar sob o facho alto da luminária branca.'
          : enc.earlySpoonTouched
            ? 'Você já moveu a colher polida sobre o carvalho; o Bode observa o clarão seco correr pelo metal enquanto pousa o pano bordô ao lado.'
            : 'O Bode está sentado à mesa polindo com vagar uma colher de prata. Acima de vocês, a lâmpada branca pende forte demais sobre o carvalho e a xícara fumegante.',
        lines: refusedYesterday
          ? [
              '— Voltou cedo. Desta vez servi o café sem perguntar antes — mas ele sabe esperar, se preferir.',
              '— Hoje a claridade desceu mais forte sobre a mesa.',
            ]
          : [
              '— Bom dia. O café já está na mesa, e a chuva lá fora resolveu insistir.',
              '— A lâmpada acima de nós amanheceu clara demais.',
            ],
        bodePose: 'manipular_objeto',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_mesa_002',
            label: '— Essa claridade toda cansa a vista. Até a colher parece brilhar demais.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'olhar_cafe_002',
            label: 'Inclinar-se sobre a superfície do café e a colher recém-polida',
            kind: 'action',
            presentation: 'world_action',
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
        movementTitle: 'O Rosto no Café e a Luz como Máscara',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.clothOnLamp
          ? 'Com o pano já erguido sob a cúpula, o clarão abrandou — mas o contraste entre a superfície do café e o metal polido continua à sua frente.'
          : 'Na superfície escura do café o reflexo parece composto demais sob o facho branco; na curva polida da colher, o mesmo rosto estica-se num sorriso tenso.',
        lines: withLeadLine(enc.contextualLeadLine, [
          '— Repare no rosto devolvido pelo café e no reflexo que corre na colher de prata.',
          '— Muita gente confunde claridade com sinceridade. Às vezes a luz forte só ajuda a manter a compostura no lugar.',
        ]),
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'perguntar_mascara_luz_002',
            label: '— Até a luz pode servir de máscara?',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'girar_colher_002',
            label: 'Girar a colher de prata sob o facho branco',
            kind: 'action',
            presentation: 'world_action',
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

    case 'm002_explorar_colher': {
      const study002 = evaluateLightReflectionStudy002(world);
      const legibleNow = study002.isLegibleForDiscovery;
      return {
        stepId: 'm002_explorar_colher',
        movement: 3,
        movementTitle: 'A Colher Polida e o Anteparo',
        beatKind: legibleNow ? 'reading_advance' : 'material_action',
        conductionOwner: legibleNow ? 'environment_event' : 'player_action',
        autonomousAdvanceChoiceId: legibleNow ? 'observar_luz_filtrada_002' : undefined,
        autonomousDelayMs: legibleNow ? 1800 : undefined,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: legibleNow
          ? 'O pano bordô amortiza o excesso da luminária branca enquanto o ângulo da prata desvia o brilho direto. A sala ficou menos clara, mas cada contorno sobre o carvalho ficou legível.'
          : study002.lightRegime === 'too_dark'
            ? 'Com a luz contida demais sobre a mesa, o escuro apaga o contorno na prata quase tanto quanto o clarão.'
            : 'Na prata polida, o reflexo insiste num sorriso forçado e duro sob a lâmpada branca. Sobre a madeira repousa o pano bordô ao alcance da mão.',
        lines: withLeadLine(
          enc.contextualLeadLine,
          legibleNow
            ? [
                '— Principalmente a luz. Claridade demais não revela; achata o cansaço e lustra o sorriso até parecer de catálogo.',
                '— Veja como a luz filtrada pelo pano bordô deixou a mesa menos brilhante e, ainda assim, mais nítida.',
              ]
            : [
                '— Principalmente a luz. Brilho demais não revela; achata tudo que precisa de sombra para ter contorno.',
                '— A luz também precisa aprender quando deve parar.',
              ]
        ),
        bodePose: legibleNow ? 'inclinacao_cabeca' : 'manipular_objeto',
        recommendedFraming: 'plano_encontro',
        choices: legibleNow
          ? [
              {
                id: 'observar_luz_filtrada_002',
                label: 'Observar a mesa menos clara, porém mais legível sob o pano',
                kind: 'action',
                presentation: 'world_action',
              },
            ]
          : enc.clothOnLamp
            ? [
                {
                  id: 'girar_colher_002',
                  label: 'Inclinar a colher de prata para fora do brilho direto',
                  kind: 'action',
                  presentation: 'world_action',
                },
                {
                  id: 'pedir_bode_pano_002',
                  label: '— Pode mostrar como a luz filtrada e a colher se ajustam juntas?',
                  kind: 'speech',
                  presentation: 'dialogue',
                },
              ]
            : [
                {
                  id: 'erguer_pano_002',
                  label: 'Posicionar o pano bordô parcialmente sob a luminária branca',
                  kind: 'action',
                  presentation: 'world_action',
                },
                {
                  id: 'pedir_bode_pano_002',
                  label: '— Pode filtrar um pouco essa lâmpada com o pano?',
                  kind: 'speech',
                  presentation: 'dialogue',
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

    case 'm002_filtrar_luz':
      return {
        stepId: 'm002_filtrar_luz',
        movement: 4,
        movementTitle: 'Menos Clara, Mais Visível',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'O pano bordô filtra parcialmente o facho branco e absorve uma mancha escura do calor próximo à cúpula. A mesa fica mais recolhida, e paradoxalmente mais visível: no café e na colher, o brilho duro cede lugar a contornos reais.',
        lines: [
          'Com menos clarão, a prata deixa de impor um sorriso apressado. Os veios do carvalho, a borda da xícara e o cansaço no reflexo tornam-se enfim distinguíveis.',
        ],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'retirar_pano_002',
            label: 'Retirar o pano bordô da luminária e devolvê-lo manchado à mesa',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'comentar_desapareceu_002',
            label: '— A mesa ficou mais escura, mas agora consigo enxergar melhor.',
            kind: 'speech',
            presentation: 'dialogue',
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

    case 'm002_pano_retirado':
      return {
        stepId: 'm002_pano_retirado',
        movement: 5,
        movementTitle: 'A Luz Verdadeira e a Falsa',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'De volta sobre o carvalho, o pano bordô conserva a mancha escura. Sem o anteparo, a claridade branca volta a cair dura sobre a mesa — agora reconhecível pelo que faz ao reflexo.',
        lines: withLeadLine(enc.contextualLeadLine, [
          '— Máscara também brilha quando está bem polida.',
          '— A luz verdadeira deixa você mais inteiro. A falsa deixa você mais aceitável.',
        ]),
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'observar_contraste_002',
            label: 'Olhar novamente o reflexo no café e na colher sob a lâmpada',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_inteiro_002',
            label: '— E quando a luz falsa volta, como a gente não cai de novo no mesmo brilho?',
            kind: 'speech',
            presentation: 'dialogue',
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
        movement: 6,
        movementTitle: 'A Oscilação da Lâmpada',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'devolver_pano_mesa_002',
        autonomousDelayMs: 2800,
        voiceKind: enc.contextualLeadLine ? 'bode_speech' : 'narration',
        speaker: enc.contextualLeadLine ? 'O Bode' : null,
        sensoryProse:
          'A lâmpada branca acima da mesa oscila num estalo breve de filamento. No instante em que a claridade vacila, o sorriso forçado descola-se do reflexo no café e na prata, deixando apenas um rosto quieto.',
        lines: withLeadLine(enc.contextualLeadLine, [
          'O Bode não diz nada durante a oscilação; apenas acompanha com os olhos a colher perder o exagero e o café assentar seu espelho escuro.',
        ]),
        lineSpeakers: enc.contextualLeadLine ? ['bode', 'narrator'] : ['narrator'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'permanecer_manha_002',
            label: '— Agora o rosto na mesa parece meu, sem fazer força.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'devolver_pano_mesa_002',
            label: 'Repousar as mãos ao lado do pano manchado e da xícara',
            kind: 'action',
            presentation: 'world_action',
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
        movement: 7,
        movementTitle: 'Permanência · Segunda Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'A segunda manhã repousa após a oscilação da lâmpada. O pano bordô conserva a mancha escura sobre a madeira; você pode beber, observar a mesa ou partir quando quiser.',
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

/**
 * Confirms Cup 002's optical discovery once the perceptual legibility model (`Q >= 0.78`
 * with effective cloth participation) has been reached and sustained during `m002_explorar_colher`.
 * Preserves cloth stain, narrative beat progression, and never resurrects the forced smile after `settled_true`.
 */
export function confirmOpticalDiscoveryIn002(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  if (enc.reflectionSmileState === 'settled_true' || enc.stepId !== 'm002_explorar_colher') {
    return { world, audioCue: 'none', changed: false };
  }
  const study = evaluateLightReflectionStudy002(world);
  if (!study.isLegibleForDiscovery) {
    return { world, audioCue: 'none', changed: false };
  }
  const obs =
    'No contraste equilibrado sob o pano bordô, a sombra comum recua e o sorriso forçado na prata torna-se nítido. O linho guarda uma mancha escura.';
  const prevPhases = enc.observedOpticalPhases ?? ['before'];
  const nextPhases: Array<'before' | 'during' | 'after'> = prevPhases.includes('during')
    ? prevPhases
    : [...prevPhases, 'during'];

  return {
    world: {
      ...world,
      lastObservation: obs,
      tableObjects: {
        ...world.tableObjects,
        pano: { ...world.tableObjects.pano, active: true },
      },
      narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'pano_bordo', {
        status: 'Ergue-se como anteparo parcial à luminária branca, manchado de leve',
        addProperties: ['manchado'],
        event: {
          episodeId: '002',
          text: 'Posicionado sob a luminária branca até equilibrar o contraste sobre a prata.',
        },
      }),
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene002GlareActive: false,
          scene002GlareFiltered: true,
          clothStained: true,
        },
      },
      encounter002: {
        ...enc,
        clothOnLamp: true,
        clothPosition: 'lamp',
        affectedLightSource: 'overhead_lamp',
        hadFilteredLamp: true,
        reflectionSmileState: 'softened',
        observedOpticalPhases: nextPhases,
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_detalhe',
        stepId: 'm002_filtrar_luz',
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function rotateSpoonIn002(
  world: WorldState,
  deltaDeg = 28,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002') {
    return { world, audioCue: 'none', changed: false };
  }
  const nextAngle = normalizeAngle(world.tableObjects.colher.angle + deltaDeg);
  const enc = world.encounter002;
  const isEarly = enc.stepId === 'm002_chegada' || enc.stepId === 'm002_luz_excessiva';
  const previewWorld: WorldState = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      colher: { ...world.tableObjects.colher, angle: nextAngle },
    },
  };
  const optical = evaluateLightReflectionStudy002(previewWorld);
  const isPostDiscovery = enc.reflectionSmileState === 'settled_true' || enc.isDwellingInSilence;
  const obs =
    enc.reflectionSmileState === 'settled_true'
      ? 'A colher gira devagar sem devolver o sorriso forçado; a prata apenas acompanha o contorno quieto da mesa.'
      : optical.lightRegime === 'too_dark'
        ? 'A prata gira no escuro denso; sem luz suficiente, os contornos quase desaparecem no metal.'
        : optical.isLegibleForDiscovery
          ? 'No contraste contido pelo pano bordô, o brilho cede na concha da prata e o sorriso forçado aparece nítido.'
          : optical.spoonDeflectsGlare
            ? 'Ao inclinar a colher fora do eixo direto da lâmpada, o brilho corre pela curva do metal e o contorno responde.'
            : 'A colher de prata apanha de frente o facho branco: o reflexo direto achata o metal polido.';

  const prevPhases = enc.observedOpticalPhases ?? [];
  const nextPhases = prevPhases.includes(optical.comparisonPhase)
    ? prevPhases
    : [...prevPhases, optical.comparisonPhase];

  const alreadyDiscovered = enc.spoonObserved || isPostDiscovery;
  const next: WorldState = {
    ...world,
    lastObservation: isPostDiscovery ? world.lastObservation : obs,
    tableObjects: {
      ...world.tableObjects,
      colher: { ...world.tableObjects.colher, angle: nextAngle },
    },
    narrativeObjects: alreadyDiscovered
      ? world.narrativeObjects
      : updateNarrativeObject(world.narrativeObjects, 'colher_prata', {
          status: optical.isLegibleForDiscovery
            ? 'Prata sob contraste equilibrado, livre do brilho ofuscante'
            : optical.spoonDeflectsGlare
              ? 'Inclinada fora do clarão direto, expondo a tensão sob o sorriso'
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
      earlySpoonTouched: enc.earlySpoonTouched || isEarly,
      spoonRotationCount: enc.spoonRotationCount + 1,
      observedOpticalPhases: nextPhases,
      bodePose: isEarly || alreadyDiscovered ? enc.bodePose : 'olhar_xicara',
      stepId: enc.stepId,
    },
  };

  if (
    options?.allowStepAdvance &&
    !isEarly &&
    enc.stepId === 'm002_explorar_colher' &&
    optical.isLegibleForDiscovery
  ) {
    const confirmed = confirmOpticalDiscoveryIn002(next);
    if (confirmed.changed) {
      return { world: confirmed.world, audioCue: 'silver', changed: true };
    }
  }

  return { world: next, audioCue: 'silver', changed: true };
}

/**
 * Repositions the silver spoon across the oak tabletop in Cup 002 (Part IV — Item 31).
 * Allows sliding the spoon into or out of the cloth's projected filtered region while
 * preserving the mandatory participation of the burgundy cloth (`clothParticipates`).
 */
export function moveSpoonIn002(
  world: WorldState,
  logicalX: number,
  logicalY: number,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  const clampedX = Math.round(
    Math.max(CUP002_SPOON_LOGICAL_BOUNDS.minX, Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxX, logicalX))
  );
  const clampedY = Math.round(
    Math.max(CUP002_SPOON_LOGICAL_BOUNDS.minY, Math.min(CUP002_SPOON_LOGICAL_BOUNDS.maxY, logicalY))
  );
  const movedDist = Math.hypot(
    clampedX - world.tableObjects.colher.x,
    clampedY - world.tableObjects.colher.y
  );
  if (movedDist < 1) {
    return { world, audioCue: 'none', changed: false };
  }

  const nextColher = { ...world.tableObjects.colher, x: clampedX, y: clampedY };
  const previewWorld: WorldState = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      colher: nextColher,
    },
  };
  const optical = evaluateLightReflectionStudy002(previewWorld);
  const isEarly = enc.stepId === 'm002_chegada' || enc.stepId === 'm002_luz_excessiva';
  const alreadyDiscovered =
    enc.lampFlickered ||
    enc.isDwellingInSilence ||
    enc.reflectionSmileState === 'settled_true' ||
    enc.stepId === 'm002_filtrar_luz' ||
    enc.stepId === 'm002_pano_retirado' ||
    enc.stepId === 'm002_comparacao' ||
    enc.stepId === 'm002_silencio_livre';

  const obs =
    enc.reflectionSmileState === 'settled_true'
      ? 'A colher desliza pelo carvalho entre luz e sombra; na concha de prata o rosto segue calmo e inteiro.'
      : optical.isLegibleForDiscovery
        ? 'Você desliza a prata para dentro da faixa filtrada pelo pano; a sombra na madeira suaviza e o sorriso tenso desponta nítido na concha.'
        : optical.lightBoundaryCrossesSpoon
          ? 'A borda da luz filtrada atravessa a colher: metade da prata ainda brilha seca enquanto a concha entra em penumbra.'
          : optical.lightRegime === 'too_dark'
            ? 'Mais fundo na sombra do pano, a prata escurece demais e o contorno volta a sumir.'
            : 'Você desliza a colher sobre o carvalho, mas sob o clarão direto da luminária a prata ainda achata o reflexo.';

  const next: WorldState = {
    ...previewWorld,
    lastObservation: alreadyDiscovered ? world.lastObservation : obs,
    encounter002: {
      ...enc,
      spoonObserved: true,
      earlySpoonTouched: enc.earlySpoonTouched || isEarly,
      bodePose: isEarly || alreadyDiscovered ? enc.bodePose : 'olhar_xicara',
    },
  };

  if (
    options?.allowStepAdvance &&
    !isEarly &&
    enc.stepId === 'm002_explorar_colher' &&
    optical.isLegibleForDiscovery
  ) {
    const confirmed = confirmOpticalDiscoveryIn002(next);
    if (confirmed.changed) {
      return { world: confirmed.world, audioCue: 'silver', changed: true };
    }
  }

  return { world: next, audioCue: 'silver', changed: true };
}

/**
 * Toggling the burgundy cloth between the oak tabletop (0) and the balanced partial-filtering
 * region (`CUP002_OPTIMAL_CLOTH_COVERAGE`, 0.65) under the harsh white overhead lamp.
 * - Strictly targets the overhead white lamp ('overhead_lamp'), NEVER the low brass candle.
 * - Never pushes coverage to smothering darkness (`1.0`) when filtering for contrast.
 * - Normal manipulation (`byBode = false`) ONLY acts on the cloth and NEVER silently rotates
 *   the spoon behind the player's back (Item 34). Only an explicit Bode demonstration (`byBode = true`)
 *   visibly adjusts both cloth and spoon together.
 * - Removing the cloth restores present harsh white glare while preserving historical filtering & stain.
 */
export function toggleClothFilterIn002(
  world: WorldState,
  byBode = false,
  allowStepAdvance = false
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  const currentCoverage =
    typeof enc.clothCoverage === 'number' ? enc.clothCoverage : enc.clothOnLamp ? 1 : 0;
  const nextOnLamp = !(enc.clothOnLamp || currentCoverage >= CUP002_CLOTH_DRAPE_THRESHOLD);
  const nextCoverage = nextOnLamp ? CUP002_OPTIMAL_CLOTH_COVERAGE : 0;
  const isEarly = enc.stepId === 'm002_chegada' || enc.stepId === 'm002_luz_excessiva';

  // Item 34: Normal cloth manipulation NEVER silently auto-rotates the spoon.
  // Only an explicit Bode demonstration (byBode === true) visibly adjusts both the cloth and spoon angle.
  const currentSpoonAngle = world.tableObjects.colher.angle;
  const currentG = Math.abs(
    Math.cos(((currentSpoonAngle - CUP002_PEAK_GLARE_ANGLE_DEG) * Math.PI) / 180)
  );
  const shouldAdjustSpoonForBodeDemo =
    byBode && nextOnLamp && allowStepAdvance && !isEarly && enc.stepId === 'm002_explorar_colher' && currentG > 0.43;
  const nextSpoonAngle = shouldAdjustSpoonForBodeDemo
    ? normalizeAngle(CUP002_PEAK_GLARE_ANGLE_DEG + 72)
    : currentSpoonAngle;

  const stagedForStudy: WorldState = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      colher: { ...world.tableObjects.colher, angle: nextSpoonAngle },
      vela:
        nextOnLamp && allowStepAdvance && !isEarly && byBode
          ? { ...world.tableObjects.vela, active: true }
          : world.tableObjects.vela,
    },
    encounter002: {
      ...enc,
      clothCoverage: nextCoverage,
      clothOnLamp: nextOnLamp,
    },
  };
  const study = evaluateLightReflectionStudy002(stagedForStudy);

  const obs = nextOnLamp
    ? byBode
      ? shouldAdjustSpoonForBodeDemo
        ? 'O Bode ergue o pano bordô como anteparo parcial sob a luminária branca e inclina de leve a colher de prata para fora do clarão direto; o contorno tenso surge nítido no metal e o linho ganha uma mancha escura.'
        : 'O Bode ergue o pano bordô como anteparo parcial sob a luminária branca. A mesa fica menos clara e mais visível; o linho ganha uma mancha escura.'
      : study.isLegibleForDiscovery
        ? 'Você posiciona o pano bordô parcialmente sob a luminária branca. O clarão recua, os contornos reaparecem nítidos na prata e o tecido ganha uma mancha escura.'
        : 'Você posiciona o pano bordô parcialmente sob a luminária branca. A luz filtrada cai sobre a mesa e mancha de leve o linho, mas o brilho direto na concha da prata ainda disputa o contorno.'
    : 'Você retira o pano bordô da luminária e o devolve manchado ao carvalho. A luz branca volta a cair dura sobre a mesa.';

  const nextSmileState =
    enc.lampFlickered || enc.reflectionSmileState === 'settled_true'
      ? 'settled_true'
      : study.isLegibleForDiscovery || nextOnLamp
        ? 'softened'
        : 'harsh_tense';

  const nextStepId: Encounter002StepId =
    !allowStepAdvance || isEarly
      ? enc.stepId
      : nextOnLamp && enc.stepId === 'm002_explorar_colher' && study.isLegibleForDiscovery
        ? 'm002_filtrar_luz'
        : !nextOnLamp && enc.stepId === 'm002_filtrar_luz'
          ? 'm002_pano_retirado'
          : enc.stepId;

  const isPostDiscoveryExperiment =
    enc.hadFilteredLamp ||
    enc.lampFlickered ||
    enc.isDwellingInSilence ||
    enc.reflectionSmileState === 'settled_true';
  const shouldRecordDiscovery = !isPostDiscoveryExperiment || nextStepId !== enc.stepId;
  const markStain = nextOnLamp;

  const next: WorldState = {
    ...stagedForStudy,
    lastObservation: shouldRecordDiscovery ? obs : world.lastObservation,
    tableObjects: {
      ...stagedForStudy.tableObjects,
      pano: { ...stagedForStudy.tableObjects.pano, active: nextOnLamp },
    },
    narrativeObjects: shouldRecordDiscovery
      ? updateNarrativeObject(world.narrativeObjects, 'pano_bordo', {
          status: nextOnLamp
            ? 'Ergue-se como anteparo parcial à luminária branca, manchado de leve'
            : 'Devolvido à mesa com uma mancha escura de uso',
          addProperties: ['manchado'],
          event: {
            episodeId: '002',
            text: 'Usado para amortecer o clarão branco da luminária sobre a xícara e a colher.',
          },
        })
      : world.narrativeObjects,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene002GlareActive: !nextOnLamp && !enc.lampFlickered,
        scene002GlareFiltered:
          world.dramaturgia.sceneRuntime.scene002GlareFiltered || markStain,
        clothStained: world.dramaturgia.sceneRuntime.clothStained || markStain,
      },
    },
    encounter002: {
      ...enc,
      lampHarshness: Number(study.glareLevel.toFixed(3)),
      clothOnLamp: nextOnLamp,
      clothCoverage: nextCoverage,
      clothPosition: nextOnLamp ? 'lamp' : 'table',
      affectedLightSource: nextOnLamp ? 'overhead_lamp' : 'none',
      hadFilteredLamp: enc.hadFilteredLamp || markStain,
      clothReturnedToTable: !nextOnLamp && enc.clothOnLamp ? true : enc.clothReturnedToTable,
      earlyClothTouched: enc.earlyClothTouched || isEarly,
      spoonObserved: enc.spoonObserved || shouldAdjustSpoonForBodeDemo,
      spoonRotationCount: shouldAdjustSpoonForBodeDemo ? enc.spoonRotationCount + 1 : enc.spoonRotationCount,
      reflectionSmileState: nextSmileState,
      observedOpticalPhases: Array.from(
        new Set<'before' | 'during' | 'after'>([
          ...(enc.observedOpticalPhases ?? ['before']),
          nextOnLamp ? 'during' : 'after',
        ])
      ),
      bodeAdjustedCloth: enc.bodeAdjustedCloth || byBode,
      bodePose: byBode
        ? 'manipular_objeto'
        : isEarly || !shouldRecordDiscovery
          ? enc.bodePose
          : 'inclinacao_cabeca',
      framing: nextStepId === 'm002_filtrar_luz' ? 'plano_detalhe' : enc.framing,
      stepId: nextStepId,
    },
  };
  return { world: next, audioCue: 'cloth', changed: true };
}

/**
 * Continuous drag/positioning of the burgundy cloth between the oak tabletop (0)
 * and full overhead lamp coverage (1) in Cup 002.
 * Evaluates the continuous perceptual optical model (`L`, `G`, `B`, `Q`):
 * - Intermediate coverage builds contrast (`B`), whereas smothering (`~1.0`) plunges into darkness.
 * - Recognition depends on `Q >= 0.78` with cloth participation, never solely on `clothCoverage >= 0.78`.
 */
export function setClothCoverageIn002(
  world: WorldState,
  coverage: number,
  options?: { allowStepAdvance?: boolean; allowEarlyDrape?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  const clamped = Math.max(0, Math.min(1, Number(coverage.toFixed(3))));
  const wasOnLamp = enc.clothOnLamp;
  const isEarly =
    !options?.allowEarlyDrape &&
    (enc.stepId === 'm002_chegada' || enc.stepId === 'm002_luz_excessiva');
  const nextOnLamp = !isEarly && clamped >= CUP002_CLOTH_DRAPE_THRESHOLD;
  const nextPosition = nextOnLamp ? 'lamp' : clamped >= 0.16 ? 'held' : 'table';

  const previewWorld: WorldState = {
    ...world,
    encounter002: {
      ...enc,
      clothCoverage: clamped,
      clothOnLamp: nextOnLamp,
    },
  };
  const study = evaluateLightReflectionStudy002(previewWorld);
  const nextHarshness = Number(study.glareLevel.toFixed(3));
  const isSettled = enc.lampFlickered || enc.reflectionSmileState === 'settled_true';
  const nextSmileState = isSettled
    ? 'settled_true'
    : study.isLegibleForDiscovery
      ? 'softened'
      : 'harsh_tense';

  const allowAdvance = Boolean(options?.allowStepAdvance) && !isEarly;
  const nextStepId: Encounter002StepId = !allowAdvance
    ? enc.stepId
    : study.isLegibleForDiscovery && enc.stepId === 'm002_explorar_colher'
      ? 'm002_filtrar_luz'
      : clamped <= 0.25 && enc.stepId === 'm002_filtrar_luz'
        ? 'm002_pano_retirado'
        : enc.stepId;

  const reachedLegible = !isEarly && study.isLegibleForDiscovery && !enc.hadFilteredLamp;
  const loweredBack = !isEarly && clamped <= 0.25 && (wasOnLamp || enc.stepId === 'm002_filtrar_luz');
  const markStain = !isEarly && (study.isLegibleForDiscovery || nextStepId === 'm002_filtrar_luz');
  const isPostDiscoveryExperiment =
    enc.hadFilteredLamp ||
    enc.lampFlickered ||
    enc.isDwellingInSilence ||
    enc.reflectionSmileState === 'settled_true';
  const shouldRecordDiscovery =
    (!isPostDiscoveryExperiment || nextStepId !== enc.stepId) &&
    (reachedLegible || loweredBack || nextStepId === 'm002_filtrar_luz');

  const obs =
    nextStepId === 'm002_filtrar_luz' || reachedLegible
      ? 'Você ergue o pano bordô sob a luminária branca: o clarão cede até o contraste legível, o sorriso na prata aparece nítido e o tecido guarda uma mancha escura.'
      : loweredBack
        ? 'Você traz o pano bordô manchado de volta ao carvalho. O clarão branco retorna sobre a mesa.'
        : study.lightRegime === 'too_dark'
          ? 'Coberta demais, a luminária quase apaga a mesa; sem luz suficiente, os contornos somem na sombra.'
          : isEarly && clamped >= 0.2
            ? 'Você ergue a ponta do pano bordô por um instante; o tecido pesado filtra a luz de passagem sobre o carvalho.'
            : clamped >= CUP002_CLOTH_PARTICIPATION_MIN
              ? 'O pano bordô reduz o excesso de brilho sobre a mesa; conforme você ajusta a altura e a colher, os contornos ganham contraste.'
              : 'O pano bordô repousa sobre a madeira de carvalho.';

  const next: WorldState = {
    ...world,
    lastObservation:
      !isPostDiscoveryExperiment && (shouldRecordDiscovery || (isEarly && clamped >= 0.2) || study.lightRegime === 'too_dark')
        ? obs
        : nextStepId !== enc.stepId
          ? obs
          : world.lastObservation,
    tableObjects: {
      ...world.tableObjects,
      pano: { ...world.tableObjects.pano, active: nextOnLamp },
    },
    narrativeObjects: shouldRecordDiscovery
      ? updateNarrativeObject(world.narrativeObjects, 'pano_bordo', {
          status: nextOnLamp
            ? 'Ergue-se como anteparo parcial à luminária branca, manchado de leve'
            : 'Devolvido à mesa com uma mancha escura de uso',
          addProperties: ['manchado'],
          event: {
            episodeId: '002',
            text: nextOnLamp
              ? 'Posicionado diretamente sob a luminária branca para equilibrar o contraste.'
              : 'Recolhido de volta ao carvalho após filtrar a luz branca.',
          },
        })
      : world.narrativeObjects,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene002GlareActive: !nextOnLamp && !enc.lampFlickered,
        scene002GlareFiltered:
          world.dramaturgia.sceneRuntime.scene002GlareFiltered || markStain,
        clothStained: world.dramaturgia.sceneRuntime.clothStained || markStain,
      },
    },
    encounter002: {
      ...enc,
      clothCoverage: clamped,
      lampHarshness: nextHarshness,
      clothOnLamp: nextOnLamp,
      clothPosition: isEarly ? (clamped >= 0.16 ? 'held' : 'table') : nextPosition,
      affectedLightSource: !isEarly && clamped >= 0.2 ? 'overhead_lamp' : 'none',
      hadFilteredLamp: enc.hadFilteredLamp || markStain,
      clothReturnedToTable: loweredBack ? true : enc.clothReturnedToTable,
      earlyClothTouched: enc.earlyClothTouched || (isEarly && clamped >= 0.16),
      reflectionSmileState: isEarly ? enc.reflectionSmileState : nextSmileState,
      observedOpticalPhases: Array.from(
        new Set<'before' | 'during' | 'after'>([
          ...(enc.observedOpticalPhases ?? []),
          study.comparisonPhase,
        ])
      ),
      bodePose:
        shouldRecordDiscovery && (reachedLegible || nextStepId === 'm002_filtrar_luz')
          ? 'inclinacao_cabeca'
          : loweredBack && nextStepId === 'm002_pano_retirado'
            ? 'olhar_xicara'
            : enc.bodePose,
      framing: nextStepId === 'm002_filtrar_luz' ? 'plano_detalhe' : enc.framing,
      stepId: nextStepId,
    },
  };
  return {
    world: next,
    audioCue:
      (nextOnLamp !== wasOnLamp && !isEarly) || reachedLegible || loweredBack ? 'cloth' : 'none',
    changed: true,
  };
}

/**
 * Allows the player to invite O Bode to demonstrate the optical relation between
 * the harsh white lamp, the burgundy cloth, and the silver spoon directly on the table.
 * Uses the exact same perceptual mechanism (`c = 0.65`, spoon deflected away from theta0)
 * so legibility (`Q >= 0.78`) emerges naturally without artificially flipping flags.
 */
export function demonstrateLightRelationIn002(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '002' || world.encounter002.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter002;
  const currentG = Math.abs(
    Math.cos(((world.tableObjects.colher.angle - CUP002_PEAK_GLARE_ANGLE_DEG) * Math.PI) / 180)
  );
  const nextAngle =
    currentG > 0.42
      ? normalizeAngle(CUP002_PEAK_GLARE_ANGLE_DEG + 72)
      : normalizeAngle(world.tableObjects.colher.angle + 26);

  const studyBefore = evaluateLightReflectionStudy002(world);
  if (!studyBefore.clothParticipates || studyBefore.lightRegime !== 'legible') {
    const withCandle: WorldState = {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        vela: { ...world.tableObjects.vela, active: true },
        colher: { ...world.tableObjects.colher, angle: nextAngle },
      },
    };
    const filtered = setClothCoverageIn002(withCandle, CUP002_OPTIMAL_CLOTH_COVERAGE, {
      allowStepAdvance: false,
      allowEarlyDrape: true,
    });
    const next: WorldState = {
      ...filtered.world,
      lastObservation:
        'O Bode ergue o pano bordô sob a luminária branca e inclina a colher de prata para fora do brilho direto: a mesa fica menos clara, mas cada contorno torna-se nítido.',
      dramaturgia: {
        ...filtered.world.dramaturgia,
        sceneRuntime: {
          ...filtered.world.dramaturgia.sceneRuntime,
          scene002SpoonInspected: true,
        },
      },
      encounter002: {
        ...filtered.world.encounter002,
        spoonObserved: true,
        spoonRotationCount: filtered.world.encounter002.spoonRotationCount + 1,
        bodeAdjustedCloth: true,
        bodePose: 'manipular_objeto',
      },
    };
    return { world: next, audioCue: 'cloth', changed: true };
  }

  const spun = rotateSpoonIn002(world, nextAngle - world.tableObjects.colher.angle);
  return {
    world: {
      ...spun.world,
      lastObservation:
        'Com o pano bordô amortecendo a luminária no ponto certo, o Bode inclina a colher devagar: sem o clarão duro, o metal devolve o contorno com nitidez.',
      encounter002: {
        ...spun.world.encounter002,
        bodeAdjustedCloth: true,
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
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
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'olhar_mesa_002':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode acompanha seu comentário sem pressa e olha para o clarão sobre o café.',
          encounter002: {
            ...baseEnc,
            coffeeReflectionObserved: true,
            contextualLeadLine: '— Brilho demais costuma pedir pressa a quem olha.',
            stepId: 'm002_luz_excessiva',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'olhar_cafe_002':
      return {
        world: {
          ...world,
          lastObservation:
            'Você se inclina sobre o café escuro e a prata polida; sob o clarão branco, o metal devolve um sorriso tenso.',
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

    case 'perguntar_mascara_luz_002': {
      // Spoken question -> verbal reply from O Bode without rotating the spoon as if the player touched it
      const obs =
        'O Bode pousa a colher sobre o carvalho ao ouvir sua pergunta; o clarão recorta o sorriso rígido no metal polido.';
      return {
        world: {
          ...world,
          lastObservation: obs,
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'colher_prata', {
            status: 'Sob a luz branca direta, devolve um sorriso rígido demais',
            event: {
              episodeId: '002',
              text: 'Observada sob a lâmpada branca após a pergunta sobre a máscara da luz.',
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
            ...baseEnc,
            spoonObserved: true,
            contextualLeadLine:
              '— Quando a luz obriga tudo a brilhar, o rosto escolhe primeiro a pose que ninguém vai questionar.',
            stepId: 'm002_explorar_colher',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'silver',
        changed: true,
      };
    }

    case 'girar_colher_002': {
      // Physical gesture -> rotates the silver spoon and registers its specular shift.
      // When the cloth is already filtering the lamp, tilting the spoon cleanly off the -24°
      // glare axis (toward 66°, perpendicular to specular glare) achieves optical legibility
      // regardless of where Morning 001 left the spoon and advances honestly to m002_filtrar_luz.
      const tiltDelta = baseEnc.clothOnLamp
        ? 66 - world.tableObjects.colher.angle
        : 32;
      const spun = rotateSpoonIn002(
        { ...world, encounter002: { ...baseEnc, stepId: 'm002_explorar_colher' } },
        tiltDelta
      );
      const studyAfterSpin = evaluateLightReflectionStudy002(spun.world);
      const advancesToFiltered =
        baseEnc.stepId === 'm002_explorar_colher' && studyAfterSpin.isLegibleForDiscovery;
      return {
        ...spun,
        world: {
          ...spun.world,
          encounter002: {
            ...spun.world.encounter002,
            stepId: advancesToFiltered ? 'm002_filtrar_luz' : 'm002_explorar_colher',
            framing: advancesToFiltered ? 'plano_detalhe' : spun.world.encounter002.framing,
            bodePose:
              advancesToFiltered || spun.world.encounter002.clothOnLamp
                ? 'inclinacao_cabeca'
                : 'olhar_xicara',
          },
        },
      };
    }

    case 'observar_luz_filtrada_002':
      return {
        world: {
          ...world,
          encounter002: {
            ...baseEnc,
            stepId: 'm002_filtrar_luz',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'erguer_pano_002':
      return toggleClothFilterIn002({ ...world, encounter002: baseEnc }, false, true);

    case 'pedir_bode_pano_002':
      return toggleClothFilterIn002({ ...world, encounter002: baseEnc }, true, true);

    case 'retirar_pano_002': {
      // Physical gesture by player lowering the stained cloth back onto the oak
      const baseWorld: WorldState = {
        ...world,
        encounter002: { ...baseEnc, stepId: 'm002_filtrar_luz' },
      };
      if (baseEnc.clothOnLamp) {
        const lowered = toggleClothFilterIn002(baseWorld, false, true);
        return {
          ...lowered,
          world: {
            ...lowered.world,
            encounter002: {
              ...lowered.world.encounter002,
              stepId: 'm002_pano_retirado',
              bodePose: 'olhar_xicara',
              framing: 'plano_aproximado',
            },
          },
        };
      }
      return {
        world: {
          ...world,
          lastObservation:
            'O pano manchado repousa sobre a madeira. Sem o anteparo, o clarão branco volta inteiro sobre a xícara e a colher.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene002GlareActive: true,
              scene002GlareFiltered: true,
              clothStained: true,
            },
          },
          encounter002: {
            ...baseEnc,
            clothOnLamp: false,
            clothPosition: 'table',
            affectedLightSource: 'none',
            clothReturnedToTable: true,
            hadFilteredLamp: true,
            lampHarshness: 0.96,
            reflectionSmileState: 'harsh_tense',
            stepId: 'm002_pano_retirado',
            bodePose: 'olhar_xicara',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'cloth',
        changed: true,
      };
    }

    case 'comentar_desapareceu_002': {
      // Spoken comment -> Bode answers verbally while lowering the cloth back to the oak
      const baseWorld: WorldState = {
        ...world,
        encounter002: { ...baseEnc, stepId: 'm002_filtrar_luz' },
      };
      const lowered = baseEnc.clothOnLamp
        ? toggleClothFilterIn002(baseWorld, true, true)
        : {
            world: {
              ...world,
              dramaturgia: {
                ...world.dramaturgia,
                sceneRuntime: {
                  ...world.dramaturgia.sceneRuntime,
                  scene002GlareActive: true,
                  scene002GlareFiltered: true,
                  clothStained: true,
                },
              },
              encounter002: {
                ...baseEnc,
                clothOnLamp: false,
                clothPosition: 'table' as const,
                affectedLightSource: 'none' as const,
                clothReturnedToTable: true,
                hadFilteredLamp: true,
                lampHarshness: 0.96,
                reflectionSmileState: 'harsh_tense' as const,
              },
            },
            audioCue: 'cloth' as const,
            changed: true,
          };
      return {
        ...lowered,
        world: {
          ...lowered.world,
          encounter002: {
            ...lowered.world.encounter002,
            contextualLeadLine: '— Sumiu porque só precisava existir para a lâmpada.',
            stepId: 'm002_pano_retirado',
            bodePose: 'sorriso_discreto',
            framing: 'plano_aproximado',
          },
        },
      };
    }

    case 'observar_contraste_002':
      return {
        world: {
          ...world,
          lastObservation:
            'A lâmpada branca oscila um instante acima da mesa. No café e na prata, o sorriso forçado desfaz-se sem ruído.',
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
            lampFlickered: true,
            lampHarshness: 0.56,
            reflectionSmileState: 'settled_true',
            reflectionsCompared: true,
            stepId: 'm002_comparacao',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'lamp_flicker',
        changed: true,
      };

    case 'perguntar_inteiro_002':
      return {
        world: {
          ...world,
          lastObservation:
            'Enquanto o Bode responde, a lâmpada branca oscila de leve e o reflexo rígido na colher cede lugar ao seu rosto quieto.',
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
            lampFlickered: true,
            lampHarshness: 0.56,
            reflectionSmileState: 'settled_true',
            reflectionsCompared: true,
            contextualLeadLine:
              '— Inteiro é quando você não precisa decidir o que esconder antes de olhar para a própria xícara.',
            stepId: 'm002_comparacao',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'lamp_flicker',
        changed: true,
      };

    case 'devolver_pano_mesa_002':
    case 'permanecer_manha_002': {
      const staged: WorldState = {
        ...world,
        tableObjects: {
          ...world.tableObjects,
          pano: {
            ...world.tableObjects.pano,
            active: false,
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
            clothStained: world.dramaturgia.sceneRuntime.clothStained || baseEnc.hadFilteredLamp,
          },
        },
        encounter002: {
          ...baseEnc,
          clothOnLamp: false,
          clothPosition: 'table',
          affectedLightSource: 'none',
          clothReturnedToTable: true,
          lampHarshness: 0.52,
          conversationFinished: true,
          stepId: 'm002_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '002', {
        variation:
          choiceId === 'devolver_pano_mesa_002'
            ? 'cloth_returned_after_flicker'
            : 'settled_after_flicker',
        customObservation:
          '“A luz verdadeira deixa você mais inteiro. A falsa deixa você mais aceitável.” A segunda manhã permanece tranquila.',
        outcomeMode: 'realized',
        missingObservation:
          'Observe a colher, filtre a luminária com o pano e compare os reflexos antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_002_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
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
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.earlyJarOpened
          ? 'A cafeteria parece discretamente menor esta manhã. Mesmo com sua mão já tendo alcançado a prateleira de vidros escuros, o Bode volta-se primeiro ao quadro negro fosco.'
          : 'A cafeteria parece discretamente menor esta manhã. Na prateleira atrás da mesa alinham-se frascos escuros sem rótulo junto a um quadro negro fosco.',
        lines: [
          '— Você já entra sem olhar duas vezes para a maçaneta.',
          '— Sente-se. Vou terminar de passar o giz no quadro ali atrás.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'notar_quadro_003',
            label: '— O que você está escrevendo no quadro negro atrás de nós?',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'olhar_frascos_003',
            label: 'Observar o quadro negro e os frascos sem rótulo na prateleira',
            kind: 'action',
            presentation: 'world_action',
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

    case 'm003_quadro_palavras': {
      const stillWritten = enc.chalkBoardStage === 'written' && !enc.chalkWordsErased;
      return {
        stepId: 'm003_quadro_palavras',
        movement: 2,
        movementTitle: stillWritten ? 'As Seis Palavras no Quadro' : 'As Seis Palavras Apagadas',
        beatKind: 'reading_advance',
        conductionOwner: stillWritten ? 'bode_action' : 'reading',
        autonomousAdvanceChoiceId: stillWritten ? 'apagar_quadro_003' : undefined,
        autonomousDelayMs: stillWritten ? 2400 : undefined,
        stagingAuthority: stillWritten ? 'scene' : undefined,
        voiceKind: enc.contextualLeadLine ? 'bode_speech' : 'narration',
        speaker: enc.contextualLeadLine ? 'O Bode' : null,
        sensoryProse: stillWritten
          ? 'O Bode escreve seis palavras em giz branco na lousa escura: Raiva, Inveja, Medo, Desejo, Vergonha, Luto.'
          : 'O feltro deslizou devagar sobre o giz branco. As seis palavras — Raiva, Inveja, Medo, Desejo, Vergonha, Luto — sumiram na poeira clara da lousa escura.',
        lines: withLeadLine(
          enc.contextualLeadLine,
          stillWritten
            ? [
                'As seis palavras ficam visíveis em giz branco sobre o quadro escuro, lado a lado, enquanto o Bode pousa a mão sobre o apagador de feltro.',
              ]
            : [
                'As seis palavras somem sob o feltro na mesma ordem em que apareceram: Raiva, Inveja, Medo, Desejo, Vergonha, Luto. O quadro volta a ficar escuro.',
              ]
        ),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_encontro',
        choices: stillWritten
          ? [
              {
                id: 'apagar_quadro_003',
                label: 'Acompanhar o Bode apagando as seis palavras com o feltro',
                kind: 'action',
                presentation: 'world_action',
              },
            ]
          : [
              {
                id: 'perguntar_apagar_003',
                label: '— Por que você escreveu todas elas só para apagar em seguida?',
                kind: 'speech',
                presentation: 'dialogue',
              },
              {
                id: 'olhar_lousa_limpa_003',
                label: 'Observar a poeira de giz assentar sobre a lousa escura',
                kind: 'action',
                presentation: 'world_action',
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

    case 'm003_volta_sozinha':
      return {
        stepId: 'm003_volta_sozinha',
        movement: 3,
        movementTitle: 'A Xícara com Fissura Seca',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Diante de você, a xícara de café quente exibe uma fissura fina descendo pela porcelana — seca, intacta o bastante para segurar todo o líquido sem deixar escapar uma gota.',
        lines: withLeadLine(enc.contextualLeadLine, [
          '— Para ver qual delas volta sozinha.',
          '— Repare na sua xícara hoje. Há uma rachadura fina no esmalte, mas ela não vaza enquanto a gente não tenta empurrar o que não cabe no nome.',
        ]),
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'perguntar_rachadura_003',
            label: '— Essa rachadura já estava aí quando você serviu? Está seca.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'perguntar_humano_003',
            label: '— E se a palavra que voltar for a que eu menos quero dizer?',
            kind: 'speech',
            presentation: 'dialogue',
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
        movement: 4,
        movementTitle: 'O Frasco Escuro sobre a Mesa',
        beatKind: openedMedo ? 'reading_advance' : 'material_action',
        conductionOwner: openedMedo ? 'environment_event' : 'player_action',
        autonomousAdvanceChoiceId: openedMedo ? 'observar_medo_quadro_003' : undefined,
        autonomousDelayMs: openedMedo ? 1800 : undefined,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: openedMedo
          ? 'O frasco de vidro escuro já está destampado sobre o carvalho. Uma névoa fria desprende-se do gargalo enquanto traços de giz se recompõem na lousa atrás da mesa.'
          : 'O Bode retira um frasco escuro sem rótulo da prateleira e o pousa diretamente sobre o carvalho entre vocês. Uma rolha de cortiça fecha o gargalo.',
        lines: withLeadLine(
          enc.contextualLeadLine,
          openedMedo
            ? [
                '— Você já soltou a rolha mais cedo. Olhe para o quadro negro atrás de mim agora.',
              ]
            : [
                '— Não precisa adivinhar nada no escuro. Pouse a mão no vidro ou retire a rolha quando quiser.',
              ]
        ),
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: openedMedo
          ? [
              {
                id: 'observar_medo_quadro_003',
                label: 'Olhar para o quadro negro onde o giz volta a se formar',
                kind: 'action',
                presentation: 'world_action',
              },
            ]
          : [
              {
                id: 'abrir_frasco_escuro_003',
                label: 'Retirar a rolha do frasco escuro sobre a mesa',
                kind: 'action',
                presentation: 'world_action',
              },
              {
                id: 'pedir_bode_abrir_003',
                label: '— Pode destampar esse frasco você mesmo?',
                kind: 'speech',
                presentation: 'dialogue',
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

    case 'm003_medo_reaparece':
      return {
        stepId: 'm003_medo_reaparece',
        movement: 5,
        movementTitle: '“Medo” Volta Sozinha',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: enc.contextualLeadLine ? 'bode_speech' : 'narration',
        speaker: enc.contextualLeadLine ? 'O Bode' : null,
        sensoryProse:
          'Uma névoa fria e breve escapa do frasco escuro destampado sobre a mesa. Na lousa atrás do Bode, entre a poeira apagada das seis palavras, uma única reaparece em giz nítido: “Medo”.',
        lines: withLeadLine(enc.contextualLeadLine, [
          'Das seis palavras que viraram pó — Raiva, Inveja, Medo, Desejo, Vergonha, Luto — somente “Medo” voltou sozinha. O impulso imediato é chamá-la de outra coisa menor.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'resistir_nome_003',
            label: '— Não é medo. É só cansaço.',
            kind: 'speech',
            presentation: 'dialogue',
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

    case 'm003_resistencia_xicara': {
      const didLeak = enc.cupLeaking || enc.leakDropCreated;
      return {
        stepId: 'm003_resistencia_xicara',
        movement: 6,
        movementTitle: didLeak ? 'A Fissura que Vaza' : 'A Fissura Seca que Estala',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: didLeak
          ? enc.crackTouched
            ? 'Seus dedos sentem o calor úmido na fissura da porcelana. O fio escuro de café deixou uma gota real no pires e baixou discretamente o nível da xícara.'
            : 'No instante em que você chama aquilo de “cansaço”, um fio escuro de café atravessa devagar a fissura antes seca da xícara e pousa em gota escura sobre o pires.'
          : enc.crackTouched
            ? 'Seus dedos percorrem a fissura seca na porcelana vazia. Nenhuma gota escorreu — apenas o traço fino marcado no esmalte após o estalo.'
            : 'A xícara já estava vazia. No instante em que você chama aquilo de “cansaço”, a porcelana estala de leve na fissura seca — sem líquido para vazar, apenas o risco escuro acentuado no esmalte.',
        lines: didLeak
          ? [
              '— Viu a xícara? Quando a gente chama uma coisa pelo nome errado, ela não desaparece — só procura uma rachadura para sair.',
              '— O nome certo não aumenta o que está no frasco. Só devolve o tamanho real dele.',
            ]
          : [
              '— Ouviu a porcelana estalar? Mesmo sem café dentro, quando a gente chama uma coisa pelo nome errado, a rachadura acusa o peso.',
              '— O nome certo não aumenta o que está no frasco. Só devolve o tamanho real dele.',
            ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'dizer_medo_003',
            label: '— Medo.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          ...(!enc.crackTouched
            ? [
                {
                  id: 'tocar_fissura_003',
                  label: didLeak
                    ? 'Tocar de leve a fissura morna da xícara'
                    : 'Tocar de leve a fissura seca na porcelana',
                  kind: 'action' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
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

    case 'm003_nome_dito':
      return {
        stepId: 'm003_nome_dito',
        movement: 7,
        movementTitle: 'A Cafeteria Respira',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'acompanhar_rotulo_003',
        autonomousDelayMs: 2400,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.leakDropCreated
          ? 'Assim que a palavra é dita em voz calma, a cafeteria inteira parece soltar o ar preso entre as vigas. O fio de café cessa na fissura e, ao fundo da sala, o contorno da porta estreita torna-se mais nítido.'
          : 'Assim que a palavra é dita em voz calma, a cafeteria inteira parece soltar o ar preso entre as vigas. A porcelana aquietou-se sobre o pires e, ao fundo da sala, o contorno da porta estreita torna-se mais nítido.',
        lines: [
          '— Então alguma coisa em você vai parar de usar máscara para ser ouvida.',
          '— Agora sim posso colocar etiqueta neste vidro sem mentir sobre o que tem dentro.',
        ],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'acompanhar_rotulo_003',
            label: 'Acompanhar o Bode escrevendo “Medo” à mão no rótulo',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'oferecer_papel_003',
            label: 'Aproximar a tira de papel pardo junto ao frasco sobre a mesa',
            kind: 'action',
            presentation: 'world_action',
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
        movement: 8,
        movementTitle: 'O Rótulo “Medo”',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'observar_bode_guardar_003',
        autonomousDelayMs: 2600,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O Bode escreve “Medo” à mão numa tira de papel pardo com letra firme e sem solenidade, fecha a rolha e encosta a etiqueta no vidro escuro.',
        lines: [
          '— Pronto. “Medo”, escrito à mão, sem letras garrafais nem alarme.',
          '— Não vai para o lixo nem para o centro da mesa. Volta para a prateleira, no tamanho exato do vidro.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'fixar_frasco_prateleira_003',
            label: 'Ajudar a devolver o frasco rotulado “Medo” à prateleira',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'observar_bode_guardar_003',
            label: 'Observar o Bode recolocar o frasco “Medo” entre os demais',
            kind: 'action',
            presentation: 'world_action',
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
        movement: 9,
        movementTitle: 'Permanência · Terceira Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: enc.leakDropCreated
          ? 'O frasco “Medo” repousa entre os demais vidros escuros na prateleira. A gota seca no pires guarda o vestígio da manhã, e a porta ao fundo distingue-se melhor.'
          : 'O frasco “Medo” repousa entre os demais vidros escuros na prateleira. A fissura seca na porcelana guarda o vestígio da manhã, e a porta ao fundo distingue-se melhor.',
        lines: [
          'A cafeteria voltou ao seu fôlego sereno sob a chuva. Você pode permanecer aqui ou explorar a cafeteria livremente.',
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

export function openJarIn003(
  world: WorldState,
  jarId: JarId,
  allowStepAdvance = false
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const jar = APOTHECARY_JARS_003.find((j) => j.id === jarId);
  if (!jar) return { world, audioCue: 'none', changed: false };

  const enc = world.encounter003;
  const nextOpened = enc.openedJars.includes(jarId) ? enc.openedJars : [...enc.openedJars, jarId];
  const isMedo = Boolean(jar.triggersChalkMedo);
  const isBeforeJarStep =
    enc.stepId === 'm003_chegada' ||
    enc.stepId === 'm003_quadro_palavras' ||
    enc.stepId === 'm003_volta_sozinha';

  // Early jar inspection is recognized materially without skipping the 6-words setup!
  const revealsMedoNow =
    isMedo &&
    !isBeforeJarStep &&
    enc.chalkWordsErased &&
    enc.chalkWordsWritten.length === CANONICAL_WORDS_003.length;
  const obs = isBeforeJarStep
    ? 'Você solta por um instante a rolha do vidro escuro na prateleira; um sopro frio escapa sem pressa enquanto a conversa na mesa ainda começa.'
    : isMedo
      ? 'A rolha cede com um estalo seco. Uma névoa fria escapa do frasco escuro sobre a mesa e, na lousa atrás do Bode, a palavra “Medo” volta a aparecer sozinha.'
      : jar.sensoryText;

  const next: WorldState = {
    ...world,
    lastObservation: obs,
    narrativeObjects: isMedo
      ? updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
          present: true,
          status: revealsMedoNow
            ? 'Destampado sobre a mesa; no quadro negro reapareceu “Medo”'
            : 'Tocado na prateleira durante o início da terceira manhã',
          event: {
            episodeId: '003',
            text: revealsMedoNow
              ? 'Destampado sobre a mesa; “Medo” voltou sozinha ao quadro.'
              : 'Teve sua rolha experimentada antes mesmo de vir à mesa.',
          },
        })
      : world.narrativeObjects,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        scene003OpenedJars: nextOpened,
        scene003ChalkMedoVisible:
          world.dramaturgia.sceneRuntime.scene003ChalkMedoVisible || revealsMedoNow,
      },
    },
    encounter003: {
      ...enc,
      openedJars: nextOpened,
      earlyJarOpened: enc.earlyJarOpened || isBeforeJarStep,
      chalkWord: revealsMedoNow ? 'Medo' : enc.chalkWord,
      chalkBoardStage: revealsMedoNow ? 'reappeared' : enc.chalkBoardStage,
      medoReappeared: enc.medoReappeared || revealsMedoNow,
      bodePose: revealsMedoNow ? 'escuta' : isBeforeJarStep ? enc.bodePose : 'olhar_xicara',
      // Direct tabletop/shelf jar touch NEVER fabricates dialogue steps; only explicit dialogue choices advance.
      stepId:
        allowStepAdvance && enc.stepId === 'm003_frascos_prateleira' && isMedo
          ? 'm003_medo_reaparece'
          : enc.stepId,
    },
  };
  return { world: next, audioCue: 'cork', changed: true };
}

export function rotateJarIn003(world: WorldState, deltaDeg = 28): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter003;
  const nextAngle = normalizeAngle((enc.jarAngle ?? 0) + deltaDeg);
  return {
    world: {
      ...world,
      lastObservation: enc.labelWrittenByBode
        ? 'Você gira o vidro escuro entre os dedos; a etiqueta escrita à mão “Medo” acompanha o contorno do frasco.'
        : 'Você gira o vidro escuro sobre a madeira; o vidro espesso e frio não traz nenhum rótulo.',
      encounter003: {
        ...enc,
        jarAngle: nextAngle,
      },
    },
    audioCue: 'glass',
    changed: true,
  };
}

export function pullCorkIn003(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  return openJarIn003(world, 'medo_escuro', Boolean(options?.allowStepAdvance));
}

export interface ThreeElementVisualState003 {
  chalkDustOpacity: number;
  corkState: 'sealed' | 'removed' | 'resealed';
  coldMistIntensity: number;
  medoChalkIntensity: number;
  cupCrackState: 'dry_intact' | 'dry_crackled_empty' | 'leaking_thread' | 'leak_ceased';
  jarLabelVisible: boolean;
}

/**
 * Pure visual telemetry for Cup 003's three-element investigation (chalkboard, dark jar, cracking cup).
 * Drives direct visual consequences on each object rather than relying on prose alone.
 */
export function evaluateThreeElementState003(world: WorldState): ThreeElementVisualState003 {
  const enc = world.encounter003;
  const medoOpened = enc.openedJars.includes('medo_escuro');
  const corkState: 'sealed' | 'removed' | 'resealed' = enc.labelWrittenByBode
    ? 'resealed'
    : medoOpened
      ? 'removed'
      : 'sealed';

  const chalkDustOpacity =
    enc.chalkBoardStage === 'erased'
      ? 0.72
      : enc.chalkBoardStage === 'reappeared'
        ? 0.44
        : enc.chalkBoardStage === 'written'
          ? 0.14
          : 0;

  const coldMistIntensity =
    corkState === 'removed' ? (enc.medoSpokenByProtagonist ? 0.28 : 0.86) : 0;

  const medoChalkIntensity =
    enc.chalkBoardStage === 'reappeared' || enc.medoReappeared
      ? enc.medoSpokenByProtagonist
        ? 0.92
        : 0.78
      : 0;

  const cupCrackState: ThreeElementVisualState003['cupCrackState'] = enc.cupLeaking
    ? 'leaking_thread'
    : enc.medoSpokenByProtagonist && (enc.leakDropCreated || enc.leakAmountLost > 0)
      ? 'leak_ceased'
      : enc.resistanceSpoken && !enc.leakDropCreated
        ? 'dry_crackled_empty'
        : 'dry_intact';

  return {
    chalkDustOpacity,
    corkState,
    coldMistIntensity,
    medoChalkIntensity,
    cupCrackState,
    jarLabelVisible: Boolean(enc.labelWrittenByBode),
  };
}

/**
 * Allows the player to inspect any of the three physical elements in Cup 003 independently
 * (chalkboard, dark jar, porcelain cup) and perceive its current material state without
 * forcing menu repetition or turning "Medo" recognition into a personal evaluation.
 */
export function observeElementIn003(
  world: WorldState,
  element: 'chalkboard' | 'jar' | 'cup'
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter003;
  const visual = evaluateThreeElementState003(world);

  if (element === 'cup') {
    const res = touchCrackIn003(world);
    return {
      ...res,
      world: {
        ...res.world,
        encounter003: {
          ...res.world.encounter003,
          cupObservedIndependently: true,
        },
      },
    };
  }

  if (element === 'chalkboard') {
    const obs =
      enc.chalkBoardStage === 'written'
        ? 'No quadro escuro, as seis palavras em giz branco aguardam lado a lado sob o feltro.'
        : enc.chalkBoardStage === 'erased'
          ? 'A poeira clara de giz ainda paira sobre a lousa escura onde as seis palavras foram apagadas.'
          : enc.chalkBoardStage === 'reappeared'
            ? enc.medoSpokenByProtagonist
              ? 'Entre a poeira clara das seis palavras apagadas, “Medo” repousa nítida e sem alarme na lousa.'
              : 'Na lousa escura, os grãos de giz recompõem sozinhos a única palavra que voltou: “Medo”.'
            : 'A lousa escura repousa limpa ao fundo da cafeteria.';
    return {
      world: {
        ...world,
        lastObservation: obs,
        encounter003: {
          ...enc,
          boardObservedIndependently: true,
        },
      },
      audioCue: 'chalk',
      changed: true,
    };
  }

  // element === 'jar'
  const obs = visual.jarLabelVisible
    ? 'O vidro escuro está fechado com a etiqueta escrita à mão “Medo”, no tamanho exato do frasco.'
    : visual.corkState === 'removed'
      ? 'A rolha de cortiça repousa ao lado do frasco escuro; uma névoa fria e discreta desprende-se do gargalo.'
      : 'O frasco escuro sem rótulo está frio ao toque e vedado por uma rolha firme de cortiça.';
  return {
    world: {
      ...world,
      lastObservation: obs,
      encounter003: {
        ...enc,
        jarObservedIndependently: true,
      },
    },
    audioCue: 'glass',
    changed: true,
  };
}

/**
 * Explicit persisted transition for the Morning 003 chalkboard:
 * transitions 'written' (6 visible words) -> 'erased' (felt sweep dust).
 * Safe on timer, fast player click, reducedMotion static progression, and save/reload.
 */
export function advanceChalkboardEraseIn003(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter003;
  if (enc.chalkBoardStage !== 'written') {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'O Bode passa o apagador de feltro sobre as seis palavras; apenas poeira clara resta na lousa escura.',
      encounter003: {
        ...enc,
        chalkBoardStage: 'erased',
        chalkWordsWritten:
          enc.chalkWordsWritten.length === CANONICAL_WORDS_003.length
            ? enc.chalkWordsWritten
            : [...CANONICAL_WORDS_003],
        chalkWordsErased: true,
        chalkErasedWords: [...CANONICAL_WORDS_003],
      },
    },
    audioCue: 'chalk',
    changed: true,
  };
}

/**
 * Touching the fine crack on the porcelain cup in 003:
 * - Before resistance: examines the DRY crack (NEVER triggers premature leak!)
 * - During resistance: feels the warm leak (NEVER writes the label or skips speaking "Medo"!)
 */
export function touchCrackIn003(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '003' || world.encounter003.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter003;
  const isLeakingNow = enc.cupLeaking;
  const hadLeak = enc.leakDropCreated || enc.leakAmountLost > 0;
  const hasLiquidNow = world.tableObjects.xicara.fill > 0.001;
  const isBeforeResistance = !enc.resistanceSpoken && !enc.medoSpokenByProtagonist;

  const obs = isLeakingNow
    ? enc.crackNoticedEarly
      ? 'A mesma fissura que há pouco estava completamente seca agora aquece e umedece sob os dedos; o fio fino de café pinga devagar no pires enquanto a palavra ainda não foi dita.'
      : 'A fissura na porcelana está morna e úmida sob os dedos; o fio fino de café pinga devagar no pires enquanto a palavra ainda não foi dita.'
    : enc.medoSpokenByProtagonist
      ? hadLeak
        ? 'A fissura voltou a secar. Apenas o rastro escuro no pires guarda a lembrança do que vazou.'
        : 'A fissura fina segue completamente seca na porcelana vazia. Nenhum líquido vazou durante a recusa, mas o traço permanece visível sob os dedos.'
      : enc.resistanceSpoken && !hasLiquidNow
        ? enc.crackNoticedEarly
          ? 'A mesma fissura seca que você já havia percorrido agora marca um vinco mais vivo na porcelana vazia, estalado pelo nome trocado.'
          : 'A fissura seca na porcelana vazia mostra um vinco mais vivo depois do estalo — sem líquido, apenas o traço mais acentuado sob os dedos.'
        : hasLiquidNow
          ? 'Você percorre com o dedo a fissura fina na porcelana. Ela está morna pelo café, mas completamente seca — nenhuma gota escapa.'
          : 'Você percorre com o dedo a fissura fina na porcelana vazia. Está fria e completamente seca sob o toque.';

  const next: WorldState = {
    ...world,
    lastObservation: obs,
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
      present: true,
      status: isLeakingNow
        ? 'Com fissura fina aquecida e gota escura de café no pires'
        : enc.medoSpokenByProtagonist && hadLeak
          ? 'Com fissura seca novamente e marca discreta de café no pires'
          : 'Com fissura fina seca na porcelana',
      addProperties: ['fissura_fina'],
      event: {
        episodeId: '003',
        text: isLeakingNow
          ? 'Fissura tocada enquanto o café vazava durante a recusa do nome.'
          : enc.medoSpokenByProtagonist && !hadLeak
            ? 'Fissura fina tocada após a nomeação; a porcelana vazia permaneceu seca sem rastros de líquido.'
            : 'Fissura fina examinada seca na terceira manhã.',
      },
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
      crackNoticedEarly: enc.crackNoticedEarly || isBeforeResistance,
      // STRICT: Touching the crack NEVER writes the label and NEVER skips speaking "Medo"!
      stepId: enc.stepId,
      labelWrittenByBode: enc.labelWrittenByBode,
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
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'notar_quadro_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode escreve seis palavras em giz branco na lousa escura: Raiva, Inveja, Medo, Desejo, Vergonha, Luto.',
          encounter003: {
            ...baseEnc,
            contextualLeadLine: '— Palavras que quase sempre chegam antes de quem senta.',
            stepId: 'm003_quadro_palavras',
            bodePose: 'inclinacao_cabeca',
            chalkWord: '',
            chalkBoardStage: 'written',
            chalkWordsWritten: [...CANONICAL_WORDS_003],
            chalkWordsErased: false,
            chalkErasedWords: [],
          },
        },
        audioCue: 'chalk',
        changed: true,
      };

    case 'olhar_frascos_003':
      return {
        world: {
          ...world,
          lastObservation:
            'Enquanto você observa os frascos escuros na prateleira, o Bode escreve seis palavras em giz branco na lousa: Raiva, Inveja, Medo, Desejo, Vergonha, Luto.',
          encounter003: {
            ...baseEnc,
            stepId: 'm003_quadro_palavras',
            bodePose: 'inclinacao_cabeca',
            chalkWord: '',
            chalkBoardStage: 'written',
            chalkWordsWritten: [...CANONICAL_WORDS_003],
            chalkWordsErased: false,
            chalkErasedWords: [],
          },
        },
        audioCue: 'chalk',
        changed: true,
      };

    case 'apagar_quadro_003':
      return advanceChalkboardEraseIn003({ ...world, encounter003: baseEnc });

    case 'perguntar_apagar_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode responde sem pressa; sobre a mesa, a xícara com fissura fina permanece seca.',
          encounter003: {
            ...baseEnc,
            chalkBoardStage: 'erased',
            chalkWordsErased: true,
            chalkErasedWords: [...CANONICAL_WORDS_003],
            contextualLeadLine:
              '— Porque o que a gente escreve por obrigação não aguenta uma passada de feltro.',
            stepId: 'm003_volta_sozinha',
            bodePose: 'inclinacao_cabeca',
            cupLeaking: false,
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'olhar_lousa_limpa_003':
      return {
        world: {
          ...world,
          lastObservation:
            'A poeira clara de giz assenta na lousa escura. Diante de você, a fissura fina da xícara continua seca.',
          encounter003: {
            ...baseEnc,
            chalkBoardStage: 'erased',
            chalkWordsErased: true,
            chalkErasedWords: [...CANONICAL_WORDS_003],
            stepId: 'm003_volta_sozinha',
            bodePose: 'olhar_xicara',
            cupLeaking: false,
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'perguntar_rachadura_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode olha para a porcelana, traz um frasco escuro sem rótulo da prateleira e o pousa sobre a madeira de carvalho diante de você.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
            present: true,
            status: 'Pousado sobre a mesa de carvalho, ainda fechado com rolha e sem rótulo',
            event: {
              episodeId: '003',
              text: 'Oferecido pelo Bode sobre a mesa de carvalho na terceira manhã.',
            },
          }),
          encounter003: {
            ...baseEnc,
            contextualLeadLine:
              '— Já estava. Porcelana antiga aguenta o quente — só cede quando a gente chama uma coisa pelo nome de outra.',
            jarOfferedOnTable: true,
            stepId: 'm003_frascos_prateleira',
            bodePose: 'olhar_xicara',
          },
        },
        audioCue: 'glass',
        changed: true,
      };

    case 'perguntar_humano_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode traz um frasco escuro sem rótulo da prateleira e o pousa sobre a madeira de carvalho diante de você.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
            present: true,
            status: 'Pousado sobre a mesa de carvalho, ainda fechado com rolha e sem rótulo',
            event: {
              episodeId: '003',
              text: 'Oferecido pelo Bode sobre a mesa de carvalho na terceira manhã.',
            },
          }),
          encounter003: {
            ...baseEnc,
            contextualLeadLine:
              '— O que fica sem nome ocupa a sala inteira. Quando ganha nome, cabe num vidro pequeno.',
            jarOfferedOnTable: true,
            stepId: 'm003_frascos_prateleira',
            bodePose: 'olhar_xicara',
          },
        },
        audioCue: 'glass',
        changed: true,
      };

    case 'observar_medo_quadro_003':
      return {
        world: {
          ...world,
          lastObservation:
            'Na lousa escura, entre os vestígios das seis palavras apagadas, “Medo” volta a aparecer sozinha.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene003ChalkMedoVisible: true,
            },
          },
          encounter003: {
            ...baseEnc,
            chalkWord: 'Medo',
            chalkBoardStage: 'reappeared',
            chalkWordsErased: true,
            chalkErasedWords:
              baseEnc.chalkErasedWords.length === CANONICAL_WORDS_003.length
                ? baseEnc.chalkErasedWords
                : [...CANONICAL_WORDS_003],
            medoReappeared: true,
            stepId: 'm003_medo_reaparece',
            bodePose: 'escuta',
          },
        },
        audioCue: 'chalk',
        changed: true,
      };

    case 'abrir_frasco_escuro_003':
      return openJarIn003(
        { ...world, encounter003: { ...baseEnc, jarOfferedOnTable: true } },
        'medo_escuro',
        true
      );

    case 'pedir_bode_abrir_003': {
      const opened = openJarIn003(
        { ...world, encounter003: { ...baseEnc, jarOfferedOnTable: true } },
        'medo_escuro',
        true
      );
      return {
        ...opened,
        world: {
          ...opened.world,
          encounter003: {
            ...opened.world.encounter003,
            contextualLeadLine: '— Pronto. Agora olhe para o quadro atrás de mim.',
            bodePose: 'olhar_xicara',
          },
        },
      };
    }

    case 'resistir_nome_003': {
      // Idempotency guard & strict material liquid conservation:
      // NEVER creates coffee liquid at ANY fill level (including 0%, 0.1%, 5%, 5.1%, 5.5%, 6%, 8%, 100%).
      if (baseEnc.resistanceSpoken || baseEnc.stepId !== 'm003_medo_reaparece') {
        return { world, audioCue: 'none', changed: false };
      }
      const currentFill = Math.max(0, Math.min(1, world.tableObjects.xicara.fill));
      const lost = Math.min(currentFill, 0.08);
      const nextFill = Math.max(0, Number((currentFill - lost).toFixed(6)));
      const didLeak = lost > 0;
      const leakRing = {
        x: world.tableObjects.xicara.x + 14,
        y: world.tableObjects.xicara.y + 10,
        opacity: 0.34,
      };
      const obs = didLeak
        ? baseEnc.crackNoticedEarly
          ? 'A mesma fissura que antes estava seca cede assim que você chama aquilo de “cansaço”: um fio fino de café vaza pela rachadura da xícara e deixa uma gota escura no pires.'
          : 'Assim que você chama aquilo de “cansaço”, um fio fino de café vaza pela rachadura da xícara e deixa uma gota escura no pires.'
        : baseEnc.crackNoticedEarly
          ? 'A mesma fissura que antes repousava quieta na porcelana vazia estala assim que você chama aquilo de “cansaço” — sem líquido para escorrer, o traço apenas se acentua.'
          : 'Assim que você chama aquilo de “cansaço”, a porcelana vazia estala de leve na fissura seca — sem líquido para escorrer, o traço apenas se acentua.';

      return {
        world: {
          ...world,
          lastObservation: obs,
          tableObjects: {
            ...world.tableObjects,
            xicara: {
              ...world.tableObjects.xicara,
              fill: nextFill,
            },
          },
          coffeeRings: didLeak ? [...world.coffeeRings, leakRing] : world.coffeeRings,
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
            present: true,
            status: didLeak
              ? 'Vazou um fio fino de café quando o medo foi chamado de cansaço'
              : 'Estalou na fissura seca sem líquido para vazar',
            addProperties: didLeak ? ['fissura_fina', 'rastro_cafe'] : ['fissura_fina'],
            event: {
              episodeId: '003',
              text: didLeak
                ? 'Um fio de café escorreu pela rachadura ao tentar chamar o medo de cansaço.'
                : 'A fissura seca estalou levemente na xícara vazia.',
            },
          }),
          encounter003: {
            ...baseEnc,
            resistanceSpoken: true,
            cupLeaking: didLeak,
            leakDropCreated: didLeak,
            leakAmountLost: lost,
            stepId: 'm003_resistencia_xicara',
            bodePose: 'olhar_xicara',
            framing: 'plano_detalhe',
          },
        },
        audioCue: didLeak ? 'crack' : 'ceramic',
        changed: true,
      };
    }

    case 'tocar_fissura_003':
      return touchCrackIn003({ ...world, encounter003: baseEnc });

    case 'dizer_medo_003':
      return {
        world: {
          ...world,
          lastObservation:
            'Você pronuncia “Medo.” A cafeteria parece respirar devagar, o vazamento cessa e o contorno da porta ao fundo torna-se mais nítido.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
            present: true,
            status: 'Mais nítida nos fundos da cafeteria após a palavra “Medo” ser dita',
            addProperties: ['nitida_003'],
            event: {
              episodeId: '003',
              text: 'Seu contorno ficou discretamente mais nítido quando “Medo” foi nomeado em voz calma.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene003ChalkMedoVisible: true,
              scene003MedoNamed: true,
            },
          },
          encounter003: {
            ...baseEnc,
            medoSpokenByProtagonist: true,
            cafeBreathed: true,
            cupLeaking: false,
            stepId: 'm003_nome_dito',
            bodePose: 'sorriso_discreto',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'steam_presence',
        changed: true,
      };

    case 'acompanhar_rotulo_003':
    case 'oferecer_papel_003':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode escreve “Medo” à mão na tira de papel pardo e fixa a etiqueta sobre o vidro escuro.',
          dramaturgia: {
            ...world.dramaturgia,
            medoLabeled: true,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene003MedoNamed: true,
            },
          },
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
            name: 'Frasco “Medo”',
            present: true,
            status: 'Etiquetado à mão como “Medo” pelo Bode sobre a mesa',
            removeProperties: ['sem_rotulo'],
            addProperties: ['rotulado_medo'],
            event: {
              episodeId: '003',
              text: 'Recebeu a etiqueta escrita à mão “Medo” após o nome ser pronunciado.',
            },
          }),
          encounter003: {
            ...baseEnc,
            labelWrittenByBode: true,
            playerParticipatedLabel: choiceId === 'oferecer_papel_003',
            stepId: 'm003_rotulo_medo',
            bodePose: 'olhar_xicara',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'fixar_frasco_prateleira_003':
    case 'observar_bode_guardar_003': {
      const participated =
        baseEnc.playerParticipatedLabel || choiceId === 'fixar_frasco_prateleira_003';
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
          medoLabeled: world.dramaturgia.medoLabeled || baseEnc.labelWrittenByBode,
        },
        encounter003: {
          ...baseEnc,
          playerParticipatedLabel: participated,
          jarPlacedOnShelf: true,
          conversationFinished: true,
          stepId: 'm003_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '003', {
        variation: participated ? 'player_assisted_medo_label' : 'bode_placed_medo_jar',
        customObservation:
          'O frasco “Medo” retorna à prateleira entre os demais. Ao fundo, a porta estreita mostra seu contorno com mais clareza.',
        outcomeMode: 'realized',
        missingObservation:
          'A lousa, o nome do medo e o rótulo do frasco ainda aguardam conclusão antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_003_material_events',
        };
      }
      return { world: committed.world, audioCue: 'glass', changed: true };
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
        beatKind: 'material_action',
        conductionOwner: 'player_action',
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
            presentation: 'world_action',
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
        beatKind: enc.markExamined ? 'reading_advance' : 'material_action',
        conductionOwner: enc.markExamined ? 'reading' : 'player_action',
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
                presentation: 'dialogue',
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
        beatKind: 'material_action',
        conductionOwner: 'player_action',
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
            presentation: 'world_action',
          },
          {
            id: 'decidir_marca_vista_014',
            label: 'Manter a marca à vista diante de mim sem dramatizar',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'decidir_outra_xicara_014',
            label: '— Prefiro pedir outra xícara desta vez.',
            kind: 'speech',
            presentation: 'dialogue',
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
        beatKind: 'material_action',
        conductionOwner: 'player_action',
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
            presentation: 'world_action',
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
  if (world.dramaturgia.activeEpisodeId !== '014') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter014;
  const nextAngle = normalizeAngle(enc.cupAngle + deltaDeg);
  const intactNow = isIntactRimOriented(nextAngle);
  const postClosing = enc.stepId === 'm014_fechamento' || enc.isDwellingInSilence;

  const obs = intactNow
    ? 'Você girou a porcelana até a borda lisa e intacta ficar voltada para você; a lasca, a mancha e a fissura seguem visíveis no lado oposto.'
    : 'Você gira a xícara devagar sobre o pires, percorrendo a lasca na borda, a mancha antiga e a rachadura fina.';

  const next: WorldState = {
    ...world,
    lastObservation: postClosing ? world.lastObservation : obs,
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
  if (
    enc.stepId !== 'm014_decisao_uso' &&
    enc.stepId !== 'm014_gesto_beber' &&
    enc.stepId !== 'm014_fechamento'
  ) {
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
  const consumption = consumeCupLiquidWithReport(cup, 0.24);
  if (!consumption.hadLiquid) {
    return {
      world: normalizeEmptiedCupState({
        ...world,
        lastObservation: 'A porcelana marcada está vazia.',
      }),
      audioCue: 'ceramic',
      changed: false,
    };
  }

  const nextFill = Number(consumption.cup.fill.toFixed(4));
  const resolvedDecision =
    enc.orientationDecision !== 'none'
      ? enc.orientationDecision
      : isIntactRimOriented(enc.cupAngle)
        ? 'intact_rim'
        : 'mark_visible';
  const facingCode =
    resolvedDecision === 'mark_visible' ? 'mark_toward_self' : 'intact_toward_self';

  const staged: WorldState = normalizeEmptiedCupState({
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...consumption.cup,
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
      orientationDecision: resolvedDecision,
      sipTakenIn014: true,
      sipsTaken: enc.sipsTaken + 1,
      sipAnimationNonce: enc.sipAnimationNonce + 1,
      conversationFinished: true,
      stepId: 'm014_fechamento',
      bodePose: 'sorriso_discreto',
      framing: 'plano_encontro',
    },
  });

  const committed = commitEpisodeConclusion(world, staged, '014', {
    variation: resolvedDecision,
    customObservation:
      '“A cicatriz tem memória. Não tem coroa.” O café desceu quente e a marca permanece íntegra na porcelana.',
    outcomeMode: 'realized',
    missingObservation:
      'Examine a marca na porcelana e escolha a orientação da xícara antes de encerrar a manhã.',
  });
  if (!committed.accepted) {
    return {
      world: committed.world,
      audioCue: 'none',
      changed: false,
      rejected: true,
      reason: 'missing_014_material_events',
    };
  }
  return { world: committed.world, audioCue: 'sip', changed: true };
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
  const consumption = consumeCupLiquidWithReport(cup, 0.24);
  if (!consumption.hadLiquid) {
    return {
      world: normalizeEmptiedCupState({
        ...world,
        lastObservation: 'A xícara está vazia. Pode pedir mais ao Bode quando quiser.',
      }),
      audioCue: 'ceramic',
      changed: false,
    };
  }
  const nextFill = Number(consumption.cup.fill.toFixed(4));
  const obs =
    nextFill <= 0.08
      ? 'Você toma o último gole da manhã. O calor repousa no fundo da cerâmica.'
      : 'Você ergue a xícara e bebe devagar. O café escuro acompanha o ritmo calmo da mesa.';

  if (active === '002') {
    return {
      world: normalizeEmptiedCupState({
        ...world,
        lastObservation: obs,
        tableObjects: {
          ...world.tableObjects,
          xicara: { ...consumption.cup, fill: nextFill },
        },
        encounter002: {
          ...world.encounter002,
          sipsTaken: world.encounter002.sipsTaken + 1,
          sipAnimationNonce: world.encounter002.sipAnimationNonce + 1,
        },
      }),
      audioCue: 'sip',
      changed: true,
    };
  }
  return {
    world: normalizeEmptiedCupState({
      ...world,
      lastObservation: obs,
      tableObjects: {
        ...world.tableObjects,
        xicara: { ...consumption.cup, fill: nextFill },
      },
      encounter003: {
        ...world.encounter003,
        sipsTaken: world.encounter003.sipsTaken + 1,
        sipAnimationNonce: world.encounter003.sipAnimationNonce + 1,
      },
    }),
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
  const cupWasEmpty = objects.xicara.fill <= 0.001;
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
  const narrativeDrink = createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    customName: active === '002' ? 'Café da Segunda Manhã' : 'Café da Terceira Manhã',
    prepMode: 'artesanal',
    origin: 'narrative_bode',
  });
  const drink = cupWasEmpty ? narrativeDrink : (world.currentDrink ?? narrativeDrink);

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
