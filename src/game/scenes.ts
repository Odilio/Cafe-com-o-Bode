import {
  canEnterRuptura1Chamber,
  concludeEpisode,
  enterEpisode,
  getEpisode,
  getNextEpisodeId,
  hasEpisodeLegitimateClosure,
  isEpisodeLegitimatelyConcludable,
} from './dramaturgia';
export { canEnterRuptura1Chamber };
import { advanceEncounter001, getEncounter001Step } from './encounter001';
import {
  advanceEncounter002,
  advanceEncounter003,
  createInitialEncounter002State,
  createInitialEncounter003State,
  createInitialEncounter014State,
  getEncounter002Step,
  getEncounter003Step,
  isIntactRimOriented,
} from './mornings';
import {
  advancePortal1Morning,
  createInitialEncounter004State,
  createInitialEncounter005State,
  createInitialEncounter006State,
  createInitialEncounter007State,
  createInitialEncounter008State,
  createInitialEncounter009State,
  createInitialEncounter010State,
  getObservantChoiceForPortal1Morning,
  getPortal1MorningStep,
  isPortal1MorningId,
} from './morningsPortal1';
import {
  createInitialEncounter011State,
  createInitialEncounter012State,
  createInitialEncounter013State,
  createInitialEncounter015State,
  createInitialEncounter016State,
  createInitialEncounter017State,
  isPortal1LateMorningId,
} from './morningsPortal1Late';
import { updateNarrativeObject } from './narrativeObjects';
import { createCoffeeDrink, createInitialTableObjects, evaluateTableSimulation } from './simulation';
import {
  CameraFraming,
  ContemplativeBeat,
  EpisodeId,
  JarId,
  PerspectiveId,
  SceneActionResult,
  WorldState,
} from './types';

export interface ApothecaryJarDefinition {
  id: JarId;
  initialLabel: string;
  finalLabel: string;
  contentsHint: string;
  sensoryText: string;
  triggersChalkMedo?: boolean;
}

export const APOTHECARY_JARS_003: readonly ApothecaryJarDefinition[] = [
  {
    id: 'cinza_umida',
    initialLabel: 'Frasco I (sem rótulo)',
    finalLabel: 'Cinza Úmida',
    contentsHint: 'Cheiro de chuva sobre pedra antiga.',
    sensoryText:
      'Ao destampar o primeiro frasco, sobe um cheiro mineral de chuva sobre pedra antiga — não é isto que aperta o peito.',
  },
  {
    id: 'raiz_fria',
    initialLabel: 'Frasco II (sem rótulo)',
    finalLabel: 'Raiz Fria',
    contentsHint: 'Terra escura e silêncio de inverno.',
    sensoryText:
      'O segundo frasco guarda terra fria e raízes secas. Um tremor baixo percorre a madeira da bancada e se aquieta.',
  },
  {
    id: 'medo_escuro',
    initialLabel: 'Frasco III (sem rótulo)',
    finalLabel: 'Medo',
    contentsHint: 'Frio súbito no ar; algo sem nome vibra no vidro escuro.',
    sensoryText:
      'Assim que a rolha cede, o ar esfria ao redor da bancada. No quadro negro atrás do balcão, letras brancas de giz se formam sozinhas: “MEDO”.',
    triggersChalkMedo: true,
  },
  {
    id: 'cedro_antigo',
    initialLabel: 'Frasco IV (sem rótulo)',
    finalLabel: 'Cedro Antigo',
    contentsHint: 'Madeira de armário fechado há anos.',
    sensoryText:
      'Um aroma seco de cedro e livros antigos se espalha pela bancada. A prateleira permanece serena.',
  },
];

export interface SceneGestureView {
  id: string;
  label: string;
  perspective: PerspectiveId;
  done: (world: WorldState) => boolean;
}

export interface ExecutableSceneAction {
  id: string;
  label: string;
  perspective: PerspectiveId | 'any';
  canExecute: (world: WorldState, payload?: unknown) => { ok: boolean; reason?: string };
  execute: (world: WorldState, payload?: unknown) => SceneActionResult;
}

export interface SceneDefinition {
  id: EpisodeId;
  title: string;
  primaryPerspective: PerspectiveId;
  gestures: SceneGestureView[];
  actions: Record<string, ExecutableSceneAction>;
  contemplativeBeats: ContemplativeBeat[];
  consequenceSummary: string;
}

const ok = () => ({ ok: true as const });
const fail = (reason: string) => ({ ok: false as const, reason });

function makeFirstCoffeeDrink() {
  return createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    customName: 'Café da Chegada',
    prepMode: 'artesanal',
    grindFineness: 68,
    pourRhythm: 72,
    aromaInfusion: true,
    origin: 'narrative_bode',
  });
}

function applyServeFirstCoffee(world: WorldState): WorldState {
  const firstDrink = world.currentDrink ?? makeFirstCoffeeDrink();
  const nextRings =
    world.coffeeRings.length > 0
      ? world.coffeeRings
      : [{ x: world.tableObjects.xicara.x, y: world.tableObjects.xicara.y, opacity: 0.22 }];

  return {
    ...world,
    hasMetBode: true,
    currentDrink: firstDrink,
    coffeeRings: nextRings,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        name: 'Primeira Xícara',
        subtitle: 'Café escuro servido pelo Bode',
        fill: Math.max(0.86, world.tableObjects.xicara.fill),
        heat: Math.max(0.92, world.tableObjects.xicara.heat),
        active: true,
      },
    },
    narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_primeira', {
      status: 'Cheia de café escuro e quente, servida pelo Bode',
      removeProperties: ['vazia'],
      addProperties: ['quente', 'servida_pelo_bode'],
      event: { episodeId: '001', text: 'Recebeu o primeiro café servido pelo Bode na chegada.' },
    }),
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: true,
      },
    },
    lastObservation:
      'O Bode passa o primeiro café sem pressa e desliza a xícara quente sobre a madeira escura.',
  };
}

