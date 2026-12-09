import { concludeEpisode } from './dramaturgia';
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
import { updateNarrativeObject } from './narrativeObjects';
import {
  BodePose,
  CameraFraming,
  CellarShelfItemId016,
  Encounter011State,
  Encounter012State,
  Encounter013State,
  Encounter015State,
  Encounter016State,
  Encounter017State,
  Portal1ObjectId017,
  SugarAfterNoDecision013,
  WorldState,
} from './types';

export type Portal1LateMorningId = '011' | '012' | '013' | '015' | '016' | '017';

export const PORTAL1_LATE_MORNING_IDS: readonly Portal1LateMorningId[] = [
  '011',
  '012',
  '013',
  '015',
  '016',
  '017',
] as const;

export function isPortal1LateMorningId(id: string): id is Portal1LateMorningId {
  return (PORTAL1_LATE_MORNING_IDS as readonly string[]).includes(id);
}

export interface Portal1LateEverydayTopic {
  id: string;
  question: string;
  reply: string;
  pose: BodePose;
}

export const INITIAL_017_RIGID_ROW: Record<Portal1ObjectId017, { x: number; y: number }> = {
  xicara_marcada: { x: 11, y: 58 },
  faca_limpa: { x: 26, y: 58 },
  guardanapo_nao: { x: 44, y: 58 },
  tigela_agua: { x: 63, y: 58 },
  lampiao: { x: 78, y: 58 },
  sal: { x: 90, y: 58 },
};

// ============================================================================
// INITIAL STATES FOR PORTAL I LATE MORNINGS (011, 012, 013, 015, 016, 017)
// ============================================================================

