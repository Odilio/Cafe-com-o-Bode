import { commitEpisodeConclusion } from './dramaturgia';
import {
  consumeCupLiquidWithReport,
  EncounterBeatView,
  EncounterTransitionResult,
  MIN_DRINKABLE_VOLUME,
  normalizeEmptiedCupState,
  replenishKettleFreshBrew,
  transferCoffeeFromKettleToCup,
  validateEncounterChoice,
} from './encounterEngine';
import {
  canWithdrawKey007,
  evaluateContainmentLock007,
  LOCK007_COVER_GATE_START,
  LOCK007_COVER_MAX_SLIDE,
  stepCoverSlide007,
  stepKeyRotation007,
} from './lockMechanism007';
import {
  applyUnifiedSugarToCup,
  computeDetachedLidPosition007,
  isVesselCoveredForDrinking,
  stirFreeCoffeeOnTable,
} from './livingWorld';
import {
  checkAreaOverlap,
  CUP004_COMPARE_CONTACT_DIST,
  CUP004_SECOND_CUP_DEFAULT_POS,
  CUP005_CHALK_SEGMENTS_PER_LINE,
  CUP005_NAPKIN_SIZE,
  CUP005_STAIN_RECT,
  CUP007_LID_DETACH_THRESHOLD,
  rectFromCenter,
} from './manipulationGrammar';
import { updateNarrativeObject } from './narrativeObjects';
import {
  applyCup004ComparisonRecognition,
  clampCup006StagePos,
  clampMirror006Axes,
  CUP004_MIN_OBSERVABLE_LIQUID_FILL,
  CUP004_MIN_SEPARATION_DIST,
  CUP006_DEFAULT_STAGE_POS,
  CUP006_DEFAULT_YAW_DEG,
  evaluateCup006Recognition,
  evaluateCup006UnifiedMaterialState,
  getNextUnobservedMirrorAngleDelta006,
  isCup006FullInspectionReady,
  MIRROR006_PITCH_INITIAL,
  MIRROR006_TARGET_PITCH_DEG,
  MIRROR006_TARGET_YAW_DEG,
  MIRROR006_YAW_INITIAL,
  resolveCup006StagePosFromState,
  resolveMirror006AxesFromState,
  resolveMirrorPerspective006,
  resolveNonOverlappingCupPosition004,
} from './progressiveHintsHelpers';

export { CUP004_MIN_SEPARATION_DIST };
import { createCoffeeDrink, normalizeAngle } from './simulation';
import {
  BodePose,
  CameraFraming,
  CatTrajectoryStage004,
  Encounter004State,
  Encounter004StepId,
  Encounter005State,
  Encounter005StepId,
  Encounter006State,
  EpisodeId,
  Encounter006StepId,
  Encounter007State,
  Encounter007StepId,
  Encounter008State,
  Encounter008StepId,
  Encounter009State,
  Encounter009StepId,
  Encounter010State,
  Encounter010StepId,
  Encounter010VoiceEventId,
  WorldState,
} from './types';

export type Portal1MorningId = '004' | '005' | '006' | '007' | '008' | '009' | '010';

export const PORTAL1_MORNING_IDS: readonly Portal1MorningId[] = [
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
] as const;

export function isPortal1MorningId(id: string): id is Portal1MorningId {
  return (PORTAL1_MORNING_IDS as readonly string[]).includes(id);
}

export interface Portal1EverydayTopic {
  id: string;
  question: string;
  reply: string;
  pose: BodePose;
}

function withLead(lead: string | null | undefined, lines: string[]): string[] {
  if (!lead) return lines;
  return [lead, ...lines];
}

// ============================================================================
// INITIAL STATES FOR MORNINGS 004–010
// ============================================================================

