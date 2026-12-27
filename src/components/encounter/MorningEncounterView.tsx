import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Coffee,
  EyeOff,
  FolderArchive,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ASSETS,
  BodePostureRegime,
  isSeatedBodeSprite,
  resolveBodeForegroundLayer,
  resolveContextualBodePoseAsset,
  resolveJar003Plate,
  resolveReflection002Asset,
} from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import { experienceClock } from '../../game/experienceClock';
import {
  computeCup002ClothSolidComposite,
  computeCup002ClothStainState,
  computeCup002ClothVisualState,
  computeSolidPorcelainComposite,
  SPOON_002_MATERIAL_PLATE,
} from '../../game/materialArtSpec';
import {
  evaluateThreeElementState003,
  getEncounter002Step,
  getEncounter003Step,
  getEncounter014Step,
  isIntactRimOriented,
} from '../../game/mornings';
import {
  ProgressiveAssistedActionId,
  ProgressiveHintLevel,
  resolveProgressiveHintForWorld,
} from '../../game/progressiveHints';
import {
  ContainmentLock007Action,
  getPortal1MorningStep,
  isPortal1MorningId,
  Portal1MorningId,
  resolveCup006VinylAudioAction,
} from '../../game/morningsPortal1';
import {
  getPortal1LateMorningStep,
  isPortal1LateMorningId,
  Portal1LateMorningId,
} from '../../game/morningsPortal1Late';
import {
  APOTHECARY_JARS_003,
  isUnifiedContemplativeEpisode,
} from '../../game/scenes';
import { evaluateTableSimulation } from '../../game/simulation';
import {
  AUTONOMOUS_CAT_BEHAVIORS,
  AutonomousCatBehaviorId,
  BodeActingPhase,
  BodeLivingActivitySpec,
  BodeReadingUnitCue,
  canAddSugarFreelyInActiveEpisode,
  canLegitimatelySipInActiveScene,
  classifySpoon002LocalContact,
  computeBodeActingTimeline,
  CUP002_LEGIBLE_HOLD_MS,
  evaluateLightReflectionStudy002,
  evaluateTabletopMaterialGesture,
  mapStageCoordsToSpoon002,
  stepCup014PointerRotation,
  stepJar003PointerRotation,
  stepSpoonPointerRotate002,
  transformSpoon002LocalToStage,
  getAutonomousCafeIntervalMs,
  getBodeActingPhaseTransform,
  getDirectDoorListenChoiceFor010,
  getRejectedSipObservation,
  resolveBodeBehavioralRegime,
  getReplayEventFor010,
  isBlackCatPresentInCafe,
  isBodeCupLifted,
  resolveMusicalMoodForEncounter,
  resolveSituationalAcoustic010,
  resolveSynchronizedBodePose,
  resolveUnifiedBodeEffectivePose,
  selectNextAutonomousCatBehavior,
  selectUnifiedBodeActing,
  shouldTriggerAutonomousChairCreakIn009,
  shouldTriggerAutonomousSilentPourIn009,
  TabletopMaterialGesture,
} from '../../game/livingWorld';
import {
  BodeCupOfferingResult,
  CoffeeVesselChoice,
  ConserveCoffeeRecipeResult,
  getCoffeeWorkshopAvailability,
} from '../../game/coffeeWorkshop';
import { KettlePourMaterialContext } from '../../game/kettlePourCommand';
import { CUP_VISUAL_EMPTY_THRESHOLD } from '../../game/encounterEngine';
import {
  evaluateUnifiedSipTrajectory,
  CupDragSipIntentResult,
  evaluateCupDragSipIntent,
  PlayerHandAnchorPoint,
  PlayerHandGestureKind,
  PlayerHandTimedTrigger,
  resolveMorningHandAnchor,
  resolveMorningSustainedHandGesture,
  UNIFIED_SIP_DURATION_MS,
  UNIFIED_SIP_REDUCED_DURATION_MS,
  UnifiedSipEntryOrigin,
} from '../../game/playerHandsChoreography';
import {
  completeMorningOpening,
  createMorningOpeningLifecycle,
  getAuthoredReturnOpening,
  interruptMorningOpening,
  isMorningOpeningVisuallyActive,
  markMorningOpeningAudioPlayed,
  MorningOpeningLifecycleState,
  pauseMorningOpening,
  resumeMorningOpening,
  shouldPlayAuthoredOpeningGlance,
} from '../../game/visitLifecycle';
import { PlayerHandsOverlay } from './PlayerHandsOverlay';
import { Cup004SharedEyebrowTrace } from './Cup004SharedEyebrowTrace';
import {
  getCafeAuthorialTraces,
  getDiegeticUltimoGolePropForEpisode,
  getPersistentObjectsAtLocation,
  isDoorPaper010VisibleAtDoor,
} from '../../game/materialObjects';
import {
  CUP004_MIN_OBSERVABLE_LIQUID_FILL,
  describeCup010SoundEvent,
  evaluateCup004Correspondence,
  PersistentCafePOIId,
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolveCup006StagePosFromState,
  resolveMarkedCup014RenderState,
  resolvePersistentCafePOIInspection,
  resolvePersistentCafePOIs,
  resolveRecurringAdultChairStageLayout,
} from '../../game/progressiveHintsHelpers';
import { canOpenUltimoGoleForEpisode, isUltimoGoleEpisodeId } from '../../game/ultimoGole';
import {
  BodePose,
  EpisodeId,
  CameraFraming,
  CellarShelfItemId016,
  CoffeeAromaId,
  CoffeeGrainId,
  JarId,
  Portal1ObjectId017,
  UltimoGoleEpisodeId,
  WorldState,
} from '../../game/types';
import {
  EnvelopePropArt,
  LabeledJarPropArt,
  LoosePaperPropArt,
  NotebookPropArt,
} from '../PersonalObjectArt';
import { DialogueBand } from './DialogueBand';
import {
  BODE_CUP_STAGE_POS,
  buildStageFocalCameraTransform,
  CANDLE_STAGE_POS,
  computeLiveStageScaleFromRect,
  computePourServingGeometry,
  computeRotatedBoxStageBounds,
  CUP_009_STAGE_GEOMETRY,
  DOOR_STAGE_RECT,
  getCup009EffectivePositions,
  getSharedCameraTransform,
  mapCupToStageCoords,
  NarrativeFocusTarget,
  POUR_SEQUENCE_TIMINGS_MS,
  PourSequencePhase,
  resolveContextualDetailCamera,
  resolvePourPhaseState,
  SEATED_BODE_STAGE_RECT,
  SHARED_BODE_POSE_MAP,
  STAGE_H,
  STAGE_W,
  StageBounds,
  TABLE_HEIGHT_PX,
  TABLE_TOP_Y,
} from './encounterStageAssets';
import { FreeKettleServiceProp } from './FreeKettleServiceProp';
import {
  AnimatedPourStream,
  LivingBodeBody,
  LivingBodeForeground,
  useBodeVitality,
  useNaturalBodeCupCycle,
  useSynchronizedBodeCrossfade,
} from './LivingBodeActor';
import { Portal1LateStageProps } from './Portal1LateStageProps';
import { Portal1StageProps } from './Portal1StageProps';
import { TabletopCoffeeWorkshop } from './TabletopCoffeeWorkshop';

export type SharedMorningEpisodeId =
  | '002'
  | '003'
  | Portal1MorningId
  | Portal1LateMorningId
  | '014';

interface MorningEncounterViewProps {
  world: WorldState;
  episodeId: SharedMorningEpisodeId;
  paused: boolean;
  isSandbox?: boolean;
  subtitlesEnabled?: boolean;
  onAdvance: (choiceId: string) => void;
  onEnterSilence: () => void;
  onExitSilence: () => void;
  onCycleBodeIdle: () => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onSipCup: (expectedEpisodeId?: EpisodeId) => void;
  onRefillCup: () => void;
  onMoveCup?: (logicalX: number, logicalY: number) => void;
  onSettleCup?: () => void;
  onSweetenCup?: () => void;
  onStirCup?: () => void;
  onToggleCandle?: () => void;
  onRotateSpoon002: (delta?: number) => void;
  onMoveSpoon002?: (logicalX: number, logicalY: number) => void;
  onToggleClothFilter002: () => void;
  onSetClothCoverage002?: (coverage: number) => void;
  onConfirmOpticalDiscovery002?: () => void;
  onDemonstrateLight002?: () => void;
  onOpenJar003: (jarId: JarId) => void;
  onPullCork003?: () => void;
  onRotateJar003?: (deltaDeg: number) => void;
  onTouchCrack003: () => void;
  onAdvanceChalkboardErase003?: () => void;
  onRotateCup014: (deltaDeg: number) => void;
  onInspectSecondCup004?: () => void;
  onMoveSecondCup004?: (logicalX: number, logicalY: number, surfaceStillness?: number) => void;
  onConfirmComparisonWhenStill004?: () => void;
  onAdvanceCatTrajectory004?: () => void;
  onWipeStickySugar005?: (arg?: number | { napkinPos: { x: number; y: number } }) => void;
  onEraseChalkLine005?: () => void;
  onWipeChalkRegion005?: (line: 'minor' | 'main', segmentIndex: number) => void;
  onNoticeSmallNapkin005?: () => void;
  onRotateContrastCup006?: (deltaDeg: number) => void;
  onMoveContrastCup006?: (stageX: number, stageY: number) => void;
  onOrientMirror006?: (deltaDeg: number) => void;
  onAdjustMirrorAxes006?: (deltaYawDeg: number, deltaPitchDeg: number) => void;
  onHoldWarmCup006?: () => void;
  onToggleBlackLid007?: () => void;
  onMoveBlackLid007?: (logicalX: number, logicalY: number) => void;
  onTouchRustyKey007?: () => void;
  onUseKeyOnCellarDoor007?: () => void;
  onUpdateContainmentLock007?: (action: ContainmentLock007Action) => void;
  onToggleSpatialZone007?: () => void;
  onStepSpatialStage007?: (stage: 'table' | 'hall_mid' | 'cellar_threshold') => void;
  onAdvanceSpatialWalk007?: () => void;
  onScoopSugar008?: () => void;
  onStirCoffee008?: () => void;
  onLoadSugarOntoSpoon?: () => void;
  onUseSpoonOnCup?: () => void;
  onPickUpKettle?: () => void;
  onMoveHeldKettle?: (logicalX: number, logicalY: number) => void;
  onTiltKettle?: (pouring: boolean, context?: KettlePourMaterialContext) => void;
  onStepKettlePour?: (amount?: number, context?: KettlePourMaterialContext) => void;
  onSetDownKettle?: () => void;
  onListenChairCreak009?: () => void;
  onAutonomousSilentPour009?: () => void;
  onToggleDoorBehindChairFocus010?: () => void;
  onNudgeCupOnTable?: () => void;
  onAskEverydayTopic: (topicId: string) => void;
  onOpenCaderno: () => void;
  onOpenPersonalStorage?: () => void;
  onOpenUltimoGole?: (episodeId: UltimoGoleEpisodeId) => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe: () => void;
  onDepartVisit?: () => void;
  onStartNextMorning: () => void;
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
  contemplativeActive?: boolean;
  onStartContemplative?: () => void;
  onAdvanceContemplative?: () => void;
  onCancelContemplative?: () => void;
  onPlaceWaterBowl011?: (pos?: { x: number; y: number }) => void;
  onPlaceCleanCloth011?: (pos?: { x: number; y: number }) => void;
  onToggleDoorPerspective011?: (active: boolean) => void;
  onAbruptApproach011?: () => void;
  onAdvanceAnimalDrinking011?: () => void;
  onTraceSaltSegment012?: () => void;
  onMoveCupToSaltBoundary012?: (targetX?: number, targetY?: number) => void;
  onStartSugarAction013?: (spoonPos?: { x: number; y: number }) => void;
  onRingBrassBell013?: (liveSpoonPos?: { x: number; y: number }) => void;
  onChooseSugarAfterNo013?: (
    decision: 'set_down' | 'used_later',
    finalSpoonPos?: { x: number; y: number }
  ) => void;
  onTestCupCordTension015?: (dragPos?: { x: number; y: number }) => void;
  onCutCord015?: (
    actor: 'player' | 'bode',
    knifePos?: { x: number; y: number },
    options?: { accessibleShortcut?: boolean }
  ) => void;
  onFinishBodeKnifeCleanup015?: () => void;
  onMoveCupFreely015?: (targetPos?: { x: number; y: number }) => void;
  onLightLantern016?: () => void;
  onSetCellarDescentView016?: (view: 'table' | 'door_threshold' | 'cellar_steps') => void;
  onMoveLanternBeam016?: (x: number, y: number) => void;
  onInspectShelfItem016?: (item: CellarShelfItemId016) => void;
  onMoveTableObject017?: (obj: Portal1ObjectId017, x: number, y: number) => void;
  onRotateMarkedCup017?: () => void;
  onInspectSmallChair017?: () => void;
  onEnterRuptura1Passage?: () => void;
  onObserveElement003?: (element: 'chalkboard' | 'jar' | 'cup') => void;
  onObserveCellarDoorFromTable007?: () => void;
  onAdvanceBoundaryStage012?: () => void;
  onTriggerAssistedHint?: (actionId: ProgressiveAssistedActionId) => void;
  onInterruptAssistedHint?: () => void;
}

