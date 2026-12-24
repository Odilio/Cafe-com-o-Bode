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
import { EpisodeId, SceneRuntimeState, VisitPhase, WorldState } from './types';

export const STORAGE_KEY = 'cafe_com_o_bode_nigredo_v4';
export const LEGACY_STORAGE_KEY_V3 = 'cafe_com_o_bode_nigredo_v3';
export const SAVE_SLOTS_INDEX_KEY = 'cafe_com_o_bode_save_slots_v1';
export const SAVE_SLOT_PREFIX = 'cafe_com_o_bode_slot_';
export const ACTIVE_SLOT_KEY = 'cafe_com_o_bode_active_slot_v1';
export const MAX_SAVE_SLOTS = 6;

export interface SaveSlotSummary {
  slotId: string;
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
}

export interface SaveOperationResult {
  ok: boolean;
  slotId?: string;
  savedAt?: string;
  summary?: SaveSlotSummary;
  code?: 'SLOTS_FULL' | 'STORAGE_UNAVAILABLE' | 'WRITE_FAILED';
  /** True ONLY when post-failure rollback re-read confirmed all 4 keys match their pre-save snapshots (§9) */
  recoveryVerified?: boolean;
  error?: string;
}

const SAVE_BACKUP_SUFFIX = '__backup';
const SAVE_INDEX_BACKUP_KEY = `${SAVE_SLOTS_INDEX_KEY}${SAVE_BACKUP_SUFFIX}`;

interface ActiveSlotPointer {
  __slotPointer: true;
  slotId: string;
  savedAt: string;
}

function isActiveSlotPointer(raw: unknown): raw is ActiveSlotPointer {
  return (
    Boolean(raw) &&
    typeof raw === 'object' &&
    (raw as ActiveSlotPointer).__slotPointer === true &&
    typeof (raw as ActiveSlotPointer).slotId === 'string'
  );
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
  };
}

export function cloneWorldState(state: WorldState): WorldState {
  return JSON.parse(JSON.stringify(state)) as WorldState;
}

/** Pure hydration / migration helper (supports v3 -> v4 cleanly in both browser and unit tests) */
export function hydrateWorldState(parsed: Partial<WorldState>): WorldState {
  const base = createInitialWorldState();
  const mergedRuntime = {
    ...base.dramaturgia.sceneRuntime,
    ...(parsed.dramaturgia?.sceneRuntime ?? {}),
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
  };
}

export function loadWorldState(storage?: StorageLike | null): {
  state: WorldState;
  hasSavedSession: boolean;
} {
  const store = resolveStorage(storage);
  if (!store) {
    return { state: createInitialWorldState(), hasSavedSession: false };
  }
  try {
    const rawV4 = store.getItem(STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as unknown;
      if (isActiveSlotPointer(parsed)) {
        const loaded = loadWorldFromSlot(parsed.slotId, store);
        if (loaded.ok && loaded.state) {
          return { state: loaded.state, hasSavedSession: true };
        }
      } else if (parsed && typeof parsed === 'object') {
        const hydrated = hydrateWorldState(parsed as Partial<WorldState>);
        return { state: hydrated, hasSavedSession: true };
      }
    }
    const latest = getLatestSaveSlot(store);
    if (latest) {
      const loaded = loadWorldFromSlot(latest.slotId, store);
      if (loaded.ok && loaded.state) {
        return { state: loaded.state, hasSavedSession: true };
      }
    }
    const rawV3 = store.getItem(LEGACY_STORAGE_KEY_V3);
    if (rawV3) {
      const hydrated = hydrateWorldState(JSON.parse(rawV3) as Partial<WorldState>);
      return { state: hydrated, hasSavedSession: true };
    }
    return { state: createInitialWorldState(), hasSavedSession: false };
  } catch {
    const latest = getLatestSaveSlot(store);
    if (latest) {
      const loaded = loadWorldFromSlot(latest.slotId, store);
      if (loaded.ok && loaded.state) {
        return { state: loaded.state, hasSavedSession: true };
      }
    }
    return { state: createInitialWorldState(), hasSavedSession: false };
  }
}

export function saveWorldState(state: WorldState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors gracefully
  }
}

