import { stepTableSimulation } from './simulation';
import { TextVoiceProfile } from './textSound';
import { BodePose, CameraFraming, TableObjectId, TableObjectState, WorldState } from './types';

export type EncounterVoiceKind = 'narration' | 'protagonist_speech' | 'bode_speech';

export type EncounterChoiceKind = 'speech' | 'action';

/**
 * Explicit dramaturgical beat classification (Etapa 1.3):
 * Separates pure reading continuation from personal decisions, material actions,
 * and contemplative observation without inferring solely from `choices.length`.
 */
export type EncounterBeatKind =
  | 'reading_advance'
  | 'personal_decision'
  | 'material_action'
  | 'contemplative_observation';

/**
 * Fundamental narrative conduction rule (v49 — Item 1):
 * Explicitly defines who conducts the next event in every narrative beat.
 */
export type ConductionOwner =
  | 'player_action'
  | 'bode_action'
  | 'environment_event'
  | 'personal_decision'
  | 'reading';

/**
 * Distinguishes literary dialogue choices shown in the reading band from
 * world-object actions performed directly in the café environment.
 */
export type ChoicePresentation = 'dialogue' | 'world_action' | 'assisted_fallback';

/**
 * Single authoritative clock owner for autonomous scenic transformations (Items 2 & 3).
 * - 'dialogue': DialogueBand advances after reading settles AND any active scenic staging completes.
 * - 'scene': The scene's own physical/audio sequence (e.g. Cup 003 chalkboard erase, Cup 009 silent pour
 *   and chair creak, Cup 010 acoustic listening, Cup 015 knife cleanup) owns progression — DialogueBand
 *   never runs a competing timer.
 */
export type StagingAuthority = 'dialogue' | 'scene';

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
  | 'lock_key_engage'
  | 'lock_key_friction'
  | 'lock_cover_play'
  | 'lock_interference_hit'
  | 'lock_cover_slide'
  | 'lock_linkage_move'
  | 'lock_batente_stop'
  | 'lock_key_withdraw'
  | 'door_knock'
  | 'animal_drink'
  | 'none';

