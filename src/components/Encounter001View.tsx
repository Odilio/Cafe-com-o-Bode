import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Coffee, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEncounter001Step } from '../game/encounter001';
import { BodePose, CameraFraming, WorldState } from '../game/types';

interface Encounter001ViewProps {
  world: WorldState;
  paused: boolean;
  onAdvance: (choiceId: string) => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onTouchCup: () => void;
  onSipCup: () => void;
  onMoveCup: (logicalX: number, logicalY: number) => void;
  onRefillCup: () => void;
  onInspectDoor: () => void;
  onOpenCaderno: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe?: () => void;
}

const POSE_ASSET_MAP: Record<
  BodePose,
  { src: string; transformClass: string; altPose: string }
> = {
  repouso: {
    src: ASSETS.bodeRepouso,
    transformClass: 'translate-y-0 scale-100',
    altPose: 'sentado em repouso calmo diante da mesa',
  },
  escutando: {
    src: ASSETS.bodeRepouso,
    transformClass: 'translate-y-[4px] scale-[1.022]',
    altPose: 'inclinando levemente a atenção para ouvir',
  },
  sorrindo: {
    src: ASSETS.bodeSorriso,
    transformClass: 'translate-y-[2px] scale-[1.015]',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinando: {
    src: ASSETS.bodeSorriso,
    transformClass: 'translate-y-[8px] scale-[1.045]',
    altPose: 'inclinado suavemente para frente sobre a mesa',
  },
  servindo: {
    src: ASSETS.bodeServindo,
    transformClass: 'translate-y-[2px] scale-[1.015]',
    altPose: 'servindo café escuro do bule de cobre martelado',
  },
  olhando_porta: {
    src: ASSETS.bodePorta,
    transformClass: 'translate-x-[6px] translate-y-[2px] scale-[1.01]',
    altPose: 'voltando o olhar e um gesto discreto para a porta ao fundo',
  },
};

function getCameraStageTransform(framing: CameraFraming): string {
  switch (framing) {
    case 'plano_amplo':
      return 'scale(1) translate3d(0%, 0%, 0)';
    case 'plano_encontro':
      return 'scale(1.04) translate3d(0%, 1%, 0)';
    case 'plano_aproximado':
      return 'scale(1.18) translate3d(0%, 4.5%, 0)';
    case 'plano_detalhe':
      return 'scale(1.26) translate3d(-6%, -9.5%, 0)';
    case 'vista_superior':
    default:
      return 'scale(1.04) translate3d(0%, 1%, 0)';
  }
}

export const Encounter001View: React.FC<Encounter001ViewProps> = ({
  world,
  paused,
  onAdvance,
  onChangeFraming,
  onTouchCup,
  onSipCup,
  onMoveCup,
  onRefillCup,
  onInspectDoor,
  onOpenCaderno,
  onToggleMute,
  onOpenPause,
  onExploreCafe,
}) => {
  const enc = world.encounter001;
  const step = useMemo(() => getEncounter001Step(world), [world]);
  const cup = world.tableObjects.xicara;

  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [cupMenuOpen, setCupMenuOpen] = useState<boolean>(false);
  const [draggingCup, setDraggingCup] = useState<boolean>(false);
  const [warmthPulse, setWarmthPulse] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const steamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);

  const fullText = useMemo(() => step.lines.join('\n'), [step.lines]);
  const textFullyRevealed = world.reducedMotion || revealedChars >= fullText.length;

  // Acoustic landscape adapts organically to seated closeness
  useEffect(() => {
    if (enc.stepId === 'mov2_limiar') {
      cafeAudio.setAcousticEnvironment('interior');
    } else if (enc.stepId !== 'mov1_rua') {
      cafeAudio.setAcousticEnvironment('table');
    }
  }, [enc.stepId]);

  // Reset typewriter when step changes
  useEffect(() => {
    if (world.reducedMotion) {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
  }, [step.stepId, fullText.length, world.reducedMotion]);

  // Typewriter timer — pauses cleanly when PauseModal / Caderno is open
  useEffect(() => {
    if (paused || world.reducedMotion) return;
    if (revealedChars >= fullText.length) return;
    const handle = window.setTimeout(() => {
      setRevealedChars((c) => Math.min(fullText.length, c + 2));
    }, 18);
    return () => window.clearTimeout(handle);
  }, [paused, revealedChars, fullText.length, world.reducedMotion]);

  // Subtle Space / Enter shortcut to finish revealing current line immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.key === ' ' || e.key === 'Enter') && !textFullyRevealed && fullText.length > 0) {
        e.preventDefault();
        setRevealedChars(fullText.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, textFullyRevealed, fullText.length]);

  // Animated rain streaks specifically over the left arched window glass
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drops = Array.from({ length: 46 }, () => ({
      x: Math.random() * 0.24,
      y: Math.random(),
      len: 12 + Math.random() * 20,
      speed: 0.28 + Math.random() * 0.34,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!paused) {
        for (const d of drops) {
          d.y += d.speed * dt;
          if (d.y > 0.85) {
            d.y = 0.02;
            d.x = Math.random() * 0.22;
          }
        }
      }

      ctx.lineWidth = 1;
      for (const d of drops) {
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 206, 224, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 2, py + d.len);
        ctx.stroke();
      }

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [paused, world.reducedMotion]);

  // Cup screen position derived directly from shared world.tableObjects.xicara (logical 1000x750)
  // Positioned cleanly in the center-right warm oak light pool so bottom-left dialogue NEVER obscures or intercepts it
  const cupScreenLeftPct = useMemo(() => {
    const normX = Math.max(0.18, Math.min(0.82, cup.x / 1000));
    return 48 + (normX - 0.18) * 56; // Default x=415 -> ~61% (unobstructed right-of-center oak pool)
  }, [cup.x]);

  const cupScreenTopPct = useMemo(() => {
    const normY = Math.max(0.25, Math.min(0.88, cup.y / 750));
    return 59 + (normY - 0.25) * 20; // Default y=455 -> ~66% (cleanly on warm oak tabletop)
  }, [cup.y]);

  const hasServedCup = enc.coffeeServedInEncounter || cup.fill > 0.05;

  // Independent procedural steam & delicate visual steam staircase rising from the real cup
  useEffect(() => {
    const canvas = steamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let phase = 0;
    let last = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused && !world.reducedMotion) {
        phase += dt;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (hasServedCup && cup.fill > 0.06 && cup.heat > 0.22) {
        const originX = (cupScreenLeftPct / 100) * w;
        const originY = (cupScreenTopPct / 100) * h - Math.min(48, h * 0.055);
        const heatAlpha = Math.min(1, cup.heat) * Math.min(1, cup.fill * 1.4);

        // 1. Soft organic rising vapor wisps from the real coffee surface
        for (let i = 0; i < 4; i++) {
          const drift = Math.sin(phase * 0.9 + i * 1.6) * 14;
          const height = 110 + i * 26;
          const grad = ctx.createLinearGradient(originX, originY, originX + drift, originY - height);
          grad.addColorStop(0, `rgba(224, 204, 172, ${0.18 * heatAlpha})`);
          grad.addColorStop(0.55, `rgba(216, 181, 121, ${0.10 * heatAlpha})`);
          grad.addColorStop(1, 'rgba(224, 204, 172, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = 6 + i * 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(originX + (i - 1.5) * 9, originY);
          ctx.bezierCurveTo(
            originX + drift * 0.7 - 16,
            originY - height * 0.35,
            originX - drift * 0.6 + 18,
            originY - height * 0.7,
            originX + drift + (i - 1.5) * 14,
            originY - height
          );
          ctx.stroke();
        }

        // 2. Movimento VII — Organic curling vapor staircase softly forming from real mist (zero-blur 60fps layered passes)
        if (step.showSteamStaircase || enc.steamStaircaseActive) {
          const stepsCount = 7;
          const baseRise = Math.min(248, h * 0.35);
          const sway = world.reducedMotion ? 0 : Math.sin(phase * 0.72) * 6;

          ctx.save();
          // Soft diffuse rising vapor plume enveloping the steps (multi-pass width fade, zero filter overhead)
          const plumeGrad = ctx.createLinearGradient(
            originX,
            originY,
            originX + 128,
            originY - baseRise
          );
          plumeGrad.addColorStop(0, `rgba(224, 204, 172, ${0.11 * heatAlpha})`);
          plumeGrad.addColorStop(0.55, `rgba(216, 181, 121, ${0.1 * heatAlpha})`);
          plumeGrad.addColorStop(1, 'rgba(224, 204, 172, 0)');
          ctx.strokeStyle = plumeGrad;
          ctx.lineCap = 'round';
          [42, 24, 12].forEach((lw) => {
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(originX, originY - 8);
            ctx.quadraticCurveTo(
              originX + 52 + sway,
              originY - baseRise * 0.54,
              originX + 132 + sway * 1.4,
              originY - baseRise
            );
            ctx.stroke();
          });

          // Feathered painterly mist treads & soft wisps curling off each step
          for (let s = 0; s < stepsCount; s++) {
            const t = (s + 0.85) / (stepsCount + 0.6);
            const sx = originX + t * 118 + Math.sin(phase * 0.95 + s * 0.75) * 4.5;
            const sy = originY - 22 - t * (baseRise - 28);
            const treadW = 34 - t * 10;
            const riserH = 15 - t * 3;
            const stepAlpha = Math.sin(t * Math.PI) * 0.5 * heatAlpha;

            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Outer warm hazy cloud aura
            ctx.strokeStyle = `rgba(216, 181, 121, ${stepAlpha * 0.16})`;
            ctx.lineWidth = 14 - t * 3;
            ctx.beginPath();
            ctx.moveTo(sx - treadW * 0.54, sy + 1);
            ctx.quadraticCurveTo(sx, sy - 1.5, sx + treadW * 0.48, sy);
            ctx.quadraticCurveTo(sx + treadW * 0.52, sy - riserH * 0.55, sx + treadW * 0.44, sy - riserH);
            ctx.stroke();

            // Mid milky mist body
            ctx.strokeStyle = `rgba(224, 204, 172, ${stepAlpha * 0.34})`;
            ctx.lineWidth = 6.5 - t * 1.4;
            ctx.beginPath();
            ctx.moveTo(sx - treadW * 0.5, sy + 0.5);
            ctx.quadraticCurveTo(sx, sy - 1.2, sx + treadW * 0.47, sy);
            ctx.quadraticCurveTo(sx + treadW * 0.5, sy - riserH * 0.52, sx + treadW * 0.44, sy - riserH);
            ctx.stroke();

            // Delicate inner ivory vapor filament
            ctx.strokeStyle = `rgba(235, 219, 192, ${stepAlpha * 0.65})`;
            ctx.lineWidth = 1.7;
            ctx.beginPath();
            ctx.moveTo(sx - treadW * 0.44, sy);
            ctx.quadraticCurveTo(sx, sy - 1, sx + treadW * 0.45, sy);
            ctx.lineTo(sx + treadW * 0.43, sy - riserH * 0.85);
            ctx.stroke();

            // Soft curling smoke tendril drifting off the left edge of each step
            ctx.strokeStyle = `rgba(224, 204, 172, ${stepAlpha * 0.24})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(sx - treadW * 0.46, sy);
            ctx.quadraticCurveTo(
              sx - treadW * 0.84,
              sy - 4 - Math.sin(phase + s) * 2.5,
              sx - treadW * 0.96,
              sy - 12
            );
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    paused,
    world.reducedMotion,
    hasServedCup,
    cup.fill,
    cup.heat,
    cupScreenLeftPct,
    cupScreenTopPct,
    step.showSteamStaircase,
    enc.steamStaircaseActive,
  ]);

  // Direct pointer drag manipulation of the real ceramic cup on the oak surface
  const handleCupPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasServedCup || paused) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origLogicalX: cup.x,
      origLogicalY: cup.y,
      moved: false,
    };
    setDraggingCup(true);
  };

  const handleCupPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    const stage = stageRef.current;
    if (!start || !stage) return;

    const dxPx = e.clientX - start.pointerX;
    const dyPx = e.clientY - start.pointerY;
    if (Math.hypot(dxPx, dyPx) > 6) {
      start.moved = true;
    }
    if (!start.moved) return;

    const rect = stage.getBoundingClientRect();
    const dxLogical = (dxPx / Math.max(1, rect.width)) * 760;
    const dyLogical = (dyPx / Math.max(1, rect.height)) * 680;
    const nextX = Math.max(200, Math.min(820, Math.round(start.origLogicalX + dxLogical)));
    const nextY = Math.max(220, Math.min(660, Math.round(start.origLogicalY + dyLogical)));
    onMoveCup(nextX, nextY);
  };

  const handleCupPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDraggingCup(false);
    if (start && !start.moved) {
      // Single click touches the warm ceramic and toggles the quiet tactile cup menu
      onTouchCup();
      setWarmthPulse(true);
      window.setTimeout(() => setWarmthPulse(false), 950);
      setCupMenuOpen((prev) => !prev);
    }
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const activePose = POSE_ASSET_MAP[enc.bodePose] ?? POSE_ASSET_MAP.repouso;
  const displayedLines = useMemo(() => {
    const slice = fullText.slice(0, revealedChars);
    return slice.split('\n');
  }, [fullText, revealedChars]);

  const showDoorHighlight =
    step.canInspectDoor || enc.doorAttentionDirected || enc.doorDiscovered;
  const cupNeedsRefill = hasServedCup && (cup.fill <= 0.16 || cup.heat <= 0.3);

  return (
    <section
      aria-label="Encontro à mesa com O Bode — Xícara 001"
      data-testid="encounter-001-view"
      data-step={enc.stepId}
      data-framing={enc.framing}
      data-steam-staircase={step.showSteamStaircase || enc.steamStaircaseActive ? 'true' : 'false'}
      data-door-discovered={enc.doorDiscovered ? 'true' : 'false'}
      className="relative h-screen w-screen overflow-hidden bg-[#17191E] select-none"
      onClick={() => {
        if (cupMenuOpen) setCupMenuOpen(false);
      }}
    >
      {/* CAMERA STAGE — Smooth compositor framing without ever unmounting encounter state */}
      <div
        ref={stageRef}
        className={`absolute inset-0 origin-center ${
          world.reducedMotion ? '' : 'transition-transform duration-1000 ease-out'
        }`}
        style={{
          transform: getCameraStageTransform(enc.framing),
        }}
      >
        {/* LAYER 0: Seated Eye-Level Café Architectural Backdrop (clean, zero characters/objects) */}
        <img
          src={ASSETS.encontroFundo}
          alt="Interior da cafeteria à noite visto à altura dos olhos de quem está sentado, com janela alta chuvosa à esquerda, lamparina âmbar ao centro e porta antiga sombreada ao fundo à direita"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Animated cold rain streaking down the left arched café windows */}
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[2]"
          aria-hidden="true"
        />

        {/* Subtle cold-window / warm-lamp atmospheric unity overlay */}
        <div
          className="absolute inset-0 pointer-events-none z-[3]"
          style={{
            background:
              'radial-gradient(ellipse at 50% 34%, rgba(216, 181, 121, 0.14) 0%, rgba(23, 25, 30, 0.24) 55%, rgba(23, 25, 30, 0.62) 100%)',
          }}
        />

        {/* LAYER 1: Recessed Wooden Cellar Door on Back-Right Wall (never flashes neon; subtle presence when noticed) */}
        <button
          type="button"
          data-testid="encounter-cellar-door"
          onClick={(e) => {
            e.stopPropagation();
            onInspectDoor();
          }}
          aria-label={
            enc.doorDiscovered
              ? 'Observar a porta de madeira do porão ao fundo'
              : 'Olhar para o arco sombreado ao fundo da sala'
          }
          className={`group absolute left-[73.5%] top-[27%] w-[17.5%] h-[54%] z-[6] bg-transparent border-0 rounded-t-full transition-opacity duration-700 ${
            showDoorHighlight ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          {showDoorHighlight && (
            <span
              className={`pointer-events-none absolute inset-0 rounded-t-full ${
                enc.doorDiscovered ? 'opacity-45' : 'animate-door-glow'
              }`}
              style={{
                boxShadow:
                  'inset 0 0 38px rgba(216, 181, 121, 0.26), 0 0 40px rgba(216, 181, 121, 0.12)',
              }}
            />
          )}
          <span className="sr-only">Porta de madeira ao fundo</span>
        </button>

        {/* LAYER 2: O Bode — Seated Eye-Level Transparent RGBA Sprite */}
        <div
          className="absolute inset-x-0 bottom-[26%] flex justify-center pointer-events-none z-[10]"
          aria-hidden="false"
        >
          <div
            className={`relative h-[61vh] max-h-[590px] flex items-end justify-center ${
              world.reducedMotion || paused ? '' : 'animate-breath'
            }`}
          >
            <img
              key={activePose.src}
              src={activePose.src}
              alt={`O Bode, anfitrião da cafeteria, ${activePose.altPose}`}
              referrerPolicy="no-referrer"
              className={`h-full w-auto object-contain transition-all duration-700 ease-out drop-shadow-[0_18px_36px_rgba(0,0,0,0.78)] ${activePose.transformClass}`}
            />
          </div>
        </div>

        {/* Soft ambient occlusion cast behind the table edge to seat O Bode firmly in space */}
        <div
          className="absolute inset-x-0 bottom-[38%] h-[14%] pointer-events-none z-[12]"
          style={{
            background:
              'linear-gradient(to top, rgba(16, 14, 15, 0.85) 0%, rgba(16, 14, 15, 0) 100%)',
          }}
        />

        {/* LAYER 3: Clean Frontal Aged Dark Oak Tabletop Surface (zero baked objects) */}
        <img
          src={ASSETS.mesaFrontal}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-x-0 bottom-0 h-[100%] w-full object-cover object-bottom pointer-events-none z-[15]"
        />

        {/* Localized warm brass-lamp pool resting across the oak grain */}
        <div
          className="absolute inset-x-0 bottom-0 h-[48%] pointer-events-none z-[16]"
          style={{
            background:
              'radial-gradient(ellipse at 54% 36%, rgba(216, 181, 121, 0.12) 0%, rgba(89, 67, 49, 0.04) 48%, rgba(23, 25, 30, 0.58) 100%)',
          }}
        />

        {/* Coffee ring marks carried from shared world.coffeeRings */}
        {world.coffeeRings.map((ring, idx) => {
          const rx = 48 + (Math.max(0.18, Math.min(0.82, ring.x / 1000)) - 0.18) * 56;
          const ry = 60 + (Math.max(0.25, Math.min(0.88, ring.y / 750)) - 0.25) * 20;
          return (
            <div
              key={`enc-ring-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute z-[17] w-20 h-7 rounded-full border border-[#321f14]"
              style={{
                left: `${rx}%`,
                top: `${ry}%`,
                transform: 'translate(-50%, -50%)',
                opacity: ring.opacity * 1.4,
              }}
            />
          );
        })}

        {/* Bode's Opposite Ceramic Cup (smaller perspective across the table on his left-hand side) */}
        {hasServedCup && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-[18]"
            style={{
              left: '37%',
              top: '55.5%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div
              className="absolute left-1/2 bottom-1 w-20 h-5 -translate-x-1/2 rounded-full bg-black/60 blur-md"
            />
            <img
              src={ASSETS.xicara}
              alt=""
              referrerPolicy="no-referrer"
              className="relative w-20 sm:w-24 h-auto object-contain brightness-[0.76] contrast-[1.06]"
            />
          </div>
        )}

        {/* LAYER 4: Player's Real Manipulable Ceramic Cup & Saucer (synced to tableObjects.xicara) */}
        {hasServedCup && (
          <div
            data-testid="encounter-player-cup"
            data-fill={cup.fill.toFixed(2)}
            data-heat={cup.heat.toFixed(2)}
            data-x={Math.round(cup.x)}
            data-y={Math.round(cup.y)}
            role="button"
            tabIndex={0}
            aria-label={`Sua xícara de café (${
              cup.fill > 0.15 ? 'com café quente' : 'quase vazia'
            }). Clique para tocar ou beber, ou arraste sobre a mesa.`}
            onPointerDown={handleCupPointerDown}
            onPointerMove={handleCupPointerMove}
            onPointerUp={handleCupPointerUp}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTouchCup();
                setCupMenuOpen((prev) => !prev);
              }
            }}
            className={`group absolute z-[21] touch-none focus-visible:outline-2 rounded-full ${
              draggingCup ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              left: `${cupScreenLeftPct}%`,
              top: `${cupScreenTopPct}%`,
              transform: `translate(-50%, -50%) ${draggingCup ? 'scale(1.03)' : 'scale(1)'}`,
              transition: draggingCup || world.reducedMotion ? 'none' : 'left 600ms ease, top 600ms ease, transform 220ms ease',
            }}
          >
            {/* Contact shadow grounding saucer directly onto dark oak grain */}
            <div
              className="pointer-events-none absolute left-1/2 bottom-[6%] w-[86%] h-[22%] -translate-x-1/2 rounded-full bg-black/75 blur-md"
            />
            {/* Warm tactile glow pulse when player touches the ceramic */}
            {warmthPulse && (
              <div
                className="pointer-events-none absolute -inset-3 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(216, 181, 121, 0.34) 0%, rgba(216, 181, 121, 0) 72%)',
                }}
              />
            )}

            <img
              src={ASSETS.xicara}
              alt="Primeira xícara de cerâmica rachada com café escuro sobre o pires"
              draggable={false}
              referrerPolicy="no-referrer"
              className="relative w-32 sm:w-40 md:w-44 h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.82)] transition-transform duration-300 group-hover:scale-[1.02]"
            />

            {/* Subtle visual liquid depletion shadow when sips have been taken */}
            {cup.fill < 0.75 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[24%] top-[24%] w-[46%] h-[12%] rounded-full bg-[#120b07]"
                style={{
                  opacity: Math.min(0.65, (0.85 - cup.fill) * 0.8),
                }}
              />
            )}

            {/* Quiet tactile interaction menu beside cup when clicked (no heavy boxy borders) */}
            {cupMenuOpen && (
              <div
                data-testid="encounter-cup-actions"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute left-full top-1/2 -translate-y-1/2 ml-3 flex flex-col gap-1 min-w-[156px] px-3 py-2.5 bg-[#17191E]/92 backdrop-blur-xs border-l border-[#B17D43]/45 shadow-[0_14px_34px_rgba(0,0,0,0.86)]"
              >
                <button
                  type="button"
                  data-testid="cup-touch-btn"
                  onClick={() => {
                    onTouchCup();
                    setWarmthPulse(true);
                    window.setTimeout(() => setWarmthPulse(false), 900);
                  }}
                  className="text-left text-xs text-[#E0CCAC] hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                >
                  Sentir o calor da xícara
                </button>
                {cup.fill > 0.08 ? (
                  <button
                    type="button"
                    data-testid="cup-sip-btn"
                    onClick={() => {
                      onSipCup();
                    }}
                    className="text-left text-xs text-[#E0CCAC] hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                  >
                    Beber um gole
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="cup-refill-btn"
                    onClick={() => {
                      onRefillCup();
                      setCupMenuOpen(false);
                    }}
                    className="text-left text-xs text-[#D8B579] hover:text-[#f0d8a8] py-1 transition-colors cursor-pointer"
                  >
                    Pedir mais café ao Bode
                  </button>
                )}
                {cupNeedsRefill && cup.fill > 0.08 && (
                  <button
                    type="button"
                    data-testid="cup-refill-btn"
                    onClick={() => {
                      onRefillCup();
                      setCupMenuOpen(false);
                    }}
                    className="text-left text-xs text-[#D8B579] hover:text-[#f0d8a8] py-1 transition-colors cursor-pointer"
                  >
                    Renovar o café quente
                  </button>
                )}
                <button
                  type="button"
                  data-testid="cup-detail-btn"
                  onClick={() => {
                    onChangeFraming(
                      enc.framing === 'plano_detalhe' ? 'plano_encontro' : 'plano_detalhe'
                    );
                    setCupMenuOpen(false);
                  }}
                  className="text-left text-xs text-[#a99b88] hover:text-[#E0CCAC] py-1 transition-colors cursor-pointer"
                >
                  {enc.framing === 'plano_detalhe' ? 'Voltar ao encontro' : 'Aproximar o olhar'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* LAYER 5: Independent Procedural Steam & Ascending Steam Staircase Canvas */}
        <canvas
          ref={steamCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[25]"
          aria-hidden="true"
        />
      </div>

      {/* DISCREET CORNER CONTROLS — Zero permanent top nav bar, zero gamey counters */}
      <div className="fixed top-4 right-5 z-30 flex items-center gap-1.5">
        {/* Subtle camera framing switchers (NEVER reset conversation) */}
        <div
          role="group"
          aria-label="Enquadramento"
          className="hidden sm:flex items-center bg-[#17191E]/62 backdrop-blur-xs rounded-sm px-1.5 py-1 mr-1"
        >
          {(
            [
              { id: 'plano_amplo', label: 'Amplo' },
              { id: 'plano_encontro', label: 'Encontro' },
              { id: 'plano_detalhe', label: 'Xícara' },
            ] as const
          ).map((f) => {
            const active = enc.framing === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`framing-${f.id}`}
                onClick={() => onChangeFraming(f.id)}
                className={`px-2 py-0.5 text-[11px] tracking-wide transition-colors cursor-pointer ${
                  active ? 'text-[#D8B579]' : 'text-[#a99b88]/80 hover:text-[#E0CCAC]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
          {hasServedCup && (
            <button
              type="button"
              data-testid="framing-vista_superior"
              onClick={() => onChangeFraming('vista_superior')}
              className="px-2 py-0.5 text-[11px] tracking-wide text-[#a99b88]/80 hover:text-[#E0CCAC] transition-colors cursor-pointer border-l border-[#E0CCAC]/15 ml-1 pl-2"
              title="Olhar a mesa de cima (Mesa Viva)"
            >
              Mesa
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="encounter-caderno-btn"
          onClick={onOpenCaderno}
          aria-label="Abrir Caderno do Porão (J)"
          title="Caderno (J)"
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/65 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="encounter-mute-btn"
          onClick={onToggleMute}
          aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
          title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/65 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer"
        >
          {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          data-testid="encounter-pause-btn"
          onClick={onOpenPause}
          aria-label="Pausa e configurações (Esc)"
          title="Pausa (Esc)"
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/65 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle sensory whisper when player manipulates the cup or notices the room */}
      {world.lastObservation && (step.isFreeLingering || enc.cupTouched) && (
        <div
          data-testid="encounter-sensory-note"
          className="fixed top-4 left-6 z-30 max-w-md pointer-events-none"
        >
          <p className="text-xs italic text-[#E0CCAC]/72 bg-[#17191E]/58 backdrop-blur-xs px-3 py-1.5 rounded-sm">
            {world.lastObservation}
          </p>
        </div>
      )}

      {/* LITERARY DIALOGUE SURFACE — Seamless feathered bottom-left scrim leaving center-right cup unobstructed */}
      {!step.isFreeLingering && (
        <div
          data-testid="encounter-dialogue-area"
          onClick={(e) => {
            e.stopPropagation();
            if (!textFullyRevealed) {
              setRevealedChars(fullText.length);
            }
          }}
          className="fixed left-0 bottom-0 z-30 w-full max-w-[680px] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 88% 85% at 14% 94%, rgba(23, 25, 30, 0.92) 0%, rgba(23, 25, 30, 0.72) 48%, rgba(23, 25, 30, 0) 86%)',
          }}
        >
          <div className="pointer-events-auto max-w-[520px] px-6 sm:px-9 pt-14 pb-6 sm:pb-7">
            {/* Speaker Attribution (quiet, unboxed) */}
            {step.speaker && (
              <p
                className={`text-[11px] tracking-[0.22em] uppercase mb-1.5 ${
                  step.speaker === 'O Bode' ? 'text-[#D8B579]' : 'text-[#a99b88]'
                }`}
              >
                {step.speaker}
              </p>
            )}

            {/* Physical acting / atmosphere beat */}
            {step.stageDirection && (
              <p className="text-xs sm:text-[13px] italic text-[#a99b88] mb-2 leading-relaxed">
                {step.stageDirection}
              </p>
            )}

            {/* Spoken / Literary Lines */}
            <div className="space-y-1.5 min-h-[3rem]">
              {displayedLines.map((line, i) => (
                <p
                  key={`${step.stepId}-l-${i}`}
                  className={`font-display text-xl sm:text-2xl leading-snug tracking-[0.01em] ${
                    step.speaker === 'Você' ? 'text-[#E0CCAC]/92' : 'text-[#E0CCAC]'
                  }`}
                >
                  {line}
                </p>
              ))}
            </div>

            {/* Natural Choices + Silent Contemplation */}
            <div className="mt-4 flex flex-col gap-1.5">
              {step.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`encounter-choice-${choice.id}`}
                  data-choice-kind={choice.kind}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!textFullyRevealed) {
                      setRevealedChars(fullText.length);
                      return;
                    }
                    onAdvance(choice.id);
                  }}
                  className={`group text-left px-3.5 py-2 text-sm sm:text-[15px] transition-colors duration-200 border-l-2 cursor-pointer ${
                    choice.kind === 'silence'
                      ? 'border-[#72784F]/45 text-[#a99b88] hover:text-[#E0CCAC] hover:border-[#72784F] hover:bg-[#17191E]/55 italic'
                      : 'border-[#B17D43]/55 text-[#E0CCAC] hover:text-[#D8B579] hover:border-[#D8B579] hover:bg-[#253D48]/28'
                  }`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* POST-ENCOUNTER FREE CONTEMPLATIVE LINGERING BAR (Movimento VIII — serene, never forces Xícara 002) */}
      {step.isFreeLingering && (
        <div
          data-testid="encounter-contemplative-bar"
          className="fixed inset-x-0 bottom-0 z-30 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(23, 25, 30, 0.88) 0%, rgba(23, 25, 30, 0.35) 68%, rgba(23, 25, 30, 0) 100%)',
          }}
        >
          <div className="pointer-events-auto max-w-3xl mx-auto px-6 pt-8 pb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm italic text-[#E0CCAC]/78">
              A chuva continua nos vidros. O Bode permanece sentado em silêncio diante de você.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {cup.fill > 0.08 ? (
                <button
                  type="button"
                  data-testid="lingering-sip-btn"
                  onClick={onSipCup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC] hover:text-[#D8B579] bg-[#17191E]/75 border-b border-[#B17D43]/45 hover:border-[#D8B579] transition-colors cursor-pointer"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Beber um gole
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="lingering-refill-btn"
                  onClick={onRefillCup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#D8B579] hover:text-[#f0d8a8] bg-[#17191E]/75 border-b border-[#D8B579]/55 transition-colors cursor-pointer"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Pedir mais café
                </button>
              )}

              <button
                type="button"
                data-testid="lingering-mesa-btn"
                onClick={() => onChangeFraming('vista_superior')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#17191E]/75 border-b border-[#E0CCAC]/25 hover:border-[#D8B579] transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Olhar a mesa de cima
              </button>

              <button
                type="button"
                data-testid="lingering-caderno-btn"
                onClick={onOpenCaderno}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#17191E]/75 border-b border-[#E0CCAC]/25 hover:border-[#D8B579] transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Caderno
              </button>

              {onExploreCafe && (
                <button
                  type="button"
                  data-testid="lingering-explore-btn"
                  onClick={onExploreCafe}
                  className="px-3 py-1.5 text-xs text-[#a99b88] hover:text-[#E0CCAC] transition-colors cursor-pointer"
                >
                  Explorar a cafeteria
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
