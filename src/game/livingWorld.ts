import { BodePose, EpisodeId, WorldState } from './types';

/**
 * Contextual autonomous micro-activities for O Bode across the seated mornings.
 * Purely deterministic acting & spatial presence — zero LLM, zero timers forcing
 * player choices, and NEVER overrides protected dramatic poses or advances beats.
 */
export type BodeLivingActivityId =
  | 'repouso_atento'
  | 'olhar_chuva'
  | 'beber_cafe'
  | 'observar_xicara'
  | 'olhar_cadeira_009'
  | 'escutar_porta_010'
  | 'escuta_quieta';

export interface BodeLivingActivitySpec {
  id: BodeLivingActivityId;
  pose: BodePose;
  /** Subtle visual orientation offset in px/deg applied only to Bode's actor frame */
  subtleShiftX: number;
  subtleTiltDeg: number;
  /** Discreet accessible/diegetic description (never shown as loud HUD chatter) */
  quietCue: string;
  /** Optional very soft physical sound when Bode sips his own cup */
  softAudio: 'ceramic' | 'none';
}

export const BODE_LIVING_ACTIVITIES: Record<BodeLivingActivityId, BodeLivingActivitySpec> = {
  repouso_atento: {
    id: 'repouso_atento',
    pose: 'repouso',
    subtleShiftX: 0,
    subtleTiltDeg: 0,
    quietCue: 'O Bode repousa as mãos quietas sobre o balcão.',
    softAudio: 'none',
  },
  olhar_chuva: {
    id: 'olhar_chuva',
    pose: 'olhar_janela',
    subtleShiftX: -6,
    subtleTiltDeg: -1.4,
    quietCue: 'O Bode acompanha por um instante a chuva nos vidros altos.',
    softAudio: 'none',
  },
  beber_cafe: {
    id: 'beber_cafe',
    pose: 'beber',
    subtleShiftX: -2,
    subtleTiltDeg: 0.6,
    quietCue: 'O Bode toma um gole calmo da própria xícara.',
    softAudio: 'ceramic',
  },
  observar_xicara: {
    id: 'observar_xicara',
    pose: 'olhar_xicara',
    subtleShiftX: 2,
    subtleTiltDeg: 0.9,
    quietCue: 'O Bode observa o vapor perder força sobre a madeira.',
    softAudio: 'none',
  },
  olhar_cadeira_009: {
    id: 'olhar_cadeira_009',
    pose: 'inclinacao_cabeca',
    subtleShiftX: 7,
    subtleTiltDeg: 1.8,
    quietCue: 'O Bode pousa o olhar sereno sobre a cadeira vazia ao seu lado.',
    softAudio: 'none',
  },
  escutar_porta_010: {
    id: 'escutar_porta_010',
    pose: 'escuta',
    subtleShiftX: 6,
    subtleTiltDeg: 1.5,
    quietCue: 'O Bode inclina levemente a cabeça na direção da porta baixa.',
    softAudio: 'none',
  },
  escuta_quieta: {
    id: 'escuta_quieta',
    pose: 'escuta',
    subtleShiftX: 0,
    subtleTiltDeg: 0.5,
    quietCue: 'O Bode escuta a chuva e o silêncio da sala sem pressa.',
    softAudio: 'none',
  },
};

const PROTECTED_DRAMATIC_POSES: readonly BodePose[] = [
  'servir_cafe',
  'manipular_objeto',
  'direcionar_porta',
  'empurrar_xicara',
];

/**
 * Returns the calm, morning-specific sequence of autonomous micro-activities
 * that reflect O Bode inhabiting the café as an autonomous host.
 */
export function getBodeActivitySequenceForEpisode(
  episodeId: EpisodeId
): readonly BodeLivingActivityId[] {
  if (episodeId === '009') {
    return ['repouso_atento', 'olhar_cadeira_009', 'olhar_chuva', 'escuta_quieta'];
  }
  if (episodeId === '010') {
    return ['escutar_porta_010', 'escuta_quieta', 'observar_xicara', 'olhar_chuva'];
  }
  if (episodeId === '004') {
    return ['repouso_atento', 'observar_xicara', 'olhar_chuva', 'beber_cafe'];
  }
  return ['repouso_atento', 'olhar_chuva', 'beber_cafe', 'observar_xicara'];
}

/**
 * Selects O Bode's next subtle autonomous micro-activity without ever overriding
 * protected dramatic poses (pouring, directing to cellar door, manipulating objects).
 */
export function selectNextAutonomousBodeActivity(
  episodeId: EpisodeId,
  basePose: BodePose,
  currentActivityId: BodeLivingActivityId | null
): BodeLivingActivitySpec | null {
  if (PROTECTED_DRAMATIC_POSES.includes(basePose)) {
    return null;
  }
  const sequence = getBodeActivitySequenceForEpisode(episodeId);
  if (!currentActivityId) {
    return BODE_LIVING_ACTIVITIES[sequence[1] ?? sequence[0]];
  }
  const idx = sequence.indexOf(currentActivityId);
  const nextId = idx === -1 ? sequence[0] : sequence[(idx + 1) % sequence.length];
  return BODE_LIVING_ACTIVITIES[nextId];
}

/**
 * Tactile, zero-reward physical feedback when the player interacts directly
 * with matter on the frontal oak tabletop (Mesa Viva principle).
 */