export function clearWorldState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY_V3);
  } catch {
    // Ignore
  }
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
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
  slotId: string,
  state: WorldState,
  label?: string,
  savedAt = new Date().toISOString()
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
  };
}

function parseSlotIndex(raw: string | null): SaveSlotSummary[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is SaveSlotSummary =>
        Boolean(item) &&
        typeof (item as SaveSlotSummary).slotId === 'string' &&
        typeof (item as SaveSlotSummary).episodeId === 'string'
    );
  } catch {
    return null;
  }
}

function readRawSlotIndex(store: StorageLike): SaveSlotSummary[] {
  const primary = parseSlotIndex(store.getItem(SAVE_SLOTS_INDEX_KEY));
  if (primary !== null) return primary;
  const backup = parseSlotIndex(store.getItem(SAVE_INDEX_BACKUP_KEY));
  if (backup !== null) return backup;
  return [];
}

function sortSlotsNewestFirst(slots: SaveSlotSummary[]): SaveSlotSummary[] {
  return [...slots].sort((a, b) => {
    const ta = Date.parse(a.savedAt) || 0;
    const tb = Date.parse(b.savedAt) || 0;
    return tb - ta;
  });
}

/**
 * Lists all saved sessions (newest first).
 * Transparently migrates a pre-existing single-slot `cafe_com_o_bode_nigredo_v4` save into
 * `slot_1` so no player progress is ever lost or silently overwritten.
 */
export function listSaveSlots(storage?: StorageLike | null): SaveSlotSummary[] {
  const store = resolveStorage(storage);
  if (!store) return [];

  let slots = readRawSlotIndex(store);

  if (slots.length === 0) {
    try {
      const legacyRaw =
        store.getItem(STORAGE_KEY) ?? store.getItem(LEGACY_STORAGE_KEY_V3);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw) as unknown;
        if (!isActiveSlotPointer(parsedLegacy) && parsedLegacy && typeof parsedLegacy === 'object') {
          const hydrated = hydrateWorldState(parsedLegacy as Partial<WorldState>);
          const savedAt = new Date().toISOString();
          const summary = summarizeWorldForSlot('slot_1', hydrated, 'Caderno I', savedAt);
          store.setItem(`${SAVE_SLOT_PREFIX}slot_1`, JSON.stringify(hydrated));
          store.setItem(SAVE_SLOTS_INDEX_KEY, JSON.stringify([summary]));
          store.setItem(ACTIVE_SLOT_KEY, 'slot_1');
          const pointer: ActiveSlotPointer = { __slotPointer: true, slotId: 'slot_1', savedAt };
          store.setItem(STORAGE_KEY, JSON.stringify(pointer));
          slots = [summary];
        }
      }
    } catch {
      // If legacy data is unreadable or storage fails, return empty safely
    }
  }

  return sortSlotsNewestFirst(slots);
}

export function getActiveSlotId(storage?: StorageLike | null): string {
  const store = resolveStorage(storage);
  if (!store) return 'slot_1';
  try {
    const active = store.getItem(ACTIVE_SLOT_KEY);
    if (active && active.trim()) return active;
  } catch {
    // Fallback
  }
  const slots = listSaveSlots(store);
  return slots[0]?.slotId ?? 'slot_1';
}

export function setActiveSlotId(slotId: string, storage?: StorageLike | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(ACTIVE_SLOT_KEY, slotId);
  } catch {
    // Ignore
  }
}

export function getLatestSaveSlot(storage?: StorageLike | null): SaveSlotSummary | null {
  const slots = listSaveSlots(storage);
  return slots[0] ?? null;
}

/**
 * Finds an unoccupied slot ID within `1..MAX_SAVE_SLOTS`.
 * Strictly enforces `MAX_SAVE_SLOTS`: returns `null` when all slots are occupied so the UI
 * MUST ask the player to choose a slot to overwrite or delete rather than creating `slot_7+`
 * or silently overwriting an existing campaign (§2).
 */
