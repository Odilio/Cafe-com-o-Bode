/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { ArrivalView } from './components/ArrivalView';
import { Encounter001View } from './components/Encounter001View';
import type { SharedMorningEpisodeId } from './components/encounter/MorningEncounterView';
import { TitleScreen } from './components/TitleScreen';
import { TopNavigation } from './components/TopNavigation';
import { lazyWithRetry } from './utils/lazyWithRetry';
import {
  ASSETS,
  preloadSceneAssets,
  resolveNextOpportunisticPreloadContexts,
} from './game/assets';
import { cafeAudio } from './game/audio';
import {
  applyEpisodeAction,
  concludeEpisode,
  getEpisode,
  isEpisodeSatisfiedByWorld,
  recordReferenceReading,
} from './game/dramaturgia';
import {
  advanceEncounter001,
  applyBodeIdleCycle,
  askEverydayTopicInEncounter001,
  completeSteamStaircaseFormationInEncounter001,
  EncounterAudioCue,
  enterCafeIntoEncounter001,
  enterDwellingSilence,
  exitDwellingSilence,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
  moveCupInEncounter001,
  refillCupInEncounter001,
  setEncounter001Framing,
  setGoleDeSilencioNote,
  sipCupInEncounter001,
  touchCupInEncounter001,
} from './game/encounter001';
import { stepEncounterWorldTime } from './game/encounterEngine';
import {
  advanceChalkboardEraseIn003,
  advanceEncounter002,
  advanceEncounter003,
  advanceEncounter014,
  askEverydayTopicIn002,
  askEverydayTopicIn003,
  askEverydayTopicIn014,
  confirmOpticalDiscoveryIn002,
  demonstrateLightRelationIn002,
  getEncounter002Step,
  getEncounter003Step,
  getEncounter014Step,
  moveSpoonIn002,
  observeElementIn003,
  openJarIn003,
  pullCorkIn003,
  refillCoffeeInActiveMorning,
  rotateCupIn014,
  rotateJarIn003,
  rotateSpoonIn002,
  setActiveMorningFraming,
  setClothCoverageIn002,
  sipCoffeeInActiveMorning,
  toggleClothFilterIn002,
  touchCrackIn003,
} from './game/mornings';
import {
  adjustMirrorAxesIn006,
  advanceCatTrajectory004,
  advancePortal1Morning,
  advanceSpatialWalkIn007,
  askEverydayTopicPortal1Morning,
  confirmCup004ComparisonWhenStill,
  ContainmentLock007Action,
  eraseChalkLineIn005,
  getPortal1MorningStep,
  holdWarmCupIn006,
  inspectSecondCupIn004,
  isPortal1MorningId,
  listenChairCreakIn009,
  moveBlackLidIn007,
  moveContrastCupIn006,
  moveSecondCupIn004,
  noticeSmallNapkinIn005,
  observeCellarDoorFromTableIn007,
  orientMirrorIn006,
  refillCoffeeInPortal1Morning,
  rotateContrastCupIn006,
  scoopSugarIntoCupIn008,
  setPortal1MorningFraming,
  sipCoffeeInPortal1Morning,
  stepSpatialStageIn007,
  stirCoffeeIn008,
  toggleBlackLidIn007,
  toggleDoorBehindChairFocusIn010,
  toggleSpatialZoneIn007,
  touchRustyKeyIn007,
  triggerAutonomousSilentPourIn009,
  updateContainmentLockIn007,
  useKeyOnCellarDoorIn007,
  wipeChalkRegionIn005,
  wipeStickySugarIn005,
} from './game/morningsPortal1';
import {
  canLegitimatelySipInActiveScene,
  CUP002_LEGIBLE_HOLD_MS,
  loadSugarOntoSpoon,
  moveHeldKettle,
  moveTabletopCupFreely,
  nudgeCupOnOakTable,
  pickUpKettle,
  planOpticalAssist002,
  planSpoonDeflectAngle002,
  setDownKettle,
  settleTabletopCup,
  stirFreeCoffeeOnTable,
  sweetenFreeCoffeeOnTable,
  useSpoonOnCup,
} from './game/livingWorld';
import {
  executeKettlePourStepCommand,
  executeKettleTiltCommand,
  KettlePourMaterialContext,
} from './game/kettlePourCommand';
import {
  BodeCoffeeServiceCoordinator,
  createBodeCoffeeServiceCoordinator,
} from './game/bodeServiceCoordinator';
import { updateNarrativeObject } from './game/narrativeObjects';
import {
  advanceCampaignToNextEpisode,
  advanceContemplativeScene,
  beginContemplativeScene,
  canAccessLimiarPerspective,
  canEnterRuptura1Chamber,
  cancelContemplativeScene,
  executeSceneAction,
  getContemplativeBeats,
  isUnifiedContemplativeEpisode,
  navigateToPerspective,
  syncScene002FromTable,
  syncScene014FromTable,
} from './game/scenes';
import {
  MIRROR006_TARGET_PITCH_DEG,
  MIRROR006_TARGET_YAW_DEG,
  PerspectiveTransitionSpec,
  resolvePerspectiveTransition,
} from './game/progressiveHintsHelpers';

