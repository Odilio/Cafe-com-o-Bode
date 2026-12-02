/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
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
  enterEpisode,
  getEpisode,
  isEpisodeSatisfiedByWorld,
  markEpisodeCompleted,
} from './game/dramaturgia';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
  compareReflectionsInScene002,
  completeArrivalFromRain,
  discoverCellarDoorInScene001,
  filterGlareInScene002,
  getContemplativeBeats,
  inspectSpoonInScene002,
  labelMedoJarInScene003,
  observeSteamStairsInScene001,
  openApothecaryJarInScene003,
  receiveFirstCoffeeFromBode,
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

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Persist world state automatically (debounced)
  useEffect(() => {
    if (screen === 'title' || screen === 'arrival') return;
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
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setJournalOpen(false);
    setPortalMapOpen(false);
    cafeAudio.startAmbience();

    if (reset) {
      clearWorldState();
      const fresh = createInitialWorldState();
      setWorld(fresh);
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
    setWorld((prev) => completeArrivalFromRain(prev));
    document.body.dataset.state = 'playing';
    setScreen('playing');
    cafeAudio.playDoorBell();
  }, []);

  const handleSelectPerspective = useCallback((perspective: PerspectiveId) => {
    cafeAudio.playMaterialTouch('copper');
    setWorld((prev) => {
      let next: WorldState = { ...prev, perspective };
      const completed = prev.dramaturgia.completedEpisodes;
      const active = prev.dramaturgia.activeEpisodeId;

      // Seamless organic transition between lived scenes 001 -> 002 -> 003 without administrative panels
      if (
        perspective === 'mesa' &&
        active === '001' &&
        completed.includes('001') &&
        !completed.includes('002')
      ) {
        next = enterEpisode(next, '002');
        next = {
          ...next,
          lastObservation:
            'Uma luz branca excessiva cai sobre a mesa redonda. Observe a colher polida e o reflexo no café.',
        };
      } else if (
        perspective === 'bancada' &&
        active === '002' &&
        completed.includes('002') &&
        !completed.includes('003')
      ) {
        next = enterEpisode(next, '003');
        next = {
          ...next,
          lastObservation:
            'Na prateleira da bancada, frascos escuros sem rótulo aguardam diante do quadro negro apagado.',
        };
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

      return {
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
    });
  }, []);

  const handleRotateObject = useCallback((id: TableObjectId, deltaDeg: number) => {
    setWorld((prev) => {
      const target = prev.tableObjects[id];
      const prevRot = prev.dramaturgia.sceneRuntime.rotatedObjectsInScene;
      const rotList = prevRot.includes(id) ? prevRot : [...prevRot, id];
      return {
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

  // Organic completion check guarded strictly by active-scene entry baselines
  useEffect(() => {
    if (screen !== 'playing') return;
    if (world.dramaturgia.sceneRuntime.contemplativeActive) return;
    const activeId = world.dramaturgia.activeEpisodeId;
    if (world.dramaturgia.completedEpisodes.includes(activeId)) return;
    const snap = evaluateTableSimulation(world.tableObjects, limiarResonance);
    if (isEpisodeSatisfiedByWorld(activeId, world, snap)) {
      cafeAudio.playManifestationChime();
      setWorld((prev) => markEpisodeCompleted(prev, activeId, undefined, undefined, 'realized'));
    }
  }, [screen, world, limiarResonance]);

  const handleSelectEpisode = useCallback((episodeId: EpisodeId) => {
    const ep = getEpisode(episodeId);
    cafeAudio.playMaterialTouch('paper');
    setPortalMapOpen(false);
    setWorld((prev) => {
      const entered = enterEpisode(prev, episodeId);
      return {
        ...entered,
        perspective: ep.perspective,
        lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
        dramaturgia: {
          ...entered.dramaturgia,
          cadeiraPequenaSideways:
            entered.dramaturgia.cadeiraPequenaSideways || episodeId === 'ruptura_2',
        },
      };
    });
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

  const handleStartContemplative = useCallback((episodeId: EpisodeId) => {
    cafeAudio.playMaterialTouch('paper');
    setWorld((prev) => beginContemplativeScene(prev, episodeId));
  }, []);

  const handleAdvanceContemplative = useCallback(() => {
    cafeAudio.playMaterialTouch('ceramic');
    setWorld((prev) => advanceContemplativeScene(prev));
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

  const handleOpenJar003 = useCallback((jarId: JarId) => {
    setWorld((prev) => openApothecaryJarInScene003(prev, jarId));
  }, []);

  const handleLabelMedo003 = useCallback(() => {
    setWorld((prev) => labelMedoJarInScene003(prev));
  }, []);

  const handleApplyDialogueEffect = useCallback((effect: NonNullable<DialogueChoice['effect']>) => {
    setWorld((prev) => {
      switch (effect) {
        case 'receive_first_coffee':
          cafeAudio.playPour();
          return receiveFirstCoffeeFromBode(prev);
        case 'discover_cellar_door':
          cafeAudio.playManifestationChime();
          return discoverCellarDoorInScene001(prev);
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

  if (screen === 'arrival') {
    return <ArrivalView onEnterDoor={handleEnterFromRain} />;
  }

  const rt = world.dramaturgia.sceneRuntime;
  const contemplativeBeats =
    rt.contemplativeActive && rt.contemplativeEpisodeId
      ? getContemplativeBeats(rt.contemplativeEpisodeId)
      : [];
  const contemplativeEp =
    rt.contemplativeActive && rt.contemplativeEpisodeId
      ? getEpisode(rt.contemplativeEpisodeId)
      : null;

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
          onAdvanceToEpisode={handleSelectEpisode}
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
            onDiscoverCellarDoor={() => {
              cafeAudio.playManifestationChime();
              setWorld((prev) => discoverCellarDoorInScene001(prev));
            }}
          />
        )}

        {world.perspective === 'bancada' && (
          <BancadaView
            currentDrink={world.currentDrink}
            savedDrinks={world.savedDrinks}
            buleFill={world.tableObjects.bule.fill}
            dramaturgia={world.dramaturgia}
            onBrewDrink={handleBrewDrink}
            onRefillBule={handleRefillBule}
            onOpenJar={handleOpenJar003}
            onLabelMedoJar={handleLabelMedo003}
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
            onSelectPerspective={handleSelectPerspective}
            onObserveSteamStairs001={() => setWorld((prev) => observeSteamStairsInScene001(prev))}
            onInspectSpoon002={() => setWorld((prev) => inspectSpoonInScene002(prev))}
            onFilterGlare002={(method) => setWorld((prev) => filterGlareInScene002(prev, method))}
            onCompareReflections002={() => setWorld((prev) => compareReflectionsInScene002(prev))}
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

      {/* Contemplative In-Scene Vignette Overlay ("Observar em silêncio") */}
      {rt.contemplativeActive && contemplativeEp && contemplativeBeats.length > 0 && (
        <div
          data-testid="contemplative-vignette"
          role="dialog"
          aria-label={`Contemplação silenciosa — ${contemplativeEp.title}`}
          className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-2xl bg-[#130b07]/95 border border-[#c8964e]/50 rounded-sm px-6 py-5 shadow-[0_22px_60px_rgba(0,0,0,0.92)]">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#c99b56]">
                Observação em Silêncio · {contemplativeEp.codeLabel} — {contemplativeEp.title}
              </p>
              <span className="text-xs text-[#a89477] tabular-nums">
                {rt.contemplativeBeatIndex + 1} / {contemplativeBeats.length}
              </span>
            </div>
            <p className="mt-3 font-display text-lg sm:text-xl text-[#f3e6cf] leading-relaxed">
              {contemplativeBeats[rt.contemplativeBeatIndex]}
            </p>
            <div className="mt-4 flex justify-end">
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
          onSelectEpisode={handleSelectEpisode}
          onClose={() => setPortalMapOpen(false)}
        />
      )}

      {journalOpen && (
        <CadernoModal
          entries={world.journalEntries}
          completedEpisodes={world.dramaturgia.completedEpisodes}
          episodeOutcomes={world.dramaturgia.sceneRuntime.episodeOutcomes}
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
          onRestartNight={() => enterCafe(true)}
          onReturnTitle={() => {
            setJournalOpen(false);
            setPortalMapOpen(false);
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
