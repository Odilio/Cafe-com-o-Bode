import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Coffee, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { EVERYDAY_TOPICS_001, getEncounter001Step } from '../game/encounter001';
import { BodePose, CameraFraming, WorldState } from '../game/types';

interface Encounter001ViewProps {
  world: WorldState;
  paused: boolean;
  onAdvance: (choiceId: string) => void;
  onEnterSilence: () => void;
  onExitSilence: () => void;
  onCycleBodeIdle: () => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onTouchCup: () => void;
  onSipCup: () => void;
  onMoveCup: (logicalX: number, logicalY: number) => void;
  onRefillCup: () => void;
  onInspectDoor: () => void;
  onAskEverydayTopic?: (topicId: string) => void;
  onOpenCaderno: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe?: () => void;
}

/** Shared virtual world-space stage dimensions — every architectural & tabletop element lives here */
const STAGE_W = 1600;
const STAGE_H = 900;

/** Exact coordinates inside the 1600x900 shared world-space stage */
const DOOR_STAGE_RECT = { left: 1195, top: 240, width: 245, height: 510 };
const BODE_CUP_STAGE_POS = { x: 615, y: 552 };

const POSE_ASSET_MAP: Record<
  BodePose,
  { src: string; transformStyle: string; altPose: string }
> = {
  repouso: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(0px, 0px, 0) scale(1)',
    altPose: 'sentado em repouso calmo diante da mesa',
  },
  escuta: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(0px, 3px, 0) scale(1.016)',
    altPose: 'escutando com atenção serena do outro lado da mesa',
  },
  olhar_xicara: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(4px, 7px, 0) scale(1.02) rotate(0.7deg)',
    altPose: 'baixando brevemente o olhar para a xícara sobre a madeira',
  },
  olhar_janela: {
    src: ASSETS.bodeJanela,
    transformStyle: 'translate3d(-12px, 2px, 0) scale(1.006) rotate(-1.6deg)',
    altPose: 'olhando calmamente pela janela alta sob a chuva da manhã',
  },
  sorriso_discreto: {
    src: ASSETS.bodeSorriso,
    transformStyle: 'translate3d(0px, 2px, 0) scale(1.012)',
    altPose: 'com um sorriso discreto e sem pressa',
  },
  inclinacao_cabeca: {
    src: ASSETS.bodeSorriso,
    transformStyle: 'translate3d(0px, 6px, 0) scale(1.032) rotate(-1.1deg)',
    altPose: 'inclinando levemente a cabeça sobre a mesa',
  },
  servir_cafe: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(0px, 3px, 0) scale(1.014)',
    altPose: 'servindo café escuro com o bule de cobre martelado',
  },
  empurrar_xicara: {
    src: ASSETS.bodeRepouso,
    transformStyle: 'translate3d(6px, 10px, 0) scale(1.038)',
    altPose: 'empurrando suavemente a xícara em sua direção sobre o carvalho',
  },
  beber: {
    src: ASSETS.bodeBebendo,
    transformStyle: 'translate3d(-4px, 5px, 0) scale(1.018) rotate(0.8deg)',
    altPose: 'segurando a própria xícara de café com calma',
  },
  direcionar_porta: {
    src: ASSETS.bodePorta,
    transformStyle: 'translate3d(5px, 2px, 0) scale(1.01)',
    altPose: 'voltando o olhar e a mão aberta em direção à porta entreaberta ao fundo',
  },
};

function getCameraOffsetTransform(framing: CameraFraming): string {
  switch (framing) {
    case 'plano_amplo':
      return 'scale(1) translate3d(0px, 0px, 0)';
    case 'plano_encontro':
      return 'scale(1.04) translate3d(0px, 8px, 0)';
    case 'plano_aproximado':
      return 'scale(1.16) translate3d(0px, 38px, 0)';
    case 'plano_detalhe':
      return 'scale(1.25) translate3d(-115px, -86px, 0)';
    case 'vista_superior':
    default:
      return 'scale(1.04) translate3d(0px, 8px, 0)';
  }
}

/** Maps shared logical tableObjects.xicara (1000x750) into exact 1600x900 oak tabletop coordinates */
function mapCupToStageCoords(logicalX: number, logicalY: number): { x: number; y: number } {
  const normX = Math.max(0.18, Math.min(0.84, logicalX / 1000));
  const normY = Math.max(0.24, Math.min(0.88, logicalY / 750));
  return {
    x: Math.round(860 + (normX - 0.18) * 520), // Default x=415 -> ~1045px (clear right-of-center warm oak pool)
    y: Math.round(575 + (normY - 0.24) * 195), // Default y=455 -> ~647px (solidly grounded on oak tabletop)
  };
}