export interface EncounterChoiceSpec {
  id: string;
  label: string;
  kind: EncounterChoiceKind;
  /**
   * Controls whether this choice is rendered inside the literary dialogue band ('dialogue')
   * or executed directly through world objects / discreet assistance ('world_action' | 'assisted_fallback').
   * Domain reducers continue validating and accepting all choices regardless of presentation.
   */
  presentation?: ChoicePresentation;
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
  /** Explicit beat classification (Etapa 1.3) */
  beatKind?: EncounterBeatKind;
  /** Fundamental conduction owner (Item 1): who conducts the next event */
  conductionOwner?: ConductionOwner;
  /**
   * For `bode_action` or `environment_event` beats: choice id that advances the narrative
   * autonomously once reading finishes and the scenic transformation completes.
   */
  autonomousAdvanceChoiceId?: string;
  /** Calm pacing delay (ms) before autonomous Bode/environment conduction advances */
  autonomousDelayMs?: number;
  /**
   * Authoritative staging owner (Items 2 & 3): when `'scene'`, the view's own physical/audio
   * choreography governs progression and `DialogueBand` never schedules a competing timer.
   */
  stagingAuthority?: StagingAuthority;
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

const PURE_READING_CONTINUATION_LABEL_RE =
  /^(continuar|continuar ouvindo|aguardar|aguardar a resposta|escutar|acompanhar o silêncio|ficar à mesa|ouvir|seguir)$/i;

/**
 * Resolves the explicit beat kind by real nature rather than blindly checking `choices.length > 1` (Item 3).
 * Complementary material operations (e.g., placing bowl + cloth in Cup 011, or cutting cord vs. asking Bode in Cup 015)
 * resolve as `material_action`, NOT `personal_decision`.
 */
export function resolveEncounterBeatKind(beat: {
  beatKind?: EncounterBeatKind;
  conductionOwner?: ConductionOwner;
  isFreeLingering?: boolean;
  choices: readonly Pick<EncounterChoiceSpec, 'id' | 'label' | 'kind' | 'presentation'>[];
}): EncounterBeatKind {
  if (beat.beatKind) return beat.beatKind;
  if (beat.isFreeLingering || beat.choices.length === 0) {
    return 'contemplative_observation';
  }
  if (beat.conductionOwner === 'personal_decision') {
    return 'personal_decision';
  }
  if (beat.conductionOwner === 'player_action') {
    return 'material_action';
  }
  if (beat.conductionOwner === 'bode_action' || beat.conductionOwner === 'environment_event') {
    return 'reading_advance';
  }
  const worldActionChoices = beat.choices.filter(
    (c) => c.presentation === 'world_action' || c.presentation === 'assisted_fallback'
  );
  const dialogueChoices = beat.choices.filter(
    (c) => c.presentation !== 'world_action' && c.presentation !== 'assisted_fallback'
  );
  // If choices include world-object manipulations, it is a material action unless explicitly marked personal_decision
  if (worldActionChoices.length > 0 && dialogueChoices.length < 2) {
    return 'material_action';
  }
  // Two or more pure dialogue choices with at least one speech/deliberate stance -> personal_decision;
  // two pure material 'action' commands without explicit speech -> material_action
  if (dialogueChoices.length > 1) {
    const allPureActions = dialogueChoices.every((c) => c.kind === 'action');
    return allPureActions ? 'material_action' : 'personal_decision';
  }
  const only = dialogueChoices[0] ?? beat.choices[0];
  if (only && (only.presentation === 'world_action' || only.presentation === 'assisted_fallback')) {
    return 'material_action';
  }
  if (only && PURE_READING_CONTINUATION_LABEL_RE.test(only.label.trim())) {
    return 'reading_advance';
  }
  if (only && only.kind === 'speech') {
    return 'reading_advance';
  }
  return 'material_action';
}

export interface ResolvedBeatConduction {
  beatKind: EncounterBeatKind;
  conductionOwner: ConductionOwner;
  isPersonalDecision: boolean;
  /** Choices legitimately presented in the literary DialogueBand (never duplicating manipulable world objects) */
  visibleDialogueChoices: EncounterChoiceSpec[];
  /** True when the dialogue band should fold down discreetly after reading so the café table is immediately playable */
  shouldAutoRetractAfterReading: boolean;
  /** Choice id that progresses autonomously for `bode_action` / `environment_event` beats */
  autonomousAdvanceChoiceId: string | null;
  autonomousDelayMs: number;
  /** Single staging clock owner: `'scene'` disables DialogueBand's autonomous timer so two clocks never compete */
  stagingAuthority: StagingAuthority;
  /** True only when DialogueBand itself should schedule the autonomous timer */
  dialogueOwnsAutonomousTimer: boolean;
}

/**
 * Single authoritative conduction resolver for `DialogueBand`, `MorningEncounterView`, and `Encounter001View`.
 */
export function resolveBeatConduction(beat: {
  beatKind?: EncounterBeatKind;
  conductionOwner?: ConductionOwner;
  autonomousAdvanceChoiceId?: string;
  autonomousDelayMs?: number;
  stagingAuthority?: StagingAuthority;
  isFreeLingering?: boolean;
  choices: readonly EncounterChoiceSpec[];
}): ResolvedBeatConduction {
  const beatKind = resolveEncounterBeatKind(beat);
  const conductionOwner: ConductionOwner =
    beat.conductionOwner ??
    (beatKind === 'personal_decision'
      ? 'personal_decision'
      : beatKind === 'material_action'
        ? 'player_action'
        : 'reading');

  const isPersonalDecision =
    beatKind === 'personal_decision' && conductionOwner === 'personal_decision';

  const hasExplicitAutonomous =
    (conductionOwner === 'bode_action' || conductionOwner === 'environment_event') &&
    Boolean(
      beat.autonomousAdvanceChoiceId &&
        beat.choices.some((c) => c.id === beat.autonomousAdvanceChoiceId)
    );
  const autonomousAdvanceChoiceId = hasExplicitAutonomous
    ? (beat.autonomousAdvanceChoiceId ?? null)
    : null;

  const stagingAuthority: StagingAuthority = beat.stagingAuthority ?? 'dialogue';
  const dialogueOwnsAutonomousTimer =
    Boolean(autonomousAdvanceChoiceId) && stagingAuthority !== 'scene';

  let visibleDialogueChoices: EncounterChoiceSpec[];
  if (beat.isFreeLingering || beatKind === 'contemplative_observation') {
    visibleDialogueChoices = [];
  } else if (autonomousAdvanceChoiceId) {
    // Item 4: Autonomous Bode or environment events unfold without demanding a confirmation button,
    // while genuine spoken questions/responses (`presentation === 'dialogue'`) remain available
    // so real conversation is preserved alongside live staging.
    visibleDialogueChoices = beat.choices.filter(
      (c) => c.id !== autonomousAdvanceChoiceId && c.presentation === 'dialogue'
    );
  } else if (isPersonalDecision) {
    visibleDialogueChoices = beat.choices.filter(
      (c) => c.presentation !== 'world_action' && c.presentation !== 'assisted_fallback'
    );
  } else if (beatKind === 'material_action') {
    // Only surface explicitly literary spoken options (e.g., asking Bode to cut the cord in 015),
    // never command buttons duplicating objects already manipulable in the café world.
    visibleDialogueChoices = beat.choices.filter((c) => c.presentation === 'dialogue');
  } else {
    // reading_advance
    visibleDialogueChoices = beat.choices.filter(
      (c) => c.presentation !== 'world_action' && c.presentation !== 'assisted_fallback'
    );
  }

  const shouldAutoRetractAfterReading =
    !beat.isFreeLingering &&
    !isPersonalDecision &&
    (conductionOwner === 'player_action' || beatKind === 'material_action');

  return {
    beatKind,
    conductionOwner,
    isPersonalDecision,
    visibleDialogueChoices,
    shouldAutoRetractAfterReading,
    autonomousAdvanceChoiceId,
    autonomousDelayMs: beat.autonomousDelayMs ?? 1950,
    stagingAuthority,
    dialogueOwnsAutonomousTimer,
  };
}

export interface DialogueSuspensionState {
  /** Component remains mounted to preserve reading unit, queue, history, and reveal progress */
  keepMounted: boolean;
  /** Visually hidden and removed from focus/pointer/keyboard flow */
  visuallySuspended: boolean;
  /** Typewriter reveal, auto-retract, autonomous advance, and auto-advance timers must not execute */
  blockTimersAndInput: boolean;
}

/**
 * Part V (Item 20): Authoritative suspension contract for `DialogueBand`.
 * Temporary UI hiding (`hudHidden`) or spatial inspection of a persistent café POI
 * suspends visual presentation, pointer/focus interception, and progression timers
 * WITHOUT unmounting the dialogue instance or discarding reading progress/history.
 */
export function resolveDialogueSuspensionState(params: {
  hudHidden: boolean;
  hasActivePersistentPoi: boolean;
  isHallContemplation?: boolean;
}): DialogueSuspensionState {
  const visuallySuspended =
    params.hudHidden || params.hasActivePersistentPoi || Boolean(params.isHallContemplation);
  return {
    keepMounted: true,
    visuallySuspended,
    blockTimersAndInput: visuallySuspended,
  };
}

/**
 * Pure guard for the retracted dialogue bar (Item 4):
 * The retracted bar MUST NEVER execute a narrative choice while unread literary units remain.
 */
export function canRetractedBarTriggerChoice(params: {
  allUnitsRevealed: boolean;
  beatKind: EncounterBeatKind;
  visibleDialogueChoicesCount: number;
  hasAutonomousAdvance: boolean;
}): boolean {
  if (!params.allUnitsRevealed) return false;
  if (params.hasAutonomousAdvance) return false;
  return params.beatKind === 'reading_advance' && params.visibleDialogueChoicesCount === 1;
}

/**
 * Computes calm, readable auto-advance duration (ms) proportional to the active reading unit's text length.
 * Used strictly with `experienceClock` so pausing freezes the remaining duration without drift.
 */
export function computeAutoAdvanceDelayMs(text: string): number {
  const len = text.trim().length;
  return Math.round(Math.min(7600, Math.max(2200, 1550 + len * 44)));
}

export interface AutoAdvanceGateParams {
  autoAdvanceEnabled: boolean;
  paused: boolean;
  isDwellingInSilence: boolean;
  isFreeLingering: boolean;
  isHallContemplation: boolean;
  isManipulatingObject: boolean;
  overlayOpen: boolean;
  unitFullyRevealed: boolean;
  isLastUnit: boolean;
  beatKind: EncounterBeatKind;
  choicesCount: number;
}

/**
 * Pure guard deciding whether optional auto-advance may progress the active dialogue unit.
 * NEVER auto-answers personal decisions, material actions, or contemplative pauses.
 */
export function canAutoAdvanceDialogueBeat(params: AutoAdvanceGateParams): boolean {
  if (!params.autoAdvanceEnabled) return false;
  if (params.paused) return false;
  if (params.isDwellingInSilence || params.isFreeLingering || params.isHallContemplation) {
    return false;
  }
  if (params.isManipulatingObject || params.overlayOpen) return false;
  if (!params.unitFullyRevealed) return false;
  if (!params.isLastUnit) return true;
  return params.beatKind === 'reading_advance' && params.choicesCount === 1;
}

/**
 * Pure guard deciding whether clicking on a non-interactive scene backdrop may advance reading (Item 6).
 * NEVER advances during investigation, material actions, exploration, personal decisions, or overlays.
 */
export function canAdvanceByBackdropClick(params: {
  paused: boolean;
  isDwellingInSilence: boolean;
  isFreeLingering: boolean;
  isHallContemplation: boolean;
  isManipulatingObject: boolean;
  isInvestigationOrExploration?: boolean;
  overlayOpen: boolean;
  isLastUnit: boolean;
  unitFullyRevealed: boolean;
  beatKind: EncounterBeatKind;
  choicesCount: number;
}): boolean {
  if (params.paused) return false;
  if (params.isDwellingInSilence || params.isFreeLingering || params.isHallContemplation) {
    return false;
  }
  if (params.isManipulatingObject || params.overlayOpen || params.isInvestigationOrExploration) {
    return false;
  }
  if (params.beatKind === 'material_action' || params.beatKind === 'contemplative_observation') {
    return false;
  }
  if (!params.unitFullyRevealed || !params.isLastUnit) return true;
  return params.beatKind === 'reading_advance' && params.choicesCount === 1;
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
  | 'encounter011'
  | 'encounter012'
  | 'encounter013'
  | 'encounter014'
  | 'encounter015'
  | 'encounter016'
  | 'encounter017';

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
    case '011':
      return 'encounter011';
    case '012':
      return 'encounter012';
    case '013':
      return 'encounter013';
    case '014':
      return 'encounter014';
    case '015':
      return 'encounter015';
    case '016':
      return 'encounter016';
    case '017':
      return 'encounter017';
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
  'maos_juntas',
  'respiracao_pesada',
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
        kettleContent: nextBuleFill <= 0.001 ? null : bule.kettleContent,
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
      kettleContent: { kind: 'narrative_bode' },
    },
  };
}

