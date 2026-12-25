import React, { useEffect, useRef, useState } from 'react';
import { ASSETS, resolveBodePoseAsset } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { EPISODE_ORDER, isPortal1Complete } from '../game/dramaturgia';
import {
  getCafeAuthorialTraces,
  getPersistedChair009Position,
  getPersistentObjectsAtLocation,
} from '../game/materialObjects';
import { getDialogueNode } from '../game/narrative';
import { canAccessLimiarPerspective } from '../game/scenes';
import { BodePose, CharacterId, DialogueChoice, PerspectiveId, WorldState } from '../game/types';
import {
  EnvelopePropArt,
  LabeledJarPropArt,
  LoosePaperPropArt,
  NotebookPropArt,
} from './PersonalObjectArt';

interface SalaViewProps {
  world: WorldState;
  isSandbox?: boolean;
  onApplyChoiceEffect: (effect: NonNullable<DialogueChoice['effect']>) => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onMeetBode: () => void;
  onDiscoverCellarDoor: () => void;
  onOpenDesvelamento1?: () => void;
  onOpenJournal?: () => void;
  onOpenPause?: () => void;
}

export const SalaView: React.FC<SalaViewProps> = ({
  world,
  isSandbox = false,
  onApplyChoiceEffect,
  onSelectPerspective,
  onMeetBode,
  onDiscoverCellarDoor,
  onOpenDesvelamento1,
  onOpenJournal,
  onOpenPause,
}) => {
  const portal1Completed = !isSandbox && isPortal1Complete(world);
  const rainRef = useRef<HTMLCanvasElement | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<{
    characterId: CharacterId;
    nodeId: string;
  } | null>(() => (world.hasMetBode ? null : { characterId: 'bode', nodeId: 'bode_intro' }));

  useEffect(() => {
    setActiveDialogue(null);
  }, [world.dramaturgia.activeEpisodeId]);

  // Subtle ambient rain streaks outside the gothic arched window on the left
  useEffect(() => {
    const canvas = rainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 55 }, () => ({
      x: Math.random() * 0.34,
      y: Math.random() * 0.65,
      len: 14 + Math.random() * 20,
      speed: 0.35 + Math.random() * 0.4,
      alpha: 0.1 + Math.random() * 0.2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;

      for (const d of drops) {
        d.y += d.speed * dt;
        d.x -= d.speed * dt * 0.08;
        if (d.y > 0.68) {
          d.y = 0;
          d.x = Math.random() * 0.32;
        }
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 206, 232, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.1, py + d.len);
        ctx.stroke();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const openDialogue = (characterId: CharacterId, nodeId: string) => {
    cafeAudio.playMaterialTouch(characterId === 'cadeira' ? 'copper' : 'ceramic');
    if (characterId === 'bode' && !world.hasMetBode) {
      onMeetBode();
    }
    setActiveDialogue({ characterId, nodeId });
  };

  const handleChoice = (choice: DialogueChoice) => {
    if (choice.effect) {
      onApplyChoiceEffect(choice.effect);
    }
    if (choice.nextNodeId === 'CLOSE') {
      if (activeDialogue?.characterId === 'bode' && !world.hasMetBode) {
        onMeetBode();
      }
      setActiveDialogue(null);
    } else if (activeDialogue) {
      setActiveDialogue({ characterId: activeDialogue.characterId, nodeId: choice.nextNodeId });
    }
  };

  const currentNode = activeDialogue
    ? getDialogueNode(activeDialogue.characterId, activeDialogue.nodeId, world)
    : null;

  const rt = world.dramaturgia.sceneRuntime;
  const isRuptura2Active = world.dramaturgia.activeEpisodeId === 'ruptura_2';
  // Cadeira Pequena ONLY flips sideways when Ruptura II is genuinely realized/observed!
  const pequenaSideways = world.dramaturgia.smallChairOrientation === 'side';
  const epIndex = EPISODE_ORDER.indexOf(world.dramaturgia.activeEpisodeId);
  const index017 = EPISODE_ORDER.indexOf('017');
  const showSmallChair =
    (epIndex >= 0 && index017 >= 0 && epIndex >= index017) ||
    world.dramaturgia.completedEpisodes.includes('017') ||
    world.dramaturgia.completedEpisodes.includes('ruptura_2');
  const canEnterLimiar = canAccessLimiarPerspective(world, { isSandbox });
  const doorRevealReady =
    rt.scene001SteamStairsObserved || rt.cellarDoorDiscovered || world.limiarMirrorAwakened;
  const adultChairPresent = world.dramaturgia.adultChairPlaced || world.narrativeObjects.cadeira_vazia.present;
  const adultChairPosition = getPersistedChair009Position(world);
  const authorialTraces = getCafeAuthorialTraces(world);
  const shelfAuthorialTraces = authorialTraces.filter((t) => t.location === 'prateleira');
  const shelfPersonalObjects = getPersistentObjectsAtLocation(world, 'prateleira');
  const catPresent = rt.scene004CatArrived;
  const salaBodePose: BodePose = currentNode
    ? currentNode.characterId === 'bode'
      ? 'escuta'
      : 'repouso'
    : rt.cellarDoorDiscovered && world.dramaturgia.activeEpisodeId === '007'
      ? 'direcionar_porta'
      : world.servedBodeCount > 0
        ? 'sorriso_discreto'
        : 'repouso';
  const salaBodeSrc = resolveBodePoseAsset(salaBodePose, undefined, 'standing');

  return (
    <section
      aria-label="Sala da Cafeteria"
      className="relative h-full w-full overflow-hidden pt-14 bg-[#0c0907]"
    >
      {/* LAYER 1 — ARCHITECTURAL BACKDROP */}
      <div className="absolute inset-0 z-0" data-layer="backdrop">
        <img
          src={ASSETS.sala}
          alt={
            isRuptura2Active
              ? 'Salão reorganizado da Cafeteria do Limiar em Ruptura II, com geometria deslocada e relógio parado'
              : 'Salão principal da Cafeteria do Limiar com arcos antigos, janelas chuvosas e mesas à meia-luz'
          }
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center transition-transform duration-700"
          style={{
            transform: isRuptura2Active && pequenaSideways ? 'scaleX(-1) scale(1.03)' : 'none',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isRuptura2Active
              ? 'radial-gradient(ellipse at 50% 48%, rgba(28, 22, 16, 0.14) 0%, rgba(8, 10, 14, 0.78) 100%)'
              : 'radial-gradient(ellipse at 52% 46%, rgba(16, 10, 6, 0.08) 0%, rgba(10, 7, 5, 0.68) 100%)',
          }}
        />
      </div>

      {/* LAYER 2 — ATMOSPHERE & RAIN */}
      <canvas
        ref={rainRef}
        data-layer="atmosphere"
        className="absolute inset-0 z-[5] h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* LAYER 3 — FURNITURE & ARCHITECTURAL THRESHOLDS */}
      <div className="absolute inset-0 z-10 pointer-events-none" data-layer="furniture">
        {/* Narrow Cellar Door in back wall — emerges once steam draws the staircase in Xícara 001 */}
        {doorRevealReady && (
          <button
            type="button"
            data-testid="sala-cellar-door"
            onClick={() => {
              cafeAudio.playWoodCreak();
              if (!rt.cellarDoorDiscovered) {
                onDiscoverCellarDoor();
              } else {
                onSelectPerspective('limiar');
              }
            }}
            aria-label={
              rt.cellarDoorDiscovered
                ? 'Aproximar-se da porta estreita do porão'
                : 'Perceber a porta estreita revelada ao fundo'
            }
            className="group pointer-events-auto absolute left-[86%] top-[36%] -translate-x-1/2 flex flex-col items-center cursor-pointer bg-transparent border-0 p-2 focus-visible:outline-2"
          >
            <div
              className="relative w-11 h-28 sm:w-12 sm:h-32 rounded-t-full transition-all duration-500 flex items-center justify-center"
              style={{
                background: rt.cellarDoorDiscovered
                  ? 'radial-gradient(ellipse at 50% 55%, rgba(140, 174, 204, 0.22) 0%, rgba(10, 14, 20, 0.58) 58%, transparent 100%)'
                  : 'radial-gradient(ellipse at 50% 55%, rgba(214, 158, 76, 0.28) 0%, rgba(14, 12, 10, 0.55) 58%, transparent 100%)',
              }}
            >
              <span
                className={`w-[2px] h-20 rounded-full transition-all duration-500 group-hover:scale-y-110 ${
                  rt.cellarDoorDiscovered
                    ? 'bg-gradient-to-b from-transparent via-[#9cc2e0]/85 to-transparent shadow-[0_0_12px_rgba(156,194,224,0.65)]'
                    : 'bg-gradient-to-b from-transparent via-[#e8be76]/90 to-transparent shadow-[0_0_16px_rgba(232,190,118,0.75)]'
                }`}
              />
            </div>
            {!currentNode && (
              <span className="mt-1 px-2.5 py-0.5 text-[11px] text-[#efe3cc] bg-[#140d08]/92 border border-[#c8964e]/45 rounded-sm whitespace-nowrap">
                {rt.cellarDoorDiscovered ? 'Porta Estreita · Porão' : 'Perceber a porta ao fundo'}
              </span>
            )}
          </button>
        )}

        {/* Cadeira Pequena — silent background visual from Xícara 017 onward; turns sideways ONLY in Ruptura II */}
        {showSmallChair && (
          <div
            data-testid="sala-cadeira-pequena"
            data-sideways={pequenaSideways ? 'true' : 'false'}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[22%] flex flex-col items-center select-none"
            style={{
              left: pequenaSideways ? '26%' : '20%',
              transition: 'left 600ms ease',
            }}
          >
            <img
              src={ASSETS.cadeira}
              alt=""
              referrerPolicy="no-referrer"
              className="h-36 sm:h-44 w-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.9)] transition-transform duration-700"
              style={{
                transform: pequenaSideways ? 'scaleX(-1) rotate(-6deg)' : 'rotate(2deg)',
              }}
            />
          </div>
        )}

        {/* Adult Empty Chair introduced in 004 / 009 — distinct from Cadeira Pequena, honoring persisted placement */}
        {adultChairPresent && !currentNode && (
          <div
            data-testid="sala-adult-empty-chair"
            data-chair-position={adultChairPosition}
            className="absolute bottom-[26%] flex flex-col items-center opacity-90 transition-all duration-500"
            style={{
              left:
                adultChairPosition === 'inclinada_janela'
                  ? '38%'
                  : adultChairPosition === 'afastada'
                    ? '52%'
                    : '46%',
              transform:
                adultChairPosition === 'inclinada_janela'
                  ? 'rotate(-10deg)'
                  : adultChairPosition === 'afastada'
                    ? 'scale(0.94)'
                    : 'none',
            }}
          >
            <svg viewBox="0 0 64 72" className="w-14 h-16 drop-shadow-[0_10px_18px_rgba(0,0,0,0.8)]" aria-hidden="true">
              <path
                d="M16 10 L48 10 L46 38 L18 38 Z"
                fill="#24160e"
                stroke="#6b4a2b"
                strokeWidth="1.6"
              />
              <rect x="14" y="38" width="36" height="7" rx="1" fill="#321f13" stroke="#7d5833" strokeWidth="1.2" />
              <line x1="18" y1="45" x2="16" y2="66" stroke="#5c3e22" strokeWidth="2.4" />
              <line x1="46" y1="45" x2="48" y2="66" stroke="#5c3e22" strokeWidth="2.4" />
            </svg>
            <span className="px-2 py-0.5 text-[10px] text-[#d9c8ab] bg-[#140d08]/88 border border-[#c8964e]/30 rounded-sm whitespace-nowrap">
              {adultChairPosition === 'inclinada_janela'
                ? 'Cadeira Adulta · Janela'
                : adultChairPosition === 'afastada'
                  ? 'Cadeira Adulta · Ao lado'
                  : 'Cadeira Vazia (Adulta)'}
            </span>
          </div>
        )}

        {/* Persistent Shelf Traces — physical graphic objects resting on the wood shelf (Item 13) */}
        {!currentNode && (shelfAuthorialTraces.length > 0 || shelfPersonalObjects.length > 0) && (
          <div
            data-testid="sala-shelf-traces"
            className="absolute right-[16%] top-[20%] flex items-end gap-3 pointer-events-none"
          >
            {shelfAuthorialTraces.map((trace) => (
              <div
                key={trace.id}
                data-testid={`sala-trace-${trace.id}`}
                data-origin="authorial"
                title={trace.detail}
                className="relative flex flex-col items-center"
              >
                <div className="relative w-12 h-14 flex items-end justify-center">
                  <img
                    src={ASSETS.frascoMedoRotulado003 ?? ASSETS.frascoEscuroAberto003}
                    alt={trace.label}
                    draggable={false}
                    className="w-11 h-13 object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.86)]"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2.5 px-1.5 py-[1px] bg-[#E8DAC0]/92 border border-[#7E5A32]/65 text-[7px] font-serif tracking-wider text-[#261A10] -rotate-2 shadow-sm"
                  >
                    Medo
                  </span>
                </div>
                <span className="sr-only">{trace.label}</span>
              </div>
            ))}
            {shelfPersonalObjects.map((obj) => (
              <div
                key={obj.id}
                data-testid={`sala-personal-shelf-${obj.id}`}
                data-origin="personal"
                title={`${obj.title} · ${obj.materialStateLabel}`}
                className="relative flex flex-col items-center"
              >
                <div className="w-10 h-11 flex items-end justify-center drop-shadow-[0_7px_12px_rgba(0,0,0,0.85)]">
                  {obj.category === 'frasco' ? (
                    <LabeledJarPropArt label={obj.title} className="w-9 h-10" />
                  ) : obj.category === 'carta' ? (
                    <EnvelopePropArt
                      state={obj.sealed ? 'sealed' : obj.sealBroken ? 'broken_seal' : 'folded'}
                      className="w-10 h-8"
                    />
                  ) : obj.category === 'caderno' ? (
                    <NotebookPropArt className="w-9 h-9" />
                  ) : (
                    <LoosePaperPropArt className="w-8 h-10" />
                  )}
                </div>
                <span className="sr-only">{obj.title}</span>
              </div>
            ))}
          </div>
        )}

        {/* Ruptura II quiet plaque */}
        {isRuptura2Active && !currentNode && (
          <div className="absolute top-28 right-4 max-w-xs px-4 py-3 bg-[#140e09]/92 border border-[#d49b4b]/40 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.82)] pointer-events-none">
            <p className="text-[11px] tracking-widest text-[#d49b4b]">
              RUPTURA II · A CAFETERIA FORA DO LUGAR
            </p>
            <p className="mt-1 text-xs text-[#e8dac1] leading-relaxed">
              {pequenaSideways
                ? 'A cadeira vazia adulta ocupa o centro; o relógio parou — e a Cadeira Pequena agora está de lado.'
                : 'A sala deslocou-se em silêncio. Sente-se onde a casa deixou espaço para atravessar a Ruptura II.'}
            </p>
          </div>
        )}
      </div>

      {/* LAYER 4 — CHARACTERS & CREATURES */}
      <div className="absolute inset-0 z-15 pointer-events-none" data-layer="characters">
        {/* Helena, a Jardineira — only present after narrative introduction */}
        {world.jardineiraArrived && (
          <button
            type="button"
            data-testid="sala-helena-btn"
            onClick={() => openDialogue('jardineira', 'jardineira_intro')}
            aria-label="Conversar com Helena, a Jardineira"
            className="group pointer-events-auto absolute left-[34%] bottom-[41%] flex flex-col items-center cursor-pointer bg-transparent border-0 p-0"
          >
            <div className="relative flex items-center gap-2.5 px-3.5 py-2 bg-[#16120c]/92 hover:bg-[#221a11] border border-[#9aab76]/45 hover:border-[#c8964e]/75 rounded-sm shadow-[0_14px_32px_rgba(0,0,0,0.82)] transition-all duration-200 group-hover:-translate-y-0.5">
              <svg viewBox="0 0 28 28" className="w-6 h-6 text-[#9eb57b] shrink-0" fill="none" aria-hidden="true">
                <path
                  d="M14 24 C14 17, 11 12, 7 7 M14 24 C14 16, 17 11, 21 6 M14 19 L14 5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="7" cy="7" r="2.2" fill="#e6be74" />
                <circle cx="14" cy="5" r="2.4" fill="#e6be74" />
                <circle cx="21" cy="6" r="2.2" fill="#e6be74" />
              </svg>
              <div className="text-left">
                <div className="font-display text-base font-semibold text-[#f1e4cc] leading-none">
                  Helena · A Jardineira
                </div>
                <div className="text-[11px] text-[#bfa98a] mt-0.5 whitespace-nowrap">
                  Mesa junto à janela chuvosa
                </div>
              </div>
            </div>
          </button>
        )}

        {/* Black Cat arrives on its own initiative from 004 onward */}
        {catPresent && !currentNode && (
          <div
            data-testid="sala-black-cat"
            className="absolute left-[60%] bottom-[16%] flex flex-col items-center pointer-events-none"
          >
            <svg viewBox="0 0 72 48" className="w-16 h-11 drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)]" aria-hidden="true">
              <path
                d="M18 40 C16 28, 22 20, 32 20 L38 14 L41 8 L45 14 L50 8 L52 15 C56 18, 56 26, 52 34 C50 40, 44 42, 34 42 L16 42 C10 42, 8 36, 12 32"
                fill="#0f0e11"
                stroke="#3a332a"
                strokeWidth="1.1"
              />
              <circle cx="43" cy="19" r="1.4" fill="#e6be6c" />
              <circle cx="49" cy="19" r="1.4" fill="#e6be6c" />
            </svg>
            <span className="text-[10px] italic text-[#bfa98a] bg-[#140d08]/80 px-2 py-0.5 rounded-sm">
              Gato Preto
            </span>
          </div>
        )}

        {/* O Bode — everyday dark-apron host grounded behind the counter edge */}
        <button
          type="button"
          data-testid="sala-bode-btn"
          onClick={() => openDialogue('bode', 'bode_intro')}
          aria-label="Conversar com O Bode"
          className="group pointer-events-auto absolute right-[4%] bottom-0 flex flex-col items-center cursor-pointer bg-transparent border-0 p-0"
        >
          <img
            src={salaBodeSrc}
            alt="O Bode, anfitrião da cafeteria"
            data-bode-pose={salaBodePose}
            referrerPolicy="no-referrer"
            className="h-[54vh] max-h-[470px] w-auto object-contain animate-breath drop-shadow-[0_18px_32px_rgba(0,0,0,0.88)] group-hover:scale-[1.015] transition-transform duration-200 translate-y-2"
          />
          {/* Subtle dark oak counter ledge grounding the waist-up portrait */}
          <span
            aria-hidden="true"
            className="relative z-10 w-[86%] h-3 -mt-2 rounded-t-sm border-t border-[#8b6337]/40 bg-gradient-to-b from-[#25170e] to-[#0f0906] shadow-[0_-6px_18px_rgba(0,0,0,0.85)]"
          />
          {!currentNode && (
            <span className="relative z-20 -mt-9 mb-3 px-3.5 py-1 text-xs font-medium tracking-wide text-[#f4e6cc] bg-[#160e09]/95 border border-[#d49b4b]/50 rounded-sm whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.8)]">
              O Bode · Anfitrião
            </span>
          )}
        </button>
      </div>

      {/* LAYER 5 — AMBIENT OBSERVATION, SPATIAL INVITATIONS & DIALOGUE OVERLAY */}
      <div data-layer="overlay">
        {!currentNode && world.lastObservation && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 max-w-2xl w-[90%] pointer-events-none text-center">
            <div className="inline-block px-5 py-2 bg-[#120b07]/86 border border-[#c8964e]/25 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
              <p className="text-xs sm:text-sm italic text-[#e5d6bc] leading-snug">
                {world.lastObservation}
              </p>
            </div>
          </div>
        )}

        {!currentNode && portal1Completed && (
          <div
            data-testid="portal1-complete-permanence"
            className="absolute bottom-6 left-1/2 -translate-x-1/2 md:left-[40%] z-20 w-[92%] max-w-[650px] px-5 py-4 bg-[#140d09]/95 border border-[#c8964e]/42 rounded-sm shadow-[0_18px_48px_rgba(0,0,0,0.85)] space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#d49b4b]">
                Portal I — Luz e Sombra · Travessia Concluída
              </p>
              <span className="text-[11px] italic text-[#b9a589]">
                Permanência livre na cafeteria
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#e6d6bc] leading-relaxed">
              As dezessete manhãs e a Câmara do Espelho estão seladas. Você pode reler{' '}
              <span className="italic text-[#f2dfc0]">I — O Exílio</span>, visitar novamente a
              bancada, a mesa ou o porão, ou guardar seu caderno. O Portal II (Ordem e Caos)
              pertence à próxima travessia.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              {onOpenDesvelamento1 && (
                <button
                  type="button"
                  data-testid="portal1-complete-read-exilio-btn"
                  onClick={() => {
                    cafeAudio.playPaperFold();
                    onOpenDesvelamento1();
                  }}
                  className="px-4 py-1.5 text-xs sm:text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Ler I — O Exílio
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectPerspective('limiar')}
                className="px-3.5 py-1.5 text-xs sm:text-sm text-[#e7d7bd] bg-[#21150e] hover:bg-[#312015] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Câmara do Espelho
              </button>
              <button
                type="button"
                onClick={() => onSelectPerspective('mesa')}
                className="px-3.5 py-1.5 text-xs sm:text-sm text-[#e7d7bd] bg-[#21150e] hover:bg-[#312015] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Mesa Viva
              </button>
              <button
                type="button"
                onClick={() => onSelectPerspective('bancada')}
                className="px-3.5 py-1.5 text-xs sm:text-sm text-[#e7d7bd] bg-[#21150e] hover:bg-[#312015] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Bancada
              </button>
              {onOpenJournal && (
                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="px-3.5 py-1.5 text-xs sm:text-sm text-[#d6c2a0] hover:text-[#f4e6cc] bg-[#1a110b] hover:bg-[#271a11] border border-[#c8964e]/25 rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Caderno
                </button>
              )}
              {onOpenPause && (
                <button
                  type="button"
                  onClick={onOpenPause}
                  className="px-3 py-1.5 text-xs text-[#bfa989] hover:text-[#f2e4cc] cursor-pointer whitespace-nowrap"
                >
                  Salvar / Menu
                </button>
              )}
            </div>
          </div>
        )}

        {!currentNode && !portal1Completed && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 bg-[#140c08]/92 border border-[#c8964e]/30 rounded-sm shadow-[0_12px_30px_rgba(0,0,0,0.75)]">
            <button
              type="button"
              onClick={() => onSelectPerspective('bancada')}
              className="px-4 py-1.5 text-sm text-[#f1e4cb] bg-[#26180f] hover:bg-[#382416] border border-[#c8964e]/40 rounded-sm cursor-pointer whitespace-nowrap"
            >
              Preparar Café na Bancada
            </button>
            <button
              type="button"
              onClick={() => onSelectPerspective('mesa')}
              className="px-4 py-1.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
            >
              Sentar à Mesa Viva
            </button>
            {canEnterLimiar && (
              <button
                type="button"
                onClick={() => onSelectPerspective('limiar')}
                className="px-4 py-1.5 text-sm text-[#e0d1b8] bg-[#1e140e] hover:bg-[#2d1e15] border border-[#c8964e]/30 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Porta do Porão
              </button>
            )}
          </div>
        )}

        {currentNode && (
          <div
            role="dialog"
            aria-label={`Conversa com ${currentNode.speaker}`}
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-3xl bg-[#150d08]/96 border border-[#c8964e]/45 rounded-sm shadow-[0_20px_55px_rgba(0,0,0,0.9)] overflow-hidden"
          >
            <div className="flex items-stretch">
              <div className="hidden sm:flex w-28 shrink-0 bg-[#100a06] border-r border-[#c8964e]/25 items-end justify-center overflow-hidden p-2">
                {currentNode.characterId === 'bode' && (
                  <img
                    src={resolveBodePoseAsset('escuta', undefined, 'standing')}
                    alt="Retrato de O Bode"
                    referrerPolicy="no-referrer"
                    className="h-32 w-auto object-cover object-top"
                  />
                )}
                {currentNode.characterId === 'cadeira' && (
                  <img
                    src={ASSETS.cadeira}
                    alt="A Cadeira Pequena"
                    referrerPolicy="no-referrer"
                    className="h-28 w-auto object-contain"
                  />
                )}
                {currentNode.characterId === 'jardineira' && (
                  <img
                    src={ASSETS.protagonista}
                    alt="O visitante escutando Helena"
                    referrerPolicy="no-referrer"
                    className="h-32 w-auto object-cover object-top opacity-90"
                  />
                )}
              </div>

              <div className="flex-1 p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6b96e]">
                    {currentNode.speaker}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveDialogue(null)}
                    className="text-xs text-[#b7a58a] hover:text-[#f0e2c8] cursor-pointer whitespace-nowrap"
                  >
                    Encerrar conversa
                  </button>
                </div>

                <p className="mt-2.5 text-[15px] sm:text-base leading-relaxed text-[#f0e5d1] max-w-[68ch]">
                  {currentNode.text}
                </p>

                {currentNode.whisper && (
                  <p className="mt-2 text-xs sm:text-sm italic text-[#b9a68a]">
                    {currentNode.whisper}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2.5">
                  {currentNode.choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      data-testid={`dialogue-choice-${choice.id}`}
                      onClick={() => handleChoice(choice)}
                      className="px-4 py-2 text-sm text-left text-[#f3e6cf] bg-[#241710] hover:bg-[#352216] border border-[#c8964e]/40 hover:border-[#e3ae60] rounded-sm transition-colors duration-150 cursor-pointer"
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
