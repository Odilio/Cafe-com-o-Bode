import React, { useEffect, useRef, useState } from 'react';
import { Pause } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { experienceClock } from '../game/experienceClock';

interface ArrivalViewProps {
  reducedMotion?: boolean;
  paused?: boolean;
  contemplativeActive?: boolean;
  onEnterDoor: () => void;
  onOpenPause?: () => void;
  onStartContemplative?: () => void;
  onAdvanceContemplative?: () => void;
  onCancelContemplative?: () => void;
}

export const ArrivalView: React.FC<ArrivalViewProps> = ({
  reducedMotion = false,
  paused = false,
  contemplativeActive = false,
  onEnterDoor,
  onOpenPause,
  onStartContemplative,
  onAdvanceContemplative,
  onCancelContemplative,
}) => {
  const rainRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const [isCrossingDoor, setIsCrossingDoor] = useState(false);
  const crossCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    return () => {
      crossCancelRef.current?.();
      crossCancelRef.current = null;
    };
  }, []);

  useEffect(() => {
    // Establish exterior rainy street acoustics as soon as arrival view mounts
    cafeAudio.setAcousticEnvironment('street');
  }, []);

  useEffect(() => {
    const canvas = rainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 135 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + Math.random() * 28,
      speed: 0.62 + Math.random() * 0.58,
      alpha: 0.08 + Math.random() * 0.22,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawStaticRain = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
      for (const d of drops) {
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha * 0.75})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.14, py + d.len);
        ctx.stroke();
      }
    };

    if (reducedMotion) {
      drawStaticRain();
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = pausedRef.current ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 1;

        for (const d of drops) {
          d.y += d.speed * dt;
          d.x -= d.speed * dt * 0.13;
          if (d.y > 1.05) {
            d.y = -0.05;
            d.x = Math.random() * 1.15;
          }
          const px = d.x * canvas.width;
          const py = d.y * canvas.height;
          ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha})`;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - d.len * 0.14, py + d.len);
          ctx.stroke();
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  const handleEnter = () => {
    if (isCrossingDoor) return;
    cafeAudio.playThresholdEntry();
    cafeAudio.setAcousticEnvironment('interior');
    if (reducedMotion) {
      onEnterDoor();
      return;
    }
    setIsCrossingDoor(true);
    crossCancelRef.current?.();
    crossCancelRef.current = experienceClock.setTimeout(() => {
      crossCancelRef.current = null;
      onEnterDoor();
    }, 360);
  };

  return (
    <main
      aria-label="Chegada pela rua chuvosa"
      data-crossing-door={isCrossingDoor ? 'true' : 'false'}
      className="relative h-screen w-screen overflow-hidden bg-[#17191E] flex flex-col justify-end select-none"
    >
      {/* Layer 1: Backdrop — Dark rainy early morning street outside the unmarked café */}
      <img
        src={ASSETS.ruaChuvosa}
        alt="Rua sob chuva numa manhã escura diante de uma cafeteria antiga sem placa, com porta de madeira entreaberta e luz âmbar baixa"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-500 ease-out"
        style={{
          transformOrigin: '24% 52%',
          transform: isCrossingDoor ? 'scale(1.12)' : 'scale(1)',
          filter: isCrossingDoor ? 'brightness(0.72) contrast(1.06)' : undefined,
        }}
      />

      {/* Layer 2: Nigredo Atmospheric Cold-Exterior / Warm-Threshold Contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 25% 52%, rgba(216, 181, 121, 0.16) 0%, rgba(37, 61, 72, 0.28) 42%, rgba(23, 25, 30, 0.84) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[44%] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(23, 25, 30, 0.94) 0%, rgba(23, 25, 30, 0.56) 58%, rgba(23, 25, 30, 0) 100%)',
        }}
      />
      <canvas
        ref={rainRef}
        className="absolute inset-0 h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Direct diegetic click target over the unmarked wooden door */}
      <button
        type="button"
        onClick={handleEnter}
        aria-label="Empurrar a porta de madeira sem placa e entrar na cafeteria"
        className="group absolute left-[12%] top-[18%] w-[24%] h-[66%] z-10 cursor-pointer bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/45"
      >
        <span className="sr-only">Entrar pela porta sem placa</span>
        <span
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(216, 181, 121, 0.18) 0%, rgba(216, 181, 121, 0) 70%)',
          }}
        />
      </button>

      {/* Discreet corner pause button */}
      {onOpenPause && (
        <div className="fixed top-4 right-5 z-30">
          <button
            type="button"
            data-testid="open-pause-btn"
            onClick={onOpenPause}
            aria-label="Menu de pausa (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/76 hover:bg-[#15171D]/92 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Layer 3: Literary opening — minimal, borderless-feeling Nigredo presentation */}
      <div className="relative z-20 max-w-xl mx-auto w-[92%] mb-11 px-6 py-4 text-center">
        <div className="space-y-1 font-display text-2xl sm:text-3xl text-[#E0CCAC] leading-snug tracking-[0.01em] drop-shadow-[0_2px_18px_rgba(0,0,0,0.9)]">
          <p>Entrei porque chovia.</p>
          <p className="text-[#E0CCAC]/88">Não do lado de fora.</p>
          <p className="italic text-[#D8B579]">Dentro.</p>
        </div>

        <p className="mt-4 text-xs sm:text-sm text-[#a99b88] leading-relaxed">
          É uma manhã escura demais lá fora. Não há placa na fachada — apenas o cheiro de café escuro escapando pela fresta morna da madeira.
        </p>

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            type="button"
            data-testid="enter-unmarked-door"
            onClick={handleEnter}
            className="px-7 py-2.5 text-sm sm:text-base font-medium tracking-wide text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] active:bg-[#B17D43] rounded-sm shadow-[0_12px_32px_rgba(0,0,0,0.82)] transition-colors duration-200 cursor-pointer"
          >
            Empurrar a porta sem placa
          </button>

          {contemplativeActive && onAdvanceContemplative ? (
            <div
              data-testid="unified-contemplative-bar"
              className="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 bg-[#15171D]/88 border border-[#B17D43]/40 rounded-sm"
            >
              <span className="text-xs italic text-[#D8B579]">
                Modo de observação ativo desde a chegada
              </span>
              <button
                type="button"
                data-testid="unified-contemplative-step-btn"
                onClick={() => {
                  cafeAudio.playThresholdEntry();
                  onAdvanceContemplative();
                }}
                className="px-3 py-1 text-xs font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
              >
                Seguir observando
              </button>
              {onCancelContemplative && (
                <button
                  type="button"
                  data-testid="unified-contemplative-stop-btn"
                  onClick={onCancelContemplative}
                  className="px-2.5 py-1 text-xs text-[#C4B59D] hover:text-[#F0E2C8] cursor-pointer"
                >
                  Retomar controle
                </button>
              )}
            </div>
          ) : (
            onStartContemplative && (
              <button
                type="button"
                data-testid="start-unified-contemplative-btn"
                onClick={onStartContemplative}
                className="text-xs italic text-[#a99b88] hover:text-[#E0CCAC] transition-colors cursor-pointer"
              >
                Acompanhar em observação
              </button>
            )
          )}
        </div>
      </div>
    </main>
  );
};
