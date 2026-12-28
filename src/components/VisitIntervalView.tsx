import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, Pause } from 'lucide-react';
import { ASSETS, resolveBodePoseAsset } from '../game/assets';
import { cafeAudio, resolveDepartureStageAcoustics } from '../game/audio';
import {
  collectNewlyTriggeredDepartureCues,
  createDeparture002Snapshot,
  createDeparture003Snapshot,
  createDeparture006Snapshot,
  createDeparture015Snapshot,
  DepartureRouteStageBackdropKey,
  evaluateDeparture002Timeline,
  evaluateDeparture003Timeline,
  evaluateDeparture015Timeline,
  evaluateDepartureCameraFraming,
  evaluateDepartureExitRoute,
  isMaterializedDepartureEpisode,
  resolveDepartureBackdropArchitecture,
} from '../game/departureStaging';
import { getEpisodeImplementationStatus } from '../game/dramaturgia';
import { experienceClock } from '../game/experienceClock';
import {
  BODE_ACTING_ANATOMY_SPEC,
  BodeActingHandPose,
  computeBodeArticulatedElbow,
  computeCup002ClothSolidComposite,
  computeCup002ClothStainState,
  computeCup006CrackLayers,
  computeSolidPorcelainComposite,
  SPOON_002_MATERIAL_PLATE,
} from '../game/materialArtSpec';
import {
  CUP006_CRACK_GEOMETRY,
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolveRecurringAdultChairStageLayout,
} from '../game/progressiveHintsHelpers';
import {
  getVisitDepartureScript,
  resolveMorningDepartureStaging,
  resolveVisitIntervalStage,
} from '../game/visitLifecycle';
import { WorldState } from '../game/types';
import { projectCoverRect } from '../utils/coverFrame';
import { SEATED_BODE_STAGE_RECT, TABLE_TOP_Y } from './encounter/encounterStageAssets';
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

const DESIGN_WIDTH = 1600;
const DESIGN_HEIGHT = 900;

const ROUTE_STAGE_BACKDROP_ASSETS: Record<DepartureRouteStageBackdropKey, string> = {
  poraoDegraus016: ASSETS.poraoDegraus016,
  porao: ASSETS.porao,
  sala: ASSETS.sala,
  portaBaixaAnimal011: ASSETS.portaBaixaAnimal011,
  ruaChuvosa: ASSETS.ruaChuvosa,
};

/**
 * Part IV (Items 15–19): Oil-painted articulated Bode arm extending continuously from his true
 * seated (`bode_sentado_atuacao_base.webp`) or standing (`bode_em_pe_atuacao_base.webp`) shoulder
 * socket using `bode_manga_articulada.webp` and `bode_mao_aproximacao/preensao/repouso.webp`.
 * Preserves shoulder/elbow/wrist/hand kinematic continuity while rendering real pictorial brushwork.
 */
