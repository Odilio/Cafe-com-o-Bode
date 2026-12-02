/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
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
  getEpisode,
  isEpisodeSatisfiedByWorld,
  isPortal1CupId,
  markEpisodeCompleted,
} from './game/dramaturgia';
import {
  evaluateTableSimulation,
  MANIFESTATION_CATALOG,
  normalizeAngle,
  pourFromBule,
  stepTableSimulation,
} from './game/simulation';
import {
  clearWorldState,
  createInitialWorldState,
  loadWorldState,
  saveWorldState,
} from './game/storage';
import {
  CoffeeDrink,
  DialogueChoice,
  EpisodeId,
  GameScreenState,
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
  const [world, setWorld] = useState<WorldState>(initialLoad.state);
  const [screen, setScreen] = useState<GameScreenState>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [journalOpen, setJournalOpen] = useState<boolean>(false);
  const [portalMapOpen, setPortalMapOpen] = useState<boolean>(false);

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Persist world state automatically (debounced so continuous ticks don't hammer storage)
  useEffect(() => {
    if (screen === 'title') return;
    const handle = window.setTimeout(() => {
      saveWorldState(world);
      setHasSavedSession(true);
    }, 350);
    return () => window.clearTimeout(handle);
  }, [world, screen]);

  // Sync mute state to Web Audio engine
  useEffect(() => {
    cafeAudio.setMuted(world.muted || screen === 'paused');
  }, [world.muted, screen]);

  // Global keyboard shortcuts during play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'title') return;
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
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setWorld((prev) => ({ ...prev, muted: !prev.muted }));
      } else if (!journalOpen && !portalMapOpen) {
        if (e.key === '1') setWorld((prev) => ({ ...prev, perspective: 'sala' }));
        if (e.key === '2') setWorld((prev) => ({ ...prev, perspective: 'bancada' }));
        if (e.key === '3') setWorld((prev) => ({ ...prev, perspective: 'mesa' }));
        if (e.key === '4') setWorld((prev) => ({ ...prev, perspective: 'limiar' }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, journalOpen, portalMapOpen]);

  const enterCafe = useCallback((reset: boolean) => {
    if (reset) {
      clearWorldState();
      setWorld(createInitialWorldState());
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setScreen('playing');
    setJournalOpen(false);
    cafeAudio.startAmbience();
    cafeAudio.playDoorBell();
  }, []);

  const handleSelectPerspective = useCallback((perspective: PerspectiveId) => {
    cafeAudio.playMaterialTouch('copper');
    setWorld((prev) => ({ ...prev, perspective }));
  }, []);

  const handleMoveObject = useCallback((id: TableObjectId, x: number, y: number) => {
    setWorld((prev) => {
      const target = prev.tableObjects[id];
      const nextRings =
        id === 'xicara' && target.fill > 0.3 && Math.hypot(target.x - x, target.y - y) > 28
          ? [...prev.coffeeRings.slice(-5), { x: target.x, y: target.y, opacity: 0.16 }]
          : prev.coffeeRings;

      return {
        ...prev,
        coffeeRings: nextRings,
        tableObjects: {
          ...prev.tableObjects,
          [id]: { ...target, x, y },
        },
      };
    });
  }, []);

  const handleRotateObject = useCallback((id: TableObjectId, deltaDeg: number) => {
    setWorld((prev) => {
      const target = prev.tableObjects[id];
      return {
        ...prev,
        tableObjects: {
          ...prev.tableObjects,
          [id]: { ...target, angle: normalizeAngle(target.angle + deltaDeg) },
        },
      };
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

      return {
        ...prev,
        lastObservation: obs,
        tableObjects: {
          ...prev.tableObjects,
          [id]: { ...target, active: nextActive },
        },
      };
    });
  }, []);

  const handlePourTarget = useCallback((targetId: 'xicara' | 'planta') => {
    setWorld((prev) => {
      const res = pourFromBule(prev.tableObjects, targetId);
      if (!res.poured) return prev;
      return {
        ...prev,
        lastObservation: res.message,
        tableObjects: res.objects,
      };
    });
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

  // Automatically detect when the player's organic actions satisfy the active Nigredo episode
  useEffect(() => {
    if (screen !== 'playing') return;
    const activeId = world.dramaturgia.activeEpisodeId;
    if (world.dramaturgia.completedEpisodes.includes(activeId)) return;
    const snap = evaluateTableSimulation(world.tableObjects, limiarResonance);
    if (isEpisodeSatisfiedByWorld(activeId, world, snap)) {
      cafeAudio.playManifestationChime();
      setWorld((prev) => markEpisodeCompleted(prev, activeId));
    }
  }, [screen, world, limiarResonance]);

  const handleSelectEpisode = useCallback((episodeId: EpisodeId) => {
    const ep = getEpisode(episodeId);
    cafeAudio.playMaterialTouch('paper');
    setPortalMapOpen(false);
    setWorld((prev) => ({
      ...prev,
      perspective: ep.perspective,
      lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
      portal1: {
        ...prev.portal1,
        activeCupId: isPortal1CupId(episodeId) ? episodeId : prev.portal1.activeCupId,
      },
      dramaturgia: {
        ...prev.dramaturgia,
        activeEpisodeId: episodeId,
        cadeiraPequenaSideways:
          prev.dramaturgia.cadeiraPequenaSideways || episodeId === 'ruptura_2',
      },
    }));
  }, []);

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
      return {
        ...prev,
        currentDrink: drink,
        savedDrinks: nextSaved,
        lastObservation: `Você preparou "${drink.name}". O vapor quente aguarda na xícara sobre a mesa.`,
        tableObjects: {
          ...prev.tableObjects,
          xicara: {
            ...prev.tableObjects.xicara,
            fill: 0.94,
            heat: Math.max(0.92, drink.steamStrength),
            active: true,
          },
          bule: {
            ...prev.tableObjects.bule,
            fill: 0.95,
            heat: 0.96,
          },
        },
      };
    });
  }, []);

  const handleApplyDialogueEffect = useCallback((effect: NonNullable<DialogueChoice['effect']>) => {
    setWorld((prev) => {
      switch (effect) {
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
          cafeAudio.playMaterialTouch('copper');
          return {
            ...prev,
            cadeiraTurned: true,
            lastObservation: 'A pequena cadeira girou levemente em direção à mesa.',
          };
        case 'go_bancada':
          return { ...prev, hasMetBode: true, perspective: 'bancada' };
        case 'go_mesa':
          return { ...prev, hasMetBode: true, perspective: 'mesa' };
        case 'go_limiar':
          return { ...prev, hasMetBode: true, perspective: 'limiar' };
        default:
          return prev;
      }
    });
  }, []);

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

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-[#0c0907] ${
        world.largeText ? 'text-scale-large' : ''
      }`}
    >
      <TopNavigation
        perspective={world.perspective}
        activeEpisodeId={world.dramaturgia.activeEpisodeId}
        journalCount={world.journalEntries.length + world.dramaturgia.completedEpisodes.length}
        muted={world.muted}
        hasCoffee={Boolean(world.currentDrink)}
        coffeeName={world.currentDrink?.name}
        onSelectPerspective={handleSelectPerspective}
        onOpenPortalMap={() => {
          cafeAudio.playMaterialTouch('paper');
          setJournalOpen(false);
          setPortalMapOpen(true);
        }}
        onOpenJournal={() => {
          cafeAudio.playMaterialTouch('paper');
          setPortalMapOpen(false);
          setJournalOpen(true);
        }}
        onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
        onOpenPause={() => setScreen('paused')}
      />

      {/* Diegetic collapsible Livro I — Nigredo Episode Companion */}
      <PortalCupCompanion
        dramaturgia={world.dramaturgia}
        cupHeat={world.tableObjects.xicara.heat}
        currentPerspective={world.perspective}
        onGoToPerspective={handleSelectPerspective}
        onEpisodeAction={handleEpisodeAction}
        onAdvanceToEpisode={handleSelectEpisode}
        onOpenPortalMap={() => {
          cafeAudio.playMaterialTouch('paper');
          setPortalMapOpen(true);
        }}
      />

      <main className="h-full w-full">
        {world.perspective === 'sala' && (
          <SalaView
            world={world}
            onApplyChoiceEffect={handleApplyDialogueEffect}
            onSelectPerspective={handleSelectPerspective}
            onMeetBode={() => setWorld((prev) => ({ ...prev, hasMetBode: true }))}
          />
        )}

        {world.perspective === 'bancada' && (
          <BancadaView
            currentDrink={world.currentDrink}
            savedDrinks={world.savedDrinks}
            onBrewDrink={handleBrewDrink}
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
            paused={portalMapOpen || journalOpen || screen === 'paused'}
            onMoveObject={handleMoveObject}
            onRotateObject={handleRotateObject}
            onToggleActive={handleToggleActive}
            onPourTarget={handlePourTarget}
            onRegisterManifestation={handleRegisterManifestation}
            onStepSimulation={handleStepSimulation}
            onNoticeManifestation={handleNoticeManifestation}
            onPerformEpisodePrimary={(epId) => handleEpisodeAction(epId, 'primary')}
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
            ruptura1ChosenObject={world.dramaturgia.ruptura1ChosenObject}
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
          />
        )}
      </main>

      {portalMapOpen && (
        <PortalMapModal
          activeEpisodeId={world.dramaturgia.activeEpisodeId}
          completedEpisodes={world.dramaturgia.completedEpisodes}
          onSelectEpisode={handleSelectEpisode}
          onClose={() => setPortalMapOpen(false)}
        />
      )}

      {journalOpen && (
        <CadernoModal
          entries={world.journalEntries}
          completedEpisodes={world.dramaturgia.completedEpisodes}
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
          journalCount={world.journalEntries.length}
          drinksCount={world.savedDrinks.length}
          onResume={() => setScreen('playing')}
          onToggleMute={() => setWorld((prev) => ({ ...prev, muted: !prev.muted }))}
          onToggleLargeText={() => setWorld((prev) => ({ ...prev, largeText: !prev.largeText }))}
          onRestartNight={() => enterCafe(true)}
          onReturnTitle={() => {
            setJournalOpen(false);
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
