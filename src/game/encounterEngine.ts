import { stepTableSimulation } from './simulation';
import { TextVoiceProfile } from './textSound';
import { BodePose, CameraFraming, TableObjectId, TableObjectState, WorldState } from './types';

export type EncounterVoiceKind = 'narration' | 'protagonist_speech' | 'bode_speech';

export type EncounterChoiceKind = 'speech' | 'action';

export type EncounterAudioCue =
  | 'threshold'
  | 'pour'
  | 'kettle_brew'
  | 'cup_slide'
  | 'sip'
  | 'ceramic'
  | 'silver'
  | 'cloth'
  | 'chalk'
  | 'cork'
  | 'glass'
  | 'lamp_flicker'
  | 'crack'
  | 'steam_presence'
  | 'wood_creak'
  | 'vinyl'
  | 'knife_sharpen'
  | 'door_latch'
  | 'door_scratch'
  | 'weary_voice'
  | 'voice_nao'
  | 'voice_chega'
  | 'voice_eu_avisei'
  | 'door_knock'
  | 'none';

export interface EncounterChoiceSpec {
  id: string;
  label: string;
  kind: EncounterChoiceKind;
}

export interface EncounterBeatView<TStepId extends string = string> {
  stepId: TStepId;
  movement: number;
  movementTitle: string;
  /** Distinguishes literary narration vs. protagonist spoken lines vs. Bode spoken lines */
  voiceKind: EncounterVoiceKind | null;
  speaker: 'O Bode' | 'Você' | null;
  /** Pure subjective literary prose (never mechanical descriptions of visible animations) */
  sensoryProse?: string;
  /** Internal acting/staging metadata ONLY — never displayed as narrative copy */
  actingCue?: string;
  lines: string[];
  /** Optional explicit interlocutor voice profile per entry in `lines` (overrides punctuation heuristics) */
  lineSpeakers?: readonly TextVoiceProfile[];
  bodePose: BodePose;
  recommendedFraming: CameraFraming;
  choices: EncounterChoiceSpec[];
  /** Whether the player may pause conversation to dwell freely in real silence */
  allowDwellingSilence: boolean;
  canManipulateCup: boolean;
  canAskForCoffee: boolean;
  canInspectDoor: boolean;
  showSteamStaircase: boolean;
  /** Brief subtle vapor foreshadowing before Movimento VII */
  steamForeshadowPulse: boolean;
  isFreeLingering: boolean;
}

export interface EncounterTransitionResult {
  world: WorldState;
  audioCue: EncounterAudioCue;
  changed: boolean;
  rejected?: boolean;
  reason?: string;
}

export interface LiquidTransferResult {
  objects: Record<TableObjectId, TableObjectState>;
  transferred: number;
  kettleDepleted: boolean;
  cupWasFull: boolean;
}

/**
 * Strictly validates that a submitted choiceId belongs to the active beat's choices.
 * Invalid choice IDs MUST NEVER advance an encounter.
 */
export function validateEncounterChoice<TStepId extends string>(
  beat: EncounterBeatView<TStepId>,
  choiceId: string
): { valid: true; choice: EncounterChoiceSpec } | { valid: false; reason: string } {
  const trimmed = choiceId.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Identificador de escolha vazio.' };
  }
  const found = beat.choices.find((c) => c.id === trimmed);
  if (!found) {
    return {
      valid: false,
      reason: `Escolha "${choiceId}" não pertence ao momento atual (${beat.stepId}).`,
    };
  }
  return { valid: true, choice: found };
}

type SeatedEncounterKey =
  | 'encounter001'
  | 'encounter002'
  | 'encounter003'
  | 'encounter004'
  | 'encounter005'
  | 'encounter006'
  | 'encounter007'
  | 'encounter008'
  | 'encounter009'
  | 'encounter010'
  | 'encounter014';

function getSeatedEncounterKey(episodeId: WorldState['dramaturgia']['activeEpisodeId']): SeatedEncounterKey {
  switch (episodeId) {
    case '002':
      return 'encounter002';
    case '003':
      return 'encounter003';
    case '004':
      return 'encounter004';
    case '005':
      return 'encounter005';
    case '006':
      return 'encounter006';
    case '007':
      return 'encounter007';
    case '008':
      return 'encounter008';
    case '009':
      return 'encounter009';
    case '010':
      return 'encounter010';
    case '014':
      return 'encounter014';
    default:
      return 'encounter001';
  }
}

