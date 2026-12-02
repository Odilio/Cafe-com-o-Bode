import React, { useEffect, useRef } from 'react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';

interface ArrivalViewProps {
  onEnterDoor: () => void;
}

export const ArrivalView: React.FC<ArrivalViewProps> = ({ onEnterDoor }) => {
  const rainRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = rainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 120 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + Math.random() * 26,
      speed: 0.55 + Math.random() * 0.55,
      alpha: 0.08 + Math.random() * 0.2,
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
        d.x -= d.speed * dt * 0.12;
        if (d.y > 1.05) {
          d.y = -0.05;
          d.x = Math.random() * 1.15;
        }
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(186, 206, 224, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.14, py + d.len);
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

  const handleEnter = () => {
    cafeAudio.startAmbience();
    cafeAudio.playDoorBell();
    onEnterDoor();
  };

  return (
    <main
      aria-label="Chegada pela rua chuvosa"
      className="relative h-screen w-screen overflow-hidden bg-[#090706] flex flex-col justify-end"
    >
      {/* Layer 1: Backdrop — Rainy street outside the unmarked café */}
      <img
        src={ASSETS.ruaChuvosa}
        alt="Rua estreita de paralelepípedos sob chuva noturna diante de uma cafeteria antiga sem placa, com porta entreaberta e luz âmbar"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Layer 2: Atmosphere — Warm threshold glow & vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 52% 48%, rgba(212, 155, 75, 0.08) 0%, rgba(9, 7, 6, 0.45) 62%, rgba(7, 5, 4, 0.90) 100%)',
        }}
      />
      <canvas
        ref={rainRef}
        className="absolute inset-0 h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Interactive doorway click target aligned over the open wooden door */}
      <button
        type="button"
        onClick={handleEnter}
        aria-label="Empurrar a porta de madeira sem placa e entrar na cafeteria"
        className="group absolute left-[12%] top-[18%] w-[24%] h-[66%] z-10 cursor-pointer bg-transparent border-0 focus-visible:outline-2"
      >
        <span className="sr-only">Entrar pela porta sem placa</span>
      </button>

      {/* Layer 3: Quiet narrative threshold at lower edge */}
      <div className="relative z-20 max-w-2xl mx-auto w-[92%] mb-10 px-6 py-5 bg-[#120b07]/90 border border-[#c8964e]/35 rounded-sm shadow-[0_20px_55px_rgba(0,0,0,0.88)] text-center">
        <p className="text-xs tracking-[0.22em] text-[#c99b56] uppercase">
          Xícara 001 · O Porão da Luz
        </p>
        <p className="mt-2 font-display text-xl sm:text-2xl text-[#f3e6cf] leading-snug">
          Não há placa na fachada. Apenas a chuva nas pedras e uma luz baixa atrás da porta entreaberta.
        </p>
        <p className="mt-1.5 text-sm italic text-[#bfa98a]">
          O cheiro de café escuro escapa pela fresta e mistura-se ao ar frio da rua.
        </p>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            data-testid="enter-unmarked-door"
            onClick={handleEnter}
            className="px-7 py-2.5 text-sm sm:text-base font-medium tracking-wide text-[#160e08] bg-[#d49b4b] hover:bg-[#e5ae60] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer"
          >
            Empurrar a porta sem placa
          </button>
        </div>
      </div>
    </main>
  );
};
