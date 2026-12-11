import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { experienceClock } from '../game/experienceClock';
import {
  advancePrologueCursor,
  getPrologueMovement,
  isFinalPrologueMovement,
  PROLOGUE_MOVEMENTS,
  PrologueCursor,
  PrologueMovement,
  retreatPrologueCursor,
} from '../game/prologue';
import {
  computePrologueLayerTransforms,
  getPrologueMovementStaging,
  PROLOGUE_TRANSITION_TIMING,
  PrologueLayerTransforms,
  PrologueMovementStaging,
} from '../game/prologueStaging';
import { getCharacterRevealDelayMs, getTextRevealCadence } from '../game/textSound';
import { TextSpeedMode } from '../game/types';

interface PrologueViewProps {
  reducedMotion?: boolean;
  muted: boolean;
  voiceVolume?: number;
  textSpeed?: TextSpeedMode;
  textAnimationEnabled?: boolean;
  isReplay?: boolean;
  paused?: boolean;
  onToggleMute: () => void;
  onOpenPause?: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

interface MovementLayerContentProps {
  movement: PrologueMovement;
  staging: PrologueMovementStaging;
  transforms: PrologueLayerTransforms;
  reducedMotion: boolean;
  isActive: boolean;
  driftBgRef?: React.RefObject<HTMLDivElement | null>;
  driftMidRef?: React.RefObject<HTMLDivElement | null>;
  lightRefs?: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

/**
 * Renders a single prologue movement split into distinct parallax planes:
 * 1. `background`: distant atmospheric backdrop / deep chiaroscuro wash (slowest mouse reaction)
 * 2. `midground`: framed painting / subject + anchored breathing light sources (medium mouse reaction)
 * (Layer 3 `foreground` — drifting mist, close rain streaks, indoor steam & smoke — lives above in PrologueView
 *  so atmospheric particles glide seamlessly across ritual movement crossfades.)
 */
const MovementScenePlanes: React.FC<MovementLayerContentProps> = ({
  movement,
  staging,
  transforms,
  reducedMotion,
  isActive,
  driftBgRef,
  driftMidRef,
  lightRefs,
}) => {
  const layerTransition = reducedMotion
    ? 'none'
    : 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)';

  const renderBreathingLights = () => (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {staging.lights.map((light, idx) => (
        <div
          key={`${movement.id}-light-${idx}`}
          ref={
            isActive && lightRefs
              ? (el) => {
                  lightRefs.current[idx] = el;
                }
              : undefined
          }
          data-breathing-light="true"
          className="absolute inset-0 mix-blend-screen"
          style={{
            opacity: (light.minOpacity + light.maxOpacity) * 0.5,
            background: `radial-gradient(ellipse ${light.radiusXPct}% ${light.radiusYPct}% at ${light.xPct}% ${light.yPct}%, ${light.coreColor} 0%, ${light.midColor} 46%, rgba(0, 0, 0, 0) 100%)`,
          }}
        />
      ))}
    </div>
  );

  // Movement 6: Portal I opening title card — true 3-plane separation (rainy street BG, floating emblem+title MID, rain+mist FG)
  if (movement.visualKind === 'portal_title_card') {
    return (
      <div className="relative h-full w-full bg-[#111318]">
        {/* Plane 1: Background rainy street moving slowest */}
        <div
          data-parallax-layer={isActive ? 'background' : undefined}
          className="absolute inset-0 overflow-hidden"
          style={{
            transform: transforms.background.cssTransform,
            transformOrigin: transforms.background.transformOrigin,
            transition: layerTransition,
          }}
        >
          <div ref={isActive ? driftBgRef : undefined} className="h-full w-full will-change-transform">
            <img
              src={ASSETS.ruaChuvosa}
              alt={movement.imageAlt}
              referrerPolicy="no-referrer"
              data-object-position={staging.objectPosition}
              className="h-full w-full object-cover opacity-52"
              style={{ objectPosition: staging.objectPosition }}
            />
          </div>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, rgba(216, 181, 121, 0.14) 0%, rgba(16, 18, 23, 0.84) 62%, rgba(12, 13, 17, 0.96) 100%)',
            }}
          />
          {renderBreathingLights()}
        </div>