export function getNextAvailableSlotId(existingSlots: SaveSlotSummary[]): string | null {
  const used = new Set(existingSlots.map((s) => s.slotId));
  if (used.size >= MAX_SAVE_SLOTS) {
    return null;
  }
  for (let i = 1; i <= MAX_SAVE_SLOTS; i++) {
    const candidate = `slot_${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return null;
}

export function isSaveSlotsFull(existingSlots: SaveSlotSummary[]): boolean {
  return getNextAvailableSlotId(existingSlots) === null;
}

export function saveWorldToSlot(
  slotId: string,
  state: WorldState,
  options?: { label?: string; storage?: StorageLike | null; makeActive?: boolean }
): SaveOperationResult {
  const store = resolveStorage(options?.storage);
  if (!store) {
    return {
      ok: false,
      code: 'STORAGE_UNAVAILABLE',
      error: 'O armazenamento local não está disponível neste ambiente. Não foi possível salvar a partida.',
    };
  }

  const savedAt = new Date().toISOString();
  const existingSlots = readRawSlotIndex(store);
  const existingMeta = existingSlots.find((s) => s.slotId === slotId);

  // Strict domain enforcement of MAX_SAVE_SLOTS (§2): never silently create a 7th slot
  if (!existingMeta && existingSlots.length >= MAX_SAVE_SLOTS) {
    return {
      ok: false,
      slotId,
      code: 'SLOTS_FULL',
      error: `Todos os ${MAX_SAVE_SLOTS} cadernos salvos estão ocupados. Escolha um caderno para sobrescrever ou remova um caderno antes de criar outro.`,
    };
  }

  const summary = summarizeWorldForSlot(
    slotId,
    state,
    options?.label ?? existingMeta?.label,
    savedAt
  );

  const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
  const slotBackupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;
  const prevSlotRaw = store.getItem(slotKey);
  const prevIndexRaw = store.getItem(SAVE_SLOTS_INDEX_KEY);
  const prevActiveRaw = store.getItem(ACTIVE_SLOT_KEY);
  const prevPointerRaw = store.getItem(STORAGE_KEY);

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
    try {
      return store.getItem(key) === expectedRaw;
    } catch {
      return false;
    }
  };

  try {
    const serialized = JSON.stringify(state);
    // Preserve intact prior backup before touching the primary slot key (§2)
    if (prevSlotRaw) {
      try {
        store.setItem(slotBackupKey, prevSlotRaw);
      } catch {
        // Backup best-effort when storage is near quota; primary rollback still uses prevSlotRaw in memory
      }
    }
    if (prevIndexRaw) {
      try {
        store.setItem(SAVE_INDEX_BACKUP_KEY, prevIndexRaw);
      } catch {
        // Best-effort index backup
      }
    }

    store.setItem(slotKey, serialized);
    const updatedIndex = sortSlotsNewestFirst([
      ...existingSlots.filter((s) => s.slotId !== slotId),
      summary,
    ]);
    store.setItem(SAVE_SLOTS_INDEX_KEY, JSON.stringify(updatedIndex));

    if (options?.makeActive !== false) {
      store.setItem(ACTIVE_SLOT_KEY, slotId);
      // Store compact pointer in STORAGE_KEY instead of duplicating the entire WorldState JSON (§2)
      const pointer: ActiveSlotPointer = { __slotPointer: true, slotId, savedAt };
      store.setItem(STORAGE_KEY, JSON.stringify(pointer));
    }

    return {
      ok: true,
      slotId,
      savedAt,
      summary,
    };
  } catch (err) {
    // Complete atomic rollback across slot payload, index, active slot, and root pointer,
    // followed by explicit post-rollback verification across ALL 4 keys (§9).
    const rPointer = restoreKey(STORAGE_KEY, prevPointerRaw);
    const rActive = restoreKey(ACTIVE_SLOT_KEY, prevActiveRaw);
    const rIndex = restoreKey(SAVE_SLOTS_INDEX_KEY, prevIndexRaw);
    const rSlot = restoreKey(slotKey, prevSlotRaw);

    const recoveryVerified =
      rPointer &&
      rActive &&
      rIndex &&
      rSlot &&
      verifyRestoredKey(STORAGE_KEY, prevPointerRaw) &&
      verifyRestoredKey(ACTIVE_SLOT_KEY, prevActiveRaw) &&
      verifyRestoredKey(SAVE_SLOTS_INDEX_KEY, prevIndexRaw) &&
      verifyRestoredKey(slotKey, prevSlotRaw);

    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    const recoveryMsg = recoveryVerified
      ? 'O último salvamento íntegro foi preservado.'
      : 'Não foi possível confirmar totalmente a restauração automática neste armazenamento; as cópias de segurança existentes foram mantidas.';

    return {
      ok: false,
      slotId,
      code: 'WRITE_FAILED',
      recoveryVerified,
      error: `Falha ao salvar a partida no armazenamento local${detail}. ${recoveryMsg}`,
    };
  }
}

export function loadWorldFromSlot(
  slotId: string,
  storage?: StorageLike | null
): { ok: boolean; state?: WorldState; summary?: SaveSlotSummary; recoveredFromBackup?: boolean; error?: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return {
      ok: false,
      error: 'Armazenamento local indisponível para carregar a partida.',
    };
  }

  const slotKey = `${SAVE_SLOT_PREFIX}${slotId}`;
  const slotBackupKey = `${slotKey}${SAVE_BACKUP_SUFFIX}`;

  const tryHydrate = (raw: string | null): WorldState | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || isActiveSlotPointer(parsed)) return null;
      return hydrateWorldState(parsed as Partial<WorldState>);
    } catch {
      return null;
    }
  };

  let recoveredFromBackup = false;
  let hydrated = tryHydrate(store.getItem(slotKey));

  if (!hydrated) {
    const backupHydrated = tryHydrate(store.getItem(slotBackupKey));
    if (backupHydrated) {
      hydrated = backupHydrated;
      recoveredFromBackup = true;
      try {
        store.setItem(slotKey, JSON.stringify(backupHydrated));
      } catch {
        // Non-fatal
      }
    }
  }

  if (!hydrated) {
    return {
      ok: false,
      error: 'Este caderno salvo não pôde ser lido ou está corrompido no armazenamento local.',
    };
  }

  const slots = readRawSlotIndex(store);
  const summary =
    slots.find((s) => s.slotId === slotId) ?? summarizeWorldForSlot(slotId, hydrated);
  try {
    store.setItem(ACTIVE_SLOT_KEY, slotId);
    const pointer: ActiveSlotPointer = {
      __slotPointer: true,
      slotId,
      savedAt: summary.savedAt,
    };
    store.setItem(STORAGE_KEY, JSON.stringify(pointer));
  } catch {
    // Non-fatal pointer refresh
  }
  return { ok: true, state: hydrated, summary, recoveredFromBackup };
}

export function deleteSaveSlot(
  slotId: string,
  storage?: StorageLike | null
): { ok: boolean; remainingSlots: SaveSlotSummary[]; error?: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return {
      ok: false,
      remainingSlots: [],
      error: 'Armazenamento local indisponível.',
    };
  }
  try {
    store.removeItem?.(`${SAVE_SLOT_PREFIX}${slotId}`);
    store.removeItem?.(`${SAVE_SLOT_PREFIX}${slotId}${SAVE_BACKUP_SUFFIX}`);
    const remaining = sortSlotsNewestFirst(
      readRawSlotIndex(store).filter((s) => s.slotId !== slotId)
    );
    store.setItem(SAVE_SLOTS_INDEX_KEY, JSON.stringify(remaining));

    const active = store.getItem(ACTIVE_SLOT_KEY);
    if (active === slotId) {
      const nextActive = remaining[0];
      if (nextActive) {
        store.setItem(ACTIVE_SLOT_KEY, nextActive.slotId);
        const pointer: ActiveSlotPointer = {
          __slotPointer: true,
          slotId: nextActive.slotId,
          savedAt: nextActive.savedAt,
        };
        store.setItem(STORAGE_KEY, JSON.stringify(pointer));
      } else {
        store.removeItem?.(ACTIVE_SLOT_KEY);
        store.removeItem?.(STORAGE_KEY);
        store.removeItem?.(LEGACY_STORAGE_KEY_V3);
      }
    }
    return { ok: true, remainingSlots: remaining };
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    return {
      ok: false,
      remainingSlots: readRawSlotIndex(store),
      error: `Não foi possível remover este caderno salvo${detail}.`,
    };
  }
}

