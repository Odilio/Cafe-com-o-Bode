import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import {
  getPrologueMovement,
  isFinalPrologueMovement,
  nextPrologueIndex,
  prevPrologueIndex,
  PROLOGUE_MOVEMENTS,
} from '../game/prologue';

interface PrologueViewProps {
  reducedMotion?: boolean;
  muted: boolean;
  isReplay?: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

export const PrologueView: React.FC<PrologueViewProps> = ({
  reducedMotion = false,
  muted,
  isReplay = false,
  onToggleMute,
  onComplete,
  onSkip,
}) => {
  const [index, setIndex] = useState<number>(0);
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(false);
  const [transitionKey, setTransitionKey] = useState<number>(0);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const movement = getPrologueMovement(index);
  const isLast = isFinalPrologueMovement(index);

  // Sync acoustic crossfade (desert wind -> morning rain) across the 5 movements & Portal I card
  useEffect(() => {
    cafeAudio.startAmbience(movement.acousticEnv);
    cafeAudio.setPrologueRainBlend(movement.rainBlend);
  }, [movement.acousticEnv, movement.rainBlend]);

  // Optional browser speech narration (off by default; text stays 100% accessible regardless of audio)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (!narrationEnabled || muted) return;

    const spoken = `${movement.title}. ${movement.lines.join(' ')}`;
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = 'pt-BR';
    utterance.rate = 0.88;
    utterance.pitch = 0.86;
    window.speechSynthesis.speak(utterance);

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [narrationEnabled, muted, movement.id, movement.title, movement.lines]);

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
  }, [movement.rainBlend, reducedMotion]);

  const handleNext = useCallback(() => {
    if (isLast) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      onComplete();
      return;
    }
    setIndex((prev) => nextPrologueIndex(prev));
    setTransitionKey((k) => k + 1);
  }, [isLast, onComplete]);

  const handlePrev = useCallback(() => {
    if (index <= 0) return;
    setIndex((prev) => prevPrologueIndex(prev));
    setTransitionKey((k) => k + 1);
  }, [index]);

  const handleSkipClick = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    onSkip();
  }, [onSkip]);

  // Player-controlled keyboard pacing (never locks user into a rigid duration timer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleSkipClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, handleSkipClick]);

  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <main
      data-testid="prologue-view"
      data-movement-index={index}
      data-movement-id={movement.id}
      aria-label="Prólogo da Nigredo — O Bode no Deserto"
      className="relative h-screen w-screen overflow-hidden bg-[#0E0B09] text-[#E6D6BC] select-none flex flex-col justify-between"
    >
      {/* Visual Stage per movement */}
      <div
        key={transitionKey}
        className="absolute inset-0 overflow-hidden transition-opacity duration-700"
      >
        {/* Movement 1: Os dois bodes diante do sagrado (Aquatint dusk stone plate harmonized with desert palette) */}
        {movement.visualKind === 'sacred_two_goats' && (
          <div className="relative h-full w-full bg-[#120D0A]">
            <img
              src={ASSETS.prologoDeserto}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-top opacity-28 blur-[6px] scale-110"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 42%, rgba(212, 134, 62, 0.22) 0%, rgba(28, 17, 13, 0.84) 56%, rgba(12, 9, 8, 0.97) 100%)',
              }}
            />
            <svg
              role="img"
              aria-label={movement.imageAlt}
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid slice"
              className="absolute inset-0 h-full w-full"
            >
              <defs>
                <radialGradient id="altarEmber" cx="50%" cy="42%" r="42%">
                  <stop offset="0%" stopColor="#F2B86B" stopOpacity="0.34" />
                  <stop offset="55%" stopColor="#A9532A" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#120D0A" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="stoneMonolith" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#433126" />
                  <stop offset="100%" stopColor="#1B130E" />
                </linearGradient>
              </defs>
              <rect width="1440" height="900" fill="url(#altarEmber)" />
              {/* Distant desert ridge horizon */}
              <path
                d="M0 580 Q240 538 480 562 T960 554 T1440 572 L1440 900 L0 900 Z"
                fill="#17110D"
                opacity="0.92"
              />
              {/* Sacred ancient stone altar in center */}
              <g opacity="0.9">
                <path
                  d="M652 570 L666 420 L774 420 L788 570 Z"
                  fill="url(#stoneMonolith)"
                  stroke="#9D7246"
                  strokeOpacity="0.38"
                  strokeWidth="1.5"
                />
                <rect x="640" y="408" width="160" height="16" rx="2" fill="#35261D" stroke="#C5965B" strokeOpacity="0.4" />
                {/* Twin quiet smoke threads rising from stone altar */}
                <path
                  d="M712 406 C698 355, 730 315, 714 252 C704 214, 722 180, 716 146"
                  fill="none"
                  stroke="#E5C392"
                  strokeOpacity="0.32"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M730 406 C744 362, 716 322, 736 266 C746 232, 728 194, 734 162"
                  fill="none"
                  stroke="#D9A05B"
                  strokeOpacity="0.22"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>
              {/* Left goat — turned toward the sacred altar */}
              <g transform="translate(420, 448)" opacity="0.88">
                <ellipse cx="76" cy="144" rx="68" ry="12" fill="#090705" opacity="0.65" />
                <path
                  d="M32 138 L38 92 C40 72, 62 64, 92 66 L112 52 C116 40, 126 36, 134 40 C130 28, 120 22, 108 24 C122 16, 138 22, 144 36 C150 42, 152 49, 147 54 L134 62 L122 86 L124 138 L112 138 L108 104 L62 104 L54 138 Z"
                  fill="#241B15"
                  stroke="#C9985F"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                />
              </g>
              {/* Right goat — slightly apart, marked for the desert horizon */}
              <g transform="translate(866, 448)" opacity="0.92">
                <ellipse cx="74" cy="144" rx="68" ry="12" fill="#090705" opacity="0.65" />
                <path
                  d="M118 138 L112 92 C110 72, 88 64, 58 66 L38 52 C34 40, 24 36, 16 40 C20 28, 30 22, 42 24 C28 16, 12 22, 6 36 C0 42, -2 49, 3 54 L16 62 L28 86 L26 138 L38 138 L42 104 L88 104 L96 138 Z"
                  fill="#2C221A"
                  stroke="#E0BC88"
                  strokeOpacity="0.58"
                  strokeWidth="1.5"
                />
                {/* Subtle crimson-ochre cord mark on the exiled goat */}
                <path d="M22 44 Q32 48 39 58" stroke="#A64D34" strokeWidth="2.4" fill="none" opacity="0.82" />
              </g>
              {/* Subtle celestial crescent & sun emblem above the altar */}
              <g transform="translate(720, 124)" opacity="0.5">
                <circle cx="0" cy="0" r="16" stroke="#D8B579" strokeWidth="1" fill="none" />
                <path d="M-10 26 C-4 34, 4 34, 10 26 C5 30, -5 30, -10 26 Z" fill="#D8B579" />
              </g>
            </svg>
          </div>
        )}

        {/* Movement 2: As mãos humanas depositando suas faltas sobre o animal */}
        {movement.visualKind === 'hands_burden' && (
          <div className="relative h-full w-full bg-[#110C09]">
            <img
              src={ASSETS.prologoDeserto}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-22 blur-[8px] scale-105"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(186, 108, 52, 0.24) 0%, rgba(20, 14, 11, 0.88) 58%, rgba(11, 8, 7, 0.98) 100%)',
              }}
            />
            <svg
              role="img"
              aria-label={movement.imageAlt}
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid slice"
              className="absolute inset-0 h-full w-full"
            >
              <defs>
                <radialGradient id="burdenHalo" cx="50%" cy="46%" r="36%">
                  <stop offset="0%" stopColor="#E6B274" stopOpacity="0.28" />
                  <stop offset="60%" stopColor="#6B3420" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#110C09" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="1440" height="900" fill="url(#burdenHalo)" />
              {/* Bowed dignified head and curved horns of the living goat */}
              <g transform="translate(720, 498)">
                <path
                  d="M-38 -74 C-86 -132, -154 -138, -190 -96 C-152 -106, -106 -94, -66 -46"
                  fill="none"
                  stroke="#D9B482"
                  strokeOpacity="0.62"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M38 -74 C86 -132, 154 -138, 190 -96 C152 -106, 106 -94, 66 -46"
                  fill="none"
                  stroke="#D9B482"
                  strokeOpacity="0.62"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M-66 -44 C-78 12, -52 78, -24 118 C-10 138, 10 138, 24 118 C52 78, 78 12, 66 -44 C44 -68, -44 -68, -66 -44 Z"
                  fill="#211813"
                  stroke="#C49A64"
                  strokeOpacity="0.52"
                  strokeWidth="1.8"
                />
                {/* Calm closed / enduring eyes */}
                <path d="M-34 -4 Q-22 2 -12 -4" stroke="#D8B579" strokeOpacity="0.55" strokeWidth="1.6" fill="none" />
                <path d="M12 -4 Q22 2 34 -4" stroke="#D8B579" strokeOpacity="0.55" strokeWidth="1.6" fill="none" />
                {/* Solemn human hands resting gently on the brow from left and right */}
                <path
                  d="M-246 -132 C-170 -104, -104 -86, -42 -66 C-26 -60, -14 -52, -8 -44 C-24 -38, -48 -42, -74 -50 C-122 -64, -182 -76, -252 -92"
                  fill="#2A1F18"
                  stroke="#E2BF8D"
                  strokeOpacity="0.62"
                  strokeWidth="1.6"
                />
                <path
                  d="M246 -132 C170 -104, 104 -86, 42 -66 C26 -60, 14 -52, 8 -44 C24 -38, 48 -42, 74 -50 C122 -64, 182 -76, 252 -92"
                  fill="#2A1F18"
                  stroke="#E2BF8D"
                  strokeOpacity="0.62"
                  strokeWidth="1.6"
                />
                {/* Fine descending ash threads representing unspoken burdens */}
                <line x1="-18" y1="-168" x2="-18" y2="-70" stroke="#D9A46B" strokeOpacity="0.24" strokeDasharray="3 7" />
                <line x1="0" y1="-186" x2="0" y2="-66" stroke="#D9A46B" strokeOpacity="0.32" strokeDasharray="3 7" />
                <line x1="18" y1="-168" x2="18" y2="-70" stroke="#D9A46B" strokeOpacity="0.24" strokeDasharray="3 7" />
              </g>
            </svg>
          </div>
        )}

        {/* Movement 3: Approved Reference Artwork — O Bode sozinho no deserto */}
        {movement.visualKind === 'approved_desert' && (
          <div className="relative h-full w-full bg-[#120D0A]">
            <img
              data-testid="prologue-desert-artwork"
              src={ASSETS.prologoDeserto}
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

        {/* Movement 4: O retorno da figura exilada (dusk desert fading into rainy twilight + O Bode returning) */}
        {movement.visualKind === 'bode_return' && (
          <div className="relative h-full w-full bg-[#121318]">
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
            <div className="absolute inset-x-0 bottom-[16%] flex justify-center pointer-events-none">
              <img
                src={ASSETS.bodeAlegorico}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                className="h-[68vh] max-h-[600px] w-auto object-contain drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>
        )}

        {/* Movement 5: A cadeira e a xícara na cafeteria */}
        {movement.visualKind === 'cafe_table' && (
          <div className="relative h-full w-full bg-[#131419]">
            <img
              src={ASSETS.encontroFundo}
              alt={movement.imageAlt}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center brightness-90"
            />
            <img
              src={ASSETS.mesaFrontal}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-x-0 bottom-0 w-full h-[46%] object-cover object-top"
            />
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[25%] flex items-end gap-16 pointer-events-none">
              <img
                src={ASSETS.xicara}
                alt="Xícara fumegante sobre a mesa de carvalho"
                referrerPolicy="no-referrer"
                className="w-[148px] h-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.85)]"
              />
            </div>
          </div>
        )}

        {/* Movement 6: Brief Portal I — Luz e Sombra opening title card */}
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
            <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-6 pb-24">
              <svg
                viewBox="0 0 120 72"
                className="w-20 h-12 mb-5 text-[#D8B579]"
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
              <p className="text-xs tracking-[0.26em] uppercase text-[#C7B18F]/85">
                Livro I · Nigredo
              </p>
              <h1
                className="mt-3 font-display text-5xl sm:text-6xl font-semibold tracking-[0.04em] text-[#F4EAD6]"
                style={{ textShadow: '0 4px 28px rgba(0,0,0,0.85)', textWrap: 'balance' }}
              >
                Café com o Bode
              </h1>
              <p className="mt-4 font-display italic text-2xl sm:text-3xl text-[#D8B579]">
                Portal I — Luz e Sombra
              </p>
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
        className="absolute inset-x-0 bottom-0 h-[48%] pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 10, 9, 0.96) 0%, rgba(12, 10, 9, 0.78) 54%, rgba(12, 10, 9, 0) 100%)',
        }}
      />

      {/* Ambient dust -> rain particles canvas */}
      <canvas
        ref={rainCanvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none z-10"
        aria-hidden="true"
      />

      {/* Top minimal bar: movement indicator + optional narration + mute + skip */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-6 sm:px-10 pt-6">
        <div className="flex items-center gap-3 text-xs text-[#C7B18F]/90">
          <span className="tracking-[0.2em] uppercase">{movement.orderLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-[#A99B88]">
            {index + 1} / {PROLOGUE_MOVEMENTS.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {speechAvailable && (
            <button
              type="button"
              data-testid="prologue-narration-btn"
              onClick={() => setNarrationEnabled((v) => !v)}
              className="px-3 py-1.5 text-xs text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#171513]/75 border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
            className="px-3.5 py-1.5 text-xs text-[#C7B18F] hover:text-[#F4EAD6] bg-[#171513]/75 hover:bg-[#221D19] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isReplay ? 'Fechar prólogo' : 'Pular introdução'}
          </button>
        </div>
      </header>

      {/* Bottom literary text + player-controlled pacing */}
      <section className="relative z-20 max-w-2xl mx-auto w-[92%] pb-10 sm:pb-12 text-center">
        {movement.visualKind !== 'portal_title_card' && (
          <h2 className="font-display text-2xl sm:text-3xl text-[#F2E6D2] tracking-[0.02em] mb-3 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]">
            {movement.title}
          </h2>
        )}

        <div className="space-y-2.5 text-[15px] sm:text-[17px] leading-relaxed text-[#E3D5BF] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
          {movement.lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        {/* Quiet progress hairlines */}
        <div className="mt-6 flex items-center justify-center gap-2" aria-hidden="true">
          {PROLOGUE_MOVEMENTS.map((m, i) => (
            <span
              key={m.id}
              className={`h-[2px] transition-all duration-300 ${
                i === index
                  ? 'w-9 bg-[#D8B579]'
                  : i < index
                    ? 'w-5 bg-[#B17D43]/60'
                    : 'w-4 bg-[#E0CCAC]/20'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          {index > 0 && (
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
            {isReplay && isLast ? 'Concluir revisão do prólogo' : movement.continueLabel}
          </button>
        </div>
      </section>
    </main>
  );
};