const BodeArticulatedReachArm: React.FC<{
  shoulderX: number;
  shoulderY: number;
  handX: number;
  handY: number;
  rotateDeg?: number;
  handPose?: BodeActingHandPose;
  opacity: number;
  testId: string;
}> = ({
  shoulderX,
  shoulderY,
  handX,
  handY,
  rotateDeg = 0,
  handPose = 'grasp',
  opacity,
  testId,
}) => {
  if (opacity <= 0.01) return null;

  const dx = handX - shoulderX;
  const dy = handY - shoulderY;
  const dist = Math.max(44, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;

  const handLengthPx = handPose === 'grasp' ? 72 : 76;
  const handHeightPx = handPose === 'grasp' ? 38 : 34;
  const wristPullback = handLengthPx * 0.62;
  const wristX = handX - ux * wristPullback;
  const wristY = handY - uy * wristPullback;

  // V43 Item 8: Two-segment anatomical elbow IK (upper arm + forearm/cuff) preventing excessive sleeve stretching
  const elbowIK = computeBodeArticulatedElbow({
    shoulder: { x: shoulderX, y: shoulderY },
    wrist: { x: wristX, y: wristY },
    upperArmPx: 136,
    forearmPx: 126,
  });

  const upperAngleDeg = elbowIK.upperAngleDeg;
  const forearmAngleDeg = elbowIK.forearmAngleDeg;
  const handAngleDeg = forearmAngleDeg + rotateDeg * 0.22;

  // Keep candlelight highlights on TOP and thumb/palm oriented naturally when reaching viewer-LEFT
  const upperFlipY = Math.abs(upperAngleDeg) > 90 ? -1 : 1;
  const forearmFlipY = Math.abs(forearmAngleDeg) > 90 ? -1 : 1;
  const handFlipY = Math.abs(handAngleDeg) > 90 ? -1 : 1;

  const upperWidth = Math.max(56, elbowIK.upperLengthPx + 24);
  const upperHeight = Math.min(72, Math.max(54, upperWidth * 0.44));
  const forearmWidth = Math.max(56, elbowIK.forearmLengthPx + 24);
  const forearmHeight = Math.min(64, Math.max(46, forearmWidth * 0.42));

  const handSpriteSrc =
    handPose === 'approach'
      ? ASSETS.bodeMaoAproximacao
      : handPose === 'rest'
        ? ASSETS.bodeMaoRepouso
        : ASSETS.bodeMaoPreensao;

  const idSuffix = testId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <svg
      aria-hidden="true"
      data-testid={testId}
      data-pictorial-arm="true"
      data-hand-pose={handPose}
      data-shoulder-x={Math.round(shoulderX)}
      data-shoulder-y={Math.round(shoulderY)}
      data-elbow-x={Math.round(elbowIK.elbowX)}
      data-elbow-y={Math.round(elbowIK.elbowY)}
      data-hand-x={Math.round(handX)}
      data-hand-y={Math.round(handY)}
      data-arm-stretch-ratio={elbowIK.stretchRatio}
      viewBox={`0 0 ${DESIGN_WIDTH} ${DESIGN_HEIGHT}`}
      className="pointer-events-none absolute inset-0 z-[20] h-full w-full overflow-visible"
      style={{
        opacity,
        filter: 'drop-shadow(0 12px 16px rgba(0,0,0,0.78))',
      }}
    >
      <defs>
        {/* Soft feathered shoulder-to-elbow mask in objectBoundingBox space so negative-y image coords are never clipped */}
        <linearGradient id={`bodeUpperFeather-${idSuffix}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="black" />
          <stop offset="14%" stopColor="white" />
          <stop offset="84%" stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </linearGradient>
        <mask
          id={`bodeUpperMask-${idSuffix}`}
          maskUnits="objectBoundingBox"
          maskContentUnits="objectBoundingBox"
          x="0"
          y="0"
          width="1"
          height="1"
        >
          <rect x="0" y="0" width="1" height="1" fill={`url(#bodeUpperFeather-${idSuffix})`} />
        </mask>

        {/* Soft feathered elbow-to-cuff mask preserving wrapped leather cuff at wrist end */}
        <linearGradient id={`bodeForearmFeather-${idSuffix}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="black" />
          <stop offset="16%" stopColor="white" />
          <stop offset="100%" stopColor="white" />
        </linearGradient>
        <mask
          id={`bodeForearmMask-${idSuffix}`}
          maskUnits="objectBoundingBox"
          maskContentUnits="objectBoundingBox"
          x="0"
          y="0"
          width="1"
          height="1"
        >
          <rect x="0" y="0" width="1" height="1" fill={`url(#bodeForearmFeather-${idSuffix})`} />
        </mask>
      </defs>

      {/* Segment 1: Painted coarse dark wool upper sleeve from shoulder socket to elbow joint */}
      <g
        transform={`translate(${shoulderX.toFixed(1)}, ${shoulderY.toFixed(1)}) rotate(${upperAngleDeg.toFixed(1)}) scale(1, ${upperFlipY})`}
      >
        <image
          href={ASSETS.bodeMangaArticulada}
          x={-16}
          y={-upperHeight / 2}
          width={upperWidth + 16}
          height={upperHeight}
          preserveAspectRatio="none"
          mask={`url(#bodeUpperMask-${idSuffix})`}
        />
      </g>

      {/* Segment 2: Painted forearm sleeve & wrapped leather cuff from elbow joint to wrist */}
      <g
        transform={`translate(${elbowIK.elbowX.toFixed(1)}, ${elbowIK.elbowY.toFixed(1)}) rotate(${forearmAngleDeg.toFixed(1)}) scale(1, ${forearmFlipY})`}
      >
        <image
          href={ASSETS.bodeMangaArticulada}
          x={-16}
          y={-forearmHeight / 2}
          width={forearmWidth + 12}
          height={forearmHeight}
          preserveAspectRatio="none"
          mask={`url(#bodeForearmMask-${idSuffix})`}
        />
      </g>

      {/* Segment 3: Painted black-furred clawed goat hand meeting continuously at wrist cuff */}
      <g
        transform={`translate(${wristX.toFixed(1)}, ${wristY.toFixed(1)}) rotate(${handAngleDeg.toFixed(1)}) scale(1, ${handFlipY})`}
      >
        <image
          href={handSpriteSrc}
          x={-10}
          y={-handHeightPx / 2}
          width={handLengthPx}
          height={handHeightPx}
          preserveAspectRatio="xMidYMid meet"
        />
      </g>
    </svg>
  );
};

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
  const mainRef = useRef<HTMLElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const firedGestureCuesRef = useRef<Set<string>>(new Set());
  const firedRouteCuesRef = useRef<Set<string>>(new Set());
  const exitCompletedRef = useRef<boolean>(false);
  const onCompleteFarewellRef = useRef(onCompleteFarewell);
  useEffect(() => {
    onCompleteFarewellRef.current = onCompleteFarewell;
  }, [onCompleteFarewell]);

  const [exitingThroughDoor, setExitingThroughDoor] = useState(false);
  const [doorHovered, setDoorHovered] = useState(false);
  const [gestureElapsedMs, setGestureElapsedMs] = useState(0);
  const [exitRouteElapsedMs, setExitRouteElapsedMs] = useState(0);
  const [backdropAspect, setBackdropAspect] = useState(16 / 9);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : DESIGN_WIDTH,
    height: typeof window !== 'undefined' ? window.innerHeight : DESIGN_HEIGHT,
  }));
  const [stageScale, setStageScale] = useState(() => {
    if (typeof window === 'undefined') return 1;
    return Math.max(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
  });

  const script = getVisitDepartureScript(world);
  const stage = resolveVisitIntervalStage(world.visit);
  const isFarewell = stage === 'farewell';
  const isHome = stage === 'home';
  const staging = resolveMorningDepartureStaging(world);
  const architecture = useMemo(
    () => resolveDepartureBackdropArchitecture(staging.settingKind, staging.backdropKey),
    [staging.settingKind, staging.backdropKey]
  );
  const persistedChairLayout = resolveRecurringAdultChairStageLayout(world);
  const hasUnlockedMedoJar =
    staging.episodeId === '003' ||
    Boolean(world.dramaturgia.medoLabeled || world.encounter003.jarPlacedOnShelf);
  const hasUnlockedAdultChair =
    staging.episodeId === '009' ||
    staging.episodeId === '015' ||
    staging.episodeId === '017' ||
    Boolean(world.dramaturgia.adultChairPlaced);

  // Capture REAL ending positions once per visit departure so objects NEVER snap or reset mid-gesture
  const departureSessionKey = `${stage}:${staging.episodeId}:${world.visit?.visitNumber ?? 1}`;
  const snapshot002 = useMemo(
    () => createDeparture002Snapshot(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departureSessionKey]
  );
  const snapshot003 = useMemo(
    () => createDeparture003Snapshot(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departureSessionKey]
  );
  const snapshot006 = useMemo(
    () => createDeparture006Snapshot(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departureSessionKey]
  );
  const snapshot015 = useMemo(
    () => createDeparture015Snapshot(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departureSessionKey]
  );

  const canOfferBriefPassage =
    !isFarewell &&
    !isHome &&
    Boolean(onBriefPassageNextMorning) &&
    Boolean(script.nextEpisodeId) &&
    getEpisodeImplementationStatus(script.nextEpisodeId!) === 'playable';

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Reset departure timelines cleanly whenever entering a new visit stage/episode
  useEffect(() => {
    setExitingThroughDoor(false);
    setGestureElapsedMs(0);
    setExitRouteElapsedMs(0);
    firedGestureCuesRef.current = new Set();
    firedRouteCuesRef.current = new Set();
    exitCompletedRef.current = false;
  }, [departureSessionKey]);

  useEffect(() => {
    const updateScale = () => {
      const rect = mainRef.current?.getBoundingClientRect();
      const vw = rect && rect.width > 0 ? rect.width : window.innerWidth || DESIGN_WIDTH;
      const vh = rect && rect.height > 0 ? rect.height : window.innerHeight || DESIGN_HEIGHT;
      setViewportSize({ width: vw, height: vh });
      setStageScale(Math.max(vw / DESIGN_WIDTH, vh / DESIGN_HEIGHT));
    };
    updateScale();
    const el = mainRef.current;
    if (el && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Part VII & VIII (Items 26–29, 32): Pause-safe materialized Bode departure clock (002, 003, 015)
  useEffect(() => {
    if (!isFarewell || exitingThroughDoor) return;
    if (!isMaterializedDepartureEpisode(staging.episodeId)) return;

    if (world.reducedMotion) {
      setGestureElapsedMs(99999);
      return;
    }

    const startClockMs = experienceClock.nowMs() - gestureElapsedMs;
    const cancel = experienceClock.setInterval(() => {
      const nextMs = Math.max(0, experienceClock.nowMs() - startClockMs);
      setGestureElapsedMs(nextMs);
    }, 28);

    return () => cancel();
    // Intentionally excludes `paused` and `gestureElapsedMs` so `experienceClock` freezes & resumes seamlessly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFarewell, exitingThroughDoor, staging.episodeId, world.reducedMotion, departureSessionKey]);

  const eval002 = useMemo(
    () => evaluateDeparture002Timeline(snapshot002, gestureElapsedMs, world.reducedMotion),
    [snapshot002, gestureElapsedMs, world.reducedMotion]
  );
  const eval003 = useMemo(
    () => evaluateDeparture003Timeline(snapshot003, gestureElapsedMs, world.reducedMotion),
    [snapshot003, gestureElapsedMs, world.reducedMotion]
  );
  const eval015 = useMemo(
    () => evaluateDeparture015Timeline(snapshot015, gestureElapsedMs, world.reducedMotion),
    [snapshot015, gestureElapsedMs, world.reducedMotion]
  );

  // Idempotent one-shot foley triggers for materialized departures (Items 27 & 31 — never replays after pause/resume)
  useEffect(() => {
    if (!isFarewell || exitingThroughDoor || paused || world.reducedMotion) return;
    if (staging.episodeId === '002') {
      const fresh = collectNewlyTriggeredDepartureCues(
        firedGestureCuesRef.current,
        eval002.reachedCueIds
      );
      for (const cue of fresh) {
        if (cue === 'cloth_gather_002') cafeAudio.playClothGather002();
        if (cue === 'cloth_fold_rest_002') cafeAudio.playClothFoldSettle002();
      }
    } else if (staging.episodeId === '003') {
      const fresh = collectNewlyTriggeredDepartureCues(
        firedGestureCuesRef.current,
        eval003.reachedCueIds
      );
      for (const cue of fresh) {
        if (cue === 'cork_seat_003') cafeAudio.playCorkSeat003();
        if (cue === 'glass_on_wood_003') cafeAudio.playGlassJarOnWood003();
      }
    } else if (staging.episodeId === '015') {
      const fresh = collectNewlyTriggeredDepartureCues(
        firedGestureCuesRef.current,
        eval015.reachedCueIds
      );
      for (const cue of fresh) {
        if (cue === 'knife_pickup_015') cafeAudio.playKnifeTableLift015();
        if (cue === 'knife_stored_015') cafeAudio.playKnifeStore015();
      }
    }
  }, [
    isFarewell,
    exitingThroughDoor,
    paused,
    world.reducedMotion,
    staging.episodeId,
    eval002.reachedCueIds,
    eval003.reachedCueIds,
    eval015.reachedCueIds,
  ]);

  // Part VI & VIII (Items 23–25, 32): Pause-safe coherent architectural exit route clock
  useEffect(() => {
    if (!isFarewell || !exitingThroughDoor) return;
    if (world.reducedMotion) {
      if (!exitCompletedRef.current) {
        exitCompletedRef.current = true;
        setExitingThroughDoor(false);
        onCompleteFarewellRef.current();
      }
      return;
    }

    const totalMs = architecture.exitRouteStages.reduce((sum, s) => sum + s.durationMs, 0);
    const startClockMs = experienceClock.nowMs() - exitRouteElapsedMs;
    const cancel = experienceClock.setInterval(() => {
      const nextMs = Math.max(0, experienceClock.nowMs() - startClockMs);
      setExitRouteElapsedMs(nextMs);
      if (nextMs >= totalMs && !exitCompletedRef.current) {
        exitCompletedRef.current = true;
        cancel();
        setExitingThroughDoor(false);
        onCompleteFarewellRef.current();
      }
    }, 28);

    return () => cancel();
    // Intentionally excludes `paused` and `exitRouteElapsedMs` so `experienceClock` freezes cleanly on pause
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFarewell, exitingThroughDoor, world.reducedMotion, architecture.exitRouteStages]);

  const evaluatedExitRoute = useMemo(
    () =>
      evaluateDepartureExitRoute(
        architecture.exitRouteStages,
        exitRouteElapsedMs,
        world.reducedMotion
      ),
    [architecture.exitRouteStages, exitRouteElapsedMs, world.reducedMotion]
  );

  // Idempotent one-shot stage acoustics along the coherent architectural exit route (Item 23)
  useEffect(() => {
    if (!isFarewell || !exitingThroughDoor || paused || world.reducedMotion) return;
    const stageId = evaluatedExitRoute.stage.id;
    const fresh = collectNewlyTriggeredDepartureCues(firedRouteCuesRef.current, [stageId]);
    if (fresh.length === 0) return;
    const cue = evaluatedExitRoute.stage.audioCue;
    if (cue === 'footstep_stone') {
      cafeAudio.playPrologueFootstep('cellar_stone', 0.56);
    } else if (cue === 'footstep_wood') {
      cafeAudio.playPrologueFootstep('wood_floor', 0.44);
    } else if (cue === 'door_creak') {
      cafeAudio.playWoodCreak();
    } else if (cue === 'rain_open') {
      cafeAudio.setAcousticEnvironment('street');
      cafeAudio.playDepartureSequence();
    }
  }, [isFarewell, exitingThroughDoor, paused, world.reducedMotion, evaluatedExitRoute.stage]);

  // Projected visible doorway hitbox ONLY when the painting genuinely depicts a cafeteria exit door (Cup 011)
  const projectedExitDoor = useMemo(() => {
    if (!architecture.hasVisibleExitDoor || !architecture.normalizedExitDoorRect) return null;
    return projectCoverRect(
      architecture.normalizedExitDoorRect,
      viewportSize.width,
      viewportSize.height,
      backdropAspect
    );
  }, [
    architecture.hasVisibleExitDoor,
    architecture.normalizedExitDoorRect,
    viewportSize.width,
    viewportSize.height,
    backdropAspect,
  ]);

  // Part VI (Item 24): Keep acoustics faithful to each physical stage during farewell & exit traversal
  useEffect(() => {
    if (isHome) return;
    if (isFarewell) {
      // Preserve Cup 006's post-vinyl silence strictly — never reintroduce music to fill the room
      cafeAudio.setMorningVariation(staging.episodeId);
      if (staging.preserveVinylSilence) {
        cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
      }
      const depAcoustics = resolveDepartureStageAcoustics({
        settingKind: staging.settingKind,
        exitingThroughDoor,
        activeRouteBackdropKey: exitingThroughDoor ? evaluatedExitRoute.stage.backdropKey : null,
        activeRouteStageProgress: exitingThroughDoor ? evaluatedExitRoute.stageProgress : 0,
      });
      cafeAudio.applyDepartureThresholdRainPresence(
        depAcoustics.env,
        depAcoustics.thresholdRainOpenness
      );
    } else {
      cafeAudio.setAcousticEnvironment('street');
    }
  }, [
    isFarewell,
    isHome,
    staging.episodeId,
    staging.settingKind,
    staging.preserveVinylSilence,
    exitingThroughDoor,
    evaluatedExitRoute.stage.backdropKey,
    evaluatedExitRoute.stageProgress,
  ]);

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

  const farewellBackdropSrc = ASSETS[staging.backdropKey];
  const backdropSrc = isFarewell ? farewellBackdropSrc : ASSETS.ruaChuvosa;
  const bodeAssetSrc = resolveBodePoseAsset(staging.bodePose, undefined, staging.bodeVariant);
  const medoJarSrc = ASSETS.frascoMedoRotulado003 ?? ASSETS.frascoEscuroAberto003;

  const triggerDoorExit = () => {
    if (paused || exitingThroughDoor) return;
    if (world.reducedMotion) {
      if (!exitCompletedRef.current) {
        exitCompletedRef.current = true;
        cafeAudio.setAcousticEnvironment('street');
        onCompleteFarewell();
      }
      return;
    }
    setExitRouteElapsedMs(0);
    firedRouteCuesRef.current = new Set();
    exitCompletedRef.current = false;
    setExitingThroughDoor(true);
  };

  const abbreviateExitNow = () => {
    if (paused || exitCompletedRef.current) return;
    exitCompletedRef.current = true;
    setExitingThroughDoor(false);
    cafeAudio.setAcousticEnvironment('street');
    cafeAudio.playDepartureSequence();
    onCompleteFarewell();
  };

  const handleStepOutside = () => {
    triggerDoorExit();
  };

  // Subtle exterior morning light shift across intervals without spoiling what awaits inside
  const intervalLightFilter =
    script.completedEpisodeId === '001'
      ? 'brightness(0.74) saturate(0.88) hue-rotate(-4deg)'
      : script.completedEpisodeId === '002'
        ? 'brightness(0.8) saturate(0.82) contrast(1.04)'
        : 'brightness(0.72) saturate(0.85) contrast(1.06)';

  const isTableOrShelfRoom =
    staging.settingKind === 'table_room' || staging.settingKind === 'shelf_counter';
  const showOakTableForeground = isFarewell && isTableOrShelfRoom;
  // Single Medo jar identity (Item 28): Cup 003 renders its single animated jar directly — NEVER a duplicate!
  const showStaticShelfMedoJar =
    isFarewell &&
    isTableOrShelfRoom &&
    hasUnlockedMedoJar &&
    staging.episodeId !== '003' &&
    staging.episodeId !== '014';
  const showPersistedChair =
    isFarewell &&
    staging.settingKind === 'table_room' &&
    hasUnlockedAdultChair;

  const departureCamera = evaluateDepartureCameraFraming({
    episodeId: staging.episodeId,
    eval002,
    eval003,
    eval015,
    reducedMotion: world.reducedMotion,
  });

  const activeBodeLean =
    staging.episodeId === '002'
      ? { x: eval002.bodeLeanX, y: eval002.bodeLeanY, rot: eval002.bodeLeanRotateDeg }
      : staging.episodeId === '003'
        ? { x: eval003.bodeLeanX, y: eval003.bodeLeanY, rot: eval003.bodeLeanRotateDeg }
        : staging.episodeId === '015'
          ? { x: eval015.bodeLeanX, y: eval015.bodeLeanY, rot: eval015.bodeLeanRotateDeg }
          : { x: 0, y: 0, rot: 0 };

  const doorShiftTransform = `translate(-50%, -50%) scale(${stageScale.toFixed(4)})`;

  const hasMaterialElement = (id: string) => staging.materialElements.includes(id);

  const activeMaterialPhase =
    staging.episodeId === '002'
      ? eval002.phase
      : staging.episodeId === '003'
        ? eval003.phase
        : staging.episodeId === '015'
          ? eval015.phase
          : 'static';

  return (
    <main
      ref={mainRef}
      data-testid="visit-interval-view"
      data-interval-phase={stage}
      data-completed-episode={script.completedEpisodeId}
      data-pending-next={script.nextEpisodeId ?? 'none'}
      data-departure-setting={isFarewell ? staging.settingKind : 'street'}
      data-departure-material-phase={isFarewell ? activeMaterialPhase : 'none'}
      data-departure-has-visible-door={isFarewell && architecture.hasVisibleExitDoor ? 'true' : 'false'}
      data-departure-exiting={exitingThroughDoor ? 'true' : 'false'}
      data-preserve-vinyl-silence={isFarewell && staging.preserveVinylSilence ? 'true' : 'false'}
      aria-label={isFarewell ? script.farewellHeading : script.intervalHeading}
      className="relative h-screen w-screen overflow-hidden bg-[#13151A] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {isFarewell ? (
        /* In-café material departure stage anchored in the exact 1600×900 architectural room */
        <div
          className="absolute left-1/2 top-1/2 origin-center"
          style={{
            width: `${DESIGN_WIDTH}px`,
            height: `${DESIGN_HEIGHT}px`,
            transform: doorShiftTransform,
          }}
        >
          <div
            data-testid="farewell-camera-stage"
            className="relative h-full w-full"
            style={{
              transform: departureCamera.transform,
              transition: world.reducedMotion ? 'none' : 'transform 420ms ease-out',
            }}
          >
          {/* Real lived café interior backdrop for this morning */}
          <img
            src={backdropSrc}
            alt="Interior silencioso da cafeteria no momento da saída"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setBackdropAspect(img.naturalWidth / img.naturalHeight);
              }
            }}
            className="absolute inset-0 h-full w-full object-cover object-center"
            style={{
              filter:
                staging.episodeId === '002'
                  ? `sepia(${(0.08 + eval002.effectiveClothCoverage * 0.12).toFixed(2)}) brightness(${(0.86 + (1 - eval002.effectiveClothCoverage) * 0.08).toFixed(2)}) contrast(1.03) saturate(${(0.94 - eval002.effectiveClothCoverage * 0.06).toFixed(2)})`
                  : staging.episodeId === '006'
                    ? 'brightness(0.84) saturate(0.86) contrast(1.04)'
                    : staging.settingKind === 'cellar_threshold'
                      ? 'brightness(0.88) contrast(1.06)'
                      : 'brightness(0.86) saturate(0.95)',
            }}
          />

          {/* V43 Item 7: Progressive Farewell 002 overhead lamp lighting linked continuously to eval002.effectiveClothCoverage */}
          {staging.episodeId === '002' && snapshot002.overheadLampOn && (
            <div
              data-testid="farewell-002-lamp-lighting"
              data-effective-cloth-coverage={eval002.effectiveClothCoverage.toFixed(3)}
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none z-[13]"
            >
              {/* Overhead glare wash brightens progressively ONLY as Bode pulls the cloth down */}
              <div
                className="absolute inset-0"
                style={{
                  opacity: Number(
                    Math.max(
                      0.06,
                      (1 - eval002.effectiveClothCoverage) * (snapshot002.lampFlickered ? 0.38 : 0.56)
                    ).toFixed(3)
                  ),
                  background: snapshot002.lampFlickered
                    ? 'radial-gradient(ellipse 46% 54% at 51% 12%, rgba(244,234,212,0.34) 0%, rgba(214,194,162,0.14) 44%, transparent 74%)'
                    : 'radial-gradient(ellipse 48% 58% at 51% 12%, rgba(240,247,255,0.42) 0%, rgba(220,234,250,0.16) 40%, transparent 72%)',
                }}
              />
              {/* Soft feathered overhead ceiling bloom (no hard-edged floating orb over the stone vault) */}
              <div
                className="absolute left-[656px] top-[-18px] w-[312px] h-[168px] rounded-full blur-2xl"
                style={{
                  opacity: Number(Math.max(0.16, (1 - eval002.effectiveClothCoverage * 0.72) * 0.68).toFixed(3)),
                  background:
                    eval002.effectiveClothCoverage >= 0.35
                      ? 'radial-gradient(ellipse 72% 68% at 50% 38%, rgba(224,186,128,0.52) 0%, rgba(177,125,67,0.16) 56%, transparent 100%)'
                      : snapshot002.lampFlickered
                        ? 'radial-gradient(ellipse 72% 68% at 50% 38%, rgba(246,236,216,0.58) 0%, rgba(216,192,158,0.20) 54%, transparent 100%)'
                        : 'radial-gradient(ellipse 72% 68% at 50% 38%, rgba(248,252,255,0.68) 0%, rgba(220,236,252,0.24) 52%, transparent 100%)',
                }}
              />
              {/* Warm amber backlit glow beneath shade while draped cloth still covers the lamp */}
              {eval002.drapedLampWeight > 0.04 && (
                <div
                  className="absolute left-[742px] top-[46px] w-[156px] h-[76px] rounded-full blur-2xl"
                  style={{
                    opacity: Number((eval002.drapedLampWeight * 0.56).toFixed(3)),
                    background:
                      'radial-gradient(circle, rgba(196, 112, 56, 0.74) 0%, rgba(124, 38, 34, 0.28) 58%, transparent 100%)',
                  }}
                />
              )}
            </div>
          )}

          {/* Single physical corked Medo jar on shelf for subsequent table mornings (004–017 except 014) */}
          {showStaticShelfMedoJar && (
            <div
              data-testid="farewell-shelf-medo-jar"
              className="absolute pointer-events-none z-[11]"
              style={{
                left: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.leftPx}px`,
                top: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.topPx}px`,
                width: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx}px`,
                height: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.heightPx}px`,
              }}
            >
              <img
                src={medoJarSrc}
                alt="Frasco Medo arrolhado na estante"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.72)]"
              />
              <img
                src={ASSETS.rolhaFrasco003}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute left-1/2 -top-1 -translate-x-1/2 w-[26px] h-[18px] object-contain"
              />
            </div>
          )}

          {/* CUP 003 MATERIALIZED DEPARTURE (Item 3):
              Strictly ONE single Medo jar — respects all 3 morning states (open / closed / alreadyOnShelf) */}
          {staging.episodeId === '003' && (
            <>
              <div
                data-testid="farewell-shelf-medo-jar"
                data-departure-phase={eval003.phase}
                data-cork-seated={eval003.corkSeated ? 'true' : 'false'}
                data-cork-skipped={eval003.corkClosingSkipped ? 'true' : 'false'}
                data-already-on-shelf={eval003.skippedAlreadyOnShelf ? 'true' : 'false'}
                data-jar-x={Math.round(eval003.jarX)}
                data-jar-y={Math.round(eval003.jarY)}
                className="absolute pointer-events-none z-[18] flex flex-col items-center justify-center"
                style={{
                  left: `${eval003.jarX}px`,
                  top: `${eval003.jarY}px`,
                  width: `${snapshot003.jarShelfWidthPx}px`,
                  height: `${snapshot003.jarShelfHeightPx}px`,
                  transform: `translate(-50%, -50%) scale(${eval003.jarScale})`,
                }}
              >
                <img
                  src={medoJarSrc}
                  alt="Frasco Medo guardado por O Bode na estante"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.76)]"
                />
                <img
                  src={ASSETS.rolhaFrasco003}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  data-testid="farewell-003-cork"
                  className="absolute left-1/2 -top-1 w-[24px] h-[17px] object-contain"
                  style={{
                    transform: `translate(-50%, ${eval003.corkOffsetYPx}px)`,
                  }}
                />
                {snapshot003.labelText && (
                  <span className="absolute bottom-[13px] px-1.5 py-[1px] bg-[#cbb591]/94 text-[#231910] font-serif-editorial text-[8.5px] leading-tight rounded-[1px] shadow-sm border border-[#735634]/45">
                    {snapshot003.labelText}
                  </span>
                )}
              </div>
              <BodeArticulatedReachArm
                testId="farewell-003-bode-hand"
                shoulderX={eval003.shoulderAnchor.x + eval003.bodeLeanX}
                shoulderY={eval003.shoulderAnchor.y + eval003.bodeLeanY}
                handX={eval003.handX}
                handY={eval003.handY}
                rotateDeg={eval003.phase === 'lift_to_shelf' ? -14 : -4}
                handPose={eval003.handPose}
                opacity={eval003.handOpacity}
              />
            </>
          )}

          {/* Persisted adult chair positioned exactly where the player left it in Cup 009 */}
          {showPersistedChair && (
            <div
              data-testid="farewell-persisted-chair"
              data-chair-position={staging.persistedChairPosition}
              className="absolute pointer-events-none z-[11]"
              style={{
                left: `${persistedChairLayout.leftPx}px`,
                top: `${persistedChairLayout.topPx}px`,
                width: `${persistedChairLayout.widthPx}px`,
                height: `${persistedChairLayout.heightPx}px`,
                transform: `rotate(${persistedChairLayout.rotateDeg}deg) scale(${persistedChairLayout.scale})`,
              }}
            >
              <img
                src={ASSETS.cadeiraAdulta004}
                alt="Cadeira adulta disposta no salão"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain drop-shadow-[0_22px_28px_rgba(0,0,0,0.78)] opacity-92"
              />
            </div>
          )}

          {/* O Bode anchored at canonical café scale & horizon with smooth standing-to-seated posture transition (V44 Items 22–23) */}
          {staging.bodeVisible && (() => {
            const effectiveBodeVariant: 'seated' | 'standing' =
              staging.episodeId === '002' ? eval002.bodePosture : staging.bodeVariant;
            const isPictorialArmActive =
              (hasMaterialElement('folded_stained_cloth_002') && eval002.handOpacity > 0.01) ||
              (staging.episodeId === '003' && eval003.handOpacity > 0.01) ||
              (hasMaterialElement('cord_free_cup_015') && eval015.handOpacity > 0.01);
            const standingLampRect = BODE_ACTING_ANATOMY_SPEC.standing.lampReachStageRect;

            if (staging.episodeId === '002') {
              const standingW = eval002.standingPostureWeight;
              const seatedW = eval002.seatedPostureWeight;
              const seatedSrc = isPictorialArmActive
                ? ASSETS.bodeSentadoAtuacaoBase
                : bodeAssetSrc;
              const standingSrc = ASSETS.bodeEmPeAtuacaoBase;
              return (
                <div
                  data-testid="farewell-bode-figure"
                  data-bode-pose={staging.bodePose}
                  data-bode-variant={effectiveBodeVariant}
                  data-acting-base={isPictorialArmActive ? 'true' : 'false'}
                  data-posture-transition={eval002.postureTransitionProgress.toFixed(3)}
                  className="pointer-events-none absolute inset-0 z-[12]"
                >
                  {standingW > 0.005 && (
                    <div
                      data-testid="farewell-bode-standing-layer"
                      className="absolute pointer-events-none"
                      style={{
                        left: `${standingLampRect.left}px`,
                        bottom: `${standingLampRect.bottom}px`,
                        width: `${standingLampRect.width}px`,
                        height: `${standingLampRect.height}px`,
                        opacity: standingW,
                        transform: `translate3d(${activeBodeLean.x}px, ${activeBodeLean.y}px, 0) rotate(${activeBodeLean.rot}deg)`,
                        transformOrigin: '50% 88%',
                      }}
                    >
                      <img
                        src={standingSrc}
                        alt={standingW >= seatedW ? staging.bodeGestureLabel : ''}
                        aria-hidden={standingW < seatedW ? true : undefined}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain object-bottom drop-shadow-[0_22px_38px_rgba(0,0,0,0.84)]"
                      />
                    </div>
                  )}
                  {seatedW > 0.005 && (
                    <div
                      data-testid="farewell-bode-seated-layer"
                      className="absolute pointer-events-none"
                      style={{
                        left: `${SEATED_BODE_STAGE_RECT.left}px`,
                        bottom: `${SEATED_BODE_STAGE_RECT.bottom}px`,
                        width: `${SEATED_BODE_STAGE_RECT.width}px`,
                        height: `${SEATED_BODE_STAGE_RECT.height}px`,
                        opacity: seatedW,
                        transform: `translate3d(${activeBodeLean.x}px, ${activeBodeLean.y}px, 0) rotate(${activeBodeLean.rot}deg)`,
                        transformOrigin: '50% 85%',
                      }}
                    >
                      <img
                        src={seatedSrc}
                        alt={seatedW > standingW ? staging.bodeGestureLabel : ''}
                        aria-hidden={seatedW <= standingW ? true : undefined}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain object-bottom drop-shadow-[0_22px_38px_rgba(0,0,0,0.84)]"
                      />
                    </div>
                  )}
                </div>
              );
            }

            // Swap cleanly to prepared arm-socket base while articulated painted arm is active (zero duplicated limb!)
            const resolvedBodeFigureSrc = isPictorialArmActive
              ? effectiveBodeVariant === 'seated'
                ? ASSETS.bodeSentadoAtuacaoBase
                : ASSETS.bodeEmPeAtuacaoBase
              : bodeAssetSrc;
            return (
              <div
                data-testid="farewell-bode-figure"
                data-bode-pose={staging.bodePose}
                data-bode-variant={effectiveBodeVariant}
                data-acting-base={isPictorialArmActive ? 'true' : 'false'}
                className="absolute pointer-events-none z-[12]"
                style={
                  effectiveBodeVariant === 'seated'
                    ? {
                        left: `${SEATED_BODE_STAGE_RECT.left}px`,
                        bottom: `${SEATED_BODE_STAGE_RECT.bottom}px`,
                        width: `${SEATED_BODE_STAGE_RECT.width}px`,
                        height: `${SEATED_BODE_STAGE_RECT.height}px`,
                        transform: `translate3d(${activeBodeLean.x}px, ${activeBodeLean.y}px, 0) rotate(${activeBodeLean.rot}deg)`,
                        transformOrigin: '50% 85%',
                      }
                    : {
                        left: staging.settingKind === 'cellar_surface' ? '920px' : '900px',
                        bottom: '214px',
                        width: '410px',
                        height: '560px',
                        transform: `translate3d(${activeBodeLean.x}px, ${activeBodeLean.y}px, 0) rotate(${activeBodeLean.rot}deg)`,
                        transformOrigin: '50% 88%',
                      }
                }
              >
                <img
                  src={resolvedBodeFigureSrc}
                  alt={staging.bodeGestureLabel}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain object-bottom drop-shadow-[0_22px_38px_rgba(0,0,0,0.84)]"
                />
              </div>
            );
          })()}

          {/* Grounded Frontal Oak Table Surface matching MorningEncounterView's exact horizon */}
          {showOakTableForeground && (
            <>
              <img
                src={ASSETS.mesaFrontal}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[14]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-[14]"
                style={{
                  left: '440px',
                  top: `${TABLE_TOP_Y - 1}px`,
                  width: '720px',
                  height: '20px',
                  background:
                    'radial-gradient(ellipse 68% 100% at 50% 0%, rgba(7,5,4,0.72) 0%, rgba(7,5,4,0.34) 52%, rgba(7,5,4,0) 100%)',
                }}
              />
            </>
          )}

          {/* CUP 002 MATERIALIZED DEPARTURE (V43 Part I & II / V44 Part VI):
              Solid isolated `plus-lighter` compositing across all 4 burgundy linen conditions,
              unified alpha-masked coffee stain, and zero-gap contact before descent and during fold! */}
          {hasMaterialElement('folded_stained_cloth_002') && (() => {
            const clothComposite002 = computeCup002ClothSolidComposite({
              restingWeight: eval002.restingWeight,
              suspendedWeight: eval002.suspendedWeight,
              drapedLampWeight: eval002.drapedLampWeight,
              foldedWeight: eval002.foldedWeight,
            });
            const clothStain002 = computeCup002ClothStainState({
              hasStain: snapshot002.hasStain,
              restingWeight: eval002.restingWeight,
              suspendedWeight: eval002.suspendedWeight,
              drapedLampWeight: eval002.drapedLampWeight,
              foldedWeight: eval002.foldedWeight,
              foldOcclusionProgress: eval002.foldOcclusionProgress,
            });
            const clothSpriteMap = {
              draped_lamp: {
                src: ASSETS.pano002Luminaria,
                alt: 'Pano bordô acomodado sobre a luminária',
              },
              suspended: {
                src: ASSETS.pano002Suspenso,
                alt: 'Pano bordô descendo da luminária',
              },
              resting: {
                src: ASSETS.panoSprite,
                alt: 'Pano bordô recolhido sobre a mesa de carvalho',
              },
              folded: {
                src: ASSETS.pano002Dobrado,
                alt: 'Pano bordô dobrado sobre a mesa de carvalho',
              },
            } as const;
            const dominantCondition = clothComposite002.layers[0]?.condition ?? 'folded';

            return (
              <>
                <div
                  data-testid="farewell-prop-folded-cloth-002"
                  data-departure-phase={eval002.phase}
                  data-bode-posture={eval002.bodePosture}
                  data-posture-transition={eval002.postureTransitionProgress.toFixed(3)}
                  data-arm-stretch-ratio={eval002.armStretchRatio.toFixed(3)}
                  data-hand-contact={eval002.handContactEstablished ? 'true' : 'false'}
                  data-hand-gap-px={eval002.handToVisibleClothGapPx}
                  data-cloth-compositing-mode={clothComposite002.compositingMode}
                  data-fold-deg={Math.round(eval002.upperFlapFoldDeg)}
                  data-cloth-x={Math.round(eval002.clothX)}
                  data-cloth-y={Math.round(eval002.clothY)}
                  data-cloth-width={Math.round(eval002.clothWidthPx)}
                  data-cloth-height={Math.round(eval002.clothHeightPx)}
                  className="absolute pointer-events-none z-[17]"
                  style={{
                    left: `${eval002.clothX}px`,
                    top: `${eval002.clothY}px`,
                    width: `${eval002.clothWidthPx}px`,
                    height: `${eval002.clothHeightPx}px`,
                    transform: 'translate(-50%, -50%)',
                    isolation: 'isolate',
                    filter: 'drop-shadow(0 14px 20px rgba(0,0,0,0.76))',
                  }}
                >
                  {clothComposite002.layers.map((layer) => {
                    const sprite = clothSpriteMap[layer.condition];
                    const stainLayer = clothStain002.byCondition[layer.condition];
                    return (
                      <div
                        key={layer.condition}
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          opacity: layer.opacity,
                          mixBlendMode: layer.blendMode,
                        }}
                      >
                        <img
                          data-testid={
                            layer.condition === dominantCondition
                              ? 'farewell-002-cloth-base-sprite'
                              : undefined
                          }
                          src={sprite.src}
                          alt={sprite.alt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                        {stainLayer.visible && (
                          <div
                            data-testid={
                              layer.condition === dominantCondition
                                ? 'farewell-002-cloth-stain'
                                : undefined
                            }
                            data-stain-condition={layer.condition}
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              WebkitMaskImage: `url(${sprite.src})`,
                              maskImage: `url(${sprite.src})`,
                              WebkitMaskSize: 'contain',
                              maskSize: 'contain',
                              WebkitMaskPosition: 'center',
                              maskPosition: 'center',
                              WebkitMaskRepeat: 'no-repeat',
                              maskRepeat: 'no-repeat',
                            }}
                          >
                            <span
                              className="absolute rounded-full mix-blend-multiply"
                              style={{
                                left: `${stainLayer.anchor.xPercent}%`,
                                top: `${stainLayer.anchor.yPercent}%`,
                                width: `${stainLayer.anchor.widthPercent}%`,
                                height: `${stainLayer.anchor.heightPercent}%`,
                                transform: `translate(-50%, -50%) rotate(${stainLayer.anchor.rotateDeg}deg)`,
                                opacity: Math.max(
                                  0.25,
                                  stainLayer.anchor.baseOpacity *
                                    (layer.condition === 'resting'
                                      ? 1 - eval002.foldOcclusionProgress * 0.55
                                      : 1)
                                ),
                                background:
                                  'radial-gradient(ellipse at 48% 52%, rgba(24, 11, 7, 0.86) 0%, rgba(44, 20, 12, 0.58) 52%, transparent 82%)',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <BodeArticulatedReachArm
                  testId="farewell-002-bode-hand"
                  shoulderX={eval002.shoulderAnchor.x + eval002.bodeLeanX}
                  shoulderY={eval002.shoulderAnchor.y + eval002.bodeLeanY}
                  handX={eval002.handX}
                  handY={eval002.handY}
                  rotateDeg={eval002.handRotateDeg}
                  handPose={eval002.handPose}
                  opacity={eval002.handOpacity}
                />
              </>
            );
          })()}

          {hasMaterialElement('resting_silver_spoon_002') && (
            <img
              data-testid="farewell-prop-spoon-002"
              data-spoon-x={Math.round(snapshot002.spoonStagePos.x)}
              data-spoon-y={Math.round(snapshot002.spoonStagePos.y)}
              data-spoon-angle={Math.round(snapshot002.spoonAngleDeg)}
              src={ASSETS.colherSprite}
              alt="Colher de prata em repouso sobre a mesa"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)]"
              style={{
                left: `${snapshot002.spoonStagePos.x}px`,
                top: `${snapshot002.spoonStagePos.y}px`,
                width: `${SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}px`,
                height: `${SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}px`,
                transform: `translate(-50%, -50%) rotate(${snapshot002.spoonAngleDeg}deg)`,
              }}
            />
          )}

          {hasMaterialElement('silent_gramophone_006') && (
            <div
              data-testid="farewell-prop-silent-gramophone-006"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '1256px', top: '446px', width: '214px', height: '248px' }}
            >
              <img
                src={ASSETS.vitrola006}
                alt="Vitrola parada em silêncio"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain brightness-90 drop-shadow-[0_18px_24px_rgba(0,0,0,0.82)]"
              />
            </div>
          )}

          {hasMaterialElement('brass_mirror_resting_006') && (
            <div
              data-testid="farewell-prop-mirror-006"
              aria-label="Espelho de latão articulado em repouso sobre a mesa"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '1088px', top: '496px', width: '132px', height: '176px' }}
            >
              <svg
                viewBox="0 0 180 220"
                className="h-full w-full drop-shadow-[0_16px_22px_rgba(0,0,0,0.84)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="farewellBrass006" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#B89154" />
                    <stop offset="48%" stopColor="#7A5A2B" />
                    <stop offset="100%" stopColor="#463116" />
                  </linearGradient>
                  <radialGradient id="farewellMirrorGlass006" cx="42%" cy="34%" r="68%">
                    <stop offset="0%" stopColor="#3B3E44" />
                    <stop offset="58%" stopColor="#1D1F24" />
                    <stop offset="100%" stopColor="#101115" />
                  </radialGradient>
                </defs>
                {/* Weighted antique brass foot */}
                <ellipse cx="90" cy="204" rx="44" ry="10" fill="rgba(0,0,0,0.52)" />
                <ellipse cx="90" cy="198" rx="38" ry="9" fill="url(#farewellBrass006)" stroke="#3D2A11" strokeWidth="2" />
                <rect x="84" y="166" width="12" height="30" rx="4" fill="url(#farewellBrass006)" />
                {/* Curved arch cradle & side pivots */}
                <path
                  d="M 38 92 C 38 150, 60 172, 90 172 C 120 172, 142 150, 142 92"
                  fill="none"
                  stroke="url(#farewellBrass006)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="38" cy="94" r="6" fill="url(#farewellBrass006)" stroke="#2C1D0B" strokeWidth="1.5" />
                <circle cx="142" cy="94" r="6" fill="url(#farewellBrass006)" stroke="#2C1D0B" strokeWidth="1.5" />
                {/* Oval brass frame & dim tarnished mirror surface */}
                <ellipse cx="90" cy="94" rx="46" ry="62" fill="url(#farewellBrass006)" stroke="#33220E" strokeWidth="2.5" />
                <ellipse cx="90" cy="94" rx="39" ry="54" fill="url(#farewellMirrorGlass006)" />
                {/* Subtle candle-warm diagonal sheen & antique tarnish smudge */}
                <path
                  d="M 64 56 L 106 46 L 76 134 L 56 122 Z"
                  fill="rgba(224, 198, 152, 0.08)"
                />
                <ellipse cx="104" cy="112" rx="14" ry="9" fill="rgba(96, 82, 62, 0.16)" />
              </svg>
            </div>
          )}

          {hasMaterialElement('cracked_contrast_cup_006') && (() => {
            const render006 = snapshot006.directRender;
            const composite006 = computeSolidPorcelainComposite([
              { id: 'exterior', weight: render006.wExterior, pixelAlpha: 1 },
              { id: 'rim', weight: render006.wRim, pixelAlpha: 1 },
              { id: 'interior', weight: render006.wInterior, pixelAlpha: 1 },
            ]);
            const crack006 = computeCup006CrackLayers({
              hairlineCrackHeard: snapshot006.hairlineCrackHeard,
              wExterior: render006.wExterior,
              wRim: render006.wRim,
              wInterior: render006.wInterior,
              maxOpacities: {
                exterior_white: CUP006_CRACK_GEOMETRY.exterior_white.maxOpacity,
                rim_contrast: CUP006_CRACK_GEOMETRY.rim_contrast.maxOpacity,
                interior_dark: CUP006_CRACK_GEOMETRY.interior_dark.maxOpacity,
              },
            });
            const cupSprites006 = {
              exterior: ASSETS.xicara006CopoExterior,
              rim: ASSETS.xicara006CopoBorda,
              interior: ASSETS.xicara006CopoInterior,
            } as const;
            const cupSpecs006 = {
              exterior: {
                geom: CUP006_CRACK_GEOMETRY.exterior_white,
                opacity: crack006.exteriorOpacity,
                stroke: 'rgba(138,128,116,0.72)',
              },
              rim: {
                geom: CUP006_CRACK_GEOMETRY.rim_contrast,
                opacity: crack006.rimOpacity,
                stroke: 'rgba(224,214,200,0.78)',
              },
              interior: {
                geom: CUP006_CRACK_GEOMETRY.interior_dark,
                opacity: crack006.interiorOpacity,
                stroke: 'rgba(224,214,200,0.82)',
              },
            } as const;

            return (
              <div
                data-testid="farewell-prop-cup-006"
                data-cup-perspective={render006.perspective}
                data-cup-x={Math.round(snapshot006.cupStagePos.x)}
                data-cup-y={Math.round(snapshot006.cupStagePos.y)}
                data-hairline-crack={snapshot006.hairlineCrackHeard ? 'true' : 'false'}
                aria-label="Xícara rachada de contraste em repouso"
                className="absolute pointer-events-none z-[16] drop-shadow-[0_14px_20px_rgba(0,0,0,0.78)]"
                style={{
                  left: `${snapshot006.cupStagePos.x}px`,
                  top: `${snapshot006.cupStagePos.y}px`,
                  width: '138px',
                  height: '138px',
                  transform: 'translate(-50%, -50%)',
                }}
              >
                {/* Grounded separated porcelain saucer */}
                <img
                  src={ASSETS.pires006}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-contain"
                />
                {/* Isolated solid-opacity porcelain vessel matching player's last Morning 006 perspective */}
                <div
                  className="absolute inset-0"
                  style={{
                    isolation: 'isolate',
                    transform: `scaleY(${render006.tiltScaleY})`,
                    transformOrigin: '50% 68%',
                  }}
                >
                  {composite006.activeLayers.map((layer) => {
                    const key = layer.id as 'exterior' | 'rim' | 'interior';
                    const spriteSrc = cupSprites006[key];
                    const crackSpec = cupSpecs006[key];
                    return (
                      <div
                        key={key}
                        className="absolute inset-0"
                        style={{
                          opacity: layer.opacity,
                          mixBlendMode: layer.blendMode,
                        }}
                      >
                        <img
                          src={spriteSrc}
                          alt="Xícara rachada de contraste em repouso"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                        {crackSpec.opacity > 0.01 && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              WebkitMaskImage: `url(${spriteSrc})`,
                              maskImage: `url(${spriteSrc})`,
                              WebkitMaskSize: 'contain',
                              maskSize: 'contain',
                              WebkitMaskPosition: 'center',
                              maskPosition: 'center',
                              WebkitMaskRepeat: 'no-repeat',
                              maskRepeat: 'no-repeat',
                            }}
                          >
                            <svg
                              viewBox="0 0 512 512"
                              aria-hidden="true"
                              className="h-full w-full"
                              style={{ opacity: crackSpec.geom.maxOpacity }}
                            >
                              <path
                                d={crackSpec.geom.primaryPath}
                                fill="none"
                                stroke={crackSpec.stroke}
                                strokeWidth="2.6"
                                strokeLinecap="round"
                              />
                              {crackSpec.geom.branchPath && (
                                <path
                                  d={crackSpec.geom.branchPath}
                                  fill="none"
                                  stroke={crackSpec.stroke}
                                  strokeWidth="1.9"
                                  strokeLinecap="round"
                                  opacity="0.72"
                                />
                              )}
                            </svg>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {hasMaterialElement('second_untouched_cup_009') && (
            <>
              <img
                data-testid="farewell-prop-second-cup-009"
                src={ASSETS.segundaXicara004 ?? ASSETS.xicara}
                alt="Segunda xícara intacta sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_16px_20px_rgba(0,0,0,0.8)]"
                style={{ left: '1052px', top: '580px', width: '132px', height: '112px' }}
              />
              <img
                src={ASSETS.buleFerro009}
                alt="Bule de ferro sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.8)]"
                style={{ left: '408px', top: '568px', width: '142px', height: '136px' }}
              />
            </>
          )}

          {hasMaterialElement('water_bowl_doorway_011') && (
            <img
              data-testid="farewell-prop-water-bowl-011"
              src={ASSETS.tigelaAgua011}
              alt="Tigela de água junto à fresta da porta"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.78)]"
              style={{ left: '688px', top: '566px', width: '176px', height: '112px' }}
            />
          )}

          {hasMaterialElement('clean_cloth_doorway_011') && (
            <img
              src={ASSETS.panoSprite}
              alt="Pano dobrado junto ao limiar"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain rotate-[6deg] opacity-88 drop-shadow-[0_12px_16px_rgba(0,0,0,0.74)]"
              style={{ left: '496px', top: '586px', width: '132px', height: '74px' }}
            />
          )}

          {/* CUP 015 MATERIALIZED DEPARTURE (Item 29):
              Cut cord & free porcelain cup stay untouched at REAL post-cut positions;
              Bode grasps knife by its handle and carries it calmly off the table */}
          {hasMaterialElement('cord_free_cup_015') && (
            <>
              <img
                data-testid="farewell-prop-cord-free-cup-015"
                data-cup-x={Math.round(snapshot015.cupStagePos.x)}
                data-cup-y={Math.round(snapshot015.cupStagePos.y)}
                src={ASSETS.xicara}
                alt="Xícara livre da corda em repouso sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.8)]"
                style={{
                  left: `${snapshot015.cupStagePos.x}px`,
                  top: `${snapshot015.cupStagePos.y}px`,
                  width: '136px',
                  height: '116px',
                  transform: 'translate(-50%, -50%)',
                }}
              />
              {/* Loose severed cord remnants resting undisturbed on the oak surface (NEVER restored!) */}
              <svg
                aria-hidden="true"
                data-testid="farewell-prop-cut-cord-015"
                data-cord-cut="true"
                viewBox="0 0 1600 900"
                className="absolute inset-0 pointer-events-none z-[15] w-full h-full"
              >
                <path
                  d={`M ${snapshot015.cupStagePos.x + 54} ${snapshot015.cupStagePos.y + 18} Q ${snapshot015.cupStagePos.x + 114} ${snapshot015.cupStagePos.y + 38} ${snapshot015.cupStagePos.x + 150} ${snapshot015.cupStagePos.y + 24}`}
                  fill="none"
                  stroke="#A88E69"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  opacity="0.84"
                />
                <path
                  d={`M ${snapshot015.cupStagePos.x + 194} ${snapshot015.cupStagePos.y + 30} Q ${snapshot015.cupStagePos.x + 258} ${snapshot015.cupStagePos.y + 48} ${snapshot015.cupStagePos.x + 314} ${snapshot015.cupStagePos.y + 32}`}
                  fill="none"
                  stroke="#8C714D"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.78"
                />
              </svg>

              {/* Knife starting at REAL post-cut resting position ONLY if not already put away during morning (Item 4) */}
              {!eval015.knifeSkippedAlreadyStored && eval015.knifeOpacity > 0.01 && (
                <img
                  data-testid="farewell-prop-knife-015"
                  data-departure-phase={eval015.phase}
                  data-knife-x={Math.round(eval015.knifeX)}
                  data-knife-y={Math.round(eval015.knifeY)}
                  src={ASSETS.facaLimpa015}
                  alt="Faca limpa recolhida pelo cabo por O Bode"
                  referrerPolicy="no-referrer"
                  className="absolute pointer-events-none z-[18] object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.82)]"
                  style={{
                    left: `${eval015.knifeX}px`,
                    top: `${eval015.knifeY}px`,
                    width: '184px',
                    height: '68px',
                    transform: `translate(-50%, -50%) rotate(${eval015.knifeRotateDeg}deg)`,
                    opacity: eval015.knifeOpacity,
                  }}
                />
              )}

              <BodeArticulatedReachArm
                testId="farewell-015-bode-hand"
                shoulderX={eval015.shoulderAnchor.x + eval015.bodeLeanX}
                shoulderY={eval015.shoulderAnchor.y + eval015.bodeLeanY}
                handX={eval015.handX}
                handY={eval015.handY}
                rotateDeg={eval015.knifeRotateDeg * 0.45}
                handPose={eval015.handPose}
                opacity={eval015.handOpacity}
              />
            </>
          )}

          {hasMaterialElement('low_flame_lantern_016') && (
            <div
              data-testid="farewell-prop-lantern-016"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '688px', top: '446px', width: '154px', height: '214px' }}
            >
              <div
                className="absolute inset-0 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(226, 166, 84, 0.32) 0%, rgba(226, 166, 84, 0) 70%)',
                }}
              />
              <img
                src={ASSETS.lamparina016}
                alt="Lampião aceso baixo junto à passagem do porão"
                referrerPolicy="no-referrer"
                className="relative h-full w-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.82)]"
              />
            </div>
          )}

          {(hasMaterialElement('resting_saucer') ||
            hasMaterialElement('cracked_cup_resting')) && (
            <img
              data-testid="farewell-prop-resting-cup"
              src={ASSETS.xicaraVazia}
              alt="Xícara e pires em repouso sobre a mesa"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.78)]"
              style={{ left: '532px', top: '586px', width: '126px', height: '106px' }}
            />
          )}

          {hasMaterialElement('closed_cellar_door_007') && (
            <div
              data-testid="farewell-prop-cellar-lock-007"
              className="absolute pointer-events-none z-[16] rounded-sm border border-[#735A3B]/35 bg-[#121318]/48 px-3 py-1.5"
              style={{ left: '724px', top: '536px' }}
            >
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#C7B18F]/85">
                Porta do porão fechada
              </span>
            </div>
          )}
          </div>
        </div>
      ) : (
        /* Outdoor rainy street passage backdrop */
        <img
          src={backdropSrc}
          alt="A porta fechada e a rua chuvosa diante da cafeteria"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000"
          style={{ filter: intervalLightFilter }}
        />
      )}

      {/* Subtle rain layer during outdoor sensory street passage */}
      {!isFarewell && (
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-10"
          aria-hidden="true"
        />
      )}

      {/* Measured atmospheric scrim — keeps the upper café room, Bode, and table props luminous */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: isFarewell
            ? 'linear-gradient(to top, rgba(16, 17, 22, 0.86) 0%, rgba(16, 17, 22, 0.24) 32%, rgba(16, 17, 22, 0.08) 100%)'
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

      {/* PART VI (Items 23–24): Direct painting-locked exit door ONLY when the painting visibly
          depicts a usable cafeteria exit door (Cup 011's portaBaixaAnimal011). NEVER rendered over
          gothic rain windows or cellar stone walls! */}
      {isFarewell && !exitingThroughDoor && architecture.hasVisibleExitDoor && projectedExitDoor && (
        <button
          type="button"
          data-testid="farewell-exit-door"
          disabled={paused}
          tabIndex={paused ? -1 : 0}
          onMouseEnter={() => setDoorHovered(true)}
          onMouseLeave={() => setDoorHovered(false)}
          onFocus={() => setDoorHovered(true)}
          onBlur={() => setDoorHovered(false)}
          onClick={triggerDoorExit}
          aria-label={`${architecture.exitActionLabel} — sair da cafeteria para a rua chuvosa`}
          title={architecture.exitActionLabel}
          className="group absolute z-[24] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B579]/75 disabled:cursor-default text-left"
          style={{
            left: `${projectedExitDoor.left}px`,
            top: `${projectedExitDoor.top}px`,
            width: `${projectedExitDoor.width}px`,
            height: `${projectedExitDoor.height}px`,
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-[4px] transition-opacity duration-300"
            style={{
              opacity: doorHovered ? 1 : 0,
              background:
                'radial-gradient(ellipse 80% 72% at 50% 48%, rgba(168, 200, 224, 0.22) 0%, rgba(112, 146, 174, 0.08) 54%, transparent 100%)',
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 bottom-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border transition-all duration-300"
            style={{
              borderColor: doorHovered
                ? 'rgba(216, 181, 121, 0.64)'
                : 'rgba(177, 125, 67, 0.34)',
              background: doorHovered
                ? 'rgba(21, 23, 29, 0.92)'
                : 'rgba(21, 23, 29, 0.78)',
              boxShadow: doorHovered
                ? '0 10px 26px rgba(0,0,0,0.72)'
                : '0 6px 16px rgba(0,0,0,0.56)',
            }}
          >
            <DoorOpen className="w-3.5 h-3.5 text-[#D8B579] shrink-0" />
            <span className="text-[11px] tracking-[0.14em] uppercase text-[#EADCC4] whitespace-nowrap">
              {architecture.exitActionLabel}
            </span>
          </div>
        </button>
      )}

      {/* PART VI (Item 25): Coherent single-decision architectural passage overlay from current room to rainy street */}
      {isFarewell && exitingThroughDoor && (
        <div
          data-testid="departure-exit-route-overlay"
          data-route-stage={evaluatedExitRoute.stage.id}
          data-route-backdrop={evaluatedExitRoute.stage.backdropKey}
          data-route-progress={evaluatedExitRoute.totalProgress.toFixed(3)}
          className="absolute inset-0 z-[28] overflow-hidden bg-[#060504]"
        >
          <img
            src={ROUTE_STAGE_BACKDROP_ASSETS[evaluatedExitRoute.stage.backdropKey]}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
            style={{
              transformOrigin: evaluatedExitRoute.stage.origin,
              transform: `scale(${evaluatedExitRoute.scale})`,
              filter:
                evaluatedExitRoute.stage.backdropKey === 'ruaChuvosa'
                  ? 'brightness(0.84) contrast(1.04)'
                  : 'brightness(0.72) contrast(1.07)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 64% at 50% 48%, rgba(210,164,98,0.06) 0%, rgba(6,5,5,0.52) 72%, rgba(4,3,2,0.9) 100%)',
            }}
          />
          <div className="absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-3 px-6 text-center">
            <p className="max-w-lg font-display italic text-[15px] sm:text-[16px] text-[#F2E5CE] drop-shadow-[0_2px_12px_rgba(0,0,0,0.92)]">
              {evaluatedExitRoute.stage.caption}
            </p>
            <div aria-hidden="true" className="flex items-center gap-2">
              {architecture.exitRouteStages.map((st, idx) => (
                <span
                  key={st.id}
                  className="h-[2px] rounded-full transition-all duration-300"
                  style={{
                    width: idx === evaluatedExitRoute.stageIndex ? '24px' : '10px',
                    backgroundColor:
                      idx <= evaluatedExitRoute.stageIndex
                        ? 'rgba(216, 181, 121, 0.78)'
                        : 'rgba(216, 181, 121, 0.24)',
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              data-testid="departure-route-skip-btn"
              disabled={paused}
              onClick={abbreviateExitNow}
              className="px-3 py-1 text-[11px] text-[#CBB898]/85 hover:text-[#F5E7CF] bg-[#140E0A]/80 hover:bg-[#221710]/92 border border-[#C8964E]/28 rounded-sm transition-colors cursor-pointer disabled:opacity-45"
            >
              Ir direto à rua
            </button>
          </div>
        </div>
      )}

      {/* Compact, understated Farewell or Brief Sensory Street Passage toward Home */}
      {!(isFarewell && exitingThroughDoor) && (
      <section
        aria-hidden={paused}
        className={`relative z-20 mx-auto w-[92%] px-5 py-4 bg-[#15171D]/84 border border-[#B17D43]/24 rounded-sm shadow-[0_24px_64px_rgba(0,0,0,0.86)] ${
          isFarewell ? 'max-w-lg mb-5' : 'max-w-xl mb-12 px-6 py-6'
        } ${paused ? 'pointer-events-none' : ''}`}
      >
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#C7B18F]/80">
          {isFarewell ? script.farewellHeading : script.intervalHeading}
        </p>

        {isFarewell ? (
          <>
            <p className="mt-1.5 text-sm italic text-[#BFB09B] leading-relaxed">
              {staging.bodeGestureLabel}
            </p>
            {script.bodeFarewellLines.length > 0 && (
              <div className="mt-2 space-y-1 font-display text-lg sm:text-xl text-[#F2E6D2] leading-snug">
                {script.bodeFarewellLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="farewell-stay-btn"
                disabled={paused || exitingThroughDoor}
                tabIndex={paused ? -1 : 0}
                onClick={() => {
                  if (paused || exitingThroughDoor) return;
                  onStayAtCafe();
                }}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Ficar mais um pouco
              </button>
              <button
                type="button"
                data-testid="farewell-step-outside-btn"
                disabled={paused || exitingThroughDoor}
                tabIndex={paused ? -1 : 0}
                onClick={handleStepOutside}
                className="px-6 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                {architecture.exitActionLabel}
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
      )}
    </main>
  );
};