export type TabletopMaterialGesture =
  | 'warm_hands_on_cup'
  | 'nudge_cup_on_oak'
  | 'touch_untouched_cup_009'
  | 'touch_iron_kettle_009'
  | 'touch_floor_cup_010'
  | 'gaze_rain_window';

export interface MaterialSensoryFeedback {
  /** Brief grounded sensory impression — purely tactile, never grants narrative points */
  impression: string;
  /** True physical sound cue (strictly 'none' when 009 silence demands quietude) */
  audioCue: 'ceramic' | 'wood_creak' | 'none';
  /** Whether the coffee surface visibly ripples */
  rippleCoffee: boolean;
  /** Whether a subtle coffee ring can form on the oak tabletop */
  leavesSubtleRing: boolean;
}

/**
 * Evaluates pure material/tactile feedback grounded in actual physical state
 * (cup fill, real coffee temperature, episode atmosphere) without ever
 * concluding an episode or inventing supernatural rewards.
 */
export function evaluateTabletopMaterialGesture(
  world: WorldState,
  episodeId: EpisodeId,
  gesture: TabletopMaterialGesture
): MaterialSensoryFeedback {
  const cup = world.tableObjects.xicara;

  switch (gesture) {
    case 'warm_hands_on_cup': {
      if (cup.fill <= 0.08) {
        return {
          impression: 'A cerâmica vazia conserva apenas o peso seco e morno da manhã.',
          audioCue: 'ceramic',
          rippleCoffee: false,
          leavesSubtleRing: false,
        };
      }
      if (cup.heat >= 0.58) {
        return {
          impression: 'O calor vivo da porcelana sobe pelas palmas devagar; o café responde em anéis sutis.',
          audioCue: 'ceramic',
          rippleCoffee: true,
          leavesSubtleRing: false,
        };
      }
      if (cup.heat >= 0.28) {
        return {
          impression: 'A xícara já perdeu o primeiro ardor — repousa morna contra os dedos.',
          audioCue: 'ceramic',
          rippleCoffee: true,
          leavesSubtleRing: false,
        };
      }
      return {
        impression: 'O café esfriou junto à madeira; a superfície escura quase não se move ao toque.',
        audioCue: 'ceramic',
        rippleCoffee: true,
        leavesSubtleRing: false,
      };
    }

    case 'nudge_cup_on_oak': {
      const canRing = cup.fill > 0.14 && cup.heat > 0.25;
      return {
        impression: canRing
          ? 'O pires desliza um centímetro sobre o carvalho antigo e deixa um halo tênue de umidade.'
          : 'A cerâmica desliza devagar sobre o veio gasto da mesa.',
        audioCue: 'ceramic',
        rippleCoffee: cup.fill > 0.08,
        leavesSubtleRing: canRing,
      };
    }

    case 'touch_untouched_cup_009':
      return {
        impression: 'Você detém a mão junto à borda. A segunda xícara permanece servida e intocada diante da cadeira vazia.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };

    case 'touch_iron_kettle_009':
      return {
        impression: 'O ferro fosco do bule é pesado e denso — guarda o calor sem devolver ruído.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };

    case 'touch_floor_cup_010': {
      const stage = world.encounter010.doorCupReductionStage;
      return {
        impression:
          stage >= 2
            ? 'Da mesa, nota-se apenas o fundo escuro restante na xícara diante da soleira baixa.'
            : stage === 1
              ? 'Sem que ninguém se aproximasse, o café diante da porta baixa já desceu quase à metade.'
              : 'A xícara pousada no chão solta um fio quieto de vapor diante da madeira fechada.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };
    }

    case 'gaze_rain_window':
      return {
        impression:
          episodeId === '009'
            ? 'A chuva escorre pelos vidros altos; lá dentro, o silêncio ao lado da cadeira vazia não pede nada.'
            : 'Os fios de chuva descem devagar pelo vidro embaçado enquanto a sala respira no próprio ritmo.',
        audioCue: 'none',
        rippleCoffee: false,
        leavesSubtleRing: false,
      };
  }
}

/**
 * Maps direct clicking/listening at the low door behind the chair in Cup 010
 * to the natural next listening choice — enabling stage-first diegetic play
 * without requiring the player to click through repetitive linear text buttons.
 * Returns null once the 5 off-stage sound/voice events have finished (or when
 * the player must freely choose what to do with the optional napkin).
 */
export function getDirectDoorListenChoiceFor010(world: WorldState): string | null {
  switch (world.encounter010.stepId) {
    case 'm010_chegada_porta_atras':
      return 'escutar_arranhao_010';
    case 'm010_arranhao':
      return 'escutar_nao_010';
    case 'm010_nao':
      return 'escutar_chega_010';
    case 'm010_chega':
      return 'escutar_eu_avisei_010';
    case 'm010_eu_avisei':
      return 'escutar_ultima_batida_010';
    default:
      return null;
  }
}

/**
 * In Cup 009 (A Cadeira Vazia), dwelling genuinely in silence or observing the
 * empty chair can organically let the wooden chair creak without rushing or
 * forcing a text button click. Returns true only during the quiet beats before
 * the chair has creaked.
 */
export function shouldTriggerAutonomousChairCreakIn009(world: WorldState): boolean {
  const enc = world.encounter009;
  if (world.dramaturgia.activeEpisodeId !== '009') return false;
  if (enc.chairCreaked) return false;
  return (
    enc.stepId === 'm009_bule_ferro_silencioso' ||
    enc.stepId === 'm009_silencio_rangido' ||
    enc.isDwellingInSilence
  );
}