export const SCENE_DEFINITIONS: Partial<Record<EpisodeId, SceneDefinition>> = {
  // ═══════════════════════════════════════════════════════════════════
  // 001 — O PORÃO DA LUZ
  // ═══════════════════════════════════════════════════════════════════
  '001': {
    id: '001',
    title: 'O Porão da Luz',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'arrive_meet_bode',
        label: 'Entrar pela rua chuvosa e aceitar o primeiro café do Bode',
        perspective: 'sala',
        done: (w) => w.dramaturgia.sceneRuntime.scene001FirstCoffeeServed,
      },
      {
        id: 'observe_steam_stairs',
        label: 'Na Mesa Viva, observar o vapor da xícara quente desenhar uma escada',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene001SteamStairsObserved,
      },
      {
        id: 'discover_cellar_door',
        label: 'Perceber a porta estreita ao fundo da sala',
        perspective: 'sala',
        done: (w) => w.dramaturgia.sceneRuntime.cellarDoorDiscovered,
      },
    ],
    actions: {
      serve_first_coffee: {
        id: 'serve_first_coffee',
        label: 'Aceitar o primeiro café do Bode',
        perspective: 'any',
        canExecute: (world) =>
          world.dramaturgia.sceneRuntime.arrivedFromRain
            ? ok()
            : fail(
                'Você ainda está na rua sob a chuva. Entre na cafeteria antes de receber o primeiro café.'
              ),
        execute: (world) => {
          const next = applyServeFirstCoffee(world);
          return {
            world: next,
            applied: true,
            sensory: {
              audio: 'pour',
              observation: next.lastObservation,
            },
          };
        },
      },
      observe_steam_stairs: {
        id: 'observe_steam_stairs',
        label: 'Observar a escada no vapor',
        perspective: 'mesa',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          if (!rt.scene001FirstCoffeeServed && world.tableObjects.xicara.fill < 0.25) {
            return fail('A primeira xícara ainda está vazia. Receba o café do Bode antes de observar o vapor.');
          }
          if (world.tableObjects.xicara.fill < 0.25 || world.tableObjects.xicara.heat < 0.35) {
            return fail('O café está frio ou vazio demais para erguer vapor. Sirva café quente do bule primeiro.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'O vapor quente ergue-se em fio estreito e desenha degraus suspensos apontando para os fundos da sala.';
          const next: WorldState = {
            ...world,
            portal1: { ...world.portal1, observedSteamStairs: true },
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_primeira', {
              event: {
                episodeId: '001',
                text: 'Seu vapor quente desenhou o contorno de uma escada sobre a mesa.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene001SteamStairsObserved: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'Escada no Vapor',
            },
          };
        },
      },
      discover_cellar_door: {
        id: 'discover_cellar_door',
        label: 'Reconhecer a porta estreita ao fundo',
        perspective: 'any',
        canExecute: (world) => {
          if (!world.dramaturgia.sceneRuntime.scene001SteamStairsObserved) {
            return fail('A penumbra dos fundos ainda parece parede fechada. Observe primeiro o vapor da xícara na Mesa Viva.');
          }
          const enc = world.encounter001;
          if (enc.stepId === 'mov1_rua' || enc.stepId === 'mov2_limiar' || !world.hasMetBode) {
            return fail('Sente-se diante do Bode e converse à mesa antes de procurar a porta nos fundos.');
          }
          const readyForDoor =
            enc.conversationFinished ||
            enc.doorAttentionDirected ||
            enc.stepId === 'mov7_olhar_porta' ||
            enc.stepId === 'mov7_luz_desce' ||
            enc.stepId === 'mov8_empurra_xicara' ||
            enc.stepId === 'mov8_silencio_livre';
          if (!readyForDoor) {
            return fail('A conversa à mesa ainda está em andamento; siga o olhar do Bode quando o vapor se erguer.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'Seguindo a direção desenhada pelo vapor, seus olhos distinguem uma porta estreita de madeira escura ao fundo da cafeteria.';
          const staged: WorldState = {
            ...world,
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                cellarDoorDiscovered: true,
              },
            },
            encounter001: {
              ...world.encounter001,
              doorDiscovered: true,
            },
            lastObservation: observation,
          };
          // Never fabricate or short-circuit 001 closure from a standalone door click:
          // concludeEpisode enforces the shared narrative closure authority.
          const resolved = isEpisodeLegitimatelyConcludable(staged, '001', 'realized')
            ? concludeEpisode(staged, '001', {
                variation: 'door_discovered',
                customObservation: observation,
                outcomeMode: 'realized',
              })
            : staged;
          return {
            world: resolved,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'Porta do Porão',
            },
          };
        },
      },
    },
    // 001 runs unified in-scene contemplative participation directly on Encounter001
    // (never a separate summary overlay or state-skipping adaptation).
    contemplativeBeats: [],
    consequenceSummary: 'Porta do porão reconhecida ao fundo; primeira xícara servida.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 002 — A MÁSCARA DA LUZ
  // ═══════════════════════════════════════════════════════════════════
  '002': {
    id: '002',
    title: 'A Máscara da Luz',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'inspect_spoon_002',
        label: 'Girar ou aproximar a colher de prata para notar o sorriso tenso sob a luz dura',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene002SpoonInspected,
      },
      {
        id: 'filter_glare_002',
        label: 'Reduzir o brilho excessivo com o Pano Bordô junto à luz (ou apagar a vela)',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene002GlareFiltered,
      },
      {
        id: 'compare_reflections_002',
        label: 'Comparar o reflexo no café escuro com o reflexo da colher sob luz filtrada',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene002ReflectionsCompared,
      },
    ],
    actions: {
      inspect_spoon_002: {
        id: 'inspect_spoon_002',
        label: 'Examinar o reflexo da colher sob a luz branca',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'No metal polido da colher, um sorriso tenso brilha forte demais — diferente do rosto quieto que repousa na superfície do café.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'colher_prata', {
              status: 'Revelou um sorriso tenso sob a luz direta excessiva',
              event: {
                episodeId: '002',
                text: 'Devolveu um sorriso tenso em contraste com o café sob luz intensa.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene002SpoonInspected: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'silver', observation },
          };
        },
      },
      filter_glare_002: {
        id: 'filter_glare_002',
        label: 'Filtrar a claridade com o Pano Bordô',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'O pano escuro amortece a claridade branca e fica levemente manchado pelo calor. O ofuscamento cede e os contornos voltam a respirar.';
          const next: WorldState = {
            ...world,
            tableObjects: {
              ...world.tableObjects,
              pano: { ...world.tableObjects.pano, active: true },
            },
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'pano_bordo', {
              status: 'Estendido sobre a luz e manchado de leve',
              addProperties: ['manchado'],
              event: {
                episodeId: '002',
                text: 'Ergueu-se para filtrar o brilho branco excessivo da cena.',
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
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'cloth', observation },
          };
        },
      },
      compare_reflections_002: {
        id: 'compare_reflections_002',
        label: 'Comparar os reflexos no café e na colher',
        perspective: 'mesa',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          const enc002 = world.encounter002;
          if (enc002.stepId === 'm002_chegada') {
            return fail('A segunda manhã ainda está começando à mesa; converse com o Bode sob a luz excessiva antes de comparar os reflexos.');
          }
          if (!rt.scene002SpoonInspected || !enc002.spoonObserved) {
            return fail('Examine ou gire primeiro a colher de prata para perceber o sorriso tenso.');
          }
          if (!rt.scene002GlareFiltered || !enc002.hadFilteredLamp) {
            return fail('O brilho ainda não foi filtrado sobre a luminária branca. Filtre a luz com o Pano Bordô primeiro.');
          }
          if (!enc002.lampFlickered && !enc002.conversationFinished) {
            return fail('A conversa da segunda manhã ainda está em andamento à mesa.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'Sob luz filtrada, a diferença fica nítida: a superfície do café devolve cansaço sincero, enquanto a prata polida sustentava apenas uma máscara brilhante.';
          const staged: WorldState = {
            ...world,
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene002ReflectionsCompared: true,
              },
            },
            encounter002: {
              ...world.encounter002,
              reflectionsCompared: true,
            },
            lastObservation: observation,
          };
          const concluded = isEpisodeLegitimatelyConcludable(staged, '002', 'realized')
            ? concludeEpisode(staged, '002', {
                variation: 'glare_filtered_and_compared',
                customObservation: observation,
                outcomeMode: 'realized',
              })
            : staged;
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'Contraste Filtrado',
            },
          };
        },
      },
    },
    // 002 runs unified in-scene contemplative participation directly on Encounter002
    // (Bode manipulates the burgundy cloth via the exact same material path).
    contemplativeBeats: [],
    consequenceSummary: 'Pano escuro manchado; distinção entre luz direta e filtrada preservada.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 003 — O NOME NO ESCURO
  // ═══════════════════════════════════════════════════════════════════
  '003': {
    id: '003',
    title: 'O Nome no Escuro',
    primaryPerspective: 'bancada',
    gestures: [
      {
        id: 'open_jars_003',
        label: 'Abrir frascos sem rótulo na prateleira da Bancada até encontrar o vidro frio',
        perspective: 'bancada',
        done: (w) => w.dramaturgia.sceneRuntime.scene003OpenedJars.includes('medo_escuro'),
      },
      {
        id: 'notice_chalk_medo',
        label: 'Perceber a palavra “MEDO” surgir em giz no quadro negro',
        perspective: 'bancada',
        done: (w) => w.dramaturgia.sceneRuntime.scene003ChalkMedoVisible,
      },
      {
        id: 'label_medo_jar',
        label: 'Escrever e fixar o rótulo “Medo” no frasco correspondente',
        perspective: 'bancada',
        done: (w) => w.dramaturgia.sceneRuntime.scene003MedoNamed,
      },
    ],
    actions: {
      open_jar_003: {
        id: 'open_jar_003',
        label: 'Destampar frasco sem rótulo',
        perspective: 'bancada',
        canExecute: (_world, payload) => {
          const jar = APOTHECARY_JARS_003.find((j) => j.id === payload);
          return jar ? ok() : fail('Frasco desconhecido na prateleira.');
        },
        execute: (world, payload) => {
          const jarId = payload as JarId;
          const jar = APOTHECARY_JARS_003.find((j) => j.id === jarId)!;
          const rt = world.dramaturgia.sceneRuntime;
          const nextOpened = rt.scene003OpenedJars.includes(jarId)
            ? rt.scene003OpenedJars
            : [...rt.scene003OpenedJars, jarId];
          const chalkVisible = rt.scene003ChalkMedoVisible || Boolean(jar.triggersChalkMedo);

          const nextNarrativeObjects = jar.triggersChalkMedo
            ? updateNarrativeObject(world.narrativeObjects, 'frasco_medo', {
                present: true,
                status: 'Destampado; o quadro negro revelou “MEDO” em giz',
                event: {
                  episodeId: '003',
                  text: 'Destampado na bancada; o ar esfriou e o giz escreveu “MEDO”.',
                },
              })
            : world.narrativeObjects;

          const next: WorldState = {
            ...world,
            narrativeObjects: nextNarrativeObjects,
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...rt,
                scene003OpenedJars: nextOpened,
                scene003ChalkMedoVisible: chalkVisible,
              },
            },
            lastObservation: jar.sensoryText,
          };

          return {
            world: next,
            applied: true,
            sensory: {
              audio: jar.triggersChalkMedo ? 'chalk' : 'brass_glass',
              observation: jar.sensoryText,
              manifestationLabel: jar.triggersChalkMedo ? 'Giz no Quadro: MEDO' : undefined,
            },
          };
        },
      },
      touch_crack_003: {
        id: 'touch_crack_003',
        label: 'Tocar a rachadura fina da xícara na prateleira',
        perspective: 'bancada',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'Seus dedos percorrem a rachadura fina da xícara na prateleira. A porcelana é antiga, mas continua inteira o bastante para segurar calor.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
              present: true,
              status: 'Rachadura fina reconhecida ao toque na prateleira',
              event: {
                episodeId: '003',
                text: 'Teve sua rachadura tocada com calma durante O Nome no Escuro.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene003CrackTouched: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'ceramic', observation },
          };
        },
      },
      label_medo_jar_003: {
        id: 'label_medo_jar_003',
        label: 'Escrever e colar o rótulo “Medo” no frasco',
        perspective: 'bancada',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          const enc003 = world.encounter003;
          if (enc003.stepId === 'm003_chegada') {
            return fail('A terceira manhã ainda está começando; acompanhe o quadro negro e a conversa à mesa antes de rotular o frasco.');
          }
          if (!rt.scene003OpenedJars.includes('medo_escuro')) {
            return fail('Você ainda não destampou o frasco frio que guarda o que não tem nome.');
          }
          if (!rt.scene003ChalkMedoVisible || !enc003.medoReappeared) {
            return fail('A palavra ainda não reapareceu no quadro negro após o apagamento.');
          }
          if (!enc003.medoSpokenByProtagonist) {
            return fail('A palavra “Medo” precisa ser efetivamente pronunciada à mesa antes de rotular o frasco.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'Você acompanha o rótulo “Medo” escrito à mão e fixado no vidro escuro. O frasco permanece na prateleira — agora menor do que a sala inteira.';
          const staged: WorldState = {
            ...world,
            dramaturgia: {
              ...world.dramaturgia,
              medoLabeled: true,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                // Only preserve scene003MedoNamed when Medo was truly spoken
                scene003MedoNamed: world.encounter003.medoSpokenByProtagonist,
              },
            },
            encounter003: {
              ...world.encounter003,
              labelWrittenByBode: true,
            },
            lastObservation: observation,
          };
          const concluded = isEpisodeLegitimatelyConcludable(staged, '003', 'realized')
            ? concludeEpisode(staged, '003', {
                variation: 'medo_named_in_scene',
                customObservation: observation,
                outcomeMode: 'realized',
              })
            : staged;
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'Frasco Medo Rotulado',
            },
          };
        },
      },
    },
    // 003 runs unified in-scene contemplative participation directly on Encounter003
    // (preserving blank -> written -> erased -> reappeared, resistance/conservation, and Medo naming).
    contemplativeBeats: [],
    consequenceSummary: 'Frasco “Medo” rotulado à mão e conservado na prateleira.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 004 — A SOMBRA NO OUTRO
  // ═══════════════════════════════════════════════════════════════════
  '004': {
    id: '004',
    title: 'A Sombra no Outro',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'inspect_second_cup_004',
        label: 'Observar na Segunda Xícara os três reflexos que se alternam (desprezado, invejado, próprio traço)',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene004ReflectionPhase >= 3,
      },
      {
        id: 'compare_two_cups_004',
        label: 'Comparar as duas xícaras diante da cadeira vazia e do gato preto',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene004CupsCompared,
      },
    ],
    actions: {
      inspect_second_cup_004: {
        id: 'inspect_second_cup_004',
        label: 'Observar o reflexo da Segunda Xícara',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          const nextPhase = Math.min(3, rt.scene004ReflectionPhase + 1);
          const phaseNotes: Record<number, string> = {
            1: 'A cadeira vazia à frente range de leve. Na segunda xícara não aparece o teto: surge o rosto de alguém que você desprezou.',
            2: 'O gato preto acomoda-se sob a mesa por conta própria. O líquido escuro na segunda xícara muda e devolve alguém que você invejou.',
            3: 'A superfície escura desacelera. Entre os rostos alheios, um traço inconfundivelmente seu permanece no fundo da segunda xícara.',
          };
          const observation = phaseNotes[nextPhase];
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_segunda', {
              present: true,
              status:
                nextPhase === 1
                  ? 'Refletiu o rosto de alguém desprezado'
                  : nextPhase === 2
                    ? 'Alternou para o rosto de alguém invejado'
                    : 'Revelou um traço do próprio visitante',
              event: {
                episodeId: '004',
                text:
                  nextPhase === 1
                    ? 'Mostrou o rosto de alguém desprezado no lugar do teto.'
                    : nextPhase === 2
                      ? 'Alternou o reflexo para alguém invejado.'
                      : 'Devolveu um traço próprio do visitante sob a superfície escura.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              adultChairPlaced: true,
              sceneRuntime: {
                ...rt,
                scene004CatArrived: true,
                scene004SecondCupInspected: true,
                scene004ReflectionPhase: nextPhase,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: {
              audio: nextPhase === 1 ? 'wood_creak' : nextPhase === 3 ? 'manifestation' : 'ceramic',
              observation,
              manifestationLabel: nextPhase === 3 ? 'Reflexo Alternado Reconhecido' : undefined,
            },
          };
        },
      },
      compare_two_cups_004: {
        id: 'compare_two_cups_004',
        label: 'Comparar as duas xícaras diante da cadeira vazia',
        perspective: 'mesa',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          if (!rt.scene004SecondCupInspected || rt.scene004ReflectionPhase < 3) {
            return fail('Observe primeiro os reflexos da segunda xícara até que o terceiro traço apareça.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            '“Culpa é palavra fácil. Espelho dá mais trabalho.” Ao comparar as duas xícaras, você distingue o que é do outro e o que já morava em você.';
          const staged: WorldState = {
            ...world,
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene004CupsCompared: true,
              },
            },
          };
          const concluded = concludeEpisode(staged, '004', {
            variation: 'two_cups_compared',
            customObservation: observation,
            outcomeMode: 'realized',
          });
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'Espelho no Outro',
            },
          };
        },
      },
    },
    contemplativeBeats: [
      {
        actor: 'O Gato Preto',
        text: 'Um gato preto atravessa a sala por iniciativa própria e se enrosca perto da cadeira vazia à sua frente. A madeira range de leve.',
        audio: 'wood_creak',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            adultChairPlaced: true,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004CatArrived: true,
              scene004SecondCupInspected: true,
              scene004ReflectionPhase: 1,
            },
          },
        }),
      },
      {
        actor: 'A Cafeteria',
        text: 'Na segunda xícara do outro lado da mesa, o líquido não reflete o teto: alterna rostos de alguém desprezado, depois alguém invejado, até revelar um traço seu.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004ReflectionPhase: 3,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'O Bode apenas observa as duas xícaras em silêncio: “Culpa é palavra fácil. Espelho dá mais trabalho.”',
        audio: 'manifestation',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene004CupsCompared: true,
            },
          },
        }),
      },
    ],
    consequenceSummary: 'Segunda xícara, cadeira vazia adulta e presença serena do gato preto.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 005 — A BONDADE COMO MÁSCARA
  // ═══════════════════════════════════════════════════════════════════
  '005': {
    id: '005',
    title: 'A Bondade como Máscara',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'wipe_sugar_005',
        label: 'Tentar limpar o açúcar grudento na mesa e notar o guardanapo espalhar e rasgar',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene005NapkinTorn,
      },
      {
        id: 'erase_sims_005',
        label: 'Apagar com o apagador os “Sim” repetidos na pequena lousa',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene005ChalkSimsErased,
      },
      {
        id: 'choose_sweetener_005',
        label: 'Decidir livremente entre beber puro ou adoçar depois da verdade',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene005SweetenerChoice !== 'none',
      },
    ],
    actions: {
      wipe_sugar_005: {
        id: 'wipe_sugar_005',
        label: 'Passar o guardanapo sobre o açúcar derramado',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'O açúcar derramado gruda na madeira. Quanto mais você tenta cobrir com o guardanapo, mais a mancha se espalha até o papel rasgar — enquanto lá longe, numa mesa baixa, um guardanapo pequeno permanece dobrado e intacto.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'guardanapo_pequeno', {
              present: true,
              status: 'Avistado dobrado e intocado em uma mesa baixa distante',
              event: {
                episodeId: '005',
                text: 'Notado intacto à distância enquanto o guardanapo da mesa rasgava no açúcar.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene005SugarSpilled: true,
                scene005NapkinTorn: true,
                clothStained: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'paper', observation },
          };
        },
      },
      erase_sims_005: {
        id: 'erase_sims_005',
        label: 'Passar o apagador sobre os “Sim” na lousa',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'O feltro apaga a fileira de “Sim” automáticos escritos em giz. O pó branco assenta e o quadro fica respirável outra vez.';
          const next: WorldState = {
            ...world,
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene005ChalkSimsErased: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'chalk', observation },
          };
        },
      },
      choose_sweetener_005: {
        id: 'choose_sweetener_005',
        label: 'Escolher como beber o café',
        perspective: 'mesa',
        canExecute: (world, payload) => {
          const rt = world.dramaturgia.sceneRuntime;
          if (!rt.scene005NapkinTorn) {
            return fail('Encare primeiro o açúcar derramado sobre a mesa.');
          }
          if (!rt.scene005ChalkSimsErased) {
            return fail('Apague primeiro os “Sim” repetidos na pequena lousa.');
          }
          if (payload !== 'pure' && payload !== 'sweetened') {
            return fail('Escolha entre beber puro ou adoçar o café.');
          }
          return ok();
        },
        execute: (world, payload) => {
          const choice = payload as 'pure' | 'sweetened';
          const observation =
            choice === 'sweetened'
              ? '“Açúcar depois da verdade é tempero. Antes dela, é esconderijo.” Você adoça o café porque quis — e o Bode assente sem nenhum julgamento.'
              : '“Açúcar depois da verdade é tempero. Antes dela, é esconderijo.” Você bebe o café puro e sente o amargo limpo descansar na língua.';

          const staged: WorldState = {
            ...world,
            portal1: { ...world.portal1, sugarCleaned: false },
            dramaturgia: {
              ...world.dramaturgia,
              sugarSweetenedAfter: choice === 'sweetened',
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene005SweetenerChoice: choice,
              },
            },
          };
          const concluded = concludeEpisode(staged, '005', {
            variation: choice === 'sweetened' ? 'sweetened_after' : 'drank_pure',
            customObservation: observation,
            outcomeMode: 'realized',
          });
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: choice === 'sweetened' ? 'Doçura Escolhida' : 'Amargo Limpo',
            },
          };
        },
      },
    },
    contemplativeBeats: [
      {
        actor: 'A Cafeteria',
        text: 'Açúcar derramado gruda sobre a mesa. O guardanapo umedecido tenta disfarçar, espalha a mancha e rasga na ponta — enquanto numa mesa baixa distante um guardanapo pequeno segue dobrado.',
        audio: 'paper',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene005SugarSpilled: false,
              scene005NapkinTorn: true,
              clothStained: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'O Bode passa o apagador de feltro nos “Sim” repetidos na pequena lousa: “Açúcar depois da verdade é tempero. Antes dela, é esconderijo.”',
        audio: 'chalk',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene005ChalkSimsErased: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'Ele deixa o açucareiro ao alcance sem pedir nem proibir nada. Você observa a xícara fumegar em paz.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, sugarCleaned: true },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene005SweetenerChoice: 'pure',
            },
          },
        }),
      },
    ],
    consequenceSummary: 'Guardanapo rasgado; lousa limpa; escolha livre do açúcar e prenúncio do guardanapo dobrado (022).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 006 — A SOMBRA DO ILUMINADO
  // ═══════════════════════════════════════════════════════════════════
  '006': {
    id: '006',
    title: 'A Sombra do Iluminado',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'rotate_contrast_cup_006',
        label: 'Girar a xícara branca por fora e escura por dentro para inspecionar o contraste',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene006ContrastCupRotated,
      },
      {
        id: 'align_smudged_mirror_006',
        label: 'Alinhar o espelho manchado junto à xícara',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned,
      },
      {
        id: 'hold_cup_both_hands_006',
        label: 'Segurar a xícara quente com as duas mãos e escutar a fissura sem quebrar',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene006HairlineCrackHeard,
      },
    ],
    actions: {
      rotate_contrast_cup_006: {
        id: 'rotate_contrast_cup_006',
        label: 'Girar a xícara branca por fora e escura por dentro',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'Por fora, porcelana branca e impecável; por dentro, esmalte escuro retendo o calor denso. Ao fundo, um disco de vinil repete o mesmo arranhão.';
          const next: WorldState = {
            ...world,
            tableObjects: {
              ...world.tableObjects,
              xicara: {
                ...world.tableObjects.xicara,
                angle: 160,
              },
            },
            encounter006: {
              ...world.encounter006,
              cupAngle: 160,
              cupInspected: true,
              observedCupPerspectives: ['exterior_white', 'rim_contrast', 'interior_dark'],
            },
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
              present: true,
              status: 'Inspecionada em giro: branca por fora, escura por dentro',
              event: {
                episodeId: '006',
                text: 'Revelou seu contraste entre o branco externo e o interior escuro.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene006ContrastCupRotated: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'vinyl', observation },
          };
        },
      },
      align_smudged_mirror_006: {
        id: 'align_smudged_mirror_006',
        label: 'Alinhar o espelho manchado',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'Você alinha o espelho de latão sem tentar apagar a mancha no vidro. O reflexo deixa de fingir pureza e devolve fogo contido.';
          const next: WorldState = {
            ...world,
            tableObjects: {
              ...world.tableObjects,
              espelho: {
                ...world.tableObjects.espelho,
                angle: 85,
              },
            },
            encounter006: {
              ...world.encounter006,
              mirrorAngle: 85,
              mirrorInspected: true,
              mirrorJawObserved: true,
            },
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'espelho_latao', {
              status: 'Alinhado com sua própria mancha, sem fingir perfeição',
              event: {
                episodeId: '006',
                text: 'Foi alinhado em 006 sem apagar sua mancha.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene006MirrorSmudgeAligned: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'brass_glass', observation },
          };
        },
      },
      hold_cup_both_hands_006: {
        id: 'hold_cup_both_hands_006',
        label: 'Segurar a xícara com as duas mãos',
        perspective: 'mesa',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          if (!rt.scene006ContrastCupRotated) {
            return fail('Observe e gire primeiro a xícara branca por fora e escura por dentro.');
          }
          if (!rt.scene006MirrorSmudgeAligned) {
            return fail('Alinhe primeiro o espelho manchado para acolher o reflexo inteiro.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'Um estalo fino percorre a porcelana sem quebrá-la. O disco que arranhava silencia de imediato, e o calor permanece utilizável entre as suas mãos. “Disciplina não é mutilar o fogo. É construir uma lareira.”';
          const staged: WorldState = {
            ...world,
            tableObjects: {
              ...world.tableObjects,
              xicara: {
                ...world.tableObjects.xicara,
                heat: Math.max(0.84, world.tableObjects.xicara.heat),
              },
            },
            encounter006: {
              ...world.encounter006,
              cupHeldBothHands: true,
              hairlineCrackHeard: true,
              vinylScratchActive: false,
              mirrorExpression: 'softened_honest',
            },
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene006CupHeldBothHands: true,
                scene006HairlineCrackHeard: true,
                scene006VinylScratchStopped: true,
              },
            },
          };
          const concluded = concludeEpisode(staged, '006', {
            variation: 'hairline_crack_held',
            customObservation: observation,
            outcomeMode: 'realized',
          });
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'crack',
              observation,
              manifestationLabel: 'Fissura Sem Quebra',
            },
          };
        },
      },
    },
    contemplativeBeats: [
      {
        actor: 'A Cafeteria',
        text: 'Um disco de vinil repete o mesmo arranhão ao fundo. Sobre a mesa, a xícara branca por fora guarda um interior escuro que não esconde o calor.',
        audio: 'vinyl',
        apply: (world) => ({
          ...world,
          encounter006: {
            ...world.encounter006,
            cupAngle: 160,
            cupInspected: true,
            observedCupPerspectives: ['exterior_white', 'rim_contrast', 'interior_dark'],
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene006ContrastCupRotated: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'O Bode gira o espelho manchado sem polir o vidro: “Disciplina não é mutilar o fogo. É construir uma lareira.”',
        audio: 'brass_glass',
        apply: (world) => ({
          ...world,
          encounter006: {
            ...world.encounter006,
            mirrorAngle: 85,
            mirrorInspected: true,
            mirrorJawObserved: true,
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene006MirrorSmudgeAligned: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'Ele envolve a xícara quente com as duas mãos. Soa uma fissura fina sem quebrar, o vinil para de repetir, e o calor permanece inteiro.',
        audio: 'crack',
        apply: (world) => ({
          ...world,
          encounter006: {
            ...world.encounter006,
            cupHeldWithBothHands: true,
            hairlineCrackHeard: true,
            vinylScratchActive: false,
            mirrorExpression: 'softened_honest',
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene006CupHeldBothHands: true,
              scene006HairlineCrackHeard: true,
              scene006VinylScratchStopped: true,
            },
          },
        }),
      },
    ],
    consequenceSummary: 'Fissura fina estável na porcelana; vinil silenciado; calor utilizável conservado.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 007 — A PORTA DO PORÃO
  // ═══════════════════════════════════════════════════════════════════
  '007': {
    id: '007',
    title: 'A Porta do Porão',
    primaryPerspective: 'limiar',
    gestures: [
      {
        id: 'toggle_black_lid_007',
        label: 'Na Mesa Viva, retirar a tampa preta do café e observar a mudança do vapor escuro',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene007DarkSteamObserved,
      },
      {
        id: 'pickup_rusty_key_007',
        label: 'Apanhar a chave enferrujada ao lado da xícara',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene007RustyKeyTaken,
      },
      {
        id: 'approach_cellar_door_007',
        label: 'No Limiar, aproximar-se da porta úmida e escutar o rangido e o fio distante de faca',
        perspective: 'limiar',
        done: (w) => w.dramaturgia.sceneRuntime.scene007DoorApproached,
      },
      {
        id: 'resolve_cellar_door_007',
        label: 'Experimentar discretamente o trinco (sem descer ainda) ou recuar em paz',
        perspective: 'limiar',
        done: (w) => w.dramaturgia.sceneRuntime.scene007DoorOutcome !== 'none',
      },
    ],
    actions: {
      toggle_black_lid_007: {
        id: 'toggle_black_lid_007',
        label: 'Retirar / recolocar a tampa preta',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          const nextRemoved = !rt.scene007BlackLidRemoved;
          const observation = nextRemoved
            ? 'Ao levantar a tampa preta, um vapor denso e escuro escapa devagar e se inclina na direção dos fundos da cafeteria.'
            : 'Você repõe a tampa preta sobre a porcelana; o vapor cessa, mas o cheiro de ferro e umidade continua no ar.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'tampa_preta', {
              present: true,
              status: nextRemoved ? 'Retirada ao lado da xícara; vapor liberado' : 'Recolocada sobre a xícara',
              event: {
                episodeId: '007',
                text: nextRemoved
                  ? 'Foi levantada, liberando o vapor escuro na direção do porão.'
                  : 'Foi recolocada sobre o café escuro.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...rt,
                scene007BlackLidRemoved: nextRemoved,
                scene007DarkSteamObserved: rt.scene007DarkSteamObserved || nextRemoved,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'ceramic', observation },
          };
        },
      },
      pickup_rusty_key_007: {
        id: 'pickup_rusty_key_007',
        label: 'Apanhar a chave enferrujada',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'A chave enferrujada pesa fria na palma da mão. Ela não obriga nenhuma abertura, mas reconhece que a porta existe.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'chave_enferrujada', {
              present: true,
              status: 'Guardada em mãos, fria e oxidada',
              addProperties: ['em_maos'],
              event: { episodeId: '007', text: 'Apanhada junto à xícara tampada sobre a mesa.' },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene007RustyKeyTaken: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'silver', observation },
          };
        },
      },
      approach_cellar_door_007: {
        id: 'approach_cellar_door_007',
        label: 'Aproximar-se da porta úmida',
        perspective: 'limiar',
        canExecute: (world) => {
          const rt = world.dramaturgia.sceneRuntime;
          if (!rt.scene007DarkSteamObserved) {
            return fail('Na Mesa Viva, retire primeiro a tampa preta do café para observar o vapor.');
          }
          if (!rt.scene007RustyKeyTaken) {
            return fail('A chave enferrujada ainda repousa na Mesa Viva. Apanhe-a antes de testar o limiar.');
          }
          return ok();
        },
        execute: (world) => {
          const observation =
            'A madeira da porta está úmida. Ao longe, atrás dela, ouve-se o som baixo de uma faca sendo afiada e o rangido lento do batente.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'porta_porao', {
              present: true,
              status: 'Aproximada de perto; batente úmido e som distante de lâmina',
              event: {
                episodeId: '007',
                text: 'Aproximada no Limiar sob o som discreto de faca sendo afiada.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene007DoorApproached: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'wood_creak', observation },
          };
        },
      },
      resolve_cellar_door_007: {
        id: 'resolve_cellar_door_007',
        label: 'Experimentar o trinco ou recuar',
        perspective: 'limiar',
        canExecute: (world, payload) => {
          if (!world.dramaturgia.sceneRuntime.scene007DoorApproached) {
            return fail('Aproxime-se primeiro da porta úmida no Limiar para escutar o que há além.');
          }
          if (payload !== 'turned_latch' && payload !== 'stepped_back') {
            return fail('Escolha entre experimentar o trinco ou recuar em paz.');
          }
          return ok();
        },
        execute: (world, payload) => {
          const outcome = payload as 'turned_latch' | 'stepped_back';
          const observation =
            outcome === 'turned_latch'
              ? '“A sombra não arromba a casa quando encontra uma porta.” A maçaneta gira discretamente sob a chave enferrujada — o limiar está reconhecido, ainda sem descer à escada.'
              : '“A sombra não arromba a casa quando encontra uma porta.” Você recua um passo sem forçar a entrada. Saber que a porta existe já basta para esta noite.';

          const staged: WorldState = {
            ...world,
            portal1: { ...world.portal1, cellarKeyTurned: outcome === 'turned_latch' },
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene007DoorOutcome: outcome,
              },
            },
          };
          const concluded = concludeEpisode(staged, '007', {
            variation: outcome,
            customObservation: observation,
            outcomeMode: 'realized',
          });
          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: outcome === 'turned_latch' ? 'manifestation' : 'wood_creak',
              observation,
              manifestationLabel: outcome === 'turned_latch' ? 'Trinco Reconhecido' : 'Recuo Sereno',
            },
          };
        },
      },
    },
    contemplativeBeats: [
      {
        actor: 'O Bode',
        text: 'Na mesa, o Bode levanta a tampa preta do café escuro. Um fio pesado de vapor corre rente à madeira na direção dos fundos.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene007BlackLidRemoved: true,
              scene007DarkSteamObserved: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'Ele ergue a chave enferrujada pousada ao lado do pires e caminha até a porta úmida dos fundos, onde se ouve o fio remoto de uma faca.',
        audio: 'wood_creak',
        apply: (world) => ({
          ...world,
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene007RustyKeyTaken: true,
              scene007DoorApproached: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'A maçaneta gira apenas um grau — sem abrir nem descer. “A sombra não arromba a casa quando encontra uma porta.”',
        audio: 'manifestation',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, cellarKeyTurned: true },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene007DoorOutcome: 'turned_latch',
            },
          },
        }),
      },
    ],
    consequenceSummary: 'Chave enferrujada e tampa preta registradas; limiar do porão reconhecido sem descida prematura.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // 014 — A MARCA NA XÍCARA (validação representativa fora da abertura)
  // ═══════════════════════════════════════════════════════════════════
  '014': {
    id: '014',
    title: 'A Marca na Xícara',
    primaryPerspective: 'mesa',
    gestures: [
      {
        id: 'examine_mark_014',
        label: 'Observar de perto a lasca, a mancha antiga e a fissura na borda da xícara',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene014MarkExamined,
      },
      {
        id: 'choose_cup_facing_014',
        label: 'Girar a xícara na Mesa Viva e escolher se bebe pelo lado intacto ou mantém a marca à vista',
        perspective: 'mesa',
        done: (w) => w.dramaturgia.sceneRuntime.scene014FacingChoice !== 'none',
      },
    ],
    actions: {
      examine_mark_014: {
        id: 'examine_mark_014',
        label: 'Examinar a lasca e a rachadura da xícara',
        perspective: 'mesa',
        canExecute: () => ok(),
        execute: (world) => {
          const observation =
            'Na borda frontal da porcelana antiga há uma lasca clara, uma mancha de café velho e uma fissura fina. A xícara continua quente e firme — não pede descarte nem altar.';
          const next: WorldState = {
            ...world,
            narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
              present: true,
              status: 'Lasca, mancha e fissura observadas de perto sobre a madeira',
              event: {
                episodeId: '014',
                text: 'Teve a lasca e a fissura observadas de perto sem tentativa de disfarce.',
              },
            }),
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene014MarkExamined: true,
              },
            },
            lastObservation: observation,
          };
          return {
            world: next,
            applied: true,
            sensory: { audio: 'ceramic', observation },
          };
        },
      },
      choose_cup_facing_014: {
        id: 'choose_cup_facing_014',
        label: 'Orientar a xícara marcada sobre a mesa',
        perspective: 'mesa',
        canExecute: (world, payload) => {
          if (!world.dramaturgia.sceneRuntime.scene014MarkExamined) {
            return fail('Observe primeiro a lasca e a fissura da xícara antes de escolher como orientá-la.');
          }
          if (payload !== 'intact_toward_self' && payload !== 'mark_toward_self') {
            return fail('Escolha entre girar para o lado intacto ou manter a marca voltada para si.');
          }
          return ok();
        },
        execute: (world, payload) => {
          const choice = payload as 'intact_toward_self' | 'mark_toward_self';
          const targetAngle = choice === 'intact_toward_self' ? 180 : 18;
          const observation =
            choice === 'intact_toward_self'
              ? 'Você gira a cerâmica devagar até pousar os lábios no lado intacto. A lasca continua visível do outro lado — “A cicatriz tem memória. Não tem coroa.”'
              : 'Você mantém a marca voltada para si sem drama nem orgulho. O café continua bebível e quente — “A cicatriz tem memória. Não tem coroa.”';

          const staged: WorldState = {
            ...world,
            tableObjects: {
              ...world.tableObjects,
              xicara: {
                ...world.tableObjects.xicara,
                name: 'Xícara Marcada',
                subtitle:
                  choice === 'intact_toward_self'
                    ? 'Orientada pelo lado intacto; cicatriz preservada'
                    : 'Cicatriz mantida à vista sem dramatização',
                angle: targetAngle,
              },
            },
            dramaturgia: {
              ...world.dramaturgia,
              sceneRuntime: {
                ...world.dramaturgia.sceneRuntime,
                scene014FacingChoice: choice,
              },
            },
          };

          const concluded = concludeEpisode(staged, '014', {
            variation: choice,
            customObservation: observation,
            outcomeMode: 'realized',
          });

          return {
            world: concluded,
            applied: true,
            sensory: {
              audio: 'manifestation',
              observation,
              manifestationLabel: 'A Marca na Xícara',
            },
          };
        },
      },
    },
    contemplativeBeats: [
      {
        actor: 'O Bode',
        text: 'O Bode pousa diante de você a xícara velha — com a lasca na borda, a mancha antiga e a rachadura fina à vista.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          narrativeObjects: updateNarrativeObject(world.narrativeObjects, 'xicara_rachada', {
            present: true,
            status: 'Pousada pelo Bode com a marca voltada à luz',
            event: { episodeId: '014', text: 'Apresentada em silêncio sobre a mesa com sua marca antiga.' },
          }),
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene014MarkExamined: true,
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: 'Com dois dedos calmos, ele gira a porcelana meio turno sobre a madeira, deixando o lado intacto voltado para você sem apagar a lasca.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: {
              ...world.tableObjects.xicara,
              angle: 180,
            },
          },
          dramaturgia: {
            ...world.dramaturgia,
            sceneRuntime: {
              ...world.dramaturgia.sceneRuntime,
              scene014FacingChoice: 'intact_toward_self',
            },
          },
        }),
      },
      {
        actor: 'O Bode',
        text: '“A cicatriz tem memória. Não tem coroa.” O café continua quente e utilizável.',
        audio: 'manifestation',
      },
    ],
    consequenceSummary: 'Xícara marcada reorientada sem descarte; história da porcelana preservada.',
  },
};

