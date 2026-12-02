import { createInitialNarrativeObjects } from './narrativeObjects';
import { createInitialTableObjects, distanceBetween, normalizeAngle } from './simulation';
import { SceneRuntimeState, WorldState } from './types';

const STORAGE_KEY = 'cafe_com_o_bode_nigredo_v3';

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
    largeText: false,
    showCompanionAid: false,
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
      cadeiraPequenaSideways: false,
      spoonPreTouchHeard: false,
      thermometerReadings: 0,
      drankBeforeMeasuring: false,
      sceneRuntime: createInitialSceneRuntime(),
    },
  };
}

export function cloneWorldState(state: WorldState): WorldState {
  return JSON.parse(JSON.stringify(state)) as WorldState;
}

export function loadWorldState(): { state: WorldState; hasSavedSession: boolean } {
  if (typeof window === 'undefined') {
    return { state: createInitialWorldState(), hasSavedSession: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createInitialWorldState(), hasSavedSession: false };
    }
    const parsed = JSON.parse(raw) as Partial<WorldState>;
    const base = createInitialWorldState();
    const merged: WorldState = {
      ...base,
      ...parsed,
      tableObjects: {
        ...base.tableObjects,
        ...(parsed.tableObjects ?? {}),
      },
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
        sceneRuntime: {
          ...base.dramaturgia.sceneRuntime,
          ...(parsed.dramaturgia?.sceneRuntime ?? {}),
        },
      },
    };
    return { state: merged, hasSavedSession: true };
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
  } catch {
    // Ignore
  }
}
