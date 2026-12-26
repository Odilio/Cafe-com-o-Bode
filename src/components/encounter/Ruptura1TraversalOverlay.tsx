import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import { experienceClock } from '../../game/experienceClock';
import {
  evaluateRuptura1TraversalTimeline,
  resolveRuptura1TraversalStageAcoustics,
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
 * BLOCO IV (Items 22 & 24): Brief, pause-safe architectural passage connecting concluded Cup 017
 * directly to Ruptura I's subterranean mirror chamber:
 * cafeteria door -> cellar threshold -> brief stone stair descent -> chamber entrance.
 *
 * Strictly visual/acoustic continuity — never reopens Cup 016, never invents a new puzzle,
 * freezes cleanly on pause via `experienceClock`, isolates underlying chamber input,
 * and skips instantaneously under `reducedMotion`.
 */
export const Ruptura1TraversalOverlay: React.FC<Ruptura1TraversalOverlayProps> = ({
  active,
  paused,
  reducedMotion,
  onComplete,
}) => {
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const completedRef = useRef<boolean>(false);
  const lastAudioStageRef = useRef<Ruptura1TraversalStageId | null>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) {
      cafeAudio.cancelRuptura1TraversalCues();
      setElapsedMs(0);
      completedRef.current = false;
      lastAudioStageRef.current = null;
      return;
    }

    if (reducedMotion) {
      cafeAudio.cancelRuptura1TraversalCues();
      completedRef.current = true;
      lastAudioStageRef.current = null;
      onCompleteRef.current();
      return;
    }

    completedRef.current = false;
    lastAudioStageRef.current = null;
    setElapsedMs(0);
    const startClockMs = experienceClock.nowMs();
    const cancelTick = experienceClock.setInterval(() => {
      const nextElapsed = Math.max(0, experienceClock.nowMs() - startClockMs);
      if (nextElapsed >= RUPTURA1_TRAVERSAL_TOTAL_MS) {
        setElapsedMs(RUPTURA1_TRAVERSAL_TOTAL_MS);
        cancelTick();
        if (!completedRef.current) {
          completedRef.current = true;
          cafeAudio.cancelRuptura1TraversalCues();
          onCompleteRef.current();
        }
      } else {
        setElapsedMs(nextElapsed);
      }
    }, 28);

    return () => {
      cancelTick();
      cafeAudio.cancelRuptura1TraversalCues();
    };
  }, [active, reducedMotion]);

  // 4-stage acoustic continuity synchronized to the live traversal timeline (Item 22)
  useEffect(() => {
    if (!active || reducedMotion || paused) return;
    const timeline = evaluateRuptura1TraversalTimeline(elapsedMs, reducedMotion);
    const acoustics = resolveRuptura1TraversalStageAcoustics(
      timeline.stageId,
      timeline.stageProgress
    );
    cafeAudio.applyRuptura1TraversalAcoustics({
      rainFilterHz: Math.round(150 + acoustics.tableAmbienceWeight * 310),
      rainGainScale: Math.max(0.08, acoustics.tableAmbienceWeight),
      cellarEchoLevel: Number((0.02 + acoustics.subterraneanWeight * 0.12).toFixed(4)),
      roomToneLevel: Number((0.024 + (1 - acoustics.reverbDepth) * 0.032).toFixed(4)),
    });
    if (lastAudioStageRef.current !== timeline.stageId) {
      lastAudioStageRef.current = timeline.stageId;
      cafeAudio.playRuptura1TraversalStageCue(timeline.stageId);
    }
  }, [active, reducedMotion, paused, elapsedMs]);

  if (!active || reducedMotion) return null;

  const timeline = evaluateRuptura1TraversalTimeline(elapsedMs, reducedMotion);
  const acoustics = resolveRuptura1TraversalStageAcoustics(
    timeline.stageId,
    timeline.stageProgress
  );

  const stageOrder: Ruptura1TraversalStageId[] = [
    'approach_door',
    'cellar_threshold',
    'stair_descent',
    'chamber_entry',
  ];

  const computeLayerOpacity = (idx: number): number => {
    const activeIdx = timeline.stageIndex;
    const p = timeline.stageProgress;
    if (idx === activeIdx) {
      const fadeIn = idx === 0 ? Math.min(1, p / 0.14) : Math.min(1, p / 0.30);
      const fadeOut =
        idx === stageOrder.length - 1
          ? Math.max(0.12, 1 - Math.max(0, (p - 0.78) / 0.22))
          : 1;
      return Number(Math.max(0, Math.min(1, fadeIn * fadeOut)).toFixed(3));
    }
    if (idx === activeIdx - 1 && p < 0.36) {
      return Number((1 - p / 0.36).toFixed(3));
    }
    return 0;
  };

  const computeLayerTransform = (stageId: Ruptura1TraversalStageId, idx: number): string => {
    const art = STAGE_ART[stageId];
    const localP =
      idx < timeline.stageIndex ? 1 : idx > timeline.stageIndex ? 0 : timeline.stageProgress;
    const scale = art.startScale + (art.endScale - art.startScale) * localP;
    const tyPx =
      stageId === 'stair_descent'
        ? -16 + localP * 34
        : stageId === 'cellar_threshold'
          ? 6 - localP * 10
          : stageId === 'chamber_entry'
            ? 8 - localP * 8
            : -localP * 6;
    return `translateY(${tyPx.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  };

  const handleSkipNow = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (paused || completedRef.current) return;
    completedRef.current = true;
    cafeAudio.cancelRuptura1TraversalCues();
    cafeAudio.playRuptura1TraversalStageCue('chamber_entry');
    onCompleteRef.current();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Passagem ao porão"
      data-testid="ruptura1-traversal-overlay"
      data-traversal-stage={timeline.stageId}
      data-traversal-progress={timeline.totalProgress.toFixed(3)}
      data-traversal-acoustics={acoustics.stageId}
      data-traversal-paused={paused ? 'true' : undefined}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 overflow-hidden bg-[#060504] select-none"
    >
      {/* Layered 4-stage architectural plates with genuine crossfade & descent parallax */}
      {stageOrder.map((stageId, idx) => {
        const art = STAGE_ART[stageId];
        const opacity = computeLayerOpacity(idx);
        return (
          <img
            key={stageId}
            src={art.src}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{
              opacity,
              transformOrigin: art.origin,
              transform: computeLayerTransform(stageId, idx),
              filter:
                stageId === 'approach_door'
                  ? 'brightness(0.74) contrast(1.06)'
                  : stageId === 'chamber_entry'
                    ? 'brightness(0.86) contrast(1.04)'
                    : stageId === 'stair_descent'
                      ? 'brightness(0.58) contrast(1.12)'
                      : 'brightness(0.66) contrast(1.10)',
            }}
          />
        );
      })}

      {/* Deep chiaroscuro vignette shifting from warm wooden hall toward damp cellar stone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 64% 62% at 50% 48%, rgba(214, 168, 102, ${(timeline.cafeAudioGain * 0.08).toFixed(3)}) 0%, rgba(6, 5, 5, ${(0.56 + timeline.cellarAudioGain * 0.16).toFixed(3)}) 74%, rgba(4, 3, 2, 0.94) 100%)`,
        }}
      />

      {/* Discreet literary caption band at bottom — no permanent title header */}
      <div className="pointer-events-auto absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-3 px-6 text-center">
        <p className="max-w-lg font-display italic text-base sm:text-lg text-[#f1e2c8]/94 leading-relaxed drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
          {timeline.caption}
        </p>

        {/* Quiet 4-step spatial cadence marks (no numbers or timers) */}
        <div aria-hidden="true" className="flex items-center gap-2">
          {stageOrder.map((stageId, idx) => (
            <span
              key={stageId}
              className="h-[2px] rounded-full transition-all duration-300"
              style={{
                width: idx === timeline.stageIndex ? '26px' : '11px',
                backgroundColor:
                  idx <= timeline.stageIndex
                    ? 'rgba(216, 181, 121, 0.72)'
                    : 'rgba(216, 181, 121, 0.22)',
              }}
            />
          ))}
        </div>

        <button
          type="button"
          data-testid="ruptura1-traversal-skip-btn"
          disabled={paused}
          onClick={handleSkipNow}
          className="px-3 py-1 text-[10.5px] tracking-wide text-[#cbb898]/85 hover:text-[#f5e7cf] bg-[#140e0a]/78 hover:bg-[#221710]/92 border border-[#c8964e]/26 rounded-sm transition-colors cursor-pointer disabled:opacity-45"
        >
          Entrar na câmara
        </button>
      </div>
    </div>
  );
};