export function getSceneBlueprint(id: EpisodeId): SceneDefinition | null {
  return SCENE_DEFINITIONS[id] ?? null;
}

/**
 * Core executable Scene Engine entry point.
 * Validates preconditions, mutates world state, preserves persistent narrative object
 * consequences, and returns structured sensory feedback.
 */
export function executeSceneAction(
  world: WorldState,
  episodeId: EpisodeId,
  actionId: string,
  payload?: unknown
): SceneActionResult {
  // Event authority: actions belonging to consolidated mornings 001–010 cannot mutate state when another episode is active
  if (
    isUnifiedContemplativeEpisode(episodeId) &&
    world.dramaturgia.activeEpisodeId !== episodeId
  ) {
    return {
      world,
      applied: false,
      reason: `A ação "${actionId}" pertence à Xícara ${episodeId} e não pode alterar o estado enquanto a Xícara ${world.dramaturgia.activeEpisodeId} estiver ativa.`,
    };
  }
  const def = SCENE_DEFINITIONS[episodeId];
  if (!def) {
    return {
      world,
      applied: false,
      reason: `Cena ${episodeId} não possui ação executável registrada.`,
    };
  }
  const action = def.actions[actionId];
  if (!action) {
    return {
      world,
      applied: false,
      reason: `Ação "${actionId}" não encontrada na cena ${episodeId}.`,
    };
  }
  const check = action.canExecute(world, payload);
  if (!check.ok) {
    const reason = check.reason ?? 'As condições desta ação ainda não se cumpriram.';
    return {
      world: { ...world, lastObservation: reason },
      applied: false,
      reason,
      sensory: { observation: reason },
    };
  }
  return action.execute(world, payload);
}

