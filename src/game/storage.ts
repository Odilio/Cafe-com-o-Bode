import { createInitialEncounter001State } from './encounter001';
import {
  createInitialEncounter002State,
  createInitialEncounter003State,
  createInitialEncounter014State,
} from './mornings';
import {
  createInitialEncounter004State,
  createInitialEncounter005State,
  createInitialEncounter006State,
  createInitialEncounter007State,
  createInitialEncounter008State,
  createInitialEncounter009State,
  createInitialEncounter010State,
} from './morningsPortal1';
import {
  createInitialEncounter011State,
  createInitialEncounter012State,
  createInitialEncounter013State,
  createInitialEncounter015State,
  createInitialEncounter016State,
  createInitialEncounter017State,
} from './morningsPortal1Late';
import { computeDetachedLidPosition007 } from './livingWorld';
import { createInitialNarrativeObjects } from './narrativeObjects';
import { createInitialTableObjects, distanceBetween, normalizeAngle } from './simulation';
import { getEpisode } from './dramaturgia';
import { StorageLike } from './settings';
import { createInitialPersonalNotebookState } from './ultimoGole';
import {
  CampaignSaveMetadata,
  EpisodeId,
  SceneRuntimeState,
  VisitPhase,
  WorldState,
} from './types';

export const STORAGE_KEY = 'cafe_com_o_bode_nigredo_v4';
export const LEGACY_STORAGE_KEY_V3 = 'cafe_com_o_bode_nigredo_v3';
export const SAVE_SLOTS_INDEX_KEY = 'cafe_com_o_bode_save_slots_v1';
export const SAVE_SLOT_PREFIX = 'cafe_com_o_bode_slot_';
export const ACTIVE_SLOT_KEY = 'cafe_com_o_bode_active_slot_v1';
export const MAX_SAVE_SLOTS = 6;
export const VALID_SAVE_SLOT_IDS = [
  'slot_1',
  'slot_2',
  'slot_3',
  'slot_4',
  'slot_5',
  'slot_6',
] as const;
export type SaveSlotId = (typeof VALID_SAVE_SLOT_IDS)[number];

export const CROSS_TAB_CONFLICT_MESSAGE =
  'Este caderno foi modificado em outra sessão. Seus registros não foram sobrescritos.';
export const STORAGE_COORDINATION_CHANNEL = 'cafe_com_o_bode_slot_sync_v1';
const STORAGE_WEB_LOCK_NAME = 'cafe_com_o_bode_storage_lock_v1';

const VALID_SLOT_SET = new Set<string>(VALID_SAVE_SLOT_IDS);
const KNOWN_EPISODE_IDS = new Set<string>([
  '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
  '011', '012', '013', '014', '015', '016', '017', 'ruptura_1',
  '018', '019', '020', '021', '022', '023', '024', '025', '026', '027',
  '028', '029', '030', '031', '032', '033', '034', 'ruptura_2', '035', '036',
]);
const VALID_PERSPECTIVES = new Set<string>(['sala', 'bancada', 'mesa', 'limiar']);

let campaignIdCounter = 0;

