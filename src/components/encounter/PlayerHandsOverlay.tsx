import React, { useEffect, useState } from 'react';
import { experienceClock } from '../../game/experienceClock';
import {
  computePlayerHandTransforms,
  PLAYER_HAND_TIMINGS_MS,
  PlayerHandAnchorPoint,
  PlayerHandGestureKind,
  PlayerHandPhase,
  PlayerHandTimedTrigger,
} from '../../game/playerHandsChoreography';

export interface PlayerHandsOverlayProps {
  /** Exact target cup/object anchor in 1600×900 stage coordinates */
  anchor: PlayerHandAnchorPoint;
  /** Sustained narrative-driven gesture (e.g. mov6_toque_xicara, 006 two-hand hold, cup sip) */
  sustainedGesture: PlayerHandGestureKind;
  /** Optional one-shot tactile gesture trigger (e.g. touching ceramic, warming hands, touching crack) */
  timedTrigger?: PlayerHandTimedTrigger | null;
  /** Suppresses hands cleanly during drags, wide shots, or Bode service */
  hidden?: boolean;
  cupHeat?: number;
  cupFill?: number;
  reducedMotion?: boolean;
  testId?: string;
}

/**
 * First-person painterly human hands overlay rendered inside the shared 1600×900 world stage.
 * - Strictly `pointer-events-none` at `z-[23]` (above cup `z-[21/22]`, below steam `z-[25]` so warm
 *   steam rises naturally between the palms and clicks/drags on the cup are never blocked).
 * - Driven by `experienceClock` so pausing freezes the hand gesture cleanly.
 * - Uses compositor-only CSS transitions (`transform`, `opacity`).
 */