/**
 * Enters TRUE contemplative silence across any active seated encounter (001–010, 014):
 * hides/softens dialogue into peaceful café habitation.
 * NEVER advances the step, NEVER fabricates spoken lines, and NEVER scores/counts silence.
 */
export function enterDwellingSilence(world: WorldState): EncounterTransitionResult {
  const key = getSeatedEncounterKey(world.dramaturgia.activeEpisodeId);
  const enc = world[key];
  if (enc.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      [key]: {
        ...enc,
        isDwellingInSilence: true,
        bodeIdleBehavior: 'repouso',
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

/**
 * Leaves contemplative silence and resumes the exact same beat without skipping or mutating dialogue.
 */
export function exitDwellingSilence(world: WorldState): EncounterTransitionResult {
  const key = getSeatedEncounterKey(world.dramaturgia.activeEpisodeId);
  const enc = world[key];
  if (!enc.isDwellingInSilence) {
    return { world, audioCue: 'none', changed: false };
  }
  return {
    world: {
      ...world,
      [key]: {
        ...enc,
        isDwellingInSilence: false,
        bodeIdleBehavior: null,
      },
    },
    audioCue: 'none',
    changed: true,
  };
}

const LIVING_IDLE_CYCLE: readonly BodePose[] = [
  'repouso',
  'olhar_janela',
  'beber',
  'olhar_xicara',
  'repouso',
];

const PROTECTED_DRAMATIC_POSES: readonly BodePose[] = [
  'servir_cafe',
  'manipular_objeto',
  'direcionar_porta',
  'empurrar_xicara',
];

function canRunIdleCycleForEncounter(enc: {
  isDwellingInSilence: boolean;
  conversationFinished: boolean;
  bodePose: BodePose;
}): boolean {
  if (enc.isDwellingInSilence) return true;
  if (!enc.conversationFinished) return false;
  return !PROTECTED_DRAMATIC_POSES.includes(enc.bodePose);
}

/**
 * Advances O Bode's calm living-café idle posture while inhabiting silence or lingering.
 * Never advances dialogue, never adds urgency or timers, and NEVER overrides active dramatic poses.
 */
export function selectNextIdleBehavior(current: BodePose | null, basePose: BodePose): BodePose {
  const active = current ?? basePose;
  const idx = LIVING_IDLE_CYCLE.indexOf(active);
  if (idx === -1) return 'olhar_janela';
  return LIVING_IDLE_CYCLE[(idx + 1) % LIVING_IDLE_CYCLE.length];
}

export function applyBodeIdleCycle(world: WorldState): EncounterTransitionResult {
  const key = getSeatedEncounterKey(world.dramaturgia.activeEpisodeId);
  const enc = world[key];
  if (!canRunIdleCycleForEncounter(enc)) {
    return { world, audioCue: 'none', changed: false };
  }
  const nextPose = selectNextIdleBehavior(enc.bodeIdleBehavior, enc.bodePose);
  return {
    world: {
      ...world,
      [key]: {
        ...enc,
        bodeIdleBehavior: nextPose,
      },
    },
    audioCue: nextPose === 'beber' ? 'ceramic' : 'none',
    changed: nextPose !== enc.bodeIdleBehavior,
  };
}

/**
 * Transfers liquid from the copper kettle (bule) into the player's cup (xicara)
 * with STRICT conservation of liquid mass: never pours more than exists in the kettle,
 * and never exceeds the cup's 1.0 capacity.
 */
export function transferCoffeeFromKettleToCup(
  objects: Record<TableObjectId, TableObjectState>,
  desiredAmount = 0.88
): LiquidTransferResult {
  const bule = objects.bule;
  const cup = objects.xicara;

  const cupRoom = Math.max(0, Number((1 - cup.fill).toFixed(2)));
  if (cupRoom <= 0.02) {
    return { objects, transferred: 0, kettleDepleted: bule.fill <= 0.02, cupWasFull: true };
  }

  const available = Math.max(0, Number(bule.fill.toFixed(2)));
  if (available <= 0.02) {
    return { objects, transferred: 0, kettleDepleted: true, cupWasFull: false };
  }

  const actualTransfer = Number(Math.min(available, cupRoom, desiredAmount).toFixed(2));
  const nextBuleFill = Math.max(0, Number((available - actualTransfer).toFixed(2)));
  const nextCupFill = Math.min(1, Number((cup.fill + actualTransfer).toFixed(2)));

  // Thermal mixing weighted by existing cup liquid vs freshly poured kettle liquid
  const totalVol = Math.max(0.01, cup.fill + actualTransfer);
  const blendedHeat = Number(
    Math.min(0.98, (cup.fill * cup.heat + actualTransfer * Math.max(0.92, bule.heat)) / totalVol).toFixed(2)
  );

  return {
    objects: {
      ...objects,
      bule: {
        ...bule,
        fill: nextBuleFill,
        active: nextBuleFill > 0.02,
      },
      xicara: {
        ...cup,
        fill: nextCupFill,
        heat: blendedHeat,
        active: nextCupFill > 0.02,
      },
    },
    transferred: actualTransfer,
    kettleDepleted: nextBuleFill <= 0.02,
    cupWasFull: false,
  };
}

export interface LiquidConsumptionResult {
  cup: TableObjectState;
  consumed: number;
  hadLiquid: boolean;
}

/** Minimum physical liquid volume required to take an actual sip (never erases sub-threshold residue) */
export const MIN_DRINKABLE_VOLUME = 0.005;

/** Visual presentation threshold used by UI sprites to display an empty vs. filled cup */
export const CUP_VISUAL_EMPTY_THRESHOLD = 0.02;

/**
 * Conservation-strict cup liquid consumption helper (§6).
 * Preserves exact unrounded physical volume without ever spontaneously zeroing
 * minimal remaining liquid when no consumption occurs, and keeps physical presence
 * (`fill > 0`) cleanly separated from UI display thresholds (`CUP_VISUAL_EMPTY_THRESHOLD`).
 */
export function consumeCupLiquidWithReport(
  cup: TableObjectState,
  amount: number
): LiquidConsumptionResult {
  const safeCurrent = Math.max(0, Math.min(1, Number.isFinite(cup.fill) ? cup.fill : 0));
  const safeAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  if (safeAmount <= 0 || safeCurrent < MIN_DRINKABLE_VOLUME) {
    return {
      cup: {
        ...cup,
        fill: safeCurrent,
        active: safeCurrent > 0,
      },
      consumed: 0,
      hadLiquid: false,
    };
  }
  const actualConsumed = Math.min(safeCurrent, safeAmount);
  const nextFill = Math.max(0, Math.min(safeCurrent, safeCurrent - actualConsumed));
  return {
    cup: {
      ...cup,
      fill: nextFill,
      active: nextFill > 0,
    },
    consumed: actualConsumed,
    hadLiquid: actualConsumed > 0,
  };
}

/**
 * Convenience wrapper returning the updated cup state with strict liquid conservation.
 */
export function consumeCupLiquid(cup: TableObjectState, amount: number): TableObjectState {
  return consumeCupLiquidWithReport(cup, amount).cup;
}

/**
 * Explicitly brews a fresh copper kettle when the kettle is depleted,
 * rather than silently inventing liquid during a transfer.
 */
export function replenishKettleFreshBrew(
  objects: Record<TableObjectId, TableObjectState>
): Record<TableObjectId, TableObjectState> {
  return {
    ...objects,
    bule: {
      ...objects.bule,
      fill: 0.96,
      heat: 0.96,
      active: true,
    },
  };
}

/**
 * Shared contemplative world time step usable from BOTH the frontal encounter
 * and the top-down Mesa Viva so coffee temperature evolves coherently across all perspectives.
 */
export function stepEncounterWorldTime(
  world: WorldState,
  dtSeconds: number,
  limiarResonance = 0
): WorldState {
  if (dtSeconds <= 0) return world;
  const nextObjects = stepTableSimulation(world.tableObjects, dtSeconds, limiarResonance);
  if (nextObjects === world.tableObjects) return world;
  return {
    ...world,
    tableObjects: nextObjects,
  };
}