// `canEnterRuptura1Chamber` is canonically defined in `./dramaturgia` and re-exported above.

/**
 * Canonical authority for entering the Limiar perspective at all:
 * - Threshold-only episodes (007, 010, 016) may inspect the door/stairs threshold when active.
 * - Full Câmara Liminar / Ruptura I only unlocks after Xícara 017 (or explicit Ruptura I sandbox).
 * - Discovering the door in Xícara 001 NEVER opens Câmara Liminar.
 */
export function canAccessLimiarPerspective(
  world: WorldState,
  options?: { isSandbox?: boolean }
): boolean {
  if (canEnterRuptura1Chamber(world, options)) {
    return true;
  }
  const active = world.dramaturgia.activeEpisodeId;
  return active === '007' || active === '010' || active === '016';
}

/**
 * Centralized navigation gateway used by TopNavigation, Sala/Limiar portals,
 * Dialogue effects, and keyboard shortcuts (1-4).
 * Enforces canonical Limiar/Ruptura I gating across ALL entry paths.
 * STRICT VISIT RULE: Changing perspective NEVER automatically advances to another episode!
 */
export function navigateToPerspective(
  world: WorldState,
  target: PerspectiveId,
  options?: { isSandbox?: boolean }
): WorldState {
  if (target === 'limiar' && !canAccessLimiarPerspective(world, options)) {
    return {
      ...world,
      lastObservation:
        'A porta estreita permanece apenas reconhecida ao fundo. Ainda não é hora de descer ao porão.',
    };
  }

  return {
    ...world,
    perspective: target,
  };
}

