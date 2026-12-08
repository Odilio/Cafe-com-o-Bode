import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Pause, Sunrise, Clock } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEpisode } from '../game/dramaturgia';
import { getHomeNextMorningAvailability } from '../game/visitLifecycle';
import { WorldState } from '../game/types';

interface HomeReflectionViewProps {
  world: WorldState;
  paused?: boolean;
  onOpenPause?: () => void;
  onOpenDomesticNotebook: () => void;
  onReturnNextMorning: () => void;
}

interface HomeScenePlate {
  id: 'mesa_luminaria' | 'janela_noite' | 'madrugada_mesa';
  src: string;
  alt: string;
  atmosphereLine: string;
  lightFilter: string;
  rainDensity: number;
  rainColor: string;
}

const HOME_PLATES: readonly HomeScenePlate[] = [
  {
    id: 'mesa_luminaria',
    src: ASSETS.casaMesaLuminaria,
    alt: 'O protagonista visto de costas à escrivaninha sob a luz quente da luminária, com o caderno aberto',
    atmosphereLine: 'A luminária recorta a escrivaninha em silêncio. Lá fora, a chuva escorre devagar pela vidraça.',
    lightFilter: 'brightness(0.95) saturate(0.98) contrast(1.02)',
    rainDensity: 56,
    rainColor: 'rgba(176, 198, 218, 0.14)',
  },
  {
    id: 'janela_noite',
    src: ASSETS.casaJanelaNoite,
    alt: 'O protagonista em recolhimento junto à janela à noite, lendo o caderno na penumbra',
    atmosphereLine: 'A noite avança quieta além do vidro úmido. O quarto conserva apenas o ritmo lento das gotas e da respiração.',
    lightFilter: 'brightness(0.92) saturate(0.95) contrast(1.04)',
    rainDensity: 68,
    rainColor: 'rgba(156, 186, 214, 0.18)',
  },
  {
    id: 'madrugada_mesa',
    src: ASSETS.casaMadrugadaMesa,
    alt: 'A escrivaninha com o caderno aberto, livros e papéis sob a primeira claridade fria da madrugada',
    atmosphereLine: 'A primeira luz fria da madrugada pousa sobre os livros e o caderno. O dia começa sem pressa.',
    lightFilter: 'brightness(0.98) saturate(0.94) contrast(1.02)',
    rainDensity: 32,
    rainColor: 'rgba(218, 206, 186, 0.12)',
  },
];