export const MorningEncounterView: React.FC<MorningEncounterViewProps> = ({
  world,
  episodeId,
  paused,
  isSandbox = false,
  subtitlesEnabled = true,
  onAdvance,
  onEnterSilence,
  onExitSilence,
  onChangeFraming,
  onSipCup,
  onRefillCup,
  onMoveCup,
  onSettleCup,
  onSweetenCup,
  onStirCup,
  onToggleCandle,
  onRotateSpoon002,
  onMoveSpoon002,
  onToggleClothFilter002,
  onSetClothCoverage002,
  onConfirmOpticalDiscovery002,
  onDemonstrateLight002,
  onOpenJar003,
  onPullCork003,
  onRotateJar003,
  onTouchCrack003,
  onAdvanceChalkboardErase003,
  onRotateCup014,
  onInspectSecondCup004,
  onMoveSecondCup004,
  onConfirmComparisonWhenStill004,
  onAdvanceCatTrajectory004,
  onWipeStickySugar005,
  onEraseChalkLine005,
  onWipeChalkRegion005,
  onNoticeSmallNapkin005,
  onRotateContrastCup006,
  onMoveContrastCup006,
  onOrientMirror006,
  onAdjustMirrorAxes006,
  onHoldWarmCup006,
  onToggleBlackLid007,
  onMoveBlackLid007,
  onTouchRustyKey007,
  onUseKeyOnCellarDoor007,
  onUpdateContainmentLock007,
  onToggleSpatialZone007,
  onStepSpatialStage007,
  onAdvanceSpatialWalk007,
  onScoopSugar008,
  onStirCoffee008,
  onLoadSugarOntoSpoon,
  onUseSpoonOnCup,
  onPickUpKettle,
  onMoveHeldKettle,
  onTiltKettle,
  onStepKettlePour,
  onSetDownKettle,
  onListenChairCreak009,
  onAutonomousSilentPour009,
  onToggleDoorBehindChairFocus010,
  onNudgeCupOnTable,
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
  contemplativeActive = false,
  onStartContemplative,
  onAdvanceContemplative,
  onCancelContemplative,
  onPlaceWaterBowl011,
  onPlaceCleanCloth011,
  onToggleDoorPerspective011,
  onAbruptApproach011,
  onAdvanceAnimalDrinking011,
  onTraceSaltSegment012,
  onMoveCupToSaltBoundary012,
  onStartSugarAction013,
  onRingBrassBell013,
  onChooseSugarAfterNo013,
  onTestCupCordTension015,
  onCutCord015,
  onFinishBodeKnifeCleanup015,
  onMoveCupFreely015,
  onLightLantern016,
  onSetCellarDescentView016,
  onMoveLanternBeam016,
  onInspectShelfItem016,
  onMoveTableObject017,
  onRotateMarkedCup017,
  onInspectSmallChair017,
  onEnterRuptura1Passage,
  onObserveElement003,
  onObserveCellarDoorFromTable007,
  onAdvanceBoundaryStage012,
  onTriggerAssistedHint,
  onInterruptAssistedHint,
}) => {
  const [selectedDetailTarget, setSelectedDetailTarget] = useState<string | null>(null);
  const [handTimedTrigger, setHandTimedTrigger] = useState<PlayerHandTimedTrigger | null>(null);
  const [stagePropHandTarget, setStagePropHandTarget] = useState<PlayerHandAnchorPoint | null>(null);
  const [cupGrabOffset, setCupGrabOffset] = useState<{ x: number; y: number } | null>(null);
  const handTriggerNonceRef = useRef<number>(0);
  const triggerPlayerHand = (
    gesture: Exclude<PlayerHandGestureKind, 'idle'>,
    holdMs?: number,
    targetOverride?: PlayerHandAnchorPoint
  ) => {
    handTriggerNonceRef.current += 1;
    setHandTimedTrigger({ gesture, nonce: handTriggerNonceRef.current, holdMs, targetOverride });
  };
  const prevHandEpisodeRef = useRef<string>(episodeId);
  useEffect(() => {
    setSelectedDetailTarget(null);
    setHandTimedTrigger(null);
    setCupGrabOffset(null);
    if (prevHandEpisodeRef.current !== episodeId) {
      prevHandEpisodeRef.current = episodeId;
      setStagePropHandTarget(null);
    }
  }, [episodeId]);
  const isPortal1 = isPortal1MorningId(episodeId);
  const isPortal1Late = isPortal1LateMorningId(episodeId);
  const workshopAvailability = getCoffeeWorkshopAvailability(world);

  const step = useMemo(() => {
    if (isPortal1MorningId(episodeId)) return getPortal1MorningStep(world, episodeId);
    if (isPortal1LateMorningId(episodeId)) return getPortal1LateMorningStep(world, episodeId);
    if (episodeId === '002') return getEncounter002Step(world);
    if (episodeId === '003') return getEncounter003Step(world);
    return getEncounter014Step(world);
  }, [world, episodeId]);

  const encState = isPortal1MorningId(episodeId)
    ? world[`encounter${episodeId}`]
    : isPortal1LateMorningId(episodeId)
      ? world[`encounter${episodeId}`]
      : episodeId === '002'
        ? world.encounter002
        : episodeId === '003'
          ? world.encounter003
          : world.encounter014;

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
  const [textFullyRevealed, setTextFullyRevealed] = useState(false);
  const [coffeeRippleNonce, setCoffeeRippleNonce] = useState(0);
  const [isCoffeeRippling, setIsCoffeeRippling] = useState(false);
  const [isLampFlickering, setIsLampFlickering] = useState(false);
  const [sipProgress, setSipProgress] = useState<number | null>(null);
  const isSippingAnim = sipProgress !== null;
  const [dragSipIntent, setDragSipIntent] = useState<CupDragSipIntentResult | null>(null);
  const dragSipIntentRef = useRef<CupDragSipIntentResult | null>(null);
  const sipCeremonyRef = useRef<{
    active: boolean;
    committed: boolean;
    originEpisodeId: EpisodeId;
    preSipFill: number;
    startProgress: number;
    entryOrigin?: UnifiedSipEntryOrigin | null;
  } | null>(null);
  const selfTriggeredSipNonceRef = useRef<number>(0);
  const onSipCupRef = useRef(onSipCup);
  onSipCupRef.current = onSipCup;
  const latestWorldRef = useRef(world);
  latestWorldRef.current = world;
  const [pourPhase, setPourPhase] = useState<PourSequencePhase>('idle');
  const [silentPourPhase009, setSilentPourPhase009] = useState<PourSequencePhase>('idle');
  const [silentPourFillProgress009, setSilentPourFillProgress009] = useState<number>(() =>
    world.encounter009.secondCupServed ? 1 : 0
  );
  const isPouringAnim = pourPhase !== 'idle';
  const isSilentPourAnimating009 = silentPourPhase009 !== 'idle';
  const [bodeLivingActivity, setBodeLivingActivity] = useState<BodeLivingActivitySpec | null>(null);
  const [bodeActingPhase, setBodeActingPhase] = useState<BodeActingPhase>('inicio');
  const [materialWhisper, setMaterialWhisper] = useState<{ id: number; text: string } | null>(null);
  const [isDraggingSpoon002, setIsDraggingSpoon002] = useState(false);
  const [isDraggingCloth002, setIsDraggingCloth002] = useState(false);
  const [isDraggingCup, setIsDraggingCup] = useState(false);
  const [corkPullOffsetY003, setCorkPullOffsetY003] = useState(0);
  const [isDraggingCork003, setIsDraggingCork003] = useState(false);
  const [isDraggingJar003, setIsDraggingJar003] = useState(false);
  const [isDraggingCup014, setIsDraggingCup014] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [hintLevel, setHintLevel] = useState<ProgressiveHintLevel>(0);

  const progressiveHint = useMemo(() => {
    const isHallView =
      episodeId !== '014' &&
      !(episodeId === '007' && (world.encounter007.spatialStage ?? 'table') !== 'table') &&
      encState.framing === 'plano_amplo';
    if (step.isFreeLingering || encState.isDwellingInSilence || isHallView) return null;
    return resolveProgressiveHintForWorld(world);
  }, [world, episodeId, step.isFreeLingering, encState.isDwellingInSilence, encState.framing]);
  const progressiveHintContextKey = progressiveHint?.contextKey ?? '';
  const activeHintTarget = hintLevel >= 1 ? progressiveHint?.level1Target ?? null : null;
  const threeElement003 = useMemo(
    () => (episodeId === '003' ? evaluateThreeElementState003(world) : null),
    [episodeId, world]
  );
  const surfaceStillness004 = isCoffeeRippling || isDraggingCup ? 0.42 : 1;
  const correspondence004 = useMemo(
    () =>
      episodeId === '004'
        ? evaluateCup004Correspondence(world, { surfaceStillness: surfaceStillness004 })
        : null,
    [episodeId, world, surfaceStillness004]
  );

  // Confirm Cup 004 spatial correspondence automatically once coffee ripples settle
  // when both cups already rest side-by-side at matching tabletop depth with observable coffee.
  useEffect(() => {
    if (
      episodeId !== '004' ||
      paused ||
      world.encounter004.cupsCompared ||
      isCoffeeRippling ||
      isDraggingCup ||
      !correspondence004?.canConfirmComparison ||
      !onConfirmComparisonWhenStill004
    ) {
      return;
    }
    const cancel = experienceClock.setTimeout(
      () => onConfirmComparisonWhenStill004(),
      world.reducedMotion ? 80 : 180
    );
    return () => cancel();
  }, [
    episodeId,
    paused,
    world.encounter004.cupsCompared,
    isCoffeeRippling,
    isDraggingCup,
    correspondence004?.canConfirmComparison,
    world.reducedMotion,
    onConfirmComparisonWhenStill004,
  ]);

  useEffect(() => {
    setHintLevel(0);
  }, [episodeId, progressiveHintContextKey]);
  const [isWorkshopManipulating, setIsWorkshopManipulating] = useState(false);
  const [isLateStageManipulating, setIsLateStageManipulating] = useState(false);
  const [autonomousCatBehavior, setAutonomousCatBehavior] = useState<AutonomousCatBehaviorId | null>(null);
  const [activeReadingUnit, setActiveReadingUnit] = useState<BodeReadingUnitCue | null>(null);
  const [chalkWipeActive003, setChalkWipeActive003] = useState(false);
  const [jarShelvingTransition003, setJarShelvingTransition003] = useState(false);
  const [activePersistentPoiId, setActivePersistentPoiId] = useState<PersistentCafePOIId | null>(
    null
  );
  // Item 19: Brief Bode stillness halt when an acoustic event breaks the silence in Cup 010
  const [acousticHalt010, setAcousticHalt010] = useState(false);
  // Part VI — Item 19: Brief Bode physical stillness & directional turn toward the empty chair when wood creaks in Cup 009
  const [chairCreakReaction009, setChairCreakReaction009] = useState<
    'none' | 'startle_halt' | 'watching_chair'
  >('none');
  const prevChairCreaked009Ref = useRef<boolean>(world.encounter009.chairCreaked);

  const rootRef = useRef<HTMLElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const steamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const bodeCupLiftedRef = useRef<boolean>(false);
  const autonomousPourStarted009Ref = useRef<boolean>(false);
  const pendingAutonomousCommit009Ref = useRef<boolean>(false);
  const pendingManualAdvance009Ref = useRef<string | null>(null);
  const onAdvanceRef = useRef(onAdvance);
  onAdvanceRef.current = onAdvance;
  const prevHeardCount010Ref = useRef<number>(world.encounter010.heardEvents.length);
  const acousticSchedule010Ref = useRef<{
    stepId: string;
    choiceId: string;
    startedAtMs: number;
    deadlineMs: number;
  } | null>(null);
  const textFullyRevealedRef = useRef<boolean>(textFullyRevealed);
  textFullyRevealedRef.current = textFullyRevealed;
  const prevErasedCount003Ref = useRef<number>(world.encounter003.chalkErasedWords.length);
  const prevJarShelved003Ref = useRef<boolean>(world.encounter003.jarPlacedOnShelf);
  const prevSipNonceRef = useRef<number>(encState.sipAnimationNonce);
  const currentPourCount = 'pourEventCount' in encState ? encState.pourEventCount : 0;
  const prevPourCountRef = useRef<number>(currentPourCount);
  const prevSecondCupServed009Ref = useRef<boolean>(world.encounter009.secondCupServed);
  const targetPlayerSteamXRef = useRef<number>(0);
  const targetPlayerSteamYRef = useRef<number>(0);
  const targetSecondCup009SteamRef = useRef<{ x: number; y: number }>(
    CUP_009_STAGE_GEOMETRY.secondCupSteamOrigin
  );
  const prevEnc006Ref = useRef(world.encounter006);
  const whisperNonceRef = useRef<number>(0);
  const actingElapsedMsRef = useRef<number>(0);
  const actingActivityRef = useRef<BodeLivingActivitySpec | null>(null);
  const lastCompletedActivityIdRef = useRef<BodeLivingActivitySpec['id'] | null>(null);
  const actingCycleRef = useRef<number>(0);
  const prevActingPhaseRef = useRef<BodeActingPhase>('inicio');
  const lastCatBehaviorRef = useRef<AutonomousCatBehaviorId | null>(null);
  const prevServicePhaseRef = useRef<string | null>(null);

  // §24 Material felt-eraser wipe pass across chalkboard-003 whenever a word is erased
  useEffect(() => {
    const count = world.encounter003.chalkErasedWords.length;
    if (episodeId === '003' && count > prevErasedCount003Ref.current && !world.reducedMotion) {
      prevErasedCount003Ref.current = count;
      setChalkWipeActive003(true);
      return experienceClock.setTimeout(() => setChalkWipeActive003(false), 540);
    }
    prevErasedCount003Ref.current = count;
  }, [episodeId, world.encounter003.chalkErasedWords.length, world.reducedMotion]);

  // §24 Visible glide of the labeled Medo jar from oak tabletop up to the apothecary shelf
  useEffect(() => {
    const shelved = world.encounter003.jarPlacedOnShelf;
    if (episodeId === '003' && shelved && !prevJarShelved003Ref.current && !world.reducedMotion) {
      prevJarShelved003Ref.current = true;
      setJarShelvingTransition003(true);
      return experienceClock.setTimeout(() => setJarShelvingTransition003(false), 820);
    }
    prevJarShelved003Ref.current = shelved;
    if (!shelved) setJarShelvingTransition003(false);
  }, [episodeId, world.encounter003.jarPlacedOnShelf, world.reducedMotion]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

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
  const spoonDragRef = useRef<{
    pointerId: number;
    mode: 'rotate' | 'move';
    region: 'bowl' | 'handle';
    localGrabPoint: { x: number; y: number };
    lastAngleDeg: number;
    lastClientX: number;
    lastClientY: number;
    accumulatedDeltaDeg: number;
    totalAppliedRotDeg: number;
    startClientX: number;
    startClientY: number;
    origStageX: number;
    origStageY: number;
    centerX: number;
    centerY: number;
    totalMovedPx: number;
    justDragged: boolean;
  } | null>(null);
  const clothDragRef = useRef<{
    pointerId: number;
    startY: number;
    origCoverage: number;
    moved: boolean;
  } | null>(null);
  const cupDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startStageX: number;
    startStageY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
    justDragged: boolean;
  } | null>(null);
  // Item 23 & Versão 35 Item 48: Cleanly reconcile active drags across pause/resume
  const cupReleasedWhilePausedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!paused) {
      if (cupReleasedWhilePausedRef.current && cupDragRef.current && cupDragRef.current.pointerId !== -1) {
        const drag = cupDragRef.current;
        cupDragRef.current = null;
        dragSipIntentRef.current = null;
        setDragSipIntent(null);
        setIsDraggingCup(false);
        setCupGrabOffset(null);
        if (drag.moved) {
          onSettleCup?.();
        }
      }
      cupReleasedWhilePausedRef.current = false;
      return;
    }
    // Release transient Cup 002 spoon/cloth & Cup 003 cork drags cleanly on pause so hands never stick
    if (spoonDragRef.current) {
      spoonDragRef.current = null;
      setIsDraggingSpoon002(false);
    }
    if (clothDragRef.current) {
      clothDragRef.current = null;
      setIsDraggingCloth002(false);
    }
    if (corkDragRef.current) {
      corkDragRef.current = null;
      setIsDraggingCork003(false);
      setCorkPullOffsetY003(0);
    }
    const handleRelease = () => {
      if (cupDragRef.current && cupDragRef.current.pointerId !== -1) {
        cupReleasedWhilePausedRef.current = true;
      }
    };
    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('pointercancel', handleRelease);
    return () => {
      window.removeEventListener('pointerup', handleRelease);
      window.removeEventListener('pointercancel', handleRelease);
    };
  }, [paused, onSettleCup]);
  const corkDragRef = useRef<{
    pointerId: number;
    startY: number;
    pulled: boolean;
  } | null>(null);
  const jarDragRef = useRef<{
    pointerId: number;
    lastX: number;
    accumulatedDeltaDeg: number;
    totalStageTravelPx: number;
    moved: boolean;
  } | null>(null);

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

  const stageScale = useMemo(
    () => Math.max(viewportSize.w / STAGE_W, viewportSize.h / STAGE_H),
    [viewportSize.w, viewportSize.h]
  );

  const seatedCupStagePos = useMemo(() => mapCupToStageCoords(cup.x, cup.y), [cup.x, cup.y]);

  const spatialStage007: 'table' | 'hall_mid' | 'cellar_threshold' =
    episodeId === '007'
      ? world.encounter007.spatialStage ??
        (world.encounter007.spatialZone === 'cellar_threshold' ? 'cellar_threshold' : 'table')
      : 'table';

  const isSubterranean016 =
    episodeId === '016' && (world.encounter016.descentView ?? 'table') !== 'table';
  const isDoorPerspective011 =
    episodeId === '011' && Boolean(world.encounter011.doorPerspectiveActive);

  useEffect(() => {
    const isCellar007 = episodeId === '007' && spatialStage007 === 'cellar_threshold';
    const isHallMid007Now = episodeId === '007' && spatialStage007 === 'hall_mid';
    cafeAudio.setAcousticEnvironment(
      isCellar007 || isSubterranean016 ? 'cellar' : isHallMid007Now ? 'interior' : 'table'
    );
    if (episodeId === '007') {
      cafeAudio.setSpatialProximity(spatialStage007);
    } else if (episodeId === '010') {
      cafeAudio.setSpatialProximity(world.encounter010.spatialZone);
    } else if (isSubterranean016) {
      cafeAudio.setSpatialProximity('cellar_threshold');
    } else {
      cafeAudio.setSpatialProximity('table');
    }
    cafeAudio.setMorningVariation(episodeId);
    cafeAudio.setMusicalMood(
      resolveMusicalMoodForEncounter({
        episodeId,
        stepId: encState.stepId,
        isFreeLingering: step.isFreeLingering,
        isDwellingInSilence: encState.isDwellingInSilence,
        isCellarZone: isCellar007 || isSubterranean016,
      })
    );
  }, [
    episodeId,
    encState.stepId,
    step.isFreeLingering,
    encState.isDwellingInSilence,
    spatialStage007,
    isSubterranean016,
    world.encounter010.spatialZone,
  ]);

  // §7 & Part VI (Item 22): 006 state-driven vintage gramophone loop — stylus-lift SFX fires ONLY on hairline crack transition!
  // Technical unmount cleanup is isolated in its own mount/unmount effect so React dependency cleanups never preempt `crack_stop`.
  useEffect(() => {
    const action = resolveCup006VinylAudioAction(prevEnc006Ref.current, world.encounter006, {
      activeEpisodeId: episodeId,
      paused,
      muted: world.muted,
    });
    prevEnc006Ref.current = world.encounter006;

    if (action === 'start') {
      cafeAudio.setVinylScratchLoop(true);
    } else if (action === 'stop_crack') {
      cafeAudio.setVinylScratchLoop(false, { reason: 'crack_stop' });
    } else if (action === 'stop_pause') {
      cafeAudio.setVinylScratchLoop(false, { reason: 'pause' });
    } else if (action === 'stop_cleanup') {
      cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
    }
  }, [
    episodeId,
    world.encounter006,
    paused,
    world.muted,
  ]);

  useEffect(() => {
    return () => {
      cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
    };
  }, []);

  // §8: Cup 004 calm autonomous 5-stage black cat trajectory governed by experienceClock (NO paused reset!)
  useEffect(() => {
    if (episodeId !== '004' || !onAdvanceCatTrajectory004) return;
    const phase = world.encounter004.catTrajectoryPhase;
    if (phase !== 'entering' && phase !== 'approaching_saucer' && phase !== 'leaving_saucer') {
      return;
    }
    const delayMs = world.reducedMotion ? 120 : 1150;
    return experienceClock.setTimeout(() => {
      onAdvanceCatTrajectory004();
    }, delayMs);
  }, [episodeId, world.encounter004.catTrajectoryPhase, world.reducedMotion, onAdvanceCatTrajectory004]);

  // §9: Cup 007 autonomous 3-stage walk traversal governed by experienceClock (NO paused reset!)
  useEffect(() => {
    if (episodeId !== '007' || !onAdvanceSpatialWalk007) return;
    if (world.encounter007.spatialStage !== 'hall_mid' || !world.encounter007.spatialWalkTarget) {
      return;
    }
    const delayMs = world.reducedMotion ? 120 : 950;
    return experienceClock.setTimeout(() => {
      onAdvanceSpatialWalk007();
    }, delayMs);
  }, [
    episodeId,
    world.encounter007.spatialStage,
    world.encounter007.spatialWalkTarget,
    world.reducedMotion,
    onAdvanceSpatialWalk007,
  ]);

  // Preload Cup 010 studio vocal recordings ahead of first manifestation (§8)
  useEffect(() => {
    if (episodeId === '010') {
      void cafeAudio.preloadDoorVoices010();
    }
  }, [episodeId]);

  // Item 18: Cup 009 finite 3-phase silent iron-kettle pour (approaching -> pouring -> retreating -> commit; zero audio!)
  // During approaching, the second cup stays truly empty; liquid fills during pouring; kettle returns during retreating;
  // ONLY AFTER retreating settles does `onAutonomousSilentPour009` record `secondCupServed` & `silentPourOccurred`!
  const onAutonomousSilentPour009Ref = useRef(onAutonomousSilentPour009);
  onAutonomousSilentPour009Ref.current = onAutonomousSilentPour009;

  useEffect(() => {
    if (episodeId !== '009') {
      prevSecondCupServed009Ref.current = world.encounter009.secondCupServed;
      autonomousPourStarted009Ref.current = false;
      pendingAutonomousCommit009Ref.current = false;
      pendingManualAdvance009Ref.current = null;
      setSilentPourPhase009('idle');
      setSilentPourFillProgress009(world.encounter009.secondCupServed ? 1 : 0);
      return;
    }
    const servedNow = world.encounter009.secondCupServed;
    if (servedNow && !prevSecondCupServed009Ref.current) {
      prevSecondCupServed009Ref.current = true;
      if (silentPourPhase009 === 'idle') {
        setSilentPourFillProgress009(1);
      }
    } else if (!servedNow) {
      prevSecondCupServed009Ref.current = false;
      if (silentPourPhase009 === 'idle') {
        autonomousPourStarted009Ref.current = false;
        pendingAutonomousCommit009Ref.current = false;
        pendingManualAdvance009Ref.current = null;
        setSilentPourFillProgress009(0);
      }
    }
  }, [episodeId, world.encounter009.secondCupServed, world.reducedMotion, silentPourPhase009]);

  // Part IV — Items 14 & 15: Continuous `experienceClock`-driven fill progress (0..1) during Cup 009 pouring
  // and unified commit ONLY after the iron kettle finishes retreating.
  useEffect(() => {
    if (silentPourPhase009 === 'idle') return;
    if (silentPourPhase009 === 'approaching') {
      setSilentPourFillProgress009(0);
      return experienceClock.setTimeout(
        () => setSilentPourPhase009('pouring'),
        POUR_SEQUENCE_TIMINGS_MS.silent009.approaching
      );
    }
    if (silentPourPhase009 === 'pouring') {
      const pourDurationMs = POUR_SEQUENCE_TIMINGS_MS.silent009.pouring;
      let elapsedMs = 0;
      let lastClockMs = experienceClock.nowMs();
      let rafId = 0;
      const stepFill = () => {
        const nowMs = experienceClock.nowMs();
        const dtMs = Math.max(0, Math.min(80, nowMs - lastClockMs));
        lastClockMs = nowMs;
        if (dtMs > 0) {
          elapsedMs += dtMs;
          const nextRatio = Math.min(1, elapsedMs / pourDurationMs);
          setSilentPourFillProgress009(nextRatio);
          if (nextRatio >= 1) {
            setSilentPourPhase009('retreating');
            return;
          }
        }
        rafId = window.requestAnimationFrame(stepFill);
      };
      rafId = window.requestAnimationFrame(stepFill);
      return () => window.cancelAnimationFrame(rafId);
    }
    setSilentPourFillProgress009(1);
    return experienceClock.setTimeout(() => {
      setSilentPourPhase009('idle');
      const manualChoice = pendingManualAdvance009Ref.current;
      pendingManualAdvance009Ref.current = null;
      if (manualChoice) {
        pendingAutonomousCommit009Ref.current = false;
        onAdvanceRef.current(manualChoice);
      } else if (pendingAutonomousCommit009Ref.current) {
        pendingAutonomousCommit009Ref.current = false;
        onAutonomousSilentPour009Ref.current?.();
      }
    }, POUR_SEQUENCE_TIMINGS_MS.silent009.retreating);
  }, [silentPourPhase009]);

  // Part IV — Item 15: Unify manual `acompanhar_bule_ferro_009` choice with the exact same 3-phase acting sequence
  const handleDialogueAdvance = (choiceId: string) => {
    if (
      episodeId === '009' &&
      choiceId === 'acompanhar_bule_ferro_009' &&
      !world.encounter009.secondCupServed &&
      !world.reducedMotion
    ) {
      pendingManualAdvance009Ref.current = choiceId;
      pendingAutonomousCommit009Ref.current = false;
      if (!autonomousPourStarted009Ref.current && silentPourPhase009 === 'idle') {
        autonomousPourStarted009Ref.current = true;
        setSilentPourPhase009('approaching');
      }
      return;
    }
    onAdvance(choiceId);
  };

  // Part I — Items 1 & 3: Shared domain sip guard & drag-origin continuation without snap-back.
  const sipEligibility = canLegitimatelySipInActiveScene(world);
  const initiateUnifiedSip = (
    initialProgress = 0,
    entryOrigin: UnifiedSipEntryOrigin | null = null
  ) => {
    if (sipProgress !== null || paused) return;
    const currentWorld = latestWorldRef.current;
    const check = canLegitimatelySipInActiveScene(currentWorld);
    if (!check.canSip) {
      const note = getRejectedSipObservation(check.reason);
      if (note) {
        setMaterialWhisper({ id: Date.now(), text: note });
      }
      return;
    }
    sipCeremonyRef.current = {
      active: true,
      committed: false,
      originEpisodeId: currentWorld.dramaturgia.activeEpisodeId,
      preSipFill: cup.fill,
      startProgress: initialProgress,
      entryOrigin,
    };
    setSipProgress(initialProgress);
  };

  useEffect(() => {
    if (encState.sipAnimationNonce > prevSipNonceRef.current) {
      prevSipNonceRef.current = encState.sipAnimationNonce;
      if (selfTriggeredSipNonceRef.current > 0) {
        selfTriggeredSipNonceRef.current -= 1;
        return;
      }
      sipCeremonyRef.current = {
        active: true,
        committed: true,
        originEpisodeId: episodeId,
        preSipFill: Math.min(1, cup.fill + 0.25),
        startProgress: 0,
        entryOrigin: null,
      };
      setSipProgress(0);
    } else if (encState.sipAnimationNonce < prevSipNonceRef.current) {
      prevSipNonceRef.current = encState.sipAnimationNonce;
      sipCeremonyRef.current = null;
      setSipProgress(null);
    }
  }, [encState.sipAnimationNonce]);

  useEffect(() => {
    sipCeremonyRef.current = null;
    selfTriggeredSipNonceRef.current = 0;
    dragSipIntentRef.current = null;
    setDragSipIntent(null);
    setSipProgress(null);
  }, [episodeId]);

  useEffect(() => {
    if (sipProgress === null) return;
    const durationMs = world.reducedMotion
      ? UNIFIED_SIP_REDUCED_DURATION_MS
      : UNIFIED_SIP_DURATION_MS;
    const startProgress = sipCeremonyRef.current?.startProgress ?? sipProgress;
    let rafId = 0;
    let lastClockMs = experienceClock.nowMs();
    let elapsedMs = startProgress * durationMs;

    const commitSipAtApexIfLegitimate = () => {
      const ceremony = sipCeremonyRef.current;
      if (!ceremony?.active || ceremony.committed) return;
      ceremony.committed = true;
      const currentWorld = latestWorldRef.current;
      if (
        ceremony.originEpisodeId === currentWorld.dramaturgia.activeEpisodeId &&
        canLegitimatelySipInActiveScene(currentWorld).canSip
      ) {
        selfTriggeredSipNonceRef.current += 1;
        onSipCupRef.current(ceremony.originEpisodeId);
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
    return () => window.cancelAnimationFrame(rafId);
  }, [sipProgress !== null, world.reducedMotion]);

  const sipSample = useMemo(
    () =>
      sipProgress !== null
        ? evaluateUnifiedSipTrajectory(sipProgress, {
            reducedMotion: world.reducedMotion,
            entryOrigin: sipCeremonyRef.current?.entryOrigin ?? null,
          })
        : null,
    [sipProgress, world.reducedMotion]
  );

  // Holds pre-sip liquid fill visually during reaching & lifting until sip apex is crossed
  const visualCupFill = useMemo(() => {
    const ceremony = sipCeremonyRef.current;
    if (sipSample && ceremony?.active && !sipSample.hasCrossedSipApex) {
      return ceremony.preSipFill;
    }
    return cup.fill;
  }, [cup.fill, sipSample]);

  useEffect(() => {
    if (currentPourCount > prevPourCountRef.current) {
      prevPourCountRef.current = currentPourCount;
      if (!world.reducedMotion) {
        setPourPhase('approaching');
      }
    } else if (currentPourCount < prevPourCountRef.current) {
      prevPourCountRef.current = currentPourCount;
      setPourPhase('idle');
    }
  }, [currentPourCount, world.reducedMotion]);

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

  const prevLampFlickeredRef = useRef<boolean>(world.encounter002.lampFlickered);
  useEffect(() => {
    if (episodeId === '002' && world.encounter002.lampFlickered && !prevLampFlickeredRef.current) {
      prevLampFlickeredRef.current = true;
      if (!world.reducedMotion) {
        setIsLampFlickering(true);
      }
    }
    if (!world.encounter002.lampFlickered) {
      prevLampFlickeredRef.current = false;
      setIsLampFlickering(false);
    }
  }, [episodeId, world.encounter002.lampFlickered, world.reducedMotion]);

  useEffect(() => {
    if (!isLampFlickering) return;
    return experienceClock.setTimeout(() => setIsLampFlickering(false), 680);
  }, [isLampFlickering]);

  // Persisted 3-stage chalkboard progression in Morning 003 (Item 3: single scene authority, zero competing timer with DialogueBand)
  const chalkPhase003 = episodeId === '003' ? world.encounter003.chalkBoardStage : 'blank';
  const prevChalkStage003Ref = useRef<string>(chalkPhase003);

  useEffect(() => {
    if (episodeId !== '003') {
      prevChalkStage003Ref.current = 'blank';
      return;
    }
    const prevStage = prevChalkStage003Ref.current;
    prevChalkStage003Ref.current = chalkPhase003;
    if (chalkPhase003 === 'reappeared' && prevStage !== 'reappeared') {
      // Item 34: Spatial acoustic cue follows the jar's cold mist after a quiet beat, directing attention to the chalkboard without yanking the camera
      return experienceClock.setTimeout(() => {
        cafeAudio.playChalkSwipe();
      }, 260);
    }
  }, [episodeId, chalkPhase003]);

  useEffect(() => {
    if (episodeId !== '003' || !onAdvanceChalkboardErase003) return;
    if (
      world.encounter003.stepId === 'm003_quadro_palavras' &&
      world.encounter003.chalkBoardStage === 'written'
    ) {
      return experienceClock.setTimeout(() => {
        onAdvanceChalkboardErase003();
      }, world.reducedMotion ? 2200 : 2900);
    }
  }, [
    world.reducedMotion,
    episodeId,
    world.encounter003.stepId,
    world.encounter003.chalkBoardStage,
    onAdvanceChalkboardErase003,
  ]);

  useEffect(() => {
    if (coffeeRippleNonce === 0) return;
    setIsCoffeeRippling(true);
    return experienceClock.setTimeout(() => setIsCoffeeRippling(false), 950);
  }, [coffeeRippleNonce]);

  const triggerCoffeeRipple = () => {
    cafeAudio.playMaterialTouch('ceramic');
    setCoffeeRippleNonce((n) => n + 1);
  };

  // Clear fleeting living-world state cleanly only when entering a new morning (not on routine clicks)
  useEffect(() => {
    setBodeLivingActivity(null);
    lastCompletedActivityIdRef.current = null;
    setMaterialWhisper(null);
  }, [episodeId]);

  // Auto-fade quiet tabletop sensory whisper after 4.4s (pauses cleanly with experienceClock)
  useEffect(() => {
    if (!materialWhisper) return;
    return experienceClock.setTimeout(() => {
      setMaterialWhisper((cur) => (cur && cur.id === materialWhisper.id ? null : cur));
    }, 4400);
  }, [materialWhisper]);

  // Direct Mesa Viva tabletop tactile feedback (zero narrative reward, zero scoring;
  // cup sliding speaks directly through saucer physics, coffee ripple, oak ring & ceramic sound)
  const handleMaterialGesture = (gesture: TabletopMaterialGesture) => {
    const feedback = evaluateTabletopMaterialGesture(world, episodeId, gesture);
    if (gesture === 'warm_hands_on_cup') {
      triggerPlayerHand('cup_embrace', 2200);
    } else if (gesture === 'nudge_cup_on_oak') {
      triggerPlayerHand('saucer_nudge', 1050);
    }
    if (gesture === 'nudge_cup_on_oak' && onNudgeCupOnTable) {
      onNudgeCupOnTable();
      if (feedback.rippleCoffee) {
        setCoffeeRippleNonce((n) => n + 1);
      }
      return;
    }
    if (feedback.audioCue === 'ceramic' && !world.muted) {
      cafeAudio.playMaterialTouch('ceramic');
    }
    if (feedback.rippleCoffee) {
      setCoffeeRippleNonce((n) => n + 1);
    }
    whisperNonceRef.current += 1;
    setMaterialWhisper({ id: whisperNonceRef.current, text: feedback.impression });
  };

  // Direct diegetic click on Cup 010 low door advances off-stage listening naturally
  const handleDirectListenDoor010 = () => {
    const directChoice = getDirectDoorListenChoiceFor010(world);
    if (directChoice) {
      onAdvance(directChoice);
      return;
    }
    onToggleDoorBehindChairFocus010?.();
  };

  const handleDirectTapNapkin010 = () => {
    if (episodeId === '010' && world.encounter010.stepId === 'm010_ultima_batida') {
      onAdvance('olhar_guardanapo_010');
    }
  };

  // Subtle replay of the most recent off-stage sound/voice in Cup 010 (§12/§13 proximity acoustics)
  const handleReplayEvent010 = () => {
    const replay = getReplayEventFor010(world);
    if (!replay) return;
    const prox = world.encounter010.spatialZone;
    if (replay.audioCue === 'door_scratch') {
      cafeAudio.playDoorScratch({ proximity: prox });
    } else if (replay.audioCue === 'voice_nao') {
      cafeAudio.playDoorVoice010('nao', { proximity: prox });
    } else if (replay.audioCue === 'voice_chega') {
      cafeAudio.playDoorVoice010('chega', { proximity: prox });
    } else if (replay.audioCue === 'voice_eu_avisei') {
      cafeAudio.playDoorVoice010('eu_avisei', { proximity: prox });
    } else if (replay.audioCue === 'door_knock') {
      cafeAudio.playDoorKnock({ proximity: prox });
    }
    whisperNonceRef.current += 1;
    setMaterialWhisper({ id: whisperNonceRef.current, text: replay.caption });
  };

  // Single unified contextual Bode & black cat acting coordinator (§6 & §8 — pauses cleanly on experienceClock without resetting)
  const basePoseForActing = encState.bodePose ?? step.bodePose;
  const isPouringAny = isPouringAnim || isSilentPourAnimating009;
  const bodeCoffeeService = world.bodeCoffeeService?.active ? world.bodeCoffeeService : null;
  const isManipulatingAnyObject =
    isDraggingCup ||
    isDraggingSpoon002 ||
    isDraggingCloth002 ||
    isDraggingCork003 ||
    isDraggingJar003 ||
    isDraggingCup014 ||
    isWorkshopManipulating ||
    isLateStageManipulating;
  const hasProtectedManifestation =
    isLampFlickering ||
    isSilentPourAnimating009 ||
    (episodeId === '003' && world.encounter003.chalkBoardStage === 'written') ||
    (episodeId === '004' &&
      world.encounter004.catTrajectoryPhase !== 'absent' &&
      world.encounter004.catTrajectoryPhase !== 'curled_under_table') ||
    (episodeId === '010' && Boolean(world.encounter010.listeningSessionActive)) ||
    (episodeId === '011' &&
      (Boolean(world.encounter011.doorPerspectiveActive) ||
        world.encounter011.animalState === 'sniffing' ||
        world.encounter011.animalState === 'drinking' ||
        world.encounter011.animalState === 'retreated')) ||
    (episodeId === '012' &&
      (world.encounter012.stepId === 'm012_tracar_limite' ||
        world.encounter012.stepId === 'm012_xicara_fronteira')) ||
    (episodeId === '013' &&
      (world.encounter013.sugarActionStarted || world.encounter013.bellRung) &&
      world.encounter013.stepId !== 'm013_silencio_livre') ||
    (episodeId === '015' &&
      (world.encounter015.pullTestedAgainstCord || world.encounter015.cordCut) &&
      world.encounter015.stepId !== 'm015_silencio_livre') ||
    (episodeId === '016' &&
      (world.encounter016.lanternLit || isSubterranean016) &&
      world.encounter016.stepId !== 'm016_silencio_livre') ||
    (episodeId === '017' &&
      (world.encounter017.stepId === 'm017_reorganizar_mesa' ||
        world.encounter017.stepId === 'm017_xicara_marcada'));

  // Subtle sensory whisper when Bode completes sipping an offered cup in 3-phase service (§5)
  useEffect(() => {
    const phase = bodeCoffeeService?.phase ?? null;
    if (phase === 'returning' && prevServicePhaseRef.current !== 'returning' && bodeCoffeeService?.reaction) {
      whisperNonceRef.current += 1;
      setMaterialWhisper({
        id: whisperNonceRef.current,
        text: `O Bode devolve a xícara: ${bodeCoffeeService.reaction}`,
      });
    }
    prevServicePhaseRef.current = phase;
  }, [bodeCoffeeService?.phase, bodeCoffeeService?.reaction]);

  // Cancel fleeting autonomous Bode acting if a 3-phase coffee service begins (§5 & §6)
  useEffect(() => {
    if (bodeCoffeeService) {
      setBodeLivingActivity(null);
    }
  }, [bodeCoffeeService]);

  useEffect(() => {
    if (world.reducedMotion || isPouringAny || bodeCoffeeService) return;
    let cancelled = false;
    let cancelNext: (() => void) | null = null;

    const scheduleNext = () => {
      if (cancelled) return;
      const delayMs = getAutonomousCafeIntervalMs(
        actingCycleRef.current,
        encState.isDwellingInSilence || step.isFreeLingering
      );
      actingCycleRef.current += 1;
      cancelNext = experienceClock.setTimeout(() => {
        if (cancelled) return;
        setBodeLivingActivity((prev) => {
          const next = selectUnifiedBodeActing({
            episodeId,
            stepId: encState.stepId,
            basePose: basePoseForActing,
            currentActivityId: prev?.id ?? null,
            lastActivityId: lastCompletedActivityIdRef.current,
            isTextRevealing: !textFullyRevealed,
            isDwellingInSilence: encState.isDwellingInSilence,
            isFreeLingering: step.isFreeLingering,
            framing: encState.framing,
            isPouring: isPouringAny,
            isCoffeeServiceActive: Boolean(bodeCoffeeService),
            isManipulatingObject: isManipulatingAnyObject,
            hasProtectedManifestation,
            isPaused: pausedRef.current,
          });
          if (next) {
            lastCompletedActivityIdRef.current = next.id;
          }
          if (next && next.softAudio === 'ceramic' && episodeId !== '009' && !world.muted) {
            cafeAudio.playMaterialTouch('ceramic');
          }
          return next;
        });

        // Coordinate autonomous black cat movement in the café room (once established in the world §6)
        const catScriptedIn004 =
          episodeId === '004' &&
          world.encounter004.catTrajectoryPhase !== 'curled_under_table';
        if (!catScriptedIn004 && isBlackCatPresentInCafe(world)) {
          const nextCat = selectNextAutonomousCatBehavior(world, lastCatBehaviorRef.current, {
            isPaused: pausedRef.current,
            isTextRevealing: !textFullyRevealed,
            hasProtectedManifestation,
            isCoffeeServiceActive: Boolean(bodeCoffeeService),
            isManipulatingObject: isManipulatingAnyObject,
          });
          if (nextCat) {
            lastCatBehaviorRef.current = nextCat.id;
            setAutonomousCatBehavior(nextCat.id);
          }
        }

        scheduleNext();
      }, delayMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      cancelNext?.();
    };
  }, [
    world.reducedMotion,
    isPouringAny,
    bodeCoffeeService,
    episodeId,
    encState.stepId,
    basePoseForActing,
    textFullyRevealed,
    encState.isDwellingInSilence,
    step.isFreeLingering,
    encState.framing,
    isManipulatingAnyObject,
    hasProtectedManifestation,
    world.muted,
    world.encounter004.catTrajectoryPhase,
    world.encounter004.saucerDropsPoured,
    world.dramaturgia.completedEpisodes,
  ]);

  // Subtle autonomous sip audio when Bode drinks his own cup (never touches player's cup §6)
  useEffect(() => {
    if (
      bodeLivingActivity?.id === 'beber_cafe' &&
      bodeActingPhase === 'desenvolvimento' &&
      prevActingPhaseRef.current !== 'desenvolvimento' &&
      episodeId !== '009' &&
      !world.muted
    ) {
      cafeAudio.playSip();
    }
    prevActingPhaseRef.current = bodeActingPhase;
  }, [bodeLivingActivity?.id, bodeActingPhase, episodeId, world.muted]);

  // Three-phase physical acting arc (`inicio` -> `desenvolvimento` -> `retorno` -> completion)
  // Driven via experienceClock (NO `paused` in deps so pause freezes remaining ms without resetting §8).
  useEffect(() => {
    if (!bodeLivingActivity || world.reducedMotion) {
      actingElapsedMsRef.current = 0;
      actingActivityRef.current = null;
      setBodeActingPhase('inicio');
      return;
    }

    if (actingActivityRef.current !== bodeLivingActivity) {
      actingActivityRef.current = bodeLivingActivity;
      lastCompletedActivityIdRef.current = bodeLivingActivity.id;
      actingElapsedMsRef.current = 0;
    }

    let cancelled = false;
    let cancelTimer: (() => void) | null = null;
    let segmentStartedAt = experienceClock.nowMs();

    const stepTimeline = () => {
      if (cancelled) return;
      const status = computeBodeActingTimeline(actingElapsedMsRef.current);
      if (status.completed) {
        if (actingActivityRef.current) {
          lastCompletedActivityIdRef.current = actingActivityRef.current.id;
        }
        actingElapsedMsRef.current = 0;
        actingActivityRef.current = null;
        setBodeActingPhase('inicio');
        setBodeLivingActivity(null);
        return;
      }
      setBodeActingPhase(status.phase);
      if (status.nextTransitionInMs !== null) {
        segmentStartedAt = experienceClock.nowMs();
        cancelTimer = experienceClock.setTimeout(() => {
          actingElapsedMsRef.current += Math.max(0, experienceClock.nowMs() - segmentStartedAt);
          stepTimeline();
        }, Math.max(16, Math.round(status.nextTransitionInMs)));
      }
    };

    stepTimeline();

    return () => {
      cancelled = true;
      if (cancelTimer !== null) {
        cancelTimer();
        actingElapsedMsRef.current += Math.max(0, experienceClock.nowMs() - segmentStartedAt);
      }
    };
  }, [bodeLivingActivity, world.reducedMotion]);

  // Item 18: Cup 009 autonomous silent iron-kettle pour starts the 3-phase physical staging FIRST
  // (never pre-commits `secondCupServed` before the kettle even reaches the empty cup!).
  const eligibleForAutonomousPour009 = shouldTriggerAutonomousSilentPourIn009(world, false);
  useEffect(() => {
    if (
      !eligibleForAutonomousPour009 ||
      !onAutonomousSilentPour009 ||
      silentPourPhase009 !== 'idle' ||
      autonomousPourStarted009Ref.current
    ) {
      return;
    }
    return experienceClock.setTimeout(() => {
      if (autonomousPourStarted009Ref.current) return;
      autonomousPourStarted009Ref.current = true;
      if (world.reducedMotion) {
        onAutonomousSilentPour009();
      } else {
        pendingAutonomousCommit009Ref.current = true;
        setSilentPourPhase009('approaching');
      }
    }, 1800);
  }, [
    eligibleForAutonomousPour009,
    silentPourPhase009,
    episodeId,
    world.encounter009.stepId,
    world.encounter009.secondCupServed,
    world.encounter009.isDwellingInSilence,
    world.reducedMotion,
    onAutonomousSilentPour009,
  ]);

  // Items 2, 3, 18 & Part VI Item 19: Subtle wooden chair creak in Cup 009 — unfolds ONLY after the silent iron-kettle pour
  // has visibly settled, immediately ceasing any ongoing Bode gesture and shifting his attention toward the empty chair.
  const eligibleForChairCreak009 = shouldTriggerAutonomousChairCreakIn009(world);
  useEffect(() => {
    if (!onListenChairCreak009 || !eligibleForChairCreak009 || isSilentPourAnimating009) return;
    const delayMs = world.encounter009.isDwellingInSilence ? 3200 : 4400;
    return experienceClock.setTimeout(() => {
      setBodeLivingActivity(null);
      onListenChairCreak009();
    }, delayMs);
  }, [
    episodeId,
    eligibleForChairCreak009,
    isSilentPourAnimating009,
    world.encounter009.stepId,
    world.encounter009.secondCupServed,
    world.encounter009.chairCreaked,
    world.encounter009.isDwellingInSilence,
    onListenChairCreak009,
  ]);

  // Part VI — Item 19: Physical creak reaction beat when Cup 009's empty chair creaks —
  // halts any ongoing Bode idle gesture into quiet 'startle_halt' -> 'watching_chair' composure (zero apparition).
  useEffect(() => {
    const isCreaked = episodeId === '009' && world.encounter009.chairCreaked;
    const wasCreaked = prevChairCreaked009Ref.current;
    prevChairCreaked009Ref.current = isCreaked;
    if (!isCreaked) {
      setChairCreakReaction009('none');
      return;
    }
    if (!wasCreaked) {
      setBodeLivingActivity(null);
      if (world.reducedMotion) {
        setChairCreakReaction009('watching_chair');
        return experienceClock.setTimeout(() => setChairCreakReaction009('none'), 1400);
      }
      setChairCreakReaction009('startle_halt');
      let cancelSettle: (() => void) | null = null;
      const cancelHalt = experienceClock.setTimeout(() => {
        setChairCreakReaction009('watching_chair');
        cancelSettle = experienceClock.setTimeout(() => {
          setChairCreakReaction009('none');
        }, 2800);
      }, 920);
      return () => {
        cancelHalt();
        cancelSettle?.();
      };
    }
  }, [episodeId, world.encounter009.chairCreaked, world.reducedMotion]);

  // Part V — Item 18: Cup 010 environmental acoustic interruption governed by `experienceClock`.
  // Preserves `resolveSituationalAcoustic010` while keeping temporal identity stable across perspective toggles
  // (toggling door focus alters acoustic proximity/timing gently without ever resetting the timer to 0).
  // Emits Bode's listening halt immediately and protects unread lines via DialogueBand's mergePendingDialogueUnits.
  const playerTableActivity010 =
    episodeId === '010' && (isDraggingCup || isSippingAnim || isWorkshopManipulating);
  const situationalAcoustic010 = resolveSituationalAcoustic010(world, {
    paused: false,
    playerInteractedOnTable: playerTableActivity010,
  });
  useEffect(() => {
    if (episodeId !== '010' || !situationalAcoustic010) {
      acousticSchedule010Ref.current = null;
      return;
    }
    const nowMs = experienceClock.nowMs();
    const prev = acousticSchedule010Ref.current;
    const sameAcousticEvent =
      prev &&
      prev.stepId === world.encounter010.stepId &&
      prev.choiceId === situationalAcoustic010.choiceId;

    let targetDeadlineMs: number;
    if (sameAcousticEvent) {
      // Never restart or push back an active sound event when player changes perspective!
      // Turning toward the door can gently sharpen perception (earlier arrival), never extend it.
      const candidateDeadline = prev.startedAtMs + situationalAcoustic010.delayMs;
      targetDeadlineMs = Math.min(prev.deadlineMs, Math.max(nowMs + 420, candidateDeadline));
      acousticSchedule010Ref.current = {
        ...prev,
        deadlineMs: targetDeadlineMs,
      };
    } else {
      targetDeadlineMs = nowMs + situationalAcoustic010.delayMs;
      acousticSchedule010Ref.current = {
        stepId: world.encounter010.stepId,
        choiceId: situationalAcoustic010.choiceId,
        startedAtMs: nowMs,
        deadlineMs: targetDeadlineMs,
      };
    }

    const remainingMs = Math.max(120, targetDeadlineMs - nowMs);
    let cupSettleCancel: (() => void) | null = null;
    let followUpCancel: (() => void) | null = null;
    const primaryCancel = experienceClock.setTimeout(() => {
      // Part IV — Item 12: Environmental sound breaks room stillness while preserving material continuity.
      // If Bode currently has his own cup lifted mid-sip, lower it onto the oak table via 'retorno' first
      // so the porcelain never teleports out of his hand before entering 'escuta'.
      const commitSoundStep = () => {
        acousticSchedule010Ref.current = null;
        onAdvanceRef.current(situationalAcoustic010.choiceId);
      };
      const enterListeningHaltAndCommit = () => {
        setBodeLivingActivity(null);
        setAcousticHalt010(true);
        if (world.reducedMotion) {
          commitSoundStep();
        } else {
          const preSoundBreathMs = !textFullyRevealedRef.current ? 680 : 260;
          followUpCancel = experienceClock.setTimeout(commitSoundStep, preSoundBreathMs);
        }
      };

      if (bodeCupLiftedRef.current && !world.reducedMotion) {
        setBodeActingPhase('retorno');
        cupSettleCancel = experienceClock.setTimeout(() => {
          if (!latestWorldRef.current.muted) {
            cafeAudio.playMaterialTouch('ceramic');
          }
          enterListeningHaltAndCommit();
        }, 360);
      } else {
        enterListeningHaltAndCommit();
      }
    }, remainingMs);

    return () => {
      primaryCancel();
      cupSettleCancel?.();
      followUpCancel?.();
    };
  }, [
    episodeId,
    situationalAcoustic010?.choiceId,
    situationalAcoustic010?.delayMs,
    world.encounter010.stepId,
    world.encounter010.spatialZone,
    world.encounter010.isDwellingInSilence,
    world.reducedMotion,
  ]);

  // Item 19: When any of the 5 door sounds occurs in Cup 010, O Bode briefly halts his ongoing movement to listen
  useEffect(() => {
    if (episodeId !== '010') {
      prevHeardCount010Ref.current = world.encounter010.heardEvents.length;
      setAcousticHalt010(false);
      return;
    }
    const nextCount = world.encounter010.heardEvents.length;
    if (nextCount > prevHeardCount010Ref.current) {
      prevHeardCount010Ref.current = nextCount;
      setBodeLivingActivity(null);
      setAcousticHalt010(true);
      return experienceClock.setTimeout(() => {
        setAcousticHalt010(false);
      }, world.reducedMotion ? 320 : 1900);
    }
    prevHeardCount010Ref.current = nextCount;
  }, [episodeId, world.encounter010.heardEvents.length, world.reducedMotion]);

  // Rain streaks strictly over the left arched window
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    const drops = Array.from({ length: 50 }, () => ({
      x: 24 + Math.random() * 420,
      y: Math.random() * 680,
      len: 14 + Math.random() * 22,
      speed: 210 + Math.random() * 240,
      alpha: 0.08 + Math.random() * 0.16,
    }));

    if (world.reducedMotion) {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      return;
    }
    if (paused) {
      return;
    }

    let rafId = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      // §14 Spatially localized rain: clipped strictly to the left arched window panes
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(42, 660);
      ctx.lineTo(42, 232);
      ctx.arc(204, 232, 162, Math.PI, 0);
      ctx.lineTo(366, 660);
      ctx.closePath();
      ctx.clip();
      ctx.lineCap = 'round';
      for (const d of drops) {
        d.y += d.speed * dt;
        d.x -= d.speed * 0.08 * dt;
        if (d.y > 740) {
          d.y = -24;
          d.x = 24 + Math.random() * 420;
        }
        ctx.strokeStyle = `rgba(182, 198, 214, ${d.alpha})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2.2, d.y + d.len);
        ctx.stroke();
      }
      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, world.reducedMotion]);

  // Gentle organic steam rising from warm cups
  useEffect(() => {
    const canvas = steamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    if (world.reducedMotion) {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      return;
    }
    if (paused) {
      return;
    }

    const wideHallNow = episodeId !== '014' && encState.framing === 'plano_amplo';
    const fixedCupX = episodeId === '014' ? 840 : episodeId === '006' ? 1068 : null;
    const cupY = episodeId === '014' ? 625 : episodeId === '006' ? 630 : seatedCupStagePos.y;
    let smoothedPlayerSteamX =
      fixedCupX ?? (targetPlayerSteamXRef.current || seatedCupStagePos.x);
    let smoothedPlayerSteamY = targetPlayerSteamYRef.current || cupY - 46;
    let smoothedCup009SteamX = targetSecondCup009SteamRef.current.x;
    let smoothedBodeSteamX = BODE_CUP_STAGE_POS.x;
    let smoothedBodeSteamY = BODE_CUP_STAGE_POS.y - 34;
    let rafId = 0;
    const start = performance.now();
    let lastNow = start;
    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      const t = (now - start) / 1000;
      const followRate = 1 - Math.exp(-dt * 9.5);
      const nextPlayerTargetX = fixedCupX ?? (targetPlayerSteamXRef.current || seatedCupStagePos.x);
      const nextPlayerTargetY = targetPlayerSteamYRef.current || cupY - 46;
      smoothedPlayerSteamX += (nextPlayerTargetX - smoothedPlayerSteamX) * followRate;
      smoothedPlayerSteamY += (nextPlayerTargetY - smoothedPlayerSteamY) * followRate;
      if (Math.abs(nextPlayerTargetX - smoothedPlayerSteamX) < 0.4) {
        smoothedPlayerSteamX = nextPlayerTargetX;
      }
      if (Math.abs(nextPlayerTargetY - smoothedPlayerSteamY) < 0.4) {
        smoothedPlayerSteamY = nextPlayerTargetY;
      }
      const nextCup009Target = targetSecondCup009SteamRef.current;
      smoothedCup009SteamX += (nextCup009Target.x - smoothedCup009SteamX) * followRate;
      if (Math.abs(nextCup009Target.x - smoothedCup009SteamX) < 0.4) {
        smoothedCup009SteamX = nextCup009Target.x;
      }
      // §16 Unified Bode cup steam: smoothly rises with his lifted cup and settles back onto the table
      const bodeTargetX = bodeCupLiftedRef.current ? BODE_CUP_STAGE_POS.x + 114 : BODE_CUP_STAGE_POS.x;
      const bodeTargetY = bodeCupLiftedRef.current ? BODE_CUP_STAGE_POS.y - 166 : BODE_CUP_STAGE_POS.y - 34;
      const bodeFollow = 1 - Math.exp(-dt * 7.5);
      smoothedBodeSteamX += (bodeTargetX - smoothedBodeSteamX) * bodeFollow;
      smoothedBodeSteamY += (bodeTargetY - smoothedBodeSteamY) * bodeFollow;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      const drawWisps = (ox: number, oy: number, strength: number) => {
        for (let i = 0; i < 4; i++) {
          const phase = (t * 0.42 + i * 0.25) % 1;
          const y = oy - phase * 110;
          const x = ox + Math.sin(t * 1.1 + i * 1.9 + phase * 3.8) * (7 + phase * 14);
          const alpha = Math.sin(phase * Math.PI) * 0.16 * strength;
          const radius = 8 + phase * 18;
          const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
          grad.addColorStop(0, `rgba(224, 206, 178, ${alpha})`);
          grad.addColorStop(1, 'rgba(224, 206, 178, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      if (wideHallNow) {
        drawWisps(1210, 420, 0.46);
        drawWisps(392, 610, 0.3);
      } else {
        if (cup.fill > 0.08 && cup.heat > 0.22) {
          drawWisps(smoothedPlayerSteamX, smoothedPlayerSteamY, Math.min(1, cup.heat));
        }
        if (episodeId !== '014') {
          drawWisps(smoothedBodeSteamX, smoothedBodeSteamY, bodeCupLiftedRef.current ? 0.38 : 0.55);
        }
        // Second cup steam in 004 and ONLY AFTER pouring begins in 009, tracking effective cup position!
        if (episodeId === '004') {
          drawWisps(832, 554, 0.52);
        } else if (
          episodeId === '009' &&
          world.encounter009.secondCupServed &&
          silentPourPhase009 !== 'approaching'
        ) {
          const pourBoost = silentPourPhase009 === 'pouring' ? 0.85 : 0.6;
          drawWisps(smoothedCup009SteamX, nextCup009Target.y, pourBoost);
        } else if (
          episodeId === '010' &&
          world.encounter010.doorCupServed &&
          world.encounter010.doorCupFill > 0.25
        ) {
          drawWisps(1306, 412, 0.42);
        }
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    paused,
    world.reducedMotion,
    cup.fill,
    cup.heat,
    seatedCupStagePos.x,
    seatedCupStagePos.y,
    episodeId,
    encState.framing,
    world.encounter009.secondCupServed,
    silentPourPhase009,
    world.encounter010.doorCupServed,
    world.encounter010.doorCupFill,
  ]);

  const servicePoseOverride: BodePose | null = bodeCoffeeService
    ? bodeCoffeeService.phase === 'delivering'
      ? 'servir_cafe'
      : bodeCoffeeService.phase === 'drinking'
        ? 'beber'
        : 'sorriso_discreto'
    : null;
  const baseActivePose = isPouringAny
    ? 'servir_cafe'
    : encState.bodePose ?? step.bodePose;
  // §15 & §17 Four living behavioral regimes driving meaningful stillness without text explanations
  const bodeRegime = useMemo(
    () =>
      resolveBodeBehavioralRegime(world, {
        isLampFlickering,
        isSilentPourAnimating009,
        isManipulating: isManipulatingAnyObject,
        isFreeLingering: step.isFreeLingering,
      }),
    [world, isLampFlickering, isSilentPourAnimating009, isManipulatingAnyObject, step.isFreeLingering]
  );
  const dramaticStillness = bodeRegime === 'manifestacao';

  const { naturalCyclePose } = useNaturalBodeCupCycle({
    episodeId,
    stepId: encState.stepId,
    coffeeServed: true,
    isDwellingInSilence: encState.isDwellingInSilence,
    isFreeLingering: step.isFreeLingering,
    canSipOwnCup: episodeId !== '014' && (bodeRegime === 'cotidiano' || bodeRegime === 'retorno'),
    dramaticStillness,
    reducedMotion: world.reducedMotion,
  });
  const isBodeCleaningKnife015 =
    episodeId === '015' && world.encounter015.bodeKnifeStage === 'cleaning';
  const synchronizedPose: BodePose = resolveSynchronizedBodePose({
    episodeId,
    stepId: encState.stepId,
    basePose: baseActivePose,
    activeUnit: activeReadingUnit,
    hasProtectedManifestation: Boolean(
      isLampFlickering || isSilentPourAnimating009 || isBodeCleaningKnife015
    ),
    servicePoseOverride,
    isPouring: isPouringAny,
    autonomousPose: !isPouringAny && bodeLivingActivity ? bodeLivingActivity.pose : null,
    naturalCyclePose,
    isDwellingInSilence: encState.isDwellingInSilence,
    isFreeLingering: step.isFreeLingering,
  });
  const isManipulatingAnyProp =
    isDraggingCup ||
    isDraggingSpoon002 ||
    isDraggingCloth002 ||
    isDraggingCork003 ||
    isDraggingJar003 ||
    isDraggingCup014 ||
    isWorkshopManipulating ||
    isLateStageManipulating ||
    Boolean(world.kettleService && world.kettleService.phase !== 'resting');
  const persistentShelfObjects = useMemo(
    () => getPersistentObjectsAtLocation(world, 'prateleira'),
    [world]
  );
  const persistentTableObjects = useMemo(
    () => getPersistentObjectsAtLocation(world, 'mesa').filter((o) => o.category !== 'mobiliario'),
    [world]
  );
  const authorialCafeTraces = useMemo(() => getCafeAuthorialTraces(world), [world]);
  const isBodeBehindCounter007 =
    episodeId === '007' &&
    world.encounter007.knifeSharpeningActive &&
    world.encounter007.spatialZone === 'table';

  const enc002 = world.encounter002;
  const enc003 = world.encounter003;
  const enc014 = world.encounter014;
  const intact014 = isIntactRimOriented(enc014.cupAngle);

  const isCompleted = world.dramaturgia.completedEpisodes.includes(episodeId);
  const isHallMid007 = episodeId === '007' && spatialStage007 === 'hall_mid';
  const isCellarThreshold007 = episodeId === '007' && spatialStage007 === 'cellar_threshold';
  const isAwayFromTable007 = isHallMid007 || isCellarThreshold007;
  const isHallContemplation =
    episodeId !== '014' && !isAwayFromTable007 && encState.framing === 'plano_amplo';
  const bodePosture: BodePostureRegime =
    isHallContemplation || isHallMid007 || isBodeBehindCounter007 ? 'standing' : 'seated';

  // Item 17 & Part III Item 9: SINGLE unified effective visual pose governing image, breathing,
  // foreground layers, object visibility, and acting motion — responds to dramatic significance rather
  // than twitching mechanically to every routine small cup nudge or spoon test!
  const kettleServiceActive = Boolean(world.kettleService && world.kettleService.phase !== 'resting');
  const dramaticAttentionPose: BodePose | null =
    episodeId === '003' && isDraggingCork003
      ? 'olhar_xicara'
      : episodeId === '009' &&
          (chairCreakReaction009 !== 'none' ||
            (world.encounter009.chairCreaked && encState.stepId === 'm009_silencio_rangido'))
        ? 'escuta'
        : episodeId === '013' &&
            world.encounter013.bellRung &&
            world.encounter013.sugarDecision === 'none'
          ? 'escuta'
          : episodeId === '015' && world.encounter015.bodeKnifeStage === 'cleaning'
            ? 'manipular_objeto'
            : null;
  const effectiveBodePose: BodePose = resolveUnifiedBodeEffectivePose({
    synchronizedPose,
    isPouringAny,
    isBodeBehindCounter: isBodeBehindCounter007,
    isManipulatingPlayerCup: isDraggingCup || kettleServiceActive,
    cupInteractionSignificance:
      kettleServiceActive || (dragSipIntent?.intentRatio ?? 0) >= 0.35 ? 'meaningful' : 'routine',
    dramaticAttentionPose,
    acousticInterruptionHalt: acousticHalt010,
  });
  const poseMeta = SHARED_BODE_POSE_MAP[effectiveBodePose] ?? SHARED_BODE_POSE_MAP.repouso;
  const bodeSpriteSrc = resolveContextualBodePoseAsset(effectiveBodePose, episodeId, undefined, {
    stepId: encState.stepId,
    posture: bodePosture,
    kettleVariant: episodeId === '009' ? 'iron' : 'copper',
  });
  const bodeIsSeatedSprite = isSeatedBodeSprite(bodeSpriteSrc);
  const bodeFrontLayerSrc = resolveBodeForegroundLayer(bodeSpriteSrc, bodePosture);
  const syncedBodeCrossfade = useSynchronizedBodeCrossfade(
    bodeSpriteSrc,
    bodeFrontLayerSrc,
    world.reducedMotion,
    isPouringAny ? 460 : 720
  );
  const hasActiveBodeForegroundLayer = Boolean(
    bodeFrontLayerSrc ||
      syncedBodeCrossfade.foreground.slotSrc.a ||
      syncedBodeCrossfade.foreground.slotSrc.b
  );
  const allowFreeSugar = canAddSugarFreelyInActiveEpisode(world);
  const clothCoverage002 = enc002.clothCoverage ?? (enc002.clothOnLamp ? 1 : 0);

  const backdropSrc = isCellarThreshold007
    ? ASSETS.porao
    : isHallMid007
      ? ASSETS.sala
      : episodeId === '003'
        ? ASSETS.cenarioManha003
        : ASSETS.cafeteriaHabitada;
  // Morning 003 begins subtly closer/more intimate, then visibly breathes open once "Medo" is spoken
  const intimateOffset =
    isHallContemplation || isAwayFromTable007
      ? 0
      : episodeId === '003'
        ? enc003.cafeBreathed || enc003.medoSpokenByProtagonist
          ? 0.012
          : 0.055
        : 0;
  // Part IV — Item 13: Do NOT force-lock camera to 'shelf' when Medo reappears during jar/cup/free inspection
  // so chalkboard, jar, and porcelain remain co-present in the living scene.
  const focusTarget: NarrativeFocusTarget =
    isHallContemplation || isAwayFromTable007
      ? 'default'
      : episodeId === '003' &&
          (enc003.stepId === 'm003_quadro_palavras' || enc003.stepId === 'm003_rotulo_medo')
        ? 'shelf'
        : episodeId === '003' && enc003.stepId === 'm003_nome_dito'
          ? 'door'
          : episodeId === '009' &&
              (chairCreakReaction009 !== 'none' ||
                (world.encounter009.chairCreaked &&
                  world.encounter009.stepId === 'm009_silencio_rangido'))
            ? 'chair'
            : episodeId === '010' && world.encounter010.spatialZone === 'behind_chair_door'
              ? 'door'
              : 'default';
  const cameraStageRef = useRef<HTMLDivElement | null>(null);
  const [frozenMidTransitionTransform, setFrozenMidTransitionTransform] = useState<string | null>(null);
  const lightStudy002 = useMemo(
    () => evaluateLightReflectionStudy002(world, isCoffeeRippling),
    [world, isCoffeeRippling]
  );
  const liveCup006StagePos = useMemo(
    () => resolveCup006StagePosFromState(world.encounter006),
    [world.encounter006]
  );
  const isDraggingCup006 = Boolean(stagePropHandTarget?.activeDrag && episodeId === '006');
  const frozenDetailAnchorRef = useRef<{
    spoonPos: { x: number; y: number };
    spoonAngle: number;
    cup006Pos: { x: number; y: number };
  }>({
    spoonPos: lightStudy002.spoonStagePos,
    spoonAngle: world.tableObjects.colher.angle,
    cup006Pos: liveCup006StagePos,
  });
  if (!isDraggingSpoon002) {
    frozenDetailAnchorRef.current.spoonPos = lightStudy002.spoonStagePos;
    frozenDetailAnchorRef.current.spoonAngle = world.tableObjects.colher.angle;
  }
  if (!isDraggingCup006) {
    frozenDetailAnchorRef.current.cup006Pos = liveCup006StagePos;
  }
  const cameraSpoon002Pos = frozenDetailAnchorRef.current.spoonPos;
  const cameraSpoon002Angle = frozenDetailAnchorRef.current.spoonAngle;
  const cameraCup006Pos = frozenDetailAnchorRef.current.cup006Pos;

  const secondCupStagePos004 = useMemo(() => {
    const sc = world.encounter004.secondCupPos ?? { x: 645, y: 455 };
    return mapCupToStageCoords(sc.x, sc.y);
  }, [world.encounter004.secondCupPos]);

  const stagePersistentPOIs = useMemo(
    () => resolvePersistentCafePOIs(world, episodeId),
    [world, episodeId]
  );
  const stageRecurringChairLayout = useMemo(
    () => resolveRecurringAdultChairStageLayout(world),
    [world]
  );
  const contextualSafeAreaBounds = useMemo<StageBounds | null>(() => {
    if (isHallContemplation || isAwayFromTable007 || isSubterranean016 || isDoorPerspective011) {
      return null;
    }
    if (episodeId === '002') {
      return computeRotatedBoxStageBounds(
        cameraSpoon002Pos.x,
        cameraSpoon002Pos.y,
        142,
        88,
        cameraSpoon002Angle,
        24
      );
    }
    if (episodeId === '006') {
      return {
        minX: cameraCup006Pos.x - 104,
        maxX: cameraCup006Pos.x + 104,
        minY: cameraCup006Pos.y - 98,
        maxY: cameraCup006Pos.y + 88,
      };
    }
    if (
      stagePersistentPOIs.showAdultChair &&
      stageRecurringChairLayout.position === 'inclinada_janela' &&
      encState.framing === 'plano_encontro'
    ) {
      return {
        minX: stageRecurringChairLayout.leftPx,
        maxX: Math.max(1140, seatedCupStagePos.x + 110),
        minY: 300,
        maxY: 770,
      };
    }
    return null;
  }, [
    isHallContemplation,
    isAwayFromTable007,
    isSubterranean016,
    isDoorPerspective011,
    episodeId,
    cameraSpoon002Pos.x,
    cameraSpoon002Pos.y,
    cameraSpoon002Angle,
    cameraCup006Pos.x,
    cameraCup006Pos.y,
    stagePersistentPOIs.showAdultChair,
    stageRecurringChairLayout.position,
    stageRecurringChairLayout.leftPx,
    encState.framing,
    seatedCupStagePos.x,
  ]);

  const resolvedCamera = resolveContextualDetailCamera({
    episodeId,
    framing: isAwayFromTable007 ? 'plano_encontro' : encState.framing,
    intimateZoomOffset: intimateOffset,
    focusTarget,
    selectedDetailTarget,
    playerCupStagePos: seatedCupStagePos,
    secondCupStagePos: secondCupStagePos004,
    spoon002StagePos: cameraSpoon002Pos,
    spoon002AngleDeg: cameraSpoon002Angle,
    cup006StagePos: cameraCup006Pos,
    viewportSize,
    safeAreaBounds: contextualSafeAreaBounds,
  });
  const canInspectPersistentPoi =
    !isHallContemplation &&
    !isAwayFromTable007 &&
    !isSubterranean016 &&
    !isDoorPerspective011;
  const activePersistentPoi =
    activePersistentPoiId && canInspectPersistentPoi
      ? resolvePersistentCafePOIInspection(world, episodeId, activePersistentPoiId)
      : null;

  // Part IV (Item 16) & Part VIII (Item 31): Explicit 5-phase contextual morning opening lifecycle
  // (`unstarted | running | paused | completed | interrupted`).
  // Pausing preserves remaining duration; resuming continues smoothly; voluntary interaction permanently
  // interrupts without ever reactivating; resumed mid-morning saves never replay the opening.
  const authoredOpening = useMemo(() => getAuthoredReturnOpening(episodeId), [episodeId]);
  const openingVisitKey = `${episodeId}:${world.visit?.visitNumber ?? 1}`;
  const [openingLifecycle, setOpeningLifecycle] = useState<MorningOpeningLifecycleState>(() => ({
    visitKey: '',
    phase: 'unstarted',
    totalDurationMs: 0,
    remainingMs: 0,
    audioPlayed: false,
  }));
  const openingRunStartClockRef = useRef<number | null>(null);

  // Initialize opening lifecycle strictly ONCE per visitKey (never re-runs on pause toggle or step change)
  useEffect(() => {
    if (openingLifecycle.visitKey === openingVisitKey) return;
    const durationMs = authoredOpening.openingFocus?.durationMs ?? 0;
    const shouldPlay = shouldPlayAuthoredOpeningGlance({
      episodeId,
      stepId: encState.stepId,
      reducedMotion: world.reducedMotion,
      isCompleted,
      hasPlayerActedInMorning: encState.framing !== 'plano_encontro' || Boolean(activePersistentPoiId),
    });
    openingRunStartClockRef.current = null;
    setOpeningLifecycle(
      createMorningOpeningLifecycle({
        visitKey: openingVisitKey,
        durationMs,
        shouldPlay,
        paused,
      })
    );
  }, [
    openingVisitKey,
    openingLifecycle.visitKey,
    authoredOpening,
    episodeId,
    encState.stepId,
    encState.framing,
    world.reducedMotion,
    isCompleted,
    activePersistentPoiId,
    paused,
  ]);

  // Pause/resume transition preserving exact remaining time via experienceClock
  useEffect(() => {
    if (openingLifecycle.visitKey !== openingVisitKey) return;
    if (paused && openingLifecycle.phase === 'running') {
      const elapsed =
        openingRunStartClockRef.current !== null
          ? Math.max(0, experienceClock.nowMs() - openingRunStartClockRef.current)
          : 0;
      openingRunStartClockRef.current = null;
      setOpeningLifecycle((prev) => pauseMorningOpening(prev, elapsed));
      return;
    }
    if (!paused && openingLifecycle.phase === 'paused') {
      setOpeningLifecycle((prev) => resumeMorningOpening(prev));
    }
  }, [paused, openingVisitKey, openingLifecycle.visitKey, openingLifecycle.phase]);

  // Active running timer governed by experienceClock + idempotent one-shot opening audio cue
  useEffect(() => {
    if (openingLifecycle.visitKey !== openingVisitKey || openingLifecycle.phase !== 'running') {
      return;
    }
    if (paused) return;

    if (!openingLifecycle.audioPlayed && authoredOpening.openingFocus) {
      if (authoredOpening.openingFocus.audioCue === 'knife_sharpen') {
        cafeAudio.playKnifeSharpen();
      } else if (authoredOpening.openingFocus.audioCue === 'vinyl_tick') {
        cafeAudio.playVinylScratchTick();
      }
      setOpeningLifecycle((prev) => markMorningOpeningAudioPlayed(prev));
    }

    openingRunStartClockRef.current = experienceClock.nowMs();
    const cancelGlance = experienceClock.setTimeout(() => {
      openingRunStartClockRef.current = null;
      setOpeningLifecycle((prev) => completeMorningOpening(prev));
    }, openingLifecycle.remainingMs);

    return () => {
      cancelGlance();
    };
  }, [
    openingVisitKey,
    openingLifecycle.visitKey,
    openingLifecycle.phase,
    openingLifecycle.remainingMs,
    openingLifecycle.audioPlayed,
    authoredOpening,
    paused,
  ]);

  // Voluntary camera/interaction/framing changes permanently transition opening to 'interrupted'
  useEffect(() => {
    if (!isMorningOpeningVisuallyActive(openingLifecycle)) return;
    if (
      world.reducedMotion ||
      isHallContemplation ||
      isAwayFromTable007 ||
      encState.framing !== 'plano_encontro' ||
      Boolean(activePersistentPoiId) ||
      !encState.stepId.includes('_chegada')
    ) {
      openingRunStartClockRef.current = null;
      setOpeningLifecycle((prev) => interruptMorningOpening(prev));
    }
  }, [
    openingLifecycle,
    world.reducedMotion,
    isHallContemplation,
    isAwayFromTable007,
    encState.framing,
    activePersistentPoiId,
    encState.stepId,
  ]);

  const authoredOpeningActive = isMorningOpeningVisuallyActive(openingLifecycle);

  const authoredOpeningCameraTransform =
    authoredOpeningActive && authoredOpening.openingFocus && !isHallContemplation && !isAwayFromTable007
      ? buildStageFocalCameraTransform(
          authoredOpening.openingFocus.stageX,
          authoredOpening.openingFocus.stageY,
          authoredOpening.openingFocus.scale
        )
      : null;

  const poiCameraTransform = activePersistentPoi
    ? buildStageFocalCameraTransform(
        activePersistentPoi.focalX,
        activePersistentPoi.focalY,
        activePersistentPoi.cameraScale
      )
    : null;
  const targetCameraTransform =
    poiCameraTransform?.transform ??
    authoredOpeningCameraTransform?.transform ??
    resolvedCamera.transform;
  const effectiveStageScale =
    stageScale *
    (poiCameraTransform?.scale ?? authoredOpeningCameraTransform?.scale ?? resolvedCamera.scale);

  // Part IV (Item 18): Freeze any in-flight 1050ms camera transform while dragging an object so the camera
  // never pulls the prop away from the pointer mid-transition; smoothly resume upon release.
  useEffect(() => {
    if (isManipulatingAnyProp && !world.reducedMotion && cameraStageRef.current) {
      const liveMatrix = window.getComputedStyle(cameraStageRef.current).transform;
      if (liveMatrix && liveMatrix !== 'none') {
        setFrozenMidTransitionTransform((prev) => prev ?? liveMatrix);
      }
      return;
    }
    setFrozenMidTransitionTransform(null);
  }, [isManipulatingAnyProp, world.reducedMotion]);

  const cameraTransform = frozenMidTransitionTransform ?? targetCameraTransform;

  const getLiveStageScale = () =>
    computeLiveStageScaleFromRect(
      cameraStageRef.current?.getBoundingClientRect(),
      effectiveStageScale
    );

  useEffect(() => {
    setActivePersistentPoiId(null);
  }, [episodeId, world.perspective, isHallContemplation, isAwayFromTable007, isSubterranean016, isDoorPerspective011]);

  const HEADER_LABELS: Record<SharedMorningEpisodeId, string> = {
    '002': 'Xícara 002 · Segunda Manhã',
    '003': 'Xícara 003 · Terceira Manhã',
    '004': 'Xícara 004 · A Sombra no Outro',
    '005': 'Xícara 005 · A Bondade como Máscara',
    '006': 'Xícara 006 · A Sombra do Iluminado',
    '007': 'Xícara 007 · A Porta do Porão',
    '008': 'Xícara 008 · O Café Amargo',
    '009': 'Xícara 009 · A Cadeira Vazia',
    '010': 'Xícara 010 · A Voz Atrás da Porta',
    '011': 'Xícara 011 · O Animal Ferido',
    '012': 'Xícara 012 · A Raiva que Guardava o Limite',
    '013': 'Xícara 013 · O Primeiro Não',
    '014': 'Xícara 014 · A Marca na Xícara',
    '015': 'Xícara 015 · A Faca Limpa',
    '016': 'Xícara 016 · A Luz que Desce',
    '017': 'Xícara 017 · Antes da Ordem',
  };
  const episodeHeaderLabel = HEADER_LABELS[episodeId];

  const focusWorldDetailTarget = (targetId: string) => {
    if (isHallContemplation || isAwayFromTable007 || isSubterranean016 || isDoorPerspective011) return;
    setSelectedDetailTarget(targetId);
    if (encState.framing !== 'plano_detalhe') {
      onChangeFraming('plano_detalhe');
    }
  };

  const showContextualFramingReturn =
    episodeId !== '014' &&
    !isCellarThreshold007 &&
    (isHallContemplation ||
      (!encState.isDwellingInSilence &&
        (encState.framing === 'plano_detalhe' || encState.framing === 'plano_aproximado')));
  const canContemplateHallNow =
    episodeId !== '014' &&
    !isCellarThreshold007 &&
    !isHallContemplation &&
    (step.isFreeLingering ||
      encState.isDwellingInSilence ||
      encState.stepId.includes('_chegada'));
  // Brief sustained legibility hold (~680ms) before registering Cup 002 optical discovery so
  // the player visibly perceives the legible contour in balanced contrast before the beat confirms.
  useEffect(() => {
    if (
      episodeId !== '002' ||
      paused ||
      enc002.isDwellingInSilence ||
      enc002.stepId !== 'm002_explorar_colher' ||
      !lightStudy002.isLegibleForDiscovery ||
      isDraggingCloth002 ||
      isDraggingSpoon002 ||
      !onConfirmOpticalDiscovery002
    ) {
      return;
    }
    const holdMs = world.reducedMotion ? 260 : CUP002_LEGIBLE_HOLD_MS;
    const cancelHold = experienceClock.setTimeout(() => {
      onConfirmOpticalDiscovery002();
    }, holdMs);
    return () => cancelHold();
  }, [
    episodeId,
    paused,
    enc002.isDwellingInSilence,
    enc002.stepId,
    lightStudy002.isLegibleForDiscovery,
    isDraggingCloth002,
    isDraggingSpoon002,
    world.reducedMotion,
    onConfirmOpticalDiscovery002,
  ]);
  const coffeeReflection002 = resolveReflection002Asset(
    'coffee',
    undefined,
    lightStudy002.coffeeExpressionPlate
  );
  const spoonReflection002 = resolveReflection002Asset(
    'spoon',
    undefined,
    lightStudy002.spoonExpressionPlate
  );
  const clothVisual002 = computeCup002ClothVisualState(clothCoverage002, isDraggingCloth002);
  const jarState003: 'closed' | 'open' | 'labeled' = enc003.labelWrittenByBode
    ? 'labeled'
    : enc003.openedJars.includes('medo_escuro')
      ? 'open'
      : 'closed';
  const jarPlate003 = resolveJar003Plate(jarState003);
  const jarSlotKey003 =
    jarState003 === 'labeled'
      ? 'frascoMedoRotulado003'
      : jarState003 === 'open'
        ? 'frascoEscuroAberto003'
        : 'frascoEscuroFechado003';
  const actingTransform = useMemo(
    () => getBodeActingPhaseTransform(bodeLivingActivity, bodeActingPhase),
    [bodeLivingActivity, bodeActingPhase]
  );
  const canComputeSeatedPour =
    !isHallContemplation && !isAwayFromTable007 && episodeId !== '014' && bodeIsSeatedSprite;
  const silentPourGeometry009 =
    canComputeSeatedPour && isSilentPourAnimating009 && episodeId === '009'
      ? computePourServingGeometry(CUP_009_STAGE_GEOMETRY.secondCupMeniscus, {
          kettleVariant: 'iron',
          allowCupAlign: true,
        })
      : null;
  const playerPourGeometry =
    canComputeSeatedPour && isPouringAnim && !isSilentPourAnimating009
      ? computePourServingGeometry(
          { x: seatedCupStagePos.x - 6, y: seatedCupStagePos.y - 34 },
          {
            kettleVariant: episodeId === '009' ? 'iron' : 'copper',
            baseShiftX: bodeLivingActivity ? actingTransform.shiftX : 0,
            baseShiftY: bodeLivingActivity ? actingTransform.shiftY : 0,
          }
        )
      : null;
  const silentPourPhaseState009 = resolvePourPhaseState(
    episodeId === '009' ? silentPourPhase009 : 'idle',
    CUP_009_STAGE_GEOMETRY.secondCupMeniscus,
    CUP_009_STAGE_GEOMETRY.secondCupSteamOrigin,
    silentPourGeometry009
  );
  const playerPourPhaseState = resolvePourPhaseState(
    !isSilentPourAnimating009 ? pourPhase : 'idle',
    { x: seatedCupStagePos.x - 6, y: seatedCupStagePos.y - 34 },
    { x: seatedCupStagePos.x, y: seatedCupStagePos.y - 46 },
    playerPourGeometry
  );
  const activePourPhaseState =
    episodeId === '009' && isSilentPourAnimating009
      ? silentPourPhaseState009
      : playerPourPhaseState;
  const baseCupSteamY = episodeId === '014' ? 579 : episodeId === '006' ? 584 : seatedCupStagePos.y - 46;
  targetPlayerSteamXRef.current =
    playerPourPhaseState.effectiveSteamOrigin.x + (sipSample?.steamOffsetX ?? 0);
  targetPlayerSteamYRef.current =
    baseCupSteamY + (sipSample?.steamOffsetY ?? dragSipIntent?.previewLiftY ?? 0);
  targetSecondCup009SteamRef.current = getCup009EffectivePositions(
    silentPourPhaseState009.cupAlignDx
  ).steamOrigin;

  const chairCreakTurnCss009 =
    episodeId === '009' && !isHallContemplation && chairCreakReaction009 === 'startle_halt'
      ? ' translate3d(10px, -2px, 0) rotate(1.35deg)'
      : episodeId === '009' && !isHallContemplation && chairCreakReaction009 === 'watching_chair'
        ? ' translate3d(6px, 0px, 0) rotate(0.7deg)'
        : '';
  const bodeUnifiedTransform =
    activePourPhaseState.bodeShiftX !== 0 || activePourPhaseState.bodeShiftY !== 0
      ? `${poseMeta.transformStyle} translate3d(${activePourPhaseState.bodeShiftX}px, ${activePourPhaseState.bodeShiftY}px, 0)`
      : chairCreakTurnCss009
        ? `${poseMeta.transformStyle}${chairCreakTurnCss009}`
        : bodeLivingActivity && !isHallContemplation && !isHallMid007
          ? `${poseMeta.transformStyle} translate(${actingTransform.shiftX}px, ${actingTransform.shiftY}px) rotate(${actingTransform.tiltDeg}deg) scale(${actingTransform.scale})`
          : poseMeta.transformStyle;
  const bodeTransitionCss = world.reducedMotion
    ? 'none'
    : isPouringAny
      ? 'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), filter 460ms ease-out'
      : 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease-out';
  const isSilentPour009Active = episodeId === '009' && isSilentPourAnimating009;
  const activePourPhaseForVitality: PourSequencePhase = isSilentPour009Active
    ? silentPourPhase009
    : pourPhase;
  const activePourTimings = isSilentPour009Active
    ? POUR_SEQUENCE_TIMINGS_MS.silent009
    : POUR_SEQUENCE_TIMINGS_MS.standard;
  const activePourPhaseDurationMs =
    activePourPhaseForVitality === 'approaching'
      ? activePourTimings.approaching
      : activePourPhaseForVitality === 'pouring'
        ? activePourTimings.pouring
        : activePourPhaseForVitality === 'retreating'
          ? activePourTimings.retreating
          : activePourTimings.approaching;
  const {
    vitality: bodeVitality,
    vitalityTransformCss: bodeVitalityTransformCss,
    canBlinkNow: bodeCanBlink,
  } = useBodeVitality({
    spriteSrc: bodeSpriteSrc,
    paused,
    reducedMotion: world.reducedMotion,
    isContemplative: encState.isDwellingInSilence || step.isFreeLingering,
    dramaticStillness,
    suppressHeavySigh:
      isPouringAny || effectiveBodePose === 'beber' || effectiveBodePose === 'servir_cafe',
    isDistantWideHall: isHallContemplation || isHallMid007 || isBodeBehindCounter007,
    activePose: effectiveBodePose,
    pourPhase: activePourPhaseForVitality,
    pourPhaseDurationMs: activePourPhaseDurationMs,
    isSilentPour009: isSilentPour009Active,
  });
  // Single authoritative cup-lift state using the unified effectiveBodePose (cup stays strictly attached to hand while drinking!)
  const bodeCupLifted = useMemo(
    () => isBodeCupLifted(effectiveBodePose, !isPouringAny ? bodeLivingActivity : null, bodeActingPhase),
    [effectiveBodePose, isPouringAny, bodeLivingActivity, bodeActingPhase]
  );
  bodeCupLiftedRef.current = bodeCupLifted;
  const spoonReflectShiftX = lightStudy002.spoonReflectShiftPx;
  const spoonReflectSkew = Math.max(-9, Math.min(9, lightStudy002.specularShiftNorm * 7));
  const reflectionPortraitFilter002 = useMemo(() => {
    if (lightStudy002.contourClarity === 'settled_honest') {
      const dim = Math.max(0.45, Math.min(1.12, 0.56 + lightStudy002.luminanceL * 0.56));
      return `sepia(0.12) brightness(${dim.toFixed(2)}) contrast(1.04) saturate(0.88)`;
    }
    if (lightStudy002.lightRegime === 'too_dark') {
      const darkBright = Math.max(0.28, 0.28 + lightStudy002.contrastB * 0.45);
      const darkBlur = Math.max(0.4, (1 - lightStudy002.contrastB) * 1.9);
      return `brightness(${darkBright.toFixed(2)}) contrast(0.82) saturate(0.52) blur(${darkBlur.toFixed(2)}px)`;
    }
    if (lightStudy002.lightRegime === 'overexposed') {
      const washBright = 1.04 + (1 - lightStudy002.contrastB) * 0.30;
      const washBlur = Math.max(0.2, (1 - lightStudy002.contrastB) * 1.1);
      return `brightness(${washBright.toFixed(2)}) contrast(${(1.08 + (1 - lightStudy002.contrastB) * 0.14).toFixed(2)}) saturate(${(0.9 - (1 - lightStudy002.contrastB) * 0.28).toFixed(2)}) blur(${washBlur.toFixed(2)}px)`;
    }
    return `sepia(${(0.10 + lightStudy002.clothCoverage * 0.10).toFixed(2)}) brightness(${(0.88 + lightStudy002.contrastB * 0.10).toFixed(2)}) contrast(${(1.04 + lightStudy002.contrastB * 0.08).toFixed(2)}) saturate(0.92)`;
  }, [lightStudy002.contourClarity, lightStudy002.lightRegime, lightStudy002.luminanceL, lightStudy002.contrastB, lightStudy002.clothCoverage]);
  const doorSharpened003 =
    episodeId === '003' &&
    (enc003.cafeBreathed ||
      enc003.medoSpokenByProtagonist ||
      enc003.jarPlacedOnShelf ||
      world.dramaturgia.medoLabeled);

  // Subtle horizontal drag to rotate porcelain in 014
  const drag014Ref = useRef<{
    pointerId: number;
    lastX: number;
    accumulatedDeltaDeg: number;
    totalStageTravelPx: number;
  } | null>(null);

  useEffect(() => {
    if (!paused) return;
    jarDragRef.current = null;
    drag014Ref.current = null;
    setIsDraggingJar003(false);
    setIsDraggingCup014(false);
  }, [paused]);

  // Item 23 & Part VIII (Cup 003): spatial audio & discreet off-focus cues across crack, chalkboard, and jar so simultaneous investigation responds naturally
  const cup003PorcelainReacted = Boolean(enc003.cupLeaking || enc003.resistanceSpoken);
  const prevCup003CrackHeardRef = useRef(cup003PorcelainReacted);
  useEffect(() => {
    const prev = prevCup003CrackHeardRef.current;
    prevCup003CrackHeardRef.current = cup003PorcelainReacted;
    if (episodeId === '003' && !prev && cup003PorcelainReacted && !paused) {
      cafeAudio.playPorcelainCrack();
      if (encState.framing === 'plano_detalhe' && resolvedCamera.activeTargetId !== 'crack') {
        whisperNonceRef.current += 1;
        setMaterialWhisper({
          id: whisperNonceRef.current,
          text:
            cup.fill >= CUP_VISUAL_EMPTY_THRESHOLD
              ? 'Na mesa, um estalo fino percorre a porcelana e um fio escuro escapa para o pires.'
              : 'Na mesa, a porcelana seca estala baixinho sob o ar frio.',
        });
      }
    }
  }, [episodeId, cup003PorcelainReacted, paused, encState.framing, resolvedCamera.activeTargetId, cup.fill]);

  const prevCup003ChalkRef = useRef(enc003.chalkBoardStage);
  useEffect(() => {
    const prev = prevCup003ChalkRef.current;
    prevCup003ChalkRef.current = enc003.chalkBoardStage;
    if (episodeId === '003' && prev !== enc003.chalkBoardStage && !paused) {
      // Part VI — Item 20: When Medo reappears upon uncorking the dark jar, let cork pop + mist settle
      // for a natural beat (~340ms) before the dry chalk sound emerges from the chalkboard behind the player,
      // without yanking the camera away from the jar.
      const isReappearFromJar = enc003.chalkBoardStage === 'reappeared';
      const delayMs = isReappearFromJar && !world.reducedMotion ? 340 : 0;
      const cancelChalkCue = experienceClock.setTimeout(() => {
        cafeAudio.playChalkSwipe();
        if (encState.framing === 'plano_detalhe' && resolvedCamera.activeTargetId !== 'board') {
          whisperNonceRef.current += 1;
          setMaterialWhisper({
            id: whisperNonceRef.current,
            text: isReappearFromJar
              ? 'Da lousa escura ao fundo, o giz risca sozinho uma única palavra.'
              : 'Na lousa escura, o giz risca um novo traço em silêncio.',
          });
        }
      }, delayMs);
      return () => cancelChalkCue();
    }
  }, [episodeId, enc003.chalkBoardStage, paused, encState.framing, resolvedCamera.activeTargetId, world.reducedMotion]);

  const cup003JarOpenedCount = enc003.openedJars.length + (enc003.earlyJarOpened ? 1 : 0);
  const cup003JarPhaseKey = `${enc003.jarOfferedOnTable ? 'table' : 'shelf'}:${cup003JarOpenedCount}`;
  const prevCup003JarRef = useRef(cup003JarPhaseKey);
  useEffect(() => {
    const prev = prevCup003JarRef.current;
    prevCup003JarRef.current = cup003JarPhaseKey;
    if (episodeId === '003' && prev !== cup003JarPhaseKey && !paused) {
      cafeAudio.playMaterialTouch('brass_glass');
      if (encState.framing === 'plano_detalhe' && resolvedCamera.activeTargetId !== 'jar') {
        whisperNonceRef.current += 1;
        setMaterialWhisper({
          id: whisperNonceRef.current,
          text:
            cup003JarOpenedCount > 0
              ? 'Um estalo seco de cortiça escapa do frasco escuro sobre a mesa.'
              : 'O vidro âmbar do frasco escuro pousa em silêncio sobre o carvalho.',
        });
      }
    }
  }, [episodeId, cup003JarPhaseKey, cup003JarOpenedCount, paused, encState.framing, resolvedCamera.activeTargetId]);

  // Item 13: Detect open tactile/optical experimentation window so DialogueBand exposes immediate focus switching & unobtrusive collapse
  const isOpenInvestigationStep =
    !isHallContemplation &&
    !isAwayFromTable007 &&
    !step.isFreeLingering &&
    !encState.isDwellingInSilence &&
    !isCompleted &&
    !encState.stepId.includes('_chegada') &&
    !encState.stepId.includes('_fechamento') &&
    ['002', '003', '004', '005', '006', '007', '011', '012', '013', '014', '015', '016', '017'].includes(
      episodeId
    );

  return (
    <section
      ref={rootRef}
      aria-label={episodeHeaderLabel}
      data-testid={`morning-encounter-${episodeId}`}
      data-step={encState.stepId}
      data-framing={encState.framing}
      data-focus-target={focusTarget}
      data-detail-target={encState.framing === 'plano_detalhe' ? resolvedCamera.activeTargetId : undefined}
      data-salon-contemplation={isHallContemplation ? 'true' : 'false'}
      data-backdrop={
        isHallContemplation || isHallMid007
          ? 'sala_principal'
          : isCellarThreshold007
            ? 'porta_porao'
            : episodeId === '003'
              ? 'cenario_manha_003'
              : 'cafeteria_habitada'
      }
      data-frontal-table={isHallContemplation || isAwayFromTable007 ? 'false' : 'true'}
      data-bode-pose={effectiveBodePose}
      data-cloth-pos={episodeId === '002' ? enc002.clothPosition : undefined}
      data-smile-state={episodeId === '002' ? enc002.reflectionSmileState : undefined}
      data-contour-clarity={episodeId === '002' ? lightStudy002.contourClarity : undefined}
      data-cafe-breathed={episodeId === '003' ? (enc003.cafeBreathed ? 'true' : 'false') : undefined}
      data-chalk-stage={episodeId === '003' ? enc003.chalkBoardStage : undefined}
      data-authored-opening={authoredOpeningActive ? episodeId : undefined}
      data-opening-phase={openingLifecycle.phase}
      data-stage-paused={paused ? 'true' : undefined}
      className="relative h-screen w-screen overflow-hidden bg-[#121317] select-none"
      onPointerDownCapture={(e) => {
        const target = e.target as HTMLElement | null;
        // Clicking the pause button pauses the opening (preserving remaining time) rather than permanently interrupting it
        if (target?.closest('[data-testid="open-pause-btn"]')) return;
        if (!paused && isMorningOpeningVisuallyActive(openingLifecycle)) {
          openingRunStartClockRef.current = null;
          setOpeningLifecycle((prev) => interruptMorningOpening(prev));
        }
      }}
      onClick={(e) => {
        // Item 6: Never advance narrative dialogue by clicking arbitrary empty scene backdrop.
        // Clicking empty space while zoomed into detail or inspecting a persistent POI calmly returns to the table.
        const target = e.target as HTMLElement | null;
        if (
          !paused &&
          !hudHidden &&
          !workshopOpen &&
          !isManipulatingAnyProp &&
          !target?.closest('button, a, input, textarea, [role="button"], [data-testid="morning-dialogue-card"], [data-testid="dialogue-retracted-bar"]')
        ) {
          if (activePersistentPoiId) {
            setActivePersistentPoiId(null);
          } else if (encState.framing === 'plano_detalhe') {
            onChangeFraming('plano_encontro');
          }
        }
      }}
    >
      {/* Unified 1600x900 World-Space Stage */}
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{
          width: `${STAGE_W}px`,
          height: `${STAGE_H}px`,
          transform: `translate(-50%, -50%) scale(${stageScale})`,
        }}
      >
        <div
          ref={cameraStageRef}
          data-testid="morning-camera-stage"
          className="relative h-full w-full"
          style={{
            transform: cameraTransform,
            transition:
              world.reducedMotion || Boolean(frozenMidTransitionTransform)
                ? 'none'
                : 'transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Architectural Café Backdrop — crossfades to true wide sala_principal.webp during salon contemplation */}
          <img
            src={backdropSrc}
            alt="Interior da Cafeteria do Limiar sob a chuva da manhã"
            className="absolute inset-0 h-full w-full object-cover pointer-events-none transition-opacity duration-700"
            style={{ opacity: isHallContemplation ? 0 : 1 }}
          />
          <img
            src={ASSETS.sala}
            alt="Salão amplo da cafeteria do limiar com arcos escuros, janela chuvosa à esquerda, mesas de madeira e o balcão ao fundo"
            data-testid={`wide-hall-backdrop-${episodeId}`}
            className="absolute inset-0 h-full w-full object-fill pointer-events-none transition-opacity duration-700"
            style={{ opacity: isHallContemplation ? 1 : 0 }}
          />
          {isHallContemplation && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none z-[3]"
              style={{
                background:
                  episodeId === '002' && !enc002.clothOnLamp
                    ? 'radial-gradient(ellipse at 50% 24%, rgba(232, 242, 255, 0.18) 0%, rgba(18, 22, 30, 0.24) 58%, rgba(12, 13, 16, 0.56) 100%)'
                    : episodeId === '003'
                      ? 'radial-gradient(ellipse at 52% 38%, rgba(168, 178, 192, 0.08) 0%, rgba(16, 18, 24, 0.28) 58%, rgba(10, 11, 16, 0.62) 100%)'
                      : 'radial-gradient(ellipse at 52% 38%, rgba(216, 181, 121, 0.1) 0%, rgba(16, 17, 21, 0.18) 58%, rgba(12, 13, 16, 0.54) 100%)',
              }}
            />
          )}

          {/* 002: Harsh White Overhead Lamp Fixture & Glare Wash (seated frontal table only — NOT overlaid on wide hall) */}
          {episodeId === '002' && !isHallContemplation && (
            <div className="absolute inset-0 pointer-events-none">
              <div
                data-testid="lamp-glare-002"
                data-harshness={lightStudy002.glareLevel.toFixed(2)}
                data-contour-clarity={lightStudy002.contourClarity}
                data-lamp-flickered={enc002.lampFlickered ? 'true' : 'false'}
                className="absolute inset-0 transition-opacity duration-500"
                style={{
                  opacity: isLampFlickering
                    ? 0.14
                    : lightStudy002.overheadLampOn
                      ? Number(Math.max(0, (lightStudy002.luminanceL - 0.16) / 0.84).toFixed(2))
                      : 0,
                  background:
                    'radial-gradient(ellipse 46% 58% at 52% 16%, rgba(242,248,255,0.52) 0%, rgba(226,238,252,0.24) 38%, rgba(210,224,242,0.05) 68%, transparent 100%)',
                }}
              />
              {/* Crisp overhead lamp bulb glow positioned at the ceiling pendant above Bode */}
              <div
                className="absolute left-[786px] top-[52px] w-[54px] h-[54px] rounded-full transition-all duration-300"
                style={{
                  opacity: !lightStudy002.overheadLampOn
                    ? 0.08
                    : isLampFlickering
                      ? 0.35
                      : Number(Math.max(0.24, 1 - clothCoverage002 * 0.68).toFixed(2)),
                  background:
                    clothCoverage002 >= 0.35
                      ? 'radial-gradient(circle, rgba(228,196,142,0.72) 0%, rgba(177,125,67,0.18) 65%, transparent 100%)'
                      : enc002.lampFlickered
                        ? 'radial-gradient(circle, rgba(246,236,216,0.88) 0%, rgba(216,192,158,0.34) 58%, transparent 100%)'
                        : 'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(225,240,255,0.54) 55%, transparent 100%)',
                  boxShadow:
                    clothCoverage002 >= 0.35
                      ? `0 0 ${Math.round(44 - clothCoverage002 * 22)}px rgba(177,125,67,0.45)`
                      : enc002.lampFlickered
                        ? '0 0 44px rgba(232,212,180,0.56)'
                        : '0 0 76px rgba(240,248,255,0.88)',
                }}
              />
              {/* Warm amber glow under the ceiling shade when the single burgundy linen drapes over it (no duplicate cloth element!) */}
              {clothVisual002.drapedLampWeight > 0.05 && (
                <div
                  aria-hidden="true"
                  className="absolute left-[756px] top-[52px] w-[124px] h-[56px] rounded-full blur-xl transition-opacity duration-200"
                  style={{
                    opacity: Number((clothVisual002.drapedLampWeight * 0.52).toFixed(2)),
                    background:
                      'radial-gradient(circle, rgba(196, 112, 56, 0.72) 0%, rgba(124, 38, 34, 0.28) 58%, transparent 100%)',
                  }}
                />
              )}
              {/* Continuous 3-regime optical atmosphere: overexposed glare, balanced warm contrast, and excessive darkness shroud */}
              <div
                data-testid="cup002-lighting-atmosphere"
                data-lighting-mode={lightStudy002.contourClarity}
                data-light-regime={lightStudy002.lightRegime}
                className="absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity:
                    lightStudy002.luminanceL < 0.36
                      ? Number(Math.min(0.94, ((0.36 - lightStudy002.luminanceL) / 0.28) * 0.94).toFixed(2))
                      : candle.active && lightStudy002.contrastB > 0.2
                        ? Number((lightStudy002.contrastB * (0.28 + clothCoverage002 * 0.56)).toFixed(2))
                        : 0,
                  background:
                    lightStudy002.luminanceL < 0.36
                      ? 'radial-gradient(ellipse 68% 64% at 62% 62%, rgba(6,7,10,0.56) 0%, rgba(4,5,8,0.78) 68%, rgba(2,3,5,0.90) 100%)'
                      : 'radial-gradient(ellipse 36% 32% at 68% 66%, rgba(235,176,96,0.22) 0%, rgba(196,132,62,0.08) 46%, transparent 78%)',
                }}
              />
            </div>
          )}

          {/* 003: Live Slate Chalkboard & Interactive Unlabeled Apothecary Jars (seated view only) */}
          {episodeId === '003' && !isHallContemplation && (
            <>
              {/* Chalkboard overlay mapped precisely to the blank slate frame in cenario_manha_003.webp — independently observable */}
              <button
                type="button"
                data-testid="chalkboard-003"
                data-chalk-phase={chalkPhase003}
                data-chalk-dust={(threeElement003?.chalkDustOpacity ?? 0) > 0 ? 'true' : 'false'}
                data-chalk-dust-opacity={(threeElement003?.chalkDustOpacity ?? 0).toFixed(2)}
                data-medo-intensity={(threeElement003?.medoChalkIntensity ?? 0).toFixed(2)}
                data-erased={enc003.chalkWordsErased ? 'true' : 'false'}
                data-medo-reappeared={enc003.medoReappeared ? 'true' : 'false'}
                onClick={(e) => {
                  e.stopPropagation();
                  onObserveElement003?.('chalkboard');
                  focusWorldDetailTarget('board');
                }}
                aria-label="Observar a lousa escura na parede"
                title="Observar a lousa escura"
                className={`absolute left-[1098px] top-[312px] w-[138px] h-[206px] flex flex-col items-center justify-center px-2.5 text-center overflow-hidden cursor-pointer bg-transparent focus-visible:outline-2 rounded-sm ${
                  activeHintTarget === 'chalkboard_003'
                    ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                    : ''
                }`}
              >
                {/* Chalk dust cloud & fine floating powder driven directly by threeElement003.chalkDustOpacity */}
                {(threeElement003?.chalkDustOpacity ?? 0) > 0 && (
                  <svg
                    data-testid="chalkboard-dust-003"
                    viewBox="0 0 138 206"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-700"
                    style={{ opacity: threeElement003?.chalkDustOpacity ?? 0 }}
                  >
                    <defs>
                      <radialGradient id="chalkCloud003" cx="50%" cy="48%" r="54%">
                        <stop offset="0%" stopColor="rgba(226,230,235,0.28)" />
                        <stop offset="62%" stopColor="rgba(202,210,218,0.12)" />
                        <stop offset="100%" stopColor="rgba(202,210,218,0)" />
                      </radialGradient>
                    </defs>
                    <ellipse cx="69" cy="96" rx="56" ry="72" fill="url(#chalkCloud003)" />
                    {/* Horizontal felt-eraser smudge sweeps */}
                    <path
                      d="M16 54 Q68 48 122 58 M14 96 Q70 91 124 101 M18 138 Q68 133 120 142"
                      stroke="rgba(220,226,232,0.18)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      fill="none"
                    />
                    {/* Fine chalk dust specks settling along the bottom chalk rail */}
                    <circle cx="32" cy="72" r="1.2" fill="#E6EBF0" opacity="0.55" />
                    <circle cx="96" cy="64" r="1.0" fill="#DDE3EA" opacity="0.48" />
                    <circle cx="52" cy="124" r="1.3" fill="#E6EBF0" opacity="0.5" />
                    <circle cx="104" cy="146" r="1.1" fill="#DDE3EA" opacity="0.46" />
                    <circle cx="40" cy="176" r="1.4" fill="#E6EBF0" opacity="0.44" />
                    <circle cx="78" cy="184" r="1.2" fill="#DDE3EA" opacity="0.52" />
                    <rect x="14" y="196" width="110" height="3.5" rx="1.5" fill="rgba(226,230,235,0.34)" />
                  </svg>
                )}

                {/* §24 Felt-eraser wipe motion across the slate when erasing each word */}
                {chalkWipeActive003 && (
                  <div
                    data-testid="chalkboard-eraser-sweep-003"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-4 left-2 right-2 z-[3] flex items-center"
                  >
                    <div
                      className="w-10 h-14 rounded-sm bg-[#2c2520]/88 border border-[#6f5d4b]/55 shadow-[0_0_24px_rgba(228,232,238,0.42)] animate-pulse"
                      style={{
                        transform: 'translateX(68px) rotate(-6deg)',
                        transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </div>
                )}

                {chalkPhase003 === 'written' && (
                  <div
                    data-testid="chalkboard-written-003"
                    className="relative z-[1] flex flex-col items-center gap-1 transition-opacity duration-500"
                  >
                    {enc003.chalkWordsWritten.map((word) => (
                      <span
                        key={word}
                        className="font-serif-editorial text-[15px] tracking-[0.12em] text-[#EDE5D6] drop-shadow-[0_0_4px_rgba(233,225,210,0.35)]"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                )}
                {chalkPhase003 === 'erased' && (
                  <div
                    data-testid="chalkboard-erased-003"
                    className="relative z-[1] flex flex-col items-center gap-0.5 transition-opacity duration-700"
                    style={{ opacity: Number((0.24 + (threeElement003?.chalkDustOpacity ?? 0.4) * 0.2).toFixed(2)) }}
                  >
                    {enc003.chalkErasedWords.map((word, idx) => (
                      <span
                        key={word}
                        className="font-serif-editorial italic text-[13px] tracking-[0.14em] text-[#C8CFD6] line-through decoration-[#8E969E]/60 blur-[0.4px]"
                        style={{ opacity: idx % 2 === 0 ? 0.85 : 0.65 }}
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                )}
                {chalkPhase003 === 'reappeared' && (
                  <div
                    data-testid="chalkboard-medo-003"
                    data-medo-curiosity-cue="true"
                    className="relative z-[1] flex flex-col items-center transition-all duration-700"
                  >
                    {/* Subtle peripheral chalk-light drift catching the player's eye while inspecting the jar (Item 20) */}
                    {!world.reducedMotion && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(237,229,214,0.14)_0%,transparent_70%)] animate-pulse"
                        style={{ animationDuration: '3.6s' }}
                      />
                    )}
                    {/* Faint chalk residues of the other five erased words */}
                    <div className="flex flex-wrap justify-center gap-x-2 gap-y-0.5 mb-2.5 opacity-20 blur-[0.35px]">
                      {enc003.chalkErasedWords
                        .filter((w) => w !== 'Medo')
                        .map((word) => (
                          <span
                            key={word}
                            className="font-serif-editorial italic text-[10px] tracking-[0.1em] text-[#B8C0C8] line-through"
                          >
                            {word}
                          </span>
                        ))}
                    </div>
                    <span
                      className="font-serif-editorial tracking-[0.14em] text-[30px] text-[#EDE5D6] transition-all duration-700"
                      style={{
                        opacity: Math.max(0.42, threeElement003?.medoChalkIntensity ?? 0.84),
                        filter: `blur(${((1 - (threeElement003?.medoChalkIntensity ?? 0.84)) * 1.1).toFixed(2)}px)`,
                        textShadow: `0 0 ${Math.round(7 + (threeElement003?.medoChalkIntensity ?? 0.84) * 10)}px rgba(233,225,210,${(0.28 + (threeElement003?.medoChalkIntensity ?? 0.84) * 0.34).toFixed(2)})`,
                      }}
                    >
                      Medo
                    </span>
                    <span className="mt-1.5 text-[10px] uppercase tracking-[0.2em] text-[#B8A992]/60">
                      giz úmido
                    </span>
                  </div>
                )}
              </button>

              {/* Interactive Jar Hotspots aligned over the apothecary shelf in cenario_manha_003.webp */}
              <div
                data-testid="shelf-jars-003"
                className="absolute left-[482px] top-[256px] w-[320px] h-[160px] grid grid-cols-2 gap-x-20 gap-y-2 z-[12]"
              >
                {APOTHECARY_JARS_003.map((jar) => {
                  const opened = enc003.openedJars.includes(jar.id);
                  const isMedoJar = jar.id === 'medo_escuro';
                  const showLabel = isMedoJar && (enc003.jarPlacedOnShelf || world.dramaturgia.medoLabeled);
                  return (
                    <button
                      key={jar.id}
                      type="button"
                      data-testid={`jar-003-${jar.id}`}
                      onClick={() => onOpenJar003(jar.id)}
                      title={showLabel ? 'Frasco rotulado “Medo”' : jar.initialLabel}
                      className="group relative flex flex-col items-center justify-end pb-1.5 rounded-sm cursor-pointer focus:outline-none hover:bg-[#D8B579]/10 transition-colors"
                    >
                      {showLabel ? (
                        <div
                          data-testid="shelf-medo-jar-003"
                          className="flex flex-col items-center gap-0.5 transition-transform duration-300 group-hover:-translate-y-0.5"
                        >
                          {ASSETS.frascoMedoRotulado003 ? (
                            <img
                              src={ASSETS.frascoMedoRotulado003}
                              alt="Frasco escuro rotulado Medo na prateleira"
                              draggable={false}
                              className="w-10 h-14 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.88)]"
                            />
                          ) : (
                            <svg viewBox="0 0 36 52" aria-hidden="true" className="w-9 h-12 drop-shadow-[0_6px_12px_rgba(0,0,0,0.88)]">
                              <rect x="13" y="4" width="10" height="6" rx="1.5" fill="#7A5A3A" />
                              <path d="M12 10 L24 10 L27 18 L27 46 Q27 50 22 50 L14 50 Q9 50 9 46 L9 18 Z" fill="#2A1C14" stroke="#6E5238" strokeWidth="1" />
                              <rect x="11" y="23" width="14" height="11" rx="1" fill="#E6D5B6" />
                            </svg>
                          )}
                          <span className="px-2 py-0.5 bg-[#E6D5B6] text-[#221A14] font-serif-editorial text-[10.5px] font-semibold tracking-wide rounded-[2px] shadow-[0_2px_8px_rgba(0,0,0,0.85)] border border-[#8E7452]">
                            Medo
                          </span>
                        </div>
                      ) : (
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 bg-[#16171C]/90 border border-[#B17D43]/45 text-[10px] text-[#E8DAC2] rounded-sm whitespace-nowrap">
                          {opened ? jar.finalLabel : 'Destampar vidro'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Persistent environmental Points of Interest preserving single lived object identity & persisted placement across mornings (Items 6–10) */}
          {(() => {
            const persistentPOIs = resolvePersistentCafePOIs(world, episodeId);
            const recurringChairLayout = resolveRecurringAdultChairStageLayout(world);
            const inMainRoomView =
              !isHallContemplation &&
              !isAwayFromTable007 &&
              !isSubterranean016 &&
              !isDoorPerspective011;
            return (
              <>
                {persistentPOIs.showMedoShelfJar && inMainRoomView && (
                  <button
                    type="button"
                    data-testid="recurring-shelf-medo-jar"
                    data-origin="authorial"
                    data-poi-active={activePersistentPoiId === 'medo_jar' ? 'true' : 'false'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (paused) return;
                      cafeAudio.playMaterialTouch('brass_glass');
                      setActivePersistentPoiId((prev) => (prev === 'medo_jar' ? null : 'medo_jar'));
                      whisperNonceRef.current += 1;
                      setMaterialWhisper({
                        id: whisperNonceRef.current,
                        text: persistentPOIs.medoShelfWhisper,
                      });
                    }}
                    aria-label="Aproximar e observar o frasco fechado e rotulado Medo conservado na estante"
                    title="Observar o frasco “Medo” na estante"
                    style={{
                      left: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.leftPx}px`,
                      top: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.topPx}px`,
                      width: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx}px`,
                      height: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.heightPx}px`,
                    }}
                    className={`group absolute z-[12] flex flex-col items-center justify-end cursor-pointer focus-visible:outline-2 rounded-sm ${
                      activePersistentPoiId === 'medo_jar'
                        ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                        : ''
                    }`}
                  >
                    <div className="relative flex h-[54px] w-[40px] items-end justify-center">
                      <img
                        src={ASSETS.frascoMedoRotulado003 ?? ASSETS.frascoEscuroAberto003}
                        alt="Frasco escuro fechado e rotulado Medo conservado na estante"
                        draggable={false}
                        className="h-[52px] w-auto object-contain opacity-92 group-hover:opacity-100 drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)] transition-all duration-300"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-[14px] left-1/2 -translate-x-1/2 rounded-[1px] border border-[#7c6244]/85 bg-[#e6d5b6]/94 px-1 py-[0.5px] font-serif text-[7px] font-semibold leading-none tracking-[0.04em] text-[#221a14] shadow-[0_1px_3px_rgba(0,0,0,0.75)]"
                      >
                        Medo
                      </span>
                    </div>
                  </button>
                )}

                {persistentPOIs.showAdultChair && inMainRoomView && (
                  <button
                    type="button"
                    data-testid="recurring-adult-chair-poi"
                    data-chair-position={recurringChairLayout.position}
                    data-poi-active={activePersistentPoiId === 'adult_chair' ? 'true' : 'false'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (paused) return;
                      cafeAudio.playWoodCreak();
                      setActivePersistentPoiId((prev) =>
                        prev === 'adult_chair' ? null : 'adult_chair'
                      );
                      whisperNonceRef.current += 1;
                      setMaterialWhisper({
                        id: whisperNonceRef.current,
                        text: persistentPOIs.adultChairWhisper,
                      });
                    }}
                    aria-label={recurringChairLayout.ariaLabel}
                    title={`Observar a cadeira adulta vazia (${recurringChairLayout.subtitle.toLowerCase()})`}
                    style={{
                      left: `${recurringChairLayout.leftPx}px`,
                      top: `${recurringChairLayout.topPx}px`,
                      width: `${recurringChairLayout.widthPx}px`,
                      height: `${recurringChairLayout.heightPx}px`,
                      transform: `scale(${recurringChairLayout.scale}) rotate(${recurringChairLayout.rotateDeg}deg)`,
                      transformOrigin: '50% 88%',
                    }}
                    className={`group absolute z-[11] flex items-end justify-center cursor-pointer focus-visible:outline-2 rounded-sm transition-transform duration-500 ${
                      activePersistentPoiId === 'adult_chair'
                        ? 'drop-shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                        : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[6px] left-1/2 -translate-x-1/2 h-[18px] rounded-full bg-black/70 blur-[7px]"
                      style={{ width: `${recurringChairLayout.shadowWidthPx}px` }}
                    />
                    <img
                      src={ASSETS.cadeiraAdulta004}
                      alt={`Cadeira adulta vazia (${recurringChairLayout.subtitle.toLowerCase()})`}
                      draggable={false}
                      className="relative h-[208px] w-auto object-contain opacity-84 group-hover:opacity-98 drop-shadow-[0_16px_24px_rgba(0,0,0,0.86)] transition-opacity duration-500"
                    />
                  </button>
                )}

                {/* Back cellar door clarity — subtly sharper after "Medo" is spoken in 003 (seated perspective only) */}
                {!isHallContemplation && (
                  <div
                    data-testid="cellar-door-clarity"
                    data-sharpened={doorSharpened003 ? 'true' : 'false'}
                    className="absolute pointer-events-none rounded-t-[130px] transition-opacity duration-700"
                    style={{
                      left: `${DOOR_STAGE_RECT.left}px`,
                      top: `${DOOR_STAGE_RECT.top}px`,
                      width: `${DOOR_STAGE_RECT.width}px`,
                      height: `${DOOR_STAGE_RECT.height}px`,
                      opacity: doorSharpened003 ? 0.88 : 0,
                      background:
                        'radial-gradient(ellipse at 50% 52%, rgba(216,181,121,0.18) 0%, rgba(216,181,121,0.05) 55%, transparent 76%)',
                    }}
                  />
                )}

                {persistentPOIs.showCellarDoorRegion && inMainRoomView && (
                  <button
                    type="button"
                    data-testid="recurring-cellar-door-poi"
                    data-poi-active={activePersistentPoiId === 'cellar_door' ? 'true' : 'false'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (paused) return;
                      cafeAudio.playWoodCreak();
                      setActivePersistentPoiId((prev) =>
                        prev === 'cellar_door' ? null : 'cellar_door'
                      );
                      whisperNonceRef.current += 1;
                      setMaterialWhisper({
                        id: whisperNonceRef.current,
                        text: persistentPOIs.cellarDoorWhisper,
                      });
                    }}
                    aria-label="Aproximar e observar a porta arqueada do porão ao fundo do salão"
                    title="Observar a porta do porão ao fundo"
                    style={{
                      left: `${DOOR_STAGE_RECT.left}px`,
                      top: `${DOOR_STAGE_RECT.top}px`,
                      width: `${DOOR_STAGE_RECT.width}px`,
                      height: `${DOOR_STAGE_RECT.height}px`,
                    }}
                    className={`group absolute z-[11] cursor-pointer rounded-t-[130px] bg-transparent transition-shadow duration-500 hover:shadow-[inset_0_0_24px_rgba(216,181,121,0.16)] focus-visible:outline-2 ${
                      activePersistentPoiId === 'cellar_door'
                        ? 'shadow-[inset_0_0_32px_rgba(216,181,121,0.3)]'
                        : ''
                    }`}
                  />
                )}
              </>
            );
          })()}

          {/* Animated rain over left arched window */}
          <canvas ref={rainCanvasRef} className="absolute inset-0 pointer-events-none" />

          {/* Quiet tactile hotspot over the rainy arched window */}
          {!isHallContemplation && !isAwayFromTable007 && episodeId !== '014' && (
            <button
              type="button"
              data-testid="rain-window-gaze"
              onClick={() => handleMaterialGesture('gaze_rain_window')}
              title="Observar a chuva nos vidros altos"
              aria-label="Observar a chuva nos vidros altos"
              className="group absolute left-[64px] top-[76px] w-[268px] h-[360px] z-[11] cursor-pointer focus-visible:outline-2 rounded-sm"
            >
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300 absolute bottom-4 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-[#14161C]/86 text-[11px] font-serif-editorial italic text-[#D9C7AB] whitespace-nowrap rounded-sm pointer-events-none">
                Chuva nos vidros altos
              </span>
            </button>
          )}

          {/* Autonomous Black Cat Living in the Café Room (never competes with Cup 011 wounded animal or Cup 016 cellar descent — Item 10) */}
          {!isCellarThreshold007 &&
            !isSubterranean016 &&
            !isDoorPerspective011 &&
            episodeId !== '011' &&
            isBlackCatPresentInCafe(world) &&
            (episodeId !== '004' || world.encounter004.catTrajectoryPhase === 'curled_under_table') &&
            (() => {
              const activeCatId: AutonomousCatBehaviorId =
                autonomousCatBehavior ?? 'resting_under_table';
              const catSpec = AUTONOMOUS_CAT_BEHAVIORS[activeCatId];
              const catAsset =
                catSpec.poseKind === 'walking'
                  ? ASSETS.gatoPretoAndando004
                  : catSpec.poseKind === 'sitting'
                    ? ASSETS.gatoPretoFarejando004
                    : ASSETS.gatoPretoRepousando004;
              return (
                <div
                  data-testid="autonomous-cafe-cat"
                  data-cat-behavior={activeCatId}
                  aria-label={catSpec.ariaLabel}
                  className="pointer-events-none absolute z-[11]"
                  style={{
                    left: `${catSpec.leftPx}px`,
                    top: `${catSpec.topPx}px`,
                    width: `${catSpec.widthPx}px`,
                    transform: catSpec.flipX ? 'scaleX(-1)' : undefined,
                    transition: world.reducedMotion
                      ? 'none'
                      : 'left 1800ms cubic-bezier(0.22, 1, 0.36, 1), top 1400ms ease',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]"
                  />
                  <img
                    src={catAsset}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="relative w-full h-auto object-contain opacity-92 drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]"
                  />
                </div>
              );
            })()}

          {/* Dark Gothic Nigredo Bode — hidden in cellar descent (007/016) & low floor door perspective (011) */}
          {!isCellarThreshold007 && !isSubterranean016 && !isDoorPerspective011 && (
            <div
              data-testid="bode-stage-actor"
              data-pose={effectiveBodePose}
              data-bode-regime={bodeRegime}
              data-living-activity={bodeLivingActivity?.id ?? 'base'}
              data-acting-phase={bodeLivingActivity ? bodeActingPhase : 'base'}
              data-coffee-service-phase={bodeCoffeeService?.phase ?? 'idle'}
              data-bode-chair-attention={
                episodeId === '009' && chairCreakReaction009 !== 'none'
                  ? chairCreakReaction009
                  : undefined
              }
              data-behind-counter={isBodeBehindCounter007 && !isHallContemplation && !isHallMid007 ? 'true' : 'false'}
              role={!isHallContemplation && !isHallMid007 && encState.isDwellingInSilence ? 'button' : undefined}
              tabIndex={!isHallContemplation && !isHallMid007 && encState.isDwellingInSilence ? 0 : undefined}
              aria-label={
                !isHallContemplation && !isHallMid007 && encState.isDwellingInSilence
                  ? 'Retomar a conversa com o Bode'
                  : undefined
              }
              title={
                !isHallContemplation && !isHallMid007 && encState.isDwellingInSilence
                  ? 'Clique no Bode para retomar a conversa'
                  : undefined
              }
              onClick={(e) => {
                if (isHallContemplation || isHallMid007 || paused || !encState.isDwellingInSilence) return;
                e.stopPropagation();
                onExitSilence();
              }}
              onKeyDown={(e) => {
                if (isHallContemplation || isHallMid007 || paused || !encState.isDwellingInSilence) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onExitSilence();
                }
              }}
              key={isHallContemplation || isHallMid007 ? 'morning-bode-wide' : 'morning-bode-seated'}
              className={`group absolute flex items-end justify-center z-[12] focus:outline-none ${
                isHallContemplation || isHallMid007 || !encState.isDwellingInSilence
                  ? 'pointer-events-none'
                  : 'pointer-events-auto cursor-pointer'
              }`}
              style={{
                left:
                  isHallContemplation || isHallMid007
                    ? '590px'
                    : isBodeBehindCounter007
                      ? '568px'
                      : bodeIsSeatedSprite
                        ? `${SEATED_BODE_STAGE_RECT.left}px`
                        : '530px',
                bottom:
                  isHallContemplation || isHallMid007
                    ? '344px'
                    : isBodeBehindCounter007
                      ? '284px'
                      : bodeIsSeatedSprite
                        ? `${SEATED_BODE_STAGE_RECT.bottom}px`
                        : '256px',
                width:
                  isHallContemplation || isHallMid007
                    ? '256px'
                    : isBodeBehindCounter007
                      ? '468px'
                      : bodeIsSeatedSprite
                        ? `${SEATED_BODE_STAGE_RECT.width}px`
                        : '540px',
                height:
                  isHallContemplation || isHallMid007
                    ? '336px'
                    : isBodeBehindCounter007
                      ? '492px'
                      : bodeIsSeatedSprite
                        ? `${SEATED_BODE_STAGE_RECT.height}px`
                        : '564px',
              }}
            >
              <LivingBodeBody
                spriteSrc={bodeSpriteSrc}
                alt={`O Bode ${poseMeta.altPose}`}
                vitality={bodeVitality}
                vitalityTransformCss={bodeVitalityTransformCss}
                canBlinkNow={bodeCanBlink}
                poseTransformCss={bodeUnifiedTransform}
                poseTransitionCss={bodeTransitionCss}
                imgClassName={
                  !isHallContemplation && !isHallMid007 ? 'group-hover:brightness-[1.06]' : ''
                }
                filterCss={
                  isHallContemplation || isHallMid007
                    ? 'brightness(0.84) contrast(1.04) drop-shadow(0 18px 28px rgba(0,0,0,0.82))'
                    : isBodeBehindCounter007
                      ? 'brightness(0.86) contrast(1.04) drop-shadow(0 14px 22px rgba(0,0,0,0.85))'
                      : episodeId === '002' && !enc002.clothOnLamp
                        ? 'brightness(1.08) contrast(1.06) drop-shadow(0 18px 28px rgba(0,0,0,0.85))'
                        : 'brightness(0.95) drop-shadow(0 18px 28px rgba(0,0,0,0.88))'
                }
                maskCss={
                  isHallContemplation || isHallMid007
                    ? 'linear-gradient(to bottom, black 0%, black 70%, transparent 94%)'
                    : undefined
                }
                reducedMotion={world.reducedMotion}
                isDistantWideHall={isHallContemplation || isHallMid007 || isBodeBehindCounter007}
                isUrgentAction={isPouringAny}
                syncedCrossfade={syncedBodeCrossfade.body}
              />
            </div>
          )}

          {/* Persistent Café Shelf & Table Traces across subsequent mornings (Item 13 — physical graphic props distinguishing authorial vs personal items) */}
          {!isHallContemplation && !isAwayFromTable007 && !isSubterranean016 && !isDoorPerspective011 && episodeId !== '014' && (
            <>
              {/* Personal shelf items placed by the player — authorial Medo jar lives exclusively in recurring-shelf-medo-jar (Item 7) */}
              {episodeId !== '003' && persistentShelfObjects.length > 0 && (
                <div
                  data-testid="morning-shelf-traces"
                  className="pointer-events-none absolute left-[604px] top-[324px] z-[9] flex items-end gap-2.5"
                >
                  {persistentShelfObjects.map((obj) => (
                    <div
                      key={obj.id}
                      data-origin="personal"
                      title={obj.title}
                      className="flex flex-col items-center opacity-90"
                    >
                      {obj.category === 'frasco' ? (
                        <LabeledJarPropArt label={obj.title} className="w-8 h-10" />
                      ) : obj.category === 'carta' ? (
                        <EnvelopePropArt
                          state={obj.sealed ? 'sealed' : obj.sealBroken ? 'broken_seal' : 'folded'}
                          className="w-9 h-7"
                        />
                      ) : obj.category === 'caderno' ? (
                        <NotebookPropArt className="w-8 h-8" />
                      ) : (
                        <LoosePaperPropArt className="w-7 h-9" />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Stained burgundy cloth trace on far table edge in mornings after 002 */}
              {episodeId !== '002' &&
                authorialCafeTraces.some((t) => t.id === 'pano_manchado_002') && (
                  <div
                    data-testid="morning-trace-cloth-002"
                    data-origin="authorial"
                    title="Pano bordô manchado conservado sobre o canto do carvalho desde a segunda manhã"
                    className="pointer-events-none absolute left-[1210px] top-[612px] z-[17] w-[112px] h-[34px] rounded-[46%] border border-[#6E2D32]/45 opacity-82 shadow-[0_8px_16px_rgba(0,0,0,0.72)]"
                    style={{
                      background:
                        'linear-gradient(155deg, rgba(102,34,40,0.88) 0%, rgba(64,20,24,0.85) 68%, rgba(34,12,14,0.88) 100%)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-4 rounded-full opacity-55"
                      style={{
                        background: 'radial-gradient(circle, rgba(20,10,8,0.92) 0%, transparent 72%)',
                      }}
                    />
                  </div>
                )}

              {/* Personal objects explicitly placed at location === 'mesa' */}
              {persistentTableObjects.length > 0 && (
                <div
                  data-testid="morning-table-personal-traces"
                  className="pointer-events-none absolute left-[242px] top-[616px] z-[18] flex flex-wrap max-w-[230px] gap-1.5"
                >
                  {persistentTableObjects.slice(0, 4).map((obj) => (
                    <span
                      key={obj.id}
                      data-origin="personal"
                      className="px-2 py-0.5 text-[10px] italic text-[#E2D2B6]/88 bg-[#15120E]/84 border border-[#B17D43]/34 rounded-sm"
                    >
                      {obj.title}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Grounded Frontal Aged Oak Tabletop Surface (NEVER overlaid during wide salon contemplation or away from table in 007!) */}
          {!isHallContemplation && !isAwayFromTable007 && (
            <>
              <img
                src={ASSETS.mesaFrontal}
                alt=""
                aria-hidden="true"
                data-testid={`frontal-oak-table-${episodeId}`}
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
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 pointer-events-none z-[16] transition-opacity duration-700"
                style={{
                  height: `${TABLE_HEIGHT_PX}px`,
                  background:
                    episodeId === '002'
                      ? 'radial-gradient(ellipse at 56% 24%, rgba(235, 243, 255, 0.14) 0%, rgba(180, 194, 212, 0.04) 48%, rgba(18, 20, 26, 0.56) 100%)'
                      : candle.active
                        ? 'radial-gradient(ellipse at 82% 46%, rgba(235, 178, 98, 0.18) 0%, rgba(216, 181, 121, 0.1) 38%, rgba(23, 25, 30, 0.54) 100%)'
                        : 'radial-gradient(ellipse at 56% 35%, rgba(216, 181, 121, 0.11) 0%, rgba(89, 67, 49, 0.03) 48%, rgba(23, 25, 30, 0.56) 100%)',
                }}
              />
              {/* Cup 002 Spatial Projected Cloth-Light Field: consumes shared 420px LightFrontierDefinition002 identically to evaluateSpatialLightAtPoint002 (Versão 35 — Item 25) */}
              {episodeId === '002' && (
                <div
                  aria-hidden="true"
                  data-testid="cup002-spatial-light-field"
                  data-boundary-y={lightStudy002.lightFrontier.boundaryCenterStage.y.toFixed(1)}
                  data-transition-width-px={lightStudy002.lightFrontier.totalTransitionWidthPx}
                  data-cloth-coverage={clothCoverage002.toFixed(2)}
                  data-local-filtration-smile={lightStudy002.localFiltrationSmile.toFixed(2)}
                  data-local-filtration-cup={lightStudy002.localFiltrationCup.toFixed(2)}
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-[16] overflow-hidden"
                  style={{ height: `${TABLE_HEIGHT_PX}px` }}
                >
                  {(() => {
                    const frontier = lightStudy002.lightFrontier;
                    const overscanX = 240;
                    const overscanY = 300;
                    const originDivX = frontier.origin.x + overscanX;
                    const originDivY = frontier.origin.y - TABLE_TOP_Y + overscanY;
                    const centerStopPx = originDivY + frontier.edgeU;
                    const halfW = frontier.halfTransitionWidthPx; // 210px -> 420px total band
                    const c = frontier.clothCoverage;
                    const filteredOpacity =
                      !frontier.active ? 0 : Math.min(0.88, 0.34 + c * 0.56);
                    const directWashOpacity =
                      !lightStudy002.overheadLampOn
                        ? 0
                        : Math.max(0.05, (1 - c * 0.62) * 0.34);
                    // 5 stops tracing the exact smoothstep(t) curve across [-210px, +210px]
                    const stopFullFiltered = Math.max(0, Math.round(centerStopPx - halfW));
                    const stopUpperMid = Math.max(0, Math.round(centerStopPx - halfW * 0.5));
                    const stopCenter = Math.max(0, Math.round(centerStopPx));
                    const stopLowerMid = Math.max(0, Math.round(centerStopPx + halfW * 0.5));
                    const stopDirect = Math.max(0, Math.round(centerStopPx + halfW));
                    return (
                      <div
                        className="absolute -inset-x-[240px] -top-[300px] -bottom-[300px]"
                        style={{
                          transform: `rotate(${frontier.tiltDeg}deg)`,
                          transformOrigin: `${originDivX}px ${originDivY}px`,
                          transition:
                            isDraggingCloth002 || world.reducedMotion
                              ? 'none'
                              : 'background 260ms ease-out',
                          background: !frontier.active
                            ? `linear-gradient(to bottom, rgba(236,244,255,${directWashOpacity.toFixed(3)}) 0%, rgba(220,234,250,${(directWashOpacity * 0.78).toFixed(3)}) 100%)`
                            : `linear-gradient(to bottom,
                                rgba(24, 9, 13, ${(filteredOpacity * 0.90).toFixed(3)}) 0px,
                                rgba(42, 13, 19, ${(filteredOpacity * 0.84).toFixed(3)}) ${stopFullFiltered}px,
                                rgba(78, 22, 28, ${(filteredOpacity * 0.68).toFixed(3)}) ${stopUpperMid}px,
                                rgba(138, 44, 46, ${(filteredOpacity * 0.38).toFixed(3)}) ${stopCenter}px,
                                rgba(198, 178, 196, ${Math.max(directWashOpacity * 0.72, filteredOpacity * 0.14).toFixed(3)}) ${stopLowerMid}px,
                                rgba(232, 242, 255, ${directWashOpacity.toFixed(3)}) ${stopDirect}px,
                                rgba(242, 248, 255, ${(directWashOpacity * 1.12).toFixed(3)}) 100%)`,
                        }}
                      />
                    );
                  })()}
                  {/* Subtle warm candle pool on the right side of the oak independent of the overhead cloth */}
                  {candle.active && (
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(ellipse 34% 48% at 86% 42%, rgba(242, 184, 96, 0.20) 0%, rgba(210, 148, 68, 0.08) 44%, transparent 74%)',
                      }}
                    />
                  )}
                </div>
              )}

              {/* Coordinated Foreground Table-Crossing Layer for Seated Bode (resting clawed hands & pouring coffee ribbon above oak edge) */}
              {episodeId !== '014' && hasActiveBodeForegroundLayer && !isCellarThreshold007 && (
                <div
                  aria-hidden="true"
                  data-testid="bode-foreground-table-layer"
                  className="pointer-events-none absolute flex items-end justify-center z-[16]"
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
                    poseTransformCss={bodeUnifiedTransform}
                    poseTransitionCss={bodeTransitionCss}
                    filterCss={
                      episodeId === '002' && !enc002.clothOnLamp
                        ? 'brightness(1.08) contrast(1.06) drop-shadow(0 4px 6px rgba(0,0,0,0.46))'
                        : 'brightness(0.95) drop-shadow(0 4px 6px rgba(0,0,0,0.48))'
                    }
                    reducedMotion={world.reducedMotion}
                    isUrgentAction={isPouringAny}
                    syncedCrossfade={syncedBodeCrossfade.foreground}
                  />
                </div>
              )}

              {/* Persistent Coffee Ring Marks carried across mornings on the shared oak tabletop */}
              {world.coffeeRings.map((ring, idx) => {
                const rPos = mapCupToStageCoords(ring.x, ring.y);
                return (
                  <div
                    key={`morning-ring-${idx}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute z-[17] rounded-full border border-[#321f14]"
                    style={{
                      left: `${rPos.x}px`,
                      top: `${rPos.y + 18}px`,
                      width: '92px',
                      height: '32px',
                      transform: 'translate(-50%, -50%)',
                      opacity: ring.opacity * 1.35,
                    }}
                  />
                );
              })}
            </>
          )}

          {/* Shared Mesa Viva Brass Candle directly on the oak tabletop (live simulation sync; hidden in wide hall & away from table) */}
          {episodeId !== '014' && !isHallContemplation && !isAwayFromTable007 && onToggleCandle && (
            <button
              type="button"
              data-testid={`table-candle-${episodeId}`}
              data-lit={candle.active ? 'true' : 'false'}
              data-sim-light={tableSim.totalLight.xicara.toFixed(2)}
              onClick={onToggleCandle}
              aria-label={candle.active ? 'Apagar a vela baixa sobre a mesa' : 'Acender a vela baixa sobre a mesa'}
              title={candle.active ? 'Apagar a vela baixa' : 'Acender a vela baixa'}
              className="group absolute z-[19] w-[70px] h-[108px] cursor-pointer focus-visible:outline-2 rounded-sm"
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
                    className="pointer-events-none absolute left-1/2 top-[6px] -translate-x-1/2 w-[54px] h-[54px] rounded-full"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,222,150,0.66) 0%, rgba(216,148,68,0.22) 48%, transparent 76%)',
                    }}
                  />
                  <svg
                    viewBox="0 0 24 32"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-[11px] -translate-x-1/2 w-[15px] h-[21px] z-[2]"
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
                alt={candle.active ? 'Vela baixa acesa sobre a mesa' : 'Vela baixa apagada sobre a mesa'}
                draggable={false}
                className={`relative w-full h-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.84)] transition-transform duration-300 group-hover:scale-105 ${
                  candle.active ? 'brightness-110' : 'brightness-90'
                }`}
              />
            </button>
          )}

          {/* Bode's own cup on the left side of the oak table (single unified cup-lift authority across base & 3-phase acting) */}
          {episodeId !== '014' && !isHallContemplation && !isAwayFromTable007 && (
            <div
              data-testid="bode-tabletop-cup"
              data-lifted={bodeCupLifted ? 'true' : 'false'}
              className="absolute pointer-events-none z-[18] transition-all duration-500 ease-out"
              style={{
                left: `${BODE_CUP_STAGE_POS.x - 63}px`,
                top: `${BODE_CUP_STAGE_POS.y - 52}px`,
                width: '126px',
                height: '104px',
                opacity: bodeCupLifted ? 0 : 1,
                transform: bodeCupLifted
                  ? 'translateY(-12px) scale(0.95)'
                  : 'translateY(0) scale(1)',
              }}
            >
              <div className="absolute left-1/2 bottom-1 w-24 h-6 -translate-x-1/2 rounded-full bg-black/62 blur-md" />
              <img
                src={ASSETS.xicara}
                alt="Xícara do Bode"
                className="relative w-full h-full object-contain brightness-[0.78] contrast-[1.05]"
              />
            </div>
          )}

          {/* Dynamic gravity-driven pour stream — animated 60fps entry, flow shimmer, ripples, and spout pinch-off */}
          {!isSilentPourAnimating009 && playerPourPhaseState.showLiquidStream && playerPourGeometry && (
            <AnimatedPourStream
              arc={playerPourGeometry.arc}
              pourPhase={pourPhase}
              durationMs={POUR_SEQUENCE_TIMINGS_MS.standard.pouring}
              paused={paused}
              reducedMotion={world.reducedMotion}
              testId={`morning-pour-stream-${episodeId}`}
            />
          )}

          {/* 002 INTERACTIVE TABLETOP OBJECTS: Polished Silver Spoon + Burgundy Cloth + Contextual Reflection Study */}
          {episodeId === '002' && !isHallContemplation && (
            <>
              {/* §5 & Part III (Items 11–13): Single Unified Burgundy Cloth — seamless pictorial transition across resting -> suspended -> lamp-draped (ZERO duplicate cloth!) */}
              <button
                type="button"
                data-testid="filter-cloth-002"
                data-cloth-coverage={clothCoverage002.toFixed(2)}
                data-cloth-condition={clothVisual002.dominantCondition}
                data-cloth-width={Math.round(clothVisual002.widthPx)}
                data-cloth-height={Math.round(clothVisual002.heightPx)}
                onPointerDown={(e) => {
                  if (paused) return;
                  onInterruptAssistedHint?.();
                  clothDragRef.current = {
                    pointerId: e.pointerId,
                    startY: e.clientY,
                    origCoverage: clothCoverage002,
                    moved: false,
                  };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Safe fallback
                  }
                  setIsDraggingCloth002(true);
                }}
                onPointerMove={(e) => {
                  if (paused) return;
                  const drag = clothDragRef.current;
                  if (!drag || drag.pointerId !== e.pointerId || !onSetClothCoverage002) return;
                  const dyStage = (e.clientY - drag.startY) / getLiveStageScale();
                  if (Math.abs(dyStage) > 8) {
                    drag.moved = true;
                  }
                  if (!drag.moved) return;
                  const nextCov = Math.max(0, Math.min(1, drag.origCoverage - dyStage / 490));
                  onSetClothCoverage002(Number(nextCov.toFixed(2)));
                }}
                onPointerUp={(e) => {
                  const drag = clothDragRef.current;
                  setIsDraggingCloth002(false);
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  if (paused) {
                    clothDragRef.current = null;
                    return;
                  }
                  if (drag && drag.moved) {
                    clothDragRef.current = { ...drag, pointerId: -1 };
                  } else {
                    clothDragRef.current = null;
                  }
                }}
                onPointerCancel={() => {
                  clothDragRef.current = null;
                  setIsDraggingCloth002(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && onSetClothCoverage002) {
                    e.preventDefault();
                    onSetClothCoverage002(Math.min(1, Number((clothCoverage002 + 0.25).toFixed(2))));
                  } else if (e.key === 'ArrowDown' && onSetClothCoverage002) {
                    e.preventDefault();
                    onSetClothCoverage002(Math.max(0, Number((clothCoverage002 - 0.25).toFixed(2))));
                  }
                }}
                onClick={() => {
                  if (clothDragRef.current?.moved) {
                    clothDragRef.current = null;
                    return;
                  }
                  triggerPlayerHand('pinch_hold', 760, {
                    x: Math.round(clothVisual002.centerX + 12),
                    y: Math.round(clothVisual002.centerY),
                    cupWidthPx: Math.round(clothVisual002.widthPx),
                    objectKind: 'cloth_002',
                    contactRegion: 'object_pinch',
                  });
                  onToggleClothFilter002();
                }}
                style={{
                  left: `${(clothVisual002.centerX - clothVisual002.widthPx / 2).toFixed(1)}px`,
                  top: `${(clothVisual002.centerY - clothVisual002.heightPx / 2).toFixed(1)}px`,
                  width: `${clothVisual002.widthPx.toFixed(1)}px`,
                  height: `${clothVisual002.heightPx.toFixed(1)}px`,
                  transform:
                    clothVisual002.rotateDeg !== 0
                      ? `rotate(${clothVisual002.rotateDeg}deg)`
                      : 'none',
                  transition:
                    isDraggingCloth002 || world.reducedMotion
                      ? 'none'
                      : 'left 420ms cubic-bezier(0.22, 1, 0.36, 1), top 420ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms ease-out, height 360ms ease-out, transform 320ms ease-out',
                }}
                className={`group absolute touch-none select-none focus-visible:outline-2 rounded-sm z-[22] ${
                  isDraggingCloth002 ? 'cursor-grabbing' : 'cursor-grab'
                } ${
                  activeHintTarget === 'lamp_cloth_002' || activeHintTarget === 'spoon_and_cloth_002'
                    ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]'
                    : ''
                }`}
                title={
                  enc002.clothOnLamp
                    ? 'Arrastar para baixo ou clicar para devolver o pano bordô à mesa'
                    : 'Arrastar para cima até a luminária ou clicar para filtrar o clarão branco'
                }
              >
                {(() => {
                  const clothComposite = computeCup002ClothSolidComposite({
                    restingWeight: clothVisual002.restingWeight,
                    suspendedWeight: clothVisual002.suspendedWeight,
                    drapedLampWeight: clothVisual002.drapedLampWeight,
                  });
                  const clothStain = computeCup002ClothStainState({
                    hasStain: Boolean(world.dramaturgia.sceneRuntime.clothStained),
                    restingWeight: clothVisual002.restingWeight,
                    suspendedWeight: clothVisual002.suspendedWeight,
                    drapedLampWeight: clothVisual002.drapedLampWeight,
                  });
                  const clothSpriteMap = {
                    resting: {
                      src: ASSETS.panoSprite,
                      alt: 'Pano bordô de linho sobre a mesa',
                    },
                    suspended: {
                      src: ASSETS.pano002Suspenso,
                      alt: 'Pano bordô suspenso entre a mesa e a luminária',
                    },
                    draped_lamp: {
                      src: ASSETS.pano002Luminaria,
                      alt: 'Pano bordô acomodado sobre a cúpula da luminária',
                    },
                    folded: {
                      src: ASSETS.pano002Dobrado,
                      alt: 'Pano bordô dobrado sobre a mesa',
                    },
                  } as const;

                  return (
                    <div
                      data-testid="cloth-002-solid-compositor"
                      data-cloth-compositing-mode={clothComposite.compositingMode}
                      data-cloth-stained={clothStain.hasStain ? 'true' : 'false'}
                      className="relative h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                      style={{
                        isolation: 'isolate',
                        filter: 'drop-shadow(0 15px 20px rgba(0,0,0,0.78))',
                      }}
                    >
                      {clothComposite.layers.map((layer) => {
                        const sprite = clothSpriteMap[layer.condition];
                        const stainLayer = clothStain.byCondition[layer.condition];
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
                              src={sprite.src}
                              alt={sprite.alt}
                              draggable={false}
                              className="h-full w-full object-contain"
                            />
                            {stainLayer.visible && (
                              <div
                                data-testid={
                                  layer.condition === clothVisual002.dominantCondition
                                    ? 'cloth-stain-vestige-002'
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
                                    opacity: stainLayer.anchor.baseOpacity,
                                    background:
                                      'radial-gradient(ellipse at 48% 52%, rgba(28, 13, 8, 0.86) 0%, rgba(44, 21, 13, 0.64) 48%, rgba(56, 28, 16, 0.28) 72%, transparent 90%)',
                                    boxShadow: 'inset 0 0 6px rgba(18, 8, 5, 0.42)',
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
                <span
                  className={`${
                    isDraggingCloth002
                      ? 'opacity-0'
                      : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                  } transition-opacity duration-200 absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/90 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none`}
                >
                  {enc002.clothOnLamp
                    ? 'Arrastar ou clicar para recolher pano'
                    : 'Arrastar até a luz ou clicar'}
                </span>
              </button>

              {/* Polished Silver Spoon (Part IV — Items 29–31: handle drag rotates, bowl/Shift drag slides across the spatial light edge, click rotates) */}
              <button
                type="button"
                data-testid="rotate-spoon-002"
                data-spoon-angle={Math.round(world.tableObjects.colher.angle)}
                data-spoon-stage-x={Math.round(lightStudy002.spoonStagePos.x)}
                data-spoon-stage-y={Math.round(lightStudy002.spoonStagePos.y)}
                data-local-filtration-smile={lightStudy002.localFiltrationSmile.toFixed(2)}
                data-local-filtration-bowl={lightStudy002.localFiltrationBowl.toFixed(2)}
                data-local-filtration-handle={lightStudy002.localFiltrationHandle.toFixed(2)}
                data-light-split={lightStudy002.lightBoundaryCrossesSpoon ? 'true' : 'false'}
                data-smile-state={enc002.reflectionSmileState}
                data-glare-deflected={lightStudy002.spoonDeflectsGlare ? 'true' : 'false'}
                aria-label="Colher de prata polida. Arraste pelo cabo para inclinar sob a luz, pela concha para deslocá-la sobre o carvalho, ou use as setas."
                onPointerDown={(e) => {
                  if (paused) return;
                  onInterruptAssistedHint?.();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const cx = rect.left + rect.width / 2;
                  const cy = rect.top + rect.height / 2;
                  // Versão 35 Items 27–28: Classify contact in spoon-local coordinates (inverse rotated)
                  // and lock operation + local grab point for the entire drag gesture.
                  const contact = classifySpoon002LocalContact({
                    pointerClientX: e.clientX,
                    pointerClientY: e.clientY,
                    spoonCenterClientX: cx,
                    spoonCenterClientY: cy,
                    spoonAngleDeg: world.tableObjects.colher.angle,
                    stagePixelScale: getLiveStageScale(),
                    forceMove: Boolean(onMoveSpoon002 && e.shiftKey),
                  });
                  const mode: 'rotate' | 'move' =
                    onMoveSpoon002 && contact.mode === 'move' ? 'move' : 'rotate';
                  const startAngleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
                  spoonDragRef.current = {
                    pointerId: e.pointerId,
                    mode,
                    region: contact.region,
                    localGrabPoint: contact.localPoint,
                    lastAngleDeg: startAngleDeg,
                    lastClientX: e.clientX,
                    lastClientY: e.clientY,
                    accumulatedDeltaDeg: 0,
                    totalAppliedRotDeg: 0,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origStageX: lightStudy002.spoonStagePos.x,
                    origStageY: lightStudy002.spoonStagePos.y,
                    centerX: cx,
                    centerY: cy,
                    totalMovedPx: 0,
                    justDragged: false,
                  };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Safe in synthetic pointer tests without active capture
                  }
                  setIsDraggingSpoon002(true);
                }}
                onPointerMove={(e) => {
                  if (paused) return;
                  const drag = spoonDragRef.current;
                  if (!drag || drag.pointerId !== e.pointerId) return;
                  const stepPx = Math.hypot(
                    e.clientX - drag.lastClientX,
                    e.clientY - drag.lastClientY
                  );
                  drag.totalMovedPx += stepPx;
                  if (drag.mode === 'move' && onMoveSpoon002) {
                    const liveScale = getLiveStageScale();
                    const dxStage = (e.clientX - drag.startClientX) / liveScale;
                    const dyStage = (e.clientY - drag.startClientY) / liveScale;
                    if (Math.hypot(dxStage, dyStage) > 4) {
                      drag.justDragged = true;
                      const nextLogical = mapStageCoordsToSpoon002({
                        x: drag.origStageX + dxStage,
                        y: drag.origStageY + dyStage,
                      });
                      onMoveSpoon002(nextLogical.x, nextLogical.y);
                    }
                    drag.lastClientX = e.clientX;
                    drag.lastClientY = e.clientY;
                    return;
                  }
                  // Part II — Item 10: Zero-loss accumulated angular drag preserving delicate trajectories
                  const rotStep = stepSpoonPointerRotate002({
                    pointerClientX: e.clientX,
                    pointerClientY: e.clientY,
                    centerClientX: drag.centerX,
                    centerClientY: drag.centerY,
                    lastPointerAngleDeg: drag.lastAngleDeg,
                    lastClientX: drag.lastClientX,
                    accumulatedDeltaDeg: drag.accumulatedDeltaDeg,
                  });
                  drag.lastAngleDeg = rotStep.nextPointerAngleDeg;
                  drag.lastClientX = rotStep.nextClientX;
                  drag.lastClientY = e.clientY;
                  drag.accumulatedDeltaDeg = rotStep.nextAccumulatedDeltaDeg;
                  if (rotStep.shouldApply) {
                    drag.totalAppliedRotDeg += Math.abs(rotStep.appliedDeltaDeg);
                    if (drag.totalAppliedRotDeg >= 1.2 || drag.totalMovedPx > 5) {
                      drag.justDragged = true;
                    }
                    onRotateSpoon002(rotStep.appliedDeltaDeg);
                  }
                }}
                onPointerUp={(e) => {
                  const drag = spoonDragRef.current;
                  if (drag && drag.pointerId === e.pointerId) {
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore if not captured
                    }
                    if (paused) {
                      spoonDragRef.current = null;
                      setIsDraggingSpoon002(false);
                      return;
                    }
                    const dragged =
                      drag.justDragged && (drag.totalMovedPx > 5 || drag.totalAppliedRotDeg >= 1.2);
                    if (dragged) {
                      const nextWhisper =
                        enc002.reflectionSmileState === 'settled_true'
                          ? 'Na concha inclinada da prata, o rosto permanece calmo e sem esforço.'
                          : lightStudy002.lightBoundaryCrossesSpoon
                            ? 'A borda da luz filtrada cruza a colher: parte da prata brilha seca enquanto a concha entra em contraste.'
                            : lightStudy002.clothParticipates
                              ? 'Sob a faixa filtrada pelo pano bordô, a prata devolve o contorno sem excesso de brilho.'
                              : lightStudy002.spoonDeflectsGlare
                                ? 'Fora do eixo da lâmpada, o clarão cede na prata e o sorriso tenso desponta.'
                                : 'A prata gira sob a lâmpada branca e devolve o clarão seco da mesa.';
                      whisperNonceRef.current += 1;
                      setMaterialWhisper({ id: whisperNonceRef.current, text: nextWhisper });
                    }
                    spoonDragRef.current = { ...drag, pointerId: -1, justDragged: dragged };
                    setIsDraggingSpoon002(false);
                  }
                }}
                onPointerCancel={() => {
                  spoonDragRef.current = null;
                  setIsDraggingSpoon002(false);
                }}
                onKeyDown={(e) => {
                  if (e.shiftKey && onMoveSpoon002) {
                    const step = 22;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      onMoveSpoon002(world.tableObjects.colher.x - step, world.tableObjects.colher.y);
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      onMoveSpoon002(world.tableObjects.colher.x + step, world.tableObjects.colher.y);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      onMoveSpoon002(world.tableObjects.colher.x, world.tableObjects.colher.y - step);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      onMoveSpoon002(world.tableObjects.colher.x, world.tableObjects.colher.y + step);
                    }
                    return;
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    onRotateSpoon002(-14);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    onRotateSpoon002(14);
                  }
                }}
                onClick={() => {
                  if (spoonDragRef.current?.justDragged) {
                    spoonDragRef.current = null;
                    return;
                  }
                  const nextAngle = ((world.tableObjects.colher.angle + 24) % 360 + 360) % 360;
                  const nextRad = (nextAngle * Math.PI) / 180;
                  triggerPlayerHand('pinch_hold', 820, {
                    x: Math.round(lightStudy002.spoonStagePos.x + Math.cos(nextRad) * 34),
                    y: Math.round(lightStudy002.spoonStagePos.y + Math.sin(nextRad) * 34),
                    cupWidthPx: 152,
                    objectKind: 'spoon',
                    contactRegion: 'object_pinch',
                    objectRotateDeg: nextAngle,
                  });
                  onRotateSpoon002(24);
                  focusWorldDetailTarget('spoon');
                  const projectedAngle = ((world.tableObjects.colher.angle + 24) % 360 + 360) % 360;
                  const projectedGlare = Math.abs(Math.cos(((projectedAngle + 24) * Math.PI) / 180));
                  const nextWhisper =
                    enc002.reflectionSmileState === 'settled_true'
                      ? 'Na concha inclinada da prata, o rosto permanece calmo e sem esforço.'
                      : lightStudy002.clothParticipates
                        ? 'Sob a faixa filtrada pelo pano bordô, a prata devolve o contorno sem excesso de brilho.'
                        : projectedGlare < 0.58
                          ? 'Ao girar a colher para fora do clarão direto, o brilho cede e o sorriso tenso fica nítido na prata.'
                          : 'A prata gira sob a lâmpada branca e devolve o clarão seco da mesa.';
                  whisperNonceRef.current += 1;
                  setMaterialWhisper({ id: whisperNonceRef.current, text: nextWhisper });
                }}
                style={{
                  left: `${Math.round(lightStudy002.spoonStagePos.x - 71)}px`,
                  top: `${Math.round(lightStudy002.spoonStagePos.y - 44)}px`,
                  transition:
                    isDraggingSpoon002 || world.reducedMotion
                      ? 'none'
                      : 'left 260ms ease-out, top 260ms ease-out',
                }}
                className={`group absolute w-[142px] h-[88px] touch-none select-none focus-visible:outline-2 rounded-sm z-[22] ${
                  isDraggingSpoon002 ? 'cursor-grabbing' : 'cursor-grab'
                } ${
                  activeHintTarget === 'spoon_and_cloth_002'
                    ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]'
                    : ''
                }`}
                title="Arrastar pelo cabo ou clicar para inclinar a prata; arrastar pela concha para deslocar sob a luz"
              >
                {/* Part II (Item 7): Bitmap cast shadow derived directly from colher_silhueta_mask.webp and driven by lightStudy002.commonShadow* */}
                <img
                  data-testid="spoon-common-shadow-002"
                  data-comparison-phase={lightStudy002.comparisonPhase}
                  data-shadow-angle={lightStudy002.commonShadowAngleDeg.toFixed(1)}
                  src={ASSETS.colherSilhuetaMask}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="pointer-events-none absolute"
                  style={{
                    left: `${SPOON_002_MATERIAL_PLATE.paintedRect.leftPx}px`,
                    top: `${SPOON_002_MATERIAL_PLATE.paintedRect.topPx}px`,
                    width: `${SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}px`,
                    height: `${SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}px`,
                    opacity: lightStudy002.commonShadowOpacity,
                    filter: `blur(${lightStudy002.commonShadowBlurPx.toFixed(1)}px)`,
                    transform: `translate(${lightStudy002.commonShadowOffsetX}px, ${lightStudy002.commonShadowOffsetY}px) rotate(${lightStudy002.commonShadowAngleDeg.toFixed(1)}deg) scaleX(${(1 + lightStudy002.commonShadowLengthPx / 180).toFixed(3)})`,
                    transformOrigin: '50% 50%',
                    transition: isDraggingSpoon002
                      ? 'none'
                      : 'transform 280ms ease-out, filter 320ms ease-out, opacity 320ms ease-out',
                  }}
                />
                <div
                  className={`relative w-full h-full ${
                    isDraggingSpoon002
                      ? 'transition-none scale-105'
                      : 'transition-transform duration-300 group-hover:scale-105'
                  }`}
                  style={{ transform: `rotate(${world.tableObjects.colher.angle}deg)` }}
                >
                  {/* Part II (Items 3–4): Normalized colher.webp (bowl LEFT, handle RIGHT, tight margins) aligned to exact paintedRect */}
                  <img
                    src={ASSETS.colherSprite}
                    alt="Colher de prata polida"
                    draggable={false}
                    className="absolute drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)]"
                    style={{
                      left: `${SPOON_002_MATERIAL_PLATE.paintedRect.leftPx}px`,
                      top: `${SPOON_002_MATERIAL_PLATE.paintedRect.topPx}px`,
                      width: `${SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}px`,
                      height: `${SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}px`,
                      filter: `brightness(${(0.46 + lightStudy002.luminanceL * 0.56 + lightStudy002.glareOnSpoon * 0.24).toFixed(2)}) contrast(${(0.86 + lightStudy002.contrastB * 0.18 + lightStudy002.glareOnSpoon * 0.14).toFixed(2)})`,
                    }}
                  />
                  {/* Part II (Items 5–8): Pixel-exact concave silver bowl mask (`colher_concha_mask.webp`) & full-body silhouette mask (`colher_silhueta_mask.webp`) */}
                  <svg
                    data-testid="spoon-surface-reflection-002"
                    data-smile-state={enc002.reflectionSmileState}
                    data-light-regime={lightStudy002.lightRegime}
                    data-anomalous-clarity={lightStudy002.anomalousElementClarity.toFixed(2)}
                    viewBox="0 0 142 88"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                  >
                    <defs>
                      <mask id="spoonConchaMask002" maskUnits="userSpaceOnUse" x="0" y="0" width="142" height="88">
                        <image
                          href={ASSETS.colherConchaMask}
                          x={SPOON_002_MATERIAL_PLATE.paintedRect.leftPx}
                          y={SPOON_002_MATERIAL_PLATE.paintedRect.topPx}
                          width={SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}
                          height={SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}
                          preserveAspectRatio="none"
                        />
                      </mask>
                      <mask id="spoonBodyMask002" maskUnits="userSpaceOnUse" x="0" y="0" width="142" height="88">
                        <image
                          href={ASSETS.colherSilhuetaMask}
                          x={SPOON_002_MATERIAL_PLATE.paintedRect.leftPx}
                          y={SPOON_002_MATERIAL_PLATE.paintedRect.topPx}
                          width={SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}
                          height={SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}
                          preserveAspectRatio="none"
                          style={{ filter: 'invert(1)' }}
                        />
                      </mask>
                      <linearGradient id="spoonSpatialSplitGrad002" x1="12%" y1="50%" x2="96%" y2="50%">
                        <stop
                          offset="0%"
                          stopColor={
                            lightStudy002.localFiltrationBowlFront >= 0.4
                              ? `rgba(88, 32, 34, ${(lightStudy002.localFiltrationBowlFront * 0.36).toFixed(2)})`
                              : `rgba(232, 242, 255, ${((1 - lightStudy002.localFiltrationBowlFront) * 0.26).toFixed(2)})`
                          }
                        />
                        <stop
                          offset="42%"
                          stopColor={
                            lightStudy002.localFiltrationBowlRear >= 0.4
                              ? `rgba(88, 32, 34, ${(lightStudy002.localFiltrationBowlRear * 0.34).toFixed(2)})`
                              : `rgba(232, 242, 255, ${((1 - lightStudy002.localFiltrationBowlRear) * 0.24).toFixed(2)})`
                          }
                        />
                        <stop
                          offset="100%"
                          stopColor={
                            lightStudy002.localFiltrationHandle >= 0.4
                              ? `rgba(88, 32, 34, ${(lightStudy002.localFiltrationHandle * 0.36).toFixed(2)})`
                              : `rgba(232, 242, 255, ${((1 - lightStudy002.localFiltrationHandle) * 0.26).toFixed(2)})`
                          }
                        />
                      </linearGradient>
                      <linearGradient id="spoonBowlLocalGrad002" x1="0%" y1="50%" x2="100%" y2="50%">
                        <stop
                          offset="0%"
                          stopColor={
                            lightStudy002.localFiltrationBowlFront >= 0.38
                              ? `rgba(74, 24, 28, ${(lightStudy002.localFiltrationBowlFront * 0.32).toFixed(2)})`
                              : `rgba(238, 246, 255, ${((1 - lightStudy002.localFiltrationBowlFront) * 0.24).toFixed(2)})`
                          }
                        />
                        <stop
                          offset="100%"
                          stopColor={
                            lightStudy002.localFiltrationBowlRear >= 0.38
                              ? `rgba(74, 24, 28, ${(lightStudy002.localFiltrationBowlRear * 0.32).toFixed(2)})`
                              : `rgba(238, 246, 255, ${((1 - lightStudy002.localFiltrationBowlRear) * 0.24).toFixed(2)})`
                          }
                        />
                      </linearGradient>
                      <radialGradient id="spoonGlare002" cx="48%" cy="42%" r="54%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.82)" />
                        <stop offset="50%" stopColor="rgba(226,238,252,0.38)" />
                        <stop offset="100%" stopColor="rgba(226,238,252,0)" />
                      </radialGradient>
                      <linearGradient id="spoonSpecularBand002" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                        <stop offset="48%" stopColor="rgba(255,255,255,0.84)" />
                        <stop offset="100%" stopColor="rgba(235,244,255,0)" />
                      </linearGradient>
                    </defs>
                    {/* Localized spatial lighting split across bowl-front, bowl-rear, and handle (strictly masked to silver silhouette) */}
                    {clothCoverage002 > 0.04 && (
                      <rect
                        x={SPOON_002_MATERIAL_PLATE.paintedRect.leftPx}
                        y={SPOON_002_MATERIAL_PLATE.paintedRect.topPx}
                        width={SPOON_002_MATERIAL_PLATE.paintedRect.widthPx}
                        height={SPOON_002_MATERIAL_PLATE.paintedRect.heightPx}
                        mask="url(#spoonBodyMask002)"
                        fill="url(#spoonSpatialSplitGrad002)"
                        opacity={Number(Math.min(0.88, 0.34 + lightStudy002.spoonLightSplitDelta * 1.6).toFixed(2))}
                      />
                    )}
                    {/* Regional silver handle specular glint responding to handle's own local filtration */}
                    {lightStudy002.overheadLampOn && (1 - lightStudy002.localFiltrationHandle) > 0.14 && (
                      <path
                        data-testid="spoon-handle-specular-002"
                        d="M 74 44 L 126 43.5"
                        stroke="rgba(244, 249, 255, 0.85)"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        mask="url(#spoonBodyMask002)"
                        opacity={Number(
                          Math.min(
                            0.78,
                            (1 - lightStudy002.localFiltrationHandle) *
                              (0.28 + lightStudy002.specularIncidenceG * 0.56)
                          ).toFixed(2)
                        )}
                      />
                    )}
                    {/* Concave silver bowl optical reflection region — 100% strictly inside opaque silver pixels via colher_concha_mask.webp */}
                    <g mask="url(#spoonConchaMask002)">
                      {clothCoverage002 > 0.04 && (
                        <rect
                          data-testid="spoon-bowl-local-gradient-002"
                          x={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.x - 2}
                          y={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.y - 2}
                          width={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.width + 4}
                          height={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.height + 4}
                          fill="url(#spoonBowlLocalGrad002)"
                          opacity={Number(Math.min(0.84, 0.28 + Math.abs(lightStudy002.bowlLightGradientDelta) * 2.2).toFixed(2))}
                        />
                      )}
                      <g
                        data-testid="spoon-anomalous-reflection-002"
                        data-art-slot={spoonReflection002.slotKey}
                        data-anomalous-clarity={lightStudy002.anomalousElementClarity.toFixed(2)}
                        opacity={
                          enc002.reflectionSmileState === 'settled_true'
                            ? Number(Math.max(0.28, 0.38 + lightStudy002.contrastB * 0.54).toFixed(2))
                            : Number(
                                Math.min(
                                  0.92,
                                  Math.max(0.30, 0.44 + lightStudy002.contrastB * 0.48)
                                ).toFixed(2)
                              )
                        }
                        style={{
                          transition: isDraggingSpoon002 ? 'none' : 'opacity 260ms ease-out',
                        }}
                      >
                        <image
                          href={spoonReflection002.src}
                          x={17 + spoonReflectShiftX * 0.14}
                          y="31"
                          width="40"
                          height="26"
                          preserveAspectRatio="xMidYMid slice"
                          style={{
                            filter: `${reflectionPortraitFilter002} blur(${(
                              enc002.reflectionSmileState === 'settled_true'
                                ? Math.max(0, (1 - lightStudy002.contrastB) * 1.1)
                                : Math.max(0, (1 - lightStudy002.spoonLegibilityQ) * 1.6)
                            ).toFixed(2)}px)`,
                            transformOrigin: '36.8px 43.9px',
                            transform: `scaleX(-1) skewX(${(spoonReflectSkew * 0.35).toFixed(1)}deg)`,
                          }}
                        />
                        {/* Extraordinary forced-smile trace belongs continuously to the concave silver bowl */}
                        {enc002.reflectionSmileState !== 'settled_true' && (
                          <g
                            data-testid="spoon-anomalous-contour-002"
                            data-curiosity-glint={enc002.spoonRotationCount === 0 ? 'true' : undefined}
                            opacity={Number(
                              Math.min(0.92, Math.max(0.46, 0.48 + lightStudy002.contrastB * 0.44)).toFixed(2)
                            )}
                            style={{
                              transformOrigin: '36.8px 43.9px',
                              transform: `translate(${(lightStudy002.specularShiftNorm * 1.6).toFixed(1)}px, 0px) skewX(${(spoonReflectSkew * 0.25).toFixed(1)}deg)`,
                            }}
                          >
                            <path
                              d="M 28.5 45.8 C 33.2 48.4, 40.8 48.4, 45.5 45.8"
                              stroke={lightStudy002.clothParticipates ? '#E5CCA0' : '#D5E1F0'}
                              strokeWidth="1.05"
                              strokeLinecap="round"
                              fill="none"
                            />
                            <path
                              d="M 30.8 40.8 Q 36.8 39.4 42.8 40.8"
                              stroke={lightStudy002.clothParticipates ? '#C4AB80' : '#B2C2D8'}
                              strokeWidth="0.65"
                              strokeLinecap="round"
                              fill="none"
                              opacity="0.58"
                            />
                            {enc002.spoonRotationCount === 0 &&
                              lightStudy002.lightRegime !== 'too_dark' &&
                              !world.reducedMotion && (
                                <ellipse
                                  cx="36.8"
                                  cy="43.9"
                                  rx="10.5"
                                  ry="4.2"
                                  fill="none"
                                  stroke="#E5EFFA"
                                  strokeWidth="0.55"
                                  opacity="0.38"
                                  className="animate-pulse"
                                />
                              )}
                          </g>
                        )}
                      </g>
                      {/* Concave metallic rim shading unifying reflection with the physical painted silver bowl */}
                      <ellipse
                        cx="36.8"
                        cy="43.9"
                        rx="17.8"
                        ry="9.8"
                        fill="none"
                        stroke="rgba(18,16,20,0.46)"
                        strokeWidth="2.1"
                      />
                      {/* Specular highlight gliding continuously across the concave silver bowl */}
                      <ellipse
                        data-testid="spoon-specular-highlight-002"
                        cx={Number((36.8 + lightStudy002.specularShiftNorm * 9.2).toFixed(1))}
                        cy={Number((43.9 - Math.abs(lightStudy002.specularShiftNorm) * 1.4).toFixed(1))}
                        rx={Number((14.5 + lightStudy002.specularIncidenceG * 6.4).toFixed(1))}
                        ry={Number((7.2 + lightStudy002.specularIncidenceG * 4.0).toFixed(1))}
                        fill="url(#spoonGlare002)"
                        opacity={Number(
                          Math.min(
                            0.95,
                            Math.max(0.03, lightStudy002.luminanceL * (0.20 + lightStudy002.specularIncidenceG * 0.80))
                          ).toFixed(2)
                        )}
                      />
                      {lightStudy002.glareOnSpoon > 0.40 && (
                        <path
                          d={`M${(26.5 + lightStudy002.specularShiftNorm * 6).toFixed(1)} 40 L${(45.5 + lightStudy002.specularShiftNorm * 6).toFixed(1)} 47.5`}
                          stroke="url(#spoonSpecularBand002)"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          opacity={Number(Math.min(0.86, (lightStudy002.glareOnSpoon - 0.34) * 1.4).toFixed(2))}
                        />
                      )}
                      {/* Excessive darkness metallic veil when local luminance L drops too low */}
                      {lightStudy002.luminanceL < 0.35 && (
                        <rect
                          x={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.x - 2}
                          y={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.y - 2}
                          width={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.width + 4}
                          height={SPOON_002_MATERIAL_PLATE.bowlReflectionBox.height + 4}
                          fill="#07080B"
                          opacity={Number(Math.min(0.84, ((0.35 - lightStudy002.luminanceL) / 0.27) * 0.84).toFixed(2))}
                        />
                      )}
                      {lightStudy002.clothParticipates && lightStudy002.contrastB > 0.25 && (
                        <ellipse
                          cx="36.8"
                          cy="43.9"
                          rx="15.5"
                          ry="8"
                          fill="rgba(214,176,120,0.14)"
                          opacity={Number((lightStudy002.contrastB * 0.72).toFixed(2))}
                        />
                      )}
                      {enc002.reflectionSmileState === 'settled_true' && (
                        <>
                          <ellipse cx="36.8" cy="43.9" rx="14" ry="7" fill="rgba(224,212,190,0.10)" />
                          <path
                            d="M29.5 45.8 C34.5 46.8, 40.5 46.8, 44.5 45.8"
                            stroke="#9E8C72"
                            strokeWidth="0.85"
                            fill="none"
                            opacity={Number((0.2 + lightStudy002.contrastB * 0.3).toFixed(2))}
                          />
                        </>
                      )}
                    </g>
                  </svg>
                </div>
                <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/90 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                  {lightStudy002.spoonDeflectsGlare
                    ? 'Colher inclinada · brilho desviado'
                    : 'Inclinar colher sob a luz'}
                </span>
              </button>

            </>
          )}

          {/* §6 & §24: 003 MATERIAL TABLETOP OBJECT — Painterly Dark Glass Apothecary Jar + Separately Draggable Cork + Rotation + Cool Mist + Kraft Label + Shelf Glide */}
          {episodeId === '003' &&
            !isHallContemplation &&
            enc003.jarOfferedOnTable &&
            (!enc003.jarPlacedOnShelf || jarShelvingTransition003) && (
            <div
              data-testid="tabletop-jar-003"
              data-art-slot={jarSlotKey003}
              data-uncorked={enc003.openedJars.includes('medo_escuro') ? 'true' : 'false'}
              data-labeled={enc003.labelWrittenByBode ? 'true' : 'false'}
              data-shelving={jarShelvingTransition003 ? 'true' : 'false'}
              data-jar-angle={Math.round(enc003.jarAngle ?? 0)}
              onPointerDown={(e) => {
                if (paused || jarShelvingTransition003) return;
                onInterruptAssistedHint?.();
                jarDragRef.current = {
                  pointerId: e.pointerId,
                  lastX: e.clientX,
                  accumulatedDeltaDeg: 0,
                  totalStageTravelPx: 0,
                  moved: false,
                };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                setIsDraggingJar003(true);
              }}
              onPointerMove={(e) => {
                if (paused) return;
                const drag = jarDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId || !onRotateJar003 || jarShelvingTransition003) return;
                const step = stepJar003PointerRotation({
                  pointerClientX: e.clientX,
                  lastClientX: drag.lastX,
                  stagePixelScale: getLiveStageScale(),
                  accumulatedDeltaDeg: drag.accumulatedDeltaDeg,
                  totalStageTravelPx: drag.totalStageTravelPx,
                });
                drag.lastX = step.nextClientX;
                drag.accumulatedDeltaDeg = step.nextAccumulatedDeltaDeg;
                drag.totalStageTravelPx = step.nextTotalStageTravelPx;
                if (step.nextTotalStageTravelPx >= 3.5) {
                  drag.moved = true;
                }
                if (step.shouldApply) {
                  onRotateJar003(step.appliedDeltaDeg);
                }
              }}
              onPointerUp={(e) => {
                const drag = jarDragRef.current;
                setIsDraggingJar003(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                if (paused) {
                  jarDragRef.current = null;
                  return;
                }
                if (drag && !drag.moved && !jarShelvingTransition003) {
                  // Clicking the glass body examines / gently rotates & focuses the jar — ONLY the cork uncorks (§4 & Item 5)!
                  onObserveElement003?.('jar');
                  onRotateJar003?.(18);
                  focusWorldDetailTarget('jar');
                }
                jarDragRef.current = null;
              }}
              onPointerCancel={() => {
                jarDragRef.current = null;
                setIsDraggingJar003(false);
              }}
              onLostPointerCapture={() => {
                jarDragRef.current = null;
                setIsDraggingJar003(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (jarShelvingTransition003) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onRotateJar003?.(20);
                } else if (e.key === 'ArrowLeft' && onRotateJar003) {
                  e.preventDefault();
                  onRotateJar003(-20);
                } else if (e.key === 'ArrowRight' && onRotateJar003) {
                  e.preventDefault();
                  onRotateJar003(20);
                }
              }}
              title={
                enc003.labelWrittenByBode
                  ? 'Frasco escuro rotulado “Medo” sobre a mesa (arraste para girar)'
                  : enc003.openedJars.includes('medo_escuro')
                    ? 'Frasco escuro destampado sobre a mesa (arraste para girar)'
                    : 'Corpo do frasco escuro (arraste para girar; puxe a rolha no topo para abrir)'
              }
              style={{
                transform: jarShelvingTransition003
                  ? 'translate(-112px, -142px) scale(0.58)'
                  : 'translate(0px, 0px) scale(1)',
                opacity: jarShelvingTransition003 ? 0 : 1,
                transition: world.reducedMotion
                  ? 'none'
                  : 'transform 780ms cubic-bezier(0.22, 1, 0.36, 1), opacity 760ms ease-in',
              }}
              className={`group absolute left-[765px] top-[462px] w-[108px] h-[152px] touch-none select-none focus-visible:outline-2 rounded-sm z-[22] ${
                jarShelvingTransition003
                  ? 'pointer-events-none'
                  : isDraggingJar003
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
              } ${activeHintTarget === 'jar_cork_003' ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]' : ''}`}
            >
              {/* Soft oak tabletop shadow */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 bottom-[8px] -translate-x-1/2 w-[78px] h-[20px] rounded-full bg-black/72 blur-[5px]"
              />

              {/* Cool subtle mist rising from uncorked dark glass jar driven directly by threeElement003.coldMistIntensity */}
              {(threeElement003?.coldMistIntensity ?? 0) > 0 && (
                <svg
                  data-testid="tabletop-jar-mist-003"
                  data-mist-intensity={(threeElement003?.coldMistIntensity ?? 0).toFixed(2)}
                  viewBox="0 0 108 78"
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-[34px] left-0 w-[108px] h-[78px] z-[3] transition-opacity duration-700"
                  style={{ opacity: threeElement003?.coldMistIntensity ?? 0 }}
                >
                  <defs>
                    <radialGradient id="coolMist003" cx="50%" cy="72%" r="54%">
                      <stop offset="0%" stopColor="rgba(216,226,238,0.54)" />
                      <stop offset="65%" stopColor="rgba(182,198,216,0.22)" />
                      <stop offset="100%" stopColor="rgba(182,198,216,0)" />
                    </radialGradient>
                  </defs>
                  <ellipse cx="54" cy="44" rx="26" ry="22" fill="url(#coolMist003)" />
                  <path
                    d="M47 62 C41 44, 57 30, 48 10"
                    stroke="rgba(224,234,246,0.54)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M59 60 C65 42, 51 28, 60 12"
                    stroke="rgba(204,218,234,0.42)"
                    strokeWidth="2.0"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M53 64 C48 50, 62 36, 54 20"
                    stroke="rgba(232,240,248,0.34)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
              )}

              {/* Painterly Dark Glass Apothecary Jar Body */}
              <img
                src={jarPlate003 ?? ASSETS.frascoEscuroAberto003}
                alt={
                  threeElement003?.jarLabelVisible
                    ? 'Frasco escuro rotulado Medo'
                    : threeElement003?.corkState === 'removed'
                      ? 'Frasco escuro destampado com névoa fria'
                      : 'Frasco escuro fechado com rolha'
                }
                draggable={false}
                className="relative w-full h-[132px] mt-[20px] object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.85)] transition-transform duration-300"
                style={{
                  transform: `rotate(${Math.sin(((enc003.jarAngle ?? 0) * Math.PI) / 180) * 2.5}deg) scaleX(${
                    Math.cos(((enc003.jarAngle ?? 0) * Math.PI) / 180) >= 0 ? 1 : -1
                  })`,
                }}
              />

              {/* Separately Draggable Cork Stopper — driven by threeElement003.corkState ('sealed' | 'removed' | 'resealed') */}
              {(threeElement003?.corkState ?? 'sealed') !== 'removed' ? (
                <button
                  type="button"
                  data-testid="tabletop-jar-cork-closed"
                  data-cork-state={threeElement003?.corkState ?? 'sealed'}
                  aria-label="Puxar a rolha de cortiça para destampar o frasco escuro"
                  onPointerDown={(e) => {
                    if (paused || threeElement003?.corkState === 'resealed') return;
                    e.stopPropagation();
                    onInterruptAssistedHint?.();
                    corkDragRef.current = { pointerId: e.pointerId, startY: e.clientY, pulled: false };
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                    setIsDraggingCork003(true);
                  }}
                  onPointerMove={(e) => {
                    if (paused) return;
                    const drag = corkDragRef.current;
                    if (!drag || drag.pointerId !== e.pointerId) return;
                    e.stopPropagation();
                    const dyStage = (e.clientY - drag.startY) / getLiveStageScale();
                    // Nonlinear tactile resistance before the cork breaks free from the dark glass neck (Item 12)
                    const rawLift = Math.max(-44, Math.min(4, dyStage));
                    const resistantLift =
                      rawLift < 0
                        ? -Math.min(34, Math.abs(rawLift) <= 18 ? Math.abs(rawLift) * 0.68 : 12.24 + (Math.abs(rawLift) - 18) * 1.15)
                        : rawLift * 0.4;
                    setCorkPullOffsetY003(Number(resistantLift.toFixed(1)));
                    if (resistantLift <= -20 && !drag.pulled) {
                      drag.pulled = true;
                      setCorkPullOffsetY003(0);
                      setIsDraggingCork003(false);
                      triggerPlayerHand('pinch_hold', 520, {
                        x: 819,
                        y: 454,
                        cupWidthPx: 146,
                        objectKind: 'cork',
                        contactRegion: 'object_pinch',
                      });
                      if (onPullCork003) onPullCork003();
                      else onOpenJar003('medo_escuro');
                    }
                  }}
                  onPointerUp={(e) => {
                    const drag = corkDragRef.current;
                    e.stopPropagation();
                    setCorkPullOffsetY003(0);
                    setIsDraggingCork003(false);
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                    if (paused) {
                      corkDragRef.current = null;
                      return;
                    }
                    if (drag && !drag.pulled && threeElement003?.corkState !== 'resealed') {
                      triggerPlayerHand('pinch_hold', 680, {
                        x: 819,
                        y: 468,
                        cupWidthPx: 146,
                        objectKind: 'cork',
                        contactRegion: 'object_pinch',
                      });
                      if (onPullCork003) onPullCork003();
                      else onOpenJar003('medo_escuro');
                    }
                    corkDragRef.current = null;
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  style={{
                    transform: `translate(-50%, ${corkPullOffsetY003}px)`,
                    transition: isDraggingCork003 ? 'none' : 'transform 260ms ease-out',
                  }}
                  className={`absolute left-1/2 top-[6px] w-[32px] h-[36px] z-[4] touch-none focus:outline-none ${
                    threeElement003?.corkState === 'resealed'
                      ? 'cursor-default'
                      : isDraggingCork003
                        ? 'cursor-grabbing'
                        : 'cursor-grab hover:scale-105'
                  }`}
                >
                  <img
                    src={ASSETS.rolhaFrasco003}
                    alt="Rolha de cortiça no gargalo do frasco"
                    draggable={false}
                    className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.82)]"
                  />
                </button>
              ) : (
                <img
                  data-testid="tabletop-jar-cork-removed"
                  data-cork-state="removed"
                  src={ASSETS.rolhaFrasco003}
                  alt="Rolha de cortiça pousada sobre a madeira ao lado do frasco"
                  draggable={false}
                  className="pointer-events-none absolute -left-[20px] bottom-[10px] w-[28px] h-[34px] rotate-[72deg] object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.82)] transition-all duration-500 z-[4]"
                />
              )}

              {/* Handwritten kraft paper "Medo" label driven directly by threeElement003.jarLabelVisible */}
              {threeElement003?.jarLabelVisible && (
                <div
                  data-testid="tabletop-jar-label-003"
                  className="pointer-events-none absolute left-1/2 top-[88px] -translate-x-1/2 -rotate-2 px-2.5 py-0.5 bg-[#DFC9A4] border border-[#7C6345] rounded-[2px] shadow-[0_3px_10px_rgba(0,0,0,0.82)] transition-opacity duration-500 z-[5]"
                >
                  <span className="font-serif-editorial italic text-[12px] font-semibold text-[#231A14]">
                    Medo
                  </span>
                </div>
              )}

              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                {enc003.labelWrittenByBode
                  ? 'Frasco “Medo”'
                  : enc003.openedJars.includes('medo_escuro')
                    ? 'Vidro destampado · arraste para girar'
                    : 'Puxe a rolha ou clique'}
              </span>
            </div>
          )}

          {/* PORTAL I STAGE PROPS (Cups 004–010) */}
          {isPortal1 && (
            <Portal1StageProps
              world={world}
              episodeId={episodeId as Portal1MorningId}
              paused={paused}
              stageScale={effectiveStageScale}
              isHallContemplation={isHallContemplation}
              isSippingAnim={isSippingAnim}
              onSipCup={() => initiateUnifiedSip(0)}
              onRefillCup={onRefillCup}
              onInspectSecondCup004={() => {
                onInspectSecondCup004?.();
                focusWorldDetailTarget('pair');
              }}
              onMoveSecondCup004={onMoveSecondCup004}
              isCoffeeRippling={isCoffeeRippling}
              onConfirmComparisonWhenStill004={onConfirmComparisonWhenStill004}
              onWipeStickySugar005={(arg) => onWipeStickySugar005?.(arg)}
              onEraseChalkLine005={() => onEraseChalkLine005?.()}
              onWipeChalkRegion005={onWipeChalkRegion005}
              onNoticeSmallNapkin005={() => onNoticeSmallNapkin005?.()}
              onRotateContrastCup006={(d) => onRotateContrastCup006?.(d)}
              onMoveContrastCup006={onMoveContrastCup006}
              onOrientMirror006={(d) => onOrientMirror006?.(d)}
              onAdjustMirrorAxes006={onAdjustMirrorAxes006}
              onHoldWarmCup006={() => {
                triggerPlayerHand('cup_embrace', 2250);
                onHoldWarmCup006?.();
              }}
              onToggleBlackLid007={() => {
                triggerPlayerHand('fingertip_touch', 1350);
                onToggleBlackLid007?.();
              }}
              onMoveBlackLid007={onMoveBlackLid007}
              onTouchRustyKey007={() => onTouchRustyKey007?.()}
              onUseKeyOnCellarDoor007={onUseKeyOnCellarDoor007}
              onUpdateContainmentLock007={onUpdateContainmentLock007}
              onToggleSpatialZone007={() => onToggleSpatialZone007?.()}
              onStepSpatialStage007={onStepSpatialStage007}
              onScoopSugar008={onScoopSugar008}
              onStirCoffee008={onStirCoffee008}
              onLoadSugarOntoSpoon={onLoadSugarOntoSpoon}
              onUseSpoonOnCup={onUseSpoonOnCup}
              onListenChairCreak009={() => onListenChairCreak009?.()}
              onToggleDoorBehindChairFocus010={() => onToggleDoorBehindChairFocus010?.()}
              onMaterialGesture={handleMaterialGesture}
              onDirectListenDoor010={handleDirectListenDoor010}
              onDirectTapNapkin010={handleDirectTapNapkin010}
              isSilentPourAnimating009={isSilentPourAnimating009}
              silentPourPhase009={silentPourPhase009}
              silentPourFillProgress009={silentPourFillProgress009}
              silentPourGeometry009={silentPourGeometry009}
              activeHintTarget={activeHintTarget}
              onObserveCellarDoorFromTable007={onObserveCellarDoorFromTable007}
              onInterruptAssistedHint={onInterruptAssistedHint}
              onFocusDetailTarget={focusWorldDetailTarget}
              onHandTargetChange={setStagePropHandTarget}
            />
          )}

          {/* PORTAL I LATE STAGE PROPS (Cups 011, 012, 013, 015, 016, 017) */}
          {isPortal1Late && (
            <Portal1LateStageProps
              world={world}
              episodeId={episodeId as Portal1LateMorningId}
              paused={paused}
              isHallContemplation={isHallContemplation}
              onManipulatingChange={setIsLateStageManipulating}
              onPlaceWaterBowl011={onPlaceWaterBowl011}
              onPlaceCleanCloth011={onPlaceCleanCloth011}
              onToggleDoorPerspective011={onToggleDoorPerspective011}
              onAbruptApproach011={onAbruptApproach011}
              onAdvanceAnimalDrinking011={onAdvanceAnimalDrinking011}
              onTraceSaltSegment012={onTraceSaltSegment012}
              onMoveCupToSaltBoundary012={onMoveCupToSaltBoundary012}
              onStartSugarAction013={onStartSugarAction013}
              onRingBrassBell013={onRingBrassBell013}
              onChooseSugarAfterNo013={onChooseSugarAfterNo013}
              playerCupStagePct={{
                x: Number(((seatedCupStagePos.x / 1600) * 100).toFixed(1)),
                y: Number(((seatedCupStagePos.y / 900) * 100).toFixed(1)),
              }}
              onTestCupCordTension015={onTestCupCordTension015}
              onCutCord015={onCutCord015}
              onFinishBodeKnifeCleanup015={onFinishBodeKnifeCleanup015}
              onMoveCupFreely015={onMoveCupFreely015}
              onLightLantern016={onLightLantern016}
              onSetCellarDescentView016={onSetCellarDescentView016}
              onMoveLanternBeam016={onMoveLanternBeam016}
              onInspectShelfItem016={onInspectShelfItem016}
              onMoveTableObject017={onMoveTableObject017}
              onRotateMarkedCup017={onRotateMarkedCup017}
              onInspectSmallChair017={onInspectSmallChair017}
              onEnterRuptura1Passage={onEnterRuptura1Passage}
              activeHintTarget={activeHintTarget}
              onAdvanceBoundaryStage012={onAdvanceBoundaryStage012}
              onInterruptAssistedHint={onInterruptAssistedHint}
              onHandTargetChange={setStagePropHandTarget}
            />
          )}

          {/* OPTIONAL FREE COPPER KETTLE SERVICE (§11) — hidden during subterranean descent or low door perspective */}
          {!isHallContemplation &&
            !isAwayFromTable007 &&
            !isSubterranean016 &&
            !isDoorPerspective011 &&
            episodeId !== '014' &&
            onPickUpKettle &&
            onMoveHeldKettle &&
            onTiltKettle &&
            onStepKettlePour &&
            onSetDownKettle && (
              <FreeKettleServiceProp
                world={world}
                stageScale={effectiveStageScale}
                paused={paused}
                workshopBrewMode={workshopOpen}
                hiddenByBodePour={effectiveBodePose === 'servir_cafe' || isPouringAnim || isSilentPourAnimating009}
                onPickUpKettle={onPickUpKettle}
                onMoveHeldKettle={onMoveHeldKettle}
                onTiltKettle={onTiltKettle}
                onStepKettlePour={onStepKettlePour}
                onSetDownKettle={onSetDownKettle}
              />
            )}

          {/* MAIN PLAYER TEACUP ON OAK TABLE (002, 003, OR 014 MARKED PORCELAIN) */}
          {episodeId === '014' ? (
            /* XÍCARA 014 (BLOCO II — Item 7): Normalized 640×560 4-perspective turnaround of the SAME marked cup */
            (() => {
              const render014 = resolveMarkedCup014RenderState(enc014.cupAngle);
              const choseOtherCup014 = enc014.orientationDecision === 'other_cup';
              return (
                <>
                  {/* When player asked for another cup, the replacement cup rests cleanly beside the preserved marked porcelain */}
                  {choseOtherCup014 && (
                    <div
                      data-testid="replacement-cup-014"
                      aria-label="Outra xícara de porcelana pousada ao lado da xícara marcada"
                      className="pointer-events-none absolute left-[1225px] top-[534px] -translate-x-1/2 w-[168px] h-[142px] z-[21]"
                    >
                      <span className="absolute inset-x-4 bottom-2 h-5 rounded-full bg-black/72 blur-[8px]" />
                      <img
                        src={ASSETS.xicara}
                        alt="Outra xícara de porcelana pousada ao lado"
                        draggable={false}
                        className="relative h-full w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.86)]"
                      />
                    </div>
                  )}
                  <div
                    data-testid="marked-cup-014"
                    data-angle={Math.round(enc014.cupAngle)}
                    data-cup-perspective-014={render014.perspective}
                    data-intact-facing={intact014 ? 'true' : 'false'}
                    data-dragging-cup014={isDraggingCup014 ? 'true' : 'false'}
                    onPointerDown={(e) => {
                      if (paused) return;
                      onInterruptAssistedHint?.();
                      setIsDraggingCup014(true);
                      drag014Ref.current = {
                        pointerId: e.pointerId,
                        lastX: e.clientX,
                        accumulatedDeltaDeg: 0,
                        totalStageTravelPx: 0,
                      };
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Safe in synthetic pointer tests without active capture
                      }
                    }}
                    onPointerMove={(e) => {
                      if (paused) {
                        drag014Ref.current = null;
                        setIsDraggingCup014(false);
                        return;
                      }
                      const drag = drag014Ref.current;
                      if (!drag || drag.pointerId !== e.pointerId) return;
                      const step = stepCup014PointerRotation({
                        pointerClientX: e.clientX,
                        lastClientX: drag.lastX,
                        stagePixelScale: getLiveStageScale(),
                        accumulatedDeltaDeg: drag.accumulatedDeltaDeg,
                        totalStageTravelPx: drag.totalStageTravelPx,
                      });
                      drag.lastX = step.nextClientX;
                      drag.accumulatedDeltaDeg = step.nextAccumulatedDeltaDeg;
                      drag.totalStageTravelPx = step.nextTotalStageTravelPx;
                      if (step.shouldApply) {
                        onRotateCup014(step.appliedDeltaDeg);
                      }
                    }}
                    onPointerUp={(e) => {
                      const drag = drag014Ref.current;
                      if (drag && drag.pointerId === e.pointerId) {
                        try {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        } catch {
                          // Ignore
                        }
                        drag014Ref.current = null;
                      }
                      setIsDraggingCup014(false);
                    }}
                    onPointerCancel={() => {
                      drag014Ref.current = null;
                      setIsDraggingCup014(false);
                    }}
                    onLostPointerCapture={() => {
                      drag014Ref.current = null;
                      setIsDraggingCup014(false);
                    }}
                    className={`group/cup014 absolute top-[506px] -translate-x-1/2 flex flex-col items-center z-[22] cursor-grab active:cursor-grabbing transition-[left] duration-500 ${
                      choseOtherCup014 ? 'left-[975px]' : 'left-[1060px]'
                    }`}
                  >
                    <div className="relative w-[224px] h-[196px]">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 bottom-3 w-[176px] h-[28px] -translate-x-1/2 rounded-full bg-black/72 blur-[10px]"
                      />
                      {/* Clean stoneware saucer stays grounded on oak table when the marked cup lifts during a sip (Item 5) */}
                      {sipSample && !choseOtherCup014 && sipSample.saucerDetachedRatio > 0.04 && (
                        <div
                          aria-hidden="true"
                          data-testid="morning-grounded-saucer-014"
                          className="pointer-events-none absolute inset-x-[6%] bottom-[7%] h-[34%]"
                        >
                          <svg
                            viewBox="0 0 188 74"
                            className="h-full w-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)]"
                          >
                            <defs>
                              <radialGradient id="saucerGlaze014" cx="46%" cy="42%" r="58%">
                                <stop offset="0%" stopColor="#b89d78" />
                                <stop offset="48%" stopColor="#836647" />
                                <stop offset="82%" stopColor="#513c29" />
                                <stop offset="100%" stopColor="#2c1f15" />
                              </radialGradient>
                              <radialGradient id="saucerWell014" cx="50%" cy="48%" r="54%">
                                <stop offset="0%" stopColor="#2a1e15" />
                                <stop offset="68%" stopColor="#4c3827" />
                                <stop offset="100%" stopColor="#6f543a" stopOpacity="0" />
                              </radialGradient>
                            </defs>
                            <ellipse cx="94" cy="48" rx="84" ry="22" fill="rgba(8,5,3,0.72)" />
                            <ellipse cx="94" cy="43" rx="82" ry="23" fill="#3a291c" />
                            <ellipse cx="94" cy="39" rx="81" ry="22" fill="url(#saucerGlaze014)" stroke="rgba(222,196,158,0.34)" strokeWidth="1.2" />
                            <ellipse cx="94" cy="40" rx="39" ry="11.5" fill="url(#saucerWell014)" stroke="rgba(34,24,17,0.52)" strokeWidth="1" />
                            <path d="M 24 37 C 40 24, 96 20, 142 26" fill="none" stroke="rgba(240,218,184,0.28)" strokeWidth="1.6" strokeLinecap="round" />
                          </svg>
                        </div>
                      )}
                      <div
                        className="relative h-full w-full"
                        style={
                          sipSample && !choseOtherCup014
                            ? {
                                transform: `translate3d(${sipSample.cupOffsetX}px, ${sipSample.cupLiftY}px, 0) rotate(${sipSample.cupRotateDeg}deg) scale(${sipSample.cupScale})`,
                                clipPath:
                                  sipSample.saucerDetachedRatio > 0.08
                                    ? 'polygon(24% 12%, 75% 12%, 93% 26%, 93% 54%, 76% 56%, 67% 66%, 49% 71%, 31% 66%, 22% 52%)'
                                    : undefined,
                                transition: 'none',
                              }
                            : undefined
                        }
                      >
                      {/* Part VI (Items 29–31): Isolated solid-opacity linear composite across all 4 angular views (zero translucent 75% oak bleed) */}
                      {(() => {
                        const composite014 = computeSolidPorcelainComposite([
                          { id: 'marked', weight: render014.wMarked, pixelAlpha: 1 },
                          { id: 'oblique', weight: render014.wOblique, pixelAlpha: 1 },
                          { id: 'intact', weight: render014.wIntact, pixelAlpha: 1 },
                          { id: 'back', weight: render014.wBack, pixelAlpha: 1 },
                        ]);
                        const plateByKey014: Record<string, { src: string; alt: string }> = {
                          marked: {
                            src: ASSETS.xicara014Marcada,
                            alt: 'Xícara marcada vista pela lasca e fissura',
                          },
                          oblique: {
                            src: ASSETS.xicara014Obliqua,
                            alt: 'Xícara marcada em ângulo oblíquo com a lasca na curva da borda',
                          },
                          intact: {
                            src: ASSETS.xicara014Intacta,
                            alt: 'Xícara marcada girada com a borda intacta para frente',
                          },
                          back: {
                            src: ASSETS.xicara014VersoParcial,
                            alt: 'Xícara marcada em vista parcial reversa com a alça voltada para frente',
                          },
                        };
                        return (
                          <div
                            data-testid="cup014-solid-porcelain-stack"
                            data-solid-opacity-blend="plus-lighter"
                            data-solid-alpha={composite014.solidLinearAlpha.toFixed(3)}
                            className="relative h-full w-full drop-shadow-[0_18px_22px_rgba(0,0,0,0.85)]"
                            style={{ isolation: 'isolate' }}
                          >
                            {composite014.activeLayers.map((layer) => {
                              const meta = plateByKey014[layer.id];
                              if (!meta) return null;
                              return (
                                <img
                                  key={layer.id}
                                  data-cup014-view={layer.id}
                                  src={meta.src}
                                  alt={meta.alt}
                                  draggable={false}
                                  style={{
                                    opacity: layer.opacity,
                                    mixBlendMode: layer.blendMode,
                                  }}
                                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                                />
                              );
                            })}
                          </div>
                        );
                      })()}
                      {/* Semantic rim-mark anchor dynamically orbiting along the physical 3D rim ellipse (occluded when intact faces front) */}
                      {render014.chipOnFrontArc && render014.chipFrontOpacity > 0 && (
                        <span
                          data-testid="cup014-rim-mark"
                          data-rim-x={render014.chipRimXPct.toFixed(1)}
                          data-rim-y={render014.chipRimYPct.toFixed(1)}
                          aria-hidden="true"
                          style={{
                            left: `${render014.chipRimXPct}%`,
                            top: `${render014.chipRimYPct}%`,
                            opacity: render014.chipFrontOpacity,
                          }}
                          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2"
                        />
                      )}
                      {/* Accessible orientation state — porcelain artwork visibly shows all 4 perspectives */}
                      <span
                        data-testid="cup-fill-indicator-014"
                        data-fill={cup.fill.toFixed(2)}
                        className="sr-only"
                      >
                        {render014.perspective === 'intact_front'
                          ? 'Borda intacta voltada para você'
                          : render014.perspective === 'oblique_transition'
                            ? 'Lasca na curva lateral da borda'
                            : 'Lasca e fissura à vista'}
                      </span>
                      </div>
                    </div>

                    {/* Item 23: Direct porcelain drag is primary; accessible rotation controls appear quietly on hover/focus without cluttering the oak */}
                    <div className="mt-3 flex items-center gap-2 opacity-0 group-hover/cup014:opacity-95 focus-within:opacity-100 transition-opacity duration-200">
                      <button
                        type="button"
                        data-testid="rotate-cup-left-014"
                        onClick={() => {
                          triggerPlayerHand('fingertip_touch', 1100);
                          onRotateCup014(-36);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#17191E]/86 hover:bg-[#23262E] border border-[#B17D43]/34 text-[11px] text-[#EADBC2]/90 rounded-sm cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-[#D8B579]" />
                        Girar à esquerda
                      </button>
                      <button
                        type="button"
                        data-testid="rotate-cup-right-014"
                        onClick={() => {
                          triggerPlayerHand('fingertip_touch', 1100);
                          onRotateCup014(36);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#17191E]/86 hover:bg-[#23262E] border border-[#B17D43]/34 text-[11px] text-[#EADBC2]/90 rounded-sm cursor-pointer"
                      >
                        Girar à direita
                        <RotateCw className="w-3 h-3 text-[#D8B579]" />
                      </button>
                      {(enc014.stepId === 'm014_decisao_uso' ||
                        enc014.stepId === 'm014_gesto_beber' ||
                        enc014.stepId === 'm014_fechamento') && (
                        <button
                          type="button"
                          data-testid="sip-cup-014"
                          onClick={() => initiateUnifiedSip(0)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#8E5B2D]/90 hover:bg-[#A66E3A] border border-[#E6C58D]/55 text-[11px] text-[#FAF3E6] rounded-sm cursor-pointer"
                        >
                          <Coffee className="w-3 h-3" />
                          Beber um gole
                        </button>
                      )}
                    </div>
                  </div>
                </>
              );
            })()
          ) : !isHallContemplation &&
            !isAwayFromTable007 &&
            !isSubterranean016 &&
            !isDoorPerspective011 &&
            episodeId !== '006' &&
            episodeId !== '012' &&
            episodeId !== '015' &&
            episodeId !== '017' ? (
            /* MAIN PLAYER TEACUP ON OAK TABLE (002, 003, 004, 005, 007 table, 008, 009, 010) — freely pointer-draggable & synced to shared Mesa Viva coords */
            <div
              data-testid={`player-cup-${episodeId}`}
              data-cup-x={Math.round(cup.x)}
              data-cup-y={Math.round(cup.y)}
              data-sip-intent={dragSipIntent ? dragSipIntent.intentRatio.toFixed(2) : '0'}
              data-service-phase={bodeCoffeeService?.phase ?? 'idle'}
              data-pour-phase={pourPhase}
              data-cup-align-dx={playerPourPhaseState.cupAlignDx}
              onPointerDown={(e) => {
                if (paused || !onMoveCup || bodeCoffeeService || isSippingAnim || isPouringAny) return;
                if ((e.target as HTMLElement).closest('[data-cup-action-bar="true"]')) return;
                onInterruptAssistedHint?.();
                const rect = e.currentTarget.getBoundingClientRect();
                const liveScale = getLiveStageScale();
                const grabDx = Math.max(
                  -48,
                  Math.min(48, (e.clientX - (rect.left + rect.width / 2)) / liveScale)
                );
                const grabDy = Math.max(
                  -38,
                  Math.min(38, (e.clientY - (rect.top + rect.height / 2)) / liveScale)
                );
                setCupGrabOffset({ x: Math.round(grabDx), y: Math.round(grabDy) });
                setDragSipIntent(null);
                dragSipIntentRef.current = null;
                cupDragRef.current = {
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  startStageX: seatedCupStagePos.x,
                  startStageY: seatedCupStagePos.y,
                  origLogicalX: cup.x,
                  origLogicalY: cup.y,
                  moved: false,
                  justDragged: false,
                };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                setIsDraggingCup(true);
              }}
              onPointerMove={(e) => {
                if (paused) return;
                const drag = cupDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId || !onMoveCup) return;
                const dxPx = e.clientX - drag.startX;
                const dyPx = e.clientY - drag.startY;
                if (Math.hypot(dxPx, dyPx) > 7) {
                  drag.moved = true;
                }
                if (!drag.moved) return;
                const liveScale = getLiveStageScale();
                const dxStage = dxPx / liveScale;
                const dyStage = dyPx / liveScale;
                const canSipNow = canLegitimatelySipInActiveScene(latestWorldRef.current).canSip;
                const intent = evaluateCupDragSipIntent({
                  startStageX: drag.startStageX,
                  startStageY: drag.startStageY,
                  curStageX: drag.startStageX + dxStage,
                  curStageY: drag.startStageY + dyStage,
                  canSip: canSipNow,
                  isComparingCups: episodeId === '004',
                  reducedMotion: world.reducedMotion,
                });
                dragSipIntentRef.current = intent.intentRatio > 0 ? intent : null;
                setDragSipIntent(intent.intentRatio > 0 ? intent : null);

                const damp = intent.intentRatio > 0.25 ? 1 - intent.intentRatio * 0.65 : 1;
                const nextX = Math.max(
                  200,
                  Math.min(820, Math.round(drag.origLogicalX + ((dxStage * damp) / 520) * 1000))
                );
                const nextY = Math.max(
                  220,
                  Math.min(660, Math.round(drag.origLogicalY + ((dyStage * damp) / 195) * 750))
                );
                onMoveCup(nextX, nextY);
              }}
              onPointerUp={(e) => {
                // Part I — Item 4: Never commit a sip or settle while paused!
                if (paused) {
                  if (cupDragRef.current && cupDragRef.current.pointerId !== -1) {
                    cupReleasedWhilePausedRef.current = true;
                  }
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  return;
                }
                const drag = cupDragRef.current;
                const committedIntent = dragSipIntentRef.current;
                dragSipIntentRef.current = null;
                setDragSipIntent(null);
                setIsDraggingCup(false);
                setCupGrabOffset(null);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                if (
                  drag &&
                  drag.moved &&
                  committedIntent?.readyToSip &&
                  canLegitimatelySipInActiveScene(latestWorldRef.current).canSip
                ) {
                  // Part I — Item 1: Continue directly from the exact drag-reached lift/tilt/scale with ZERO snap-back!
                  cupDragRef.current = { ...drag, pointerId: -1, justDragged: true };
                  if (episodeId === '002') triggerCoffeeRipple();
                  initiateUnifiedSip(0.2, {
                    liftY: committedIntent.previewLiftY,
                    tiltDeg: committedIntent.previewTiltDeg,
                    scale: committedIntent.previewScale,
                    offsetX: 0,
                  });
                } else if (drag && drag.moved) {
                  onSettleCup?.();
                  cupDragRef.current = { ...drag, pointerId: -1, justDragged: true };
                } else {
                  cupDragRef.current = null;
                }
              }}
              onPointerCancel={() => {
                if (cupDragRef.current?.moved) onSettleCup?.();
                cupDragRef.current = null;
                dragSipIntentRef.current = null;
                setDragSipIntent(null);
                setIsDraggingCup(false);
                setCupGrabOffset(null);
              }}
              className={`group/cup absolute w-[166px] h-[136px] touch-none z-[22] ${
                isDraggingCup ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{
                left: `${seatedCupStagePos.x - 83 + playerPourPhaseState.cupAlignDx}px`,
                top: `${seatedCupStagePos.y - 68}px`,
                opacity: bodeCoffeeService?.phase === 'drinking' ? 0 : 1,
                pointerEvents: bodeCoffeeService ? 'none' : 'auto',
                transform: isDraggingCup
                  ? `translateY(-4px) scale(1.03) rotate(${cup.fill > 0.15 ? -1.4 : 0}deg)`
                  : 'translateY(0) scale(1)',
                filter: isDraggingCup
                  ? 'drop-shadow(0 18px 20px rgba(0,0,0,0.78))'
                  : 'drop-shadow(0 8px 10px rgba(0,0,0,0.62))',
                transition:
                  isDraggingCup || world.reducedMotion
                    ? 'transform 120ms ease-out, filter 120ms ease-out'
                    : 'left 430ms cubic-bezier(0.22, 1, 0.36, 1), top 430ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, transform 240ms ease-out, filter 240ms ease-out',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (cupDragRef.current?.justDragged) {
                    cupDragRef.current = null;
                    return;
                  }
                  if (episodeId === '003' && enc003.stepId === 'm003_resistencia_xicara') {
                    triggerPlayerHand('fingertip_touch', 1900, {
                      x: seatedCupStagePos.x + playerPourPhaseState.cupAlignDx,
                      y: seatedCupStagePos.y,
                      cupWidthPx: 166,
                      cupHeightPx: 136,
                      objectKind: 'cup',
                      contactRegion: 'crack',
                    });
                    onTouchCrack003();
                    focusWorldDetailTarget('crack');
                  } else if (episodeId === '002') {
                    triggerCoffeeRipple();
                    initiateUnifiedSip(0);
                    if (
                      enc002.stepId === 'm002_explorar_colher' ||
                      enc002.stepId === 'm002_filtrar_luz'
                    ) {
                      focusWorldDetailTarget('cup');
                    }
                  } else if (episodeId === '007' && world.encounter007.blackLidOnCup) {
                    onSipCup();
                    whisperNonceRef.current += 1;
                    setMaterialWhisper({
                      id: whisperNonceRef.current,
                      text: 'A tampa preta de porcelana cobre a borda da xícara — é preciso retirá-la antes de beber.',
                    });
                  } else {
                    initiateUnifiedSip(0);
                  }
                }}
                className="relative w-full h-full cursor-pointer focus:outline-none"
                title={
                  episodeId === '003' && enc003.cupLeaking
                    ? 'Tocar a fissura quente da xícara, beber ou arrastar sobre a madeira'
                    : episodeId === '007' && world.encounter007.blackLidOnCup
                      ? 'Xícara coberta pela tampa preta de porcelana'
                      : 'Beber um gole, arrastar sobre a madeira ou puxar em sua direção'
                }
              >
                {/* Clean grounded stoneware saucer remains on oak tabletop while cup bowl lifts during unified sip or pull-to-sip preview (Item 5) */}
                {((sipSample && sipSample.saucerDetachedRatio > 0.04) ||
                  (dragSipIntent && dragSipIntent.saucerDetachedRatio > 0.04)) && (
                  <div
                    aria-hidden="true"
                    data-testid={`morning-grounded-saucer-${episodeId}`}
                    className="pointer-events-none absolute inset-x-[4%] bottom-[6%] h-[36%]"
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
                        <radialGradient id={`saucerGlaze-${episodeId}`} cx="46%" cy="42%" r="58%">
                          <stop offset="0%" stopColor="#b89d78" />
                          <stop offset="48%" stopColor="#836647" />
                          <stop offset="82%" stopColor="#513c29" />
                          <stop offset="100%" stopColor="#2c1f15" />
                        </radialGradient>
                        <radialGradient id={`saucerWell-${episodeId}`} cx="50%" cy="48%" r="54%">
                          <stop offset="0%" stopColor="#2a1e15" />
                          <stop offset="68%" stopColor="#4c3827" />
                          <stop offset="100%" stopColor="#6f543a" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <ellipse cx="94" cy="48" rx="84" ry="22" fill="rgba(8,5,3,0.72)" />
                      <ellipse cx="94" cy="43" rx="82" ry="23" fill="#3a291c" />
                      <ellipse cx="94" cy="39" rx="81" ry="22" fill={`url(#saucerGlaze-${episodeId})`} stroke="rgba(222,196,158,0.34)" strokeWidth="1.2" />
                      <ellipse cx="94" cy="40" rx="39" ry="11.5" fill={`url(#saucerWell-${episodeId})`} stroke="rgba(34,24,17,0.52)" strokeWidth="1" />
                      <path d="M 24 37 C 40 24, 96 20, 142 26" fill="none" stroke="rgba(240,218,184,0.28)" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
                <div
                  className={`relative w-full h-full ${sipSample || dragSipIntent ? '' : 'transition-transform duration-300 hover:scale-[1.03]'}`}
                  style={
                    sipSample
                      ? {
                          transform: `translate3d(${sipSample.cupOffsetX}px, ${sipSample.cupLiftY}px, 0) rotate(${sipSample.cupRotateDeg}deg) scale(${sipSample.cupScale})`,
                          clipPath:
                            sipSample.saucerDetachedRatio > 0.08
                              ? 'polygon(24% 12%, 75% 12%, 93% 26%, 93% 54%, 76% 56%, 67% 66%, 49% 71%, 31% 66%, 22% 52%)'
                              : undefined,
                          transition: 'none',
                        }
                      : dragSipIntent && dragSipIntent.intentRatio > 0.05
                        ? {
                            transform: `translate3d(0px, ${dragSipIntent.previewLiftY}px, 0) rotate(${dragSipIntent.previewTiltDeg}deg) scale(${dragSipIntent.previewScale})`,
                            clipPath:
                              dragSipIntent.saucerDetachedRatio > 0.08
                                ? 'polygon(24% 12%, 75% 12%, 93% 26%, 93% 54%, 76% 56%, 67% 66%, 49% 71%, 31% 66%, 22% 52%)'
                                : undefined,
                            transition: 'none',
                          }
                        : undefined
                  }
                >
                <img
                  src={
                    episodeId === '003'
                      ? ASSETS.xicara014Marcada
                      : visualCupFill < CUP_VISUAL_EMPTY_THRESHOLD
                        ? ASSETS.xicaraVazia
                        : ASSETS.xicara
                  }
                  alt="Sua xícara de café sobre a madeira"
                  draggable={false}
                  className="w-full h-full object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.88)]"
                />
                {/* 002 Direct Protagonist Face Reflection rendered directly ON the dark coffee meniscus */}
                {episodeId === '002' && visualCupFill >= CUP_VISUAL_EMPTY_THRESHOLD && (
                  <svg
                    data-testid="coffee-surface-reflection-002"
                    data-smile-state={enc002.reflectionSmileState}
                    data-anomalous-clarity={lightStudy002.anomalousElementClarity.toFixed(2)}
                    viewBox="0 0 166 136"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                  >
                    <defs>
                      <clipPath id="coffeeMeniscusClip002">
                        <ellipse cx="80" cy="40" rx="28" ry="9.5" />
                      </clipPath>
                    </defs>
                    <g
                      clipPath="url(#coffeeMeniscusClip002)"
                      data-art-slot={coffeeReflection002.slotKey}
                      opacity={
                        enc002.reflectionSmileState === 'settled_true'
                          ? Number((0.24 + lightStudy002.coffeeLegibility * 0.64).toFixed(2))
                          : lightStudy002.lightRegime === 'too_dark'
                            ? Number(Math.max(0.10, lightStudy002.coffeeLegibility * 0.74).toFixed(2))
                            : Number((0.24 + lightStudy002.coffeeLegibility * 0.66).toFixed(2))
                      }
                    >
                      <image
                        href={coffeeReflection002.src}
                        x="50"
                        y="17"
                        width="60"
                        height="46"
                        preserveAspectRatio="xMidYMid slice"
                        style={{
                          filter: `${reflectionPortraitFilter002} blur(${(
                            Math.max(0, (1 - lightStudy002.coffeeLegibility) * 1.4)
                          ).toFixed(2)}px)`,
                          transformOrigin: '80px 40px',
                          transform: isCoffeeRippling && !world.reducedMotion
                            ? 'scale(1.06)'
                            : 'none',
                        }}
                      />
                    </g>
                    {/* Continuous glare wash on coffee surface reacting to cup's own local filtration & luminance (Item 26) */}
                    <ellipse
                      cx="80"
                      cy="40"
                      rx="28"
                      ry="9"
                      fill="rgba(244,249,255,0.40)"
                      opacity={Number(Math.max(0, (lightStudy002.glareOnCoffee - 0.34) * 1.18).toFixed(2))}
                    />
                    {lightStudy002.coffeeLuminanceL < 0.35 && (
                      <ellipse
                        cx="80"
                        cy="40"
                        rx="28"
                        ry="9.5"
                        fill="#06070A"
                        opacity={Number(Math.min(0.72, ((0.35 - lightStudy002.coffeeLuminanceL) / 0.27) * 0.72).toFixed(2))}
                      />
                    )}
                    {enc002.reflectionSmileState !== 'settled_true' ? (
                      <path
                        d="M64 42 C72 46, 88 46, 96 42"
                        stroke={lightStudy002.localFiltrationCup >= 0.22 ? '#DFC292' : '#E5EEFA'}
                        strokeWidth="1.1"
                        fill="none"
                        opacity={Number((0.14 + lightStudy002.coffeeLegibility * 0.52).toFixed(2))}
                      />
                    ) : (
                      <>
                        <ellipse cx="80" cy="40" rx="25" ry="7.5" fill="rgba(220,206,184,0.12)" />
                        <path
                          d="M68 41 C75 42, 85 42, 92 41"
                          stroke="#B8A386"
                          strokeWidth="1"
                          fill="none"
                          opacity={Number((0.18 + lightStudy002.coffeeLegibility * 0.32).toFixed(2))}
                        />
                      </>
                    )}
                    {/* Porcelain rim catchlight responding to cupLocalPoints.rim spatial filtration (Item 26) */}
                    {lightStudy002.coffeeContrastB > 0.22 && (
                      <path
                        data-testid="cup-rim-local-light-002"
                        d="M62 37 A24 8 0 0 1 94 36"
                        stroke={lightStudy002.localFiltrationCupRim >= 0.25 ? '#D8B579' : '#E8F2FF'}
                        strokeWidth="1.2"
                        fill="none"
                        opacity={Number(
                          Math.min(
                            0.62,
                            lightStudy002.coffeeContrastB *
                              (lightStudy002.localFiltrationCupRim >= 0.25 ? 0.56 : 0.34)
                          ).toFixed(2)
                        )}
                      />
                    )}
                    {isCoffeeRippling && (
                      <ellipse
                        cx="80"
                        cy="40"
                        rx="22"
                        ry="6.5"
                        fill="none"
                        stroke="#E8CFA0"
                        strokeWidth="1"
                        opacity="0.65"
                      />
                    )}
                  </svg>
                )}
                {/* 004 Direct Protagonist Coffee Surface Reflection sharing ONE pictorial eyebrow identity with the second cup.
                    Strictly never renders when cup lacks sufficient dark coffee, and never anticipates the trace before phase 3. */}
                {episodeId === '004' &&
                  cup.fill >= CUP004_MIN_OBSERVABLE_LIQUID_FILL &&
                  correspondence004 && (
                    <svg
                      data-testid="player-cup-reflection-004"
                      data-correspondence-strength={correspondence004.correspondenceStrength.toFixed(2)}
                      data-depth-diff={correspondence004.depthDiffStagePx.toFixed(1)}
                      data-can-reveal={correspondence004.canRevealFamiliarTrace ? 'true' : 'false'}
                      viewBox="0 0 166 136"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                    >
                      <defs>
                        <clipPath id="coffeeMeniscusClip004">
                          <ellipse cx="80" cy="40" rx="28" ry="9.5" />
                        </clipPath>
                      </defs>
                      {correspondence004.canRevealFamiliarTrace ? (
                        <Cup004SharedEyebrowTrace
                          clipId="coffeeMeniscusClip004"
                          meniscus={{ cx: 80, cy: 40, rx: 28, ry: 9.5 }}
                          cupLogicalY={cup.y}
                          correspondence={correspondence004}
                          isSecondCup={false}
                          cupsCompared={world.encounter004.cupsCompared}
                          isDragging={isDraggingCup}
                          reducedMotion={world.reducedMotion}
                        />
                      ) : (
                        <g clipPath="url(#coffeeMeniscusClip004)">
                          <image
                            href={ASSETS.reflexo004TracoProprio}
                            x="50"
                            y="17"
                            width="60"
                            height="46"
                            preserveAspectRatio="xMidYMid slice"
                            opacity="0.2"
                            style={{
                              filter: 'grayscale(0.45) brightness(0.66) blur(1.1px)',
                            }}
                          />
                          <ellipse
                            cx="80"
                            cy="40"
                            rx="28"
                            ry="9.5"
                            fill="none"
                            stroke="rgba(180,156,120,0.14)"
                            strokeWidth="1"
                          />
                        </g>
                      )}
                    </svg>
                  )}
                {/* 003 Hairline Crack & Coffee Seepage driven directly by threeElement003.cupCrackState */}
                {episodeId === '003' && threeElement003 && (
                  <svg
                    data-testid="cup-leak-003"
                    data-crack-state={threeElement003.cupCrackState}
                    viewBox="0 0 160 132"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    {/* Hairline porcelain crack — subtle when intact, sharply etched when crackled empty or leaking */}
                    <path
                      data-testid="cup-crack-line-003"
                      d="M99 42 L97 54 L100 66 L96 79 L98 90"
                      stroke={
                        threeElement003.cupCrackState === 'dry_crackled_empty'
                          ? '#2C1E16'
                          : threeElement003.cupCrackState === 'leaking_thread'
                            ? '#1D0E07'
                            : threeElement003.cupCrackState === 'leak_ceased'
                              ? '#3A281D'
                              : '#5C4A3D'
                      }
                      strokeWidth={
                        threeElement003.cupCrackState === 'dry_intact'
                          ? 0.85
                          : threeElement003.cupCrackState === 'dry_crackled_empty'
                            ? 1.55
                            : 1.4
                      }
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                      opacity={threeElement003.cupCrackState === 'dry_intact' ? 0.36 : 0.9}
                    />
                    {/* Dry porcelain fracture glint ONLY when empty cup crackles — ZERO liquid! */}
                    {threeElement003.cupCrackState === 'dry_crackled_empty' && (
                      <path
                        data-testid="cup-crack-dry-empty-003"
                        d="M98.4 45 L96.4 55 L99.4 66"
                        stroke="rgba(244,232,212,0.52)"
                        strokeWidth="0.7"
                        fill="none"
                      />
                    )}
                    {/* Active coffee seepage thread, hanging drop & growing saucer puddle ONLY when cup has liquid */}
                    {threeElement003.cupCrackState === 'leaking_thread' && (
                      <g data-testid="cup-active-leak-003">
                        <path
                          d="M99 44 C101 58, 97 72, 95 92"
                          stroke="#2A140A"
                          strokeWidth={2.2 + Math.min(2.2, enc003.leakAmountLost * 5)}
                          strokeLinecap="round"
                          fill="none"
                          opacity="0.92"
                        />
                        {/* Hanging glistening coffee drop at lower lip of crack */}
                        <path
                          d="M95 85 C97.2 89.2, 97.6 92.6, 95 94.6 C92.4 92.6, 92.8 89.2, 95 85 Z"
                          fill="#220F07"
                          stroke="rgba(216,176,120,0.35)"
                          strokeWidth="0.45"
                        />
                        <ellipse
                          cx="95"
                          cy="99"
                          rx={5.5 + Math.min(18, enc003.leakAmountLost * 48)}
                          ry={2.6 + Math.min(7, enc003.leakAmountLost * 18)}
                          fill="#1E0E07"
                          opacity="0.88"
                        />
                      </g>
                    )}
                    {/* Visible leak cessation once Medo is acknowledged — dried trace, no active drop */}
                    {threeElement003.cupCrackState === 'leak_ceased' && (
                      <g data-testid="cup-leak-ceased-003">
                        <path
                          d="M99 46 C100 58, 97 70, 96 86"
                          stroke="#3B2114"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          fill="none"
                          opacity="0.48"
                        />
                        <ellipse
                          cx="95"
                          cy="99"
                          rx={5 + Math.min(16, enc003.leakAmountLost * 44)}
                          ry={2.3 + Math.min(6, enc003.leakAmountLost * 16)}
                          fill="#22120B"
                          opacity="0.52"
                        />
                      </g>
                    )}
                    {/* Level 1 Progressive Hint visual emphasis on cup crack when cup_crack_003 is active */}
                    {activeHintTarget === 'cup_crack_003' && (
                      <ellipse
                        data-testid="hint-ring-cup-crack-003"
                        cx="97"
                        cy="68"
                        rx="14"
                        ry="24"
                        fill="rgba(216,181,121,0.12)"
                        stroke="rgba(216,181,121,0.82)"
                        strokeWidth="1.35"
                        strokeDasharray="3.5 2.5"
                      />
                    )}
                  </svg>
                )}
                </div>
              </button>
              {/* Part VI — Item 20: Direct optional hairline-crack inspection hotspot on Cup 003 porcelain
                  (works before opening the jar to feel the dry crack, and during/after resistance without blocking sipping) */}
              {episodeId === '003' && !enc003.isDwellingInSilence && (
                <button
                  type="button"
                  data-testid="cup-crack-hotspot-003"
                  aria-label="Inspecionar com os dedos a fissura fina na porcelana"
                  title={
                    enc003.cupLeaking
                      ? 'Sentir a fissura morna e o fio escuro de café'
                      : 'Percorrer com o dedo a fissura fina na porcelana'
                  }
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (paused) return;
                    triggerPlayerHand('fingertip_touch', 1900, {
                      x: seatedCupStagePos.x + playerPourPhaseState.cupAlignDx,
                      y: seatedCupStagePos.y,
                      cupWidthPx: 166,
                      cupHeightPx: 136,
                      objectKind: 'cup',
                      contactRegion: 'crack',
                    });
                    onTouchCrack003();
                  }}
                  className="absolute left-[54%] top-[28%] w-[24%] h-[46%] z-[6] bg-transparent border-0 rounded-sm cursor-pointer focus-visible:outline-1 focus-visible:outline-[#D8B579]/70"
                />
              )}
              <div
                data-cup-action-bar="true"
                onPointerDown={(e) => e.stopPropagation()}
                className="mt-1 flex flex-wrap items-center justify-center gap-1.5 opacity-0 group-hover/cup:opacity-100 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200"
              >
                {/* Item 24: Direct click or pull-toward-self drinks natively; keep Gole 1-Tab accessible without duplicating hover UI */}
                <button
                  type="button"
                  data-testid={`sip-btn-${episodeId}`}
                  onClick={() => initiateUnifiedSip(0)}
                  className="sr-only focus:not-sr-only focus:px-2 focus:py-0.5 focus:text-[10px] focus:bg-[#16181E]/95 focus:text-[#E5D5BA] focus:rounded-sm cursor-pointer"
                >
                  Gole
                </button>
                {onStirCup && cup.fill >= CUP_VISUAL_EMPTY_THRESHOLD && (
                  <button
                    type="button"
                    data-testid={`stir-cup-btn-${episodeId}`}
                    onClick={() => {
                      onStirCup();
                      setCoffeeRippleNonce((n) => n + 1);
                    }}
                    className="px-2 py-0.5 text-[10px] bg-[#16181E]/90 hover:bg-[#232630] text-[#D8C6AA] rounded-sm cursor-pointer"
                  >
                    Mexer
                  </button>
                )}
                {allowFreeSugar && onSweetenCup && cup.fill >= CUP_VISUAL_EMPTY_THRESHOLD && (
                  <button
                    type="button"
                    data-testid={`sweeten-cup-btn-${episodeId}`}
                    onClick={() => {
                      onSweetenCup();
                      setCoffeeRippleNonce((n) => n + 1);
                    }}
                    className="px-2 py-0.5 text-[10px] bg-[#16181E]/90 hover:bg-[#232630] text-[#D8C6AA] rounded-sm cursor-pointer"
                  >
                    Adoçar{(cup.sugarScoops ?? 0) > 0 ? ` (${cup.sugarScoops})` : ''}
                  </button>
                )}
                {/* Item 23: Duplicated tactile gesture buttons remain 1-Tab accessible alternatives without cluttering direct material interaction */}
                <button
                  type="button"
                  data-testid={`warm-hands-btn-${episodeId}`}
                  onClick={() => handleMaterialGesture('warm_hands_on_cup')}
                  className="sr-only focus:not-sr-only focus:px-2 focus:py-0.5 focus:text-[10px] focus:bg-[#16181E]/95 focus:text-[#D2C1A6] focus:rounded-sm cursor-pointer"
                >
                  Aquecer mãos
                </button>
                <button
                  type="button"
                  data-testid={`nudge-cup-btn-${episodeId}`}
                  onClick={() => handleMaterialGesture('nudge_cup_on_oak')}
                  className="sr-only focus:not-sr-only focus:px-2 focus:py-0.5 focus:text-[10px] focus:bg-[#16181E]/95 focus:text-[#D2C1A6] focus:rounded-sm cursor-pointer"
                >
                  Deslizar pires
                </button>
                {episodeId === '003' && (
                  <button
                    type="button"
                    data-testid="touch-crack-btn-003"
                    onClick={() => {
                      triggerPlayerHand('fingertip_touch', 1900, {
                        x: seatedCupStagePos.x + playerPourPhaseState.cupAlignDx,
                        y: seatedCupStagePos.y,
                        cupWidthPx: 166,
                        cupHeightPx: 136,
                        objectKind: 'cup',
                        contactRegion: 'crack',
                      });
                      onTouchCrack003();
                    }}
                    className="sr-only focus:not-sr-only focus:px-2 focus:py-0.5 focus:text-[10px] focus:bg-[#16181E]/95 focus:text-[#D8B579] focus:rounded-sm cursor-pointer"
                  >
                    Tocar fissura
                  </button>
                )}
                {cup.fill < 0.45 && (
                  <button
                    type="button"
                    onClick={onRefillCup}
                    className="px-2 py-0.5 text-[10px] bg-[#16181E]/90 hover:bg-[#232630] text-[#D8B579] rounded-sm cursor-pointer"
                  >
                    Mais café
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {/* Discreet Persistent Personal Vestiges on Stage (strictly distinct from authorial manifestations) */}
          {!isHallContemplation &&
            !isAwayFromTable007 &&
            world.personalNotebook?.personalJar003?.location === 'prateleira' &&
            (episodeId !== '003' || isCompleted) && (
              <button
                type="button"
                data-testid="stage-personal-jar-003"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onOpenUltimoGole) {
                    onOpenUltimoGole('003');
                  } else {
                    onOpenCaderno();
                  }
                }}
                aria-label={`Seu frasco pessoal rotulado “${world.personalNotebook.personalJar003.label}” na prateleira`}
                title={`Seu frasco pessoal: ${world.personalNotebook.personalJar003.label}`}
                style={{ left: '432px', top: '348px', width: '52px', height: '68px' }}
                className="group absolute z-[14] flex flex-col items-center justify-end cursor-pointer focus-visible:outline-2 rounded-sm"
              >
                <img
                  src={ASSETS.frascoPessoalVidro}
                  alt={`Frasco pessoal de vidro âmbar rotulado “${world.personalNotebook.personalJar003.label}”`}
                  draggable={false}
                  className="w-11 h-14 object-cover rounded-sm border border-[#B17D43]/40 opacity-85 group-hover:opacity-100 shadow-[0_8px_16px_rgba(0,0,0,0.75)] transition-all duration-300"
                />
                <span className="mt-0.5 max-w-[82px] truncate px-1.5 py-0.5 text-[9px] font-serif-editorial text-[#EFE2C8] bg-[#14110D]/88 border border-[#B17D43]/35 rounded-xs opacity-75 group-hover:opacity-100 transition-opacity">
                  {world.personalNotebook.personalJar003.label}
                </span>
              </button>
            )}

          {/* Diegetic tabletop prop for O Último Gole when available on the current morning (§5) */}
          {!isHallContemplation &&
            !isAwayFromTable007 &&
            onOpenUltimoGole &&
            isUltimoGoleEpisodeId(episodeId) &&
            canOpenUltimoGoleForEpisode(world, episodeId) &&
            (() => {
              const propSpec = getDiegeticUltimoGolePropForEpisode(world, episodeId);
              if (!propSpec || !propSpec.available) return null;
              return (
                <button
                  type="button"
                  data-testid={`diegetic-ultimo-gole-prop-${episodeId}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenUltimoGole(episodeId);
                  }}
                  aria-label={`${propSpec.label} — ${propSpec.subtleHint}`}
                  title={`${propSpec.label} — ${propSpec.subtleHint}`}
                  style={{ left: '256px', top: '574px', width: '92px', height: '72px' }}
                  className="group absolute z-[21] flex flex-col items-center justify-end cursor-pointer focus-visible:outline-2 rounded-sm"
                >
                  {propSpec.propKind === 'frasco_rotulo' ? (
                    <LabeledJarPropArt
                      label={world.personalNotebook?.personalJar003?.label}
                      className="w-12 h-14 transition-transform duration-300 group-hover:-translate-y-1"
                    />
                  ) : propSpec.propKind === 'envelope_cera' ? (
                    <EnvelopePropArt
                      state={
                        world.personalNotebook?.sealedLetter007?.paper?.sealBroken
                          ? 'broken_seal'
                          : world.personalNotebook?.sealedLetter007?.paper?.sealed
                            ? 'sealed'
                            : 'open'
                      }
                      waxColor={world.personalNotebook?.sealedLetter007?.paper?.waxColor ?? 'bordo'}
                      className="w-16 h-12 transition-transform duration-300 group-hover:-translate-y-1"
                    />
                  ) : propSpec.propKind === 'caderno_aberto' ? (
                    <NotebookPropArt className="w-12 h-14 transition-transform duration-300 group-hover:-translate-y-1" />
                  ) : (
                    <LoosePaperPropArt
                      foldLevel={0}
                      className="w-12 h-14 transition-transform duration-300 group-hover:-translate-y-1"
                    />
                  )}
                  <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 mt-0.5 px-2 py-0.5 bg-[#15171D]/92 text-[10px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                    {propSpec.label}
                  </span>
                </button>
              );
            })()}

          {episodeId === '010' &&
            !isHallContemplation &&
            isDoorPaper010VisibleAtDoor(world) && (
              <button
                type="button"
                data-testid="stage-door-paper-010"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onOpenUltimoGole) {
                    onOpenUltimoGole('010');
                  } else {
                    onOpenCaderno();
                  }
                }}
                aria-label="Folha dobrada deixada em silêncio junto à porta baixa"
                title="Sua folha dobrada junto à porta (a porta permanece quieta)"
                style={{ left: '1228px', top: '446px', width: '54px', height: '32px' }}
                className="group absolute z-[18] flex items-center justify-center cursor-pointer focus-visible:outline-2"
              >
                <span className="block w-11 h-6 -rotate-6 bg-[#E6D7BC]/90 border border-[#7A5E3E]/65 rounded-[1px] shadow-[0_4px_10px_rgba(0,0,0,0.75)] group-hover:scale-105 transition-transform">
                  <span className="block mx-1.5 mt-2 h-[1px] bg-[#6B5136]/45" />
                  <span className="block mx-2 mt-1 h-[1px] bg-[#6B5136]/35" />
                </span>
              </button>
            )}

          {/* First-person painted human hands tracking cups & real tabletop props across Mornings (Items 1-6, 10-16) */}
          {(() => {
            let activeMorningObjectTarget: PlayerHandAnchorPoint | null = stagePropHandTarget;
            if (!activeMorningObjectTarget && episodeId === '002' && isDraggingSpoon002) {
              // Versão 35 Item 28: Keep the painted hand anchored to the exact grabbed local point
              // transformed by live spoon position and orientation.
              const liveGrabLocal = spoonDragRef.current?.localGrabPoint ?? { x: 34, y: 0 };
              const liveGrabStage = transformSpoon002LocalToStage(
                lightStudy002.spoonStagePos,
                world.tableObjects.colher.angle,
                liveGrabLocal
              );
              activeMorningObjectTarget = {
                x: Math.round(liveGrabStage.x),
                y: Math.round(liveGrabStage.y),
                cupWidthPx: 152,
                objectKind: 'spoon',
                contactRegion: 'object_pinch',
                objectRotateDeg: world.tableObjects.colher.angle,
                activeDrag: true,
              };
            } else if (!activeMorningObjectTarget && episodeId === '002' && isDraggingCloth002) {
              activeMorningObjectTarget = {
                x: Math.round(765 - clothCoverage002 * 21 + 88),
                y: Math.round(612 - clothCoverage002 * 568 + 46),
                cupWidthPx: 156,
                objectKind: 'cloth_002',
                contactRegion: 'object_pinch',
                activeDrag: true,
              };
            } else if (!activeMorningObjectTarget && episodeId === '003' && isDraggingCork003) {
              activeMorningObjectTarget = {
                x: 819,
                y: Math.round(482 + corkPullOffsetY003),
                cupWidthPx: 146,
                objectKind: 'cork',
                contactRegion: 'object_pinch',
                activeDrag: true,
              };
            } else if (
              !activeMorningObjectTarget &&
              episodeId === '013' &&
              world.encounter013.bellRung &&
              world.encounter013.sugarDecision === 'none'
            ) {
              const frozenPos =
                world.encounter013.sugarInterruptedAtPos ??
                world.encounter013.spoonPos ??
                { x: 55, y: 56 };
              activeMorningObjectTarget = {
                x: (frozenPos.x / 100) * 1600 + 22,
                y: (frozenPos.y / 100) * 900 - 8,
                objectKind: 'spoon',
                contactRegion: 'object_pinch',
                suspendedMidAir: true,
                objectRotateDeg: -18,
              };
            } else if (!activeMorningObjectTarget && isDraggingCup) {
              activeMorningObjectTarget = {
                x: seatedCupStagePos.x + playerPourPhaseState.cupAlignDx,
                y: seatedCupStagePos.y + (dragSipIntent?.previewLiftY ?? 0),
                cupWidthPx: 166,
                cupHeightPx: 136,
                objectKind: 'cup',
                contactRegion: 'handle',
                grabOffsetX: cupGrabOffset?.x ?? 0,
                grabOffsetY: cupGrabOffset?.y ?? 0,
                objectRotateDeg: dragSipIntent?.previewTiltDeg ?? 0,
                liftIntentRatio: dragSipIntent?.intentRatio ?? 0,
                activeDrag: true,
              };
            }

            const isSuspendedMidAir = Boolean(activeMorningObjectTarget?.suspendedMidAir);
            const hasActiveObjectInteraction = Boolean(
              activeMorningObjectTarget &&
                (activeMorningObjectTarget.activeDrag || isSuspendedMidAir)
            );
            const awayHidden =
              (isAwayFromTable007 || isSubterranean016 || isDoorPerspective011) &&
              !hasActiveObjectInteraction;

            return (
              <PlayerHandsOverlay
                anchor={resolveMorningHandAnchor(
                  episodeId,
                  seatedCupStagePos,
                  playerPourPhaseState.cupAlignDx,
                  episodeId === '014' && enc014.orientationDecision === 'other_cup',
                  activeMorningObjectTarget,
                  episodeId === '006' ? liveCup006StagePos : null
                )}
                sustainedGesture={resolveMorningSustainedHandGesture({
                  episodeId,
                  stepId: encState.stepId,
                  isHallContemplation,
                  isAwayFromTable: isAwayFromTable007 || isSubterranean016 || isDoorPerspective011,
                  isDraggingCup,
                  isSippingAnim,
                  bodeServingOrDrinking:
                    !isSuspendedMidAir && (Boolean(bodeCoffeeService) || isPouringAny),
                  cupHeldBothHands006: world.encounter006.cupHeldBothHands,
                  activeObjectTarget: activeMorningObjectTarget,
                })}
                timedTrigger={handTimedTrigger}
                sipSample={sipSample}
                hidden={
                  isHallContemplation ||
                  awayHidden ||
                  (!isSuspendedMidAir && (Boolean(bodeCoffeeService) || isPouringAny))
                }
                resetKey={`${episodeId}-${isHallContemplation}-${isAwayFromTable007}-${isSubterranean016}-${isDoorPerspective011}`}
                cupHeat={cup.heat}
                cupFill={cup.fill}
                reducedMotion={world.reducedMotion}
                testId={`player-hands-overlay-${episodeId}`}
              />
            );
          })()}

          {/* Organic Steam Layer (above hands so warm steam rises naturally between palms) */}
          <canvas ref={steamCanvasRef} className="absolute inset-0 pointer-events-none z-[25]" />
        </div>
      </div>

      {/* Subtle Vignette framing */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, transparent 45%, rgba(10,11,15,0.68) 100%)',
        }}
      />

      {/* Quiet Unboxed Top-Left Morning Whisper (hidden in HUD-free contemplation §11) */}
      {!hudHidden && (
        <div className="fixed top-3.5 left-4 lg:left-5 z-30 pointer-events-none">
          <p className="font-serif-editorial text-xs tracking-[0.08em] text-[#E6D6BC]/70 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            {episodeHeaderLabel}
          </p>
        </div>
      )}

      {/* Contextual Focus / Hall Return positioned cleanly in the dark ceiling center */}
      {!hudHidden && showContextualFramingReturn && (
        <div className="fixed top-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              data-testid="return-framing-btn"
              onClick={() => onChangeFraming('plano_encontro')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E0CCAC]/90 hover:text-[#D8B579] bg-[#15171D]/82 border border-[#B17D43]/26 rounded-sm transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar à mesa
            </button>
          </div>
          {encState.framing === 'plano_detalhe' && resolvedCamera.activeObservationCue && (
            <p
              data-testid="contextual-detail-observation-cue"
              className="max-w-md text-center font-serif-editorial italic text-[11.5px] leading-snug text-[#DFCEB2]/85 bg-[#121419]/76 border border-[#B17D43]/22 px-2.5 py-1 rounded-sm backdrop-blur-[2px]"
            >
              {resolvedCamera.activeObservationCue}
            </p>
          )}
        </div>
      )}

      {/* Quiet Diegetic Acoustic Caption for Off-Stage Sound/Voice Events in Cup 010 — always readable without sound or stereo (§31) */}
      {(subtitlesEnabled || world.muted) &&
        episodeId === '010' &&
        !isHallContemplation &&
        world.encounter010.lastHeardCaption && (() => {
          const latestEvent010 =
            world.encounter010.heardEvents[world.encounter010.heardEvents.length - 1] ?? null;
          const soundDesc010 = describeCup010SoundEvent(
            latestEvent010,
            world.encounter010.spatialZone
          );
          return (
            <div
              role="status"
              aria-live="polite"
              data-testid="voice-caption-010"
              data-events-heard={world.encounter010.heardEvents.length}
              data-proximity={world.encounter010.spatialZone}
              data-sound-step={soundDesc010.stepNumber}
              className={`fixed ${isSandbox ? 'top-28' : 'top-16'} right-4 sm:right-6 z-[31] w-[min(86vw,356px)] px-4 py-2.5 bg-[#12141A]/88 border border-[#B17D43]/32 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.82)] backdrop-blur-[2px]`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-serif-editorial text-[10px] uppercase tracking-[0.18em] text-[#C8A772]/88">
                  {soundDesc010.originLabel}
                </p>
                <div className="flex items-center gap-2.5 shrink-0">
                  {onToggleDoorBehindChairFocus010 && (
                    <button
                      type="button"
                      data-testid="toggle-proximity-010"
                      onClick={onToggleDoorBehindChairFocus010}
                      className="text-[11px] text-[#BEB098] hover:text-[#F0E2C8] underline-offset-4 hover:underline cursor-pointer"
                    >
                      {world.encounter010.spatialZone === 'behind_chair_door'
                        ? 'Afastar-se'
                        : 'Aproximar'}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="replay-event-010"
                    onClick={handleReplayEvent010}
                    className="text-[11px] text-[#D8B579] hover:text-[#F4DFB4] underline-offset-4 hover:underline cursor-pointer"
                  >
                    Ouvir de novo
                  </button>
                </div>
              </div>
              <p className="mt-1 font-serif-editorial italic text-[13.5px] leading-snug text-[#F0E3CD]">
                {world.encounter010.lastHeardCaption}
              </p>
              <p
                data-testid="voice-quality-010"
                className="mt-1 text-[11px] leading-snug text-[#B9A78D]/90"
              >
                <span className="sr-only">{soundDesc010.sequenceLabel} · </span>
                {soundDesc010.qualityLabel}
              </p>
            </div>
          );
        })()}

      {/* Item 27: Direct environmental focus on persistent café objects — camera frames the real object, zero floating encyclopedia card */}
      {!hudHidden && activePersistentPoi && (
        <div
          role="region"
          aria-live="polite"
          aria-label={`Observação aproximada: ${activePersistentPoi.title}`}
          data-testid="persistent-poi-inspection"
          data-poi-id={activePersistentPoi.id}
          data-poi-preserved-label={activePersistentPoi.preservedLabel ?? undefined}
          className="pointer-events-none fixed inset-x-0 bottom-7 z-[34] flex justify-center"
        >
          <span className="sr-only">
            {activePersistentPoi.title}. {activePersistentPoi.observationNote}{' '}
            {activePersistentPoi.continuityNote}
          </span>
          <button
            type="button"
            data-testid="persistent-poi-close-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              setActivePersistentPoiId(null);
            }}
            className="pointer-events-auto px-4 py-1.5 text-[11px] tracking-[0.06em] text-[#EADCC4] bg-[#120e0b]/84 hover:bg-[#1e1812]/92 border border-[#B17D43]/34 rounded-sm shadow-[0_12px_28px_rgba(0,0,0,0.78)] backdrop-blur-[2px] transition-colors cursor-pointer"
          >
            Voltar à mesa
          </button>
        </div>
      )}

      {/* Fleeting Non-Blocking Tabletop Material Sensory Whisper (Mesa Viva tactile impression) */}
      {!hudHidden && subtitlesEnabled && materialWhisper && !isHallContemplation && !activePersistentPoi && (
        <div
          role="status"
          aria-live="polite"
          data-testid="material-sensory-whisper"
          className="pointer-events-none fixed bottom-6 right-6 z-[29] max-w-[min(84vw,340px)] px-3.5 py-2 bg-[#121419]/84 border border-[#B17D43]/24 rounded-sm shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
        >
          <p className="font-serif-editorial italic text-[12.5px] leading-relaxed text-[#E4D5BC]">
            {materialWhisper.text}
          </p>
        </div>
      )}

      {/* Tactile Tabletop Coffee Workshop inside the Main Experience (§4 & §5) */}
      {!hudHidden &&
        workshopOpen &&
        workshopAvailability.allowed &&
        !isHallContemplation &&
        !isAwayFromTable007 &&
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
            className="fixed right-4 top-14 z-[32] w-[min(92vw,356px)] max-h-[calc(100vh-10rem)] overflow-y-auto nigredo-scroll bg-[#14110E]/95 border border-[#B17D43]/42 rounded-[3px] shadow-[0_20px_54px_rgba(0,0,0,0.9)] backdrop-blur-md"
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
              onManipulatingChange={setIsWorkshopManipulating}
              onClose={() => setWorkshopOpen(false)}
            />
          </div>
        )}

      {/* Minimal Essential Top-Right Controls — Hidden in HUD-free contemplation mode (§11) */}
      {!hudHidden && (
        <div className="fixed top-4 right-5 z-30 flex items-center gap-1.5">
          {!isHallContemplation &&
            !isAwayFromTable007 &&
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
                className={`flex items-center justify-center w-9 h-9 rounded-sm transition-colors cursor-pointer ${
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
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer"
            >
              <FolderArchive className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCaderno}
            aria-label="Abrir Caderno do Porão (J)"
            title="Caderno (J)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer"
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
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={world.muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
            title={world.muted ? 'Ativar som (M)' : 'Silenciar (M)'}
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer"
          >
            {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            data-testid="open-pause-btn"
            onClick={onOpenPause}
            aria-label="Pausa e configurações (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* REDESIGNED SEQUENTIAL BOTTOM-BAND DIALOGUE, DWELLING SILENCE & FREE LINGERING (§1, §11 & Part V Item 20) */}
      <DialogueBand
        world={world}
        episodeId={episodeId}
        stepId={step.stepId}
        beatKind={step.beatKind}
        conductionOwner={step.conductionOwner}
        autonomousAdvanceChoiceId={step.autonomousAdvanceChoiceId}
        autonomousDelayMs={step.autonomousDelayMs}
        stagingAuthority={step.stagingAuthority}
        isSceneStagingActive={
          isPouringAnim ||
          isSilentPourAnimating009 ||
          isLampFlickering ||
          (episodeId === '003' &&
            enc003.stepId === 'm003_quadro_palavras' &&
            enc003.chalkBoardStage === 'written') ||
          (episodeId === '015' && world.encounter015.bodeKnifeStage === 'cleaning')
        }
        speaker={step.speaker}
        sensoryProse={step.sensoryProse}
        lines={step.lines}
        lineSpeakers={step.lineSpeakers}
        choices={step.choices}
        isFreeLingering={step.isFreeLingering}
        isDwellingInSilence={encState.isDwellingInSilence}
        allowDwellingSilence={step.allowDwellingSilence}
        isCompleted={isCompleted}
        isSandbox={isSandbox}
        isHallContemplation={isHallContemplation}
        canContemplateHall={canContemplateHallNow}
        currentFraming={encState.framing}
        paused={paused}
        suspended={hudHidden || Boolean(activePersistentPoi)}
        isManipulatingObject={isManipulatingAnyProp}
        onActiveUnitChange={setActiveReadingUnit}
        cardTestId="morning-dialogue-card"
        choiceTestIdPrefix="choice-"
        onAdvanceChoice={handleDialogueAdvance}
        onEnterSilence={onEnterSilence}
        onExitSilence={onExitSilence}
        onChangeFraming={onChangeFraming}
        onOpenCaderno={onOpenCaderno}
        canOpenUltimoGole={canOpenUltimoGoleForEpisode(world, episodeId)}
        onOpenUltimoGole={
          onOpenUltimoGole && isUltimoGoleEpisodeId(episodeId)
            ? () => onOpenUltimoGole(episodeId)
            : undefined
        }
        onExploreCafe={onExploreCafe}
        onDepartVisit={onDepartVisit ?? onStartNextMorning}
        canSipNow={sipEligibility.canSip}
        canAskForCoffee={cup.fill < 0.45}
        coffeeServed={cup.fill >= CUP_VISUAL_EMPTY_THRESHOLD}
        onSipCup={() => initiateUnifiedSip(0)}
        onRefillCup={onRefillCup}
        isOpenInvestigationStep={isOpenInvestigationStep}
        contemplativeSupported={isUnifiedContemplativeEpisode(episodeId) && Boolean(onStartContemplative)}
        contemplativeActive={contemplativeActive}
        onStartContemplative={onStartContemplative}
        onAdvanceContemplative={onAdvanceContemplative}
        onCancelContemplative={onCancelContemplative}
        onTextFullyRevealedChange={setTextFullyRevealed}
        progressiveHint={progressiveHint}
        hintLevel={hintLevel}
        onStepHintLevel={() =>
          setHintLevel((prev) => (prev < 3 ? ((prev + 1) as ProgressiveHintLevel) : 0))
        }
        onCloseHint={() => setHintLevel(0)}
        onTriggerAssistedHint={(actionId) => {
          onTriggerAssistedHint?.(actionId);
          setHintLevel(0);
        }}
      />

      {/* Accessible objective description of live visual/optical/reflection changes (§12) */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="visual-manifestation-announcer"
        className="sr-only"
      >
        {(() => {
          if (episodeId === '002') {
            if (enc002.reflectionSmileState === 'settled_true') {
              return 'Na colher e no café, o sorriso forçado cedeu lugar ao seu rosto tranquilo sob luz suave.';
            }
            if (lightStudy002.contourClarity === 'obscured_by_darkness') {
              return 'A escuridão excessiva apagou o contraste na colher; é preciso luz baixa equilibrada para distinguir o reflexo.';
            }
            if (lightStudy002.anomalousElementClarity >= 0.72) {
              return 'Com a luz branca filtrada pelo pano, o reflexo anômalo na colher aparece nítido enquanto a sombra comum acompanha a orientação do metal.';
            }
            if (lightStudy002.anomalousElementClarity >= 0.35) {
              return 'O clarão branco diminui parcialmente e começa a revelar um contorno diferente na concha da colher.';
            }
            return 'A luz branca forte ofusca a concha da colher de prata e lava o reflexo sobre a mesa.';
          }
          if (episodeId === '003' && threeElement003) {
            const parts: string[] = [];
            if (threeElement003.corkState === 'removed') parts.push('Frasco destampado com névoa fria.');
            if (threeElement003.medoChalkIntensity > 0.45) parts.push('A palavra Medo recompõe-se na lousa.');
            if (threeElement003.cupCrackState === 'leaking_thread') parts.push('Uma gota de café escorre pela fissura da xícara.');
            if (threeElement003.cupCrackState === 'dry_crackled_empty') parts.push('A fissura estala seca na xícara vazia.');
            if (threeElement003.cupCrackState === 'leak_ceased') parts.push('O vazamento na porcelana cessou.');
            if (threeElement003.jarLabelVisible) parts.push('O frasco recebeu o rótulo Medo.');
            return parts.join(' ');
          }
          if (episodeId === '004') {
            if (world.encounter004.cupsCompared) {
              return 'As duas xícaras repousam em correspondência lado a lado, refletindo seu rosto habitual e o traço projetado.';
            }
            if (world.encounter004.reflectionPhase >= 2) {
              return 'O reflexo na segunda xícara aprofundou-se ao ser observado de perto.';
            }
            return '';
          }
          if (episodeId === '006') {
            const enc6 = world.encounter006;
            if (enc6.hairlineCrackHeard) {
              return 'A porcelana guarda uma trinca fina sem partir; o vinil silenciou e o reflexo no espelho relaxou.';
            }
            const cupTxt = enc6.cupInspected
              ? 'Xícara bicolor girada mostrando o fundo escuro.'
              : '';
            const mirTxt = enc6.mirrorInspected
              ? 'Espelho inclinado mostrando a tensão na mandíbula.'
              : '';
            return [cupTxt, mirTxt].filter(Boolean).join(' ');
          }
          if (episodeId === '012') {
            if (world.encounter012.flameStabilized) {
              return 'A xícara repousa diante da linha de sal e a chama firmou-se tranquila.';
            }
            if (world.encounter012.boundaryStage === 'resistance') {
              return 'A porcelana encontrou resistência firme diante da linha fina de sal.';
            }
            return '';
          }
          if (episodeId === '014') {
            const enc14 = world.encounter014;
            if (enc14.orientationDecision === 'intact_rim' || enc14.intactRimFound) {
              return 'A borda íntegra da xícara está voltada para você, com a marca antiga mantida à vista do outro lado.';
            }
            if (enc14.orientationDecision === 'mark_visible') {
              return 'A lasca na borda da xícara permanece voltada para você, sem ser escondida.';
            }
            if (enc14.orientationDecision === 'other_cup') {
              return 'Uma segunda xícara repousa à mesa ao lado da xícara lascada.';
            }
            return enc14.markExamined
              ? 'A lasca e a mancha discreta na borda da xícara foram examinadas sob a luz.'
              : 'A xícara antiga traz uma lasca visível na borda.';
          }
          if (episodeId === '015') {
            if (world.encounter015.cordCut) {
              return 'A corda de cânhamo está cortada em duas pontas soltas; a xícara desliza livremente.';
            }
            if (world.encounter015.pullTestedAgainstCord) {
              return 'A corda de cânhamo estica-se tensa entre a alça da xícara e a cadeira vazia.';
            }
            return '';
          }
          if (episodeId === '016') {
            const enc16 = world.encounter016;
            const viewLabel =
              enc16.descentView === 'cellar_steps'
                ? 'Nos degraus do porão.'
                : enc16.descentView === 'door_threshold'
                  ? 'Na soleira da porta do porão.'
                  : 'À mesa da cafeteria.';
            const beamParts = [viewLabel];
            if (enc16.lanternLit) beamParts.push('Lampião aceso.');
            if (enc16.stepsIlluminated) beamParts.push('Degraus de pedra iluminados.');
            if (enc16.shelfIlluminated) beamParts.push('Prateleira do porão iluminada.');
            return beamParts.join(' ');
          }
          return '';
        })()}
      </div>
    </section>
  );
};
