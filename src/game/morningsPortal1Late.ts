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
  Encounter016DescentView,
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
  xicara_marcada: { x: 14, y: 54 },
  faca_limpa: { x: 28, y: 54 },
  guardanapo_nao: { x: 43, y: 54 },
  tigela_agua: { x: 58, y: 54 },
  lampiao: { x: 73, y: 54 },
  sal: { x: 86, y: 54 },
};

// ============================================================================
// SPATIAL TARGET ZONES & GEOMETRY HELPERS (011, 012, 015, 016)
// ============================================================================

export function isValidDoorZone011(pos: { x: number; y: number }): boolean {
  return pos.x >= 10 && pos.x <= 54 && pos.y >= 46 && pos.y <= 94;
}

export function isValidClothZone011(
  pos: { x: number; y: number },
  enc: Pick<Encounter011State, 'bowlPlacedNearDoor' | 'bowlPos'>
): boolean {
  const nearDoor = pos.x >= 14 && pos.x <= 64 && pos.y >= 48 && pos.y <= 94;
  if (nearDoor) return true;
  if (enc.bowlPlacedNearDoor && enc.bowlPos) {
    const dx = pos.x - enc.bowlPos.x;
    const dy = pos.y - enc.bowlPos.y;
    return Math.hypot(dx, dy) <= 22;
  }
  return false;
}

export const SALT_BOUNDARY_X_012 = 54;

export const CORD_ANCHOR_015 = { x: 74, y: 42 } as const;
export const CORD_MAX_LENGTH_015 = 42;

export function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  return Math.hypot(px - projX, py - projY);
}

export function isKnifeOnCordZone015(
  knifePos: { x: number; y: number },
  cupPos: { x: number; y: number }
): boolean {
  const dist = distancePointToSegment(
    knifePos.x,
    knifePos.y,
    cupPos.x,
    cupPos.y,
    CORD_ANCHOR_015.x,
    CORD_ANCHOR_015.y
  );
  // Must be on the cord fiber itself — not touching the cup rim or chair leg directly
  const distToCup = Math.hypot(knifePos.x - cupPos.x, knifePos.y - cupPos.y);
  const distToAnchor = Math.hypot(knifePos.x - CORD_ANCHOR_015.x, knifePos.y - CORD_ANCHOR_015.y);
  return dist <= 13 && distToCup >= 6 && distToAnchor >= 6;
}

