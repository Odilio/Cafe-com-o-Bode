import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Coffee, EyeOff, FolderArchive, Pause, Volume2, VolumeX } from 'lucide-react';
import {
  ASSETS,
  BodePostureRegime,
  isSeatedBodeSprite,
  resolveBodeForegroundLayer,
  resolveBodePoseAsset,
} from '../game/assets';
import { cafeAudio } from '../game/audio';
import { experienceClock } from '../game/experienceClock';
import { getEncounter001Step } from '../game/encounter001';
import {
  BodeReadingUnitCue,
  canAddSugarFreelyInActiveEpisode,
  canLegitimatelySipInActiveScene,
  getRejectedSipObservation,
  resolveBodeBehavioralRegime,
  resolveMusicalMoodForEncounter,
  mapCupToStageCoordsFloat,
  mapStageCoordsToCupLogical,
  resolveSynchronizedBodePose,
  resolveUnifiedBodeEffectivePose,
} from '../game/livingWorld';
import { evaluateTableSimulation } from '../game/simulation';
import { canOpenUltimoGoleForEpisode } from '../game/ultimoGole';
import {
  BodeCupOfferingResult,
  CoffeeVesselChoice,
  ConserveCoffeeRecipeResult,
  getCoffeeWorkshopAvailability,
} from '../game/coffeeWorkshop';
import { KettlePourMaterialContext } from '../game/kettlePourCommand';
import {
  BodePose,
  CameraFraming,
  CoffeeAromaId,
  CoffeeGrainId,
  UltimoGoleEpisodeId,
  WorldState,
} from '../game/types';
import { NotebookPropArt } from './PersonalObjectArt';
import { DialogueBand } from './encounter/DialogueBand';
import { FreeKettleServiceProp } from './encounter/FreeKettleServiceProp';
import {
  AnimatedPourStream,
  LivingBodeBody,
  LivingBodeForeground,
  useBodeVitality,
  useNaturalBodeCupCycle,
  useSynchronizedBodeCrossfade,
} from './encounter/LivingBodeActor';
import { TabletopCoffeeWorkshop } from './encounter/TabletopCoffeeWorkshop';
import { PlayerHandsOverlay } from './encounter/PlayerHandsOverlay';
import {
  CupDragSipIntentResult,
  evaluateCupDragSipIntent,
  evaluateUnifiedSipTrajectory,
  PlayerHandGestureKind,
  PlayerHandTimedTrigger,
  resolveEncounter001SustainedHandGesture,
  UNIFIED_SIP_DURATION_MS,
  UNIFIED_SIP_REDUCED_DURATION_MS,
  UnifiedSipEntryOrigin,
} from '../game/playerHandsChoreography';
import {
  BODE_CUP_STAGE_POS,
  CANDLE_STAGE_POS,
  computePourServingGeometry,
  DOOR_STAGE_RECT,
  getSharedCameraTransform,
  mapCupToStageCoords,
  NarrativeFocusTarget,
  POUR_SEQUENCE_TIMINGS_MS,
  PourSequencePhase,
  resolvePourPhaseState,
  SEATED_BODE_STAGE_RECT,
  SHARED_BODE_POSE_MAP as POSE_ASSET_MAP,
  STAGE_H,
  STAGE_W,
  TABLE_HEIGHT_PX,
  TABLE_TOP_Y,
} from './encounter/encounterStageAssets';

interface Encounter001ViewProps {
  world: WorldState;
  paused: boolean;
  onAdvance: (choiceId: string) => void;
  onEnterSilence: () => void;
  onExitSilence: () => void;
  onCycleBodeIdle: () => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onTouchCup: () => void;
  onSipCup: () => void;
  onMoveCup: (
    logicalX: number,
    logicalY: number,
    options?: { gestureOrigin?: { x: number; y: number } }
  ) => void;
  onSettleCup?: () => void;
  onRefillCup: () => void;
  onSweetenCup?: () => void;
  onStirCup?: () => void;
  onPickUpKettle?: () => void;
  onMoveHeldKettle?: (logicalX: number, logicalY: number) => void;
  onTiltKettle?: (pouring: boolean, context?: KettlePourMaterialContext) => void;
  onStepKettlePour?: (amount?: number, context?: KettlePourMaterialContext) => void;
  onSetDownKettle?: () => void;
  onToggleCandle?: () => void;
  onInspectDoor: () => void;
  onAskEverydayTopic?: (topicId: string) => void;
  onOpenCaderno: () => void;
  onOpenPersonalStorage?: () => void;
  onOpenUltimoGole?: (episodeId: UltimoGoleEpisodeId) => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe?: () => void;
  onDepartVisit?: () => void;
  onStartNextMorning?: () => void;
  hudHidden?: boolean;
  canHideHud?: boolean;
  onToggleHudHidden?: () => void;
  onSelectWorkshopGrain?: (grain: CoffeeGrainId) => void;
  onCrankGrinder?: (mode: 'finer' | 'coarser' | 'turn') => void;
  onClearGroundBatch?: () => void;
  onSelectWorkshopVessel?: (vessel: CoffeeVesselChoice) => void;
  onSetWorkshopAroma?: (aroma: CoffeeAromaId, infused: boolean) => void;
  onPourWorkshopCup?: () => void;
  onRefillKettleWater?: () => void;
  onAddWorkshopSugar?: () => void;
  onStirWorkshopCup?: () => void;
  onConserveWorkshopRecipe?: (name?: string, note?: string) => ConserveCoffeeRecipeResult;
  onOfferWorkshopCupToBode?: () => BodeCupOfferingResult;
  workshopRequestNonce?: number;
  onCompleteSteamFormation?: () => void;
  contemplativeActive?: boolean;
  onStartContemplative?: () => void;
  onAdvanceContemplative?: () => void;
  onCancelContemplative?: () => void;
}

