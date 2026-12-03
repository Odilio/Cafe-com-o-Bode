import React, { useEffect, useRef } from 'react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getVisitDepartureScript } from '../game/visitLifecycle';
import { WorldState } from '../game/types';

interface VisitIntervalViewProps {
  world: WorldState;
  onCompleteFarewell: () => void;
  onStayAtCafe: () => void;
  onReturnNextMorning: () => void;
  onSaveAndExitToTitle: () => void;
}

export const VisitIntervalView: React.FC<VisitIntervalViewProps> = ({
  world,
  onCompleteFarewell,
  onStayAtCafe,
  onReturnNextMorning,
  onSaveAndExitToTitle,
}) => {
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const script = getVisitDepartureScript(world);
  const isFarewell = !world.visit.farewellCompleted;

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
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
    cafeAudio.playDepartureSequence();
    onCompleteFarewell();
  };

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
            ? 'Interior silencioso da cafeteria no momento da despedida'
            : 'A rua chuvosa diante da porta sem placa entre duas manhãs'
        }
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700"
        style={{
          filter: isFarewell ? 'brightness(0.84) saturate(0.95)' : 'brightness(0.76) saturate(0.9)',
        }}
      />

      {/* Brief farewell framing shift: O Bode looking calmly toward the exit */}
      {isFarewell && (
        <div className="absolute inset-x-0 bottom-[22%] flex justify-center pointer-events-none z-10">
          <img
            src={ASSETS.bodePorta}
            alt="O Bode acompanhando sua despedida com serenidade"
            referrerPolicy="no-referrer"
            className="h-[58vh] max-h-[520px] w-auto object-contain drop-shadow-[0_22px_40px_rgba(0,0,0,0.88)]"
          />
        </div>
      )}

      {/* Subtle rain layer during outdoor temporal interval */}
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
            ? 'linear-gradient(to top, rgba(16, 17, 22, 0.96) 0%, rgba(16, 17, 22, 0.62) 48%, rgba(16, 17, 22, 0.28) 100%)'
            : 'linear-gradient(to top, rgba(16, 18, 23, 0.96) 0%, rgba(16, 18, 23, 0.68) 55%, rgba(16, 18, 23, 0.42) 100%)',
        }}
      />

      {/* Literary Farewell or Temporal Passage Panel (zero scores, zero mission-complete chrome) */}
      <section className="relative z-20 max-w-2xl mx-auto w-[92%] mb-12 px-6 py-7 bg-[#15171D]/86 border border-[#B17D43]/28 rounded-sm shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#C7B18F]/85">
          {isFarewell ? script.farewellHeading : script.intervalHeading}
        </p>

        {isFarewell ? (
          <>
            <p className="mt-3 text-sm italic text-[#BFB09B] leading-relaxed">
              {script.bodeFarewellObservation}
            </p>
            <div className="mt-4 space-y-2 font-display text-xl sm:text-2xl text-[#F2E6D2] leading-snug">
              {script.bodeFarewellLines.map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="farewell-stay-btn"
                onClick={onStayAtCafe}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Ainda ficar um pouco à mesa
              </button>
              <button
                type="button"
                data-testid="farewell-step-outside-btn"
                onClick={handleStepOutside}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sair para a rua chuvosa
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-3.5 space-y-3 font-display text-lg sm:text-xl text-[#EDE0CB] leading-relaxed">
              {script.intervalProse.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            {script.continuityTraces.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#B17D43]/22 space-y-1.5">
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#A99B88]">
                  O que permanece na cafeteria
                </p>
                {script.continuityTraces.map((trace, idx) => (
                  <p key={idx} className="text-xs sm:text-sm text-[#CBBBA3] leading-relaxed">
                    {trace}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="interval-save-exit-btn"
                onClick={onSaveAndExitToTitle}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Encerrar sessão por hoje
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
                  Voltar a sentar na cafeteria
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
};