export const HomeReflectionView: React.FC<HomeReflectionViewProps> = ({
  world,
  paused = false,
  onOpenPause,
  onOpenDomesticNotebook,
  onReturnNextMorning,
}) => {
  const [plateIndex, setPlateIndex] = useState<number>(0);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);

  const completedEp = useMemo(
    () => getEpisode(world.visit.episodeId),
    [world.visit.episodeId]
  );
  const nextAvailability = useMemo(
    () => getHomeNextMorningAvailability(world),
    [world]
  );
  const activePlate = HOME_PLATES[plateIndex] ?? HOME_PLATES[0];

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    cafeAudio.setAcousticEnvironment('home');
  }, []);

  // Subtle domestic window rain & drifting warm dust motes (honors paused and reducedMotion)
  useEffect(() => {
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const streaks = Array.from({ length: activePlate.rainDensity }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 18,
      speed: 0.16 + Math.random() * 0.22,
      alpha: 0.05 + Math.random() * 0.11,
    }));

    const motes = Array.from({ length: 18 }, () => ({
      x: 0.18 + Math.random() * 0.64,
      y: 0.22 + Math.random() * 0.56,
      r: 0.8 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.008,
      vy: -0.004 - Math.random() * 0.007,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFrame = (dt: number, elapsedSec: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Gentle muted streaks suggestive of rain on distant glass
      ctx.lineWidth = 1;
      for (const s of streaks) {
        if (dt > 0) {
          s.y += s.speed * dt;
          if (s.y > 1.04) {
            s.y = -0.04;
            s.x = Math.random();
          }
        }
        const px = s.x * canvas.width;
        const py = s.y * canvas.height;
        ctx.strokeStyle = activePlate.rainColor;
        ctx.globalAlpha = s.alpha * 3.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - s.len * 0.06, py + s.len);
        ctx.stroke();
      }

      // Soft warm indoor dust motes drifting lazily in lamp/dawn light
      for (const m of motes) {
        if (dt > 0) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.y < 0.14) {
            m.y = 0.82;
            m.x = 0.2 + Math.random() * 0.6;
          }
          if (m.x < 0.12) m.x = 0.86;
          if (m.x > 0.88) m.x = 0.14;
        }
        const shimmer = 0.09 + 0.07 * Math.sin(elapsedSec * 0.9 + m.phase);
        ctx.globalAlpha = shimmer;
        ctx.fillStyle =
          activePlate.id === 'janela_noite'
            ? '#BFD0E4'
            : activePlate.id === 'madrugada_mesa'
              ? '#E9DAC0'
              : '#E7C891';
        ctx.beginPath();
        ctx.arc(m.x * canvas.width, m.y * canvas.height, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (world.reducedMotion) {
      drawFrame(0, 0);
      return () => window.removeEventListener('resize', resize);
    }

    let last = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      const dt = pausedRef.current ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        elapsed += dt;
        drawFrame(dt, elapsed);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [activePlate.id, activePlate.rainDensity, activePlate.rainColor, world.reducedMotion]);

  const handleLinger = () => {
    cafeAudio.playPaperRustle();
    setUnavailableMessage(null);
    setPlateIndex((prev) => (prev + 1) % HOME_PLATES.length);
  };

  const handleOpenNotes = () => {
    cafeAudio.playMaterialTouch('paper');
    setUnavailableMessage(null);
    onOpenDomesticNotebook();
  };

  const handleNewMorning = () => {
    if (!nextAvailability.available) {
      cafeAudio.playUiTick();
      setUnavailableMessage(
        nextAvailability.unavailableNotice ??
          'A próxima manhã ainda não está disponível nesta travessia.'
      );
      return;
    }
    setUnavailableMessage(null);
    onReturnNextMorning();
  };

  return (
    <main
      data-testid="home-reflection-view"
      data-home-plate={activePlate.id}
      data-completed-episode={world.visit.episodeId}
      data-pending-next={world.visit.pendingNextEpisodeId ?? 'none'}
      aria-label="O Recolhimento — Em casa"
      className="relative h-screen w-screen overflow-hidden bg-[#101218] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {/* Crossfading 16:9 Full-Screen Painterly Domestic Compositions */}
      {HOME_PLATES.map((plate, idx) => {
        const isCurrent = idx === plateIndex;
        return (
          <img
            key={plate.id}
            src={plate.src}
            alt={plate.alt}
            referrerPolicy="no-referrer"
            data-testid={`home-plate-img-${plate.id}`}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 h-full w-full object-cover object-center ${
              world.reducedMotion ? '' : 'transition-opacity duration-1000 ease-in-out'
            } ${isCurrent ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            style={{
              filter: plate.lightFilter,
            }}
          />
        );
      })}

      {/* Subtle Ambient Rain & Lamp Dust Layer */}
      <canvas
        ref={ambientCanvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none z-10"
        aria-hidden="true"
      />

      {/* Measured Bottom Atmospheric Scrim (preserves full painterly canvas above) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 14, 19, 0.94) 0%, rgba(12, 14, 19, 0.58) 32%, rgba(12, 14, 19, 0.14) 68%, rgba(12, 14, 19, 0.28) 100%)',
        }}
      />

      {/* Discreet Top-Right Pause Button (Esc also works globally) */}
      {onOpenPause && (
        <div className="fixed top-4 right-5 z-30">
          <button
            type="button"
            data-testid="open-pause-btn"
            onClick={onOpenPause}
            aria-label="Menu de pausa (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#14161D]/74 hover:bg-[#14161D]/92 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quiet Domestic Footer Band — Strictly 3 Primary Actions */}
      <section className="relative z-20 w-full max-w-3xl mx-auto px-6 pb-9 sm:pb-11 pt-4">
        <div className="space-y-3 text-center sm:text-left">
          <p className="text-[11px] tracking-[0.24em] uppercase text-[#C7B18F]/80">
            O Recolhimento · Após {completedEp.codeLabel}
          </p>

          <p
            data-testid="home-atmosphere-line"
            className="font-display text-xl sm:text-2xl text-[#EFE3CE] leading-relaxed max-w-2xl"
          >
            {activePlate.atmosphereLine}
          </p>

          {unavailableMessage && (
            <p
              data-testid="home-next-unavailable-notice"
              role="status"
              className="text-xs sm:text-sm italic text-[#D9C096] border-l-2 border-[#B17D43]/55 pl-3 py-1 bg-[#14171F]/65 max-w-xl"
            >
              {unavailableMessage}
            </p>
          )}
        </div>

        <nav
          aria-label="Ações do recolhimento"
          className="mt-6 flex flex-wrap items-center justify-center sm:justify-between gap-3"
        >
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              data-testid="home-revisit-notes-btn"
              onClick={handleOpenNotes}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm text-[#E5D7BF] hover:text-[#FAF1E0] bg-[#181B23]/84 hover:bg-[#232733]/92 border border-[#B17D43]/34 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#D8B579]" />
              Revisitar minhas anotações
            </button>

            <button
              type="button"
              data-testid="home-linger-btn"
              onClick={handleLinger}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm text-[#D6C7B0] hover:text-[#F4EAD8] bg-[#161921]/78 hover:bg-[#212530]/88 border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-4 h-4 text-[#C4A676]" />
              Permanecer mais um pouco
            </button>
          </div>

          <button
            type="button"
            data-testid="home-new-morning-btn"
            onClick={handleNewMorning}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#14161B] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sunrise className="w-4 h-4" />
            Uma nova manhã
          </button>
        </nav>
      </section>
    </main>
  );
};
