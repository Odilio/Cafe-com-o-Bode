import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { experienceClock } from '../../game/experienceClock';
import {
  advanceHandAnimationState,
  computeHandOcclusionMasks,
  computePlayerHandTransforms,
  computeRenderedHandLandmarkStagePos,
  createInitialHandPlaybackState,
  HandAnimationPlaybackState,
  InterpolatedHandPose,
  PLAYER_HAND_TIMINGS_MS,
  PlayerHandAnchorPoint,
  PlayerHandGestureKind,
  PlayerHandTimedTrigger,
  UnifiedSipTrajectorySample,
} from '../../game/playerHandsChoreography';

export interface PlayerHandsOverlayProps {
  /** Exact target cup/object anchor in 1600×900 stage coordinates */
  anchor: PlayerHandAnchorPoint;
  /** Sustained narrative-driven or live-drag gesture */
  sustainedGesture: PlayerHandGestureKind;
  /** Optional one-shot tactile gesture trigger (e.g. touching ceramic, crack, cork click) */
  timedTrigger?: PlayerHandTimedTrigger | null;
  /** Optional synchronized unified sip sample driven by `experienceClock` */
  sipSample?: UnifiedSipTrajectorySample | null;
  /** Suppresses hands cleanly during wide shots, perspective switches, or Bode service */
  hidden?: boolean;
  /** Optional key that immediately clears transient gestures across mornings/perspectives */
  resetKey?: string;
  /** Optional z-index override for foreground layer (defaults to 23) */
  zIndexClassName?: string;
  /** Optional back-occlusion z-index (defaults to 19, right behind porcelain cup z-[21/22]) */
  backOcclusionZClassName?: string;
  cupHeat?: number;
  cupFill?: number;
  reducedMotion?: boolean;
  testId?: string;
}

/**
 * Computes exact gap-free sleeve bridge geometry from the post-rotation, post-scale wrist position
 * of a rendered hand pose toward the viewer's foreground shoulder/elbow anchor.
 */
export function computeForearmSleeveGeometry(
  pose: InterpolatedHandPose,
  side: 'left' | 'right'
): {
  wristX: number;
  wristY: number;
  originX: number;
  originY: number;
  lengthPx: number;
  thicknessPx: number;
  angleDeg: number;
  flipVertical: 1 | -1;
} | null {
  if (!pose.visible || pose.opacity <= 0.02) return null;
  const transformedWrist = computeRenderedHandLandmarkStagePos(pose, 'wristOrigin');
  const wristX = transformedWrist.x;
  const wristY = transformedWrist.y;

  // Natural foreground shoulder/elbow anchor biased toward the viewer's side, gently influenced by hand orientation
  const rotBiasX = Math.sin((pose.rotateDeg * Math.PI) / 180) * 52;
  const lateralPull = (side === 'left' ? -245 : 245) - rotBiasX;
  const anchorX =
    side === 'left'
      ? Math.max(-220, Math.min(wristX - 96, wristX + lateralPull))
      : Math.min(1820, Math.max(wristX + 96, wristX + lateralPull));
  const anchorY = Math.max(960, Math.min(1080, wristY + 340));

  const dx = anchorX - wristX;
  const dy = anchorY - wristY;
  const rawLength = Math.hypot(dx, dy);
  if (rawLength < 28) return null;

  const clampedLength = Math.max(190, Math.min(540, rawLength));
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;

  const scaledSize = pose.sizePx * Math.max(0.75, pose.scale);
  const overlapPx = Math.round(scaledSize * 0.16);
  const originX = wristX - Math.cos(angleRad) * overlapPx;
  const originY = wristY - Math.sin(angleRad) * overlapPx;
  const thicknessPx = Math.max(70, Math.min(122, Math.round(scaledSize * 0.34)));
  const flipVertical: 1 | -1 = side === 'left' ? -1 : 1;

  return {
    wristX: Number(wristX.toFixed(2)),
    wristY: Number(wristY.toFixed(2)),
    originX: Number(originX.toFixed(2)),
    originY: Number(originY.toFixed(2)),
    lengthPx: Math.round(clampedLength + overlapPx),
    thicknessPx,
    angleDeg: Number(angleDeg.toFixed(2)),
    flipVertical,
  };
}