/**
 * §9: Normalizes an emptied cup consistently across every sip / consumption path.
 * Whenever `xicara.fill <= 0.001`, clears `currentDrink`, `coffeeWorkshopTable.activeBrew`,
 * and cup liquid residue (`sugarScoops`, `stirred`, `active`) so stale beverage identity
 * never leaks into subsequent pours or recipes.
 */
export function normalizeEmptiedCupState(world: WorldState): WorldState {
  const cup = world.tableObjects.xicara;
  if (cup.fill > 0.001) {
    return world;
  }
  const hasWorkshopActiveBrew = Boolean(world.coffeeWorkshopTable?.activeBrew);
  const needsCupReset =
    cup.fill !== 0 ||
    cup.active ||
    (cup.sugarScoops ?? 0) !== 0 ||
    Boolean(cup.stirred);
  if (!needsCupReset && world.currentDrink === null && !hasWorkshopActiveBrew) {
    return world;
  }
  return {
    ...world,
    currentDrink: null,
    coffeeWorkshopTable:
      world.coffeeWorkshopTable && hasWorkshopActiveBrew
        ? {
            ...world.coffeeWorkshopTable,
            activeBrew: null,
          }
        : world.coffeeWorkshopTable,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        fill: 0,
        active: false,
        sugarScoops: 0,
        stirred: false,
      },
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
