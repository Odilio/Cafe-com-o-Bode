import React, { useEffect, useRef, useState } from 'react';
import { ASSETS, canOverlayBodeBlink } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import {
  BodePourChoreographyPhase,
  computeBodeActionMotion,
  NEUTRAL_ACTION_MOTION,
} from '../../game/bodeActionMotion';
import {
  BodeVitalityFrame,
  computeBodeVitalityFrame,
  stepDampedScalar,
} from '../../game/bodeVitality';
import { experienceClock } from '../../game/experienceClock';
import {
  BodeCupCyclePhase,
  getBodeCupCycleIntervalMs,
  getBodeCupCyclePoses,
  resolveBodeCupCyclePhase,
} from '../../game/livingWorld';
import { BodePose, EpisodeId } from '../../game/types';
import { DynamicPourArcGeometry } from './encounterStageAssets';

export interface UseNaturalBodeCupCycleInput {
  episodeId: EpisodeId;
  stepId: string;
  coffeeServed?: boolean;
  isDwellingInSilence?: boolean;
  isFreeLingering?: boolean;
  canSipOwnCup?: boolean;
  /** True during tense or sacred beats where Bode holds calm dramatic stillness */
  dramaticStillness?: boolean;
  reducedMotion: boolean;
}

/**
 * Drives O Bode's calm, natural seated rhythm shaped by the current stage of the cup
 * (`abertura` -> `mesa` -> `aprofundamento` -> `permanencia`).
 * Strictly click-independent: routine clicks never reset, snap, or force a pose cut.
 * Governed by `experienceClock` so pausing freezes the remaining cycle time cleanly.
 */
export function useNaturalBodeCupCycle({
  episodeId,
  stepId,
  coffeeServed = true,
  isDwellingInSilence = false,
  isFreeLingering = false,
  canSipOwnCup = true,
  dramaticStillness = false,
  reducedMotion,
}: UseNaturalBodeCupCycleInput): {
  cupPhase: BodeCupCyclePhase;
  naturalCyclePose: BodePose;
} {
  const cupPhase = resolveBodeCupCyclePhase({
    episodeId,
    stepId,
    coffeeServed,
    isDwellingInSilence,
    isFreeLingering,
  });

  const [naturalCyclePose, setNaturalCyclePose] = useState<BodePose>('repouso');
  const cupPhaseRef = useRef<BodeCupCyclePhase>(cupPhase);
  const canSipRef = useRef<boolean>(canSipOwnCup);
  const dramaticStillnessRef = useRef<boolean>(dramaticStillness);
  const cycleIndexRef = useRef<number>(0);

  cupPhaseRef.current = cupPhase;
  canSipRef.current = canSipOwnCup;
  dramaticStillnessRef.current = dramaticStillness;

  // Reset calmly to resting pose only when entering a different morning episode
  useEffect(() => {
    cycleIndexRef.current = 0;
    setNaturalCyclePose('repouso');
  }, [episodeId]);

  // If dramatic stillness arrives while mid-sip, release calmly back to stillness without interrupting other restful poses
  useEffect(() => {
    if (dramaticStillness) {
      setNaturalCyclePose((prev) => (prev === 'beber' ? 'repouso' : prev));
    }
  }, [dramaticStillness]);

  useEffect(() => {
    if (reducedMotion || dramaticStillness) {
      if (reducedMotion) {
        setNaturalCyclePose('repouso');
      }
      return;
    }

    let cancelled = false;
    let cancelTimer: (() => void) | null = null;

    const scheduleNext = () => {
      if (cancelled) return;
      const idx = cycleIndexRef.current;
      const phaseNow = cupPhaseRef.current;
      const delayMs = getBodeCupCycleIntervalMs(idx, phaseNow);
      cycleIndexRef.current += 1;

      cancelTimer = experienceClock.setTimeout(() => {
        if (cancelled) return;
        if (!dramaticStillnessRef.current) {
          const activePhase = cupPhaseRef.current;
          const pool = getBodeCupCyclePoses(activePhase, { canSipOwnCup: canSipRef.current });
          setNaturalCyclePose((prev) => {
            const curIdx = pool.indexOf(prev);
            if (curIdx === -1) return pool[0] ?? 'repouso';
            return pool[(curIdx + 1) % pool.length] ?? 'repouso';
          });
        }
        scheduleNext();
      }, delayMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      cancelTimer?.();
    };
  }, [episodeId, reducedMotion, dramaticStillness]);

  return { cupPhase, naturalCyclePose };
}

const SEATED_BODE_PRELOAD_LIST: readonly string[] = [
  ASSETS.bodeSentadoRepouso,
  ASSETS.bodeSentadoRepousoFrente,
  ASSETS.bodeSentadoSorriso,
  ASSETS.bodeSentadoSorrisoFrente,
  ASSETS.bodeSentadoEscuta,
  ASSETS.bodeSentadoEscutaFrente,
  ASSETS.bodeSentadoOlharXicara,
  ASSETS.bodeSentadoOlharXicaraFrente,
  ASSETS.bodeSentadoMaosJuntas,
  ASSETS.bodeSentadoMaosJuntasFrente,
  ASSETS.bodeSentadoOlhosFechados,
  ASSETS.bodeSentadoOlhosFechadosFrente,
  ASSETS.bodeSentadoOlhosPiscando,
  ASSETS.bodeSentadoJanela,
  ASSETS.bodeSentadoJanelaFrente,
  ASSETS.bodeSentadoPorta,
  ASSETS.bodeSentadoPortaFrente,
  ASSETS.bodeSentadoBeber,
  ASSETS.bodeSentadoBeberFrente,
  ASSETS.bodeSentadoServindo,
  ASSETS.bodeSentadoServindoFrente,
  ASSETS.bodeSentadoServindoFerro,
  ASSETS.bodeSentadoServindoFerroFrente,
  ASSETS.bodeSentadoManipulando,
  ASSETS.bodeSentadoManipulandoFrente,
  ASSETS.bodeSentadoManipulandoLivre,
  ASSETS.bodeSentadoManipulandoLivreFrente,
];

const decodedImageCache = new Map<string, Promise<void>>();
let bodeSpritesPreloaded = false;

/**
 * Decodes an image URL once into GPU memory before revealing it in a crossfade slot,
 * preventing any 1-frame empty flash during sprite transitions.
 */
function ensureImageDecoded(src: string): Promise<void> {
  if (!src || typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  const existing = decodedImageCache.get(src);
  if (existing) return existing;

  const p = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(() => resolve())
        .catch(() => resolve());
    } else if (img.complete) {
      resolve();
    } else {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    }
  });
  decodedImageCache.set(src, p);
  return p;
}

