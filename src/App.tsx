/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Pause, Volume2, VolumeX } from 'lucide-react';
import { ArrivalView } from './components/ArrivalView';
import { Encounter001View } from './components/Encounter001View';
import {
  MorningEncounterView,
  SharedMorningEpisodeId,
} from './components/encounter/MorningEncounterView';
import { PrologueView } from './components/PrologueView';
import { TitleScreen } from './components/TitleScreen';
import { TopNavigation } from './components/TopNavigation';
import { VisitIntervalView } from './components/VisitIntervalView';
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
  EncounterAudioCue,
  enterCafeIntoEncounter001,
  enterDwellingSilence,
  exitDwellingSilence,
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
  demonstrateLightRelationIn002,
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
  advanceCatTrajectory004,
  advancePortal1Morning,
  advanceSpatialWalkIn007,
  askEverydayTopicPortal1Morning,
  eraseChalkLineIn005,
  holdWarmCupIn006,
  inspectSecondCupIn004,
  isPortal1MorningId,
  listenChairCreakIn009,
  moveBlackLidIn007,
  moveSecondCupIn004,
  noticeSmallNapkinIn005,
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
  useKeyOnCellarDoorIn007,
  wipeChalkRegionIn005,
  wipeStickySugarIn005,
} from './game/morningsPortal1';
import {
  loadSugarOntoSpoon,
  moveHeldKettle,
  moveTabletopCupFreely,
  nudgeCupOnOakTable,
  pickUpKettle,
  setDownKettle,
  settleTabletopCup,
  stepFreeKettlePour,
  stirFreeCoffeeOnTable,
  sweetenFreeCoffeeOnTable,
  tiltKettleForPour,
  useSpoonOnCup,
} from './game/livingWorld';
import { updateNarrativeObject } from './game/narrativeObjects';
import {
  advanceCampaignToNextEpisode,
  advanceContemplativeScene,
  beginContemplativeScene,
  canAccessLimiarPerspective,
  cancelContemplativeScene,
  executeSceneAction,
  getContemplativeBeats,
  isUnifiedContemplativeEpisode,
  navigateToPerspective,
  syncScene002FromTable,
  syncScene014FromTable,
} from './game/scenes';

const BancadaView = lazy(() =>
  import('./components/BancadaView').then((m) => ({ default: m.BancadaView }))
);
const CadernoModal = lazy(() =>
  import('./components/CadernoModal').then((m) => ({ default: m.CadernoModal }))
);
const LimiarView = lazy(() =>
  import('./components/LimiarView').then((m) => ({ default: m.LimiarView }))
);
const MesaVivaView = lazy(() =>
  import('./components/MesaVivaView').then((m) => ({ default: m.MesaVivaView }))
);
const PauseModal = lazy(() =>
  import('./components/PauseModal').then((m) => ({ default: m.PauseModal }))
);
const PortalCupCompanion = lazy(() =>
  import('./components/PortalCupCompanion').then((m) => ({ default: m.PortalCupCompanion }))
);
const PortalMapModal = lazy(() =>
  import('./components/PortalMapModal').then((m) => ({ default: m.PortalMapModal }))
);
const SalaView = lazy(() =>
  import('./components/SalaView').then((m) => ({ default: m.SalaView }))
);
const UltimoGoleModal = lazy(() =>
  import('./components/ultimoGole/UltimoGoleModal').then((m) => ({
    default: m.UltimoGoleModal,
  }))
);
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
  clearWorldState,
  cloneWorldState,
  createInitialWorldState,
  loadWorldState,
  saveWorldState,
} from './game/storage';
import {
  beginNextVisitFromInterval,
  canDepartCurrentVisit,
  completeFarewellToInterval,
  createIsolatedRevisitSession,
  departCurrentVisit,
  exitIsolatedRevisitSession,
  requiresVisitDepartureCycle,
  returnToSameVisitFromFarewell,
  routeCompanionAdvance,
} from './game/visitLifecycle';
import {
  createFreeWritingPage,
  deletePersonalVestige,
  deletePersonalWritingPage,
  relocatePersonalVestige,
  reorderPersonalWritingPage,
  reopenSealedLetter007AtLimiar,
  saveChairPlacement009,
  saveCup008PersonalCoffee,
  saveDoorPaper010,
  savePersonalJar003,
  savePersonalVestige,
  saveSealedLetter007,
  toggleSavedSilenceCard,
  upsertPersonalWritingPage,
} from './game/ultimoGole';
import {
  CameraFraming,
  ChairPlacement009,
  CoffeeDrink,
  DialogueChoice,
  EpisodeId,
  GameScreenState,
  InkStroke,
  JarId,
  ManifestationId,
  PaperSheetState,
  PersonalVestigeArtifact,
  PerspectiveId,
  StorageLocationId,
  TableObjectId,
  UltimoGoleEpisodeId,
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
      cafeAudio.playDoorScratch();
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
    case 'door_knock':
      cafeAudio.playDoorKnock();
      return;
    case 'none':
    default:
      return;
  }
}