/**
 * Prepares the start of a new morning visit (e.g., 001 -> 002 -> 003):
 * - Resets momentary visit clutter (fresh warm coffee/kettle, morning light)
 * - Strictly preserves personal preferences and lasting historical vestiges (door, stain, Medo label, notes)
 */
export function prepareMorningVisitState(
  world: WorldState,
  nextEpId: EpisodeId,
  openingFraming?: CameraFraming
): WorldState {
  const entered = enterEpisode(world, nextEpId);
  const freshObjs = createInitialTableObjects();
  const preservedRings = world.coffeeRings.slice(-2).map((r) => ({
    ...r,
    opacity: Number(Math.max(0.08, r.opacity * 0.65).toFixed(2)),
  }));

  let nextTable = {
    ...entered.tableObjects,
    bule: { ...freshObjs.bule, fill: 0.96, heat: 0.94, active: true },
    xicara: {
      ...freshObjs.xicara,
      name:
        nextEpId === '014'
          ? 'Xícara Marcada'
          : nextEpId === '003'
            ? 'Xícara Rachada'
            : 'Primeira Xícara',
      subtitle:
        nextEpId === '014'
          ? 'Porcelana com lasca, mancha e fissura'
          : nextEpId === '003'
            ? 'Café escuro com fissura fina na borda'
            : 'Café escuro servido nesta manhã',
      fill: 0.86,
      heat: 0.9,
      active: true,
      angle: nextEpId === '014' ? 12 : freshObjs.xicara.angle,
    },
    pano: {
      ...freshObjs.pano,
      active: false,
    },
    colher: {
      ...freshObjs.colher,
      angle: nextEpId === '002' ? 24 : freshObjs.colher.angle,
    },
  };

  const isSeatedMorning =
    isUnifiedContemplativeEpisode(nextEpId) ||
    nextEpId === '014' ||
    isPortal1LateMorningId(nextEpId);
  const nextEp = getEpisode(nextEpId);
  const targetPerspective: PerspectiveId = isSeatedMorning
    ? 'sala'
    : nextEp.perspective;
  const resolvedFraming: CameraFraming =
    openingFraming ?? (nextEpId === '001' ? 'plano_amplo' : 'plano_encontro');

  const nextEnc002 =
    nextEpId === '002'
      ? { ...createInitialEncounter002State(), framing: resolvedFraming }
      : world.encounter002;
  const nextEnc003 =
    nextEpId === '003'
      ? { ...createInitialEncounter003State(), framing: resolvedFraming }
      : world.encounter003;
  const nextEnc004 =
    nextEpId === '004'
      ? { ...createInitialEncounter004State(), framing: resolvedFraming }
      : world.encounter004;
  const nextEnc005 =
    nextEpId === '005'
      ? { ...createInitialEncounter005State(), framing: resolvedFraming }
      : world.encounter005;
  const nextEnc006 =
    nextEpId === '006'
      ? { ...createInitialEncounter006State(), framing: resolvedFraming }
      : world.encounter006;
  const nextEnc007 =
    nextEpId === '007'
      ? { ...createInitialEncounter007State(), framing: resolvedFraming }
      : world.encounter007;
  const nextEnc008 =
    nextEpId === '008'
      ? { ...createInitialEncounter008State(), framing: resolvedFraming }
      : world.encounter008;
  const nextEnc009 =
    nextEpId === '009'
      ? { ...createInitialEncounter009State(), framing: resolvedFraming }
      : world.encounter009;
  const nextEnc010 =
    nextEpId === '010'
      ? { ...createInitialEncounter010State(), framing: resolvedFraming }
      : world.encounter010;
  const nextEnc011 =
    nextEpId === '011'
      ? { ...createInitialEncounter011State(), framing: resolvedFraming }
      : world.encounter011;
  const nextEnc012 =
    nextEpId === '012'
      ? { ...createInitialEncounter012State(), framing: resolvedFraming }
      : world.encounter012;
  const nextEnc013 =
    nextEpId === '013'
      ? { ...createInitialEncounter013State(), framing: resolvedFraming }
      : world.encounter013;
  const nextEnc014 =
    nextEpId === '014'
      ? { ...createInitialEncounter014State(), framing: resolvedFraming }
      : world.encounter014;
  const nextEnc015 =
    nextEpId === '015'
      ? { ...createInitialEncounter015State(), framing: resolvedFraming }
      : world.encounter015;
  const nextEnc016 =
    nextEpId === '016'
      ? { ...createInitialEncounter016State(), framing: resolvedFraming }
      : world.encounter016;
  const nextEnc017 =
    nextEpId === '017'
      ? { ...createInitialEncounter017State(), framing: resolvedFraming }
      : world.encounter017;

  return {
    ...entered,
    perspective: targetPerspective,
    nightStage: Math.max(world.nightStage, world.visit.visitNumber + 1),
    coffeeRings: preservedRings,
    tableObjects: nextTable,
    visit: {
      visitNumber: world.visit.visitNumber + 1,
      episodeId: nextEpId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
    encounter002: nextEnc002,
    encounter003: nextEnc003,
    encounter004: nextEnc004,
    encounter005: nextEnc005,
    encounter006: nextEnc006,
    encounter007: nextEnc007,
    encounter008: nextEnc008,
    encounter009: nextEnc009,
    encounter010: nextEnc010,
    encounter011: nextEnc011,
    encounter012: nextEnc012,
    encounter013: nextEnc013,
    encounter014: nextEnc014,
    encounter015: nextEnc015,
    encounter016: nextEnc016,
    encounter017: nextEnc017,
  };
}

/**
 * Explicitly concludes the current visit and starts the next morning in continuous campaign order.
 * STRICT AUTHORITY: Rejects silently (returns unchanged world) if the active episode has NOT yet concluded,
 * or if the next episode is Ruptura I before it is canonically unlocked.
 */
export function advanceCampaignToNextEpisode(world: WorldState): WorldState {
  const activeId = world.dramaturgia.activeEpisodeId;
  if (!hasEpisodeLegitimateClosure(world, activeId)) {
    return world;
  }
  const nextEpId = getNextEpisodeId(activeId);
  if (!nextEpId) return world;
  if (nextEpId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return world;
  }
  // Consolidated visits 001–010 MUST pass through farewell + temporal interval (never bypassed!)
  if (isUnifiedContemplativeEpisode(activeId)) {
    if (
      world.visit.phase !== 'departed' ||
      !world.visit.farewellCompleted ||
      world.visit.pendingNextEpisodeId !== nextEpId
    ) {
      return world;
    }
  }
  return prepareMorningVisitState(world, nextEpId);
}

/**
 * Organic Mesa Viva reactivity hook during 002:
 * STRICT PHYSICAL SEPARATION:
 * Blocking the low brass candle on the tabletop (`blockedFromCandle`) is a tabletop shadow phenomenon
 * and MUST NEVER be confused with filtering the harsh white overhead lamp of Xícara 002!
 */
export function syncScene002FromTable(world: WorldState): SceneActionResult | null {
  if (world.dramaturgia.activeEpisodeId !== '002') return null;

  const snap = evaluateTableSimulation(world.tableObjects, world.limiarMirrorAwakened ? 0.55 : 0);
  const candleBlocked = snap.blockedFromCandle.xicara || snap.blockedFromCandle.colher;
  if (candleBlocked) {
    return {
      world: {
        ...world,
        lastObservation:
          'O pano bordô intercepta apenas a chama baixa da vela sobre a mesa; o clarão branco da luminária no teto continua inteiro sobre a prata e o café.',
      },
      applied: false,
      reason: 'A sombra da vela baixa não filtra a luminária branca do teto na Xícara 002.',
    };
  }
  return null;
}

/**
 * Organic Mesa Viva reactivity hook for Scene 014 (A Marca na Xícara):
 * STRICT MATERIAL RULE: Rotating the marked ceramic cup ONLY records exploration
 * (examines the mark & updates orientation preview). It NEVER auto-concludes 014,
 * NEVER counts as a final narrative decision, and NEVER consumes coffee!
 */
export function syncScene014FromTable(world: WorldState): SceneActionResult | null {
  if (world.dramaturgia.activeEpisodeId !== '014') return null;
  const rt = world.dramaturgia.sceneRuntime;
  const angle = ((world.tableObjects.xicara.angle % 360) + 360) % 360;
  const diff = Math.abs(angle - ((rt.enteredCupAngle % 360) + 360) % 360);
  const delta = Math.min(diff, 360 - diff);
  if (delta < 12 && rt.scene014MarkExamined) return null;

  const intactNow = isIntactRimOriented(angle);
  const obs = intactNow
    ? 'Você girou a xícara e encontrou o lado intacto da borda; a marca permanece do outro lado, aguardando sua decisão.'
    : 'Ao girar a porcelana, você observa de perto a lasca, a mancha antiga e a rachadura fina.';

  return {
    world: {
      ...world,
      lastObservation: obs,
      dramaturgia: {
        ...world.dramaturgia,
        sceneRuntime: {
          ...rt,
          scene014MarkExamined: true,
        },
      },
      encounter014: {
        ...world.encounter014,
        cupAngle: angle,
        markExamined: true,
        intactRimFound: world.encounter014.intactRimFound || intactNow,
        rotationCount: world.encounter014.rotationCount + 1,
      },
    },
    applied: true,
    sensory: {
      audio: 'ceramic',
      observation: obs,
    },
  };
}

/**
 * Returns character-enacted contemplative beats for any episode (001-007 bespoke,
 * Ruptura I/II bespoke, and dignified character-enacted beats for 008-036).
 */
export function getContemplativeBeats(episodeId: EpisodeId): ContemplativeBeat[] {
  if (isUnifiedContemplativeEpisode(episodeId)) return [];
  const def = SCENE_DEFINITIONS[episodeId];
  if (def) return def.contemplativeBeats;

  const ep = getEpisode(episodeId);

  if (episodeId === 'ruptura_1') {
    return [
      {
        actor: 'O Bode',
        text: 'No fundo da escada, o Bode retira o pano escuro que cobria o espelho do porão. Nenhum objeto é exigido.',
        audio: 'cloth',
        apply: (world) => ({
          ...world,
          limiarMirrorAwakened: true,
          dramaturgia: {
            ...world.dramaturgia,
            ruptura1Uncovered: true,
            ruptura1Stage: 'uncovered',
          },
        }),
      },
      {
        actor: 'A Cafeteria',
        text: `“${ep.originalQuote}” O vidro escurecido devolve apenas presença calma. Você contempla em silêncio e reconhece: “eu vi”.`,
        audio: 'manifestation',
        apply: (world) => ({
          ...world,
          limiarMirrorAwakened: true,
          dramaturgia: {
            ...world.dramaturgia,
            ruptura1Uncovered: true,
            ruptura1Stage: 'sealed',
            ruptura1ChosenObject: world.dramaturgia.ruptura1ChosenObject ?? 'silencio',
          },
        }),
      },
    ];
  }

  if (episodeId === '011') {
    return [
      {
        actor: 'O Bode',
        text: 'O Bode leva a tigela rasa de água limpa e o pano dobrado até a soleira da porta baixa e recua em silêncio.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          encounter011: {
            ...world.encounter011,
            stepId: 'm011_animal_bebe',
            bowlPlacedNearDoor: true,
            clothPlacedBesideBowl: true,
            bowlSurface: 'floor',
            clothSurface: 'floor',
            bowlFloorPos: { x: 66, y: 78 },
            clothFloorPos: { x: 54, y: 81 },
            bowlPos: { x: 66, y: 78 },
            clothPos: { x: 54, y: 81 },
            gaveSpace: true,
            animalState: 'sniffing',
          },
        }),
      },
      {
        actor: 'A Cafeteria',
        text: 'Quando o salão sossega, o animal ferido inclina-se na soleira e bebe metade da água por conta própria.',
        audio: 'animal_drink',
        apply: (world) => ({
          ...world,
          encounter011: {
            ...world.encounter011,
            stepId: 'm011_silencio_livre',
            animalState: 'drinking',
            waterLevel: 0.54,
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === '012') {
    return [
      {
        actor: 'O Bode',
        text: 'O Bode risca um fósforo curto e acompanha a xícara deslizar até deter-se limpa diante do fio de sal.',
        audio: 'ceramic',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, saltRingDrawn: true },
          encounter012: {
            ...world.encounter012,
            stepId: 'm012_silencio_livre',
            cupStoppedAtBoundary: true,
            flameStabilized: true,
            matchesLitByBode: true,
            voiceSpokeCalmly: true,
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === '013') {
    return [
      {
        actor: 'A Cafeteria',
        text: 'No meio do gesto automático rumo ao açúcar, a sineta de latão ressoa nítida: “Hoje não.” A voz atrás da porta agradece baixo.',
        audio: 'silver',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, rangNoBell: true, heardDoorVoice: true },
          encounter013: {
            ...world.encounter013,
            stepId: 'm013_silencio_livre',
            sugarActionStarted: true,
            bellRung: true,
            napkinNoticed: true,
            sugarDecision: 'set_down',
            voiceThanked: true,
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === '015') {
    return [
      {
        actor: 'O Bode',
        text: 'O Bode segura a faca limpa sobre o ponto tenso da corda e separa as fibras num único corte limpo. A xícara desliza solta pela madeira.',
        audio: 'silver',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, ropeCut: true },
          encounter015: {
            ...world.encounter015,
            stepId: 'm015_silencio_livre',
            cordCut: true,
            cutBy: 'bode',
            cupMovedFreelyAfterCut: true,
            bodePutKnifeAway: true,
            bodeKnifeStage: 'put_away',
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === '016') {
    return [
      {
        actor: 'A Cafeteria',
        text: 'Com o lampião aceso em fogo baixo, o primeiro degrau úmido e a prateleira de madeira revelam seus objetos sem ameaça.',
        audio: 'wood_creak',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, lanternLitOnStairs: true },
          encounter016: {
            ...world.encounter016,
            stepId: 'm016_silencio_livre',
            lanternLit: true,
            stepsIlluminated: true,
            shelfIlluminated: true,
            inspectedShelfItems:
              world.encounter016.inspectedShelfItems.length > 0
                ? world.encounter016.inspectedShelfItems
                : ['frasco_medo'],
            descentView: 'table',
            stepsDescended: 2,
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === '017') {
    return [
      {
        actor: 'O Bode',
        text: 'O Bode gira a xícara marcada, afasta a faca pequena, desloca a cadeira adulta vazia e desfaz a fileira rígida. A Cadeira Pequena permanece imóvel junto à parede.',
        audio: 'wood_creak',
        apply: (world) => ({
          ...world,
          portal1: { ...world.portal1, heardDoorVoice: true },
          encounter017: {
            ...world.encounter017,
            stepId: 'm017_silencio_livre',
            leftAsIsChosen: true,
            markedCupRotated: true,
            bodeCupRotated: true,
            bodeKnifePushedAside: true,
            bodeShiftedAdultChair: true,
            bodeCupNudgedOutOfLine: true,
            adultChairOffsetX: 22,
            voiceHeardNotLocked: true,
            conversationFinished: true,
          },
        }),
      },
    ];
  }

  if (episodeId === 'ruptura_2') {
    return [
      {
        actor: 'A Cafeteria',
        text: 'A sala inteira mudou de disposição: a mesa não encosta mais na parede e o relógio antigo parou. Nada pede conserto.',
        audio: 'wood_creak',
      },
      {
        actor: 'O Bode',
        text: `“${ep.originalQuote}” O Bode serve um café novo sem comentar a mudança. No canto da sala, pela primeira vez, a Cadeira Pequena volta-se discretamente de lado.`,
        audio: 'manifestation',
        apply: (world) => ({
          ...world,
          cadeiraTurned: true,
          dramaturgia: {
            ...world.dramaturgia,
            ruptura2Seated: true,
            smallChairOrientation: 'side',
            cadeiraPequenaSideways: true,
          },
        }),
      },
    ];
  }

  return [
    {
      actor: 'A Cafeteria',
      text: `“${ep.originalQuote}” — ${ep.situation}`,
      audio: 'ceramic',
    },
    {
      actor: 'O Bode',
      text: `O Bode realiza o gesto em seu ritmo calmo enquanto você acompanha em silêncio. ${ep.outcome}`,
      audio: 'manifestation',
    },
  ];
}

export type UnifiedContemplativeEpisodeId =
  | '001'
  | '002'
  | '003'
  | '004'
  | '005'
  | '006'
  | '007'
  | '008'
  | '009'
  | '010';

const UNIFIED_CONTEMPLATIVE_IDS: readonly UnifiedContemplativeEpisodeId[] = [
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
];

export function isUnifiedContemplativeEpisode(
  episodeId: EpisodeId | null | undefined
): episodeId is UnifiedContemplativeEpisodeId {
  return Boolean(
    episodeId && (UNIFIED_CONTEMPLATIVE_IDS as readonly string[]).includes(episodeId)
  );
}

export interface UnifiedObservantStepChoice {
  choiceId: string | null;
  label: string;
  delegatesToBode: boolean;
  /**
   * True when the current narrative beat is a meaningful personal decision of the
   * protagonist (e.g., accepting or declining coffee in 001, sweetening in 005/008,
   * approaching or stepping back at the cellar door in 007).
   * Contemplative accompaniment pauses cleanly so the player decides directly.
   */
  requiresPlayerDecision?: boolean;
  decisionPrompt?: string;
}

/**
 * Selects the canonical observant / Bode-delegated choice on the LIVE main encounter
 * for 001–010 without creating a separate summary adaptation:
 * - Never skips arrival (`mov1_rua` -> `entrar_porta` -> `mov2_limiar`).
 * - Pauses cleanly on meaningful personal decisions (001 coffee offer, 005 & 008 sweetener,
 *   007 cellar latch vs step back) so the player decides directly.
 * - Delegates material manipulations to O Bode using the exact same main encounter logic.
 */
export function getObservantChoiceForUnifiedEncounter(
  world: WorldState,
  episodeId: UnifiedContemplativeEpisodeId
): UnifiedObservantStepChoice | null {
  if (episodeId === '001') {
    const step = getEncounter001Step(world);
    if (step.isFreeLingering || step.choices.length === 0) return null;

    const refusedCoffee =
      world.preferences.refusedFirstCoffeeInitially ||
      world.encounter001.coffeeOfferStatus === 'waiting';

    if (
      (step.stepId === 'mov4_oferta_cafe' || step.stepId === 'mov4_que_cafe') &&
      !refusedCoffee &&
      !world.encounter001.coffeeServedInEncounter
    ) {
      return {
        choiceId: null,
        label: 'Decisão pessoal à mesa: aceitar ou recusar o café',
        delegatesToBode: false,
        requiresPlayerDecision: true,
        decisionPrompt:
          'Aceitar ou recusar o primeiro café é uma escolha pessoal — escolha diretamente acima para continuar acompanhando.',
      };
    }

    const preferredByStep: Partial<Record<string, string[]>> = {
      mov1_rua: ['entrar_porta'],
      mov2_limiar: ['aproximar_mesa'],
      mov3_contato_preparo: ['sentar_diante'],
      mov3_pergunta_diabo: ['perguntar_diabo'],
      mov3_resposta_bode: ['perguntar_lugar', 'retrucar_enigma'],
      mov3_retruca_enigma: ['seguir_para_mesa'],
      mov3_pergunta_lugar: ['seguir_para_mesa'],
      mov4_oferta_cafe: ['esperar_cafe'],
      mov4_que_cafe: ['esperar_cafe'],
      mov4_espera_cafe: ['seguir_sem_cafe'],
      mov5_pergunta_humana_1: ['falar_esforco'],
      mov5_pergunta_humana_2: ['perguntar_arrancar'],
      mov6_resposta_raizes: ['esperar_resposta_raizes'],
      mov6_resposta_sombra: ['continuar_cao'],
      mov6_cao_trancado: world.encounter001.coffeeServedInEncounter
        ? ['pausa_calor', 'resistir_sombra']
        : ['perguntar_aceitar_direto', 'resistir_sombra'],
      mov6_resistencia_sombra: world.encounter001.coffeeServedInEncounter
        ? ['pousar_dedos_xicara', 'perguntar_aceitar_apos_resistir']
        : ['perguntar_aceitar_apos_resistir'],
      mov6_toque_xicara: ['tocar_xicara'],
      mov6_aceitar_pergunta: ['ouvir_riso'],
      mov6_riso_trono: ['ouvir_trono'],
      mov6_escutar_trono: ['olhar_xicara_vapor'],
      mov7_vapor_escada: ['seguir_olhar_bode'],
      mov7_olhar_porta: ['olhar_porta_fundo'],
      mov7_luz_desce: ['continuar_final'],
      mov8_empurra_xicara: ['ficar_a_mesa'],
    };

    const preferredIds = preferredByStep[step.stepId] ?? [];
    const chosen =
      preferredIds
        .map((id) => step.choices.find((c) => c.id === id))
        .find((c): c is (typeof step.choices)[number] => Boolean(c)) ?? step.choices[0];

    return {
      choiceId: chosen.id,
      label: chosen.label,
      delegatesToBode: chosen.id === 'olhar_porta_fundo',
    };
  }

  if (episodeId === '002') {
    const step = getEncounter002Step(world);
    if (step.isFreeLingering || step.choices.length === 0) return null;

    const preferredByStep: Partial<Record<string, string[]>> = {
      m002_chegada: ['olhar_mesa_002', 'olhar_cafe_002'],
      m002_luz_excessiva: ['perguntar_mascara_luz_002', 'girar_colher_002'],
      m002_explorar_colher: ['observar_luz_filtrada_002', 'girar_colher_002', 'pedir_bode_pano_002', 'erguer_pano_002'],
      m002_filtrar_luz: ['comentar_desapareceu_002', 'retirar_pano_002'],
      m002_pano_retirado: ['perguntar_inteiro_002', 'observar_contraste_002'],
      m002_comparacao: ['permanecer_manha_002', 'devolver_pano_mesa_002'],
    };

    const preferredIds = preferredByStep[step.stepId] ?? [];
    const chosen =
      preferredIds
        .map((id) => step.choices.find((c) => c.id === id))
        .find((c): c is (typeof step.choices)[number] => Boolean(c)) ?? step.choices[0];

    return {
      choiceId: chosen.id,
      label: chosen.label,
      delegatesToBode:
        chosen.id === 'pedir_bode_pano_002' || chosen.id === 'comentar_desapareceu_002',
    };
  }

  if (episodeId === '003') {
    const step = getEncounter003Step(world);
    if (step.isFreeLingering || step.choices.length === 0) return null;

    const preferredByStep: Partial<Record<string, string[]>> = {
      m003_chegada: ['notar_quadro_003', 'olhar_frascos_003'],
      m003_quadro_palavras:
        world.encounter003.chalkBoardStage === 'written' && !world.encounter003.chalkWordsErased
          ? ['apagar_quadro_003']
          : ['olhar_lousa_limpa_003', 'perguntar_apagar_003'],
      m003_volta_sozinha: ['perguntar_humano_003', 'perguntar_rachadura_003'],
      m003_frascos_prateleira: [
        'observar_medo_quadro_003',
        'pedir_bode_abrir_003',
        'abrir_frasco_escuro_003',
      ],
      m003_medo_reaparece: ['resistir_nome_003'],
      m003_resistencia_xicara: ['dizer_medo_003'],
      m003_nome_dito: ['acompanhar_rotulo_003', 'oferecer_papel_003'],
      m003_rotulo_medo: ['observar_bode_guardar_003', 'fixar_frasco_prateleira_003'],
    };

    const preferredIds = preferredByStep[step.stepId] ?? [];
    const chosen =
      preferredIds
        .map((id) => step.choices.find((c) => c.id === id))
        .find((c): c is (typeof step.choices)[number] => Boolean(c)) ?? step.choices[0];

    return {
      choiceId: chosen.id,
      label: chosen.label,
      delegatesToBode:
        chosen.id === 'apagar_quadro_003' ||
        chosen.id === 'pedir_bode_abrir_003' ||
        chosen.id === 'acompanhar_rotulo_003' ||
        chosen.id === 'observar_bode_guardar_003',
    };
  }

  // Unified contemplative accompaniment for 004–010
  if (isPortal1MorningId(episodeId)) {
    const step = getPortal1MorningStep(world, episodeId);
    if (step.isFreeLingering || step.choices.length === 0) return null;

    const choiceId = getObservantChoiceForPortal1Morning(world, episodeId);
    if (!choiceId) {
      const promptByEpisode: Partial<Record<UnifiedContemplativeEpisodeId, string>> = {
        '005': 'Escolher entre o café puro ou adoçado depois da verdade pertence a você — decida diretamente acima.',
        '007': 'Testar o trinco do porão ou recuar em paz é uma decisão pessoal — escolha diretamente acima.',
        '008': 'Adoçar, manter puro ou deixar a xícara descansar é uma escolha livre sua — decida diretamente acima.',
      };
      return {
        choiceId: null,
        label: 'Decisão pessoal à mesa',
        delegatesToBode: false,
        requiresPlayerDecision: true,
        decisionPrompt:
          promptByEpisode[episodeId] ??
          'Esta escolha pertence ao protagonista — decida diretamente acima para continuar.',
      };
    }

    const found = step.choices.find((c) => c.id === choiceId) ?? step.choices[0];
    return {
      choiceId: found.id,
      label: found.label,
      delegatesToBode: /pedir_bode|acompanhar_bule|perguntar_tampa/.test(found.id),
    };
  }

  return null;
}

function mapEncounterAudioToSensory(
  cue: string
): NonNullable<SceneActionResult['sensory']>['audio'] | undefined {
  switch (cue) {
    case 'none':
      return undefined;
    case 'pour':
      return 'pour';
    case 'animal_drink':
      return 'animal_drink';
    case 'cloth':
      return 'cloth';
    case 'silver':
      return 'silver';
    case 'chalk':
      return 'chalk';
    case 'paper':
      return 'paper';
    case 'wood_creak':
      return 'wood_creak';
    case 'crack':
      return 'crack';
    case 'vinyl':
      return 'vinyl';
    case 'knife_sharpen':
      return 'knife_sharpen';
    case 'door_latch':
      return 'door_latch';
    case 'door_scratch':
      return 'door_scratch';
    case 'weary_voice':
      return 'weary_voice';
    case 'door_knock':
      return 'door_knock';
    case 'steam_presence':
    case 'lamp_flicker':
    case 'jar_open':
      return 'manifestation';
    default:
      return 'ceramic';
  }
}

function wakeMorningFromDwellingSilence(
  world: WorldState,
  episodeId: UnifiedContemplativeEpisodeId
): WorldState {
  const key = `encounter${episodeId}` as
    | 'encounter001'
    | 'encounter002'
    | 'encounter003'
    | 'encounter004'
    | 'encounter005'
    | 'encounter006'
    | 'encounter007'
    | 'encounter008'
    | 'encounter009'
    | 'encounter010';
  if (!world[key].isDwellingInSilence) return world;
  return {
    ...world,
    [key]: {
      ...world[key],
      isDwellingInSilence: false,
    },
  };
}

export function beginContemplativeScene(world: WorldState, episodeId: EpisodeId): SceneActionResult {
  const activeId = world.dramaturgia.activeEpisodeId;
  const alreadyCompleted = world.dramaturgia.completedEpisodes.includes(episodeId);
  const isCurrentActive = episodeId === activeId;

  if (episodeId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return {
      world,
      applied: false,
      reason: 'A câmara da Ruptura I ainda não foi alcançada na campanha.',
    };
  }

  // STRICT REVISIT ISOLATION:
  // Never switch activeEpisodeId to another already-completed episode inside the live campaign.
  if (!isCurrentActive && alreadyCompleted) {
    return {
      world,
      applied: false,
      reason:
        'Para revisitar uma xícara já concluída sem alterar a visita atual, abra uma revisita isolada.',
    };
  }

  const isAuthorizedNextAfterNonMorning =
    !isUnifiedContemplativeEpisode(activeId) &&
    getNextEpisodeId(activeId) === episodeId &&
    hasEpisodeLegitimateClosure(world, activeId);

  if (!isCurrentActive && !isAuthorizedNextAfterNonMorning) {
    return {
      world,
      applied: false,
      reason:
        'Acompanhe primeiro a visita atual no ritmo da cafeteria antes de contemplar outra xícara.',
    };
  }

  // UNIFIED IN-SCENE CONTEMPLATIVE PARTICIPATION FOR 001–010:
  if (isUnifiedContemplativeEpisode(episodeId)) {
    const nextChoice = getObservantChoiceForUnifiedEncounter(world, episodeId);
    if (!nextChoice) {
      return {
        world,
        applied: false,
        reason: 'Esta manhã já alcançou seu encerramento à mesa.',
      };
    }

    const awake = wakeMorningFromDwellingSilence(world, episodeId);
    const nextWorld: WorldState = {
      ...awake,
      dramaturgia: {
        ...awake.dramaturgia,
        sceneRuntime: {
          ...awake.dramaturgia.sceneRuntime,
          contemplativeActive: true,
          contemplativeEpisodeId: episodeId,
          contemplativeBeatIndex: 0,
        },
      },
      lastObservation:
        'Acompanhamento contemplativo ativo na própria cena — siga no seu ritmo ou aja diretamente à mesa.',
    };

    return {
      world: nextWorld,
      applied: true,
      sensory: {
        audio: 'paper',
        observation: nextWorld.lastObservation,
      },
    };
  }

  // Preserved beat-based contemplative flow for 011–036 and Ruptura I/II
  const beats = getContemplativeBeats(episodeId);
  const firstBeat = beats[0];
  let nextWorld = isCurrentActive ? world : enterEpisode(world, episodeId);
  if (firstBeat?.apply) {
    nextWorld = firstBeat.apply(nextWorld);
  }
  nextWorld = {
    ...nextWorld,
    dramaturgia: {
      ...nextWorld.dramaturgia,
      sceneRuntime: {
        ...nextWorld.dramaturgia.sceneRuntime,
        contemplativeActive: true,
        contemplativeEpisodeId: episodeId,
        contemplativeBeatIndex: 0,
      },
    },
    lastObservation: firstBeat?.text ?? nextWorld.lastObservation,
  };
  return {
    world: nextWorld,
    applied: true,
    sensory: {
      audio: firstBeat?.audio,
      observation: firstBeat?.text,
    },
  };
}

export function advanceContemplativeScene(
  world: WorldState
): {
  world: WorldState;
  finished: boolean;
  awaitingDecision?: boolean;
  sensory?: SceneActionResult['sensory'];
} {
  const rt = world.dramaturgia.sceneRuntime;
  if (!rt.contemplativeActive || !rt.contemplativeEpisodeId) {
    return { world, finished: false };
  }
  const epId = rt.contemplativeEpisodeId;

  // UNIFIED IN-SCENE STEPPING FOR 001–010:
  if (isUnifiedContemplativeEpisode(epId)) {
    const nextChoice = getObservantChoiceForUnifiedEncounter(world, epId);
    if (!nextChoice) {
      const prevVerified = world.dramaturgia.sceneRuntime.contemplativeVerifiedEpisodes;
      const nextVerified = prevVerified.includes(epId) ? prevVerified : [...prevVerified, epId];
      const settled: WorldState = {
        ...world,
        visit: {
          ...world.visit,
          episodeId: epId,
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...world.dramaturgia,
          sceneRuntime: {
            ...world.dramaturgia.sceneRuntime,
            contemplativeActive: false,
            contemplativeEpisodeId: null,
            contemplativeBeatIndex: 0,
            contemplativeVerifiedEpisodes: nextVerified,
          },
        },
      };
      return {
        world: settled,
        finished: true,
        sensory: { audio: 'manifestation', observation: settled.lastObservation },
      };
    }

    if (nextChoice.requiresPlayerDecision || !nextChoice.choiceId) {
      const prompt =
        nextChoice.decisionPrompt ??
        'Esta escolha pertence ao protagonista — decida diretamente à mesa para seguir acompanhando.';
      return {
        world: {
          ...world,
          lastObservation: prompt,
        },
        finished: false,
        awaitingDecision: true,
        sensory: { audio: 'paper', observation: prompt },
      };
    }

    const awakeWorld = wakeMorningFromDwellingSilence(world, epId);

    const transition =
      epId === '001'
        ? advanceEncounter001(awakeWorld, nextChoice.choiceId)
        : epId === '002'
          ? advanceEncounter002(awakeWorld, nextChoice.choiceId)
          : epId === '003'
            ? advanceEncounter003(awakeWorld, nextChoice.choiceId)
            : advancePortal1Morning(awakeWorld, epId, nextChoice.choiceId);

    const stepped = transition.world;
    const isNowFinished =
      stepped.dramaturgia.completedEpisodes.includes(epId) &&
      getObservantChoiceForUnifiedEncounter(stepped, epId) === null;

    if (isNowFinished) {
      const prevVerified = stepped.dramaturgia.sceneRuntime.contemplativeVerifiedEpisodes;
      const nextVerified = prevVerified.includes(epId) ? prevVerified : [...prevVerified, epId];
      const finalized: WorldState = {
        ...stepped,
        visit: {
          ...stepped.visit,
          episodeId: epId,
          phase: 'lingering',
          lingeredAfterConclusion: true,
        },
        dramaturgia: {
          ...stepped.dramaturgia,
          sceneRuntime: {
            ...stepped.dramaturgia.sceneRuntime,
            contemplativeActive: false,
            contemplativeEpisodeId: null,
            contemplativeBeatIndex: 0,
            contemplativeVerifiedEpisodes: nextVerified,
            episodeOutcomes: {
              ...stepped.dramaturgia.sceneRuntime.episodeOutcomes,
              [epId]: 'observed',
            },
          },
        },
      };
      return {
        world: finalized,
        finished: true,
        sensory: {
          audio: 'manifestation',
          observation: finalized.lastObservation,
        },
      };
    }

    const continued: WorldState = {
      ...stepped,
      dramaturgia: {
        ...stepped.dramaturgia,
        sceneRuntime: {
          ...stepped.dramaturgia.sceneRuntime,
          contemplativeActive: true,
          contemplativeEpisodeId: epId,
          contemplativeBeatIndex: rt.contemplativeBeatIndex + 1,
        },
      },
    };
    return {
      world: continued,
      finished: false,
      sensory: {
        audio: mapEncounterAudioToSensory(transition.audioCue),
        observation: continued.lastObservation,
      },
    };
  }

  // Preserved beat-based contemplative advancement for 004–036 and Ruptura I/II
  const beats = getContemplativeBeats(epId);
  const nextIdx = rt.contemplativeBeatIndex + 1;

  if (nextIdx < beats.length) {
    const beat = beats[nextIdx];
    let mutated = beat.apply ? beat.apply(world) : world;
    mutated = {
      ...mutated,
      dramaturgia: {
        ...mutated.dramaturgia,
        sceneRuntime: {
          ...mutated.dramaturgia.sceneRuntime,
          contemplativeActive: true,
          contemplativeEpisodeId: epId,
          contemplativeBeatIndex: nextIdx,
        },
      },
      lastObservation: beat.text,
    };
    return {
      world: mutated,
      finished: false,
      sensory: { audio: beat.audio, observation: beat.text },
    };
  }

  const ep = getEpisode(epId);
  const prevVerified = world.dramaturgia.sceneRuntime.contemplativeVerifiedEpisodes;
  const nextVerified = prevVerified.includes(epId) ? prevVerified : [...prevVerified, epId];
  const closed: WorldState = {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
        contemplativeVerifiedEpisodes: nextVerified,
      },
    },
  };
  const concluded = concludeEpisode(closed, epId, {
    variation: 'observed',
    customObservation: `Você acompanhou a cena em silêncio. ${ep.outcome}`,
    outcomeMode: 'observed',
  });
  return {
    world: concluded,
    finished: true,
    sensory: { audio: 'manifestation', observation: concluded.lastObservation },
  };
}

export function cancelContemplativeScene(world: WorldState): WorldState {
  return {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
  };
}

// Backwards-compatible wrapper exports for clean migration of callers/tests
export const serveFirstCoffeeInScene001 = (world: WorldState): WorldState =>
  executeSceneAction(world, '001', 'serve_first_coffee').world;
export const observeSteamStairsInScene001 = (world: WorldState): WorldState =>
  executeSceneAction(world, '001', 'observe_steam_stairs').world;
export const discoverCellarDoorInScene001 = (world: WorldState): WorldState =>
  executeSceneAction(world, '001', 'discover_cellar_door').world;
export const inspectSpoonInScene002 = (world: WorldState): WorldState =>
  executeSceneAction(world, '002', 'inspect_spoon_002').world;
export const filterGlareInScene002 = (world: WorldState): WorldState =>
  executeSceneAction(world, '002', 'filter_glare_002').world;
export const compareReflectionsInScene002 = (world: WorldState): WorldState =>
  executeSceneAction(world, '002', 'compare_reflections_002').world;
export const openJarInScene003 = (world: WorldState, jarId: JarId): WorldState =>
  executeSceneAction(world, '003', 'open_jar_003', jarId).world;
export const labelMedoJarInScene003 = (world: WorldState): WorldState =>
  executeSceneAction(world, '003', 'label_medo_jar_003').world;

export function completeArrivalFromRain(world: WorldState): WorldState {
  return {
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
    },
    lastObservation:
      'A chuva fica para trás. Dentro da cafeteria silenciosa, o Bode prepara o primeiro café diante de uma xícara ainda vazia.',
  };
}