        {/* Plane 2: Midground floating alchemical emblem & Portal I typography */}
        <div
          data-parallax-layer={isActive ? 'midground' : undefined}
          className="relative z-10 flex h-full flex-col items-center justify-center text-center px-6 pb-28 sm:pb-24"
          style={{
            transform: transforms.midground.cssTransform,
            transformOrigin: '50% 46%',
            transition: layerTransition,
          }}
        >
          <div ref={isActive ? driftMidRef : undefined} className="flex flex-col items-center will-change-transform">
            <svg
              viewBox="0 0 120 72"
              className="w-16 h-10 sm:w-20 sm:h-12 mb-4 text-[#D8B579] drop-shadow-[0_6px_22px_rgba(0,0,0,0.8)]"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="60" cy="24" r="11" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="60" cy="24" r="3.2" fill="currentColor" opacity="0.85" />
              <path
                d="M47 47 C51 56, 69 56, 73 47 C67 52, 53 52, 47 47 Z"
                fill="currentColor"
                opacity="0.82"
              />
              <line x1="16" y1="62" x2="104" y2="62" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
            </svg>
            <h1
              className="font-display text-4xl sm:text-6xl font-semibold tracking-[0.04em] text-[#F4EAD6]"
              style={{ textShadow: '0 4px 28px rgba(0,0,0,0.88)', textWrap: 'balance' }}
            >
              {movement.title}
            </h1>
            {movement.subtitle && (
              <p className="mt-2 text-xs sm:text-sm tracking-[0.24em] uppercase text-[#C7B18F]/90">
                {movement.subtitle}
              </p>
            )}
            {movement.chapterLabel && (
              <p className="mt-4 text-xs sm:text-sm text-[#D8C9B2]/85">
                {movement.chapterLabel}
              </p>
            )}
            {movement.portalLabel && (
              <p className="mt-2 font-display italic text-xl sm:text-3xl text-[#D8B579]">
                {movement.portalLabel}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Movements 1–5: Multi-plane illustrated plates with per-movement object-position framing
  const plateSlotTestId =
    movement.visualKind === 'sacred_two_goats'
      ? 'prologue-plate-slot-m1'
      : movement.visualKind === 'hands_burden'
        ? 'prologue-plate-slot-m2'
        : movement.visualKind === 'bode_return'
          ? 'prologue-plate-slot-m4'
          : movement.visualKind === 'cafe_table'
            ? 'prologue-plate-slot-m5'
            : undefined;

  const imgSrc =
    movement.plateAssetSrc ??
    (movement.visualKind === 'approved_desert'
      ? ASSETS.prologoDeserto
      : movement.visualKind === 'bode_return'
        ? ASSETS.ruaChuvosa
        : movement.visualKind === 'cafe_table'
          ? ASSETS.sala
          : ASSETS.prologoDeserto);

  const bgAtmosphereGradient =
    movement.visualKind === 'bode_return'
      ? 'linear-gradient(100deg, rgba(164, 114, 56, 0.22) 0%, rgba(18, 17, 20, 0.35) 48%, rgba(74, 98, 122, 0.24) 100%)'
      : movement.visualKind === 'cafe_table'
        ? 'radial-gradient(ellipse 64% 58% at 38% 36%, rgba(216, 152, 74, 0.14) 0%, rgba(16, 18, 22, 0.55) 68%, rgba(10, 9, 10, 0.92) 100%)'
        : 'radial-gradient(ellipse 70% 60% at 50% 42%, rgba(196, 132, 68, 0.14) 0%, rgba(16, 12, 10, 0.72) 66%, rgba(10, 8, 7, 0.96) 100%)';

  return (
    <div
      data-testid={isActive ? plateSlotTestId : undefined}
      role={
        movement.visualKind === 'sacred_two_goats' || movement.visualKind === 'hands_burden'
          ? 'img'
          : undefined
      }
      aria-label={
        movement.visualKind === 'sacred_two_goats' || movement.visualKind === 'hands_burden'
          ? movement.imageAlt
          : undefined
      }
      className="relative h-full w-full bg-[#0E0B09]"
    >
      {/* Plane 1: Deep atmospheric backdrop moving slower than the central artwork */}
      <div
        data-parallax-layer={isActive ? 'background' : undefined}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          transform: transforms.background.cssTransform,
          transformOrigin: transforms.background.transformOrigin,
          transition: layerTransition,
        }}
      >
        <div ref={isActive ? driftBgRef : undefined} className="h-full w-full will-change-transform">
          <img
            src={imgSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-35 blur-[10px] brightness-[0.65] scale-[1.06]"
            style={{ objectPosition: staging.objectPosition }}
          />
          <div className="absolute inset-0" style={{ background: bgAtmosphereGradient }} />
        </div>
      </div>

      {/* Plane 2: Central framed painting & anchored breathing light sources */}
      <div
        data-parallax-layer={isActive ? 'midground' : undefined}
        className="absolute inset-0 overflow-hidden"
        style={{
          transform: transforms.midground.cssTransform,
          transformOrigin: transforms.midground.transformOrigin,
          transition: layerTransition,
        }}
      >
        <div
          ref={isActive ? driftMidRef : undefined}
          className="relative h-full w-full will-change-transform"
          style={{ transformOrigin: staging.transformOrigin }}
        >
          <img
            data-testid={
              isActive && movement.visualKind === 'approved_desert'
                ? 'prologue-desert-artwork'
                : isActive && movement.visualKind === 'bode_return'
                  ? 'prologue-bode-return-artwork'
                  : isActive && movement.visualKind === 'cafe_table'
                    ? 'prologue-cafe-table-artwork'
                    : undefined
            }
            src={imgSrc}
            alt={movement.imageAlt}
            referrerPolicy="no-referrer"
            data-object-position={staging.objectPosition}
            className="h-full w-full object-cover"
            style={{ objectPosition: staging.objectPosition }}
          />

          {/* Subtle depth sheen & anchored breathing lamp/candle/lantern light */}
          {renderBreathingLights()}

          {/* Soft vignette anchored to midground framing */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                movement.visualKind === 'bode_return'
                  ? 'radial-gradient(ellipse 84% 86% at 50% 42%, rgba(0, 0, 0, 0) 58%, rgba(8, 7, 8, 0.56) 100%)'
                  : 'radial-gradient(ellipse 80% 78% at 50% 46%, rgba(0, 0, 0, 0) 54%, rgba(8, 7, 7, 0.62) 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const PrologueView: React.FC<PrologueViewProps> = ({
  reducedMotion = false,
  muted,
  voiceVolume = 0.78,
  textSpeed = 'normal',
  textAnimationEnabled = true,
  isReplay = false,
  paused = false,
  onToggleMute,
  onOpenPause,
  onComplete,
  onSkip,
}) => {
  const [cursor, setCursor] = useState<PrologueCursor>({
    movementIndex: 0,
    fragmentIndex: 0,
  });
  const [outgoingMovement, setOutgoingMovement] = useState<PrologueMovement | null>(null);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [textHoldActive, setTextHoldActive] = useState<boolean>(false);
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(false);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [pointerNorm, setPointerNorm] = useState<{ nx: number; ny: number }>({ nx: 0, ny: 0 });

  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const driftBgRef = useRef<HTMLDivElement | null>(null);
  const driftMidRef = useRef<HTMLDivElement | null>(null);
  const mistVeilRef = useRef<HTMLDivElement | null>(null);
  const lightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pausedRef = useRef<boolean>(paused);
  const pointerNormRef = useRef<{ nx: number; ny: number }>({ nx: 0, ny: 0 });
  const prevMovementIndexRef = useRef<number>(cursor.movementIndex);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const movement = getPrologueMovement(cursor.movementIndex);
  const staging = useMemo(() => getPrologueMovementStaging(movement.id), [movement.id]);
  const outgoingStaging = useMemo(
    () => (outgoingMovement ? getPrologueMovementStaging(outgoingMovement.id) : null),
    [outgoingMovement]
  );

  const transforms = useMemo(
    () => computePrologueLayerTransforms(movement.id, pointerNorm, { reducedMotion }),
    [movement.id, pointerNorm, reducedMotion]
  );
  const outgoingTransforms = useMemo(
    () =>
      outgoingMovement
        ? computePrologueLayerTransforms(outgoingMovement.id, pointerNorm, { reducedMotion })
        : null,
    [outgoingMovement, pointerNorm, reducedMotion]
  );

  const activeFragment =
    movement.fragments[cursor.fragmentIndex] ?? movement.fragments[0] ?? movement.lines;
  const fullFragmentText = useMemo(() => activeFragment.join('\n'), [activeFragment]);
  const cadence = useMemo(
    () => getTextRevealCadence(textSpeed, textAnimationEnabled, reducedMotion),
    [textSpeed, textAnimationEnabled, reducedMotion]
  );
  const fragmentFullyRevealed =
    cadence.immediate || (!textHoldActive && revealedChars >= fullFragmentText.length);

  const isLastFragmentOfMovement = cursor.fragmentIndex >= movement.fragments.length - 1;
  const isFinalStep = isFinalPrologueMovement(cursor.movementIndex) && isLastFragmentOfMovement;
  const canGoBack = cursor.movementIndex > 0 || cursor.fragmentIndex > 0;

  // Sync acoustic crossfade (desert wind -> morning rain) and arrival musical mood across the 6 movements
  useEffect(() => {
    cafeAudio.setMusicalMood('chegada');
    cafeAudio.startAmbience(movement.acousticEnv);
    cafeAudio.setPrologueRainBlend(movement.rainBlend);
  }, [movement.acousticEnv, movement.rainBlend]);

  // Ritual transition between movements: short overlapping crossfade, acoustic breath, and brief pause before new text
  useEffect(() => {
    const prevIdx = prevMovementIndexRef.current;
    if (prevIdx === cursor.movementIndex) return;
    const prevMov = getPrologueMovement(prevIdx);
    prevMovementIndexRef.current = cursor.movementIndex;

    cafeAudio.playPrologueMovementTransition(
      prevMov.acousticEnv,
      movement.acousticEnv,
      movement.rainBlend
    );

    if (reducedMotion) {
      setOutgoingMovement(null);
      setIsTransitioning(false);
      setTextHoldActive(false);
      return;
    }

    setOutgoingMovement(prevMov);
    setIsTransitioning(true);
    setTextHoldActive(!cadence.immediate);

    const cancelFade = experienceClock.setTimeout(() => {
      setIsTransitioning(false);
      setOutgoingMovement(null);
    }, PROLOGUE_TRANSITION_TIMING.crossfadeMs);

    const cancelTextHold = cadence.immediate
      ? undefined
      : experienceClock.setTimeout(() => {
          setTextHoldActive(false);
        }, PROLOGUE_TRANSITION_TIMING.textRevealPauseMs);

    return () => {
      cancelFade();
      cancelTextHold?.();
    };
  }, [cursor.movementIndex, movement.acousticEnv, movement.rainBlend, reducedMotion, cadence.immediate]);

  // Reset reveal progress cleanly on fragment change
  useEffect(() => {
    if (cadence.immediate) {
      setRevealedChars(fullFragmentText.length);
      setTextHoldActive(false);
      return;
    }
    setRevealedChars(0);
  }, [movement.id, cursor.fragmentIndex, fullFragmentText.length, cadence.immediate]);

  // Progressive fragment reveal with subtle organic narrator text sound & expressive literary punctuation pauses
  // Governed by experienceClock (§8): do NOT include `paused` in deps so pause freezes remaining ms without resetting.
  useEffect(() => {
    if (cadence.immediate || textHoldActive || revealedChars >= fullFragmentText.length) return;
    const prevChar = revealedChars > 0 ? fullFragmentText[revealedChars - 1] ?? '' : '';
    const delayMs = getCharacterRevealDelayMs(prevChar, cadence.intervalMs);
    return experienceClock.setTimeout(() => {
      const nextCount = Math.min(fullFragmentText.length, revealedChars + cadence.stepChars);
      const revealedChar = fullFragmentText[revealedChars] ?? '';
      if (revealedChar) {
        cafeAudio.playTextBlip('narrator', revealedChar, revealedChars, false);
      }
      setRevealedChars(nextCount);
    }, delayMs);
  }, [cadence, textHoldActive, revealedChars, fullFragmentText]);

  // Optional browser speech narration routed centrally through cafeAudio
  useEffect(() => {
    cafeAudio.stopNarration();
    if (!narrationEnabled || muted || voiceVolume <= 0.01) return;

    const spoken =
      movement.visualKind === 'portal_title_card'
        ? `${movement.title}. ${movement.subtitle ?? ''}. ${movement.portalLabel ?? ''}. ${activeFragment.join(' ')}`
        : activeFragment.join(' ');
    cafeAudio.speakNarration(spoken, { lang: 'pt-BR', rate: 0.88, pitch: 0.86 });

    return () => {
      cafeAudio.stopNarration();
    };
  }, [
    narrationEnabled,
    muted,
    voiceVolume,
    movement.id,
    movement.visualKind,
    movement.title,
    movement.subtitle,
    movement.portalLabel,
    cursor.fragmentIndex,
    activeFragment,
  ]);

  // Unified zero-React-re-render atmosphere, subtle camera drift, light breathing, 2-depth rain, mist, & indoor steam loop
  useEffect(() => {
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atmo = staging.atmosphere;
    const driftSpec = staging.cameraDrift;
    const lights = staging.lights;

    // Distant softer rain drops + foreground sharper slanted rain streaks
    const farDrops = Array.from({ length: 78 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 14,
      speed: 0.42 + Math.random() * 0.34,
      alpha: 0.08 + Math.random() * 0.13,
      width: 0.85,
    }));
    const nearDrops = Array.from({ length: 68 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 18 + Math.random() * 26,
      speed: 0.72 + Math.random() * 0.56,
      alpha: 0.14 + Math.random() * 0.24,
      width: 1.25,
    }));
    const dustGrains = Array.from({ length: 52 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.9,
      speed: 0.032 + Math.random() * 0.055,
      alpha: 0.11 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
    }));
    const steamPuffs = Array.from({ length: 18 }, (_, idx) => ({
      age: idx / 18,
      driftSeed: (Math.random() - 0.5) * 1.4,
      size: 16 + Math.random() * 24,
      speed: 0.15 + Math.random() * 0.09,
      alpha: 0.12 + Math.random() * 0.12,
    }));
    const smokeWisps = Array.from({ length: 14 }, (_, idx) => ({
      age: idx / 14,
      x: 0.18 + Math.random() * 0.64,
      driftSeed: (Math.random() - 0.5) * 1.2,
      size: 38 + Math.random() * 44,
      speed: 0.075 + Math.random() * 0.055,
      alpha: 0.065 + Math.random() * 0.075,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let elapsedSec = 0;

    const getRainBounds = (): { minX: number; maxX: number } => {
      if (atmo.rainZone === 'right_half') return { minX: 0.44, maxX: 1.08 };
      if (atmo.rainZone === 'left_window') return { minX: -0.02, maxX: 0.3 };
      return { minX: -0.04, maxX: 1.08 };
    };

    const drawFrame = (dt: number) => {
      elapsedSec += dt;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // 1. Update slow contemplative camera drift directly on DOM refs (0 React re-renders)
      if (!reducedMotion) {
        const omega = (Math.PI * 2) / Math.max(1, driftSpec.periodSec);
        const driftX = Math.sin(elapsedSec * omega) * driftSpec.dxPx;
        const driftY = Math.cos(elapsedSec * omega * 0.72) * driftSpec.dyPx;
        const scaleBreath =
          1 + ((Math.sin(elapsedSec * omega * 0.5 - Math.PI / 2) + 1) * 0.5) * driftSpec.scaleDelta;

        if (driftBgRef.current) {
          driftBgRef.current.style.transform = `translate3d(${(driftX * 0.45).toFixed(2)}px, ${(driftY * 0.45).toFixed(2)}px, 0) scale(${(1 + (scaleBreath - 1) * 0.6).toFixed(4)})`;
        }
        if (driftMidRef.current) {
          driftMidRef.current.style.transform = `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0) scale(${scaleBreath.toFixed(4)})`;
        }
        if (mistVeilRef.current && atmo.mistStrength > 0.01) {
          const mistShiftX = Math.sin(elapsedSec * 0.24) * 18;
          const mistOpacity = atmo.mistStrength * (0.78 + 0.22 * Math.sin(elapsedSec * 0.45));
          mistVeilRef.current.style.transform = `translate3d(${mistShiftX.toFixed(1)}px, 0, 0)`;
          mistVeilRef.current.style.opacity = mistOpacity.toFixed(3);
        }
      }

      // 2. Update subtle breathing light overlays anchored to each scene's real light source
      for (let i = 0; i < lights.length; i++) {
        const el = lightRefs.current[i];
        const spec = lights[i];
        if (!el || !spec) continue;
        if (reducedMotion) {
          el.style.opacity = ((spec.minOpacity + spec.maxOpacity) * 0.5).toFixed(3);
        } else {
          const wave =
            0.5 +
            0.35 * Math.sin((elapsedSec * Math.PI * 2) / spec.periodSec + i * 1.4) +
            0.15 * Math.sin((elapsedSec * Math.PI * 2) / (spec.periodSec * 0.43) + i * 0.8);
          const opacity = spec.minOpacity + (spec.maxOpacity - spec.minOpacity) * Math.max(0, Math.min(1, wave));
          el.style.opacity = opacity.toFixed(3);
        }
      }

      const ptr = pointerNormRef.current;

      // 3. Desert dust / indoor warm motes
      if (atmo.dustStrength > 0.02) {
        const isSplitDesert = atmo.rainZone === 'right_half';
        for (const g of dustGrains) {
          if (!reducedMotion) {
            g.x += g.speed * dt;
            g.y -= g.speed * 0.14 * dt + Math.sin(elapsedSec * 0.9 + g.phase) * 0.004 * dt;
            if (g.x > 1.05) g.x = -0.05;
            if (g.y < -0.05) g.y = 1.05;
            if (g.y > 1.05) g.y = -0.05;
          }
          const sideMask = isSplitDesert ? Math.max(0, Math.min(1, (0.64 - g.x) / 0.28)) : 1;
          const alpha = g.alpha * atmo.dustStrength * sideMask;
          if (alpha <= 0.01) continue;
          ctx.fillStyle = `rgba(226, 174, 114, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(g.x * w - ptr.nx * 9, g.y * h - ptr.ny * 5, g.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Multi-depth gothic rain streaks (distant soft layer + foreground crisper layer)
      if (atmo.rainStrength > 0.02 && atmo.rainZone !== 'none') {
        const { minX, maxX } = getRainBounds();
        const spanX = maxX - minX;
        const drawRainPass = (
          drops: typeof farDrops,
          parallaxMulX: number,
          parallaxMulY: number,
          colorRgb: string
        ) => {
          ctx.lineCap = 'round';
          for (const d of drops) {
            if (!reducedMotion) {
              d.y += d.speed * dt;
              d.x -= d.speed * 0.14 * dt;
              if (d.y > 1.08) {
                d.y = -0.06;
                d.x = Math.random();
              }
              if (d.x < -0.08) d.x += 1.12;
            }
            const normX = minX + d.x * spanX;
            let edgeFade = 1;
            if (atmo.rainZone === 'right_half') {
              edgeFade = Math.max(0, Math.min(1, (normX - 0.44) / 0.16));
            } else if (atmo.rainZone === 'left_window') {
              edgeFade = Math.max(0, Math.min(1, (0.29 - normX) / 0.11));
              const vertMask = d.y > 0.04 && d.y < 0.78 ? 1 : 0;
              edgeFade *= vertMask;
            }
            const alpha = d.alpha * atmo.rainStrength * edgeFade;
            if (alpha <= 0.01) continue;
            const px = normX * w - ptr.nx * parallaxMulX;
            const py = d.y * h - ptr.ny * parallaxMulY;
            ctx.lineWidth = d.width;
            ctx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - d.len * 0.15, py + d.len);
            ctx.stroke();
          }
        };

        drawRainPass(farDrops, 5, 2.5, '168, 198, 220');
        drawRainPass(nearDrops, 18, 8, '196, 218, 236');
      }

      // 5. Subtle curling indoor/ritual smoke wisps (e.g. m2_maos_faltas & m1 brazier)
      if (atmo.smokeStrength > 0.02) {
        for (const s of smokeWisps) {
          if (!reducedMotion) {
            s.age += s.speed * dt;
            if (s.age >= 1) {
              s.age = 0;
              s.x = 0.2 + Math.random() * 0.6;
            }
          }
          const env = Math.sin(s.age * Math.PI);
          const px = s.x * w + Math.sin(s.age * 5.2 + s.driftSeed * 4) * 26 - ptr.nx * 14;
          const py = (0.76 - s.age * 0.56) * h - ptr.ny * 6;
          const rad = s.size * (0.7 + s.age * 0.9);
          const alpha = s.alpha * atmo.smokeStrength * env;
          if (alpha <= 0.005) continue;
          const grad = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
          grad.addColorStop(0, `rgba(218, 204, 184, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(218, 204, 184, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Delicate rising coffee steam wisps directly above the ceramic cup on m5_cadeira_xicara
      if (atmo.steamOrigin) {
        const originX = (atmo.steamOrigin.xPct / 100) * w - ptr.nx * staging.parallax.midground.maxX;
        const originY = (atmo.steamOrigin.yPct / 100) * h - ptr.ny * staging.parallax.midground.maxY;
        const spreadX = (atmo.steamOrigin.widthPct / 100) * w;
        for (const p of steamPuffs) {
          if (!reducedMotion) {
            p.age += p.speed * dt;
            if (p.age >= 1) {
              p.age = 0;
              p.driftSeed = (Math.random() - 0.5) * 1.4;
            }
          }
          const envelope = Math.sin(p.age * Math.PI) * (1 - p.age * 0.25);
          const risePx = p.age * Math.min(185, h * 0.22);
          const swayPx =
            Math.sin(p.age * 6.4 + p.driftSeed * 3.1) * (8 + p.age * 22) + p.driftSeed * spreadX * 0.32;
          const px = originX + swayPx;
          const py = originY - risePx;
          const rad = p.size * (0.55 + p.age * 1.35);
          const alpha = p.alpha * envelope;
          if (alpha <= 0.005) continue;
          const grad = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
          grad.addColorStop(0, `rgba(232, 224, 212, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(214, 206, 196, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(214, 206, 196, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    if (reducedMotion || paused) {
      drawFrame(0);
      return () => window.removeEventListener('resize', resize);
    }

    let last = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      drawFrame(dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [staging, reducedMotion, paused]);

  const revealFragmentImmediately = useCallback(() => {
    setTextHoldActive(false);
    setRevealedChars(fullFragmentText.length);
  }, [fullFragmentText.length]);

  const handleNext = useCallback(() => {
    const result = advancePrologueCursor(cursor);
    if (result.completed) {
      cafeAudio.stopNarration();
      onComplete();
      return;
    }
    setCursor(result.cursor);
  }, [cursor, onComplete]);

  const handlePrev = useCallback(() => {
    if (!canGoBack) return;
    setCursor((prev) => retreatPrologueCursor(prev));
  }, [canGoBack]);

  const handleSkipClick = useCallback(() => {
    cafeAudio.stopNarration();
    onSkip();
  }, [onSkip]);

  // Player-controlled keyboard pacing (Space/Enter reveals cleanly without sound bursts, then advances)
  useEffect(() => {
    if (paused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!fragmentFullyRevealed) {
          revealFragmentImmediately();
        } else {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, fragmentFullyRevealed, revealFragmentImmediately, handleNext, handlePrev]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || paused) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Number((((e.clientX - rect.left) / rect.width - 0.5) * 2).toFixed(3));
    const ny = Number((((e.clientY - rect.top) / rect.height - 0.5) * 2).toFixed(3));
    pointerNormRef.current = { nx, ny };
    setPointerNorm({ nx, ny });
  };

  const visibleFragmentLines = useMemo(() => {
    if (textHoldActive && !cadence.immediate) return [''];
    const slice = cadence.immediate ? fullFragmentText : fullFragmentText.slice(0, revealedChars);
    return slice.split('\n');
  }, [cadence.immediate, textHoldActive, fullFragmentText, revealedChars]);

  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const primaryButtonLabel = isFinalStep
    ? isReplay
      ? 'Concluir revisão do prólogo'
      : movement.continueLabel
    : isLastFragmentOfMovement
      ? movement.continueLabel
      : 'Continuar';

  const crossfadeDuration = `${PROLOGUE_TRANSITION_TIMING.crossfadeMs}ms`;

  return (
    <main
      data-testid="prologue-view"
      data-movement-index={cursor.movementIndex}
      data-movement-id={movement.id}
      data-fragment-index={cursor.fragmentIndex}
      data-fragment-count={movement.fragments.length}
      data-transition-state={isTransitioning ? 'transitioning' : 'settled'}
      data-uses-small-chair="false"
      aria-label="Prólogo da Nigredo — O Bode no Deserto"
      onPointerMove={handlePointerMove}
      className="relative h-screen w-screen overflow-hidden bg-[#0E0B09] text-[#E6D6BC] select-none flex flex-col justify-between"
    >
      {/* Visual Stage: overlapping ritual crossfade between outgoing & active movement with 3-plane parallax */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Outgoing movement layer fading & drifting quietly away */}
        {outgoingMovement && outgoingStaging && outgoingTransforms && !reducedMotion && (
          <div
            key={`out-${outgoingMovement.id}`}
            aria-hidden="true"
            className="prologue-fade-out pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              animation: `prologueFadeOut ${crossfadeDuration} cubic-bezier(0.22, 1, 0.36, 1) forwards`,
              zIndex: 1,
            }}
          >
            <MovementScenePlanes
              movement={outgoingMovement}
              staging={outgoingStaging}
              transforms={outgoingTransforms}
              reducedMotion={reducedMotion}
              isActive={false}
            />
          </div>
        )}

        {/* Active movement layer entering smoothly */}
        <div
          key={`in-${movement.id}`}
          className="prologue-fade-in absolute inset-0 overflow-hidden"
          style={{
            animation:
              isTransitioning && !reducedMotion
                ? `prologueFadeIn ${crossfadeDuration} cubic-bezier(0.22, 1, 0.36, 1) forwards`
                : 'none',
            zIndex: 2,
          }}
        >
          <MovementScenePlanes
            movement={movement}
            staging={staging}
            transforms={transforms}
            reducedMotion={reducedMotion}
            isActive={true}
            driftBgRef={driftBgRef}
            driftMidRef={driftMidRef}
            lightRefs={lightRefs}
          />
        </div>
      </div>

      {/* Plane 3: Foreground atmospheric mist veil + 2-depth rain/dust/steam/smoke canvas reacting fastest to mouse */}
      <div
        data-parallax-layer="foreground"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        style={{
          transform: transforms.foreground.cssTransform,
          transformOrigin: '50% 50%',
          transition: reducedMotion ? 'none' : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {staging.atmosphere.mistStrength > 0.02 && (
          <div
            ref={mistVeilRef}
            aria-hidden="true"
            className="absolute -inset-x-10 bottom-[18%] h-[42%] will-change-transform"
            style={{
              opacity: staging.atmosphere.mistStrength * 0.82,
              background:
                movement.visualKind === 'bode_return'
                  ? 'radial-gradient(ellipse 64% 55% at 68% 68%, rgba(164, 186, 204, 0.14) 0%, rgba(120, 138, 154, 0.05) 48%, rgba(0, 0, 0, 0) 100%)'
                  : movement.visualKind === 'portal_title_card'
                    ? 'radial-gradient(ellipse 76% 58% at 50% 72%, rgba(172, 194, 212, 0.15) 0%, rgba(118, 136, 152, 0.05) 54%, rgba(0, 0, 0, 0) 100%)'
                    : 'radial-gradient(ellipse 68% 52% at 50% 76%, rgba(208, 178, 142, 0.11) 0%, rgba(0, 0, 0, 0) 100%)',
            }}
          />
        )}
        <canvas
          ref={fgCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none"
          aria-hidden="true"
        />
      </div>

      {/* Measured contrast scrim for reading legibility — gentle top scrim on m4_retorno so Bode's horns stay clear */}
      <div
        className={`absolute inset-x-0 top-0 pointer-events-none z-10 ${
          staging.topScrimStyle === 'gentle' ? 'h-20' : 'h-28'
        }`}
        style={{
          background:
            staging.topScrimStyle === 'gentle'
              ? 'linear-gradient(to bottom, rgba(12, 10, 9, 0.56) 0%, rgba(12, 10, 9, 0) 100%)'
              : 'linear-gradient(to bottom, rgba(12, 10, 9, 0.82) 0%, rgba(12, 10, 9, 0) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[50%] pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 10, 9, 0.96) 0%, rgba(12, 10, 9, 0.78) 54%, rgba(12, 10, 9, 0) 100%)',
        }}
      />

      {/* Top minimal bar: movement indicator + optional narration + mute + skip */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-10 pt-5 sm:pt-6">
        <div className="flex items-center gap-2.5 text-xs text-[#C7B18F]/90 min-w-0">
          <span className="tracking-[0.18em] uppercase truncate">{movement.orderLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-[#A99B88] shrink-0">
            {cursor.movementIndex + 1} / {PROLOGUE_MOVEMENTS.length}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {speechAvailable && (
            <button
              type="button"
              data-testid="prologue-narration-btn"
              onClick={() => setNarrationEnabled((v) => !v)}
              className="px-2.5 sm:px-3 py-1.5 text-xs text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#171513]/75 border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {narrationEnabled ? 'Narração: Ligada' : 'Narração: Opcional'}
            </button>
          )}
          <button
            type="button"
            data-testid="prologue-mute-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Reativar som' : 'Silenciar som'}
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#171513]/75 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            data-testid="prologue-skip-btn"
            onClick={handleSkipClick}
            className="px-3 sm:px-3.5 py-1.5 text-xs text-[#C7B18F] hover:text-[#F4EAD6] bg-[#171513]/75 hover:bg-[#221D19] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isReplay ? 'Fechar prólogo' : 'Pular introdução'}
          </button>
          {onOpenPause && (
            <button
              type="button"
              data-testid="open-pause-btn"
              onClick={onOpenPause}
              aria-label="Menu de pausa (Esc)"
              title="Pausa (Esc)"
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#171513]/75 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer shrink-0"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Bottom literary text + player-controlled fragmented pacing */}
      <section
        className="relative z-20 max-w-2xl mx-auto w-[92%] pb-8 sm:pb-12 text-center"
        style={{
          opacity: textHoldActive && !cadence.immediate ? 0.35 : 1,
          transform: textHoldActive && !cadence.immediate ? 'translateY(4px)' : 'translateY(0)',
          transition: reducedMotion ? 'none' : 'opacity 420ms ease, transform 420ms ease',
        }}
      >
        {movement.visualKind !== 'portal_title_card' && (
          <h2 className="font-display text-xl sm:text-3xl text-[#F2E6D2] tracking-[0.02em] mb-3 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]">
            {movement.title}
          </h2>
        )}

        <div
          data-testid="prologue-fragment-text"
          onClick={() => {
            if (!fragmentFullyRevealed) revealFragmentImmediately();
          }}
          className="min-h-[4.5rem] space-y-2 text-[15px] sm:text-[17px] leading-relaxed text-[#E3D5BF] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] cursor-pointer"
        >
          {visibleFragmentLines.map((line, i) => (
            <p key={`${movement.id}-${cursor.fragmentIndex}-${i}`}>{line}</p>
          ))}
        </div>

        {/* Quiet progress hairlines (movements + subtle fragment dots when multi-fragment) */}
        <div className="mt-5 flex flex-col items-center gap-2" aria-hidden="true">
          {movement.fragments.length > 1 && (
            <div className="flex items-center gap-1.5">
              {movement.fragments.map((_, fi) => (
                <span
                  key={fi}
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                    fi === cursor.fragmentIndex ? 'bg-[#D8B579]' : 'bg-[#E0CCAC]/25'
                  }`}
                />
              ))}
            </div>
          )}
          <div className="flex items-center justify-center gap-2">
            {PROLOGUE_MOVEMENTS.map((m, i) => (
              <span
                key={m.id}
                className={`h-[2px] transition-all duration-300 ${
                  i === cursor.movementIndex
                    ? 'w-9 bg-[#D8B579]'
                    : i < cursor.movementIndex
                      ? 'w-5 bg-[#B17D43]/60'
                      : 'w-4 bg-[#E0CCAC]/20'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-3">
          {canGoBack && (
            <button
              type="button"
              data-testid="prologue-prev-btn"
              onClick={handlePrev}
              className="px-4 py-2.5 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#181513]/80 border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Anterior
            </button>
          )}
          <button
            type="button"
            data-testid="prologue-next-btn"
            onClick={handleNext}
            className="px-6 py-2.5 text-xs sm:text-sm font-medium tracking-wide text-[#14110F] bg-[#D8B579] hover:bg-[#E7C992] active:bg-[#C09A5E] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {primaryButtonLabel}
          </button>
        </div>
      </section>
    </main>
  );
};
