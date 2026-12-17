import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import { experienceClock } from '../../game/experienceClock';
import {
  evaluateRuptura1TraversalTimeline,
  RUPTURA1_TRAVERSAL_TOTAL_MS,
  Ruptura1TraversalStageId,
} from '../../game/ruptura1Helpers';

export interface Ruptura1TraversalOverlayProps {
  active: boolean;
  paused: boolean;
  reducedMotion: boolean;
  onComplete: () => void;
}

const STAGE_ART: Record<Ruptura1TraversalStageId, { src: string; origin: string; startScale: number; endScale: number }> = {
  approach_door: {
    src: ASSETS.cafeteriaHabitada,
    origin: '84% 48%',
    startScale: 1.0,
    endScale: 1.24,
  },
  cellar_threshold: {
    src: ASSETS.porao,
    origin: '60% 56%',
    startScale: 1.02,
    endScale: 1.14,
  },
  stair_descent: {
    src: ASSETS.poraoDegraus016,
    origin: '36% 74%',
    startScale: 1.0,
    endScale: 1.15,
  },
  chamber_entry: {
    src: ASSETS.espelhoPoraoR1,
    origin: '52% 48%',
    startScale: 1.08,
    endScale: 1.0,
  },
};

/**
 * BLOCO IV (Item 20): Brief, pause-safe architectural passage connecting concluded Cup 017
 * directly to Ruptura I's subterranean mirror chamber:
 * cafeteria door -> cellar threshold -> brief stone stair descent -> chamber entrance.
 *
 * Strictly visual/acoustic continuity — never reopens Cup 016, never invents a new puzzle,
 * freezes cleanly on pause via `experienceClock`, and skips instantaneously under `reducedMotion`.
 */
export const Ruptura1TraversalOverlay: React.FC<Ruptura1TraversalOverlayProps> = ({
  active,
  paused,
  reducedMotion,
  onComplete,
}) => {
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const completedRef = useRef<boolean>(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) {
      setElapsedMs(0);
      completedRef.current = false;
      return;
    }

    if (reducedMotion) {
      completedRef.current = true;
      onCompleteRef.current();
      return;
    }

    completedRef.current = false;
    setElapsedMs(0);
    const startClockMs = experienceClock.nowMs();
    const cancelTick = experienceClock.setInterval(() => {
      const nextElapsed = Math.max(0, experienceClock.nowMs() - startClockMs);
      if (nextElapsed >= RUPTURA1_TRAVERSAL_TOTAL_MS) {
        setElapsedMs(RUPTURA1_TRAVERSAL_TOTAL_MS);
        cancelTick();
        if (!completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current();
        }
      } else {
        setElapsedMs(nextElapsed);
      }
    }, 28);

    return () => {
      cancelTick();
    };
  }, [active, reducedMotion]);

  if (!active || reducedMotion) return null;

  const timeline = evaluateRuptura1TraversalTimeline(elapsedMs, reducedMotion);
  const art = STAGE_ART[timeline.stageId];
  const scale = art.startScale + (art.endScale - art.startScale) * timeline.stageProgress;
  // Soft cross-fade envelope at boundaries of each architectural beat
  const edgeFadeIn = Math.min(1, timeline.stageProgress / 0.18);
  const edgeFadeOut =
    timeline.stageId === 'chamber_entry'
      ? Math.max(0, 1 - Math.max(0, (timeline.stageProgress - 0.72) / 0.28))
      : Math.max(0, 1 - Math.max(0, (timeline.stageProgress - 0.84) / 0.16));
  const frameOpacity = Math.max(0.08, Math.min(1, edgeFadeIn * edgeFadeOut));

  const handleSkipNow = () => {
    if (paused || completedRef.current) return;
    completedRef.current = true;
    cafeAudio.playWoodCreak();
    onCompleteRef.current();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="ruptura1-traversal-overlay"
      data-traversal-stage={timeline.stageId}
      data-traversal-progress={timeline.totalProgress.toFixed(3)}
      data-traversal-paused={paused ? 'true' : undefined}
      className="fixed inset-0 z-40 overflow-hidden bg-[#060504] select-none"
    >
      <img
        src={art.src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none h-full w-full object-cover"
        style={{
          opacity: frameOpacity.toFixed(3),
          transformOrigin: art.origin,
          transform: `scale(${scale.toFixed(4)})`,
          filter:
            timeline.stageId === 'approach_door'
              ? 'brightness(0.76) contrast(1.06)'
              : timeline.stageId === 'chamber_entry'
                ? 'brightness(0.88) contrast(1.04)'
                : 'brightness(0.68) contrast(1.12)',
        }}
      />

      {/* Deep chiaroscuro vignette framing the descent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 64% 62% at 50% 48%, transparent 28%, rgba(6, 4, 3, 0.72) 78%, rgba(4, 3, 2, 0.94) 100%)',
        }}
      />

      {/* Discreet literary caption band at bottom */}
      <div className="pointer-events-auto absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-3 px-6 text-center">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#bfa98a]/85">
          Travessia ao Porão
        </p>
        <p className="max-w-lg font-display italic text-base sm:text-lg text-[#f1e2c8]/94 leading-relaxed drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
          {timeline.caption}
        </p>
        <button
          type="button"
          data-testid="ruptura1-traversal-skip-btn"
          onClick={handleSkipNow}
          className="px-3 py-1 text-[10.5px] tracking-wide text-[#cbb898]/85 hover:text-[#f5e7cf] bg-[#140e0a]/78 hover:bg-[#221710]/92 border border-[#c8964e]/26 rounded-sm transition-colors cursor-pointer"
        >
          Entrar na câmara
        </button>
      </div>
    </div>
  );
};