export default function App() {
  const initialLoad = useMemo(() => loadWorldState(), []);
  const [hasSavedSession, setHasSavedSession] = useState<boolean>(initialLoad.hasSavedSession);
  const [world, setWorld] = useState<WorldState>(() => initialLoad.state);
  const [screen, setScreen] = useState<GameScreenState>(() => {
    if (!shouldAutostart()) return 'title';
    if (initialLoad.hasSavedSession && initialLoad.state.visit.phase === 'departed') {
      return 'interval';
    }
    if (
      initialLoad.hasSavedSession &&
      initialLoad.state.dramaturgia.sceneRuntime.arrivedFromRain
    ) {
      return 'playing';
    }
    return 'arrival';
  });
  // Tracks where a manual "Rever o Prólogo" replay should return without disturbing saved state
  const [prologueReturnScreen, setPrologueReturnScreen] = useState<GameScreenState | null>(null);
  const [journalOpen, setJournalOpen] = useState<boolean>(false);
  const [portalMapOpen, setPortalMapOpen] = useState<boolean>(false);
  const [ultimoGoleEpisode, setUltimoGoleEpisode] = useState<UltimoGoleEpisodeId | null>(null);
  const [freeCafeExplore, setFreeCafeExplore] = useState<boolean>(false);

  // Sandbox isolation: jumping via PortalMapModal snapshots the saved campaign and never overwrites localStorage
  const [sandboxCampaignBackup, setSandboxCampaignBackup] = useState<WorldState | null>(null);
  const isSandbox = sandboxCampaignBackup !== null;

  // Scene entry snapshot: allows "Reiniciar Cena Atual" without touching prior completed episodes or saved campaign
  const sceneEntrySnapshotRef = useRef<WorldState>(cloneWorldState(world));
  const lastTrackedEpisodeRef = useRef<EpisodeId>(world.dramaturgia.activeEpisodeId);

  useEffect(() => {
    const activeId = world.dramaturgia.activeEpisodeId;
    if (activeId !== lastTrackedEpisodeRef.current) {
      lastTrackedEpisodeRef.current = activeId;
      sceneEntrySnapshotRef.current = cloneWorldState(world);
    }
  }, [world]);

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Persist world state automatically (debounced) — includes 'interval' so departed state survives reload;
  // NEVER overwrites saved campaign during Revisit Sandbox, Title, Prologue, or initial Arrival.
  useEffect(() => {
    if (
      screen === 'title' ||
      screen === 'prologue' ||
      screen === 'arrival' ||
      isSandbox
    ) {
      return;
    }
    const handle = window.setTimeout(() => {
      saveWorldState(world);
      setHasSavedSession(true);
    }, 280);
    return () => window.clearTimeout(handle);
  }, [world, screen, isSandbox]);

  // Sync mute, pause state, text-SFX mute & 5 independent audio channels to Web Audio engine
  useEffect(() => {
    cafeAudio.setMuted(world.muted);
    cafeAudio.setPaused(screen === 'paused');
    cafeAudio.setTextSfxMuted(world.textSfxMuted);
    cafeAudio.setVolumes({
      ambience: world.ambienceVolume,
      music: world.musicVolume,
      sfx: world.sfxVolume,
      voice: world.voiceVolume,
      textSfx: world.textSfxVolume,
    });
  }, [
    world.muted,
    world.ambienceVolume,
    world.musicVolume,
    world.sfxVolume,
    world.voiceVolume,
    world.textSfxVolume,
    world.textSfxMuted,
    screen,
  ]);

  // Determine whether we are currently inside one of the seated eye-level morning encounters (001–010, 014)
  const activeMorningId = world.dramaturgia.activeEpisodeId;
  const isSharedMorningId =
    activeMorningId === '002' ||
    activeMorningId === '003' ||
    isPortal1MorningId(activeMorningId) ||
    activeMorningId === '014';
  const isSeatedMorningId = activeMorningId === '001' || isSharedMorningId;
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

  // Centralized navigation used by TopNav, Views, Dialogue Effects, and keyboard shortcuts 1–4
  // STRICT VISIT RULE: Changing perspective NEVER automatically advances to another episode!
  const handleSelectPerspective = useCallback(
    (perspective: PerspectiveId) => {
      cafeAudio.playMaterialTouch('copper');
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
    [isSandbox]
  );

  // Global keyboard shortcuts during play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen === 'title' ||
        screen === 'prologue' ||
        screen === 'arrival' ||
        screen === 'interval'
      ) {
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape') {
          if (ultimoGoleEpisode) setUltimoGoleEpisode(null);
          else if (journalOpen) setJournalOpen(false);
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (ultimoGoleEpisode) {
          setUltimoGoleEpisode(null);
        } else if (portalMapOpen) {
          setPortalMapOpen(false);
        } else if (journalOpen) {
          setJournalOpen(false);
        } else {
          setScreen((prev) => (prev === 'paused' ? 'playing' : 'paused'));
        }
        return;
      }

      if (screen === 'paused') return;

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
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setWorld((prev) => ({ ...prev, muted: !prev.muted }));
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
    journalOpen,
    portalMapOpen,
    ultimoGoleEpisode,
    isAnySeatedEncounterActive,
    isContextualTabletopLook,
    handleSelectPerspective,
  ]);

  const enterCafe = useCallback(
    (reset: boolean) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setJournalOpen(false);
      setPortalMapOpen(false);
      setUltimoGoleEpisode(null);
      setSandboxCampaignBackup(null);
      setFreeCafeExplore(false);
      setPrologueReturnScreen(null);

      if (reset) {
        clearWorldState();
        const fresh = createInitialWorldState();
        setWorld(fresh);
        sceneEntrySnapshotRef.current = cloneWorldState(fresh);
        lastTrackedEpisodeRef.current = fresh.dramaturgia.activeEpisodeId;
        setHasSavedSession(false);
        cafeAudio.startAmbience('desert');
        document.body.dataset.state = 'prologue';
        setScreen('prologue');
        return;
      }

      // Resuming a saved night NEVER forces the prologue again!
      // If the player saved after departing a visit, return cleanly to the temporal interval without auto-starting the next morning.
      if (world.visit.phase === 'departed') {
        cafeAudio.startAmbience(world.visit.farewellCompleted ? 'street' : 'interior');
        document.body.dataset.state = 'interval';
        setScreen('interval');
        return;
      }

      // If player hadn't crossed the rainy door yet, resume at arrival
      if (!world.dramaturgia.sceneRuntime.arrivedFromRain) {
        cafeAudio.startAmbience('street');
        document.body.dataset.state = 'arrival';
        setScreen('arrival');
        return;
      }

      cafeAudio.startAmbience('table');
      document.body.dataset.state = 'playing';
      setScreen('playing');
    },
    [
      world.visit.phase,
      world.visit.farewellCompleted,
      world.dramaturgia.sceneRuntime.arrivedFromRain,
    ]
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
      document.body.dataset.state = target;
      setScreen(target);
      return;
    }
    setWorld((prev) => ({
      ...prev,
      prologueSeen: true,
      prologueSkipped: false,
    }));
    cafeAudio.setAcousticEnvironment('street');
    document.body.dataset.state = 'arrival';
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
      document.body.dataset.state = target;
      setScreen(target);
      return;
    }
    setWorld((prev) => ({
      ...prev,
      prologueSeen: true,
      prologueSkipped: true,
    }));
    cafeAudio.setAcousticEnvironment('street');
    document.body.dataset.state = 'arrival';
    setScreen('arrival');
  }, [prologueReturnScreen]);

  const handleReplayPrologue = useCallback((returnTo: GameScreenState) => {
    setJournalOpen(false);
    setPortalMapOpen(false);
    setPrologueReturnScreen(returnTo);
    cafeAudio.startAmbience('desert');
    document.body.dataset.state = 'prologue';
    setScreen('prologue');
  }, []);

  const handleEnterFromRain = useCallback(() => {
    setWorld((prev) => {
      const res = enterCafeIntoEncounter001(prev);
      sceneEntrySnapshotRef.current = cloneWorldState(res.world);
      lastTrackedEpisodeRef.current = res.world.dramaturgia.activeEpisodeId;
      saveWorldState(res.world);
      return res.world;
    });
    setHasSavedSession(true);
    document.body.dataset.state = 'playing';
    setScreen('playing');
  }, []);

  // Voluntary departure from the café after a completed morning (enters Farewell -> Temporal Interval)
  const handleDepartVisit = useCallback(() => {
    if (isSandbox) return;
    if (!canDepartCurrentVisit(world)) return;
    setJournalOpen(false);
    setPortalMapOpen(false);
    setUltimoGoleEpisode(null);
    setFreeCafeExplore(false);
    setWorld((prev) => {
      if (!canDepartCurrentVisit(prev)) return prev;
      const departed = departCurrentVisit(prev);
      saveWorldState(departed);
      return departed;
    });
    setHasSavedSession(true);
    cafeAudio.playWoodCreak();
    cafeAudio.setAcousticEnvironment('interior');
    document.body.dataset.state = 'interval';
    setScreen('interval');
  }, [isSandbox, world]);

  const handleCompleteFarewell = useCallback(() => {
    cafeAudio.playDepartureSequence();
    setWorld((prev) => {
      const next = completeFarewellToInterval(prev);
      if (!isSandbox) {
        saveWorldState(next);
      }
      return next;
    });
    if (!isSandbox) setHasSavedSession(true);
  }, [isSandbox]);

  const handleStayFromInterval = useCallback(() => {
    cafeAudio.playMaterialTouch('ceramic');
    setWorld((prev) => {
      const stayed = returnToSameVisitFromFarewell(prev);
      if (!isSandbox) {
        saveWorldState(stayed);
      }
      return stayed;
    });
    cafeAudio.setAcousticEnvironment('table');
    document.body.dataset.state = 'playing';
    setScreen('playing');
  }, [isSandbox]);

  const handleReturnNextMorningFromInterval = useCallback(() => {
    cafeAudio.playThresholdEntry();
    setFreeCafeExplore(false);
    setWorld((prev) => {
      const next = beginNextVisitFromInterval(prev);
      if (next !== prev) {
        sceneEntrySnapshotRef.current = cloneWorldState(next);
        lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
        if (!isSandbox) {
          saveWorldState(next);
        }
      }
      return next;
    });
    if (!isSandbox) setHasSavedSession(true);
    document.body.dataset.state = 'playing';
    setScreen('playing');
  }, [isSandbox]);

  const handleSaveAndExitFromInterval = useCallback(() => {
    setWorld((prev) => {
      const finalized = prev.visit.farewellCompleted ? prev : completeFarewellToInterval(prev);
      if (!isSandbox) {
        saveWorldState(finalized);
      }
      return finalized;
    });
    if (!isSandbox) setHasSavedSession(true);
    setJournalOpen(false);
    setPortalMapOpen(false);
    document.body.dataset.state = 'title';
    setScreen('title');
  }, [isSandbox]);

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
      const res = sipCupInEncounter001(prev);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleEncounterMoveCup = useCallback((logicalX: number, logicalY: number) => {
    setWorld((prev) => {
      const res = moveCupInEncounter001(prev, logicalX, logicalY);
      if (res.changed && res.audioCue !== 'none') {
        playEncounterAudioCue(res.audioCue);
      }
      return res.world;
    });
  }, []);

  const handleEncounterRefillCup = useCallback(() => {
    setWorld((prev) => {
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
    setWorld((prev) => enterDwellingSilence(prev).world);
  }, []);

  const handleEncounterExitSilence = useCallback(() => {
    setWorld((prev) => exitDwellingSilence(prev).world);
  }, []);

  const handleEncounterCycleBodeIdle = useCallback(() => {
    setWorld((prev) => {
      const res = applyBodeIdleCycle(prev);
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

  // Shared morning encounter handlers (002–010, 014)
  const handleMorningAdvance = useCallback((choiceId: string) => {
    setWorld((prev) => {
      const id = prev.dramaturgia.activeEpisodeId;
      const res = isPortal1MorningId(id)
        ? advancePortal1Morning(prev, id, choiceId)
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
  }, []);

  const handleMorningFraming = useCallback((framing: CameraFraming) => {
    setWorld((prev) =>
      isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? setPortal1MorningFraming(prev, framing).world
        : setActiveMorningFraming(prev, framing).world
    );
  }, []);

  const handleMorningSip = useCallback(() => {
    setWorld((prev) => {
      const res = isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? sipCoffeeInPortal1Morning(prev)
        : sipCoffeeInActiveMorning(prev);
      if (res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleMorningRefill = useCallback(() => {
    setWorld((prev) => {
      const res = isPortal1MorningId(prev.dramaturgia.activeEpisodeId)
        ? refillCoffeeInPortal1Morning(prev)
        : refillCoffeeInActiveMorning(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const lastSpoonSoundAtRef = useRef<number>(0);
  const handleRotateSpoon002 = useCallback((delta = 32) => {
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
  }, []);

  const handleToggleClothFilter002 = useCallback(() => {
    setWorld((prev) => {
      const res = toggleClothFilterIn002(prev, false, true);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleSetClothCoverage002 = useCallback((coverage: number) => {
    setWorld((prev) => {
      const res = setClothCoverageIn002(prev, coverage, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleDemonstrateLight002 = useCallback(() => {
    setWorld((prev) => {
      const res = demonstrateLightRelationIn002(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleAutonomousSilentPour009 = useCallback(() => {
    setWorld((prev) => {
      const res = triggerAutonomousSilentPourIn009(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleOpenJarInMorning003 = useCallback((jarId: JarId) => {
    setWorld((prev) => {
      const res = openJarIn003(prev, jarId, true);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handlePullCork003 = useCallback(() => {
    setWorld((prev) => {
      const res = pullCorkIn003(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleRotateJar003 = useCallback((deltaDeg: number) => {
    setWorld((prev) => {
      const res = rotateJarIn003(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleTouchCrackInMorning003 = useCallback(() => {
    setWorld((prev) => {
      const res = touchCrackIn003(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleAdvanceChalkboardErase003 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceChalkboardEraseIn003(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleRotateCup014 = useCallback((deltaDeg: number) => {
    setWorld((prev) => {
      const res = rotateCupIn014(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  // Portal I (004–010) tactile interaction handlers (direct manipulation unified with narrative!)
  const handleInspectSecondCup004 = useCallback(() => {
    setWorld((prev) => {
      const res = inspectSecondCupIn004(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleMoveSecondCup004 = useCallback((logicalX: number, logicalY: number) => {
    setWorld((prev) => {
      const res = moveSecondCupIn004(prev, logicalX, logicalY, { allowStepAdvance: true });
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
    []
  );

  const handleEraseChalkLine005 = useCallback(() => {
    setWorld((prev) => {
      const res = eraseChalkLineIn005(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleWipeChalkRegion005 = useCallback(
    (line: 'minor' | 'main', segmentIndex: number) => {
      setWorld((prev) => {
        const res = wipeChalkRegionIn005(prev, line, segmentIndex, { allowStepAdvance: true });
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    []
  );

  const handleNoticeSmallNapkin005 = useCallback(() => {
    setWorld((prev) => {
      const res = noticeSmallNapkinIn005(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleRotateContrastCup006 = useCallback((deltaDeg: number) => {
    setWorld((prev) => {
      const res = rotateContrastCupIn006(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleOrientMirror006 = useCallback((deltaDeg: number) => {
    setWorld((prev) => {
      const res = orientMirrorIn006(prev, deltaDeg);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleHoldWarmCup006 = useCallback(() => {
    setWorld((prev) => {
      const res = holdWarmCupIn006(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleToggleBlackLid007 = useCallback(() => {
    setWorld((prev) => {
      const res = toggleBlackLidIn007(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleMoveBlackLid007 = useCallback((logicalX: number, logicalY: number) => {
    setWorld((prev) => {
      const res = moveBlackLidIn007(prev, logicalX, logicalY, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleTouchRustyKey007 = useCallback(() => {
    setWorld((prev) => {
      const res = touchRustyKeyIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleUseKeyOnCellarDoor007 = useCallback(() => {
    setWorld((prev) => {
      const res = useKeyOnCellarDoorIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleToggleSpatialZone007 = useCallback(() => {
    setWorld((prev) => {
      const res = toggleSpatialZoneIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleStepSpatialStage007 = useCallback(
    (stage: 'table' | 'hall_mid' | 'cellar_threshold') => {
      setWorld((prev) => {
        const res = stepSpatialStageIn007(prev, stage);
        if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
        return res.world;
      });
    },
    []
  );

  const handleAdvanceSpatialWalk007 = useCallback(() => {
    setWorld((prev) => {
      const res = advanceSpatialWalkIn007(prev);
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleScoopSugar008 = useCallback(() => {
    setWorld((prev) => {
      const res = scoopSugarIntoCupIn008(prev, { allowStepAdvance: true });
      if (res.changed && res.audioCue !== 'none') playEncounterAudioCue(res.audioCue);
      return res.world;
    });
  }, []);

  const handleStirCoffee008 = useCallback(() => {
    setWorld((prev) => {
      const res = stirCoffeeIn008(prev);
      if (res.changed) {
        cafeAudio.playSpoonStir();
      }
      return res.world;
    });
  }, []);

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
      const res = nudgeCupOnOakTable(prev);
      if (res.feedback.audioCue === 'ceramic' && !prev.muted) {
        cafeAudio.playMaterialTouch('ceramic');
      }
      return res.world;
    });
  }, []);

  const lastCupSlideSoundAtRef = useRef<number>(0);
  const handleMoveTabletopCupFreely = useCallback((logicalX: number, logicalY: number) => {
    setWorld((prev) => {
      const res = moveTabletopCupFreely(prev, logicalX, logicalY);
      if (res.moved && !prev.muted) {
        const now = performance.now();
        if (now - lastCupSlideSoundAtRef.current >= 360) {
          lastCupSlideSoundAtRef.current = now;
          cafeAudio.playCupSlide();
        }
      }
      return res.world;
    });
  }, []);

  const handleSettleTabletopCup = useCallback(() => {
    setWorld((prev) => settleTabletopCup(prev));
  }, []);

  const handleSweetenFreeCoffee = useCallback(() => {
    setWorld((prev) => {
      const res = sweetenFreeCoffeeOnTable(prev);
      if (res.changed && !prev.muted) {
        cafeAudio.playMaterialTouch('silver');
      }
      return res.world;
    });
  }, []);

  const handleStirFreeCoffee = useCallback(() => {
    setWorld((prev) => {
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
  const handleTiltKettle = useCallback((pouring: boolean) => {
    setWorld((prev) => {
      const res = tiltKettleForPour(prev, pouring);
      if (res.pouring && !prev.muted) {
        const now = performance.now();
        if (now - lastKettlePourSoundAtRef.current >= 500) {
          lastKettlePourSoundAtRef.current = now;
          cafeAudio.playPour();
        }
      }
      return res.world;
    });
  }, []);

  const handleStepKettlePour = useCallback((amount = 0.08) => {
    setWorld((prev) => {
      const res = stepFreeKettlePour(prev, amount);
      if (res.transferred > 0 && !prev.muted) {
        const now = performance.now();
        if (now - lastKettlePourSoundAtRef.current >= 650) {
          lastKettlePourSoundAtRef.current = now;
          cafeAudio.playPour();
        }
      }
      return res.world;
    });
  }, []);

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

  // Unified executable Scene Engine dispatcher (for episodes 011..036 & optional companion)
  const handleSceneAction = useCallback((episodeId: EpisodeId, actionId: string, payload?: unknown) => {
    setWorld((prev) => {
      const result = executeSceneAction(prev, episodeId, actionId, payload);
      if (result.sensory?.audio) {
        cafeAudio.playSceneCue(result.sensory.audio);
      }
      return result.world;
    });
  }, []);

  // Explicit visit conclusion -> next morning transition (001–010 MUST always go through unified Farewell -> Interval!)
  const handleAdvanceCampaignEpisode = useCallback(() => {
    const activeId = world.dramaturgia.activeEpisodeId;
    if (!isSandbox && requiresVisitDepartureCycle(activeId)) {
      handleDepartVisit();
      return;
    }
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
  }, [isSandbox, world.dramaturgia.activeEpisodeId, handleDepartVisit]);

  const handleMoveObject = useCallback((id: TableObjectId, x: number, y: number) => {
    setWorld((prev) => {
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
      activeId === '014'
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
  // and freezes cleanly whenever Pause / Caderno / PortalMap / UltimoGole overlay is active.
  useEffect(() => {
    const isPausedOrOverlay =
      screen !== 'playing' || journalOpen || portalMapOpen || ultimoGoleEpisode !== null;
    if (isPausedOrOverlay) return;
    if (world.perspective === 'mesa') return;
    const handle = window.setInterval(() => {
      setWorld((prev) => stepEncounterWorldTime(prev, 1, limiarResonance));
    }, 1000);
    return () => window.clearInterval(handle);
  }, [screen, journalOpen, portalMapOpen, ultimoGoleEpisode, world.perspective, limiarResonance]);

  // Isolated Sandbox jump from PortalMapModal (NEVER corrupts or overwrites saved campaign)
  const handleJumpToEpisodeSandbox = useCallback(
    (episodeId: EpisodeId) => {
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
        const session = createIsolatedRevisitSession(sandboxCampaignBackup ?? prev, episodeId);
        if (!sandboxCampaignBackup) {
          setSandboxCampaignBackup(session.campaignBackup);
        }
        sceneEntrySnapshotRef.current = cloneWorldState(session.revisitWorld);
        lastTrackedEpisodeRef.current = session.revisitWorld.dramaturgia.activeEpisodeId;
        return session.revisitWorld;
      });
    },
    [sandboxCampaignBackup]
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
    cafeAudio.playMaterialTouch('paper');
    const restored = exitIsolatedRevisitSession(sandboxCampaignBackup);
    setWorld(restored);
    sceneEntrySnapshotRef.current = cloneWorldState(restored);
    lastTrackedEpisodeRef.current = restored.dramaturgia.activeEpisodeId;
    setSandboxCampaignBackup(null);
    setFreeCafeExplore(false);
    setPortalMapOpen(false);
    setScreen('playing');
  }, [sandboxCampaignBackup]);

  const handleRestartCurrentScene = useCallback(() => {
    cafeAudio.playMaterialTouch('paper');
    const snapshot = cloneWorldState(sceneEntrySnapshotRef.current);
    setWorld(snapshot);
    setFreeCafeExplore(false);
    setScreen('playing');
  }, []);

  const handleEndNight = useCallback(() => {
    if (!isSandbox) {
      saveWorldState(world);
      setHasSavedSession(true);
    } else if (sandboxCampaignBackup) {
      saveWorldState(sandboxCampaignBackup);
      setHasSavedSession(true);
      setWorld(cloneWorldState(sandboxCampaignBackup));
      setSandboxCampaignBackup(null);
    }
    setJournalOpen(false);
    setPortalMapOpen(false);
    setScreen('title');
  }, [isSandbox, world, sandboxCampaignBackup]);

  const handleEpisodeAction = useCallback(
    (
      episodeId: EpisodeId,
      mode: 'primary' | 'secondary' | 'observe' | 'rule' | 'ruptura1_object' | 'thermometer',
      payload?: string | number
    ) => {
      if (episodeId === '013' || episodeId === '035') {
        cafeAudio.playDoorBell();
      } else if (episodeId === '008' || episodeId === '020') {
        cafeAudio.playPour();
      } else if (episodeId === '015') {
        cafeAudio.playMaterialTouch('silver');
      } else {
        cafeAudio.playManifestationChime();
      }
      setWorld((prev) => applyEpisodeAction(prev, episodeId, mode, payload));
    },
    []
  );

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

  const handleBrewDrink = useCallback((drink: CoffeeDrink) => {
    setWorld((prev) => {
      const alreadySaved = prev.savedDrinks.some((d) => d.name === drink.name);
      const nextSaved = alreadySaved ? prev.savedDrinks : [drink, ...prev.savedDrinks].slice(0, 10);
      const activeId = prev.dramaturgia.activeEpisodeId;
      const nextNarrativeObjects = updateNarrativeObject(prev.narrativeObjects, 'xicara_primeira', {
        present: true,
        status: `Cheia com ${drink.name}`,
        removeProperties: ['vazia'],
        addProperties: [
          drink.prepMode === 'artesanal' ? 'preparo_artesanal' : 'preparo_rapido',
          'quente',
        ],
        event: {
          episodeId: activeId,
          text: `Recebeu "${drink.name}" na bancada (${drink.bodyNote}).`,
        },
      });

      return {
        ...prev,
        currentDrink: drink,
        savedDrinks: nextSaved,
        narrativeObjects: nextNarrativeObjects,
        lastObservation: `Você preparou "${drink.name}". ${drink.bodyNote ?? 'O vapor quente aguarda na xícara sobre a mesa.'}`,
        tableObjects: {
          ...prev.tableObjects,
          xicara: {
            ...prev.tableObjects.xicara,
            fill: drink.initialFill ?? 0.9,
            heat: Math.max(drink.initialHeat ?? 0.88, drink.steamStrength),
            active: true,
          },
          bule: {
            ...prev.tableObjects.bule,
            fill: 1.0,
            heat: 0.96,
            active: true,
          },
        },
        dramaturgia: {
          ...prev.dramaturgia,
          sceneRuntime: {
            ...prev.dramaturgia.sceneRuntime,
            brewedInActiveScene: true,
            scene001FirstCoffeeServed: true,
          },
        },
      };
    });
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

  // O Último Gole & Transformed Caderno do Porão local personal memory handlers (§2–§7)
  const handleOpenUltimoGole = useCallback((episodeId: UltimoGoleEpisodeId) => {
    cafeAudio.playPaperRustle();
    setJournalOpen(false);
    setPortalMapOpen(false);
    setUltimoGoleEpisode(episodeId);
  }, []);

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

  const handleSaveCup008Coffee = useCallback(
    (input: {
      name: string;
      roastNote: string;
      sugarScoops: number;
      temperatureLabel: string;
      stirred: boolean;
      tastingReflection: string;
    }) => {
      setWorld((prev) => saveCup008PersonalCoffee(prev, input));
    },
    []
  );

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

  const registeredIds = useMemo(
    () => world.journalEntries.map((e) => e.id),
    [world.journalEntries]
  );

  if (screen === 'title') {
    return (
      <TitleScreen
        hasSavedSession={hasSavedSession}
        isDepartedWaitingReturn={world.visit.phase === 'departed'}
        onStartNew={() => enterCafe(true)}
        onContinue={() => enterCafe(false)}
        onReplayPrologue={() => handleReplayPrologue('title')}
      />
    );
  }

  if (screen === 'prologue') {
    return (
      <PrologueView
        reducedMotion={world.reducedMotion}
        muted={world.muted}
        voiceVolume={world.voiceVolume}
        textSpeed={world.textSpeed}
        textAnimationEnabled={world.textAnimationEnabled}
        isReplay={prologueReturnScreen !== null}
        onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
        onComplete={handleCompletePrologue}
        onSkip={handleSkipPrologue}
      />
    );
  }

  if (screen === 'arrival') {
    const rtArrival = world.dramaturgia.sceneRuntime;
    return (
      <ArrivalView
        reducedMotion={world.reducedMotion}
        contemplativeActive={
          rtArrival.contemplativeActive && rtArrival.contemplativeEpisodeId === '001'
        }
        onEnterDoor={handleEnterFromRain}
        onStartContemplative={() => handleStartContemplative('001')}
        onAdvanceContemplative={handleAdvanceContemplative}
        onCancelContemplative={handleCancelContemplative}
      />
    );
  }

  if (screen === 'interval') {
    return (
      <VisitIntervalView
        world={world}
        onCompleteFarewell={handleCompleteFarewell}
        onStayAtCafe={handleStayFromInterval}
        onReturnNextMorning={handleReturnNextMorningFromInterval}
        onSaveAndExitToTitle={handleSaveAndExitFromInterval}
      />
    );
  }

  const rt = world.dramaturgia.sceneRuntime;
  const activeEpisode = getEpisode(world.dramaturgia.activeEpisodeId);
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
    portalMapOpen || journalOpen || ultimoGoleEpisode !== null || screen === 'paused';

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-[#17191E] ${
        world.largeText ? 'text-scale-large' : ''
      } ${world.reducedMotion ? 'reduced-motion' : ''}`}
    >
      {/* Hide permanent 4-region TopNavigation during seated morning encounters AND contextual top-down table looks */}
      {!isAnySeatedEncounterActive && !isContextualTabletopLook && (
        <TopNavigation
          perspective={world.perspective}
          journalCount={world.journalEntries.length + world.dramaturgia.completedEpisodes.length}
          muted={world.muted}
          hasCoffee={Boolean(world.currentDrink)}
          coffeeName={world.currentDrink?.name}
          showLimiarTab={canAccessLimiarPerspective(world, { isSandbox })}
          onSelectPerspective={handleSelectPerspective}
          onOpenJournal={() => {
            cafeAudio.playMaterialTouch('paper');
            setPortalMapOpen(false);
            setJournalOpen(true);
          }}
          onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
          onOpenPause={() => setScreen('paused')}
        />
      )}

      {/* Contextual continuity header when leaning over the tabletop during an active morning (keeps conversation & presence alive) */}
      {isContextualTabletopLook && (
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
              onClick={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
              aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
              title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/82 hover:bg-[#15171D] rounded-sm transition-colors cursor-pointer"
            >
              {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setScreen('paused')}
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
      {isSeatedMorningId && !isAnySeatedEncounterActive && !isContextualTabletopLook && (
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
      {isSandbox && (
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

      <main className="h-full w-full">
        {isEncounter001Active ? (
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
              setJournalOpen(true);
            }}
            onOpenUltimoGole={handleOpenUltimoGole}
            onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
            onOpenPause={() => setScreen('paused')}
            onExploreCafe={() => {
              cafeAudio.playMaterialTouch('copper');
              setFreeCafeExplore(true);
              handleSelectPerspective('mesa');
            }}
            onDepartVisit={isSandbox ? undefined : handleDepartVisit}
            onStartNextMorning={isSandbox ? undefined : handleAdvanceCampaignEpisode}
            contemplativeActive={rt.contemplativeActive && rt.contemplativeEpisodeId === '001'}
            onStartContemplative={() => handleStartContemplative('001')}
            onAdvanceContemplative={handleAdvanceContemplative}
            onCancelContemplative={handleCancelContemplative}
          />
        ) : isSharedMorningActive && isSharedMorningId ? (
          <MorningEncounterView
            world={world}
            episodeId={activeMorningId as SharedMorningEpisodeId}
            paused={anyOverlayPaused}
            isSandbox={isSandbox}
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
            onToggleClothFilter002={handleToggleClothFilter002}
            onSetClothCoverage002={handleSetClothCoverage002}
            onDemonstrateLight002={handleDemonstrateLight002}
            onOpenJar003={handleOpenJarInMorning003}
            onPullCork003={handlePullCork003}
            onRotateJar003={handleRotateJar003}
            onTouchCrack003={handleTouchCrackInMorning003}
            onAdvanceChalkboardErase003={handleAdvanceChalkboardErase003}
            onRotateCup014={handleRotateCup014}
            onInspectSecondCup004={handleInspectSecondCup004}
            onMoveSecondCup004={handleMoveSecondCup004}
            onAdvanceCatTrajectory004={handleAdvanceCatTrajectory004}
            onWipeStickySugar005={handleWipeStickySugar005}
            onEraseChalkLine005={handleEraseChalkLine005}
            onWipeChalkRegion005={handleWipeChalkRegion005}
            onNoticeSmallNapkin005={handleNoticeSmallNapkin005}
            onRotateContrastCup006={handleRotateContrastCup006}
            onOrientMirror006={handleOrientMirror006}
            onHoldWarmCup006={handleHoldWarmCup006}
            onToggleBlackLid007={handleToggleBlackLid007}
            onMoveBlackLid007={handleMoveBlackLid007}
            onTouchRustyKey007={handleTouchRustyKey007}
            onUseKeyOnCellarDoor007={handleUseKeyOnCellarDoor007}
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
              setJournalOpen(true);
            }}
            onOpenUltimoGole={handleOpenUltimoGole}
            onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
            onOpenPause={() => setScreen('paused')}
            onExploreCafe={() => {
              cafeAudio.playMaterialTouch('copper');
              setFreeCafeExplore(false);
              handleMorningFraming('vista_superior');
            }}
            onDepartVisit={isSandbox ? undefined : handleDepartVisit}
            onStartNextMorning={handleAdvanceCampaignEpisode}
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
          />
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
              />
            )}

            {world.perspective === 'bancada' && (
              <BancadaView
                currentDrink={world.currentDrink}
                savedDrinks={world.savedDrinks}
                buleFill={world.tableObjects.bule.fill}
                dramaturgia={world.dramaturgia}
                narrativeObjects={world.narrativeObjects}
                onBrewDrink={handleBrewDrink}
                onRefillBule={handleRefillBule}
                onOpenJar={handleOpenJar003}
                onLabelMedoJar={handleLabelMedo003}
                onTouchCrack003={handleTouchCrack003}
                onSelectPerspective={handleSelectPerspective}
              />
            )}

            {world.perspective === 'mesa' && (
              <MesaVivaView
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
              />
            )}

            {world.perspective === 'limiar' && (
              <LimiarView
                world={world}
                isSandbox={isSandbox}
                registeredIds={registeredIds}
                lanternLit={world.portal1.lanternLitOnStairs}
                heardVoice={world.portal1.heardDoorVoice}
                dramaturgia={world.dramaturgia}
                onUncoverRuptura1Mirror={() =>
                  setWorld((prev) => ({
                    ...prev,
                    limiarMirrorAwakened: true,
                    lastObservation: 'O Bode retira o pano escuro diante do Espelho do Porão.',
                    dramaturgia: {
                      ...prev.dramaturgia,
                      ruptura1Uncovered: true,
                    },
                  }))
                }
                onSelectRuptura1Object={(objectId) =>
                  handleEpisodeAction('ruptura_1', 'ruptura1_object', objectId)
                }
                onRegisterCellarMirror={() => handleRegisterManifestation('espelho_porao')}
                onSelectPerspective={handleSelectPerspective}
                onSceneAction={handleSceneAction}
                onAdvanceCampaignEpisode={handleAdvanceCampaignEpisode}
                onReopenSealedLetter007={handleReopenSealedLetter007}
              />
            )}
          </Suspense>
        )}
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

      <Suspense fallback={null}>
        {portalMapOpen && (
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

        {journalOpen && (
          <CadernoModal
            world={world}
            entries={world.journalEntries}
            completedEpisodes={world.dramaturgia.completedEpisodes}
            episodeOutcomes={world.dramaturgia.sceneRuntime.episodeOutcomes}
            narrativeObjects={world.narrativeObjects}
            savedDrinks={world.savedDrinks}
            playerNotes={world.playerNotes}
            showGoleDeSilencio={
              world.encounter001.conversationFinished ||
              world.dramaturgia.completedEpisodes.includes('001')
            }
            goleDeSilencioNote={world.encounter001.goleDeSilencioNote}
            onUpdateGoleDeSilencio={(note) =>
              setWorld((prev) => setGoleDeSilencioNote(prev, note))
            }
            onUpdateNotes={(notes) => setWorld((prev) => ({ ...prev, playerNotes: notes }))}
            onUpsertWritingPage={handleUpsertWritingPage}
            onCreateFreePage={handleCreateFreePage}
            onDeleteWritingPage={handleDeleteWritingPage}
            onReorderWritingPage={handleReorderWritingPage}
            onRelocateVestige={handleRelocateVestige}
            onDeleteVestige={handleDeleteVestige}
            onReopenSealedLetter007={handleReopenSealedLetter007}
            onToggleSavedSilenceCard={handleToggleSavedSilenceCard}
            onOpenUltimoGole={handleOpenUltimoGole}
            onClose={() => {
              cafeAudio.playNotebookClose();
              setJournalOpen(false);
            }}
          />
        )}

        {ultimoGoleEpisode && (
          <UltimoGoleModal
            world={world}
            episodeId={ultimoGoleEpisode}
            onSaveWritingPage={handleUpsertWritingPage}
            onSaveVestige={handleSaveVestige}
            onSavePersonalJar003={handleSavePersonalJar003}
            onSaveSealedLetter007={handleSaveSealedLetter007}
            onSaveCup008Coffee={handleSaveCup008Coffee}
            onSaveChairPlacement009={handleSaveChairPlacement009}
            onSaveDoorPaper010={handleSaveDoorPaper010}
            onToggleSavedSilenceCard={handleToggleSavedSilenceCard}
            onClose={() => {
              cafeAudio.playNotebookClose();
              setUltimoGoleEpisode(null);
            }}
          />
        )}

        {screen === 'paused' && (
          <PauseModal
            muted={world.muted}
            ambienceVolume={world.ambienceVolume}
            musicVolume={world.musicVolume}
            sfxVolume={world.sfxVolume}
            voiceVolume={world.voiceVolume}
            textSfxVolume={world.textSfxVolume}
            textSfxMuted={world.textSfxMuted}
            textSpeed={world.textSpeed}
            textAnimationEnabled={world.textAnimationEnabled}
            largeText={world.largeText}
            reducedMotion={world.reducedMotion}
            showCompanionAid={world.showCompanionAid}
            activeEpisodeLabel={`${activeEpisode.codeLabel} — ${activeEpisode.title}`}
            isSandbox={isSandbox}
            onResume={() => setScreen('playing')}
            onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
            onChangeVolumes={(next) =>
              setWorld((prev) => ({
                ...prev,
                ambienceVolume: next.ambience ?? prev.ambienceVolume,
                musicVolume: next.music ?? prev.musicVolume,
                sfxVolume: next.sfx ?? prev.sfxVolume,
                voiceVolume: next.voice ?? prev.voiceVolume,
                textSfxVolume: next.textSfx ?? prev.textSfxVolume,
              }))
            }
            onToggleTextSfxMuted={() =>
              setWorld((prev) => ({ ...prev, textSfxMuted: !prev.textSfxMuted }))
            }
            onChangeTextSpeed={(speed) =>
              setWorld((prev) => ({ ...prev, textSpeed: speed }))
            }
            onToggleTextAnimation={() =>
              setWorld((prev) => ({
                ...prev,
                textAnimationEnabled: !prev.textAnimationEnabled,
              }))
            }
            onToggleLargeText={() => setWorld((prev) => ({ ...prev, largeText: !prev.largeText }))}
            onToggleReducedMotion={() =>
              setWorld((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion }))
            }
            onToggleCompanionAid={() =>
              setWorld((prev) => ({ ...prev, showCompanionAid: !prev.showCompanionAid }))
            }
            onOpenPortalMap={() => {
              setScreen('playing');
              setJournalOpen(false);
              setPortalMapOpen(true);
            }}
            onReplayPrologue={() => handleReplayPrologue('playing')}
            onRestartCurrentScene={handleRestartCurrentScene}
            onEndNight={handleEndNight}
            onStartNewGame={() => enterCafe(true)}
            onExitSandbox={isSandbox ? handleExitSandbox : undefined}
          />
        )}
      </Suspense>
    </div>
  );
}