/**
 * Renders the reusable dark oil-painted wool coat sleeve extending from the post-rotation painted wrist cuff
 * seamlessly toward the bottom-left or bottom-right foreground edge of the 1600×900 stage.
 */
const ForearmContinuityBridge: React.FC<{
  pose: InterpolatedHandPose;
  side: 'left' | 'right';
}> = ({ pose, side }) => {
  const geom = computeForearmSleeveGeometry(pose, side);
  if (!geom) return null;

  return (
    <div
      data-testid={`player-forearm-bridge-${side}`}
      data-wrist-x={geom.wristX}
      data-wrist-y={geom.wristY}
      className="pointer-events-none absolute will-change-transform"
      style={{
        left: `${geom.originX}px`,
        top: `${geom.originY}px`,
        width: `${geom.lengthPx}px`,
        height: `${geom.thicknessPx}px`,
        transformOrigin: '0% 50%',
        transform: `translate3d(0, -50%, 0) rotate(${geom.angleDeg}deg) scaleY(${geom.flipVertical})`,
        opacity: Number((pose.opacity * 0.97).toFixed(3)),
        WebkitMaskImage:
          'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.88) 11%, rgba(0,0,0,1) 24%, rgba(0,0,0,1) 100%)',
        maskImage:
          'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.88) 11%, rgba(0,0,0,1) 24%, rgba(0,0,0,1) 100%)',
      }}
    >
      <img
        src={ASSETS.mangaTecidoJogador}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-fill drop-shadow-[0_12px_18px_rgba(0,0,0,0.78)]"
      />
    </div>
  );
};

/**
 * First-person painterly human hands overlay rendered inside the shared 1600×900 world stage.
 * - Strictly `pointer-events-none`: never intercepts or delays pointer drags.
 * - Driven exclusively by `experienceClock` via `requestAnimationFrame` (ZERO CSS transitions!),
 *   so pausing (`data-stage-paused`) freezes every hand on the exact sub-pixel frame with zero jump.
 * - Splits subtle back-finger depth occlusion behind porcelain (`z-[19]`) from foreground palm/thumb (`z-[23]`),
 *   and extends dark wool sleeve continuity smoothly to the foreground edge.
 */
