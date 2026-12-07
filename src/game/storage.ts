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
import { computeDetachedLidPosition007 } from './livingWorld';
import { createInitialNarrativeObjects } from './narrativeObjects';
import { createInitialTableObjects, distanceBetween, normalizeAngle } from './simulation';
import { createInitialPersonalNotebookState } from './ultimoGole';
import { SceneRuntimeState, WorldState } from './types';

export const STORAGE_KEY = 'cafe_com_o_bode_nigredo_v4';
export const LEGACY_STORAGE_KEY_V3 = 'cafe_com_o_bode_nigredo_v3';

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
    textSpeed: 'normal',
    textAnimationEnabled: true,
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
    encounter014: createInitialEncounter014State(),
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

  const hydratedTableObjects = {
    vela: { ...base.tableObjects.vela, ...(parsed.tableObjects?.vela ?? {}) },
    xicara: {
      ...base.tableObjects.xicara,
      ...(parsed.tableObjects?.xicara ?? {}),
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
    // Keep legacy cadeiraTurned strictly bound to Ruptura II so it can never conflict with canon
    cadeiraTurned: isRuptura2Enacted,
    prologueSeen:
      parsed.prologueSeen ?? Boolean(mergedRuntime.arrivedFromRain || completedEpisodes.length > 0),
    prologueSkipped: parsed.prologueSkipped ?? false,
    visit: {
      ...base.visit,
      episodeId: activeEpisodeId,
      phase: completedEpisodes.includes(activeEpisodeId) ? 'lingering' : 'active',
      pendingNextEpisodeId: null,
      farewellCompleted: false,
      ...(parsed.visit ?? {}),
    },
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
    dramaturgia: {
      ...base.dramaturgia,
      ...(parsed.dramaturgia ?? {}),
      smallChairOrientation: canonicalSmallChairOrientation,
      cadeiraPequenaSideways: isRuptura2Enacted,
      sceneRuntime: mergedRuntime,
    },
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
    encounter004: {
      ...base.encounter004,
      ...(parsed.encounter004 ?? {}),
    },
    encounter005: {
      ...base.encounter005,
      ...(parsed.encounter005 ?? {}),
    },
    encounter006: {
      ...base.encounter006,
      ...(parsed.encounter006 ?? {}),
    },
    encounter007: (() => {
      const merged007 = {
        ...base.encounter007,
        ...(parsed.encounter007 ?? {}),
      };
      // Legacy migration (§10): if black lid was already lifted in an older save lacking `blackLidPos`,
      // backfill its independent resting coordinate beside the hydrated cup so lid/cup stay decoupled.
      const migratedBlackLidPos =
        !merged007.blackLidOnCup && !merged007.blackLidPos
          ? computeDetachedLidPosition007(hydratedTableObjects.xicara)
          : merged007.blackLidPos ?? null;
      const migratedSpatialStage =
        parsed.encounter007?.spatialStage ??
        (merged007.spatialZone === 'cellar_threshold'
          ? ('cellar_threshold' as const)
          : ('table' as const));
      return {
        ...merged007,
        blackLidPos: migratedBlackLidPos,
        spatialStage: migratedSpatialStage,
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
    encounter014: {
      ...base.encounter014,
      ...(parsed.encounter014 ?? {}),
    },
    personalNotebook: (() => {
      const baseNb = createInitialPersonalNotebookState();
      const rawNb = parsed.personalNotebook;
      const writings = Array.isArray(rawNb?.writings) ? rawNb.writings : baseNb.writings;
      const legacy001Note = parsed.encounter001?.goleDeSilencioNote?.trim() ?? '';
      const has001Page = writings.some((w) => w.episodeId === '001');
      const migratedWritings =
        legacy001Note && !has001Page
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
      };
    })(),
  };
}

export function loadWorldState(): { state: WorldState; hasSavedSession: boolean } {
  if (typeof window === 'undefined') {
    return { state: createInitialWorldState(), hasSavedSession: false };
  }
  try {
    const rawV4 = window.localStorage.getItem(STORAGE_KEY);
    const raw = rawV4 ?? window.localStorage.getItem(LEGACY_STORAGE_KEY_V3);
    if (!raw) {
      return { state: createInitialWorldState(), hasSavedSession: false };
    }
    const parsed = JSON.parse(raw) as Partial<WorldState>;
    const hydrated = hydrateWorldState(parsed);
    if (!rawV4) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated));
    }
    return { state: hydrated, hasSavedSession: true };
  } catch {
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
