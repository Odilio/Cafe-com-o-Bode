import React, { useEffect, useRef } from 'react';
import { Pause } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getVisitDepartureScript } from '../game/visitLifecycle';
import { WorldState } from '../game/types';

interface VisitIntervalViewProps {
  world: WorldState;
  paused?: boolean;
  onOpenPause?: () => void;
  onCompleteFarewell: () => void;
  onStayAtCafe: () => void;
  onReturnNextMorning: () => void;
  onSaveAndExitToTitle: () => void;
}

export const VisitIntervalView: React.FC<VisitIntervalViewProps> = ({
  world,
  paused = false,
  onOpenPause,
  onCompleteFarewell,
  onStayAtCafe,
  onReturnNextMorning,
  onSaveAndExitToTitle,
}) => {
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const script = getVisitDepartureScript(world);
  const isFarewell = !world.visit.farewellCompleted;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (isFarewell) {
      cafeAudio.setAcousticEnvironment('interior');
    } else {
      cafeAudio.setAcousticEnvironment('street');
    }
  }, [isFarewell]);

  // Soft rain outside during temporal interval
  useEffect(() => {
    if (isFarewell) return;
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 24,
      speed: 0.52 + Math.random() * 0.5,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawStatic = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
      for (const d of drops) {
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha * 0.75})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.13, py + d.len);
        ctx.stroke();
      }
    };

    if (world.reducedMotion) {
      drawStatic();
      return () => window.removeEventListener('resize', resize);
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
          d.x -= d.speed * 0.12 * dt;
          if (d.y > 1.05) {
            d.y = -0.05;
            d.x = Math.random() * 1.15;
          }
          const px = d.x * canvas.width;
          const py = d.y * canvas.height;
          ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha})`;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - d.len * 0.13, py + d.len);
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
  }, [isFarewell, world.reducedMotion]);

  const backdropSrc = isFarewell
    ? script.completedEpisodeId === '003'
      ? ASSETS.cenarioManha003
      : ASSETS.encontroFundo
    : ASSETS.ruaChuvosa;

  const handleStepOutside = () => {
    // Departure audio sequence is played once by App's handleCompleteFarewell
    onCompleteFarewell();
  };

  // Subtle exterior morning light shift across intervals without spoiling what awaits inside
  const intervalLightFilter =
    script.completedEpisodeId === '001'
      ? 'brightness(0.74) saturate(0.88) hue-rotate(-4deg)'
      : script.completedEpisodeId === '002'
        ? 'brightness(0.8) saturate(0.82) contrast(1.04)'
        : 'brightness(0.72) saturate(0.85) contrast(1.06)';

  return (
    <main
      data-testid="visit-interval-view"
      data-interval-phase={isFarewell ? 'farewell' : 'interval'}
      data-completed-episode={script.completedEpisodeId}
      data-pending-next={script.nextEpisodeId ?? 'none'}
      aria-label={isFarewell ? script.farewellHeading : script.intervalHeading}
      className="relative h-screen w-screen overflow-hidden bg-[#13151A] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {/* Contextual Backdrop */}
      <img
        src={backdropSrc}
        alt={
          isFarewell
            ? 'Interior silencioso da cafeteria no momento da saída'
            : 'A porta fechada e a rua chuvosa diante da cafeteria'
        }
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000"
        style={{
          filter: isFarewell ? 'brightness(0.84) saturate(0.95)' : intervalLightFilter,
        }}
      />

      {/* Brief farewell framing: O Bode quietly collecting objects / nodding toward the door */}
      {isFarewell && (
        <div className="absolute inset-x-0 bottom-[22%] flex justify-center pointer-events-none z-10">
          <img
            src={ASSETS.bodePorta}
            alt="O Bode acompanhando sua saída em silêncio"
            referrerPolicy="no-referrer"
            className="h-[58vh] max-h-[520px] w-auto object-contain drop-shadow-[0_22px_40px_rgba(0,0,0,0.88)]"
          />
        </div>
      )}

      {/* Subtle rain layer during outdoor sensory interval */}
      {!isFarewell && (
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-10"
          aria-hidden="true"
        />
      )}

      {/* Measured atmospheric scrim */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: isFarewell
            ? 'linear-gradient(to top, rgba(16, 17, 22, 0.94) 0%, rgba(16, 17, 22, 0.56) 48%, rgba(16, 17, 22, 0.24) 100%)'
            : 'linear-gradient(to top, rgba(14, 16, 21, 0.94) 0%, rgba(14, 16, 21, 0.54) 52%, rgba(14, 16, 21, 0.28) 100%)',
        }}
      />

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

      {/* Understated Farewell or Purely Sensory Street Break */}
      <section className="relative z-20 max-w-xl mx-auto w-[92%] mb-12 px-6 py-6 bg-[#15171D]/82 border border-[#B17D43]/24 rounded-sm shadow-[0_24px_64px_rgba(0,0,0,0.86)]">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#C7B18F]/80">
          {isFarewell ? script.farewellHeading : script.intervalHeading}
        </p>

        {isFarewell ? (
          <>
            <p className="mt-2.5 text-sm italic text-[#BFB09B] leading-relaxed">
              {script.bodeFarewellObservation}
            </p>
            {script.bodeFarewellLines.length > 0 && (
              <div className="mt-3 space-y-1.5 font-display text-xl sm:text-2xl text-[#F2E6D2] leading-snug">
                {script.bodeFarewellLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="farewell-stay-btn"
                onClick={onStayAtCafe}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Ficar mais um pouco
              </button>
              <button
                type="button"
                data-testid="farewell-step-outside-btn"
                onClick={handleStepOutside}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sair para a rua
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-3 space-y-2 font-display text-lg sm:text-xl text-[#EDE0CB] leading-relaxed">
              {script.intervalProse.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="interval-save-exit-btn"
                onClick={onSaveAndExitToTitle}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Encerrar por hoje
              </button>

              {script.returnButtonLabel ? (
                <button
                  type="button"
                  data-testid="interval-return-next-btn"
                  onClick={onReturnNextMorning}
                  className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {script.returnButtonLabel}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="interval-reenter-cafe-btn"
                  onClick={onStayAtCafe}
                  className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Voltar à cafeteria
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
};