function preloadBodeSpritesOnce(): void {
  if (bodeSpritesPreloaded || typeof window === 'undefined' || typeof Image === 'undefined') return;
  bodeSpritesPreloaded = true;
  for (const src of SEATED_BODE_PRELOAD_LIST) {
    if (src) {
      void ensureImageDecoded(src);
    }
  }
}

export interface UseBodeVitalityInput {
  spriteSrc: string;
  paused: boolean;
  reducedMotion: boolean;
  isSpeaking?: boolean;
  isContemplative?: boolean;
  suppressHeavySigh?: boolean;
  /** Disable heavy exhale audio/mist when standing far back in the wide hall */
  isDistantWideHall?: boolean;
  /** Current active Bode pose for fluid action choreography (servir_cafe, direcionar_porta, beber, empurrar_xicara) */
  activePose?: BodePose;
  /** Active coffee-pour phase when pouring */
  pourPhase?: BodePourChoreographyPhase;
  /** Duration in ms of the current pour phase for normalized choreography timing */
  pourPhaseDurationMs?: number;
  /** True during Cup 009's slower silent cast-iron kettle pour */
  isSilentPour009?: boolean;
  /** True during tense or sacred narrative beats where Bode holds calm dramatic stillness */
  dramaticStillness?: boolean;
}

/**
 * Drives O Bode's calm, organic living presence + 60fps damped action choreography:
 * - Natural asymmetric breathing, sporadic blinks, and periodic heavy sighs ("ar mais pesado")
 * - Fluid weighted gesture arcs for `servir_cafe`, `direcionar_porta`, `empurrar_xicara`, and `beber`
 * - Exponentially damped transitions so every gesture enters, holds, and releases with zero snaps
 * - Strictly honors `paused` and `reducedMotion`, and stays 100% synced across body & table hands.
 */