export const PlayerHandsOverlay: React.FC<PlayerHandsOverlayProps> = ({
  anchor,
  sustainedGesture,
  timedTrigger = null,
  sipSample = null,
  hidden = false,
  resetKey,
  zIndexClassName = 'z-[23]',
  backOcclusionZClassName = 'z-[19]',
  cupHeat = 0.7,
  cupFill = 0.7,
  reducedMotion = false,
  testId = 'player-hands-overlay',
}) => {
  const [activeTimed, setActiveTimed] = useState<{
    gesture: PlayerHandGestureKind;
    targetOverride?: PlayerHandAnchorPoint;
  } | null>(null);

  // Brief natural post-release linger so hands rest momentarily at the dropped object before withdrawing
  const [releaseLinger, setReleaseLinger] = useState<{
    gesture: PlayerHandGestureKind;
    anchor: PlayerHandAnchorPoint;
  } | null>(null);
  const prevSustainedRef = useRef<{
    gesture: PlayerHandGestureKind;
    anchor: PlayerHandAnchorPoint;
  }>({ gesture: 'idle', anchor });

  // Clear transient gestures immediately on morning/perspective changes
  useEffect(() => {
    setActiveTimed(null);
    setReleaseLinger(null);
    prevSustainedRef.current = { gesture: 'idle', anchor };
  }, [resetKey]);

  // Trigger brief post-drag linger when releasing an active drag gesture (Item 1)
  useEffect(() => {
    const prev = prevSustainedRef.current;
    const wasDrag = prev.gesture === 'cup_drag_hold' || prev.gesture === 'pinch_hold';
    const isNowIdle = sustainedGesture === 'idle' && !hidden;

    if (wasDrag && isNowIdle) {
      setReleaseLinger({
        gesture: prev.gesture,
        anchor: { ...prev.anchor, activeDrag: false },
      });
      const cancelLinger = experienceClock.setTimeout(() => {
        setReleaseLinger(null);
      }, reducedMotion ? 110 : PLAYER_HAND_TIMINGS_MS.releaseLinger);
      prevSustainedRef.current = { gesture: sustainedGesture, anchor };
      return () => cancelLinger();
    }

    if (sustainedGesture !== 'idle' || hidden) {
      setReleaseLinger(null);
    }
    prevSustainedRef.current = { gesture: sustainedGesture, anchor };
  }, [sustainedGesture, hidden, anchor.x, anchor.y, reducedMotion]);

  // Handle one-shot tactile triggers (e.g., clicking cup, touching crack, nudging saucer)
  useEffect(() => {
    if (!timedTrigger || timedTrigger.nonce === 0) {
      return;
    }
    const gesture = timedTrigger.gesture;
    const holdMs = timedTrigger.holdMs ?? PLAYER_HAND_TIMINGS_MS.defaultHoldByGesture[gesture];
    setActiveTimed({ gesture, targetOverride: timedTrigger.targetOverride });

    const cancelHold = experienceClock.setTimeout(() => {
      setActiveTimed(null);
    }, holdMs);

    return () => {
      cancelHold();
    };
  }, [timedTrigger]);

  // Clear active timed gesture immediately if hidden (perspective switch / unavailable object)
  useEffect(() => {
    if (hidden) {
      setActiveTimed(null);
      setReleaseLinger(null);
    }
  }, [hidden]);

  const effectiveGesture: PlayerHandGestureKind = hidden
    ? 'idle'
    : sustainedGesture !== 'idle'
      ? sustainedGesture
      : releaseLinger
        ? releaseLinger.gesture
        : activeTimed?.gesture ?? 'idle';

  const effectiveAnchor: PlayerHandAnchorPoint =
    sustainedGesture !== 'idle'
      ? anchor
      : releaseLinger
        ? releaseLinger.anchor
        : activeTimed?.targetOverride ?? anchor;

  const targetGeometry = useMemo(
    () =>
      computePlayerHandTransforms(
        effectiveGesture,
        effectiveGesture === 'idle' ? 'idle' : 'resting',
        effectiveAnchor,
        {
          reducedMotion,
          cupHeat,
          cupFill,
          sipSample: effectiveGesture === 'cup_sip_hold' ? sipSample : null,
        }
      ),
    [effectiveGesture, effectiveAnchor, reducedMotion, cupHeat, cupFill, sipSample]
  );

  const targetRef = useRef(targetGeometry);
  targetRef.current = targetGeometry;

  const fastTrackRef = useRef(false);
  fastTrackRef.current = Boolean(
    effectiveAnchor.activeDrag ||
      effectiveGesture === 'cup_drag_hold' ||
      effectiveGesture === 'pinch_hold'
  );

  const contactLockRef = useRef(false);
  contactLockRef.current = Boolean(effectiveAnchor.activeDrag);

  const directDriveRef = useRef(false);
  directDriveRef.current = Boolean(effectiveGesture === 'cup_sip_hold' && sipSample);

  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const [playback, setPlayback] = useState<HandAnimationPlaybackState>(() =>
    createInitialHandPlaybackState(targetGeometry)
  );
  const playbackRef = useRef<HandAnimationPlaybackState>(playback);
  playbackRef.current = playback;

  // True `experienceClock`-driven animation loop — freezes on the exact pixel when paused!
  useEffect(() => {
    let rafId = 0;
    let lastClockMs = experienceClock.nowMs();

    const step = () => {
      const nowMs = experienceClock.nowMs();
      const dtMs = Math.max(0, nowMs - lastClockMs);
      lastClockMs = nowMs;

      if (dtMs > 0) {
        const next = advanceHandAnimationState(playbackRef.current, targetRef.current, dtMs, {
          fastTrack: fastTrackRef.current,
          contactLock: contactLockRef.current,
          directDrive: directDriveRef.current,
          reducedMotion: reducedMotionRef.current,
        });
        const prev = playbackRef.current;
        const changed =
          prev.left.visible !== next.left.visible ||
          prev.right.visible !== next.right.visible ||
          prev.left.src !== next.left.src ||
          prev.right.src !== next.right.src ||
          Math.abs(prev.left.opacity - next.left.opacity) > 0.002 ||
          Math.abs(prev.right.opacity - next.right.opacity) > 0.002 ||
          Math.abs(prev.left.centerX - next.left.centerX) > 0.1 ||
          Math.abs(prev.left.centerY - next.left.centerY) > 0.1 ||
          Math.abs(prev.right.centerX - next.right.centerX) > 0.1 ||
          Math.abs(prev.right.centerY - next.right.centerY) > 0.1 ||
          Math.abs(prev.left.translateX - next.left.translateX) > 0.1 ||
          Math.abs(prev.left.translateY - next.left.translateY) > 0.1 ||
          Math.abs(prev.right.translateX - next.right.translateX) > 0.1 ||
          Math.abs(prev.right.translateY - next.right.translateY) > 0.1 ||
          Math.abs(prev.left.rotateDeg - next.left.rotateDeg) > 0.05 ||
          Math.abs(prev.right.rotateDeg - next.right.rotateDeg) > 0.05 ||
          Math.abs(prev.tableShadowOpacity - next.tableShadowOpacity) > 0.005;

        if (changed) {
          playbackRef.current = next;
          setPlayback(next);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const anyVisible =
    (playback.left.visible && playback.left.opacity > 0.015) ||
    (playback.right.visible && playback.right.opacity > 0.015);

  if (!anyVisible && effectiveGesture === 'idle') {
    return null;
  }

  const phaseAttr =
    effectiveGesture === 'idle'
      ? 'retreating'
      : playback.right.opacity > 0.85 || playback.left.opacity > 0.85
        ? 'resting'
        : 'entering';

  const leftMasks = computeHandOcclusionMasks(
    playback.left.spriteKey,
    playback.left.visible && playback.left.wrapsBehindPorcelain && playback.left.opacity > 0.08
  );
  const rightMasks = computeHandOcclusionMasks(
    playback.right.spriteKey,
    playback.right.visible && playback.right.wrapsBehindPorcelain && playback.right.opacity > 0.08
  );
  const hasBackWrap = leftMasks.hasBackOcclusion || rightMasks.hasBackOcclusion;

  const leftSharedTransform = `translate(-50%, -50%) translate3d(${playback.left.translateX}px, ${playback.left.translateY}px, 0) rotate(${playback.left.rotateDeg}deg) scale(${playback.left.scale})`;
  const rightSharedTransform = `translate(-50%, -50%) translate3d(${playback.right.translateX}px, ${playback.right.translateY}px, 0) rotate(${playback.right.rotateDeg}deg) scale(${playback.right.scale})`;

  return (
    <>
      {/* Back-finger depth occlusion layer rendered BEHIND porcelain (`z-[19]`) with IDENTICAL transform and complementary mask (Part I — Item 3) */}
      {hasBackWrap && (
        <div
          data-testid={`${testId}-back-occlusion`}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${backOcclusionZClassName} overflow-hidden select-none`}
        >
          {leftMasks.hasBackOcclusion && (
            <div
              className="pointer-events-none absolute will-change-transform"
              style={{
                left: `${playback.left.centerX}px`,
                top: `${playback.left.centerY}px`,
                width: `${playback.left.sizePx}px`,
                height: `${playback.left.sizePx}px`,
                transform: leftSharedTransform,
                opacity: Number(playback.left.opacity.toFixed(3)),
                filter: 'brightness(0.76) contrast(1.05)',
                clipPath: leftMasks.backClipPath,
              }}
            >
              <img
                src={playback.left.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          )}
          {rightMasks.hasBackOcclusion && (
            <div
              className="pointer-events-none absolute will-change-transform"
              style={{
                left: `${playback.right.centerX}px`,
                top: `${playback.right.centerY}px`,
                width: `${playback.right.sizePx}px`,
                height: `${playback.right.sizePx}px`,
                transform: rightSharedTransform,
                opacity: Number(playback.right.opacity.toFixed(3)),
                filter: 'brightness(0.76) contrast(1.05)',
                clipPath: rightMasks.backClipPath,
              }}
            >
              <img
                src={playback.right.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          )}
        </div>
      )}

      {/* Primary foreground hand layer (thumb, outer palm, knuckles, cuff & painted wool sleeve continuity) */}
      <div
        data-testid={testId}
        data-hand-gesture={effectiveGesture}
        data-hand-phase={phaseAttr}
        data-hand-object={effectiveAnchor.objectKind ?? 'cup'}
        data-hand-contact-locked={
          playback.right.contactLocked || playback.left.contactLocked ? 'true' : 'false'
        }
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${zIndexClassName} overflow-hidden select-none`}
      >
        {/* Grounded subtle shadow cast onto the dark oak beneath resting wrists */}
        {playback.tableShadowOpacity > 0.01 && (
          <div
            className="pointer-events-none absolute rounded-full blur-lg"
            style={{
              left: `${effectiveAnchor.x}px`,
              top: `${effectiveAnchor.y + 82}px`,
              width: playback.left.visible && playback.left.opacity > 0.1 ? '330px' : '185px',
              height: '54px',
              transform:
                playback.left.visible && playback.left.opacity > 0.1
                  ? 'translate(-50%, -50%)'
                  : 'translate(-12%, -50%)',
              background:
                'radial-gradient(ellipse at center, rgba(5,4,3,0.72) 0%, rgba(5,4,3,0.28) 54%, transparent 100%)',
              opacity: Number(playback.tableShadowOpacity.toFixed(3)),
            }}
          />
        )}

        {/* Forearm painted dark wool sleeve continuity bridges anchored beneath the cuff */}
        <ForearmContinuityBridge pose={playback.left} side="left" />
        <ForearmContinuityBridge pose={playback.right} side="right" />

        {/* Left First-Person Hand (complementary foreground mask when wrapping behind porcelain) */}
        {playback.left.visible && playback.left.opacity > 0.01 && (
          <div
            data-testid={`${testId}-left`}
            className="pointer-events-none absolute will-change-transform"
            style={{
              left: `${playback.left.centerX}px`,
              top: `${playback.left.centerY}px`,
              width: `${playback.left.sizePx}px`,
              height: `${playback.left.sizePx}px`,
              transform: leftSharedTransform,
              opacity: Number(playback.left.opacity.toFixed(3)),
              transition: 'none',
              clipPath: leftMasks.frontClipPath,
              WebkitMaskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.78) 93%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.78) 93%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src={playback.left.src}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.82)]"
            />
          </div>
        )}

        {/* Right First-Person Hand (complementary foreground mask when wrapping behind porcelain) */}
        {playback.right.visible && playback.right.opacity > 0.01 && (
          <div
            data-testid={`${testId}-right`}
            className="pointer-events-none absolute will-change-transform"
            style={{
              left: `${playback.right.centerX}px`,
              top: `${playback.right.centerY}px`,
              width: `${playback.right.sizePx}px`,
              height: `${playback.right.sizePx}px`,
              transform: rightSharedTransform,
              opacity: Number(playback.right.opacity.toFixed(3)),
              transition: 'none',
              clipPath: rightMasks.frontClipPath,
              WebkitMaskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.78) 93%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.78) 93%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src={playback.right.src}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.82)]"
            />
          </div>
        )}
      </div>
    </>
  );
};
