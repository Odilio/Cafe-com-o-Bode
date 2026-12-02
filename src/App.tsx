/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrivalView } from './components/ArrivalView';
import { BancadaView } from './components/BancadaView';
import { CadernoModal } from './components/CadernoModal';
import { LimiarView } from './components/LimiarView';
import { MesaVivaView } from './components/MesaVivaView';
import { PauseModal } from './components/PauseModal';
import { PortalCupCompanion } from './components/PortalCupCompanion';
import { PortalMapModal } from './components/PortalMapModal';
import { SalaView } from './components/SalaView';
import { TitleScreen } from './components/TitleScreen';
import { TopNavigation } from './components/TopNavigation';
import { cafeAudio } from './game/audio';
import {
  applyEpisodeAction,
  concludeEpisode,
  enterEpisode,
  getEpisode,
  isEpisodeSatisfiedByWorld,
} from './game/dramaturgia';
import { updateNarrativeObject } from './game/narrativeObjects';
import {
  advanceCampaignToNextEpisode,
  advanceContemplativeScene,
  beginContemplativeScene,
  cancelContemplativeScene,
  completeArrivalFromRain,
  executeSceneAction,
  getContemplativeBeats,
  navigateToPerspective,
  syncScene002FromTable,
} from './game/scenes';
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
  CoffeeDrink,
  DialogueChoice,
  EpisodeId,
  GameScreenState,
  JarId,
  ManifestationId,
  PerspectiveId,
  TableObjectId,
  WorldState,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

