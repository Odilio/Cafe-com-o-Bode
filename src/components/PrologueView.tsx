import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import {
  advancePrologueCursor,
  getPrologueMovement,
  isFinalPrologueMovement,
  PROLOGUE_MOVEMENTS,
  PrologueCursor,
  retreatPrologueCursor,
} from '../game/prologue';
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
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(false);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const movement = getPrologueMovement(cursor.movementIndex);
  const activeFragment =
    movement.fragments[cursor.fragmentIndex] ?? movement.fragments[0] ?? movement.lines;
  const fullFragmentText = useMemo(() => activeFragment.join('\n'), [activeFragment]);
  const cadence = useMemo(
    () => getTextRevealCadence(textSpeed, textAnimationEnabled, reducedMotion),
    [textSpeed, textAnimationEnabled, reducedMotion]
  );
  const fragmentFullyRevealed = cadence.immediate || revealedChars >= fullFragmentText.length;

  const isLastFragmentOfMovement = cursor.fragmentIndex >= movement.fragments.length - 1;
  const isFinalStep = isFinalPrologueMovement(cursor.movementIndex) && isLastFragmentOfMovement;
  const canGoBack = cursor.movementIndex > 0 || cursor.fragmentIndex > 0;

  // Sync acoustic crossfade (desert wind -> morning rain) and arrival musical mood across the 6 movements
  useEffect(() => {
    cafeAudio.setMusicalMood('chegada');
    cafeAudio.startAmbience(movement.acousticEnv);
    cafeAudio.setPrologueRainBlend(movement.rainBlend);
  }, [movement.acousticEnv, movement.rainBlend]);

  // Reset reveal progress cleanly on fragment change
  useEffect(() => {
    if (cadence.immediate) {
      setRevealedChars(fullFragmentText.length);
      return;
    }
    setRevealedChars(0);
  }, [movement.id, cursor.fragmentIndex, fullFragmentText.length, cadence.immediate]);

  // Progressive fragment reveal with subtle organic narrator text sound & expressive literary punctuation pauses
  useEffect(() => {
    if (paused || cadence.immediate || revealedChars >= fullFragmentText.length) return;
    const prevChar = revealedChars > 0 ? fullFragmentText[revealedChars - 1] ?? '' : '';
    const delayMs = getCharacterRevealDelayMs(prevChar, cadence.intervalMs);
    const handle = window.setTimeout(() => {
      const nextCount = Math.min(fullFragmentText.length, revealedChars + cadence.stepChars);
      const revealedChar = fullFragmentText[revealedChars] ?? '';
      if (revealedChar) {
        cafeAudio.playTextBlip('narrator', revealedChar, revealedChars, false);
      }
      setRevealedChars(nextCount);
    }, delayMs);
    return () => window.clearTimeout(handle);
  }, [paused, cadence, revealedChars, fullFragmentText]);

  // Optional browser speech narration synced strictly to the CURRENT fragment only,
  // scaled to voiceVolume, ducking background music & text SFX cleanly while speaking.
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    cafeAudio.setVoiceDucking(false);
    if (paused || !narrationEnabled || muted || voiceVolume <= 0.01) return;

    const spoken =
      movement.visualKind === 'portal_title_card'
        ? `${movement.title}. ${movement.subtitle ?? ''}. ${movement.portalLabel ?? ''}. ${activeFragment.join(' ')}`
        : activeFragment.join(' ');
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = 'pt-BR';
    utterance.rate = 0.88;
    utterance.pitch = 0.86;
    utterance.volume = Math.max(0, Math.min(1, voiceVolume));
    utterance.onstart = () => cafeAudio.setVoiceDucking(true);
    utterance.onend = () => cafeAudio.setVoiceDucking(false);
    utterance.onerror = () => cafeAudio.setVoiceDucking(false);
    window.speechSynthesis.speak(utterance);

    return () => {
      window.speechSynthesis.cancel();
      cafeAudio.setVoiceDucking(false);
    };
  }, [
    paused,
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

  // Ambient dust (desert) morphing smoothly into rain streaks (street)
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 84 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 12 + Math.random() * 20,
      speed: 0.45 + Math.random() * 0.48,
      alpha: 0.08 + Math.random() * 0.18,
    }));
    const grains = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.8,
      speed: 0.04 + Math.random() * 0.06,
      alpha: 0.1 + Math.random() * 0.2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFrame = (dt: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const dustStrength = Math.max(0, 1 - movement.rainBlend * 1.25);
      const rainStrength = Math.max(0, (movement.rainBlend - 0.25) / 0.75);

      if (dustStrength > 0.02) {
        for (const g of grains) {
          if (!reducedMotion) {
            g.x += g.speed * dt;
            g.y -= g.speed * 0.15 * dt;
            if (g.x > 1.05) g.x = -0.05;
            if (g.y < -0.05) g.y = 1.05;
          }
          ctx.fillStyle = `rgba(222, 168, 108, ${g.alpha * dustStrength})`;
          ctx.beginPath();
          ctx.arc(g.x * w, g.y * h, g.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (rainStrength > 0.02) {
        ctx.lineWidth = 1;
        for (const d of drops) {
          if (!reducedMotion) {
            d.y += d.speed * dt;
            d.x -= d.speed * 0.12 * dt;
            if (d.y > 1.06) {
              d.y = -0.05;
              d.x = Math.random() * 1.15;
            }
          }
          const px = d.x * w;
          const py = d.y * h;
          ctx.strokeStyle = `rgba(176, 204, 224, ${d.alpha * rainStrength})`;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - d.len * 0.13, py + d.len);
          ctx.stroke();
        }
      }
    };

    if (reducedMotion) {
      drawFrame(0);
      return () => window.removeEventListener('resize', resize);
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = pausedRef.current ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        drawFrame(dt);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [movement.rainBlend, reducedMotion]);

  const revealFragmentImmediately = useCallback(() => {
    setRevealedChars(fullFragmentText.length);
  }, [fullFragmentText.length]);

  const handleNext = useCallback(() => {
    const result = advancePrologueCursor(cursor);
    if (result.completed) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      cafeAudio.setVoiceDucking(false);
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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    cafeAudio.setVoiceDucking(false);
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
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: Number((-nx * 9).toFixed(1)), y: Number((-ny * 6).toFixed(1)) });
  };

  const visibleFragmentLines = useMemo(() => {
    const slice = cadence.immediate ? fullFragmentText : fullFragmentText.slice(0, revealedChars);
    return slice.split('\n');
  }, [cadence.immediate, fullFragmentText, revealedChars]);

  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const primaryButtonLabel = isFinalStep
    ? isReplay
      ? 'Concluir revisão do prólogo'
      : movement.continueLabel
    : isLastFragmentOfMovement
      ? movement.continueLabel
      : 'Continuar';

  return (
    <main
      data-testid="prologue-view"
      data-movement-index={cursor.movementIndex}
      data-movement-id={movement.id}
      data-fragment-index={cursor.fragmentIndex}
      data-fragment-count={movement.fragments.length}
      data-uses-small-chair="false"
      aria-label="Prólogo da Nigredo — O Bode no Deserto"
      onPointerMove={handlePointerMove}
      className="relative h-screen w-screen overflow-hidden bg-[#0E0B09] text-[#E6D6BC] select-none flex flex-col justify-between"
    >
      {/* Visual Stage keyed strictly by movement.id so reading fragments keeps the painting steady with gentle atmospheric parallax */}
      <div
        key={movement.id}
        className="absolute inset-0 overflow-hidden transition-opacity duration-700"
        style={
          reducedMotion
            ? undefined
            : {
                transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.035)`,
                transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 700ms ease',
              }
        }
      >
        {/* Movement 1: Os dois bodes diante do sagrado (Drop-in plate slot + painterly dusk chiaroscuro) */}
        {movement.visualKind === 'sacred_two_goats' && (
          <div
            data-testid="prologue-plate-slot-m1"
            role="img"
            aria-label={movement.imageAlt}
            className="relative h-full w-full bg-[#110C09]"
          >
            {movement.plateAssetSrc ? (
              <img
                src={movement.plateAssetSrc}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <>
                <img
                  src={ASSETS.prologoDeserto}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-top opacity-46 brightness-[0.72] contrast-[1.14] scale-[1.08]"
                  style={{
                    transform: reducedMotion ? 'scale(1.08)' : 'scale(1.11)',
                    transition: reducedMotion ? 'none' : 'transform 16s ease-out',
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 58% at 50% 38%, rgba(218, 138, 66, 0.14) 0%, rgba(24, 15, 11, 0.72) 56%, rgba(11, 8, 7, 0.96) 100%)',
                  }}
                />
                <div className="absolute inset-x-10 top-20 bottom-[38%] flex items-center justify-center pointer-events-none">
                  <div className="flex flex-col items-center gap-6 opacity-70">
                    <div className="h-24 w-px bg-gradient-to-b from-transparent via-[#D8B579]/55 to-transparent" />
                    <div className="flex items-center gap-10">
                      <span className="h-2.5 w-2.5 rounded-full border border-[#E0BC88]/65" />
                      <span className="h-px w-16 bg-gradient-to-r from-[#D8B579]/30 via-[#D8B579]/75 to-[#D8B579]/30" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#B1623D]/75 ring-4 ring-[#B1623D]/20" />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Movement 2: As mãos humanas depositando suas faltas (Drop-in plate slot + ember chiaroscuro) */}
        {movement.visualKind === 'hands_burden' && (
          <div
            data-testid="prologue-plate-slot-m2"
            role="img"
            aria-label={movement.imageAlt}
            className="relative h-full w-full bg-[#0E0A08]"
          >
            {movement.plateAssetSrc ? (
              <img
                src={movement.plateAssetSrc}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <>
                <img
                  src={ASSETS.prologoDeserto}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-bottom opacity-32 blur-[3px] brightness-[0.58] contrast-[1.18] scale-[1.06]"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 56% 50% at 50% 42%, rgba(186, 114, 58, 0.2) 0%, rgba(20, 13, 10, 0.82) 55%, rgba(10, 8, 7, 0.97) 100%)',
                  }}
                />
                <div className="absolute inset-x-10 top-24 bottom-[38%] flex items-center justify-center pointer-events-none">
                  <div className="flex flex-col items-center gap-4 opacity-65">
                    <div className="flex items-end gap-5">
                      <span className="h-16 w-px bg-gradient-to-b from-transparent via-[#D8B579]/40 to-[#D8B579]/10" />
                      <span className="h-24 w-px bg-gradient-to-b from-transparent via-[#E0BC88]/60 to-[#D8B579]/15" />
                      <span className="h-16 w-px bg-gradient-to-b from-transparent via-[#D8B579]/40 to-[#D8B579]/10" />
                    </div>
                    <span className="h-px w-28 bg-gradient-to-r from-transparent via-[#B17D43]/60 to-transparent" />
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Movement 3: Approved Reference Artwork — O Bode sozinho no deserto */}
        {movement.visualKind === 'approved_desert' && (
          <div className="relative h-full w-full bg-[#120D0A]">
            <img
              data-testid="prologue-desert-artwork"
              src={movement.plateAssetSrc ?? ASSETS.prologoDeserto}
              alt={movement.imageAlt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
              style={{
                transform: reducedMotion ? 'scale(1)' : 'scale(1.03)',
                transition: reducedMotion ? 'none' : 'transform 14s ease-out',
              }}
            />
          </div>
        )}

        {/* Movement 4: O retorno da figura exilada (Drop-in plate slot + provisional dusk-to-rain transition) */}
        {movement.visualKind === 'bode_return' && (
          <div
            data-testid="prologue-plate-slot-m4"
            className="relative h-full w-full bg-[#121318]"
          >
            {movement.plateAssetSrc ? (
              <img
                src={movement.plateAssetSrc}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <>
                <img
                  src={ASSETS.ruaChuvosa}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
                />
                <img
                  src={ASSETS.prologoDeserto}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-center opacity-22 mix-blend-screen"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 42%, rgba(212, 155, 75, 0.2) 0%, rgba(16, 17, 22, 0.78) 60%, rgba(11, 10, 12, 0.94) 100%)',
                  }}
                />
                <div className="absolute inset-x-0 bottom-[18%] flex justify-center pointer-events-none">
                  <img
                    src={ASSETS.bodeAlegorico}
                    alt={movement.imageAlt}
                    referrerPolicy="no-referrer"
                    className="h-[64vh] max-h-[560px] w-auto object-contain drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Movement 5: A cadeira adulta e a xícara servida na cafeteria (NEVER renders cadeira_pequena.webp!) */}
        {movement.visualKind === 'cafe_table' && (
          <div
            data-testid="prologue-plate-slot-m5"
            className="relative h-full w-full bg-[#131419]"
          >
            {movement.plateAssetSrc ? (
              <img
                src={movement.plateAssetSrc}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <>
                {/* Wide café hall featuring adult wooden chairs around the oak table — zero Small Chair! */}
                <img
                  src={ASSETS.sala}
                  alt={movement.imageAlt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover object-center brightness-[0.88] contrast-[1.04]"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(ellipse 58% 48% at 50% 52%, rgba(216, 172, 108, 0.12) 0%, rgba(16, 15, 18, 0.42) 64%, rgba(10, 10, 13, 0.82) 100%)',
                  }}
                />
                <img
                  src={ASSETS.mesaFrontal}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-x-0 bottom-0 w-full h-[42%] object-cover object-top"
                />
                <div className="absolute left-1/2 -translate-x-1/2 bottom-[24%] flex items-end pointer-events-none">
                  <img
                    src={ASSETS.xicara}
                    alt="Xícara fumegante servida sobre a mesa de carvalho"
                    referrerPolicy="no-referrer"
                    className="w-[148px] h-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)]"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Movement 6: Portal I — Luz e Sombra opening title card */}
        {movement.visualKind === 'portal_title_card' && (
          <div className="relative h-full w-full bg-[#111318]">
            <img
              src={ASSETS.ruaChuvosa}
              alt={movement.imageAlt}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-50 scale-[1.02]"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 42%, rgba(216, 181, 121, 0.14) 0%, rgba(16, 18, 23, 0.86) 62%, rgba(12, 13, 17, 0.96) 100%)',
              }}
            />
            <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-6 pb-28 sm:pb-24">
              <svg
                viewBox="0 0 120 72"
                className="w-16 h-10 sm:w-20 sm:h-12 mb-4 text-[#D8B579]"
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
                style={{ textShadow: '0 4px 28px rgba(0,0,0,0.85)', textWrap: 'balance' }}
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
        )}
      </div>

      {/* Measured contrast scrim for reading legibility across every luminance frame */}
      <div
        className="absolute inset-x-0 top-0 h-28 pointer-events-none z-10"
        style={{
          background: 'linear-gradient(to bottom, rgba(12, 10, 9, 0.84) 0%, rgba(12, 10, 9, 0) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[52%] pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 10, 9, 0.97) 0%, rgba(12, 10, 9, 0.82) 58%, rgba(12, 10, 9, 0) 100%)',
        }}
      />

      {/* Ambient dust -> rain particles canvas */}
      <canvas
        ref={rainCanvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none z-10"
        aria-hidden="true"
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
      <section className="relative z-20 max-w-2xl mx-auto w-[92%] pb-8 sm:pb-12 text-center">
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
