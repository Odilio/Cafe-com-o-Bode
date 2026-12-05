import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Coffee, Eye, Pause, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { EVERYDAY_TOPICS_001, getEncounter001Step } from '../game/encounter001';
import { resolveMusicalMoodForEncounter } from '../game/livingWorld';
import { getObservantChoiceForUnifiedEncounter } from '../game/scenes';
import { evaluateTableSimulation } from '../game/simulation';
import {
  getCharacterRevealDelayMs,
  getTextRevealCadence,
  getWorldTextSettings,
  resolveLineVoiceProfile,
  resolveTextVoiceProfile,
} from '../game/textSound';
import { BodePose, CameraFraming, WorldState } from '../game/types';
import {
  BODE_CUP_STAGE_POS,
  CANDLE_STAGE_POS,
  DOOR_STAGE_RECT,
  getSharedCameraTransform,
  mapCupToStageCoords,
  NarrativeFocusTarget,
  SHARED_BODE_POSE_MAP as POSE_ASSET_MAP,
  STAGE_H,
  STAGE_W,
} from './encounter/encounterStageAssets';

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
  onToggleCandle?: () => void;
  onInspectDoor: () => void;
  onAskEverydayTopic?: (topicId: string) => void;
  onOpenCaderno: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe?: () => void;
  onDepartVisit?: () => void;
  onStartNextMorning?: () => void;
  contemplativeActive?: boolean;
  onStartContemplative?: () => void;
  onAdvanceContemplative?: () => void;
  onCancelContemplative?: () => void;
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
  onToggleCandle,
  onInspectDoor,
  onAskEverydayTopic,
  onOpenCaderno,
  onToggleMute,
  onOpenPause,
  onExploreCafe,
  onDepartVisit,
  onStartNextMorning,
  contemplativeActive = false,
  onStartContemplative,
  onAdvanceContemplative,
  onCancelContemplative,
}) => {
  const enc = world.encounter001;
  const step = useMemo(() => getEncounter001Step(world), [world]);
  const cup = world.tableObjects.xicara;
  const candle = world.tableObjects.vela;
  const tableSim = useMemo(
    () => evaluateTableSimulation(world.tableObjects, 0),
    [world.tableObjects]
  );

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
  const textSettings = useMemo(() => getWorldTextSettings(world), [world]);
  const textCadence = useMemo(
    () =>
      getTextRevealCadence(
        textSettings.speed,
        textSettings.animationEnabled,
        world.reducedMotion
      ),
    [textSettings.speed, textSettings.animationEnabled, world.reducedMotion]
  );
  const voiceProfile = useMemo(
    () => resolveTextVoiceProfile(step.speaker, step.speaker ? 'bode_speech' : 'narration'),
    [step.speaker]
  );
  const textFullyRevealed = textCadence.immediate || revealedChars >= fullText.length;

  // Acoustic zone & gothic musical mood adapt naturally to threshold -> table -> cellar proximity
  useEffect(() => {
    cafeAudio.setMorningVariation('001');
    const isCellarFocus = enc.stepId === 'mov7_olhar_porta' && enc.doorDiscovered;
    cafeAudio.setMusicalMood(
      resolveMusicalMoodForEncounter({
        episodeId: '001',
        stepId: enc.stepId,
        isFreeLingering: step.isFreeLingering,
        isDwellingInSilence: enc.isDwellingInSilence,
        isCellarZone: isCellarFocus,
      })
    );
    if (enc.stepId === 'mov2_limiar') {
      cafeAudio.setAcousticEnvironment('interior');
    } else if (isCellarFocus) {
      cafeAudio.setAcousticEnvironment('cellar');
    } else if (enc.stepId !== 'mov1_rua') {
      cafeAudio.setAcousticEnvironment('table');
    }
  }, [enc.stepId, enc.doorDiscovered, enc.isDwellingInSilence, step.isFreeLingering]);

  // Reset typewriter when beat changes (NEVER resets when toggling silence on the same beat!)
  useEffect(() => {
    if (textCadence.immediate) {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
  }, [step.stepId, fullText.length, textCadence.immediate]);

  // Progressive text reveal with per-line interlocutor timbre & expressive punctuation cadence
  useEffect(() => {
    if (paused || textCadence.immediate || enc.isDwellingInSilence) return;
    if (revealedChars >= fullText.length) return;
    const prevChar = revealedChars > 0 ? fullText[revealedChars - 1] ?? '' : '';
    const delayMs = getCharacterRevealDelayMs(prevChar, textCadence.intervalMs);
    const handle = window.setTimeout(() => {
      const nextCount = Math.min(fullText.length, revealedChars + textCadence.stepChars);
      const revealedChar = fullText[revealedChars] ?? '';
      if (revealedChar) {
        const lineStart = fullText.lastIndexOf('\n', revealedChars - 1) + 1;
        const lineEndRaw = fullText.indexOf('\n', revealedChars);
        const currentLine = fullText.slice(lineStart, lineEndRaw === -1 ? fullText.length : lineEndRaw);
        let lineIdx = 0;
        for (let i = 0; i < lineStart; i++) {
          if (fullText[i] === '\n') lineIdx += 1;
        }
        const explicitLineSpeaker = step.lineSpeakers?.[lineIdx] ?? null;
        const lineProfile = resolveLineVoiceProfile(
          currentLine,
          voiceProfile,
          step.speaker,
          explicitLineSpeaker
        );
        cafeAudio.playTextBlip(lineProfile, revealedChar, revealedChars, false);
      }
      setRevealedChars(nextCount);
    }, delayMs);
    return () => window.clearTimeout(handle);
  }, [
    paused,
    enc.isDwellingInSilence,
    revealedChars,
    fullText,
    textCadence,
    voiceProfile,
    step.speaker,
    step.lineSpeakers,
  ]);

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

      // During wide architectural arrival (mov2_limiar) OR salon contemplation (plano_amplo), render gentle warmth near the room's coffee urn/table — not floating frontal-table steam
      const wideHallNow =
        enc.stepId === 'mov2_limiar' ||
        (enc.framing === 'plano_amplo' &&
          !(enc.stepId === 'mov7_olhar_porta' && (enc.doorAttentionDirected || enc.doorDiscovered)));
      if (wideHallNow) {
        drawWisps(1210, 420, 0.48, 0.68);
        drawWisps(392, 610, 0.32, 0.56);
      } else {
        // 1. Subtle steady warmth rising from Bode's own cup on the left across the oak table
        drawWisps(BODE_CUP_STAGE_POS.x, BODE_CUP_STAGE_POS.y - 34, 0.52, 0.72);

        // 2. Early brief vapor staircase foreshadowing during Movimento III while Bode prepares coffee (BEFORE devil question!)
        if (step.steamForeshadowPulse) {
          const pulse = 0.42 + 0.36 * Math.max(0, Math.sin(phase * 0.85));
          drawStaircase(790, 445, pulse * 0.74, 5);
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
    enc.stepId,
    enc.framing,
    enc.doorAttentionDirected,
    enc.doorDiscovered,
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
  const isEstablishingArrival = enc.stepId === 'mov2_limiar';
  const isDoorFocus =
    enc.stepId === 'mov7_olhar_porta' && (enc.doorAttentionDirected || enc.doorDiscovered);
  const isSalonContemplation =
    enc.framing === 'plano_amplo' &&
    !isEstablishingArrival &&
    !isDoorFocus &&
    (enc.isDwellingInSilence || step.isFreeLingering);
  const showWideHallScene =
    isEstablishingArrival || isSalonContemplation || (enc.framing === 'plano_amplo' && !isDoorFocus);
  const focusTarget: NarrativeFocusTarget = isDoorFocus ? 'door' : 'default';
  const cameraTransform = getSharedCameraTransform(enc.framing, 0, focusTarget);
  const showContextualFramingReturn =
    !enc.isDwellingInSilence &&
    !isEstablishingArrival &&
    !step.isFreeLingering &&
    (isSalonContemplation || enc.framing === 'plano_detalhe' || enc.framing === 'plano_aproximado');

  return (
    <section
      ref={rootRef}
      aria-label="Encontro à mesa com O Bode — Xícara 001"
      data-testid="encounter-001-view"
      data-step={enc.stepId}
      data-framing={enc.framing}
      data-arrival-wide={isEstablishingArrival ? 'true' : 'false'}
      data-salon-contemplation={isSalonContemplation ? 'true' : 'false'}
      data-backdrop={showWideHallScene ? 'sala_principal' : 'cafeteria_habitada'}
      data-frontal-table={showWideHallScene ? 'false' : 'true'}
      data-bode-pose={effectiveBodePose}
      data-dwelling-silence={enc.isDwellingInSilence ? 'true' : 'false'}
      data-steam-staircase={step.showSteamStaircase || enc.steamStaircaseActive ? 'true' : 'false'}
      data-steam-foreshadow={step.steamForeshadowPulse ? 'true' : 'false'}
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
          transform: `translate(-50%, -50%) scale(${stageScale}) ${cameraTransform}`,
          transition: world.reducedMotion ? 'none' : 'transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* LAYER 0: Architectural Backdrop — True wide sala_principal.webp on entry (mov2_limiar) and salon contemplation (plano_amplo), crossfading into seated cafeteria_habitada.webp */}
        <img
          src={ASSETS.cafeteriaHabitada}
          alt="Interior habitado da cafeteria numa manhã escura e chuvosa, com janela alta arqueada à esquerda, estante de livros antigos sob lâmpada baixa ao centro e porta estreita de madeira escura entreaberta ao fundo à direita"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill transition-opacity duration-700"
          style={{ opacity: showWideHallScene ? 0 : 1 }}
        />
        <img
          src={ASSETS.sala}
          alt="Salão amplo da cafeteria do limiar visto da entrada, com arcos escuros, janela chuvosa à esquerda, mesas de madeira e o balcão com bule de cobre ao fundo à direita"
          referrerPolicy="no-referrer"
          data-testid="arrival-wide-backdrop"
          className="absolute inset-0 h-full w-full object-fill pointer-events-none transition-opacity duration-700"
          style={{ opacity: showWideHallScene ? 1 : 0 }}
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
            background: showWideHallScene
              ? 'radial-gradient(ellipse at 52% 38%, rgba(216, 181, 121, 0.08) 0%, rgba(16, 17, 21, 0.16) 58%, rgba(12, 13, 16, 0.52) 100%)'
              : 'radial-gradient(ellipse at 50% 34%, rgba(216, 181, 121, 0.11) 0%, rgba(23, 25, 30, 0.18) 56%, rgba(23, 25, 30, 0.56) 100%)',
          }}
        />

        {/* LAYER 1: Narrow Dark Ajar Cellar Door Hitbox (seated perspective only — never active during wide threshold arrival or wide salon contemplation) */}
        {!showWideHallScene && (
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
        )}

        {/* LAYER 2: O Bode — Integrated inside the wide café hall during entry & salon contemplation, then seated across the oak table */}
        <div
          data-testid="bode-stage-actor-001"
          className="absolute pointer-events-none z-[10] flex items-end justify-center"
          style={{
            left: showWideHallScene ? '1188px' : '515px',
            bottom: showWideHallScene ? '372px' : '220px',
            width: showWideHallScene ? '310px' : '570px',
            height: showWideHallScene ? '335px' : '585px',
            transition: world.reducedMotion
              ? 'none'
              : 'left 900ms cubic-bezier(0.22, 1, 0.36, 1), bottom 900ms cubic-bezier(0.22, 1, 0.36, 1), width 900ms cubic-bezier(0.22, 1, 0.36, 1), height 900ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src={activePose.src}
            alt={`O Bode, anfitrião da cafeteria, ${activePose.altPose}`}
            referrerPolicy="no-referrer"
            className="h-full w-auto object-contain drop-shadow-[0_18px_34px_rgba(0,0,0,0.82)]"
            style={{
              transform: activePose.transformStyle,
              filter: showWideHallScene ? 'brightness(0.84) contrast(1.04)' : 'none',
              maskImage: showWideHallScene
                ? 'linear-gradient(to bottom, black 0%, black 70%, transparent 94%)'
                : undefined,
              WebkitMaskImage: showWideHallScene
                ? 'linear-gradient(to bottom, black 0%, black 70%, transparent 94%)'
                : undefined,
              transition: world.reducedMotion ? 'none' : 'transform 650ms ease-out, filter 650ms ease-out',
            }}
          />
        </div>

        {/* Soft ambient occlusion & frontal oak tabletop ONLY when seated at the shared table (NEVER on mov2_limiar or wide salon contemplation!) */}
        {!showWideHallScene && (
          <>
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
              data-testid="frontal-oak-table-001"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[15]"
            />

            {/* Warm brass-lamp & live Mesa Viva candle warmth pool across the oak grain */}
            <div
              className="absolute inset-x-0 bottom-0 pointer-events-none z-[16] transition-opacity duration-700"
              style={{
                height: '440px',
                background: candle.active
                  ? 'radial-gradient(ellipse at 82% 46%, rgba(235, 178, 98, 0.2) 0%, rgba(216, 181, 121, 0.11) 38%, rgba(23, 25, 30, 0.54) 100%)'
                  : 'radial-gradient(ellipse at 56% 35%, rgba(216, 181, 121, 0.11) 0%, rgba(89, 67, 49, 0.03) 48%, rgba(23, 25, 30, 0.56) 100%)',
              }}
            />
          </>
        )}

        {/* Shared Mesa Viva Brass Candle directly on the left edge of the oak tabletop (live simulation sync) */}
        {!showWideHallScene && onToggleCandle && (
          <button
            type="button"
            data-testid="table-candle-001"
            data-lit={candle.active ? 'true' : 'false'}
            data-sim-light={tableSim.totalLight.xicara.toFixed(2)}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCandle();
            }}
            aria-label={candle.active ? 'Apagar a vela baixa sobre a mesa' : 'Acender a vela baixa sobre a mesa'}
            title={candle.active ? 'Apagar a vela baixa' : 'Acender a vela baixa'}
            className="group absolute z-[19] w-[72px] h-[112px] cursor-pointer focus-visible:outline-2 rounded-sm"
            style={{
              left: `${CANDLE_STAGE_POS.x}px`,
              top: `${CANDLE_STAGE_POS.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {candle.active && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[6px] -translate-x-1/2 w-[56px] h-[56px] rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,222,150,0.68) 0%, rgba(216,148,68,0.24) 48%, transparent 76%)',
                  }}
                />
                <svg
                  viewBox="0 0 24 32"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[11px] -translate-x-1/2 w-[16px] h-[22px] z-[2]"
                >
                  <path
                    d="M12 2 C16 10, 18 16, 12 26 C6 16, 8 10, 12 2 Z"
                    fill="#F3B85B"
                    opacity="0.92"
                  />
                  <path
                    d="M12 8 C14.5 13, 15 17, 12 23 C9 17, 9.5 13, 12 8 Z"
                    fill="#FFF4D1"
                    opacity="0.95"
                  />
                </svg>
              </>
            )}
            <img
              src={ASSETS.velaSprite}
              alt={candle.active ? 'Vela baixa acesa sobre a madeira' : 'Vela baixa apagada sobre a madeira'}
              draggable={false}
              className={`relative w-full h-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.84)] transition-transform duration-300 group-hover:scale-105 ${
                candle.active ? 'brightness-110' : 'brightness-90'
              }`}
            />
          </button>
        )}

        {/* Shared Coffee Ring Marks & Bode's Tabletop Cup — ONLY when seated at the oak table (NOT on mov2_limiar or wide salon contemplation!) */}
        {!showWideHallScene && (
          <>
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
          </>
        )}

        {/* Real dedicated bode_servindo.webp now carries the copper kettle; only animate pour stream on pour! */}

        {isPouringAnim && showPlayerCup && !showWideHallScene && (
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

        {/* LAYER 4: Player's Real Manipulable Ceramic Cup & Saucer (synced to tableObjects.xicara; hidden during wide salon contemplation) */}
        {showPlayerCup && !showWideHallScene && (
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
                src={cupLiquidVisualState === 'empty' ? ASSETS.xicaraVazia : ASSETS.xicara}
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

      {/* CONTEXTUAL TOP-LEFT STACK — Focus / Wide-Hall Return + quiet sensory whisper (zero overlap) */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-5 z-30 flex flex-col items-start gap-2 max-w-[calc(100vw-11rem)] sm:max-w-md pointer-events-none">
        {(showContextualFramingReturn || isSalonContemplation) && (
          <button
            type="button"
            data-testid="return-framing-btn"
            onClick={(e) => {
              e.stopPropagation();
              onChangeFraming('plano_encontro');
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#15171D]/82 border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar à mesa
          </button>
        )}

        {!isSalonContemplation &&
          world.lastObservation &&
          (step.isFreeLingering ||
            enc.cupTouched ||
            enc.isDwellingInSilence ||
            doorWhisperNonce > 0 ||
            Boolean(enc.activeEverydayReply)) && (
            <div data-testid="encounter-sensory-note">
              <p className="text-xs italic text-[#E0CCAC]/84 bg-[#17191E]/76 px-3 py-1.5 rounded-sm border-l border-[#B17D43]/40">
                {world.lastObservation}
              </p>
            </div>
          )}
      </div>

      {/* MINIMAL ESSENTIAL CORNER CONTROLS — Zero permanent camera/region switcher */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-5 z-30 flex items-center gap-1.5">
        <button
          type="button"
          data-testid="encounter-caderno-btn"
          onClick={onOpenCaderno}
          aria-label="Abrir Caderno do Porão (J)"
          title="Caderno (J)"
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="encounter-mute-btn"
          onClick={onToggleMute}
          aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
          title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          data-testid="encounter-pause-btn"
          onClick={onOpenPause}
          aria-label="Pausa e configurações (Esc)"
          title="Pausa (Esc)"
          className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* DIMENSION 1: HABITAÇÃO — True Contemplative Silence (rests during wide-hall contemplation) */}
      {!isSalonContemplation && !step.isFreeLingering && enc.isDwellingInSilence && (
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
            {enc.framing !== 'plano_amplo' ? (
              <button
                type="button"
                data-testid="contemplate-hall-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeFraming('plano_amplo');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#E0CCAC]/88 hover:text-[#D8B579] bg-[#17191E]/72 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Contemplar o salão
              </button>
            ) : (
              <button
                type="button"
                data-testid="return-framing-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeFraming('plano_encontro');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#D8B579] hover:text-[#f0d8a8] bg-[#17191E]/72 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar à mesa
              </button>
            )}
          </div>
        </div>
      )}

      {/* DIMENSION 2: CONVERSA — Clean bottom-left literary surface (rests during wide-hall contemplation) */}
      {!isSalonContemplation && !step.isFreeLingering && !enc.isDwellingInSilence && (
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

            {/* Unified In-Scene Contemplative Accompaniment Bar (same encounter, zero overlay summary) */}
            {contemplativeActive && !step.isFreeLingering && onAdvanceContemplative && (() => {
              const observantChoice = getObservantChoiceForUnifiedEncounter(world, '001');
              const awaitingDecision = Boolean(observantChoice?.requiresPlayerDecision);
              return (
                <div
                  data-testid="unified-contemplative-bar"
                  data-awaiting-decision={awaitingDecision ? 'true' : 'false'}
                  className="mt-3 pt-2.5 border-t border-[#B17D43]/30 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-[11px] italic text-[#D8B579]">
                    {awaitingDecision
                      ? observantChoice?.decisionPrompt ??
                        'Escolha pessoal: aceite ou aguarde o café acima para seguir acompanhando.'
                      : 'Observação ativa na mesma cena'}
                  </span>
                  <div className="flex items-center gap-2">
                    {onCancelContemplative && (
                      <button
                        type="button"
                        data-testid="unified-contemplative-stop-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCancelContemplative();
                        }}
                        className="px-2.5 py-1 text-xs text-[#a99b88] hover:text-[#E0CCAC] cursor-pointer"
                      >
                        Retomar controle
                      </button>
                    )}
                    {!awaitingDecision && (
                      <button
                        type="button"
                        data-testid="unified-contemplative-step-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!textFullyRevealed) {
                            setRevealedChars(fullText.length);
                            return;
                          }
                          onAdvanceContemplative();
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
                      >
                        Seguir observando
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* True Non-Advancing Silence Toggle + Unified Observation Toggle + Optional Late Coffee Request */}
            {(step.allowDwellingSilence ||
              step.canAskForCoffee ||
              (!contemplativeActive && !step.isFreeLingering && Boolean(onStartContemplative))) && (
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

                {!contemplativeActive && !step.isFreeLingering && onStartContemplative && (
                  <button
                    type="button"
                    data-testid="start-unified-contemplative-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartContemplative();
                    }}
                    className="text-xs italic text-[#a99b88] hover:text-[#D8B579] transition-colors cursor-pointer"
                  >
                    Acompanhar em observação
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

      {/* POST-ENCOUNTER FREE CONTEMPLATIVE LINGERING BAR (rests during wide-hall contemplation) */}
      {!isSalonContemplation && step.isFreeLingering && (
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

                <button
                  type="button"
                  data-testid="contemplate-hall-btn"
                  onClick={() =>
                    onChangeFraming(enc.framing === 'plano_amplo' ? 'plano_encontro' : 'plano_amplo')
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#17191E]/75 border-b border-[#E0CCAC]/25 hover:border-[#D8B579] transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {enc.framing === 'plano_amplo' ? 'Voltar à mesa' : 'Contemplar o salão'}
                </button>

                {(onDepartVisit || onStartNextMorning) &&
                  world.dramaturgia.completedEpisodes.includes('001') && (
                    <button
                      type="button"
                      data-testid="depart-cafe-btn"
                      onClick={onDepartVisit ?? onStartNextMorning}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
                    >
                      Partir da cafeteria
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