export function useBodeVitality({
  spriteSrc,
  paused,
  reducedMotion,
  isContemplative = false,
  suppressHeavySigh = false,
  isDistantWideHall = false,
  activePose = 'repouso',
  pourPhase = 'idle',
  pourPhaseDurationMs = 640,
  isSilentPour009 = false,
  dramaticStillness = false,
}: UseBodeVitalityInput): {
  vitality: BodeVitalityFrame;
  vitalityTransformCss: string;
  canBlinkNow: boolean;
} {
  const canBlinkNow = !isDistantWideHall && canOverlayBodeBlink(spriteSrc);
  const effectiveSuppressSigh = suppressHeavySigh || isDistantWideHall || dramaticStillness;

  const [vitality, setVitality] = useState<BodeVitalityFrame>(() =>
    computeBodeVitalityFrame(0, {
      reducedMotion,
      canBlink: canBlinkNow,
      isContemplative,
      dramaticStillness,
      stillnessBlend: dramaticStillness ? 1 : 0,
      suppressHeavySigh: effectiveSuppressSigh,
      heavySighBlend: effectiveSuppressSigh ? 0 : 1,
      blinkBlend: canBlinkNow ? 1 : 0,
      postureSettleY: 0,
    })
  );
  const [actionMotion, setActionMotion] = useState(NEUTRAL_ACTION_MOTION);

  const elapsedSecRef = useRef<number>(0);
  const lastSighIndexRef = useRef<number>(0);
  const heavySighBlendRef = useRef<number>(effectiveSuppressSigh ? 0 : 1);
  const blinkBlendRef = useRef<number>(canBlinkNow ? 1 : 0);
  const stillnessBlendRef = useRef<number>(dramaticStillness ? 1 : 0);

  // Action choreography clocks & damped current values (freeze cleanly on pause)
  const trackedPoseRef = useRef<BodePose>(activePose);
  const poseElapsedSecRef = useRef<number>(0);
  const trackedPourPhaseRef = useRef<BodePourChoreographyPhase>(pourPhase);
  const pourPhaseElapsedSecRef = useRef<number>(0);
  const currentActionRef = useRef({ ...NEUTRAL_ACTION_MOTION });

  const optsRef = useRef({
    paused,
    reducedMotion,
    canBlinkNow,
    isContemplative,
    dramaticStillness,
    suppressHeavySigh: effectiveSuppressSigh,
    isDistantWideHall,
    activePose,
    pourPhase,
    pourPhaseDurationSec: Math.max(0.15, pourPhaseDurationMs / 1000),
    isSilentPour009,
  });

  optsRef.current = {
    paused,
    reducedMotion,
    canBlinkNow,
    isContemplative,
    dramaticStillness,
    suppressHeavySigh: effectiveSuppressSigh,
    isDistantWideHall,
    activePose,
    pourPhase,
    pourPhaseDurationSec: Math.max(0.15, pourPhaseDurationMs / 1000),
    isSilentPour009,
  };

  useEffect(() => {
    preloadBodeSpritesOnce();
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setVitality(computeBodeVitalityFrame(0, { reducedMotion: true }));
      setActionMotion(NEUTRAL_ACTION_MOTION);
      currentActionRef.current = { ...NEUTRAL_ACTION_MOTION };
      return;
    }

    let rafId = 0;
    let lastNow = performance.now();
    let lastEmitNow = 0;

    const tick = (now: number) => {
      const o = optsRef.current;
      // Pause hygiene: emit zero React state updates while paused, keeping clock anchored for seamless resume
      if (o.paused) {
        lastNow = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (o.activePose !== trackedPoseRef.current) {
        trackedPoseRef.current = o.activePose;
        poseElapsedSecRef.current = 0;
      }
      if (o.pourPhase !== trackedPourPhaseRef.current) {
        trackedPourPhaseRef.current = o.pourPhase;
        pourPhaseElapsedSecRef.current = 0;
      }

      elapsedSecRef.current += dt;
      poseElapsedSecRef.current += dt;
      pourPhaseElapsedSecRef.current += dt;

      heavySighBlendRef.current = stepDampedScalar(
        heavySighBlendRef.current,
        o.suppressHeavySigh ? 0 : 1,
        dt,
        0.38
      );
      blinkBlendRef.current = stepDampedScalar(
        blinkBlendRef.current,
        o.canBlinkNow ? 1 : 0,
        dt,
        0.2
      );
      stillnessBlendRef.current = stepDampedScalar(
        stillnessBlendRef.current,
        o.dramaticStillness ? 1 : 0,
        dt,
        0.48
      );

      const targetAction = o.isDistantWideHall
        ? NEUTRAL_ACTION_MOTION
        : computeBodeActionMotion({
            pose: o.activePose,
            poseElapsedSec: poseElapsedSecRef.current,
            pourPhase: o.pourPhase,
            pourPhaseElapsedSec: pourPhaseElapsedSecRef.current,
            pourPhaseDurationSec: o.pourPhaseDurationSec,
            isSilentPour009: o.isSilentPour009,
            reducedMotion: false,
          });

      const isActiveGesture =
        o.pourPhase !== 'idle' ||
        o.activePose === 'servir_cafe' ||
        o.activePose === 'direcionar_porta' ||
        o.activePose === 'empurrar_xicara' ||
        o.activePose === 'beber';
      const tau = isActiveGesture ? 0.14 : 0.24;

      currentActionRef.current = {
        dx: stepDampedScalar(currentActionRef.current.dx, targetAction.dx, dt, tau),
        dy: stepDampedScalar(currentActionRef.current.dy, targetAction.dy, dt, tau),
        rotateDeg: stepDampedScalar(currentActionRef.current.rotateDeg, targetAction.rotateDeg, dt, tau),
        scale: stepDampedScalar(currentActionRef.current.scale, targetAction.scale, dt, tau),
      };

      const frame = computeBodeVitalityFrame(elapsedSecRef.current, {
        reducedMotion: false,
        canBlink: o.canBlinkNow,
        blinkBlend: blinkBlendRef.current,
        isContemplative: o.isContemplative,
        dramaticStillness: o.dramaticStillness,
        stillnessBlend: stillnessBlendRef.current,
        suppressHeavySigh: o.suppressHeavySigh,
        heavySighBlend: heavySighBlendRef.current,
        postureSettleY: 0,
      });

      if (
        !o.isDistantWideHall &&
        !o.suppressHeavySigh &&
        !o.dramaticStillness &&
        frame.sighIndex > lastSighIndexRef.current
      ) {
        lastSighIndexRef.current = frame.sighIndex;
        cafeAudio.playBodeHeavyBreath(o.isContemplative ? 1.0 : 0.78);
      }

      const act = currentActionRef.current;
      const actionActiveNow =
        Math.abs(act.dx) > 0.04 ||
        Math.abs(act.dy) > 0.04 ||
        Math.abs(act.rotateDeg) > 0.015 ||
        Math.abs(act.scale - 1) > 0.0004 ||
        o.pourPhase !== 'idle' ||
        o.activePose === 'direcionar_porta';
      const highPriorityMotion =
        actionActiveNow || frame.blinkOpacity > 0.01 || frame.exhaleMistOpacity > 0.01;
      const emitIntervalMs = actionActiveNow ? 16 : 32;

      if (highPriorityMotion || now - lastEmitNow >= emitIntervalMs) {
        lastEmitNow = now;
        setVitality(frame);
        setActionMotion({
          dx: Number(act.dx.toFixed(2)),
          dy: Number(act.dy.toFixed(2)),
          rotateDeg: Number(act.rotateDeg.toFixed(3)),
          scale: Number(act.scale.toFixed(4)),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  const combinedX = actionMotion.dx;
  const combinedY = Number((vitality.breathY + actionMotion.dy).toFixed(2));
  const combinedScaleX = Number((vitality.breathScaleX * actionMotion.scale).toFixed(4));
  const combinedScaleY = Number((vitality.breathScaleY * actionMotion.scale).toFixed(4));
  const combinedRotate = Number((vitality.breathTiltDeg + actionMotion.rotateDeg).toFixed(3));

  const vitalityTransformCss = reducedMotion
    ? 'translate3d(0px, 0px, 0px)'
    : `translate3d(${combinedX}px, ${combinedY}px, 0px) scale(${combinedScaleX}, ${combinedScaleY}) rotate(${combinedRotate}deg)`;

  return { vitality, vitalityTransformCss, canBlinkNow };
}

type BufferSlotId = 'a' | 'b';

interface PingPongCrossfadeState {
  slotSrc: Record<BufferSlotId, string | null>;
  slotOpacity: Record<BufferSlotId, number>;
  slotZ: Record<BufferSlotId, number>;
  slotTransition: Record<BufferSlotId, string>;
  activeSlot: BufferSlotId;
  isFading: boolean;
}

/**
 * Shared synchronized double-buffer crossfade state governing BOTH `LivingBodeBody` and
 * `LivingBodeForeground` from one single temporal progression (Part II — Item 9).
 */
export interface SynchronizedBodeCrossfadeState {
  body: PingPongCrossfadeState;
  foreground: PingPongCrossfadeState;
  activeSlot: BufferSlotId;
  isFading: boolean;
  durationMs: number;
}

export function createInitialSynchronizedBodeCrossfadeState(
  bodySrc: string | null,
  frontSrc: string | null,
  durationMs = 720
): SynchronizedBodeCrossfadeState {
  const mkLayer = (src: string | null): PingPongCrossfadeState => ({
    slotSrc: { a: src, b: null },
    slotOpacity: { a: src ? 1 : 0, b: 0 },
    slotZ: { a: 2, b: 1 },
    slotTransition: { a: 'none', b: 'none' },
    activeSlot: 'a',
    isFading: false,
  });
  return {
    body: mkLayer(bodySrc),
    foreground: mkLayer(frontSrc),
    activeSlot: 'a',
    isFading: false,
    durationMs,
  };
}

export function buildSynchronizedCrossfadePrepareState(
  prev: SynchronizedBodeCrossfadeState,
  nextBodySrc: string | null,
  nextFrontSrc: string | null,
  durationMs = prev.durationMs
): SynchronizedBodeCrossfadeState {
  const outSlot = prev.activeSlot;
  const inSlot: BufferSlotId = outSlot === 'a' ? 'b' : 'a';
  const curBodySrc = prev.body.slotSrc[outSlot];
  const curFrontSrc = prev.foreground.slotSrc[outSlot];

  const mkPrepared = (curSrc: string | null, nextSrc: string | null): PingPongCrossfadeState => ({
    slotSrc: { [outSlot]: curSrc, [inSlot]: nextSrc } as Record<BufferSlotId, string | null>,
    slotOpacity: { [outSlot]: curSrc ? 1 : 0, [inSlot]: 0 } as Record<BufferSlotId, number>,
    slotZ: { [outSlot]: 1, [inSlot]: 2 } as Record<BufferSlotId, number>,
    slotTransition: { a: 'none', b: 'none' },
    activeSlot: outSlot,
    isFading: true,
  });

  return {
    body: mkPrepared(curBodySrc, nextBodySrc),
    foreground: mkPrepared(curFrontSrc, nextFrontSrc),
    activeSlot: outSlot,
    isFading: true,
    durationMs,
  };
}

export function buildSynchronizedCrossfadeCommitState(
  prepared: SynchronizedBodeCrossfadeState,
  durationMs = prepared.durationMs
): SynchronizedBodeCrossfadeState {
  const outSlot = prepared.activeSlot;
  const inSlot: BufferSlotId = outSlot === 'a' ? 'b' : 'a';
  const inFadeMs = Math.round(durationMs * 0.88);
  const outDelayMs = Math.round(durationMs * 0.24);
  const outFadeMs = Math.round(durationMs * 0.76);

  const sharedTransition = {
    [inSlot]: `opacity ${inFadeMs}ms cubic-bezier(0.25, 0.1, 0.25, 1)`,
    [outSlot]: `opacity ${outFadeMs}ms cubic-bezier(0.4, 0, 0.2, 1) ${outDelayMs}ms`,
  } as Record<BufferSlotId, string>;

  const mkCommitted = (layer: PingPongCrossfadeState): PingPongCrossfadeState => ({
    slotSrc: { ...layer.slotSrc },
    slotOpacity: {
      [outSlot]: 0,
      [inSlot]: layer.slotSrc[inSlot] ? 1 : 0,
    } as Record<BufferSlotId, number>,
    slotZ: { [outSlot]: 1, [inSlot]: 2 } as Record<BufferSlotId, number>,
    slotTransition: { ...sharedTransition },
    activeSlot: inSlot,
    isFading: true,
  });

  return {
    body: mkCommitted(prepared.body),
    foreground: mkCommitted(prepared.foreground),
    activeSlot: inSlot,
    isFading: true,
    durationMs,
  };
}

export function buildSynchronizedCrossfadeSettleState(
  committed: SynchronizedBodeCrossfadeState
): SynchronizedBodeCrossfadeState {
  const keepSlot = committed.activeSlot;
  const oldSlot: BufferSlotId = keepSlot === 'a' ? 'b' : 'a';
  const settleLayer = (layer: PingPongCrossfadeState): PingPongCrossfadeState => ({
    slotSrc: {
      [keepSlot]: layer.slotSrc[keepSlot],
      [oldSlot]: null,
    } as Record<BufferSlotId, string | null>,
    slotOpacity: {
      [keepSlot]: layer.slotSrc[keepSlot] ? 1 : 0,
      [oldSlot]: 0,
    } as Record<BufferSlotId, number>,
    slotZ: { [keepSlot]: 2, [oldSlot]: 1 } as Record<BufferSlotId, number>,
    slotTransition: { a: 'none', b: 'none' },
    activeSlot: keepSlot,
    isFading: false,
  });

  return {
    body: settleLayer(committed.body),
    foreground: settleLayer(committed.foreground),
    activeSlot: keepSlot,
    isFading: false,
    durationMs: committed.durationMs,
  };
}

/**
 * Paired GPU-decoded ping-pong crossfade for O Bode's body and foreground table-crossing layers.
 * Decodes BOTH incoming images before initiating the dissolve and commits both layers in one
 * atomic React state transition so body and hands never drift onto different poses.
 */
export function useSynchronizedBodeCrossfade(
  bodySrc: string | null,
  frontSrc: string | null,
  reducedMotion: boolean,
  durationMs = 720
): SynchronizedBodeCrossfadeState {
  const [state, setState] = useState<SynchronizedBodeCrossfadeState>(() =>
    createInitialSynchronizedBodeCrossfadeState(bodySrc, frontSrc, durationMs)
  );

  const displayedRef = useRef<{ body: string | null; front: string | null }>({
    body: bodySrc,
    front: frontSrc,
  });
  const latestStateRef = useRef<SynchronizedBodeCrossfadeState>(state);
  latestStateRef.current = state;
  const reqIdRef = useRef<number>(0);

  useEffect(() => {
    if (bodySrc === displayedRef.current.body && frontSrc === displayedRef.current.front) {
      return;
    }

    reqIdRef.current += 1;
    const reqId = reqIdRef.current;

    if (reducedMotion || (!bodySrc && !frontSrc) || !displayedRef.current.body) {
      displayedRef.current = { body: bodySrc, front: frontSrc };
      const slot = latestStateRef.current.activeSlot;
      const other: BufferSlotId = slot === 'a' ? 'b' : 'a';
      const mkImmediate = (src: string | null): PingPongCrossfadeState => ({
        slotSrc: { [slot]: src, [other]: null } as Record<BufferSlotId, string | null>,
        slotOpacity: { [slot]: src ? 1 : 0, [other]: 0 } as Record<BufferSlotId, number>,
        slotZ: { [slot]: 2, [other]: 1 } as Record<BufferSlotId, number>,
        slotTransition: { a: 'none', b: 'none' },
        activeSlot: slot,
        isFading: false,
      });
      setState({
        body: mkImmediate(bodySrc),
        foreground: mkImmediate(frontSrc),
        activeSlot: slot,
        isFading: false,
        durationMs,
      });
      return;
    }

    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let cancelCleanup: (() => void) | null = null;

    const decodeTasks: Array<Promise<void>> = [];
    if (bodySrc) decodeTasks.push(ensureImageDecoded(bodySrc));
    if (frontSrc) decodeTasks.push(ensureImageDecoded(frontSrc));

    void Promise.all(decodeTasks).then(() => {
      if (cancelled || reqIdRef.current !== reqId) return;

      const prepared = buildSynchronizedCrossfadePrepareState(
        latestStateRef.current,
        bodySrc,
        frontSrc,
        durationMs
      );
      setState(prepared);

      raf1 = requestAnimationFrame(() => {
        if (cancelled || reqIdRef.current !== reqId) return;
        raf2 = requestAnimationFrame(() => {
          if (cancelled || reqIdRef.current !== reqId) return;
          displayedRef.current = { body: bodySrc, front: frontSrc };
          const committed = buildSynchronizedCrossfadeCommitState(prepared, durationMs);
          setState(committed);

          cancelCleanup = experienceClock.setTimeout(() => {
            if (cancelled || reqIdRef.current !== reqId) return;
            setState((prev) => buildSynchronizedCrossfadeSettleState(prev));
          }, durationMs + 60);
        });
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      cancelCleanup?.();
    };
  }, [bodySrc, frontSrc, reducedMotion, durationMs]);

  return state;
}

/**
 * Standalone permanent ping-pong double-buffer crossfade (`slot-a` & `slot-b` NEVER unmount or change key).
 * Used as fallback when `LivingBodeBody` or `LivingBodeForeground` is mounted without a parent `syncedCrossfade`.
 */
function usePingPongCrossfade(
  src: string | null,
  reducedMotion: boolean,
  durationMs = 680,
  disabled = false
): PingPongCrossfadeState {
  const [state, setState] = useState<PingPongCrossfadeState>(() => ({
    slotSrc: { a: src, b: null },
    slotOpacity: { a: src ? 1 : 0, b: 0 },
    slotZ: { a: 2, b: 1 },
    slotTransition: { a: 'none', b: 'none' },
    activeSlot: 'a',
    isFading: false,
  }));

  const displayedSrcRef = useRef<string | null>(src);
  const activeSlotRef = useRef<BufferSlotId>('a');
  const reqIdRef = useRef<number>(0);

  useEffect(() => {
    if (disabled) return;
    if (src === displayedSrcRef.current) return;

    reqIdRef.current += 1;
    const reqId = reqIdRef.current;

    if (reducedMotion || !src || !displayedSrcRef.current) {
      const slot = activeSlotRef.current;
      const other: BufferSlotId = slot === 'a' ? 'b' : 'a';
      displayedSrcRef.current = src;
      setState({
        slotSrc: { [slot]: src, [other]: null } as Record<BufferSlotId, string | null>,
        slotOpacity: { [slot]: src ? 1 : 0, [other]: 0 } as Record<BufferSlotId, number>,
        slotZ: { [slot]: 2, [other]: 1 } as Record<BufferSlotId, number>,
        slotTransition: { a: 'none', b: 'none' },
        activeSlot: slot,
        isFading: false,
      });
      return;
    }

    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let cancelCleanup: (() => void) | null = null;

    void ensureImageDecoded(src).then(() => {
      if (cancelled || reqIdRef.current !== reqId) return;

      const outSlot = activeSlotRef.current;
      const inSlot: BufferSlotId = outSlot === 'a' ? 'b' : 'a';
      const outSrc = displayedSrcRef.current;

      setState({
        slotSrc: { [outSlot]: outSrc, [inSlot]: src } as Record<BufferSlotId, string | null>,
        slotOpacity: { [outSlot]: 1, [inSlot]: 0 } as Record<BufferSlotId, number>,
        slotZ: { [outSlot]: 1, [inSlot]: 2 } as Record<BufferSlotId, number>,
        slotTransition: { a: 'none', b: 'none' },
        activeSlot: outSlot,
        isFading: true,
      });

      raf1 = requestAnimationFrame(() => {
        if (cancelled || reqIdRef.current !== reqId) return;
        raf2 = requestAnimationFrame(() => {
          if (cancelled || reqIdRef.current !== reqId) return;
          displayedSrcRef.current = src;
          activeSlotRef.current = inSlot;

          const inFadeMs = Math.round(durationMs * 0.88);
          const outDelayMs = Math.round(durationMs * 0.24);
          const outFadeMs = Math.round(durationMs * 0.76);

          setState({
            slotSrc: { [outSlot]: outSrc, [inSlot]: src } as Record<BufferSlotId, string | null>,
            slotOpacity: { [outSlot]: 0, [inSlot]: 1 } as Record<BufferSlotId, number>,
            slotZ: { [outSlot]: 1, [inSlot]: 2 } as Record<BufferSlotId, number>,
            slotTransition: {
              [inSlot]: `opacity ${inFadeMs}ms cubic-bezier(0.25, 0.1, 0.25, 1)`,
              [outSlot]: `opacity ${outFadeMs}ms cubic-bezier(0.4, 0, 0.2, 1) ${outDelayMs}ms`,
            } as Record<BufferSlotId, string>,
            activeSlot: inSlot,
            isFading: true,
          });

          cancelCleanup = experienceClock.setTimeout(() => {
            if (cancelled || reqIdRef.current !== reqId) return;
            setState((prev) => ({
              ...prev,
              slotTransition: { a: 'none', b: 'none' },
              isFading: false,
            }));
          }, durationMs + 60);
        });
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      cancelCleanup?.();
    };
  }, [src, reducedMotion, durationMs, disabled]);

  return state;
}

interface LivingBodeBodyProps {
  spriteSrc: string;
  alt: string;
  vitality: BodeVitalityFrame;
  vitalityTransformCss: string;
  canBlinkNow: boolean;
  poseTransformCss: string;
  poseTransitionCss?: string;
  imgClassName?: string;
  filterCss?: string;
  maskCss?: string;
  reducedMotion: boolean;
  isDistantWideHall?: boolean;
  /** Shorter dissolve strictly for physical pouring synchronization */
  isUrgentAction?: boolean;
  /** Optional parent-owned synchronized crossfade state locking body & foreground temporal progression */
  syncedCrossfade?: PingPongCrossfadeState;
}

/**
 * Renders O Bode's main seated or standing body with:
 * - Permanent ping-pong double-buffer GPU crossfade (never unmounts visible <img>, zero flicker)
 * - Continuous calm breathing + periodic heavy sighs ("ar mais pesado")
 * - Seamless frontal closed-eyelid blink & heavy-sigh overlay
 * - Delicate warm exhale mist wisp drifting from his muzzle on heavy breaths
 */
export const LivingBodeBody: React.FC<LivingBodeBodyProps> = ({
  spriteSrc,
  alt,
  vitality,
  vitalityTransformCss,
  canBlinkNow,
  poseTransformCss,
  poseTransitionCss,
  imgClassName = '',
  filterCss,
  maskCss,
  reducedMotion,
  isDistantWideHall = false,
  isUrgentAction = false,
  syncedCrossfade,
}) => {
  const fallbackCrossfade = usePingPongCrossfade(
    spriteSrc,
    reducedMotion,
    isUrgentAction ? 460 : 720,
    Boolean(syncedCrossfade)
  );
  const crossfade = syncedCrossfade ?? fallbackCrossfade;
  const mistP = vitality.exhaleMistProgress;
  const mistOp = !reducedMotion && !isDistantWideHall ? vitality.exhaleMistOpacity : 0;

  const baseMoveTransition = reducedMotion
    ? 'none'
    : poseTransitionCss ?? 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease-out';

  const combineTransition = (opacityTransition: string): string => {
    if (reducedMotion) return 'none';
    if (!opacityTransition || opacityTransition === 'none') return baseMoveTransition;
    if (!baseMoveTransition || baseMoveTransition === 'none') return opacityTransition;
    return `${baseMoveTransition}, ${opacityTransition}`;
  };

  return (
    <div
      data-bode-heavy-sigh={vitality.isHeavySigh ? vitality.sighPhase : 'none'}
      data-bode-blink={vitality.blinkOpacity > 0.35 ? 'closed' : 'open'}
      data-bode-crossfade={crossfade.isFading ? 'fading' : 'idle'}
      data-bode-active-slot={crossfade.activeSlot}
      className="relative h-full w-full flex items-end justify-center"
      style={{
        transformOrigin: '50% 94%',
        transform: vitalityTransformCss,
        willChange: reducedMotion ? undefined : 'transform',
      }}
    >
      {/* Permanent double-buffer Slot A */}
      {crossfade.slotSrc.a && (
        <img
          key="bode-body-slot-a"
          src={crossfade.slotSrc.a}
          alt={crossfade.activeSlot === 'a' ? alt : ''}
          aria-hidden={crossfade.activeSlot === 'a' ? undefined : true}
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${imgClassName}`}
          style={{
            zIndex: crossfade.slotZ.a,
            opacity: crossfade.slotOpacity.a,
            transform: poseTransformCss,
            filter: filterCss,
            maskImage: maskCss,
            WebkitMaskImage: maskCss,
            transition: combineTransition(crossfade.slotTransition.a),
          }}
        />
      )}

      {/* Permanent double-buffer Slot B */}
      {crossfade.slotSrc.b && (
        <img
          key="bode-body-slot-b"
          src={crossfade.slotSrc.b}
          alt={crossfade.activeSlot === 'b' ? alt : ''}
          aria-hidden={crossfade.activeSlot === 'b' ? undefined : true}
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${imgClassName}`}
          style={{
            zIndex: crossfade.slotZ.b,
            opacity: crossfade.slotOpacity.b,
            transform: poseTransformCss,
            filter: filterCss,
            maskImage: maskCss,
            WebkitMaskImage: maskCss,
            transition: combineTransition(crossfade.slotTransition.b),
          }}
        />
      )}

      {/* Seamless frontal closed-eyelid overlay for natural sporadic blinks & heavy-sigh serenity */}
      {canBlinkNow && !reducedMotion && vitality.blinkOpacity > 0.01 && (
        <img
          src={ASSETS.bodeSentadoOlhosPiscando}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            zIndex: 4,
            transform: poseTransformCss,
            filter: filterCss,
            opacity: vitality.blinkOpacity,
            transition: baseMoveTransition,
          }}
        />
      )}

      {/* Delicate warm heavy-breath vapor drifting softly from Bode's muzzle into the chilly café air */}
      {mistOp > 0.01 && (
        <svg
          aria-hidden="true"
          data-testid="bode-heavy-exhale-mist"
          viewBox="0 0 220 140"
          className="pointer-events-none absolute overflow-visible"
          style={{
            zIndex: 5,
            left: '50%',
            top: '39.5%',
            width: '188px',
            height: '120px',
            transform: `translate(-50%, 0) ${poseTransformCss}`,
            opacity: mistOp * 0.42,
            filter: 'blur(3.2px)',
          }}
        >
          <defs>
            <radialGradient id="bodeBreathPlume" cx="50%" cy="35%" r="55%">
              <stop offset="0%" stopColor="#EADBC2" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#D8C2A2" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#D8C2A2" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse
            cx={97 - mistP * 24}
            cy={24 + mistP * 44}
            rx={14 + mistP * 24}
            ry={10 + mistP * 19}
            fill="url(#bodeBreathPlume)"
            opacity={0.78}
          />
          <ellipse
            cx={123 + mistP * 22}
            cy={24 + mistP * 46}
            rx={14 + mistP * 24}
            ry={10 + mistP * 19}
            fill="url(#bodeBreathPlume)"
            opacity={0.74}
          />
          <ellipse
            cx={110 + Math.sin(mistP * Math.PI) * 6}
            cy={32 + mistP * 56}
            rx={18 + mistP * 32}
            ry={12 + mistP * 22}
            fill="url(#bodeBreathPlume)"
            opacity={0.56}
          />
        </svg>
      )}
    </div>
  );
};

interface LivingBodeForegroundProps {
  frontLayerSrc: string | null;
  vitalityTransformCss: string;
  poseTransformCss: string;
  poseTransitionCss?: string;
  imgClassName?: string;
  filterCss?: string;
  reducedMotion: boolean;
  isUrgentAction?: boolean;
  /** Optional parent-owned synchronized crossfade state locking foreground & body temporal progression */
  syncedCrossfade?: PingPongCrossfadeState;
}

/**
 * Renders the pixel-locked table-crossing foreground hand layer (`*_frente.webp`)
 * sharing the exact same synchronized ping-pong double-buffer crossfade and calm vitality
 * transform as `LivingBodeBody`.
 */
export const LivingBodeForeground: React.FC<LivingBodeForegroundProps> = ({
  frontLayerSrc,
  vitalityTransformCss,
  poseTransformCss,
  poseTransitionCss,
  imgClassName = '',
  filterCss,
  reducedMotion,
  isUrgentAction = false,
  syncedCrossfade,
}) => {
  const fallbackCrossfade = usePingPongCrossfade(
    frontLayerSrc,
    reducedMotion,
    isUrgentAction ? 460 : 720,
    Boolean(syncedCrossfade)
  );
  const crossfade = syncedCrossfade ?? fallbackCrossfade;

  const baseMoveTransition = reducedMotion
    ? 'none'
    : poseTransitionCss ?? 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease-out';

  const combineTransition = (opacityTransition: string): string => {
    if (reducedMotion) return 'none';
    if (!opacityTransition || opacityTransition === 'none') return baseMoveTransition;
    if (!baseMoveTransition || baseMoveTransition === 'none') return opacityTransition;
    return `${baseMoveTransition}, ${opacityTransition}`;
  };

  return (
    <div
      data-bode-fg-crossfade={crossfade.isFading ? 'fading' : 'idle'}
      data-bode-active-slot={crossfade.activeSlot}
      className="relative h-full w-full flex items-end justify-center"
      style={{
        transformOrigin: '50% 94%',
        transform: vitalityTransformCss,
        willChange: reducedMotion ? undefined : 'transform',
      }}
    >
      {crossfade.slotSrc.a && (
        <img
          key="bode-fg-slot-a"
          src={crossfade.slotSrc.a}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${imgClassName}`}
          style={{
            zIndex: crossfade.slotZ.a,
            opacity: crossfade.slotOpacity.a,
            transform: poseTransformCss,
            filter: filterCss,
            transition: combineTransition(crossfade.slotTransition.a),
          }}
        />
      )}
      {crossfade.slotSrc.b && (
        <img
          key="bode-fg-slot-b"
          src={crossfade.slotSrc.b}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${imgClassName}`}
          style={{
            zIndex: crossfade.slotZ.b,
            opacity: crossfade.slotOpacity.b,
            transform: poseTransformCss,
            filter: filterCss,
            transition: combineTransition(crossfade.slotTransition.b),
          }}
        />
      )}
    </div>
  );
};

export interface AnimatedPourStreamProps {
  arc: DynamicPourArcGeometry;
  pourPhase: BodePourChoreographyPhase;
  durationMs: number;
  paused: boolean;
  reducedMotion: boolean;
  testId: string;
}

/**
 * Fluid 60fps dark-coffee pour animation:
 * - Falling entry (0..220ms): dark coffee arc physically drops from the spout into the cup meniscus
 * - Living flow: moving warm specular shimmer ribbon + expanding concentric coffee ripples inside the cup
 * - Clean pinch-off (last 210ms): stream detaches smoothly from the spout down into the cup as Bode lifts the kettle
 * - Freezes cleanly when `paused` and stays crisp/static when `reducedMotion` is active.
 */
export const AnimatedPourStream: React.FC<AnimatedPourStreamProps> = ({
  arc,
  pourPhase,
  durationMs,
  paused,
  reducedMotion,
  testId,
}) => {
  const [elapsedMs, setElapsedMs] = useState<number>(reducedMotion ? durationMs * 0.5 : 0);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (reducedMotion) {
      setElapsedMs(durationMs * 0.5);
      return;
    }
    setElapsedMs(0);
    let rafId = 0;
    let lastNow = performance.now();
    let accMs = 0;

    const tick = (now: number) => {
      const dtMs = pausedRef.current ? 0 : Math.min(50, Math.max(0, now - lastNow));
      lastNow = now;
      if (!pausedRef.current) {
        accMs = Math.min(durationMs, accMs + dtMs);
        setElapsedMs(accMs);
      }
      if (accMs < durationMs) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, reducedMotion, arc.pathD]);

  const entryMs = 220;
  const tailMs = 210;
  const headU = reducedMotion ? 1 : Math.min(1, elapsedMs / entryMs);
  const headEased = 1 - Math.pow(1 - headU, 2.4);
  const tailStartMs = Math.max(entryMs, durationMs - tailMs);
  const tailU = reducedMotion ? 0 : Math.max(0, Math.min(1, (elapsedMs - tailStartMs) / tailMs));
  const tailEased = tailU * tailU;

  // Visible segment along pathLength=100: from `tailPct` down to `headPct`
  const headPct = headEased * 100;
  const tailPct = tailEased * 100;
  const visibleLen = Math.max(0.5, headPct - tailPct);
  const dashArray = `${visibleLen.toFixed(1)} 120`;
  const dashOffset = (-tailPct).toFixed(1);

  // Subtle living thickness breath during steady flow, tapering gently on entry and pinch-off
  const flowPulse = reducedMotion ? 1 : 0.94 + Math.sin(elapsedMs * 0.022) * 0.06;
  const pinchFactor = 1 - tailEased * 0.55;
  const streamWidth = (6.3 * flowPulse * pinchFactor).toFixed(2);
  const shimmerOffset = reducedMotion ? 0 : -((elapsedMs * 0.16) % 28);

  // Cup meniscus impact ripples bloom once the falling coffee reaches the cup surface
  const impactStrength = Math.max(0, Math.min(1, (headEased - 0.82) / 0.18)) * (1 - tailEased * 0.72);
  const ripplePhaseA = (elapsedMs * 0.0022) % 1;
  const ripplePhaseB = (elapsedMs * 0.0022 + 0.5) % 1;

  return (
    <div
      data-testid={testId}
      data-pour-phase={pourPhase}
      aria-hidden="true"
      className="pointer-events-none absolute z-[24] overflow-visible"
      style={{
        left: `${arc.left}px`,
        top: `${arc.top}px`,
        width: `${arc.width}px`,
        height: `${arc.height}px`,
      }}
    >
      <svg
        viewBox={`0 0 ${arc.width} ${arc.height}`}
        className="w-full h-full overflow-visible"
        fill="none"
      >
        {/* Main glossy obsidian-espresso liquid arc */}
        <path
          d={arc.pathD}
          pathLength={100}
          stroke="#261006"
          strokeWidth={streamWidth}
          strokeLinecap="round"
          strokeDasharray={dashArray}
          strokeDashoffset={dashOffset}
          opacity="0.95"
        />
        {/* Warm copper-amber reflected light along the pour */}
        <path
          d={arc.highlightPathD}
          pathLength={100}
          stroke="#b98148"
          strokeWidth={(1.85 * pinchFactor).toFixed(2)}
          strokeLinecap="round"
          strokeDasharray={dashArray}
          strokeDashoffset={dashOffset}
          opacity="0.72"
        />
        {/* Traveling downward liquid glint */}
        {!reducedMotion && impactStrength > 0.25 && (
          <path
            d={arc.highlightPathD}
            pathLength={100}
            stroke="#e8c391"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray="10 18"
            strokeDashoffset={shimmerOffset.toFixed(1)}
            opacity={(0.46 * impactStrength).toFixed(2)}
          />
        )}
        {/* Cup meniscus impact pool & expanding concentric crema ripples */}
        {impactStrength > 0.02 && (
          <>
            <ellipse
              cx={arc.endX}
              cy={arc.endY}
              rx={(6.5 + Math.sin(elapsedMs * 0.025) * 0.9).toFixed(1)}
              ry="2.4"
              fill="#8f5d32"
              opacity={(0.56 * impactStrength).toFixed(2)}
            />
            {!reducedMotion && (
              <>
                <ellipse
                  cx={arc.endX}
                  cy={arc.endY}
                  rx={(6 + ripplePhaseA * 14).toFixed(1)}
                  ry={(2 + ripplePhaseA * 4.5).toFixed(1)}
                  stroke="#c7955c"
                  strokeWidth="1.1"
                  opacity={((1 - ripplePhaseA) * 0.45 * impactStrength).toFixed(2)}
                />
                <ellipse
                  cx={arc.endX}
                  cy={arc.endY}
                  rx={(6 + ripplePhaseB * 14).toFixed(1)}
                  ry={(2 + ripplePhaseB * 4.5).toFixed(1)}
                  stroke="#a46e3c"
                  strokeWidth="1"
                  opacity={((1 - ripplePhaseB) * 0.36 * impactStrength).toFixed(2)}
                />
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
};

