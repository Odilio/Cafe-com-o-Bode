import React, { useEffect, useRef } from 'react';
import { ASSETS } from '../game/assets';

interface TitleScreenProps {
  hasSavedSession: boolean;
  isDepartedWaitingReturn?: boolean;
  onStartNew: () => void;
  onContinue: () => void;
  onReplayPrologue?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedSession,
  isDepartedWaitingReturn = false,
  onStartNew,
  onContinue,
  onReplayPrologue,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 24,
      speed: 0.35 + Math.random() * 0.45,
      alpha: 0.1 + Math.random() * 0.22,
    }));

    const motes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.012 - Math.random() * 0.018,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Rain streaks concentrated mostly over left arched window region
      ctx.lineWidth = 1;
      for (const d of drops) {
        d.y += d.speed * dt;
        d.x -= d.speed * dt * 0.09;
        if (d.y > 1.05) {
          d.y = -0.05;
          d.x = Math.random() * 0.45;
        }
        if (d.x < -0.05) d.x = 0.45;
        const px = d.x * w;
        const py = d.y * h;
        ctx.strokeStyle = `rgba(180, 206, 228, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.12, py + d.len);
        ctx.stroke();
      }

      // Warm candle dust motes drifting across the café
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.phase += dt * 1.4;
        if (m.y < -0.05) {
          m.y = 1.05;
          m.x = 0.25 + Math.random() * 0.7;
        }
        const alpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(m.phase));
        ctx.fillStyle = `rgba(236, 184, 102, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedSession) {
          onContinue();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSavedSession, onContinue, onStartNew]);

  const primaryLabel = hasSavedSession
    ? isDepartedWaitingReturn
      ? 'Retornar à Cafeteria'
      : 'Continuar Noite'
    : 'Entrar na Cafeteria';

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0c0907] select-none">
      {/* Illustrated Key-Art Backdrop */}
      <img
        src={ASSETS.sala}
        alt="Interior noturno da Cafeteria do Limiar sob chuva e luz de lamparinas"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
      />

      {/* Measured atmospheric negative-space scrim on the left third + vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(10, 7, 5, 0.93) 0%, rgba(14, 9, 6, 0.80) 36%, rgba(12, 8, 5, 0.34) 68%, rgba(10, 7, 5, 0.58) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 68% 48%, rgba(212, 155, 75, 0.14) 0%, rgba(10, 7, 5, 0.55) 75%)',
        }}
      />

      {/* Ambient rain & candle motes canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* O Bode standing serenely in the right third */}
      <div className="absolute right-[3%] bottom-0 h-[88vh] max-h-[820px] hidden md:flex items-end pointer-events-none">
        <img
          src={ASSETS.bodeAlegorico}
          alt="O Bode, anfitrião da Cafeteria do Limiar, segurando uma lamparina acesa e uma xícara fumegante"
          referrerPolicy="no-referrer"
          className="h-full w-auto object-contain animate-breath drop-shadow-[0_24px_48px_rgba(0,0,0,0.85)]"
        />
      </div>

      {/* Left-third negative-space title lockup & CTA */}
      <div className="relative z-10 flex h-full flex-col justify-between px-8 py-10 sm:px-14 lg:px-20 max-w-2xl">
        <div className="pt-2">
          <p className="text-xs tracking-[0.22em] text-[#c7b18f]/85 font-body">
            Rua da Dúvida · Avenida do Desejo
          </p>
        </div>

        <div className="my-auto flex flex-col items-start">
          {/* Bespoke Alchemical Sun & Crescent SVG Emblem */}
          <svg
            viewBox="0 0 120 72"
            className="w-24 h-14 mb-5 text-[#d49b4b]"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="24" r="11" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="60" cy="24" r="3.5" fill="currentColor" opacity="0.85" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = 60 + Math.cos(rad) * 14;
              const y1 = 24 + Math.sin(rad) * 14;
              const x2 = 60 + Math.cos(rad) * 20;
              const y2 = 24 + Math.sin(rad) * 20;
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              );
            })}
            <path
              d="M47 47 C51 56, 69 56, 73 47 C67 52, 53 52, 47 47 Z"
              fill="currentColor"
              opacity="0.82"
            />
            <line x1="12" y1="62" x2="108" y2="62" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
            <circle cx="60" cy="62" r="2.2" fill="currentColor" />
          </svg>

          <h1
            className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-[0.04em] text-[#f4ead6] leading-[1.03]"
            style={{
              textShadow: '0 4px 28px rgba(0, 0, 0, 0.85)',
              textWrap: 'balance',
            }}
          >
            Café com o Bode
          </h1>

          <p className="mt-3 font-display italic text-xl sm:text-2xl text-[#d9be92] tracking-wide">
            A Cafeteria do Limiar · Nigredo
          </p>

          <p className="mt-6 text-[15px] leading-relaxed text-[#cfc2ab] max-w-md">
            O café é a hospitalidade. A mesa é o instrumento. A magia é a relação.
          </p>

          {/* Primary Actions */}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-start="true"
              data-testid="title-primary-btn"
              onClick={hasSavedSession ? onContinue : onStartNew}
              className="px-7 py-3.5 text-base font-medium tracking-wide text-[#120b07] bg-[#d49b4b] hover:bg-[#e3ae60] active:bg-[#c0883c] border border-[#f2ca87]/60 rounded-sm shadow-[0_10px_30px_rgba(0,0,0,0.65)] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              {primaryLabel}
            </button>

            {hasSavedSession && (
              <button
                type="button"
                data-testid="title-new-night-btn"
                onClick={onStartNew}
                className="px-5 py-3.5 text-sm font-medium tracking-wide text-[#e5d8c0] bg-[#1b120c]/85 hover:bg-[#291b12] border border-[#c9974f]/35 rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                Nova Noite
              </button>
            )}
          </div>

          {hasSavedSession && onReplayPrologue && (
            <button
              type="button"
              data-testid="title-replay-prologue-btn"
              onClick={onReplayPrologue}
              className="mt-4 text-xs tracking-[0.14em] uppercase text-[#c7b18f]/80 hover:text-[#f0d8a8] underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              Rever o Prólogo
            </button>
          )}
        </div>

        {/* Clean single flat borderless control hint */}
        <footer className="pb-1">
          <p className="text-xs text-[#b7a68d]/85 tracking-wide whitespace-nowrap">
            Arrastar: Mover · Roda ou Q/E: Orientar · Clique: Ativar · J: Caderno · Esc: Pausa
          </p>
        </footer>
      </div>
    </main>
  );
};
