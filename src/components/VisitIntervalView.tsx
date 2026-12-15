import React, { useEffect, useRef } from 'react';
import { Pause } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEpisodeImplementationStatus } from '../game/dramaturgia';
import { getVisitDepartureScript, resolveVisitIntervalStage } from '../game/visitLifecycle';
import { WorldState } from '../game/types';
import { HomeReflectionView } from './HomeReflectionView';

interface VisitIntervalViewProps {
  world: WorldState;
  paused?: boolean;
  onOpenPause?: () => void;
  onCompleteFarewell: () => void;
  onStayAtCafe: () => void;
  onEnterHomeReflection: () => void;
  onBriefPassageNextMorning?: () => void;
  onLingerInHome: () => void;
  onOpenDomesticNotebook: () => void;
  onReturnNextMorning: () => void;
}

export const VisitIntervalView: React.FC<VisitIntervalViewProps> = ({
  world,
  paused = false,
  onOpenPause,
  onCompleteFarewell,
  onStayAtCafe,
  onEnterHomeReflection,
  onBriefPassageNextMorning,
  onLingerInHome,
  onOpenDomesticNotebook,
  onReturnNextMorning,
}) => {
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const script = getVisitDepartureScript(world);
  const stage = resolveVisitIntervalStage(world.visit);
  const isFarewell = stage === 'farewell';
  const isHome = stage === 'home';
  const canOfferBriefPassage =
    !isFarewell &&
    !isHome &&
    Boolean(onBriefPassageNextMorning) &&
    Boolean(script.nextEpisodeId) &&
    getEpisodeImplementationStatus(script.nextEpisodeId!) === 'playable';

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (isHome) return;
    if (isFarewell) {
      cafeAudio.setAcousticEnvironment('interior');
    } else {
      cafeAudio.setAcousticEnvironment('street');
    }
  }, [isFarewell, isHome]);

  // Soft rain outside during brief street passage
  useEffect(() => {
    if (isFarewell || isHome) return;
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

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      drawStatic();
    };
    resize();
    window.addEventListener('resize', resize);

    if (world.reducedMotion) {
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
  }, [isFarewell, isHome, world.reducedMotion]);

  if (isHome) {
    return (
      <HomeReflectionView
        world={world}
        paused={paused}
        onOpenPause={onOpenPause}
        onLingerInHome={onLingerInHome}
        onOpenDomesticNotebook={onOpenDomesticNotebook}
        onReturnNextMorning={onReturnNextMorning}
      />
    );
  }

  const backdropSrc = isFarewell
    ? script.completedEpisodeId === '003'
      ? ASSETS.cenarioManha003
      : ASSETS.encontroFundo
    : ASSETS.ruaChuvosa;

  const handleStepOutside = () => {
    if (paused) return;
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
      data-interval-phase={stage}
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

      {/* Subtle rain layer during outdoor sensory street passage */}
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
        <div
          className={`fixed top-4 right-5 z-30 ${paused ? 'pointer-events-none opacity-60' : ''}`}
          aria-hidden={paused}
        >
          <button
            type="button"
            data-testid="open-pause-btn"
            disabled={paused}
            tabIndex={paused ? -1 : 0}
            onClick={() => {
              if (paused) return;
              onOpenPause();
            }}
            aria-label="Menu de pausa (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/76 hover:bg-[#15171D]/92 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Understated Farewell or Brief Sensory Street Passage toward Home */}
      <section
        aria-hidden={paused}
        className={`relative z-20 max-w-xl mx-auto w-[92%] mb-12 px-6 py-6 bg-[#15171D]/82 border border-[#B17D43]/24 rounded-sm shadow-[0_24px_64px_rgba(0,0,0,0.86)] ${
          paused ? 'pointer-events-none' : ''
        }`}
      >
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
                disabled={paused}
                tabIndex={paused ? -1 : 0}
                onClick={() => {
                  if (paused) return;
                  onStayAtCafe();
                }}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Ficar mais um pouco
              </button>
              <button
                type="button"
                data-testid="farewell-step-outside-btn"
                disabled={paused}
                tabIndex={paused ? -1 : 0}
                onClick={handleStepOutside}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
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
              {canOfferBriefPassage ? (
                <button
                  type="button"
                  data-testid="interval-brief-passage-btn"
                  disabled={paused}
                  tabIndex={paused ? -1 : 0}
                  onClick={() => {
                    if (paused) return;
                    onBriefPassageNextMorning?.();
                  }}
                  className="px-4 py-2 text-xs text-[#CFC0A8] hover:text-[#F4EAD6] bg-[#1A1D24]/86 hover:bg-[#242832] border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
                >
                  Passagem breve · Próxima manhã
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                data-testid="interval-close-cup-btn"
                disabled={paused}
                tabIndex={paused ? -1 : 0}
                onClick={() => {
                  if (paused) return;
                  onEnterHomeReflection();
                }}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Encerrar xícara
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
};