export const Encounter001View: React.FC<Encounter001ViewProps> = ({
  world,
  paused,
  onAdvance,
  onEnterSilence,
  onExitSilence,
  onCycleBodeIdle,
  onChangeFraming,
  onTouchCup,
  onSipCup,
  onMoveCup,
  onRefillCup,
  onInspectDoor,
  onAskEverydayTopic,
  onOpenCaderno,
  onToggleMute,
  onOpenPause,
  onExploreCafe,
}) => {
  const enc = world.encounter001;
  const step = useMemo(() => getEncounter001Step(world), [world]);
  const cup = world.tableObjects.xicara;

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [cupMenuOpen, setCupMenuOpen] = useState<boolean>(false);
  const [draggingCup, setDraggingCup] = useState<boolean>(false);
  const [warmthPulse, setWarmthPulse] = useState<boolean>(false);
  const [isSippingAnim, setIsSippingAnim] = useState<boolean>(false);
  const [isPouringAnim, setIsPouringAnim] = useState<boolean>(false);
  const [doorWhisperNonce, setDoorWhisperNonce] = useState<number>(0);
  const [everydayMenuOpen, setEverydayMenuOpen] = useState<boolean>(false);

  const rootRef = useRef<HTMLElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const steamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevSipNonceRef = useRef<number>(enc.sipAnimationNonce);
  const prevPourCountRef = useRef<number>(enc.pourEventCount);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);

  // ResizeObserver keeps the unified 1600x900 stage proportionally scaled on every viewport
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Uniform cover scale ensuring full bleed with exact pixel-locked coordinates across 16:9, 4:3, 16:10
  const stageScale = useMemo(() => {
    return Math.max(viewportSize.w / STAGE_W, viewportSize.h / STAGE_H);
  }, [viewportSize.w, viewportSize.h]);

  const fullText = useMemo(() => step.lines.join('\n'), [step.lines]);
  const textFullyRevealed = world.reducedMotion || revealedChars >= fullText.length;

  // Acoustic zone adapts naturally to threshold -> table -> cellar proximity
  useEffect(() => {
    if (enc.stepId === 'mov2_limiar') {
      cafeAudio.setAcousticEnvironment('interior');
    } else if (enc.stepId === 'mov7_olhar_porta' && enc.doorDiscovered) {
      cafeAudio.setAcousticEnvironment('cellar');
    } else if (enc.stepId !== 'mov1_rua') {
      cafeAudio.setAcousticEnvironment('table');
    }
  }, [enc.stepId, enc.doorDiscovered]);

  // Reset typewriter when beat changes (NEVER resets when toggling silence on the same beat!)
  useEffect(() => {
    if (world.reducedMotion) {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
  }, [step.stepId, fullText.length, world.reducedMotion]);

  // Typewriter progression — halts cleanly when paused OR dwelling in silence
  useEffect(() => {
    if (paused || world.reducedMotion || enc.isDwellingInSilence) return;
    if (revealedChars >= fullText.length) return;
    const handle = window.setTimeout(() => {
      setRevealedChars((c) => Math.min(fullText.length, c + 2));
    }, 18);
    return () => window.clearTimeout(handle);
  }, [paused, enc.isDwellingInSilence, revealedChars, fullText.length, world.reducedMotion]);

  // Trigger realistic cup drinking animation when sipAnimationNonce increments
  useEffect(() => {
    if (enc.sipAnimationNonce > prevSipNonceRef.current) {
      prevSipNonceRef.current = enc.sipAnimationNonce;
      if (!world.reducedMotion) {
        setIsSippingAnim(true);
        const t = window.setTimeout(() => setIsSippingAnim(false), 1180);
        return () => window.clearTimeout(t);
      }
    }
  }, [enc.sipAnimationNonce, world.reducedMotion]);

  // Trigger visible copper-kettle coffee pour stream when pourEventCount increments
  useEffect(() => {
    if (enc.pourEventCount > prevPourCountRef.current) {
      prevPourCountRef.current = enc.pourEventCount;
      if (!world.reducedMotion) {
        setIsPouringAnim(true);
        const t = window.setTimeout(() => setIsPouringAnim(false), 1020);
        return () => window.clearTimeout(t);
      }
    }
  }, [enc.pourEventCount, world.reducedMotion]);

  // Living Café Idle Cycle: while dwelling in silence or lingering, O Bode calmly sips, glances at rain, and rests
  // NEVER advances dialogue, NEVER imposes urgency or timers!
  useEffect(() => {
    if (paused) return;
    const shouldLiveIdle = enc.isDwellingInSilence || step.isFreeLingering;
    if (!shouldLiveIdle) return;

    const handle = window.setInterval(() => {
      onCycleBodeIdle();
    }, 6500);
    return () => window.clearInterval(handle);
  }, [paused, enc.isDwellingInSilence, step.isFreeLingering, onCycleBodeIdle]);

  // Keyboard accessibility: Space/Enter reveals text; S toggles dwelling silence quietly when allowed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (
        (e.key === ' ' || e.key === 'Enter') &&
        !enc.isDwellingInSilence &&
        !textFullyRevealed &&
        fullText.length > 0
      ) {
        e.preventDefault();
        setRevealedChars(fullText.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, enc.isDwellingInSilence, textFullyRevealed, fullText.length]);

  // Animated cold morning rain streaking strictly over the left arched café window inside 1600x900 stage
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    const drops = Array.from({ length: 58 }, () => ({
      x: 24 + Math.random() * 440,
      y: Math.random() * 680,
      len: 14 + Math.random() * 24,
      speed: 220 + Math.random() * 260,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    let rafId = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      if (!paused) {
        for (const d of drops) {
          d.y += d.speed * dt;
          d.x -= d.speed * dt * 0.08;
          if (d.y > 690 || d.x < 10) {
            d.y = -20;
            d.x = 30 + Math.random() * 450;
          }
        }
      }

      ctx.lineWidth = 1.2;
      for (const d of drops) {
        ctx.strokeStyle = `rgba(176, 206, 224, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2.5, d.y + d.len);
        ctx.stroke();
      }

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [paused, world.reducedMotion]);

  const cupStagePos = useMemo(() => mapCupToStageCoords(cup.x, cup.y), [cup.x, cup.y]);
  const showPlayerCup =
    enc.coffeeServedInEncounter ||
    enc.coffeeOfferStatus !== 'unoffered' ||
    cup.fill > 0.05 ||
    step.movement >= 4;

  // Dynamic visual state of the coffee inside the player's cup
  const cupLiquidVisualState: 'empty' | 'partial' | 'full' =
    cup.fill <= 0.04 ? 'empty' : cup.fill < 0.55 ? 'partial' : 'full';

  // Procedural steam, early vapor foreshadowing, and ascending vapor staircase inside 1600x900 stage (zero-blur 60fps)
  useEffect(() => {
    const canvas = steamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    let rafId = 0;
    let phase = 0;
    let last = performance.now();

    const drawWisps = (ox: number, oy: number, heatAlpha: number, scale = 1) => {
      for (let i = 0; i < 4; i++) {
        const drift = Math.sin(phase * 0.85 + i * 1.65) * (14 * scale);
        const height = (105 + i * 24) * scale;
        const grad = ctx.createLinearGradient(ox, oy, ox + drift, oy - height);
        grad.addColorStop(0, `rgba(224, 204, 172, ${0.19 * heatAlpha})`);
        grad.addColorStop(0.55, `rgba(216, 181, 121, ${0.1 * heatAlpha})`);
        grad.addColorStop(1, 'rgba(224, 204, 172, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = (5.5 + i * 2) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox + (i - 1.5) * 8 * scale, oy);
        ctx.bezierCurveTo(
          ox + drift * 0.7 - 15 * scale,
          oy - height * 0.35,
          ox - drift * 0.6 + 16 * scale,
          oy - height * 0.7,
          ox + drift + (i - 1.5) * 12 * scale,
          oy - height
        );
        ctx.stroke();
      }
    };

    const drawStaircase = (ox: number, oy: number, intensity: number, stepsCount: number) => {
      const baseRise = stepsCount > 4 ? 260 : 150;
      const sway = world.reducedMotion ? 0 : Math.sin(phase * 0.7) * 6;

      ctx.save();
      const plumeGrad = ctx.createLinearGradient(ox, oy, ox + 135, oy - baseRise);
      plumeGrad.addColorStop(0, `rgba(224, 204, 172, ${0.11 * intensity})`);
      plumeGrad.addColorStop(0.55, `rgba(216, 181, 121, ${0.1 * intensity})`);
      plumeGrad.addColorStop(1, 'rgba(224, 204, 172, 0)');
      ctx.strokeStyle = plumeGrad;
      ctx.lineCap = 'round';
      [40, 22, 11].forEach((lw) => {
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 8);
        ctx.quadraticCurveTo(
          ox + 56 + sway,
          oy - baseRise * 0.54,
          ox + 136 + sway * 1.35,
          oy - baseRise
        );
        ctx.stroke();
      });

      for (let s = 0; s < stepsCount; s++) {
        const t = (s + 0.85) / (stepsCount + 0.6);
        const sx = ox + t * 122 + Math.sin(phase * 0.92 + s * 0.75) * 4.5;
        const sy = oy - 22 - t * (baseRise - 28);
        const treadW = 36 - t * 10;
        const riserH = 16 - t * 3;
        const stepAlpha = Math.sin(t * Math.PI) * 0.52 * intensity;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = `rgba(216, 181, 121, ${stepAlpha * 0.16})`;
        ctx.lineWidth = 14 - t * 3;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.54, sy + 1);
        ctx.quadraticCurveTo(sx, sy - 1.5, sx + treadW * 0.48, sy);
        ctx.quadraticCurveTo(sx + treadW * 0.52, sy - riserH * 0.55, sx + treadW * 0.44, sy - riserH);
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 204, 172, ${stepAlpha * 0.35})`;
        ctx.lineWidth = 6.5 - t * 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.5, sy + 0.5);
        ctx.quadraticCurveTo(sx, sy - 1.2, sx + treadW * 0.47, sy);
        ctx.quadraticCurveTo(sx + treadW * 0.5, sy - riserH * 0.52, sx + treadW * 0.44, sy - riserH);
        ctx.stroke();

        ctx.strokeStyle = `rgba(235, 219, 192, ${stepAlpha * 0.68})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.44, sy);
        ctx.quadraticCurveTo(sx, sy - 1, sx + treadW * 0.45, sy);
        ctx.lineTo(sx + treadW * 0.43, sy - riserH * 0.85);
        ctx.stroke();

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
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused && !world.reducedMotion) {
        phase += dt;
      }

      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // 1. Subtle steady warmth rising from Bode's own cup on the left across the oak table
      drawWisps(BODE_CUP_STAGE_POS.x, BODE_CUP_STAGE_POS.y - 34, 0.52, 0.72);

      // 2. Early brief vapor staircase foreshadowing during Movimento III while Bode prepares coffee
      if (step.steamForeshadowPulse) {
        const pulse = 0.35 + 0.35 * Math.max(0, Math.sin(phase * 0.85));
        drawStaircase(790, 445, pulse * 0.65, 4);
      }

      // 3. Player's cup steam responds strictly to real cup.fill & cup.heat (ZERO steam when empty or cold!)
      if (enc.coffeeServedInEncounter && cup.fill > 0.06 && cup.heat > 0.22) {
        const heatAlpha = Math.min(1, cup.heat) * Math.min(1, cup.fill * 1.45);
        drawWisps(cupStagePos.x, cupStagePos.y - 54, heatAlpha, 1);
      }

      // 4. Movimento VII & VIII extraordinary vapor staircase (from player's cup OR Bode's cup — zero softlock!)
      if (step.showSteamStaircase || enc.steamStaircaseActive) {
        if (
          enc.steamSource === 'player_cup' &&
          enc.coffeeServedInEncounter &&
          cup.fill > 0.08 &&
          cup.heat > 0.22
        ) {
          const heatAlpha = Math.min(1, cup.heat) * Math.min(1, cup.fill * 1.45);
          drawStaircase(cupStagePos.x, cupStagePos.y - 54, heatAlpha, 7);
        } else if (enc.steamSource === 'bode_cup' || enc.steamStaircaseActive) {
          drawStaircase(BODE_CUP_STAGE_POS.x + 8, BODE_CUP_STAGE_POS.y - 38, 0.86, 7);
        }
      }

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    world.reducedMotion,
    enc.coffeeServedInEncounter,
    enc.steamStaircaseActive,
    enc.steamSource,
    step.showSteamStaircase,
    step.steamForeshadowPulse,
    cup.fill,
    cup.heat,
    cupStagePos.x,
    cupStagePos.y,
  ]);

  // Direct pointer drag manipulation of the real ceramic cup on the oak surface
  const handleCupPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!showPlayerCup || paused) return;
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
    if (!start) return;

    const dxPx = e.clientX - start.pointerX;
    const dyPx = e.clientY - start.pointerY;
    if (Math.hypot(dxPx, dyPx) > 6) {
      start.moved = true;
    }
    if (!start.moved) return;

    const dxStage = dxPx / Math.max(0.25, stageScale);
    const dyStage = dyPx / Math.max(0.25, stageScale);
    const dxLogical = (dxStage / 520) * 1000;
    const dyLogical = (dyStage / 195) * 750;
    const nextX = Math.max(200, Math.min(820, Math.round(start.origLogicalX + dxLogical)));
    const nextY = Math.max(220, Math.min(660, Math.round(start.origLogicalY + dyLogical)));
    onMoveCup(nextX, nextY);
  };

  const handleCupPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDraggingCup(false);
    if (start && !start.moved) {
      onTouchCup();
      setWarmthPulse(true);
      window.setTimeout(() => setWarmthPulse(false), 900);
      setCupMenuOpen((prev) => !prev);
    }
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const effectiveBodePose: BodePose =
    isPouringAnim
      ? 'servir_cafe'
      : enc.isDwellingInSilence || step.isFreeLingering
        ? enc.bodeIdleBehavior ?? enc.bodePose
        : enc.bodePose;

  const activePose = POSE_ASSET_MAP[effectiveBodePose] ?? POSE_ASSET_MAP.repouso;

  const displayedLines = useMemo(() => {
    const slice = fullText.slice(0, revealedChars);
    return slice.split('\n');
  }, [fullText, revealedChars]);

  const canClickDoor =
    step.canInspectDoor || enc.doorAttentionDirected || enc.doorDiscovered;
  const cupNeedsRefill = enc.coffeeServedInEncounter && (cup.fill <= 0.16 || cup.heat <= 0.3);

  return (
    <section
      ref={rootRef}
      aria-label="Encontro à mesa com O Bode — Xícara 001"
      data-testid="encounter-001-view"
      data-step={enc.stepId}
      data-framing={enc.framing}
      data-bode-pose={effectiveBodePose}
      data-dwelling-silence={enc.isDwellingInSilence ? 'true' : 'false'}
      data-steam-staircase={step.showSteamStaircase || enc.steamStaircaseActive ? 'true' : 'false'}
      data-door-discovered={enc.doorDiscovered ? 'true' : 'false'}
      className="relative h-screen w-screen overflow-hidden bg-[#17191E] select-none"
      onClick={() => {
        if (cupMenuOpen) setCupMenuOpen(false);
      }}
    >
      {/* UNIFIED 1600x900 SHARED WORLD-SPACE STAGE — Aspect-ratio-proof spatial unity */}
      <div
        data-testid="encounter-world-stage"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: `${STAGE_W}px`,
          height: `${STAGE_H}px`,
          transformOrigin: 'center center',
          transform: `translate(-50%, -50%) scale(${stageScale}) ${getCameraOffsetTransform(enc.framing)}`,
          transition: world.reducedMotion ? 'none' : 'transform 950ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* LAYER 0: Lived-In Rainy Early Morning Café Architectural Backdrop */}
        <img
          src={ASSETS.cafeteriaHabitada}
          alt="Interior habitado da cafeteria numa manhã escura e chuvosa, com janela alta arqueada à esquerda, estante de livros antigos sob lâmpada baixa ao centro e porta estreita de madeira escura entreaberta ao fundo à direita"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill"
        />

        {/* Animated cold morning rain on the left arched café window */}
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[2]"
          aria-hidden="true"
        />

        {/* Subtle warm-lamp / cool-morning-rain atmospheric unity veil */}
        <div
          className="absolute inset-0 pointer-events-none z-[3]"
          style={{
            background:
              'radial-gradient(ellipse at 50% 34%, rgba(216, 181, 121, 0.11) 0%, rgba(23, 25, 30, 0.18) 56%, rgba(23, 25, 30, 0.56) 100%)',
          }}
        />

        {/* LAYER 1: Narrow Dark Ajar Cellar Door Hitbox (pixel-locked to painted door arch) */}
        <button
          type="button"
          data-testid="encounter-cellar-door"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            setDoorWhisperNonce((n) => n + 1);
            onInspectDoor();
          }}
          aria-label={
            enc.doorDiscovered
              ? 'Observar a porta estreita e entreaberta do porão ao fundo'
              : 'Olhar para o recanto escuro ao fundo à direita'
          }
          style={{
            left: `${DOOR_STAGE_RECT.left}px`,
            top: `${DOOR_STAGE_RECT.top}px`,
            width: `${DOOR_STAGE_RECT.width}px`,
            height: `${DOOR_STAGE_RECT.height}px`,
          }}
          className={`group absolute z-[6] rounded-t-[120px] bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/40 transition-opacity duration-700 ${
            canClickDoor ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          {/* Subtle atmospheric shadow depth on hover — follows painted arch organically */}
          {canClickDoor && (
            <span
              className="pointer-events-none absolute inset-0 rounded-t-[120px] opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(216, 181, 121, 0.14) 0%, rgba(216, 181, 121, 0) 72%)',
              }}
            />
          )}
          <span className="sr-only">Porta estreita entreaberta ao fundo</span>
        </button>

        {/* LAYER 2: O Bode — Master-Cloak Transparent RGBA Sprite (quiet stillness, zero constant bobbing) */}
        <div
          className="absolute pointer-events-none z-[10] flex items-end justify-center"
          style={{
            left: '515px',
            bottom: '220px',
            width: '570px',
            height: '585px',
          }}
        >
          <img
            src={activePose.src}
            alt={`O Bode, anfitrião da cafeteria, ${activePose.altPose}`}
            referrerPolicy="no-referrer"
            className="h-full w-auto object-contain drop-shadow-[0_18px_34px_rgba(0,0,0,0.82)]"
            style={{
              transform: activePose.transformStyle,
              transition: world.reducedMotion ? 'none' : 'transform 650ms ease-out',
            }}
          />
        </div>

        {/* Soft ambient occlusion grounding O Bode behind the oak rear edge */}
        <div
          className="absolute inset-x-0 pointer-events-none z-[12]"
          style={{
            bottom: '342px',
            height: '115px',
            background:
              'linear-gradient(to top, rgba(16, 14, 15, 0.84) 0%, rgba(16, 14, 15, 0) 100%)',
          }}
        />

        {/* LAYER 3: Clean Frontal Aged Oak Tabletop Surface */}
        <img
          src={ASSETS.mesaFrontal}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[15]"
        />

        {/* Warm brass-lamp pool resting gently across the oak grain */}
        <div
          className="absolute inset-x-0 bottom-0 pointer-events-none z-[16]"
          style={{
            height: '440px',
            background:
              'radial-gradient(ellipse at 56% 35%, rgba(216, 181, 121, 0.11) 0%, rgba(89, 67, 49, 0.03) 48%, rgba(23, 25, 30, 0.56) 100%)',
          }}
        />

        {/* Shared Coffee Ring Marks from world.coffeeRings */}
        {world.coffeeRings.map((ring, idx) => {
          const rPos = mapCupToStageCoords(ring.x, ring.y);
          return (
            <div
              key={`enc-ring-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute z-[17] rounded-full border border-[#321f14]"
              style={{
                left: `${rPos.x}px`,
                top: `${rPos.y + 18}px`,
                width: '92px',
                height: '32px',
                transform: 'translate(-50%, -50%)',
                opacity: ring.opacity * 1.4,
              }}
            />
          );
        })}

        {/* Bode's Own Modest Stoneware Cup (across the table; hidden briefly while he raises it to drink) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-[18] transition-opacity duration-500"
          style={{
            left: `${BODE_CUP_STAGE_POS.x}px`,
            top: `${BODE_CUP_STAGE_POS.y}px`,
            transform: 'translate(-50%, -50%)',
            opacity: effectiveBodePose === 'beber' ? 0.18 : 1,
          }}
        >
          <div className="absolute left-1/2 bottom-1 w-24 h-6 -translate-x-1/2 rounded-full bg-black/62 blur-md" />
          <img
            src={ASSETS.xicara}
            alt=""
            referrerPolicy="no-referrer"
            className="relative w-[108px] h-auto object-contain brightness-[0.74] contrast-[1.05]"
          />
        </div>

        {/* Coordinated Hammered Copper Kettle + Pour Stream during servir_cafe / pour */}
        {(isPouringAnim || effectiveBodePose === 'servir_cafe') && (
          <img
            src={ASSETS.buleSprite}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute z-[23] w-[142px] h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.82)] transition-all duration-700"
            style={{
              left: isPouringAnim ? `${cupStagePos.x - 110}px` : '895px',
              top: isPouringAnim ? `${cupStagePos.y - 265}px` : '446px',
              transform: isPouringAnim ? 'rotate(26deg) scale(1.04)' : 'rotate(-4deg) scale(0.92)',
              opacity: isPouringAnim ? 0.96 : 0.86,
            }}
          />
        )}

        {isPouringAnim && showPlayerCup && (
          <div
            data-testid="encounter-pour-stream"
            aria-hidden="true"
            className="pointer-events-none absolute z-[24] animate-pour-stream"
            style={{
              left: `${cupStagePos.x - 10}px`,
              top: `${cupStagePos.y - 215}px`,
              width: '20px',
              height: '185px',
            }}
          >
            <svg viewBox="0 0 24 190" className="w-full h-full" fill="none">
              <path
                d="M 4 0 Q 11 90 12 185"
                stroke="#3d2112"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.92"
              />
              <path
                d="M 5 0 Q 12 90 12.5 185"
                stroke="#b87f47"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </svg>
          </div>
        )}

        {/* LAYER 4: Player's Real Manipulable Ceramic Cup & Saucer (synced to tableObjects.xicara) */}
        {showPlayerCup && (
          <div
            data-testid="encounter-player-cup"
            data-fill={cup.fill.toFixed(2)}
            data-heat={cup.heat.toFixed(2)}
            data-liquid-state={cupLiquidVisualState}
            data-sipping={isSippingAnim ? 'true' : 'false'}
            data-x={Math.round(cup.x)}
            data-y={Math.round(cup.y)}
            role="button"
            tabIndex={0}
            aria-label={`Sua xícara de cerâmica (${
              cupLiquidVisualState === 'empty'
                ? 'vazia sobre o pires'
                : cupLiquidVisualState === 'partial'
                  ? 'com café parcialmente bebido'
                  : 'cheia de café quente'
            }). Clique para interagir ou arraste sobre a madeira.`}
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
              left: `${cupStagePos.x}px`,
              top: `${cupStagePos.y}px`,
              width: '188px',
              transform: `translate(-50%, -50%) ${draggingCup ? 'scale(1.03)' : 'scale(1)'}`,
              transition:
                draggingCup || world.reducedMotion
                  ? 'none'
                  : 'left 620ms ease, top 620ms ease, transform 220ms ease',
            }}
          >
            {/* Contact shadow grounding saucer directly onto dark oak grain */}
            <div
              className="pointer-events-none absolute left-1/2 bottom-[7%] w-[86%] h-[22%] -translate-x-1/2 rounded-full bg-black/78 blur-md transition-opacity duration-300"
              style={{ opacity: isSippingAnim ? 0.25 : 0.9 }}
            />

            {/* Warm tactile glow pulse when player touches the ceramic */}
            {warmthPulse && (
              <div
                className="pointer-events-none absolute -inset-4 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(216, 181, 121, 0.34) 0%, rgba(216, 181, 121, 0) 72%)',
                }}
              />
            )}

            {/* Inner lifting/tilting drinking wrapper */}
            <div className={`relative w-full ${isSippingAnim ? 'animate-cup-sip' : ''}`}>
              <img
                src={ASSETS.xicara}
                alt="Xícara de cerâmica sobre pires de barro escuro"
                draggable={false}
                referrerPolicy="no-referrer"
                className="relative w-full h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.82)] transition-transform duration-300 group-hover:scale-[1.02]"
              />

              {/* Dynamic Visual Interior Liquid Surface — accurately renders EMPTY vs PARTIAL vs FULL */}
              <svg
                viewBox="0 0 120 44"
                aria-hidden="true"
                className="pointer-events-none absolute left-[22.5%] top-[19.5%] w-[49%] h-[18%]"
              >
                {cupLiquidVisualState === 'empty' ? (
                  <>
                    {/* Pale empty ceramic interior bottom with faint dark residue ring — NEVER looks full! */}
                    <ellipse cx="60" cy="22" rx="54" ry="17" fill="#5b4d40" opacity="0.96" />
                    <ellipse cx="60" cy="24" rx="46" ry="13" fill="#463a30" opacity="0.95" />
                    <ellipse
                      cx="60"
                      cy="26"
                      rx="36"
                      ry="9"
                      fill="#2b1e16"
                      stroke="#1b110c"
                      strokeWidth="1.5"
                      opacity="0.72"
                    />
                  </>
                ) : cupLiquidVisualState === 'partial' ? (
                  <>
                    {/* Exposed stoneware inner upper rim + recessed darker coffee level */}
                    <ellipse cx="60" cy="21" rx="53" ry="16" fill="#4d4035" opacity="0.92" />
                    <ellipse
                      cx="60"
                      cy={22 + (1 - cup.fill) * 8}
                      rx={44 + cup.fill * 8}
                      ry={10 + cup.fill * 4}
                      fill="#180d07"
                      opacity="0.96"
                    />
                    <ellipse
                      cx="50"
                      cy={20 + (1 - cup.fill) * 7}
                      rx="18"
                      ry="3.5"
                      fill="#b17d43"
                      opacity="0.22"
                    />
                  </>
                ) : (
                  <>
                    {/* Rich brimful dark coffee meniscus with subtle warm amber lamp sheen */}
                    <ellipse cx="60" cy="22" rx="52" ry="15" fill="#170b06" opacity="0.92" />
                    <ellipse cx="48" cy="19" rx="22" ry="4.5" fill="#d8b579" opacity="0.24" />
                  </>
                )}
              </svg>
            </div>

            {/* Quiet tactile manipulation menu beside cup when clicked */}
            {cupMenuOpen && (
              <div
                data-testid="encounter-cup-actions"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute left-full top-1/2 -translate-y-1/2 ml-4 flex flex-col gap-1 min-w-[172px] px-3.5 py-3 bg-[#17191E]/94 backdrop-blur-xs border-l border-[#B17D43]/48 shadow-[0_14px_34px_rgba(0,0,0,0.88)]"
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
                  Tocar a cerâmica
                </button>
                {enc.coffeeServedInEncounter && cup.fill > 0.08 ? (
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
                    {enc.coffeeServedInEncounter ? 'Pedir mais café' : 'Pedir café ao Bode'}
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

        {/* LAYER 5: Procedural Steam, Early Foreshadowing & Ascending Steam Staircase */}
        <canvas
          ref={steamCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[25]"
          aria-hidden="true"
        />
      </div>

      {/* DISCREET CORNER CONTROLS — Zero permanent top nav bar, responsive & never clipping */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-5 z-30 flex items-center gap-1 sm:gap-1.5 max-w-[calc(100vw-1.5rem)]">
        <div
          role="group"
          aria-label="Enquadramento"
          className="hidden sm:flex items-center bg-[#17191E]/65 backdrop-blur-xs rounded-sm px-1.5 py-1 mr-1 shrink-0"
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
          {showPlayerCup && (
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
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/68 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="encounter-mute-btn"
          onClick={onToggleMute}
          aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
          title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/68 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          data-testid="encounter-pause-btn"
          onClick={onOpenPause}
          aria-label="Pausa e configurações (Esc)"
          title="Pausa (Esc)"
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#17191E]/68 hover:bg-[#17191E]/90 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle sensory whisper when player manipulates cup, clicks early door, asks everyday topic, or lingers */}
      {world.lastObservation &&
        (step.isFreeLingering ||
          enc.cupTouched ||
          enc.isDwellingInSilence ||
          doorWhisperNonce > 0 ||
          Boolean(enc.activeEverydayReply)) && (
          <div
            data-testid="encounter-sensory-note"
            className="fixed top-3 left-3 sm:top-4 sm:left-6 z-30 max-w-[calc(100vw-11rem)] sm:max-w-md pointer-events-none"
          >
            <p className="text-xs italic text-[#E0CCAC]/82 bg-[#17191E]/72 backdrop-blur-xs px-3 py-1.5 rounded-sm border-l border-[#B17D43]/40">
              {world.lastObservation}
            </p>
          </div>
        )}

      {/* DIMENSION 1: HABITAÇÃO — True Contemplative Silence (does NOT advance dialogue or invent lines) */}
      {!step.isFreeLingering && enc.isDwellingInSilence && (
        <div
          data-testid="dwelling-silence-bar"
          className="fixed left-0 bottom-0 z-30 w-full max-w-[640px] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 14% 96%, rgba(23, 25, 30, 0.86) 0%, rgba(23, 25, 30, 0.45) 55%, rgba(23, 25, 30, 0) 88%)',
          }}
        >
          <div className="pointer-events-auto px-6 sm:px-9 pt-10 pb-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="resume-conversation-btn"
              onClick={(e) => {
                e.stopPropagation();
                onExitSilence();
              }}
              className="px-4 py-2 text-xs sm:text-sm text-[#E0CCAC] hover:text-[#D8B579] bg-[#17191E]/82 border-l-2 border-[#D8B579]/75 hover:bg-[#253D48]/30 transition-colors cursor-pointer"
            >
              Retomar conversa
            </button>

            {enc.coffeeServedInEncounter && cup.fill > 0.08 && (
              <button
                type="button"
                data-testid="silence-sip-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onSipCup();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#E0CCAC]/88 hover:text-[#D8B579] bg-[#17191E]/72 transition-colors cursor-pointer"
              >
                <Coffee className="w-3.5 h-3.5" />
                Beber um gole
              </button>
            )}

            {step.canAskForCoffee && (
              <button
                type="button"
                data-testid="silence-ask-coffee-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onRefillCup();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#D8B579] hover:text-[#f0d8a8] bg-[#17191E]/72 transition-colors cursor-pointer"
              >
                <Coffee className="w-3.5 h-3.5" />
                {enc.coffeeServedInEncounter ? 'Pedir mais café' : 'Pedir café'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* DIMENSION 2: CONVERSA — Clean bottom-left literary surface with strict voice distinction */}
      {!step.isFreeLingering && !enc.isDwellingInSilence && (
        <div
          data-testid="encounter-dialogue-area"
          data-voice-kind={step.voiceKind ?? 'none'}
          onClick={(e) => {
            e.stopPropagation();
            if (!textFullyRevealed) {
              setRevealedChars(fullText.length);
            }
          }}
          className="fixed left-0 bottom-0 z-30 w-full max-w-[660px] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 88% 86% at 14% 94%, rgba(23, 25, 30, 0.92) 0%, rgba(23, 25, 30, 0.72) 48%, rgba(23, 25, 30, 0) 86%)',
          }}
        >
          <div className="pointer-events-auto max-w-[515px] px-6 sm:px-9 pt-14 pb-6 sm:pb-7">
            {/* Speaker Attribution — omitted for pure literary narration */}
            {step.speaker && (
              <p
                className={`text-[11px] tracking-[0.22em] uppercase mb-1.5 ${
                  step.voiceKind === 'bode_speech' ? 'text-[#D8B579]' : 'text-[#a99b88]'
                }`}
              >
                {step.speaker}
              </p>
            )}

            {/* Subjective sensory literary prose ONLY (never internal actingCue!) */}
            {step.sensoryProse && (
              <p className="text-xs sm:text-[13px] italic text-[#a99b88] mb-2 leading-relaxed">
                {step.sensoryProse}
              </p>
            )}

            {/* Spoken / Literary Lines */}
            <div className="space-y-1.5 min-h-[2.75rem]">
              {displayedLines.map((line, i) => (
                <p
                  key={`${step.stepId}-l-${i}`}
                  className={`font-display text-xl sm:text-2xl leading-snug tracking-[0.01em] ${
                    step.voiceKind === 'narration'
                      ? 'italic text-[#E0CCAC]/88'
                      : step.voiceKind === 'protagonist_speech'
                        ? 'text-[#E0CCAC]/92'
                        : 'text-[#E0CCAC]'
                  }`}
                >
                  {line}
                </p>
              ))}
            </div>

            {/* Genuine Choices (zero redundant fakes) */}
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
                  className="group text-left px-3.5 py-2 text-sm sm:text-[15px] transition-colors duration-200 border-l-2 border-[#B17D43]/55 text-[#E0CCAC] hover:text-[#D8B579] hover:border-[#D8B579] hover:bg-[#253D48]/28 cursor-pointer"
                >
                  {choice.label}
                </button>
              ))}
            </div>

            {/* True Non-Advancing Silence Toggle + Optional Late Coffee Request */}
            {(step.allowDwellingSilence || step.canAskForCoffee) && (
              <div className="mt-3 pt-2 border-t border-[#E0CCAC]/10 flex flex-wrap items-center gap-4">
                {step.allowDwellingSilence && (
                  <button
                    type="button"
                    data-testid="dwell-silence-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnterSilence();
                    }}
                    className="text-xs italic text-[#a99b88] hover:text-[#E0CCAC] transition-colors cursor-pointer"
                  >
                    Permanecer em silêncio
                  </button>
                )}

                {step.canAskForCoffee && (
                  <button
                    type="button"
                    data-testid="ask-coffee-late-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRefillCup();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#D8B579]/90 hover:text-[#f0d8a8] transition-colors cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    {enc.coffeeServedInEncounter ? 'Pedir mais café' : 'Pedir café agora'}
                  </button>
                )}
              </div>
            )}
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
              'linear-gradient(to top, rgba(23, 25, 30, 0.92) 0%, rgba(23, 25, 30, 0.45) 68%, rgba(23, 25, 30, 0) 100%)',
          }}
        >
          <div className="pointer-events-auto max-w-3xl mx-auto px-5 sm:px-6 pt-8 pb-5 space-y-2.5">
            {everydayMenuOpen && onAskEverydayTopic && (
              <div
                data-testid="everyday-topics-panel"
                className="p-3 bg-[#17191E]/88 border-l-2 border-[#B17D43]/50 space-y-1.5"
              >
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#D8B579]">
                  Conversa cotidiana à mesa
                </p>
                <div className="flex flex-col gap-1">
                  {EVERYDAY_TOPICS_001.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      data-testid={`everyday-topic-${topic.id}`}
                      onClick={() => onAskEverydayTopic(topic.id)}
                      className="text-left text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                    >
                      {topic.question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm italic text-[#E0CCAC]/78">
                A chuva da manhã continua nos vidros. O Bode permanece sentado em silêncio diante de você.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {enc.coffeeServedInEncounter && cup.fill > 0.08 ? (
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
                    {enc.coffeeServedInEncounter ? 'Pedir mais café' : 'Pedir café'}
                  </button>
                )}

                {onAskEverydayTopic && (
                  <button
                    type="button"
                    data-testid="lingering-everyday-btn"
                    onClick={() => setEverydayMenuOpen((v) => !v)}
                    className="px-3 py-1.5 text-xs text-[#E0CCAC]/88 hover:text-[#D8B579] bg-[#17191E]/75 border-b border-[#E0CCAC]/25 hover:border-[#D8B579] transition-colors cursor-pointer"
                  >
                    {everydayMenuOpen ? 'Fechar conversa' : 'Conversar com o Bode'}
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
        </div>
      )}
    </section>
  );
};