export default function App() {
  const initialLoad = useMemo(() => loadWorldState(), []);
  const [hasSavedSession, setHasSavedSession] = useState<boolean>(initialLoad.hasSavedSession);
  const [world, setWorld] = useState<WorldState>(() =>
    shouldAutostart() ? completeArrivalFromRain(initialLoad.state) : initialLoad.state
  );
  const [screen, setScreen] = useState<GameScreenState>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [journalOpen, setJournalOpen] = useState<boolean>(false);
  const [portalMapOpen, setPortalMapOpen] = useState<boolean>(false);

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

  // Persist world state automatically (debounced) — NEVER overwrite saved campaign during Revisit Sandbox
  useEffect(() => {
    if (screen === 'title' || screen === 'arrival' || isSandbox) return;
    const handle = window.setTimeout(() => {
      saveWorldState(world);
      setHasSavedSession(true);
    }, 350);
    return () => window.clearTimeout(handle);
  }, [world, screen, isSandbox]);

  // Sync mute state to Web Audio engine
  useEffect(() => {
    cafeAudio.setMuted(world.muted || screen === 'paused');
  }, [world.muted, screen]);

  // Centralized navigation used by TopNav, Views, Dialogue Effects, and keyboard shortcuts 1–4
  const handleSelectPerspective = useCallback(
    (perspective: PerspectiveId) => {
      cafeAudio.playMaterialTouch('copper');
      setWorld((prev) => navigateToPerspective(prev, perspective, { isSandbox }));
    },
    [isSandbox]
  );

  // Global keyboard shortcuts during play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'title' || screen === 'arrival') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape' && journalOpen) {
          setJournalOpen(false);
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (portalMapOpen) {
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
        setJournalOpen((prev) => !prev);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setWorld((prev) => ({ ...prev, showCompanionAid: !prev.showCompanionAid }));
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setJournalOpen(false);
        setPortalMapOpen((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setWorld((prev) => ({ ...prev, muted: !prev.muted }));
      } else if (!journalOpen && !portalMapOpen) {
        if (e.key === '1') handleSelectPerspective('sala');
        if (e.key === '2') handleSelectPerspective('bancada');
        if (e.key === '3') handleSelectPerspective('mesa');
        if (e.key === '4') handleSelectPerspective('limiar');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, journalOpen, portalMapOpen, handleSelectPerspective]);

  const enterCafe = useCallback((reset: boolean) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setJournalOpen(false);
    setPortalMapOpen(false);
    setSandboxCampaignBackup(null);
    cafeAudio.startAmbience();

    if (reset) {
      clearWorldState();
      const fresh = createInitialWorldState();
      setWorld(fresh);
      sceneEntrySnapshotRef.current = cloneWorldState(fresh);
      lastTrackedEpisodeRef.current = fresh.dramaturgia.activeEpisodeId;
      setHasSavedSession(false);
      // Begin Xícara 001 authentically on the rainy street outside the unmarked door
      document.body.dataset.state = 'arrival';
      setScreen('arrival');
      return;
    }

    document.body.dataset.state = 'playing';
    setScreen('playing');
    cafeAudio.playDoorBell();
  }, []);

  const handleEnterFromRain = useCallback(() => {
    setWorld((prev) => {
      const arrived = completeArrivalFromRain(prev);
      sceneEntrySnapshotRef.current = cloneWorldState(arrived);
      lastTrackedEpisodeRef.current = arrived.dramaturgia.activeEpisodeId;
      return arrived;
    });
    document.body.dataset.state = 'playing';
    setScreen('playing');
    cafeAudio.playDoorBell();
  }, []);

  // Unified executable Scene Engine dispatcher
  const handleSceneAction = useCallback((episodeId: EpisodeId, actionId: string, payload?: unknown) => {
    setWorld((prev) => {
      const result = executeSceneAction(prev, episodeId, actionId, payload);
      if (result.sensory?.audio) {
        cafeAudio.playSceneCue(result.sensory.audio);
      }
      return result.world;
    });
  }, []);

  // Same-room organic campaign advancement (e.g., 004 -> 005 -> 006 -> 007)
  const handleAdvanceCampaignEpisode = useCallback(() => {
    cafeAudio.playMaterialTouch('paper');
    setWorld((prev) => {
      const next = advanceCampaignToNextEpisode(prev);
      if (next !== prev) {
        sceneEntrySnapshotRef.current = cloneWorldState(next);
        lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
      }
      return next;
    });
  }, []);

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
      const synced = syncScene002FromTable(updated);
      if (synced?.sensory?.audio) {
        cafeAudio.playSceneCue(synced.sensory.audio);
      }
      return synced ? synced.world : updated;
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
  useEffect(() => {
    if (screen !== 'playing') return;
    if (world.dramaturgia.sceneRuntime.contemplativeActive) return;
    const activeId = world.dramaturgia.activeEpisodeId;
    if (world.dramaturgia.completedEpisodes.includes(activeId)) return;
    const snap = evaluateTableSimulation(world.tableObjects, limiarResonance);
    if (isEpisodeSatisfiedByWorld(activeId, world, snap)) {
      cafeAudio.playManifestationChime();
      setWorld((prev) => concludeEpisode(prev, activeId, { outcomeMode: 'realized' }));
    }
  }, [screen, world, limiarResonance]);

  // Isolated Sandbox jump from PortalMapModal (NEVER corrupts or overwrites saved campaign; NEVER forces Ruptura II sideways)
  const handleJumpToEpisodeSandbox = useCallback(
    (episodeId: EpisodeId) => {
      const ep = getEpisode(episodeId);
      cafeAudio.playMaterialTouch('paper');
      setPortalMapOpen(false);
      setWorld((prev) => {
        if (!sandboxCampaignBackup) {
          setSandboxCampaignBackup(cloneWorldState(prev));
        }
        const entered = enterEpisode(prev, episodeId);
        const next: WorldState = {
          ...entered,
          perspective: ep.perspective,
          lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
        };
        sceneEntrySnapshotRef.current = cloneWorldState(next);
        lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
        return next;
      });
    },
    [sandboxCampaignBackup]
  );

  // Campaign progression jump from Optional Companion Aid (respects campaign mode cleanly without forcing Ruptura II)
  const handleAdvanceFromAid = useCallback((episodeId: EpisodeId) => {
    const ep = getEpisode(episodeId);
    cafeAudio.playMaterialTouch('paper');
    setWorld((prev) => {
      const entered = enterEpisode(prev, episodeId);
      const next: WorldState = {
        ...entered,
        perspective: ep.perspective,
        lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
      };
      sceneEntrySnapshotRef.current = cloneWorldState(next);
      lastTrackedEpisodeRef.current = next.dramaturgia.activeEpisodeId;
      return next;
    });
  }, []);

  const handleExitSandbox = useCallback(() => {
    if (!sandboxCampaignBackup) return;
    cafeAudio.playMaterialTouch('paper');
    const restored = cloneWorldState(sandboxCampaignBackup);
    setWorld(restored);
    sceneEntrySnapshotRef.current = cloneWorldState(restored);
    lastTrackedEpisodeRef.current = restored.dramaturgia.activeEpisodeId;
    setSandboxCampaignBackup(null);
    setPortalMapOpen(false);
    setScreen('playing');
  }, [sandboxCampaignBackup]);

  const handleRestartCurrentScene = useCallback(() => {
    cafeAudio.playMaterialTouch('paper');
    const snapshot = cloneWorldState(sceneEntrySnapshotRef.current);
    setWorld(snapshot);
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

  const handleStartContemplative = useCallback((episodeId: EpisodeId) => {
    setWorld((prev) => {
      const result = beginContemplativeScene(prev, episodeId);
      cafeAudio.playSceneCue(result.sensory?.audio ?? 'paper');
      return result.world;
    });
  }, []);

  const handleAdvanceContemplative = useCallback(() => {
    setWorld((prev) => {
      const res = advanceContemplativeScene(prev);
      cafeAudio.playSceneCue(res.sensory?.audio ?? (res.finished ? 'manifestation' : 'ceramic'));
      return res.world;
    });
  }, []);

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
            cafeAudio.playWoodCreak();
            return {
              ...prev,
              cadeiraTurned: true,
              lastObservation: 'A pequena cadeira girou levemente em direção à mesa.',
            };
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

  const registeredIds = useMemo(
    () => world.journalEntries.map((e) => e.id),
    [world.journalEntries]
  );

  if (screen === 'title') {
    return (
      <TitleScreen
        hasSavedSession={hasSavedSession}
        onStartNew={() => enterCafe(true)}
        onContinue={() => enterCafe(false)}
      />
    );
  }

  if (screen === 'arrival') {
    return <ArrivalView onEnterDoor={handleEnterFromRain} />;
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

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-[#0c0907] ${
        world.largeText ? 'text-scale-large' : ''
      }`}
    >
      <TopNavigation
        perspective={world.perspective}
        journalCount={world.journalEntries.length + world.dramaturgia.completedEpisodes.length}
        muted={world.muted}
        hasCoffee={Boolean(world.currentDrink)}
        coffeeName={world.currentDrink?.name}
        showLimiarTab={rt.cellarDoorDiscovered || world.limiarMirrorAwakened}
        onSelectPerspective={handleSelectPerspective}
        onOpenJournal={() => {
          cafeAudio.playMaterialTouch('paper');
          setPortalMapOpen(false);
          setJournalOpen(true);
        }}
        onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
        onOpenPause={() => setScreen('paused')}
      />

      {/* Quiet Sandbox Return Strip when revisiting an episode via PortalMapModal */}
      {isSandbox && (
        <div
          data-testid="sandbox-banner"
          className="fixed top-16 right-4 z-30 flex items-center gap-3 px-3.5 py-1.5 bg-[#1b110a]/95 border border-[#d49b4b]/55 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
        >
          <span className="text-[11px] text-[#e7bd73]">
            Modo Revisita · {activeEpisode.codeLabel}
          </span>
          <button
            type="button"
            data-testid="exit-sandbox-btn"
            onClick={handleExitSandbox}
            className="px-2.5 py-1 text-[11px] font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e5ae60] rounded-sm cursor-pointer"
          >
            Voltar à Campanha
          </button>
        </div>
      )}

      {/* Optional Scene Aid Panel (hidden by default; toggleable via Pause menu or [G]) */}
      {world.showCompanionAid && !rt.contemplativeActive && (
        <PortalCupCompanion
          world={world}
          dramaturgia={world.dramaturgia}
          cupHeat={world.tableObjects.xicara.heat}
          currentPerspective={world.perspective}
          onGoToPerspective={handleSelectPerspective}
          onEpisodeAction={handleEpisodeAction}
          onStartContemplative={handleStartContemplative}
          onAdvanceToEpisode={handleAdvanceFromAid}
          onOpenPortalMap={() => {
            cafeAudio.playMaterialTouch('paper');
            setPortalMapOpen(true);
          }}
          onHideAid={() => setWorld((prev) => ({ ...prev, showCompanionAid: false }))}
        />
      )}

      <main className="h-full w-full">
        {world.perspective === 'sala' && (
          <SalaView
            world={world}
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
            paused={portalMapOpen || journalOpen || screen === 'paused'}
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
            awakened={world.limiarMirrorAwakened}
            resonanceAngle={world.limiarResonanceAngle}
            journalCount={world.journalEntries.length}
            registeredIds={registeredIds}
            lanternLit={world.portal1.lanternLitOnStairs}
            heardVoice={world.portal1.heardDoorVoice}
            dramaturgia={world.dramaturgia}
            onChangeAngle={(angle) =>
              setWorld((prev) => ({ ...prev, limiarResonanceAngle: angle }))
            }
            onAwakenMirror={() =>
              setWorld((prev) => ({
                ...prev,
                limiarMirrorAwakened: true,
                lastObservation: 'O Espelho do Porão revela a outra face da cafeteria.',
              }))
            }
            onRegisterCellarMirror={() => handleRegisterManifestation('espelho_porao')}
            onSelectPerspective={handleSelectPerspective}
            onSceneAction={handleSceneAction}
          />
        )}
      </main>

      {/* Character-Enacted Contemplative Vignette Overlay ("Observar em silêncio") */}
      {rt.contemplativeActive && contemplativeEp && currentBeat && (
        <div
          data-testid="contemplative-vignette"
          role="dialog"
          aria-label={`Contemplação silenciosa — ${contemplativeEp.title}`}
          className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-2xl bg-[#130b07]/95 border border-[#c8964e]/50 rounded-sm px-6 py-5 shadow-[0_22px_60px_rgba(0,0,0,0.92)]">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#c99b56]">
                {currentBeat.actor} · {contemplativeEp.codeLabel} — {contemplativeEp.title}
              </p>
              <span className="text-xs text-[#a89477] tabular-nums">
                {rt.contemplativeBeatIndex + 1} / {contemplativeBeats.length}
              </span>
            </div>
            <p className="mt-3 font-display text-lg sm:text-xl text-[#f3e6cf] leading-relaxed">
              {currentBeat.text}
            </p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCancelContemplative}
                className="px-3 py-1.5 text-xs text-[#a89477] hover:text-[#f0e1c6] cursor-pointer"
              >
                Interromper
              </button>
              <button
                type="button"
                data-testid="contemplative-next-btn"
                onClick={handleAdvanceContemplative}
                className="px-5 py-2 text-xs sm:text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e5ae60] rounded-sm cursor-pointer"
              >
                {rt.contemplativeBeatIndex < contemplativeBeats.length - 1
                  ? 'Continuar observando'
                  : 'Concluir contemplação'}
              </button>
            </div>
          </div>
        </div>
      )}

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
          entries={world.journalEntries}
          completedEpisodes={world.dramaturgia.completedEpisodes}
          episodeOutcomes={world.dramaturgia.sceneRuntime.episodeOutcomes}
          narrativeObjects={world.narrativeObjects}
          savedDrinks={world.savedDrinks}
          playerNotes={world.playerNotes}
          onUpdateNotes={(notes) => setWorld((prev) => ({ ...prev, playerNotes: notes }))}
          onClose={() => setJournalOpen(false)}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          muted={world.muted}
          largeText={world.largeText}
          showCompanionAid={world.showCompanionAid}
          journalCount={world.journalEntries.length}
          drinksCount={world.savedDrinks.length}
          activeEpisodeLabel={`${activeEpisode.codeLabel} — ${activeEpisode.title}`}
          isSandbox={isSandbox}
          onResume={() => setScreen('playing')}
          onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
          onToggleLargeText={() => setWorld((prev) => ({ ...prev, largeText: !prev.largeText }))}
          onToggleCompanionAid={() =>
            setWorld((prev) => ({ ...prev, showCompanionAid: !prev.showCompanionAid }))
          }
          onOpenPortalMap={() => {
            setScreen('playing');
            setJournalOpen(false);
            setPortalMapOpen(true);
          }}
          onRestartCurrentScene={handleRestartCurrentScene}
          onEndNight={handleEndNight}
          onStartNewGame={() => enterCafe(true)}
          onExitSandbox={isSandbox ? handleExitSandbox : undefined}
        />
      )}
    </div>
  );
}