export function createInitialEncounter004State(): Encounter004State {
  return {
    stepId: 'm004_chegada',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    saucerDropsPoured: false,
    catState: 'absent',
    reflectionPhase: 0,
    cupsCompared: false,
    chairCreaked: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter005State(): Encounter005State {
  return {
    stepId: 'm005_chegada',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    sugarMessState: 'spilled',
    sugarWipeProgress: 0,
    napkinState: 'intact',
    chalkStage: 'full_inscription',
    sugarBowlPosition: 'withdrawn',
    sweetenerChoice: 'none',
    smallNapkinNoticed: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter006State(): Encounter006State {
  return {
    stepId: 'm006_chegada',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    cupInspected: false,
    cupAngle: 20,
    observedCupPerspectives: [],
    mirrorInspected: false,
    mirrorJawObserved: false,
    mirrorAngle: 35,
    mirrorYawDeg: MIRROR006_YAW_INITIAL,
    mirrorPitchDeg: MIRROR006_PITCH_INITIAL,
    cupPos: { ...CUP006_DEFAULT_STAGE_POS },
    cupYawDeg: CUP006_DEFAULT_YAW_DEG,
    mirrorExpression: 'serene_tense_jaw',
    vinylScratchActive: true,
    cupHeldBothHands: false,
    hairlineCrackHeard: false,
    warmthPerceived: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter007State(): Encounter007State {
  return {
    stepId: 'm007_chegada_faca',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    spatialZone: 'table',
    spatialStage: 'table',
    knifeSharpeningActive: true,
    blackLidOnCup: true,
    blackLidPos: null,
    darkSteamObserved: false,
    keyPresented: false,
    keyTouched: false,
    doorRecognized: false,
    handleMoved: false,
    latchTested: false,
    keyUsed: false,
    lockKeyEngaged: false,
    lockKeyAngleDeg: 0,
    lockCoverSlidePx: 0,
    lockLeverIntent: 0,
    lockInstrumentUsed: false,
    lockResistanceFelt: false,
    lockInteriorObserved: false,
    lockStopObserved: false,
    outcome: 'none',
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter008State(): Encounter008State {
  return {
    stepId: 'm008_chegada_sem_acucar',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    protagonistSipStage: 'none',
    observedWithoutDrinking: false,
    sugarBowlArrived: false,
    sweetenerChoice: 'none',
    sugarScoopsAdded: 0,
    stirCount: 0,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter009State(): Encounter009State {
  return {
    stepId: 'm009_chegada_cadeira_lado',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    chairPlacement: 'beside_protagonist',
    ironKettleUsed: false,
    secondCupServed: false,
    silentPourOccurred: false,
    chairCreaked: false,
    secondCupUntouched: true,
    throneDistinguished: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
  };
}

export function createInitialEncounter010State(): Encounter010State {
  return {
    stepId: 'm010_chegada_porta_atras',
    framing: 'plano_encontro',
    bodePose: 'escuta',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    spatialZone: 'table',
    doorBehindChairPresent: true,
    doorCupServed: false,
    doorCupFill: 0,
    doorCupReductionStage: 0,
    heardEvents: [],
    lastHeardCaption: null,
    painDistinguishedFromObedience: false,
    napkinOption: 'untouched',
    napkinStartedPhrase: 'Eu tentei avisar quando…',
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
    contextualLeadLine: null,
    listeningSessionActive: false,
  };
}

// ============================================================================
// EVERYDAY TOPICS FOR MORNINGS 004–010
// ============================================================================

export const PORTAL1_MORNING_EVERYDAY_TOPICS: Record<Portal1MorningId, readonly Portal1EverydayTopic[]> = {
  '004': [
    {
      id: 'gato_casa',
      question: '— Esse gato preto mora aqui na cafeteria?',
      reply:
        '— Ele passa quando quer, cheira o pires se estiver com humor e vai embora antes que alguém ache que é dono dele.',
      pose: 'sorriso_discreto',
    },
    {
      id: 'segunda_xicara_004',
      question: '— Você sempre põe duas xícaras quando a mesa tem cadeira sobrando?',
      reply:
        '— Só quando a conversa parece cheia de gente que não atravessou a porta.',
      pose: 'olhar_xicara',
    },
  ],
  '005': [
    {
      id: 'acucar_mesa',
      question: '— Esse açúcar derramado está aqui desde antes de eu chegar?',
      reply:
        '— Alguém tentou consertar o café antes de prová-lo. Quando se insiste com guardanapo fino, gruda duas vezes.',
      pose: 'olhar_xicara',
    },
    {
      id: 'quadro_hoje',
      question: '— Esse quadro negro parece guardar tudo que a casa não diz em voz alta.',
      reply:
        '— Giz barato tem essa mania: some depressa demais ou fica tempo demais.',
      pose: 'sorriso_discreto',
    },
  ],
  '006': [
    {
      id: 'vitrola_velha',
      question: '— Essa agulha vai ficar riscando o mesmo sulco a manhã inteira?',
      reply:
        '— Enquanto ninguém soltar o braço e deixar a música terminar sozinha, ela repete o que já acabou.',
      pose: 'olhar_janela',
    },
    {
      id: 'porcelana_bicolor',
      question: '— Nunca tinha visto uma xícara branca por fora e escura por dentro.',
      reply:
        '— Muita gente se parece com ela: esmalte impecável para a sala, borra antiga do lado de dentro.',
      pose: 'olhar_xicara',
    },
  ],
  '007': [
    {
      id: 'faca_balcao',
      question: '— Para que você está afiando essa faca pequena?',
      reply:
        '— Para cortar pão duro e barbante velho. Não é tudo nesta casa que vira símbolo antes do almoço.',
      pose: 'sorriso_discreto',
    },
    {
      id: 'chave_ferrugem',
      question: '— Essa chave enferrujada ainda entra em alguma fechadura?',
      reply:
        '— Entra. Se vai girar hoje ou outro dia, isso já não depende do ferro.',
      pose: 'olhar_xicara',
    },
  ],
  '008': [
    {
      id: 'torra_hoje',
      question: '— Você mudou o grão hoje ou só deixou passar mais tempo?',
      reply:
        '— É a mesma torra escura. Só não trouxe nada doce para disfarçar a chegada dela.',
      pose: 'olhar_xicara',
    },
    {
      id: 'chuva_vidraca_008',
      question: '— A chuva lá fora parece mais mansa hoje.',
      reply:
        '— Manhã sem trovão deixa o gosto do café aparecer inteiro.',
      pose: 'olhar_janela',
    },
  ],
  '009': [
    {
      id: 'bule_ferro',
      question: '— Você trocou o bule de cobre pelo de ferro hoje?',
      reply:
        '— O cobre gosta de fazer ruído. O ferro pesa mais e não chama atenção para si.',
      pose: 'olhar_xicara',
    },
    {
      id: 'cadeira_adulta_009',
      question: '— Essa cadeira ao meu lado estava ali no canto ontem?',
      reply:
        '— Estava. Só trouxe ela mais perto da mesa para não fingir que o espaço está vazio.',
      pose: 'repouso',
    },
  ],
  '010': [
    {
      id: 'madeira_baixa_010',
      question: '— Sempre houve uma porta baixa atrás dessa cadeira?',
      reply:
        '— A madeira sempre esteve ali. A gente só repara no vão quando para de falar por cima do barulho.',
      pose: 'escuta',
    },
    {
      id: 'guardanapo_escrito_010',
      question: '— Quem começou a escrever essa frase no guardanapo?',
      reply:
        '— Não importa quem começou. Você não é obrigado a terminar o que encontrou pela metade.',
      pose: 'inclinacao_cabeca',
    },
  ],
};

// ============================================================================
// 004 — A SOMBRA NO OUTRO
// ============================================================================

function getEncounter004Step(world: WorldState): EncounterBeatView<Encounter004StepId> {
  const enc = world.encounter004;
  switch (enc.stepId) {
    case 'm004_chegada':
      return {
        stepId: 'm004_chegada',
        movement: 1,
        movementTitle: 'Quarta Manhã · Duas Xícaras e a Cadeira',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Duas xícaras escuras repousam sobre o carvalho. Ao lado da mesa há uma cadeira adulta vazia que antes não chamava atenção, firme sobre as tábuas úmidas.',
        lines: [
          '— Bom dia. Hoje coloquei uma segunda xícara na mesa.',
          '— Não espere visita pela porta da rua. Quem costuma ocupar esse lugar chega sem bater.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'notar_duas_xicaras_004',
            label: '— Para quem é essa segunda xícara?',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'acompanhar_pires_004',
            label: 'Observar o Bode aproximar um pires baixo perto da borda da mesa',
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

    case 'm004_pires_gato':
      return {
        stepId: 'm004_pires_gato',
        movement: 2,
        movementTitle: 'As Gotas no Pires e o Gato Preto',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'olhar_segunda_xicara_004',
        autonomousDelayMs: 2800,
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'O Bode inclina a xícara e deixa cair três gotas lentas de café no pires baixo. Sem ser chamado, um gato preto surge por entre as pernas da cadeira vazia, fareja o pires em silêncio e decide sozinho se aproximar da sombra sob a mesa.',
        lines: withLead(enc.contextualLeadLine, [
          'O animal não pede afago nem aguarda ordem. Apenas cheira o rastro escuro no pires e acomoda-se no recuo da madeira, olhando para ninguém em particular.',
        ]),
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_segunda_xicara_004',
            label: 'Inclinar-se sobre a segunda xícara escura',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'pedir_bode_aproximar_xicara_004',
            label: '— O que deveria aparecer nesse café que você colocou ao lado?',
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

    case 'm004_reflexo_desprezo':
      return {
        stepId: 'm004_reflexo_desprezo',
        movement: 3,
        movementTitle: 'O Rosto que Despreza',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Na superfície parada da segunda xícara não aparece seu contorno imediato: um rosto alheio se insinua no escuro — alguém fácil de desprezar, pequeno demais na pressa de ter razão.',
        lines: withLead(enc.contextualLeadLine, [
          '— Olhe sem desviar depressa. A primeira imagem que sobe na segunda xícara quase sempre tem o rosto de alguém que você jura não suportar.',
          '— Nem todo julgamento é projeção. Mas todo ódio grande demais deixa marca no vidro.',
        ]),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'contestar_julgamento_004',
            label: '— Há pessoas que realmente passam do limite. Nem tudo que me irrita é meu.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'inclinar_mais_004',
            label: 'Mudar o ângulo sobre a segunda xícara enquanto o vapor passa',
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

    case 'm004_reflexo_inveja':
      return {
        stepId: 'm004_reflexo_inveja',
        movement: 4,
        movementTitle: 'O Rosto que Inveja',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O vapor atravessa a segunda xícara e a imagem muda sem ruído: agora o contorno lembra alguém que ocupa espaço sem pedir desculpas — uma leveza que desperta uma inveja calada. Sob a mesa, o gato preto dobra as patas e fecha os olhos.',
        lines: withLead(enc.contextualLeadLine, [
          '— Repare como o rosto trocou de lugar. Do que você despreza para o que inveja em silêncio.',
          '— O que dói no outro não prova que você é igual a ele — mas aponta onde o vidro já estava riscado antes de ele entrar.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'olhar_traco_proprio_004',
            label: 'Esperar a ondulação ceder e olhar o traço que permanece no fundo escuro',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_culpa_004',
            label: '— Então a culpa é minha por reagir assim?',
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

    case 'm004_reflexo_traco': {
      const hasObservableLiquid =
        (world.tableObjects.xicara.fill ?? 0) >= CUP004_MIN_OBSERVABLE_LIQUID_FILL;
      return {
        stepId: 'm004_reflexo_traco',
        movement: 5,
        movementTitle: 'O Próprio Traço no Vidro',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: hasObservableLiquid
          ? 'Quando o líquido assenta, os dois rostos estranhos dissolvem-se num mesmo traço discreto: a linha tensa das suas próprias sobrancelhas, devolvida pelo escuro. A cadeira vazia ao lado range uma única vez.'
          : 'A segunda xícara ainda guarda o traço no escuro do café, mas a sua xícara está seca demais para devolver um reflexo. A cadeira vazia ao lado range uma única vez.',
        lines: withLead(enc.contextualLeadLine, [
          '— Culpa é palavra fácil. Espelho dá mais trabalho.',
          hasObservableLiquid
            ? '— A primeira xícara guarda o seu rosto de todo dia. A segunda mostra aquilo que você prefere ver vestindo o casaco dos outros.'
            : '— Sem café na sua xícara, a porcelana clara não devolve superfície para comparar. Se quiser, posso repor um pouco só para você olhar.',
        ]),
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: hasObservableLiquid
          ? [
              {
                id: 'comparar_duas_xicaras_004',
                label: 'Comparar em silêncio o reflexo da sua xícara com o da segunda',
                kind: 'action',
                presentation: 'world_action',
              },
              {
                id: 'aceitar_espelho_004',
                label: '— Fica mais difícil fingir que o incômodo veio inteiro de fora.',
                kind: 'speech',
                presentation: 'dialogue',
              },
            ]
          : [
              {
                id: 'repor_superficie_004',
                label: '— Pode repor um pouco de café para eu olhar a superfície?',
                kind: 'speech',
                presentation: 'dialogue',
              },
              {
                id: 'aceitar_espelho_004',
                label: '— Fica mais difícil fingir que o incômodo veio inteiro de fora.',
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

    case 'm004_comparacao':
      return {
        stepId: 'm004_comparacao',
        movement: 6,
        movementTitle: 'O Que Volta para a Mesa',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Entre as duas xícaras, o calor sobe igual. O gato preto permanece enroscado no escuro sob o carvalho, indiferente às palavras humanas.',
        lines: [
          '— Não precisa gostar de tudo que encontrou na outra borda. Basta parar de jurar que não conhece o formato.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'encerrar_conversa_004',
            label: 'Repousar junto às duas xícaras',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'falar_fecho_004',
            label: '— Eu reconheço a marca no vidro.',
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

    case 'm004_silencio_livre':
    default:
      return {
        stepId: 'm004_silencio_livre',
        movement: 7,
        movementTitle: 'Permanência · Quarta Manhã',
        beatKind: 'contemplative_observation',
        conductionOwner: 'reading',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'A segunda xícara esfria devagar ao lado da sua. Sob a mesa, o gato preto respira fundo em seu próprio tempo; a cadeira vazia permanece no lugar.',
        lines: [
          'A quarta manhã repousa sem pressa. Você pode ficar, beber ou levantar-se quando quiser.',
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

// ============================================================================
// 005 — A BONDADE COMO MÁSCARA
// ============================================================================

function getEncounter005Step(world: WorldState): EncounterBeatView<Encounter005StepId> {
  const enc = world.encounter005;
  switch (enc.stepId) {
    case 'm005_chegada':
      return {
        stepId: 'm005_chegada',
        movement: 1,
        movementTitle: 'Quinta Manhã · Açúcar na Madeira',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Sobre o carvalho há uma mancha fina de açúcar derramado e um guardanapo de papel ao lado. No quadro negro ao fundo, em giz claro, duas linhas já estão escritas: “Sim.” e, logo abaixo, em letra menor, “mesmo quando queria dizer não.”',
        lines: [
          '— Bom dia. Hoje o açúcar chegou à mesa antes da conversa e se espalhou sozinho.',
          '— Não precisa correr para deixar tudo impecável antes de sentar.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'tentar_limpar_acucar_005',
            label: 'Passar o guardanapo sobre o açúcar derramado na madeira',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'pedir_bode_limpar_005',
            label: '— Deixe que eu limpo — ou você tem um pano mais firme?',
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

    case 'm005_mancha_guardanapo':
      return {
        stepId: 'm005_mancha_guardanapo',
        movement: 2,
        movementTitle: 'O Guardanapo Rasgado',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O açúcar úmido não cede: ao passar o guardanapo fino, a mancha apenas se espalha mais pegajosa sobre o carvalho e o papel rasga-se em fiapos úmidos nos dedos.',
        lines: withLead(enc.contextualLeadLine, [
          '— Viu só? Quanto mais se esfrega com pressa para parecer educado, mais a mesa gruda e o papel cede.',
          '— Dê uma olhada no quadro negro atrás de mim.',
        ]),
        bodePose: 'manipular_objeto',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_quadro_sim_005',
            label: 'Voltar o olhar para as duas linhas escritas no quadro negro',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'comentar_bondade_005',
            label: '— Eu só não queria dar trabalho nem criar atrito.',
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

    case 'm005_quadro_sim':
      return {
        stepId: 'm005_quadro_sim',
        movement: 3,
        movementTitle: '“Sim.” e a Linha Menor',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O quadro negro exibe com clareza as duas linhas em giz branco: “Sim.” no alto e, logo abaixo, em letra menor, “mesmo quando queria dizer não.” O açucareiro foi recolhido para longe da mesa.',
        lines: withLead(enc.contextualLeadLine, [
          '— Bondade que nasce do medo de desagradar não adoça ninguém; só deixa a conta grudada no fundo da xícara.',
          '— Comece pela linha menor no quadro, se quiser. Ou deixe que eu passe o feltro.',
        ]),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'apagar_linha_menor_005',
            label: 'Apagar primeiro a linha menor: “mesmo quando queria dizer não.”',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'pedir_bode_apagar_menor_005',
            label: '— Pode passar o feltro na linha de baixo por mim?',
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

    case 'm005_apagar_quadro':
      return {
        stepId: 'm005_apagar_quadro',
        movement: 4,
        movementTitle: 'O Feltro sobre o “Sim.”',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A linha menor desfez-se em poeira clara. No alto da lousa escura restou apenas a palavra solitária: “Sim.”, despida da desculpa que a sustentava.',
        lines: [
          '— Sem a frase pequena embaixo, um “sim” fica pesado demais quando não é verdadeiro.',
          '— Agora apague a palavra inteira para abrir espaço na lousa.',
        ],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'apagar_sim_005',
            label: 'Apagar o “Sim.” da lousa com o feltro',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'pedir_bode_apagar_sim_005',
            label: '— Apague o “Sim.” também. Hoje eu prefiro não prometer nada.',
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

    case 'm005_acucareiro_volta':
      return {
        stepId: 'm005_acucareiro_volta',
        movement: 5,
        movementTitle: 'O Retorno do Açucareiro',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Com o quadro negro finalmente limpo, o Bode traz o açucareiro de volta à mesa sem solenidade. A alguns passos, sobre uma mesa baixa distante, um pequeno guardanapo dobrado repousa quase sem chamar atenção.',
        lines: [
          '— Açúcar depois da verdade é tempero. Antes dela, é esconderijo.',
          '— O café está diante de você. Pode adoçar se quiser, ou beber puro. Nenhuma das duas escolhas vale ponto comigo.',
        ],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escolher_puro_005',
            label: 'Beber o café puro, sem açúcar',
            kind: 'action',
            presentation: 'dialogue',
          },
          {
            id: 'escolher_adocado_005',
            label: 'Colocar uma colher de açúcar no café agora',
            kind: 'action',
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

    case 'm005_silencio_livre':
    default:
      return {
        stepId: 'm005_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Quinta Manhã',
        beatKind: 'contemplative_observation',
        conductionOwner: 'reading',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'O guardanapo rasgado e a mancha pegajosa continuam discretamente na madeira. Numa mesa baixa mais afastada, o pequeno guardanapo dobrado permanece intocado e sem explicação.',
        lines: [
          'A quinta manhã descansa sem obrigações. Você pode permanecer à mesa ou partir quando desejar.',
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

// ============================================================================
// 006 — A SOMBRA DO ILUMINADO
// ============================================================================

function getEncounter006Step(world: WorldState): EncounterBeatView<Encounter006StepId> {
  const enc = world.encounter006;
  const cupHeat = world.tableObjects.xicara.heat;
  const cupIsWarm = cupHeat > 0.25 && world.tableObjects.xicara.fill > 0.05;

  switch (enc.stepId) {
    case 'm006_chegada':
      return {
        stepId: 'm006_chegada',
        movement: 1,
        movementTitle: 'Sexta Manhã · O Disco que Risca',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Ao fundo da sala, uma agulha risca repetidamente o fim de um disco de vinil — um compasso curto que insiste sem avançar. Diante de você há uma xícara branca por fora e escura por dentro, junto ao espelho de latão levemente manchado.',
        lines: [
          '— Bom dia. Hoje a vitrola resolveu não passar do último sulco.',
          '— Sente-se. A porcelana desta manhã é branca impecável por fora — e guarda todo o escuro no fundo.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'observar_xicara_espelho_006',
            label: 'Aproximar o olhar da xícara bicolor e do espelho manchado',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'comentar_disco_006',
            label: '— Esse disco riscando repete sempre a mesma nota.',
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

    case 'm006_porcelana_espelho': {
      const insp006 = isCup006FullInspectionReady(enc);
      const cupOnly006 = insp006.exteriorAndInteriorSeen && !insp006.mirrorSeen;
      const mirrorOnly006 = !insp006.exteriorAndInteriorSeen && insp006.mirrorSeen;
      const bothInspected006 = insp006.allComplementarySurfacesSeen;
      const sensoryProse006 = bothInspected006
        ? 'A porcelana branca guarda o interior escuro enquanto o espelho de latão devolve a serenidade composta da testa e a linha tensa da mandíbula.'
        : mirrorOnly006
          ? 'No espelho de latão manchado, seu rosto parece composto e calmo à primeira vista — mas a linha da mandíbula entrega a força exata que você faz para sustentar essa paz.'
          : cupOnly006
            ? 'Ao girar a xícara nas mãos, o esmalte branco por fora contrasta de imediato com a profundidade escura do interior — polida de longe, sombria por dentro.'
            : insp006.rimSeen
              ? 'Na meia-volta da porcelana, a borda já deixa entrever a fronteira entre o branco externo e o fundo escuro; gire mais para observar o interior e incline o espelho.'
              : 'A vitrola insiste no último sulco ao fundo. Sobre a mesa, a xícara branca por fora e escura por dentro e o espelho de latão aguardam o seu olhar mais de perto.';
      const beatLines006 = bothInspected006
        ? [
            '— A porcelana clara esconde o fundo escuro, e no espelho o maxilar está travado como quem segura uma porta.',
            '— Há quem confunda silenciar o fogo com iluminação.',
          ]
        : mirrorOnly006
          ? [
              '— Olhe para o espelho sem procurar defeito nem milagre. A testa parece tranquila; o maxilar está travado como quem segura uma porta.',
              '— Agora gire a porcelana até ver por dentro e por fora.',
            ]
          : cupOnly006
            ? [
                '— Por fora parece limpa e pacificada; por dentro guarda toda a escuridão do café. Agora incline o espelho quando quiser.',
                '— Há quem confunda silenciar o fogo com iluminação.',
              ]
            : [
                '— Gire a porcelana até ver o exterior e o interior, e incline o espelho antes de responder.',
                '— Há quem confunda silenciar o fogo com iluminação.',
              ];
      return {
        stepId: 'm006_porcelana_espelho',
        movement: 2,
        movementTitle: 'Serenidade Aparente',
        beatKind: bothInspected006 ? 'reading_advance' : 'material_action',
        conductionOwner: bothInspected006 ? 'bode_action' : 'player_action',
        autonomousAdvanceChoiceId: bothInspected006 ? 'aproximar_maos_006' : undefined,
        autonomousDelayMs: bothInspected006 ? 2000 : undefined,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: sensoryProse006,
        lines: withLead(enc.contextualLeadLine, beatLines006),
        lineSpeakers: enc.contextualLeadLine ? ['bode', 'bode', 'bode'] : ['bode', 'bode'],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          ...(!insp006.exteriorAndInteriorSeen
            ? [
                {
                  id: 'acompanhar_giro_porcelana_006',
                  label: !insp006.interiorSeen
                    ? 'Girar a porcelana bicolor até mostrar o interior escuro'
                    : 'Girar a porcelana até observar o esmalte branco por fora',
                  kind: 'action' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
          ...(!insp006.mirrorSeen
            ? [
                {
                  id: 'acompanhar_espelho_006',
                  label: 'Inclinar o espelho manchado para observar a linha da mandíbula',
                  kind: 'action' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
          ...(insp006.mirrorSeen
            ? [
                {
                  id: 'notar_mandibula_006',
                  label: '— Eu tento manter a calma, mas o corpo não relaxa.',
                  kind: 'speech' as const,
                  presentation: 'dialogue' as const,
                },
              ]
            : []),
          ...(insp006.allComplementarySurfacesSeen
            ? [
                {
                  id: 'aproximar_maos_006',
                  label: 'Aproximar as duas mãos da porcelana branca e escura',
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

    case 'm006_rosto_mandibula':
      return {
        stepId: 'm006_rosto_mandibula',
        movement: 3,
        movementTitle: 'Segurar com as Duas Mãos',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O disco continua seu risco regular ao fundo. A xícara branca e escura espera entre suas palmas — sem exigir pose de serenidade.',
        lines: withLead(enc.contextualLeadLine, [
          '— Não tente consertar o rosto no espelho. Segure a xícara com as duas mãos e deixe o peso aparecer.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'segurar_duas_maos_006',
            label: 'Envolver a xícara com as duas mãos',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'pedir_bode_tocar_006',
            label: '— E se ela rachar se eu parar de segurar tudo no lugar?',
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

    case 'm006_estalo_silencio':
      return {
        stepId: 'm006_estalo_silencio',
        movement: 4,
        movementTitle: 'O Estalo Fino e o Silêncio',
        beatKind: cupIsWarm ? 'reading_advance' : 'personal_decision',
        conductionOwner: cupIsWarm ? 'environment_event' : 'personal_decision',
        autonomousAdvanceChoiceId: cupIsWarm ? 'sentir_calor_real_006' : undefined,
        autonomousDelayMs: cupIsWarm ? 2400 : undefined,
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'Entre as duas mãos, a porcelana emite um estalo fino e claro — uma trinca delicada percorre o esmalte branco sem partir a xícara. No mesmo segundo, o disco ao fundo para de riscar. O silêncio ocupa a sala inteira.',
        lines: withLead(enc.contextualLeadLine, [
          'Nada se despedaça. A xícara continua firme entre os dedos, apenas menos perfeita do que parecia antes.',
        ]),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: cupIsWarm
          ? [
              {
                id: 'sentir_calor_real_006',
                label: 'Sentir o calor real da xícara atravessando as palmas no silêncio',
                kind: 'action',
                presentation: 'world_action',
              },
              {
                id: 'falar_silencio_006',
                label: '— A agulha parou. E a xícara não quebrou.',
                kind: 'speech',
                presentation: 'dialogue',
              },
            ]
          : [
              {
                id: 'servir_calor_fresco_006',
                label: 'A porcelana esfriou — pedir ao Bode um pouco de café quente na xícara',
                kind: 'action',
                presentation: 'dialogue',
              },
              {
                id: 'reconhecer_frio_006',
                label: '— A xícara já esfriou nas mãos, mas a agulha parou.',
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

    case 'm006_calor_lareira': {
      const insp006Close = isCup006FullInspectionReady(enc);
      return {
        stepId: 'm006_calor_lareira',
        movement: 5,
        movementTitle: 'A Lareira e o Fogo',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.warmthPerceived
          ? 'No silêncio sem o disco, o calor verdadeiro do café atravessa a porcelana e solta devagar a tensão da sua mandíbula. O reflexo no espelho já não faz esforço.'
          : 'No silêncio sem o disco, a porcelana fria repousa honesta nas suas mãos — sem fingir um calor que já passou, enquanto o maxilar finalmente descansa.',
        lines: [
          '— Disciplina não é mutilar o fogo. É construir uma lareira.',
          '— Quando a casca para de fingir inteireza, sobra espaço para o calor de verdade.',
        ],
        bodePose: 'sorriso_discreto',
        recommendedFraming: 'plano_encontro',
        choices: [
          ...(!insp006Close.exteriorAndInteriorSeen
            ? [
                {
                  id: 'acompanhar_giro_porcelana_006',
                  label: !insp006Close.interiorSeen
                    ? 'Girar antes a xícara bicolor até ver o fundo escuro'
                    : 'Girar antes a xícara para observar o esmalte branco por fora',
                  kind: 'action' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
          ...(!insp006Close.mirrorSeen
            ? [
                {
                  id: 'acompanhar_espelho_006',
                  label: 'Inclinar antes o espelho manchado para ver a linha da mandíbula',
                  kind: 'action' as const,
                  presentation: 'world_action' as const,
                },
              ]
            : []),
          {
            id: 'encerrar_conversa_006',
            label: 'Pousar a xícara trincada com cuidado sobre o carvalho',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'falar_fecho_006',
            label: '— Dá para respirar melhor sem o disco riscando.',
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

    case 'm006_silencio_livre':
    default:
      return {
        stepId: 'm006_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Sexta Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'A sala conserva o silêncio tranquilo depois que o vinil cessou. A xícara branca e escura repousa íntegra em sua trinca fina ao lado do espelho manchado.',
        lines: [
          'A sexta manhã permanece quieta. Fique o tempo que quiser antes de sair.',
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

// ============================================================================
// 007 — A PORTA DO PORÃO
// ============================================================================

function getEncounter007Step(world: WorldState): EncounterBeatView<Encounter007StepId> {
  const enc = world.encounter007;
  switch (enc.stepId) {
    case 'm007_chegada_faca':
      return {
        stepId: 'm007_chegada_faca',
        movement: 1,
        movementTitle: 'Sétima Manhã · A Faca no Balcão',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Desta vez o Bode está atrás do balcão, passando uma faca pequena devagar sobre a pedra de amolar — um atrito seco e cadenciado. Sobre a sua mesa, a xícara espera coberta por uma tampa preta de porcelana.',
        lines: [
          '— Bom dia. Pode sentar-se; já termino aqui no balcão.',
          '— Deixei a sua xícara tampada para segurar o que vem de dentro até você chegar.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'destampar_xicara_007',
            label: 'Retirar a tampa preta de porcelana da xícara',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_tampa_007',
            label: '— Por que a xícara está tampada hoje?',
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

    case 'm007_tampa_preta':
      return {
        stepId: 'm007_tampa_preta',
        movement: 2,
        movementTitle: 'O Vapor Escuro',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'receber_chave_007',
        autonomousDelayMs: 2600,
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Ao erguer a tampa preta, um vapor mais denso e escuro desprende-se da xícara e se inclina lentamente na direção dos fundos da cafeteria. A pedra de amolar silencia no balcão.',
        lines: withLead(enc.contextualLeadLine, [
          '— O vapor hoje não sobe para o teto; ele lembra o caminho da madeira nos fundos.',
          '— Guardei uma coisa na gaveta desde a primeira manhã.',
        ]),
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_detalhe',
        choices: [
          {
            id: 'receber_chave_007',
            label: 'Observar o Bode aproximar-se e pousar uma chave enferrujada sobre a mesa',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_porao_007',
            label: '— Você está falando da porta nos fundos da cafeteria?',
            kind: 'speech',
            presentation: 'dialogue',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: true,
        steamForeshadowPulse: true,
        isFreeLingering: false,
      };

    case 'm007_chave_enferrujada':
      return {
        stepId: 'm007_chave_enferrujada',
        movement: 3,
        movementTitle: 'A Chave Enferrujada',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Uma chave antiga, pesada de ferrugem, repousa ao lado da tampa preta. Do fundo da sala vem um rangido longo de madeira — e a maçaneta da porta do porão cede um milímetro como se respirasse.',
        lines: withLead(enc.contextualLeadLine, [
          '— A sombra não arromba a casa quando encontra uma porta.',
          '— Se quiser ir até o limiar ver de perto, vá. Ninguém desce escada nenhuma hoje.',
        ]),
        bodePose: 'direcionar_porta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'caminhar_limiar_007',
            label: 'Levantar-se e caminhar até o limiar da porta do porão',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'tocar_chave_e_ir_007',
            label: 'Tocar a chave enferrujada sobre a mesa antes de ir até a porta',
            kind: 'action',
            presentation: 'world_action',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: true,
        canAskForCoffee: true,
        canInspectDoor: true,
        showSteamStaircase: true,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm007_limiar_porta':
      return {
        stepId: 'm007_limiar_porta',
        movement: 4,
        movementTitle: 'O Limiar do Porão',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'reconhecer_limiar_007',
        autonomousDelayMs: 2200,
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'Diante da porta de tábuas escuras nos fundos da sala, o ar cheira a terra fria e madeira antiga. A maçaneta oscila discretamente uma vez e volta ao repouso. Não há escada aberta — apenas o limiar entre reconhecer a porta ou recuar.',
        lines: [
          'A porta do porão não exige pressa nem bravura. O Bode permanece junto à mesa, deixando a escolha inteira com você.',
        ],
        bodePose: 'escuta',
        recommendedFraming: 'plano_amplo',
        choices: [
          {
            id: 'reconhecer_limiar_007',
            label: 'Permanecer diante da madeira escura e decidir o próximo gesto',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_atras_porta_007',
            label: '— O que há do outro lado dessa porta?',
            kind: 'speech',
            presentation: 'dialogue',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm007_decisao_limiar':
      return {
        stepId: 'm007_decisao_limiar',
        movement: 5,
        movementTitle: 'Testar o Trinco ou Recuar',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.lockStopObserved
          ? 'Com a cobertura afastada, o ferrolho percorre a articulação até encostar no batente fixo de ferro. A porta não está emperrada: foi construída para conter, não para abrir hoje.'
          : enc.lockInteriorObserved
            ? 'A cobertura correu pelas guias e revelou o disco, a articulação rígida, o ferrolho e o batente fixo no interior da caixa. A chave continua livre para mostrar como as peças trabalham.'
            : 'O ferro repousa sobre a madeira escura. Acima da cobertura deslizante há uma pequena abertura escura; a chave enferrujada e o puxador estão ao alcance da sua mão.',
        lines: withLead(
          enc.contextualLeadLine,
          enc.lockStopObserved
            ? [
                '— A chave move o mecanismo inteiro, mas o batente impede a passagem. Você pode continuar experimentando o ferro ou recolher a chave e voltar à mesa quando quiser.',
              ]
            : enc.lockInteriorObserved
              ? [
                  '— Agora você vê o que trabalha por dentro. Se girar a chave outra vez, pode acompanhar até onde o ferrolho realmente vai — ou voltar à mesa quando desejar.',
                ]
              : [
                  '— Você pode experimentar a chave e o puxador da cobertura, ou dar um passo atrás e voltar à mesa. Em ambos os casos, a porta já deixou de ser invisível.',
                ]
        ),
        bodePose: 'escuta',
        recommendedFraming: 'plano_amplo',
        choices: [
          {
            id: 'testar_trinco_007',
            label:
              enc.lockStopObserved || enc.lockInteriorObserved || enc.lockInstrumentUsed
                ? 'Recolher a chave da fechadura e voltar à mesa'
                : 'Aproximar a chave do trinco e sentir a fechadura ceder sem abrir',
            kind: 'action',
            presentation:
              enc.lockStopObserved || enc.lockInteriorObserved || enc.lockInstrumentUsed
                ? 'dialogue'
                : 'world_action',
          },
          {
            id: 'recuar_limiar_007',
            label: 'Dar um passo atrás em silêncio e voltar para a mesa',
            kind: 'action',
            presentation: 'dialogue',
          },
        ],
        allowDwellingSilence: true,
        canManipulateCup: false,
        canAskForCoffee: false,
        canInspectDoor: true,
        showSteamStaircase: false,
        steamForeshadowPulse: false,
        isFreeLingering: false,
      };

    case 'm007_silencio_livre':
    default:
      return {
        stepId: 'm007_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Sétima Manhã',
        beatKind: 'contemplative_observation',
        conductionOwner: 'reading',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          enc.outcome === 'stepped_back'
            ? 'Você retornou à mesa sem girar a fechadura. A tampa preta e a chave enferrujada repousam sobre o carvalho; a porta nos fundos segue fechada e reconhecida.'
            : 'O ferro do trinco cedeu um quarto de volta sem escancarar a passagem. De volta à mesa, a chave enferrujada repousa junto à tampa preta.',
        lines: [
          '“A sombra não arromba a casa quando encontra uma porta.” A sétima manhã permanece calma diante do café.',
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

// ============================================================================
// 008 — O CAFÉ AMARGO (NEW REALIZED EXPERIENCE)
// ============================================================================

function getEncounter008Step(world: WorldState): EncounterBeatView<Encounter008StepId> {
  const enc = world.encounter008;
  switch (enc.stepId) {
    case 'm008_chegada_sem_acucar':
      return {
        stepId: 'm008_chegada_sem_acucar',
        movement: 1,
        movementTitle: 'Oitava Manhã · A Mesa Sem Açúcar',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A mesa está mais simples do que nunca: apenas a xícara escura, o pires e o vapor quieto sob a luz da manhã. Não há açucareiro sobre o carvalho, nem sinal de prodígio algum na sala.',
        lines: [
          '— Bom dia. Hoje não trouxe o açucareiro para a mesa.',
          '— Só café passado sem pressa e o tempo que você quiser levar.',
        ],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'primeiro_gole_008',
            label: 'Erguer a xícara e dar o primeiro gole no café puro',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'observar_sem_beber_1_008',
            label: '— Hoje prefiro apenas sentir o cheiro antes de beber.',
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

    case 'm008_primeiro_gole':
      return {
        stepId: 'm008_primeiro_gole',
        movement: 2,
        movementTitle: 'O Choque do Primeiro Gole',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.observedWithoutDrinking
          ? 'Mesmo sem encostar a borda nos lábios, o aroma denso da torra escura chega direto e seco, lembrando o gosto duro do primeiro gole que ninguém consegue disfarçar.'
          : 'O primeiro gole bate agudo na língua — um amargor fechado, quase áspero, que faz os ombros recolherem por reflexo antes que o pensamento encontre explicação.',
        lines: withLead(enc.contextualLeadLine, [
          '— O primeiro gole quase sempre parece agressivo. A boca procura alguma doçura de memória e encontra só a torra inteira.',
          '— Você quer colher antes de admitir que perdeu.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'responder_entender_008',
            label: '— Eu tento entender por que dói tanto, para ver se passa mais depressa.',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'responder_calar_008',
            label: '— Fico esperando o gosto diminuir, sem saber se melhora.',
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

    case 'm008_conversa_amargo':
      return {
        stepId: 'm008_conversa_amargo',
        movement: 3,
        movementTitle: 'Sem Beber Como Quem Entendeu',
        beatKind: 'material_action',
        conductionOwner: 'player_action',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'O Bode não oferece teoria alguma; pousa os cotovelos perto da própria xícara enquanto a chuva mansa escorre pela vidraça.',
        lines: withLead(enc.contextualLeadLine, [
          '— Então não beba como quem entendeu.',
          '— Entender depressa demais é outro jeito de não sentir o gosto. Experimente o segundo gole quando quiser — ou apenas fique com o que restou na boca.',
        ]),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'segundo_gole_008',
            label: 'Dar o segundo gole, devagar, sem esperar que o amargor suma',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'permanecer_sem_beber_2_008',
            label: 'Acompanhar o silêncio da xícara sem precisar beber agora',
            kind: 'action',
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

    case 'm008_segundo_gole':
      return {
        stepId: 'm008_segundo_gole',
        movement: 4,
        movementTitle: 'A Profundidade do Segundo Gole',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'olhar_acucareiro_008',
        autonomousDelayMs: 2600,
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: enc.observedWithoutDrinking
          ? 'Sem obrigação de provar nada, o cheiro escuro da xícara permanece seco e honesto — sem promessa de alívio fácil, apenas presente sobre a madeira.'
          : 'A borda da xícara volta devagar ao pires; o gosto inteiro permanece na sala sem pedir disfarce.',
        lines: enc.observedWithoutDrinking
          ? [
              '“O segundo gole foi pior. Não porque estivesse mais amargo. Mas porque eu já não podia fingir surpresa.” Mesmo à distância, o amargo já não pede disfarce.',
              'O Bode levanta-se sem pressa até o balcão e volta trazendo o açucareiro simples de cerâmica, pousando-o ao lado da xícara.',
            ]
          : [
              'O segundo gole foi pior. Não porque estivesse mais amargo. Mas porque eu já não podia fingir surpresa.',
              'Só então o Bode levanta-se sem pressa até o balcão e pousa o açucareiro simples de cerâmica ao lado da xícara.',
            ],
        lineSpeakers: ['protagonist', 'narrator'],
        bodePose: 'olhar_xicara',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_acucareiro_008',
            label: 'Olhar o açucareiro recém-pousado ao lado da xícara',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'comentar_segundo_gole_008',
            label: '— Continua amargo. Só parou de pedir explicação.',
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

    case 'm008_acucareiro_chega': {
      const cupHasCoffeeNow = world.tableObjects.xicara.fill >= MIN_DRINKABLE_VOLUME;
      return {
        stepId: 'm008_acucareiro_chega',
        movement: 5,
        movementTitle: 'O Açucareiro Depois da Conversa',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: cupHasCoffeeNow
          ? 'O açucareiro repousa disponível sobre o carvalho, sem exigir nada. A manhã inteira cabe no gesto simples de adoçar, manter puro ou deixar a xícara repousar.'
          : 'O açucareiro repousa sobre o carvalho diante da xícara já vazia. Sem café na porcelana, o açúcar não tem onde dissolver — você pode pedir mais café ou encerrar a conversa como está.',
        lines: withLead(enc.contextualLeadLine, [
          '— Não faça do amargo uma casa.',
          '— Agora você sabe o que está adoçando.',
        ]),
        lineSpeakers: enc.contextualLeadLine ? ['bode', 'bode', 'bode'] : ['bode', 'bode'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'manter_puro_008',
            label: 'Manter o café puro como está',
            kind: 'action',
            presentation: 'dialogue',
          },
          {
            id: 'adocar_agora_008',
            label: cupHasCoffeeNow
              ? 'Adoçar o café com calma'
              : 'Adoçar agora (xícara vazia — peça mais café antes)',
            kind: 'action',
            presentation: cupHasCoffeeNow ? 'world_action' : 'dialogue',
          },
          {
            id: 'deixar_como_esta_008',
            label: 'Deixar a xícara e o açucareiro descansando sobre a mesa',
            kind: 'action',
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

    case 'm008_silencio_livre':
    default:
      return {
        stepId: 'm008_silencio_livre',
        movement: 6,
        movementTitle: 'Permanência · Oitava Manhã',
        beatKind: 'contemplative_observation',
        conductionOwner: 'reading',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          enc.sweetenerChoice === 'sweetened'
            ? 'Uma colher de açúcar dissolveu-se devagar na xícara escura. O açucareiro permanece ao lado sobre o carvalho.'
            : 'Não houve fenômeno algum na sala — apenas o peso honesto da bebida e o ritmo quieto da conversa. O açucareiro permanece ao alcance sobre a madeira.',
        lines: [
          enc.sweetenerChoice === 'sweetened'
            ? '“Agora você sabe o que está adoçando.” A oitava manhã repousa sem pressa.'
            : '“Não faça do amargo uma casa.” A oitava manhã repousa sem pressa.',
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

// ============================================================================
// 009 — A CADEIRA VAZIA (NEW REALIZED EXPERIENCE)
// ============================================================================

function getEncounter009Step(world: WorldState): EncounterBeatView<Encounter009StepId> {
  const enc = world.encounter009;
  switch (enc.stepId) {
    case 'm009_chegada_cadeira_lado':
      return {
        stepId: 'm009_chegada_cadeira_lado',
        movement: 1,
        movementTitle: 'Nona Manhã · A Cadeira ao Seu Lado',
        beatKind: 'reading_advance',
        conductionOwner: 'bode_action',
        autonomousAdvanceChoiceId: 'acompanhar_bule_ferro_009',
        autonomousDelayMs: enc.secondCupServed ? 3200 : 5200,
        stagingAuthority: enc.secondCupServed ? 'dialogue' : 'scene',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: enc.secondCupServed
          ? 'Em silêncio absoluto, o Bode inclinou o bule de ferro e serviu café na segunda xícara diante da cadeira adulta ao seu lado — sem um único ruído de líquido.'
          : 'A cadeira adulta está puxada ao seu lado. Sobre o carvalho repousam a sua xícara, uma segunda xícara ainda vazia e um bule de ferro escuro.',
        lines: [
          '— Bom dia. Puxei a cadeira para perto hoje.',
          '— Ninguém vai entrar pela porta para ocupá-la.',
        ],
        lineSpeakers: ['bode', 'bode'],
        bodePose: enc.secondCupServed ? 'escuta' : 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'acompanhar_bule_ferro_009',
            label: enc.secondCupServed
              ? 'Observar o vapor silencioso diante da cadeira vazia'
              : 'Acompanhar o gesto do bule de ferro',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_cadeira_009',
            label: '— Por que outra xícara, se ninguém vem?',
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

    case 'm009_bule_ferro_silencioso':
      return {
        stepId: 'm009_bule_ferro_silencioso',
        movement: 2,
        movementTitle: 'O Café Servido Sem Som',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_silencio_009',
        autonomousDelayMs: 3600,
        stagingAuthority: enc.chairCreaked ? 'dialogue' : 'scene',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: 'O fio escuro cai na porcelana sem um único ruído de líquido.',
        lines: withLead(enc.contextualLeadLine, [
          'Só o vapor sobe diante do lugar vazio.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escutar_silencio_009',
            label: 'Ficar em silêncio ao lado da cadeira',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'comentar_sem_som_009',
            label: '— Não fez som nenhum.',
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

    case 'm009_silencio_rangido':
      return {
        stepId: 'm009_silencio_rangido',
        movement: 3,
        movementTitle: 'O Rangido da Madeira',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'respeitar_vazio_009',
        autonomousDelayMs: 3800,
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: 'A madeira ao seu lado range uma vez, seca e baixa. Ninguém aparece.',
        lines: withLead(enc.contextualLeadLine, [
          'A segunda xícara esfria intocada. O impulso de preencher o vazio passa devagar.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'perguntar_controle_009',
            label: '— Deixar esse lugar aberto não é perder o controle da mesa?',
            kind: 'speech',
            presentation: 'dialogue',
          },
          {
            id: 'respeitar_vazio_009',
            label: 'Deixar a xícara intocada e observar o vapor',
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

    case 'm009_trono_cadeira':
      return {
        stepId: 'm009_trono_cadeira',
        movement: 4,
        movementTitle: 'Cadeira e Trono',
        beatKind: 'reading_advance',
        conductionOwner: 'reading',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: 'O bule de ferro descansa sobre a madeira.',
        lines: withLead(enc.contextualLeadLine, [
          '— Dar cadeira não é entregar o trono.',
          '— O que fica de pé atrás de você faz bem mais barulho do que aquilo que ganha assento à mesa.',
        ]),
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'encerrar_conversa_009',
            label: 'Permanecer ao lado do assento vazio',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'falar_fecho_009',
            label: '— Ela pode ficar aí.',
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

    case 'm009_silencio_livre':
    default:
      return {
        stepId: 'm009_silencio_livre',
        movement: 5,
        movementTitle: 'Permanência · Nona Manhã',
        beatKind: 'contemplative_observation',
        conductionOwner: 'reading',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: 'A segunda xícara segue intocada ao seu lado.',
        lines: [
          '“Dar cadeira não é entregar o trono.” O tempo corre sem pressa.',
        ],
        bodePose: enc.bodeIdleBehavior ?? 'repouso',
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

// ============================================================================
// 010 — A VOZ ATRÁS DA PORTA (LISTENING & EXTRAORDINARY MANIFESTATION)
// ============================================================================

function getEncounter010Step(world: WorldState): EncounterBeatView<Encounter010StepId> {
  const enc = world.encounter010;
  switch (enc.stepId) {
    case 'm010_chegada_porta_atras':
      return {
        stepId: 'm010_chegada_porta_atras',
        movement: 1,
        movementTitle: 'Décima Manhã · A Porta Baixa Atrás da Cadeira',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_arranhao_010',
        autonomousDelayMs: 2100,
        stagingAuthority: 'scene',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'Atrás da cadeira adulta surgiu uma porta baixa — não a do porão. Diante da soleira repousa uma xícara ainda vazia.',
        lines: [
          '— Bom dia. Hoje não vamos falar alto.',
          '— Pus uma xícara vazia na soleira. Escute primeiro.',
        ],
        bodePose: 'escuta',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'escutar_arranhao_010',
            label: 'Inclinar o ouvido para a porta baixa',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_porta_baixa_010',
            label: '— Essa não é a porta do porão.',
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

    case 'm010_arranhao':
      return {
        stepId: 'm010_arranhao',
        movement: 2,
        movementTitle: 'O Arranhão na Madeira',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_nao_010',
        autonomousDelayMs: 2600,
        stagingAuthority: 'scene',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'Um arranhão lento e seco percorre a madeira pelo lado de dentro — sem fúria, apenas cansaço antigo. A xícara na soleira segue vazia.',
        lines: withLead(enc.contextualLeadLine, [
          'O Bode permanece imóvel e inclina de leve a cabeça, acompanhando a escuta com você.',
        ]),
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escutar_nao_010',
            label: 'Continuar escutando',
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

    case 'm010_nao':
      return {
        stepId: 'm010_nao',
        movement: 3,
        movementTitle: '“Não.”',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_chega_010',
        autonomousDelayMs: 4200,
        stagingAuthority: 'scene',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse:
          'Uma voz cansada atravessa a madeira abafada: “Não.” Só então o Bode aproxima-se em silêncio e serve café quente na xícara vazia diante da soleira.',
        lines: [
          'Um fio quieto de vapor sobe junto à madeira fechada enquanto a sala aguarda.',
        ],
        bodePose: 'servir_cafe',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escutar_chega_010',
            label: 'Permanecer atento à porta',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'reagir_nao_010',
            label: '— Parece alguém exausto tentando impedir algo.',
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

    case 'm010_chega':
      return {
        stepId: 'm010_chega',
        movement: 4,
        movementTitle: '“Chega.”',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_eu_avisei_010',
        autonomousDelayMs: 2700,
        stagingAuthority: 'scene',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse:
          'A sílaba pousa fatigada na sala: “Chega.” Sem que ninguém toque a porcelana, o café na soleira já baixou quase à metade.',
        lines: withLead(enc.contextualLeadLine, [
          '— Não responda com pressa. Uma voz assim não está dando ordens ao mundo; está tentando proteger o que já doeu antes.',
        ]),
        lineSpeakers: enc.contextualLeadLine ? ['bode', 'bode'] : ['bode'],
        bodePose: 'inclinacao_cabeca',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escutar_eu_avisei_010',
            label: 'Ouvir o que ainda vem de trás da madeira',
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

    case 'm010_eu_avisei':
      return {
        stepId: 'm010_eu_avisei',
        movement: 5,
        movementTitle: '“Eu avisei.”',
        beatKind: 'reading_advance',
        conductionOwner: 'environment_event',
        autonomousAdvanceChoiceId: 'escutar_ultima_batida_010',
        autonomousDelayMs: 4200,
        stagingAuthority: 'scene',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: 'Na xícara da soleira resta agora apenas um fundo escuro.',
        lines: [
          '— Ouça direito. Ela não está dizendo para onde você deve ir.',
          '— Está dizendo onde dói.',
        ],
        lineSpeakers: ['bode', 'bode'],
        bodePose: 'escuta',
        recommendedFraming: 'plano_aproximado',
        choices: [
          {
            id: 'escutar_ultima_batida_010',
            label: 'Aguardar o último som atrás da porta',
            kind: 'action',
            presentation: 'world_action',
          },
          {
            id: 'perguntar_obedecer_010',
            label: '— Ouvir não obriga a obedecer?',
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

    case 'm010_ultima_batida':
      return {
        stepId: 'm010_ultima_batida',
        movement: 6,
        movementTitle: 'A Batida Final',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'bode_speech',
        speaker: 'O Bode',
        sensoryProse: 'Uma única batida surda percorre a madeira. Depois dela, a porta fecha-se em silêncio.',
        lines: withLead(enc.contextualLeadLine, [
          '— Ouvir a dor não entrega o leme a ela. Só impede que precise gritar no escuro.',
          '— Deixei um guardanapo perto do pires. Pode ler, marcar um traço ou deixá-lo como está.',
        ]),
        lineSpeakers: enc.contextualLeadLine ? ['bode', 'bode', 'bode'] : ['bode', 'bode'],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'olhar_guardanapo_010',
            label: 'Olhar o guardanapo sobre a mesa',
            kind: 'action',
            presentation: 'dialogue',
          },
          {
            id: 'deixar_guardanapo_intocado_010',
            label: 'Deixar o guardanapo intocado',
            kind: 'action',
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

    case 'm010_guardanapo_escuta':
      return {
        stepId: 'm010_guardanapo_escuta',
        movement: 7,
        movementTitle: 'O Guardanapo Opcional',
        beatKind: 'personal_decision',
        conductionOwner: 'personal_decision',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: `No papel dobrado há apenas uma linha inacabada: “${enc.napkinStartedPhrase}”`,
        lines: [
          'A porta baixa conserva seu mistério. Nenhum gesto aqui é exigido.',
        ],
        bodePose: 'repouso',
        recommendedFraming: 'plano_encontro',
        choices: [
          {
            id: 'apenas_ler_guardanapo_010',
            label: 'Dobrar o guardanapo sem escrever',
            kind: 'action',
            presentation: 'dialogue',
          },
          {
            id: 'marcar_traco_guardanapo_010',
            label: 'Deixar um traço breve de escuta',
            kind: 'action',
            presentation: 'dialogue',
          },
          {
            id: 'deixar_sem_tocar_guardanapo_010',
            label: 'Deixar como encontrou',
            kind: 'action',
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

    case 'm010_silencio_livre':
    default:
      return {
        stepId: 'm010_silencio_livre',
        movement: 8,
        movementTitle: 'Permanência · Décima Manhã',
        voiceKind: 'narration',
        speaker: null,
        sensoryProse: 'A porta baixa segue quieta atrás da cadeira. A xícara na soleira guarda apenas o resto escuro.',
        lines: [
          '“Está dizendo onde dói.” A cafeteria permanece aberta no seu ritmo.',
        ],
        bodePose: enc.bodeIdleBehavior ?? 'repouso',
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

// ============================================================================
// UNIFIED STEP DISPATCHER FOR 004–010
// ============================================================================

export function getPortal1MorningStep(
  world: WorldState,
  episodeId: Portal1MorningId
): EncounterBeatView<string> {
  switch (episodeId) {
    case '004':
      return getEncounter004Step(world);
    case '005':
      return getEncounter005Step(world);
    case '006':
      return getEncounter006Step(world);
    case '007':
      return getEncounter007Step(world);
    case '008':
      return getEncounter008Step(world);
    case '009':
      return getEncounter009Step(world);
    case '010':
      return getEncounter010Step(world);
  }
}

// ============================================================================
// AUTHORIAL ADVANCEMENT FOR 004–010
// ============================================================================

function advanceEncounter004(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter004Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter004;
  const base: Encounter004State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'notar_duas_xicaras_004':
    case 'acompanhar_pires_004':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode pinga gotas de café no pires baixo; sem ser chamado, o gato preto aparece e fareja a borda.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_segunda', {
            present: true,
            status: 'Servida ao lado da sua, com gotas no pires para o gato preto',
            event: {
              episodeId: '004',
              text: 'Segunda xícara posta sobre a mesa enquanto o gato preto se aproxima livremente do pires.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            adultChairPlaced: true,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004CatArrived: true,
            },
          },
          encounter004: {
            ...base,
            saucerDropsPoured: true,
            catState: 'sniffing_saucer',
            catTrajectoryPhase: 'entering',
            contextualLeadLine:
              choiceId === 'notar_duas_xicaras_004'
                ? '— Para aquilo em você que você só reconhece quando encontra no rosto de outro.'
                : null,
            stepId: 'm004_pires_gato',
            bodePose: 'olhar_xicara',
          },
        },
        audioCue: 'pour',
        changed: true,
      };

    case 'olhar_segunda_xicara_004':
    case 'pedir_bode_aproximar_xicara_004':
      return {
        world: {
          ...world,
          lastObservation:
            'Na segunda xícara surge primeiro o contorno de alguém que você despreza com facilidade.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004SecondCupInspected: true,
              scene004ReflectionPhase: Math.max(1, world.dramaturgia.sceneRuntime.scene004ReflectionPhase),
            },
          },
          encounter004: {
            ...base,
            reflectionPhase: Math.max(1, base.reflectionPhase),
            contextualLeadLine:
              choiceId === 'pedir_bode_aproximar_xicara_004'
                ? '— O Bode aproxima de leve a segunda xícara para que você veja sem pressa.'
                : null,
            stepId: 'm004_reflexo_desprezo',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };

    case 'contestar_julgamento_004':
    case 'inclinar_mais_004':
      return {
        world: {
          ...world,
          lastObservation:
            'O reflexo na segunda xícara muda do desprezo para a inveja calada. O gato preto acomoda-se sob a mesa.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004ReflectionPhase: Math.max(2, world.dramaturgia.sceneRuntime.scene004ReflectionPhase),
            },
          },
          encounter004: {
            ...base,
            catState: 'curled_under_table',
            catTrajectoryPhase: 'leaving_saucer',
            reflectionPhase: Math.max(2, base.reflectionPhase),
            contextualLeadLine:
              choiceId === 'contestar_julgamento_004'
                ? '— E muitas passam mesmo. Por isso eu disse: nem todo julgamento é projeção.'
                : null,
            stepId: 'm004_reflexo_inveja',
            bodePose: 'escuta',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'olhar_traco_proprio_004':
    case 'perguntar_culpa_004':
      return {
        world: {
          ...world,
          lastObservation:
            'Os dois rostos cedem lugar ao seu próprio traço no escuro do café. A cadeira vazia range uma vez.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004ReflectionPhase: 3,
            },
          },
          encounter004: {
            ...base,
            reflectionPhase: 3,
            chairCreaked: true,
            contextualLeadLine:
              choiceId === 'perguntar_culpa_004'
                ? '— Ninguém falou em tribunal aqui.'
                : null,
            stepId: 'm004_reflexo_traco',
            bodePose: 'sorriso_discreto',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };

    case 'repor_superficie_004': {
      const refilled = refillCoffeeInPortal1Morning(world);
      return {
        ...refilled,
        world: {
          ...refilled.world,
          lastObservation:
            'O Bode inclina o bule sem pressa e devolve o espelho escuro à sua xícara — apenas para observar, sem pedir que beba.',
          encounter004: {
            ...refilled.world.encounter004,
            contextualLeadLine:
              '— Pronto. Agora a superfície escura voltou; olhe apenas se quiser.',
          },
        },
      };
    }

    case 'comparar_duas_xicaras_004':
    case 'aceitar_espelho_004': {
      const needsSurface =
        choiceId === 'comparar_duas_xicaras_004' &&
        (world.tableObjects.xicara.fill ?? 0) < CUP004_MIN_OBSERVABLE_LIQUID_FILL;
      const preparedWorld = needsSurface ? refillCoffeeInPortal1Morning(world).world : world;
      const preparedBase = preparedWorld.encounter004;
      const playerCup = preparedWorld.tableObjects.xicara;
      const preferredRight = playerCup.x + CUP004_MIN_SEPARATION_DIST + 14;
      const alignedSecondPos = resolveNonOverlappingCupPosition004(
        {
          x:
            preferredRight <= 840
              ? preferredRight
              : Math.max(190, playerCup.x - CUP004_MIN_SEPARATION_DIST - 14),
          y: playerCup.y,
        },
        playerCup,
        { xMin: 190, xMax: 840, yMin: 250, yMax: 545 }
      );
      return {
        world: {
          ...preparedWorld,
          lastObservation:
            'As duas xícaras repousam lado a lado no mesmo plano: a primeira devolve seu rosto habitual; a segunda, o traço das mesmas sobrancelhas no escuro.',
          dramaturgia: {
            ...preparedWorld.dramaturgia,
            sceneRuntime: {
              ...preparedWorld.dramaturgia.sceneRuntime,
              scene004SecondCupInspected: true,
              scene004ReflectionPhase: 3,
              scene004CupsCompared: true,
            },
          },
          encounter004: {
            ...preparedBase,
            secondCupPos:
              choiceId === 'comparar_duas_xicaras_004' ? alignedSecondPos : preparedBase.secondCupPos,
            cupsCompared: true,
            stepId: 'm004_comparacao',
            bodePose: 'repouso',
            framing: 'plano_encontro',
          },
        },
        audioCue: needsSurface ? 'pour' : 'ceramic',
        changed: true,
      };
    }

    case 'encerrar_conversa_004':
    case 'falar_fecho_004': {
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '004',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          adultChairPlaced: true,
        },
        encounter004: {
          ...base,
          conversationFinished: true,
          stepId: 'm004_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '004', {
        variation: choiceId === 'falar_fecho_004' ? 'mirror_recognized_spoken' : 'mirror_recognized_quiet',
        customObservation:
          '“Culpa é palavra fácil. Espelho dá mais trabalho.” O gato preto repousa sob a mesa.',
        outcomeMode: 'realized',
        missingObservation:
          'Observe a segunda xícara e compare os dois reflexos lado a lado antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_004_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function advanceEncounter005(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter005Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter005;
  const base: Encounter005State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'tentar_limpar_acucar_005':
    case 'pedir_bode_limpar_005':
      return {
        world: {
          ...world,
          lastObservation:
            'O guardanapo rasga nos dedos e o açúcar úmido apenas se espalha mais pegajoso sobre a madeira.',
          portal1: {
            ...world.portal1,
            // NEVER falsely mark the sticky sugar as cleaned!
            sugarCleaned: false,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene005SugarSpilled: true,
              scene005NapkinTorn: true,
            },
          },
          encounter005: {
            ...base,
            sugarMessState: 'spread_sticky',
            napkinState: 'torn_sticky',
            contextualLeadLine:
              choiceId === 'pedir_bode_limpar_005'
                ? '— O Bode testa o guardanapo de papel só para mostrar: ele cede na mesma hora.'
                : null,
            stepId: 'm005_mancha_guardanapo',
            bodePose: 'manipular_objeto',
          },
        },
        audioCue: 'cloth',
        changed: true,
      };

    case 'olhar_quadro_sim_005':
    case 'comentar_bondade_005':
      return {
        world: {
          ...world,
          lastObservation:
            'No quadro negro brilham as duas linhas em giz: “Sim.” e, abaixo, “mesmo quando queria dizer não.”',
          encounter005: {
            ...base,
            contextualLeadLine:
              choiceId === 'comentar_bondade_005'
                ? '— Quase toda máscara educada começa exatamente com essa frase.'
                : null,
            stepId: 'm005_quadro_sim',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'apagar_linha_menor_005':
    case 'pedir_bode_apagar_menor_005':
      return {
        world: {
          ...world,
          lastObservation:
            'A linha menor desfaz-se sob o feltro. No quadro resta apenas o “Sim.” solitário.',
          encounter005: {
            ...base,
            chalkStage: 'minor_erased',
            stepId: 'm005_apagar_quadro',
            bodePose: 'escuta',
          },
        },
        audioCue: 'chalk',
        changed: true,
      };

    case 'apagar_sim_005':
    case 'pedir_bode_apagar_sim_005':
      return {
        world: {
          ...world,
          lastObservation:
            'O quadro negro fica limpo; o Bode devolve o açucareiro à mesa. Numa mesa baixa ao fundo repousa um pequeno guardanapo dobrado.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'guardanapo_pequeno', {
            present: true,
            status: 'Dobrado discretamente numa mesa baixa afastada, sem explicação',
            event: {
              episodeId: '005',
              text: 'Pequeno guardanapo dobrado repousa discretamente na mesa baixa distante.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene005ChalkSimsErased: true,
            },
          },
          encounter005: {
            ...base,
            chalkStage: 'erased',
            sugarBowlPosition: 'returned',
            stepId: 'm005_acucareiro_volta',
            bodePose: 'sorriso_discreto',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'chalk',
        changed: true,
      };

    case 'escolher_puro_005':
    case 'escolher_adocado_005': {
      const choice: 'pure' | 'sweetened' =
        choiceId === 'escolher_adocado_005' ? 'sweetened' : 'pure';
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '005',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        portal1: {
          ...world.portal1,
          sugarCleaned: false,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sugarSweetenedAfter: choice === 'sweetened',
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene005SweetenerChoice: choice,
          },
        },
        encounter005: {
          ...base,
          sweetenerChoice: choice,
          conversationFinished: true,
          stepId: 'm005_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '005', {
        variation: choice === 'sweetened' ? 'sweetened_after_truth' : 'pure_after_truth',
        customObservation:
          choice === 'sweetened'
            ? '“Açúcar depois da verdade é tempero. Antes dela, é esconderijo.” Você adoça o café sem pressa.'
            : '“Açúcar depois da verdade é tempero. Antes dela, é esconderijo.” Você escolhe o café puro.',
        outcomeMode: 'realized',
        missingObservation:
          'O guardanapo com o açúcar e as linhas da lousa ainda precisam completar seu curso antes da despedida.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_005_material_events',
        };
      }
      return { world: committed.world, audioCue: 'sip', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function advanceEncounter006(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter006Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter006;
  const base: Encounter006State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'observar_xicara_espelho_006':
    case 'comentar_disco_006': {
      return {
        world: {
          ...world,
          lastObservation:
            choiceId === 'observar_xicara_espelho_006'
              ? 'Você aproxima o olhar da xícara branca por fora e do espelho de latão manchado; gire a porcelana e incline o vidro para ver o que escondem.'
              : 'A agulha continua riscando o último sulco ao fundo. A xícara bicolor e o espelho manchado ainda aguardam seu olhar de perto.',
          encounter006: {
            ...base,
            contextualLeadLine:
              choiceId === 'comentar_disco_006'
                ? '— Repete, porque ninguém ainda soltou a mão para deixá-la terminar.'
                : null,
            stepId: 'm006_porcelana_espelho',
            bodePose: 'olhar_xicara',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'acompanhar_giro_porcelana_006': {
      const insp = isCup006FullInspectionReady(base);
      const targetAngle = !insp.interiorSeen ? 180 : 16;
      const delta = ((targetAngle - base.cupAngle) % 360 + 360) % 360 || 160;
      return rotateContrastCupIn006(world, delta);
    }

    case 'acompanhar_espelho_006': {
      const delta = getNextUnobservedMirrorAngleDelta006(base);
      return orientMirrorIn006(world, delta);
    }

    case 'notar_mandibula_006':
    case 'aproximar_maos_006': {
      const insp = isCup006FullInspectionReady(base);
      if (choiceId === 'notar_mandibula_006' && !insp.mirrorSeen) {
        return {
          world: {
            ...world,
            lastObservation:
              'Incline primeiro o espelho manchado para enxergar a tensão sob a calma aparente.',
          },
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_006_mirror_jaw',
        };
      }
      if (!insp.allComplementarySurfacesSeen) {
        return {
          world: {
            ...world,
            lastObservation: !insp.exteriorAndInteriorSeen
              ? 'Gire a xícara bicolor até observar tanto o esmalte branco quanto o interior escuro antes de prosseguir.'
              : 'Incline o espelho manchado para notar a linha tensa da mandíbula antes de aproximar as mãos.',
          },
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_006_surface_inspection',
        };
      }
      return {
        world: {
          ...world,
          lastObservation:
            'Suas mãos se aproximam da porcelana branca e escura enquanto o disco segue riscando ao fundo.',
          encounter006: {
            ...base,
            contextualLeadLine:
              choiceId === 'notar_mandibula_006'
                ? '— O corpo sempre conta antes da teoria quando a calma é esforço.'
                : null,
            stepId: 'm006_rosto_mandibula',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'segurar_duas_maos_006':
    case 'pedir_bode_tocar_006':
      return {
        world: {
          ...world,
          lastObservation:
            'Um estalo fino percorre a porcelana sem quebrá-la. O vinil cessa no mesmo instante e a sala entra em silêncio.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
            present: true,
            status: 'Branca por fora, escura por dentro, marcada por uma trinca fina sem partir',
            addProperties: ['trinca_fina_006'],
            event: {
              episodeId: '006',
              text: 'Emitiu um estalo fino entre as duas mãos sem quebrar enquanto o disco riscado silenciava.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene006CupHeldBothHands: true,
              scene006HairlineCrackHeard: true,
              scene006VinylScratchStopped: true,
            },
          },
          encounter006: {
            ...base,
            cupHeldBothHands: true,
            hairlineCrackHeard: true,
            vinylScratchActive: false,
            mirrorExpression: 'softened_honest',
            contextualLeadLine:
              choiceId === 'pedir_bode_tocar_006'
                ? '— O Bode pousa as mãos por cima das suas até você sustentar a porcelana inteira.'
                : null,
            stepId: 'm006_estalo_silencio',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'crack',
        changed: true,
      };

    case 'servir_calor_fresco_006': {
      // Real coffee temperature rule: if the cup cooled, Bode refills fresh warm coffee first
      let objects = world.tableObjects;
      if (objects.bule.fill <= 0.08) {
        objects = replenishKettleFreshBrew(objects);
      }
      const transfer = transferCoffeeFromKettleToCup(objects, 0.72);
      const nextObjects =
        transfer.transferred > 0
          ? transfer.objects
          : {
              ...objects,
              xicara: {
                ...objects.xicara,
                heat: Math.max(0.84, objects.xicara.heat),
                fill: Math.max(0.65, objects.xicara.fill),
              },
            };
      return {
        world: {
          ...world,
          tableObjects: nextObjects,
          lastObservation:
            'O Bode renova o café quente na xícara trincada. Agora o calor real atravessa a porcelana até as suas palmas.',
          encounter006: {
            ...base,
            warmthPerceived: true,
            stepId: 'm006_calor_lareira',
            bodePose: 'servir_cafe',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'pour',
        changed: true,
      };
    }

    case 'sentir_calor_real_006':
    case 'falar_silencio_006':
    case 'reconhecer_frio_006': {
      const actuallyWarm = world.tableObjects.xicara.heat > 0.25 && world.tableObjects.xicara.fill > 0.05;
      return {
        world: {
          ...world,
          lastObservation: actuallyWarm
            ? 'No silêncio sem o vinil, o calor real da xícara atravessa as duas mãos.'
            : 'No silêncio sem o vinil, a porcelana já fria repousa honesta nas suas mãos, sem fingir calor.',
          encounter006: {
            ...base,
            warmthPerceived: actuallyWarm,
            stepId: 'm006_calor_lareira',
            bodePose: 'sorriso_discreto',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'encerrar_conversa_006':
    case 'falar_fecho_006': {
      const rt = world.dramaturgia.sceneRuntime;
      const insp006 = isCup006FullInspectionReady(base);
      if (
        !insp006.allComplementarySurfacesSeen ||
        !rt.scene006ContrastCupRotated ||
        !rt.scene006MirrorSmudgeAligned ||
        !rt.scene006CupHeldBothHands ||
        !rt.scene006HairlineCrackHeard ||
        !rt.scene006VinylScratchStopped
      ) {
        const observation = !insp006.exteriorAndInteriorSeen || !rt.scene006ContrastCupRotated
          ? 'A xícara bicolor ainda aguarda ser girada até mostrar tanto o exterior branco quanto o interior escuro.'
          : !insp006.mirrorSeen || !rt.scene006MirrorSmudgeAligned
            ? 'O espelho manchado ainda aguarda ser inclinado para revelar a tensão guardada na mandíbula.'
            : 'Sustente a porcelana com as duas mãos antes de encerrar a manhã.';
        return {
          world: {
            ...world,
            lastObservation: observation,
          },
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_006_material_events',
        };
      }
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '006',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        encounter006: {
          ...base,
          conversationFinished: true,
          stepId: 'm006_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '006', {
        variation: base.warmthPerceived ? 'fireplace_warmth' : 'fireplace_cooled_honest',
        customObservation:
          '“Disciplina não é mutilar o fogo. É construir uma lareira.” O disco riscado silenciou.',
        outcomeMode: 'realized',
        missingObservation:
          'Observe a porcelana por dentro e por fora, o espelho e o estalo com as duas mãos antes de encerrar.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_006_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function advanceEncounter007(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter007Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter007;
  const base: Encounter007State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'destampar_xicara_007':
    case 'perguntar_tampa_007':
      return {
        world: {
          ...world,
          lastObservation:
            'A tampa preta de porcelana é erguida. Um vapor escuro desprende-se da xícara e inclina-se na direção dos fundos.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'tampa_preta', {
            present: true,
            status: 'Retirada da xícara, deixando o vapor escuro seguir para os fundos',
            event: {
              episodeId: '007',
              text: 'Tampa preta erguida da xícara, revelando o vapor escuro em direção à porta do porão.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene007BlackLidRemoved: true,
              scene007DarkSteamObserved: true,
            },
          },
          encounter007: {
            ...base,
            knifeSharpeningActive: false,
            blackLidOnCup: false,
            blackLidPos: base.blackLidPos ?? computeDetachedLidPosition007(world.tableObjects.xicara),
            darkSteamObserved: true,
            contextualLeadLine:
              choiceId === 'perguntar_tampa_007'
                ? '— O Bode pousa a faca no balcão, vem até a mesa e retira a tampa preta por você.'
                : null,
            stepId: 'm007_tampa_preta',
            bodePose: 'olhar_xicara',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'steam_presence',
        changed: true,
      };

    case 'receber_chave_007':
    case 'perguntar_porao_007':
      return {
        world: {
          ...world,
          lastObservation:
            'A chave enferrujada pousa sobre o carvalho. Nos fundos da sala, a madeira range e a maçaneta da porta do porão se move um milímetro.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'chave_enferrujada', {
            present: true,
            status: 'Apresentada pelo Bode sobre a mesa, fria de ferrugem antiga',
            event: {
              episodeId: '007',
              text: 'Chave enferrujada pousada sobre a mesa diante do vapor escuro.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              cellarDoorDiscovered: true,
              scene007RustyKeyTaken: true,
            },
          },
          encounter007: {
            ...base,
            keyPresented: true,
            doorRecognized: true,
            handleMoved: true,
            contextualLeadLine:
              choiceId === 'perguntar_porao_007'
                ? '— Dela mesma. A que você viu pela primeira vez quando o vapor desenhou escadas.'
                : null,
            stepId: 'm007_chave_enferrujada',
            bodePose: 'direcionar_porta',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };

    case 'caminhar_limiar_007':
    case 'tocar_chave_e_ir_007': {
      const touched = choiceId === 'tocar_chave_e_ir_007' || base.keyTouched;
      return {
        world: {
          ...world,
          lastObservation:
            'Você se levanta da mesa e atravessa o salão silencioso rumo à porta do porão nos fundos.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene007DoorApproached: true,
            },
          },
          encounter007: {
            ...base,
            spatialZone: 'table',
            spatialStage: 'hall_mid',
            spatialWalkTarget: 'cellar_threshold',
            keyTouched: touched,
            doorRecognized: true,
            stepId: 'm007_limiar_porta',
            bodePose: 'escuta',
            framing: 'plano_amplo',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }

    case 'reconhecer_limiar_007':
    case 'perguntar_atras_porta_007':
      return {
        world: {
          ...world,
          lastObservation:
            'Diante do limiar do porão, cabe a você testar o trinco ou recuar com calma.',
          encounter007: {
            ...base,
            spatialZone: 'cellar_threshold',
            spatialStage: 'cellar_threshold',
            spatialWalkTarget: null,
            contextualLeadLine:
              choiceId === 'perguntar_atras_porta_007'
                ? '— Escadas que ainda não são para hoje. Por enquanto existe apenas a porta.'
                : null,
            stepId: 'm007_decisao_limiar',
            bodePose: 'escuta',
            framing: 'plano_amplo',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'testar_trinco_007':
    case 'recuar_limiar_007': {
      const testedLatch = choiceId === 'testar_trinco_007';
      const actuallyInvestigated = Boolean(
        base.lockInstrumentUsed ||
          base.lockInteriorObserved ||
          base.lockStopObserved ||
          base.keyUsed ||
          base.latchTested
      );
      const nextObjects = updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
        present: true,
        status: base.lockStopObserved
          ? 'Fechadura investigada no limiar: a cobertura deslizante revelou a articulação rígida e o batente fixo impedindo a abertura'
          : testedLatch || actuallyInvestigated
            ? 'Instrumento da porta experimentado no limiar; a contenção permaneceu fechada sem descida'
            : 'Reconhecida no limiar e deixada fechada sem girar a chave',
        addProperties:
          base.lockStopObserved
            ? ['trinco_testado', 'contencao_revelada']
            : testedLatch || actuallyInvestigated
              ? ['trinco_testado']
              : ['limiar_reconhecido_sem_chave'],
        event: {
          episodeId: '007',
          text: base.lockStopObserved
            ? 'O protagonista observou o interior da fechadura e reconheceu o batente fixo antes de retornar à mesa.'
            : testedLatch
              ? 'Trinco testado com a chave enferrujada; a porta permaneceu sem descida.'
              : 'O protagonista reconheceu o limiar da porta do porão e recuou para a mesa.',
        },
      });
      const staged: WorldState = {
        ...world,
        narrativeObjects: nextObjects,
        visit: {
          ...world.visit,
          episodeId: '007',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        portal1: {
          ...world.portal1,
          // Preserve genuine lived key-turn history; stepping back without turning the key keeps cellarKeyTurned = false
          cellarKeyTurned: Boolean(testedLatch || world.portal1.cellarKeyTurned),
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            cellarDoorDiscovered: true,
            scene007DoorOutcome: testedLatch ? 'turned_latch' : 'stepped_back',
          },
        },
        encounter007: {
          ...base,
          spatialZone: 'table',
          spatialStage: 'table',
          doorRecognized: true,
          // Lived experience records remain strictly monotonic — never erased by stepping back!
          keyTouched: Boolean(base.keyTouched || testedLatch),
          latchTested: Boolean(base.latchTested || testedLatch),
          keyUsed: Boolean(base.keyUsed || testedLatch),
          lockInstrumentUsed: Boolean(base.lockInstrumentUsed || testedLatch),
          lockResistanceFelt: Boolean(base.lockResistanceFelt),
          lockInteriorObserved: Boolean(base.lockInteriorObserved),
          lockStopObserved: Boolean(base.lockStopObserved),
          // Current physical state returns cleanly to rest when leaving the door
          lockKeyEngaged: false,
          lockKeyAngleDeg: 0,
          lockCoverSlidePx: 0,
          lockLeverIntent: 0,
          outcome: testedLatch ? 'approached_latch' : 'stepped_back',
          conversationFinished: true,
          stepId: 'm007_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '007', {
        variation: testedLatch ? 'turned_latch' : 'stepped_back',
        customObservation: testedLatch
          ? '“A sombra não arromba a casa quando encontra uma porta.” O trinco respondeu firme sob a chave sem abrir passagem.'
          : '“A sombra não arromba a casa quando encontra uma porta.” Você reconheceu o limiar e recuou sem girar a chave.',
        outcomeMode: 'realized',
        missingObservation:
          'Destampe a xícara, acompanhe o vapor escuro e aproxime-se da porta do porão antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_007_material_events',
        };
      }
      return {
        world: committed.world,
        audioCue: testedLatch ? 'door_latch' : 'wood_creak',
        changed: true,
      };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function advanceEncounter008(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter008Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter008;
  const base: Encounter008State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'primeiro_gole_008': {
      const consumption = consumeCupLiquidWithReport(world.tableObjects.xicara, 0.18);
      if (!consumption.hadLiquid) {
        return {
          world: {
            ...world,
            lastObservation:
              'A xícara está vazia — não há café suficiente para o primeiro gole agora. Peça ao Bode para servir mais café ou acompanhe pelo aroma.',
          },
          audioCue: 'none',
          changed: false,
        };
      }
      return {
        world: normalizeEmptiedCupState({
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: consumption.cup,
          },
          lastObservation:
            'O primeiro gole chega seco e agudo — o amargor inteiro da torra sem qualquer adorno.',
          portal1: {
            ...world.portal1,
            tastedBitterCoffee: true,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene008FirstSipOccurred: true,
            },
          },
          encounter008: {
            ...base,
            protagonistSipStage: 'first_sip',
            observedWithoutDrinking: false,
            sipsTaken: base.sipsTaken + 1,
            sipAnimationNonce: base.sipAnimationNonce + 1,
            stepId: 'm008_primeiro_gole',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        }),
        audioCue: 'sip',
        changed: true,
      };
    }

    case 'observar_sem_beber_1_008':
      return {
        world: {
          ...world,
          lastObservation:
            'Você permanece apenas com o aroma amargo do café, sem obrigar-se a beber.',
          encounter008: {
            ...base,
            protagonistSipStage: 'none',
            observedWithoutDrinking: true,
            contextualLeadLine:
              '— O cheiro já conta metade do gosto. Ninguém aqui obriga ninguém a engolir.',
            stepId: 'm008_primeiro_gole',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'responder_entender_008':
    case 'responder_calar_008':
      return {
        world: {
          ...world,
          lastObservation: 'O Bode inclina a cabeça diante da sua resposta sem apressar o café.',
          encounter008: {
            ...base,
            contextualLeadLine:
              choiceId === 'responder_calar_008'
                ? '— Às vezes esperar já é mais honesto do que explicar.'
                : null,
            stepId: 'm008_conversa_amargo',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'segundo_gole_008': {
      const consumption = consumeCupLiquidWithReport(world.tableObjects.xicara, 0.18);
      if (!consumption.hadLiquid) {
        return {
          world: {
            ...world,
            lastObservation:
              'A xícara está vazia — não há café suficiente para o segundo gole. Peça mais café ao Bode ou permaneça sem beber.',
          },
          audioCue: 'none',
          changed: false,
        };
      }
      return {
        world: normalizeEmptiedCupState({
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: consumption.cup,
          },
          lastObservation:
            'O segundo gole foi pior. Não porque estivesse mais amargo. Mas porque eu já não podia fingir surpresa.',
          portal1: {
            ...world.portal1,
            tastedBitterCoffee: true,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene008SecondSipOccurred: true,
              scene008SugarArrived: true,
            },
          },
          encounter008: {
            ...base,
            protagonistSipStage: 'second_sip',
            sugarBowlArrived: true,
            sipsTaken: base.sipsTaken + 1,
            sipAnimationNonce: base.sipAnimationNonce + 1,
            stepId: 'm008_segundo_gole',
            bodePose: 'olhar_xicara',
            framing: 'plano_encontro',
          },
        }),
        audioCue: 'sip',
        changed: true,
      };
    }

    case 'permanecer_sem_beber_2_008':
      return {
        world: {
          ...world,
          lastObservation:
            'Você sustenta a conversa sem precisar beber. Só então o Bode traz o açucareiro simples para a mesa.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene008SugarArrived: true,
            },
          },
          encounter008: {
            ...base,
            observedWithoutDrinking: true,
            sugarBowlArrived: true,
            stepId: 'm008_segundo_gole',
            bodePose: 'olhar_xicara',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'ceramic',
        changed: true,
      };

    case 'olhar_acucareiro_008':
    case 'comentar_segundo_gole_008':
      return {
        world: {
          ...world,
          lastObservation: 'O açucareiro aguarda ao lado da xícara — escolha livre, sem prêmio nem juízo.',
          encounter008: {
            ...base,
            sugarBowlArrived: true,
            contextualLeadLine:
              choiceId === 'comentar_segundo_gole_008'
                ? '— Quando a língua para de brigar, o gosto finalmente mostra o tamanho que tem.'
                : null,
            stepId: 'm008_acucareiro_chega',
            bodePose: 'repouso',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'manter_puro_008':
    case 'adocar_agora_008':
    case 'deixar_como_esta_008': {
      const choice: 'pure' | 'sweetened' | 'declined' =
        choiceId === 'adocar_agora_008'
          ? 'sweetened'
          : choiceId === 'manter_puro_008'
            ? 'pure'
            : 'declined';
      const firstSipReallyHappened =
        world.dramaturgia.sceneRuntime.scene008FirstSipOccurred ||
        enc.protagonistSipStage === 'first_sip' ||
        enc.protagonistSipStage === 'second_sip';
      const secondSipReallyHappened =
        world.dramaturgia.sceneRuntime.scene008SecondSipOccurred ||
        enc.protagonistSipStage === 'second_sip';
      const cupHasCoffee = world.tableObjects.xicara.fill >= MIN_DRINKABLE_VOLUME;
      if (choice === 'sweetened' && !cupHasCoffee) {
        // Never conflate wanting to sweeten with dissolving sugar in an empty cup (§6)!
        return {
          world: {
            ...world,
            lastObservation:
              'A xícara está vazia — não há café para dissolver o açúcar agora. Peça mais café ao Bode ou escolha manter ou deixar como está.',
          },
          audioCue: 'none',
          changed: false,
        };
      }
      const baseDrink =
        world.currentDrink ??
        createCoffeeDrink({
          grain: 'meia_noite',
          aroma: 'cedro_fumaca',
          method: 'bule_cobre',
          customName: 'Café Amargo da Oitava Manhã',
          prepMode: 'artesanal',
          origin: 'narrative_bode',
        });
      const nextDrink =
        choice === 'sweetened'
          ? {
              ...baseDrink,
              name: 'Café da Oitava Manhã (adoçado com calma)',
              bodyNote: 'Amargo provado primeiro; adoçado depois, sabendo o que se adoça.',
            }
          : world.currentDrink;
      const nextCupScoops =
        choice === 'sweetened'
          ? (world.tableObjects.xicara.sugarScoops ?? 0) + 1
          : world.tableObjects.xicara.sugarScoops ?? 0;
      const nextEncScoops =
        choice === 'sweetened'
          ? Math.max((base.sugarScoopsAdded ?? 0) + 1, nextCupScoops)
          : base.sugarScoopsAdded ?? 0;
      const nextTableObjects =
        choice === 'sweetened'
          ? {
              ...world.tableObjects,
              xicara: {
                ...world.tableObjects.xicara,
                active: true,
                sugarScoops: nextCupScoops,
                stirred: false,
              },
            }
          : world.tableObjects;
      const staged: WorldState = {
        ...world,
        currentDrink: nextDrink,
        tableObjects: nextTableObjects,
        visit: {
          ...world.visit,
          episodeId: '008',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sugarSweetenedAfter:
            choice === 'sweetened' ? true : world.dramaturgia.sugarSweetenedAfter,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene008FirstSipOccurred: firstSipReallyHappened,
            scene008SecondSipOccurred: secondSipReallyHappened,
            scene008SugarArrived: true,
            scene008SweetenerChoice: choice,
          },
        },
        encounter008: {
          ...base,
          sugarBowlArrived: true,
          sweetenerChoice: choice,
          sugarScoopsAdded: nextEncScoops,
          conversationFinished: true,
          stepId: 'm008_silencio_livre',
          bodePose: 'beber',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '008', {
        variation:
          choice === 'sweetened'
            ? 'sweetened_after_bitter'
            : choice === 'pure'
              ? 'kept_pure_bitter'
              : 'left_untouched_008',
        customObservation:
          choice === 'sweetened'
            ? 'Uma colher de açúcar dissolve-se devagar na xícara escura. “Agora você sabe o que está adoçando.”'
            : '“Não faça do amargo uma casa.” A oitava manhã assenta-se sem sobressaltos.',
        outcomeMode: 'realized',
        missingObservation:
          'Acompanhe o café amargo e a chegada do açucareiro antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_008_material_events',
        };
      }
      return {
        world: committed.world,
        audioCue: choice === 'sweetened' ? 'silver' : 'none',
        changed: true,
      };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function advanceEncounter009(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter009Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter009;
  const base: Encounter009State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'perguntar_cadeira_009': {
      // Item 18: Asking why another cup is set MUST NOT artificially record the silent service
      // before O Bode physically performs the iron-kettle pour! Conversation stays alive alongside the action.
      if (!base.secondCupServed) {
        return {
          world: {
            ...world,
            lastObservation:
              'O Bode olha com serenidade para o lugar vazio ao seu lado enquanto conduz o gesto em silêncio.',
            encounter009: {
              ...base,
              contextualLeadLine: '— Porque ausência também ocupa mesa quando é reconhecida.',
              activeEverydayReply: '— Porque ausência também ocupa mesa quando é reconhecida.',
              stepId: 'm009_chegada_cadeira_lado',
              bodePose: 'escuta',
              framing: 'plano_encontro',
            },
          },
          audioCue: 'none',
          changed: true,
        };
      }
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode responde com calma enquanto o vapor silencioso sobe da segunda xícara já servida.',
          encounter009: {
            ...base,
            contextualLeadLine: '— Porque ausência também ocupa mesa quando é reconhecida.',
            stepId: 'm009_bule_ferro_silencioso',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }

    case 'acompanhar_bule_ferro_009':
      return {
        world: {
          ...world,
          lastObservation:
            'O Bode despeja café do bule de ferro na segunda xícara — completamente sem ruído de líquido.',
          narrativeObjects: updateNarrativeObject(
            updateNarrativeObject(world.narrativeObjects, 'cadeira_vazia', {
              present: true,
              status: 'Cadeira adulta vazia puxada diretamente ao lado do protagonista',
              addProperties: ['ao_lado_protagonista_009'],
              event: {
                episodeId: '009',
                text: 'A cadeira adulta vazia foi posta ao lado do protagonista enquanto o bule de ferro servia em silêncio absoluto.',
              },
            }),
            'xicara_segunda',
            {
              present: true,
              status: 'Servida em silêncio absoluto diante da cadeira vazia, permanecendo intocada',
              addProperties: ['servida_sem_som_009'],
              event: {
                episodeId: '009',
                text: 'Recebeu café do bule de ferro sem som algum de líquido e permaneceu intocada.',
              },
            }
          ),
          dramaturgia: {
            ...world.dramaturgia,
            adultChairPlaced: true,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene009SilentPourDone: true,
            },
          },
          encounter009: {
            ...base,
            ironKettleUsed: true,
            secondCupServed: true,
            silentPourOccurred: true,
            secondCupUntouched: true,
            contextualLeadLine: null,
            stepId: 'm009_bule_ferro_silencioso',
            // §7: Steady-state pose after the finite ~2.4s visual pour gesture settles cleanly into calm listening
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        // CRITICAL §12: Iron kettle pours with NO liquid sound!
        audioCue: 'none',
        changed: true,
      };

    case 'escutar_silencio_009':
    case 'comentar_sem_som_009': {
      const alreadyCreaked = base.chairCreaked;
      return {
        world: {
          ...world,
          lastObservation:
            'A cadeira adulta ao seu lado dá um rangido baixo. Nenhuma figura surge; a segunda xícara segue intocada.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene009ChairCreaked: true,
            },
          },
          encounter009: {
            ...base,
            chairCreaked: true,
            secondCupUntouched: true,
            contextualLeadLine:
              choiceId === 'comentar_sem_som_009'
                ? '— Algumas presenças não precisam anunciar que chegaram.'
                : null,
            stepId: 'm009_silencio_rangido',
            bodePose: 'escuta',
            framing: 'plano_encontro',
          },
        },
        // Never duplicate wood_creak if the chair already creaked autonomously during stillness/silence (§11)
        audioCue: alreadyCreaked ? 'none' : 'wood_creak',
        changed: true,
      };
    }

    case 'perguntar_controle_009':
    case 'respeitar_vazio_009':
      return {
        world: {
          ...world,
          lastObservation: '“Dar cadeira não é entregar o trono.”',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene009ThroneDistinguished: true,
            },
          },
          encounter009: {
            ...base,
            throneDistinguished: true,
            contextualLeadLine:
              choiceId === 'perguntar_controle_009'
                ? '— Reconhecer um lugar não é passar a chave da casa.'
                : null,
            stepId: 'm009_trono_cadeira',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'encerrar_conversa_009':
    case 'falar_fecho_009': {
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '009',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          adultChairPlaced: true,
        },
        encounter009: {
          ...base,
          secondCupUntouched: true,
          conversationFinished: true,
          stepId: 'm009_silencio_livre',
          bodePose: 'repouso',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '009', {
        variation: choiceId === 'falar_fecho_009' ? 'chair_accepted_spoken' : 'chair_accepted_silent',
        customObservation:
          '“Dar cadeira não é entregar o trono.” A cadeira adulta vazia e a segunda xícara permanecem em silêncio ao seu lado.',
        outcomeMode: 'realized',
        missingObservation:
          'Acompanhe o serviço silencioso do bule de ferro e o rangido da cadeira vazia antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_009_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

function appendUniqueVoiceEvent(
  list: Encounter010VoiceEventId[],
  ev: Encounter010VoiceEventId
): Encounter010VoiceEventId[] {
  return list.includes(ev) ? list : [...list, ev];
}

/**
 * Idempotent authorial reduction for the cup placed before the low door in 010 (§13):
 * Stage 0 -> 0.86, Stage 1 -> 0.52, Stage 2 -> 0.22.
 * Re-entering or reloading at the same stage NEVER subtracts again.
 */
function applyIdempotentDoorCupReduction(
  enc: Encounter010State,
  targetStage: 1 | 2
): { doorCupFill: number; doorCupReductionStage: number } {
  if (enc.doorCupReductionStage >= targetStage) {
    return {
      doorCupFill: enc.doorCupFill,
      doorCupReductionStage: enc.doorCupReductionStage,
    };
  }
  const fillByStage: Record<1 | 2, number> = {
    1: 0.52,
    2: 0.22,
  };
  return {
    doorCupFill: fillByStage[targetStage],
    doorCupReductionStage: targetStage,
  };
}

function advanceEncounter010(world: WorldState, choiceId: string): EncounterTransitionResult {
  const beat = getEncounter010Step(world);
  const validation = validateEncounterChoice(beat, choiceId);
  if (!validation.valid) {
    return { world, audioCue: 'none', changed: false, rejected: true, reason: validation.reason };
  }
  const enc = world.encounter010;
  const base: Encounter010State = {
    ...enc,
    bodeIdleBehavior: null,
    activeEverydayReply: null,
    contextualLeadLine: null,
  };

  switch (choiceId) {
    case 'escutar_arranhao_010':
    case 'perguntar_porta_baixa_010': {
      const heard = appendUniqueVoiceEvent(base.heardEvents, 'scratch');
      return {
        world: {
          ...world,
          lastObservation:
            '[Atrás da porta baixa: um arranhão lento e cansado percorre a madeira.]',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_atras_cadeira', {
            present: true,
            status: 'Porta baixa atrás da cadeira adulta; um arranhão lento soou por dentro',
            addProperties: ['arranhao_ouvido'],
            event: {
              episodeId: '010',
              text: 'Um arranhão lento foi ouvido atrás da porta baixa por detrás da cadeira adulta.',
            },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene010DoorBehindChairNoticed: true,
              scene010VoiceEventsHeard: heard,
            },
          },
          encounter010: {
            ...base,
            spatialZone: 'behind_chair_door',
            listeningSessionActive: true,
            heardEvents: heard,
            lastHeardCaption: 'Som atrás da porta baixa: arranhão lento na madeira.',
            contextualLeadLine:
              choiceId === 'perguntar_porta_baixa_010'
                ? '— Não. A do porão continua lá nos fundos; esta fica rente às costas da cadeira.'
                : null,
            stepId: 'm010_arranhao',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'door_scratch',
        changed: true,
      };
    }

    case 'escutar_nao_010': {
      const heard = appendUniqueVoiceEvent(base.heardEvents, 'nao');
      // Restored literary order (§12): after "Não.", O Bode serves coffee into the empty threshold cup!
      const nextFill = base.doorCupServed ? base.doorCupFill : 0.86;
      return {
        world: {
          ...world,
          lastObservation:
            '[Voz cansada atrás da porta baixa: “Não.”] O Bode aproxima-se em silêncio e serve café quente na xícara vazia da soleira.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene010VoiceEventsHeard: heard,
            },
          },
          encounter010: {
            ...base,
            listeningSessionActive: true,
            heardEvents: heard,
            doorCupServed: true,
            doorCupFill: nextFill,
            lastHeardCaption: 'Voz cansada atrás da porta baixa: “Não.”',
            stepId: 'm010_nao',
            bodePose: 'servir_cafe',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'voice_nao',
        changed: true,
      };
    }

    case 'escutar_chega_010':
    case 'reagir_nao_010': {
      const heard = appendUniqueVoiceEvent(base.heardEvents, 'chega');
      const reduction = applyIdempotentDoorCupReduction(base, 1);
      return {
        world: {
          ...world,
          lastObservation:
            '[Voz cansada atrás da porta baixa: “Chega.”] O café na soleira baixou sem contato visível.',
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene010VoiceEventsHeard: heard,
              scene010DoorCupReductionStage: reduction.doorCupReductionStage,
            },
          },
          encounter010: {
            ...base,
            listeningSessionActive: true,
            heardEvents: heard,
            doorCupServed: true,
            doorCupFill: reduction.doorCupFill,
            doorCupReductionStage: reduction.doorCupReductionStage,
            lastHeardCaption: 'Voz cansada atrás da porta baixa: “Chega.”',
            contextualLeadLine:
              choiceId === 'reagir_nao_010'
                ? '— Exausta é a palavra certa. Não há teatro nenhum nesse cansaço.'
                : null,
            stepId: 'm010_chega',
            bodePose: 'inclinacao_cabeca',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'voice_chega',
        changed: true,
      };
    }

    case 'escutar_eu_avisei_010': {
      const heard = appendUniqueVoiceEvent(base.heardEvents, 'eu_avisei');
      const reduction = applyIdempotentDoorCupReduction(base, 2);
      return {
        world: {
          ...world,
          lastObservation:
            '[Voz cansada atrás da porta baixa: “Eu avisei.”] “Está dizendo onde dói.” O café na soleira reduziu outra vez sem contato.',
          portal1: {
            ...world.portal1,
            heardDoorVoice: true,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene010VoiceEventsHeard: heard,
              scene010DoorCupReductionStage: reduction.doorCupReductionStage,
            },
          },
          encounter010: {
            ...base,
            listeningSessionActive: true,
            heardEvents: heard,
            doorCupServed: true,
            doorCupFill: reduction.doorCupFill,
            doorCupReductionStage: reduction.doorCupReductionStage,
            painDistinguishedFromObedience: true,
            lastHeardCaption: 'Voz antiga atrás da porta baixa: “Eu avisei.”',
            stepId: 'm010_eu_avisei',
            bodePose: 'escuta',
            framing: 'plano_aproximado',
          },
        },
        audioCue: 'voice_eu_avisei',
        changed: true,
      };
    }

    case 'escutar_ultima_batida_010':
    case 'perguntar_obedecer_010': {
      const heard = appendUniqueVoiceEvent(base.heardEvents, 'final_knock');
      return {
        world: {
          ...world,
          lastObservation:
            '[Som atrás da porta baixa: uma batida única e cansada na madeira.] Depois dela, silêncio.',
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_atras_cadeira', {
            present: true,
            status: 'Fechada e silenciosa após cinco sinais atrás da madeira; a xícara diante dela reduziu sem contato',
            addProperties: ['voz_escutada_010'],
            event: {
              episodeId: '010',
              text: 'Cinco sinais foram ouvidos atrás da porta baixa; ela permaneceu fechada em seu mistério.',
            },
          }),
          portal1: {
            ...world.portal1,
            heardDoorVoice: true,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene010VoiceEventsHeard: heard,
            },
          },
          encounter010: {
            ...base,
            spatialZone: 'table',
            listeningSessionActive: false,
            heardEvents: heard,
            painDistinguishedFromObedience: true,
            lastHeardCaption: 'Som atrás da porta baixa: uma única batida cansada na madeira.',
            contextualLeadLine:
              choiceId === 'perguntar_obedecer_010'
                ? '— Nunca significou obedecer. Escutar é distinguir o aviso do comando.'
                : null,
            stepId: 'm010_ultima_batida',
            bodePose: 'repouso',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'door_knock',
        changed: true,
      };
    }

    case 'olhar_guardanapo_010':
      return {
        world: {
          ...world,
          lastObservation:
            'Você observa o guardanapo com a frase começada sobre a mesa — sem qualquer obrigação de escrever.',
          encounter010: {
            ...base,
            napkinOption: 'read_only',
            stepId: 'm010_guardanapo_escuta',
            bodePose: 'repouso',
            framing: 'plano_encontro',
          },
        },
        audioCue: 'none',
        changed: true,
      };

    case 'deixar_guardanapo_intocado_010':
    case 'apenas_ler_guardanapo_010':
    case 'marcar_traco_guardanapo_010':
    case 'deixar_sem_tocar_guardanapo_010': {
      const napkinOption: 'untouched' | 'read_only' | 'noted' =
        choiceId === 'marcar_traco_guardanapo_010'
          ? 'noted'
          : choiceId === 'apenas_ler_guardanapo_010'
            ? 'read_only'
            : 'untouched';
      const staged: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: '010',
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        portal1: {
          ...world.portal1,
          heardDoorVoice: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene010NapkinChoice: napkinOption,
          },
        },
        encounter010: {
          ...base,
          spatialZone: 'table',
          painDistinguishedFromObedience: true,
          napkinOption,
          conversationFinished: true,
          stepId: 'm010_silencio_livre',
          bodePose: 'repouso',
          framing: 'plano_encontro',
        },
      };
      const committed = commitEpisodeConclusion(world, staged, '010', {
        variation:
          napkinOption === 'noted'
            ? 'heard_with_napkin_trace'
            : napkinOption === 'read_only'
              ? 'heard_napkin_read_only'
              : 'heard_napkin_untouched',
        customObservation:
          '“Está dizendo onde dói.” A porta baixa atrás da cadeira permanece fechada e silenciosa.',
        outcomeMode: 'realized',
        missingObservation:
          'Escute os cinco sinais atrás da porta baixa antes de encerrar a manhã.',
      });
      if (!committed.accepted) {
        return {
          world: committed.world,
          audioCue: 'none',
          changed: false,
          rejected: true,
          reason: 'missing_010_material_events',
        };
      }
      return { world: committed.world, audioCue: 'none', changed: true };
    }

    default:
      return { world, audioCue: 'none', changed: false, rejected: true };
  }
}

export function advancePortal1Morning(
  world: WorldState,
  episodeId: Portal1MorningId,
  choiceId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== episodeId) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  const key = `encounter${episodeId}` as
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  if (world[key].isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false, rejected: true };
  }
  switch (episodeId) {
    case '004':
      return advanceEncounter004(world, choiceId);
    case '005':
      return advanceEncounter005(world, choiceId);
    case '006':
      return advanceEncounter006(world, choiceId);
    case '007':
      return advanceEncounter007(world, choiceId);
    case '008':
      return advanceEncounter008(world, choiceId);
    case '009':
      return advanceEncounter009(world, choiceId);
    case '010':
      return advanceEncounter010(world, choiceId);
  }
}

// ============================================================================
// DIRECT IN-STAGE TACTILE INTERACTIONS (NEVER PREMATURELY CONCLUDE EPISODES!)
// ============================================================================

export function inspectSecondCupIn004(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '004' || world.encounter004.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter004;
  // Gate reflection progression by narrative beat so arrival NEVER spoils late phases 2–3 (§13)
  const maxAllowedPhase =
    enc.stepId === 'm004_chegada'
      ? 0
      : enc.stepId === 'm004_pires_gato'
        ? 1
        : enc.stepId === 'm004_reflexo_desprezo'
          ? 2
          : 3;

  if (maxAllowedPhase === 0) {
    return {
      world: {
        ...world,
        lastObservation:
          'A segunda xícara repousa escura diante da cadeira vazia — a superfície ainda não devolve nenhum rosto claro.',
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene004SecondCupInspected: true,
          },
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  const nextPhase = Math.min(maxAllowedPhase, Math.max(1, enc.reflectionPhase + 1));
  const phaseNotes = [
    'A superfície da segunda xícara repousa escura sobre o carvalho.',
    'Na segunda xícara, um contorno alheio desperta desprezo rápido.',
    'O vapor desloca a imagem para um rosto que provoca inveja silenciosa.',
    'O escuro assenta e devolve um traço familiar da sua própria expressão.',
  ];
  return {
    world: {
      ...world,
      lastObservation: phaseNotes[nextPhase] ?? phaseNotes[3],
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene004SecondCupInspected: true,
          scene004ReflectionPhase: Math.max(nextPhase, world.dramaturgia.sceneRuntime.scene004ReflectionPhase),
        },
      },
      encounter004: {
        ...enc,
        reflectionPhase: nextPhase,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

/**
 * Advances Cup 004's autonomous 5-stage feline trajectory (`entering -> approaching_saucer ->
 * sniffing_saucer` and later `leaving_saucer -> curled_under_table`) without per-stage player commands (§6).
 */
export function advanceCatTrajectory004(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '004' || world.encounter004.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter004;
  const current: CatTrajectoryStage004 = enc.catTrajectoryPhase ?? enc.catState;
  const nextMap: Partial<Record<CatTrajectoryStage004, CatTrajectoryStage004>> = {
    entering: 'approaching_saucer',
    approaching_saucer: 'sniffing_saucer',
    leaving_saucer: 'curled_under_table',
  };
  const nextPhase = nextMap[current];
  if (!nextPhase) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      encounter004: {
        ...enc,
        catTrajectoryPhase: nextPhase,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Moves Cup 004's second cup independently on the oak tabletop using stage-space saucer geometry.
 * Never mutates `tableObjects.xicara` and never allows visual saucer overlap even near table borders.
 * Uses the single unified `applyCup004ComparisonRecognition` evaluator (shared identically with
 * `moveTabletopCupFreely`) requiring matching depth (`D <= 18`), elliptical proximity (`[1.0, 1.38]`),
 * liquid availability, and calm surface stillness (`>= 0.75`).
 */
export function moveSecondCupIn004(
  world: WorldState,
  logicalX: number,
  logicalY: number,
  options?: { allowStepAdvance?: boolean; surfaceStillness?: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '004') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter004;
  const playerCup = world.tableObjects.xicara;
  const resolved = resolveNonOverlappingCupPosition004(
    { x: logicalX, y: logicalY },
    playerCup,
    { xMin: 190, xMax: 840, yMin: 250, yMax: 545 }
  );
  const nextX = resolved.x;
  const nextY = resolved.y;
  const prev = enc.secondCupPos ?? CUP004_SECOND_CUP_DEFAULT_POS;
  const candidateWorld: WorldState = {
    ...world,
    encounter004: {
      ...enc,
      secondCupPos: { x: nextX, y: nextY },
    },
  };
  const recognition = applyCup004ComparisonRecognition(candidateWorld, options);
  const { evaluation, confirmedNow } = recognition;
  if (Math.hypot(nextX - prev.x, nextY - prev.y) < 3 && !confirmedNow) {
    return { world, audioCue: 'none', changed: false };
  }

  const isPostDiscoveryMove = (enc.cupsCompared || enc.isDwellingInSilence) && !confirmedNow;
  const obs = confirmedNow
    ? (recognition.observation ??
      'Lado a lado no mesmo plano do carvalho, as duas superfícies escuras devolvem enfim o mesmo traço.')
    : !evaluation.canRevealFamiliarTrace && evaluation.inComparisonRange
      ? 'As duas porcelanas repousam lado a lado sem se tocar, mas o reflexo na segunda ainda sustenta um rosto alheio.'
      : evaluation.canRevealFamiliarTrace && !evaluation.hasObservableLiquid && evaluation.inComparisonRange
        ? 'A segunda xícara guarda o traço no escuro, mas a sua xícara está vazia demais para sustentar o outro reflexo.'
        : evaluation.canRevealFamiliarTrace && !evaluation.inDepthRange && evaluation.stageSeparationRatio <= 1.38
          ? 'As duas xícaras estão próximas, mas em planos diferentes da mesa — o ângulo das superfícies ainda não se encontra.'
          : 'Você desloca a segunda xícara sobre o carvalho, observando o ângulo da luz na superfície escura.';

  return {
    world: {
      ...world,
      lastObservation: isPostDiscoveryMove ? world.lastObservation : obs,
      dramaturgia: recognition.dramaturgia,
      encounter004: recognition.encounter004,
    },
    audioCue: confirmedNow ? 'ceramic' : 'none',
    changed: true,
  };
}

/**
 * Re-evaluates Cup 004 spatial correspondence once coffee surface ripples have settled,
 * confirming comparison cleanly if both cups are already resting side-by-side at matching depth.
 */
export function confirmCup004ComparisonWhenStill(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '004' || world.encounter004.cupsCompared) {
    return { world, audioCue: 'none', changed: false };
  }
  const recognition = applyCup004ComparisonRecognition(world, {
    surfaceStillness: 1,
    allowStepAdvance: options?.allowStepAdvance ?? true,
  });
  if (!recognition.confirmedNow) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation: recognition.observation ?? world.lastObservation,
      dramaturgia: recognition.dramaturgia,
      encounter004: recognition.encounter004,
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

/** Minimum physical displacement (logical units) over the sticky stain to count as real wiping rather than jitter. */
export const CUP005_MIN_WIPE_DISPLACEMENT = 4;

export function wipeStickySugarIn005(
  world: WorldState,
  options?: {
    progress?: number;
    napkinPos?: { x: number; y: number };
    deltaProgress?: number;
    allowStepAdvance?: boolean;
  }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '005' || world.encounter005.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter005;

  // Enforce real 2D contact overlap AND accumulated real displacement when napkinPos is supplied (Part III — Item 9):
  // Slow continuous drags accumulate cleanly from `napkinLastScoredPos`, while dragging outside the stain
  // or oscillating near-stationary jitter around the same spot NEVER tears the napkin!
  if (options?.napkinPos) {
    const clampedPos = {
      x: Math.max(120, Math.min(880, Math.round(options.napkinPos.x))),
      y: Math.max(250, Math.min(590, Math.round(options.napkinPos.y))),
    };
    const napkinRect = rectFromCenter(
      clampedPos.x,
      clampedPos.y,
      CUP005_NAPKIN_SIZE.width,
      CUP005_NAPKIN_SIZE.height
    );
    const overlap = checkAreaOverlap(napkinRect, CUP005_STAIN_RECT);

    if (!overlap.overlapping) {
      return {
        world: {
          ...world,
          encounter005: {
            ...enc,
            napkinPos: clampedPos,
            napkinLastScoredPos: clampedPos,
          },
        },
        audioCue: 'none',
        changed: false,
      };
    }

    const scoredAnchor = enc.napkinLastScoredPos ?? enc.napkinPos ?? { x: 380, y: 580 };
    const displacement = Math.hypot(clampedPos.x - scoredAnchor.x, clampedPos.y - scoredAnchor.y);

    if (options.deltaProgress === undefined && displacement < CUP005_MIN_WIPE_DISPLACEMENT) {
      // Preserve live napkinPos WITHOUT overwriting napkinLastScoredPos so small continuous steps
      // accumulate naturally to >= CUP005_MIN_WIPE_DISPLACEMENT, while stationary jitter never scores!
      return {
        world: {
          ...world,
          encounter005: {
            ...enc,
            napkinPos: clampedPos,
            napkinLastScoredPos: scoredAnchor,
          },
        },
        audioCue: 'none',
        changed: false,
      };
    }

    const effectiveTravel = Math.min(displacement, 48) * Math.max(0.38, overlap.overlapRatio);
    const stepGain = options.deltaProgress ?? Math.min(0.32, effectiveTravel / 66);
    const computedProgress = Math.min(
      1,
      Number(((enc.sugarWipeProgress ?? 0) + stepGain).toFixed(3))
    );
    const tornNow = computedProgress >= 0.88 || enc.napkinState === 'torn_sticky';
    const allowAdvance =
      Boolean(options?.allowStepAdvance) && tornNow && enc.stepId === 'm005_chegada';

    return {
      world: {
        ...world,
        lastObservation: tornNow
          ? 'Ao esfregar o guardanapo sobre o açúcar derramado, a mancha se espalha mais pegajosa e o papel rasga nos dedos.'
          : 'O guardanapo fino apenas espalha o açúcar úmido sobre o carvalho, ficando cada vez mais pesado e grudado.',
        portal1: {
          ...world.portal1,
          sugarCleaned: false,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            scene005SugarSpilled: true,
            scene005NapkinTorn: world.dramaturgia.sceneRuntime.scene005NapkinTorn || tornNow,
          },
        },
        encounter005: {
          ...enc,
          napkinPos: clampedPos,
          napkinLastScoredPos: clampedPos,
          sugarWipeProgress: computedProgress,
          sugarMessState: 'spread_sticky',
          napkinState: tornNow ? 'torn_sticky' : enc.napkinState,
          bodePose: allowAdvance ? 'manipular_objeto' : enc.bodePose,
          stepId: allowAdvance ? 'm005_mancha_guardanapo' : enc.stepId,
        },
      },
      audioCue: tornNow ? 'cloth' : 'none',
      changed: true,
    };
  }

  const rawProgress =
    options?.progress === undefined
      ? 1
      : Math.max(enc.sugarWipeProgress ?? 0, Math.min(1, Number(options.progress.toFixed(3))));
  const tornNow = rawProgress >= 0.88 || enc.napkinState === 'torn_sticky';
  const allowAdvance = Boolean(options?.allowStepAdvance) && tornNow && enc.stepId === 'm005_chegada';

  return {
    world: {
      ...world,
      lastObservation: tornNow
        ? 'Ao esfregar o guardanapo sobre o açúcar derramado, a mancha se espalha mais pegajosa e o papel rasga nos dedos.'
        : 'O guardanapo fino apenas espalha o açúcar úmido sobre o carvalho, ficando cada vez mais pesado e grudado.',
      portal1: {
        ...world.portal1,
        sugarCleaned: false,
      },
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene005SugarSpilled: true,
          scene005NapkinTorn: world.dramaturgia.sceneRuntime.scene005NapkinTorn || tornNow,
        },
      },
      encounter005: {
        ...enc,
        sugarWipeProgress: rawProgress,
        sugarMessState: 'spread_sticky',
        napkinState: tornNow ? 'torn_sticky' : enc.napkinState,
        bodePose: allowAdvance ? 'manipular_objeto' : enc.bodePose,
        stepId: allowAdvance ? 'm005_mancha_guardanapo' : enc.stepId,
      },
    },
    audioCue: tornNow ? 'cloth' : 'none',
    changed: true,
  };
}

function createEmptyChalkMask005(): boolean[] {
  return Array.from({ length: CUP005_CHALK_SEGMENTS_PER_LINE }, () => false);
}

function createFullChalkMask005(): boolean[] {
  return Array.from({ length: CUP005_CHALK_SEGMENTS_PER_LINE }, () => true);
}

function canEraseChalkboardNowIn005(enc: Encounter005State): boolean {
  return enc.stepId !== 'm005_chegada' && enc.stepId !== 'm005_mancha_guardanapo';
}

/**
 * Region-masked chalkboard erasing for Cup 005 (§7):
 * - Blocks premature erasing before the conversation reaches the board.
 * - Preserves strict literary order (minor line must be cleared before main "Sim.").
 * - Only erases the exact segment indices touched by the felt eraser (6 segments per line),
 *   so a single short 34px horizontal swipe never wipes a full line at once.
 */
export function wipeChalkRegionIn005(
  world: WorldState,
  line: 'minor' | 'main',
  segmentIndex: number,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '005' || world.encounter005.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter005;
  if (!canEraseChalkboardNowIn005(enc)) {
    return {
      world: {
        ...world,
        lastObservation:
          'O quadro negro ao fundo ainda traz o giz intacto; primeiro o olhar permanece no açúcar sobre a mesa.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  if (enc.chalkStage === 'erased') {
    return { world, audioCue: 'none', changed: false };
  }
  const idx = Math.max(0, Math.min(CUP005_CHALK_SEGMENTS_PER_LINE - 1, Math.floor(segmentIndex)));

  if (line === 'main' && enc.chalkStage === 'full_inscription') {
    return {
      world: {
        ...world,
        lastObservation:
          'O giz de “Sim.” resiste sob o feltro; o olhar do Bode desce em silêncio para a linha menor escrita logo abaixo.',
      },
      audioCue: 'none',
      changed: false,
    };
  }

  if (line === 'minor' && enc.chalkStage === 'full_inscription') {
    const prevMask =
      enc.chalkMaskMinor && enc.chalkMaskMinor.length === CUP005_CHALK_SEGMENTS_PER_LINE
        ? [...enc.chalkMaskMinor]
        : createEmptyChalkMask005();
    if (prevMask[idx]) {
      return { world, audioCue: 'none', changed: false };
    }
    prevMask[idx] = true;
    const wipedCount = prevMask.filter(Boolean).length;
    if (wipedCount >= CUP005_CHALK_SEGMENTS_PER_LINE - 1) {
      const completed = eraseChalkLineIn005(
        {
          ...world,
          encounter005: { ...enc, chalkMaskMinor: createFullChalkMask005() },
        },
        options
      );
      return completed;
    }
    return {
      world: {
        ...world,
        lastObservation:
          'O feltro recolhe parte do giz na linha menor, deixando poeira clara no rastro.',
        encounter005: {
          ...enc,
          chalkMaskMinor: prevMask,
        },
      },
      audioCue: 'chalk',
      changed: true,
    };
  }

  if (line === 'main' && enc.chalkStage === 'minor_erased') {
    const prevMask =
      enc.chalkMaskMain && enc.chalkMaskMain.length === CUP005_CHALK_SEGMENTS_PER_LINE
        ? [...enc.chalkMaskMain]
        : createEmptyChalkMask005();
    if (prevMask[idx]) {
      return { world, audioCue: 'none', changed: false };
    }
    prevMask[idx] = true;
    const wipedCount = prevMask.filter(Boolean).length;
    if (wipedCount >= CUP005_CHALK_SEGMENTS_PER_LINE - 1) {
      return eraseChalkLineIn005(
        {
          ...world,
          encounter005: { ...enc, chalkMaskMain: createFullChalkMask005() },
        },
        options
      );
    }
    return {
      world: {
        ...world,
        lastObservation: 'O feltro apaga trecho por trecho o “Sim.” no quadro negro.',
        encounter005: {
          ...enc,
          chalkMaskMain: prevMask,
        },
      },
      audioCue: 'chalk',
      changed: true,
    };
  }

  return { world, audioCue: 'none', changed: false };
}

export function eraseChalkLineIn005(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '005' || world.encounter005.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter005;
  if (options?.allowStepAdvance && !canEraseChalkboardNowIn005(enc)) {
    return {
      world: {
        ...world,
        lastObservation:
          'O quadro negro ao fundo ainda aguarda o momento da conversa; primeiro repare na mancha sobre a mesa.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  if (enc.chalkStage === 'erased') {
    return { world, audioCue: 'none', changed: false };
  }
  const nextStage = enc.chalkStage === 'full_inscription' ? 'minor_erased' : 'erased';
  const allowAdvance = Boolean(options?.allowStepAdvance);
  const nextStepId: Encounter005StepId = !allowAdvance
    ? enc.stepId
    : nextStage === 'minor_erased' && enc.stepId === 'm005_quadro_sim'
      ? 'm005_apagar_quadro'
      : nextStage === 'erased' &&
          (enc.stepId === 'm005_apagar_quadro' || enc.stepId === 'm005_quadro_sim')
        ? 'm005_acucareiro_volta'
        : enc.stepId;

  return {
    world: {
      ...world,
      lastObservation:
        nextStage === 'minor_erased'
          ? 'O feltro apaga a linha menor (“mesmo quando queria dizer não.”), deixando apenas o “Sim.” na lousa.'
          : 'O feltro apaga também o “Sim.”; o quadro negro fica enfim livre e o açucareiro retorna à mesa.',
      narrativeObjects:
        nextStage === 'erased'
          ? updateNarrativeObject(world.narrativeObjects, 'guardanapo_pequeno', {
              present: true,
              status: 'Dobrado discretamente numa mesa baixa afastada, sem explicação',
              event: {
                episodeId: '005',
                text: 'Pequeno guardanapo dobrado repousa discretamente na mesa baixa distante.',
              },
            })
          : world.narrativeObjects,
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene005ChalkSimsErased: nextStage === 'erased',
        },
      },
      encounter005: {
        ...enc,
        chalkStage: nextStage,
        chalkMaskMinor: createFullChalkMask005(),
        chalkMaskMain:
          nextStage === 'erased'
            ? createFullChalkMask005()
            : enc.chalkMaskMain ?? createEmptyChalkMask005(),
        sugarBowlPosition: nextStage === 'erased' ? 'returned' : enc.sugarBowlPosition,
        bodePose:
          nextStepId === 'm005_acucareiro_volta'
            ? 'sorriso_discreto'
            : nextStepId === 'm005_apagar_quadro'
              ? 'escuta'
              : enc.bodePose,
        framing: nextStepId === 'm005_acucareiro_volta' ? 'plano_aproximado' : enc.framing,
        stepId: nextStepId,
      },
    },
    audioCue: 'chalk',
    changed: true,
  };
}

/**
 * Pure state-to-audio transition guard for Cup 006's vintage gramophone (§8).
 * Ensures the mechanical stylus-lift thud (`stop_crack`) fires ONLY on the real
 * narrative hairline-crack transition (`prev.vinylScratchActive === true -> next.hairlineCrackHeard === true && !next.vinylScratchActive`),
 * NEVER on pause, mute, unmount, or episode exit.
 */
export function resolveCup006VinylAudioAction(
  prevEnc: Pick<Encounter006State, 'vinylScratchActive' | 'hairlineCrackHeard'> | null,
  nextEnc: Pick<Encounter006State, 'vinylScratchActive' | 'hairlineCrackHeard'>,
  env: { activeEpisodeId: EpisodeId; paused: boolean; muted: boolean }
): 'start' | 'stop_crack' | 'stop_pause' | 'stop_cleanup' | 'noop' {
  if (env.activeEpisodeId !== '006') {
    return 'stop_cleanup';
  }
  if (env.paused || env.muted) {
    return 'stop_pause';
  }
  if (nextEnc.vinylScratchActive) {
    return 'start';
  }
  if (prevEnc?.vinylScratchActive && !nextEnc.vinylScratchActive && nextEnc.hairlineCrackHeard) {
    return 'stop_crack';
  }
  return 'stop_cleanup';
}

export function noticeSmallNapkinIn005(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '005' || world.encounter005.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'Sobre a mesa baixa distante, um pequeno guardanapo dobrado repousa em silêncio — sem explicação nem convite.',
      narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'guardanapo_pequeno', {
        present: true,
        status: 'Notado de longe sobre a mesa baixa, dobrado sem explicação',
      }),
      encounter005: {
        ...world.encounter005,
        smallNapkinNoticed: true,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

export function rotateContrastCupIn006(world: WorldState, deltaDeg = 36): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '006' || world.encounter006.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter006;
  const prevDirectPerspective = evaluateCup006UnifiedMaterialState(enc).directRender.perspective;
  const nextAngle = normalizeAngle(enc.cupAngle + deltaDeg);
  const candidateEnc: Encounter006State = {
    ...enc,
    cupAngle: nextAngle,
  };
  // Unified authority (Portal I Consolidation — Items 1 & 2): derive porcelain recognition from directRender
  // AND update anatomical mirror recognition whenever the reflected field changes.
  const rec = evaluateCup006Recognition(candidateEnc, {
    recordDirectCupPerspective: true,
    previousDirectPerspective: prevDirectPerspective,
  });
  const nextPerspective = rec.unified.directRender.perspective;
  const isPostDiscovery = enc.mirrorExpression === 'softened_honest' || enc.hairlineCrackHeard;

  const obs = rec.jawNewlyObserved
    ? 'Com a porcelana girada, o vidro manchado do espelho libera o rosto inteiro — testa serena e mandíbula tensa juntas.'
    : nextPerspective === 'interior_dark'
      ? 'Inclinada sob o olhar, a boca da xícara abre o interior escuro e antigo contrastando com o esmalte branco.'
      : nextPerspective === 'rim_contrast'
        ? 'Na meia-volta, o contorno branco por fora e a parede escura por dentro aparecem lado a lado; continue girando para abrir o interior.'
        : 'Por fora, o esmalte branco gira liso e impecável — quase escondendo o que guarda no fundo.';

  return {
    world: {
      ...world,
      lastObservation: isPostDiscovery ? world.lastObservation : obs,
      tableObjects: {
        ...world.tableObjects,
        xicara: { ...world.tableObjects.xicara, angle: nextAngle },
        espelho: rec.jawNewlyObserved
          ? { ...world.tableObjects.espelho, angle: rec.nextMirrorAngle }
          : world.tableObjects.espelho,
      },
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene006ContrastCupRotated:
            world.dramaturgia.sceneRuntime.scene006ContrastCupRotated || rec.contrastReallyObserved,
          scene006MirrorSmudgeAligned:
            world.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned || rec.mirrorReallyObserved,
        },
      },
      encounter006: {
        ...candidateEnc,
        observedCupPerspectives: rec.nextObservedCupPerspectives,
        cupInspected: rec.contrastReallyObserved,
        mirrorAngle: rec.jawNewlyObserved ? rec.nextMirrorAngle : enc.mirrorAngle,
        mirrorJawObserved: rec.nextMirrorJawObserved,
        mirrorInspected: rec.mirrorReallyObserved,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function moveContrastCupIn006(
  world: WorldState,
  stageX: number,
  stageY: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '006' || world.encounter006.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter006;
  const prevPos = resolveCup006StagePosFromState(enc);
  const prevDirectPerspective = evaluateCup006UnifiedMaterialState(enc).directRender.perspective;
  const nextPos = clampCup006StagePos(stageX, stageY);
  const movedDist = Math.hypot(nextPos.x - prevPos.x, nextPos.y - prevPos.y);
  if (movedDist < 0.4) {
    return { world, audioCue: 'none', changed: false };
  }

  const candidateEnc: Encounter006State = {
    ...enc,
    cupPos: nextPos,
  };
  // Unified authority (Portal I Consolidation — Items 1 & 2): moving the porcelain updates BOTH
  // direct perspective recognition AND unobstructed mirror jaw recognition (e.g. clearing occlusion).
  const rec = evaluateCup006Recognition(candidateEnc, {
    recordDirectCupPerspective: true,
    previousDirectPerspective: prevDirectPerspective,
  });
  const { cupReflection } = rec.unified;

  const isPostDiscovery = enc.mirrorExpression === 'softened_honest' || enc.hairlineCrackHeard;
  const obs = rec.jawNewlyObserved
    ? 'Ao afastar a porcelana sobre o carvalho, a mandíbula tensa enfim aparece desimpedida junto à testa serena no espelho manchado.'
    : cupReflection.complementaryInteriorInMirror
      ? 'Deslocada sobre o carvalho, a porcelana branca devolve no espelho inclinado o escuro que escondia por dentro.'
      : cupReflection.visible
        ? 'Aproximada do latão sobre a madeira, a xícara entra no reflexo do espelho manchado.'
        : world.lastObservation;

  return {
    world: {
      ...world,
      lastObservation: isPostDiscovery ? world.lastObservation : obs,
      tableObjects: rec.jawNewlyObserved
        ? {
            ...world.tableObjects,
            espelho: { ...world.tableObjects.espelho, angle: rec.nextMirrorAngle },
          }
        : world.tableObjects,
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene006ContrastCupRotated:
            world.dramaturgia.sceneRuntime.scene006ContrastCupRotated || rec.contrastReallyObserved,
          scene006MirrorSmudgeAligned:
            world.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned || rec.mirrorReallyObserved,
        },
      },
      encounter006: {
        ...candidateEnc,
        observedCupPerspectives: rec.nextObservedCupPerspectives,
        cupInspected: rec.contrastReallyObserved,
        mirrorAngle: rec.jawNewlyObserved ? rec.nextMirrorAngle : enc.mirrorAngle,
        mirrorJawObserved: rec.nextMirrorJawObserved,
        mirrorInspected: rec.mirrorReallyObserved,
      },
    },
    audioCue: movedDist >= 10 ? 'ceramic' : 'none',
    changed: true,
  };
}

export function adjustMirrorAxesIn006(
  world: WorldState,
  input: {
    deltaYawDeg?: number;
    deltaPitchDeg?: number;
    targetYawDeg?: number;
    targetPitchDeg?: number;
  }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '006' || world.encounter006.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter006;
  const curAxes = resolveMirror006AxesFromState(enc);
  const rawYaw =
    typeof input.targetYawDeg === 'number'
      ? input.targetYawDeg
      : curAxes.yawDeg + (input.deltaYawDeg ?? 0);
  const rawPitch =
    typeof input.targetPitchDeg === 'number'
      ? input.targetPitchDeg
      : curAxes.pitchDeg + (input.deltaPitchDeg ?? 0);
  const clamped = clampMirror006Axes(rawYaw, rawPitch);

  const candidateEnc: Encounter006State = {
    ...enc,
    mirrorYawDeg: clamped.yawDeg,
    mirrorPitchDeg: clamped.pitchDeg,
  };
  const rec = evaluateCup006Recognition(candidateEnc);
  const { cupReflection, mirrorStudy: study } = rec.unified;

  const isPostDiscovery = enc.mirrorExpression === 'softened_honest' || enc.hairlineCrackHeard;
  const obs =
    study.perspective === 'softened_whole'
      ? 'No espelho de latão manchado, o rosto inteiro descansa sem a guarda rígida na mandíbula.'
      : study.bothRegionsObservable
        ? 'Com a base voltada para você e a moldura inclinada nos pivôs, a testa serena e a mandíbula tensa aparecem juntas no mesmo vidro manchado.'
        : cupReflection.complementaryInteriorInMirror
          ? 'Pelo ângulo do espelho inclinado, o vidro devolve o interior escuro da porcelana enquanto a parede branca permanece voltada para você.'
          : cupReflection.visible
            ? 'Voltado para o tampo, o vidro manchado devolve a xícara de porcelana sobre o carvalho.'
            : !study.foreheadVisible && study.jawVisible
              ? 'Inclinada demais para baixo, a moldura alcança apenas a parte inferior do rosto — a testa escapa pela borda superior.'
              : clamped.hitYawLimit || clamped.hitPitchLimit
                ? 'O latão encontra o batente suave do suporte; tente girar a base ou inclinar a moldura no sentido oposto.'
                : study.foreheadVisible && !study.jawVisible && Math.abs(clamped.yawDeg) <= 14
                  ? 'O rosto já está de frente sob a mancha do vidro, mas a moldura voltada para cima só alcança a testa — incline a borda para baixo.'
                  : 'Pelo canto do vidro manchado, a testa parece calma e composta enquanto a parte inferior do rosto escapa da moldura.';

  const movedEnough =
    Math.abs(clamped.yawDeg - curAxes.yawDeg) >= 0.04 ||
    Math.abs(clamped.pitchDeg - curAxes.pitchDeg) >= 0.04;

  return {
    world: {
      ...world,
      lastObservation: isPostDiscovery ? world.lastObservation : obs,
      tableObjects: {
        ...world.tableObjects,
        espelho: { ...world.tableObjects.espelho, angle: rec.nextMirrorAngle },
      },
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene006MirrorSmudgeAligned:
            world.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned || rec.mirrorReallyObserved,
        },
      },
      encounter006: {
        ...candidateEnc,
        mirrorAngle: rec.nextMirrorAngle,
        mirrorJawObserved: rec.nextMirrorJawObserved,
        mirrorInspected: rec.mirrorReallyObserved,
      },
    },
    audioCue: movedEnough ? 'glass' : clamped.hitYawLimit || clamped.hitPitchLimit ? 'wood_creak' : 'none',
    changed: movedEnough || Boolean(clamped.hitYawLimit || clamped.hitPitchLimit),
  };
}

export function orientMirrorIn006(world: WorldState, deltaDeg = 26): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '006' || world.encounter006.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter006;
  const cur = resolveMirror006AxesFromState(enc);
  // Single-scalar compatibility helper (keyboard/legacy callers):
  // Guides both articulated axes proportionally toward the candid whole-face pose (0°, -6°)
  // without ever allowing endless 360° spinning.
  const absDelta = Math.abs(deltaDeg);
  const sign = deltaDeg >= 0 ? 1 : -1;
  const yawDiff = MIRROR006_TARGET_YAW_DEG - cur.yawDeg;
  const pitchDiff = MIRROR006_TARGET_PITCH_DEG - cur.pitchDeg;

  let nextYaw: number;
  let nextPitch: number;
  if (sign > 0 && absDelta >= 55) {
    // Full guiding gesture (e.g., assist or broad sweep): align yaw toward frontal & tilt pitch down smoothly
    nextYaw = MIRROR006_TARGET_YAW_DEG;
    nextPitch = MIRROR006_TARGET_PITCH_DEG;
  } else if (sign > 0) {
    // Incremental positive nudge: advances yaw & pitch proportionally so small nudges (< 15°) stay partial
    const stepFraction = Math.min(1, absDelta / 42);
    nextYaw = Math.abs(yawDiff) > 2 ? cur.yawDeg + yawDiff * stepFraction : cur.yawDeg + absDelta * 0.45;
    nextPitch =
      Math.abs(pitchDiff) > 2 ? cur.pitchDeg + pitchDiff * stepFraction : cur.pitchDeg - absDelta * 0.25;
  } else {
    // Negative nudge: swivels back gently within soft mechanical stops
    nextYaw = cur.yawDeg + deltaDeg * 0.7;
    nextPitch = cur.pitchDeg - deltaDeg * 0.3;
  }

  return adjustMirrorAxesIn006(world, {
    targetYawDeg: nextYaw,
    targetPitchDeg: nextPitch,
  });
}

export function holdWarmCupIn006(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '006' || world.encounter006.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter006;
  if (options?.allowStepAdvance && enc.stepId === 'm006_rosto_mandibula') {
    return advanceEncounter006(world, 'segurar_duas_maos_006');
  }
  const actuallyWarm = world.tableObjects.xicara.heat > 0.25 && world.tableObjects.xicara.fill > 0.05;
  return {
    world: {
      ...world,
      lastObservation: enc.hairlineCrackHeard
        ? actuallyWarm
          ? 'Entre as duas mãos, o calor verdadeiro do café atravessa a porcelana trincada.'
          : 'A porcelana trincada está morna quase fria entre as palmas — sem fingir um calor que já passou.'
        : 'Você pousa as duas mãos em volta da xícara branca e escura, sentindo o peso da porcelana.',
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene006CupHeldBothHands: true,
        },
      },
      encounter006: {
        ...enc,
        cupHeldBothHands: true,
        warmthPerceived: enc.hairlineCrackHeard ? actuallyWarm : enc.warmthPerceived,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function toggleBlackLidIn007(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (options?.allowStepAdvance && enc.blackLidOnCup && enc.stepId === 'm007_chegada_faca') {
    return advanceEncounter007(world, 'destampar_xicara_007');
  }
  const nextLidOn = !enc.blackLidOnCup;
  const nextLidPos = nextLidOn
    ? null
    : enc.blackLidPos ?? computeDetachedLidPosition007(world.tableObjects.xicara);
  return {
    world: {
      ...world,
      lastObservation: nextLidOn
        ? 'Você devolve a tampa preta à xícara, contendo o vapor escuro.'
        : 'Você ergue a tampa preta de porcelana e a pousa sobre o carvalho; um vapor escuro desprende-se da xícara em direção aos fundos.',
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene007BlackLidRemoved: !nextLidOn || world.dramaturgia.sceneRuntime.scene007BlackLidRemoved,
          scene007DarkSteamObserved: !nextLidOn || world.dramaturgia.sceneRuntime.scene007DarkSteamObserved,
        },
      },
      encounter007: {
        ...enc,
        blackLidOnCup: nextLidOn,
        blackLidPos: nextLidPos,
        darkSteamObserved: !nextLidOn || enc.darkSteamObserved,
      },
    },
    audioCue: nextLidOn ? 'ceramic' : 'steam_presence',
    changed: true,
  };
}

export function moveBlackLidIn007(
  world: WorldState,
  logicalX: number,
  logicalY: number,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  const clampedX = Math.max(85, Math.min(915, Math.round(logicalX)));
  const clampedY = Math.max(260, Math.min(540, Math.round(logicalY)));
  const cup = world.tableObjects.xicara;
  const distToCup = Math.hypot(clampedX - cup.x, clampedY - cup.y);

  // Displacements below 54 logical units MUST NOT detach the black lid from the cup (§9)
  if (enc.blackLidOnCup && distToCup < CUP007_LID_DETACH_THRESHOLD) {
    return {
      world: {
        ...world,
        encounter007: {
          ...enc,
          blackLidOnCup: true,
          blackLidPos: null,
        },
      },
      audioCue: 'none',
      changed: false,
    };
  }

  // Dragging the lid off the cup (>= 54 units) lifts it directly and realizes m007_tampa_preta if active
  if (enc.blackLidOnCup && distToCup >= CUP007_LID_DETACH_THRESHOLD) {
    const lifted = toggleBlackLidIn007(world, { allowStepAdvance: options?.allowStepAdvance });
    return {
      ...lifted,
      world: {
        ...lifted.world,
        encounter007: {
          ...lifted.world.encounter007,
          blackLidOnCup: false,
          blackLidPos: { x: clampedX, y: clampedY },
        },
      },
    };
  }

  // Dragging a detached lid back directly onto the cup replaces it
  if (!enc.blackLidOnCup && distToCup < 38) {
    return {
      world: {
        ...world,
        lastObservation: 'Você pousa a tampa preta novamente sobre a borda da xícara.',
        encounter007: {
          ...enc,
          blackLidOnCup: true,
          blackLidPos: null,
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      encounter007: {
        ...enc,
        blackLidOnCup: false,
        blackLidPos: { x: clampedX, y: clampedY },
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

export function touchRustyKeyIn007(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (!enc.keyPresented) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation: 'O ferro enferrujado da chave é frio e áspero nos dedos.',
      encounter007: {
        ...enc,
        keyTouched: true,
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export function stepSpatialStageIn007(
  world: WorldState,
  stage: 'table' | 'hall_mid' | 'cellar_threshold'
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (!enc.doorRecognized && stage !== 'table') {
    return { world, audioCue: 'none', changed: false };
  }
  const nextZone: 'table' | 'cellar_threshold' =
    stage === 'cellar_threshold' ? 'cellar_threshold' : 'table';
  const obs =
    stage === 'cellar_threshold'
      ? 'Você alcança o limiar da porta do porão nos fundos da cafeteria; a madeira escura cheira a terra fria.'
      : stage === 'hall_mid'
        ? 'Você atravessa o salão silencioso da cafeteria entre a mesa e os fundos da casa.'
        : 'Você retorna à mesa onde repousam a xícara, a tampa preta e a chave enferrujada.';
  const leavingThreshold = stage !== 'cellar_threshold';
  const nextStepId =
    stage === 'cellar_threshold' && enc.stepId === 'm007_chave_enferrujada'
      ? 'm007_limiar_porta'
      : enc.stepId;
  return {
    world: {
      ...world,
      lastObservation: obs,
      encounter007: {
        ...enc,
        stepId: nextStepId,
        spatialStage: stage,
        spatialZone: nextZone,
        spatialWalkTarget: null,
        framing: stage === 'table' ? 'plano_encontro' : 'plano_amplo',
        // Current physical state returns cleanly to rest when leaving the door;
        // lived experience records and narrative progression remain completely untouched (Item 17)
        ...(leavingThreshold
          ? {
              lockKeyEngaged: false,
              lockKeyAngleDeg: 0,
              lockCoverSlidePx: 0,
              lockLeverIntent: 0,
            }
          : {}),
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

/**
 * Completes the autonomous second leg of Cup 007's 3-stage walk (`table -> hall_mid -> cellar_threshold`)
 * without requiring manual step-by-step buttons (§9).
 */
export function advanceSpatialWalkIn007(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (enc.spatialStage !== 'hall_mid' || !enc.spatialWalkTarget) {
    return { world, audioCue: 'none', changed: false };
  }
  return stepSpatialStageIn007(world, enc.spatialWalkTarget);
}

export type ContainmentLock007Action =
  | { type: 'engage_key' }
  | { type: 'turn_key'; angleDeg: number }
  | { type: 'slide_cover'; slidePx: number }
  | { type: 'move_lever'; intent: number }
  | { type: 'withdraw_key' };

/**
 * Direct physical interaction reducer for Cup 007's Observation & Containment Instrument (Part II — Items 4–18).
 * - Enforces the two distinct circuits (containment crank-slider + observation witness/cover interference).
 * - Never stores blocked cover intent; turning the key later never moves the cover autonomously.
 * - Preserves mutual coherence between the sliding cover and key rotation.
 * - Strictly separates current physical state, monotonic lived experience records, and narrative decisions.
 */
export function updateContainmentLockIn007(
  world: WorldState,
  action: ContainmentLock007Action
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (enc.spatialStage !== 'cellar_threshold' && enc.spatialZone !== 'cellar_threshold') {
    return { world, audioCue: 'none', changed: false };
  }

  const prevEngaged = Boolean(enc.lockKeyEngaged);
  const prevAngle = typeof enc.lockKeyAngleDeg === 'number' ? enc.lockKeyAngleDeg : 0;
  const prevSlide =
    typeof enc.lockCoverSlidePx === 'number'
      ? enc.lockCoverSlidePx
      : typeof enc.lockLeverIntent === 'number'
        ? enc.lockLeverIntent * LOCK007_COVER_MAX_SLIDE
        : 0;

  const prevEval = evaluateContainmentLock007({
    keyEngaged: prevEngaged,
    keyAngleDeg: prevAngle,
    coverSlidePx: prevSlide,
  });

  let nextEngaged = prevEngaged;
  let nextAngle = prevAngle;
  let nextSlide = prevSlide;
  let blockedBy: 'none' | 'cover_interference_on_key' | 'gate_opening' | 'gate_closing' | 'batente_stop' = 'none';

  if (action.type === 'engage_key') {
    nextEngaged = true;
    nextAngle = prevEngaged ? prevAngle : 0;
  } else if (action.type === 'turn_key') {
    if (!prevEngaged) {
      return { world, audioCue: 'none', changed: false };
    }
    const step = stepKeyRotation007(
      { keyEngaged: true, keyAngleDeg: prevAngle, coverSlidePx: prevSlide },
      action.angleDeg
    );
    nextEngaged = true;
    nextAngle = step.nextKeyAngleDeg;
    blockedBy = step.blockedBy;
  } else if (action.type === 'slide_cover' || action.type === 'move_lever') {
    const targetSlide =
      action.type === 'slide_cover'
        ? action.slidePx
        : Math.max(0, Math.min(1, action.intent)) * LOCK007_COVER_MAX_SLIDE;
    const step = stepCoverSlide007(
      { keyEngaged: prevEngaged, keyAngleDeg: prevAngle, coverSlidePx: prevSlide },
      targetSlide
    );
    nextSlide = step.nextCoverSlidePx;
    blockedBy = step.blockedBy;
  } else if (action.type === 'withdraw_key') {
    if (!prevEngaged && prevAngle === 0) {
      return { world, audioCue: 'none', changed: false };
    }
    const withdrawCheck = canWithdrawKey007({
      keyEngaged: prevEngaged,
      keyAngleDeg: prevAngle,
      coverSlidePx: prevSlide,
    });
    if (!withdrawCheck.allowed) {
      nextEngaged = prevEngaged;
      nextAngle = prevAngle;
      blockedBy = withdrawCheck.blockedBy;
    } else {
      nextEngaged = false;
      nextAngle = 0;
    }
  }

  const nextEval = evaluateContainmentLock007({
    keyEngaged: nextEngaged,
    keyAngleDeg: nextAngle,
    coverSlidePx: nextSlide,
  });

  const newlyExposedInterior = !enc.lockInteriorObserved && nextEval.interiorExposed;
  const newlyRevealedStop = !enc.lockStopObserved && nextEval.stopRevealed;
  const newlyHitBatente = !prevEval.boltPressedAgainstStop && nextEval.boltPressedAgainstStop;
  const hitResistanceNow =
    blockedBy === 'gate_opening' ||
    blockedBy === 'gate_closing' ||
    blockedBy === 'cover_interference_on_key' ||
    blockedBy === 'batente_stop' ||
    newlyHitBatente;

  // Monotonic lived experience records
  const keyTouched = Boolean(enc.keyTouched || nextEngaged || action.type === 'engage_key');
  const handleMoved = Boolean(enc.handleMoved || nextSlide >= 2);
  const lockInstrumentUsed = Boolean(
    enc.lockInstrumentUsed || nextEngaged || nextSlide >= 2 || action.type === 'engage_key'
  );
  const lockResistanceFelt = Boolean(enc.lockResistanceFelt || hitResistanceNow);
  const lockInteriorObserved = Boolean(enc.lockInteriorObserved || nextEval.interiorExposed);
  const lockStopObserved = Boolean(enc.lockStopObserved || nextEval.stopRevealed);
  const latchTested = Boolean(
    enc.latchTested || nextEval.boltPressedAgainstStop || lockStopObserved || nextEval.keyAngleDeg >= 20
  );
  const keyUsed = Boolean(
    enc.keyUsed || (nextEngaged && nextEval.keyAngleDeg >= 12) || lockStopObserved
  );

  let nextStepId = enc.stepId;
  if (
    enc.stepId === 'm007_limiar_porta' &&
    (nextEngaged || nextSlide >= 4 || lockInteriorObserved || lockStopObserved)
  ) {
    nextStepId = 'm007_decisao_limiar';
  }

  let obs = world.lastObservation;
  let audioCue: EncounterTransitionResult['audioCue'] = 'none';

  const crossedAngleNotch = Math.floor(prevAngle / 6) !== Math.floor(nextAngle / 6);
  const crossedSlideNotch = Math.floor(prevSlide / 12) !== Math.floor(nextSlide / 12);
  const crossedPlayNotch = Math.floor(prevSlide / 4) !== Math.floor(nextSlide / 4);

  if (action.type === 'withdraw_key' && blockedBy === 'cover_interference_on_key') {
    audioCue = 'lock_interference_hit';
  } else if (action.type === 'withdraw_key') {
    obs =
      nextEval.interiorExposed
        ? 'Você recolhe a chave enferrujada; o interior da fechadura permanece visível sob a cobertura afastada.'
        : 'Você recolhe a chave enferrujada da fechadura sobre a porta fechada.';
    audioCue = 'lock_key_withdraw';
  } else if (action.type === 'engage_key' && !prevEngaged) {
    obs =
      'A ponta da chave enferrujada encontra o encaixe do disco interno e permanece firme no eixo.';
    audioCue = 'lock_key_engage';
  } else if (newlyRevealedStop) {
    obs =
      'Com o interior exposto, o ferrolho avança pela articulação rígida até encostar no batente fixo. A porta não se abre — agora você vê onde a contenção existe.';
    audioCue = 'lock_batente_stop';
  } else if (newlyHitBatente || (blockedBy === 'batente_stop' && !prevEval.boltPressedAgainstStop)) {
    obs = nextEval.interiorExposed
      ? 'O ferrolho encontra o batente fixo de ferro. O movimento termina ali.'
      : 'O movimento encontra um batente rígido no ferro. A porta não se abre.';
    audioCue = 'lock_batente_stop';
  } else if (blockedBy === 'cover_interference_on_key') {
    obs = 'A cobertura ainda ocupa a passagem da peça de observação.';
    audioCue = 'lock_interference_hit';
  } else if (blockedBy === 'gate_opening') {
    obs = 'O puxador percorre uma pequena folga e encontra resistência no ferro.';
    if (prevSlide < LOCK007_COVER_GATE_START - 0.1) {
      audioCue = 'lock_interference_hit';
    }
  } else if (blockedBy === 'gate_closing') {
    obs = 'A cobertura encontra resistência ao retornar enquanto a chave está fora da faixa de alinhamento.';
    if (prevSlide > 36.1) {
      audioCue = 'lock_interference_hit';
    }
  } else if (newlyExposedInterior) {
    obs =
      'A cobertura ultrapassa a resistência e corre pelas guias, expondo o disco, a articulação, o ferrolho e o batente. A chave continua livre para investigar o movimento.';
    audioCue = 'lock_cover_slide';
  } else if (action.type === 'turn_key') {
    if (nextEval.correspondenceAligned && !prevEval.correspondenceAligned) {
      obs = 'A pequena abertura superior deixa ver a faixa de latão alinhada.';
    } else if (nextEval.interiorExposed) {
      obs = 'Com o interior exposto, a chave continua movendo o disco, a articulação e o ferrolho.';
    } else if (Math.abs(nextAngle - prevAngle) >= 2.5) {
      obs = 'A pequena abertura superior muda enquanto a chave gira.';
    }
    if (crossedAngleNotch) {
      audioCue = nextEval.interiorExposed ? 'lock_linkage_move' : 'lock_key_friction';
    }
  } else if (action.type === 'slide_cover' || action.type === 'move_lever') {
    if (nextSlide <= LOCK007_COVER_GATE_START + 0.01) {
      if (crossedPlayNotch) {
        audioCue = 'lock_cover_play';
      }
    } else if (crossedSlideNotch) {
      audioCue = 'lock_cover_slide';
    }
  }

  const nextObjects = newlyRevealedStop
    ? updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
        present: true,
        status:
          'Fechadura investigada no limiar: a cobertura deslizante revelou a articulação rígida e o batente fixo impedindo o recuo do ferrolho',
        addProperties: ['trinco_testado', 'contencao_revelada'],
        event: {
          episodeId: '007',
          text: 'Alinhando a abertura de observação, o protagonista abriu a cobertura e acompanhou o ferrolho encostar no batente fixo.',
        },
      })
    : world.narrativeObjects;

  return {
    world: {
      ...world,
      lastObservation: obs,
      narrativeObjects: nextObjects,
      portal1:
        newlyRevealedStop || (nextEngaged && nextEval.keyAngleDeg >= 18)
          ? {
              ...world.portal1,
              cellarKeyTurned: true,
            }
          : world.portal1,
      encounter007: {
        ...enc,
        stepId: nextStepId,
        keyTouched,
        handleMoved,
        latchTested,
        keyUsed,
        lockInstrumentUsed,
        lockResistanceFelt,
        lockInteriorObserved,
        lockStopObserved,
        lockKeyEngaged: nextEval.keyEngaged,
        lockKeyAngleDeg: nextEval.keyAngleDeg,
        lockCoverSlidePx: nextEval.coverSlidePx,
        lockLeverIntent: nextEval.coverOpenRatio,
      },
    },
    audioCue,
    changed: true,
  };
}

export function useKeyOnCellarDoorIn007(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (enc.stepId === 'm007_decisao_limiar') {
    return advanceEncounter007(world, 'testar_trinco_007');
  }
  if (enc.stepId === 'm007_limiar_porta') {
    return advanceEncounter007(world, 'reconhecer_limiar_007');
  }
  return {
    world: {
      ...world,
      lastObservation: 'O ferro enferrujado toca o trinco frio da porta do porão sem forçar abertura.',
      encounter007: {
        ...enc,
        keyTouched: true,
        latchTested: enc.latchTested || enc.spatialStage === 'cellar_threshold',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export interface Cup007SpatialTelemetry {
  steamLeanStrength: number;
  canObserveDoorFromTable: boolean;
  keyWeightPerceived: boolean;
  latchContactState: 'idle' | 'contact' | 'resisted_without_opening';
}

/**
 * Pure spatial telemetry for Cup 007:
 * - On lid removal, steam leans gradually toward the back cellar door echoing Cup 001's vapor-stairs motif
 * - At threshold, models rusty key weight, latch contact, and resistance without ever opening/descending on Morning 007
 */
export function evaluateCup007SpatialState(world: WorldState): Cup007SpatialTelemetry {
  const enc = world.encounter007;
  const lidOff = !enc.blackLidOnCup;
  const steamLeanStrength = !lidOff
    ? 0
    : enc.stepId === 'm007_tampa_preta'
      ? 0.92
      : enc.stepId === 'm007_chave_enferrujada'
        ? 0.72
        : 0.45;
  const latchContactState: Cup007SpatialTelemetry['latchContactState'] = enc.latchTested
    ? 'resisted_without_opening'
    : enc.spatialStage === 'cellar_threshold' && enc.keyTouched
      ? 'contact'
      : 'idle';
  return {
    steamLeanStrength,
    canObserveDoorFromTable: (enc.spatialStage ?? 'table') === 'table' && lidOff,
    keyWeightPerceived: enc.keyPresented && enc.keyTouched,
    latchContactState,
  };
}

export function observeCellarDoorFromTableIn007(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  const obs = !enc.blackLidOnCup
    ? 'Da mesa, o olhar acompanha o fio de vapor escuro inclinando-se como degraus suspensos até a madeira da porta nos fundos.'
    : 'Nos fundos da cafeteria, a porta de tábuas escuras permanece fechada enquanto a tampa preta segura o vapor da xícara.';
  return {
    world: {
      ...world,
      lastObservation: obs,
      encounter007: {
        ...enc,
        doorRecognized: enc.doorRecognized || !enc.blackLidOnCup,
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function toggleSpatialZoneIn007(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '007' || world.encounter007.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter007;
  if (!enc.doorRecognized) {
    return { world, audioCue: 'none', changed: false };
  }
  const nextZone = enc.spatialZone === 'table' ? 'cellar_threshold' : 'table';
  return stepSpatialStageIn007(world, nextZone);
}

export function scoopSugarIntoCupIn008(
  world: WorldState,
  options?: { allowStepAdvance?: boolean }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '008' || world.encounter008.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter008;
  if (!enc.sugarBowlArrived) {
    return {
      world: {
        ...world,
        lastObservation: 'O açucareiro ainda não veio para a mesa.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  if (world.tableObjects.xicara.fill < MIN_DRINKABLE_VOLUME) {
    return {
      world: {
        ...world,
        lastObservation:
          'A xícara está vazia — não há café para dissolver o açúcar agora. Peça mais café ao Bode primeiro.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const unified = applyUnifiedSugarToCup(world, {
    allowStepAdvance: options?.allowStepAdvance ?? true,
    clearSpoonCargo: true,
  });
  return {
    world: unified.world,
    audioCue: unified.changed ? 'silver' : 'none',
    changed: unified.changed,
  };
}

export function stirCoffeeIn008(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '008' || world.encounter008.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const stirred = stirFreeCoffeeOnTable(world);
  return {
    world: stirred.world,
    audioCue: stirred.changed ? 'silver' : 'ceramic',
    changed: stirred.changed,
  };
}

/**
 * Autonomous silent iron-kettle service in Cup 009 (§7):
 * Allows O Bode to naturally pour coffee into the empty second cup beside the empty
 * adult chair WITHOUT advancing `stepId` or erasing the player's arrival question!
 * Strictly decouples staging progression from dialogue progression and emits NO liquid sound.
 */
export function triggerAutonomousSilentPourIn009(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '009') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter009;
  if (enc.isDwellingInSilence || enc.secondCupServed || enc.stepId !== 'm009_chegada_cadeira_lado') {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'O Bode inclina o bule de ferro e serve café na segunda xícara — completamente sem ruído de líquido.',
      narrativeObjects: updateNarrativeObject(
        updateNarrativeObject(world.narrativeObjects, 'cadeira_vazia', {
          present: true,
          status: 'Cadeira adulta vazia puxada diretamente ao lado do protagonista',
          addProperties: ['ao_lado_protagonista_009'],
          event: {
            episodeId: '009',
            text: 'A cadeira adulta vazia foi posta ao lado do protagonista enquanto o bule de ferro servia em silêncio absoluto.',
          },
        }),
        'xicara_segunda',
        {
          present: true,
          status: 'Servida em silêncio absoluto diante da cadeira vazia, permanecendo intocada',
          addProperties: ['servida_sem_som_009'],
          event: {
            episodeId: '009',
            text: 'Recebeu café do bule de ferro sem som algum de líquido e permaneceu intocada.',
          },
        }
      ),
      dramaturgia: {
        ...world.dramaturgia,
        adultChairPlaced: true,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene009SilentPourDone: true,
        },
      },
      encounter009: {
        ...enc,
        ironKettleUsed: true,
        secondCupServed: true,
        silentPourOccurred: true,
        secondCupUntouched: true,
        // Settle cleanly into calm listening once the finite 2.4s visual pour animation finishes (§7)
        bodePose: 'escuta',
        // CRITICAL §7: Stay on `m009_chegada_cadeira_lado` so arrival choices remain available!
        stepId: enc.stepId,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Extraordinary wooden chair creak in Cup 009 (§11):
 * - Strictly blocked before the silent iron-kettle service (`secondCupServed === false`)
 * - Strictly idempotent once `chairCreaked === true` (never repeats!)
 * - Permitted during `isDwellingInSilence` once served, without advancing dialogue
 */
export function listenChairCreakIn009(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '009') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter009;
  if (!enc.secondCupServed) {
    return {
      world: {
        ...world,
        lastObservation:
          'A cadeira adulta ao seu lado permanece quieta enquanto a segunda xícara ainda está vazia.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  if (enc.chairCreaked) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'A madeira da cadeira adulta vazia ao seu lado dá um rangido baixo. Ninguém aparece; a segunda xícara segue intocada.',
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...world.dramaturgia.sceneRuntime,
          scene009ChairCreaked: true,
        },
      },
      encounter009: {
        ...enc,
        chairCreaked: true,
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function toggleDoorBehindChairFocusIn010(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '010' || world.encounter010.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter010;
  const nextZone = enc.spatialZone === 'table' ? 'behind_chair_door' : 'table';
  return {
    world: {
      ...world,
      lastObservation:
        nextZone === 'behind_chair_door'
          ? 'Você volta a atenção à porta baixa atrás da cadeira adulta e à xícara pousada no assoalho.'
          : 'Você retorna o olhar para a mesa compartilhada.',
      encounter010: {
        ...enc,
        spatialZone: nextZone,
        framing: nextZone === 'behind_chair_door' ? 'plano_aproximado' : 'plano_encontro',
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

// ============================================================================
// EVERYDAY TOPICS, SIP, REFILL, FRAMING & CONTEMPLATIVE ACCOMPANIMENT (004–010)
// ============================================================================

export function askEverydayTopicPortal1Morning(
  world: WorldState,
  episodeId: Portal1MorningId,
  topicId: string
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== episodeId) {
    return { world, audioCue: 'none', changed: false };
  }
  const key = `encounter${episodeId}` as
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  const enc = world[key];
  if (enc.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  const topic = PORTAL1_MORNING_EVERYDAY_TOPICS[episodeId].find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  const explored = enc.exploredEverydayTopics.includes(topic.id)
    ? enc.exploredEverydayTopics
    : [...enc.exploredEverydayTopics, topic.id];
  return {
    world: {
      ...world,
      lastObservation: topic.reply,
      [key]: {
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

export function sipCoffeeInPortal1Morning(world: WorldState): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  if (!isPortal1MorningId(active)) {
    return { world, audioCue: 'none', changed: false };
  }
  // Shared Mesa Viva physical rule (§6 & §9): covered vessel cannot be drunk from directly
  if (isVesselCoveredForDrinking(world)) {
    return {
      world: {
        ...world,
        lastObservation:
          'A tampa preta de porcelana cobre a borda da xícara — é preciso retirá-la sobre a madeira antes de beber.',
      },
      audioCue: 'ceramic',
      changed: false,
    };
  }
  const consumption = consumeCupLiquidWithReport(world.tableObjects.xicara, 0.2);
  if (!consumption.hadLiquid) {
    return {
      world: {
        ...world,
        lastObservation:
          'A xícara está vazia — não há café suficiente para beber agora. Pode pedir mais ao Bode quando quiser.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const key = `encounter${active}` as
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  const enc = world[key];
  const obs =
    active === '008'
      ? 'Você bebe devagar o café amargo, deixando o gosto inteiro aparecer sem pressa.'
      : active === '009'
        ? 'Você toma um gole da sua xícara; a segunda xícara diante da cadeira vazia permanece intocada.'
        : 'Você ergue a xícara e bebe devagar no ritmo quieto da manhã.';

  return {
    world: normalizeEmptiedCupState({
      ...world,
      lastObservation: obs,
      tableObjects: {
        ...world.tableObjects,
        xicara: consumption.cup,
      },
      portal1:
        active === '008'
          ? { ...world.portal1, tastedBitterCoffee: true }
          : world.portal1,
      [key]: {
        ...enc,
        sipsTaken: enc.sipsTaken + 1,
        sipAnimationNonce: enc.sipAnimationNonce + 1,
      },
    }),
    audioCue: 'sip',
    changed: true,
  };
}

export function refillCoffeeInPortal1Morning(world: WorldState): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  if (!isPortal1MorningId(active)) {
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
  const key = `encounter${active}` as
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  const enc = world[key];
  const narrativeDrink = createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    customName: `Café da Manhã ${active}`,
    prepMode: 'artesanal',
    origin: 'narrative_bode',
  });
  const drink = cupWasEmpty ? narrativeDrink : (world.currentDrink ?? narrativeDrink);

  return {
    world: {
      ...world,
      currentDrink: drink,
      lastObservation:
        active === '009'
          ? 'O Bode renova a sua xícara com o bule de ferro em quase absoluto silêncio.'
          : brewedFresh
            ? 'O Bode prepara café novo no bule e renova sua xícara sem pressa.'
            : 'O Bode inclina o bule e serve mais café quente na sua xícara.',
      tableObjects: transfer.objects,
      [key]: {
        ...enc,
        bodePose: active === '009' ? 'escuta' : 'servir_cafe',
        bodeIdleBehavior: null,
      },
    },
    audioCue: active === '009' ? 'none' : brewedFresh ? 'kettle_brew' : 'pour',
    changed: true,
  };
}

export function setPortal1MorningFraming(
  world: WorldState,
  framing: CameraFraming
): EncounterTransitionResult {
  const active = world.dramaturgia.activeEpisodeId;
  if (!isPortal1MorningId(active)) {
    return { world, audioCue: 'none', changed: false };
  }
  const key = `encounter${active}` as
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  return {
    world: {
      ...world,
      perspective: framing === 'vista_superior' ? 'mesa' : 'sala',
      preferences: {
        ...world.preferences,
        preferredFraming:
          framing === 'vista_superior' ? world.preferences.preferredFraming : framing,
      },
      [key]: {
        ...world[key],
        framing,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Unified contemplative accompaniment for Cups 004–010.
 * Delegates material gestures smoothly to O Bode / calm observation,
 * and returns `null` (pausing for the player's own personal choice!) on meaningful personal decisions:
 * - 005: free pure vs. sweetened choice after truth (`m005_acucareiro_volta`)
 * - 007: test cellar latch vs. step back (`m007_decisao_limiar`)
 * - 008: free pure vs. sweetened vs. untouched choice (`m008_acucareiro_chega`)
 */
export function getObservantChoiceForPortal1Morning(
  world: WorldState,
  episodeId: Portal1MorningId
): string | null {
  switch (episodeId) {
    case '004': {
      const step = world.encounter004.stepId;
      const map: Partial<Record<Encounter004StepId, string>> = {
        m004_chegada: 'acompanhar_pires_004',
        m004_pires_gato: 'pedir_bode_aproximar_xicara_004',
        m004_reflexo_desprezo: 'inclinar_mais_004',
        m004_reflexo_inveja: 'olhar_traco_proprio_004',
        m004_reflexo_traco: 'comparar_duas_xicaras_004',
        m004_comparacao: 'encerrar_conversa_004',
      };
      return map[step] ?? null;
    }
    case '005': {
      const step = world.encounter005.stepId;
      // Pause at personal sweetener choice — never decide for the player!
      if (step === 'm005_acucareiro_volta') return null;
      const map: Partial<Record<Encounter005StepId, string>> = {
        m005_chegada: 'pedir_bode_limpar_005',
        m005_mancha_guardanapo: 'olhar_quadro_sim_005',
        m005_quadro_sim: 'pedir_bode_apagar_menor_005',
        m005_apagar_quadro: 'pedir_bode_apagar_sim_005',
      };
      return map[step] ?? null;
    }
    case '006': {
      const enc006 = world.encounter006;
      const step = enc006.stepId;
      const insp006 = isCup006FullInspectionReady(enc006);
      const cupIsWarm =
        world.tableObjects.xicara.heat > 0.25 && world.tableObjects.xicara.fill > 0.05;
      if (step === 'm006_porcelana_espelho') {
        if (!insp006.exteriorAndInteriorSeen) return 'acompanhar_giro_porcelana_006';
        if (!insp006.mirrorSeen) return 'acompanhar_espelho_006';
        return 'aproximar_maos_006';
      }
      if (step === 'm006_calor_lareira') {
        if (!insp006.exteriorAndInteriorSeen) return 'acompanhar_giro_porcelana_006';
        if (!insp006.mirrorSeen) return 'acompanhar_espelho_006';
        return 'encerrar_conversa_006';
      }
      const map: Partial<Record<Encounter006StepId, string>> = {
        m006_chegada: 'observar_xicara_espelho_006',
        m006_rosto_mandibula: 'pedir_bode_tocar_006',
        m006_estalo_silencio: cupIsWarm ? 'sentir_calor_real_006' : 'reconhecer_frio_006',
      };
      return map[step] ?? null;
    }
    case '007': {
      const step = world.encounter007.stepId;
      // Pause at cellar threshold decision — approaching latch vs stepping back is personal!
      if (step === 'm007_decisao_limiar') return null;
      const map: Partial<Record<Encounter007StepId, string>> = {
        m007_chegada_faca: 'perguntar_tampa_007',
        m007_tampa_preta: 'receber_chave_007',
        m007_chave_enferrujada: 'caminhar_limiar_007',
        m007_limiar_porta: 'reconhecer_limiar_007',
      };
      return map[step] ?? null;
    }
    case '008': {
      const step = world.encounter008.stepId;
      // Pause at personal sweetener choice — never decide for the player!
      if (step === 'm008_acucareiro_chega') return null;
      const map: Partial<Record<Encounter008StepId, string>> = {
        m008_chegada_sem_acucar: 'observar_sem_beber_1_008',
        m008_primeiro_gole: 'responder_calar_008',
        m008_conversa_amargo: 'permanecer_sem_beber_2_008',
        m008_segundo_gole: 'olhar_acucareiro_008',
      };
      return map[step] ?? null;
    }
    case '009': {
      const step = world.encounter009.stepId;
      const map: Partial<Record<Encounter009StepId, string>> = {
        m009_chegada_cadeira_lado: 'acompanhar_bule_ferro_009',
        m009_bule_ferro_silencioso: 'escutar_silencio_009',
        m009_silencio_rangido: 'respeitar_vazio_009',
        m009_trono_cadeira: 'encerrar_conversa_009',
      };
      return map[step] ?? null;
    }
    case '010': {
      const step = world.encounter010.stepId;
      const map: Partial<Record<Encounter010StepId, string>> = {
        m010_chegada_porta_atras: 'escutar_arranhao_010',
        m010_arranhao: 'escutar_nao_010',
        m010_nao: 'escutar_chega_010',
        m010_chega: 'escutar_eu_avisei_010',
        m010_eu_avisei: 'escutar_ultima_batida_010',
        m010_ultima_batida: 'deixar_guardanapo_intocado_010',
        m010_guardanapo_escuta: 'apenas_ler_guardanapo_010',
      };
      return map[step] ?? null;
    }
  }
}