export const PlayerHandsOverlay: React.FC<PlayerHandsOverlayProps> = ({
  anchor,
  sustainedGesture,
  timedTrigger = null,
  hidden = false,
  cupHeat = 0.7,
  cupFill = 0.7,
  reducedMotion = false,
  testId = 'player-hands-overlay',
}) => {
  const [activeTimedGesture, setActiveTimedGesture] = useState<PlayerHandGestureKind>('idle');
  const [displayGesture, setDisplayGesture] = useState<PlayerHandGestureKind>('idle');
  const [phase, setPhase] = useState<PlayerHandPhase>('idle');

  // Handle one-shot tactile triggers (e.g., clicking cup, warming hands, touching crack, nudging saucer)
  useEffect(() => {
    if (!timedTrigger || timedTrigger.nonce === 0) {
      return;
    }
    const gesture = timedTrigger.gesture;
    const holdMs = timedTrigger.holdMs ?? PLAYER_HAND_TIMINGS_MS.defaultHoldByGesture[gesture];
    setActiveTimedGesture(gesture);

    const cancelHold = experienceClock.setTimeout(() => {
      setActiveTimedGesture('idle');
    }, holdMs);

    return () => {
      cancelHold();
    };
  }, [timedTrigger]);

  // Priority: hidden -> idle; otherwise sustained narrative gesture wins over timed pulse
  const desiredGesture: PlayerHandGestureKind = hidden
    ? 'idle'
    : sustainedGesture !== 'idle'
      ? sustainedGesture
      : activeTimedGesture;

  // Drive smooth entering -> resting -> retreating -> idle lifecycle (StrictMode-safe)
  useEffect(() => {
    if (desiredGesture === 'idle') {
      if (displayGesture === 'idle') {
        setPhase('idle');
        return;
      }
      setPhase('retreating');
      const cancelRetreat = experienceClock.setTimeout(() => {
        setDisplayGesture('idle');
        setPhase('idle');
      }, reducedMotion ? 220 : PLAYER_HAND_TIMINGS_MS.retreating);
      return () => {
        cancelRetreat();
      };
    }

    // Switching directly between two active poses (e.g., cup_approach -> cup_embrace in Episode 006)
    if (displayGesture !== 'idle' && displayGesture !== desiredGesture && phase === 'resting') {
      setDisplayGesture(desiredGesture);
      setPhase('resting');
      return;
    }

    setDisplayGesture(desiredGesture);
    if (reducedMotion) {
      setPhase('resting');
      return;
    }

    // Paint one frame at the foreground entry offset, then glide smoothly onto the ceramic
    setPhase('entering');
    const cancelEnter = experienceClock.setTimeout(() => {
      setPhase('resting');
    }, 28);

    return () => {
      cancelEnter();
    };
  }, [desiredGesture, reducedMotion]);

  const geometry = computePlayerHandTransforms(displayGesture, phase, anchor, {
    reducedMotion,
    cupHeat,
    cupFill,
  });

  if (geometry.gesture === 'idle' && geometry.phase === 'idle') {
    return null;
  }

  const transitionCss = reducedMotion
    ? 'opacity 220ms ease-out'
    : phase === 'retreating'
      ? `transform ${PLAYER_HAND_TIMINGS_MS.retreating}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${Math.round(
          PLAYER_HAND_TIMINGS_MS.retreating * 0.82
        )}ms ease-out`
      : `transform ${PLAYER_HAND_TIMINGS_MS.entering}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${Math.round(
          PLAYER_HAND_TIMINGS_MS.entering * 0.72
        )}ms ease-out`;

  return (
    <div
      data-testid={testId}
      data-hand-gesture={geometry.gesture}
      data-hand-phase={geometry.phase}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[23] overflow-hidden select-none"
    >
      {/* Subtle grounded shadow cast onto the dark oak beneath resting wrists */}
      {geometry.showTableShadow && (
        <div
          className="pointer-events-none absolute rounded-full blur-lg transition-opacity duration-500"
          style={{
            left: `${anchor.x}px`,
            top: `${anchor.y + 84}px`,
            width: geometry.leftHand.visible ? '340px' : '190px',
            height: '58px',
            transform: geometry.leftHand.visible
              ? 'translate(-50%, -50%)'
              : 'translate(-12%, -50%)',
            background:
              'radial-gradient(ellipse at center, rgba(5,4,3,0.72) 0%, rgba(5,4,3,0.28) 54%, transparent 100%)',
            opacity: geometry.tableShadowOpacity,
          }}
        />
      )}

      {/* Soft amber ceramic warmth radiance felt between palms and cup */}
      {geometry.showWarmthGlow && (
        <div
          data-testid={`${testId}-warmth`}
          className="pointer-events-none absolute rounded-full blur-md transition-opacity duration-700"
          style={{
            left: `${anchor.x}px`,
            top: `${anchor.y + 4}px`,
            width: `${Math.round((anchor.cupWidthPx ?? 188) * 1.18)}px`,
            height: `${Math.round((anchor.cupWidthPx ?? 188) * 0.88)}px`,
            transform: 'translate(-50%, -50%)',
            background:
              'radial-gradient(ellipse at center, rgba(232,174,98,0.44) 0%, rgba(212,138,66,0.16) 52%, transparent 78%)',
            opacity: geometry.warmthOpacity,
          }}
        />
      )}

      {/* Left First-Person Hand */}
      {geometry.leftHand.visible && (
        <div
          data-testid={`${testId}-left`}
          className="pointer-events-none absolute will-change-transform"
          style={{
            left: `${geometry.leftHand.centerX}px`,
            top: `${geometry.leftHand.centerY}px`,
            width: `${geometry.leftHand.sizePx}px`,
            height: `${geometry.leftHand.sizePx}px`,
            transform: `translate(-50%, -50%) translate3d(${geometry.leftHand.translateX}px, ${geometry.leftHand.translateY}px, 0) rotate(${geometry.leftHand.rotateDeg}deg) scale(${geometry.leftHand.scale})`,
            opacity: geometry.leftHand.opacity,
            transition: transitionCss,
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
          }}
        >
          <img
            src={geometry.leftHand.src}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.82)]"
          />
        </div>
      )}

      {/* Right First-Person Hand */}
      {geometry.rightHand.visible && (
        <div
          data-testid={`${testId}-right`}
          className="pointer-events-none absolute will-change-transform"
          style={{
            left: `${geometry.rightHand.centerX}px`,
            top: `${geometry.rightHand.centerY}px`,
            width: `${geometry.rightHand.sizePx}px`,
            height: `${geometry.rightHand.sizePx}px`,
            transform: `translate(-50%, -50%) translate3d(${geometry.rightHand.translateX}px, ${geometry.rightHand.translateY}px, 0) rotate(${geometry.rightHand.rotateDeg}deg) scale(${geometry.rightHand.scale})`,
            opacity: geometry.rightHand.opacity,
            transition: transitionCss,
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
          }}
        >
          <img
            src={geometry.rightHand.src}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.82)]"
          />
        </div>
      )}
    </div>
  );
};