export function createInitialEncounter011State(): Encounter011State {
  return {
    stepId: 'm011_chegada_marcas',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    bowlPlacedNearDoor: false,
    clothPlacedBesideBowl: false,
    abruptApproachCount: 0,
    gaveSpace: false,
    animalState: 'watching',
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter012State(): Encounter012State {
  return {
    stepId: 'm012_chegada_sal',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    saltSegmentsTraced: 0,
    cupStoppedAtBoundary: false,
    flameStabilized: false,
    matchesLitByBode: false,
    voiceSpokeCalmly: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter013State(): Encounter013State {
  return {
    stepId: 'm013_chegada_acucareiro',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    sugarActionStarted: false,
    bellRung: false,
    napkinNoticed: false,
    sugarDecision: 'none',
    voiceThanked: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter015State(): Encounter015State {
  return {
    stepId: 'm015_chegada_corda',
    framing: 'plano_encontro',
    bodePose: 'olhar_xicara',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    pullTestedAgainstCord: false,
    cordCut: false,
    cutBy: 'none',
    cupMovedFreelyAfterCut: false,
    bodePutKnifeAway: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter016State(): Encounter016State {
  return {
    stepId: 'm016_chegada_lampiao',
    framing: 'plano_encontro',
    bodePose: 'direcionar_porta',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    lanternLit: false,
    lanternX: 50,
    lanternY: 62,
    stepsIlluminated: false,
    shelfIlluminated: false,
    inspectedShelfItems: [],
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export function createInitialEncounter017State(): Encounter017State {
  return {
    stepId: 'm017_chegada_fileira',
    framing: 'plano_encontro',
    bodePose: 'repouso',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    objectPositions: {
      xicara_marcada: { ...INITIAL_017_RIGID_ROW.xicara_marcada },
      faca_limpa: { ...INITIAL_017_RIGID_ROW.faca_limpa },
      guardanapo_nao: { ...INITIAL_017_RIGID_ROW.guardanapo_nao },
      tigela_agua: { ...INITIAL_017_RIGID_ROW.tigela_agua },
      lampiao: { ...INITIAL_017_RIGID_ROW.lampiao },
      sal: { ...INITIAL_017_RIGID_ROW.sal },
    },
    reorganizedCount: 0,
    leftAsIsChosen: false,
    markedCupRotated: false,
    bodeShiftedAdultChair: false,
    smallChairNoticedImmobile: false,
    voiceHeardNotLocked: false,
    sipsTaken: 0,
    sipAnimationNonce: 0,
    conversationFinished: false,
    exploredEverydayTopics: [],
    activeEverydayReply: null,
  };
}

export const PORTAL1_LATE_MORNING_EVERYDAY_TOPICS: Record<
  Portal1LateMorningId,
  Portal1LateEverydayTopic[]
> = {
  '011': [
    {
      id: 't011_agua',
      question: 'Ele sempre vem beber aqui?',
      reply: 'Só quando ninguém finge que a ferida já virou enfeite.',
      pose: 'direcionar_porta',
    },
    {
      id: 't011_pano',
      question: 'Por que deixar o pano limpo no chão?',
      reply: 'Para ficar ao alcance de quem sangra, não na mão de quem quer domar.',
      pose: 'olhar_xicara',
    },
  ],
  '012': [
    {
      id: 't012_fosforos',
      question: 'Você acende fósforos só para apagá-los?',
      reply: 'Para lembrar que o fogo também obedece ao instante em que termina.',
      pose: 'olhar_xicara',
    },
    {
      id: 't012_sal',
      question: 'O sal afasta o que está atrás da porta?',
      reply: 'Não. O sal apenas desenha onde começa a mesa e onde começa o resto.',
      pose: 'escuta',
    },
  ],
  '013': [
    {
      id: 't013_sineta',
      question: 'Essa sineta estava no balcão ontem?',
      reply: 'Sempre esteve. Só não tinha quem a ouvisse antes de inventar desculpa.',
      pose: 'repouso',
    },
    {
      id: 't013_acucar',
      question: 'Posso adoçar o café depois?',
      reply: 'Pode. O não de agora não é sentença sobre a manhã inteira.',
      pose: 'olhar_xicara',
    },
  ],
  '015': [
    {
      id: 't015_corda',
      question: 'Quem amarrou a xícara na cadeira?',
      reply: 'O hábito de chamar de vínculo aquilo que apenas impede de andar.',
      pose: 'olhar_xicara',
    },
    {
      id: 't015_faca',
      question: 'A faca volta para a mesa?',
      reply: 'Quando termina o corte limpo, ferramenta descansa guardada.',
      pose: 'repouso',
    },
  ],
  '016': [
    {
      id: 't016_lampiao',
      question: 'O lampião ilumina o porão inteiro?',
      reply: 'Não. Quem ilumina tudo de uma vez costuma esconder o primeiro degrau.',
      pose: 'direcionar_porta',
    },
    {
      id: 't016_prateleira',
      question: 'Os objetos da prateleira são os mesmos daqui?',
      reply: 'A casa inteira conversa pelos mesmos vestígios.',
      pose: 'escuta',
    },
  ],
  '017': [
    {
      id: 't017_cadeira_pequena',
      question: 'Por que a Cadeira Pequena não sai da parede?',
      reply: 'Porque há lugares que não se arrumam empurrando móveis.',
      pose: 'direcionar_porta',
    },
    {
      id: 't017_ordem',
      question: 'Existe uma disposição certa para a mesa?',
      reply: 'Nenhuma. A única falsidade aqui era fingir que a fileira era paz.',
      pose: 'escuta',
    },
  ],
};

// ============================================================================
// BEAT VIEWS (MANUSCRIPT-FAITHFUL — ZERO BLOAT, EXPLICIT beatKind)
// ============================================================================

interface LateBeatSpec {
  stepId: string;
  beatKind: 'reading_advance' | 'personal_decision' | 'material_action' | 'contemplative_observation';
  speaker: 'O Bode' | 'Você' | null;
  lines: string[];
  bodePose: BodePose;
  framing: 'plano_encontro' | 'plano_aproximado' | 'plano_detalhe' | 'plano_amplo' | 'vista_superior';
  choices: Array<{ id: string; label: string; kind?: 'speech' | 'action' }>;
  isFreeLingering: boolean;
}

const LATE_MORNING_TITLES: Record<Portal1LateMorningId, string> = {
  '011': 'O Animal Ferido',
  '012': 'A Raiva que Guardava o Limite',
  '013': 'O Primeiro Não',
  '015': 'A Faca Limpa',
  '016': 'A Luz que Desce',
  '017': 'Antes da Ordem',
};

function toLateBeat(spec: LateBeatSpec, episodeId: Portal1LateMorningId): EncounterBeatView {
  return {
    stepId: spec.stepId,
    movement: 1,
    movementTitle: LATE_MORNING_TITLES[episodeId],
    voiceKind:
      spec.speaker === 'O Bode'
        ? 'bode_speech'
        : spec.speaker === 'Você'
          ? 'protagonist_speech'
          : 'narration',
    speaker: spec.speaker,
    lines: spec.lines,
    bodePose: spec.bodePose,
    recommendedFraming: spec.framing,
    choices: spec.choices.map((c) => ({
      id: c.id,
      label: c.label,
      kind: c.kind ?? 'action',
    })),
    beatKind: spec.beatKind,
    allowDwellingSilence: !spec.isFreeLingering,
    canManipulateCup: true,
    canAskForCoffee: true,
    canInspectDoor: episodeId === '016' || episodeId === '017',
    showSteamStaircase: false,
    steamForeshadowPulse: false,
    isFreeLingering: spec.isFreeLingering,
  };
}

function getEncounter011Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter011;
  switch (enc.stepId) {
    case 'm011_chegada_marcas':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Três marcas secas de sangue escuro repousam perto da porta baixa entreaberta.',
          'Na fresta, dois olhos claros e a ponta de uma pata observam a sala em silêncio.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_olhar_tigela',
            label: 'Olhar a tigela de água e o pano limpo',
          },
        ],
        isFreeLingering: false,
      };

    case 'm011_tigela_pano': {
      const ready = enc.bowlPlacedNearDoor && enc.clothPlacedBesideBowl;
      return {
        stepId: enc.stepId,
        beatKind: ready ? 'reading_advance' : 'material_action',
        speaker: ready ? 'O Bode' : null,
        lines: ready
          ? ['Deixe a água onde está.', 'Quem está ferido desconfia mais da pressa do que da sede.']
          : [
              'Há uma tigela rasa de água limpa e um pano dobrado sobre a madeira.',
              enc.bowlPlacedNearDoor
                ? 'A tigela já está perto da abertura. Falta pousar o pano limpo ao lado dela.'
                : 'Aproxime a tigela de água da fresta e pouse o pano limpo ao lado.',
            ],
        bodePose: ready ? 'inclinacao_cabeca' : 'olhar_xicara',
        framing: 'plano_encontro',
        choices: ready
          ? [
              {
                id: 'c011_ir_espaco',
                label: 'Observar a abertura',
              },
            ]
          : [
              ...(enc.bowlPlacedNearDoor
                ? []
                : [
                    {
                      id: 'c011_mover_tigela',
                      label: 'Colocar a tigela de água perto da porta' as const,
                    },
                  ]),
              ...(enc.clothPlacedBesideBowl
                ? []
                : [
                    {
                      id: 'c011_colocar_pano',
                      label: 'Pousar o pano limpo ao lado da tigela' as const,
                    },
                  ]),
            ],
        isFreeLingering: false,
      };
    }

    case 'm011_aproximacao_espaco':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        speaker: enc.animalState === 'retreated' ? 'O Bode' : null,
        lines:
          enc.animalState === 'retreated'
            ? [
                'Ao passo brusco, a pata recua para dentro da sombra sem rosnar.',
                'Deixe a água onde está. Sente-se com o café e dê espaço.',
              ]
            : [
                'O focinho roça o ar úmido na soleira, medindo a distância entre você e a tigela.',
                'Qualquer avanço apressado o fará recuar para o escuro.',
              ],
        bodePose: enc.animalState === 'retreated' ? 'inclinacao_cabeca' : 'escuta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_recuar_dar_espaco',
            label: 'Sentar-se com o café e dar espaço',
          },
          ...(enc.abruptApproachCount < 2
            ? [
                {
                  id: 'c011_aproximar_brusco',
                  label: 'Aproximar-se rápido para alcançar o animal' as const,
                },
              ]
            : []),
        ],
        isFreeLingering: false,
      };

    case 'm011_animal_bebe':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'Quando o salão sossega, o animal fareja a borda, lambe o contorno úmido e bebe por conta própria.',
          'Deixe a água onde está. Cuidado sem posse é o primeiro abrigo que não aprisiona.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_concluir',
            label: 'Permanecer em silêncio diante da mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm011_silencio_livre':
    default:
      return {
        stepId: 'm011_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A tigela ficou pela metade perto da soleira. A respiração atrás da porta segue calma.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter012Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter012;
  switch (enc.stepId) {
    case 'm012_chegada_sal':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'O Bode risca um fósforo, observa a chama curta e o apaga entre os dedos antes que queime a madeira.',
          'Um punhado fino de sal repousa sobre a mesa entre a sua xícara e a cadeira vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_examinar_sal',
            label: 'Examinar o sal entre a xícara e a cadeira',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_tracar_limite': {
      const done = enc.saltSegmentsTraced >= 4;
      return {
        stepId: enc.stepId,
        beatKind: done ? 'reading_advance' : 'material_action',
        speaker: done ? 'O Bode' : null,
        lines: done
          ? [
              'A linha de sal fecha uma fronteira local ao redor da vela, sem fechar a porta nem expulsar ninguém.',
              'Aproxime a xícara até a linha e observe onde ela para.',
            ]
          : [
              `Traço de sal sobre a mesa (${enc.saltSegmentsTraced}/4).`,
              'Desenhe o limite local entre a xícara e a cadeira — fronteira de cuidado, não trincheira de combate.',
            ],
        bodePose: done ? 'inclinacao_cabeca' : 'olhar_xicara',
        framing: 'plano_detalhe',
        choices: done
          ? [
              {
                id: 'c012_mover_xicara_fronteira',
                label: 'Encostar a xícara na linha de sal',
              },
            ]
          : [
              {
                id: 'c012_tracar_segmento',
                label: 'Traçar trecho da linha de sal na mesa',
              },
            ],
        isFreeLingering: false,
      };
    }

    case 'm012_xicara_fronteira':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          'A porcelana detém-se rente ao fio branco de sal. A chama da vela deixa de tremer e sobe reta.',
          'Atrás da passagem ainda aberta, o animal respira devagar. A voz retorna sem precisar gritar.',
        ],
        bodePose: 'escuta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_ouvir_bode',
            label: 'Ouvir o Bode diante da chama firme',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_chama_firme':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'A raiva costuma chegar tarde quando o limite foi ignorado cedo.',
          'Quando o contorno é claro antes do estrago, ela não precisa destruir a casa para ser ouvida.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_concluir',
            label: 'Deixar a chama firme sobre a mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_silencio_livre':
    default:
      return {
        stepId: 'm012_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'O fio de sal segue intacto entre a xícara e a cadeira. A porta continua aberta sem invasão.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter013Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter013;
  switch (enc.stepId) {
    case 'm013_chegada_acucareiro':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Sobre a mesa repousam uma sineta de latão, o açucareiro e um guardanapo dobrado onde se lê uma só palavra: “Não”.',
          'A manhã parece comum até a mão se estender no gesto automático de sempre.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pegar_acucareiro',
            label: 'Estender a mão para o açucareiro',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_gesto_interrompido':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          'Os dedos tocam a tampa metálica do açucareiro no meio do movimento costumeiro.',
          'A sineta de latão está ao alcance para cortar o gesto sem pedir licença nem explicação.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c013_tocar_sineta',
            label: 'Tocar a sineta de latão e interromper o gesto',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_silencio_sineta':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'O som metálico corta o salão e deixa um silêncio nítido vibrando sobre a mesa.',
          'Para ouvir um não antes de justificá-lo.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_escutar_porta',
            label: 'Escutar atrás da porta no silêncio da sineta',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_hoje_nao':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        speaker: null,
        lines: [
          '“Hoje não.”',
          'Após uma pausa leve, a voz agradece baixo por não ter precisado explicar o porquê.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pousar_acucareiro',
            label: 'Pousar o açucareiro na mesa e deixar o café puro',
          },
          {
            id: 'c013_usar_depois',
            label: 'Pousar o açucareiro sabendo que poderá usá-lo depois',
          },
        ],
        isFreeLingering: false,
      };

    case 'm013_silencio_livre':
    default:
      return {
        stepId: 'm013_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'O guardanapo escrito “Não” permanece dobrado ao lado da sineta. Nenhum castigo, nenhuma desculpa.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter015Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter015;
  switch (enc.stepId) {
    case 'm015_chegada_corda':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Uma corda áspera amarra a alça da sua xícara à perna da cadeira adulta vazia.',
          'Sobre a madeira, pousada em repouso, há uma faca pequena e limpa. Atrás da porta, a voz pede um corte.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_testar_corda',
            label: 'Tentar puxar a xícara pela mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_tensao_corda':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        speaker: 'O Bode',
        lines: [
          'A corda estica de súbito e prende a porcelana à cadeira vazia.',
          'Ferramenta na mesa. Não trono no centro. Só o ponto exato da fibra precisa ser partido.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c015_cortar_corda_jogador',
            label: 'Usar a faca limpa sobre o ponto da corda',
          },
          {
            id: 'c015_pedir_ajuda_bode',
            label: 'Pedir ao Bode que faça o corte na corda',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_corte_limpo':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          enc.cutBy === 'bode'
            ? 'O Bode segura a faca com precisão calma e separa as fibras num único corte limpo.'
            : 'A lâmina limpa separa as fibras tensas sem arranhar a madeira nem ferir ninguém.',
          'As duas pontas caem frouxas sobre a mesa. A cadeira vazia continua no lugar, mas não prende mais a xícara.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_mover_xicara_livre',
            label: 'Deslizar a xícara livremente pela mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_xicara_livre':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'O Bode limpa a lâmina no pano e guarda a faca pequena longe do centro da mesa.',
          'Ferramenta na mesa. Não trono no centro. Cortar o nó não destrói a cadeira — apenas devolve o movimento.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_concluir',
            label: 'Segurar a xícara solta em silêncio',
          },
        ],
        isFreeLingering: false,
      };

    case 'm015_silencio_livre':
    default:
      return {
        stepId: 'm015_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A xícara desliza sem resistência. A faca limpa já foi guardada.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter016Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter016;
  switch (enc.stepId) {
    case 'm016_chegada_lampiao':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Um lampião de latão apagado repousa sobre a madeira. Ao fundo, a porta entreaberta deixa ver o primeiro degrau de pedra.',
          'O escuro lá embaixo não precisa ser vencido — apenas enxergado com honestidade.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_acender_lampiao',
            label: 'Acender o lampião de latão',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_acender_lampiao':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'Uma luz âmbar baixa acende dentro do vidro, curta o bastante para não mentir sobre a sombra.',
          'Mostrando sem mentir. Leve o lampião até o primeiro degrau e à prateleira do porão.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_iluminar_degrau',
            label: 'Levar a luz sobre o primeiro degrau de pedra',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_descer_degrau':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          'A luz curta revela poeira fina e umidade escura na pedra do primeiro degrau, deixando o restante da escada na penumbra.',
          'Logo ao lado, uma prateleira de madeira guarda objetos conhecidos sob o mesmo facho.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_amplo',
        choices: [
          {
            id: 'c016_iluminar_prateleira',
            label: 'Mover o lampião sobre a prateleira do porão',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_prateleira_porao':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'Sob a luz morna surgem o frasco “Medo”, o pano manchado, a faca limpa e o guardanapo “Não”.',
          'Mostrando sem mentir. Você pode voltar à mesa quando quiser — a escada não fecha atrás de você.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_concluir',
            label: 'Retornar à mesa mantendo o lampião aceso',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_silencio_livre':
    default:
      return {
        stepId: 'm016_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'O lampião continua aceso em fogo baixo. O primeiro degrau de pedra não parece mais estranho.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

function getEncounter017Step(world: WorldState): LateBeatSpec {
  const enc = world.encounter017;
  switch (enc.stepId) {
    case 'm017_chegada_fileira':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Sobre a mesa, os vestígios acumulados das manhãs anteriores estão alinhados numa fileira rígida.',
          'A xícara marcada mostra o lado liso, escondendo a lasca. Ao fundo, a Cadeira Pequena permanece voltada para a parede — distinta da cadeira adulta vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_aproximar_mesa',
            label: 'Olhar a fileira rígida sobre a mesa',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_reorganizar_mesa':
      return {
        stepId: enc.stepId,
        beatKind: 'personal_decision',
        speaker: 'O Bode',
        lines: [
          enc.reorganizedCount > 0
            ? 'Você desfez a fileira rígida ao seu modo — sem medida, sem nota, sem desenho certo.'
            : 'Mova livremente os objetos pela mesa se quiser, ou deixe a fileira exatamente como está.',
          'Não existe uma arrumação correta aqui.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c017_seguir_xicara_marcada',
            label:
              enc.reorganizedCount > 0
                ? 'Voltar os olhos para a xícara marcada'
                : 'Deixar os objetos como estão e olhar a xícara marcada',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_xicara_marcada':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          enc.markedCupRotated
            ? 'Ao girar a xícara marcada, a lasca antiga volta a aparecer sem alarde.'
            : 'A xícara marcada repousa com a fissura voltada para longe.',
          'O Bode afasta a faca pequena para a borda e desloca um pouco a cadeira adulta vazia. A Cadeira Pequena junto à parede não se move.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          ...(enc.markedCupRotated
            ? []
            : [
                {
                  id: 'c017_girar_xicara_marcada',
                  label: 'Girar a xícara marcada para ver a lasca' as const,
                },
              ]),
          {
            id: 'c017_ouvir_voz_porta',
            label: 'Escutar a voz perto da porta entreaberta',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_cadeiras_e_voz':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: 'O Bode',
        lines: [
          'Atrás da porta entreaberta, a voz pede apenas que não a tranquem outra vez. A porta permanece aberta numa fresta firme.',
          'Você ainda pensa em grade ou abandono. Agora o porão pode ser olhado de frente.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_concluir',
            label: 'Encerrar a mesa e abrir a passagem para o Espelho do Porão',
          },
        ],
        isFreeLingering: false,
      };

    case 'm017_silencio_livre':
    default:
      return {
        stepId: 'm017_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A porta do porão permanece entreaberta. O Espelho do Porão aguarda na câmara de baixo.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [],
        isFreeLingering: true,
      };
  }
}

export function getPortal1LateMorningStep(
  world: WorldState,
  episodeId: Portal1LateMorningId
): EncounterBeatView {
  switch (episodeId) {
    case '011':
      return toLateBeat(getEncounter011Step(world), '011');
    case '012':
      return toLateBeat(getEncounter012Step(world), '012');
    case '013':
      return toLateBeat(getEncounter013Step(world), '013');
    case '015':
      return toLateBeat(getEncounter015Step(world), '015');
    case '016':
      return toLateBeat(getEncounter016Step(world), '016');
    case '017':
      return toLateBeat(getEncounter017Step(world), '017');
  }
}

// ============================================================================
// DIRECT TACTILE MANIPULATION ACTIONS (STAGE-DRIVEN + CHOICE-SYNCED)
// ============================================================================

export function placeWaterBowlIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (enc.bowlPlacedNearDoor) return { world, audioCue: 'none', changed: false };
  const nextStep =
    enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
  return {
    world: {
      ...world,
      lastObservation: 'A tigela de água limpa foi aproximada da abertura da porta baixa.',
      encounter011: {
        ...enc,
        stepId: nextStep,
        bowlPlacedNearDoor: true,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function placeCleanClothIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (enc.clothPlacedBesideBowl) return { world, audioCue: 'none', changed: false };
  const nextStep =
    enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
  return {
    world: {
      ...world,
      lastObservation: 'O pano limpo repousa ao lado da tigela de água, sem pressão.',
      encounter011: {
        ...enc,
        stepId: nextStep,
        clothPlacedBesideBowl: true,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function approachAnimalAbruptlyIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (enc.gaveSpace) return { world, audioCue: 'none', changed: false };
  return {
    world: {
      ...world,
      lastObservation:
        'O passo apressado faz o animal recuar para a sombra — sem punição, apenas lembrando a distância.',
      encounter011: {
        ...enc,
        abruptApproachCount: enc.abruptApproachCount + 1,
        animalState: 'retreated',
        bodePose: 'direcionar_porta',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function stepBackAndGiveSpaceIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  return {
    world: {
      ...world,
      lastObservation:
        'Você recua e se senta com o café. O animal fareja a borda e bebe a água por conta própria.',
      encounter011: {
        ...enc,
        stepId: 'm011_animal_bebe',
        bowlPlacedNearDoor: true,
        clothPlacedBesideBowl: true,
        gaveSpace: true,
        animalState: 'drinking',
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function traceSaltSegmentIn012(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  const nextCount = Math.min(4, enc.saltSegmentsTraced + 1);
  if (nextCount === enc.saltSegmentsTraced) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        nextCount >= 4
          ? 'A linha local de sal desenha a fronteira entre a xícara e a cadeira.'
          : `Um trecho fino de sal é traçado sobre a madeira (${nextCount}/4).`,
      encounter012: {
        ...enc,
        stepId: enc.stepId === 'm012_chegada_sal' ? 'm012_tracar_limite' : enc.stepId,
        saltSegmentsTraced: nextCount,
        matchesLitByBode: true,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function moveCupToSaltBoundaryIn012(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  if (enc.saltSegmentsTraced < 4) {
    return traceSaltSegmentIn012(world);
  }
  return {
    world: {
      ...world,
      lastObservation:
        'A xícara detém-se rente ao sal. A chama da vela firma-se e a voz atrás da porta respira em calma.',
      encounter012: {
        ...enc,
        stepId: 'm012_xicara_fronteira',
        cupStoppedAtBoundary: true,
        flameStabilized: true,
        voiceSpokeCalmly: true,
        bodePose: 'escuta',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function startSugarActionIn013(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  return {
    world: {
      ...world,
      lastObservation: 'A mão alcança o açucareiro no meio do gesto habitual.',
      encounter013: {
        ...enc,
        stepId: 'm013_gesto_interrompido',
        sugarActionStarted: true,
        napkinNoticed: true,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function ringBrassBellIn013(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  return {
    world: {
      ...world,
      lastObservation: 'A sineta de latão corta o gesto no ar e instala um silêncio claro.',
      encounter013: {
        ...enc,
        stepId: 'm013_silencio_sineta',
        sugarActionStarted: true,
        bellRung: true,
        napkinNoticed: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export function chooseSugarAfterNoIn013(
  world: WorldState,
  decision: Exclude<SugarAfterNoDecision013, 'none'>
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '013') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter013;
  const updated: WorldState = {
    ...world,
    lastObservation:
      decision === 'set_down'
        ? 'Você pousa o açucareiro sem justificativa. O não foi ouvido antes de virar culpa.'
        : 'Você pousa o açucareiro por agora, livre para usá-lo depois sem peso.',
    encounter013: {
      ...enc,
      stepId: 'm013_silencio_livre',
      sugarDecision: decision,
      voiceThanked: true,
      conversationFinished: true,
      bodePose: 'repouso',
    },
  };
  const concluded = concludeEpisode(updated, '013', {
    variation: decision === 'set_down' ? 'acucareiro_pousado' : 'acucareiro_livre_depois',
    outcomeMode: 'realized',
  });
  return { world: concluded, audioCue: 'ceramic', changed: true };
}

export function testCupCordTensionIn015(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return moveCupFreelyAfterCutIn015(world);
  return {
    world: {
      ...world,
      lastObservation: 'A corda áspera estica e retém a xícara junto à perna da cadeira vazia.',
      encounter015: {
        ...enc,
        stepId: 'm015_tensao_corda',
        pullTestedAgainstCord: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function cutCordWithCleanKnifeIn015(
  world: WorldState,
  actor: 'player' | 'bode'
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return { world, audioCue: 'none', changed: false };
  return {
    world: {
      ...world,
      lastObservation:
        actor === 'bode'
          ? 'O Bode usa a faca limpa sobre o ponto exato da corda e separa as fibras.'
          : 'A faca limpa parte as fibras tensas no ponto autorizado da corda.',
      encounter015: {
        ...enc,
        stepId: 'm015_corte_limpo',
        pullTestedAgainstCord: true,
        cordCut: true,
        cutBy: actor,
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export function moveCupFreelyAfterCutIn015(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (!enc.cordCut) return testCupCordTensionIn015(world);
  return {
    world: {
      ...world,
      lastObservation:
        'A xícara desliza livremente pela madeira. O Bode limpa e guarda a faca pequena.',
      encounter015: {
        ...enc,
        stepId: 'm015_xicara_livre',
        cupMovedFreelyAfterCut: true,
        bodePutKnifeAway: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function lightLanternIn016(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  if (enc.lanternLit) return { world, audioCue: 'none', changed: false };
  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        lanternLitOnStairs: true,
      },
      lastObservation: 'O lampião de latão acende em luz âmbar baixa — mostrando sem mentir.',
      encounter016: {
        ...enc,
        stepId: 'm016_acender_lampiao',
        lanternLit: true,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'lamp_flicker',
    changed: true,
  };
}

export function moveLanternBeamIn016(
  world: WorldState,
  x: number,
  y: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  if (!enc.lanternLit) return lightLanternIn016(world);

  const clampedX = Math.max(8, Math.min(92, Math.round(x)));
  const clampedY = Math.max(12, Math.min(90, Math.round(y)));
  const hitSteps = clampedX <= 46;
  const hitShelf = clampedX >= 52;
  const nextSteps = enc.stepsIlluminated || hitSteps;
  const nextShelf = enc.shelfIlluminated || hitShelf;

  let nextStep = enc.stepId;
  if (nextSteps && nextShelf && enc.stepId !== 'm016_silencio_livre') {
    nextStep = 'm016_prateleira_porao';
  } else if (nextSteps && enc.stepId === 'm016_acender_lampiao') {
    nextStep = 'm016_descer_degrau';
  }

  return {
    world: {
      ...world,
      lastObservation: nextShelf
        ? 'O facho baixo revela a prateleira do porão com os objetos conhecidos sem apagar a penumbra.'
        : nextSteps
          ? 'A luz toca o primeiro degrau de pedra, poeira fina e umidade.'
          : world.lastObservation,
      encounter016: {
        ...enc,
        stepId: nextStep,
        lanternX: clampedX,
        lanternY: clampedY,
        stepsIlluminated: nextSteps,
        shelfIlluminated: nextShelf,
      },
    },
    audioCue: nextStep !== enc.stepId ? 'wood_creak' : 'none',
    changed: true,
  };
}

export function inspectCellarShelfItemIn016(
  world: WorldState,
  itemId: CellarShelfItemId016
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  const items = enc.inspectedShelfItems.includes(itemId)
    ? enc.inspectedShelfItems
    : [...enc.inspectedShelfItems, itemId];
  const labels: Record<CellarShelfItemId016, string> = {
    frasco_medo: 'O frasco “Medo” repousa fechado na madeira úmida da prateleira.',
    pano_manchado: 'O pano manchado da tigela de água guarda a marca escura sem vergonha.',
    faca_limpa: 'A faca pequena e limpa descansa deitada, longe do centro.',
    guardanapo_nao: 'O guardanapo escrito “Não” permanece dobrado junto à parede de pedra.',
  };
  return {
    world: {
      ...world,
      lastObservation: labels[itemId],
      encounter016: {
        ...enc,
        lanternLit: true,
        shelfIlluminated: true,
        stepId: enc.stepId === 'm016_silencio_livre' ? 'm016_silencio_livre' : 'm016_prateleira_porao',
        inspectedShelfItems: items,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function moveTableObjectIn017(
  world: WorldState,
  objectId: Portal1ObjectId017,
  x: number,
  y: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  const clampedX = Math.max(10, Math.min(90, Math.round(x)));
  const clampedY = Math.max(24, Math.min(82, Math.round(y)));
  return {
    world: {
      ...world,
      lastObservation:
        'O objeto muda de lugar na mesa — sem pontuação, sem desenho obrigatório.',
      encounter017: {
        ...enc,
        stepId:
          enc.stepId === 'm017_chegada_fileira' ? 'm017_reorganizar_mesa' : enc.stepId,
        objectPositions: {
          ...enc.objectPositions,
          [objectId]: { x: clampedX, y: clampedY },
        },
        reorganizedCount: enc.reorganizedCount + 1,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function rotateMarkedCupIn017(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  return {
    world: {
      ...world,
      lastObservation:
        'A xícara marcada gira até mostrar sua lasca antiga sem esconder nada.',
      encounter017: {
        ...enc,
        stepId:
          enc.stepId === 'm017_chegada_fileira' || enc.stepId === 'm017_reorganizar_mesa'
            ? 'm017_xicara_marcada'
            : enc.stepId,
        markedCupRotated: true,
        bodeShiftedAdultChair: true,
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function inspectSmallChairIn017(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter017;
  return {
    world: {
      ...world,
      lastObservation:
        'A Cadeira Pequena permanece imóvel e voltada para a parede — distinta da cadeira adulta vazia.',
      encounter017: {
        ...enc,
        smallChairNoticedImmobile: true,
        bodePose: 'direcionar_porta',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

// ============================================================================
// MAIN DIALOGUE ADVANCEMENT ENGINE FOR 011, 012, 013, 015, 016, 017
// ============================================================================

export function advancePortal1LateMorning(
  world: WorldState,
  episodeId: Portal1LateMorningId,
  choiceId: string
): EncounterTransitionResult {
  const step = getPortal1LateMorningStep(world, episodeId);
  if (!validateEncounterChoice(step, choiceId)) {
    return { world, audioCue: 'none', changed: false };
  }

  if (episodeId === '011') {
    const enc = world.encounter011;
    if (choiceId === 'c011_olhar_tigela') {
      return {
        world: {
          ...world,
          encounter011: { ...enc, stepId: 'm011_tigela_pano', bodePose: 'olhar_xicara' },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c011_mover_tigela') return placeWaterBowlIn011(world);
    if (choiceId === 'c011_colocar_pano') return placeCleanClothIn011(world);
    if (choiceId === 'c011_ir_espaco') {
      return {
        world: {
          ...world,
          encounter011: { ...enc, stepId: 'm011_aproximacao_espaco', bodePose: 'escuta' },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c011_aproximar_brusco') return approachAnimalAbruptlyIn011(world);
    if (choiceId === 'c011_recuar_dar_espaco') return stepBackAndGiveSpaceIn011(world);
    if (choiceId === 'c011_concluir') {
      const updated: WorldState = {
        ...world,
        encounter011: {
          ...enc,
          stepId: 'm011_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      return {
        world: concludeEpisode(updated, '011', {
          variation: enc.abruptApproachCount > 0 ? 'recuo_e_espaco' : 'espaco_imediato',
          outcomeMode: 'realized',
        }),
        audioCue: 'none',
        changed: true,
      };
    }
  }

  if (episodeId === '012') {
    const enc = world.encounter012;
    if (choiceId === 'c012_examinar_sal') {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            stepId: 'm012_tracar_limite',
            matchesLitByBode: true,
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'lamp_flicker',
        changed: true,
      };
    }
    if (choiceId === 'c012_tracar_segmento') return traceSaltSegmentIn012(world);
    if (choiceId === 'c012_mover_xicara_fronteira') return moveCupToSaltBoundaryIn012(world);
    if (choiceId === 'c012_ouvir_bode') {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            stepId: 'm012_chama_firme',
            framing: 'plano_encontro',
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c012_concluir') {
      const updated: WorldState = {
        ...world,
        encounter012: {
          ...enc,
          stepId: 'm012_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      return {
        world: concludeEpisode(updated, '012', {
          variation: 'fronteira_de_sal',
          outcomeMode: 'realized',
        }),
        audioCue: 'none',
        changed: true,
      };
    }
  }

  if (episodeId === '013') {
    const enc = world.encounter013;
    if (choiceId === 'c013_pegar_acucareiro') return startSugarActionIn013(world);
    if (choiceId === 'c013_tocar_sineta') return ringBrassBellIn013(world);
    if (choiceId === 'c013_escutar_porta') {
      return {
        world: {
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter013: {
            ...enc,
            stepId: 'm013_hoje_nao',
            voiceThanked: true,
            framing: 'plano_encontro',
            bodePose: 'direcionar_porta',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c013_pousar_acucareiro') return chooseSugarAfterNoIn013(world, 'set_down');
    if (choiceId === 'c013_usar_depois') return chooseSugarAfterNoIn013(world, 'used_later');
  }

  if (episodeId === '015') {
    const enc = world.encounter015;
    if (choiceId === 'c015_testar_corda') return testCupCordTensionIn015(world);
    if (choiceId === 'c015_cortar_corda_jogador') return cutCordWithCleanKnifeIn015(world, 'player');
    if (choiceId === 'c015_pedir_ajuda_bode') return cutCordWithCleanKnifeIn015(world, 'bode');
    if (choiceId === 'c015_mover_xicara_livre') return moveCupFreelyAfterCutIn015(world);
    if (choiceId === 'c015_concluir') {
      const updated: WorldState = {
        ...world,
        encounter015: {
          ...enc,
          stepId: 'm015_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      return {
        world: concludeEpisode(updated, '015', {
          variation: enc.cutBy === 'bode' ? 'corte_com_bode' : 'corte_direto',
          outcomeMode: 'realized',
        }),
        audioCue: 'none',
        changed: true,
      };
    }
  }

  if (episodeId === '016') {
    const enc = world.encounter016;
    if (choiceId === 'c016_acender_lampiao') return lightLanternIn016(world);
    if (choiceId === 'c016_iluminar_degrau') return moveLanternBeamIn016(world, 28, 54);
    if (choiceId === 'c016_iluminar_prateleira') return moveLanternBeamIn016(world, 72, 44);
    if (choiceId === 'c016_concluir') {
      const updated: WorldState = {
        ...world,
        portal1: {
          ...world.portal1,
          lanternLitOnStairs: true,
        },
        encounter016: {
          ...enc,
          stepId: 'm016_silencio_livre',
          conversationFinished: true,
          bodePose: 'repouso',
        },
      };
      return {
        world: concludeEpisode(updated, '016', {
          variation: 'luz_que_desce',
          outcomeMode: 'realized',
        }),
        audioCue: 'none',
        changed: true,
      };
    }
  }

  if (episodeId === '017') {
    const enc = world.encounter017;
    if (choiceId === 'c017_aproximar_mesa') {
      return {
        world: {
          ...world,
          encounter017: {
            ...enc,
            stepId: 'm017_reorganizar_mesa',
            framing: 'plano_detalhe',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c017_seguir_xicara_marcada') {
      return {
        world: {
          ...world,
          encounter017: {
            ...enc,
            stepId: 'm017_xicara_marcada',
            leftAsIsChosen: enc.reorganizedCount === 0,
            bodeShiftedAdultChair: true,
            framing: 'plano_encontro',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }
    if (choiceId === 'c017_girar_xicara_marcada') return rotateMarkedCupIn017(world);
    if (choiceId === 'c017_ouvir_voz_porta') {
      return {
        world: {
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter017: {
            ...enc,
            stepId: 'm017_cadeiras_e_voz',
            voiceHeardNotLocked: true,
            bodeShiftedAdultChair: true,
            bodePose: 'inclinacao_cabeca',
          },
        },
        audioCue: 'none',
        changed: true,
      };
    }
    if (choiceId === 'c017_concluir') {
      const nextNarrativeObjects = updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
        present: true,
        status: 'Entreaberta para o Espelho do Porão após a décima sétima manhã.',
        event: {
          episodeId: '017',
          text: 'Permaneceu entreaberta sem tranca, abrindo passagem para a Ruptura I.',
        },
      });
      const updated: WorldState = {
        ...world,
        narrativeObjects: nextNarrativeObjects,
        encounter017: {
          ...enc,
          stepId: 'm017_silencio_livre',
          conversationFinished: true,
          bodePose: 'direcionar_porta',
        },
      };
      return {
        world: concludeEpisode(updated, '017', {
          variation: enc.reorganizedCount > 0 ? 'mesa_reorganizada' : 'mesa_mantida',
          outcomeMode: 'realized',
        }),
        audioCue: 'wood_creak',
        changed: true,
      };
    }
  }

  return { world, audioCue: 'none', changed: false };
}

// ============================================================================
// SHARED MORNING UTILITY HANDLERS FOR 011, 012, 013, 015, 016, 017
// ============================================================================

function updateLateEncounter(
  world: WorldState,
  id: Portal1LateMorningId,
  updater: <T extends Encounter011State | Encounter012State | Encounter013State | Encounter015State | Encounter016State | Encounter017State>(enc: T) => T
): WorldState {
  switch (id) {
    case '011':
      return { ...world, encounter011: updater(world.encounter011) };
    case '012':
      return { ...world, encounter012: updater(world.encounter012) };
    case '013':
      return { ...world, encounter013: updater(world.encounter013) };
    case '015':
      return { ...world, encounter015: updater(world.encounter015) };
    case '016':
      return { ...world, encounter016: updater(world.encounter016) };
    case '017':
      return { ...world, encounter017: updater(world.encounter017) };
  }
}

export function setPortal1LateMorningFraming(
  world: WorldState,
  framing: CameraFraming
): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({ ...enc, framing })),
    audioCue: 'none',
    changed: true,
  };
}

export function sipCoffeeInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const cup = world.tableObjects.xicara;
  if (cup.fill < MIN_DRINKABLE_VOLUME) {
    const normalized = normalizeEmptiedCupState(world);
    return {
      world: {
        ...normalized,
        lastObservation: 'A xícara está vazia. Você pode enchê-la novamente do bule.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const report = consumeCupLiquidWithReport(cup, 0.24);
  const nextWorld = updateLateEncounter(
    {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        xicara: report.cup,
      },
      lastObservation: 'Você toma um gole morno em silêncio.',
    },
    id,
    (enc) => ({
      ...enc,
      sipsTaken: enc.sipsTaken + 1,
      sipAnimationNonce: enc.sipAnimationNonce + 1,
    })
  );
  return { world: nextWorld, audioCue: 'ceramic', changed: true };
}

export function refillCoffeeInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const baseObjects =
    world.tableObjects.bule.fill < 0.2
      ? replenishKettleFreshBrew(world.tableObjects)
      : world.tableObjects;
  const transfer = transferCoffeeFromKettleToCup(baseObjects, 0.65);
  return {
    world: {
      ...world,
      tableObjects: transfer.objects,
      lastObservation: 'O bule despeja café escuro de volta na xícara.',
    },
    audioCue: 'pour',
    changed: transfer.transferred > 0,
  };
}

export function askEverydayTopicInPortal1LateMorning(
  world: WorldState,
  topicId: string
): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const topic = PORTAL1_LATE_MORNING_EVERYDAY_TOPICS[id].find((t) => t.id === topicId);
  if (!topic) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      bodePose: topic.pose,
      activeEverydayReply: topic.reply,
      exploredEverydayTopics: enc.exploredEverydayTopics.includes(topicId)
        ? enc.exploredEverydayTopics
        : [...enc.exploredEverydayTopics, topicId],
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function enterSilenceInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      isDwellingInSilence: true,
      bodePose: 'repouso',
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function exitSilenceInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  return {
    world: updateLateEncounter(world, id, (enc) => ({
      ...enc,
      isDwellingInSilence: false,
    })),
    audioCue: 'none',
    changed: true,
  };
}

export function cycleBodeIdleInPortal1LateMorning(world: WorldState): EncounterTransitionResult {
  const id = world.dramaturgia.activeEpisodeId;
  if (!isPortal1LateMorningId(id)) return { world, audioCue: 'none', changed: false };
  const poses: BodePose[] = ['repouso', 'olhar_xicara', 'escuta', 'direcionar_porta'];
  return {
    world: updateLateEncounter(world, id, (enc) => {
      const idx = poses.indexOf(enc.bodeIdleBehavior ?? enc.bodePose);
      return {
        ...enc,
        bodeIdleBehavior: poses[(idx + 1) % poses.length],
      };
    }),
    audioCue: 'none',
    changed: true,
  };
}