export const Encounter001View: React.FC<Encounter001ViewProps> = ({
  world,
  paused,
  onAdvance,
  onEnterSilence,
  onExitSilence,
  onCycleBodeIdle,
  onChangeFraming,
  onTouchCup,
  onSipCup,
  onMoveCup,
  onSettleCup,
  onRefillCup,
  onSweetenCup,
  onStirCup,
  onPickUpKettle,
  onMoveHeldKettle,
  onTiltKettle,
  onStepKettlePour,
  onSetDownKettle,
  onToggleCandle,
  onInspectDoor,
  onOpenCaderno,
  onOpenPersonalStorage,
  onOpenUltimoGole,
  onToggleMute,
  onOpenPause,
  onExploreCafe,
  onDepartVisit,
  onStartNextMorning,
  hudHidden = false,
  canHideHud = false,
  onToggleHudHidden,
  onSelectWorkshopGrain,
  onCrankGrinder,
  onClearGroundBatch,
  onSelectWorkshopVessel,
  onSetWorkshopAroma,
  onPourWorkshopCup,
  onRefillKettleWater,
  onAddWorkshopSugar,
  onStirWorkshopCup,
  onConserveWorkshopRecipe,
  onOfferWorkshopCupToBode,
  workshopRequestNonce = 0,
  onCompleteSteamFormation,
  contemplativeActive = false,
  onStartContemplative,
  onAdvanceContemplative,
  onCancelContemplative,
}) => {
  const enc = world.encounter001;
  const workshopAvailability = getCoffeeWorkshopAvailability(world);
  const step = useMemo(() => getEncounter001Step(world), [world]);
  const cup = world.tableObjects.xicara;
  const candle = world.tableObjects.vela;
  const tableSim = useMemo(
    () => evaluateTableSimulation(world.tableObjects, 0),
    [world.tableObjects]
  );

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const [cupMenuOpen, setCupMenuOpen] = useState<boolean>(false);
  const [draggingCup, setDraggingCup] = useState<boolean>(false);
  const [cupGrabOffset, setCupGrabOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragSipIntent, setDragSipIntent] = useState<CupDragSipIntentResult | null>(null);
  const dragSipIntentRef = useRef<CupDragSipIntentResult | null>(null);
  const [sipProgress, setSipProgress] = useState<number | null>(null);
  const isSippingAnim = sipProgress !== null;
  const sipCeremonyRef = useRef<{
    active: boolean;
    committed: boolean;
    preSipFill: number;
    startProgress: number;
    entryOrigin?: UnifiedSipEntryOrigin | null;
  } | null>(null);
  const selfTriggeredSipNonceRef = useRef<number>(0);
  const [rejectedSipNote, setRejectedSipNote] = useState<{ id: number; text: string } | null>(null);
  const onSipCupRef = useRef(onSipCup);
  onSipCupRef.current = onSipCup;
  const latestWorldRef = useRef(world);
  latestWorldRef.current = world;
  const [devilReactionPhase, setDevilReactionPhase] = useState<
    'idle' | 'finishing_prep' | 'setting_kettle' | 'turning_gaze' | 'ready'
  >('idle');
  const [pourPhase, setPourPhase] = useState<PourSequencePhase>('idle');
  const isPouringAnim = pourPhase !== 'idle';
  const [isStirringAnim, setIsStirringAnim] = useState<boolean>(false);
  const [doorWhisperNonce, setDoorWhisperNonce] = useState<number>(0);
  const [workshopOpen, setWorkshopOpen] = useState<boolean>(false);
  const [activeReadingUnit, setActiveReadingUnit] = useState<BodeReadingUnitCue | null>(null);
  const [steamFormationRatio, setSteamFormationRatio] = useState<number>(
    enc.steamStaircaseActive ? 1 : 0
  );
  const [handTimedTrigger, setHandTimedTrigger] = useState<PlayerHandTimedTrigger | null>(null);
  const handTriggerNonceRef = useRef<number>(0);
  const triggerPlayerHand = (
    gesture: Exclude<PlayerHandGestureKind, 'idle'>,
    holdMs?: number
  ) => {
    handTriggerNonceRef.current += 1;
    setHandTimedTrigger({ gesture, nonce: handTriggerNonceRef.current, holdMs });
  };

  useEffect(() => {
    if (workshopRequestNonce > 0 && workshopAvailability.allowed) {
      setWorkshopOpen(true);
    }
  }, [workshopRequestNonce, workshopAvailability.allowed]);

  useEffect(() => {
    if (!workshopAvailability.allowed && workshopOpen) {
      setWorkshopOpen(false);
    }
  }, [workshopAvailability.allowed, workshopOpen]);

  const rootRef = useRef<HTMLElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const steamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevSipNonceRef = useRef<number>(enc.sipAnimationNonce);
  const prevPourCountRef = useRef<number>(enc.pourEventCount);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startStageX: number;
    startStageY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);

  // ResizeObserver keeps the unified 1600x900 stage proportionally scaled on every viewport
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Uniform cover scale ensuring full bleed with exact pixel-locked coordinates across 16:9, 4:3, 16:10
  const stageScale = useMemo(() => {
    return Math.max(viewportSize.w / STAGE_W, viewportSize.h / STAGE_H);
  }, [viewportSize.w, viewportSize.h]);

  // Acoustic zone & gothic musical mood adapt naturally to threshold -> table -> cellar proximity
  useEffect(() => {
    cafeAudio.setMorningVariation('001');
    const isCellarFocus = enc.stepId === 'mov7_olhar_porta' && enc.doorDiscovered;
    cafeAudio.setMusicalMood(
      resolveMusicalMoodForEncounter({
        episodeId: '001',
        stepId: enc.stepId,
        isFreeLingering: step.isFreeLingering,
        isDwellingInSilence: enc.isDwellingInSilence,
        isCellarZone: isCellarFocus,
      })
    );
    if (enc.stepId === 'mov2_limiar') {
      cafeAudio.setAcousticEnvironment('interior');
    } else if (isCellarFocus) {
      cafeAudio.setAcousticEnvironment('cellar');
    } else if (enc.stepId !== 'mov1_rua') {
      cafeAudio.setAcousticEnvironment('table');
    }
  }, [enc.stepId, enc.doorDiscovered, enc.isDwellingInSilence, step.isFreeLingering]);

  useEffect(() => {
    if (!rejectedSipNote) return;
    return experienceClock.setTimeout(() => {
      setRejectedSipNote((cur) => (cur && cur.id === rejectedSipNote.id ? null : cur));
    }, 3800);
  }, [rejectedSipNote]);

  // Part I — Items 1 & 3: Share exact domain sip guard & preserve drag-reached lift/tilt/scale origin with zero snap-back.
  const sipEligibility = canLegitimatelySipInActiveScene(world);
  const initiateUnifiedSip = (
    initialProgress = 0,
    entryOrigin: UnifiedSipEntryOrigin | null = null
  ) => {
    if (sipProgress !== null || paused) return;
    const check = canLegitimatelySipInActiveScene(latestWorldRef.current);
    if (!check.canSip) {
      const note = getRejectedSipObservation(check.reason);
      if (note) {
        setRejectedSipNote({ id: Date.now(), text: note });
      }
      return;
    }
    setRejectedSipNote(null);
    setCupMenuOpen(false);
    sipCeremonyRef.current = {
      active: true,
      committed: false,
      preSipFill: cup.fill,
      startProgress: initialProgress,
      entryOrigin,
    };
    setSipProgress(initialProgress);
  };

  // Respond to external sip nonces (e.g., assisted hints / direct domain calls) without re-triggering our own apex commit
  useEffect(() => {
    if (enc.sipAnimationNonce > prevSipNonceRef.current) {
      prevSipNonceRef.current = enc.sipAnimationNonce;
      if (selfTriggeredSipNonceRef.current > 0) {
        selfTriggeredSipNonceRef.current -= 1;
        return;
      }
      sipCeremonyRef.current = {
        active: true,
        committed: true,
        preSipFill: Math.min(1, cup.fill + 0.25),
        startProgress: 0,
        entryOrigin: null,
      };
      setSipProgress(0);
    } else if (enc.sipAnimationNonce < prevSipNonceRef.current) {
      prevSipNonceRef.current = enc.sipAnimationNonce;
      sipCeremonyRef.current = null;
      setSipProgress(null);
    }
  }, [enc.sipAnimationNonce]);

  // Unified pause-safe sip ceremony driven strictly by experienceClock (hand + cup + liquid + steam)
  useEffect(() => {
    if (sipProgress === null) return;
    const durationMs = world.reducedMotion
      ? UNIFIED_SIP_REDUCED_DURATION_MS
      : UNIFIED_SIP_DURATION_MS;
    const startProgress = sipCeremonyRef.current?.startProgress ?? sipProgress;
    let elapsedMs = startProgress * durationMs;
    let lastClockMs = experienceClock.nowMs();
    let rafId = 0;

    const commitSipAtApexIfLegitimate = () => {
      if (!sipCeremonyRef.current?.active || sipCeremonyRef.current.committed) return;
      sipCeremonyRef.current.committed = true;
      const currentWorld = latestWorldRef.current;
      if (
        currentWorld.dramaturgia.activeEpisodeId === '001' &&
        canLegitimatelySipInActiveScene(currentWorld).canSip
      ) {
        selfTriggeredSipNonceRef.current += 1;
        onSipCupRef.current();
      }
    };

    const tick = () => {
      const nowClockMs = experienceClock.nowMs();
      const dtMs = Math.max(0, Math.min(80, nowClockMs - lastClockMs));
      lastClockMs = nowClockMs;
      if (dtMs > 0) {
        elapsedMs += dtMs;
        const next = Math.min(1, elapsedMs / durationMs);
        const sample = evaluateUnifiedSipTrajectory(next, {
          reducedMotion: world.reducedMotion,
          cupWidthPx: 188,
          entryOrigin: sipCeremonyRef.current?.entryOrigin ?? null,
        });
        if (sample.hasCrossedSipApex) {
          commitSipAtApexIfLegitimate();
        }
        if (next >= 1) {
          commitSipAtApexIfLegitimate();
          sipCeremonyRef.current = null;
          setSipProgress(null);
          return;
        }
        setSipProgress(next);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [sipProgress !== null, world.reducedMotion]);

  // Part II — Item 6: Genuine physical Bode acting on mov3_pergunta_diabo (finish kettle prep -> set copper kettle down -> turn calm gaze)
  useEffect(() => {
    if (enc.stepId !== 'mov3_pergunta_diabo') {
      setDevilReactionPhase('idle');
      return;
    }
    if (world.reducedMotion) {
      setDevilReactionPhase('turning_gaze');
      const tDone = experienceClock.setTimeout(() => setDevilReactionPhase('ready'), 360);
      return () => tDone();
    }
    setDevilReactionPhase('finishing_prep');
    const tSet = experienceClock.setTimeout(() => {
      cafeAudio.playMaterialTouch('copper');
      setDevilReactionPhase('setting_kettle');
    }, 420);
    const tTurn = experienceClock.setTimeout(() => {
      setDevilReactionPhase('turning_gaze');
    }, 880);
    const tReady = experienceClock.setTimeout(() => {
      setDevilReactionPhase('ready');
    }, 1260);
    return () => {
      tSet();
      tTurn();
      tReady();
    };
  }, [enc.stepId, world.reducedMotion]);

  // Trigger 3-phase synchronized copper-kettle coffee pour (approaching -> pouring -> retreating) via experienceClock
  useEffect(() => {
    if (enc.pourEventCount > prevPourCountRef.current) {
      prevPourCountRef.current = enc.pourEventCount;
      if (!world.reducedMotion) {
        setPourPhase('approaching');
      }
    } else if (enc.pourEventCount < prevPourCountRef.current) {
      prevPourCountRef.current = enc.pourEventCount;
      setPourPhase('idle');
    }
  }, [enc.pourEventCount, world.reducedMotion]);

  useEffect(() => {
    if (pourPhase === 'idle') return;
    if (pourPhase === 'approaching') {
      return experienceClock.setTimeout(
        () => setPourPhase('pouring'),
        POUR_SEQUENCE_TIMINGS_MS.standard.approaching
      );
    }
    if (pourPhase === 'pouring') {
      return experienceClock.setTimeout(
        () => setPourPhase('retreating'),
        POUR_SEQUENCE_TIMINGS_MS.standard.pouring
      );
    }
    return experienceClock.setTimeout(
      () => setPourPhase('idle'),
      POUR_SEQUENCE_TIMINGS_MS.standard.retreating
    );
  }, [pourPhase]);

  const onCompleteSteamFormationRef = useRef(onCompleteSteamFormation);
  useEffect(() => {
    onCompleteSteamFormationRef.current = onCompleteSteamFormation;
  }, [onCompleteSteamFormation]);
  const confirmedSteamKeyRef = useRef<string | null>(null);

  // Etapa 2 & §22: Three-stage emergent steam staircase bound to event identity (pause-safe, once-confirmed, immune to parent callback churn)
  const steamSequenceActive = Boolean(enc.steamStaircaseActive || step.showSteamStaircase);
  const steamEventKey = steamSequenceActive
    ? `${world.dramaturgia.activeEpisodeId}:steam_staircase`
    : null;

  useEffect(() => {
    if (!steamEventKey) {
      setSteamFormationRatio(0);
      confirmedSteamKeyRef.current = null;
      return;
    }
    if (enc.steamManifestationPhase === 'formed') {
      setSteamFormationRatio(1);
      confirmedSteamKeyRef.current = steamEventKey;
      return;
    }
    const confirmOnce = () => {
      if (confirmedSteamKeyRef.current === steamEventKey) return;
      confirmedSteamKeyRef.current = steamEventKey;
      onCompleteSteamFormationRef.current?.();
    };
    if (world.reducedMotion) {
      setSteamFormationRatio(1);
      confirmOnce();
      return;
    }
    setSteamFormationRatio(0.22);
    const t1 = experienceClock.setTimeout(() => setSteamFormationRatio(0.58), 520);
    const t2 = experienceClock.setTimeout(() => {
      setSteamFormationRatio(1);
      confirmOnce();
    }, 1280);
    return () => {
      t1();
      t2();
    };
  }, [
    steamEventKey,
    enc.steamManifestationPhase,
    world.reducedMotion,
  ]);

  // Item 9: Genuine one-shot brief vapor foreshadowing during mov3_contato_preparo
  // (bends softly into a brief suggestion of steps while Bode prepares coffee, then dissolves back into ordinary steam)
  const [foreshadowStrength, setForeshadowStrength] = useState<number>(0);
  const foreshadowStrengthRef = useRef<number>(0);
  foreshadowStrengthRef.current = foreshadowStrength;
  useEffect(() => {
    if (!step.steamForeshadowPulse || enc.stepId !== 'mov3_contato_preparo') {
      setForeshadowStrength(0);
      return;
    }
    if (world.reducedMotion) {
      setForeshadowStrength(0.62);
      const tEnd = experienceClock.setTimeout(() => setForeshadowStrength(0), 2800);
      return () => tEnd();
    }
    setForeshadowStrength(0);
    const tRise = experienceClock.setTimeout(() => setForeshadowStrength(0.45), 800);
    const tPeak = experienceClock.setTimeout(() => setForeshadowStrength(0.82), 1450);
    const tFade = experienceClock.setTimeout(() => setForeshadowStrength(0.32), 2950);
    const tClear = experienceClock.setTimeout(() => setForeshadowStrength(0), 3750);
    return () => {
      tRise();
      tPeak();
      tFade();
      tClear();
    };
  }, [step.steamForeshadowPulse, enc.stepId, world.reducedMotion]);

  const bodeRegime001 = resolveBodeBehavioralRegime(world, {
    isManipulating: draggingCup || Boolean(world.kettleService && world.kettleService.phase !== 'resting'),
    isFreeLingering: step.isFreeLingering,
  });
  const dramaticStillness001 = bodeRegime001 === 'manifestacao';

  // Calm, click-independent natural cup-phase cycle for O Bode (14–20s organic rhythm)
  const { naturalCyclePose } = useNaturalBodeCupCycle({
    episodeId: '001',
    stepId: enc.stepId,
    coffeeServed: enc.coffeeServedInEncounter,
    isDwellingInSilence: enc.isDwellingInSilence,
    isFreeLingering: step.isFreeLingering,
    canSipOwnCup: bodeRegime001 === 'cotidiano' || bodeRegime001 === 'retorno',
    dramaticStillness: dramaticStillness001,
    reducedMotion: world.reducedMotion,
  });

  // Animated cold morning rain streaking strictly over the left arched café window inside 1600x900 stage
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    const drops = Array.from({ length: 58 }, () => ({
      x: 24 + Math.random() * 440,
      y: Math.random() * 680,
      len: 14 + Math.random() * 24,
      speed: 220 + Math.random() * 260,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    let rafId = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      if (!paused) {
        for (const d of drops) {
          d.y += d.speed * dt;
          d.x -= d.speed * dt * 0.08;
          if (d.y > 690 || d.x < 10) {
            d.y = -20;
            d.x = 30 + Math.random() * 450;
          }
        }
      }

      // §14 Spatially localized rain: strictly behind the left arched window panes
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(42, 660);
      ctx.lineTo(42, 232);
      ctx.arc(204, 232, 162, Math.PI, 0);
      ctx.lineTo(366, 660);
      ctx.closePath();
      ctx.clip();

      ctx.lineWidth = 1.2;
      for (const d of drops) {
        ctx.strokeStyle = `rgba(176, 206, 224, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2.5, d.y + d.len);
        ctx.stroke();
      }
      ctx.restore();

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [paused, world.reducedMotion]);

  const cupStagePos = useMemo(() => mapCupToStageCoords(cup.x, cup.y), [cup.x, cup.y]);
  const sipSample = useMemo(
    () =>
      sipProgress !== null
        ? evaluateUnifiedSipTrajectory(sipProgress, {
            reducedMotion: world.reducedMotion,
            cupWidthPx: 188,
            entryOrigin: sipCeremonyRef.current?.entryOrigin ?? null,
          })
        : null,
    [sipProgress, world.reducedMotion]
  );
  const effectivePlayerSteamXRef = useRef<number>(cupStagePos.x);
  const effectivePlayerSteamYRef = useRef<number>(cupStagePos.y - 54);
  const bodeCupLiftedRef = useRef<boolean>(false);
  const showPlayerCup =
    enc.coffeeServedInEncounter ||
    enc.coffeeOfferStatus !== 'unoffered' ||
    cup.fill > 0.05 ||
    step.movement >= 4;

  // Dynamic visual state of the coffee inside the player's cup — holds pre-sip fill until sip apex!
  const displayedCupFill = useMemo(() => {
    const ceremony = sipCeremonyRef.current;
    if (sipSample && ceremony?.active) {
      if (!sipSample.hasCrossedSipApex) {
        const expectedDrop = Math.min(0.24, ceremony.preSipFill);
        return Math.max(0, ceremony.preSipFill - expectedDrop * sipSample.liquidSipDropRatio);
      }
    }
    return cup.fill;
  }, [cup.fill, sipSample]);

  const cupLiquidVisualState: 'empty' | 'partial' | 'full' =
    displayedCupFill <= 0.04 ? 'empty' : displayedCupFill < 0.55 ? 'partial' : 'full';

  // Procedural steam, early vapor foreshadowing, and ascending vapor staircase inside 1600x900 stage (zero-blur 60fps)
  useEffect(() => {
    const canvas = steamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    let rafId = 0;
    let phase = 0;
    let last = performance.now();
    let smoothedCupSteamX = effectivePlayerSteamXRef.current;
    let smoothedCupSteamY = effectivePlayerSteamYRef.current;
    let smoothedBodeSteamX = BODE_CUP_STAGE_POS.x;
    let smoothedBodeSteamY = BODE_CUP_STAGE_POS.y - 34;

    const drawWisps = (ox: number, oy: number, heatAlpha: number, scale = 1) => {
      for (let i = 0; i < 4; i++) {
        const drift = Math.sin(phase * 0.85 + i * 1.65) * (14 * scale);
        const height = (105 + i * 24) * scale;
        const grad = ctx.createLinearGradient(ox, oy, ox + drift, oy - height);
        grad.addColorStop(0, `rgba(224, 204, 172, ${0.19 * heatAlpha})`);
        grad.addColorStop(0.55, `rgba(216, 181, 121, ${0.1 * heatAlpha})`);
        grad.addColorStop(1, 'rgba(224, 204, 172, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = (5.5 + i * 2) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox + (i - 1.5) * 8 * scale, oy);
        ctx.bezierCurveTo(
          ox + drift * 0.7 - 15 * scale,
          oy - height * 0.35,
          ox - drift * 0.6 + 16 * scale,
          oy - height * 0.7,
          ox + drift + (i - 1.5) * 12 * scale,
          oy - height
        );
        ctx.stroke();
      }
    };

    const drawStaircase = (ox: number, oy: number, intensity: number, stepsCount: number) => {
      const baseRise = stepsCount > 4 ? 260 : 150;
      const sway = world.reducedMotion ? 0 : Math.sin(phase * 0.7) * 6;

      ctx.save();
      const plumeGrad = ctx.createLinearGradient(ox, oy, ox + 135, oy - baseRise);
      plumeGrad.addColorStop(0, `rgba(224, 204, 172, ${0.11 * intensity})`);
      plumeGrad.addColorStop(0.55, `rgba(216, 181, 121, ${0.1 * intensity})`);
      plumeGrad.addColorStop(1, 'rgba(224, 204, 172, 0)');
      ctx.strokeStyle = plumeGrad;
      ctx.lineCap = 'round';
      [40, 22, 11].forEach((lw) => {
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 8);
        ctx.quadraticCurveTo(
          ox + 56 + sway,
          oy - baseRise * 0.54,
          ox + 136 + sway * 1.35,
          oy - baseRise
        );
        ctx.stroke();
      });

      for (let s = 0; s < stepsCount; s++) {
        const t = (s + 0.85) / (stepsCount + 0.6);
        const sx = ox + t * 122 + Math.sin(phase * 0.92 + s * 0.75) * 4.5;
        const sy = oy - 22 - t * (baseRise - 28);
        const treadW = 36 - t * 10;
        const riserH = 16 - t * 3;
        const stepAlpha = Math.sin(t * Math.PI) * 0.52 * intensity;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const puffGrad = ctx.createRadialGradient(
          sx - treadW * 0.08,
          sy - riserH * 0.25,
          2,
          sx,
          sy - riserH * 0.25,
          treadW * 0.92
        );
        puffGrad.addColorStop(0, `rgba(228, 212, 184, ${(stepAlpha * 0.2).toFixed(3)})`);
        puffGrad.addColorStop(0.6, `rgba(216, 181, 121, ${(stepAlpha * 0.08).toFixed(3)})`);
        puffGrad.addColorStop(1, 'rgba(216, 181, 121, 0)');
        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.ellipse(sx, sy - riserH * 0.28, treadW * 0.92, riserH * 0.85, -0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(216, 181, 121, ${(stepAlpha * 0.14).toFixed(3)})`;
        ctx.lineWidth = 15 - t * 3.2;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.56, sy + 1.2);
        ctx.quadraticCurveTo(sx, sy - 1.6, sx + treadW * 0.48, sy);
        ctx.quadraticCurveTo(sx + treadW * 0.52, sy - riserH * 0.55, sx + treadW * 0.44, sy - riserH);
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 204, 172, ${(stepAlpha * 0.32).toFixed(3)})`;
        ctx.lineWidth = 6.2 - t * 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.5, sy + 0.5);
        ctx.quadraticCurveTo(sx, sy - 1.2, sx + treadW * 0.47, sy);
        ctx.quadraticCurveTo(sx + treadW * 0.5, sy - riserH * 0.52, sx + treadW * 0.44, sy - riserH);
        ctx.stroke();

        ctx.strokeStyle = `rgba(235, 219, 192, ${(stepAlpha * 0.56).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.42, sy);
        ctx.quadraticCurveTo(sx, sy - 1.1, sx + treadW * 0.44, sy);
        ctx.lineTo(sx + treadW * 0.42, sy - riserH * 0.82);
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 204, 172, ${(stepAlpha * 0.22).toFixed(3)})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(sx - treadW * 0.46, sy);
        ctx.quadraticCurveTo(
          sx - treadW * 0.84,
          sy - 4 - Math.sin(phase + s) * 2.5,
          sx - treadW * 0.96,
          sy - 12
        );
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const targetBodeX = bodeCupLiftedRef.current ? BODE_CUP_STAGE_POS.x + 114 : BODE_CUP_STAGE_POS.x;
      const targetBodeY = bodeCupLiftedRef.current ? BODE_CUP_STAGE_POS.y - 166 : BODE_CUP_STAGE_POS.y - 34;
      if (!paused && !world.reducedMotion) {
        phase += dt;
        const targetSteamX = effectivePlayerSteamXRef.current;
        const targetSteamY = effectivePlayerSteamYRef.current;
        const followRate = 1 - Math.exp(-dt * 12);
        smoothedCupSteamX += (targetSteamX - smoothedCupSteamX) * followRate;
        smoothedCupSteamY += (targetSteamY - smoothedCupSteamY) * followRate;
        if (Math.abs(targetSteamX - smoothedCupSteamX) < 0.4) {
          smoothedCupSteamX = targetSteamX;
        }
        if (Math.abs(targetSteamY - smoothedCupSteamY) < 0.4) {
          smoothedCupSteamY = targetSteamY;
        }
        const bodeFollow = 1 - Math.exp(-dt * 7.5);
        smoothedBodeSteamX += (targetBodeX - smoothedBodeSteamX) * bodeFollow;
        smoothedBodeSteamY += (targetBodeY - smoothedBodeSteamY) * bodeFollow;
      } else {
        smoothedCupSteamX = effectivePlayerSteamXRef.current;
        smoothedCupSteamY = effectivePlayerSteamYRef.current;
        smoothedBodeSteamX = targetBodeX;
        smoothedBodeSteamY = targetBodeY;
      }

      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // During wide architectural arrival (mov2_limiar) OR salon contemplation (plano_amplo), render gentle warmth near the room's coffee urn/table — not floating frontal-table steam
      const wideHallNow =
        enc.stepId === 'mov2_limiar' ||
        (enc.framing === 'plano_amplo' &&
          !(enc.stepId === 'mov7_olhar_porta' && (enc.doorAttentionDirected || enc.doorDiscovered)));
      if (wideHallNow) {
        drawWisps(1210, 420, 0.48, 0.68);
        drawWisps(392, 610, 0.32, 0.56);
      } else {
        // 1. §16 Unified Bode cup steam — smoothly rises with his held cup when sipping (including naturalCyclePose) and returns to the table
        const bodeSippingNow = bodeCupLiftedRef.current;
        const bodeLookingAtCup =
          enc.bodeIdleBehavior === 'olhar_xicara' || enc.bodePose === 'olhar_xicara';
        const bodeSteamBoost = bodeSippingNow ? 0.38 : bodeLookingAtCup ? 0.68 : 0.52;
        drawWisps(smoothedBodeSteamX, smoothedBodeSteamY, bodeSteamBoost, bodeSippingNow ? 0.62 : 0.72);

        // 2. Item 9: Early brief one-shot vapor foreshadowing tied strictly to the REAL preparation vessel steam origin
        if (step.steamForeshadowPulse && foreshadowStrengthRef.current > 0.02) {
          drawStaircase(smoothedBodeSteamX + 6, smoothedBodeSteamY - 6, foreshadowStrengthRef.current * 0.72, 4);
        }

        // 3. Player's cup steam responds strictly to real cup.fill & cup.heat and tracks live cup X/Y (including unified sip lift)
        if (enc.coffeeServedInEncounter && cup.fill > 0.06 && cup.heat > 0.22) {
          const heatAlpha = Math.min(1, cup.heat) * Math.min(1, cup.fill * 1.45);
          drawWisps(smoothedCupSteamX, smoothedCupSteamY, heatAlpha, 1);
        }

        // 3b. Readiness shimmer during mov6_escutar_trono before the staircase manifests (hesitation cue)
        if (enc.stepId === 'mov6_escutar_trono' && !enc.steamStaircaseActive) {
          const playerCupHot =
            enc.coffeeServedInEncounter && cup.fill >= 0.14 && cup.heat >= 0.3;
          const rx = playerCupHot ? smoothedCupSteamX : smoothedBodeSteamX + 8;
          const ry = playerCupHot ? smoothedCupSteamY : smoothedBodeSteamY - 4;
          const readyPulse = 0.22 + 0.18 * Math.max(0, Math.sin(phase * 1.1));
          drawStaircase(rx, ry, readyPulse, 3);
        }

        // 4. §22 Three-stage emergent vapor staircase:
        // Stage 1 (< 0.38): ordinary rising vapor begins bending/hesitating
        // Stage 2 (0.38..0.78): soft horizontal vapor ledges suggest structure without rigid geometry
        // Stage 3 (>= 0.78): recognizable cellar-matched staircase silhouette emerges from the vapor plume itself
        if (step.showSteamStaircase || enc.steamStaircaseActive) {
          const playerOriginReady =
            enc.steamSource === 'player_cup' &&
            enc.coffeeServedInEncounter &&
            cup.fill > 0.08 &&
            cup.heat > 0.22;
          const ox = playerOriginReady ? smoothedCupSteamX : smoothedBodeSteamX + 8;
          const oy = playerOriginReady ? smoothedCupSteamY : smoothedBodeSteamY - 4;
          const baseHeatAlpha = playerOriginReady
            ? Math.min(1, cup.heat) * Math.min(1, cup.fill * 1.45)
            : 0.86;

          if (steamFormationRatio < 0.38) {
            drawWisps(ox, oy, baseHeatAlpha * 1.1, 1.15);
            drawStaircase(ox, oy, baseHeatAlpha * 0.22, 2);
          } else if (steamFormationRatio < 0.78) {
            drawWisps(ox, oy, baseHeatAlpha * 0.72, 1.05);
            drawStaircase(ox, oy, baseHeatAlpha * 0.64, 4);
          } else {
            drawStaircase(ox, oy, baseHeatAlpha * Math.max(0.75, steamFormationRatio), 7);
          }
        }
      }

      if (!world.reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    world.reducedMotion,
    enc.stepId,
    enc.framing,
    enc.doorAttentionDirected,
    enc.doorDiscovered,
    enc.coffeeServedInEncounter,
    enc.steamStaircaseActive,
    enc.steamSource,
    step.showSteamStaircase,
    step.steamForeshadowPulse,
    steamFormationRatio,
    cup.fill,
    cup.heat,
    cupStagePos.x,
    cupStagePos.y,
  ]);

  // Direct pointer drag manipulation of the real ceramic cup on the oak surface (locked steadily while Bode pours)
  const handleCupPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!showPlayerCup || paused || bodeCoffeeService || isSippingAnim || isPouringAnim) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const grabDxStage = (e.clientX - (rect.left + rect.width / 2)) / Math.max(0.25, stageScale);
    const grabDyStage = (e.clientY - (rect.top + rect.height / 2)) / Math.max(0.25, stageScale);
    setCupGrabOffset({ x: grabDxStage, y: grabDyStage });
    setDragSipIntent(null);
    dragSipIntentRef.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const exactStartStage = mapCupToStageCoordsFloat(cup.x, cup.y);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startStageX: exactStartStage.x,
      startStageY: exactStartStage.y,
      origLogicalX: cup.x,
      origLogicalY: cup.y,
      moved: false,
    };
    setDraggingCup(true);
  };

  // Item 23: Distinguish pause from cancel during cup drag — freeze while paused and only finalize on resume if pointer was released
  const cupReleasedWhilePausedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!paused) {
      if (cupReleasedWhilePausedRef.current && dragStartRef.current) {
        const start = dragStartRef.current;
        dragStartRef.current = null;
        dragSipIntentRef.current = null;
        setDraggingCup(false);
        setDragSipIntent(null);
        setCupGrabOffset({ x: 0, y: 0 });
        if (start.moved) {
          onSettleCup?.();
        }
      }
      cupReleasedWhilePausedRef.current = false;
      return;
    }
    const handleReleaseDuringPause = () => {
      if (dragStartRef.current) {
        cupReleasedWhilePausedRef.current = true;
      }
    };
    window.addEventListener('pointerup', handleReleaseDuringPause);
    window.addEventListener('pointercancel', handleReleaseDuringPause);
    return () => {
      window.removeEventListener('pointerup', handleReleaseDuringPause);
      window.removeEventListener('pointercancel', handleReleaseDuringPause);
    };
  }, [paused, onSettleCup]);

  const handleCupPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused) return;
    const start = dragStartRef.current;
    if (!start) return;

    const dxPx = e.clientX - start.pointerX;
    const dyPx = e.clientY - start.pointerY;
    if (Math.hypot(dxPx, dyPx) > 6) {
      start.moved = true;
    }
    if (!start.moved) return;

    const dxStage = dxPx / Math.max(0.25, stageScale);
    const dyStage = dyPx / Math.max(0.25, stageScale);

    const intent = evaluateCupDragSipIntent({
      startStageX: start.startStageX,
      startStageY: start.startStageY,
      curStageX: start.startStageX + dxStage,
      curStageY: start.startStageY + dyStage,
      canSip: canLegitimatelySipInActiveScene(latestWorldRef.current).canSip,
      reducedMotion: world.reducedMotion,
    });
    dragSipIntentRef.current = intent.intentRatio > 0 ? intent : null;
    setDragSipIntent(intent.intentRatio > 0 ? intent : null);

    // Part I — Item 3: Convert pointer displacement through the exact inverse of mapCupToStageCoords
    // so the touched local contact point stays locked 1:1 to hand and pointer during normal oak sliding,
    // while pull-toward-self lift/tilt dampening and table boundaries remain untouched.
    const damp = intent.intentRatio > 0.25 ? 1 - intent.intentRatio * 0.65 : 1;
    const nextLogical = mapStageCoordsToCupLogical(
      start.startStageX + dxStage * damp,
      start.startStageY + dyStage * damp
    );
    onMoveCup(nextLogical.x, nextLogical.y, {
      gestureOrigin: { x: start.origLogicalX, y: start.origLogicalY },
    });
  };

  const handleCupPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    // Part I — Item 4: Never trigger sip, touch, menu, or settle while paused!
    // Mark release so the resume effect cleanly settles without an accidental gesture completion.
    if (paused) {
      if (dragStartRef.current) {
        cupReleasedWhilePausedRef.current = true;
      }
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer already released
      }
      return;
    }
    const start = dragStartRef.current;
    const committedSipIntent = dragSipIntentRef.current;
    dragStartRef.current = null;
    dragSipIntentRef.current = null;
    setDraggingCup(false);
    setDragSipIntent(null);
    setCupGrabOffset({ x: 0, y: 0 });
    if (
      start &&
      start.moved &&
      committedSipIntent?.readyToSip &&
      canLegitimatelySipInActiveScene(latestWorldRef.current).canSip
    ) {
      // Part I — Item 1: Continue directly from the exact lift/tilt/scale reached during drag with ZERO snap-back!
      initiateUnifiedSip(0.2, {
        liftY: committedSipIntent.previewLiftY,
        tiltDeg: committedSipIntent.previewTiltDeg,
        scale: committedSipIntent.previewScale,
        offsetX: 0,
      });
    } else if (start && start.moved) {
      onSettleCup?.();
    } else if (start && !start.moved) {
      const curEnc = latestWorldRef.current.encounter001;
      const isNarrativeWarmContact =
        !curEnc.isDwellingInSilence &&
        curEnc.coffeeServedInEncounter &&
        (curEnc.stepId === 'mov6_cao_trancado' || curEnc.stepId === 'mov6_resistencia_sombra');
      onTouchCup();
      triggerPlayerHand('cup_embrace', 2150);
      if (isNarrativeWarmContact) {
        setCupMenuOpen(false);
      } else {
        setCupMenuOpen((prev) => !prev);
      }
    }
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const bodeCoffeeService = world.bodeCoffeeService?.active ? world.bodeCoffeeService : null;
  const servicePoseOverride: BodePose | null = bodeCoffeeService
    ? bodeCoffeeService.phase === 'delivering'
      ? 'servir_cafe'
      : bodeCoffeeService.phase === 'drinking'
        ? 'beber'
        : 'sorriso_discreto'
    : null;
  const hasProtectedManifestation =
    enc.stepId === 'mov7_vapor_escada' ||
    enc.stepId === 'mov7_olhar_porta' ||
    enc.stepId === 'mov8_empurra_xicara' ||
    enc.steamManifestationPhase === 'hesitating';
  const synchronizedBodePose: BodePose = resolveSynchronizedBodePose({
    episodeId: '001',
    stepId: enc.stepId,
    basePose: enc.bodePose,
    activeUnit: activeReadingUnit,
    hasProtectedManifestation,
    servicePoseOverride,
    isPouring: isPouringAnim,
    naturalCyclePose,
    isDwellingInSilence: enc.isDwellingInSilence,
    isFreeLingering: step.isFreeLingering,
  });

  const allowFreeSugar = canAddSugarFreelyInActiveEpisode(world);
  const kettleActive = Boolean(world.kettleService && world.kettleService.phase !== 'resting');
  const isManipulatingTableObject = draggingCup || kettleActive;

  const canClickDoor =
    step.canInspectDoor || enc.doorAttentionDirected || enc.doorDiscovered;
  const cupNeedsRefill = enc.coffeeServedInEncounter && (cup.fill <= 0.16 || cup.heat <= 0.3);
  const isEstablishingArrival = enc.stepId === 'mov2_limiar';
  const isDoorFocus =
    enc.stepId === 'mov7_olhar_porta' && (enc.doorAttentionDirected || enc.doorDiscovered);
  const isSalonContemplation =
    enc.framing === 'plano_amplo' &&
    !isEstablishingArrival &&
    !isDoorFocus &&
    (enc.isDwellingInSilence || step.isFreeLingering);
  const showWideHallScene =
    isEstablishingArrival || isSalonContemplation || (enc.framing === 'plano_amplo' && !isDoorFocus);
  // Part II — Items 5 & 6 + Part III — Item 9: Single unified effective visual pose governing sprite,
  // foreground layer, breathing, cup visibility, and acting motion.
  const devilActingPose: BodePose | null =
    enc.stepId === 'mov3_pergunta_diabo'
      ? devilReactionPhase === 'finishing_prep'
        ? 'servir_cafe'
        : devilReactionPhase === 'setting_kettle'
          ? 'maos_juntas'
          : 'escuta'
      : null;
  const effectiveBodePose: BodePose =
    devilActingPose ??
    (isEstablishingArrival
      ? 'servir_cafe'
      : resolveUnifiedBodeEffectivePose({
          synchronizedPose: synchronizedBodePose,
          isPouringAny: isPouringAnim,
          isBodeBehindCounter: showWideHallScene,
          isManipulatingPlayerCup: draggingCup || kettleActive,
          cupInteractionSignificance:
            kettleActive || (dragSipIntent?.intentRatio ?? 0) >= 0.35 ? 'meaningful' : 'routine',
        }));
  bodeCupLiftedRef.current = effectiveBodePose === 'beber';
  const activePose = POSE_ASSET_MAP[effectiveBodePose] ?? POSE_ASSET_MAP.repouso;
  const bodePosture: BodePostureRegime = showWideHallScene ? 'standing' : 'seated';
  const bodeSpriteSrc = resolveBodePoseAsset(effectiveBodePose, undefined, bodePosture);
  const bodeIsSeatedSprite = isSeatedBodeSprite(bodeSpriteSrc);
  const bodeFrontLayerSrc = resolveBodeForegroundLayer(bodeSpriteSrc, bodePosture);
  const syncedBodeCrossfade = useSynchronizedBodeCrossfade(
    bodeSpriteSrc,
    bodeFrontLayerSrc,
    world.reducedMotion,
    isPouringAnim ? 460 : 720
  );
  const hasActiveBodeForegroundLayer = Boolean(
    bodeFrontLayerSrc ||
      syncedBodeCrossfade.foreground.slotSrc.a ||
      syncedBodeCrossfade.foreground.slotSrc.b
  );
  const pourGeometry =
    isPouringAnim && showPlayerCup && !showWideHallScene && bodeIsSeatedSprite
      ? computePourServingGeometry(
          { x: cupStagePos.x - 6, y: cupStagePos.y - 34 },
          { kettleVariant: 'copper' }
        )
      : null;
  const pourPhaseState = resolvePourPhaseState(
    pourPhase,
    { x: cupStagePos.x - 6, y: cupStagePos.y - 34 },
    { x: cupStagePos.x, y: cupStagePos.y - 54 },
    pourGeometry
  );
  effectivePlayerSteamXRef.current =
    pourPhaseState.effectiveSteamOrigin.x + (sipSample?.steamOffsetX ?? 0);
  effectivePlayerSteamYRef.current =
    cupStagePos.y - 54 + (sipSample?.steamOffsetY ?? dragSipIntent?.previewLiftY ?? 0);
  const devilReactionShiftCss =
    enc.stepId === 'mov3_pergunta_diabo' && devilReactionPhase === 'finishing_prep'
      ? ' translate3d(-6px, 4px, 0)'
      : enc.stepId === 'mov3_pergunta_diabo' && devilReactionPhase === 'setting_kettle'
        ? ' translate3d(0px, 6px, 0)'
        : enc.stepId === 'mov3_pergunta_diabo' && devilReactionPhase === 'turning_gaze'
          ? ' translate3d(2px, -2px, 0) scale(1.008)'
          : '';
  const bodeTransformCss =
    pourPhaseState.bodeShiftX !== 0 || pourPhaseState.bodeShiftY !== 0
      ? `${activePose.transformStyle} translate3d(${pourPhaseState.bodeShiftX}px, ${pourPhaseState.bodeShiftY}px, 0)`
      : `${activePose.transformStyle}${devilReactionShiftCss}`;
  const bodeTransitionCss = world.reducedMotion
    ? 'none'
    : isPouringAnim
      ? 'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), filter 460ms ease-out'
      : 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease-out';
  const pourPhaseDurationMs =
    pourPhase === 'approaching'
      ? POUR_SEQUENCE_TIMINGS_MS.standard.approaching
      : pourPhase === 'pouring'
        ? POUR_SEQUENCE_TIMINGS_MS.standard.pouring
        : pourPhase === 'retreating'
          ? POUR_SEQUENCE_TIMINGS_MS.standard.retreating
          : POUR_SEQUENCE_TIMINGS_MS.standard.approaching;
  const {
    vitality: bodeVitality,
    vitalityTransformCss: bodeVitalityTransformCss,
    canBlinkNow: bodeCanBlink,
  } = useBodeVitality({
    spriteSrc: bodeSpriteSrc,
    paused,
    reducedMotion: world.reducedMotion,
    isContemplative: enc.isDwellingInSilence || step.isFreeLingering,
    dramaticStillness: dramaticStillness001,
    suppressHeavySigh:
      isPouringAnim || effectiveBodePose === 'beber' || effectiveBodePose === 'servir_cafe',
    isDistantWideHall: showWideHallScene,
    activePose: effectiveBodePose,
    pourPhase,
    pourPhaseDurationMs,
  });
  const focusTarget: NarrativeFocusTarget = isDoorFocus ? 'door' : 'default';
  const cameraTransform = getSharedCameraTransform(enc.framing, 0, focusTarget);
  const showContextualFramingReturn =
    !enc.isDwellingInSilence &&
    !isEstablishingArrival &&
    !step.isFreeLingering &&
    (isSalonContemplation || enc.framing === 'plano_detalhe' || enc.framing === 'plano_aproximado');

  return (
    <section
      ref={rootRef}
      aria-label="Encontro à mesa com O Bode — Xícara 001"
      data-testid="encounter-001-view"
      data-step={enc.stepId}
      data-framing={enc.framing}
      data-arrival-wide={isEstablishingArrival ? 'true' : 'false'}
      data-salon-contemplation={isSalonContemplation ? 'true' : 'false'}
      data-backdrop={showWideHallScene ? 'sala_principal' : 'cafeteria_habitada'}
      data-frontal-table={showWideHallScene ? 'false' : 'true'}
      data-bode-pose={effectiveBodePose}
      data-dwelling-silence={enc.isDwellingInSilence ? 'true' : 'false'}
      data-steam-staircase={step.showSteamStaircase || enc.steamStaircaseActive ? 'true' : 'false'}
      data-steam-phase={enc.steamManifestationPhase ?? (enc.steamStaircaseActive ? 'formed' : 'idle')}
      data-steam-foreshadow={step.steamForeshadowPulse ? 'true' : 'false'}
      data-door-discovered={enc.doorDiscovered ? 'true' : 'false'}
      data-stage-paused={paused ? 'true' : undefined}
      className="relative h-screen w-screen overflow-hidden bg-[#17191E] select-none"
      onClick={(e) => {
        if (cupMenuOpen) {
          setCupMenuOpen(false);
          return;
        }
        // Item 6: Never advance narrative dialogue by clicking arbitrary empty scene backdrop.
        // Clicking empty space while zoomed into detail calmly returns to the shared table.
        const target = e.target as HTMLElement | null;
        if (
          !paused &&
          !hudHidden &&
          !workshopOpen &&
          !isManipulatingTableObject &&
          enc.framing === 'plano_detalhe' &&
          !target?.closest('button, a, input, textarea, [role="button"], [data-testid="encounter-dialogue-area"], [data-testid="dialogue-retracted-bar"]')
        ) {
          onChangeFraming('plano_encontro');
        }
      }}
    >
      {/* UNIFIED 1600x900 SHARED WORLD-SPACE STAGE — Aspect-ratio-proof spatial unity */}
      <div
        data-testid="encounter-world-stage"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: `${STAGE_W}px`,
          height: `${STAGE_H}px`,
          transformOrigin: 'center center',
          transform: `translate(-50%, -50%) scale(${stageScale}) ${cameraTransform}`,
          transition: world.reducedMotion ? 'none' : 'transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* LAYER 0: Architectural Backdrop — True wide sala_principal.webp on entry (mov2_limiar) and salon contemplation (plano_amplo), crossfading into seated cafeteria_habitada.webp */}
        <img
          src={ASSETS.cafeteriaHabitada}
          alt="Interior habitado da cafeteria numa manhã escura e chuvosa, com janela alta arqueada à esquerda, estante de livros antigos sob lâmpada baixa ao centro e porta estreita de madeira escura entreaberta ao fundo à direita"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-fill transition-opacity duration-700"
          style={{ opacity: showWideHallScene ? 0 : 1 }}
        />
        <img
          src={ASSETS.sala}
          alt="Salão amplo da cafeteria do limiar visto da entrada, com arcos escuros, janela chuvosa à esquerda, mesas de madeira e o balcão com bule de cobre ao fundo à direita"
          referrerPolicy="no-referrer"
          data-testid="arrival-wide-backdrop"
          className="absolute inset-0 h-full w-full object-fill pointer-events-none transition-opacity duration-700"
          style={{ opacity: showWideHallScene ? 1 : 0 }}
        />

        {/* Animated cold morning rain on the left arched café window */}
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[2]"
          aria-hidden="true"
        />

        {/* Subtle warm-lamp / cool-morning-rain atmospheric unity veil */}
        <div
          className="absolute inset-0 pointer-events-none z-[3]"
          style={{
            background: showWideHallScene
              ? 'radial-gradient(ellipse at 52% 38%, rgba(216, 181, 121, 0.08) 0%, rgba(16, 17, 21, 0.16) 58%, rgba(12, 13, 16, 0.52) 100%)'
              : 'radial-gradient(ellipse at 50% 34%, rgba(216, 181, 121, 0.11) 0%, rgba(23, 25, 30, 0.18) 56%, rgba(23, 25, 30, 0.56) 100%)',
          }}
        />

        {/* Item 7: Direct spatial arrival hotspot on the wooden table & chair in wide sala_principal (mov2_limiar) */}
        {isEstablishingArrival && !paused && (
          <button
            type="button"
            data-testid="arrival-table-hotspot-001"
            onClick={(e) => {
              e.stopPropagation();
              onAdvance('aproximar_mesa');
            }}
            aria-label="Aproximar-se da mesa e da cadeira diante do balcão"
            title="Aproximar-se da mesa"
            style={{
              left: '485px',
              top: '515px',
              width: '490px',
              height: '250px',
            }}
            className="group absolute z-[11] cursor-pointer rounded-2xl bg-transparent border-0 outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/45"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 55%, rgba(216, 181, 121, 0.14) 0%, rgba(216, 181, 121, 0) 70%)',
              }}
            />
          </button>
        )}

        {/* Item 7: Direct spatial seating hotspot on the oak tabletop during mov3_contato_preparo */}
        {!showWideHallScene && enc.stepId === 'mov3_contato_preparo' && !paused && (
          <button
            type="button"
            data-testid="seat-table-hotspot-001"
            onClick={(e) => {
              e.stopPropagation();
              onAdvance('sentar_diante');
            }}
            aria-label="Sentar-se diante do Bode à mesa"
            title="Sentar-se à mesa"
            style={{
              left: '420px',
              top: '610px',
              width: '760px',
              height: '185px',
            }}
            className="group absolute z-[17] cursor-pointer rounded-2xl bg-transparent border-0 outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/40"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 55%, rgba(216, 181, 121, 0.12) 0%, rgba(216, 181, 121, 0) 68%)',
              }}
            />
          </button>
        )}

        {/* LAYER 1: Narrow Dark Ajar Cellar Door Hitbox — Etapa 3.1: strictly mounted & focusable ONLY when canClickDoor is true (remains part of backdrop art beforehand) */}
        {!showWideHallScene && canClickDoor && (
          <button
            type="button"
            data-testid="encounter-cellar-door"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setDoorWhisperNonce((n) => n + 1);
              onInspectDoor();
            }}
            aria-label={
              enc.doorDiscovered
                ? 'Observar a porta estreita e entreaberta do porão ao fundo'
                : 'Observar a porta entreaberta indicada pelo Bode ao fundo à direita'
            }
            style={{
              left: `${DOOR_STAGE_RECT.left}px`,
              top: `${DOOR_STAGE_RECT.top}px`,
              width: `${DOOR_STAGE_RECT.width}px`,
              height: `${DOOR_STAGE_RECT.height}px`,
            }}
            className="group absolute z-[6] cursor-pointer rounded-t-[120px] bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/40 transition-opacity duration-700"
          >
            <span
              className={`pointer-events-none absolute inset-0 rounded-t-[120px] transition-opacity duration-700 ${
                enc.doorDiscovered
                  ? 'opacity-0 group-hover:opacity-100'
                  : 'opacity-65 group-hover:opacity-100'
              }`}
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(216, 181, 121, 0.16) 0%, rgba(216, 181, 121, 0) 72%)',
              }}
            />
            <span className="sr-only">Porta estreita entreaberta ao fundo</span>
          </button>
        )}

        {/* LAYER 2: O Bode — Standing behind central oak counter in wide sala_principal, then seated host across the oak table */}
        <div
          key={showWideHallScene ? 'bode-wide-hall' : 'bode-seated-table'}
          data-testid="bode-stage-actor-001"
          data-bode-regime={bodeRegime001}
          role={!showWideHallScene && enc.isDwellingInSilence ? 'button' : undefined}
          tabIndex={!showWideHallScene && enc.isDwellingInSilence ? 0 : undefined}
          aria-label={
            !showWideHallScene && enc.isDwellingInSilence
              ? 'Retomar a conversa com o Bode'
              : undefined
          }
          title={
            !showWideHallScene && enc.isDwellingInSilence
              ? 'Clique no Bode para retomar a conversa'
              : undefined
          }
          onClick={(e) => {
            if (showWideHallScene || paused || !enc.isDwellingInSilence) return;
            e.stopPropagation();
            onExitSilence();
          }}
          onKeyDown={(e) => {
            if (showWideHallScene || paused || !enc.isDwellingInSilence) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onExitSilence();
            }
          }}
          className={`group absolute z-[10] flex items-end justify-center focus:outline-none ${
            showWideHallScene || !enc.isDwellingInSilence
              ? 'pointer-events-none'
              : 'pointer-events-auto cursor-pointer'
          }`}
          style={{
            left: showWideHallScene
              ? '590px'
              : bodeIsSeatedSprite
                ? `${SEATED_BODE_STAGE_RECT.left}px`
                : '515px',
            bottom: showWideHallScene
              ? '344px'
              : bodeIsSeatedSprite
                ? `${SEATED_BODE_STAGE_RECT.bottom}px`
                : '252px',
            width: showWideHallScene
              ? '256px'
              : bodeIsSeatedSprite
                ? `${SEATED_BODE_STAGE_RECT.width}px`
                : '570px',
            height: showWideHallScene
              ? '336px'
              : bodeIsSeatedSprite
                ? `${SEATED_BODE_STAGE_RECT.height}px`
                : '568px',
          }}
        >
          <LivingBodeBody
            spriteSrc={bodeSpriteSrc}
            alt={`O Bode, anfitrião da cafeteria, ${activePose.altPose}`}
            vitality={bodeVitality}
            vitalityTransformCss={bodeVitalityTransformCss}
            canBlinkNow={bodeCanBlink}
            poseTransformCss={bodeTransformCss}
            poseTransitionCss={bodeTransitionCss}
            imgClassName={`drop-shadow-[0_18px_34px_rgba(0,0,0,0.82)] ${
              !showWideHallScene ? 'group-hover:brightness-[1.06]' : ''
            }`}
            filterCss={showWideHallScene ? 'brightness(0.84) contrast(1.04)' : undefined}
            maskCss={
              showWideHallScene
                ? 'linear-gradient(to bottom, black 0%, black 70%, transparent 94%)'
                : undefined
            }
            reducedMotion={world.reducedMotion}
            isDistantWideHall={showWideHallScene}
            isUrgentAction={isPouringAnim}
            syncedCrossfade={syncedBodeCrossfade.body}
          />
        </div>

        {/* Soft ambient occlusion & frontal oak tabletop ONLY when seated at the shared table (NEVER on mov2_limiar or wide salon contemplation!) */}
        {!showWideHallScene && (
          <>
            <div
              className="absolute inset-x-0 pointer-events-none z-[12]"
              style={{
                bottom: `${TABLE_HEIGHT_PX}px`,
                height: '112px',
                background:
                  'linear-gradient(to top, rgba(16, 14, 15, 0.84) 0%, rgba(16, 14, 15, 0) 100%)',
              }}
            />

            {/* LAYER 3: Clean Frontal Aged Oak Tabletop Surface */}
            <img
              src={ASSETS.mesaFrontal}
              alt=""
              aria-hidden="true"
              data-testid="frontal-oak-table-001"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[15]"
            />

            {/* Subtle Rembrandt contact shadow along rear oak edge where seated Bode meets the table */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-[15]"
              style={{
                left: '440px',
                top: `${TABLE_TOP_Y - 1}px`,
                width: '720px',
                height: '20px',
                background:
                  'radial-gradient(ellipse 68% 100% at 50% 0%, rgba(7,5,4,0.72) 0%, rgba(7,5,4,0.34) 52%, rgba(7,5,4,0) 100%)',
              }}
            />

            {/* Warm brass-lamp & live Mesa Viva candle warmth pool across the oak grain */}
            <div
              className="absolute inset-x-0 bottom-0 pointer-events-none z-[16] transition-opacity duration-700"
              style={{
                height: `${TABLE_HEIGHT_PX}px`,
                background: candle.active
                  ? 'radial-gradient(ellipse at 82% 46%, rgba(235, 178, 98, 0.2) 0%, rgba(216, 181, 121, 0.11) 38%, rgba(23, 25, 30, 0.54) 100%)'
                  : 'radial-gradient(ellipse at 56% 35%, rgba(216, 181, 121, 0.11) 0%, rgba(89, 67, 49, 0.03) 48%, rgba(23, 25, 30, 0.56) 100%)',
              }}
            />

            {/* Coordinated Foreground Table-Crossing Layer for Seated Bode (hands & pouring coffee ribbon above oak edge) */}
            {hasActiveBodeForegroundLayer && (
              <div
                aria-hidden="true"
                data-testid="bode-foreground-table-layer-001"
                className="pointer-events-none absolute z-[16] flex items-end justify-center"
                style={{
                  left: `${SEATED_BODE_STAGE_RECT.left}px`,
                  bottom: `${SEATED_BODE_STAGE_RECT.bottom}px`,
                  width: `${SEATED_BODE_STAGE_RECT.width}px`,
                  height: `${SEATED_BODE_STAGE_RECT.height}px`,
                }}
              >
                <LivingBodeForeground
                  frontLayerSrc={bodeFrontLayerSrc}
                  vitalityTransformCss={bodeVitalityTransformCss}
                  poseTransformCss={bodeTransformCss}
                  poseTransitionCss={bodeTransitionCss}
                  imgClassName="drop-shadow-[0_4px_6px_rgba(0,0,0,0.48)]"
                  reducedMotion={world.reducedMotion}
                  isUrgentAction={isPouringAnim}
                  syncedCrossfade={syncedBodeCrossfade.foreground}
                />
              </div>
            )}
          </>
        )}

        {/* Shared Mesa Viva Brass Candle directly on the left edge of the oak tabletop (live simulation sync) */}
        {!showWideHallScene && onToggleCandle && (
          <button
            type="button"
            data-testid="table-candle-001"
            data-lit={candle.active ? 'true' : 'false'}
            data-sim-light={tableSim.totalLight.xicara.toFixed(2)}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCandle();
            }}
            aria-label={candle.active ? 'Apagar a vela baixa sobre a mesa' : 'Acender a vela baixa sobre a mesa'}
            title={candle.active ? 'Apagar a vela baixa' : 'Acender a vela baixa'}
            className="group absolute z-[19] w-[72px] h-[112px] cursor-pointer focus-visible:outline-2 rounded-sm"
            style={{
              left: `${CANDLE_STAGE_POS.x}px`,
              top: `${CANDLE_STAGE_POS.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {candle.active && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[6px] -translate-x-1/2 w-[56px] h-[56px] rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,222,150,0.68) 0%, rgba(216,148,68,0.24) 48%, transparent 76%)',
                  }}
                />
                <svg
                  viewBox="0 0 24 32"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[11px] -translate-x-1/2 w-[16px] h-[22px] z-[2]"
                >
                  <path
                    d="M12 2 C16 10, 18 16, 12 26 C6 16, 8 10, 12 2 Z"
                    fill="#F3B85B"
                    opacity="0.92"
                  />
                  <path
                    d="M12 8 C14.5 13, 15 17, 12 23 C9 17, 9.5 13, 12 8 Z"
                    fill="#FFF4D1"
                    opacity="0.95"
                  />
                </svg>
              </>
            )}
            <img
              src={ASSETS.velaSprite}
              alt={candle.active ? 'Vela baixa acesa sobre a madeira' : 'Vela baixa apagada sobre a madeira'}
              draggable={false}
              className={`relative w-full h-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.84)] transition-transform duration-300 group-hover:scale-105 ${
                candle.active ? 'brightness-110' : 'brightness-90'
              }`}
            />
          </button>
        )}

        {/* Shared Coffee Ring Marks & Bode's Tabletop Cup — ONLY when seated at the oak table (NOT on mov2_limiar or wide salon contemplation!) */}
        {!showWideHallScene && (
          <>
            {world.coffeeRings.map((ring, idx) => {
              const rPos = mapCupToStageCoords(ring.x, ring.y);
              return (
                <div
                  key={`enc-ring-${idx}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-[17] rounded-full border border-[#321f14]"
                  style={{
                    left: `${rPos.x}px`,
                    top: `${rPos.y + 18}px`,
                    width: '92px',
                    height: '32px',
                    transform: 'translate(-50%, -50%)',
                    opacity: ring.opacity * 1.4,
                  }}
                />
              );
            })}

            {/* Bode's Own Modest Stoneware Cup (across the table; disappears cleanly while he raises it to drink) */}
            <div
              data-testid="bode-tabletop-cup"
              data-lifted={effectiveBodePose === 'beber' ? 'true' : 'false'}
              aria-hidden="true"
              className="pointer-events-none absolute z-[18] transition-all duration-400 ease-out"
              style={{
                left: `${BODE_CUP_STAGE_POS.x}px`,
                top: `${BODE_CUP_STAGE_POS.y}px`,
                transform:
                  effectiveBodePose === 'beber'
                    ? 'translate(-50%, -62%) scale(0.95)'
                    : 'translate(-50%, -50%) scale(1)',
                opacity: effectiveBodePose === 'beber' ? 0 : 1,
              }}
            >
              <div className="absolute left-1/2 bottom-1 w-24 h-6 -translate-x-1/2 rounded-full bg-black/62 blur-md" />
              <img
                src={ASSETS.xicara}
                alt=""
                referrerPolicy="no-referrer"
                className="relative w-[126px] h-auto object-contain brightness-[0.74] contrast-[1.05]"
              />
            </div>
          </>
        )}

        {/* Dynamic gravity-driven coffee pour stream — animated 60fps entry, flow shimmer, ripples, and spout pinch-off */}
        {pourPhaseState.showLiquidStream && pourGeometry && (
          <AnimatedPourStream
            arc={pourGeometry.arc}
            pourPhase={pourPhase}
            durationMs={POUR_SEQUENCE_TIMINGS_MS.standard.pouring}
            paused={paused}
            reducedMotion={world.reducedMotion}
            testId="encounter-pour-stream"
          />
        )}

        {/* Optional free copper kettle service after Bode serves first coffee (§11) */}
        {!showWideHallScene &&
          onPickUpKettle &&
          onMoveHeldKettle &&
          onTiltKettle &&
          onStepKettlePour &&
          onSetDownKettle && (
            <FreeKettleServiceProp
              world={world}
              stageScale={stageScale}
              paused={paused}
              workshopBrewMode={workshopOpen}
              hiddenByBodePour={effectiveBodePose === 'servir_cafe' || isPouringAnim}
              onPickUpKettle={onPickUpKettle}
              onMoveHeldKettle={onMoveHeldKettle}
              onTiltKettle={onTiltKettle}
              onStepKettlePour={onStepKettlePour}
              onSetDownKettle={onSetDownKettle}
            />
          )}

        {/* LAYER 4: Player's Real Manipulable Ceramic Cup & Saucer (synced to tableObjects.xicara; hidden during wide salon contemplation) */}
        {showPlayerCup && !showWideHallScene && (
          <div
            data-testid="encounter-player-cup"
            data-fill={cup.fill.toFixed(2)}
            data-heat={cup.heat.toFixed(2)}
            data-liquid-state={cupLiquidVisualState}
            data-sipping={isSippingAnim ? 'true' : 'false'}
            data-sip-intent={dragSipIntent ? dragSipIntent.intentRatio.toFixed(2) : '0'}
            data-x={Math.round(cup.x)}
            data-y={Math.round(cup.y)}
            role="button"
            tabIndex={0}
            aria-label={`Sua xícara de cerâmica (${
              cupLiquidVisualState === 'empty'
                ? 'vazia sobre o pires'
                : cupLiquidVisualState === 'partial'
                  ? 'com café parcialmente bebido'
                  : 'cheia de café quente'
            }). Clique para interagir, arraste sobre a madeira ou puxe em sua direção para beber.`}
            onPointerDown={handleCupPointerDown}
            onPointerMove={handleCupPointerMove}
            onPointerUp={handleCupPointerUp}
            onPointerCancel={() => {
              if (dragStartRef.current?.moved) onSettleCup?.();
              dragStartRef.current = null;
              dragSipIntentRef.current = null;
              setDraggingCup(false);
              setDragSipIntent(null);
            }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const curEnc = latestWorldRef.current.encounter001;
                const isNarrativeWarmContact =
                  !curEnc.isDwellingInSilence &&
                  curEnc.coffeeServedInEncounter &&
                  (curEnc.stepId === 'mov6_cao_trancado' || curEnc.stepId === 'mov6_resistencia_sombra');
                onTouchCup();
                triggerPlayerHand('cup_embrace', 2150);
                if (isNarrativeWarmContact) {
                  setCupMenuOpen(false);
                } else {
                  setCupMenuOpen((prev) => !prev);
                }
              }
            }}
            className={`group absolute z-[21] touch-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D8B579]/55 rounded-full ${
              draggingCup ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            data-service-phase={bodeCoffeeService?.phase ?? 'idle'}
            data-pour-phase={pourPhase}
            data-cup-align-dx={pourPhaseState.cupAlignDx}
            style={{
              left: `${cupStagePos.x + pourPhaseState.cupAlignDx}px`,
              top: `${cupStagePos.y}px`,
              width: '188px',
              opacity: bodeCoffeeService?.phase === 'drinking' ? 0 : 1,
              pointerEvents: bodeCoffeeService ? 'none' : 'auto',
              transform: `translate(-50%, -50%) ${draggingCup ? 'scale(1.03)' : 'scale(1)'}`,
              transition:
                draggingCup || world.reducedMotion
                  ? 'none'
                  : 'left 430ms cubic-bezier(0.22, 1, 0.36, 1), top 430ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, transform 220ms ease',
            }}
          >
            {/* Contact shadow grounding saucer directly onto dark oak grain */}
            <div
              className="pointer-events-none absolute left-1/2 bottom-[7%] w-[86%] h-[22%] -translate-x-1/2 rounded-full bg-black/78 blur-md"
              style={{
                opacity: sipSample
                  ? Number((0.9 - sipSample.saucerDetachedRatio * 0.22).toFixed(2))
                  : dragSipIntent
                    ? Number((0.9 - dragSipIntent.intentRatio * 0.16).toFixed(2))
                    : 0.9,
              }}
            />

            {/* Item 5: Clean stoneware ceramic saucer remains grounded on oak table while cup + hand lift together */}
            {((sipSample && sipSample.saucerDetachedRatio > 0.02) ||
              (dragSipIntent && dragSipIntent.saucerDetachedRatio > 0.04)) && (
              <div
                data-testid="encounter-grounded-saucer-001"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[3%] bottom-[5%] h-[38%]"
                style={{
                  opacity: Number(
                    Math.min(
                      1,
                      (sipSample
                        ? sipSample.saucerDetachedRatio
                        : (dragSipIntent?.saucerDetachedRatio ?? 0) * 0.85) * 3.2
                    ).toFixed(2)
                  ),
                }}
              >
                <svg
                  viewBox="0 0 188 74"
                  className="h-full w-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)]"
                >
                  <defs>
                    <radialGradient id="saucerGlaze001" cx="46%" cy="42%" r="58%">
                      <stop offset="0%" stopColor="#b89d78" />
                      <stop offset="48%" stopColor="#836647" />
                      <stop offset="82%" stopColor="#513c29" />
                      <stop offset="100%" stopColor="#2c1f15" />
                    </radialGradient>
                    <radialGradient id="saucerWell001" cx="50%" cy="48%" r="54%">
                      <stop offset="0%" stopColor="#2a1e15" />
                      <stop offset="68%" stopColor="#4c3827" />
                      <stop offset="100%" stopColor="#6f543a" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Stoneware foot shadow */}
                  <ellipse cx="94" cy="48" rx="84" ry="22" fill="rgba(8,5,3,0.72)" />
                  {/* Lower stoneware saucer profile */}
                  <ellipse cx="94" cy="43" rx="82" ry="23" fill="#3a291c" />
                  {/* Glazed top rim & dish surface */}
                  <ellipse cx="94" cy="39" rx="81" ry="22" fill="url(#saucerGlaze001)" stroke="rgba(222,196,158,0.34)" strokeWidth="1.2" />
                  {/* Inner recessed stoneware well revealed beneath the lifted cup */}
                  <ellipse cx="94" cy="40" rx="39" ry="11.5" fill="url(#saucerWell001)" stroke="rgba(34,24,17,0.52)" strokeWidth="1" />
                  {/* Subtle warm specular catchlight on left ceramic lip */}
                  <path
                    d="M 24 37 C 40 24, 96 20, 142 26"
                    fill="none"
                    stroke="rgba(240,218,184,0.28)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}

            {/* Inner lifting/tilting drinking wrapper synchronized 1:1 with PlayerHandsOverlay via evaluateUnifiedSipTrajectory or pull-to-sip preview */}
            <div
              className="relative w-full will-change-transform"
              style={
                sipSample
                  ? {
                      transform: `translate3d(${sipSample.cupOffsetX}px, ${sipSample.cupLiftY}px, 0) rotate(${sipSample.cupRotateDeg}deg) scale(${sipSample.cupScale})`,
                      transition: 'none',
                      clipPath:
                        sipSample.saucerDetachedRatio > 0.04
                          ? 'polygon(24% 12%, 75% 12%, 93% 26%, 93% 54%, 76% 56%, 67% 66%, 49% 71%, 31% 66%, 22% 52%)'
                          : undefined,
                    }
                  : dragSipIntent && dragSipIntent.intentRatio > 0.05
                    ? {
                        transform: `translate3d(0px, ${dragSipIntent.previewLiftY}px, 0) rotate(${dragSipIntent.previewTiltDeg}deg) scale(${dragSipIntent.previewScale})`,
                        transition: 'none',
                        clipPath:
                          dragSipIntent.saucerDetachedRatio > 0.08
                            ? 'polygon(24% 12%, 75% 12%, 93% 26%, 93% 54%, 76% 56%, 67% 66%, 49% 71%, 31% 66%, 22% 52%)'
                            : undefined,
                      }
                    : undefined
              }
            >
              <img
                src={cupLiquidVisualState === 'empty' ? ASSETS.xicaraVazia : ASSETS.xicara}
                alt="Xícara de cerâmica sobre pires de barro escuro"
                draggable={false}
                referrerPolicy="no-referrer"
                className="relative w-full h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.82)] transition-transform duration-300 group-hover:scale-[1.02]"
              />

              {/* Dynamic Visual Interior Liquid Surface — accurately renders EMPTY vs PARTIAL vs FULL + live sip drop */}
              <svg
                viewBox="0 0 120 44"
                aria-hidden="true"
                className="pointer-events-none absolute left-[22.5%] top-[19.5%] w-[49%] h-[18%]"
              >
                {cupLiquidVisualState === 'empty' ? (
                  <>
                    {/* Pale empty ceramic interior bottom with faint dark residue ring — NEVER looks full! */}
                    <ellipse cx="60" cy="22" rx="54" ry="17" fill="#5b4d40" opacity="0.96" />
                    <ellipse cx="60" cy="24" rx="46" ry="13" fill="#463a30" opacity="0.95" />
                    <ellipse
                      cx="60"
                      cy="26"
                      rx="36"
                      ry="9"
                      fill="#2b1e16"
                      stroke="#1b110c"
                      strokeWidth="1.5"
                      opacity="0.72"
                    />
                  </>
                ) : cupLiquidVisualState === 'partial' ? (
                  <>
                    {/* Exposed stoneware inner upper rim + recessed darker coffee level */}
                    <ellipse cx="60" cy="21" rx="53" ry="16" fill="#4d4035" opacity="0.92" />
                    <ellipse
                      cx="60"
                      cy={22 + (1 - displayedCupFill) * 8}
                      rx={44 + displayedCupFill * 8}
                      ry={10 + displayedCupFill * 4}
                      fill="#180d07"
                      opacity="0.96"
                    />
                    <ellipse
                      cx="50"
                      cy={20 + (1 - displayedCupFill) * 7}
                      rx="18"
                      ry="3.5"
                      fill="#b17d43"
                      opacity="0.22"
                    />
                  </>
                ) : (
                  <>
                    {/* Rich brimful dark coffee meniscus with subtle warm amber lamp sheen + pour/stir ripples */}
                    <ellipse
                      cx="60"
                      cy="22"
                      rx="52"
                      ry="15"
                      fill="#170b06"
                      opacity="0.92"
                      className="transition-all duration-700"
                    />
                    <ellipse cx="48" cy="19" rx="22" ry="4.5" fill="#d8b579" opacity="0.24" />
                    {(pourPhaseState.showLiquidStream || isStirringAnim) && (
                      <ellipse
                        cx="60"
                        cy="22"
                        rx={pourPhaseState.showLiquidStream ? '34' : '28'}
                        ry={pourPhaseState.showLiquidStream ? '10' : '8'}
                        fill="none"
                        stroke="#D8B579"
                        strokeWidth="1.4"
                        opacity="0.62"
                        className="animate-ping"
                      />
                    )}
                  </>
                )}
              </svg>
            </div>

            {/* Quiet tactile manipulation menu beside cup when clicked */}
            {cupMenuOpen && (
              <div
                data-testid="encounter-cup-actions"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute left-full top-1/2 -translate-y-1/2 ml-14 flex flex-col gap-1 min-w-[172px] px-3.5 py-3 bg-[#17191E]/94 backdrop-blur-xs border-l border-[#B17D43]/48 shadow-[0_14px_34px_rgba(0,0,0,0.88)]"
              >
                {enc.coffeeServedInEncounter && cup.fill > 0.08 ? (
                  <>
                    <button
                      type="button"
                      data-testid="cup-sip-btn"
                      onClick={() => {
                        initiateUnifiedSip(0);
                      }}
                      className="text-left text-xs text-[#E0CCAC] hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                    >
                      Beber um gole
                    </button>
                    {onStirCup && (
                      <button
                        type="button"
                        data-testid="cup-stir-btn"
                        onClick={() => {
                          onStirCup();
                          setIsStirringAnim(true);
                          triggerPlayerHand('fingertip_touch', 1200);
                          experienceClock.setTimeout(() => setIsStirringAnim(false), 780);
                        }}
                        className="text-left text-xs text-[#D8C6AA] hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                      >
                        Mexer o café
                      </button>
                    )}
                    {allowFreeSugar && onSweetenCup && (
                      <button
                        type="button"
                        data-testid="cup-sweeten-btn"
                        onClick={() => {
                          onSweetenCup();
                          setIsStirringAnim(true);
                          triggerPlayerHand('fingertip_touch', 1200);
                          experienceClock.setTimeout(() => setIsStirringAnim(false), 780);
                        }}
                        className="text-left text-xs text-[#D8C6AA] hover:text-[#D8B579] py-1 transition-colors cursor-pointer"
                      >
                        Adoçar o café{(cup.sugarScoops ?? 0) > 0 ? ` (${cup.sugarScoops})` : ''}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="cup-refill-btn"
                    onClick={() => {
                      onRefillCup();
                      setCupMenuOpen(false);
                    }}
                    className="text-left text-xs text-[#D8B579] hover:text-[#f0d8a8] py-1 transition-colors cursor-pointer"
                  >
                    {enc.coffeeServedInEncounter ? 'Pedir mais café' : 'Pedir café ao Bode'}
                  </button>
                )}
                {cupNeedsRefill && cup.fill > 0.08 && (
                  <button
                    type="button"
                    data-testid="cup-refill-btn"
                    onClick={() => {
                      onRefillCup();
                      setCupMenuOpen(false);
                    }}
                    className="text-left text-xs text-[#D8B579] hover:text-[#f0d8a8] py-1 transition-colors cursor-pointer"
                  >
                    Renovar o café quente
                  </button>
                )}
                <button
                  type="button"
                  data-testid="cup-detail-btn"
                  onClick={() => {
                    onChangeFraming(
                      enc.framing === 'plano_detalhe' ? 'plano_encontro' : 'plano_detalhe'
                    );
                    setCupMenuOpen(false);
                  }}
                  className="text-left text-xs text-[#a99b88] hover:text-[#E0CCAC] py-1 transition-colors cursor-pointer"
                >
                  {enc.framing === 'plano_detalhe' ? 'Voltar ao encontro' : 'Aproximar o olhar'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* LAYER 4.5: First-person painted human hands — live drag tracking, unified sip, and pause-safe motion */}
        <PlayerHandsOverlay
          anchor={{
            x: cupStagePos.x + pourPhaseState.cupAlignDx,
            y: cupStagePos.y + (dragSipIntent?.previewLiftY ?? 0),
            cupWidthPx: 188,
            objectKind: 'cup',
            grabOffsetX: cupGrabOffset.x,
            grabOffsetY: cupGrabOffset.y,
            objectRotateDeg: dragSipIntent?.previewTiltDeg ?? 0,
            liftIntentRatio: dragSipIntent?.intentRatio ?? 0,
            activeDrag: draggingCup,
          }}
          sustainedGesture={resolveEncounter001SustainedHandGesture({
            stepId: enc.stepId,
            showWideHallScene,
            showPlayerCup,
            isDraggingCup: draggingCup,
            isSippingAnim,
            bodeServingOrDrinking: Boolean(bodeCoffeeService) || isPouringAnim,
          })}
          timedTrigger={handTimedTrigger}
          sipSample={sipSample}
          hidden={
            showWideHallScene ||
            !showPlayerCup ||
            Boolean(bodeCoffeeService) ||
            isPouringAnim
          }
          resetKey={showWideHallScene ? '001-wide' : '001-seated'}
          cupHeat={cup.heat}
          cupFill={cup.fill}
          reducedMotion={world.reducedMotion}
          testId="player-hands-overlay-001"
        />

        {/* LAYER 5: Procedural Steam, Early Foreshadowing & Ascending Steam Staircase */}
        <canvas
          ref={steamCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-[25]"
          aria-hidden="true"
        />
      </div>

      {/* CONTEXTUAL TOP-CENTER RETURN — Focus / Wide-Hall Return */}
      {(showContextualFramingReturn || isSalonContemplation) && (
        <div className="fixed top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <button
            type="button"
            data-testid="return-framing-btn"
            onClick={(e) => {
              e.stopPropagation();
              onChangeFraming('plano_encontro');
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#15171D]/82 border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar à mesa
          </button>
        </div>
      )}

      {/* QUIET SENSORY WHISPER — bottom-right corner matching later mornings, zero overlap with dialogue or table center */}
      {!isSalonContemplation &&
        world.lastObservation &&
        (step.isFreeLingering ||
          enc.cupTouched ||
          enc.isDwellingInSilence ||
          doorWhisperNonce > 0 ||
          Boolean(enc.activeEverydayReply)) && (
          <div
            data-testid="encounter-sensory-note"
            className="pointer-events-none fixed bottom-6 right-6 z-[29] max-w-[min(84vw,340px)]"
          >
            <p className="text-xs italic text-[#E0CCAC]/84 bg-[#17191E]/82 px-3 py-1.5 rounded-sm border border-[#B17D43]/24 shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
              {world.lastObservation}
            </p>
          </div>
        )}

      {/* Diegetic Caderno prop on the oak table when Cup 001 Último Gole is available (§5) */}
      {!isSalonContemplation &&
        onOpenUltimoGole &&
        canOpenUltimoGoleForEpisode(world, '001') && (
          <button
            type="button"
            data-testid="diegetic-ultimo-gole-prop-001"
            onClick={() => onOpenUltimoGole('001')}
            aria-label="Caderno aberto na primeira página — Abrir O Último Gole da Xícara 001"
            title="Caderno aberto na primeira página · O Último Gole"
            className="group fixed left-6 bottom-28 z-[22] flex flex-col items-center cursor-pointer focus-visible:outline-2 rounded-sm"
          >
            <NotebookPropArt className="w-12 h-14 transition-transform duration-300 group-hover:-translate-y-1" />
            <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 mt-1 px-2 py-0.5 bg-[#15171D]/92 text-[10px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
              Caderno aberto · Primeira página
            </span>
          </button>
        )}

      {/* Tabletop Coffee Workshop inside Encounter 001 once coffee is served (§4 & §5) */}
      {!hudHidden &&
        workshopOpen &&
        !showWideHallScene &&
        workshopAvailability.allowed &&
        onSelectWorkshopGrain &&
        onCrankGrinder &&
        onSelectWorkshopVessel &&
        onSetWorkshopAroma &&
        onPourWorkshopCup &&
        onAddWorkshopSugar &&
        onStirWorkshopCup &&
        onConserveWorkshopRecipe &&
        onOfferWorkshopCupToBode && (
          <div
            data-testid="scene-coffee-workshop-dock"
            onClick={(e) => e.stopPropagation()}
            className="fixed right-4 top-14 z-[32] w-[min(92vw,356px)] max-h-[calc(100vh-13rem)] overflow-y-auto nigredo-scroll bg-[#14110E]/95 border border-[#B17D43]/42 rounded-[3px] shadow-[0_20px_54px_rgba(0,0,0,0.9)] backdrop-blur-md"
          >
            <TabletopCoffeeWorkshop
              world={world}
              compact
              onSelectGrain={onSelectWorkshopGrain}
              onCrankGrinder={onCrankGrinder}
              onClearGroundBatch={onClearGroundBatch}
              onSelectVessel={onSelectWorkshopVessel}
              onSetAroma={onSetWorkshopAroma}
              onPourKettle={onPourWorkshopCup}
              onRefillKettleWater={onRefillKettleWater}
              onAddSugar={onAddWorkshopSugar}
              onStirCup={onStirWorkshopCup}
              onConserveRecipe={onConserveWorkshopRecipe}
              onOfferCupToBode={onOfferWorkshopCupToBode}
              onClose={() => setWorkshopOpen(false)}
            />
          </div>
        )}

      {/* Discreet non-mutating sensory cue when a sip gesture is physically unavailable */}
      {!hudHidden && rejectedSipNote && !showWideHallScene && (
        <div
          role="status"
          aria-live="polite"
          data-testid="rejected-sip-whisper-001"
          className="pointer-events-none fixed bottom-6 right-6 z-[29] max-w-[min(84vw,340px)] px-3.5 py-2 bg-[#121419]/84 border border-[#B17D43]/24 rounded-sm shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
        >
          <p className="font-serif-editorial italic text-[12.5px] leading-relaxed text-[#E4D5BC]">
            {rejectedSipNote.text}
          </p>
        </div>
      )}

      {/* MINIMAL ESSENTIAL CORNER CONTROLS — Hidden in HUD-free contemplation mode (§11) */}
      {!hudHidden && (
        <div className="fixed top-3 right-3 sm:top-4 sm:right-5 z-30 flex items-center gap-1.5">
          {!showWideHallScene &&
            workshopAvailability.allowed &&
            onPourWorkshopCup &&
            onOfferWorkshopCupToBode && (
              <button
                type="button"
                data-testid="toggle-scene-workshop-btn"
                onClick={() => {
                  cafeAudio.playMaterialTouch('copper');
                  setWorkshopOpen((v) => !v);
                }}
                aria-label="Abrir oficina de café sobre a mesa"
                title="Oficina de café"
                className={`flex items-center justify-center w-9 h-9 rounded-sm transition-colors cursor-pointer shrink-0 ${
                  workshopOpen
                    ? 'text-[#15171C] bg-[#D8B579]'
                    : 'text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92'
                }`}
              >
                <Coffee className="w-4 h-4" />
              </button>
            )}
          {onOpenPersonalStorage && (
            <button
              type="button"
              data-testid="encounter-storage-btn"
              onClick={onOpenPersonalStorage}
              aria-label="Abrir Gaveta Pessoal e Prateleira"
              title="Gaveta & Prateleira"
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
            >
              <FolderArchive className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            data-testid="encounter-caderno-btn"
            onClick={onOpenCaderno}
            aria-label="Abrir Caderno do Porão (J)"
            title="Caderno (J)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {canHideHud && onToggleHudHidden && (
            <button
              type="button"
              data-testid="toggle-hud-free-btn"
              onClick={onToggleHudHidden}
              aria-label="Contemplar sem interface (H)"
              title="Contemplar sem HUD (H)"
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
            >
              <EyeOff className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            data-testid="encounter-mute-btn"
            onClick={onToggleMute}
            aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
            title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
          >
            {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            data-testid="encounter-pause-btn"
            onClick={onOpenPause}
            aria-label="Pausa e configurações (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer shrink-0"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* REDESIGNED SEQUENTIAL BOTTOM-BAND DIALOGUE, DWELLING SILENCE & FREE LINGERING (§1, §11 & Part V Item 20) */}
      <DialogueBand
        world={world}
        episodeId="001"
        stepId={step.stepId}
        beatKind={step.beatKind}
        conductionOwner={step.conductionOwner}
        autonomousAdvanceChoiceId={step.autonomousAdvanceChoiceId}
        autonomousDelayMs={step.autonomousDelayMs}
        stagingAuthority={step.stagingAuthority}
        isSceneStagingActive={
          isPouringAnim ||
          (steamSequenceActive && steamFormationRatio < 1) ||
          (enc.stepId === 'mov3_pergunta_diabo' && devilReactionPhase !== 'ready')
        }
        speaker={step.speaker}
        voiceKind={step.voiceKind}
        sensoryProse={step.sensoryProse}
        lines={step.lines}
        lineSpeakers={step.lineSpeakers}
        choices={step.choices}
        isFreeLingering={step.isFreeLingering}
        isDwellingInSilence={enc.isDwellingInSilence}
        allowDwellingSilence={step.allowDwellingSilence}
        isCompleted={world.dramaturgia.completedEpisodes.includes('001')}
        isHallContemplation={isSalonContemplation}
        canContemplateHall={
          !isEstablishingArrival &&
          !isDoorFocus &&
          (step.isFreeLingering || enc.isDwellingInSilence || enc.stepId === 'mov3_contato_preparo')
        }
        currentFraming={enc.framing}
        paused={paused}
        suspended={hudHidden}
        isManipulatingObject={isManipulatingTableObject}
        onActiveUnitChange={setActiveReadingUnit}
        cardTestId="encounter-dialogue-area"
        choiceTestIdPrefix="encounter-choice-"
        onAdvanceChoice={onAdvance}
        onEnterSilence={onEnterSilence}
        onExitSilence={onExitSilence}
        onChangeFraming={onChangeFraming}
        onOpenCaderno={onOpenCaderno}
        canOpenUltimoGole={canOpenUltimoGoleForEpisode(world, '001')}
        onOpenUltimoGole={onOpenUltimoGole ? () => onOpenUltimoGole('001') : undefined}
        onExploreCafe={onExploreCafe ?? (() => onChangeFraming('vista_superior'))}
        onDepartVisit={onDepartVisit ?? onStartNextMorning}
        canAskForCoffee={step.canAskForCoffee}
        canSipNow={sipEligibility.canSip}
        coffeeServed={enc.coffeeServedInEncounter}
        onSipCup={() => initiateUnifiedSip(0)}
        onRefillCup={onRefillCup}
        contemplativeSupported={Boolean(onStartContemplative)}
        contemplativeActive={contemplativeActive}
        onStartContemplative={onStartContemplative}
        onAdvanceContemplative={onAdvanceContemplative}
        onCancelContemplative={onCancelContemplative}
      />
    </section>
  );
};