const MorningEncounterView = lazyWithRetry(() =>
  import('./components/encounter/MorningEncounterView').then((m) => ({
    default: m.MorningEncounterView,
  }))
);
const PrologueView = lazyWithRetry(() =>
  import('./components/PrologueView').then((m) => ({ default: m.PrologueView }))
);
const VisitIntervalView = lazyWithRetry(() =>
  import('./components/VisitIntervalView').then((m) => ({ default: m.VisitIntervalView }))
);
const AnatomiaInvisivelReader = lazyWithRetry(() =>
  import('./components/AnatomiaInvisivelReader').then((m) => ({
    default: m.AnatomiaInvisivelReader,
  }))
);
const BancadaView = lazyWithRetry(() =>
  import('./components/BancadaView').then((m) => ({ default: m.BancadaView }))
);
const CadernoModal = lazyWithRetry(() =>
  import('./components/CadernoModal').then((m) => ({ default: m.CadernoModal }))
);
const CreditsModal = lazyWithRetry(() =>
  import('./components/CreditsModal').then((m) => ({ default: m.CreditsModal }))
);
const LimiarView = lazyWithRetry(() =>
  import('./components/LimiarView').then((m) => ({ default: m.LimiarView }))
);
const MesaVivaView = lazyWithRetry(() =>
  import('./components/MesaVivaView').then((m) => ({ default: m.MesaVivaView }))
);
const OptionsModal = lazyWithRetry(() =>
  import('./components/OptionsModal').then((m) => ({ default: m.OptionsModal }))
);
const PauseModal = lazyWithRetry(() =>
  import('./components/PauseModal').then((m) => ({ default: m.PauseModal }))
);
const PersonalStorageModal = lazyWithRetry(() =>
  import('./components/PersonalStorageModal').then((m) => ({
    default: m.PersonalStorageModal,
  }))
);
const PortalCupCompanion = lazyWithRetry(() =>
  import('./components/PortalCupCompanion').then((m) => ({ default: m.PortalCupCompanion }))
);
const PortalMapModal = lazyWithRetry(() =>
  import('./components/PortalMapModal').then((m) => ({ default: m.PortalMapModal }))
);
const SalaView = lazyWithRetry(() =>
  import('./components/SalaView').then((m) => ({ default: m.SalaView }))
);
const SaveLoadModal = lazyWithRetry(() =>
  import('./components/SaveLoadModal').then((m) => ({ default: m.SaveLoadModal }))
);
const UltimoGoleModal = lazyWithRetry(() =>
  import('./components/ultimoGole/UltimoGoleModal').then((m) => ({
    default: m.UltimoGoleModal,
  }))
);
import {
  advanceAnimalDrinkingIn011,
  advanceBoundaryCausalityStageIn012,
  advancePortal1LateMorning,
  approachAnimalAbruptlyIn011,
  askEverydayTopicInPortal1LateMorning,
  chooseSugarAfterNoIn013,
  clearTemporaryAssistedStates,
  computeCordGeometry015,
  cutCordWithCleanKnifeIn015,
  cycleBodeIdleInPortal1LateMorning,
  enterSilenceInPortal1LateMorning,
  exitSilenceInPortal1LateMorning,
  finishBodeKnifeCleanupIn015,
  getKnifeCenterForBladePoint015,
  getPortal1LateMorningStep,
  getStepTargetForView016,
  inspectCellarShelfItemIn016,
  inspectSmallChairIn017,
  isPortal1LateMorningId,
  KNIFE_SPRITE_GEOMETRY_015,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  moveTableObjectIn017,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  refillCoffeeInPortal1LateMorning,
  ringBrassBellIn013,
  rotateMarkedCupIn017,
  SALT_BOUNDARY_X_012,
  setCellarDescentViewIn016,
  setPortal1LateMorningFraming,
  solveLanternPositionForFlameTarget016,
  SHELF_ITEM_POSITIONS_016,
  sipCoffeeInPortal1LateMorning,
  startSugarActionIn013,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
  toggleDoorPerspectiveIn011,
  traceSaltSegmentIn012,
} from './game/morningsPortal1Late';
import type { ProgressiveAssistedActionId } from './game/progressiveHints';
import {
  AssistedSequenceOrigin,
  CUP004_MIN_SEPARATION_DIST,
  planCup006PorcelainAssist,
  shouldApplyAssistedStep,
} from './game/progressiveHintsHelpers';
import type { UltimoGoleDraftMap } from './components/ultimoGole/UltimoGoleModal';
import { Ruptura1TraversalOverlay } from './components/encounter/Ruptura1TraversalOverlay';
import {
  getAnatomiaUnveiling,
  markAnatomiaUnveilingRead,
  resolveAnatomiaReadingAnchor,
  saveAnatomiaReadingAnchor,
  saveAnatomiaReadingProgress,
  updateAnatomiaReaderPrefs,
} from './game/anatomiaInvisivel';
import {
  addSugarOnWorkshopTable,
  BodeCupOfferingResult,
  clearGroundCoffeeBatchOnTable,
  CoffeeVesselChoice,
  ConserveCoffeeRecipeResult,
  conserveTabletopCoffeeRecipe,
  crankGrinderOnTable,
  getCoffeeWorkshopAvailability,
  getTabletopWorkshopState,
  pourKettleIntoWorkshopCup,
  selectSavedCoffeeRecipeForWorkshop,
  selectWorkshopGrainOnTable,
  selectWorkshopVesselOnTable,
  setWorkshopAromaOnTable,
  stirCupOnWorkshopTable,
} from './game/coffeeWorkshop';
import {
  breakSealOnCorrespondence,
  clearCorrespondenceDraft,
  createPersonalCorrespondence,
  saveCorrespondenceDraft,
  updateCorrespondencePaperState,
} from './game/correspondence';
import { experienceClock } from './game/experienceClock';
import { relocatePersistentObject } from './game/materialObjects';
import { applyOpticalLabToTable, OpticalLabState } from './game/opticalLab';
import {
  applySettingsToWorld,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_PRESENTATION_SETTINGS,
  GlobalUserSettings,
  loadGlobalSettings,
  requestApplicationExit,
  resolveEscapeAction,
  saveGlobalSettings,
} from './game/settings';
import {
  evaluateTableSimulation,
  MANIFESTATION_CATALOG,
  moveTableObject,
  normalizeAngle,
  pourFromBule,
  refillBule,
  stepTableSimulation,
} from './game/simulation';
import {
  cloneWorldState,
  createCampaignId,
  createInitialWorldState,
  CROSS_TAB_CONFLICT_MESSAGE,
  deleteSaveSlot,
  formatDefaultSlotLabel,
  getActiveSlotId,
  getNextAvailableSlotId,
  inspectAllSaveSlots,
  InspectedSlotEntry,
  isValidSaveSlotId,
  loadWorldFromSlot,
  resolveContinueLatestDecision,
  restartCurrentScenePreservingPersonalHistory,
  SaveSlotId,
  SaveSlotSummary,
  saveWorldToSlot,
  SessionSlotBinding,
  setActiveSlotId,
  subscribeToExternalSlotMutations,
} from './game/storage';
import {
  beginNextVisitFromInterval,
  beginRuptura1TraversalFrom017,
  briefPassageToNextMorning,
  canDepartCurrentVisit,
  completeFarewellToInterval,
  createIsolatedRevisitSession,
  departCurrentVisit,
  enterHomeReflection,
  exitIsolatedRevisitSession,
  getHomeNextMorningAvailability,
  lingerInHomeReflection,
  requiresVisitDepartureCycle,
  resolveVisitIntervalStage,
  returnToSameVisitFromFarewell,
  routeCompanionAdvance,
} from './game/visitLifecycle';
import {
  clearUltimoGoleDraft,
  createFreeWritingPage,
  deletePersonalVestige,
  deletePersonalWritingPage,
  discardUltimoGoleDraft,
  finalizeTextualDraftToWritingPage,
  finalizeUltimoGoleWritingPage,
  getDraftMapFromWorld,
  getUnsavedDraftEpisodes,
  relocatePersonalVestige,
  reorderPersonalWritingPage,
  reopenSealedLetter007AtLimiar,
  resolveAutomaticUltimoGoleOnCupClose,
  saveChairPlacement009,
  saveDoorPaper010,
  savePersonalJar003,
  savePersonalVestige,
  saveSealedLetter007,
  setUltimoGoleDraft,
  toggleSavedSilenceCard,
  upsertPersonalWritingPage,
} from './game/ultimoGole';
import {
  CameraFraming,
  CellarShelfItemId016,
  ChairPlacement009,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  CorrespondenceDraftState,
  CreativeMicroPiece,
  DialogueChoice,
  EpisodeId,
  GameScreenState,
  InkStroke,
  JarId,
  ManifestationId,
  PaperSheetState,
  PersonalVestigeArtifact,
  PerspectiveId,
  Portal1ObjectId017,
  StorageLocationId,
  TableObjectId,
  UltimoGoleEpisodeId,
  WaxSealColor,
  WorldState,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function playEncounterAudioCue(
  cue: EncounterAudioCue,
  options?: { proximity010?: 'table' | 'behind_chair_door' }
): void {
  switch (cue) {
    case 'threshold':
      cafeAudio.playThresholdEntry();
      return;
    case 'pour':
      cafeAudio.playPour();
      return;
    case 'kettle_brew':
      cafeAudio.playKettleBrew();
      return;
    case 'cup_slide':
      cafeAudio.playCupSlide();
      return;
    case 'sip':
      cafeAudio.playSip();
      return;
    case 'ceramic':
      cafeAudio.playMaterialTouch('ceramic');
      return;
    case 'silver':
      cafeAudio.playMaterialTouch('silver');
      return;
    case 'cloth':
      cafeAudio.playMaterialTouch('cloth');
      return;
    case 'chalk':
      cafeAudio.playChalkSwipe();
      return;
    case 'cork':
      cafeAudio.playCorkPop();
      return;
    case 'glass':
      cafeAudio.playMaterialTouch('brass_glass');
      return;
    case 'lamp_flicker':
      cafeAudio.playLampFlicker();
      return;
    case 'crack':
      cafeAudio.playPorcelainCrack();
      return;
    case 'steam_presence':
      cafeAudio.playSteamPresence();
      return;
    case 'wood_creak':
      cafeAudio.playWoodCreak();
      return;
    case 'knife_sharpen':
      cafeAudio.playKnifeSharpen();
      return;
    case 'vinyl':
      cafeAudio.playSceneCue('vinyl');
      return;
    case 'door_latch':
      cafeAudio.playDoorLatch();
      return;
    case 'door_scratch':
      cafeAudio.playDoorScratch({ proximity: options?.proximity010 });
      return;
    case 'weary_voice':
      cafeAudio.playWearyVoiceMurmur();
      return;
    case 'voice_nao':
      cafeAudio.playDoorVoice010('nao', { proximity: options?.proximity010 });
      return;
    case 'voice_chega':
      cafeAudio.playDoorVoice010('chega', { proximity: options?.proximity010 });
      return;
    case 'voice_eu_avisei':
      cafeAudio.playDoorVoice010('eu_avisei', { proximity: options?.proximity010 });
      return;
    case 'lock_key_engage':
      cafeAudio.playLock007Cue('key_engage');
      return;
    case 'lock_key_friction':
      cafeAudio.playLock007Cue('key_friction');
      return;
    case 'lock_cover_play':
      cafeAudio.playLock007Cue('cover_play');
      return;
    case 'lock_interference_hit':
      cafeAudio.playLock007Cue('interference_hit');
      return;
    case 'lock_cover_slide':
      cafeAudio.playLock007Cue('cover_slide');
      return;
    case 'lock_linkage_move':
      cafeAudio.playLock007Cue('linkage_move');
      return;
    case 'lock_batente_stop':
      cafeAudio.playLock007Cue('batente_stop');
      return;
    case 'lock_key_withdraw':
      cafeAudio.playLock007Cue('key_withdraw');
      return;
    case 'door_knock':
      cafeAudio.playDoorKnock({ proximity: options?.proximity010 });
      return;
    case 'animal_drink':
      cafeAudio.playAnimalDrink();
      return;
    case 'none':
    default:
      return;
  }
}

export default function App() {
  const bootstrap = useMemo(() => {
    const inspected = inspectAllSaveSlots();
    const slots = inspected.slots;
    const latest = slots[0] ?? null;
    const savedActiveId = getActiveSlotId();
    const chosenSlotId: SaveSlotId =
      slots.some((s) => s.slotId === savedActiveId)
        ? savedActiveId
        : latest?.slotId ?? savedActiveId;
    const slotLoaded = latest ? loadWorldFromSlot(chosenSlotId) : null;
    const rawState =
      slotLoaded?.ok && slotLoaded.state ? slotLoaded.state : createInitialWorldState();
    const initialBinding: SessionSlotBinding | null =
      slotLoaded?.ok && slotLoaded.sessionBinding ? slotLoaded.sessionBinding : null;
    const hasSaved = slots.length > 0;
    const loadedSettings = loadGlobalSettings(undefined, rawState);
    const worldWithSettings = applySettingsToWorld(rawState, loadedSettings);

    let initialNotice: string | null = null;
    if (!inspected.storageAvailable) {
      initialNotice =
        'O armazenamento local não está disponível nesta sessão. Você pode jogar normalmente, mas o progresso ficará apenas em memória.';
    } else if (slotLoaded?.ok && slotLoaded.recoveredFromBackup) {
      initialNotice =
        'O último caderno utilizado foi recuperado pela cópia de segurança sem perda dos registros preservados.';
    } else if (slots.length === 0 && inspected.entries.some((e) => e.status === 'corrupted')) {
      initialNotice =
        'Há registros locais que não puderam ser validados em Carregar partida. Os dados brutos foram preservados sem substituição.';
    }

    return {
      slots,
      entries: inspected.entries,
      storageAvailable: inspected.storageAvailable,
      activeSlotId: chosenSlotId,
      boundSession: initialBinding,
      hasSavedSession: hasSaved,
      settings: loadedSettings,
      world: worldWithSettings,
      initialNotice,
    };
  }, []);

  const tabSessionIdRef = useRef<string>(createCampaignId());
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(bootstrap.slots);
  const [slotEntries, setSlotEntries] = useState<InspectedSlotEntry[]>(bootstrap.entries);
  const [storageAvailable, setStorageAvailable] = useState<boolean>(bootstrap.storageAvailable);
  const [activeSlotId, setActiveSlotIdState] = useState<SaveSlotId>(bootstrap.activeSlotId);
  const [boundSession, setBoundSession] = useState<SessionSlotBinding | null>(
    bootstrap.boundSession
  );
  const boundSessionRef = useRef<SessionSlotBinding | null>(bootstrap.boundSession);
  boundSessionRef.current = boundSession;
  const [slotConflict, setSlotConflict] = useState<{
    slotId: SaveSlotId;
    reason: 'modified' | 'deleted_or_replaced';
  } | null>(null);
  const slotConflictRef = useRef<{
    slotId: SaveSlotId;
    reason: 'modified' | 'deleted_or_replaced';
  } | null>(null);
  slotConflictRef.current = slotConflict;
  const [titleStorageNotice, setTitleStorageNotice] = useState<string | null>(
    bootstrap.initialNotice
  );
  const [hasSavedSession, setHasSavedSession] = useState<boolean>(bootstrap.hasSavedSession);
  const [settings, setSettings] = useState<GlobalUserSettings>(bootstrap.settings);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [world, setWorld] = useState<WorldState>(() => bootstrap.world);
  const worldRef = useRef<WorldState>(world);
  worldRef.current = world;
  const [screen, setScreen] = useState<Exclude<GameScreenState, 'paused'>>(() => {
    if (!shouldAutostart()) return 'title';
    if (bootstrap.hasSavedSession && bootstrap.world.visit.phase === 'departed') {
      return 'interval';
    }
    if (
      bootstrap.hasSavedSession &&
      bootstrap.world.dramaturgia.sceneRuntime.arrivedFromRain
    ) {
      return 'playing';
    }
    return 'arrival';
  });
  const screenRef = useRef<Exclude<GameScreenState, 'paused'>>(screen);
  screenRef.current = screen;

  // Global Pause & Desktop Modals (kept as overlays so pausing NEVER unmounts or resets the active scene!)
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;
  const [pauseLeaveTarget, setPauseLeaveTarget] = useState<'main_menu' | 'exit_game' | null>(null);
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [saveLoadMode, setSaveLoadMode] = useState<'load' | 'save' | null>(null);
  const [fullSlotsForNewGame, setFullSlotsForNewGame] = useState<boolean>(false);
  const [creditsOpen, setCreditsOpen] = useState<boolean>(false);
  const [newGameConfirmOpen, setNewGameConfirmOpen] = useState<boolean>(false);
  const [exitFarewellOpen, setExitFarewellOpen] = useState<boolean>(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [hasUnsavedWorldChanges, setHasUnsavedWorldChanges] = useState<boolean>(false);
  const autosaveTimerRef = useRef<number | null>(null);

  // Per-slot persisted personal drafts for O Último Gole (survives Esc, Pause, Save, Reload & isolated from sandbox §2)
  const ultimoGoleDrafts = useMemo(
    () => getDraftMapFromWorld(world) as UltimoGoleDraftMap,
    [world]
  );
  const dirtyDraftEpisodes = useMemo(() => getUnsavedDraftEpisodes(world), [world]);

  // Tracks where a manual "Rever o Prólogo" replay should return without disturbing saved state
  const [prologueReturnScreen, setPrologueReturnScreen] = useState<
    Exclude<GameScreenState, 'paused'> | null
  >(null);
  const [journalOpen, setJournalOpen] = useState<boolean>(false);
  const [personalStorageOpen, setPersonalStorageOpen] = useState<boolean>(false);
  const [personalStorageView, setPersonalStorageView] = useState<
    'gaveta' | 'prateleira' | 'correspondencia'
  >('gaveta');
  const [activeAnatomiaId, setActiveAnatomiaId] = useState<string | null>(null);
  const [portalMapOpen, setPortalMapOpen] = useState<boolean>(false);
  const [ultimoGoleEpisode, setUltimoGoleEpisode] = useState<UltimoGoleEpisodeId | null>(null);
  const [freeCafeExplore, setFreeCafeExplore] = useState<boolean>(false);
  const [contemplationHudHidden, setContemplationHudHidden] = useState<boolean>(false);
  const [workshopRequestNonce, setWorkshopRequestNonce] = useState<number>(0);
  const bodeCoordinatorRef = useRef<BodeCoffeeServiceCoordinator | null>(null);
  const getBodeCoordinator = useCallback((): BodeCoffeeServiceCoordinator => {
    if (!bodeCoordinatorRef.current) {
      bodeCoordinatorRef.current = createBodeCoffeeServiceCoordinator(experienceClock, {
        getWorld: () => worldRef.current,
        setWorld,
        onStartAudio: (w) => {
          if (!w.muted) cafeAudio.playCupSlide();
        },
        onSipAudio: (w) => {
          if (!w.muted) cafeAudio.playSip();
        },
        onReturnAudio: (w) => {
          if (!w.muted) cafeAudio.playMaterialTouch('ceramic');
        },
      });
    }
    return bodeCoordinatorRef.current;
  }, []);

  const cancelActiveBodeCoffeeService = useCallback(
    (bumpSession = true) => {
      getBodeCoordinator().cancelActiveAndNormalizeLive(bumpSession);
    },
    [getBodeCoordinator]
  );

  useEffect(() => {
    return () => {
      bodeCoordinatorRef.current?.dispose();
    };
  }, []);

  // Sandbox isolation: jumping via PortalMapModal snapshots the saved campaign and never overwrites localStorage
  const [sandboxCampaignBackup, setSandboxCampaignBackup] = useState<WorldState | null>(null);
  const isSandbox = sandboxCampaignBackup !== null;
  const isSandboxRef = useRef<boolean>(isSandbox);
  isSandboxRef.current = isSandbox;

  // Scene entry snapshot: allows "Reiniciar Cena Atual" without touching prior completed episodes or saved campaign
  const sceneEntrySnapshotRef = useRef<WorldState>(cloneWorldState(world));
  const lastTrackedEpisodeRef = useRef<EpisodeId>(world.dramaturgia.activeEpisodeId);
  const lastSavedWorldRef = useRef<WorldState>(world);

  useEffect(() => {
    const activeId = world.dramaturgia.activeEpisodeId;
    if (activeId !== lastTrackedEpisodeRef.current) {
      lastTrackedEpisodeRef.current = activeId;
      sceneEntrySnapshotRef.current = cloneWorldState(world);
    }
  }, [world]);

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = isPaused ? 'paused' : screen;
  }, [screen, isPaused]);

  const cancelPendingAutosave = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const refreshSlotInventory = useCallback(() => {
    const inspected = inspectAllSaveSlots();
    setStorageAvailable(inspected.storageAvailable);
    setSlotEntries(inspected.entries);
    setSaveSlots(inspected.slots);
    setHasSavedSession(inspected.slots.length > 0);
    return inspected;
  }, []);

  // Listen for cross-tab slot saves/deletes (Items 11, 13, 14)
  useEffect(() => {
    return subscribeToExternalSlotMutations(tabSessionIdRef.current, (evt) => {
      refreshSlotInventory();
      const activeBinding = boundSessionRef.current;
      if (!activeBinding || evt.slotId !== activeBinding.slotId) {
        return;
      }
      if (evt.type === 'deleted') {
        cancelPendingAutosave();
        const nextConflict = {
          slotId: activeBinding.slotId,
          reason: 'deleted_or_replaced' as const,
        };
        slotConflictRef.current = nextConflict;
        setSlotConflict(nextConflict);
        setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
        return;
      }
      if (evt.type === 'saved') {
        const differentCampaign =
          Boolean(evt.campaignId) && evt.campaignId !== activeBinding.campaignId;
        const newerRevision =
          typeof evt.revision === 'number' && evt.revision > activeBinding.revision;
        if (differentCampaign || newerRevision) {
          cancelPendingAutosave();
          const nextConflict = {
            slotId: activeBinding.slotId,
            reason: differentCampaign ? ('deleted_or_replaced' as const) : ('modified' as const),
          };
          slotConflictRef.current = nextConflict;
          setSlotConflict(nextConflict);
          setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
        }
      }
    });
  }, [cancelPendingAutosave, refreshSlotInventory]);

  // Helper to persist world state into a validated slot with explicit conflict & error protection (Items 3, 4, 10, 11, 13, 14, 18)
  const persistWorldToSlot = useCallback(
    (
      targetWorld: WorldState,
      slotId: string | null | undefined,
      options?: {
        customLabel?: string;
        allowOverwriteDifferentCampaign?: boolean;
      }
    ): boolean => {
      if (!slotId || !isValidSaveSlotId(slotId)) {
        setSaveErrorMessage('O identificador do caderno selecionado não é válido.');
        return false;
      }

      if (
        slotConflictRef.current &&
        slotConflictRef.current.slotId === slotId &&
        !options?.allowOverwriteDifferentCampaign
      ) {
        setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
        return false;
      }

      const activeBinding = boundSessionRef.current;
      const bindingToEnforce: SessionSlotBinding | null = options?.allowOverwriteDifferentCampaign
        ? null
        : activeBinding && activeBinding.slotId === slotId
          ? activeBinding
          : targetWorld.saveMeta
            ? {
                slotId,
                campaignId: targetWorld.saveMeta.campaignId,
                revision: targetWorld.saveMeta.revision,
              }
            : null;

      const res = saveWorldToSlot(slotId, targetWorld, {
        label: options?.customLabel,
        sessionBinding: bindingToEnforce,
        allowOverwriteDifferentCampaign: options?.allowOverwriteDifferentCampaign,
        senderId: tabSessionIdRef.current,
      });

      if (!res.ok) {
        if (res.status === 'storage_unavailable') {
          setStorageAvailable(false);
        }
        if (res.conflict) {
          cancelPendingAutosave();
          const nextConflict = {
            slotId,
            reason:
              res.code === 'CONFLICT_DELETED_OR_REPLACED'
                ? ('deleted_or_replaced' as const)
                : ('modified' as const),
          };
          slotConflictRef.current = nextConflict;
          setSlotConflict(nextConflict);
          setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
          refreshSlotInventory();
          return false;
        }
        setSaveErrorMessage(
          res.error ??
            'Não foi possível gravar sua partida no armazenamento local. Libere espaço ou tente outro caderno.'
        );
        return false;
      }

      const nextBinding = res.sessionBinding ?? null;
      boundSessionRef.current = nextBinding;
      setBoundSession(nextBinding);
      setActiveSlotIdState(slotId);
      slotConflictRef.current = null;
      setSlotConflict(null);
      refreshSlotInventory();
      setSaveErrorMessage(null);
      setTitleStorageNotice(null);
      setHasUnsavedWorldChanges(false);
      lastSavedWorldRef.current = targetWorld;
      return true;
    },
    [cancelPendingAutosave, refreshSlotInventory]
  );

  // Persists to the currently bound campaign slot ONLY (never silently creates or hijacks another slot!)
  const persistActiveBoundWorld = useCallback(
    (targetWorld: WorldState): boolean => {
      if (isSandboxRef.current) return false;
      if (slotConflictRef.current) return false;
      const binding = boundSessionRef.current;
      if (!binding) return false;
      return persistWorldToSlot(targetWorld, binding.slotId);
    },
    [persistWorldToSlot]
  );

  // Track unsaved changes whenever world updates during an active campaign visit
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'interval') return;
    if (isSandbox) return;
    if (world !== lastSavedWorldRef.current) {
      setHasUnsavedWorldChanges(true);
    }
  }, [world, screen, isSandbox]);

  // Persist world state automatically (debounced 320ms) — includes 'interval' so departed state survives reload;
  // NEVER overwrites saved campaign during Revisit Sandbox, Title, Prologue, initial Arrival, Pause, Unbound session, or Cross-Tab Conflict.
  useEffect(() => {
    if (
      (screen !== 'playing' && screen !== 'interval') ||
      isSandbox ||
      isPaused ||
      !boundSession ||
      slotConflict !== null ||
      !storageAvailable
    ) {
      cancelPendingAutosave();
      return;
    }
    if (world === lastSavedWorldRef.current) return;
    cancelPendingAutosave();
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      const binding = boundSessionRef.current;
      if (!binding || slotConflictRef.current || isSandboxRef.current || isPausedRef.current) {
        return;
      }
      if (screenRef.current !== 'playing' && screenRef.current !== 'interval') {
        return;
      }
      const latestWorld = worldRef.current;
      if (latestWorld === lastSavedWorldRef.current) return;
      const cleanSnapshot = getBodeCoordinator().prepareCleanSnapshotForSave(latestWorld);
      const ok = persistWorldToSlot(cleanSnapshot, binding.slotId);
      if (ok) {
        lastSavedWorldRef.current = latestWorld;
      }
    }, 320);
    return () => cancelPendingAutosave();
  }, [
    world,
    screen,
    isSandbox,
    isPaused,
    boundSession,
    slotConflict,
    storageAvailable,
    cancelPendingAutosave,
    persistWorldToSlot,
    getBodeCoordinator,
  ]);

  // Item 19: Flush pending unsaved campaign changes safely when tab hides or closes (respecting conflict guards)
  const flushPendingSaveForPageExit = useCallback(() => {
    cancelPendingAutosave();
    const binding = boundSessionRef.current;
    if (!binding || slotConflictRef.current || isSandboxRef.current) return;
    if (screenRef.current !== 'playing' && screenRef.current !== 'interval') return;
    const currentWorld = worldRef.current;
    if (currentWorld === lastSavedWorldRef.current) return;
    const cleanSnapshot = getBodeCoordinator().prepareCleanSnapshotForSave(currentWorld);
    const res = saveWorldToSlot(binding.slotId, cleanSnapshot, {
      sessionBinding: binding,
      senderId: tabSessionIdRef.current,
    });
    if (res.ok && res.sessionBinding) {
      boundSessionRef.current = res.sessionBinding;
      lastSavedWorldRef.current = currentWorld;
    } else if (res.conflict) {
      const nextConflict = {
        slotId: binding.slotId,
        reason:
          res.code === 'CONFLICT_DELETED_OR_REPLACED'
            ? ('deleted_or_replaced' as const)
            : ('modified' as const),
      };
      slotConflictRef.current = nextConflict;
      setSlotConflict(nextConflict);
      setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
    }
  }, [cancelPendingAutosave, getBodeCoordinator]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingSaveForPageExit();
      }
    };
    const onPageHide = () => {
      flushPendingSaveForPageExit();
    };
    const onBeforeUnload = () => {
      flushPendingSaveForPageExit();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [flushPendingSaveForPageExit]);

  // Update independent global user preferences (audio & presentation) immediately without restarting
  const handleUpdateSettings = useCallback((patch: Partial<GlobalUserSettings>) => {
    setSettings((prev) => {
      const next: GlobalUserSettings = { ...prev, ...patch };
      const saved = saveGlobalSettings(next);
      setSettingsError(saved.ok ? null : saved.error ?? 'Não foi possível salvar preferências.');
      setWorld((w) => applySettingsToWorld(w, next));
      return next;
    });
  }, []);

  const handleResetSettings = useCallback((scope: 'audio' | 'presentation' | 'all') => {
    setSettings((prev) => {
      const next: GlobalUserSettings =
        scope === 'audio'
          ? { ...prev, ...DEFAULT_AUDIO_SETTINGS }
          : scope === 'presentation'
            ? { ...prev, ...DEFAULT_PRESENTATION_SETTINGS }
            : { ...DEFAULT_GLOBAL_SETTINGS };
      const saved = saveGlobalSettings(next);
      setSettingsError(saved.ok ? null : saved.error ?? 'Não foi possível salvar preferências.');
      setWorld((w) => applySettingsToWorld(w, next));
      return next;
    });
  }, []);

  // Sync independent 6-channel audio settings & pause state live to Web Audio engine
  useEffect(() => {
    cafeAudio.applyAudioSettings(settings);
    cafeAudio.setPaused(isPaused);
  }, [settings, isPaused]);

  // Determine whether we are currently inside one of the seated eye-level morning encounters (001–017)
  const activeMorningId = world.dramaturgia.activeEpisodeId;
  const isSharedMorningId =
    activeMorningId === '002' ||
    activeMorningId === '003' ||
    isPortal1MorningId(activeMorningId) ||
    isPortal1LateMorningId(activeMorningId) ||
    activeMorningId === '014';
  const isSeatedMorningId = activeMorningId === '001' || isSharedMorningId;

  // Stage-aware opportunistic scene asset & recoverable audio preloading (Etapa 8.2 / V44 Items 26–27)
  const pendingNextEpisodeId = world.visit?.pendingNextEpisodeId ?? null;
  useEffect(() => {
    const contexts = resolveNextOpportunisticPreloadContexts({
      screen,
      perspective: world.perspective,
      activeEpisodeId: activeMorningId,
      pendingNextEpisodeId,
    });
    for (const ctx of contexts) {
      preloadSceneAssets(ctx);
    }
    if (screen !== 'title') {
      void cafeAudio.preloadPortal1Audio();
    }
  }, [screen, world.perspective, activeMorningId, pendingNextEpisodeId]);

  const isLegacyContemplativeOverlayActive =
    world.dramaturgia.sceneRuntime.contemplativeActive &&
    !isUnifiedContemplativeEpisode(world.dramaturgia.sceneRuntime.contemplativeEpisodeId);
  const isEncounter001Active =
    activeMorningId === '001' &&
    world.perspective === 'sala' &&
    !freeCafeExplore &&
    !isLegacyContemplativeOverlayActive;
  const isSharedMorningActive =
    isSharedMorningId &&
    world.perspective === 'sala' &&
    !freeCafeExplore &&
    !isLegacyContemplativeOverlayActive;
  const isAnySeatedEncounterActive = isEncounter001Active || isSharedMorningActive;
  const isContextualTabletopLook =
    isSeatedMorningId &&
    !isAnySeatedEncounterActive &&
    world.perspective === 'mesa' &&
    !freeCafeExplore &&
    !isLegacyContemplativeOverlayActive;
  const isRuptura1ChamberActive =
    world.perspective === 'limiar' &&
    !isAnySeatedEncounterActive &&
    !isContextualTabletopLook &&
    canEnterRuptura1Chamber(world, { isSandbox }) &&
    world.dramaturgia.activeEpisodeId !== '007';

  // §11 HUD-free contemplation guard: never hide interface while a mandatory narrative decision is pending
  const hasMandatoryNarrativeChoice = useMemo(() => {
    if (screen !== 'playing' || !isAnySeatedEncounterActive) return false;
    if (isEncounter001Active) {
      const step = getEncounter001Step(world);
      return !step.isFreeLingering && !world.encounter001.isDwellingInSilence && step.choices.length > 0;
    }
    if (isSharedMorningActive) {
      const id = activeMorningId;
      const step = isPortal1MorningId(id)
        ? getPortal1MorningStep(world, id)
        : isPortal1LateMorningId(id)
          ? getPortal1LateMorningStep(world, id)
          : id === '002'
            ? getEncounter002Step(world)
            : id === '003'
              ? getEncounter003Step(world)
              : getEncounter014Step(world);
      const enc = isPortal1MorningId(id)
        ? world[`encounter${id}`]
        : isPortal1LateMorningId(id)
          ? world[`encounter${id}`]
          : id === '002'
            ? world.encounter002
            : id === '003'
              ? world.encounter003
              : world.encounter014;
      return !step.isFreeLingering && !enc.isDwellingInSilence && step.choices.length > 0;
    }
    return false;
  }, [screen, isAnySeatedEncounterActive, isEncounter001Active, isSharedMorningActive, activeMorningId, world]);

  useEffect(() => {
    if (hasMandatoryNarrativeChoice && contemplationHudHidden) {
      setContemplationHudHidden(false);
    }
  }, [hasMandatoryNarrativeChoice, contemplationHudHidden]);

  // Interruptible assisted-help scheduler authority (§11):
  // Any manual manipulation, choice, perspective switch, departure, restart, or save load
  // bumps assistedRunIdRef and clears all scheduled timers immediately.
  const assistedHintCancelsRef = useRef<Array<() => void>>([]);
  const assistedRunIdRef = useRef<number>(0);
  const clearAssistedHintSequence = useCallback(() => {
    assistedRunIdRef.current += 1;
    for (const cancel of assistedHintCancelsRef.current) {
      cancel();
    }
    assistedHintCancelsRef.current = [];
    // BLOCO IV (#18): Reset any transient assisted flags (e.g. knifeAssistedCutting & angle)
    // without touching legitimate object coordinates or reverting irreversible actions.
    setWorld((prev) => clearTemporaryAssistedStates(prev));
  }, []);

  useEffect(() => {
    clearAssistedHintSequence();
  }, [world.dramaturgia.activeEpisodeId, clearAssistedHintSequence]);

  useEffect(() => {
    return () => clearAssistedHintSequence();
  }, [clearAssistedHintSequence]);

  // Directional architectural displacement cue when moving between café perspectives (BLOCO C #12)
  const [perspectiveTransition, setPerspectiveTransition] =
    useState<PerspectiveTransitionSpec | null>(null);
  const perspectiveShiftCancelRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    return () => {
      perspectiveShiftCancelRef.current?.();
      perspectiveShiftCancelRef.current = null;
    };
  }, []);

  // Centralized navigation used by TopNav, Views, Dialogue Effects, and keyboard shortcuts 1–4
  // STRICT VISIT RULE: Changing perspective NEVER automatically advances to another episode!
  const handleSelectPerspective = useCallback(
    (perspective: PerspectiveId) => {
      clearAssistedHintSequence();
      if (perspective !== world.perspective) {
        if (perspective === 'limiar' || world.perspective === 'limiar') {
          cafeAudio.playWoodCreak();
        } else {
          cafeAudio.playMaterialTouch('copper');
        }
      }
      if (!world.reducedMotion && perspective !== world.perspective) {
        const spec = resolvePerspectiveTransition(world.perspective, perspective);
        perspectiveShiftCancelRef.current?.();
        setPerspectiveTransition(spec);
        perspectiveShiftCancelRef.current = experienceClock.setTimeout(() => {
          setPerspectiveTransition(null);
          perspectiveShiftCancelRef.current = null;
        }, spec.durationMs);
      }
      setWorld((prev) => {
        const next = navigateToPerspective(prev, perspective, { isSandbox });
        if (prev.dramaturgia.activeEpisodeId === '001') {
          return {
            ...next,
            encounter001: {
              ...next.encounter001,
              framing:
                perspective === 'mesa'
                  ? 'vista_superior'
                  : next.encounter001.framing === 'vista_superior'
                    ? 'plano_encontro'
                    : next.encounter001.framing,
            },
          };
        }
        return next;
      });
    },
    [isSandbox, clearAssistedHintSequence, world.reducedMotion, world.perspective]
  );

  // Dedicated spatial traversal overlay from concluded Cup 017 through the cellar stairs into Ruptura I (Items 22 & 24)
  const [ruptura1TraversalActive, setRuptura1TraversalActive] = useState<boolean>(false);

  // Clear traversal overlay cleanly whenever leaving playing mode or switching away from Ruptura I (Item 24)
  useEffect(() => {
    if (
      ruptura1TraversalActive &&
      (screen !== 'playing' || world.dramaturgia.activeEpisodeId !== 'ruptura_1')
    ) {
      setRuptura1TraversalActive(false);
    }
  }, [ruptura1TraversalActive, screen, world.dramaturgia.activeEpisodeId]);

  // Dedicated traversal from concluded Cup 017 through the cellar door directly into Ruptura I
  const handleEnterRuptura1Passage = useCallback(() => {
    clearAssistedHintSequence();
    cafeAudio.playWoodCreak();
    setWorld((prev) => {
      const res = beginRuptura1TraversalFrom017(prev, { isSandbox });
      if (res.entered && !prev.reducedMotion) {
        setRuptura1TraversalActive(true);
      }
      return res.entered ? res.world : prev;
    });
  }, [clearAssistedHintSequence, isSandbox]);

  // Unified global Escape hierarchy & keyboard shortcuts across ALL screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const action = resolveEscapeAction({
          isTitleScreen: screen === 'title',
          exitFarewellOpen,
          exitConfirmOpen: pauseLeaveTarget !== null,
          optionsOpen,
          saveLoadOpen: saveLoadMode !== null,
          creditsOpen,
          newGameConfirmOpen,
          portalMapOpen,
          ultimoGoleOpen: ultimoGoleEpisode !== null,
          personalStorageOpen,
          anatomiaReaderOpen: activeAnatomiaId !== null,
          journalOpen,
          pauseOpen: isPaused,
        });
        if (action === 'none') return;
        e.preventDefault();
        switch (action) {
          case 'close_exit_farewell':
            setExitFarewellOpen(false);
            break;
          case 'close_exit_confirm':
            setPauseLeaveTarget(null);
            break;
          case 'close_options':
            cafeAudio.playUiTick();
            setOptionsOpen(false);
            break;
          case 'close_save_load':
            cafeAudio.playUiTick();
            setFullSlotsForNewGame(false);
            setSaveLoadMode(null);
            break;
          case 'close_credits':
            cafeAudio.playUiTick();
            setCreditsOpen(false);
            break;
          case 'close_new_game_confirm':
            cafeAudio.playUiTick();
            setNewGameConfirmOpen(false);
            break;
          case 'close_ultimo_gole_preserve_draft':
            cafeAudio.playNotebookClose();
            setUltimoGoleEpisode(null);
            break;
          case 'close_personal_storage':
            cafeAudio.playWoodCreak();
            setPersonalStorageOpen(false);
            break;
          case 'close_anatomia_reader':
            cafeAudio.playNotebookClose();
            setActiveAnatomiaId(null);
            break;
          case 'close_portal_map':
            setPortalMapOpen(false);
            break;
          case 'close_journal_preserve_draft':
            cafeAudio.playNotebookClose();
            setJournalOpen(false);
            break;
          case 'resume_from_pause':
            cafeAudio.playUiTick();
            setPauseLeaveTarget(null);
            setIsPaused(false);
            break;
          case 'open_pause':
            cafeAudio.playUiTick();
            setSaveStatusMessage(null);
            setSaveErrorMessage(null);
            setPauseLeaveTarget(null);
            setIsPaused(true);
            break;
        }
        return;
      }

      // Suppress non-Escape shortcuts when typing or inside Title/Prologue/Arrival/Interval or modal overlays
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (
        optionsOpen ||
        saveLoadMode !== null ||
        creditsOpen ||
        newGameConfirmOpen ||
        exitFarewellOpen ||
        personalStorageOpen ||
        activeAnatomiaId !== null
      ) {
        return;
      }
      if (screen !== 'playing') return;

      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (ultimoGoleEpisode) {
          cafeAudio.playNotebookClose();
          setUltimoGoleEpisode(null);
        } else if (portalMapOpen) {
          setPortalMapOpen(false);
        } else if (journalOpen) {
          cafeAudio.playNotebookClose();
          setJournalOpen(false);
        } else {
          cafeAudio.playUiTick();
          setPauseLeaveTarget(null);
          setIsPaused((prev) => !prev);
        }
        return;
      }

      if (isPaused) return;
      // Block chamber/journal/map/perspective shortcuts while the Ruptura I traversal overlay is active (Item 24)
      if (ruptura1TraversalActive) return;

      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        setPortalMapOpen(false);
        setUltimoGoleEpisode(null);
        setJournalOpen((prev) => !prev);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setWorld((prev) => ({ ...prev, showCompanionAid: !prev.showCompanionAid }));
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setJournalOpen(false);
        setUltimoGoleEpisode(null);
        setPortalMapOpen((prev) => !prev);
      } else if (e.key === 'h' || e.key === 'H') {
        if (!journalOpen && !portalMapOpen && !ultimoGoleEpisode && !hasMandatoryNarrativeChoice) {
          e.preventDefault();
          setContemplationHudHidden((prev) => !prev);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleUpdateSettings({ muted: !settings.muted });
      } else if (
        !journalOpen &&
        !portalMapOpen &&
        !ultimoGoleEpisode &&
        !isAnySeatedEncounterActive &&
        !isContextualTabletopLook
      ) {
        if (e.key === '1') handleSelectPerspective('sala');
        if (e.key === '2') handleSelectPerspective('bancada');
        if (e.key === '3') handleSelectPerspective('mesa');
        if (e.key === '4') handleSelectPerspective('limiar');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    isPaused,
    pauseLeaveTarget,
    optionsOpen,
    saveLoadMode,
    creditsOpen,
    newGameConfirmOpen,
    exitFarewellOpen,
    journalOpen,
    personalStorageOpen,
    activeAnatomiaId,
    portalMapOpen,
    ultimoGoleEpisode,
    isAnySeatedEncounterActive,
    isContextualTabletopLook,
    hasMandatoryNarrativeChoice,
    settings.muted,
    ruptura1TraversalActive,
    handleSelectPerspective,
    handleUpdateSettings,
  ]);

  const enterLoadedWorld = useCallback(
    (loaded: WorldState, slotId: SaveSlotId | null, binding?: SessionSlotBinding | null) => {
      cancelPendingAutosave();
      cancelActiveBodeCoffeeService(true);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const synced = applySettingsToWorld(loaded, settings);
      setWorld(synced);
      lastSavedWorldRef.current = synced;
      sceneEntrySnapshotRef.current = cloneWorldState(synced);
      lastTrackedEpisodeRef.current = synced.dramaturgia.activeEpisodeId;

      if (slotId && isValidSaveSlotId(slotId)) {
        const resolvedBinding: SessionSlotBinding = binding ?? {
          slotId,
          campaignId: synced.saveMeta?.campaignId || createCampaignId(),
          revision: synced.saveMeta?.revision ?? 0,
        };
        setActiveSlotId(slotId);
        setActiveSlotIdState(slotId);
        boundSessionRef.current = resolvedBinding;
        setBoundSession(resolvedBinding);
      } else {
        boundSessionRef.current = null;
        setBoundSession(null);
      }

      slotConflictRef.current = null;
      setSlotConflict(null);
      setHasUnsavedWorldChanges(false);
      setJournalOpen(false);
      setPersonalStorageOpen(false);
      setActiveAnatomiaId(null);
      setPortalMapOpen(false);
      setUltimoGoleEpisode(null);
      setSandboxCampaignBackup(null);
      setFreeCafeExplore(false);
      setPrologueReturnScreen(null);
      setIsPaused(false);
      setPauseLeaveTarget(null);
      setFullSlotsForNewGame(false);
      setSaveLoadMode(null);
      setOptionsOpen(false);
      setCreditsOpen(false);
      setNewGameConfirmOpen(false);
      setExitFarewellOpen(false);
      setTitleStorageNotice(null);

      if (synced.visit.phase === 'departed') {
        const intervalStage = resolveVisitIntervalStage(synced.visit);
        cafeAudio.setMorningVariation(synced.dramaturgia.activeEpisodeId);
        cafeAudio.cancelRuptura1TraversalCues();
        if (synced.dramaturgia.activeEpisodeId === '006') {
          cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
        }
        cafeAudio.startAmbience(
          intervalStage === 'home' ? 'home' : intervalStage === 'street' ? 'street' : 'interior'
        );
        setScreen('interval');
        return;
      }
      if (!synced.dramaturgia.sceneRuntime.arrivedFromRain) {
        cafeAudio.startAmbience('street');
        setScreen('arrival');
        return;
      }
      cafeAudio.startAmbience('table');
      setScreen('playing');
    },
    [settings, cancelPendingAutosave, cancelActiveBodeCoffeeService]
  );

  // Item 17: Continue the most recent saved slot with honest handling of backup recovery,
  // other available slots, explicit in-memory session, or unrecoverable corruption.
  const handleContinueLatest = useCallback(() => {
    const current = worldRef.current;
    const hasExplicitInMemorySession =
      !boundSessionRef.current &&
      (current.dramaturgia.sceneRuntime.arrivedFromRain ||
        current.dramaturgia.completedEpisodes.length > 0 ||
        current.personalNotebook.writings.length > 0 ||
        current.personalNotebook.vestiges.length > 0);

    const decision = resolveContinueLatestDecision({
      preferredSlotId: boundSessionRef.current?.slotId ?? activeSlotId,
      inMemoryWorld: current,
      hasInMemorySession: hasExplicitInMemorySession,
    });
    refreshSlotInventory();

    switch (decision.kind) {
      case 'loaded_latest':
        if (decision.state && decision.slotId) {
          setSaveErrorMessage(null);
          enterLoadedWorld(decision.state, decision.slotId, decision.sessionBinding ?? null);
        }
        return;
      case 'recovered_from_backup':
        if (decision.state && decision.slotId) {
          setSaveErrorMessage(null);
          enterLoadedWorld(decision.state, decision.slotId, decision.sessionBinding ?? null);
          setSaveStatusMessage(
            decision.notice ?? 'Partida recuperada pela cópia de segurança.'
          );
          window.setTimeout(() => setSaveStatusMessage(null), 5000);
        }
        return;
      case 'other_slots_available':
        setSaveErrorMessage(decision.notice ?? null);
        setTitleStorageNotice(decision.notice ?? null);
        setSaveLoadMode('load');
        return;
      case 'in_memory_only':
        if (decision.state) {
          enterLoadedWorld(decision.state, null, null);
          setSaveErrorMessage(decision.notice ?? null);
        }
        return;
      case 'none_recoverable':
      default:
        setSaveErrorMessage(decision.notice ?? null);
        setTitleStorageNotice(decision.notice ?? null);
        setSaveLoadMode('load');
        return;
    }
  }, [enterLoadedWorld, activeSlotId, refreshSlotInventory]);

  // Starts a fresh journey in a verified target slot (strictly obeying MAX_SAVE_SLOTS & Item 10)
  const startFreshGameInSlot = useCallback(
    (targetSlotId: string | null, options?: { overwriteExisting?: boolean }) => {
      cancelPendingAutosave();
      clearAssistedHintSequence();
      cancelActiveBodeCoffeeService(true);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const fresh = applySettingsToWorld(createInitialWorldState(), settings);
      const validSlotId: SaveSlotId | null =
        targetSlotId && isValidSaveSlotId(targetSlotId) ? targetSlotId : null;

      slotConflictRef.current = null;
      setSlotConflict(null);

      if (validSlotId && options?.overwriteExisting) {
        // Explicit user-confirmed overwrite of an occupied/corrupted slot: immediately claim slot with new campaignId
        const res = saveWorldToSlot(validSlotId, fresh, {
          allowOverwriteDifferentCampaign: true,
          senderId: tabSessionIdRef.current,
        });
        if (!res.ok) {
          setSaveErrorMessage(
            res.error ?? 'Não foi possível preparar o caderno escolhido para a nova partida.'
          );
          refreshSlotInventory();
          return;
        }
        setActiveSlotIdState(validSlotId);
        boundSessionRef.current = res.sessionBinding ?? null;
        setBoundSession(res.sessionBinding ?? null);
        refreshSlotInventory();
      } else if (validSlotId) {
        setActiveSlotId(validSlotId);
        setActiveSlotIdState(validSlotId);
        const freshBinding: SessionSlotBinding = {
          slotId: validSlotId,
          campaignId: fresh.saveMeta?.campaignId || createCampaignId(),
          revision: 0,
        };
        boundSessionRef.current = freshBinding;
        setBoundSession(freshBinding);
      } else {
        boundSessionRef.current = null;
        setBoundSession(null);
      }

      setWorld(fresh);
      lastSavedWorldRef.current = fresh;
      sceneEntrySnapshotRef.current = cloneWorldState(fresh);
      lastTrackedEpisodeRef.current = fresh.dramaturgia.activeEpisodeId;
      setHasUnsavedWorldChanges(false);
      setJournalOpen(false);
      setPersonalStorageOpen(false);
      setActiveAnatomiaId(null);
      setPortalMapOpen(false);
      setUltimoGoleEpisode(null);
      setSandboxCampaignBackup(null);
      setFreeCafeExplore(false);
      setPrologueReturnScreen(null);
      setIsPaused(false);
      setPauseLeaveTarget(null);
      setNewGameConfirmOpen(false);
      setFullSlotsForNewGame(false);
      setSaveLoadMode(null);
      setExitFarewellOpen(false);
      setSaveStatusMessage(null);
      setSaveErrorMessage(null);
      setTitleStorageNotice(null);
      cafeAudio.startAmbience('desert');
      setScreen('prologue');
    },
    [
      settings,
      cancelPendingAutosave,
      cancelActiveBodeCoffeeService,
      clearAssistedHintSequence,
      refreshSlotInventory,
    ]
  );

  // Non-destructive New Game: allocates a truly empty slot (never a corrupted slot with raw data!);
  // if all 6 slots are occupied, asks player to pick a slot explicitly.
  const handleConfirmNewGame = useCallback(() => {
    const inspected = refreshSlotInventory();
    if (!inspected.storageAvailable) {
      startFreshGameInSlot(null);
      return;
    }
    const nextSlotId = getNextAvailableSlotId(inspected.entries);
    if (!nextSlotId) {
      setNewGameConfirmOpen(false);
      setFullSlotsForNewGame(true);
      setSaveErrorMessage(null);
      setSaveLoadMode('save');
      return;
    }
    startFreshGameInSlot(nextSlotId);
  }, [refreshSlotInventory, startFreshGameInSlot]);

  const handleRequestNewGame = useCallback(() => {
    const hasStoredRecords =
      saveSlots.length > 0 ||
      slotEntries.some((entry) => entry.hasRawData) ||
      hasSavedSession;
    if (hasStoredRecords) {
      setNewGameConfirmOpen(true);
    } else {
      handleConfirmNewGame();
    }
  }, [saveSlots.length, slotEntries, hasSavedSession, handleConfirmNewGame]);

  const handleLoadSlot = useCallback(
    (slotId: string) => {
      if (!isValidSaveSlotId(slotId)) {
        setSaveErrorMessage('O caderno selecionado não possui um identificador válido.');
        return;
      }
      clearAssistedHintSequence();
      const res = loadWorldFromSlot(slotId);
      if (!res.ok || !res.state) {
        setSaveErrorMessage(res.error ?? 'Não foi possível carregar o caderno selecionado.');
        refreshSlotInventory();
        return;
      }
      setSaveErrorMessage(null);
      enterLoadedWorld(res.state, slotId, res.sessionBinding ?? null);
      if (res.recoveredFromBackup) {
        setSaveStatusMessage(
          `A partida em “${res.summary?.label ?? formatDefaultSlotLabel(slotId)}” foi recuperada pela cópia de segurança.`
        );
        window.setTimeout(() => setSaveStatusMessage(null), 5000);
      }
    },
    [enterLoadedWorld, clearAssistedHintSequence, refreshSlotInventory]
  );

  const handleReloadConflictedSlot = useCallback(() => {
    const conflict = slotConflictRef.current;
    if (!conflict) return;
    handleLoadSlot(conflict.slotId);
  }, [handleLoadSlot]);

  const handleQuickSave = useCallback(() => {
    if (isSandbox) return;
    if (screen !== 'playing' && screen !== 'interval') return;
    const binding = boundSessionRef.current;
    if (!binding) {
      setSaveErrorMessage(
        'Esta sessão não está vinculada a um caderno salvo. Use “Gerenciar partidas” para escolher onde guardar.'
      );
      return;
    }
    if (slotConflictRef.current) {
      setSaveErrorMessage(CROSS_TAB_CONFLICT_MESSAGE);
      return;
    }
    const cleanSnapshot = getBodeCoordinator().prepareCleanSnapshotForSave(world);
    const ok = persistWorldToSlot(cleanSnapshot, binding.slotId);
    if (ok) {
      lastSavedWorldRef.current = world;
      setSaveStatusMessage(
        `Partida salva em “${formatDefaultSlotLabel(binding.slotId)}” · ${getEpisode(world.dramaturgia.activeEpisodeId).codeLabel}.`
      );
      window.setTimeout(() => setSaveStatusMessage(null), 3200);
    }
  }, [isSandbox, screen, persistWorldToSlot, world, getBodeCoordinator]);

  const handleSaveToSlot = useCallback(
    (
      slotId: string,
      customLabel?: string,
      options?: { allowOverwriteDifferentCampaign?: boolean }
    ) => {
      if (isSandbox) return;
      const cleanSnapshot = getBodeCoordinator().prepareCleanSnapshotForSave(world);
      const ok = persistWorldToSlot(cleanSnapshot, slotId, {
        customLabel,
        allowOverwriteDifferentCampaign: options?.allowOverwriteDifferentCampaign,
      });
      if (ok) {
        lastSavedWorldRef.current = world;
        setSaveStatusMessage(
          `Partida salva em “${customLabel?.trim() || formatDefaultSlotLabel(slotId)}”.`
        );
        window.setTimeout(() => setSaveStatusMessage(null), 3200);
      }
    },
    [isSandbox, persistWorldToSlot, world, getBodeCoordinator]
  );

  const handleCreateNewSlotSave = useCallback(
    (customLabel?: string) => {
      if (isSandbox) return;
      const inspected = refreshSlotInventory();
      if (!inspected.storageAvailable) {
        setSaveErrorMessage(
          'O armazenamento local não está disponível para criar um novo caderno.'
        );
        return;
      }
      const nextId = getNextAvailableSlotId(inspected.entries);
      if (!nextId) {
        setSaveErrorMessage(
          'Todos os 6 cadernos estão ocupados. Escolha um caderno existente para substituir ou apague um antes de criar outro.'
        );
        return;
      }
      const cleanSnapshot = getBodeCoordinator().prepareCleanSnapshotForSave(world);
      const ok = persistWorldToSlot(cleanSnapshot, nextId, {
        customLabel,
        allowOverwriteDifferentCampaign: true,
      });
      if (ok) {
        lastSavedWorldRef.current = world;
        setSaveStatusMessage(
          `Novo caderno salvo: “${customLabel?.trim() || formatDefaultSlotLabel(nextId)}”.`
        );
        window.setTimeout(() => setSaveStatusMessage(null), 3200);
      }
    },
    [isSandbox, refreshSlotInventory, persistWorldToSlot, world, getBodeCoordinator]
  );

  // Item 6: Deleting the active bound slot cancels pending autosave, severs storage binding,
  // returns cleanly to the title screen, and NEVER re-binds the in-memory campaign to another slot!
  const handleDeleteSlot = useCallback(
    (slotId: string) => {
      if (!isValidSaveSlotId(slotId)) {
        setSaveErrorMessage('Não é possível remover um caderno com identificador inválido.');
        return;
      }
      const wasActiveBoundSlot = boundSessionRef.current?.slotId === slotId;
      if (wasActiveBoundSlot) {
        cancelPendingAutosave();
        boundSessionRef.current = null;
        setBoundSession(null);
        slotConflictRef.current = null;
        setSlotConflict(null);
      }

      const res = deleteSaveSlot(slotId, undefined, { senderId: tabSessionIdRef.current });
      const inspected = refreshSlotInventory();

      if (!res.payloadRemoved) {
        setSaveErrorMessage(res.error ?? 'Não foi possível apagar completamente este caderno.');
        return;
      }

      if (wasActiveBoundSlot) {
        if (screenRef.current !== 'title') {
          cancelActiveBodeCoffeeService(true);
          const fresh = applySettingsToWorld(createInitialWorldState(), settings);
          setWorld(fresh);
          lastSavedWorldRef.current = fresh;
          sceneEntrySnapshotRef.current = cloneWorldState(fresh);
          lastTrackedEpisodeRef.current = fresh.dramaturgia.activeEpisodeId;
          setHasUnsavedWorldChanges(false);
          setSandboxCampaignBackup(null);
          setJournalOpen(false);
          setPersonalStorageOpen(false);
          setActiveAnatomiaId(null);
          setPortalMapOpen(false);
          setUltimoGoleEpisode(null);
          setIsPaused(false);
          setPauseLeaveTarget(null);
          setSaveLoadMode(null);
          setFullSlotsForNewGame(false);
          setScreen('title');
          setTitleStorageNotice(
            res.outcome === 'deleted_index_stale'
              ? res.error ??
                  'O caderno em uso foi removido. Os demais cadernos permaneceram intactos.'
              : 'O caderno em uso foi removido. Os demais cadernos permaneceram intactos.'
          );
        } else {
          if (inspected.slots[0]) {
            setActiveSlotIdState(inspected.slots[0].slotId);
          }
          setSaveStatusMessage('Caderno removido com segurança.');
          window.setTimeout(() => setSaveStatusMessage(null), 3200);
        }
        setSaveErrorMessage(res.outcome === 'deleted_index_stale' ? res.error ?? null : null);
        return;
      }

      // Deleting a DIFFERENT slot leaves boundSession and active campaign completely untouched!
      setSaveErrorMessage(res.outcome === 'deleted_index_stale' ? res.error ?? null : null);
    },
    [cancelPendingAutosave, cancelActiveBodeCoffeeService, refreshSlotInventory, settings]
  );

  const handleCompletePrologue = useCallback(() => {
    if (prologueReturnScreen) {
      const target = prologueReturnScreen;
      setPrologueReturnScreen(null);
      if (target === 'playing') {
        cafeAudio.setAcousticEnvironment('table');
      } else if (target === 'interval') {
        cafeAudio.setAcousticEnvironment('street');
      }
      setScreen(target);
      return;
    }
    setWorld((prev) => ({
      ...prev,
      prologueSeen: true,
      prologueSkipped: false,
    }));
    cafeAudio.setAcousticEnvironment('street');
    setScreen('arrival');
  }, [prologueReturnScreen]);

  const handleSkipPrologue = useCallback(() => {
    if (prologueReturnScreen) {
      const target = prologueReturnScreen;
      setPrologueReturnScreen(null);
      if (target === 'playing') {
        cafeAudio.setAcousticEnvironment('table');
      } else if (target === 'interval') {
        cafeAudio.setAcousticEnvironment('street');
      }
      setScreen(target);
      return;
    }
    setWorld((prev) => ({
      ...prev,
      prologueSeen: true,
      prologueSkipped: true,
    }));
    cafeAudio.setAcousticEnvironment('street');
    setScreen('arrival');
  }, [prologueReturnScreen]);

  const handleReplayPrologue = useCallback(
    (returnTo: Exclude<GameScreenState, 'paused'>) => {
      setIsPaused(false);
      setPauseLeaveTarget(null);
      setJournalOpen(false);
      setPortalMapOpen(false);
      setPrologueReturnScreen(returnTo);
      cafeAudio.startAmbience('desert');
      setScreen('prologue');
    },
    []
  );

  const handleEnterFromRain = useCallback(() => {
    setWorld((prev) => {
      const res = enterCafeIntoEncounter001(prev);
      sceneEntrySnapshotRef.current = cloneWorldState(res.world);
      lastTrackedEpisodeRef.current = res.world.dramaturgia.activeEpisodeId;
      persistActiveBoundWorld(res.world);
      return res.world;
    });
    setScreen('playing');
  }, [persistActiveBoundWorld]);

  // Voluntary departure from the café after a completed morning (enters Farewell -> Temporal Interval)
  const handleDepartVisit = useCallback(() => {
    if (isSandbox) return;
    if (!canDepartCurrentVisit(world)) return;
    clearAssistedHintSequence();
    const coordinator = getBodeCoordinator();
    setJournalOpen(false);
    setPortalMapOpen(false);
    setUltimoGoleEpisode(null);
    setFreeCafeExplore(false);
    setWorld((prev) => {
      if (!canDepartCurrentVisit(prev)) return prev;
      const normalized = coordinator.cancelAndNormalizeWorld(prev, true);
      const departed = departCurrentVisit(normalized);
      persistActiveBoundWorld(departed);
      return departed;
    });
    const departingEpisodeId = world.dramaturgia.activeEpisodeId;
    cafeAudio.setMorningVariation(departingEpisodeId);
    cafeAudio.cancelRuptura1TraversalCues();
    if (departingEpisodeId === '006') {
      cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
    }
    cafeAudio.playWoodCreak();
    cafeAudio.setAcousticEnvironment('interior');
    setScreen('interval');
  }, [isSandbox, world, persistActiveBoundWorld, getBodeCoordinator]);

  const handleCompleteFarewell = useCallback(() => {
    cafeAudio.playDepartureSequence();
    setWorld((prev) => {
      const next = completeFarewellToInterval(prev);
      if (!isSandbox) {
        persistActiveBoundWorld(next);
      }
      return next;
    });
  }, [isSandbox, persistActiveBoundWorld]);

  const handleStayFromInterval = useCallback(() => {
    cafeAudio.playMaterialTouch('ceramic');
    setWorld((prev) => {
      const stayed = returnToSameVisitFromFarewell(prev);
      if (!isSandbox) {
        persistActiveBoundWorld(stayed);
      }
      return stayed;
    });
    cafeAudio.setAcousticEnvironment('table');
    setScreen('playing');
  }, [isSandbox, persistActiveBoundWorld]);

  const handleReturnNextMorningFromInterval = useCallback(() => {
    const stage = resolveVisitIntervalStage(world.visit);
    if (stage === 'home' && !getHomeNextMorningAvailability(world).available) {
      return;
    }
    const next = beginNextVisitFromInterval(world);
    if (next === world) {
      return;
    }
    clearAssistedHintSequence();
    cancelActiveBodeCoffeeService(true);
    setFreeCafeExplore(false);
    setJournalOpen(false);
    setUltimoGoleEpisode(null);
    sceneEntrySnapshotRef.current = cloneWorldState(next);
    lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
    setWorld(next);
    if (!isSandbox) {
      persistActiveBoundWorld(next);
    }
    cafeAudio.playThresholdEntry();
    setScreen('playing');
  }, [world, isSandbox, persistActiveBoundWorld, cancelActiveBodeCoffeeService]);

  const handleBriefPassageFromInterval = useCallback(() => {
    const next = briefPassageToNextMorning(world);
    if (next === world) {
      return;
    }
    clearAssistedHintSequence();
    cancelActiveBodeCoffeeService(true);
    setFreeCafeExplore(false);
    setJournalOpen(false);
    setUltimoGoleEpisode(null);
    sceneEntrySnapshotRef.current = cloneWorldState(next);
    lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
    setWorld(next);
    if (!isSandbox) {
      persistActiveBoundWorld(next);
    }
    cafeAudio.playThresholdEntry();
    setScreen('playing');
  }, [world, isSandbox, persistActiveBoundWorld, cancelActiveBodeCoffeeService]);

  const handleEnterHomeReflection = useCallback(() => {
    cancelActiveBodeCoffeeService(true);
    cafeAudio.playHomeArrival();
    setJournalOpen(false);
    setPortalMapOpen(false);
    const atHome = enterHomeReflection(worldRef.current);
    setWorld(atHome);
    if (!isSandbox) {
      persistActiveBoundWorld(atHome);
    }
    setUltimoGoleEpisode(resolveAutomaticUltimoGoleOnCupClose(atHome));
    setScreen('interval');
  }, [isSandbox, persistActiveBoundWorld, cancelActiveBodeCoffeeService]);

  const handleLingerInHomeReflection = useCallback(() => {
    setWorld((prev) => {
      const next = lingerInHomeReflection(prev);
      if (next !== prev && !isSandbox) {
        persistActiveBoundWorld(next);
      }
      return next;
    });
  }, [isSandbox, persistActiveBoundWorld]);

  const handleOpenDomesticNotebook = useCallback(() => {
    setPortalMapOpen(false);
    setJournalOpen(true);
  }, []);

  // Encounter 001 handlers (seated eye-level vertical slice)
  const handleEncounterAdvance = useCallback((choiceId: string) => {
    setWorld((prev) => {
      const res = advanceEncounter001(prev, choiceId);
      if (res.changed && res.audioCue !== 'none') {
        playEncounterAudioCue(res.audioCue);
      }
      return res.world;
    });
  }, []);

  const handleEncounterFraming = useCallback((framing: CameraFraming) => {
    setWorld((prev) => {
      const res = setEncounter001Framing(prev, framing);
      return res.world;
    });
  }, []);

  const handleEncounterTouchCup = useCallback(() => {
    setWorld((prev) => {
      const res = touchCupInEncounter001(prev);
      if (res.changed) playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleEncounterSipCup = useCallback(() => {
    setWorld((prev) => {
      if (prev.dramaturgia.activeEpisodeId !== '001') return prev;
      if (!canLegitimatelySipInActiveScene(prev).canSip) return prev;
      const res = sipCupInEncounter001(prev);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleEncounterMoveCup = useCallback(
    (
      logicalX: number,
      logicalY: number,
      options?: { gestureOrigin?: { x: number; y: number } }
    ) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        if (prev.bodeCoffeeService?.active) return prev;
        const res = moveCupInEncounter001(prev, logicalX, logicalY, options);
        if (res.changed && res.audioCue !== 'none') {
          playEncounterAudioCue(res.audioCue);
        }
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleEncounterRefillCup = useCallback(() => {
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = refillCupInEncounter001(prev);
      if (res.changed) playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleEncounterInspectDoor = useCallback(() => {
    setWorld((prev) => {
      const res = inspectCellarDoorInEncounter001(prev);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleEncounterEnterSilence = useCallback(() => {
    setWorld((prev) =>
      isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
        ? enterSilenceInPortal1LateMorning(prev).world
        : enterDwellingSilence(prev).world
    );
  }, []);

  const handleEncounterExitSilence = useCallback(() => {
    setWorld((prev) =>
      isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
        ? exitSilenceInPortal1LateMorning(prev).world
        : exitDwellingSilence(prev).world
    );
  }, []);

  const handleEncounterCycleBodeIdle = useCallback(() => {
    setWorld((prev) => {
      const res = isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
        ? cycleBodeIdleInPortal1LateMorning(prev)
        : applyBodeIdleCycle(prev);
      if (res.changed && res.audioCue !== 'none') {
        playEncounterAudioCue(res.audioCue);
      }
      return res.world;
    });
  }, []);

  const handleEncounterAskEverydayTopic = useCallback((topicId: string) => {
    setWorld((prev) => {
      const res = askEverydayTopicInEncounter001(prev, topicId);
      if (res.changed && res.audioCue !== 'none') {
        playEncounterAudioCue(res.audioCue);
      }
      return res.world;
    });
  }, []);

  // Shared morning encounter handlers (002–017)
  const handleMorningAdvance = useCallback((choiceId: string) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const id = prev.dramaturgia.activeEpisodeId;
      const res = isPortal1MorningId(id)
        ? advancePortal1Morning(prev, id, choiceId)
        : isPortal1LateMorningId(id)
          ? advancePortal1LateMorning(prev, id, choiceId)
          : id === '002'
            ? advanceEncounter002(prev, choiceId)
            : id === '003'
              ? advanceEncounter003(prev, choiceId)
              : id === '014'
                ? advanceEncounter014(prev, choiceId)
                : { world: prev, audioCue: 'none' as const, changed: false };
      if (res.changed && res.audioCue !== 'none') {
        playEncounterAudioCue(res.audioCue, {
          proximity010: res.world.encounter010.spatialZone,
        });
      }
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMorningFraming = useCallback((framing: CameraFraming) => {
    setWorld((prev) =>
      isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? setPortal1MorningFraming(prev, framing).world
        : isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
          ? setPortal1LateMorningFraming(prev, framing).world
          : setActiveMorningFraming(prev, framing).world
    );
  }, []);

  const handleMorningSip = useCallback((expectedEpisodeId?: EpisodeId) => {
    setWorld((prev) => {
      if (expectedEpisodeId && prev.dramaturgia.activeEpisodeId !== expectedEpisodeId) return prev;
      if (!canLegitimatelySipInActiveScene(prev).canSip) return prev;
      const res = isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? sipCoffeeInPortal1Morning(prev)
        : isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
          ? sipCoffeeInPortal1LateMorning(prev)
          : sipCoffeeInActiveMorning(prev);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleMorningRefill = useCallback(() => {
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? refillCoffeeInPortal1Morning(prev)
        : isPortal1LateMorningId(prev.dramaturgia.activeEpisodeId)
          ? refillCoffeeInPortal1LateMorning(prev)
          : refillCoffeeInActiveMorning(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const lastSpoonSoundAtRef = useRef<number>(0);
  const handleRotateSpoon002 = useCallback((delta = 32) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = rotateSpoonIn002(prev, delta);
      if (res.changed && res.audioCue !== 'none') {
        const now = performance.now();
        if (Math.abs(delta) >= 18 || now - lastSpoonSoundAtRef.current >= 240) {
          lastSpoonSoundAtRef.current = now;
          playEncounterAudioCue(res.audioCue);
        }
      }
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveSpoon002 = useCallback((logicalX: number, logicalY: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveSpoonIn002(prev, logicalX, logicalY);
      if (res.changed && res.audioCue !== 'none') {
        const now = performance.now();
        if (now - lastSpoonSoundAtRef.current >= 280) {
          lastSpoonSoundAtRef.current = now;
          playEncounterAudioCue(res.audioCue);
        }
      }
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleToggleClothFilter002 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = toggleClothFilterIn002(prev, false, true);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleSetClothCoverage002 = useCallback((coverage: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      // Lowering cloth back during m002_filtrar_luz transitions cleanly; raising cloth waits for
      // the brief sustained perceptual legibility hold (`Q >= 0.78`) in MorningEncounterView.
      const res = setClothCoverageIn002(prev, coverage, { allowStepAdvance: coverage <= 0.25 });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleConfirmOpticalDiscovery002 = useCallback(() => {
    setWorld((prev) => {
      const res = confirmOpticalDiscoveryIn002(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleDemonstrateLight002 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = demonstrateLightRelationIn002(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAutonomousSilentPour009 = useCallback(() => {
    setWorld((prev) => {
      const res = triggerAutonomousSilentPourIn009(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleOpenJarInMorning003 = useCallback((jarId: JarId) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = openJarIn003(prev, jarId, true);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handlePullCork003 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = pullCorkIn003(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleRotateJar003 = useCallback((deltaDeg: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = rotateJarIn003(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleTouchCrackInMorning003 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = touchCrackIn003(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAdvanceChalkboardErase003 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = advanceChalkboardEraseIn003(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleRotateCup014 = useCallback((deltaDeg: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = rotateCupIn014(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  // Portal I (004–010) tactile interaction handlers (direct manipulation unified with narrative!)
  const handleInspectSecondCup004 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = inspectSecondCupIn004(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveSecondCup004 = useCallback(
    (logicalX: number, logicalY: number, surfaceStillness?: number) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = moveSecondCupIn004(prev, logicalX, logicalY, {
          allowStepAdvance: true,
          surfaceStillness,
        });
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleConfirmComparisonWhenStill004 = useCallback(() => {
    setWorld((prev) => {
      const res = confirmCup004ComparisonWhenStill(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleAdvanceCatTrajectory004 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceCatTrajectory004(prev);
      return res.world;
    });
  }, []);

  const handleWipeStickySugar005 = useCallback(
    (arg?: number | { napkinPos: { x: number; y: number } }) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const opts =
          typeof arg === 'object' && arg !== null
            ? { napkinPos: arg.napkinPos, allowStepAdvance: true }
            : { progress: arg, allowStepAdvance: true };
        const res = wipeStickySugarIn005(prev, opts);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleEraseChalkLine005 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = eraseChalkLineIn005(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleWipeChalkRegion005 = useCallback(
    (line: 'minor' | 'main', segmentIndex: number) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = wipeChalkRegionIn005(prev, line, segmentIndex, { allowStepAdvance: true });
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleNoticeSmallNapkin005 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = noticeSmallNapkinIn005(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleRotateContrastCup006 = useCallback((deltaDeg: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = rotateContrastCupIn006(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveContrastCup006 = useCallback((stageX: number, stageY: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveContrastCupIn006(prev, stageX, stageY);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleOrientMirror006 = useCallback((deltaDeg: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = orientMirrorIn006(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAdjustMirrorAxes006 = useCallback(
    (deltaYawDeg: number, deltaPitchDeg: number) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = adjustMirrorAxesIn006(prev, { deltaYawDeg, deltaPitchDeg });
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleHoldWarmCup006 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = holdWarmCupIn006(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleToggleBlackLid007 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = toggleBlackLidIn007(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveBlackLid007 = useCallback((logicalX: number, logicalY: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveBlackLidIn007(prev, logicalX, logicalY, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleTouchRustyKey007 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = touchRustyKeyIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleUseKeyOnCellarDoor007 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = useKeyOnCellarDoorIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleUpdateContainmentLock007 = useCallback(
    (action: ContainmentLock007Action) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = updateContainmentLockIn007(prev, action);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleToggleSpatialZone007 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = toggleSpatialZoneIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleStepSpatialStage007 = useCallback(
    (stage: 'table' | 'hall_mid' | 'cellar_threshold') => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = stepSpatialStageIn007(prev, stage);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleAdvanceSpatialWalk007 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceSpatialWalkIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleScoopSugar008 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = scoopSugarIntoCupIn008(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleStirCoffee008 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = stirCoffeeIn008(prev);
      if (res.changed) {
        cafeAudio.playSpoonStir();
      }
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleLoadSugarOntoSpoon = useCallback(() => {
    setWorld((prev) => {
      const res = loadSugarOntoSpoon(prev);
      if (res.changed && !prev.muted) {
        cafeAudio.playMaterialTouch('silver');
      }
      return res.world;
    });
  }, []);

  const handleUseSpoonOnCup = useCallback(() => {
    setWorld((prev) => {
      const res = useSpoonOnCup(prev, { allowStepAdvance: true });
      if (res.changed && !prev.muted) {
        if (res.action === 'sweetened') {
          cafeAudio.playMaterialTouch('silver');
        } else {
          cafeAudio.playSpoonStir();
        }
      }
      return res.world;
    });
  }, []);

  const handleListenChairCreak009 = useCallback(() => {
    setWorld((prev) => {
      const res = listenChairCreakIn009(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleToggleDoorBehindChairFocus010 = useCallback(() => {
    setWorld((prev) => {
      const res = toggleDoorBehindChairFocusIn010(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleNudgeCupOnTable = useCallback(() => {
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = nudgeCupOnOakTable(prev);
      if (res.feedback.audioCue === 'ceramic' && !prev.muted) {
        cafeAudio.playMaterialTouch('ceramic');
      }
      return res.world;
    });
  }, []);

  const lastCupSlideSoundAtRef = useRef<number>(0);
  const handleMoveTabletopCupFreely = useCallback((logicalX: number, logicalY: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = moveTabletopCupFreely(prev, logicalX, logicalY, {
        allowStepAdvance: true,
        surfaceStillness: prev.dramaturgia.activeEpisodeId === '004' ? 0.42 : 1,
      });
      if (res.moved && !prev.muted) {
        const now = performance.now();
        if (now - lastCupSlideSoundAtRef.current >= 360) {
          lastCupSlideSoundAtRef.current = now;
          cafeAudio.playCupSlide();
        }
      }
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleSettleTabletopCup = useCallback(() => {
    setWorld((prev) => settleTabletopCup(prev));
  }, []);

  const handleSweetenFreeCoffee = useCallback(() => {
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = sweetenFreeCoffeeOnTable(prev);
      if (res.changed && !prev.muted) {
        cafeAudio.playMaterialTouch('silver');
      }
      return res.world;
    });
  }, []);

  const handleStirFreeCoffee = useCallback(() => {
    setWorld((prev) => {
      if (prev.bodeCoffeeService?.active) return prev;
      const res = stirFreeCoffeeOnTable(prev);
      if (res.changed && !prev.muted) {
        cafeAudio.playSpoonStir();
      }
      return res.world;
    });
  }, []);

  const handlePickUpKettle = useCallback(() => {
    setWorld((prev) => {
      const res = pickUpKettle(prev);
      if (res.changed && !prev.muted) {
        cafeAudio.playMaterialTouch('copper');
      }
      return res.world;
    });
  }, []);

  const handleMoveHeldKettle = useCallback((logicalX: number, logicalY: number) => {
    setWorld((prev) => moveHeldKettle(prev, logicalX, logicalY).world);
  }, []);

  const lastKettlePourSoundAtRef = useRef<number>(0);
  const handleTiltKettle = useCallback(
    (pouring: boolean, context?: KettlePourMaterialContext) => {
      setWorld((prev) => {
        const res = executeKettleTiltCommand(prev, pouring, context);
        if (res.pouring && !prev.muted) {
          const now = performance.now();
          if (now - lastKettlePourSoundAtRef.current >= 500) {
            lastKettlePourSoundAtRef.current = now;
            cafeAudio.playPour();
          }
        }
        return res.world;
      });
    },
    []
  );

  const handleStepKettlePour = useCallback(
    (amount = 0.08, context?: KettlePourMaterialContext) => {
      setWorld((prev) => {
        const res = executeKettlePourStepCommand(prev, amount, context);
        if (res.transferred > 0 && !prev.muted) {
          const now = performance.now();
          if (now - lastKettlePourSoundAtRef.current >= 650) {
            lastKettlePourSoundAtRef.current = now;
            cafeAudio.playPour();
          }
        }
        return res.world;
      });
    },
    []
  );

  const handleSetDownKettle = useCallback(() => {
    setWorld((prev) => {
      const next = setDownKettle(prev);
      if (!prev.muted) {
        cafeAudio.playMaterialTouch('copper');
      }
      return next;
    });
  }, []);

  const handleMorningEverydayTopic = useCallback((topicId: string) => {
    setWorld((prev) => {
      const id = prev.dramaturgia.activeEpisodeId;
      const res = isPortal1MorningId(id)
        ? askEverydayTopicPortal1Morning(prev, id, topicId)
        : isPortal1LateMorningId(id)
          ? askEverydayTopicInPortal1LateMorning(prev, topicId)
          : id === '002'
            ? askEverydayTopicIn002(prev, topicId)
            : id === '003'
              ? askEverydayTopicIn003(prev, topicId)
              : id === '014'
                ? askEverydayTopicIn014(prev, topicId)
                : { world: prev, audioCue: 'none' as const, changed: false };
      return res.world;
    });
  }, []);

  // Portal I late cups (011-013, 015-017) tactile interaction handlers
  const handlePlaceWaterBowl011 = useCallback((pos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = placeWaterBowlIn011(prev, pos);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handlePlaceCleanCloth011 = useCallback((pos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = placeCleanClothIn011(prev, pos);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleToggleDoorPerspective011 = useCallback((active: boolean) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = toggleDoorPerspectiveIn011(prev, active);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAbruptApproach011 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = approachAnimalAbruptlyIn011(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAdvanceAnimalDrinking011 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceAnimalDrinkingIn011(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleTraceSaltSegment012 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = traceSaltSegmentIn012(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveCupToSaltBoundary012 = useCallback((targetX?: number, targetY?: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveCupToSaltBoundaryIn012(prev, targetX, { staged: true, targetY });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleAdvanceBoundaryStage012 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceBoundaryCausalityStageIn012(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleObserveElement003 = useCallback((element: 'chalkboard' | 'jar' | 'cup') => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = observeElementIn003(prev, element);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleObserveCellarDoorFromTable007 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = observeCellarDoorFromTableIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleTriggerAssistedHint = useCallback(
    (actionId: ProgressiveAssistedActionId) => {
      clearAssistedHintSequence();
      const origin: AssistedSequenceOrigin = {
        runId: assistedRunIdRef.current,
        episodeId: world.dramaturgia.activeEpisodeId,
        perspective: world.perspective,
        visitPhase: world.visit.phase,
      };

      const applyStep = (
        stepFn: (
          prev: WorldState
        ) => { world: WorldState; audioCue: EncounterAudioCue; changed?: boolean } | null,
        stepOptions?: { allowPerspectiveChange?: boolean }
      ) => {
        setWorld((prev) => {
          if (!shouldApplyAssistedStep(origin, assistedRunIdRef.current, prev, stepOptions)) {
            return prev;
          }
          const res = stepFn(prev);
          if (res && res.audioCue !== 'none') {
            playEncounterAudioCue(res.audioCue);
          }
          return res ? res.world : prev;
        });
      };

      const scheduleSteps = (
        steps: Array<{
          delayMs: number;
          reducedDelayMs?: number;
          allowPerspectiveChange?: boolean;
          run: (
            prev: WorldState
          ) => { world: WorldState; audioCue: EncounterAudioCue; changed?: boolean } | null;
        }>,
        sequenceOptions?: { allowPerspectiveChange?: boolean }
      ) => {
        const reduced = world.reducedMotion;
        let elapsed = 0;
        steps.forEach((step, idx) => {
          const opts = {
            allowPerspectiveChange:
              step.allowPerspectiveChange ?? sequenceOptions?.allowPerspectiveChange ?? false,
          };
          if (idx === 0 && step.delayMs === 0) {
            applyStep(step.run, opts);
            return;
          }
          elapsed += reduced
            ? step.reducedDelayMs ?? Math.min(80, step.delayMs)
            : step.delayMs;
          const cancel = experienceClock.setTimeout(() => {
            if (origin.runId !== assistedRunIdRef.current) return;
            applyStep(step.run, opts);
          }, elapsed);
          assistedHintCancelsRef.current.push(cancel);
        });
      };

      switch (actionId) {
        case 'assist_002_rotate_spoon': {
          const deflectPlan = planSpoonDeflectAngle002(world);
          const half1 = Number((deflectPlan.deltaDeg * 0.5).toFixed(2));
          const half2 = Number((deflectPlan.deltaDeg - half1).toFixed(2));
          scheduleSteps([
            { delayMs: 0, run: (prev) => rotateSpoonIn002(prev, half1) },
            { delayMs: 280, run: (prev) => rotateSpoonIn002(prev, half2) },
          ]);
          break;
        }
        case 'assist_002_filter_lamp': {
          // Configuration-sensitive planner (Part II — Items 6–9): uses evaluateLightReflectionStudy002
          // as sole authority and prefers minimal intervention before confirming after the real hold interval.
          const plan = planOpticalAssist002(world);
          if (plan.tier === 'already_settled') {
            break;
          }
          const steps002: Array<{
            delayMs: number;
            reducedDelayMs?: number;
            run: (
              prev: WorldState
            ) => { world: WorldState; audioCue: EncounterAudioCue; changed?: boolean } | null;
          }> = [];

          if (plan.tier !== 'already_sufficient') {
            if (plan.needsOverheadOn) {
              steps002.push({
                delayMs: 0,
                run: (prev) => ({
                  world: {
                    ...prev,
                    opticalControls: {
                      ...(prev.opticalControls ?? { overheadOn: true, clothOcclusion: 0 }),
                      overheadOn: true,
                    },
                    lastObservation:
                      'A luminária de teto volta a iluminar a mesa antes de o pano conter o excesso de luz.',
                  },
                  audioCue: 'none',
                  changed: true,
                }),
              });
            }

            if (plan.needsCandle) {
              steps002.push({
                delayMs: steps002.length > 0 ? 260 : 0,
                run: (prev) => {
                  cafeAudio.playMaterialTouch('wax');
                  return {
                    world: {
                      ...prev,
                      tableObjects: {
                        ...prev.tableObjects,
                        vela: { ...prev.tableObjects.vela, active: true },
                      },
                      lastObservation:
                        'A chama baixa da vela devolve calor rasante ao metal sobre o carvalho.',
                    },
                    audioCue: 'none',
                    changed: true,
                  };
                },
              });
            }

            if (plan.targetSpoonPos) {
              const startX = world.tableObjects.colher.x;
              const startY = world.tableObjects.colher.y;
              const midX = Math.round(startX + (plan.targetSpoonPos.x - startX) * 0.5);
              const midY = Math.round(startY + (plan.targetSpoonPos.y - startY) * 0.5);
              const finalPos = plan.targetSpoonPos;
              steps002.push(
                {
                  delayMs: steps002.length > 0 ? 280 : 0,
                  run: (prev) => moveSpoonIn002(prev, midX, midY),
                },
                {
                  delayMs: 260,
                  run: (prev) => moveSpoonIn002(prev, finalPos.x, finalPos.y),
                }
              );
            }

            if (
              plan.targetSpoonAngle !== null &&
              Math.abs(plan.targetSpoonDeltaDeg) >= 0.5
            ) {
              const half1 = Number((plan.targetSpoonDeltaDeg * 0.5).toFixed(2));
              const half2 = Number((plan.targetSpoonDeltaDeg - half1).toFixed(2));
              steps002.push(
                {
                  delayMs: steps002.length > 0 ? 280 : 0,
                  run: (prev) => rotateSpoonIn002(prev, half1),
                },
                {
                  delayMs: 260,
                  run: (prev) => rotateSpoonIn002(prev, half2),
                }
              );
            }

            if (plan.targetClothCoverage !== null) {
              const curCov =
                typeof world.encounter002.clothCoverage === 'number'
                  ? world.encounter002.clothCoverage
                  : world.encounter002.clothOnLamp
                    ? 0.65
                    : 0;
              const targetCov = plan.targetClothCoverage;
              if (Math.abs(targetCov - curCov) >= 0.14) {
                const midCov = Number((curCov + (targetCov - curCov) * 0.52).toFixed(3));
                steps002.push(
                  {
                    delayMs: steps002.length > 0 ? 300 : 0,
                    run: (prev) => setClothCoverageIn002(prev, midCov),
                  },
                  {
                    delayMs: 300,
                    run: (prev) => setClothCoverageIn002(prev, targetCov),
                  }
                );
              } else {
                steps002.push({
                  delayMs: steps002.length > 0 ? 280 : 0,
                  run: (prev) => setClothCoverageIn002(prev, targetCov),
                });
              }
            }
          }

          // Respect real optical stability interval before confirming discovery (680ms / 260ms reduced)
          steps002.push({
            delayMs: CUP002_LEGIBLE_HOLD_MS,
            reducedDelayMs: 260,
            run: (prev) => confirmOpticalDiscoveryIn002(prev),
          });
          scheduleSteps(steps002);
          break;
        }
        case 'assist_003_erase_board':
          applyStep((prev) => advanceEncounter003(prev, 'apagar_quadro_003'));
          break;
        case 'assist_003_pull_cork':
          scheduleSteps([
            { delayMs: 0, run: (prev) => rotateJarIn003(prev, 28) },
            { delayMs: 320, run: (prev) => pullCorkIn003(prev, { allowStepAdvance: true }) },
          ]);
          break;
        case 'assist_003_touch_crack':
          applyStep((prev) => touchCrackIn003(prev));
          break;
        case 'assist_004_inspect_second_cup':
          applyStep((prev) => inspectSecondCupIn004(prev));
          break;
        case 'assist_004_align_cups': {
          const calcTarget = (prev: WorldState) => {
            const p = prev.tableObjects.xicara;
            const preferredRight = p.x + CUP004_MIN_SEPARATION_DIST + 12;
            const targetX =
              preferredRight <= 840
                ? preferredRight
                : Math.max(190, p.x - CUP004_MIN_SEPARATION_DIST - 12);
            return { x: targetX, y: p.y };
          };
          const needsCoffeeSurface = (world.tableObjects.xicara.fill ?? 0) < 0.14;
          const steps004: Array<{
            delayMs: number;
            run: (
              prev: WorldState
            ) => { world: WorldState; audioCue: EncounterAudioCue; changed?: boolean } | null;
          }> = [];
          if (needsCoffeeSurface) {
            steps004.push({
              delayMs: 0,
              run: (prev) => refillCoffeeInPortal1Morning(prev),
            });
          }
          steps004.push(
            {
              delayMs: needsCoffeeSurface ? 360 : 0,
              run: (prev) => {
                const cur = prev.encounter004.secondCupPos ?? { x: 645, y: 455 };
                const t = calcTarget(prev);
                return moveSecondCupIn004(
                  prev,
                  Math.round(cur.x + (t.x - cur.x) * 0.45),
                  Math.round(cur.y + (t.y - cur.y) * 0.45),
                  { surfaceStillness: 0.5 }
                );
              },
            },
            {
              delayMs: 280,
              run: (prev) => {
                const cur = prev.encounter004.secondCupPos ?? { x: 645, y: 455 };
                const t = calcTarget(prev);
                return moveSecondCupIn004(
                  prev,
                  Math.round(cur.x + (t.x - cur.x) * 0.72),
                  Math.round(cur.y + (t.y - cur.y) * 0.72),
                  { surfaceStillness: 0.5 }
                );
              },
            },
            {
              delayMs: 300,
              run: (prev) => {
                const t = calcTarget(prev);
                return moveSecondCupIn004(prev, t.x, t.y, {
                  allowStepAdvance: true,
                  surfaceStillness: 1,
                });
              },
            }
          );
          scheduleSteps(steps004);
          break;
        }
        case 'assist_006_rotate_cup': {
          // Perspective-aware porcelain assist (Part III — Items 12–16):
          // prefers rotation at current tabletop spot; only repositions to nearest valid oak spot
          // in a distinct Act 1 before rotating in Act 2 when current position cannot comfortably reveal the surface.
          const plan006 = planCup006PorcelainAssist(world.encounter006);
          const steps006: Array<{
            delayMs: number;
            run: (
              prev: WorldState
            ) => { world: WorldState; audioCue: EncounterAudioCue; changed?: boolean } | null;
          }> = [];

          if (plan006.needsReposition) {
            const midX = Number(
              (plan006.startPos.x + (plan006.targetPos.x - plan006.startPos.x) * 0.5).toFixed(1)
            );
            const midY = Number(
              (plan006.startPos.y + (plan006.targetPos.y - plan006.startPos.y) * 0.5).toFixed(1)
            );
            steps006.push(
              {
                delayMs: 0,
                run: (prev) => moveContrastCupIn006(prev, midX, midY),
              },
              {
                delayMs: 280,
                run: (prev) =>
                  moveContrastCupIn006(prev, plan006.targetPos.x, plan006.targetPos.y),
              }
            );
          }

          const hasRotation = Math.abs(plan006.angleDeltaDeg) >= 1;
          if (hasRotation || steps006.length === 0) {
            const half1 = Number((plan006.angleDeltaDeg * 0.5).toFixed(2));
            const half2 = Number((plan006.angleDeltaDeg - half1).toFixed(2));
            steps006.push(
              {
                delayMs: steps006.length > 0 ? 340 : 0,
                run: (prev) => rotateContrastCupIn006(prev, half1),
              },
              {
                delayMs: 280,
                run: (prev) => rotateContrastCupIn006(prev, half2),
              }
            );
          }

          scheduleSteps(steps006);
          break;
        }
        case 'assist_006_orient_mirror': {
          // Real two-axis articulated adjustment: step 1 swivels brass base toward viewer, step 2 tilts oval frame down
          scheduleSteps([
            {
              delayMs: 0,
              run: (prev) =>
                adjustMirrorAxesIn006(prev, { targetYawDeg: MIRROR006_TARGET_YAW_DEG }),
            },
            {
              delayMs: 320,
              run: (prev) =>
                adjustMirrorAxesIn006(prev, { targetPitchDeg: MIRROR006_TARGET_PITCH_DEG }),
            },
          ]);
          break;
        }
        case 'assist_006_hold_cup':
          applyStep((prev) => holdWarmCupIn006(prev));
          break;
        case 'assist_007_remove_lid':
          scheduleSteps([
            {
              delayMs: 0,
              run: (prev) => {
                const cup = prev.tableObjects.xicara;
                return moveBlackLidIn007(prev, cup.x + 68, cup.y - 18, { allowStepAdvance: false });
              },
            },
            {
              delayMs: 320,
              run: (prev) => {
                const cup = prev.tableObjects.xicara;
                return moveBlackLidIn007(prev, Math.min(820, cup.x + 155), cup.y + 12, {
                  allowStepAdvance: true,
                });
              },
            },
          ]);
          break;
        case 'assist_007_approach_door': {
          const curStage =
            world.encounter007.spatialStage ??
            (world.encounter007.spatialZone === 'cellar_threshold' ? 'cellar_threshold' : 'table');
          if (curStage === 'table') {
            scheduleSteps(
              [
                { delayMs: 0, run: (prev) => stepSpatialStageIn007(prev, 'hall_mid') },
                { delayMs: 520, run: (prev) => stepSpatialStageIn007(prev, 'cellar_threshold') },
              ],
              { allowPerspectiveChange: true }
            );
          } else {
            applyStep((prev) => stepSpatialStageIn007(prev, 'cellar_threshold'), {
              allowPerspectiveChange: true,
            });
          }
          break;
        }
        case 'assist_007_test_latch':
          // Real two-circuit observation demonstration: engage key -> align witness at 32.5° -> slide cover open -> turn to 65° to witness batente stop
          scheduleSteps([
            { delayMs: 0, run: (prev) => touchRustyKeyIn007(prev) },
            { delayMs: 240, run: (prev) => updateContainmentLockIn007(prev, { type: 'engage_key' }) },
            {
              delayMs: 560,
              run: (prev) => updateContainmentLockIn007(prev, { type: 'turn_key', angleDeg: 32.5 }),
            },
            {
              delayMs: 960,
              run: (prev) => updateContainmentLockIn007(prev, { type: 'slide_cover', slidePx: 133 }),
            },
            {
              delayMs: 1380,
              run: (prev) => updateContainmentLockIn007(prev, { type: 'turn_key', angleDeg: 65 }),
            },
          ]);
          break;
        case 'assist_011_place_bowl_cloth':
          scheduleSteps([
            { delayMs: 0, run: (prev) => placeWaterBowlIn011(prev, { x: 66, y: 78 }) },
            { delayMs: 360, run: (prev) => placeCleanClothIn011(prev, { x: 54, y: 80 }) },
          ]);
          break;
        case 'assist_011_give_space':
          applyStep((prev) => stepBackAndGiveSpaceIn011(prev), { allowPerspectiveChange: true });
          break;
        case 'assist_012_move_cup_to_salt':
          applyStep((prev) => moveCupToSaltBoundaryIn012(prev, SALT_BOUNDARY_X_012, { staged: true }));
          break;
        case 'assist_015_test_tension':
          scheduleSteps([
            { delayMs: 0, run: (prev) => testCupCordTensionIn015(prev, { x: 28, y: 64 }) },
            { delayMs: 300, run: (prev) => testCupCordTensionIn015(prev, { x: 18, y: 72 }) },
          ]);
          break;
        case 'assist_015_cut_cord':
          scheduleSteps([
            {
              delayMs: 0,
              run: (prev) => {
                const geo = computeCordGeometry015(prev.encounter015);
                const targetCenter = getKnifeCenterForBladePoint015(
                  {
                    x: geo.curveMidpoint.x + 6.5,
                    y: geo.curveMidpoint.y - 4.5,
                  },
                  {
                    angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
                    scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
                  }
                );
                return {
                  world: {
                    ...prev,
                    encounter015: {
                      ...prev.encounter015,
                      knifePos: targetCenter,
                      knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
                      knifeAssistedCutting: true,
                    },
                  },
                  audioCue: 'none',
                  changed: true,
                };
              },
            },
            {
              delayMs: 260,
              run: (prev) => {
                const geo = computeCordGeometry015(prev.encounter015);
                const exactContactCenter = getKnifeCenterForBladePoint015(geo.curveMidpoint, {
                  angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
                  scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
                });
                return {
                  world: {
                    ...prev,
                    encounter015: {
                      ...prev.encounter015,
                      knifePos: exactContactCenter,
                      knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
                      knifeAssistedCutting: true,
                    },
                  },
                  audioCue: 'none',
                  changed: true,
                };
              },
            },
            {
              delayMs: 280,
              run: (prev) => {
                const geo = computeCordGeometry015(prev.encounter015);
                const exactContactCenter = getKnifeCenterForBladePoint015(geo.curveMidpoint, {
                  angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
                  scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
                });
                const cutRes = cutCordWithCleanKnifeIn015(prev, 'player', exactContactCenter);
                return {
                  ...cutRes,
                  world: {
                    ...cutRes.world,
                    encounter015: {
                      ...cutRes.world.encounter015,
                      knifeAssistedCutting: false,
                      knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.restAngleDeg,
                    },
                  },
                };
              },
            },
          ]);
          break;
        case 'assist_015_move_cup_free':
          applyStep((prev) => moveCupFreelyAfterCutIn015(prev, { x: 24, y: 68 }));
          break;
        case 'assist_016_light_lantern':
          applyStep((prev) => lightLanternIn016(prev));
          break;
        case 'assist_016_illuminate_steps': {
          const activeView = world.encounter016.descentView ?? 'door_threshold';
          const stepTarget = getStepTargetForView016(activeView);
          scheduleSteps([
            {
              delayMs: 0,
              run: (prev) => {
                const lx = prev.encounter016.lanternX ?? 34;
                const ly = prev.encounter016.lanternY ?? 48;
                return moveLanternBeamIn016(
                  prev,
                  Math.round(lx + (stepTarget.x - lx) * 0.5),
                  Math.round(ly + (stepTarget.y - ly) * 0.5)
                );
              },
            },
            {
              delayMs: 280,
              run: (prev) => moveLanternBeamIn016(prev, stepTarget.x, stepTarget.y),
            },
          ]);
          break;
        }
        case 'assist_016_illuminate_shelf': {
          const shelfItem = SHELF_ITEM_POSITIONS_016.frasco_medo;
          const target = solveLanternPositionForFlameTarget016(shelfItem.x, shelfItem.y);
          scheduleSteps([
            {
              delayMs: 0,
              run: (prev) => {
                const lx = prev.encounter016.lanternX ?? 34;
                const ly = prev.encounter016.lanternY ?? 48;
                return moveLanternBeamIn016(
                  prev,
                  Math.round(lx + (target.x - lx) * 0.52),
                  Math.round(ly + (target.y - ly) * 0.52)
                );
              },
            },
            {
              delayMs: 280,
              run: (prev) => moveLanternBeamIn016(prev, target.x, target.y),
            },
            {
              delayMs: 320,
              run: (prev) => inspectCellarShelfItemIn016(prev, 'frasco_medo'),
            },
          ]);
          break;
        }
        default:
          break;
      }
    },
    [
      clearAssistedHintSequence,
      world.reducedMotion,
      world.dramaturgia.activeEpisodeId,
      world.perspective,
      world.visit.phase,
      world.encounter006,
      world.encounter007.spatialStage,
      world.encounter007.spatialZone,
      world.encounter016.descentView,
      world.tableObjects.vela.active,
    ]
  );

  const handleStartSugarAction013 = useCallback((spoonPos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = startSugarActionIn013(prev, spoonPos);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleRingBrassBell013 = useCallback((liveSpoonPos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = ringBrassBellIn013(prev, liveSpoonPos);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleChooseSugarAfterNo013 = useCallback(
    (decision: 'set_down' | 'used_later', finalSpoonPos?: { x: number; y: number }) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = chooseSugarAfterNoIn013(prev, decision, finalSpoonPos);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleTestCupCordTension015 = useCallback((dragPos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = testCupCordTensionIn015(prev, dragPos);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleCutCord015 = useCallback(
    (
      actor: 'player' | 'bode',
      knifePos?: { x: number; y: number },
      options?: { accessibleShortcut?: boolean }
    ) => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = cutCordWithCleanKnifeIn015(prev, actor, knifePos, options);
        if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleFinishBodeKnifeCleanup015 = useCallback(() => {
    setWorld((prev) => {
      const res = finishBodeKnifeCleanupIn015(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleMoveCupFreely015 = useCallback((targetPos?: { x: number; y: number }) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveCupFreelyAfterCutIn015(prev, targetPos);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleLightLantern016 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = lightLanternIn016(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleSetCellarDescentView016 = useCallback(
    (view: 'table' | 'door_threshold' | 'cellar_steps') => {
      clearAssistedHintSequence();
      setWorld((prev) => {
        const res = setCellarDescentViewIn016(prev, view);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    [clearAssistedHintSequence]
  );

  const handleMoveLanternBeam016 = useCallback((x: number, y: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveLanternBeamIn016(prev, x, y);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleInspectShelfItem016 = useCallback((item: CellarShelfItemId016) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = inspectCellarShelfItemIn016(prev, item);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleMoveTableObject017 = useCallback((obj: Portal1ObjectId017, x: number, y: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = moveTableObjectIn017(prev, obj, x, y);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleRotateMarkedCup017 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = rotateMarkedCupIn017(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  const handleInspectSmallChair017 = useCallback(() => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const res = inspectSmallChairIn017(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, [clearAssistedHintSequence]);

  // Unified executable Scene Engine dispatcher (for episodes 011..036 & optional companion)
  const handleSceneAction = useCallback((episodeId: EpisodeId, actionId: string, payload?: unknown) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      const result = executeSceneAction(prev, episodeId, actionId, payload);
      if (result.sensory?.audio) {
        cafeAudio.playSceneCue(result.sensory.audio);
      }
      return result.world;
    });
  }, [clearAssistedHintSequence]);

  // Explicit visit conclusion -> next morning transition (001–010 MUST always go through unified Farewell -> Interval!)
  const handleAdvanceCampaignEpisode = useCallback(() => {
    clearAssistedHintSequence();
    const activeId = world.dramaturgia.activeEpisodeId;
    if (!isSandbox && requiresVisitDepartureCycle(activeId)) {
      handleDepartVisit();
      return;
    }
    cancelActiveBodeCoffeeService(true);
    cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
    cafeAudio.playThresholdEntry();
    setFreeCafeExplore(false);
    setWorld((prev) => {
      const next = advanceCampaignToNextEpisode(prev);
      if (next !== prev) {
        sceneEntrySnapshotRef.current = cloneWorldState(next);
        lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
      }
      return next;
    });
  }, [isSandbox, world.dramaturgia.activeEpisodeId, handleDepartVisit, cancelActiveBodeCoffeeService, clearAssistedHintSequence]);

  const handleMoveObject = useCallback((id: TableObjectId, x: number, y: number) => {
    clearAssistedHintSequence();
    setWorld((prev) => {
      if (id === 'xicara' && prev.bodeCoffeeService?.active) {
        return prev;
      }
      const target = prev.tableObjects[id];
      const movedObjs = moveTableObject(prev.tableObjects, id, x, y);
      const nextTarget = movedObjs[id];

      const nextRings =
        id === 'xicara' &&
        target.fill > 0.3 &&
        Math.hypot(target.x - nextTarget.x, target.y - nextTarget.y) > 28
          ? [...prev.coffeeRings.slice(-5), { x: target.x, y: target.y, opacity: 0.16 }]
          : prev.coffeeRings;

      const prevMoved = prev.dramaturgia.sceneRuntime.movedObjectsInScene;
      const movedList = prevMoved.includes(id) ? prevMoved : [...prevMoved, id];

      const updated: WorldState = {
        ...prev,
        coffeeRings: nextRings,
        tableObjects: movedObjs,
        dramaturgia: {
          ...prev.dramaturgia,
          sceneRuntime: {
            ...prev.dramaturgia.sceneRuntime,
            movedObjectsInScene: movedList,
          },
        },
      };

      const synced = syncScene002FromTable(updated);
      if (synced?.sensory?.audio) {
        cafeAudio.playSceneCue(synced.sensory.audio);
      }
      return synced ? synced.world : updated;
    });
  }, []);

  const handleRotateObject = useCallback((id: TableObjectId, deltaDeg: number) => {
    setWorld((prev) => {
      const target = prev.tableObjects[id];
      const prevRot = prev.dramaturgia.sceneRuntime.rotatedObjectsInScene;
      const rotList = prevRot.includes(id) ? prevRot : [...prevRot, id];
      const updated: WorldState = {
        ...prev,
        tableObjects: {
          ...prev.tableObjects,
          [id]: { ...target, angle: normalizeAngle(target.angle + deltaDeg) },
        },
        dramaturgia: {
          ...prev.dramaturgia,
          sceneRuntime: {
            ...prev.dramaturgia.sceneRuntime,
            rotatedObjectsInScene: rotList,
          },
        },
      };
      const synced002 = syncScene002FromTable(updated);
      if (synced002?.sensory?.audio) {
        cafeAudio.playSceneCue(synced002.sensory.audio);
      }
      const after002 = synced002 ? synced002.world : updated;
      const synced014 = syncScene014FromTable(after002);
      if (synced014?.sensory?.audio) {
        cafeAudio.playSceneCue(synced014.sensory.audio);
      }
      return synced014 ? synced014.world : after002;
    });
  }, []);

  const handleToggleActive = useCallback((id: TableObjectId) => {
    setWorld((prev) => {
      const target = prev.tableObjects[id];
      const nextActive = !target.active;
      const obs =
        id === 'vela'
          ? nextActive
            ? 'A chama volta a aquecer a madeira; as sombras comuns retornam.'
            : 'A chama se apaga. Na penumbra, a segunda sombra da colher permanece imóvel.'
          : id === 'pano'
            ? nextActive
              ? 'O pano bordô estendido agora forma uma barreira ampla contra luz e vapor.'
              : 'O pano bordô retorna dobrado sobre a madeira.'
            : prev.lastObservation;

      let updated: WorldState = {
        ...prev,
        lastObservation: obs,
        tableObjects: {
          ...prev.tableObjects,
          [id]: { ...target, active: nextActive },
        },
        dramaturgia:
          id === 'pano' && nextActive && prev.dramaturgia.activeEpisodeId === '022'
            ? { ...prev.dramaturgia, napkinUnfolded: true }
            : prev.dramaturgia,
      };

      if (id === 'pano' && nextActive && prev.dramaturgia.activeEpisodeId === '022') {
        updated = concludeEpisode(updated, '022', { outcomeMode: 'realized' });
      }

      const synced = syncScene002FromTable(updated);
      if (synced?.sensory?.audio) {
        cafeAudio.playSceneCue(synced.sensory.audio);
      }
      return synced ? synced.world : updated;
    });
  }, []);

  const handlePourTarget = useCallback((targetId: 'xicara' | 'planta') => {
    setWorld((prev) => {
      const res = pourFromBule(prev.tableObjects, targetId);
      return {
        ...prev,
        lastObservation: res.message,
        tableObjects: res.objects,
      };
    });
  }, []);

  const handleRefillBule = useCallback(() => {
    setWorld((prev) => ({
      ...prev,
      lastObservation: 'O bule de cobre foi reabastecido com água fumegante na bancada.',
      tableObjects: refillBule(prev.tableObjects, 0.98),
    }));
  }, []);

  const handleRegisterManifestation = useCallback((id: ManifestationId) => {
    const info = MANIFESTATION_CATALOG[id];
    setWorld((prev) => {
      const exists = prev.journalEntries.some((e) => e.id === id);
      const nextEntries = exists
        ? prev.journalEntries
        : [
            {
              id,
              title: info.title,
              family: info.family,
              note: info.journalNote,
              discoveredAt: Date.now(),
            },
            ...prev.journalEntries,
          ];

      return {
        ...prev,
        journalEntries: nextEntries,
        lastObservation: `Registrado no Caderno do Porão: ${info.title}.`,
        tableObjects: {
          ...prev.tableObjects,
          papel: {
            ...prev.tableObjects.papel,
            inscribedId: id,
          },
        },
      };
    });
  }, []);

  const handleNoticeManifestation = useCallback((id: ManifestationId) => {
    const info = MANIFESTATION_CATALOG[id];
    setWorld((prev) => ({
      ...prev,
      lastObservation: info.hint,
    }));
  }, []);

  const limiarResonance = useMemo(() => {
    if (!world.limiarMirrorAwakened) return 0;
    const diff = Math.abs((((world.limiarResonanceAngle - 180) % 360) + 540) % 360 - 180);
    return Math.max(0, 1 - diff / 90);
  }, [world.limiarMirrorAwakened, world.limiarResonanceAngle]);

  // Organic completion check guarded strictly by active-scene entry baselines, using unified concludeEpisode
  // For seated encounters 001–010 and 014, each morning's own dramatic closure owns conclusion —
  // standalone material exploration NEVER auto-concludes!
  useEffect(() => {
    if (screen !== 'playing') return;
    if (world.dramaturgia.sceneRuntime.contemplativeActive) return;
    const activeId = world.dramaturgia.activeEpisodeId;
    if (
      activeId === '001' ||
      activeId === '002' ||
      activeId === '003' ||
      isPortal1MorningId(activeId) ||
      isPortal1LateMorningId(activeId) ||
      activeId === '014' ||
      activeId === 'ruptura_1'
    ) {
      return;
    }
    if (world.dramaturgia.completedEpisodes.includes(activeId)) return;
    const snap = evaluateTableSimulation(world.tableObjects, limiarResonance);
    if (isEpisodeSatisfiedByWorld(activeId, world, snap)) {
      cafeAudio.playManifestationChime();
      setWorld((prev) => concludeEpisode(prev, activeId, { outcomeMode: 'realized' }));
    }
  }, [screen, world, limiarResonance]);

  // Shared contemplative world time tick: cools coffee gently across BOTH frontal encounter and Mesa Viva,
  // and freezes cleanly whenever Pause / Caderno / PortalMap / UltimoGole / Options / SaveLoad overlay is active.
  useEffect(() => {
    const isPausedOrOverlay =
      screen !== 'playing' ||
      isPaused ||
      optionsOpen ||
      saveLoadMode !== null ||
      journalOpen ||
      personalStorageOpen ||
      activeAnatomiaId !== null ||
      portalMapOpen ||
      ultimoGoleEpisode !== null;
    if (isPausedOrOverlay) return;
    if (world.perspective === 'mesa') return;
    const cancel = experienceClock.setInterval(() => {
      setWorld((prev) => stepEncounterWorldTime(prev, 1, limiarResonance));
    }, 1000);
    return () => cancel();
  }, [
    screen,
    isPaused,
    optionsOpen,
    saveLoadMode,
    journalOpen,
    personalStorageOpen,
    activeAnatomiaId,
    portalMapOpen,
    ultimoGoleEpisode,
    world.perspective,
    limiarResonance,
  ]);

  // Isolated Sandbox jump from PortalMapModal (NEVER corrupts or overwrites saved campaign)
  const handleJumpToEpisodeSandbox = useCallback(
    (episodeId: EpisodeId) => {
      const coordinator = getBodeCoordinator();
      const isSeated =
        episodeId === '001' ||
        episodeId === '002' ||
        episodeId === '003' ||
        isPortal1MorningId(episodeId) ||
        episodeId === '014';
      cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
      cafeAudio.playMaterialTouch('paper');
      setPortalMapOpen(false);
      setFreeCafeExplore(!isSeated);
      setWorld((prev) => {
        const normalizedPrev = coordinator.cancelAndNormalizeWorld(prev, true);
        const session = createIsolatedRevisitSession(
          sandboxCampaignBackup ?? normalizedPrev,
          episodeId
        );
        if (!sandboxCampaignBackup) {
          setSandboxCampaignBackup(session.campaignBackup);
        }
        sceneEntrySnapshotRef.current = cloneWorldState(session.revisitWorld);
        lastTrackedEpisodeRef.current = session.revisitWorld.dramaturgia.activeEpisodeId;
        return session.revisitWorld;
      });
    },
    [sandboxCampaignBackup, getBodeCoordinator]
  );

  // Campaign progression jump from Optional Companion Aid:
  // On 001, 002, 003 this routes strictly into the shared farewell -> interval -> return visit lifecycle.
  // On 004+ and rupturas, preserves direct progression cleanly.
  const handleAdvanceFromAid = useCallback((episodeId: EpisodeId) => {
    setWorld((prev) => {
      const routed = routeCompanionAdvance(prev, episodeId);
      if (routed.rejected) {
        return prev;
      }
      cafeAudio.playMaterialTouch('paper');
      if (routed.routedToVisitFlow) {
        setFreeCafeExplore(false);
        return routed.world;
      }
      setFreeCafeExplore(episodeId !== '001');
      sceneEntrySnapshotRef.current = cloneWorldState(routed.world);
      lastTrackedEpisodeRef.current = routed.world.dramaturgia.activeEpisodeId;
      return routed.world;
    });
  }, []);

  const handleExitSandbox = useCallback(() => {
    if (!sandboxCampaignBackup) return;
    cancelActiveBodeCoffeeService(true);
    cafeAudio.playMaterialTouch('paper');
    const restored = applySettingsToWorld(
      exitIsolatedRevisitSession(sandboxCampaignBackup, world),
      settings
    );
    setWorld(restored);
    lastSavedWorldRef.current = restored;
    sceneEntrySnapshotRef.current = cloneWorldState(restored);
    lastTrackedEpisodeRef.current = restored.dramaturgia.activeEpisodeId;
    setSandboxCampaignBackup(null);
    setFreeCafeExplore(false);
    setPortalMapOpen(false);
    setPersonalStorageOpen(false);
    setActiveAnatomiaId(null);
    setIsPaused(false);
    setScreen('playing');
  }, [sandboxCampaignBackup, world, settings, cancelActiveBodeCoffeeService]);

  // Item 15: Restart material scene experience while preserving ALL personal writings, drafts, drawings, letters, seals & deletions!
  const handleRestartCurrentScene = useCallback(() => {
    clearAssistedHintSequence();
    cancelActiveBodeCoffeeService(true);
    cafeAudio.playMaterialTouch('paper');
    const snapshot = applySettingsToWorld(
      restartCurrentScenePreservingPersonalHistory(sceneEntrySnapshotRef.current, worldRef.current),
      settings
    );
    setWorld(snapshot);
    setFreeCafeExplore(false);
    setIsPaused(false);
    setPauseLeaveTarget(null);
    setScreen('playing');
  }, [settings, cancelActiveBodeCoffeeService, clearAssistedHintSequence]);

  const handleReturnToMainMenu = useCallback(
    (saveFirst: boolean) => {
      cancelPendingAutosave();
      clearAssistedHintSequence();
      const coordinator = getBodeCoordinator();
      const binding = boundSessionRef.current;
      if (
        saveFirst &&
        !isSandbox &&
        binding &&
        !slotConflictRef.current &&
        storageAvailable &&
        (screen === 'playing' || screen === 'interval')
      ) {
        const snapshotToSave = coordinator.prepareCleanSnapshotForSave(world);
        const ok = persistWorldToSlot(snapshotToSave, binding.slotId);
        if (!ok) {
          setPauseLeaveTarget(null);
          return;
        }
        coordinator.cancelActiveAndNormalizeLive(true);
      } else {
        coordinator.cancelActiveAndNormalizeLive(true);
        if (isSandbox && sandboxCampaignBackup) {
          const restored = applySettingsToWorld(
            exitIsolatedRevisitSession(sandboxCampaignBackup, world),
            settings
          );
          setWorld(restored);
          lastSavedWorldRef.current = restored;
          setSandboxCampaignBackup(null);
        }
      }
      setJournalOpen(false);
      setPersonalStorageOpen(false);
      setActiveAnatomiaId(null);
      setPortalMapOpen(false);
      setUltimoGoleEpisode(null);
      setIsPaused(false);
      setPauseLeaveTarget(null);
      setOptionsOpen(false);
      setFullSlotsForNewGame(false);
      setSaveLoadMode(null);
      refreshSlotInventory();
      setScreen('title');
    },
    [
      cancelPendingAutosave,
      clearAssistedHintSequence,
      isSandbox,
      storageAvailable,
      screen,
      persistWorldToSlot,
      world,
      sandboxCampaignBackup,
      settings,
      getBodeCoordinator,
      refreshSlotInventory,
    ]
  );

  const handleExitGame = useCallback(
    (saveFirst: boolean) => {
      cancelPendingAutosave();
      const coordinator = getBodeCoordinator();
      const binding = boundSessionRef.current;
      if (
        saveFirst &&
        !isSandbox &&
        binding &&
        !slotConflictRef.current &&
        storageAvailable &&
        (screen === 'playing' || screen === 'interval')
      ) {
        const snapshotToSave = coordinator.prepareCleanSnapshotForSave(world);
        const ok = persistWorldToSlot(snapshotToSave, binding.slotId);
        if (!ok) {
          setPauseLeaveTarget(null);
          return;
        }
        coordinator.cancelActiveAndNormalizeLive(true);
      } else {
        coordinator.cancelActiveAndNormalizeLive(true);
        if (isSandbox && sandboxCampaignBackup) {
          const restored = applySettingsToWorld(
            exitIsolatedRevisitSession(sandboxCampaignBackup, world),
            settings
          );
          setWorld(restored);
          lastSavedWorldRef.current = restored;
          setSandboxCampaignBackup(null);
        }
      }
      const exitRes = requestApplicationExit();
      if (!exitRes.exitedHost) {
        setJournalOpen(false);
        setPersonalStorageOpen(false);
        setActiveAnatomiaId(null);
        setPortalMapOpen(false);
        setUltimoGoleEpisode(null);
        setIsPaused(false);
        setPauseLeaveTarget(null);
        setOptionsOpen(false);
        setFullSlotsForNewGame(false);
        setSaveLoadMode(null);
        refreshSlotInventory();
        setScreen('title');
        setExitFarewellOpen(true);
      }
    },
    [
      cancelPendingAutosave,
      isSandbox,
      storageAvailable,
      screen,
      persistWorldToSlot,
      world,
      sandboxCampaignBackup,
      settings,
      getBodeCoordinator,
      refreshSlotInventory,
    ]
  );

  const handleUltimoGoleDraftChange = useCallback(
    (episodeId: UltimoGoleEpisodeId, patch: Partial<UltimoGoleDraftMap>) => {
      const payload = patch[episodeId];
      if (!payload) return;
      setWorld((prev) => setUltimoGoleDraft(prev, episodeId, payload as never));
    },
    []
  );

  const handleUltimoGoleDraftSaved = useCallback((episodeId: UltimoGoleEpisodeId) => {
    setWorld((prev) => clearUltimoGoleDraft(prev, episodeId));
  }, []);

  const handleDiscardUltimoGoleDraft = useCallback((episodeId: UltimoGoleEpisodeId) => {
    setWorld((prev) => discardUltimoGoleDraft(prev, episodeId));
  }, []);

  const handleEpisodeAction = useCallback(
    (
      episodeId: EpisodeId,
      mode:
        | 'primary'
        | 'secondary'
        | 'observe'
        | 'rule'
        | 'ruptura1_uncover'
        | 'ruptura1_approach'
        | 'ruptura1_confirm_manifest'
        | 'ruptura1_clear_object'
        | 'ruptura1_object'
        | 'ruptura1_seal'
        | 'ruptura1_conclude'
        | 'thermometer',
      payload?: string | number
    ) => {
      if (episodeId === 'ruptura_1') {
        // Ruptura I cues (cloth peel, vestige settle, mirror manifestation, seal) are triggered once in LimiarView
      } else if (episodeId === '013' || episodeId === '035') {
        cafeAudio.playDoorBell();
      } else if (episodeId === '008' || episodeId === '020') {
        cafeAudio.playPour();
      } else if (episodeId === '015') {
        cafeAudio.playMaterialTouch('silver');
      } else {
        cafeAudio.playManifestationChime();
      }
      setWorld((prev) => applyEpisodeAction(prev, episodeId, mode, payload, { isSandbox }));
    },
    [isSandbox]
  );

  const handleCompleteSteamFormation = useCallback(() => {
    setWorld((prev) => completeSteamStaircaseFormationInEncounter001(prev));
  }, []);

  const handleConfirmRuptura1Manifest = useCallback(() => {
    handleEpisodeAction('ruptura_1', 'ruptura1_confirm_manifest');
  }, [handleEpisodeAction]);

  const handleRecordReferenceReading = useCallback((episodeId: EpisodeId) => {
    cafeAudio.playMaterialTouch('paper');
    setWorld((prev) => recordReferenceReading(prev, episodeId));
  }, []);

  const handleStartContemplative = useCallback((episodeId: EpisodeId) => {
    setWorld((prev) => {
      const result = beginContemplativeScene(prev, episodeId);
      if (result.applied) {
        cafeAudio.playSceneCue(result.sensory?.audio ?? 'paper');
      }
      return result.world;
    });
  }, []);

  const handleAdvanceContemplative = useCallback(() => {
    const leavingArrival =
      screen === 'arrival' &&
      world.dramaturgia.activeEpisodeId === '001' &&
      world.encounter001.stepId === 'mov1_rua';
    setWorld((prev) => {
      const res = advanceContemplativeScene(prev);
      if (res.sensory?.audio) {
        cafeAudio.playSceneCue(res.sensory.audio);
      } else if (res.finished && prev.dramaturgia.activeEpisodeId !== '009') {
        cafeAudio.playSceneCue('manifestation');
      }
      if (prev.encounter001.stepId === 'mov1_rua' && res.world.encounter001.stepId !== 'mov1_rua') {
        sceneEntrySnapshotRef.current = cloneWorldState(res.world);
        lastTrackedEpisodeRef.current = res.world.dramaturgia.activeEpisodeId;
      }
      return res.world;
    });
    if (leavingArrival) {
      cafeAudio.setAcousticEnvironment('table');
      document.body.dataset.state = 'playing';
      setScreen('playing');
    }
  }, [screen, world.dramaturgia.activeEpisodeId, world.encounter001.stepId]);

  const handleCancelContemplative = useCallback(() => {
    cafeAudio.playMaterialTouch('paper');
    setWorld((prev) => cancelContemplativeScene(prev));
  }, []);

  const handleStepSimulation = useCallback(
    (dt: number) => {
      setWorld((prev) => {
        const nextObjs = stepTableSimulation(prev.tableObjects, dt, limiarResonance);
        if (nextObjs === prev.tableObjects) return prev;
        return { ...prev, tableObjects: nextObjs };
      });
    },
    [limiarResonance]
  );

  const handleSelectSavedRecipeForBancada = useCallback((drinkId: string) => {
    setWorld((prev) => selectSavedCoffeeRecipeForWorkshop(prev, drinkId).world);
  }, []);

  const handleOpenJar003 = useCallback(
    (jarId: JarId) => {
      handleSceneAction('003', 'open_jar_003', jarId);
    },
    [handleSceneAction]
  );

  const handleLabelMedo003 = useCallback(() => {
    handleSceneAction('003', 'label_medo_jar_003');
  }, [handleSceneAction]);

  const handleTouchCrack003 = useCallback(() => {
    handleSceneAction('003', 'touch_crack_003');
  }, [handleSceneAction]);

  const handleApplyDialogueEffect = useCallback(
    (effect: NonNullable<DialogueChoice['effect']>) => {
      setWorld((prev) => {
        switch (effect) {
          case 'receive_first_coffee': {
            const res = executeSceneAction(prev, '001', 'serve_first_coffee');
            if (res.sensory?.audio) cafeAudio.playSceneCue(res.sensory.audio);
            return res.world;
          }
          case 'discover_cellar_door': {
            const res = executeSceneAction(prev, '001', 'discover_cellar_door');
            if (res.sensory?.audio) cafeAudio.playSceneCue(res.sensory.audio);
            return res.world;
          }
          case 'serve_coffee_bode':
            cafeAudio.playMaterialTouch('ceramic');
            return { ...prev, servedBodeCount: prev.servedBodeCount + 1, hasMetBode: true };
          case 'serve_coffee_jardineira':
            cafeAudio.playMaterialTouch('ceramic');
            return { ...prev, servedJardineiraCount: prev.servedJardineiraCount + 1 };
          case 'show_ramo_jardineira':
            cafeAudio.playManifestationChime();
            return { ...prev, showedRamoToJardineira: true };
          case 'welcome_jardineira':
            return { ...prev, hasMetBode: true, jardineiraArrived: true };
          case 'open_limiar':
            return { ...prev, hasMetBode: true };
          case 'shift_cadeira':
            // Cadeira Pequena cannot be turned before Ruptura II
            return prev;
          case 'go_bancada':
            cafeAudio.playMaterialTouch('copper');
            return navigateToPerspective({ ...prev, hasMetBode: true }, 'bancada', { isSandbox });
          case 'go_mesa':
            cafeAudio.playMaterialTouch('copper');
            return navigateToPerspective({ ...prev, hasMetBode: true }, 'mesa', { isSandbox });
          case 'go_limiar':
            cafeAudio.playMaterialTouch('copper');
            return navigateToPerspective({ ...prev, hasMetBode: true }, 'limiar', { isSandbox });
          default:
            return prev;
        }
      });
    },
    [isSandbox]
  );

  // O Último Gole & Transformed Caderno do Porão local personal memory handlers (§2–§8)
  const handleUpsertWritingPage = useCallback(
    (page: {
      id?: string;
      title: string;
      episodeId?: UltimoGoleEpisodeId;
      promptLabels?: string[];
      promptValues?: string[];
      body: string;
      strokes?: InkStroke[];
    }) => {
      setWorld((prev) => upsertPersonalWritingPage(prev, page));
    },
    []
  );

  const handleFinalizeUltimoGoleWritingPage = useCallback(
    (page: {
      id?: string;
      title: string;
      episodeId?: UltimoGoleEpisodeId;
      promptLabels?: string[];
      promptValues?: string[];
      body: string;
      strokes?: InkStroke[];
    }) => {
      setWorld((prev) =>
        page.episodeId
          ? finalizeUltimoGoleWritingPage(prev, {
              ...page,
              episodeId: page.episodeId,
            })
          : upsertPersonalWritingPage(prev, page)
      );
    },
    []
  );

  const handleFinalizeTextualDraft = useCallback(
    (episodeId: UltimoGoleEpisodeId): string | null => {
      const res = finalizeTextualDraftToWritingPage(worldRef.current, episodeId);
      if (res.pageId && res.world !== worldRef.current) {
        cafeAudio.playPaperRustle();
        setWorld(res.world);
      }
      return res.pageId;
    },
    []
  );

  const handleCreateFreePage = useCallback(() => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => createFreeWritingPage(prev));
  }, []);

  const handleDeleteWritingPage = useCallback((pageId: string) => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => deletePersonalWritingPage(prev, pageId));
  }, []);

  const handleReorderWritingPage = useCallback((pageId: string, dir: 'up' | 'down') => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => reorderPersonalWritingPage(prev, pageId, dir));
  }, []);

  const handleSaveVestige = useCallback(
    (artifact: Omit<PersonalVestigeArtifact, 'createdAt' | 'updatedAt'>) => {
      setWorld((prev) => savePersonalVestige(prev, artifact));
    },
    []
  );

  const handleRelocateVestige = useCallback((artifactId: string, location: StorageLocationId) => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => relocatePersonalVestige(prev, artifactId, location));
  }, []);

  const handleDeleteVestige = useCallback((artifactId: string) => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => deletePersonalVestige(prev, artifactId));
  }, []);

  const handleSavePersonalJar003 = useCallback(
    (label: string, location: StorageLocationId, note: string) => {
      setWorld((prev) => savePersonalJar003(prev, label, location, note));
    },
    []
  );

  const handleSaveSealedLetter007 = useCallback(
    (paper: PaperSheetState, location: StorageLocationId) => {
      setWorld((prev) => saveSealedLetter007(prev, paper, location));
    },
    []
  );

  const handleReopenSealedLetter007 = useCallback(() => {
    setWorld((prev) => reopenSealedLetter007AtLimiar(prev));
  }, []);

  const handleSaveChairPlacement009 = useCallback((placement: ChairPlacement009) => {
    setWorld((prev) => saveChairPlacement009(prev, placement).world);
  }, []);

  const handleSaveDoorPaper010 = useCallback(
    (paper: PaperSheetState, location: StorageLocationId) => {
      setWorld((prev) => saveDoorPaper010(prev, paper, location));
    },
    []
  );

  const handleToggleSavedSilenceCard = useCallback((episodeId: UltimoGoleEpisodeId) => {
    cafeAudio.playPaperRustle();
    setWorld((prev) => toggleSavedSilenceCard(prev, episodeId));
  }, []);

  // Consolidated Material Object, Coffee Workshop, Correspondence, Creative Pieces & Anatomia handlers (§6–§14)
  const handleRelocateMaterialObject = useCallback(
    (objectId: string, location: StorageLocationId, spatialPos?: { x: number; y: number }) => {
      setWorld((prev) => relocatePersistentObject(prev, objectId, location, spatialPos));
    },
    []
  );

  const handleBreakLetterSeal = useCallback((letterId: string) => {
    setWorld((prev) => breakSealOnCorrespondence(prev, letterId));
  }, []);

  const handleCreateCorrespondence = useCallback(
    (input: {
      title: string;
      body: string;
      location: StorageLocationId;
      waxColor: WaxSealColor;
      sealed: boolean;
      foldLevel?: 0 | 1 | 2;
    }) => {
      setWorld((prev) => createPersonalCorrespondence(prev, input).world);
    },
    []
  );

  const handleUpdateCorrespondencePaper = useCallback(
    (
      letterId: string,
      action: 'fold' | 'unfold' | 'envelope' | 'seal',
      waxColor?: WaxSealColor
    ) => {
      setWorld((prev) => updateCorrespondencePaperState(prev, letterId, action, waxColor));
    },
    []
  );

  const handleSaveCorrespondenceDraft = useCallback(
    (draft: Omit<CorrespondenceDraftState, 'updatedAt'>) => {
      setWorld((prev) => saveCorrespondenceDraft(prev, draft));
    },
    []
  );

  const handleClearCorrespondenceDraft = useCallback(() => {
    setWorld((prev) => clearCorrespondenceDraft(prev));
  }, []);

  const handleUpdateOpticalTable = useCallback((patch: Partial<OpticalLabState>) => {
    setWorld((prev) => applyOpticalLabToTable(prev, patch));
  }, []);

  const handleSelectWorkshopGrain = useCallback((grain: CoffeeGrainId) => {
    setWorld((prev) => selectWorkshopGrainOnTable(prev, grain).world);
  }, []);

  const handleCrankGrinder = useCallback((mode: 'finer' | 'coarser' | 'turn' = 'turn') => {
    setWorld((prev) => crankGrinderOnTable(prev, mode).world);
  }, []);

  const handleClearGroundCoffeeBatch = useCallback(() => {
    setWorld((prev) => clearGroundCoffeeBatchOnTable(prev).world);
  }, []);

  const handleSelectWorkshopVessel = useCallback((vessel: CoffeeVesselChoice) => {
    setWorld((prev) => selectWorkshopVesselOnTable(prev, vessel).world);
  }, []);

  const handleSetWorkshopAroma = useCallback((aroma: CoffeeAromaId, infused: boolean) => {
    setWorld((prev) => setWorkshopAromaOnTable(prev, aroma, infused).world);
  }, []);

  const handlePourWorkshopCup = useCallback(() => {
    setWorld((prev) => pourKettleIntoWorkshopCup(prev).world);
  }, []);

  const handleAddWorkshopSugar = useCallback(() => {
    setWorld((prev) => addSugarOnWorkshopTable(prev).world);
  }, []);

  const handleStirWorkshopCup = useCallback(() => {
    setWorld((prev) => stirCupOnWorkshopTable(prev).world);
  }, []);

  const handleConserveWorkshopRecipe = useCallback(
    (name?: string, note?: string): ConserveCoffeeRecipeResult => {
      const res = conserveTabletopCoffeeRecipe(worldRef.current, name, note);
      if (res.ok) {
        setWorld(res.world);
      }
      return res;
    },
    []
  );

  const handleOpenCoffeeWorkshop = useCallback(() => {
    const availability = getCoffeeWorkshopAvailability(worldRef.current);
    if (!availability.allowed) {
      if (availability.reason) {
        setWorld((prev) => ({ ...prev, lastObservation: availability.reason! }));
      }
      return;
    }
    setJournalOpen(false);
    setUltimoGoleEpisode(null);
    setPersonalStorageOpen(false);
    setPortalMapOpen(false);
    setWorkshopRequestNonce((n) => n + 1);
  }, []);

  // Unified 4-step Bode coffee service orchestrator driven strictly by experienceClock (§6):
  const triggerTimedBodeCoffeeService = useCallback(
    (baseWorld?: WorldState): BodeCupOfferingResult => {
      return getBodeCoordinator().start(baseWorld);
    },
    [getBodeCoordinator]
  );

  const handleOfferWorkshopCupToBode = useCallback((): BodeCupOfferingResult => {
    return triggerTimedBodeCoffeeService();
  }, [triggerTimedBodeCoffeeService]);

  // §2: Selecting a conserved recipe configures the workshop WITHOUT filling the cup and routes to the workshop
  const handleRebrewSavedCoffee = useCallback(
    (drinkId: string) => {
      setWorld((prev) => selectSavedCoffeeRecipeForWorkshop(prev, drinkId).world);
      handleOpenCoffeeWorkshop();
    },
    [handleOpenCoffeeWorkshop]
  );

  // §2: Offering to Bode NEVER auto-prepares a recipe — it offers ONLY the coffee actually in the cup
  const handleOfferCoffeeToBode = useCallback(
    (_drink?: CoffeeDrink): string => {
      const started = triggerTimedBodeCoffeeService();
      return started.reaction;
    },
    [triggerTimedBodeCoffeeService]
  );

  const handleSaveCreativePiece = useCallback(
    (piece: Omit<CreativeMicroPiece, 'id' | 'createdAt' | 'updatedAt'>) => {
      setWorld((prev) => {
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const nextPiece: CreativeMicroPiece = {
          ...piece,
          id: `criacao_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        return {
          ...prev,
          personalNotebook: {
            ...prev.personalNotebook,
            creativePieces: [nextPiece, ...(prev.personalNotebook.creativePieces ?? [])],
          },
        };
      });
    },
    []
  );

  const handleMarkAnatomiaRead = useCallback((unveilingId: string) => {
    setWorld((prev) => {
      const next = markAnatomiaUnveilingRead(prev, unveilingId);
      if (!isSandbox && next !== prev) {
        persistActiveBoundWorld(next);
      }
      return next;
    });
  }, [isSandbox, persistActiveBoundWorld]);

  const handleSaveAnatomiaScrollRatio = useCallback(
    (unveilingId: string, ratio: number) => {
      setWorld((prev) => {
        const next = saveAnatomiaReadingProgress(prev, unveilingId, ratio);
        if (!isSandbox && next !== prev) {
          persistActiveBoundWorld(next);
        }
        return next;
      });
    },
    [isSandbox, persistActiveBoundWorld]
  );

  const handleSaveAnatomiaReadingAnchor = useCallback(
    (
      unveilingId: string,
      anchor: { blockIndex: number; offsetRatio: number; scrollRatio: number }
    ) => {
      setWorld((prev) => {
        const next = saveAnatomiaReadingAnchor(prev, unveilingId, anchor);
        if (!isSandbox && next !== prev) {
          persistActiveBoundWorld(next);
        }
        return next;
      });
    },
    [isSandbox, persistActiveBoundWorld]
  );

  const handleChangeAnatomiaReaderPrefs = useCallback(
    (prefs: {
      readerFontScale?: 'normal' | 'comfortable' | 'large';
      readerLineSpacing?: 'normal' | 'relaxed';
    }) => {
      setWorld((prev) => {
        const next = updateAnatomiaReaderPrefs(prev, prefs);
        if (!isSandbox && next !== prev) {
          persistActiveBoundWorld(next);
        }
        return next;
      });
    },
    [isSandbox, persistActiveBoundWorld]
  );

  const registeredIds = useMemo(
    () => world.journalEntries.map((e) => e.id),
    [world.journalEntries]
  );

  const rt = world.dramaturgia.sceneRuntime;
  const activeEpisode = getEpisode(world.dramaturgia.activeEpisodeId);
  const activeEpisodeLabel = `${activeEpisode.codeLabel} — ${activeEpisode.title}`;
  const effectiveBoundSlotId = boundSession?.slotId ?? null;
  const activeSlotLabel = effectiveBoundSlotId
    ? saveSlots.find((s) => s.slotId === effectiveBoundSlotId)?.label ??
      formatDefaultSlotLabel(effectiveBoundSlotId)
    : 'Sessão em Memória';
  const latestSaveSummary = saveSlots[0] ?? null;
  const canReloadConflictedSlot = Boolean(
    slotConflict &&
      slotEntries.some(
        (entry) =>
          entry.slotId === slotConflict.slotId &&
          (entry.status === 'intact' || entry.status === 'recoverable_from_backup')
      )
  );
  const contemplativeBeats =
    rt.contemplativeActive && rt.contemplativeEpisodeId
      ? getContemplativeBeats(rt.contemplativeEpisodeId)
      : [];
  const contemplativeEp =
    rt.contemplativeActive && rt.contemplativeEpisodeId
      ? getEpisode(rt.contemplativeEpisodeId)
      : null;
  const currentBeat = contemplativeBeats[rt.contemplativeBeatIndex];
  const anyOverlayPaused =
    isPaused ||
    optionsOpen ||
    saveLoadMode !== null ||
    portalMapOpen ||
    journalOpen ||
    personalStorageOpen ||
    activeAnatomiaId !== null ||
    ultimoGoleEpisode !== null;

  const canHideHudNow = screen === 'playing' && !hasMandatoryNarrativeChoice && !anyOverlayPaused;
  const effectiveHudHidden = contemplationHudHidden && canHideHudNow;

  // Sync integral pause state to shared experience clock (§1)
  useEffect(() => {
    experienceClock.setPaused(anyOverlayPaused);
  }, [anyOverlayPaused]);

  const activeAnatomiaSpec = useMemo(
    () => (activeAnatomiaId ? getAnatomiaUnveiling(activeAnatomiaId) : null),
    [activeAnatomiaId]
  );

  const hasAnyUnsavedWork = hasUnsavedWorldChanges || dirtyDraftEpisodes.length > 0;
  const unsavedDraftNotice =
    dirtyDraftEpisodes.length > 0
      ? `Há um rascunho pessoal preservado em O Último Gole (Xícara ${dirtyDraftEpisodes[0]}). Ele permanece aguardando se você retomar.`
      : null;

  const textScaleClass =
    settings.textSize === 'small'
      ? 'text-scale-small'
      : settings.textSize === 'large'
        ? 'text-scale-large'
        : '';

  const openPauseMenu = () => {
    cafeAudio.playUiTick();
    setSaveStatusMessage(null);
    setSaveErrorMessage(null);
    setPauseLeaveTarget(null);
    setIsPaused(true);
  };

  return (
    <div
      data-text-size={settings.textSize}
      data-subtitles={settings.subtitlesEnabled ? 'on' : 'off'}
      className={`relative h-screen w-screen overflow-hidden bg-[#17191E] ${textScaleClass} ${
        settings.reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      {screen === 'title' && (
        <TitleScreen
          hasSavedSession={hasSavedSession}
          latestSaveSummary={latestSaveSummary}
          saveSlotsCount={saveSlots.length}
          isDepartedWaitingReturn={world.visit.phase === 'departed'}
          reducedMotion={settings.reducedMotion}
          hasOpenModal={optionsOpen || saveLoadMode !== null || creditsOpen}
          newGameConfirmOpen={newGameConfirmOpen}
          exitFarewellOpen={exitFarewellOpen}
          onContinue={handleContinueLatest}
          onRequestNewGame={handleRequestNewGame}
          onConfirmNewGame={handleConfirmNewGame}
          onCancelNewGame={() => setNewGameConfirmOpen(false)}
          onOpenLoadGame={() => {
            setSaveErrorMessage(null);
            setSaveStatusMessage(null);
            refreshSlotInventory();
            setSaveLoadMode('load');
          }}
          onOpenOptions={() => setOptionsOpen(true)}
          onOpenCredits={() => setCreditsOpen(true)}
          onRequestExitGame={() => handleExitGame(false)}
          onDismissExitFarewell={() => setExitFarewellOpen(false)}
          onReplayPrologue={() => handleReplayPrologue('title')}
          storageNotice={titleStorageNotice}
        />
      )}

      {screen === 'prologue' && (
        <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
          <PrologueView
            reducedMotion={settings.reducedMotion}
            muted={settings.muted}
            voiceVolume={settings.voiceEnabled ? settings.voiceVolume * settings.masterVolume : 0}
            textSpeed={settings.textSpeed}
            textAnimationEnabled={settings.textAnimationEnabled}
            isReplay={prologueReturnScreen !== null}
            paused={anyOverlayPaused}
            onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
            onOpenPause={openPauseMenu}
            onComplete={handleCompletePrologue}
            onSkip={handleSkipPrologue}
          />
        </Suspense>
      )}

      {screen === 'arrival' && (
        <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
          <ArrivalView
            reducedMotion={settings.reducedMotion}
            paused={anyOverlayPaused}
            contemplativeActive={
              rt.contemplativeActive && rt.contemplativeEpisodeId === '001'
            }
            onEnterDoor={handleEnterFromRain}
            onOpenPause={openPauseMenu}
            onStartContemplative={() => handleStartContemplative('001')}
            onAdvanceContemplative={handleAdvanceContemplative}
            onCancelContemplative={handleCancelContemplative}
          />
        </Suspense>
      )}

      {screen === 'interval' && (
        <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
          <VisitIntervalView
            world={world}
            paused={anyOverlayPaused}
            onOpenPause={openPauseMenu}
            onCompleteFarewell={handleCompleteFarewell}
            onStayAtCafe={handleStayFromInterval}
            onEnterHomeReflection={handleEnterHomeReflection}
            onBriefPassageNextMorning={handleBriefPassageFromInterval}
            onLingerInHome={handleLingerInHomeReflection}
            onOpenDomesticNotebook={handleOpenDomesticNotebook}
            onReturnNextMorning={handleReturnNextMorningFromInterval}
          />
        </Suspense>
      )}

      {screen === 'playing' && (
        <>
          {/* Hide permanent 4-region TopNavigation during seated morning encounters, contextual top-down table looks, Ruptura I chamber, or HUD-free contemplation */}
          {!isAnySeatedEncounterActive && !isContextualTabletopLook && !isRuptura1ChamberActive && (
            <TopNavigation
              perspective={world.perspective}
              journalCount={world.journalEntries.length + world.dramaturgia.completedEpisodes.length}
              muted={settings.muted}
              hasCoffee={Boolean(world.currentDrink)}
              coffeeName={world.currentDrink?.name}
              showLimiarTab={canAccessLimiarPerspective(world, { isSandbox })}
              hudHidden={effectiveHudHidden}
              canHideHud={canHideHudNow}
              onToggleHudHidden={() => setContemplationHudHidden((v) => !v)}
              onSelectPerspective={handleSelectPerspective}
              onOpenJournal={() => {
                cafeAudio.playMaterialTouch('paper');
                setPortalMapOpen(false);
                setJournalOpen(true);
              }}
              onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
              onOpenPause={openPauseMenu}
            />
          )}

          {/* Contextual continuity header when leaning over the tabletop during an active morning (keeps conversation & presence alive) */}
          {isContextualTabletopLook && !effectiveHudHidden && (
            <div
              data-testid="contextual-tabletop-header"
              className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-5 py-3 bg-gradient-to-b from-[#121318]/92 via-[#121318]/68 to-transparent pointer-events-none"
            >
              <button
                type="button"
                data-testid="return-to-encounter-001"
                onClick={() => {
                  setFreeCafeExplore(false);
                  if (activeMorningId === '001') {
                    handleEncounterFraming('plano_encontro');
                  } else {
                    handleMorningFraming('plano_encontro');
                  }
                }}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E6D6BC] hover:text-[#D8B579] bg-[#15171D]/86 rounded-sm transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Erguer o olhar diante do Bode
              </button>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('paper');
                    setPortalMapOpen(false);
                    setJournalOpen(true);
                  }}
                  aria-label="Abrir Caderno do Porão (J)"
                  title="Caderno (J)"
                  className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/82 hover:bg-[#15171D] rounded-sm transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ muted: !settings.muted })}
                  aria-label={settings.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
                  title={settings.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
                  className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/82 hover:bg-[#15171D] rounded-sm transition-colors cursor-pointer"
                >
                  {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  data-testid="open-pause-btn"
                  onClick={openPauseMenu}
                  aria-label="Pausa e configurações (Esc)"
                  title="Pausa (Esc)"
                  className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/82 hover:bg-[#15171D] rounded-sm transition-colors cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Discreet return link when exploring other café rooms freely after a seated morning */}
          {isSeatedMorningId &&
            !isAnySeatedEncounterActive &&
            !isContextualTabletopLook &&
            world.perspective !== 'limiar' &&
            !effectiveHudHidden && (
            <button
              type="button"
              data-testid="return-to-encounter-001"
              onClick={() => {
                setFreeCafeExplore(false);
                if (activeMorningId === '001') {
                  handleEncounterFraming('plano_encontro');
                } else {
                  handleMorningFraming('plano_encontro');
                }
              }}
              className="fixed top-16 left-4 z-30 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-[#E0CCAC] hover:text-[#D8B579] bg-[#17191E]/88 border border-[#B17D43]/40 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.8)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar à mesa diante do Bode
            </button>
          )}

          {/* Quiet Sandbox Return Strip when revisiting an episode via PortalMapModal */}
          {isSandbox && !effectiveHudHidden && (
            <div
              data-testid="sandbox-banner"
              className="fixed top-16 right-4 z-30 flex items-center gap-3 px-3.5 py-1.5 bg-[#1b1c21]/95 border border-[#B17D43]/50 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
            >
              <span className="text-[11px] text-[#D8B579]">
                Modo Revisita · {activeEpisode.codeLabel}
              </span>
              <button
                type="button"
                data-testid="exit-sandbox-btn"
                onClick={handleExitSandbox}
                className="px-2.5 py-1 text-[11px] font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
              >
                Voltar à Campanha
              </button>
            </div>
          )}

          {/* Unobtrusive restore trigger when contemplating without HUD (§11) */}
          {effectiveHudHidden && (
            <button
              type="button"
              data-testid="restore-hud-btn"
              onClick={() => setContemplationHudHidden(false)}
              aria-label="Restaurar controles da interface (H)"
              title="Restaurar interface [H]"
              className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-[#E6D6BC]/80 hover:text-[#FAF0DE] bg-[#121318]/55 hover:bg-[#15171D]/90 border border-[#B17D43]/28 rounded-sm backdrop-blur-[2px] transition-all cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
              <span>Mostrar controles [H]</span>
            </button>
          )}

          {/* Optional Scene Aid Panel (hidden by default; toggleable via Pause menu or [G]) */}
          <Suspense fallback={null}>
            {world.showCompanionAid && !rt.contemplativeActive && (
              <PortalCupCompanion
                world={world}
                dramaturgia={world.dramaturgia}
                cupHeat={world.tableObjects.xicara.heat}
                currentPerspective={world.perspective}
                onGoToPerspective={handleSelectPerspective}
                onEpisodeAction={handleEpisodeAction}
                onRecordReferenceReading={handleRecordReferenceReading}
                onStartContemplative={handleStartContemplative}
                onAdvanceToEpisode={handleAdvanceFromAid}
                onOpenPortalMap={() => {
                  cafeAudio.playMaterialTouch('paper');
                  setPortalMapOpen(true);
                }}
                onHideAid={() => setWorld((prev) => ({ ...prev, showCompanionAid: false }))}
              />
            )}
          </Suspense>

          <main
            aria-hidden={anyOverlayPaused}
            className={`h-full w-full ${anyOverlayPaused ? 'pointer-events-none select-none' : ''}`}
          >
            {isEncounter001Active ? (
              <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
              <Encounter001View
                world={world}
                paused={anyOverlayPaused}
                onAdvance={handleEncounterAdvance}
                onEnterSilence={handleEncounterEnterSilence}
                onExitSilence={handleEncounterExitSilence}
                onCycleBodeIdle={handleEncounterCycleBodeIdle}
                onChangeFraming={handleEncounterFraming}
                onTouchCup={handleEncounterTouchCup}
                onSipCup={handleEncounterSipCup}
                onMoveCup={handleEncounterMoveCup}
                onSettleCup={handleSettleTabletopCup}
                onRefillCup={handleEncounterRefillCup}
                onSweetenCup={handleSweetenFreeCoffee}
                onStirCup={handleStirFreeCoffee}
                onPickUpKettle={handlePickUpKettle}
                onMoveHeldKettle={handleMoveHeldKettle}
                onTiltKettle={handleTiltKettle}
                onStepKettlePour={handleStepKettlePour}
                onSetDownKettle={handleSetDownKettle}
                onToggleCandle={() => handleToggleActive('vela')}
                onInspectDoor={handleEncounterInspectDoor}
                onAskEverydayTopic={handleEncounterAskEverydayTopic}
                onOpenCaderno={() => {
                  cafeAudio.playPaperRustle();
                  setPortalMapOpen(false);
                  setUltimoGoleEpisode(null);
                  setPersonalStorageOpen(false);
                  setJournalOpen(true);
                }}
                onOpenPersonalStorage={() => {
                  cafeAudio.playWoodCreak();
                  setJournalOpen(false);
                  setPortalMapOpen(false);
                  setUltimoGoleEpisode(null);
                  setPersonalStorageOpen(true);
                }}
                onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
                onOpenPause={openPauseMenu}
                onExploreCafe={() => {
                  cafeAudio.playMaterialTouch('copper');
                  setFreeCafeExplore(true);
                  handleSelectPerspective('mesa');
                }}
                onDepartVisit={isSandbox ? undefined : handleDepartVisit}
                onStartNextMorning={isSandbox ? undefined : handleAdvanceCampaignEpisode}
                hudHidden={effectiveHudHidden}
                canHideHud={canHideHudNow}
                onToggleHudHidden={() => setContemplationHudHidden((v) => !v)}
                onSelectWorkshopGrain={handleSelectWorkshopGrain}
                onCrankGrinder={handleCrankGrinder}
                onClearGroundBatch={handleClearGroundCoffeeBatch}
                onSelectWorkshopVessel={handleSelectWorkshopVessel}
                onSetWorkshopAroma={handleSetWorkshopAroma}
                onPourWorkshopCup={handlePourWorkshopCup}
                onRefillKettleWater={handleRefillBule}
                onAddWorkshopSugar={handleAddWorkshopSugar}
                onStirWorkshopCup={handleStirWorkshopCup}
                onConserveWorkshopRecipe={handleConserveWorkshopRecipe}
                onOfferWorkshopCupToBode={handleOfferWorkshopCupToBode}
                workshopRequestNonce={workshopRequestNonce}
                onCompleteSteamFormation={handleCompleteSteamFormation}
                contemplativeActive={rt.contemplativeActive && rt.contemplativeEpisodeId === '001'}
                onStartContemplative={() => handleStartContemplative('001')}
                onAdvanceContemplative={handleAdvanceContemplative}
                onCancelContemplative={handleCancelContemplative}
              />
              </Suspense>
            ) : isSharedMorningActive && isSharedMorningId ? (
              <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
              <MorningEncounterView
                world={world}
                episodeId={activeMorningId as SharedMorningEpisodeId}
                paused={anyOverlayPaused}
                isSandbox={isSandbox}
                subtitlesEnabled={settings.subtitlesEnabled}
                onAdvance={handleMorningAdvance}
                onEnterSilence={handleEncounterEnterSilence}
                onExitSilence={handleEncounterExitSilence}
                onCycleBodeIdle={handleEncounterCycleBodeIdle}
                onChangeFraming={handleMorningFraming}
                onSipCup={handleMorningSip}
                onRefillCup={handleMorningRefill}
                onMoveCup={handleMoveTabletopCupFreely}
                onSettleCup={handleSettleTabletopCup}
                onSweetenCup={handleSweetenFreeCoffee}
                onStirCup={handleStirFreeCoffee}
                onToggleCandle={() => handleToggleActive('vela')}
                onRotateSpoon002={handleRotateSpoon002}
                onMoveSpoon002={handleMoveSpoon002}
                onToggleClothFilter002={handleToggleClothFilter002}
                onSetClothCoverage002={handleSetClothCoverage002}
                onConfirmOpticalDiscovery002={handleConfirmOpticalDiscovery002}
                onDemonstrateLight002={handleDemonstrateLight002}
                onOpenJar003={handleOpenJarInMorning003}
                onPullCork003={handlePullCork003}
                onRotateJar003={handleRotateJar003}
                onTouchCrack003={handleTouchCrackInMorning003}
                onAdvanceChalkboardErase003={handleAdvanceChalkboardErase003}
                onRotateCup014={handleRotateCup014}
                onInspectSecondCup004={handleInspectSecondCup004}
                onMoveSecondCup004={handleMoveSecondCup004}
                onConfirmComparisonWhenStill004={handleConfirmComparisonWhenStill004}
                onAdvanceCatTrajectory004={handleAdvanceCatTrajectory004}
                onWipeStickySugar005={handleWipeStickySugar005}
                onEraseChalkLine005={handleEraseChalkLine005}
                onWipeChalkRegion005={handleWipeChalkRegion005}
                onNoticeSmallNapkin005={handleNoticeSmallNapkin005}
                onRotateContrastCup006={handleRotateContrastCup006}
                onMoveContrastCup006={handleMoveContrastCup006}
                onOrientMirror006={handleOrientMirror006}
                onAdjustMirrorAxes006={handleAdjustMirrorAxes006}
                onHoldWarmCup006={handleHoldWarmCup006}
                onToggleBlackLid007={handleToggleBlackLid007}
                onMoveBlackLid007={handleMoveBlackLid007}
                onTouchRustyKey007={handleTouchRustyKey007}
                onUseKeyOnCellarDoor007={handleUseKeyOnCellarDoor007}
                onUpdateContainmentLock007={handleUpdateContainmentLock007}
                onToggleSpatialZone007={handleToggleSpatialZone007}
                onStepSpatialStage007={handleStepSpatialStage007}
                onAdvanceSpatialWalk007={handleAdvanceSpatialWalk007}
                onScoopSugar008={handleScoopSugar008}
                onStirCoffee008={handleStirCoffee008}
                onLoadSugarOntoSpoon={handleLoadSugarOntoSpoon}
                onUseSpoonOnCup={handleUseSpoonOnCup}
                onPickUpKettle={handlePickUpKettle}
                onMoveHeldKettle={handleMoveHeldKettle}
                onTiltKettle={handleTiltKettle}
                onStepKettlePour={handleStepKettlePour}
                onSetDownKettle={handleSetDownKettle}
                onListenChairCreak009={handleListenChairCreak009}
                onAutonomousSilentPour009={handleAutonomousSilentPour009}
                onToggleDoorBehindChairFocus010={handleToggleDoorBehindChairFocus010}
                onNudgeCupOnTable={handleNudgeCupOnTable}
                onAskEverydayTopic={handleMorningEverydayTopic}
                onOpenCaderno={() => {
                  cafeAudio.playPaperRustle();
                  setPortalMapOpen(false);
                  setUltimoGoleEpisode(null);
                  setPersonalStorageOpen(false);
                  setJournalOpen(true);
                }}
                onOpenPersonalStorage={() => {
                  cafeAudio.playWoodCreak();
                  setJournalOpen(false);
                  setPortalMapOpen(false);
                  setUltimoGoleEpisode(null);
                  setPersonalStorageOpen(true);
                }}
                onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
                onOpenPause={openPauseMenu}
                onExploreCafe={() => {
                  cafeAudio.playMaterialTouch('copper');
                  setFreeCafeExplore(false);
                  handleMorningFraming('vista_superior');
                }}
                onDepartVisit={isSandbox ? undefined : handleDepartVisit}
                onStartNextMorning={handleAdvanceCampaignEpisode}
                hudHidden={effectiveHudHidden}
                canHideHud={canHideHudNow}
                onToggleHudHidden={() => setContemplationHudHidden((v) => !v)}
                onSelectWorkshopGrain={handleSelectWorkshopGrain}
                onCrankGrinder={handleCrankGrinder}
                onClearGroundBatch={handleClearGroundCoffeeBatch}
                onSelectWorkshopVessel={handleSelectWorkshopVessel}
                onSetWorkshopAroma={handleSetWorkshopAroma}
                onPourWorkshopCup={handlePourWorkshopCup}
                onRefillKettleWater={handleRefillBule}
                onAddWorkshopSugar={handleAddWorkshopSugar}
                onStirWorkshopCup={handleStirWorkshopCup}
                onConserveWorkshopRecipe={handleConserveWorkshopRecipe}
                onOfferWorkshopCupToBode={handleOfferWorkshopCupToBode}
                workshopRequestNonce={workshopRequestNonce}
                contemplativeActive={
                  rt.contemplativeActive && rt.contemplativeEpisodeId === activeMorningId
                }
                onStartContemplative={
                  isUnifiedContemplativeEpisode(activeMorningId)
                    ? () => handleStartContemplative(activeMorningId)
                    : undefined
                }
                onAdvanceContemplative={handleAdvanceContemplative}
                onCancelContemplative={handleCancelContemplative}
                onPlaceWaterBowl011={handlePlaceWaterBowl011}
                onPlaceCleanCloth011={handlePlaceCleanCloth011}
                onToggleDoorPerspective011={handleToggleDoorPerspective011}
                onAbruptApproach011={handleAbruptApproach011}
                onAdvanceAnimalDrinking011={handleAdvanceAnimalDrinking011}
                onTraceSaltSegment012={handleTraceSaltSegment012}
                onMoveCupToSaltBoundary012={handleMoveCupToSaltBoundary012}
                onStartSugarAction013={handleStartSugarAction013}
                onRingBrassBell013={handleRingBrassBell013}
                onChooseSugarAfterNo013={handleChooseSugarAfterNo013}
                onTestCupCordTension015={handleTestCupCordTension015}
                onCutCord015={handleCutCord015}
                onFinishBodeKnifeCleanup015={handleFinishBodeKnifeCleanup015}
                onMoveCupFreely015={handleMoveCupFreely015}
                onLightLantern016={handleLightLantern016}
                onSetCellarDescentView016={handleSetCellarDescentView016}
                onMoveLanternBeam016={handleMoveLanternBeam016}
                onInspectShelfItem016={handleInspectShelfItem016}
                onMoveTableObject017={handleMoveTableObject017}
                onRotateMarkedCup017={handleRotateMarkedCup017}
                onInspectSmallChair017={handleInspectSmallChair017}
                onEnterRuptura1Passage={
                  canEnterRuptura1Chamber(world, { isSandbox })
                    ? handleEnterRuptura1Passage
                    : undefined
                }
                onObserveElement003={handleObserveElement003}
                onObserveCellarDoorFromTable007={handleObserveCellarDoorFromTable007}
                onAdvanceBoundaryStage012={handleAdvanceBoundaryStage012}
                onTriggerAssistedHint={handleTriggerAssistedHint}
                onInterruptAssistedHint={clearAssistedHintSequence}
              />
              </Suspense>
            ) : (
              <Suspense fallback={<div className="h-full w-full bg-[#0e0a07]" />}>
                {world.perspective === 'sala' && (
                  <SalaView
                    world={world}
                    isSandbox={isSandbox}
                    onApplyChoiceEffect={handleApplyDialogueEffect}
                    onSelectPerspective={handleSelectPerspective}
                    onMeetBode={() => setWorld((prev) => ({ ...prev, hasMetBode: true }))}
                    onDiscoverCellarDoor={() => handleSceneAction('001', 'discover_cellar_door')}
                    onOpenDesvelamento1={() => setActiveAnatomiaId('nigredo_1_exilio')}
                    onOpenJournal={() => {
                      cafeAudio.playMaterialTouch('paper');
                      setPortalMapOpen(false);
                      setJournalOpen(true);
                    }}
                    onOpenPause={openPauseMenu}
                  />
                )}

                {world.perspective === 'bancada' && (
                  <BancadaView
                    currentDrink={world.currentDrink}
                    savedDrinks={world.savedDrinks}
                    buleFill={world.tableObjects.bule.fill}
                    cupFill={world.tableObjects.xicara.fill}
                    cupHeat={world.tableObjects.xicara.heat}
                    workshopState={getTabletopWorkshopState(world)}
                    dramaturgia={world.dramaturgia}
                    narrativeObjects={world.narrativeObjects}
                    onSelectWorkshopGrain={handleSelectWorkshopGrain}
                    onCrankGrinder={handleCrankGrinder}
                    onClearGroundCoffeeBatch={handleClearGroundCoffeeBatch}
                    onSetWorkshopAroma={handleSetWorkshopAroma}
                    onPourWorkshopCup={handlePourWorkshopCup}
                    onConserveWorkshopRecipe={handleConserveWorkshopRecipe}
                    onSelectSavedRecipe={handleSelectSavedRecipeForBancada}
                    onRefillBule={handleRefillBule}
                    onOpenJar={handleOpenJar003}
                    onLabelMedoJar={handleLabelMedo003}
                    onTouchCrack003={handleTouchCrack003}
                    onSelectPerspective={handleSelectPerspective}
                  />
                )}

                {world.perspective === 'mesa' && (
                  <MesaVivaView
                    world={world}
                    objects={world.tableObjects}
                    coffeeRings={world.coffeeRings}
                    limiarResonance={limiarResonance}
                    observation={world.lastObservation}
                    registeredIds={registeredIds}
                    portal1={world.portal1}
                    dramaturgia={world.dramaturgia}
                    jardineiraArrived={world.jardineiraArrived}
                    isSandbox={isSandbox}
                    paused={anyOverlayPaused}
                    hudHidden={effectiveHudHidden}
                    onMoveObject={handleMoveObject}
                    onRotateObject={handleRotateObject}
                    onToggleActive={handleToggleActive}
                    onPourTarget={handlePourTarget}
                    onRegisterManifestation={handleRegisterManifestation}
                    onStepSimulation={handleStepSimulation}
                    onNoticeManifestation={handleNoticeManifestation}
                    onPerformEpisodePrimary={(epId) => handleEpisodeAction(epId, 'primary')}
                    onSelectPerspective={handleSelectPerspective}
                    onSceneAction={handleSceneAction}
                    onAdvanceCampaignEpisode={handleAdvanceCampaignEpisode}
                    onUpdateOpticalTable={handleUpdateOpticalTable}
                    onSelectWorkshopGrain={handleSelectWorkshopGrain}
                    onCrankGrinder={handleCrankGrinder}
                    onClearGroundBatch={handleClearGroundCoffeeBatch}
                    onSelectWorkshopVessel={handleSelectWorkshopVessel}
                    onSetWorkshopAroma={handleSetWorkshopAroma}
                    onPourWorkshopCup={handlePourWorkshopCup}
                    onRefillKettleWater={handleRefillBule}
                    onAddWorkshopSugar={handleAddWorkshopSugar}
                    onStirWorkshopCup={handleStirWorkshopCup}
                    onConserveWorkshopRecipe={handleConserveWorkshopRecipe}
                    onOfferWorkshopCupToBode={handleOfferWorkshopCupToBode}
                    workshopRequestNonce={workshopRequestNonce}
                    onRelocatePersonalObject={handleRelocateMaterialObject}
                    onOpenPersonalStorage={(initialView = 'gaveta') => {
                      setPersonalStorageView(initialView);
                      setPersonalStorageOpen(true);
                    }}
                  />
                )}

                {world.perspective === 'limiar' && (
                  <LimiarView
                    world={world}
                    isSandbox={isSandbox}
                    paused={anyOverlayPaused}
                    muted={settings.muted}
                    registeredIds={registeredIds}
                    lanternLit={world.portal1.lanternLitOnStairs}
                    heardVoice={world.portal1.heardDoorVoice}
                    dramaturgia={world.dramaturgia}
                    onUncoverRuptura1Mirror={() =>
                      handleEpisodeAction('ruptura_1', 'ruptura1_uncover')
                    }
                    onApproachRuptura1Object={(objectId) =>
                      handleEpisodeAction('ruptura_1', 'ruptura1_approach', objectId)
                    }
                    onConfirmRuptura1Manifest={handleConfirmRuptura1Manifest}
                    onClearRuptura1Object={() =>
                      handleEpisodeAction('ruptura_1', 'ruptura1_clear_object')
                    }
                    onSelectRuptura1Object={(objectId) =>
                      handleEpisodeAction('ruptura_1', 'ruptura1_approach', objectId)
                    }
                    onSealRuptura1={() => handleEpisodeAction('ruptura_1', 'ruptura1_seal')}
                    onConcludeRuptura1={() => handleEpisodeAction('ruptura_1', 'ruptura1_conclude')}
                    onRegisterCellarMirror={() => handleRegisterManifestation('espelho_porao')}
                    onSelectPerspective={handleSelectPerspective}
                    onSceneAction={handleSceneAction}
                    onAdvanceCampaignEpisode={handleAdvanceCampaignEpisode}
                    onReopenSealedLetter007={handleReopenSealedLetter007}
                    onOpenDesvelamento1={() => setActiveAnatomiaId('nigredo_1_exilio')}
                    onOpenJournal={() => {
                      cafeAudio.playMaterialTouch('paper');
                      setPortalMapOpen(false);
                      setJournalOpen(true);
                    }}
                    onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
                    onOpenPause={openPauseMenu}
                  />
                )}
              </Suspense>
            )}
            {/* Real architectural spatial displacement layer when traversing café perspectives (BLOCO III #16) */}
            {!world.reducedMotion && (
              <div
                aria-hidden="true"
                data-testid="perspective-transition-veil"
                data-direction={perspectiveTransition?.direction ?? 'idle'}
                data-from={perspectiveTransition?.from ?? ''}
                data-to={perspectiveTransition?.to ?? ''}
                data-bridge={perspectiveTransition?.architecturalBridge ?? ''}
                className="pointer-events-none fixed inset-0 z-30 overflow-hidden transition-opacity duration-300 ease-out"
                style={{
                  opacity: perspectiveTransition ? 1 : 0,
                }}
              >
                {perspectiveTransition && (
                  <>
                    <img
                      src={ASSETS[perspectiveTransition.sourceAnchorAsset]}
                      alt=""
                      draggable={false}
                      className="h-full w-full object-cover opacity-34 transition-transform duration-300 ease-out"
                      style={{
                        transformOrigin: perspectiveTransition.focalOrigin,
                        transform: perspectiveTransition.departTransform,
                        filter: 'brightness(0.72) contrast(1.05)',
                      }}
                    />
                    <div
                      className="absolute inset-0 transition-transform duration-300 ease-out"
                      style={{
                        transform: perspectiveTransition.shiftTransform,
                        background: `linear-gradient(${perspectiveTransition.gradientAngle}, rgba(9,7,5,0.68) 0%, rgba(18,13,9,0.20) 52%, rgba(9,7,5,0.06) 100%)`,
                      }}
                    />
                  </>
                )}
              </div>
            )}
            {/* Dedicated 4-stage architectural passage from concluded Cup 017 into Ruptura I (BLOCO IV #20) */}
            <Ruptura1TraversalOverlay
              active={ruptura1TraversalActive}
              paused={isPaused}
              reducedMotion={world.reducedMotion}
              onComplete={() => setRuptura1TraversalActive(false)}
            />
          </main>

          {/* Character-Enacted Contemplative Vignette Overlay for 004+ & Rupturas (001–003 run inline on main encounters) */}
          {rt.contemplativeActive &&
            !isUnifiedContemplativeEpisode(rt.contemplativeEpisodeId) &&
            contemplativeEp &&
            currentBeat && (
              <div
                data-testid="contemplative-vignette"
                role="dialog"
                aria-label={`Contemplação silenciosa — ${contemplativeEp.title}`}
                className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-none"
              >
                <div className="pointer-events-auto w-full max-w-2xl bg-[#17191E]/95 border border-[#B17D43]/45 rounded-sm px-6 py-5 shadow-[0_22px_60px_rgba(0,0,0,0.92)]">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-[11px] tracking-[0.2em] uppercase text-[#D8B579]">
                      {currentBeat.actor} · {contemplativeEp.codeLabel} — {contemplativeEp.title}
                    </p>
                    <span className="text-xs text-[#a99b88] tabular-nums">
                      {rt.contemplativeBeatIndex + 1} / {contemplativeBeats.length}
                    </span>
                  </div>
                  <p className="mt-3 font-display text-lg sm:text-xl text-[#E0CCAC] leading-relaxed">
                    {currentBeat.text}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleCancelContemplative}
                      className="px-3 py-1.5 text-xs text-[#a99b88] hover:text-[#E0CCAC] cursor-pointer"
                    >
                      Interromper
                    </button>
                    <button
                      type="button"
                      data-testid="contemplative-next-btn"
                      onClick={handleAdvanceContemplative}
                      className="px-5 py-2 text-xs sm:text-sm font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
                    >
                      {rt.contemplativeBeatIndex < contemplativeBeats.length - 1
                        ? 'Continuar observando'
                        : 'Concluir contemplação'}
                    </button>
                  </div>
                </div>
              </div>
            )}
        </>
      )}

      {/* Global Overlays — Mounted over any active screen without unmounting or resetting scene state */}
      <Suspense fallback={null}>
        {screen === 'playing' && portalMapOpen && (
          <PortalMapModal
            activeEpisodeId={world.dramaturgia.activeEpisodeId}
            completedEpisodes={world.dramaturgia.completedEpisodes}
            episodeOutcomes={world.dramaturgia.sceneRuntime.episodeOutcomes}
            isSandbox={isSandbox}
            onSelectEpisode={handleJumpToEpisodeSandbox}
            onExitSandbox={isSandbox ? handleExitSandbox : undefined}
            onClose={() => setPortalMapOpen(false)}
          />
        )}

        {(screen === 'playing' ||
          (screen === 'interval' && resolveVisitIntervalStage(world.visit) === 'home')) &&
          journalOpen && (
            <CadernoModal
              world={world}
              isSandbox={isSandbox}
              domesticMode={screen === 'interval'}
              initialSection={screen === 'interval' ? 'escritos' : 'memorias'}
              initialEpisodeFilter={screen === 'interval' ? world.visit.episodeId : null}
              entries={world.journalEntries}
              completedEpisodes={world.dramaturgia.completedEpisodes}
              episodeOutcomes={world.dramaturgia.sceneRuntime.episodeOutcomes}
              narrativeObjects={world.narrativeObjects}
              savedDrinks={world.savedDrinks}
              playerNotes={world.playerNotes}
              showGoleDeSilencio={
                (world.encounter001.conversationFinished ||
                  world.dramaturgia.completedEpisodes.includes('001')) &&
                !world.personalNotebook.deletedWritingIds?.includes('writing_001')
              }
              goleDeSilencioNote={world.encounter001.goleDeSilencioNote}
              onUpdateGoleDeSilencio={(note) =>
                setWorld((prev) => setGoleDeSilencioNote(prev, note))
              }
              onUpdateNotes={(notes) => setWorld((prev) => ({ ...prev, playerNotes: notes }))}
              onUpsertWritingPage={handleUpsertWritingPage}
              onFinalizeTextualDraft={handleFinalizeTextualDraft}
              onDiscardEpisodeDraft={handleDiscardUltimoGoleDraft}
              onCreateFreePage={handleCreateFreePage}
              onDeleteWritingPage={handleDeleteWritingPage}
              onReorderWritingPage={handleReorderWritingPage}
              onRelocateVestige={screen === 'playing' ? handleRelocateVestige : undefined}
              onDeleteVestige={screen === 'playing' ? handleDeleteVestige : undefined}
              onReopenSealedLetter007={
                screen === 'playing' ? handleReopenSealedLetter007 : undefined
              }
              onToggleSavedSilenceCard={handleToggleSavedSilenceCard}
              onOpenPersonalStorage={
                screen === 'playing'
                  ? () => {
                      setJournalOpen(false);
                      setPersonalStorageView('gaveta');
                      setPersonalStorageOpen(true);
                    }
                  : undefined
              }
              onRebrewCoffee={screen === 'playing' ? handleRebrewSavedCoffee : undefined}
              onOfferCoffeeToBode={screen === 'playing' ? handleOfferCoffeeToBode : undefined}
              onSaveCreativePiece={screen === 'playing' ? handleSaveCreativePiece : undefined}
              onUpdateOpticalTable={screen === 'playing' ? handleUpdateOpticalTable : undefined}
              onOpenAnatomiaUnveiling={
                screen === 'playing'
                  ? (unveilingId) => {
                      setJournalOpen(false);
                      setActiveAnatomiaId(unveilingId);
                    }
                  : undefined
              }
              onClose={() => {
                cafeAudio.playNotebookClose();
                setJournalOpen(false);
              }}
            />
          )}

        {screen === 'playing' && personalStorageOpen && (
          <PersonalStorageModal
            world={world}
            initialView={personalStorageView}
            onRelocateObject={handleRelocateMaterialObject}
            onBreakLetterSeal={handleBreakLetterSeal}
            onUpdateCorrespondencePaper={handleUpdateCorrespondencePaper}
            onSaveCorrespondenceDraft={handleSaveCorrespondenceDraft}
            onClearCorrespondenceDraft={handleClearCorrespondenceDraft}
            onCreateCorrespondence={handleCreateCorrespondence}
            onClose={() => setPersonalStorageOpen(false)}
          />
        )}

        {screen === 'playing' && activeAnatomiaSpec && (
          <AnatomiaInvisivelReader
            unveiling={activeAnatomiaSpec}
            paused={isPaused || optionsOpen || saveLoadMode !== null}
            muted={settings.muted}
            isAlreadyRead={(world.personalNotebook.anatomiaReadIds ?? []).includes(
              activeAnatomiaSpec.id
            )}
            initialScrollRatio={
              world.personalNotebook.anatomiaReadingPositions?.[activeAnatomiaSpec.id] ?? 0
            }
            initialReadingAnchor={resolveAnatomiaReadingAnchor(
              world,
              activeAnatomiaSpec.id,
              activeAnatomiaSpec.manuscriptBlocks?.length ??
                activeAnatomiaSpec.manuscriptParagraphs?.length ??
                0
            )}
            fontScale={world.personalNotebook.readerFontScale}
            lineSpacing={world.personalNotebook.readerLineSpacing}
            returnLabel={
              world.perspective === 'limiar'
                ? 'Voltar à Câmara'
                : world.perspective === 'sala'
                  ? 'Voltar à Cafeteria'
                  : 'Voltar'
            }
            onSaveScrollRatio={handleSaveAnatomiaScrollRatio}
            onSaveReadingAnchor={handleSaveAnatomiaReadingAnchor}
            onChangeReaderPrefs={handleChangeAnatomiaReaderPrefs}
            onMarkRead={handleMarkAnatomiaRead}
            onOpenPause={openPauseMenu}
            onClose={() => setActiveAnatomiaId(null)}
          />
        )}

        {(screen === 'playing' || screen === 'interval') && ultimoGoleEpisode && (
          <UltimoGoleModal
            world={world}
            episodeId={ultimoGoleEpisode}
            drafts={ultimoGoleDrafts}
            hasDraft={dirtyDraftEpisodes.includes(ultimoGoleEpisode)}
            onDraftChange={handleUltimoGoleDraftChange}
            onDraftSaved={handleUltimoGoleDraftSaved}
            onDiscardDraft={handleDiscardUltimoGoleDraft}
            onSaveWritingPage={handleFinalizeUltimoGoleWritingPage}
            onSaveVestige={handleSaveVestige}
            onSavePersonalJar003={handleSavePersonalJar003}
            onSaveSealedLetter007={handleSaveSealedLetter007}
            onConserveWorkshopRecipe={handleConserveWorkshopRecipe}
            onOpenCoffeeWorkshop={screen === 'playing' ? handleOpenCoffeeWorkshop : undefined}
            onSaveChairPlacement009={handleSaveChairPlacement009}
            onSaveDoorPaper010={handleSaveDoorPaper010}
            onToggleSavedSilenceCard={handleToggleSavedSilenceCard}
            onClose={() => {
              cafeAudio.playNotebookClose();
              setUltimoGoleEpisode(null);
            }}
          />
        )}

        {/* Item 14: Live non-blocking Cross-Tab Conflict Banner (exact copy, zero private text exposure, explicit choices) */}
        {slotConflict !== null &&
          !isPaused &&
          saveLoadMode === null &&
          !journalOpen &&
          (screen === 'playing' || screen === 'interval') && (
            <div
              role="alert"
              data-testid="cross-tab-conflict-banner"
              className="fixed top-14 left-1/2 -translate-x-1/2 z-[48] w-[min(92vw,38rem)] px-4 py-3 bg-[#241619]/96 border border-[#D89468]/70 rounded-[3px] shadow-[0_18px_48px_rgba(0,0,0,0.88)] text-[#F6E2D5] space-y-2"
            >
              <p className="text-xs sm:text-sm font-medium text-[#FAF0E6]">
                {CROSS_TAB_CONFLICT_MESSAGE}
              </p>
              <p className="text-[11.5px] text-[#E6C7B5] leading-relaxed">
                O salvamento automático foi suspenso nesta aba para preservar suas alterações em memória.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="conflict-banner-open-journal-btn"
                  onClick={() => {
                    cafeAudio.playPaperRustle();
                    setJournalOpen(true);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                >
                  Abrir Caderno
                </button>
                <button
                  type="button"
                  data-testid="conflict-banner-save-other-btn"
                  onClick={() => {
                    cafeAudio.playUiTick();
                    refreshSlotInventory();
                    setFullSlotsForNewGame(false);
                    setSaveLoadMode('save');
                  }}
                  className="px-3 py-1.5 text-xs text-[#F2E5CE] bg-[#242730] hover:bg-[#313542] border border-[#B17D43]/40 rounded-sm cursor-pointer"
                >
                  Salvar em outro caderno
                </button>
                {canReloadConflictedSlot && (
                  <button
                    type="button"
                    data-testid="conflict-banner-reload-btn"
                    onClick={() => {
                      cafeAudio.playUiTick();
                      handleReloadConflictedSlot();
                    }}
                    className="px-3 py-1.5 text-xs text-[#E4C9B8] hover:text-[#FAF0E6] border border-[#B17D43]/30 rounded-sm cursor-pointer"
                  >
                    Recarregar versão salva
                  </button>
                )}
              </div>
            </div>
          )}

        {isPaused && screen !== 'title' && (
          <PauseModal
            activeEpisodeLabel={
              screen === 'prologue'
                ? 'Prólogo da Nigredo'
                : screen === 'arrival'
                  ? 'Chegada sob a Chuva'
                  : activeEpisodeLabel
            }
            activeSlotLabel={activeSlotLabel}
            isSandbox={isSandbox}
            isUnboundSession={!boundSession}
            storageAvailable={storageAvailable}
            slotConflictMessage={slotConflict ? CROSS_TAB_CONFLICT_MESSAGE : null}
            canReloadConflictedSlot={canReloadConflictedSlot}
            canSaveNow={!isSandbox && (screen === 'playing' || screen === 'interval')}
            hasUnsavedChanges={hasAnyUnsavedWork}
            unsavedDraftNotice={unsavedDraftNotice}
            saveStatusMessage={saveStatusMessage}
            saveErrorMessage={saveErrorMessage}
            showCompanionAid={world.showCompanionAid}
            canRestartScene={screen === 'playing'}
            pendingLeaveAction={pauseLeaveTarget}
            onChangePendingLeaveAction={setPauseLeaveTarget}
            onResume={() => {
              setPauseLeaveTarget(null);
              setIsPaused(false);
            }}
            onQuickSave={handleQuickSave}
            onOpenSaveSlots={() => {
              setSaveErrorMessage(null);
              setFullSlotsForNewGame(false);
              refreshSlotInventory();
              setSaveLoadMode('save');
            }}
            onOpenJournalForExport={() => {
              setIsPaused(false);
              setPauseLeaveTarget(null);
              setJournalOpen(true);
            }}
            onReloadConflictedSlot={handleReloadConflictedSlot}
            onOpenOptions={() => setOptionsOpen(true)}
            onReturnToMainMenu={handleReturnToMainMenu}
            onExitGame={handleExitGame}
            onToggleCompanionAid={() =>
              setWorld((prev) => ({ ...prev, showCompanionAid: !prev.showCompanionAid }))
            }
            onOpenPortalMap={() => {
              setIsPaused(false);
              setPauseLeaveTarget(null);
              setJournalOpen(false);
              setPersonalStorageOpen(false);
              setPortalMapOpen(true);
            }}
            onReplayPrologue={
              screen !== 'prologue' ? () => handleReplayPrologue(screen) : undefined
            }
            onRestartCurrentScene={handleRestartCurrentScene}
            onExitSandbox={isSandbox ? handleExitSandbox : undefined}
          />
        )}

        {saveLoadMode !== null && (
          <SaveLoadModal
            mode={saveLoadMode}
            slots={saveSlots}
            slotEntries={slotEntries}
            activeSlotId={activeSlotId}
            boundSlotId={effectiveBoundSlotId}
            storageAvailable={storageAvailable}
            slotConflictMessage={slotConflict ? CROSS_TAB_CONFLICT_MESSAGE : null}
            currentEpisodeLabel={activeEpisodeLabel}
            isSandbox={isSandbox}
            fullSlotsForNewGame={fullSlotsForNewGame}
            errorMessage={saveErrorMessage}
            statusMessage={saveStatusMessage}
            onLoadSlot={handleLoadSlot}
            onSaveToSlot={handleSaveToSlot}
            onCreateNewSlotSave={handleCreateNewSlotSave}
            onStartNewGameInSlot={startFreshGameInSlot}
            onDeleteSlot={handleDeleteSlot}
            onClose={() => {
              setFullSlotsForNewGame(false);
              setSaveLoadMode(null);
            }}
          />
        )}

        {optionsOpen && (
          <OptionsModal
            settings={settings}
            settingsError={settingsError}
            onUpdateSettings={handleUpdateSettings}
            onResetDefaults={handleResetSettings}
            onClose={() => setOptionsOpen(false)}
          />
        )}

        {creditsOpen && <CreditsModal onClose={() => setCreditsOpen(false)} />}
      </Suspense>
    </div>
  );
}