export interface RectRegion2D {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const STEPS_REGION_016: RectRegion2D = {
  xMin: 14,
  xMax: 56,
  yMin: 44,
  yMax: 94,
};

export const SHELF_REGION_016: RectRegion2D = {
  xMin: 58,
  xMax: 95,
  yMin: 24,
  yMax: 68,
};

export const SHELF_ITEM_POSITIONS_016: Record<CellarShelfItemId016, { x: number; y: number }> = {
  frasco_medo: { x: 66, y: 44 },
  pano_manchado: { x: 74, y: 46 },
  faca_limpa: { x: 82, y: 46 },
  guardanapo_nao: { x: 89, y: 44 },
};

export function isPointInRegion2D(x: number, y: number, region: RectRegion2D): boolean {
  return x >= region.xMin && x <= region.xMax && y >= region.yMin && y <= region.yMax;
}

export function isShelfItemIlluminated016(
  enc: Pick<Encounter016State, 'lanternLit' | 'descentView' | 'lanternX' | 'lanternY' | 'shelfIlluminated'>,
  itemId: CellarShelfItemId016
): boolean {
  if (!enc.lanternLit) return false;
  if ((enc.descentView ?? 'table') !== 'cellar_steps') return false;
  const pos = SHELF_ITEM_POSITIONS_016[itemId];
  const dist = Math.hypot(enc.lanternX - pos.x, enc.lanternY - pos.y);
  return dist <= 26 || (enc.shelfIlluminated && isPointInRegion2D(enc.lanternX, enc.lanternY, SHELF_REGION_016));
}

// ============================================================================
// INITIAL STATES FOR PORTAL I LATE MORNINGS (011, 012, 013, 015, 016, 017)
// ============================================================================

export function createInitialEncounter011State(): Encounter011State {
  return {
    stepId: 'm011_chegada_marcas',
    framing: 'plano_encontro',
    bodePose: 'direcionar_porta',
    bodeIdleBehavior: null,
    isDwellingInSilence: false,
    bowlPlacedNearDoor: false,
    clothPlacedBesideBowl: false,
    abruptApproachCount: 0,
    gaveSpace: false,
    animalState: 'watching',
    doorPerspectiveActive: false,
    waterLevel: 1,
    bowlPos: { x: 40, y: 74 },
    clothPos: { x: 56, y: 76 },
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
    // Salt boundary already exists over the table on arrival (Item 3 — zero mandatory 4-click bar)
    saltSegmentsTraced: 4,
    cupStoppedAtBoundary: false,
    flameStabilized: false,
    matchesLitByBode: false,
    voiceSpokeCalmly: false,
    cupPositionX: 28,
    cupOscillationNonce: 0,
    optionalSaltSprinkles: 0,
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
    sugarSpoonLifted: false,
    bellRingNonce: 0,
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
    cupX: 38,
    cupY: 58,
    knifePos: { x: 64, y: 74 },
    bodeKnifeStage: 'on_table',
    cordStretchIntensity: 0,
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
    lanternX: 46,
    lanternY: 62,
    descentView: 'table',
    stepsDescended: 0,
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
    bodeKnifePushedAside: false,
    bodeCupNudgedOutOfLine: false,
    adultChairOffsetX: 0,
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
// BEAT VIEWS (MANUSCRIPT-FAITHFUL LITERARY VOICES — ZERO GAMEPLAY INSTRUCTIONS FROM BODE)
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
          'Três marcas secas e escuras repousam nas tábuas junto à porta baixa entreaberta.',
          'Na fresta, dois olhos claros e a ponta de uma pata observam a sala sem rosnar.',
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
          ? [
              'Deixe a água onde está.',
              'Quem sangra desconfia mais da pressa do que da sede.',
            ]
          : [
              'Sobre a madeira repousam uma tigela rasa de água limpa e um pano dobrado.',
              enc.bowlPlacedNearDoor
                ? 'A tigela já espera perto da soleira baixa; o pano limpo ainda está sobre a mesa.'
                : 'A fresta baixa permanece quieta do outro lado da sala.',
            ],
        bodePose: ready ? 'inclinacao_cabeca' : 'olhar_xicara',
        framing: 'plano_encontro',
        choices: ready
          ? [
              {
                id: 'c011_ir_espaco',
                label: 'Observar a abertura em silêncio',
              },
            ]
          : [
              ...(enc.bowlPlacedNearDoor
                ? []
                : [
                    {
                      id: 'c011_mover_tigela',
                      label: 'Levar a tigela de água para perto da fresta' as const,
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
                'Deixe a água onde está.',
                'Quando você avança depressa, ele volta para o escuro sem precisar rosnar.',
              ]
            : [
                'Na soleira úmida, o animal mede em silêncio a distância entre você e a tigela.',
                'A água quieta reflete um fio de luz da sala.',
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
                  label: 'Aproximar-se depressa da fresta' as const,
                },
              ]
            : []),
        ],
        isFreeLingering: false,
      };

    case 'm011_animal_bebe': {
      const drinkingNow = enc.animalState === 'drinking';
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: drinkingNow ? 'O Bode' : null,
        lines: drinkingNow
          ? [
              'Pare de negar água ao que tentou manter você vivo.',
              'Deixe a água onde está.',
            ]
          : [
              'Quando o salão sossega, o animal fareja a borda da cerâmica e inclina a cabeça até a superfície.',
              'A água ondula devagar enquanto ele bebe por conta própria.',
            ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c011_concluir',
            label: 'Permanecer à mesa sem apressar nada',
          },
        ],
        isFreeLingering: false,
      };
    }

    case 'm011_silencio_livre':
    default:
      return {
        stepId: 'm011_silencio_livre',
        beatKind: 'contemplative_observation',
        speaker: 'O Bode',
        lines: [
          enc.activeEverydayReply ??
            'A tigela ficou pela metade junto à soleira. A respiração atrás da porta segue calma.',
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
          'Um fio fino de sal já atravessa a mesa entre a sua xícara e a cadeira vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_examinar_sal',
            label: 'Observar a linha de sal sobre o carvalho',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_tracar_limite':
      return {
        stepId: enc.stepId,
        beatKind: 'material_action',
        speaker: null,
        lines: [
          'O contorno de sal demarca a borda em torno da vela sem fechar a porta nem expulsar ninguém.',
          'A xícara repousa deste lado do risco branco, sob a luz que ainda vacila.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c012_mover_xicara_fronteira',
            label: 'Deslizar a xícara até a linha de sal',
          },
        ],
        isFreeLingering: false,
      };

    case 'm012_xicara_fronteira':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'A porcelana detém-se rente ao sal; o café oscila um instante e a chama da vela sobe reta.',
          'Atrás da passagem ainda aberta, a voz volta sem gritar: “Eu disse para parar.” “Eu avisei.”',
        ],
        bodePose: 'escuta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c012_ouvir_bode',
            label: 'Escutar o Bode diante da chama firme',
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
          'Quando o contorno é nítido antes do estrago, o fogo ilumina sem devorar a casa.',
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
          'Sobre a mesa repousam a sineta de latão, o açucareiro e um guardanapo dobrado onde se lê uma só palavra: “Não”.',
          'A manhã parece comum até a mão se estender no gesto automático de sempre.',
        ],
        bodePose: 'repouso',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pegar_acucareiro',
            label: 'Alcançar o açucareiro no gesto habitual',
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
          'A colher sobe com açúcar no meio do movimento costumeiro.',
          'Ao alcance da outra mão, a sineta de latão espera em repouso sobre a madeira.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c013_tocar_sineta',
            label: 'Tocar a sineta de latão no meio do gesto',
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
          'Para ouvir um não antes de justificá-lo.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_escutar_porta',
            label: 'Permanecer no silêncio que a sineta abriu',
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
          'Depois de um instante leve, a voz agradece baixo por não ter precisado explicar o porquê.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c013_pousar_acucareiro',
            label: 'Pousar o açucareiro e deixar o café puro',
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
          'Sobre a madeira repousa uma faca pequena e limpa. Atrás da porta, a voz pede um corte.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_testar_corda',
            label: 'Puxar a xícara pela mesa',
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
          'Ferramenta na mesa. Não trono no centro.',
          'Não se destrói a cadeira para soltar a alça.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c015_cortar_corda_jogador',
            label: 'Usar a faca limpa sobre o ponto tenso da corda',
          },
          {
            id: 'c015_pedir_ajuda_bode',
            label: 'Pedir ao Bode que corte a corda',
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
            : 'A lâmina pequena separa as fibras tensas sem ferir a madeira nem ninguém.',
          'As duas pontas caem frouxas sobre a mesa. A cadeira vazia continua inteira no lugar, mas não retém mais a porcelana.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c015_mover_xicara_livre',
            label: 'Deslizar a xícara solta pela madeira',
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
          'Ferramenta na mesa. Não trono no centro.',
          'Quando o nó se parte limpo, a lâmina volta a descansar guardada.',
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
  const inCellar = (enc.descentView ?? 'table') === 'cellar_steps';
  switch (enc.stepId) {
    case 'm016_chegada_lampiao':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: null,
        lines: [
          'Um lampião de latão apagado repousa sobre a madeira. Ao fundo, a porta do porão está entreaberta.',
          'O escuro lá embaixo não pede conquista — apenas olhos dispostos a enxergar o que já existe.',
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
          'Mostrando sem mentir.',
          'A luz curta não inventa claridade onde ainda existe pedra úmida.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_iluminar_degrau',
            label: 'Descer o primeiro degrau com o lampião aceso',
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
          'A chama baixa ilumina o primeiro degrau de pedra, a poeira fina e a umidade escura descendo para o silêncio.',
          'Na parede de pedra à direita, uma prateleira de madeira aguarda no limite do círculo de luz.',
        ],
        bodePose: 'direcionar_porta',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_iluminar_prateleira',
            label: 'Aproximar o lampião da prateleira na parede',
          },
        ],
        isFreeLingering: false,
      };

    case 'm016_prateleira_porao':
      return {
        stepId: enc.stepId,
        beatKind: 'reading_advance',
        speaker: inCellar ? null : 'O Bode',
        lines: inCellar
          ? [
              'Na luz morna surgem o frasco “Medo”, o pano manchado, a faca limpa e o guardanapo “Não”.',
              'Nada ali ataca; os degraus de volta à mesa permanecem livres atrás de você.',
            ]
          : [
              'Conseguir descer sem cuspir em si mesmo.',
              'Mostrando sem mentir.',
            ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c016_concluir',
            label: inCellar ? 'Subir de volta à mesa com o lampião aceso' : 'Permanecer à mesa com a luz baixa',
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
            'Conseguir descer sem cuspir em si mesmo. O lampião segue aceso em fogo baixo.',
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
          'Sobre a mesa, os vestígios das manhãs anteriores estão dispostos numa fileira rígida e simétrica.',
          'A xícara marcada oculta a lasca para longe. Junto à parede, a Cadeira Pequena permanece voltada para a madeira — distinta da cadeira adulta vazia.',
        ],
        bodePose: 'olhar_xicara',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_aproximar_mesa',
            label: 'Observar os objetos alinhados sobre a mesa',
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
            ? 'A fileira desfez-se sem medida nem nota.'
            : 'Os objetos podem ficar onde estão ou mudar de lugar — nenhuma disposição aqui é prova.',
          'Ordem rígida costuma parecer paz apenas para quem ainda teme o quarto escuro.',
        ],
        bodePose: 'escuta',
        framing: 'plano_detalhe',
        choices: [
          {
            id: 'c017_seguir_xicara_marcada',
            label:
              enc.reorganizedCount > 0
                ? 'Voltar os olhos para a xícara marcada'
                : 'Deixar a mesa como está e olhar a xícara marcada',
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
            ? 'Girada para a luz, a xícara marcada exibe a lasca antiga sem esconder nada.'
            : 'O Bode afasta a faca pequena para a borda e desloca um pouco a cadeira adulta vazia, desfazendo a rigidez da linha.',
          'Junto à parede, a Cadeira Pequena não se move um centímetro.',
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
          'Você ainda pensa em grade ou abandono.',
          'Atrás da cadeira adulta, a porta permanece entreaberta sem tranca. O Espelho do Porão aguarda lá embaixo.',
        ],
        bodePose: 'inclinacao_cabeca',
        framing: 'plano_encontro',
        choices: [
          {
            id: 'c017_concluir',
            label: 'Encerrar a mesa diante da passagem aberta',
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
// DIRECT TACTILE MANIPULATION ACTIONS (REAL TARGET VALIDATION & NO SHORTCUTS)
// ============================================================================

export function toggleDoorPerspectiveIn011(
  world: WorldState,
  active: boolean
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (Boolean(enc.doorPerspectiveActive) === active) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation: active
        ? 'Você se abaixa à altura da porta baixa entreaberta.'
        : 'Você retorna ao campo da mesa.',
      encounter011: {
        ...enc,
        doorPerspectiveActive: active,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

export function placeWaterBowlIn011(
  world: WorldState,
  dropPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (dropPos) {
    const clamped = {
      x: Math.max(8, Math.min(92, Math.round(dropPos.x))),
      y: Math.max(20, Math.min(90, Math.round(dropPos.y))),
    };
    if (!isValidDoorZone011(clamped)) {
      return {
        world: {
          ...world,
          lastObservation:
            'A tigela ficou longe da fresta. O animal só alcança a água junto à soleira baixa.',
          encounter011: {
            ...enc,
            bowlPos: clamped,
          },
        },
        audioCue: 'ceramic',
        changed: false,
      };
    }
    const nextStep =
      enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
    return {
      world: {
        ...world,
        lastObservation: 'A tigela de água limpa repousa quieta junto à fresta da porta baixa.',
        encounter011: {
          ...enc,
          stepId: nextStep,
          bowlPlacedNearDoor: true,
          bowlPos: clamped,
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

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
        bowlPos: { x: 32, y: 74 },
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function placeCleanClothIn011(
  world: WorldState,
  dropPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (dropPos) {
    const clamped = {
      x: Math.max(8, Math.min(92, Math.round(dropPos.x))),
      y: Math.max(20, Math.min(90, Math.round(dropPos.y))),
    };
    if (!isValidClothZone011(clamped, enc)) {
      return {
        world: {
          ...world,
          lastObservation:
            'O pano limpo ficou afastado da tigela. Pouse-o ao alcance da soleira.',
          encounter011: {
            ...enc,
            clothPos: clamped,
          },
        },
        audioCue: 'cloth',
        changed: false,
      };
    }
    const nextStep =
      enc.stepId === 'm011_chegada_marcas' ? 'm011_tigela_pano' : enc.stepId;
    return {
      world: {
        ...world,
        lastObservation: 'O pano limpo repousa dobrado ao lado da tigela de água, sem pressão.',
        encounter011: {
          ...enc,
          stepId: nextStep,
          clothPlacedBesideBowl: true,
          clothPos: clamped,
        },
      },
      audioCue: 'cloth',
      changed: true,
    };
  }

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
        clothPos: { x: 46, y: 77 },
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
        'Ao passo brusco, a pata e os olhos recuam para dentro da sombra — sem punição, apenas lembrando a distância.',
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
  // Item 2: NEVER auto-place bowl or cloth if the player has not actually placed them near the door!
  if (!enc.bowlPlacedNearDoor || !enc.clothPlacedBesideBowl) {
    return {
      world: {
        ...world,
        lastObservation:
          'A tigela de água e o pano limpo ainda precisam ser deixados junto à soleira antes de recuar.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'Você recua e senta-se com o café. O animal aproxima o focinho da borda úmida da tigela.',
      encounter011: {
        ...enc,
        stepId: 'm011_animal_bebe',
        gaveSpace: true,
        doorPerspectiveActive: true,
        animalState: 'sniffing',
        waterLevel: enc.waterLevel ?? 1,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'ceramic',
    changed: true,
  };
}

export function advanceAnimalDrinkingIn011(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '011') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter011;
  if (!enc.gaveSpace || enc.animalState !== 'sniffing') {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      lastObservation:
        'A superfície da água ondula devagar. O animal bebe metade da tigela por conta própria.',
      encounter011: {
        ...enc,
        animalState: 'drinking',
        waterLevel: 0.54,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'pour',
    changed: true,
  };
}

export function traceSaltSegmentIn012(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  // Optional non-mandatory sprinkle over the already-existing salt boundary (never a required 4-step gate)
  const nextSprinkles = (enc.optionalSaltSprinkles ?? 0) + 1;
  return {
    world: {
      ...world,
      lastObservation:
        'Alguns grãos extras de sal assentam sobre o risco já existente na madeira.',
      encounter012: {
        ...enc,
        saltSegmentsTraced: 4,
        optionalSaltSprinkles: nextSprinkles,
        matchesLitByBode: true,
      },
    },
    audioCue: 'cloth',
    changed: true,
  };
}

export function moveCupToSaltBoundaryIn012(
  world: WorldState,
  targetX?: number
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '012') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter012;
  if (typeof targetX === 'number') {
    const clampedX = Math.max(16, Math.min(SALT_BOUNDARY_X_012 - 3, Math.round(targetX)));
    if (targetX < SALT_BOUNDARY_X_012 - 8) {
      return {
        world: {
          ...world,
          encounter012: {
            ...enc,
            cupPositionX: clampedX,
          },
        },
        audioCue: 'none',
        changed: false,
      };
    }
    return {
      world: {
        ...world,
        portal1: {
          ...world.portal1,
          saltRingDrawn: true,
        },
        lastObservation:
          'A xícara detém-se rente ao sal. O café oscila leve, a chama firma-se e a voz atrás da porta respira em calma.',
        encounter012: {
          ...enc,
          stepId:
            enc.stepId === 'm012_silencio_livre' ? 'm012_silencio_livre' : 'm012_xicara_fronteira',
          cupPositionX: SALT_BOUNDARY_X_012 - 3,
          cupOscillationNonce: (enc.cupOscillationNonce ?? 0) + 1,
          cupStoppedAtBoundary: true,
          flameStabilized: true,
          matchesLitByBode: true,
          voiceSpokeCalmly: true,
          bodePose: 'escuta',
        },
      },
      audioCue: 'ceramic',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        saltRingDrawn: true,
      },
      lastObservation:
        'A xícara detém-se rente ao sal. A chama da vela firma-se e a voz atrás da porta respira em calma.',
      encounter012: {
        ...enc,
        stepId:
          enc.stepId === 'm012_silencio_livre' ? 'm012_silencio_livre' : 'm012_xicara_fronteira',
        cupPositionX: SALT_BOUNDARY_X_012 - 3,
        cupOscillationNonce: (enc.cupOscillationNonce ?? 0) + 1,
        cupStoppedAtBoundary: true,
        flameStabilized: true,
        matchesLitByBode: true,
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
      lastObservation: 'A colher sobe do açucareiro no meio do gesto habitual.',
      encounter013: {
        ...enc,
        stepId:
          enc.stepId === 'm013_chegada_acucareiro' ? 'm013_gesto_interrompido' : enc.stepId,
        sugarActionStarted: true,
        sugarSpoonLifted: true,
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
      portal1: {
        ...world.portal1,
        rangNoBell: true,
      },
      lastObservation: 'A sineta de latão ressoa nítida e suspende a colher no ar.',
      encounter013: {
        ...enc,
        stepId:
          enc.stepId === 'm013_silencio_livre' ? 'm013_silencio_livre' : 'm013_silencio_sineta',
        sugarActionStarted: true,
        sugarSpoonLifted: true,
        bellRung: true,
        bellRingNonce: (enc.bellRingNonce ?? 0) + 1,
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
      sugarSpoonLifted: false,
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

export function testCupCordTensionIn015(
  world: WorldState,
  dragPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return moveCupFreelyAfterCutIn015(world, dragPos);

  if (dragPos) {
    const dx = dragPos.x - CORD_ANCHOR_015.x;
    const dy = dragPos.y - CORD_ANCHOR_015.y;
    const rawDist = Math.hypot(dx, dy);
    const scale = rawDist > CORD_MAX_LENGTH_015 ? CORD_MAX_LENGTH_015 / rawDist : 1;
    const clampedX = Math.max(14, Math.min(72, Math.round(CORD_ANCHOR_015.x + dx * scale)));
    const clampedY = Math.max(38, Math.min(82, Math.round(CORD_ANCHOR_015.y + dy * scale)));
    const taut = rawDist >= CORD_MAX_LENGTH_015 - 3;
    const intensity = Math.max(0, Math.min(1, (rawDist - 22) / (CORD_MAX_LENGTH_015 - 22)));
    if (!taut) {
      return {
        world: {
          ...world,
          encounter015: {
            ...enc,
            cupX: clampedX,
            cupY: clampedY,
            cordStretchIntensity: Number(intensity.toFixed(2)),
          },
        },
        audioCue: 'none',
        changed: false,
      };
    }
    return {
      world: {
        ...world,
        lastObservation: 'A corda estica no limite e prende a xícara à perna da cadeira adulta vazia.',
        encounter015: {
          ...enc,
          stepId: 'm015_tensao_corda',
          pullTestedAgainstCord: true,
          cupX: clampedX,
          cupY: clampedY,
          cordStretchIntensity: 1,
          bodePose: 'inclinacao_cabeca',
        },
      },
      audioCue: 'wood_creak',
      changed: true,
    };
  }

  return {
    world: {
      ...world,
      lastObservation: 'A corda áspera estica e retém a xícara junto à perna da cadeira adulta vazia.',
      encounter015: {
        ...enc,
        stepId: 'm015_tensao_corda',
        pullTestedAgainstCord: true,
        cupX: 32,
        cupY: 58,
        cordStretchIntensity: 1,
        bodePose: 'inclinacao_cabeca',
      },
    },
    audioCue: 'wood_creak',
    changed: true,
  };
}

export function cutCordWithCleanKnifeIn015(
  world: WorldState,
  actor: 'player' | 'bode',
  knifeDropPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (enc.cordCut) return { world, audioCue: 'none', changed: false };

  if (actor === 'player' && knifeDropPos) {
    const clampedKnife = {
      x: Math.max(10, Math.min(90, Math.round(knifeDropPos.x))),
      y: Math.max(20, Math.min(88, Math.round(knifeDropPos.y))),
    };
    const cupPos = { x: enc.cupX ?? 36, y: enc.cupY ?? 58 };
    if (!isKnifeOnCordZone015(clampedKnife, cupPos)) {
      return {
        world: {
          ...world,
          lastObservation:
            'A lâmina pequena pousou fora da fibra. Leve o fio da faca ao trecho tenso da corda.',
          encounter015: {
            ...enc,
            knifePos: clampedKnife,
          },
        },
        audioCue: 'ceramic',
        changed: false,
      };
    }
  }

  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        ropeCut: true,
      },
      lastObservation:
        actor === 'bode'
          ? 'O Bode segura a faca limpa sobre o ponto exato da corda e separa as fibras.'
          : 'A faca limpa parte as fibras tensas no ponto da corda sem arranhar a madeira.',
      encounter015: {
        ...enc,
        stepId: 'm015_corte_limpo',
        pullTestedAgainstCord: true,
        cordCut: true,
        cutBy: actor,
        cordStretchIntensity: 0,
        knifePos: knifeDropPos
          ? {
              x: Math.max(10, Math.min(90, Math.round(knifeDropPos.x))),
              y: Math.max(20, Math.min(88, Math.round(knifeDropPos.y))),
            }
          : { x: 54, y: 50 },
        bodeKnifeStage: 'cleaning',
        bodePose: 'olhar_xicara',
      },
    },
    audioCue: 'silver',
    changed: true,
  };
}

export function moveCupFreelyAfterCutIn015(
  world: WorldState,
  targetPos?: { x: number; y: number }
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '015') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter015;
  if (!enc.cordCut) return testCupCordTensionIn015(world, targetPos);
  const nextX = targetPos ? Math.max(14, Math.min(84, Math.round(targetPos.x))) : 24;
  const nextY = targetPos ? Math.max(36, Math.min(82, Math.round(targetPos.y))) : 62;
  return {
    world: {
      ...world,
      lastObservation:
        'A xícara desliza livremente pela madeira. O Bode limpa e guarda a faca pequena.',
      encounter015: {
        ...enc,
        stepId:
          enc.stepId === 'm015_silencio_livre' ? 'm015_silencio_livre' : 'm015_xicara_livre',
        cupX: nextX,
        cupY: nextY,
        cupMovedFreelyAfterCut: true,
        bodePutKnifeAway: true,
        bodeKnifeStage: 'put_away',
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

export function setCellarDescentViewIn016(
  world: WorldState,
  view: Encounter016DescentView
): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '016') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = world.encounter016;
  if (view === 'cellar_steps' && !enc.lanternLit) {
    return {
      world: {
        ...world,
        lastObservation: 'Acenda o lampião de latão antes de descer os degraus de pedra.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
  const nextStepsDescended: 0 | 1 | 2 =
    view === 'cellar_steps'
      ? ((Math.max(enc.stepsDescended ?? 0, 1)) as 0 | 1 | 2)
      : (enc.stepsDescended ?? 0);
  return {
    world: {
      ...world,
      lastObservation:
        view === 'cellar_steps'
          ? 'Você desce os primeiros degraus de pedra úmida carregando a luz baixa.'
          : view === 'door_threshold'
            ? 'Na soleira da porta entreaberta, o ar fresco do porão sobe devagar.'
            : 'Você retorna à mesa do salão com o lampião ainda aceso.',
      encounter016: {
        ...enc,
        descentView: view,
        stepsDescended: nextStepsDescended,
        lanternX: view === 'cellar_steps' ? (enc.stepsIlluminated ? enc.lanternX : 36) : enc.lanternX,
        lanternY: view === 'cellar_steps' ? (enc.stepsIlluminated ? enc.lanternY : 64) : enc.lanternY,
      },
    },
    audioCue: 'wood_creak',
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
  // Item 8: NEVER silently auto-light the lantern when dragging an unlit lantern!
  if (!enc.lanternLit) {
    return {
      world: {
        ...world,
        lastObservation: 'O lampião ainda está apagado sobre a madeira.',
      },
      audioCue: 'none',
      changed: false,
    };
  }

  const clampedX = Math.max(8, Math.min(92, Math.round(x)));
  const clampedY = Math.max(12, Math.min(90, Math.round(y)));
  // Real 2D spatial hit-testing against cellar stone steps & right-wall wooden shelf
  const hitSteps = isPointInRegion2D(clampedX, clampedY, STEPS_REGION_016);
  const hitShelf = isPointInRegion2D(clampedX, clampedY, SHELF_REGION_016);
  const nextSteps = enc.stepsIlluminated || hitSteps;
  const nextShelf = enc.shelfIlluminated || hitShelf;
  const nextDescentView: Encounter016DescentView = 'cellar_steps';
  const nextStepsDescended: 0 | 1 | 2 = nextShelf ? 2 : nextSteps ? 1 : (enc.stepsDescended ?? 1);

  let nextStep = enc.stepId;
  if (nextSteps && nextShelf && enc.stepId !== 'm016_silencio_livre') {
    nextStep = 'm016_prateleira_porao';
  } else if (nextSteps && enc.stepId === 'm016_acender_lampiao') {
    nextStep = 'm016_descer_degrau';
  }

  return {
    world: {
      ...world,
      lastObservation: hitShelf
        ? 'O facho baixo alcança a prateleira de madeira na parede úmida do porão.'
        : hitSteps
          ? 'A luz morna toca o primeiro degrau de pedra, poeira fina e umidade.'
          : world.lastObservation,
      encounter016: {
        ...enc,
        stepId: nextStep,
        descentView: nextDescentView,
        stepsDescended: nextStepsDescended,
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
  // Item 8: Strictly refuse inspection if lantern is unlit, player is not in cellar view, or beam does not illuminate the shelf/item!
  if (!isShelfItemIlluminated016(enc, itemId)) {
    return {
      world: {
        ...world,
        lastObservation: !enc.lanternLit
          ? 'Sem acender o lampião, a prateleira do porão permanece no escuro.'
          : 'Aproxime o facho do lampião até a prateleira de madeira para distinguir o objeto.',
      },
      audioCue: 'none',
      changed: false,
    };
  }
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
        stepId:
          enc.stepId === 'm016_silencio_livre' ? 'm016_silencio_livre' : 'm016_prateleira_porao',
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
  const clampedY = Math.max(24, Math.min(84, Math.round(y)));
  return {
    world: {
      ...world,
      portal1: {
        ...world.portal1,
        tableReorganizedFreely: true,
      },
      lastObservation:
        'O objeto muda de lugar na madeira — sem pontuação, sem desenho obrigatório.',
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

/**
 * Applies Bode's canonical one-shot physical interventions in Cup 017 (Item 9):
 * pushes the small clean knife gently aside, nudges the marked cup slightly out of the rigid row,
 * and shifts the empty adult chair — executed ONCE and never replayed on re-render.
 */
function applyBodeOneShotActions017(enc: Encounter017State): Encounter017State {
  const nextPositions = { ...enc.objectPositions };
  let bodeKnifePushedAside = Boolean(enc.bodeKnifePushedAside);
  let bodeCupNudgedOutOfLine = Boolean(enc.bodeCupNudgedOutOfLine);
  let bodeShiftedAdultChair = enc.bodeShiftedAdultChair;
  let adultChairOffsetX = enc.adultChairOffsetX ?? 0;

  if (!bodeKnifePushedAside) {
    nextPositions.faca_limpa = { x: 84, y: 76 };
    bodeKnifePushedAside = true;
  }
  if (!bodeCupNudgedOutOfLine) {
    const curCup = nextPositions.xicara_marcada;
    nextPositions.xicara_marcada = {
      x: Math.max(14, Math.min(82, curCup.x + 5)),
      y: Math.max(30, Math.min(76, curCup.y - 10)),
    };
    bodeCupNudgedOutOfLine = true;
  }
  if (!bodeShiftedAdultChair) {
    bodeShiftedAdultChair = true;
    adultChairOffsetX = 22;
  }

  return {
    ...enc,
    objectPositions: nextPositions,
    bodeKnifePushedAside,
    bodeCupNudgedOutOfLine,
    bodeShiftedAdultChair,
    adultChairOffsetX,
  };
}

export function rotateMarkedCupIn017(world: WorldState): EncounterTransitionResult {
  if (world.dramaturgia.activeEpisodeId !== '017') {
    return { world, audioCue: 'none', changed: false };
  }
  const enc = applyBodeOneShotActions017(world.encounter017);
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
          encounter011: {
            ...enc,
            stepId: 'm011_aproximacao_espaco',
            doorPerspectiveActive: true,
            bodePose: 'escuta',
          },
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
          animalState: 'drinking',
          waterLevel: Math.min(enc.waterLevel ?? 1, 0.54),
          doorPerspectiveActive: false,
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
    if (choiceId === 'c016_iluminar_degrau') return moveLanternBeamIn016(world, 34, 62);
    if (choiceId === 'c016_iluminar_prateleira') return moveLanternBeamIn016(world, 74, 46);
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
          descentView: 'table',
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
      const afterBode = applyBodeOneShotActions017(enc);
      return {
        world: {
          ...world,
          encounter017: {
            ...afterBode,
            stepId: 'm017_xicara_marcada',
            leftAsIsChosen: enc.reorganizedCount === 0,
            framing: 'plano_encontro',
          },
        },
        audioCue: 'wood_creak',
        changed: true,
      };
    }
    if (choiceId === 'c017_girar_xicara_marcada') return rotateMarkedCupIn017(world);
    if (choiceId === 'c017_ouvir_voz_porta') {
      const afterBode = applyBodeOneShotActions017(enc);
      return {
        world: {
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter017: {
            ...afterBode,
            stepId: 'm017_cadeiras_e_voz',
            voiceHeardNotLocked: true,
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