export function createCampaignId(): string {
  campaignIdCounter += 1;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Math.random().toString(36).slice(2, 10)}${campaignIdCounter.toString(36)}`;
  return `camp_${Date.now().toString(36)}_${rand}`;
}

export function isValidSaveSlotId(slotId: unknown): slotId is SaveSlotId {
  return typeof slotId === 'string' && VALID_SLOT_SET.has(slotId);
}

export function isKnownEpisodeId(episodeId: unknown): episodeId is EpisodeId {
  return typeof episodeId === 'string' && KNOWN_EPISODE_IDS.has(episodeId);
}

export type RecordIntegrityKind =
  | 'intact_current'
  | 'compatible_legacy'
  | 'incomplete_or_corrupted'
  | 'campaign_mismatch'
  | 'empty';

export interface PersistedRecordValidation {
  kind: RecordIntegrityKind;
  parsed?: Partial<WorldState>;
  campaignId?: string;
  revision?: number;
  slotId?: string;
  reason?: string;
}

export type SlotHealthStatus =
  | 'empty'
  | 'intact'
  | 'recoverable_from_backup'
  | 'corrupted'
  | 'storage_unavailable';

export interface SessionSlotBinding {
  slotId: SaveSlotId;
  campaignId: string;
  revision: number;
}

export type StorageCoordinationMode = 'web_locks' | 'optimistic_revision_guard';

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  label: string;
  episodeId: EpisodeId;
  episodeLabel: string;
  visitNumber: number;
  savedAt: string;
  writingsCount: number;
  vestigesCount: number;
  manifestationsCount: number;
  completedCount: number;
  phase: VisitPhase;
  campaignId?: string;
  revision?: number;
  recoveredFromBackup?: boolean;
}

export interface InspectedSlotEntry {
  slotId: SaveSlotId;
  status: SlotHealthStatus;
  summary?: SaveSlotSummary;
  hasRawData: boolean;
  error?: string;
}

export type SaveOutcomeStatus =
  | 'saved'
  | 'failed_preserved'
  | 'failed_needs_recovery'
  | 'storage_unavailable'
  | 'failed_unverified'
  | 'conflict';

export interface SaveOperationResult {
  ok: boolean;
  slotId?: string;
  savedAt?: string;
  summary?: SaveSlotSummary;
  status?: SaveOutcomeStatus;
  code?:
    | 'SLOTS_FULL'
    | 'STORAGE_UNAVAILABLE'
    | 'WRITE_FAILED'
    | 'INVALID_SLOT'
    | 'INVALID_PAYLOAD'
    | 'CONFLICT_MODIFIED'
    | 'CONFLICT_DELETED_OR_REPLACED';
  /** True ONLY when post-failure rollback re-read confirmed both key restoration AND a genuinely recoverable intact campaign (or verified clean empty slot) */
  recoveryVerified?: boolean;
  /** True when the save was blocked because another tab/session modified or deleted this slot */
  conflict?: boolean;
  /** Authoritative updated session binding after a verified write */
  sessionBinding?: SessionSlotBinding;
  /** Updated WorldState containing refreshed saveMeta (campaignId & incremented revision) */
  persistedState?: WorldState;
  coordinationMode?: StorageCoordinationMode;
  error?: string;
}

export interface LoadSlotResult {
  ok: boolean;
  state?: WorldState;
  summary?: SaveSlotSummary;
  integrity?: RecordIntegrityKind;
  recoveredFromBackup?: boolean;
  rawCorruptedPreserved?: boolean;
  hasRawData?: boolean;
  sessionBinding?: SessionSlotBinding;
  code?: 'INVALID_SLOT' | 'STORAGE_UNAVAILABLE' | 'EMPTY' | 'CORRUPTED';
  error?: string;
}

export interface DeleteSlotResult {
  ok: boolean;
  outcome?: 'deleted' | 'deleted_index_stale' | 'partial_recoverable_remains' | 'failed';
  code?: 'INVALID_SLOT' | 'STORAGE_UNAVAILABLE' | 'DELETE_FAILED';
  payloadRemoved?: boolean;
  recoverableCopyRemains?: boolean;
  remainingSlots: SaveSlotSummary[];
  error?: string;
}

export const SAVE_BACKUP_SUFFIX = '__backup';
export const SAVE_INDEX_BACKUP_KEY = `${SAVE_SLOTS_INDEX_KEY}${SAVE_BACKUP_SUFFIX}`;

interface ActiveSlotPointer {
  __slotPointer: true;
  slotId: string;
  savedAt: string;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isActiveSlotPointer(raw: unknown): raw is ActiveSlotPointer {
  return (
    isPlainObject(raw) &&
    (raw as unknown as ActiveSlotPointer).__slotPointer === true &&
    typeof (raw as unknown as ActiveSlotPointer).slotId === 'string'
  );
}

function isRecoverableIntegrity(kind: RecordIntegrityKind): boolean {
  return kind === 'intact_current' || kind === 'compatible_legacy';
}

/**
 * V44 Part I (Item 1): Strictly distinguishes legitimate saved campaigns (current or compatible legacy)
 * from empty objects (`{}`), arrays (`[]`), invalid JSON, truncated partial records, or cross-campaign mismatches.
 * Hydration updates a legitimate existing history — it NEVER fabricates a new Cup 001 history to hide corruption.
 */
export function validatePersistedWorldRecord(
  raw: string | null,
  options?: { expectedSlotId?: SaveSlotId; expectedCampaignId?: string }
): PersistedRecordValidation {
  if (raw === null || typeof raw !== 'string' || raw.trim() === '') {
    return { kind: 'empty', reason: 'empty_raw' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_json' };
  }

  if (!isPlainObject(parsed)) {
    return { kind: 'incomplete_or_corrupted', reason: 'non_object_root' };
  }

  if (isActiveSlotPointer(parsed)) {
    return { kind: 'incomplete_or_corrupted', reason: 'slot_pointer_not_world' };
  }

  const keys = Object.keys(parsed);
  if (keys.length === 0) {
    return { kind: 'incomplete_or_corrupted', reason: 'empty_object' };
  }

  // Dramaturgia is the core narrative backbone of every v3 and v4 save
  const dramaturgia = parsed.dramaturgia;
  if (!isPlainObject(dramaturgia)) {
    return { kind: 'incomplete_or_corrupted', reason: 'missing_dramaturgia' };
  }

  if (!isKnownEpisodeId(dramaturgia.activeEpisodeId)) {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_active_episode' };
  }

  if (
    dramaturgia.completedEpisodes !== undefined &&
    (!Array.isArray(dramaturgia.completedEpisodes) ||
      dramaturgia.completedEpisodes.some((ep) => !isKnownEpisodeId(ep)))
  ) {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_completed_episodes' };
  }

  // Reject malformed core subtrees if present
  if (parsed.tableObjects !== undefined && !isPlainObject(parsed.tableObjects)) {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_table_objects' };
  }
  if (parsed.visit !== undefined) {
    if (!isPlainObject(parsed.visit)) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_visit' };
    }
    if (
      parsed.visit.episodeId !== undefined &&
      !isKnownEpisodeId(parsed.visit.episodeId)
    ) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_visit_episode' };
    }
    if (
      parsed.visit.visitNumber !== undefined &&
      (typeof parsed.visit.visitNumber !== 'number' ||
        !Number.isFinite(parsed.visit.visitNumber) ||
        parsed.visit.visitNumber < 1)
    ) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_visit_number' };
    }
  }
  if (parsed.personalNotebook !== undefined) {
    if (!isPlainObject(parsed.personalNotebook)) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_personal_notebook' };
    }
    if (
      parsed.personalNotebook.writings !== undefined &&
      !Array.isArray(parsed.personalNotebook.writings)
    ) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_notebook_writings' };
    }
    if (
      parsed.personalNotebook.vestiges !== undefined &&
      !Array.isArray(parsed.personalNotebook.vestiges)
    ) {
      return { kind: 'incomplete_or_corrupted', reason: 'invalid_notebook_vestiges' };
    }
  }
  if (parsed.portal1 !== undefined && !isPlainObject(parsed.portal1)) {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_portal1' };
  }
  if (parsed.perspective !== undefined && !VALID_PERSPECTIVES.has(String(parsed.perspective))) {
    return { kind: 'incomplete_or_corrupted', reason: 'invalid_perspective' };
  }

  // Count fundamental structural pillars present alongside valid dramaturgia
  const hasValidTableObjects =
    isPlainObject(parsed.tableObjects) && isPlainObject(parsed.tableObjects.xicara);
  const hasValidPerspective =
    typeof parsed.perspective === 'string' && VALID_PERSPECTIVES.has(parsed.perspective);
  const hasValidVisit =
    isPlainObject(parsed.visit) &&
    isKnownEpisodeId(parsed.visit.episodeId) &&
    typeof parsed.visit.visitNumber === 'number' &&
    Number.isFinite(parsed.visit.visitNumber);
  const hasValidPortal1 = isPlainObject(parsed.portal1);
  const hasValidNotebook = isPlainObject(parsed.personalNotebook);
  const hasValidNarrativeObjects = isPlainObject(parsed.narrativeObjects);
  const hasValidJournal = Array.isArray(parsed.journalEntries);

  const pillarCount = [
    hasValidTableObjects,
    hasValidPerspective,
    hasValidVisit,
    hasValidPortal1,
    hasValidNotebook,
    hasValidNarrativeObjects,
    hasValidJournal,
  ].filter(Boolean).length;

  // Require at least 2 fundamental pillars alongside dramaturgia so truncated/partial blobs are rejected
  // while allowing legitimate legacy v3/early-v4 saves that predate newer fields.
  if (pillarCount < 2) {
    return { kind: 'incomplete_or_corrupted', reason: 'insufficient_structural_pillars' };
  }

  const rawMeta = isPlainObject(parsed.saveMeta)
    ? (parsed.saveMeta as Partial<CampaignSaveMetadata>)
    : undefined;
  const campaignId =
    typeof rawMeta?.campaignId === 'string' && rawMeta.campaignId.trim().length > 0
      ? rawMeta.campaignId
      : undefined;
  const revision =
    typeof rawMeta?.revision === 'number' &&
    Number.isFinite(rawMeta.revision) &&
    rawMeta.revision >= 0
      ? Math.floor(rawMeta.revision)
      : undefined;
  const recordSlotId =
    typeof rawMeta?.slotId === 'string' && rawMeta.slotId.trim().length > 0
      ? rawMeta.slotId
      : undefined;

  if (options?.expectedCampaignId && campaignId && campaignId !== options.expectedCampaignId) {
    return {
      kind: 'campaign_mismatch',
      parsed: parsed as Partial<WorldState>,
      campaignId,
      revision,
      slotId: recordSlotId,
      reason: 'campaign_id_mismatch',
    };
  }

  if (options?.expectedSlotId && recordSlotId && recordSlotId !== options.expectedSlotId) {
    return {
      kind: 'campaign_mismatch',
      parsed: parsed as Partial<WorldState>,
      campaignId,
      revision,
      slotId: recordSlotId,
      reason: 'slot_id_mismatch',
    };
  }

  const isCurrent =
    hasValidTableObjects &&
    hasValidVisit &&
    hasValidPortal1 &&
    hasValidNotebook &&
    Array.isArray(dramaturgia.completedEpisodes) &&
    Boolean(campaignId && revision !== undefined);

  return {
    kind: isCurrent ? 'intact_current' : 'compatible_legacy',
    parsed: parsed as Partial<WorldState>,
    campaignId,
    revision,
    slotId: recordSlotId,
  };
}

export function createInitialSceneRuntime(): SceneRuntimeState {
  const objs = createInitialTableObjects();
  return {
    episodeOutcomes: {},
    arrivedFromRain: false,
    scene001FirstCoffeeServed: false,
    scene001SteamStairsObserved: false,
    cellarDoorDiscovered: false,
    scene002GlareActive: false,
    scene002SpoonInspected: false,
    scene002GlareFiltered: false,
    scene002ReflectionsCompared: false,
    clothStained: false,
    scene003OpenedJars: [],
    scene003CrackTouched: false,
    scene003ChalkMedoVisible: false,
    scene003MedoNamed: false,
    scene004CatArrived: false,
    scene004SecondCupInspected: false,
    scene004ReflectionPhase: 0,
    scene004CupsCompared: false,
    scene005SugarSpilled: false,
    scene005NapkinTorn: false,
    scene005ChalkSimsErased: false,
    scene005SweetenerChoice: 'none',
    scene006ContrastCupRotated: false,
    scene006MirrorSmudgeAligned: false,
    scene006CupHeldBothHands: false,
    scene006HairlineCrackHeard: false,
    scene006VinylScratchStopped: false,
    scene007BlackLidRemoved: false,
    scene007DarkSteamObserved: false,
    scene007RustyKeyTaken: false,
    scene007DoorApproached: false,
    scene007DoorOutcome: 'none',
    scene008FirstSipOccurred: false,
    scene008SecondSipOccurred: false,
    scene008SugarArrived: false,
    scene008SweetenerChoice: 'none',
    scene009SilentPourDone: false,
    scene009ChairCreaked: false,
    scene009ThroneDistinguished: false,
    scene010DoorBehindChairNoticed: false,
    scene010VoiceEventsHeard: [],
    scene010DoorCupReductionStage: 0,
    scene010NapkinChoice: 'untouched',
    scene014MarkExamined: false,
    scene014FacingChoice: 'none',
    enteredEpisodeId: '001',
    enteredSpoonAngle: normalizeAngle(objs.colher.angle),
    enteredCupAngle: normalizeAngle(objs.xicara.angle),
    enteredDrinksCount: 0,
    enteredClothActive: objs.pano.active,
    enteredMirrorCupDist: Math.round(distanceBetween(objs.xicara, objs.espelho)),
    brewedInActiveScene: false,
    movedObjectsInScene: [],
    rotatedObjectsInScene: [],
    contemplativeActive: false,
    contemplativeEpisodeId: null,
    contemplativeBeatIndex: 0,
    contemplativeVerifiedEpisodes: [],
  };
}

export function createInitialWorldState(): WorldState {
  return {
    perspective: 'sala',
    nightStage: 1,
    hasMetBode: false,
    jardineiraArrived: false,
    servedBodeCount: 0,
    servedJardineiraCount: 0,
    showedRamoToJardineira: false,
    limiarMirrorAwakened: false,
    limiarResonanceAngle: 42,
    cadeiraTurned: false,
    currentDrink: null,
    savedDrinks: [],
    tableObjects: createInitialTableObjects(),
    coffeeRings: [],
    journalEntries: [],
    narrativeObjects: createInitialNarrativeObjects(),
    playerNotes: '',
    lastObservation: 'A chuva bate nas vidraças. O café é a hospitalidade; a mesa é o instrumento.',
    muted: false,
    ambienceVolume: 0.75,
    musicVolume: 0.42,
    sfxVolume: 0.85,
    voiceVolume: 0.78,
    textSfxVolume: 0.52,
    textSfxMuted: false,
    textSpeed: 'instant',
    textAnimationEnabled: false,
    autoAdvanceDialogue: false,
    largeText: false,
    reducedMotion: false,
    showCompanionAid: false,
    prologueSeen: false,
    prologueSkipped: false,
    visit: {
      visitNumber: 1,
      episodeId: '001',
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
    visitEntrySnapshots: {},
    preferences: {
      refusedFirstCoffeeInitially: false,
      coffeeHabit: 'indefinido',
      preferredFraming: 'plano_encontro',
      freeCompositionCount: 0,
    },
    portal1: {
      activeCupId: '001',
      completedCups: [],
      lastCompletedCupId: null,
      observedSteamStairs: false,
      sugarCleaned: false,
      cellarKeyTurned: false,
      tastedBitterCoffee: false,
      heardDoorVoice: false,
      saltRingDrawn: false,
      rangNoBell: false,
      ropeCut: false,
      lanternLitOnStairs: false,
      tableReorganizedFreely: false,
    },
    dramaturgia: {
      activeEpisodeId: '001',
      completedEpisodes: [],
      episodeVariations: {},
      medoLabeled: false,
      sugarSweetenedAfter: false,
      adultChairPlaced: false,
      ruptura1Uncovered: false,
      ruptura1ChosenObject: null,
      ruptura1Stage: 'covered',
      struckRuleIndex: null,
      agendaStained: false,
      napkinUnfolded: false,
      shardsGathered: false,
      windowOpen: false,
      doorListened: false,
      doughResting: false,
      drawerCleared: false,
      otherTableRespected: false,
      wrongOrderChoice: null,
      queueObserved: false,
      stoveRegulated: false,
      clockAdjusted: false,
      mapStained: false,
      tableShifted: false,
      ruptura2Seated: false,
      smallChairOrientation: 'wall',
      cadeiraPequenaSideways: false,
      spoonPreTouchHeard: false,
      thermometerReadings: 0,
      drankBeforeMeasuring: false,
      sceneRuntime: createInitialSceneRuntime(),
    },
    encounter001: createInitialEncounter001State(),
    encounter002: createInitialEncounter002State(),
    encounter003: createInitialEncounter003State(),
    encounter004: createInitialEncounter004State(),
    encounter005: createInitialEncounter005State(),
    encounter006: createInitialEncounter006State(),
    encounter007: createInitialEncounter007State(),
    encounter008: createInitialEncounter008State(),
    encounter009: createInitialEncounter009State(),
    encounter010: createInitialEncounter010State(),
    encounter011: createInitialEncounter011State(),
    encounter012: createInitialEncounter012State(),
    encounter013: createInitialEncounter013State(),
    encounter014: createInitialEncounter014State(),
    encounter015: createInitialEncounter015State(),
    encounter016: createInitialEncounter016State(),
    encounter017: createInitialEncounter017State(),
    personalNotebook: createInitialPersonalNotebookState(),
    saveMeta: {
      campaignId: createCampaignId(),
      revision: 0,
    },
  };
}

export function cloneWorldState(state: WorldState): WorldState {
  return JSON.parse(JSON.stringify(state)) as WorldState;
}

/** Pure hydration / migration helper (supports v3 -> v4 cleanly in both browser and unit tests) */
export function hydrateWorldState(parsed: Partial<WorldState>): WorldState {
  const base = createInitialWorldState();
  const rawClothStained = parsed.dramaturgia?.sceneRuntime?.clothStained;
  const legacyFilteredLamp = Boolean(parsed.encounter002?.hadFilteredLamp);
  const mergedRuntime = {
    ...base.dramaturgia.sceneRuntime,
    ...(parsed.dramaturgia?.sceneRuntime ?? {}),
    clothStained:
      typeof rawClothStained === 'boolean' ? rawClothStained : legacyFilteredLamp,
    contemplativeVerifiedEpisodes: Array.isArray(
      parsed.dramaturgia?.sceneRuntime?.contemplativeVerifiedEpisodes
    )
      ? parsed.dramaturgia!.sceneRuntime!.contemplativeVerifiedEpisodes
      : [],
  };

  // Infer & migrate encounter001 state gracefully from v3 or earlier v4 saves
  const baseEncounter = createInitialEncounter001State();
  const parsedEncounter = parsed.encounter001 as Partial<WorldState['encounter001']> | undefined;

  const migrateLegacyPose = (pose: string | undefined): WorldState['encounter001']['bodePose'] => {
    switch (pose) {
      case 'escutando':
        return 'escuta';
      case 'sorrindo':
        return 'sorriso_discreto';
      case 'inclinando':
        return 'inclinacao_cabeca';
      case 'servindo':
        return 'servir_cafe';
      case 'olhando_porta':
        return 'direcionar_porta';
      case 'repouso':
      case 'escuta':
      case 'olhar_xicara':
      case 'olhar_janela':
      case 'sorriso_discreto':
      case 'inclinacao_cabeca':
      case 'servir_cafe':
      case 'empurrar_xicara':
      case 'beber':
      case 'direcionar_porta':
      case 'manipular_objeto':
        return pose;
      default:
        return 'repouso';
    }
  };

  const migrateLegacyStep = (
    stepId: string | undefined
  ): WorldState['encounter001']['stepId'] => {
    if (stepId === 'mov4_mesa_oferece') return 'mov4_oferta_cafe';
    return (stepId as WorldState['encounter001']['stepId']) ?? baseEncounter.stepId;
  };

  const migratedEncounter = parsedEncounter
    ? {
        ...baseEncounter,
        ...parsedEncounter,
        stepId: migrateLegacyStep(parsedEncounter.stepId),
        bodePose: migrateLegacyPose(parsedEncounter.bodePose),
        bodeIdleBehavior: parsedEncounter.bodeIdleBehavior
          ? migrateLegacyPose(parsedEncounter.bodeIdleBehavior)
          : null,
        coffeeOfferStatus:
          parsedEncounter.coffeeOfferStatus ??
          (parsedEncounter.coffeeServedInEncounter ? 'served' : 'unoffered'),
        steamSource:
          parsedEncounter.steamSource ??
          (parsedEncounter.steamStaircaseActive ? 'player_cup' : 'none'),
        exploredEverydayTopics: parsedEncounter.exploredEverydayTopics ?? [],
        activeEverydayReply: parsedEncounter.activeEverydayReply ?? null,
      }
    : {
        ...baseEncounter,
        stepId: parsed.dramaturgia?.completedEpisodes?.includes('001')
          ? ('mov8_silencio_livre' as const)
          : mergedRuntime.scene001FirstCoffeeServed
            ? ('mov4_mesa_servida' as const)
            : mergedRuntime.arrivedFromRain
              ? ('mov2_limiar' as const)
              : ('mov1_rua' as const),
        coffeeOfferStatus: mergedRuntime.scene001FirstCoffeeServed
          ? ('served' as const)
          : ('unoffered' as const),
        coffeeServedInEncounter: mergedRuntime.scene001FirstCoffeeServed,
        steamStaircaseActive: mergedRuntime.scene001SteamStairsObserved,
        steamSource: mergedRuntime.scene001SteamStairsObserved
          ? ('player_cup' as const)
          : ('none' as const),
        doorDiscovered: mergedRuntime.cellarDoorDiscovered,
        conversationFinished: Boolean(parsed.dramaturgia?.completedEpisodes?.includes('001')),
      };

  // Canonical Small Chair orientation authority: remains 'wall' until Ruptura II is genuinely enacted.
  // Heals any legacy save where the old SalaView/009 bug turned `cadeiraTurned` prematurely.
  const isRuptura2Enacted = Boolean(
    parsed.dramaturgia?.ruptura2Seated ||
      parsed.dramaturgia?.completedEpisodes?.includes('ruptura_2')
  );
  const canonicalSmallChairOrientation = isRuptura2Enacted ? ('side' as const) : ('wall' as const);
  const activeEpisodeId = parsed.dramaturgia?.activeEpisodeId ?? base.dramaturgia.activeEpisodeId;
  const completedEpisodes = parsed.dramaturgia?.completedEpisodes ?? [];

  const interruptedService =
    parsed.bodeCoffeeService &&
    typeof parsed.bodeCoffeeService === 'object' &&
    parsed.bodeCoffeeService.active
      ? parsed.bodeCoffeeService
      : null;
  const recoveredCupOrigin =
    interruptedService?.originCupPos &&
    typeof interruptedService.originCupPos.x === 'number' &&
    Number.isFinite(interruptedService.originCupPos.x) &&
    typeof interruptedService.originCupPos.y === 'number' &&
    Number.isFinite(interruptedService.originCupPos.y)
      ? {
          x: interruptedService.originCupPos.x,
          y: interruptedService.originCupPos.y,
        }
      : null;

  const hydratedTableObjects = {
    vela: { ...base.tableObjects.vela, ...(parsed.tableObjects?.vela ?? {}) },
    xicara: {
      ...base.tableObjects.xicara,
      ...(parsed.tableObjects?.xicara ?? {}),
      // §5: If saved mid-delivery/drinking/returning, return cup to its origin coordinates
      // while preserving its exact persisted fill (never executing a duplicate sip).
      ...(recoveredCupOrigin ? { x: recoveredCupOrigin.x, y: recoveredCupOrigin.y } : {}),
      liftedInDrag: false,
    },
    bule: { ...base.tableObjects.bule, ...(parsed.tableObjects?.bule ?? {}) },
    espelho: { ...base.tableObjects.espelho, ...(parsed.tableObjects?.espelho ?? {}) },
    colher: { ...base.tableObjects.colher, ...(parsed.tableObjects?.colher ?? {}) },
    papel: { ...base.tableObjects.papel, ...(parsed.tableObjects?.papel ?? {}) },
    pano: { ...base.tableObjects.pano, ...(parsed.tableObjects?.pano ?? {}) },
    planta: { ...base.tableObjects.planta, ...(parsed.tableObjects?.planta ?? {}) },
  };

  return {
    ...base,
    ...parsed,
    kettleService: undefined,
    voiceVolume:
      typeof parsed.voiceVolume === 'number'
        ? Math.max(0, Math.min(1, parsed.voiceVolume))
        : base.voiceVolume,
    textSfxVolume:
      typeof parsed.textSfxVolume === 'number'
        ? Math.max(0, Math.min(1, parsed.textSfxVolume))
        : base.textSfxVolume,
    textSfxMuted: typeof parsed.textSfxMuted === 'boolean' ? parsed.textSfxMuted : base.textSfxMuted,
    textSpeed:
      parsed.textSpeed === 'slow' ||
      parsed.textSpeed === 'normal' ||
      parsed.textSpeed === 'fast' ||
      parsed.textSpeed === 'instant'
        ? parsed.textSpeed
        : base.textSpeed,
    textAnimationEnabled:
      typeof parsed.textAnimationEnabled === 'boolean'
        ? parsed.textAnimationEnabled
        : base.textAnimationEnabled,
    autoAdvanceDialogue:
      typeof parsed.autoAdvanceDialogue === 'boolean'
        ? parsed.autoAdvanceDialogue
        : base.autoAdvanceDialogue,
    // Keep legacy cadeiraTurned strictly bound to Ruptura II so it can never conflict with canon
    cadeiraTurned: isRuptura2Enacted,
    prologueSeen:
      parsed.prologueSeen ?? Boolean(mergedRuntime.arrivedFromRain || completedEpisodes.length > 0),
    prologueSkipped: parsed.prologueSkipped ?? false,
    savedDrinks: (() => {
      const rawDrinks = Array.isArray(parsed.savedDrinks) ? parsed.savedDrinks : base.savedDrinks;
      return rawDrinks.map((d) =>
        d.origin
          ? d
          : {
              ...d,
              origin:
                d.id.startsWith('oficina_') || d.id.startsWith('cafe_mesa_')
                  ? ('workshop' as const)
                  : ('bancada' as const),
            }
      );
    })(),
    currentDrink: (() => {
      const rawCur = parsed.currentDrink ?? base.currentDrink;
      if (!rawCur) return null;
      if (rawCur.origin) return rawCur;
      const savedMatch = Array.isArray(parsed.savedDrinks)
        ? parsed.savedDrinks.find((d) => d.id === rawCur.id)
        : undefined;
      if (savedMatch) {
        return {
          ...rawCur,
          origin:
            savedMatch.origin ??
            (savedMatch.id.startsWith('oficina_') || savedMatch.id.startsWith('cafe_mesa_')
              ? ('workshop' as const)
              : ('bancada' as const)),
        };
      }
      if (
        rawCur.id.startsWith('oficina_') ||
        rawCur.id.startsWith('cafe_mesa_') ||
        parsed.coffeeWorkshopTable?.activeBrew?.drinkId === rawCur.id
      ) {
        return { ...rawCur, origin: 'workshop' as const };
      }
      const narrativeNames = new Set([
        'Café da Manhã Escura',
        'Café da Chegada',
        'Café da Segunda Manhã',
        'Café da Terceira Manhã',
        'Café Amargo da Oitava Manhã',
        'Café servido à mesa',
      ]);
      if (narrativeNames.has(rawCur.name) || /^Café da Manhã \d+/.test(rawCur.name)) {
        return { ...rawCur, origin: 'narrative_bode' as const };
      }
      return rawCur;
    })(),
    visit: (() => {
      const mergedVisit = {
        ...base.visit,
        episodeId: activeEpisodeId,
        phase: (completedEpisodes.includes(activeEpisodeId) ? 'lingering' : 'active') as WorldState['visit']['phase'],
        pendingNextEpisodeId: null,
        farewellCompleted: false,
        ...(parsed.visit ?? {}),
      };
      if (mergedVisit.phase === 'departed') {
        const stage =
          mergedVisit.intervalStage === 'farewell' ||
          mergedVisit.intervalStage === 'street' ||
          mergedVisit.intervalStage === 'home'
            ? mergedVisit.intervalStage
            : mergedVisit.farewellCompleted
              ? ('street' as const)
              : ('farewell' as const);
        const homeMoment =
          stage === 'home'
            ? mergedVisit.homeMoment === 'mesa_luminaria' ||
              mergedVisit.homeMoment === 'janela_noite' ||
              mergedVisit.homeMoment === 'madrugada_mesa'
              ? mergedVisit.homeMoment
              : ('mesa_luminaria' as const)
            : undefined;
        return {
          ...mergedVisit,
          farewellCompleted: stage === 'farewell' ? false : true,
          intervalStage: stage,
          homeMoment,
        };
      }
      return {
        ...mergedVisit,
        intervalStage: undefined,
        homeMoment: undefined,
      };
    })(),
    visitEntrySnapshots: {
      ...(parsed.visitEntrySnapshots ?? {}),
    },
    preferences: {
      ...base.preferences,
      ...(parsed.preferences ?? {}),
    },
    tableObjects: hydratedTableObjects,
    narrativeObjects: {
      ...base.narrativeObjects,
      ...(parsed.narrativeObjects ?? {}),
    },
    portal1: {
      ...base.portal1,
      ...(parsed.portal1 ?? {}),
    },
    dramaturgia: (() => {
      const rawStage =
        parsed.dramaturgia?.ruptura1Stage ??
        (parsed.dramaturgia?.completedEpisodes?.includes('ruptura_1')
          ? 'concluded'
          : parsed.dramaturgia?.ruptura1ChosenObject
            ? 'manifested'
            : parsed.dramaturgia?.ruptura1Uncovered
              ? 'uncovered'
              : 'covered');
      // Bloco G #29: If reload happened mid-manifestation animation (`object_approached`),
      // restore cleanly to `uncovered` with no pending object so the player is never trapped
      // on a dead timer and no manifestation/completion is fabricated.
      const sanitizedRuptura1Stage =
        rawStage === 'object_approached' ? ('uncovered' as const) : rawStage;
      const sanitizedChosenObject =
        rawStage === 'object_approached' ? null : (parsed.dramaturgia?.ruptura1ChosenObject ?? base.dramaturgia.ruptura1ChosenObject);
      return {
        ...base.dramaturgia,
        ...(parsed.dramaturgia ?? {}),
        ruptura1Stage: sanitizedRuptura1Stage,
        ruptura1ChosenObject: sanitizedChosenObject,
        smallChairOrientation: canonicalSmallChairOrientation,
        cadeiraPequenaSideways: isRuptura2Enacted,
        sceneRuntime: mergedRuntime,
      };
    })(),
    encounter001: migratedEncounter,
    encounter002: (() => {
      const merged002 = {
        ...base.encounter002,
        ...(parsed.encounter002 ?? {}),
      };
      const clothOnLamp = Boolean(merged002.clothOnLamp);
      return {
        ...merged002,
        clothCoverage:
          typeof parsed.encounter002?.clothCoverage === 'number'
            ? Math.max(0, Math.min(1, parsed.encounter002.clothCoverage))
            : clothOnLamp
              ? 1
              : 0,
        clothPosition:
          parsed.encounter002?.clothPosition ?? (clothOnLamp ? ('lamp' as const) : ('table' as const)),
        affectedLightSource:
          parsed.encounter002?.affectedLightSource ??
          (clothOnLamp ? ('overhead_lamp' as const) : ('none' as const)),
        hadFilteredLamp:
          parsed.encounter002?.hadFilteredLamp ??
          Boolean(clothOnLamp || merged002.clothReturnedToTable || mergedRuntime.scene002GlareFiltered),
        reflectionSmileState:
          parsed.encounter002?.reflectionSmileState ??
          (merged002.lampFlickered || merged002.conversationFinished
            ? ('settled_true' as const)
            : clothOnLamp
              ? ('softened' as const)
              : ('harsh_tense' as const)),
      };
    })(),
    encounter003: (() => {
      const merged003 = {
        ...base.encounter003,
        ...(parsed.encounter003 ?? {}),
      };
      // Migrate away any legacy non-canonical chalkboard words ("Calma" / "Ordem")
      const cleanChalkWord =
        merged003.chalkWord === 'Calma' || merged003.chalkWord === 'Ordem'
          ? ''
          : merged003.chalkWord;
      const cleanErasedWords = (merged003.chalkErasedWords ?? []).filter(
        (w) => w !== 'Calma' && w !== 'Ordem'
      );
      const cleanWrittenWords = (merged003.chalkWordsWritten ?? []).filter(
        (w) => w !== 'Calma' && w !== 'Ordem'
      );
      const inferredStage: WorldState['encounter003']['chalkBoardStage'] =
        parsed.encounter003?.chalkBoardStage ??
        (merged003.medoReappeared
          ? 'reappeared'
          : merged003.chalkWordsErased
            ? 'erased'
            : cleanWrittenWords.length > 0
              ? 'written'
              : 'blank');
      return {
        ...merged003,
        chalkBoardStage: inferredStage,
        chalkWord: cleanChalkWord,
        chalkWordsWritten: cleanWrittenWords,
        chalkErasedWords: cleanErasedWords,
        leakAmountLost:
          typeof parsed.encounter003?.leakAmountLost === 'number'
            ? parsed.encounter003.leakAmountLost
            : merged003.leakDropCreated
              ? 0.08
              : 0,
        medoSpokenByProtagonist:
          parsed.encounter003?.medoSpokenByProtagonist ??
          Boolean(merged003.labelWrittenByBode || mergedRuntime.scene003MedoNamed),
        cafeBreathed:
          parsed.encounter003?.cafeBreathed ??
          Boolean(merged003.jarPlacedOnShelf || merged003.conversationFinished),
        contextualLeadLine: parsed.encounter003?.contextualLeadLine ?? null,
      };
    })(),
    encounter004: (() => {
      const merged004 = {
        ...base.encounter004,
        ...(parsed.encounter004 ?? {}),
      };
      // Bloco G #29: Settle interrupted mid-stride cat trajectory on reload without fabricating saucer drops
      const midStrideCat =
        merged004.catTrajectoryPhase === 'entering' ||
        merged004.catTrajectoryPhase === 'approaching_saucer' ||
        merged004.catTrajectoryPhase === 'sniffing_saucer' ||
        merged004.catTrajectoryPhase === 'leaving_saucer';
      return {
        ...merged004,
        catTrajectoryPhase: midStrideCat
          ? merged004.saucerDropsPoured
            ? ('curled_under_table' as const)
            : ('absent' as const)
          : merged004.catTrajectoryPhase,
      };
    })(),
    encounter005: {
      ...base.encounter005,
      ...(parsed.encounter005 ?? {}),
    },
    encounter006: (() => {
      const raw006 = parsed.encounter006 as Partial<WorldState['encounter006']> | undefined;
      const merged006 = {
        ...base.encounter006,
        ...(raw006 ?? {}),
      };
      if (!raw006) return merged006;

      // Bloco I #3: Detect legacy pre-perspective saves BEFORE base defaults populate observedCupPerspectives / mirrorJawObserved.
      // Preserves legitimate completed inspections from old saves while never letting cupInspected alone bypass perspectives in new games.
      const isLegacyCupSave = raw006.observedCupPerspectives === undefined;
      const isLegacyMirrorSave = raw006.mirrorJawObserved === undefined;

      const observedCupPerspectives: WorldState['encounter006']['observedCupPerspectives'] =
        isLegacyCupSave
          ? raw006.cupInspected
            ? ['exterior_white', 'rim_contrast', 'interior_dark']
            : [...(base.encounter006.observedCupPerspectives ?? ['exterior_white'])]
          : Array.isArray(raw006.observedCupPerspectives)
            ? raw006.observedCupPerspectives
            : [...(base.encounter006.observedCupPerspectives ?? ['exterior_white'])];

      const mirrorJawObserved = isLegacyMirrorSave
        ? Boolean(raw006.mirrorInspected)
        : Boolean(raw006.mirrorJawObserved);

      const cupPos =
        raw006.cupPos &&
        typeof raw006.cupPos.x === 'number' &&
        Number.isFinite(raw006.cupPos.x) &&
        typeof raw006.cupPos.y === 'number' &&
        Number.isFinite(raw006.cupPos.y)
          ? { x: raw006.cupPos.x, y: raw006.cupPos.y }
          : base.encounter006.cupPos;

      const cupYawDeg =
        typeof raw006.cupYawDeg === 'number' && Number.isFinite(raw006.cupYawDeg)
          ? raw006.cupYawDeg
          : base.encounter006.cupYawDeg;

      const mirrorYawDeg =
        typeof raw006.mirrorYawDeg === 'number' && Number.isFinite(raw006.mirrorYawDeg)
          ? Math.max(-45, Math.min(45, raw006.mirrorYawDeg))
          : base.encounter006.mirrorYawDeg;

      const mirrorPitchDeg =
        typeof raw006.mirrorPitchDeg === 'number' && Number.isFinite(raw006.mirrorPitchDeg)
          ? Math.max(-25, Math.min(25, raw006.mirrorPitchDeg))
          : base.encounter006.mirrorPitchDeg;

      return {
        ...merged006,
        observedCupPerspectives,
        mirrorJawObserved,
        cupPos,
        cupYawDeg,
        mirrorYawDeg,
        mirrorPitchDeg,
      };
    })(),
    encounter007: (() => {
      const raw007 = parsed.encounter007;
      const merged007 = {
        ...base.encounter007,
        ...(raw007 ?? {}),
      };
      // Legacy migration (§10): if black lid was already lifted in an older save lacking `blackLidPos`,
      // backfill its independent resting coordinate beside the hydrated cup so lid/cup stay decoupled.
      const migratedBlackLidPos =
        !merged007.blackLidOnCup && !merged007.blackLidPos
          ? computeDetachedLidPosition007(hydratedTableObjects.xicara)
          : merged007.blackLidPos ?? null;
      const rawSpatialStage =
        raw007?.spatialStage ??
        (merged007.spatialZone === 'cellar_threshold'
          ? ('cellar_threshold' as const)
          : ('table' as const));
      // Bloco G #29: Settle interrupted mid-hall walk cleanly to the current stable spatialZone
      const sanitizedSpatialStage =
        rawSpatialStage === 'hall_mid'
          ? merged007.spatialZone === 'cellar_threshold'
            ? ('cellar_threshold' as const)
            : ('table' as const)
          : rawSpatialStage;
      // Part X — Item 60: Sanitize Cup 007 lock mechanism fields on legacy saves without fabricating
      // unexperienced interior/stop observations while preserving already-completed scene states.
      const lockKeyAngleDeg =
        typeof raw007?.lockKeyAngleDeg === 'number' && Number.isFinite(raw007.lockKeyAngleDeg)
          ? Math.max(0, Math.min(65, raw007.lockKeyAngleDeg))
          : 0;
      const lockCoverSlidePx =
        typeof raw007?.lockCoverSlidePx === 'number' && Number.isFinite(raw007.lockCoverSlidePx)
          ? Math.max(0, Math.min(133, raw007.lockCoverSlidePx))
          : 0;
      const lockInteriorObserved = raw007?.lockInteriorObserved === true;
      const lockStopObserved = raw007?.lockStopObserved === true;
      return {
        ...merged007,
        blackLidPos: migratedBlackLidPos,
        spatialStage: sanitizedSpatialStage,
        spatialWalkTarget: null,
        lockKeyAngleDeg,
        lockCoverSlidePx,
        lockInteriorObserved,
        lockStopObserved,
      };
    })(),
    encounter008: {
      ...base.encounter008,
      ...(parsed.encounter008 ?? {}),
    },
    encounter009: {
      ...base.encounter009,
      ...(parsed.encounter009 ?? {}),
    },
    encounter010: {
      ...base.encounter010,
      ...(parsed.encounter010 ?? {}),
      heardEvents: Array.isArray(parsed.encounter010?.heardEvents)
        ? parsed.encounter010!.heardEvents
        : base.encounter010.heardEvents,
    },
    encounter011: {
      ...base.encounter011,
      ...(parsed.encounter011 ?? {}),
    },
    encounter012: (() => {
      const raw012 = parsed.encounter012;
      const sanitizedCupY =
        typeof raw012?.cupPositionY === 'number' && Number.isFinite(raw012.cupPositionY)
          ? Math.max(72, Math.min(88, raw012.cupPositionY))
          : base.encounter012.cupPositionY ?? 79;
      const merged012 = {
        ...base.encounter012,
        ...(raw012 ?? {}),
        cupPositionY: sanitizedCupY,
        saltSegmentsTraced: 4,
      };
      // Bloco G #29: If reload happened during active salt resistance/oscillation before stabilization,
      // reset cleanly to idle on the safe side of the salt boundary so causality can be cleanly experienced.
      const interruptedBoundary =
        merged012.boundaryStage === 'resistance' || merged012.boundaryStage === 'oscillation';
      return interruptedBoundary
        ? {
            ...merged012,
            boundaryStage: 'none' as const,
            flameStabilized: false,
            voiceSpokeCalmly: false,
            cupPositionX: Math.min(merged012.cupPositionX ?? 34, 42),
            cupPositionY: sanitizedCupY,
          }
        : merged012;
    })(),
    encounter013: {
      ...base.encounter013,
      ...(parsed.encounter013 ?? {}),
    },
    encounter014: {
      ...base.encounter014,
      ...(parsed.encounter014 ?? {}),
    },
    encounter015: (() => {
      const merged015 = {
        ...base.encounter015,
        ...(parsed.encounter015 ?? {}),
      };
      // Bloco I #2: Preserve cordCut and cupMovedFreelyAfterCut across reloads without ever hiding
      // the knife ('put_away') while bodePutKnifeAway is still false.
      let sanitizedKnifeStage: WorldState['encounter015']['bodeKnifeStage'];
      if (merged015.bodePutKnifeAway) {
        sanitizedKnifeStage = 'put_away';
      } else if (merged015.bodeKnifeStage === 'cleaning' || merged015.bodeKnifeStage === 'put_away') {
        // If cut & free movement were already legitimately accomplished, safely re-enter 'cleaning'
        // so the cleaning presentation replays and completes legitimately via finishBodeKnifeCleanupIn015.
        sanitizedKnifeStage =
          merged015.cordCut && merged015.cupMovedFreelyAfterCut ? 'cleaning' : 'on_table';
      } else {
        sanitizedKnifeStage = 'on_table';
      }
      return {
        ...merged015,
        bodeKnifeStage: sanitizedKnifeStage,
        knifeAssistedCutting: false,
      };
    })(),
    encounter016: {
      ...base.encounter016,
      ...(parsed.encounter016 ?? {}),
      inspectedShelfItems: Array.isArray(parsed.encounter016?.inspectedShelfItems)
        ? parsed.encounter016!.inspectedShelfItems
        : base.encounter016.inspectedShelfItems,
    },
    encounter017: {
      ...base.encounter017,
      ...(parsed.encounter017 ?? {}),
      objectPositions: {
        ...base.encounter017.objectPositions,
        ...(parsed.encounter017?.objectPositions ?? {}),
      },
    },
    personalNotebook: (() => {
      const baseNb = createInitialPersonalNotebookState();
      const rawNb = parsed.personalNotebook;
      const writings = Array.isArray(rawNb?.writings) ? rawNb.writings : baseNb.writings;
      const deletedWritingIds = Array.isArray(rawNb?.deletedWritingIds)
        ? rawNb.deletedWritingIds.filter((id): id is string => typeof id === 'string')
        : [];
      const legacy001Note = parsed.encounter001?.goleDeSilencioNote?.trim() ?? '';
      const has001Page = writings.some((w) => w.episodeId === '001');
      const was001ExplicitlyDeleted =
        deletedWritingIds.includes('ultimo_gole_writing_001') ||
        deletedWritingIds.includes('escrita_001');
      const alreadyMigrated = Boolean(rawNb?.legacy001NoteMigrated);
      const shouldMigrateLegacy001 =
        !alreadyMigrated && !was001ExplicitlyDeleted && Boolean(legacy001Note) && !has001Page;
      const migratedWritings = shouldMigrateLegacy001
        ? [
            ...writings,
            {
              id: 'ultimo_gole_writing_001',
              title: 'A primeira página',
              episodeId: '001' as const,
              promptLabels: [
                'Eu escondo de mim…',
                'Talvez essa parte tenha tentado proteger…',
              ],
              promptValues: ['', ''],
              body: legacy001Note,
              strokes: [],
              order: writings.length,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ]
        : writings;
      return {
        ...baseNb,
        ...(rawNb ?? {}),
        writings: migratedWritings,
        vestiges: Array.isArray(rawNb?.vestiges) ? rawNb.vestiges : baseNb.vestiges,
        savedSilenceCards: Array.isArray(rawNb?.savedSilenceCards)
          ? rawNb.savedSilenceCards
          : baseNb.savedSilenceCards,
        completedClosings: Array.isArray(rawNb?.completedClosings)
          ? rawNb.completedClosings
          : baseNb.completedClosings,
        personalJar003: rawNb?.personalJar003 ?? null,
        sealedLetter007: rawNb?.sealedLetter007 ?? null,
        doorPaper010: rawNb?.doorPaper010 ?? null,
        openedSealedLetterAtLimiar: Boolean(rawNb?.openedSealedLetterAtLimiar),
        legacy001NoteMigrated: alreadyMigrated || shouldMigrateLegacy001 || has001Page || was001ExplicitlyDeleted,
        deletedWritingIds,
        draftsByEpisode:
          rawNb?.draftsByEpisode && typeof rawNb.draftsByEpisode === 'object'
            ? rawNb.draftsByEpisode
            : {},
        correspondenceDraft:
          rawNb?.correspondenceDraft && typeof rawNb.correspondenceDraft === 'object'
            ? rawNb.correspondenceDraft
            : null,
        correspondence: Array.isArray(rawNb?.correspondence) ? rawNb.correspondence : [],
        creativePieces: Array.isArray(rawNb?.creativePieces) ? rawNb.creativePieces : [],
        anatomiaReadIds: Array.isArray(rawNb?.anatomiaReadIds) ? rawNb.anatomiaReadIds : [],
        anatomiaReadingPositions:
          rawNb?.anatomiaReadingPositions && typeof rawNb.anatomiaReadingPositions === 'object'
            ? rawNb.anatomiaReadingPositions
            : {},
        anatomiaReadingAnchors:
          rawNb?.anatomiaReadingAnchors && typeof rawNb.anatomiaReadingAnchors === 'object'
            ? Object.fromEntries(
                Object.entries(rawNb.anatomiaReadingAnchors).flatMap(([key, val]) => {
                  if (!val || typeof val !== 'object') return [];
                  const candidate = val as unknown as Record<string, unknown>;
                  const blockIndex = Number(candidate.blockIndex);
                  const offsetRatio = Number(candidate.offsetRatio);
                  const scrollRatio = Number(candidate.scrollRatio);
                  if (!Number.isFinite(blockIndex) || blockIndex < 0) return [];
                  return [
                    [
                      key,
                      {
                        blockIndex: Math.floor(blockIndex),
                        offsetRatio: Number(
                          Math.max(0, Math.min(1, Number.isFinite(offsetRatio) ? offsetRatio : 0)).toFixed(3)
                        ),
                        scrollRatio: Number(
                          Math.max(0, Math.min(1, Number.isFinite(scrollRatio) ? scrollRatio : 0)).toFixed(3)
                        ),
                      },
                    ],
                  ];
                })
              )
            : {},
        readerFontScale:
          rawNb?.readerFontScale === 'normal' ||
          rawNb?.readerFontScale === 'comfortable' ||
          rawNb?.readerFontScale === 'large'
            ? rawNb.readerFontScale
            : 'comfortable',
        readerLineSpacing:
          rawNb?.readerLineSpacing === 'normal' || rawNb?.readerLineSpacing === 'relaxed'
            ? rawNb.readerLineSpacing
            : 'relaxed',
      };
    })(),
    opticalControls:
      parsed.opticalControls && typeof parsed.opticalControls === 'object'
        ? {
            overheadOn: Boolean(parsed.opticalControls.overheadOn),
            clothOcclusion: Math.max(
              0,
              Math.min(1, Number(parsed.opticalControls.clothOcclusion ?? 0.35))
            ),
          }
        : base.opticalControls,
    coffeeWorkshopTable: (() => {
      const rawWs = parsed.coffeeWorkshopTable;
      if (!rawWs || typeof rawWs !== 'object') {
        return base.coffeeWorkshopTable;
      }
      const hasExplicitGroundBatch =
        Object.prototype.hasOwnProperty.call(rawWs, 'groundBatch') &&
        rawWs.groundBatch !== undefined;

      if (rawWs.groundBatch && typeof rawWs.groundBatch === 'object') {
        const batchGrams =
          typeof rawWs.groundBatch.grams === 'number' && Number.isFinite(rawWs.groundBatch.grams)
            ? Math.max(0, Number(rawWs.groundBatch.grams.toFixed(1)))
            : 0;
        const normalizedBatch =
          batchGrams > 0
            ? {
                grain: rawWs.groundBatch.grain,
                grindFineness: Math.round(Math.max(20, Math.min(90, rawWs.groundBatch.grindFineness))),
                grams: batchGrams,
              }
            : null;
        return {
          ...rawWs,
          groundBatch: normalizedBatch,
          groundCoffeeGrams: normalizedBatch ? normalizedBatch.grams : 0,
        };
      }

      if (hasExplicitGroundBatch && rawWs.groundBatch === null) {
        return {
          ...rawWs,
          groundBatch: null,
          groundCoffeeGrams: 0,
        };
      }

      // Legacy save lacking `groundBatch`: preserve registered `groundCoffeeGrams` without inventing phantom 12g grounds
      const legacyGrams =
        typeof rawWs.groundCoffeeGrams === 'number' && Number.isFinite(rawWs.groundCoffeeGrams)
          ? Math.max(0, Number(rawWs.groundCoffeeGrams.toFixed(1)))
          : 0;
      const migratedBatch =
        legacyGrams > 0
          ? {
              grain: rawWs.grain ?? ('cinza_antiga' as const),
              grindFineness: Math.round(Math.max(20, Math.min(90, rawWs.grindFineness ?? 56))),
              grams: legacyGrams,
            }
          : null;
      return {
        ...rawWs,
        groundBatch: migratedBatch,
        groundCoffeeGrams: legacyGrams,
      };
    })(),
    // Transient in-flight cup delivery is never left stuck locked after reload
    bodeCoffeeService: null,
    saveMeta: (() => {
      const rawMeta = parsed.saveMeta;
      const campaignId =
        rawMeta && typeof rawMeta.campaignId === 'string' && rawMeta.campaignId.trim().length > 0
          ? rawMeta.campaignId
          : base.saveMeta!.campaignId;
      const revision =
        rawMeta && typeof rawMeta.revision === 'number' && Number.isFinite(rawMeta.revision) && rawMeta.revision >= 0
          ? Math.floor(rawMeta.revision)
          : 0;
      return {
        campaignId,
        revision,
        ...(isValidSaveSlotId(rawMeta?.slotId) ? { slotId: rawMeta.slotId } : {}),
        ...(typeof rawMeta?.savedAt === 'string' ? { savedAt: rawMeta.savedAt } : {}),
      };
    })(),
  };
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage === null) return null;
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function safeGetItem(store: StorageLike | null, key: string): { ok: boolean; value: string | null } {
  if (!store) return { ok: false, value: null };
  try {
    return { ok: true, value: store.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

function safeSetItem(store: StorageLike | null, key: string, value: string): boolean {
  if (!store) return false;
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(store: StorageLike | null, key: string): boolean {
  if (!store || typeof store.removeItem !== 'function') return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * V44 Part IV (Item 18): Non-throwing probe confirming whether storage can be accessed & read safely.
 */
export function isStorageAvailable(storage?: StorageLike | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  const probe = safeGetItem(store, SAVE_SLOTS_INDEX_KEY);
  return probe.ok;
}

export function loadWorldState(storage?: StorageLike | null): {
  state: WorldState;
  hasSavedSession: boolean;
  storageAvailable?: boolean;
} {
  const store = resolveStorage(storage);
  if (!store || !isStorageAvailable(store)) {
    return {
      state: createInitialWorldState(),
      hasSavedSession: false,
      storageAvailable: false,
    };
  }

  const rawV4Read = safeGetItem(store, STORAGE_KEY);
  if (rawV4Read.ok && rawV4Read.value) {
    try {
      const parsed = JSON.parse(rawV4Read.value) as unknown;
      if (isActiveSlotPointer(parsed) && isValidSaveSlotId(parsed.slotId)) {
        const loaded = loadWorldFromSlot(parsed.slotId, store);
        if (loaded.ok && loaded.state) {
          return { state: loaded.state, hasSavedSession: true, storageAvailable: true };
        }
      } else {
        const check = validatePersistedWorldRecord(rawV4Read.value);
        if (isRecoverableIntegrity(check.kind) && check.parsed) {
          return {
            state: hydrateWorldState(check.parsed),
            hasSavedSession: true,
            storageAvailable: true,
          };
        }
      }
    } catch {
      // Fall through to verified slot inspection
    }
  }

  const latest = getLatestSaveSlot(store);
  if (latest) {
    const loaded = loadWorldFromSlot(latest.slotId, store);
    if (loaded.ok && loaded.state) {
      return { state: loaded.state, hasSavedSession: true, storageAvailable: true };
    }
  }

  const rawV3Read = safeGetItem(store, LEGACY_STORAGE_KEY_V3);
  if (rawV3Read.ok && rawV3Read.value) {
    const v3Check = validatePersistedWorldRecord(rawV3Read.value);
    if (isRecoverableIntegrity(v3Check.kind) && v3Check.parsed) {
      return {
        state: hydrateWorldState(v3Check.parsed),
        hasSavedSession: true,
        storageAvailable: true,
      };
    }
  }

  return { state: createInitialWorldState(), hasSavedSession: false, storageAvailable: true };
}

export function saveWorldState(state: WorldState): void {
  const store = resolveStorage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors gracefully
  }
}

export function clearWorldState(): void {
  const store = resolveStorage();
  if (!store) return;
  safeRemoveItem(store, STORAGE_KEY);
  safeRemoveItem(store, LEGACY_STORAGE_KEY_V3);
}

export function formatDefaultSlotLabel(slotId: string): string {
  const match = /^slot_(\d+)$/.exec(slotId);
  if (match) {
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    const idx = Number(match[1]) - 1;
    if (idx >= 0 && idx < roman.length) {
      return `Caderno ${roman[idx]}`;
    }
    return `Caderno ${match[1]}`;
  }
  return 'Caderno da Cafeteria';
}

export function summarizeWorldForSlot(
  slotId: SaveSlotId,
  state: WorldState,
  label?: string,
  savedAt = state.saveMeta?.savedAt || new Date().toISOString(),
  options?: { recoveredFromBackup?: boolean }
): SaveSlotSummary {
  const ep = getEpisode(state.dramaturgia.activeEpisodeId);
  const nb = state.personalNotebook;
  const writingsCount =
    (nb?.writings?.length ?? 0) + (state.playerNotes.trim().length > 0 ? 1 : 0);
  const vestigesCount = nb?.vestiges?.length ?? 0;
  return {
    slotId,
    label: label?.trim() || formatDefaultSlotLabel(slotId),
    episodeId: state.dramaturgia.activeEpisodeId,
    episodeLabel: `${ep.codeLabel} — ${ep.title}`,
    visitNumber: state.visit.visitNumber,
    savedAt,
    writingsCount,
    vestigesCount,
    manifestationsCount: state.journalEntries.length,
    completedCount: state.dramaturgia.completedEpisodes.length,
    phase: state.visit.phase,
    campaignId: state.saveMeta?.campaignId,
    revision: state.saveMeta?.revision,
    ...(options?.recoveredFromBackup ? { recoveredFromBackup: true } : {}),
  };
}

function parseSlotIndex(raw: string | null): SaveSlotSummary[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is SaveSlotSummary =>
        isPlainObject(item) &&
        isValidSaveSlotId(item.slotId) &&
        isKnownEpisodeId(item.episodeId)
    );
  } catch {
    return null;
  }
}

function readIndexMetadataHints(store: StorageLike): Map<SaveSlotId, SaveSlotSummary> {
  const hints = new Map<SaveSlotId, SaveSlotSummary>();
  // Read primary index only (and backup ONLY as label/timestamp metadata hints for records that ACTUALLY exist on disk!)
  const primaryRead = safeGetItem(store, SAVE_SLOTS_INDEX_KEY);
  const primaryList = primaryRead.ok ? parseSlotIndex(primaryRead.value) : null;
  if (primaryList) {
    for (const s of primaryList) {
      if (isValidSaveSlotId(s.slotId) && !hints.has(s.slotId)) {
        hints.set(s.slotId, s);
      }
    }
  }
  const backupRead = safeGetItem(store, SAVE_INDEX_BACKUP_KEY);
  const backupList = backupRead.ok ? parseSlotIndex(backupRead.value) : null;
  if (backupList) {
    for (const s of backupList) {
      if (isValidSaveSlotId(s.slotId) && !hints.has(s.slotId)) {
        hints.set(s.slotId, s);
      }
    }
  }
  return hints;
}

function sortSlotsNewestFirst(slots: SaveSlotSummary[]): SaveSlotSummary[] {
  return [...slots].sort((a, b) => {
    const ta = Date.parse(a.savedAt) || 0;
    const tb = Date.parse(b.savedAt) || 0;
    if (tb !== ta) return tb - ta;
    return a.slotId.localeCompare(b.slotId);
  });
}

function slotSummariesDiffer(a: SaveSlotSummary[] | null, b: SaveSlotSummary[]): boolean {
  if (!a) return true;
  if (a.length !== b.length) return true;
  for (let i = 0; i < a.length; i++) {
    const sa = a[i];
    const sb = b[i];
    if (
      sa.slotId !== sb.slotId ||
      sa.episodeId !== sb.episodeId ||
      sa.savedAt !== sb.savedAt ||
      sa.label !== sb.label ||
      sa.completedCount !== sb.completedCount ||
      sa.writingsCount !== sb.writingsCount ||
      sa.campaignId !== sb.campaignId ||
      sa.revision !== sb.revision
    ) {
      return true;
    }
  }
  return false;
}

/**
 * V44 Part II (Items 7 & 8) & Part IV (Item 18):
 * Authoritative inspection of all 6 canonical save slots directly from real primary & backup records.
 * - Never assumes a slot is empty just because the index is empty/corrupted/missing.
 * - Never resurrects deleted slots just because their names appeared in an older index backup.
 * - Never marks a corrupted slot with raw data as empty/available for New Game.
 * - Rebuilds primary & backup index coherently when possible, without requiring a writable index to discover valid campaigns.
 */
export function inspectAllSaveSlots(storage?: StorageLike | null): {
  storageAvailable: boolean;
  entries: InspectedSlotEntry[];
  slots: SaveSlotSummary[];
  indexRebuilt: boolean;
} {
  const store = resolveStorage(storage);
  if (!store || !isStorageAvailable(store)) {
    return {
      storageAvailable: false,
      entries: VALID_SAVE_SLOT_IDS.map((slotId) => ({
        slotId,
        status: 'storage_unavailable',
        hasRawData: false,
        error: 'Armazenamento local indisponível.',
      })),
      slots: [],
      indexRebuilt: false,
    };
  }

  const indexHints = readIndexMetadataHints(store);
  const rawIndexRead = safeGetItem(store, SAVE_SLOTS_INDEX_KEY);
  const currentPrimaryIndex = rawIndexRead.ok ? parseSlotIndex(rawIndexRead.value) : null;

  const entries: InspectedSlotEntry[] = [];
  const discoveredSlots: SaveSlotSummary[] = [];

  for (const slotId of VALID_SAVE_SLOT_IDS) {
    const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
    const backupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;
    const primaryRead = safeGetItem(store, slotKey);
    const backupRead = safeGetItem(store, backupKey);

    if (!primaryRead.ok && !backupRead.ok) {
      entries.push({
        slotId,
        status: 'storage_unavailable',
        hasRawData: false,
        error: 'Não foi possível ler este caderno no armazenamento local.',
      });
      continue;
    }

    const primaryRaw = primaryRead.ok ? primaryRead.value : null;
    const backupRaw = backupRead.ok ? backupRead.value : null;
    const hasRawData = Boolean(
      (primaryRaw && primaryRaw.trim().length > 0) ||
        (backupRaw && backupRaw.trim().length > 0)
    );

    const primaryCheck = validatePersistedWorldRecord(primaryRaw, { expectedSlotId: slotId });
    const hint = indexHints.get(slotId);

    if (isRecoverableIntegrity(primaryCheck.kind) && primaryCheck.parsed) {
      const hydrated = hydrateWorldState(primaryCheck.parsed);
      const savedAt =
        hydrated.saveMeta?.savedAt ?? hint?.savedAt ?? new Date(0).toISOString();
      const summary = summarizeWorldForSlot(slotId, hydrated, hint?.label, savedAt);
      entries.push({ slotId, status: 'intact', summary, hasRawData: true });
      discoveredSlots.push(summary);
      continue;
    }

    const backupCheck = validatePersistedWorldRecord(backupRaw, { expectedSlotId: slotId });
    if (isRecoverableIntegrity(backupCheck.kind) && backupCheck.parsed) {
      const hydrated = hydrateWorldState(backupCheck.parsed);
      const savedAt =
        hydrated.saveMeta?.savedAt ?? hint?.savedAt ?? new Date(0).toISOString();
      const summary = summarizeWorldForSlot(slotId, hydrated, hint?.label, savedAt, {
        recoveredFromBackup: true,
      });
      entries.push({
        slotId,
        status: 'recoverable_from_backup',
        summary,
        hasRawData: true,
      });
      discoveredSlots.push(summary);
      continue;
    }

    if (hasRawData) {
      entries.push({
        slotId,
        status: 'corrupted',
        hasRawData: true,
        error: 'Os dados deste caderno estão incompletos ou corrompidos.',
      });
    } else {
      entries.push({
        slotId,
        status: 'empty',
        hasRawData: false,
      });
    }
  }

  // Legacy single-slot migration ONLY when ALL 6 slots are genuinely empty (never overwriting corrupted raw data!)
  if (entries.every((e) => e.status === 'empty')) {
    const legacyV4Read = safeGetItem(store, STORAGE_KEY);
    const legacyV3Read = safeGetItem(store, LEGACY_STORAGE_KEY_V3);
    const legacyRaw =
      legacyV4Read.ok && legacyV4Read.value
        ? legacyV4Read.value
        : legacyV3Read.ok && legacyV3Read.value
          ? legacyV3Read.value
          : null;

    if (legacyRaw) {
      const check = validatePersistedWorldRecord(legacyRaw);
      if (isRecoverableIntegrity(check.kind) && check.parsed) {
        const hydrated = hydrateWorldState(check.parsed);
        const savedAt = hydrated.saveMeta?.savedAt ?? new Date().toISOString();
        const migratedState: WorldState = {
          ...hydrated,
          saveMeta: {
            campaignId: hydrated.saveMeta?.campaignId ?? createCampaignId(),
            revision: Math.max(1, hydrated.saveMeta?.revision ?? 0),
            slotId: 'slot_1',
            savedAt,
          },
        };
        const summary = summarizeWorldForSlot('slot_1', migratedState, 'Caderno I', savedAt);
        const serialized = JSON.stringify(migratedState);
        if (safeSetItem(store, `${SAVE_SLOT_PREFIX}slot_1`, serialized)) {
          safeSetItem(store, SAVE_SLOTS_INDEX_KEY, JSON.stringify([summary]));
          safeSetItem(store, SAVE_INDEX_BACKUP_KEY, JSON.stringify([summary]));
          safeSetItem(store, ACTIVE_SLOT_KEY, 'slot_1');
          const pointer: ActiveSlotPointer = { __slotPointer: true, slotId: 'slot_1', savedAt };
          safeSetItem(store, STORAGE_KEY, JSON.stringify(pointer));
        }
        entries[0] = { slotId: 'slot_1', status: 'intact', summary, hasRawData: true };
        discoveredSlots.push(summary);
      }
    }
  }

  const sortedSlots = sortSlotsNewestFirst(discoveredSlots);
  let indexRebuilt = false;

  if (slotSummariesDiffer(currentPrimaryIndex, sortedSlots)) {
    const serializedIndex = JSON.stringify(sortedSlots);
    const wrotePrimary = safeSetItem(store, SAVE_SLOTS_INDEX_KEY, serializedIndex);
    if (wrotePrimary) {
      safeSetItem(store, SAVE_INDEX_BACKUP_KEY, serializedIndex);
      indexRebuilt = true;
    }
  } else {
    // Keep backup index aligned with actual current index so deleted slots never resurrect (Item 8)
    const backupRead = safeGetItem(store, SAVE_INDEX_BACKUP_KEY);
    const parsedBackup = backupRead.ok ? parseSlotIndex(backupRead.value) : null;
    if (slotSummariesDiffer(parsedBackup, sortedSlots)) {
      safeSetItem(store, SAVE_INDEX_BACKUP_KEY, JSON.stringify(sortedSlots));
    }
  }

  return {
    storageAvailable: true,
    entries,
    slots: sortedSlots,
    indexRebuilt,
  };
}

/**
 * Lists all valid or backup-recoverable saved sessions (newest first), built directly from real records.
 */
export function listSaveSlots(storage?: StorageLike | null): SaveSlotSummary[] {
  return inspectAllSaveSlots(storage).slots;
}

export function getActiveSlotId(storage?: StorageLike | null): SaveSlotId {
  const store = resolveStorage(storage);
  if (!store) return 'slot_1';
  const activeRead = safeGetItem(store, ACTIVE_SLOT_KEY);
  if (activeRead.ok && isValidSaveSlotId(activeRead.value)) {
    return activeRead.value;
  }
  const slots = listSaveSlots(store);
  return slots[0]?.slotId ?? 'slot_1';
}

export function setActiveSlotId(slotId: string, storage?: StorageLike | null): boolean {
  if (!isValidSaveSlotId(slotId)) return false;
  const store = resolveStorage(storage);
  if (!store) return false;
  return safeSetItem(store, ACTIVE_SLOT_KEY, slotId);
}

export function getLatestSaveSlot(storage?: StorageLike | null): SaveSlotSummary | null {
  const slots = listSaveSlots(storage);
  return slots[0] ?? null;
}

/**
 * Finds an unoccupied slot ID within `slot_1..slot_6` given a list of occupied summaries or inspected entries.
 * Never returns a slot that contains corrupted/indeterminate raw data or a recoverable backup.
 */
export function getNextAvailableSlotId(
  existingSlotsOrEntries: SaveSlotSummary[] | InspectedSlotEntry[]
): SaveSlotId | null {
  if (
    existingSlotsOrEntries.length > 0 &&
    'status' in existingSlotsOrEntries[0]
  ) {
    const entries = existingSlotsOrEntries as InspectedSlotEntry[];
    for (const slotId of VALID_SAVE_SLOT_IDS) {
      const entry = entries.find((e) => e.slotId === slotId);
      if (entry && entry.status === 'empty' && !entry.hasRawData) {
        return slotId;
      }
    }
    return null;
  }
  const used = new Set((existingSlotsOrEntries as SaveSlotSummary[]).map((s) => s.slotId));
  if (used.size >= MAX_SAVE_SLOTS) {
    return null;
  }
  for (const candidate of VALID_SAVE_SLOT_IDS) {
    if (!used.has(candidate)) return candidate;
  }
  return null;
}

/**
 * Directly inspects all 6 real slots in storage and returns the first genuinely empty slot
 * (NEVER offering a slot that still holds corrupted raw data or a backup copy!).
 */
export function getNextAvailableSlotIdFromStorage(
  storage?: StorageLike | null
): SaveSlotId | null {
  const inspected = inspectAllSaveSlots(storage);
  if (!inspected.storageAvailable) return null;
  return getNextAvailableSlotId(inspected.entries);
}

export function isSaveSlotsFull(
  existingSlotsOrEntries: SaveSlotSummary[] | InspectedSlotEntry[]
): boolean {
  return getNextAvailableSlotId(existingSlotsOrEntries) === null;
}

export function getStorageCoordinationMode(): StorageCoordinationMode {
  if (
    typeof navigator !== 'undefined' &&
    'locks' in navigator &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    return 'web_locks';
  }
  return 'optimistic_revision_guard';
}

/**
 * V44 Part III (Item 12): Coordinates storage mutations with Web Locks API when available,
 * transparently reporting `'optimistic_revision_guard'` when running in environments without Web Locks.
 */
export async function runWithStorageLock<T>(
  operation: () => T | Promise<T>
): Promise<{ result: T; coordinationMode: StorageCoordinationMode }> {
  const mode = getStorageCoordinationMode();
  if (mode === 'web_locks' && typeof navigator !== 'undefined' && navigator.locks) {
    const result = await navigator.locks.request(STORAGE_WEB_LOCK_NAME, async () => operation());
    return { result, coordinationMode: 'web_locks' };
  }
  const result = await operation();
  return { result, coordinationMode: 'optimistic_revision_guard' };
}

export interface ExternalSlotMutationEvent {
  type: 'saved' | 'deleted';
  slotId: SaveSlotId;
  campaignId?: string;
  revision?: number;
  senderId: string;
}

export function notifySlotStorageMutation(event: ExternalSlotMutationEvent): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(STORAGE_COORDINATION_CHANNEL);
    channel.postMessage(event);
    channel.close();
  } catch {
    // Non-fatal in restricted/private environments
  }
}

export function subscribeToExternalSlotMutations(
  localSenderId: string,
  onMutation: (event: ExternalSlotMutationEvent) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const cleanups: Array<() => void> = [];

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(STORAGE_COORDINATION_CHANNEL);
      channel.onmessage = (msg) => {
        const data = msg.data as Partial<ExternalSlotMutationEvent> | null;
        if (
          !data ||
          data.senderId === localSenderId ||
          !isValidSaveSlotId(data.slotId) ||
          (data.type !== 'saved' && data.type !== 'deleted')
        ) {
          return;
        }
        onMutation({
          type: data.type,
          slotId: data.slotId,
          campaignId: typeof data.campaignId === 'string' ? data.campaignId : undefined,
          revision: typeof data.revision === 'number' ? data.revision : undefined,
          senderId: String(data.senderId ?? ''),
        });
      };
      cleanups.push(() => {
        try {
          channel.close();
        } catch {
          // Ignore
        }
      });
    } catch {
      // Fallback to storage event below
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (!e.key) return;
    if (e.key.startsWith(SAVE_SLOT_PREFIX) && !e.key.endsWith(SAVE_BACKUP_SUFFIX)) {
      const slotId = e.key.slice(SAVE_SLOT_PREFIX.length);
      if (!isValidSaveSlotId(slotId)) return;
      if (e.newValue === null) {
        onMutation({
          type: 'deleted',
          slotId,
          senderId: 'external_storage_event',
        });
      } else {
        const check = validatePersistedWorldRecord(e.newValue, { expectedSlotId: slotId });
        onMutation({
          type: 'saved',
          slotId,
          campaignId: check.campaignId,
          revision: check.revision,
          senderId: 'external_storage_event',
        });
      }
    }
  };

  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  return () => {
    for (const fn of cleanups) fn();
  };
}

export function saveWorldToSlot(
  slotId: string,
  state: WorldState,
  options?: {
    label?: string;
    storage?: StorageLike | null;
    makeActive?: boolean;
    /** Session binding enforcing campaignId + monotonic revision to prevent stale-tab overwrites (Items 11 & 13) */
    sessionBinding?: SessionSlotBinding | null;
    /** Set true ONLY for explicit user-confirmed overwrite of a different slot/campaign */
    allowOverwriteDifferentCampaign?: boolean;
    /** Optional BroadcastChannel sender ID to notify sibling tabs after verified write */
    senderId?: string;
  }
): SaveOperationResult {
  // Item 10: Strictly validate the 6 canonical slot IDs
  if (!isValidSaveSlotId(slotId)) {
    return {
      ok: false,
      slotId,
      status: 'failed_unverified',
      code: 'INVALID_SLOT',
      error: `Identificador de caderno inválido (“${slotId}”). Apenas os ${MAX_SAVE_SLOTS} cadernos oficiais são aceitos.`,
    };
  }

  const store = resolveStorage(options?.storage);
  if (!store || !isStorageAvailable(store)) {
    return {
      ok: false,
      slotId,
      status: 'storage_unavailable',
      code: 'STORAGE_UNAVAILABLE',
      error: 'O armazenamento local não está disponível neste ambiente. Não foi possível salvar a partida.',
    };
  }

  const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
  const slotBackupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;

  const prevSlotRead = safeGetItem(store, slotKey);
  const prevBackupRead = safeGetItem(store, slotBackupKey);
  const prevIndexRead = safeGetItem(store, SAVE_SLOTS_INDEX_KEY);
  const prevActiveRead = safeGetItem(store, ACTIVE_SLOT_KEY);
  const prevPointerRead = safeGetItem(store, STORAGE_KEY);

  if (!prevSlotRead.ok || !prevBackupRead.ok || !prevIndexRead.ok) {
    return {
      ok: false,
      slotId,
      status: 'storage_unavailable',
      code: 'STORAGE_UNAVAILABLE',
      error: 'Não foi possível ler o estado atual do armazenamento local com segurança.',
    };
  }

  const prevSlotRaw = prevSlotRead.value;
  const prevBackupRaw = prevBackupRead.value;
  const prevIndexRaw = prevIndexRead.value;
  const prevActiveRaw = prevActiveRead.ok ? prevActiveRead.value : null;
  const prevPointerRaw = prevPointerRead.ok ? prevPointerRead.value : null;

  // Validate existing primary AND backup BEFORE touching any key (Items 1 & 3)
  const prevPrimaryCheck = validatePersistedWorldRecord(prevSlotRaw, { expectedSlotId: slotId });
  const prevBackupCheck = validatePersistedWorldRecord(prevBackupRaw, { expectedSlotId: slotId });
  const prevPrimaryIntact = isRecoverableIntegrity(prevPrimaryCheck.kind);
  const prevBackupIntact = isRecoverableIntegrity(prevBackupCheck.kind);
  const hadIntactCopyBefore = prevPrimaryIntact || prevBackupIntact;
  const authoritativeExistingCheck = prevPrimaryIntact
    ? prevPrimaryCheck
    : prevBackupIntact
      ? prevBackupCheck
      : null;

  // Items 11 & 13: Enforce campaign identity & revision conflict guard for bound sessions
  const binding = options?.sessionBinding;
  if (binding && !options?.allowOverwriteDifferentCampaign) {
    if (binding.slotId !== slotId) {
      return {
        ok: false,
        slotId,
        status: 'conflict',
        code: 'CONFLICT_MODIFIED',
        conflict: true,
        error: CROSS_TAB_CONFLICT_MESSAGE,
      };
    }

    // If this campaign was already persisted (revision > 0) and the slot was deleted in another tab -> reject!
    if (
      binding.revision > 0 &&
      prevPrimaryCheck.kind === 'empty' &&
      prevBackupCheck.kind === 'empty'
    ) {
      return {
        ok: false,
        slotId,
        status: 'conflict',
        code: 'CONFLICT_DELETED_OR_REPLACED',
        conflict: true,
        error: CROSS_TAB_CONFLICT_MESSAGE,
      };
    }

    if (authoritativeExistingCheck) {
      const storedCampaignId = authoritativeExistingCheck.campaignId;
      const storedRevision = authoritativeExistingCheck.revision ?? 0;

      // Another campaign now occupies this slot
      if (storedCampaignId && storedCampaignId !== binding.campaignId) {
        return {
          ok: false,
          slotId,
          status: 'conflict',
          code: 'CONFLICT_DELETED_OR_REPLACED',
          conflict: true,
          error: CROSS_TAB_CONFLICT_MESSAGE,
        };
      }

      // Another tab saved a newer revision of this same campaign
      if (storedRevision > binding.revision) {
        return {
          ok: false,
          slotId,
          status: 'conflict',
          code: 'CONFLICT_MODIFIED',
          conflict: true,
          error: CROSS_TAB_CONFLICT_MESSAGE,
        };
      }
    }
  }

  const savedAt = new Date().toISOString();

  // Compute authoritative campaignId & monotonic next revision
  const resolvedCampaignId = options?.allowOverwriteDifferentCampaign
    ? state.saveMeta?.campaignId || createCampaignId()
    : binding?.campaignId ||
      state.saveMeta?.campaignId ||
      authoritativeExistingCheck?.campaignId ||
      createCampaignId();

  const baseRevision = options?.allowOverwriteDifferentCampaign
    ? Math.max(state.saveMeta?.revision ?? 0, authoritativeExistingCheck?.revision ?? 0)
    : Math.max(
        binding?.revision ?? 0,
        state.saveMeta?.revision ?? 0,
        authoritativeExistingCheck?.revision ?? 0
      );
  const nextRevision = baseRevision + 1;

  const stateToPersist: WorldState = {
    ...state,
    saveMeta: {
      campaignId: resolvedCampaignId,
      revision: nextRevision,
      slotId,
      savedAt,
    },
  };

  // Prepare & validate the new serialized payload BEFORE modifying any key (Item 3)
  let serialized: string;
  try {
    serialized = JSON.stringify(stateToPersist);
  } catch {
    return {
      ok: false,
      slotId,
      status: hadIntactCopyBefore ? 'failed_preserved' : 'failed_unverified',
      code: 'INVALID_PAYLOAD',
      recoveryVerified: hadIntactCopyBefore,
      error: 'Não foi possível preparar os dados da partida para gravação.',
    };
  }

  const candidateValidation = validatePersistedWorldRecord(serialized, { expectedSlotId: slotId });
  if (!isRecoverableIntegrity(candidateValidation.kind)) {
    return {
      ok: false,
      slotId,
      status: hadIntactCopyBefore ? 'failed_preserved' : 'failed_unverified',
      code: 'INVALID_PAYLOAD',
      recoveryVerified: hadIntactCopyBefore,
      error: 'Os dados preparados para gravação não passaram na verificação de integridade.',
    };
  }

  // Reconstruct real existing summaries across all other slots (never relying solely on a stale index!)
  const indexHints = readIndexMetadataHints(store);
  const existingMeta = indexHints.get(slotId);
  const otherSummaries: SaveSlotSummary[] = [];
  for (const otherId of VALID_SAVE_SLOT_IDS) {
    if (otherId === slotId) continue;
    const otherPrimary = safeGetItem(store, `${SAVE_SLOT_PREFIX}${otherId}`);
    const otherBackup = safeGetItem(store, `${SAVE_SLOT_PREFIX}${otherId}${SAVE_BACKUP_SUFFIX}`);
    const pCheck = validatePersistedWorldRecord(otherPrimary.ok ? otherPrimary.value : null, {
      expectedSlotId: otherId,
    });
    const otherHint = indexHints.get(otherId);
    if (isRecoverableIntegrity(pCheck.kind) && pCheck.parsed) {
      const hydratedOther = hydrateWorldState(pCheck.parsed);
      otherSummaries.push(
        summarizeWorldForSlot(
          otherId,
          hydratedOther,
          otherHint?.label,
          hydratedOther.saveMeta?.savedAt ?? otherHint?.savedAt ?? new Date(0).toISOString()
        )
      );
      continue;
    }
    const bCheck = validatePersistedWorldRecord(otherBackup.ok ? otherBackup.value : null, {
      expectedSlotId: otherId,
    });
    if (isRecoverableIntegrity(bCheck.kind) && bCheck.parsed) {
      const hydratedOther = hydrateWorldState(bCheck.parsed);
      otherSummaries.push(
        summarizeWorldForSlot(
          otherId,
          hydratedOther,
          otherHint?.label,
          hydratedOther.saveMeta?.savedAt ?? otherHint?.savedAt ?? new Date(0).toISOString(),
          { recoveredFromBackup: true }
        )
      );
    }
  }

  const summary = summarizeWorldForSlot(
    slotId,
    stateToPersist,
    options?.label ?? existingMeta?.label,
    savedAt
  );

  const restoreKey = (key: string, prevRaw: string | null): boolean => {
    try {
      if (store.getItem(key) === prevRaw) {
        return true;
      }
      if (prevRaw !== null) {
        store.setItem(key, prevRaw);
      } else if (store.removeItem) {
        store.removeItem(key);
      } else {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const verifyRestoredKey = (key: string, expectedRaw: string | null): boolean => {
    const read = safeGetItem(store, key);
    return read.ok && read.value === expectedRaw;
  };

  try {
    // CRITICAL (Item 3): NEVER copy a corrupted/incomplete primary record over an intact backup!
    // Only refresh backup when prevSlotRaw itself passes integrity validation.
    if (prevPrimaryIntact && prevSlotRaw !== null) {
      try {
        store.setItem(slotBackupKey, prevSlotRaw);
      } catch {
        // Backup refresh best-effort; if prevBackupIntact was true it stays intact, and prevSlotRaw stays in memory for rollback
      }
    }

    if (prevIndexRaw !== null && parseSlotIndex(prevIndexRaw) !== null) {
      try {
        store.setItem(SAVE_INDEX_BACKUP_KEY, prevIndexRaw);
      } catch {
        // Best-effort index backup
      }
    }

    store.setItem(slotKey, serialized);
    const updatedIndex = sortSlotsNewestFirst([...otherSummaries, summary]);
    const serializedIndex = JSON.stringify(updatedIndex);
    store.setItem(SAVE_SLOTS_INDEX_KEY, serializedIndex);
    // Keep index backup in sync on success (best-effort)
    try {
      store.setItem(SAVE_INDEX_BACKUP_KEY, serializedIndex);
    } catch {
      // Non-fatal
    }

    if (options?.makeActive !== false) {
      store.setItem(ACTIVE_SLOT_KEY, slotId);
      const pointer: ActiveSlotPointer = { __slotPointer: true, slotId, savedAt };
      store.setItem(STORAGE_KEY, JSON.stringify(pointer));
    }

    // Post-write readback verification (detects silent truncation or concurrent clobbering)
    const verifyWriteRead = safeGetItem(store, slotKey);
    const verifyWriteCheck = validatePersistedWorldRecord(
      verifyWriteRead.ok ? verifyWriteRead.value : null,
      { expectedSlotId: slotId, expectedCampaignId: resolvedCampaignId }
    );
    if (!isRecoverableIntegrity(verifyWriteCheck.kind) || verifyWriteCheck.revision !== nextRevision) {
      throw new Error('Post-write verification detected mismatch');
    }

    const sessionBinding: SessionSlotBinding = {
      slotId,
      campaignId: resolvedCampaignId,
      revision: nextRevision,
    };

    if (options?.senderId) {
      notifySlotStorageMutation({
        type: 'saved',
        slotId,
        campaignId: resolvedCampaignId,
        revision: nextRevision,
        senderId: options.senderId,
      });
    }

    return {
      ok: true,
      slotId,
      savedAt,
      summary,
      status: 'saved',
      sessionBinding,
      persistedState: stateToPersist,
      coordinationMode: getStorageCoordinationMode(),
    };
  } catch (err) {
    // Atomic rollback across pointer, active slot, index, and primary slot key (NEVER clobbering intact backup!)
    const rPointer = restoreKey(STORAGE_KEY, prevPointerRaw);
    const rActive = restoreKey(ACTIVE_SLOT_KEY, prevActiveRaw);
    const rIndex = restoreKey(SAVE_SLOTS_INDEX_KEY, prevIndexRaw);
    const rSlot = restoreKey(slotKey, prevSlotRaw);

    const keysRestored =
      rPointer &&
      rActive &&
      rIndex &&
      rSlot &&
      verifyRestoredKey(STORAGE_KEY, prevPointerRaw) &&
      verifyRestoredKey(ACTIVE_SLOT_KEY, prevActiveRaw) &&
      verifyRestoredKey(SAVE_SLOTS_INDEX_KEY, prevIndexRaw) &&
      verifyRestoredKey(slotKey, prevSlotRaw);

    // Item 3: Re-read & validate BOTH primary and backup to confirm a genuinely recoverable campaign remains!
    const postPrimaryRead = safeGetItem(store, slotKey);
    const postBackupRead = safeGetItem(store, slotBackupKey);
    const postPrimaryRecoverable =
      postPrimaryRead.ok &&
      isRecoverableIntegrity(
        validatePersistedWorldRecord(postPrimaryRead.value, { expectedSlotId: slotId }).kind
      );
    const postBackupRecoverable =
      postBackupRead.ok &&
      isRecoverableIntegrity(
        validatePersistedWorldRecord(postBackupRead.value, { expectedSlotId: slotId }).kind
      );
    const hasRecoverableCopyAfter = postPrimaryRecoverable || postBackupRecoverable;
    const wasCleanEmptySlotBefore = prevSlotRaw === null && prevBackupRaw === null;
    const cleanEmptyRestored =
      wasCleanEmptySlotBefore &&
      keysRestored &&
      postPrimaryRead.ok &&
      postPrimaryRead.value === null;

    // CRITICAL (Item 3): NEVER declare recoveryVerified: true if no recoverable campaign copy exists
    // (unless the slot was legitimately empty before and was cleanly restored to empty).
    const recoveryVerified = hadIntactCopyBefore
      ? Boolean(keysRestored && hasRecoverableCopyAfter)
      : cleanEmptyRestored;

    let status: SaveOutcomeStatus;
    let recoveryMsg: string;
    if (recoveryVerified) {
      status = 'failed_preserved';
      recoveryMsg = 'O último salvamento íntegro foi preservado.';
    } else if (hasRecoverableCopyAfter && !keysRestored) {
      status = 'failed_needs_recovery';
      recoveryMsg =
        'Não foi possível confirmar a restauração completa do estado anterior; verifique o caderno antes de continuar.';
    } else if (hasRecoverableCopyAfter) {
      status = 'failed_needs_recovery';
      recoveryMsg =
        'Não foi possível confirmar a gravação íntegra no estado principal; o caderno precisará ser recuperado pela cópia de segurança.';
    } else {
      status = 'failed_unverified';
      recoveryMsg =
        'Não foi possível confirmar a preservação de uma cópia íntegra neste armazenamento.';
    }

    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    return {
      ok: false,
      slotId,
      status,
      code: 'WRITE_FAILED',
      recoveryVerified,
      coordinationMode: getStorageCoordinationMode(),
      error: `Falha ao salvar a partida no armazenamento local${detail}. ${recoveryMsg}`,
    };
  }
}

export async function saveWorldToSlotCoordinated(
  slotId: string,
  state: WorldState,
  options?: Parameters<typeof saveWorldToSlot>[2]
): Promise<SaveOperationResult> {
  const { result, coordinationMode } = await runWithStorageLock(() =>
    saveWorldToSlot(slotId, state, options)
  );
  return { ...result, coordinationMode };
}

export function loadWorldFromSlot(
  slotId: string,
  storage?: StorageLike | null
): LoadSlotResult {
  if (!isValidSaveSlotId(slotId)) {
    return {
      ok: false,
      code: 'INVALID_SLOT',
      error: `Identificador de caderno inválido (“${slotId}”).`,
    };
  }

  const store = resolveStorage(storage);
  if (!store || !isStorageAvailable(store)) {
    return {
      ok: false,
      code: 'STORAGE_UNAVAILABLE',
      error: 'Armazenamento local indisponível para carregar a partida.',
    };
  }

  const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
  const slotBackupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;

  const primaryRead = safeGetItem(store, slotKey);
  const backupRead = safeGetItem(store, slotBackupKey);

  if (!primaryRead.ok && !backupRead.ok) {
    return {
      ok: false,
      code: 'STORAGE_UNAVAILABLE',
      error: 'Não foi possível consultar este caderno no armazenamento local.',
    };
  }

  const primaryRaw = primaryRead.ok ? primaryRead.value : null;
  const backupRaw = backupRead.ok ? backupRead.value : null;
  const hasRawData = Boolean(
    (primaryRaw && primaryRaw.trim().length > 0) ||
      (backupRaw && backupRaw.trim().length > 0)
  );

  let recoveredFromBackup = false;
  let integrity: RecordIntegrityKind = 'empty';
  let hydrated: WorldState | null = null;
  let rawCorruptedPreserved = false;

  const primaryCheck = validatePersistedWorldRecord(primaryRaw, { expectedSlotId: slotId });
  if (isRecoverableIntegrity(primaryCheck.kind) && primaryCheck.parsed) {
    hydrated = hydrateWorldState(primaryCheck.parsed);
    integrity = primaryCheck.kind;
  } else {
    // Primary missing, incomplete, empty object/array, invalid JSON, or mismatched -> consult backup (Items 1 & 2)
    const backupCheck = validatePersistedWorldRecord(backupRaw, { expectedSlotId: slotId });
    if (isRecoverableIntegrity(backupCheck.kind) && backupCheck.parsed) {
      hydrated = hydrateWorldState(backupCheck.parsed);
      integrity = backupCheck.kind;
      recoveredFromBackup = true;
      rawCorruptedPreserved = Boolean(primaryRaw && primaryRaw.trim().length > 0);
      // Restore validated backup copy into primary while leaving backup intact
      const restoredPayload: WorldState = {
        ...hydrated,
        saveMeta: {
          campaignId: hydrated.saveMeta?.campaignId ?? createCampaignId(),
          revision: hydrated.saveMeta?.revision ?? 1,
          slotId,
          savedAt: hydrated.saveMeta?.savedAt ?? new Date().toISOString(),
        },
      };
      hydrated = restoredPayload;
      safeSetItem(store, slotKey, JSON.stringify(restoredPayload));
    }
  }

  if (!hydrated) {
    // Item 2: NEVER auto-start a fresh game or erase raw data when neither primary nor backup is recoverable!
    return {
      ok: false,
      code: hasRawData ? 'CORRUPTED' : 'EMPTY',
      integrity: hasRawData ? 'incomplete_or_corrupted' : 'empty',
      hasRawData,
      rawCorruptedPreserved: hasRawData,
      error: hasRawData
        ? 'Este caderno salvo não pôde ser recuperado porque seus registros estão incompletos ou corrompidos. Os dados brutos foram preservados sem sobrescrita.'
        : 'Este caderno está vazio no armazenamento local.',
    };
  }

  const normalizedMeta: CampaignSaveMetadata = {
    campaignId: hydrated.saveMeta?.campaignId ?? createCampaignId(),
    revision: hydrated.saveMeta?.revision ?? 0,
    slotId,
    savedAt: hydrated.saveMeta?.savedAt,
  };
  const finalState: WorldState = {
    ...hydrated,
    saveMeta: normalizedMeta,
  };

  const indexHints = readIndexMetadataHints(store);
  const existingHint = indexHints.get(slotId);
  const summary = summarizeWorldForSlot(
    slotId,
    finalState,
    existingHint?.label,
    normalizedMeta.savedAt ?? existingHint?.savedAt ?? new Date().toISOString(),
    { recoveredFromBackup }
  );

  // Refresh pointer best-effort (non-fatal)
  safeSetItem(store, ACTIVE_SLOT_KEY, slotId);
  const pointer: ActiveSlotPointer = {
    __slotPointer: true,
    slotId,
    savedAt: summary.savedAt,
  };
  safeSetItem(store, STORAGE_KEY, JSON.stringify(pointer));

  return {
    ok: true,
    state: finalState,
    summary,
    integrity,
    recoveredFromBackup,
    rawCorruptedPreserved,
    sessionBinding: {
      slotId,
      campaignId: normalizedMeta.campaignId,
      revision: normalizedMeta.revision,
    },
  };
}

export function deleteSaveSlot(
  slotId: string,
  storage?: StorageLike | null,
  options?: { senderId?: string }
): DeleteSlotResult {
  if (!isValidSaveSlotId(slotId)) {
    return {
      ok: false,
      outcome: 'failed',
      code: 'INVALID_SLOT',
      remainingSlots: [],
      error: `Identificador de caderno inválido (“${slotId}”).`,
    };
  }

  const store = resolveStorage(storage);
  if (!store || !isStorageAvailable(store)) {
    return {
      ok: false,
      outcome: 'failed',
      code: 'STORAGE_UNAVAILABLE',
      remainingSlots: [],
      error: 'Armazenamento local indisponível.',
    };
  }

  const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
  const slotBackupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;

  let primaryRemoveError: unknown = null;
  let backupRemoveError: unknown = null;
  let indexUpdateError: unknown = null;
  let activeUpdateError: unknown = null;

  try {
    store.removeItem?.(slotKey);
  } catch (err) {
    primaryRemoveError = err;
  }

  try {
    store.removeItem?.(slotBackupKey);
  } catch (err) {
    backupRemoveError = err;
  }

  // Re-inspect actual storage reality for the target slot (Items 8 & 9)
  const postPrimaryRead = safeGetItem(store, slotKey);
  const postBackupRead = safeGetItem(store, slotBackupKey);
  const primaryStillPresent = postPrimaryRead.ok && postPrimaryRead.value !== null;
  const backupStillPresent = postBackupRead.ok && postBackupRead.value !== null;

  const primaryRecoverable =
    primaryStillPresent &&
    isRecoverableIntegrity(
      validatePersistedWorldRecord(postPrimaryRead.value, { expectedSlotId: slotId }).kind
    );
  const backupRecoverable =
    backupStillPresent &&
    isRecoverableIntegrity(
      validatePersistedWorldRecord(postBackupRead.value, { expectedSlotId: slotId }).kind
    );
  const recoverableCopyRemains = primaryRecoverable || backupRecoverable;
  const payloadRemoved = !primaryStillPresent && !backupStillPresent;

  // Rebuild remaining slots strictly from real storage records across all 6 slots
  const inspected = inspectAllSaveSlots(store);
  const remaining = inspected.slots;

  // Coherently update BOTH primary index and backup index so deleted slot NEVER resurrects (Item 8)
  try {
    const serializedRemaining = JSON.stringify(remaining);
    store.setItem(SAVE_SLOTS_INDEX_KEY, serializedRemaining);
    try {
      store.setItem(SAVE_INDEX_BACKUP_KEY, serializedRemaining);
    } catch {
      // Best-effort backup index sync
    }
  } catch (err) {
    indexUpdateError = err;
  }

  // Clean up active pointer if it referenced the deleted slot (ONLY when payload was actually removed)
  if (payloadRemoved) {
    const activeRead = safeGetItem(store, ACTIVE_SLOT_KEY);
    if (activeRead.ok && activeRead.value === slotId) {
      try {
        const nextHint = remaining[0];
        if (nextHint) {
          store.setItem(ACTIVE_SLOT_KEY, nextHint.slotId);
          const pointer: ActiveSlotPointer = {
            __slotPointer: true,
            slotId: nextHint.slotId,
            savedAt: nextHint.savedAt,
          };
          store.setItem(STORAGE_KEY, JSON.stringify(pointer));
        } else {
          store.removeItem?.(ACTIVE_SLOT_KEY);
          store.removeItem?.(STORAGE_KEY);
          store.removeItem?.(LEGACY_STORAGE_KEY_V3);
        }
      } catch (err) {
        activeUpdateError = err;
      }
    }
  }

  if (options?.senderId && payloadRemoved) {
    notifySlotStorageMutation({
      type: 'deleted',
      slotId,
      senderId: options.senderId,
    });
  }

  if (recoverableCopyRemains) {
    const errObj = backupRemoveError ?? primaryRemoveError;
    const detail = errObj instanceof Error && errObj.message ? ` (${errObj.message})` : '';
    return {
      ok: false,
      outcome: 'partial_recoverable_remains',
      code: 'DELETE_FAILED',
      payloadRemoved: false,
      recoverableCopyRemains: true,
      remainingSlots: remaining,
      error: `A exclusão foi interrompida e uma cópia recuperável deste caderno ainda permanece no armazenamento${detail}.`,
    };
  }

  if (payloadRemoved && (indexUpdateError || activeUpdateError)) {
    const errObj = indexUpdateError ?? activeUpdateError;
    const detail = errObj instanceof Error && errObj.message ? ` (${errObj.message})` : '';
    return {
      ok: false,
      outcome: 'deleted_index_stale',
      code: 'DELETE_FAILED',
      payloadRemoved: true,
      recoverableCopyRemains: false,
      remainingSlots: remaining,
      error: `Os dados deste caderno foram removidos, mas o índice local não pôde ser atualizado agora${detail}.`,
    };
  }

  if (!payloadRemoved) {
    const errObj = primaryRemoveError ?? backupRemoveError;
    const detail = errObj instanceof Error && errObj.message ? ` (${errObj.message})` : '';
    return {
      ok: false,
      outcome: 'failed',
      code: 'DELETE_FAILED',
      payloadRemoved: false,
      recoverableCopyRemains: false,
      remainingSlots: remaining,
      error: `Não foi possível remover este caderno salvo${detail}.`,
    };
  }

  return {
    ok: true,
    outcome: 'deleted',
    payloadRemoved: true,
    recoverableCopyRemains: false,
    remainingSlots: remaining,
  };
}

export async function deleteSaveSlotCoordinated(
  slotId: string,
  storage?: StorageLike | null,
  options?: { senderId?: string }
): Promise<DeleteSlotResult> {
  const { result } = await runWithStorageLock(() => deleteSaveSlot(slotId, storage, options));
  return result;
}

/**
 * V44 Part IV (Item 15): Restarts the material experience of the current scene
 * (instrument positions, lighting, framing, scene progression) WITHOUT erasing
 * personal writings, drafts, drawings, letters, seals, intentional deletions,
 * player preferences, saved drinks, or campaign save metadata.
 */
export function restartCurrentScenePreservingPersonalHistory(
  sceneEntrySnapshot: WorldState,
  currentWorld: WorldState
): WorldState {
  const restoredMaterial = cloneWorldState(sceneEntrySnapshot);
  const preservedNotebook = cloneWorldState(currentWorld).personalNotebook;
  const preservedDeletedIds = preservedNotebook.deletedWritingIds ?? [];
  const cup001WasDeleted =
    preservedDeletedIds.includes('ultimo_gole_writing_001') ||
    preservedDeletedIds.includes('escrita_001');

  return {
    ...restoredMaterial,
    // Preserve authoritative personal history & intentional deletions
    personalNotebook: preservedNotebook,
    playerNotes: currentWorld.playerNotes,
    savedDrinks: cloneWorldState(currentWorld).savedDrinks,
    preferences: cloneWorldState(currentWorld).preferences,
    // Preserve active user audio/accessibility settings
    muted: currentWorld.muted,
    ambienceVolume: currentWorld.ambienceVolume,
    musicVolume: currentWorld.musicVolume,
    sfxVolume: currentWorld.sfxVolume,
    voiceVolume: currentWorld.voiceVolume,
    textSfxVolume: currentWorld.textSfxVolume,
    textSfxMuted: currentWorld.textSfxMuted,
    textSpeed: currentWorld.textSpeed,
    textAnimationEnabled: currentWorld.textAnimationEnabled,
    autoAdvanceDialogue: currentWorld.autoAdvanceDialogue,
    largeText: currentWorld.largeText,
    reducedMotion: currentWorld.reducedMotion,
    showCompanionAid: currentWorld.showCompanionAid,
    // Preserve campaign identity & revision metadata
    saveMeta: currentWorld.saveMeta ? { ...currentWorld.saveMeta } : restoredMaterial.saveMeta,
    // Ensure a deleted Cup 001 note never resurrects via the entry snapshot's encounter001 field
    encounter001: cup001WasDeleted
      ? { ...restoredMaterial.encounter001, goleDeSilencioNote: '' }
      : restoredMaterial.encounter001,
    // Clear transient in-flight service states cleanly
    bodeCoffeeService: null,
    kettleService: undefined,
  };
}

export type ContinueLatestDecisionKind =
  | 'loaded_latest'
  | 'recovered_from_backup'
  | 'other_slots_available'
  | 'in_memory_only'
  | 'none_recoverable';

export interface ContinueLatestDecision {
  kind: ContinueLatestDecisionKind;
  slotId?: SaveSlotId;
  state?: WorldState;
  summary?: SaveSlotSummary;
  sessionBinding?: SessionSlotBinding;
  availableSlots: SaveSlotSummary[];
  storageAvailable: boolean;
  notice?: string;
}

/**
 * V44 Part IV (Item 17): Authoritative resolution for "Continuar a última partida".
 * Strictly distinguishes:
 * - loaded_latest: target/latest slot loaded intact
 * - recovered_from_backup: target/latest slot recovered from backup
 * - other_slots_available: target/latest slot failed, but other valid slots exist to pick explicitly
 * - in_memory_only: no stored slot is recoverable, but an explicit unsaved in-memory session exists
 * - none_recoverable: no recoverable stored campaign and no in-memory progress
 */
export function resolveContinueLatestDecision(options?: {
  storage?: StorageLike | null;
  preferredSlotId?: SaveSlotId | null;
  inMemoryWorld?: WorldState | null;
  hasInMemorySession?: boolean;
}): ContinueLatestDecision {
  const inspected = inspectAllSaveSlots(options?.storage);

  if (!inspected.storageAvailable) {
    if (options?.hasInMemorySession && options.inMemoryWorld) {
      return {
        kind: 'in_memory_only',
        state: options.inMemoryWorld,
        availableSlots: [],
        storageAvailable: false,
        notice:
          'O armazenamento local não está disponível. Continuando a sessão mantida apenas em memória (sem salvamento automático).',
      };
    }
    return {
      kind: 'none_recoverable',
      availableSlots: [],
      storageAvailable: false,
      notice: 'O armazenamento local não está disponível para carregar partidas salvas.',
    };
  }

  // Check if preferred/active slot exists or is corrupted
  const store = resolveStorage(options?.storage);
  const rawActive = store ? safeGetItem(store, ACTIVE_SLOT_KEY) : { ok: false, value: null };
  const activeHintSlotId =
    options?.preferredSlotId && isValidSaveSlotId(options.preferredSlotId)
      ? options.preferredSlotId
      : rawActive.ok && isValidSaveSlotId(rawActive.value)
        ? rawActive.value
        : null;

  const targetSlotId: SaveSlotId | null =
    inspected.slots[0]?.slotId ?? activeHintSlotId ?? null;

  // If the active hinted slot is corrupted (has raw data, unrecoverable) while other slots exist,
  // NEVER silently load a different slot pretending it is the requested campaign!
  if (activeHintSlotId) {
    const activeEntry = inspected.entries.find((e) => e.slotId === activeHintSlotId);
    if (activeEntry?.status === 'corrupted') {
      if (inspected.slots.length > 0) {
        return {
          kind: 'other_slots_available',
          availableSlots: inspected.slots,
          storageAvailable: true,
          notice: `O último caderno utilizado (${formatDefaultSlotLabel(activeHintSlotId)}) não pôde ser recuperado. Escolha explicitamente outro caderno disponível.`,
        };
      }
      if (options?.hasInMemorySession && options.inMemoryWorld) {
        return {
          kind: 'in_memory_only',
          state: options.inMemoryWorld,
          availableSlots: [],
          storageAvailable: true,
          notice: `O caderno salvo (${formatDefaultSlotLabel(activeHintSlotId)}) não pôde ser lido. Há apenas uma sessão em memória não vinculada ao armazenamento.`,
        };
      }
      return {
        kind: 'none_recoverable',
        availableSlots: [],
        storageAvailable: true,
        notice: `O caderno salvo (${formatDefaultSlotLabel(activeHintSlotId)}) está corrompido e não possui cópia de segurança recuperável. Os dados brutos foram mantidos.`,
      };
    }
  }

  if (targetSlotId) {
    const loaded = loadWorldFromSlot(targetSlotId, options?.storage);
    if (loaded.ok && loaded.state && loaded.sessionBinding) {
      if (loaded.recoveredFromBackup) {
        return {
          kind: 'recovered_from_backup',
          slotId: targetSlotId,
          state: loaded.state,
          summary: loaded.summary,
          sessionBinding: loaded.sessionBinding,
          availableSlots: inspected.slots,
          storageAvailable: true,
          notice: `A partida em “${loaded.summary?.label ?? formatDefaultSlotLabel(targetSlotId)}” foi recuperada pela cópia de segurança.`,
        };
      }
      return {
        kind: 'loaded_latest',
        slotId: targetSlotId,
        state: loaded.state,
        summary: loaded.summary,
        sessionBinding: loaded.sessionBinding,
        availableSlots: inspected.slots,
        storageAvailable: true,
      };
    }

    const otherRecoverable = inspected.slots.filter((s) => s.slotId !== targetSlotId);
    if (otherRecoverable.length > 0) {
      return {
        kind: 'other_slots_available',
        availableSlots: otherRecoverable,
        storageAvailable: true,
        notice: `Não foi possível carregar o caderno mais recente (${formatDefaultSlotLabel(targetSlotId)}). Escolha outro caderno disponível abaixo.`,
      };
    }
  }

  if (options?.hasInMemorySession && options.inMemoryWorld) {
    return {
      kind: 'in_memory_only',
      state: options.inMemoryWorld,
      availableSlots: [],
      storageAvailable: true,
      notice: 'Nenhuma partida salva foi encontrada. Retomando a sessão mantida apenas em memória.',
    };
  }

  return {
    kind: 'none_recoverable',
    availableSlots: [],
    storageAvailable: true,
    notice: 'Nenhuma partida recuperável foi encontrada no armazenamento local.',
  };
}


