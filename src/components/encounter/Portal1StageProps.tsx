import React, { useEffect, useRef, useState } from 'react';
import { ASSETS, resolveArtSlot } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import { experienceClock } from '../../game/experienceClock';
import {
  advanceNapkinAdhesionAnchor005,
  computeNapkinTensionCreases005,
  evaluatePerspectiveStudy006,
  resolveSupportedObjectPosition,
  TabletopMaterialGesture,
} from '../../game/livingWorld';
import {
  CUP004_SECOND_CUP_DEFAULT_POS,
  CUP005_CHALK_SEGMENTS_PER_LINE,
} from '../../game/manipulationGrammar';
import { getPersistedChair009Position } from '../../game/materialObjects';
import {
  evaluateCup007SpatialState,
  Portal1MorningId,
} from '../../game/morningsPortal1';
import { ProgressiveHintTarget } from '../../game/progressiveHints';
import {
  CUP006_CRACK_GEOMETRY,
  evaluateCup004Correspondence,
  resolveContrastCup006RenderState,
  resolveContrastCupPerspective006,
  resolveCup005NapkinWearStage,
  resolveMirror006JawReveal,
  resolveMirrorPerspective006,
} from '../../game/progressiveHintsHelpers';
import { WorldState } from '../../game/types';
import {
  CUP_009_STAGE_GEOMETRY,
  DOOR_STAGE_RECT,
  getCup009EffectivePositions,
  mapCupToStageCoords,
  POUR_SEQUENCE_TIMINGS_MS,
  PourSequencePhase,
  PourServingGeometry,
} from './encounterStageAssets';
import { AnimatedPourStream } from './LivingBodeActor';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';

interface Portal1StagePropsProps {
  world: WorldState;
  episodeId: Portal1MorningId;
  paused?: boolean;
  stageScale?: number;
  isHallContemplation: boolean;
  isSippingAnim: boolean;
  onSipCup: () => void;
  onRefillCup: () => void;
  onInspectSecondCup004: () => void;
  onMoveSecondCup004?: (logicalX: number, logicalY: number) => void;
  onWipeStickySugar005: (arg?: number | { napkinPos: { x: number; y: number } }) => void;
  onEraseChalkLine005: () => void;
  onWipeChalkRegion005?: (line: 'minor' | 'main', segmentIndex: number) => void;
  onNoticeSmallNapkin005: () => void;
  onRotateContrastCup006: (deltaDeg: number) => void;
  onOrientMirror006: (deltaDeg: number) => void;
  onHoldWarmCup006: () => void;
  onToggleBlackLid007: () => void;
  onMoveBlackLid007?: (logicalX: number, logicalY: number) => void;
  onTouchRustyKey007: () => void;
  onUseKeyOnCellarDoor007?: () => void;
  onToggleSpatialZone007: () => void;
  onStepSpatialStage007?: (stage: 'table' | 'hall_mid' | 'cellar_threshold') => void;
  onScoopSugar008?: () => void;
  onStirCoffee008?: () => void;
  onLoadSugarOntoSpoon?: () => void;
  onUseSpoonOnCup?: () => void;
  onListenChairCreak009: () => void;
  onToggleDoorBehindChairFocus010: () => void;
  onMaterialGesture?: (gesture: TabletopMaterialGesture) => void;
  onDirectListenDoor010?: () => void;
  onDirectTapNapkin010?: () => void;
  isSilentPourAnimating009?: boolean;
  silentPourPhase009?: PourSequencePhase;
  silentPourFillProgress009?: number;
  silentPourGeometry009?: PourServingGeometry | null;
  activeHintTarget?: ProgressiveHintTarget | null;
  onObserveCellarDoorFromTable007?: () => void;
  onInterruptAssistedHint?: () => void;
  onFocusDetailTarget?: (targetId: string) => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

const AdultChairIllustration: React.FC<{
  slotSrc: string | null;
  alt: string;
  className?: string;
}> = ({ slotSrc, alt, className = 'w-full h-full' }) => {
  if (slotSrc) {
    return (
      <img
        src={slotSrc}
        alt={alt}
        className={`${className} object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.85)]`}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 180 280"
      aria-label={alt}
      className={`${className} drop-shadow-[0_18px_24px_rgba(0,0,0,0.85)]`}
    >
      {/* Adult dark oak dining chair — distinctly tall adult backrest, never the Small Chair */}
      <defs>
        <linearGradient id="adultChairWood" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#432E20" />
          <stop offset="55%" stopColor="#2A1C14" />
          <stop offset="100%" stopColor="#18100B" />
        </linearGradient>
      </defs>
      {/* Tall vertical posts */}
      <rect x="34" y="18" width="13" height="248" rx="3" fill="url(#adultChairWood)" stroke="#6B4D36" strokeOpacity="0.32" />
      <rect x="133" y="18" width="13" height="248" rx="3" fill="url(#adultChairWood)" stroke="#6B4D36" strokeOpacity="0.32" />
      {/* Curved adult backrest rails */}
      <path d="M40 26 Q90 12 140 26 L140 46 Q90 34 40 46 Z" fill="url(#adultChairWood)" stroke="#7B593D" strokeOpacity="0.35" />
      <rect x="44" y="72" width="92" height="12" rx="2" fill="#291B13" stroke="#6B4D36" strokeOpacity="0.25" />
      <rect x="44" y="106" width="92" height="10" rx="2" fill="#241710" stroke="#6B4D36" strokeOpacity="0.22" />
      {/* Vertical spindle splat */}
      <rect x="83" y="40" width="14" height="114" rx="2" fill="#2E1F16" stroke="#6B4D36" strokeOpacity="0.25" />
      {/* Solid adult seat */}
      <path d="M22 152 L158 152 L166 174 L14 174 Z" fill="#322117" stroke="#856244" strokeOpacity="0.35" />
      {/* Front legs & stretcher */}
      <rect x="24" y="174" width="12" height="96" rx="2" fill="#211610" />
      <rect x="144" y="174" width="12" height="96" rx="2" fill="#211610" />
      <rect x="34" y="218" width="112" height="7" rx="2" fill="#1C120D" />
    </svg>
  );
};

const SugarBowlIllustration: React.FC<{
  slotSrc: string | null;
  alt: string;
}> = ({ slotSrc, alt }) => {
  if (slotSrc) {
    return (
      <img
        src={slotSrc}
        alt={alt}
        className="w-full h-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.84)]"
      />
    );
  }
  return (
    <svg viewBox="0 0 110 92" aria-label={alt} className="w-full h-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.84)]">
      <ellipse cx="55" cy="79" rx="34" ry="8" fill="rgba(0,0,0,0.58)" />
      {/* Ceramic bowl body */}
      <path
        d="M24 38 C22 64, 34 77, 55 77 C76 77, 88 64, 86 38 Z"
        fill="#2C2824"
        stroke="#A4855E"
        strokeWidth="1.2"
        strokeOpacity="0.55"
      />
      {/* Brass lid & knob */}
      <ellipse cx="55" cy="38" rx="32" ry="9" fill="#8C6B43" stroke="#D5B278" strokeWidth="0.9" strokeOpacity="0.65" />
      <path d="M30 37 C38 24, 72 24, 80 37 Z" fill="#735634" stroke="#C8A26A" strokeWidth="0.8" strokeOpacity="0.55" />
      <circle cx="55" cy="22" r="5" fill="#B58E58" stroke="#E2C38B" strokeWidth="0.8" />
    </svg>
  );
};

export const Portal1StageProps: React.FC<Portal1StagePropsProps> = ({
  world,
  episodeId,
  paused = false,
  stageScale = 1,
  isHallContemplation,
  isSippingAnim,
  onSipCup,
  onRefillCup,
  onInspectSecondCup004,
  onMoveSecondCup004,
  onWipeStickySugar005,
  onEraseChalkLine005,
  onWipeChalkRegion005,
  onNoticeSmallNapkin005,
  onRotateContrastCup006,
  onOrientMirror006,
  onHoldWarmCup006,
  onToggleBlackLid007,
  onMoveBlackLid007,
  onTouchRustyKey007,
  onUseKeyOnCellarDoor007,
  onToggleSpatialZone007,
  onStepSpatialStage007,
  onScoopSugar008,
  onStirCoffee008,
  onLoadSugarOntoSpoon,
  onUseSpoonOnCup,
  onListenChairCreak009,
  onToggleDoorBehindChairFocus010,
  onMaterialGesture,
  onDirectListenDoor010,
  onDirectTapNapkin010,
  isSilentPourAnimating009 = false,
  silentPourPhase009,
  silentPourFillProgress009,
  silentPourGeometry009 = null,
  activeHintTarget = null,
  onObserveCellarDoorFromTable007,
  onInterruptAssistedHint,
  onFocusDetailTarget,
  onHandTargetChange,
}) => {
  // Visual groove-skip pulse synced directly to Cup 006 audio loop
  const [vinylGroovePulse, setVinylGroovePulse] = useState(false);
  // Dragging state for Cup 004 second cup, Cup 005 napkin (persistent resting position + adhesion anchor), Cup 007 lid & key-to-lock, Cup 008 sugar spoon
  const [isDraggingSecondCup004, setIsDraggingSecondCup004] = useState(false);
  const [isDraggingNapkin005, setIsDraggingNapkin005] = useState(false);
  const [napkinDragOffset, setNapkinDragOffset] = useState<{ x: number; y: number }>(() => {
    const pos = world.encounter005.napkinPos;
    if (!pos) return { x: 0, y: 0 };
    return {
      x: Math.max(-140, Math.min(220, Math.round((pos.x - 325) / 1.4))),
      y: Math.max(-120, Math.min(120, Math.round((pos.y - 480) / 1.4))),
    };
  });
  const [napkinGrabOffset005, setNapkinGrabOffset005] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [napkinAdhesionAnchor005, setNapkinAdhesionAnchor005] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingLid007, setIsDraggingLid007] = useState(false);
  const [keyDragOffset007, setKeyDragOffset007] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingKey007, setIsDraggingKey007] = useState(false);
  const [latchContactPhase007, setLatchContactPhase007] = useState<'idle' | 'contact' | 'recoil'>('idle');
  const latchRecoilActive007 = latchContactPhase007 !== 'idle';
  const latchRecoilCancelRef = useRef<(() => void) | null>(null);
  const latchRecoilStep2CancelRef = useRef<(() => void) | null>(null);
  const triggerLatchContact007 = () => {
    onInterruptAssistedHint?.();
    onUseKeyOnCellarDoor007?.();
    if (!world.muted) {
      cafeAudio.playMaterialTouch('silver');
    }
    if (!world.reducedMotion) {
      latchRecoilCancelRef.current?.();
      latchRecoilStep2CancelRef.current?.();
      setLatchContactPhase007('contact');
      latchRecoilCancelRef.current = experienceClock.setTimeout(() => {
        setLatchContactPhase007('recoil');
        latchRecoilStep2CancelRef.current = experienceClock.setTimeout(() => {
          setLatchContactPhase007('idle');
          latchRecoilStep2CancelRef.current = null;
        }, 310);
        latchRecoilCancelRef.current = null;
      }, 150);
    }
  };
  useEffect(() => {
    return () => {
      latchRecoilCancelRef.current?.();
      latchRecoilStep2CancelRef.current?.();
      latchRecoilCancelRef.current = null;
      latchRecoilStep2CancelRef.current = null;
    };
  }, []);
  const [sugarSpoonDragging008, setSugarSpoonDragging008] = useState(false);
  const [sugarSpoonOffset008, setSugarSpoonOffset008] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Sync Cup 005 napkin resting position cleanly if reset/reloaded, while NEVER snapping torn napkin back to {0,0} after user drop
  useEffect(() => {
    if (episodeId !== '005') return;
    if (world.encounter005.napkinState === 'torn_sticky') {
      setNapkinAdhesionAnchor005(null);
    }
    if (!isDraggingNapkin005 && !world.encounter005.napkinPos && world.encounter005.napkinState === 'intact' && (world.encounter005.sugarWipeProgress ?? 0) === 0) {
      setNapkinDragOffset({ x: 0, y: 0 });
    }
  }, [
    episodeId,
    isDraggingNapkin005,
    world.encounter005.napkinPos,
    world.encounter005.napkinState,
    world.encounter005.sugarWipeProgress,
  ]);

  // Report live physical hand contact target to MorningEncounterView (Items 1, 4, 10, 11, 23)
  // Item 23: Pausing NEVER detaches the player's hand — experienceClock freezes motion in place.
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (isHallContemplation) {
      onHandTargetChange(null);
      return;
    }
    if (episodeId === '005' && isDraggingNapkin005) {
      const strainVecX = napkinAdhesionAnchor005 ? napkinDragOffset.x - napkinAdhesionAnchor005.x : 0;
      const strainVecY = napkinAdhesionAnchor005 ? napkinDragOffset.y - napkinAdhesionAnchor005.y : 0;
      onHandTargetChange({
        x: 676 + 52 + napkinDragOffset.x,
        y: 620 + 39 + napkinDragOffset.y,
        objectKind: 'napkin',
        grabOffsetX: napkinGrabOffset005.x,
        grabOffsetY: napkinGrabOffset005.y,
        activeDrag: true,
        objectRotateDeg: Math.max(-14, Math.min(12, -3 - strainVecX * 0.14)),
        strainDx: Math.max(-4, Math.min(4, strainVecX * 0.08)),
        strainDy: Math.max(-4, Math.min(4, strainVecY * 0.08)),
      });
      return;
    }
    if (episodeId === '007' && isDraggingLid007) {
      const cup007 = world.tableObjects.xicara;
      const cupPos007 = mapCupToStageCoords(cup007.x, cup007.y);
      const lidLogical = resolveSupportedObjectPosition(
        world.encounter007.blackLidOnCup,
        cup007,
        world.encounter007.blackLidPos,
        { dx: -175, dy: 26 }
      );
      const lidStagePos = mapCupToStageCoords(lidLogical.x, lidLogical.y);
      const lidCenterX = world.encounter007.blackLidOnCup ? cupPos007.x : lidStagePos.x;
      const lidCenterY = world.encounter007.blackLidOnCup ? cupPos007.y - 43 : lidStagePos.y - 8;
      onHandTargetChange({
        x: lidCenterX + 4,
        y: lidCenterY,
        objectKind: 'black_lid',
        activeDrag: true,
      });
      return;
    }
    if (episodeId === '007' && (isDraggingKey007 || latchRecoilActive007)) {
      const rawKeyX =
        latchContactPhase007 === 'contact'
          ? 892
          : latchContactPhase007 === 'recoil'
            ? 952
            : 1086 + keyDragOffset007.x;
      const rawKeyY =
        latchContactPhase007 === 'contact'
          ? 448
          : latchContactPhase007 === 'recoil'
            ? 480
            : 538 + keyDragOffset007.y;
      const distToLock = Math.hypot(rawKeyX - 886, rawKeyY - 444);
      const nearLockTension = distToLock < 110 || latchRecoilActive007;
      onHandTargetChange({
        x: rawKeyX,
        y: rawKeyY,
        cupWidthPx: 158,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg:
          latchContactPhase007 === 'contact'
            ? -24
            : latchContactPhase007 === 'recoil'
              ? -16
              : nearLockTension
                ? -18
                : -10,
      });
      return;
    }
    if (episodeId === '008' && sugarSpoonDragging008) {
      onHandTargetChange({
        x: 664 + 62 + sugarSpoonOffset008.x + 16,
        y: 598 + 24 + sugarSpoonOffset008.y - 4,
        objectKind: 'spoon',
        activeDrag: true,
        objectRotateDeg: -14,
      });
      return;
    }
    onHandTargetChange(null);
  }, [
    onHandTargetChange,
    paused,
    isHallContemplation,
    episodeId,
    isDraggingNapkin005,
    napkinDragOffset.x,
    napkinDragOffset.y,
    isDraggingLid007,
    world.encounter007.blackLidOnCup,
    world.encounter007.blackLidPos,
    world.tableObjects.xicara.x,
    world.tableObjects.xicara.y,
    isDraggingKey007,
    latchContactPhase007,
    latchRecoilActive007,
    keyDragOffset007.x,
    keyDragOffset007.y,
    sugarSpoonDragging008,
    sugarSpoonOffset008.x,
    sugarSpoonOffset008.y,
  ]);

  useEffect(() => {
    setIsDraggingNapkin005(false);
    setNapkinDragOffset({ x: 0, y: 0 });
    return () => {
      onHandTargetChange?.(null);
    };
  }, [episodeId, onHandTargetChange]);
  const [stirRippleActive008, setStirRippleActive008] = useState(false);
  const [sugarDissolveActive008, setSugarDissolveActive008] = useState(false);
  // Staged visual release beat in Cup 006: hairline crack -> vinyl stops -> mirror softens (§27)
  const [releaseBeat006, setReleaseBeat006] = useState<'idle' | 'crack' | 'vinyl_stopped' | 'mirror_softened'>(
    () => (world.encounter006.hairlineCrackHeard ? 'mirror_softened' : 'idle')
  );

  const secondCupDrag004Ref = useRef<{
    startX: number;
    startY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);
  const napkinDragRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const chalkDragRef = useRef<{
    active: boolean;
    moved: boolean;
    lastKey: string | null;
  } | null>(null);
  const lidDragRef = useRef<{
    startX: number;
    startY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);
  const keyDragRef = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  const spoonDrag008Ref = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    loadedDuringDrag: boolean;
  } | null>(null);
  const prevStirCount008Ref = useRef<number>(world.encounter008.stirCount ?? 0);
  const prevSugarScoops008Ref = useRef<number>(world.encounter008.sugarScoopsAdded ?? 0);
  const prevCrackHeard006Ref = useRef<boolean>(world.encounter006.hairlineCrackHeard);

  useEffect(() => {
    if (episodeId !== '006') {
      setVinylGroovePulse(false);
      return;
    }
    let cancelTimer: (() => void) | null = null;
    const unsub = cafeAudio.subscribeVinylGrooveTick(() => {
      if (world.reducedMotion) return;
      setVinylGroovePulse(true);
      if (cancelTimer !== null) cancelTimer();
      cancelTimer = experienceClock.setTimeout(() => setVinylGroovePulse(false), 180);
    });
    return () => {
      unsub();
      if (cancelTimer !== null) cancelTimer();
    };
  }, [episodeId, world.reducedMotion]);

  // Brief 3-beat visual sequence on Cup 006 release: crack (0ms) -> vinyl halts (520ms) -> mirror softens (1050ms)
  useEffect(() => {
    const crackedNow = world.encounter006.hairlineCrackHeard;
    const wasCracked = prevCrackHeard006Ref.current;
    prevCrackHeard006Ref.current = crackedNow;

    if (episodeId !== '006') {
      setReleaseBeat006(crackedNow ? 'mirror_softened' : 'idle');
      return;
    }
    if (!crackedNow) {
      setReleaseBeat006('idle');
      return;
    }
    if (wasCracked || world.reducedMotion) {
      setReleaseBeat006('mirror_softened');
      return;
    }

    setReleaseBeat006('crack');
    const cancelVinyl = experienceClock.setTimeout(() => setReleaseBeat006('vinyl_stopped'), 520);
    const cancelMirror = experienceClock.setTimeout(() => setReleaseBeat006('mirror_softened'), 1050);
    return () => {
      cancelVinyl();
      cancelMirror();
    };
  }, [episodeId, world.encounter006.hairlineCrackHeard, world.reducedMotion]);

  useEffect(() => {
    const nextStir = world.encounter008.stirCount ?? 0;
    if (episodeId === '008' && nextStir > prevStirCount008Ref.current) {
      prevStirCount008Ref.current = nextStir;
      if (!world.reducedMotion) {
        setStirRippleActive008(true);
        return experienceClock.setTimeout(() => setStirRippleActive008(false), 1150);
      }
    }
    prevStirCount008Ref.current = nextStir;
  }, [episodeId, world.encounter008.stirCount, world.reducedMotion]);

  useEffect(() => {
    const nextScoops = world.encounter008.sugarScoopsAdded ?? 0;
    if (episodeId === '008' && nextScoops > prevSugarScoops008Ref.current) {
      prevSugarScoops008Ref.current = nextScoops;
      if (!world.reducedMotion) {
        setSugarDissolveActive008(true);
        return experienceClock.setTimeout(() => setSugarDissolveActive008(false), 1350);
      }
    }
    prevSugarScoops008Ref.current = nextScoops;
  }, [episodeId, world.encounter008.sugarScoopsAdded, world.reducedMotion]);

  if (isHallContemplation) return null;

  const cup = world.tableObjects.xicara;

  // =========================================================================
  // XÍCARA 004 — A SOMBRA NO OUTRO
  // =========================================================================
  if (episodeId === '004') {
    const enc004 = world.encounter004;
    const chairPlate = resolveArtSlot('cadeiraAdulta004');
    const secondCupPlate = resolveArtSlot('segundaXicara004');
    const visualCatStage = enc004.catTrajectoryPhase ?? enc004.catState;
    const catStateSrc =
      visualCatStage === 'entering' ||
      visualCatStage === 'approaching_saucer' ||
      visualCatStage === 'leaving_saucer'
        ? ASSETS.gatoPretoAndando004
        : visualCatStage === 'sniffing_saucer'
          ? ASSETS.gatoPretoFarejando004
          : ASSETS.gatoPretoRepousando004;
    const catPoseLayout =
      visualCatStage === 'entering'
        ? { left: '1268px', top: '496px', width: '170px', height: '108px', flipX: false }
        : visualCatStage === 'approaching_saucer'
          ? { left: '1176px', top: '506px', width: '174px', height: '112px', flipX: false }
          : visualCatStage === 'sniffing_saucer'
            ? { left: '1088px', top: '518px', width: '174px', height: '112px', flipX: false }
            : visualCatStage === 'leaving_saucer'
              ? { left: '1142px', top: '548px', width: '166px', height: '106px', flipX: true }
              : { left: '1172px', top: '578px', width: '154px', height: '96px', flipX: false };

    const secondPos = enc004.secondCupPos ?? CUP004_SECOND_CUP_DEFAULT_POS;
    const secondStageCenter = mapCupToStageCoords(secondPos.x, secondPos.y);
    const secondStageLeft = secondStageCenter.x - 76;
    const secondStageTop = secondStageCenter.y - 62;

    const reflectionPortraitSrc =
      enc004.reflectionPhase === 1
        ? ASSETS.reflexo004Rosto1
        : enc004.reflectionPhase === 2
          ? ASSETS.reflexo004Rosto2
          : enc004.reflectionPhase >= 3
            ? ASSETS.reflexo004TracoProprio
            : null;

    const correspondence004 = evaluateCup004Correspondence(world);
    const showCorrespondence004 =
      correspondence004.canRevealFamiliarTrace && correspondence004.correspondenceStrength > 0.15;
    const reflectionPhaseLabel =
      enc004.reflectionPhase === 1
        ? 'Reflexo: rosto estranho (desprezo)'
        : enc004.reflectionPhase === 2
          ? 'Reflexo: rosto estranho (inveja)'
          : enc004.reflectionPhase === 3
            ? showCorrespondence004
              ? 'Reflexo: o mesmo traço nas duas xícaras'
              : 'Reflexo: o próprio traço no escuro'
            : 'Segunda xícara';
    const hintSecondCup004 =
      activeHintTarget === 'second_cup_004' || activeHintTarget === 'cup_pair_004';

    return (
      <>
        {/* Adult empty carved oak chair on right side of the table */}
        <div
          data-testid="adult-chair-004"
          data-art-slot="cadeiraAdulta004"
          className="pointer-events-none absolute left-[1210px] top-[386px] w-[184px] h-[274px] z-[13] opacity-95"
        >
          <AdultChairIllustration
            slotSrc={chairPlate}
            alt="Cadeira vazia adulta diante da segunda xícara"
          />
        </div>

        {/* Second cup + saucer with drops & painterly face reflections — freely draggable & clickable (§5) */}
        <button
          type="button"
          data-testid="second-cup-004"
          data-art-slot="segundaXicara004"
          data-reflection-phase={enc004.reflectionPhase}
          data-saucer-drops={enc004.saucerDropsPoured ? 'true' : 'false'}
          data-cup2-x={Math.round(secondPos.x)}
          data-cup2-y={Math.round(secondPos.y)}
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (!onMoveSecondCup004) return;
            secondCupDrag004Ref.current = {
              startX: e.clientX,
              startY: e.clientY,
              origLogicalX: secondPos.x,
              origLogicalY: secondPos.y,
              moved: false,
            };
            setIsDraggingSecondCup004(true);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }}
          onPointerMove={(e) => {
            const drag = secondCupDrag004Ref.current;
            if (!drag || e.buttons === 0 || !onMoveSecondCup004) return;
            const dxPx = e.clientX - drag.startX;
            const dyPx = e.clientY - drag.startY;
            if (Math.hypot(dxPx, dyPx) > 8) drag.moved = true;
            if (!drag.moved) return;
            const dxStage = dxPx / Math.max(0.25, stageScale);
            const dyStage = dyPx / Math.max(0.25, stageScale);
            const nextX = Math.max(190, Math.min(840, Math.round(drag.origLogicalX + dxStage / 0.51)));
            const nextY = Math.max(250, Math.min(545, Math.round(drag.origLogicalY + dyStage / 0.152)));
            onMoveSecondCup004(nextX, nextY);
          }}
          onPointerUp={(e) => {
            const drag = secondCupDrag004Ref.current;
            secondCupDrag004Ref.current = null;
            setIsDraggingSecondCup004(false);
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            if (drag?.moved) {
              e.currentTarget.dataset.dragged = '1';
            }
          }}
          onPointerCancel={() => {
            secondCupDrag004Ref.current = null;
            setIsDraggingSecondCup004(false);
          }}
          onClick={(e) => {
            if (e.currentTarget.dataset.dragged === '1') {
              e.currentTarget.dataset.dragged = '0';
              return;
            }
            onInspectSecondCup004();
          }}
          title="Observar ou aproximar a segunda xícara diante da cadeira vazia"
          className={`group absolute w-[152px] h-[124px] touch-none select-none focus-visible:outline-2 rounded-sm z-[22] ${
            isDraggingSecondCup004 ? 'cursor-grabbing' : 'cursor-grab'
          } ${hintSecondCup004 ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.38)]' : ''}`}
          style={{
            left: `${secondStageLeft}px`,
            top: `${secondStageTop}px`,
            transition: isDraggingSecondCup004 ? 'none' : 'left 320ms ease-out, top 320ms ease-out',
          }}
        >
          <img
            src={secondCupPlate ?? ASSETS.xicara}
            alt="Segunda xícara de café diante da cadeira vazia"
            draggable={false}
            className="w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] brightness-[0.9] transition-transform duration-300 group-hover:scale-105"
          />
          {/* Drops poured in the saucer for the cat */}
          {enc004.saucerDropsPoured && (
            <svg
              data-testid="saucer-drops-004"
              viewBox="0 0 152 124"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <ellipse cx="108" cy="88" rx="14" ry="4.8" fill="#2A150B" opacity="0.9" />
              <ellipse cx="121" cy="92" rx="6.5" ry="2.4" fill="#3C2012" opacity="0.84" />
            </svg>
          )}
          {/* Painterly portrait reflections rendered directly inside the dark coffee meniscus */}
          {reflectionPortraitSrc && (
            <svg
              data-testid="second-cup-reflection-004"
              data-phase={enc004.reflectionPhase}
              data-correspondence-strength={correspondence004.correspondenceStrength.toFixed(2)}
              viewBox="0 0 152 124"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <clipPath id="secondCupMeniscus004">
                  <ellipse cx="74" cy="36" rx="26" ry="9.5" />
                </clipPath>
              </defs>
              <g clipPath="url(#secondCupMeniscus004)">
                {correspondence004.canRevealFamiliarTrace ? (
                  <>
                    {/* Residual strange face recedes as the two cups draw near and correspondence emerges */}
                    <image
                      href={ASSETS.reflexo004Rosto2}
                      x="48"
                      y="15"
                      width="54"
                      height="44"
                      preserveAspectRatio="xMidYMid slice"
                      opacity={Number(Math.max(0.08, (1 - correspondence004.correspondenceStrength) * 0.72).toFixed(2))}
                      style={{
                        filter: 'sepia(0.24) contrast(1.08) brightness(0.84)',
                        transition: isDraggingSecondCup004 ? 'none' : 'opacity 360ms ease-out',
                      }}
                    />
                    {/* Familiar trace clarifies inside the dark coffee surface in direct proportion to live proximity */}
                    <image
                      href={ASSETS.reflexo004TracoProprio}
                      x="44"
                      y="16"
                      width="60"
                      height="48"
                      preserveAspectRatio="xMidYMid slice"
                      opacity={Number((0.28 + correspondence004.correspondenceStrength * 0.66).toFixed(2))}
                      style={{
                        filter: `sepia(0.18) contrast(${(1.04 + correspondence004.correspondenceStrength * 0.14).toFixed(2)}) brightness(${(0.82 + correspondence004.correspondenceStrength * 0.14).toFixed(2)})`,
                        transition: isDraggingSecondCup004 ? 'none' : 'opacity 360ms ease-out, filter 360ms ease-out',
                      }}
                    />
                    <ellipse
                      cx="74"
                      cy="36"
                      rx="23"
                      ry="7.8"
                      fill={`rgba(218,176,112,${(correspondence004.correspondenceStrength * 0.14).toFixed(3)})`}
                      style={{
                        transition: isDraggingSecondCup004 ? 'none' : 'fill 360ms ease-out',
                      }}
                    />
                  </>
                ) : (
                  <image
                    href={reflectionPortraitSrc}
                    x="48"
                    y="15"
                    width="54"
                    height="44"
                    preserveAspectRatio="xMidYMid slice"
                    opacity="0.86"
                    style={{
                      filter:
                        enc004.reflectionPhase === 1
                          ? 'contrast(1.15) brightness(0.86) saturate(0.74)'
                          : 'sepia(0.24) contrast(1.1) brightness(0.88)',
                    }}
                  />
                )}
                <ellipse
                  cx="74"
                  cy="36"
                  rx="26"
                  ry="9.5"
                  fill="none"
                  stroke={
                    correspondence004.canRevealFamiliarTrace
                      ? `rgba(216,181,121,${(0.18 + correspondence004.correspondenceStrength * 0.42).toFixed(2)})`
                      : 'rgba(216,181,121,0.2)'
                  }
                  strokeWidth="1"
                />
              </g>
            </svg>
          )}
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
            {reflectionPhaseLabel}
          </span>
        </button>

        {/* Autonomous 5-stage painterly black cat trajectory (§8) */}
        {enc004.catState !== 'absent' && (
          <div
            data-testid="black-cat-004"
            data-art-slot="gatoPreto004"
            data-cat-state={enc004.catState}
            data-cat-trajectory={visualCatStage}
            className="pointer-events-none absolute z-[23] transition-all duration-1000 ease-out"
            style={{
              left: catPoseLayout.left,
              top: catPoseLayout.top,
              width: catPoseLayout.width,
              height: catPoseLayout.height,
            }}
          >
            <img
              src={catStateSrc}
              alt={
                visualCatStage === 'entering'
                  ? 'Gato preto entrando em silêncio perto da cadeira'
                  : visualCatStage === 'approaching_saucer'
                    ? 'Gato preto se aproximando do pires'
                    : visualCatStage === 'sniffing_saucer'
                      ? 'Gato preto farejando as gotas de café no pires'
                      : visualCatStage === 'leaving_saucer'
                        ? 'Gato preto se afastando do pires sem beber'
                        : 'Gato preto enroscado em repouso sob a mesa'
              }
              style={{
                transform: catPoseLayout.flipX ? 'scaleX(-1)' : 'none',
              }}
              className="w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.92)] transition-transform duration-700"
            />
          </div>
        )}
      </>
    );
  }

  // =========================================================================
  // XÍCARA 005 — A BONDADE COMO MÁSCARA
  // =========================================================================
  if (episodeId === '005') {
    const enc005 = world.encounter005;
    const sugarPlate = resolveArtSlot('acucarDerramado005');
    const napkinPlate = resolveArtSlot('guardanapoMesa005');
    const smallNapkinPlate = resolveArtSlot('guardanapoPequenoMesaBaixa005');
    const sugarBowlPlate = resolveArtSlot('acucareiro008');

    return (
      <>
        {/* 2-line Slate Chalkboard on back wall: region-masked felt wiping in strict literary order (§6) */}
        {(() => {
          const minorMask =
            enc005.chalkMaskMinor ??
            Array.from(
              { length: CUP005_CHALK_SEGMENTS_PER_LINE },
              () => enc005.chalkStage !== 'full_inscription'
            );
          const mainMask =
            enc005.chalkMaskMain ??
            Array.from(
              { length: CUP005_CHALK_SEGMENTS_PER_LINE },
              () => enc005.chalkStage === 'erased'
            );
          const mainPieces = ['S', 'i', 'm', '.', '', ''];
          const minorPieces = ['mesmo ', 'quando ', 'queria ', 'dizer ', 'não', '.'];
          const handleChalkPointer = (e: React.PointerEvent<HTMLButtonElement>) => {
            if (!onWipeChalkRegion005) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const relY = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / Math.max(1, rect.height)));
            const segIdx = Math.floor(relX * CUP005_CHALK_SEGMENTS_PER_LINE);
            const targetLine: 'minor' | 'main' = relY >= 0.52 ? 'minor' : 'main';
            const key = `${targetLine}:${segIdx}`;
            if (chalkDragRef.current && chalkDragRef.current.lastKey !== key) {
              chalkDragRef.current.lastKey = key;
              chalkDragRef.current.moved = true;
              onWipeChalkRegion005(targetLine, segIdx);
            }
          };
          const erasedMinorCount = minorMask.filter(Boolean).length;
          const erasedMainCount = mainMask.filter(Boolean).length;
          return (
            <button
              type="button"
              data-testid="chalkboard-005"
              data-chalk-stage={enc005.chalkStage}
              data-minor-erased-segments={erasedMinorCount}
              data-main-erased-segments={erasedMainCount}
              onPointerDown={(e) => {
                onInterruptAssistedHint?.();
                chalkDragRef.current = { active: true, moved: false, lastKey: null };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                if (paused || !chalkDragRef.current?.active || e.buttons === 0) return;
                handleChalkPointer(e);
              }}
              onPointerUp={(e) => {
                const drag = chalkDragRef.current;
                chalkDragRef.current = null;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                if (paused) return;
                if (drag?.moved) {
                  e.currentTarget.dataset.wiped = '1';
                }
              }}
              onPointerCancel={() => {
                chalkDragRef.current = null;
              }}
              onClick={(e) => {
                if (e.currentTarget.dataset.wiped === '1') {
                  e.currentTarget.dataset.wiped = '0';
                  return;
                }
                onEraseChalkLine005();
              }}
              title={
                enc005.chalkStage === 'erased'
                  ? 'Quadro apagado na parede'
                  : enc005.chalkStage === 'full_inscription'
                    ? 'Passe o feltro sobre a linha menor ou clique para apagar em ordem'
                    : 'Passe o feltro sobre o “Sim.” ou clique para apagar'
              }
              className="group absolute left-[1012px] top-[198px] w-[198px] h-[168px] px-4 py-3 bg-[#15181C]/92 border-2 border-[#4C3929] rounded-[2px] shadow-[0_14px_30px_rgba(0,0,0,0.82)] flex flex-col items-center justify-center text-center cursor-grab active:cursor-grabbing touch-none select-none z-[14]"
            >
              {enc005.chalkStage === 'erased' ? (
                <span className="font-serif-editorial italic text-[11px] text-[#9BA3AC]/45 tracking-[0.14em]">
                  pó leve de giz
                </span>
              ) : (
                <>
                  <span className="font-serif-editorial text-[34px] leading-none text-[#EFE6D6] tracking-[0.06em] drop-shadow-[0_0_6px_rgba(240,232,216,0.3)] inline-flex items-baseline">
                    {mainPieces.map((ch, idx) => (
                      <span
                        key={`main-${idx}`}
                        className="transition-opacity duration-300"
                        style={{ opacity: mainMask[idx] ? 0.1 : 1 }}
                      >
                        {ch}
                      </span>
                    ))}
                  </span>
                  {enc005.chalkStage === 'minor_erased' ? (
                    <span className="mt-2.5 w-28 h-2 rounded-full bg-[#C8CFD6]/14 blur-[2px]" />
                  ) : (
                    <span className="mt-2 block text-center font-serif-editorial italic text-[13px] leading-snug text-[#D6CBB8]/88">
                      {minorPieces.map((piece, idx) => (
                        <span
                          key={`minor-${idx}`}
                          className="transition-opacity duration-300"
                          style={{ opacity: minorMask[idx] ? 0.12 : 1 }}
                        >
                          {piece}
                        </span>
                      ))}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })()}

        {/* Discreet distant small folded napkin on far-right background ledge — ZERO quest marker/badge! */}
        <button
          type="button"
          data-testid="small-napkin-005"
          data-art-slot="guardanapoPequenoMesaBaixa005"
          data-noticed={enc005.smallNapkinNoticed ? 'true' : 'false'}
          onClick={onNoticeSmallNapkin005}
          aria-label="Pequeno guardanapo dobrado sobre a mesa baixa ao fundo"
          title="Pequeno guardanapo dobrado sobre a mesa baixa"
          className="absolute left-[1192px] top-[562px] w-[42px] h-[28px] cursor-pointer focus-visible:outline-2 rounded-[1px] z-[11] opacity-70 hover:opacity-95 transition-opacity"
        >
          {smallNapkinPlate ? (
            <img src={smallNapkinPlate} alt="Pequeno guardanapo dobrado" className="w-full h-full object-contain" />
          ) : (
            <svg viewBox="0 0 42 28" className="w-full h-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)]">
              <path d="M6 16 L24 8 L37 15 L19 23 Z" fill="#D5CBB8" opacity="0.68" stroke="#8C806E" strokeWidth="0.6" />
            </svg>
          )}
        </button>

        {/* Sticky Spilled Sugar on oak tabletop — continuous visual mass morph from dry crystals to spreading amber smear */}
        {(() => {
          const wipeProg = enc005.napkinState === 'torn_sticky' ? 1 : enc005.sugarWipeProgress ?? 0;
          const smeared = enc005.sugarMessState === 'spread_sticky' || wipeProg > 0.08;
          const dryOpacity = Math.max(0, Math.min(1, 1 - wipeProg * 1.25));
          const smearOpacity = Math.max(0, Math.min(1, wipeProg * 1.15));
          return (
            <button
              type="button"
              data-testid="sticky-sugar-005"
              data-art-slot="acucarDerramado005"
              data-sugar-state={enc005.sugarMessState}
              data-wipe-progress={wipeProg.toFixed(2)}
              onClick={() => {
                onInterruptAssistedHint?.();
                onWipeStickySugar005(1);
              }}
              title={
                smeared
                  ? 'Mancha de açúcar espalhada e pegajosa'
                  : 'Arraste o guardanapo sobre o açúcar ou clique para tentar limpar'
              }
              className="group absolute left-[768px] top-[612px] w-[184px] h-[102px] cursor-pointer focus-visible:outline-2 rounded-sm z-[22]"
            >
              {sugarPlate ? (
                <img src={sugarPlate} alt="Açúcar derramado sobre a mesa" className="w-full h-full object-contain" />
              ) : (
                <svg viewBox="0 0 184 102" className="w-full h-full">
                  <defs>
                    <radialGradient id="stickyGlaze005" cx="50%" cy="52%" r="52%">
                      <stop offset="0%" stopColor="rgba(166,118,66,0.46)" />
                      <stop offset="58%" stopColor="rgba(132,92,50,0.30)" />
                      <stop offset="100%" stopColor="rgba(132,92,50,0)" />
                    </radialGradient>
                    <radialGradient id="drySugarMound005" cx="46%" cy="46%" r="52%">
                      <stop offset="0%" stopColor="rgba(255,248,236,0.92)" />
                      <stop offset="62%" stopColor="rgba(232,220,200,0.52)" />
                      <stop offset="100%" stopColor="rgba(218,200,174,0)" />
                    </radialGradient>
                  </defs>
                  {/* Spreading amber sticky trail grows continuously from beneath the crystal mound */}
                  {smearOpacity > 0.01 && (
                    <g opacity={Number(smearOpacity.toFixed(2))}>
                      <ellipse cx="92" cy="54" rx={48 + wipeProg * 34} ry={19 + wipeProg * 13} fill="url(#stickyGlaze005)" />
                      <path
                        d="M22 52 C48 34, 126 32, 164 56 C140 76, 56 78, 22 52 Z"
                        fill={`rgba(148,104,58,${(0.16 + wipeProg * 0.18).toFixed(2)})`}
                        stroke="rgba(226,196,154,0.28)"
                        strokeWidth="1"
                      />
                      <path
                        d="M36 47 C72 41, 114 43, 148 55"
                        fill="none"
                        stroke="rgba(248,236,214,0.34)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M46 61 C82 65, 118 63, 152 57"
                        fill="none"
                        stroke="rgba(112,72,38,0.42)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <circle cx="38" cy="52" r="1.9" fill="#EFE2CE" opacity="0.68" />
                      <circle cx="56" cy="43" r="1.6" fill="#FAF0DF" opacity="0.62" />
                      <circle cx="68" cy="63" r="2.1" fill="#E8D6BC" opacity="0.64" />
                      <circle cx="88" cy="49" r="1.8" fill="#FFF7E8" opacity="0.72" />
                      <circle cx="110" cy="44" r="2.2" fill="#EFE2CE" opacity="0.58" />
                      <circle cx="132" cy="59" r="1.8" fill="#E8D6BC" opacity="0.6" />
                    </g>
                  )}
                  {/* Dry sugar crystal mound thins smoothly instead of vanishing abruptly */}
                  {dryOpacity > 0.02 && (
                    <g opacity={Number(dryOpacity.toFixed(2))}>
                      <ellipse cx="92" cy="56" rx={44 - wipeProg * 10} ry={18 - wipeProg * 4} fill="url(#drySugarMound005)" />
                      <ellipse cx="92" cy="56" rx={28 - wipeProg * 8} ry={11 - wipeProg * 3} fill="rgba(255,250,240,0.58)" />
                      <circle cx="72" cy="55" r="2.2" fill="#FFFDF7" opacity="0.92" />
                      <circle cx="80" cy="50" r="2.6" fill="#FAF3E6" opacity="0.95" />
                      <circle cx="90" cy="56" r="3.0" fill="#FFFDF8" opacity="0.94" />
                      <circle cx="100" cy="51" r="2.4" fill="#FAF3E6" opacity="0.92" />
                      <circle cx="108" cy="58" r="2.1" fill="#F5EBDA" opacity="0.86" />
                      <circle cx="85" cy="61" r="2.0" fill="#FFFDF7" opacity="0.88" />
                    </g>
                  )}
                  {/* Adhered torn paper scrap left stuck to the oak sticky sugar patch after ripping (Item 14) */}
                  {enc005.napkinState === 'torn_sticky' && (
                    <g data-testid="torn-napkin-scrap-005" opacity="0.94">
                      <path
                        d="M78 44 L106 41 L113 48 L109 53 L114 58 L97 64 L85 61 L74 56 L79 50 Z"
                        fill="#ECE0C9"
                        stroke="rgba(128,96,62,0.52)"
                        strokeWidth="1.1"
                      />
                      <path
                        d="M84 48 C92 47, 100 49, 106 54"
                        fill="none"
                        stroke="rgba(146,102,58,0.42)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <path
                        d="M80 54 L94 59 L104 56"
                        fill="none"
                        stroke="rgba(186,154,114,0.45)"
                        strokeWidth="1.1"
                      />
                    </g>
                  )}
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                {smeared ? 'Mancha pegajosa espalhada' : 'Açúcar derramado'}
              </span>
            </button>
          );
        })()}

        {/* Draggable paper napkin — continuous distance accumulation, directional adhesion resistance, live mid-drag tear & persistent drop resting spot (Part III — Items 9, 10, 11) */}
        {(() => {
          const isTornNow = enc005.napkinState === 'torn_sticky';
          const isAdheredNow = !isTornNow && isDraggingNapkin005 && Boolean(napkinAdhesionAnchor005);
          // True vector difference between pulled hand edge and adhered stain anchor
          const pullDx = isAdheredNow && napkinAdhesionAnchor005 ? napkinDragOffset.x - napkinAdhesionAnchor005.x : 0;
          const pullDy = isAdheredNow && napkinAdhesionAnchor005 ? napkinDragOffset.y - napkinAdhesionAnchor005.y : 0;
          const pullMag = Math.hypot(pullDx, pullDy);
          const adhesionTension = isAdheredNow ? Math.min(1, pullMag / 68 + (enc005.sugarWipeProgress ?? 0) * 0.35) : 0;
          // Directional stretch/shear in whatever direction the player pulls against the sticky patch
          const visualShiftX = isAdheredNow && napkinAdhesionAnchor005
            ? napkinAdhesionAnchor005.x + pullDx * 0.74
            : napkinDragOffset.x;
          const visualShiftY = isAdheredNow && napkinAdhesionAnchor005
            ? napkinAdhesionAnchor005.y + pullDy * 0.74
            : napkinDragOffset.y;
          const scaleX = 1 + Math.min(0.22, Math.abs(pullDx) * 0.0028 + adhesionTension * 0.07);
          const scaleY = 1 + Math.min(0.16, Math.abs(pullDy) * 0.0024);
          const skewXDeg = Math.max(-13, Math.min(13, -pullDx * 0.14));
          const rotDeg = Math.max(-9, Math.min(9, pullDy * 0.1));
          const tensionCreases005 = computeNapkinTensionCreases005(pullDx, pullDy, adhesionTension);

          return (
            <>
              <button
                type="button"
                data-testid="napkin-005"
                data-art-slot="guardanapoMesa005"
                data-napkin-state={enc005.napkinState}
                data-adhesion-tension={adhesionTension.toFixed(2)}
                data-napkin-offset-x={Math.round(napkinDragOffset.x)}
                data-napkin-offset-y={Math.round(napkinDragOffset.y)}
                onPointerDown={(e) => {
                  onInterruptAssistedHint?.();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const grabDx = Math.max(
                    -32,
                    Math.min(32, (e.clientX - (rect.left + rect.width / 2)) / Math.max(0.25, stageScale))
                  );
                  const grabDy = Math.max(
                    -24,
                    Math.min(24, (e.clientY - (rect.top + rect.height / 2)) / Math.max(0.25, stageScale))
                  );
                  setNapkinGrabOffset005({ x: Math.round(grabDx), y: Math.round(grabDy) });
                  napkinDragRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    originOffsetX: napkinDragOffset.x,
                    originOffsetY: napkinDragOffset.y,
                    lastClientX: e.clientX,
                    lastClientY: e.clientY,
                    lastEventAtMs: experienceClock.nowMs(),
                    accumStageDist: 0,
                    moved: false,
                  } as typeof napkinDragRef.current & {
                    originOffsetX: number;
                    originOffsetY: number;
                    lastClientX: number;
                    lastClientY: number;
                    lastEventAtMs: number;
                    accumStageDist: number;
                  };
                  setIsDraggingNapkin005(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                }}
                onPointerMove={(e) => {
                  const drag = napkinDragRef.current as
                    | ({
                        startX: number;
                        startY: number;
                        originOffsetX?: number;
                        originOffsetY?: number;
                        lastClientX?: number;
                        lastClientY?: number;
                        lastEventAtMs?: number;
                        accumStageDist?: number;
                        moved: boolean;
                      })
                    | null;
                  if (paused || !drag || e.buttons === 0) return;
                  const scale = Math.max(0.25, stageScale);
                  const stepStageDist =
                    Math.hypot(
                      e.clientX - (drag.lastClientX ?? drag.startX),
                      e.clientY - (drag.lastClientY ?? drag.startY)
                    ) / scale;
                  const nowMs = experienceClock.nowMs();
                  const dtMs = Math.max(0, nowMs - (drag.lastEventAtMs ?? nowMs));
                  drag.lastClientX = e.clientX;
                  drag.lastClientY = e.clientY;
                  drag.lastEventAtMs = nowMs;
                  drag.accumStageDist = (drag.accumStageDist ?? 0) + stepStageDist;

                  const dx = (e.clientX - drag.startX) / scale;
                  const dy = (e.clientY - drag.startY) / scale;
                  if (Math.hypot(dx, dy) > 5) {
                    drag.moved = true;
                  }
                  if (!drag.moved) return;

                  const clampedX = Math.max(-140, Math.min(240, (drag.originOffsetX ?? 0) + dx));
                  const clampedY = Math.max(-120, Math.min(120, (drag.originOffsetY ?? 0) + dy));
                  setNapkinDragOffset({ x: clampedX, y: clampedY });

                  // Part V — Item 16: Advance sugar-adhered region by actual displacement & elapsed time
                  // rather than per-event fraction so high-Hz and low-Hz devices feel identical.
                  const overSugarZone = clampedX > 46 && clampedX < 235 && Math.abs(clampedY) < 92;
                  if (!isTornNow && overSugarZone) {
                    setNapkinAdhesionAnchor005((prev) =>
                      advanceNapkinAdhesionAnchor005(
                        prev,
                        { x: clampedX, y: clampedY },
                        stepStageDist,
                        dtMs
                      )
                    );
                  } else {
                    setNapkinAdhesionAnchor005(null);
                  }

                  // Part III — Item 9: Flush accumulated continuous movement without discarding tiny sub-5px pointer events!
                  if ((drag.accumStageDist ?? 0) >= 2.2) {
                    drag.accumStageDist = 0;
                    const logicalNapkinX = Math.round(325 + clampedX * 1.4);
                    const logicalNapkinY = Math.round(480 + clampedY * 1.4);
                    onWipeStickySugar005({ napkinPos: { x: logicalNapkinX, y: logicalNapkinY } });
                  }
                }}
                onPointerUp={(e) => {
                  const drag = napkinDragRef.current as
                    | ({
                        accumStageDist?: number;
                        moved: boolean;
                      })
                    | null;
                  napkinDragRef.current = null;
                  setIsDraggingNapkin005(false);
                  setNapkinAdhesionAnchor005(null);
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  if (paused) return;
                  // Flush any tiny final motion tail before release so final position & wear match pointer end
                  if (drag?.moved && (drag.accumStageDist ?? 0) > 0.4) {
                    const logicalNapkinX = Math.round(325 + napkinDragOffset.x * 1.4);
                    const logicalNapkinY = Math.round(480 + napkinDragOffset.y * 1.4);
                    onWipeStickySugar005({ napkinPos: { x: logicalNapkinX, y: logicalNapkinY } });
                  }
                  // Part III — Item 11: NEVER snap napkin back to {0,0} on release — keep where dropped!
                  if (drag?.moved) {
                    e.currentTarget.dataset.dragged = '1';
                  }
                }}
                onPointerCancel={() => {
                  napkinDragRef.current = null;
                  setIsDraggingNapkin005(false);
                  setNapkinAdhesionAnchor005(null);
                }}
                onClick={(e) => {
                  if (e.currentTarget.dataset.dragged === '1') {
                    e.currentTarget.dataset.dragged = '0';
                    return;
                  }
                  // Accessible click fallback: gently shifts torn napkin piece slightly beside the sticky scrap
                  if (enc005.napkinState !== 'torn_sticky') {
                    setNapkinDragOffset({ x: 34, y: 12 });
                  }
                  onWipeStickySugar005(1);
                }}
                title={
                  enc005.napkinState === 'torn_sticky'
                    ? 'Pedaço rasgado do guardanapo sobre a madeira'
                    : 'Arrastar o guardanapo sobre o açúcar derramado ou clicar'
                }
                className="group absolute left-[676px] top-[620px] w-[104px] h-[78px] cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-2 rounded-sm z-[23]"
                style={{
                  transform: `translate(${visualShiftX.toFixed(1)}px, ${visualShiftY.toFixed(1)}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) skewX(${skewXDeg.toFixed(1)}deg) rotate(${rotDeg.toFixed(1)}deg)`,
                  transition: isDraggingNapkin005 ? 'none' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
        {(() => {
          const wipeProg005 = enc005.sugarWipeProgress ?? 0;
          const napkinWearStage = resolveCup005NapkinWearStage(wipeProg005, enc005.napkinState);
          const isTorn005 = napkinWearStage === 'torn';
          return (
            <div
              data-napkin-wear={napkinWearStage}
              className="relative w-full h-full"
            >
              {napkinPlate && !isTorn005 ? (
                <>
                  <img
                    src={napkinPlate}
                    alt="Guardanapo de papel sobre a mesa"
                    className="w-full h-full object-contain transition-all duration-300"
                    style={{
                      filter:
                        napkinWearStage === 'fraying'
                          ? 'sepia(0.32) brightness(0.88) contrast(1.06)'
                          : napkinWearStage === 'creased'
                            ? 'sepia(0.18) brightness(0.94)'
                            : 'none',
                    }}
                  />
                  {(napkinWearStage !== 'dry' || tensionCreases005.length > 0) && (
                    <svg
                      viewBox="0 0 104 78"
                      aria-hidden="true"
                      data-testid="napkin-paper-tension-surface-005"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                    >
                      {napkinWearStage !== 'dry' && (
                        <>
                          <ellipse
                            cx="52"
                            cy="41"
                            rx={12 + wipeProg005 * 16}
                            ry={6 + wipeProg005 * 8}
                            fill={`rgba(132,88,46,${(0.18 + wipeProg005 * 0.36).toFixed(2)})`}
                          />
                          {/* Adhered sugar crystals carried onto the damp napkin */}
                          <circle cx="44" cy="39" r="1.4" fill="#FFF8EB" opacity={Math.min(0.85, wipeProg005 * 0.9)} />
                          <circle cx="57" cy="43" r="1.6" fill="#FAF0DE" opacity={Math.min(0.82, wipeProg005 * 0.9)} />
                          <circle cx="50" cy="46" r="1.3" fill="#FFF8EB" opacity={Math.min(0.76, wipeProg005 * 0.85)} />
                        </>
                      )}
                      {/* Part V — Item 16: Directional paper folds & tension pleats integrated directly into the napkin surface */}
                      {tensionCreases005.map((crease, idx) => (
                        <g key={idx}>
                          <path
                            d={`M ${crease.x1} ${crease.y1} Q ${crease.cx} ${crease.cy} ${crease.x2} ${crease.y2}`}
                            fill="none"
                            stroke="rgba(68,48,30,0.72)"
                            strokeWidth={crease.strokeWidth}
                            strokeLinecap="round"
                            opacity={crease.opacity}
                          />
                          <path
                            d={`M ${crease.x1 + 1} ${crease.y1 + 0.8} Q ${crease.cx + 1} ${crease.cy + 0.8} ${crease.x2 + 1} ${crease.y2 + 0.8}`}
                            fill="none"
                            stroke="rgba(248,236,214,0.44)"
                            strokeWidth={0.7}
                            strokeLinecap="round"
                            opacity={crease.opacity * 0.78}
                          />
                        </g>
                      ))}
                      {(napkinWearStage === 'creased' || napkinWearStage === 'fraying') && (
                        <path
                          d="M36 28 L52 40 L67 34 M42 52 L56 43 L68 50"
                          fill="none"
                          stroke="rgba(86,66,46,0.48)"
                          strokeWidth="1.1"
                          strokeLinecap="round"
                        />
                      )}
                      {napkinWearStage === 'fraying' && (
                        <path
                          d="M49 26 L53 38 L47 49 L52 57"
                          fill="none"
                          stroke="rgba(54,36,22,0.72)"
                          strokeWidth="1.5"
                          strokeDasharray="4 2"
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                  )}
                </>
              ) : isTorn005 ? (
                <svg viewBox="0 0 104 78" className="w-full h-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.8)]">
                  <path
                    d="M10 42 L38 18 L48 27 L43 37 L50 48 L35 61 L16 54 Z"
                    fill="#C4B59A"
                    stroke="#7B6A53"
                    strokeWidth="0.9"
                  />
                  <path
                    d="M55 24 L84 19 L92 47 L67 60 L58 46 L63 35 Z"
                    fill="#B8A88B"
                    stroke="#74634C"
                    strokeWidth="0.9"
                  />
                  <path d="M46 56 L57 52 L54 64 L44 63 Z" fill="#C9BA9E" stroke="#7B6A53" strokeWidth="0.7" />
                  <ellipse cx="52" cy="40" rx="22" ry="11" fill="rgba(128,84,42,0.46)" />
                  <ellipse cx="44" cy="44" rx="11" ry="6" fill="rgba(96,58,28,0.34)" />
                  <circle cx="38" cy="37" r="1.6" fill="#F8EEDC" opacity="0.82" />
                  <circle cx="62" cy="44" r="1.5" fill="#FFF8EA" opacity="0.78" />
                  <circle cx="51" cy="52" r="1.4" fill="#EFE1C9" opacity="0.76" />
                </svg>
              ) : (
                <svg viewBox="0 0 104 78" className="w-full h-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.82)]">
                  <path
                    d={
                      napkinWearStage === 'fraying'
                        ? 'M14 42 L48 16 L51 24 L55 17 L90 38 L55 62 L51 54 L47 61 Z'
                        : 'M14 42 L50 15 L90 38 L54 63 Z'
                    }
                    fill={napkinWearStage === 'fraying' ? '#DDD2BE' : '#EAE2D2'}
                    stroke="#ABA08B"
                    strokeWidth="1"
                  />
                  <path d="M18 42 L52 19 L86 38 L52 59 Z" fill="#F2ECE0" opacity="0.65" />
                  <path d="M32 28 L70 50" stroke="#BEB29C" strokeWidth="0.8" opacity="0.75" />
                  {napkinWearStage !== 'dry' && (
                    <>
                      <ellipse
                        cx="52"
                        cy="41"
                        rx={12 + wipeProg005 * 15}
                        ry={6 + wipeProg005 * 7.5}
                        fill={`rgba(132,88,46,${(0.2 + wipeProg005 * 0.36).toFixed(2)})`}
                      />
                      <circle cx="45" cy="39" r="1.4" fill="#FFF8EB" opacity={Math.min(0.84, wipeProg005 * 0.9)} />
                      <circle cx="58" cy="43" r="1.5" fill="#FAF0DE" opacity={Math.min(0.8, wipeProg005 * 0.9)} />
                    </>
                  )}
                  {(napkinWearStage === 'creased' || napkinWearStage === 'fraying') && (
                    <path
                      d="M35 30 L51 42 L66 33 M40 50 L54 44 L68 51"
                      fill="none"
                      stroke="rgba(92,70,48,0.46)"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                  )}
                  {napkinWearStage === 'fraying' && (
                    <path
                      d="M50 23 L53 36 L48 47 L52 56"
                      fill="none"
                      stroke="rgba(64,44,28,0.72)"
                      strokeWidth="1.45"
                      strokeDasharray="4 2"
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                {isTorn005
                  ? 'Guardanapo rasgado'
                  : napkinWearStage === 'fraying'
                    ? 'O papel cede sob o açúcar'
                    : napkinWearStage === 'creased'
                      ? 'Guardanapo úmido e enrugado'
                      : 'Arrastar sobre o açúcar'}
              </span>
            </div>
          );
        })()}
              </button>
            </>
          );
        })()}

        {/* Sugar bowl — withdrawn early, returns smoothly to table after chalkboard truth */}
        <div
          data-testid="sugar-bowl-005"
          data-art-slot="acucareiro008"
          data-position={enc005.sugarBowlPosition}
          className="pointer-events-none absolute z-[20] transition-all duration-700 ease-out"
          style={{
            left: enc005.sugarBowlPosition === 'returned' ? '960px' : '468px',
            top: enc005.sugarBowlPosition === 'returned' ? '584px' : '576px',
            width: enc005.sugarBowlPosition === 'returned' ? '92px' : '74px',
            height: enc005.sugarBowlPosition === 'returned' ? '78px' : '62px',
            opacity: enc005.sugarBowlPosition === 'returned' ? 0.96 : 0.72,
          }}
        >
          <SugarBowlIllustration
            slotSrc={sugarBowlPlate}
            alt={
              enc005.sugarBowlPosition === 'returned'
                ? 'Açucareiro devolvido à mesa'
                : 'Açucareiro afastado na borda da mesa'
            }
          />
        </div>
      </>
    );
  }

  // =========================================================================
  // XÍCARA 006 — A SOMBRA DO ILUMINADO
  // =========================================================================
  if (episodeId === '006') {
    const enc006 = world.encounter006;
    const study006 = evaluatePerspectiveStudy006(world);
    const warmthRatio = Math.max(0, Math.min(1, cup.heat));
    const mirrorRad = (enc006.mirrorAngle * Math.PI) / 180;
    const mirrorSmudgeShiftX = Number((Math.sin(mirrorRad) * 10).toFixed(1));
    const mirrorSmudgeOpacity = enc006.mirrorExpression === 'softened_honest'
      ? 0.12
      : Number((0.26 - Math.abs(Math.sin(mirrorRad)) * 0.1).toFixed(2));
    const cupRender006 = resolveContrastCup006RenderState(enc006.cupAngle);
    const cupPerspective006 = cupRender006.perspective;
    const mirrorPerspective006 = resolveMirrorPerspective006(
      enc006.mirrorAngle,
      enc006.mirrorExpression
    );
    const hintCup006 =
      activeHintTarget === 'contrast_cup_006' || activeHintTarget === 'cup_hands_006';
    const hintMirror006 = activeHintTarget === 'mirror_006';

    const visualVinylActive006 =
      enc006.vinylScratchActive || (enc006.hairlineCrackHeard && releaseBeat006 === 'crack');
    const visualMirrorSoftened006 =
      enc006.mirrorExpression === 'softened_honest' &&
      (!enc006.hairlineCrackHeard || releaseBeat006 === 'mirror_softened');
    const jawReveal006 = resolveMirror006JawReveal(
      enc006.mirrorAngle,
      enc006.mirrorExpression,
      visualMirrorSoftened006
    );

    return (
      <>
        {/* Painterly antique brass-horn gramophone on left console synced to audio vinyl groove ticks */}
        {(() => {
          const gramophoneSrc = resolveArtSlot('vitrola006') ?? ASSETS.vitrola006;
          return (
            <div
              data-testid="vinyl-scratch-indicator-006"
              data-art-slot="vitrola006"
              data-active={enc006.vinylScratchActive ? 'true' : 'false'}
              data-release-beat={releaseBeat006}
              data-perspective-sound={study006.soundRelationObserved ? 'true' : 'false'}
              data-perspective-release={study006.releaseReached ? 'true' : 'false'}
              aria-label={
                visualVinylActive006
                  ? 'Vitrola antiga com disco preso no mesmo sulco ao fundo'
                  : 'Vitrola em silêncio após o estalo na porcelana'
              }
              className="pointer-events-none absolute left-[1312px] top-[452px] w-[158px] h-[212px] z-[17] flex flex-col items-center"
            >
              <div className="relative w-full h-full">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[6px] left-1/2 -translate-x-1/2 w-[126px] h-[22px] rounded-full blur-[5px] opacity-80"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(6,5,4,0.92) 0%, rgba(10,8,6,0.45) 58%, transparent 100%)',
                  }}
                />
                <img
                  src={gramophoneSrc}
                  alt="Vitrola antiga de madeira escura e latão"
                  className={`w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition-transform duration-150 ${
                    vinylGroovePulse && visualVinylActive006 ? 'translate-x-[1px] -rotate-[0.6deg]' : ''
                  }`}
                />
                {/* Spinning vinyl sheen + tonearm indicator synchronized with audio ticks */}
                <svg
                  viewBox="0 0 166 222"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <ellipse
                    cx="82"
                    cy="154"
                    rx="40"
                    ry="9"
                    fill="none"
                    stroke={visualVinylActive006 ? '#D8B579' : '#6A635A'}
                    strokeWidth={vinylGroovePulse ? '1.8' : '0.9'}
                    strokeDasharray="12 10"
                    opacity={visualVinylActive006 ? 0.58 : 0.22}
                    className={visualVinylActive006 && !world.reducedMotion ? 'animate-pulse' : ''}
                  />
                  {/* Tonearm line: rests on record while scratching, lifts calmly once hairline crack stops it */}
                  <line
                    x1="120"
                    y1="142"
                    x2={visualVinylActive006 ? (vinylGroovePulse ? '91' : '94') : '116'}
                    y2={visualVinylActive006 ? '154' : '136'}
                    stroke="#D8B579"
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity="0.78"
                    className="transition-all duration-500 ease-out"
                  />
                </svg>
              </div>
            </div>
          );
        })()}

        {/* Smudged brass mirror on oak tabletop — localized anatomical jaw reveal inside the SAME face (BLOCO II — Item 6) */}
        <button
          type="button"
          data-testid="smudged-mirror-006"
          data-art-slot="espelhoManchado006"
          data-expression={enc006.mirrorExpression}
          data-mirror-perspective={mirrorPerspective006}
          data-jaw-tension={jawReveal006.jawTensionOpacity.toFixed(2)}
          data-perspective-mirror={study006.mirrorObserved ? 'true' : 'false'}
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            e.currentTarget.dataset.dragX = String(e.clientX);
            e.currentTarget.dataset.dragged = '0';
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Safe fallback
            }
          }}
          onPointerMove={(e) => {
            const prevX = Number(e.currentTarget.dataset.dragX);
            if (!Number.isFinite(prevX) || e.buttons === 0) return;
            const dx = e.clientX - prevX;
            if (Math.abs(dx) >= 3) {
              e.currentTarget.dataset.dragX = String(e.clientX);
              e.currentTarget.dataset.dragged = '1';
              onOrientMirror006(Number((dx * 0.9).toFixed(1)));
            }
          }}
          onPointerUp={(e) => {
            delete e.currentTarget.dataset.dragX;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Safe fallback
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onOrientMirror006(-16);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onOrientMirror006(16);
            }
          }}
          onClick={(e) => {
            if (e.currentTarget.dataset.dragged === '1') {
              e.currentTarget.dataset.dragged = '0';
              return;
            }
            onOrientMirror006(24);
            onFocusDetailTarget?.('mirror');
          }}
          title="Arrastar ou clicar para inclinar o espelho manchado sobre a mesa (setas ← →)"
          className={`group absolute left-[1152px] top-[524px] w-[152px] h-[152px] cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-2 rounded-sm z-[22] ${
            hintMirror006 ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]' : ''
          }`}
        >
          {/* Grounded tabletop shadow beneath the brass hand-mirror */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 bottom-[8%] w-[104px] h-[20px] -translate-x-1/2 rounded-full bg-black/72 blur-[8px]"
          />
          <div
            className="relative w-full h-full transition-transform duration-500 group-hover:scale-105"
            style={{ transform: `rotate(${((enc006.mirrorAngle - 35) % 30) * 0.4}deg)` }}
          >
            {/* Antique oval brass hand-mirror frame */}
            <img
              src={ASSETS.espelhoSprite}
              alt="Espelho manchado de latão sobre a mesa"
              draggable={false}
              className="pointer-events-none w-full h-full object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.88)]"
            />
            {/* Continuous single-person reflection inside the oval brass glass with localized lower-jaw tension transition */}
            <svg viewBox="0 0 170 170" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full">
              <defs>
                <clipPath id="mirrorOvalClip006">
                  <ellipse cx="85" cy="61" rx="26.5" ry="36" />
                </clipPath>
                {/* Localized anatomical jaw/mouth/masseter transition mask — leaves forehead, brows, eyes & hair untouched */}
                <linearGradient id="mirrorJawGrad006" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="black" />
                  <stop offset="48%" stopColor="black" />
                  <stop offset="64%" stopColor="white" />
                  <stop offset="100%" stopColor="white" />
                </linearGradient>
                <mask id="mirrorJawMask006">
                  <rect
                    x={47 + mirrorSmudgeShiftX * 0.14}
                    y={23 + jawReveal006.verticalPanPx}
                    width="76"
                    height="76"
                    fill="url(#mirrorJawGrad006)"
                  />
                </mask>
              </defs>
              <g clipPath="url(#mirrorOvalClip006)">
                <rect x="54" y="20" width="62" height="82" fill="#14110D" />
                {/* Base same-person portrait (serene/relaxed jaw) — always continuous, never swaps to unrelated faces */}
                <image
                  href={ASSETS.reflexo006Sereno}
                  x={47 + mirrorSmudgeShiftX * 0.14}
                  y={23 + jawReveal006.verticalPanPx}
                  width="76"
                  height="76"
                  preserveAspectRatio="xMidYMid slice"
                  className="transition-all duration-300 ease-out"
                  opacity="0.96"
                  style={{
                    filter:
                      jawReveal006.releaseWarmth > 0
                        ? 'sepia(0.14) brightness(0.98) contrast(1.02)'
                        : 'brightness(0.99) contrast(1.06) saturate(0.88)',
                  }}
                />
                {/* Identical person with clenched jaw/masseter tension revealed strictly through localized lower-face mask */}
                <image
                  href={ASSETS.reflexo006MandibulaTensa}
                  x={47 + mirrorSmudgeShiftX * 0.14}
                  y={23 + jawReveal006.verticalPanPx}
                  width="76"
                  height="76"
                  preserveAspectRatio="xMidYMid slice"
                  mask="url(#mirrorJawMask006)"
                  className="transition-opacity duration-350 ease-out"
                  opacity={jawReveal006.jawTensionOpacity}
                  style={{
                    filter: 'brightness(0.98) contrast(1.08) saturate(0.88)',
                  }}
                />
                {/* Subtle tarnished glass smudge band shifting off the jaw as mirror tilts */}
                <ellipse
                  cx={81 + mirrorSmudgeShiftX * 0.7}
                  cy={25 + jawReveal006.smudgeVerticalRatio * 72}
                  rx="24"
                  ry="9"
                  fill={`rgba(210,214,220,${(mirrorSmudgeOpacity * 0.68).toFixed(2)})`}
                  transform={`rotate(-12 ${81 + mirrorSmudgeShiftX * 0.7} ${25 + jawReveal006.smudgeVerticalRatio * 72})`}
                />
                {/* Delicate inner glass vignette binding portrait seamlessly into the brass bezel */}
                <ellipse
                  cx="85"
                  cy="61"
                  rx="26.5"
                  ry="36"
                  fill="none"
                  stroke="rgba(16,12,8,0.62)"
                  strokeWidth="3.2"
                />
              </g>
            </svg>
          </div>
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
            {visualMirrorSoftened006
              ? 'Espelho: mandíbula enfim solta'
              : mirrorPerspective006 === 'tense_jaw'
                ? 'Espelho: mandíbula tensa sob a calma'
                : 'Espelho: testa serena · incline para ver mais'}
          </span>
        </button>

        {/* White-outside / Dark-inside Contrast Teacup on normalized 512×512 canvas with Surface-Mapped Hairline Crack (BLOCO II — Items 4 & 5) */}
        <div
          data-testid="contrast-cup-006"
          data-art-slot="xicaraContraste006"
          data-cup-perspective={cupPerspective006}
          data-cracked={enc006.hairlineCrackHeard ? 'true' : 'false'}
          data-heat={warmthRatio.toFixed(2)}
          data-perspective-contrast={study006.contrastObserved ? 'true' : 'false'}
          data-perspective-mirror={study006.mirrorObserved ? 'true' : 'false'}
          data-discovered-relations={study006.discoveredRelationsCount}
          data-perspective-release={study006.releaseReached ? 'true' : 'false'}
          className={`absolute left-[982px] top-[528px] w-[166px] h-[166px] z-[22] rounded-sm ${
            hintCup006 ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.36)]' : ''
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              onInterruptAssistedHint?.();
              e.currentTarget.dataset.dragX = String(e.clientX);
              e.currentTarget.dataset.dragged = '0';
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Safe fallback
              }
            }}
            onPointerMove={(e) => {
              const prevX = Number(e.currentTarget.dataset.dragX);
              if (!Number.isFinite(prevX) || e.buttons === 0) return;
              const dx = e.clientX - prevX;
              if (Math.abs(dx) >= 3) {
                e.currentTarget.dataset.dragX = String(e.clientX);
                e.currentTarget.dataset.dragged = '1';
                onRotateContrastCup006(Number((dx * 1.1).toFixed(1)));
              }
            }}
            onPointerUp={(e) => {
              delete e.currentTarget.dataset.dragX;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Safe fallback
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                onRotateContrastCup006(-20);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                onRotateContrastCup006(20);
              }
            }}
            onClick={(e) => {
              if (e.currentTarget.dataset.dragged === '1') {
                e.currentTarget.dataset.dragged = '0';
                return;
              }
              onHoldWarmCup006();
              onFocusDetailTarget?.('cup');
            }}
            title={
              study006.cupWarmNow
                ? 'Segurar a xícara morna ou arrastar para girar a porcelana branca e escura'
                : 'Segurar a porcelana já fria ou arrastar para girar'
            }
            className={`relative w-full h-full cursor-grab active:cursor-grabbing touch-none select-none focus:outline-none transition-transform duration-500 ${
              isSippingAnim ? '-translate-y-7 -rotate-6 scale-105' : 'hover:scale-[1.03]'
            }`}
          >
            {/* Subtle real warmth halo & delicate condensation sheen when holding warm porcelain with both hands (§27) */}
            {study006.cupWarmNow && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-full blur-md transition-opacity duration-700"
                style={{
                  background: `radial-gradient(circle, rgba(224,162,92,${(
                    warmthRatio * (enc006.cupHeldBothHands ? 0.42 : 0.3)
                  ).toFixed(2)}) 0%, transparent 72%)`,
                }}
              />
            )}
            {enc006.cupHeldBothHands && study006.cupWarmNow && (
              <svg
                data-testid="cup006-warm-condensation"
                viewBox="0 0 166 136"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full z-[3]"
              >
                <path
                  d="M66 36 C64 26, 72 20, 70 11 M83 34 C81 23, 89 17, 86 7 M100 37 C98 27, 105 21, 102 12"
                  fill="none"
                  stroke="rgba(242,226,202,0.34)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  className={world.reducedMotion ? '' : 'animate-pulse'}
                />
              </svg>
            )}
            {/* Crisp 3-view normalized 512×512 porcelain turnaround (invariant saucer & axis, zero double handles) */}
            <div
              data-testid="cup006-perspective-view"
              data-perspective={cupRender006.perspective}
              data-depth-tilt={cupRender006.depthTilt.toFixed(2)}
              className="relative w-full h-full transition-transform duration-150 ease-out"
              style={{ transform: `scaleY(${cupRender006.tiltScaleY})` }}
            >
              {/* Grounded oak table shadow aligned to normalized saucer seat */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 bottom-[12%] w-[132px] h-[22px] -translate-x-1/2 rounded-full bg-black/72 blur-[8px]"
              />
              {/* View 1: Immaculate white porcelain exterior (0° zone) */}
              <img
                src={ASSETS.xicara006Exterior}
                alt="Exterior branco impecável da xícara de porcelana"
                draggable={false}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition-opacity duration-150 ease-out"
                style={{ opacity: cupRender006.wExterior }}
              />
              {/* View 2: Oblique rim contrast showing white outer lip meeting dark matte interior (90°/270° zone) */}
              <img
                src={ASSETS.xicara006Borda}
                alt="Borda oblíqua revelando o contraste entre a porcelana branca externa e o interior escuro"
                draggable={false}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition-opacity duration-150 ease-out"
                style={{ opacity: cupRender006.wRim }}
              />
              {/* View 3: High-angle deep dark matte porcelain interior (180° zone) */}
              <img
                src={ASSETS.xicara006Interior}
                alt="Interior escuro e profundo da mesma xícara de porcelana"
                draggable={false}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition-opacity duration-150 ease-out"
                style={{ opacity: cupRender006.wInterior }}
              />
              {/* Surface-mapped, vessel-clipped hairline crack appearing strictly after estalo (never floating outside porcelain) */}
              {enc006.hairlineCrackHeard && (
                <svg
                  viewBox="0 0 512 512"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full z-[2]"
                >
                  <defs>
                    <clipPath id="cup006CrackClipExt">
                      <ellipse
                        cx={CUP006_CRACK_GEOMETRY.exterior_white.clipEllipse.cx}
                        cy={CUP006_CRACK_GEOMETRY.exterior_white.clipEllipse.cy}
                        rx={CUP006_CRACK_GEOMETRY.exterior_white.clipEllipse.rx}
                        ry={CUP006_CRACK_GEOMETRY.exterior_white.clipEllipse.ry}
                      />
                    </clipPath>
                    <clipPath id="cup006CrackClipRim">
                      <ellipse
                        cx={CUP006_CRACK_GEOMETRY.rim_contrast.clipEllipse.cx}
                        cy={CUP006_CRACK_GEOMETRY.rim_contrast.clipEllipse.cy}
                        rx={CUP006_CRACK_GEOMETRY.rim_contrast.clipEllipse.rx}
                        ry={CUP006_CRACK_GEOMETRY.rim_contrast.clipEllipse.ry}
                      />
                    </clipPath>
                    <clipPath id="cup006CrackClipInt">
                      <ellipse
                        cx={CUP006_CRACK_GEOMETRY.interior_dark.clipEllipse.cx}
                        cy={CUP006_CRACK_GEOMETRY.interior_dark.clipEllipse.cy}
                        rx={CUP006_CRACK_GEOMETRY.interior_dark.clipEllipse.rx}
                        ry={CUP006_CRACK_GEOMETRY.interior_dark.clipEllipse.ry}
                      />
                    </clipPath>
                  </defs>
                  {/* Exterior side view: crack occluded behind outer white porcelain (rim-lip hairline hint only) */}
                  {cupRender006.wExterior > 0.02 && (
                    <g
                      clipPath="url(#cup006CrackClipExt)"
                      data-testid={cupRender006.perspective === 'exterior_white' ? 'hairline-crack-006' : undefined}
                      data-crack-perspective="exterior_white"
                      data-occluded="true"
                      opacity={Number((cupRender006.wExterior * CUP006_CRACK_GEOMETRY.exterior_white.maxOpacity).toFixed(2))}
                    >
                      <path
                        d={CUP006_CRACK_GEOMETRY.exterior_white.primaryPath}
                        fill="none"
                        stroke="#3B3026"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                  {/* Rim contrast view: anchored pixel-for-pixel along the upper-right dark inner glaze wall */}
                  {cupRender006.wRim > 0.02 && (
                    <g
                      clipPath="url(#cup006CrackClipRim)"
                      data-testid={cupRender006.perspective === 'rim_contrast' ? 'hairline-crack-006' : undefined}
                      data-crack-perspective="rim_contrast"
                      data-occluded="false"
                      opacity={Number((cupRender006.wRim * CUP006_CRACK_GEOMETRY.rim_contrast.maxOpacity).toFixed(2))}
                    >
                      <path
                        d={CUP006_CRACK_GEOMETRY.rim_contrast.primaryPath}
                        fill="none"
                        stroke="rgba(226, 214, 194, 0.44)"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        transform="translate(1.2, 0.8)"
                      />
                      <path
                        d={CUP006_CRACK_GEOMETRY.rim_contrast.primaryPath}
                        fill="none"
                        stroke="#090C0D"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      {CUP006_CRACK_GEOMETRY.rim_contrast.branchPath && (
                        <>
                          <path
                            d={CUP006_CRACK_GEOMETRY.rim_contrast.branchPath}
                            fill="none"
                            stroke="rgba(222, 210, 190, 0.34)"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            transform="translate(1, 0.6)"
                          />
                          <path
                            d={CUP006_CRACK_GEOMETRY.rim_contrast.branchPath}
                            fill="none"
                            stroke="#090C0D"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                        </>
                      )}
                    </g>
                  )}
                  {/* Interior top-down view: identical 12:45 -> 2:15 upper-right inner wall fissure */}
                  {cupRender006.wInterior > 0.02 && (
                    <g
                      clipPath="url(#cup006CrackClipInt)"
                      data-testid={cupRender006.perspective === 'interior_dark' ? 'hairline-crack-006' : undefined}
                      data-crack-perspective="interior_dark"
                      data-occluded="false"
                      opacity={Number((cupRender006.wInterior * CUP006_CRACK_GEOMETRY.interior_dark.maxOpacity).toFixed(2))}
                    >
                      <path
                        d={CUP006_CRACK_GEOMETRY.interior_dark.primaryPath}
                        fill="none"
                        stroke="rgba(226, 214, 194, 0.46)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        transform="translate(1.2, 0.8)"
                      />
                      <path
                        d={CUP006_CRACK_GEOMETRY.interior_dark.primaryPath}
                        fill="none"
                        stroke="#090C0D"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                      />
                      {CUP006_CRACK_GEOMETRY.interior_dark.branchPath && (
                        <>
                          <path
                            d={CUP006_CRACK_GEOMETRY.interior_dark.branchPath}
                            fill="none"
                            stroke="rgba(222, 210, 190, 0.34)"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            transform="translate(1, 0.6)"
                          />
                          <path
                            d={CUP006_CRACK_GEOMETRY.interior_dark.branchPath}
                            fill="none"
                            stroke="#090C0D"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                          />
                        </>
                      )}
                    </g>
                  )}
                </svg>
              )}
            </div>
          </button>
          <div className="mt-1 flex items-center justify-center gap-1.5 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
            <button
              type="button"
              data-testid="rotate-cup-006"
              onClick={() => onRotateContrastCup006(45)}
              className="px-2 py-0.5 text-[10px] bg-[#16181E]/92 hover:bg-[#232630] text-[#E5D5BA] rounded-sm cursor-pointer"
            >
              Girar
            </button>
            <button
              type="button"
              data-testid="hold-cup-006"
              onClick={onHoldWarmCup006}
              className="px-2 py-0.5 text-[10px] bg-[#16181E]/92 hover:bg-[#232630] text-[#D8B579] rounded-sm cursor-pointer"
            >
              Segurar
            </button>
            <button
              type="button"
              data-testid="sip-btn-006"
              onClick={onSipCup}
              className="px-2 py-0.5 text-[10px] bg-[#16181E]/92 hover:bg-[#232630] text-[#E5D5BA] rounded-sm cursor-pointer"
            >
              Gole
            </button>
            {cup.fill < 0.45 && (
              <button
                type="button"
                onClick={onRefillCup}
                className="px-2 py-0.5 text-[10px] bg-[#16181E]/92 hover:bg-[#232630] text-[#D8B579] rounded-sm cursor-pointer"
              >
                Mais café
              </button>
            )}
          </div>
        </div>
      </>
    );
  }

  // =========================================================================
  // XÍCARA 007 — A PORTA DO PORÃO
  // =========================================================================
  if (episodeId === '007') {
    const enc007 = world.encounter007;
    const spatial007 = evaluateCup007SpatialState(world);
    const lidPlate = resolveArtSlot('tampaPreta007');
    const keyPlate = resolveArtSlot('chaveEnferrujada007');
    const knifePlate = resolveArtSlot('facaAfiada007');

    const spatialStage007 =
      enc007.spatialStage ?? (enc007.spatialZone === 'cellar_threshold' ? 'cellar_threshold' : 'table');

    if (spatialStage007 === 'hall_mid') {
      return (
        <div
          data-testid="hall-mid-007"
          data-spatial-stage="hall_mid"
          className="absolute inset-0 z-[22] pointer-events-none"
        >
          {/* Cool spatial hall depth drawing gaze toward the recessed cellar door at the back right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 64% 72% at 78% 54%, rgba(164, 184, 206, 0.08) 0%, rgba(12, 15, 22, 0.24) 52%, rgba(7, 9, 14, 0.56) 100%)',
            }}
          />

          {/* Direct clickable architectural doorway hotspot in hall_mid so player walks straight to the door */}
          <button
            type="button"
            data-testid="hall-mid-door-hotspot-007"
            aria-label="Aproximar-se da porta do porão nos fundos do salão"
            title="Aproximar-se da porta do porão"
            onClick={() => onStepSpatialStage007?.('cellar_threshold')}
            className="pointer-events-auto group absolute left-[1210px] top-[340px] w-[250px] h-[440px] cursor-pointer rounded-t-full bg-transparent transition-all duration-500 hover:bg-[#C9AE82]/[0.05] focus-visible:outline-2 focus-visible:outline-[#D8B579]/70"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-3 rounded-t-full border border-[#D8B579]/0 group-hover:border-[#D8B579]/28 transition-colors duration-500"
            />
            <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300 absolute bottom-6 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-[#121419]/92 border border-[#B17D43]/30 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
              Aproximar-se da porta
            </span>
          </button>

          <div className="pointer-events-auto absolute right-[148px] top-[104px] flex items-center gap-2">
            <button
              type="button"
              data-testid="step-back-table-007"
              onClick={() => onStepSpatialStage007?.('table')}
              className="px-3 py-1.5 text-xs text-[#E6D6BC] bg-[#15171D]/88 hover:bg-[#232630] border border-[#B17D43]/38 rounded-sm shadow-[0_10px_24px_rgba(0,0,0,0.72)] cursor-pointer"
            >
              Voltar à mesa
            </button>
            <button
              type="button"
              data-testid="step-to-cellar-007"
              onClick={() => onStepSpatialStage007?.('cellar_threshold')}
              className="px-3 py-1.5 text-xs text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm font-medium shadow-[0_10px_24px_rgba(0,0,0,0.72)] cursor-pointer"
            >
              Chegar ao limiar da porta
            </button>
          </div>
        </div>
      );
    }

    if (spatialStage007 === 'cellar_threshold') {
      const keyDistanceToLock007 = Math.hypot(
        1086 + keyDragOffset007.x - 886,
        538 + keyDragOffset007.y - 444
      );
      const keyNearLockNow007 = isDraggingKey007 && keyDistanceToLock007 < 130;

      return (
        <div
          data-testid="cellar-threshold-007"
          data-outcome={enc007.outcome}
          data-key-used={enc007.keyUsed ? 'true' : 'false'}
          data-latch-phase={latchContactPhase007}
          className="absolute inset-0 z-[22] pointer-events-none"
        >
          {/* Cool stone draft & deep shadow vignette marking threshold atmosphere apart from the warm table */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 68% at 55% 48%, rgba(145, 170, 196, 0.05) 0%, transparent 36%, rgba(6, 9, 14, 0.62) 100%)',
            }}
          />

          {/* Direct interactive wrought-iron keyhole & ring latch target aligned to gothic porta_porao.webp (886, 444) */}
          <button
            type="button"
            data-testid="cellar-door-lock-007"
            data-key-contact={keyNearLockNow007 || latchContactPhase007 === 'contact' ? 'true' : 'false'}
            data-latch-recoil={latchRecoilActive007 ? 'true' : 'false'}
            onClick={triggerLatchContact007}
            title="Tocar a fechadura da porta do porão com a chave"
            className={`pointer-events-auto group absolute left-[822px] top-[370px] w-[128px] h-[148px] rounded-full cursor-pointer focus-visible:outline-2 transition-all duration-150 ${
              activeHintTarget === 'rusty_key_007'
                ? 'ring-1 ring-[#D8B579]/80 shadow-[0_0_24px_rgba(216,181,121,0.38)]'
                : ''
            } ${
              latchContactPhase007 === 'contact'
                ? 'scale-[0.94] translate-x-[2px] ring-2 ring-[#D8A566]/90'
                : latchContactPhase007 === 'recoil'
                  ? 'scale-[0.98] ring-1 ring-[#C58C52]/70'
                  : ''
            }`}
            style={{
              background:
                keyNearLockNow007 || latchRecoilActive007
                  ? 'radial-gradient(circle, rgba(232,196,132,0.56) 0%, rgba(192,144,82,0.24) 58%, transparent 80%)'
                  : spatial007.latchContactState !== 'idle'
                    ? 'radial-gradient(circle, rgba(188,136,78,0.34) 0%, rgba(124,84,48,0.12) 55%, transparent 78%)'
                    : 'radial-gradient(circle, rgba(216,181,121,0.28) 0%, rgba(160,118,68,0.08) 55%, transparent 78%)',
              opacity: keyNearLockNow007 || latchRecoilActive007 ? 1 : enc007.latchTested ? 0.92 : 0.65,
            }}
          >
            <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
              {spatial007.latchContactState !== 'idle'
                ? 'Ferro pesado · trancada'
                : 'Encostar a chave na fechadura'}
            </span>
          </button>

          {/* Draggable rusty key in hand at cellar threshold — same iron key from the table, held by pinching hand */}
          {enc007.keyPresented && (
            <button
              type="button"
              data-testid="threshold-rusty-key-007"
              onPointerDown={(e) => {
                onInterruptAssistedHint?.();
                keyDragRef.current = { startX: e.clientX, startY: e.clientY, moved: false };
                setIsDraggingKey007(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                if (paused) return;
                const drag = keyDragRef.current;
                if (!drag || e.buttons === 0) return;
                const dx = (e.clientX - drag.startX) / Math.max(0.25, stageScale);
                const dy = (e.clientY - drag.startY) / Math.max(0.25, stageScale);
                if (Math.hypot(dx, dy) > 8) drag.moved = true;
                setKeyDragOffset007({ x: dx, y: dy });
              }}
              onPointerUp={(e) => {
                const drag = keyDragRef.current;
                keyDragRef.current = null;
                setIsDraggingKey007(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                const distToLock = Math.hypot(
                  1086 + keyDragOffset007.x - 886,
                  538 + keyDragOffset007.y - 444
                );
                setKeyDragOffset007({ x: 0, y: 0 });
                if (paused) return;
                if (drag?.moved) {
                  // Always suppress trailing click after any drag so missed drags never touch the lock!
                  e.currentTarget.dataset.dragged = '1';
                  if (distToLock < 130) {
                    triggerLatchContact007();
                  }
                }
              }}
              onPointerCancel={() => {
                keyDragRef.current = null;
                setIsDraggingKey007(false);
                setKeyDragOffset007({ x: 0, y: 0 });
              }}
              onClick={(e) => {
                if (e.currentTarget.dataset.dragged === '1') {
                  e.currentTarget.dataset.dragged = '0';
                  return;
                }
                triggerLatchContact007();
              }}
              title="Arrastar a chave enferrujada até a fechadura ou clicar"
              className={`pointer-events-auto group absolute left-[1030px] top-[510px] w-[112px] h-[56px] touch-none select-none focus-visible:outline-2 rounded-sm ${
                isDraggingKey007 ? 'cursor-grabbing' : 'cursor-grab'
              } ${activeHintTarget === 'rusty_key_007' ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.42)]' : ''}`}
              style={{
                transform:
                  latchContactPhase007 === 'contact'
                    ? 'translate(-194px, -90px) rotate(-18deg)'
                    : latchContactPhase007 === 'recoil'
                      ? 'translate(-134px, -58px) rotate(-12deg)'
                      : `translate(${keyDragOffset007.x}px, ${keyDragOffset007.y}px) rotate(${
                          keyNearLockNow007 ? -12 : 0
                        }deg)`,
                transition: isDraggingKey007
                  ? 'none'
                  : latchContactPhase007 === 'contact'
                    ? 'transform 130ms cubic-bezier(0.25, 0.9, 0.3, 1)'
                    : 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {keyPlate ? (
                <img src={keyPlate} alt="Chave enferrujada" className="w-full h-full object-contain" />
              ) : (
                <svg viewBox="0 0 112 56" className="w-full h-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.92)]">
                  <circle cx="28" cy="28" r="13" fill="none" stroke="#855137" strokeWidth="5.5" />
                  <circle cx="28" cy="28" r="13" fill="none" stroke="#B67652" strokeWidth="1.2" strokeDasharray="4 3" />
                  <rect x="40" y="25" width="54" height="6" rx="2" fill="#764731" />
                  <rect x="76" y="31" width="6" height="12" rx="1" fill="#6D412C" />
                  <rect x="86" y="31" width="5" height="9" rx="1" fill="#6D412C" />
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                Arrastar à fechadura
              </span>
            </button>
          )}

          <div className="pointer-events-auto absolute right-[148px] top-[104px] flex items-center gap-2">
            {onStepSpatialStage007 && (
              <button
                type="button"
                data-testid="step-hall-mid-007"
                onClick={() => onStepSpatialStage007('hall_mid')}
                className="px-3 py-1.5 text-xs text-[#D5C3A8] bg-[#15171D]/86 hover:bg-[#232630] border border-[#B17D43]/34 rounded-sm cursor-pointer"
              >
                Recuar ao salão
              </button>
            )}
            <button
              type="button"
              data-testid="toggle-zone-007"
              onClick={onToggleSpatialZone007}
              className="px-3.5 py-1.5 text-xs text-[#E6D6BC] bg-[#15171D]/90 hover:bg-[#232630] border border-[#B17D43]/40 rounded-sm shadow-[0_10px_24px_rgba(0,0,0,0.75)] whitespace-nowrap cursor-pointer"
            >
              Voltar à mesa
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        {/* Small knife & whetstone positioned behind counter depth while Bode calmly sharpens */}
        {enc007.knifeSharpeningActive && (
          <div
            data-testid="knife-sharpening-007"
            data-art-slot="facaAfiada007"
            data-behind-counter="true"
            className="pointer-events-none absolute left-[722px] top-[448px] w-[114px] h-[50px] z-[13] opacity-95"
          >
            {knifePlate ? (
              <img src={knifePlate} alt="Pequena faca sendo afiada calmamente atrás do balcão" className="w-full h-full object-contain" />
            ) : (
              <svg viewBox="0 0 124 54" className="w-full h-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.88)]">
                <rect x="20" y="34" width="80" height="12" rx="2" fill="#323136" stroke="#6B686E" strokeWidth="0.9" />
                <path d="M18 28 L86 20 L92 26 L22 33 Z" fill="#B5BDC6" stroke="#E8EEF4" strokeWidth="0.8" />
                <rect x="86" y="19" width="26" height="9" rx="2" fill="#3C2719" stroke="#76523A" strokeWidth="0.8" />
              </svg>
            )}
          </div>
        )}

        {/* Black porcelain lid — freely pointer-draggable across the oak tabletop OR clickable */}
        {(() => {
          const cupPos007 = mapCupToStageCoords(cup.x, cup.y);
          const lidLogical = resolveSupportedObjectPosition(
            enc007.blackLidOnCup,
            cup,
            enc007.blackLidPos,
            { dx: -175, dy: 26 }
          );
          const lidStagePos = mapCupToStageCoords(lidLogical.x, lidLogical.y);
          const lidLeftPx = enc007.blackLidOnCup ? cupPos007.x - 53 : lidStagePos.x - 52;
          const lidTopPx = enc007.blackLidOnCup ? cupPos007.y - 57 : lidStagePos.y - 22;
          return (
            <button
              type="button"
              data-testid="black-lid-007"
              data-art-slot="tampaPreta007"
              data-on-cup={enc007.blackLidOnCup ? 'true' : 'false'}
              data-lid-x={lidLogical.x}
              data-lid-y={lidLogical.y}
              onPointerDown={(e) => {
                onInterruptAssistedHint?.();
                lidDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origLogicalX: lidLogical.x,
                  origLogicalY: lidLogical.y,
                  moved: false,
                };
                setIsDraggingLid007(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                if (paused) return;
                const drag = lidDragRef.current;
                if (!drag || e.buttons === 0 || !onMoveBlackLid007) return;
                const dxPx = e.clientX - drag.startX;
                const dyPx = e.clientY - drag.startY;
                if (Math.hypot(dxPx, dyPx) > 7) drag.moved = true;
                if (!drag.moved) return;
                const dxStage = dxPx / Math.max(0.25, stageScale);
                const dyStage = dyPx / Math.max(0.25, stageScale);
                const nextX = Math.round(drag.origLogicalX + (dxStage / 520) * 1000);
                const nextY = Math.round(drag.origLogicalY + (dyStage / 195) * 750);
                onMoveBlackLid007(nextX, nextY);
              }}
              onPointerUp={(e) => {
                const drag = lidDragRef.current;
                lidDragRef.current = null;
                setIsDraggingLid007(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                if (paused) return;
                if (drag?.moved) {
                  e.currentTarget.dataset.dragged = '1';
                }
              }}
              onClick={(e) => {
                if (e.currentTarget.dataset.dragged === '1') {
                  e.currentTarget.dataset.dragged = '0';
                  return;
                }
                onToggleBlackLid007();
              }}
              title={
                enc007.blackLidOnCup
                  ? 'Arrastar ou clicar para retirar a tampa preta da xícara'
                  : 'Arrastar a tampa preta pela madeira ou clicar para recolocar'
              }
              className={`group absolute touch-none select-none focus-visible:outline-2 rounded-sm z-[24] ${
                isDraggingLid007 ? 'cursor-grabbing' : 'cursor-grab'
              } ${activeHintTarget === 'black_lid_007' ? 'ring-1 ring-[#D8B579]/80 shadow-[0_0_24px_rgba(216,181,121,0.4)]' : ''}`}
              style={{
                left: `${lidLeftPx}px`,
                top: `${lidTopPx}px`,
                width: '104px',
                height: '44px',
                transition: isDraggingLid007 ? 'none' : 'left 460ms ease, top 460ms ease',
              }}
            >
              {lidPlate ? (
                <img src={lidPlate} alt="Tampa de porcelana preta" className="w-full h-full object-contain" />
              ) : (
                <svg viewBox="0 0 104 44" className="w-full h-full drop-shadow-[0_9px_12px_rgba(0,0,0,0.92)]">
                  <defs>
                    <radialGradient id="obsidianLidDome007" cx="62%" cy="38%" r="60%">
                      <stop offset="0%" stopColor="#35312E" />
                      <stop offset="48%" stopColor="#1A1817" />
                      <stop offset="100%" stopColor="#0C0B0B" />
                    </radialGradient>
                    <linearGradient id="obsidianLidRim007" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#141313" />
                      <stop offset="58%" stopColor="#2B2622" />
                      <stop offset="85%" stopColor="#5C4936" />
                      <stop offset="100%" stopColor="#1B1817" />
                    </linearGradient>
                  </defs>
                  {/* Contact rim shadow */}
                  <ellipse cx="52" cy="31" rx="45" ry="10.5" fill="rgba(0,0,0,0.72)" />
                  {/* Glazed obsidian porcelain rim */}
                  <ellipse cx="52" cy="28" rx="45" ry="11.5" fill="url(#obsidianLidRim007)" stroke="#483D33" strokeWidth="0.9" />
                  {/* Subtle curved dome */}
                  <path d="M13 27 C27 11, 77 11, 91 27 Z" fill="url(#obsidianLidDome007)" stroke="#3D3630" strokeWidth="0.7" />
                  {/* Warm candle catchlight along right dome slope */}
                  <path
                    d="M64 17 Q77 20 84 26"
                    fill="none"
                    stroke="rgba(222,182,126,0.34)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  {/* Porcelain finial knob */}
                  <ellipse cx="52" cy="14" rx="6.5" ry="3.2" fill="#0F0E0E" />
                  <circle cx="52" cy="11.5" r="4.8" fill="url(#obsidianLidDome007)" stroke="#5E4D3D" strokeWidth="0.8" />
                  <circle cx="53.6" cy="10.2" r="1.4" fill="rgba(232,196,144,0.45)" />
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                {enc007.blackLidOnCup ? 'Arrastar ou destampar' : 'Tampa preta'}
              </span>
            </button>
          );
        })()}

        {/* Rusty iron key on tabletop once presented */}
        {enc007.keyPresented && (
          <button
            type="button"
            data-testid="rusty-key-007"
            data-art-slot="chaveEnferrujada007"
            data-touched={enc007.keyTouched ? 'true' : 'false'}
            onClick={onTouchRustyKey007}
            title="Tocar a chave enferrujada sobre a mesa"
            className={`group absolute left-[786px] top-[614px] w-[112px] h-[56px] cursor-pointer focus-visible:outline-2 rounded-sm z-[23] ${
              activeHintTarget === 'rusty_key_007'
                ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.42)]'
                : ''
            }`}
          >
            {keyPlate ? (
              <img src={keyPlate} alt="Chave enferrujada antiga" className="w-full h-full object-contain" />
            ) : (
              <svg viewBox="0 0 112 56" className="w-full h-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.88)] transition-transform duration-300 group-hover:scale-105">
                <circle cx="28" cy="28" r="13" fill="none" stroke="#855137" strokeWidth="5.5" />
                <circle cx="28" cy="28" r="13" fill="none" stroke="#B67652" strokeWidth="1.2" strokeDasharray="4 3" />
                <rect x="40" y="25" width="54" height="6" rx="2" fill="#764731" />
                <rect x="76" y="31" width="6" height="12" rx="1" fill="#6D412C" />
                <rect x="86" y="31" width="5" height="9" rx="1" fill="#6D412C" />
              </svg>
            )}
            <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
              {enc007.keyTouched ? 'Chave enferrujada' : 'Tocar a chave'}
            </span>
          </button>
        )}

        {/* Organic rising vapor-stairs wisps drifting from uncovered cup toward the back cellar door (quietly echoes Cup 001 without any explicit arrow) */}
        {spatial007.steamLeanStrength > 0 && (
          <svg
            data-testid="cup007-leaning-steam"
            data-lean-strength={spatial007.steamLeanStrength.toFixed(2)}
            viewBox="0 0 560 360"
            aria-hidden="true"
            className="pointer-events-none absolute left-[840px] top-[248px] w-[420px] h-[290px] z-[19] transition-opacity duration-700"
            style={{ opacity: Number((0.45 + spatial007.steamLeanStrength * 0.48).toFixed(2)) }}
          >
            <defs>
              <filter id="steamSoft007" x="-15%" y="-15%" width="130%" height="130%">
                <feGaussianBlur stdDeviation="4.5" />
              </filter>
              <linearGradient id="steamFade007" x1="10%" y1="90%" x2="88%" y2="12%">
                <stop offset="0%" stopColor="rgba(232,216,192,0.44)" />
                <stop offset="55%" stopColor="rgba(222,204,178,0.28)" />
                <stop offset="100%" stopColor="rgba(216,198,172,0)" />
              </linearGradient>
            </defs>
            {/* Broad atmospheric vapor drift */}
            <path
              d="M66 302 C82 262, 118 258, 134 234 C150 212, 186 212, 206 186 C224 162, 260 162, 282 134 C302 108, 340 106, 376 74"
              fill="none"
              stroke="url(#steamFade007)"
              strokeWidth="22"
              strokeLinecap="round"
              filter="url(#steamSoft007)"
            />
            {/* Organic stepped vapor curls subtly reminiscent of Cup 001's vapor-stairs */}
            <path
              d="M74 294 C86 266, 118 264, 136 244 C152 224, 184 222, 202 198 C220 176, 254 172, 274 148 C294 124, 330 120, 366 88"
              fill="none"
              stroke="rgba(242,226,200,0.34)"
              strokeWidth="5.2"
              strokeLinecap="round"
              filter="url(#steamSoft007)"
            />
            {/* Secondary delicate rising threads curling off each warm shelf toward the low cellar door (Item 20) */}
            <path
              d="M126 248 C136 226, 154 220, 168 202 M194 202 C206 180, 226 174, 242 156 M268 152 C282 132, 304 124, 322 106 M340 94 C368 74, 410 66, 456 44"
              fill="none"
              stroke="rgba(246,232,210,0.34)"
              strokeWidth="3.1"
              strokeLinecap="round"
              filter="url(#steamSoft007)"
              className={world.reducedMotion ? '' : 'animate-pulse'}
            />
          </svg>
        )}

        {/* Item 11: Real architectural cellar door hotspot integrated directly over DOOR_STAGE_RECT (zero pasted card) */}
        {spatial007.canObserveDoorFromTable && !enc007.doorRecognized && onObserveCellarDoorFromTable007 && (
          <button
            type="button"
            data-testid="observe-door-from-table-007"
            onClick={onObserveCellarDoorFromTable007}
            style={{
              left: `${DOOR_STAGE_RECT.left}px`,
              top: `${DOOR_STAGE_RECT.top}px`,
              width: `${DOOR_STAGE_RECT.width}px`,
              height: `${DOOR_STAGE_RECT.height}px`,
            }}
            aria-label="Observar a porta do porão nos fundos do salão"
            className={`group absolute rounded-t-[130px] cursor-pointer z-[20] transition-all duration-300 focus-visible:outline-2 ${
              activeHintTarget === 'cellar_door_007'
                ? 'ring-1 ring-[#D8B579]/80 shadow-[inset_0_0_28px_rgba(216,181,121,0.28)]'
                : 'hover:bg-[#D8B579]/8'
            }`}
          >
            <span className="absolute left-1/2 top-4 -translate-x-1/2 px-3 py-1.5 text-xs text-[#E6D6BC] bg-[#15171D]/86 group-hover:bg-[#232630] border border-[#B17D43]/38 rounded-sm whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.75)]">
              Observar a porta nos fundos
            </span>
          </button>
        )}

        {/* Item 11: Connected architectural walk directly on DOOR_STAGE_RECT once recognized (table -> hall_mid -> cellar_threshold) */}
        {enc007.doorRecognized && (
          <button
            type="button"
            data-testid="toggle-zone-007"
            onClick={() =>
              onStepSpatialStage007 ? onStepSpatialStage007('hall_mid') : onToggleSpatialZone007()
            }
            style={{
              left: `${DOOR_STAGE_RECT.left}px`,
              top: `${DOOR_STAGE_RECT.top}px`,
              width: `${DOOR_STAGE_RECT.width}px`,
              height: `${DOOR_STAGE_RECT.height}px`,
            }}
            aria-label="Caminhar pelo salão até a porta do porão"
            className={`group absolute rounded-t-[130px] cursor-pointer z-[20] transition-all duration-300 focus-visible:outline-2 ${
              activeHintTarget === 'cellar_door_007'
                ? 'ring-1 ring-[#D8B579]/80 shadow-[inset_0_0_28px_rgba(216,181,121,0.3)]'
                : 'hover:bg-[#D8B579]/8'
            }`}
          >
            <span className="absolute left-1/2 top-4 -translate-x-1/2 px-3 py-1.5 text-xs text-[#E6D6BC] bg-[#15171D]/88 group-hover:bg-[#232630] border border-[#B17D43]/42 rounded-sm whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.75)]">
              Caminhar até a porta do porão
            </span>
          </button>
        )}
      </>
    );
  }

  // =========================================================================
  // XÍCARA 008 — O CAFÉ AMARGO (Interactive sugar scoop, spoon drag & stir ripples)
  // =========================================================================
  if (episodeId === '008') {
    const enc008 = world.encounter008;
    const sugarBowlPlate = resolveArtSlot('acucareiro008');
    const cupStage008 = mapCupToStageCoords(cup.x, cup.y);

    // Sugar bowl arrives ONLY after the conversation (zero supernatural overlays!)
    if (!enc008.sugarBowlArrived) return null;

    return (
      <>
        <button
          type="button"
          data-testid="sugar-bowl-008"
          data-art-slot="acucareiro008"
          data-sweetener-choice={enc008.sweetenerChoice}
          data-scoops={enc008.sugarScoopsAdded ?? 0}
          onClick={() => onScoopSugar008?.()}
          title="Colocar uma colher de açúcar no café"
          className="group absolute left-[846px] top-[604px] w-[96px] h-[82px] z-[22] cursor-pointer focus-visible:outline-2 rounded-sm transition-transform duration-300 hover:scale-105"
        >
          <SugarBowlIllustration
            slotSrc={sugarBowlPlate}
            alt="Açucareiro pousado ao alcance após a conversa"
          />
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
            Adoçar café
          </span>
        </button>

        {/* Draggable silver spoon with explicit empty / sugar-loaded state (§10) */}
        {(() => {
          const spoonHasSugar = Boolean(world.tableObjects.colher.spoonHasSugar);
          return (
            <button
              type="button"
              data-testid="sugar-spoon-008"
              data-stir-count={enc008.stirCount ?? 0}
              data-spoon-has-sugar={spoonHasSugar ? 'true' : 'false'}
              onPointerDown={(e) => {
                onInterruptAssistedHint?.();
                spoonDrag008Ref.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  moved: false,
                  loadedDuringDrag: false,
                };
                setSugarSpoonDragging008(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                if (paused) return;
                const drag = spoonDrag008Ref.current;
                if (!drag || e.buttons === 0) return;
                const dx = (e.clientX - drag.startX) / Math.max(0.25, stageScale);
                const dy = (e.clientY - drag.startY) / Math.max(0.25, stageScale);
                if (Math.hypot(dx, dy) > 8) drag.moved = true;
                setSugarSpoonOffset008({ x: dx, y: dy });
                // Passing empty spoon over sugar bowl center (894, 589) loads sugar onto the spoon!
                const spoonX = 960 + dx;
                const spoonY = 584 + dy;
                const distToSugarBowl = Math.hypot(spoonX - 894, spoonY - 589);
                if (drag.moved && !spoonHasSugar && !drag.loadedDuringDrag && distToSugarBowl < 66) {
                  drag.loadedDuringDrag = true;
                  onLoadSugarOntoSpoon?.();
                }
              }}
              onPointerUp={(e) => {
                const drag = spoonDrag008Ref.current;
                spoonDrag008Ref.current = null;
                setSugarSpoonDragging008(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                const dropX = 960 + sugarSpoonOffset008.x;
                const dropY = 584 + sugarSpoonOffset008.y;
                const distToCup = Math.hypot(dropX - cupStage008.x, dropY - cupStage008.y);
                setSugarSpoonOffset008({ x: 0, y: 0 });
                if (paused) return;
                if (drag?.moved) {
                  e.currentTarget.dataset.dropped = '1';
                  if (distToCup < 126) {
                    if (onUseSpoonOnCup) {
                      onUseSpoonOnCup();
                    } else if (spoonHasSugar || drag.loadedDuringDrag) {
                      onScoopSugar008?.();
                    } else {
                      onStirCoffee008?.();
                    }
                  }
                }
              }}
              onPointerCancel={() => {
                spoonDrag008Ref.current = null;
                setSugarSpoonDragging008(false);
                setSugarSpoonOffset008({ x: 0, y: 0 });
              }}
              onClick={(e) => {
                if (e.currentTarget.dataset.dropped === '1') {
                  e.currentTarget.dataset.dropped = '0';
                  return;
                }
                if (onUseSpoonOnCup) {
                  onUseSpoonOnCup();
                } else {
                  onStirCoffee008?.();
                }
              }}
              title={
                spoonHasSugar
                  ? 'Colher com açúcar · leve até a xícara ou clique para adoçar'
                  : 'Passe no açucareiro para colher açúcar ou leve à xícara para mexer'
              }
              className={`group absolute left-[924px] top-[618px] w-[72px] h-[44px] touch-none select-none z-[23] focus-visible:outline-2 rounded-sm ${
                sugarSpoonDragging008 ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{
                transform: `translate(${sugarSpoonOffset008.x}px, ${sugarSpoonOffset008.y}px) rotate(-14deg)`,
                transition: sugarSpoonDragging008 ? 'none' : 'transform 340ms ease-out',
              }}
            >
              <img
                src={ASSETS.colherSprite}
                alt={
                  spoonHasSugar
                    ? 'Colher de prata carregada com açúcar branco'
                    : 'Colher de prata vazia ao lado do açucareiro'
                }
                draggable={false}
                className="w-full h-full object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.85)]"
              />
              {/* Visible white crystalline sugar mound in the spoon bowl whenever loaded */}
              {spoonHasSugar && (
                <svg
                  data-testid="spoon-sugar-mound-008"
                  viewBox="0 0 72 44"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <ellipse cx="22" cy="21" rx="9" ry="5.5" fill="#FBF6EC" opacity="0.95" />
                  <ellipse cx="22" cy="19.5" rx="5.5" ry="3.2" fill="#FFFFFF" opacity="0.92" />
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[10.5px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
                {spoonHasSugar ? 'Levar açúcar à xícara' : 'Colher açúcar ou mexer'}
              </span>
            </button>
          );
        })()}

        {/* Visible concentric coffee ripples & dissolving sugar crystals on the player's cup (§29) */}
        {(stirRippleActive008 || sugarDissolveActive008) && (
          <svg
            data-testid={
              sugarDissolveActive008 ? 'coffee-sugar-dissolve-008' : 'coffee-stir-ripple-008'
            }
            viewBox="0 0 120 48"
            aria-hidden="true"
            className="pointer-events-none absolute z-[24]"
            style={{
              left: `${cupStage008.x - 42}px`,
              top: `${cupStage008.y - 36}px`,
              width: '84px',
              height: '34px',
            }}
          >
            <ellipse
              cx="60"
              cy="24"
              rx="22"
              ry="7"
              fill="none"
              stroke="#E6C994"
              strokeWidth="1.2"
              opacity="0.72"
              className="animate-ping"
            />
            <ellipse
              cx="60"
              cy="24"
              rx="34"
              ry="11"
              fill="none"
              stroke="#D8B579"
              strokeWidth="0.9"
              opacity="0.45"
            />
            {sugarDissolveActive008 && (
              <g fill="#FBF5E8" opacity="0.82">
                <circle cx="54" cy="22" r="1.4" />
                <circle cx="61" cy="25" r="1.2" />
                <circle cx="66" cy="21" r="1.1" />
                <circle cx="58" cy="27" r="1" opacity="0.65" />
                <circle cx="64" cy="26" r="0.9" opacity="0.58" />
              </g>
            )}
          </svg>
        )}
      </>
    );
  }

  // =========================================================================
  // XÍCARA 009 — A CADEIRA VAZIA
  // =========================================================================
  if (episodeId === '009') {
    const enc009 = world.encounter009;
    const chairPlate = resolveArtSlot('cadeiraAdulta004');
    const secondCupPlate = resolveArtSlot('segundaXicara004');
    const resolvedSilentPhase009: PourSequencePhase =
      silentPourPhase009 ?? (isSilentPourAnimating009 ? 'pouring' : 'idle');
    const isSilentPourActive009 = resolvedSilentPhase009 !== 'idle';
    const isSilentStreamFlowing009 =
      resolvedSilentPhase009 === 'pouring' && Boolean(silentPourGeometry009);
    const cup009AlignDx =
      resolvedSilentPhase009 === 'approaching' || resolvedSilentPhase009 === 'pouring'
        ? (silentPourGeometry009?.cupAlignDx ?? 0)
        : 0;
    const effectiveCup009 = getCup009EffectivePositions(cup009AlignDx);
    const { adultChairRect, ironKettleRestRect } = CUP_009_STAGE_GEOMETRY;
    const persistedChairPos = getPersistedChair009Position(world);
    const chairPlacementTransform =
      persistedChairPos === 'inclinada_janela'
        ? 'translate(-44px, -6px) rotate(-5deg)'
        : persistedChairPos === 'afastada'
          ? 'translate(46px, 4px) rotate(3deg)'
          : enc009.chairCreaked
            ? 'translateY(2.5px) rotate(0.9deg)'
            : 'none';

    return (
      <>
        {/* Adult empty carved oak chair directly beside protagonist (NEVER cadeira_pequena!) */}
        <button
          type="button"
          data-testid="adult-empty-chair-009"
          data-art-slot="cadeiraAdulta004"
          data-creaked={enc009.chairCreaked ? 'true' : 'false'}
          data-chair-position={persistedChairPos}
          onClick={onListenChairCreak009}
          title="Escutar a cadeira adulta vazia ao seu lado"
          style={{
            left: `${adultChairRect.left}px`,
            top: `${adultChairRect.top}px`,
            width: `${adultChairRect.width}px`,
            height: `${adultChairRect.height}px`,
            transform: chairPlacementTransform,
          }}
          className="group absolute cursor-pointer focus-visible:outline-2 rounded-sm z-[14] transition-transform duration-700"
        >
          {enc009.chairCreaked && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-3 h-7 rounded-full blur-md opacity-45"
              style={{
                background: 'radial-gradient(circle, rgba(216,181,121,0.45) 0%, transparent 74%)',
              }}
            />
          )}
          <AdultChairIllustration
            slotSrc={chairPlate}
            alt="Cadeira adulta vazia encostada à mesa ao seu lado"
          />
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
            {persistedChairPos === 'inclinada_janela'
              ? 'Cadeira voltada à janela'
              : persistedChairPos === 'afastada'
                ? 'Cadeira a um passo da mesa'
                : enc009.chairCreaked
                  ? 'A madeira assentou devagar'
                  : 'Cadeira vazia ao lado'}
          </span>
        </button>

        {/* Finite quiet visual dark coffee stream — 60fps entry, flow shimmer, cup ripples, and spout pinch-off */}
        {isSilentStreamFlowing009 && silentPourGeometry009 && (
          <AnimatedPourStream
            arc={silentPourGeometry009.arc}
            pourPhase={resolvedSilentPhase009}
            durationMs={POUR_SEQUENCE_TIMINGS_MS.silent009.pouring}
            paused={paused}
            reducedMotion={world.reducedMotion}
            testId="silent-pour-stream-009"
          />
        )}

        {/* Second cup resting before the empty adult chair — stays EMPTY during approaching and fills GRADUALLY during pouring (Part IV — Item 14) */}
        {(() => {
          const computedFillProgress009 =
            resolvedSilentPhase009 === 'approaching'
              ? 0
              : resolvedSilentPhase009 === 'pouring'
                ? Math.max(0, Math.min(1, silentPourFillProgress009 ?? 0.5))
                : resolvedSilentPhase009 === 'retreating' || enc009.secondCupServed
                  ? 1
                  : 0;
          const secondCupVisuallyFilled = computedFillProgress009 >= 0.12;
          const useFilledPlate = computedFillProgress009 >= 0.94;
          return (
            <button
              type="button"
              data-testid="untouched-second-cup-009"
              data-art-slot="segundaXicara004"
              data-served={enc009.secondCupServed ? 'true' : 'false'}
              data-visually-filled={secondCupVisuallyFilled ? 'true' : 'false'}
              data-fill-progress={computedFillProgress009.toFixed(2)}
              data-untouched={enc009.secondCupUntouched ? 'true' : 'false'}
              data-pour-phase={resolvedSilentPhase009}
              data-cup-align-dx={cup009AlignDx}
              onClick={() => onMaterialGesture?.('touch_untouched_cup_009')}
              title={
                secondCupVisuallyFilled
                  ? 'Sentir o calor à distância da segunda xícara intocada'
                  : 'Observar a segunda xícara ainda vazia diante da cadeira'
              }
              style={{
                left: `${effectiveCup009.cupRect.left}px`,
                top: `${effectiveCup009.cupRect.top}px`,
                width: `${effectiveCup009.cupRect.width}px`,
                height: `${effectiveCup009.cupRect.height}px`,
                transition: world.reducedMotion
                  ? 'none'
                  : 'left 480ms cubic-bezier(0.22, 1, 0.36, 1), top 480ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="group absolute z-[21] cursor-pointer focus-visible:outline-2 rounded-sm"
            >
              <img
                src={useFilledPlate ? secondCupPlate ?? ASSETS.xicara : ASSETS.xicaraVazia}
                alt={
                  secondCupVisuallyFilled
                    ? 'Segunda xícara servida e intocada diante da cadeira vazia'
                    : 'Segunda xícara ainda vazia diante da cadeira ao seu lado'
                }
                className="w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] brightness-[0.86] transition-transform duration-300 group-hover:scale-[1.02]"
              />
              {!useFilledPlate && (
                <svg
                  viewBox="0 0 120 44"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[22.5%] top-[19.5%] w-[49%] h-[18%]"
                >
                  {/* Stoneware empty inner bowl */}
                  <ellipse cx="60" cy="22" rx="52" ry="16" fill="#5e5043" opacity="0.95" />
                  <ellipse cx="60" cy="24" rx="42" ry="12" fill="#463a30" opacity="0.94" />
                  {/* Continuous rising dark coffee meniscus synchronized to silent iron-kettle pour */}
                  {computedFillProgress009 > 0.01 && (
                    <>
                      <ellipse
                        cx="60"
                        cy={Number((29.5 - computedFillProgress009 * 8).toFixed(2))}
                        rx={Number((24 + computedFillProgress009 * 27).toFixed(2))}
                        ry={Number((6.2 + computedFillProgress009 * 8.6).toFixed(2))}
                        fill="#170b06"
                        opacity={Number(Math.min(0.96, 0.55 + computedFillProgress009 * 0.41).toFixed(2))}
                      />
                      <ellipse
                        cx="52"
                        cy={Number((27.5 - computedFillProgress009 * 7.8).toFixed(2))}
                        rx={Number((10 + computedFillProgress009 * 11).toFixed(2))}
                        ry={Number((2.2 + computedFillProgress009 * 2.2).toFixed(2))}
                        fill="#d8b579"
                        opacity={Number((0.12 + computedFillProgress009 * 0.14).toFixed(2))}
                      />
                      {resolvedSilentPhase009 === 'pouring' && (
                        <ellipse
                          cx="60"
                          cy={Number((29 - computedFillProgress009 * 7.6).toFixed(2))}
                          rx={Number((12 + ((computedFillProgress009 * 4) % 1) * 18).toFixed(1))}
                          ry={Number((3.2 + ((computedFillProgress009 * 4) % 1) * 5.2).toFixed(1))}
                          fill="none"
                          stroke="#D8B579"
                          strokeWidth="1.2"
                          opacity={Number((0.48 * (1 - ((computedFillProgress009 * 4) % 1))).toFixed(2))}
                        />
                      )}
                    </>
                  )}
                </svg>
              )}
              <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/90 text-[10px] font-serif-editorial italic text-[#D9C7AB] whitespace-nowrap rounded-sm pointer-events-none">
                {secondCupVisuallyFilled ? 'Xícara intocada' : 'Segunda xícara vazia'}
              </span>
            </button>
          );
        })()}

        {/* Dedicated matte cast-iron kettle resting on the oak table ONLY when Bode is not holding it during silent service */}
        {enc009.ironKettleUsed && !isSilentPourActive009 && (
          <button
            type="button"
            data-testid="iron-kettle-009"
            data-pouring="false"
            onClick={() => onMaterialGesture?.('touch_iron_kettle_009')}
            title="Sentir o ferro fosco do bule"
            style={{
              left: `${ironKettleRestRect.left}px`,
              top: `${ironKettleRestRect.top}px`,
              width: `${ironKettleRestRect.width}px`,
              height: `${ironKettleRestRect.height}px`,
            }}
            className="group absolute z-[20] cursor-pointer focus-visible:outline-2 rounded-sm transition-all duration-700"
          >
            <img
              src={ASSETS.buleFerro009}
              alt="Bule de ferro escuro pousado em silêncio sobre o carvalho"
              className="w-full h-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.9)] transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/90 text-[10px] font-serif-editorial italic text-[#D9C7AB] whitespace-nowrap rounded-sm pointer-events-none">
              Bule de ferro fosco
            </span>
          </button>
        )}
      </>
    );
  }

  // =========================================================================
  // XÍCARA 010 — A VOZ ATRÁS DA PORTA
  // =========================================================================
  const enc010 = world.encounter010;
  const lowDoorPlate = resolveArtSlot('portaAtrasCadeira010');
  const chairPlate = resolveArtSlot('cadeiraAdulta004');
  const meniscusDepth = Math.round(enc010.doorCupFill * 100);
  const hasHeardDoorEvents = enc010.heardEvents.length > 0;
  const canDirectListen010 =
    enc010.stepId === 'm010_chegada_porta_atras' ||
    enc010.stepId === 'm010_arranhao' ||
    enc010.stepId === 'm010_nao' ||
    enc010.stepId === 'm010_chega' ||
    enc010.stepId === 'm010_eu_avisei';
  const showNapkinOnTable010 =
    enc010.stepId === 'm010_ultima_batida' ||
    enc010.stepId === 'm010_guardanapo_escuta' ||
    enc010.stepId === 'm010_silencio_livre' ||
    enc010.napkinOption !== 'untouched';

  // Meniscus geometry for the threshold floor cup so liquid drop is plainly legible
  const floorMeniscusY =
    enc010.doorCupReductionStage >= 2 ? 32 : enc010.doorCupReductionStage === 1 ? 26 : 20;
  const floorMeniscusRx =
    enc010.doorCupReductionStage >= 2 ? 12 : enc010.doorCupReductionStage === 1 ? 16 : 20;
  const floorMeniscusRy =
    enc010.doorCupReductionStage >= 2 ? 3.5 : enc010.doorCupReductionStage === 1 ? 5 : 6.4;

  return (
    <>
      {/* Low door behind the adult chair — positioned cleanly above oak table horizon */}
      <button
        type="button"
        data-testid="low-door-behind-chair-010"
        data-art-slot="portaAtrasCadeira010"
        data-spatial-zone={enc010.spatialZone}
        data-direct-listen-ready={canDirectListen010 ? 'true' : 'false'}
        onClick={() => {
          if (onDirectListenDoor010) {
            onDirectListenDoor010();
          } else {
            onToggleDoorBehindChairFocus010();
          }
        }}
        title={
          canDirectListen010
            ? 'Escutar junto à porta baixa atrás da cadeira'
            : 'Observar a porta baixa atrás da cadeira'
        }
        className="group absolute left-[1216px] top-[196px] w-[178px] h-[278px] cursor-pointer focus-visible:outline-2 rounded-sm z-[11]"
      >
        {lowDoorPlate ? (
          <img
            src={lowDoorPlate}
            alt="Porta baixa de madeira escura atrás da cadeira"
            className="w-full h-full object-contain"
          />
        ) : (
          <svg
            viewBox="0 0 178 278"
            className="w-full h-full drop-shadow-[0_16px_26px_rgba(0,0,0,0.88)]"
          >
            <defs>
              <linearGradient id="lowDoorFrame010" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2A2019" />
                <stop offset="50%" stopColor="#18120E" />
                <stop offset="100%" stopColor="#0E0B09" />
              </linearGradient>
              <linearGradient id="lowDoorWood010" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#140F0C" />
                <stop offset="45%" stopColor="#221913" />
                <stop offset="85%" stopColor="#1A130F" />
                <stop offset="100%" stopColor="#100C09" />
              </linearGradient>
            </defs>
            {/* Subtle warm threshold spill beneath closed low door */}
            <ellipse
              cx="89"
              cy="266"
              rx="68"
              ry="10"
              fill={hasHeardDoorEvents ? 'rgba(216,181,121,0.24)' : 'rgba(216,181,121,0.12)'}
            />
            {/* Dark low doorframe recessed behind the chair */}
            <rect x="18" y="18" width="142" height="248" rx="3" fill="url(#lowDoorFrame010)" stroke="#493527" strokeWidth="3.2" />
            <rect x="28" y="28" width="122" height="228" fill="url(#lowDoorWood010)" stroke="#33251B" strokeWidth="1.2" />
            {/* Subtle dark wood grain planks */}
            <g stroke="#0D0907" strokeWidth="0.9" opacity="0.55">
              <line x1="68" y1="29" x2="68" y2="255" />
              <line x1="110" y1="29" x2="110" y2="255" />
            </g>
            {/* Recessed wooden panels with warm bevels */}
            <rect x="42" y="44" width="94" height="80" fill="#15100D" stroke="#39291E" strokeWidth="1.1" />
            <rect x="45" y="47" width="88" height="74" fill="none" stroke="rgba(168,132,96,0.12)" strokeWidth="0.7" />
            <rect x="42" y="138" width="94" height="102" fill="#15100D" stroke="#39291E" strokeWidth="1.1" />
            <rect x="45" y="141" width="88" height="96" fill="none" stroke="rgba(168,132,96,0.12)" strokeWidth="0.7" />
            {/* Aged iron/brass knob with warm candle glint */}
            <circle cx="132" cy="154" r="7" fill="rgba(0,0,0,0.45)" />
            <circle cx="132" cy="152" r="5.2" fill="#544233" stroke="#9B7E5E" strokeWidth="0.9" />
            <circle cx="133.5" cy="150.5" r="1.5" fill="rgba(232,196,144,0.55)" />
            {/* Faint horizontal scratch marks near lower panel once scratch is heard */}
            {enc010.heardEvents.includes('scratch') && (
              <g stroke="#8F7660" strokeWidth="1.15" opacity="0.68">
                <line x1="60" y1="190" x2="88" y2="196" />
                <line x1="64" y1="198" x2="93" y2="203" />
                <line x1="68" y1="205" x2="86" y2="209" />
              </g>
            )}
            {/* Diegetic subtle acoustic resonance arcs around the lower panel once sound/voice is heard */}
            {hasHeardDoorEvents && (
              <g fill="none" stroke="#D8B579" strokeLinecap="round" opacity="0.34">
                <path d="M52 174 Q89 156 126 174" strokeWidth="1" />
                {enc010.heardEvents.length >= 3 && (
                  <path d="M44 162 Q89 140 134 162" strokeWidth="0.85" opacity="0.7" />
                )}
              </g>
            )}
          </svg>
        )}
        <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
          {canDirectListen010 ? 'Escutar na porta baixa' : 'Porta baixa atrás da cadeira'}
        </span>
      </button>

      {/* Adult chair placed slightly left & ahead of the low door so the sill cup stays unobstructed */}
      <div
        data-testid="adult-chair-010"
        data-art-slot="cadeiraAdulta004"
        className="pointer-events-none absolute left-[1136px] top-[314px] w-[158px] h-[242px] z-[13] opacity-90"
      >
        <AdultChairIllustration
          slotSrc={chairPlate}
          alt="Cadeira adulta diante da porta baixa"
        />
      </div>

      {/* Cup placed on the illuminated floor sill before the low door — EMPTY on arrival, served after "Não.", then drops cleanly */}
      <button
        type="button"
        data-testid="floor-door-cup-010"
        data-served={enc010.doorCupServed ? 'true' : 'false'}
        data-fill={enc010.doorCupFill.toFixed(2)}
        data-stage={enc010.doorCupReductionStage}
        onClick={() => onMaterialGesture?.('touch_floor_cup_010')}
        title={
          enc010.doorCupServed
            ? 'Observar a xícara pousada na soleira da porta baixa'
            : 'Observar a xícara ainda vazia na soleira da porta baixa'
        }
        className="group absolute left-[1264px] top-[404px] w-[84px] h-[64px] z-[14] cursor-pointer focus-visible:outline-2 rounded-sm"
      >
        <svg
          viewBox="0 0 84 64"
          aria-label={
            enc010.doorCupServed
              ? `Xícara pousada no chão diante da porta baixa (${meniscusDepth}% de café)`
              : 'Xícara ainda vazia pousada na soleira diante da porta baixa'
          }
          className="w-full h-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.95)] transition-transform duration-300 group-hover:scale-105"
        >
          <defs>
            <linearGradient id="stonewareCup010" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B89F80" />
              <stop offset="55%" stopColor="#8E7458" />
              <stop offset="100%" stopColor="#5D4834" />
            </linearGradient>
            <linearGradient id="stonewareSaucer010" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8A7156" />
              <stop offset="50%" stopColor="#AA9071" />
              <stop offset="100%" stopColor="#614B36" />
            </linearGradient>
          </defs>
          {/* Warm threshold floor shadow */}
          <ellipse cx="42" cy="54" rx="34" ry="8" fill="rgba(0,0,0,0.78)" />
          {/* Aged stoneware saucer */}
          <ellipse cx="42" cy="48" rx="31" ry="8.5" fill="url(#stonewareSaucer010)" stroke="#4C3826" strokeWidth="1" />
          <ellipse cx="42" cy="47.5" rx="20" ry="5" fill="#775E45" />
          {/* Aged stoneware cup body */}
          <path
            d="M21 20 L25 43 Q42 51 59 43 L63 20 Z"
            fill="url(#stonewareCup010)"
            stroke="#523D2B"
            strokeWidth="1"
          />
          {/* Cup handle */}
          <path
            d="M61 24 C70 24, 70 37, 59 38"
            fill="none"
            stroke="#977D60"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Interior rim */}
          <ellipse cx="42" cy="20" rx="21" ry="7.2" fill="#9E8466" stroke="#5D4631" strokeWidth="1" />
          {enc010.doorCupServed ? (
            <>
              {/* Smoothly animated dark coffee meniscus dropping across 0.86 -> 0.52 -> 0.22 */}
              <ellipse
                cx="42"
                cy={floorMeniscusY}
                rx={floorMeniscusRx}
                ry={floorMeniscusRy}
                fill={enc010.doorCupReductionStage >= 2 ? '#2A150B' : '#180B05'}
                opacity={enc010.doorCupReductionStage >= 2 ? 0.8 : 0.96}
                className="transition-all duration-700 ease-out"
              />
              {/* Subtle warm glint on liquid */}
              <path
                d={`M${42 - floorMeniscusRx * 0.55} ${floorMeniscusY - 1} Q42 ${floorMeniscusY - floorMeniscusRy * 0.65} ${42 + floorMeniscusRx * 0.4} ${floorMeniscusY - 1}`}
                fill="none"
                stroke="#D8B579"
                strokeWidth="0.9"
                opacity={enc010.doorCupReductionStage >= 2 ? 0.25 : 0.52}
                className="transition-all duration-700 ease-out"
              />
            </>
          ) : (
            /* Pale empty ceramic interior before Bode serves coffee after "Não." */
            <ellipse cx="42" cy="22" rx="16" ry="4.8" fill="#7A644E" opacity="0.92" />
          )}
        </svg>
        <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-4 left-1/2 -translate-x-1/2 text-[10px] font-serif-editorial italic text-[#D5C3A8] bg-[#13151B]/90 px-2 py-0.5 rounded-sm whitespace-nowrap pointer-events-none">
          {!enc010.doorCupServed
            ? 'Soleira · xícara vazia'
            : enc010.doorCupReductionStage >= 2
              ? 'Soleira · quase vazia'
              : enc010.doorCupReductionStage === 1
                ? 'Soleira · café baixou'
                : 'Soleira · café servido'}
        </span>
      </button>

      {/* Optional napkin on the table — clickable at the end of the knocks to open writing directly */}
      {showNapkinOnTable010 && (
        <button
          type="button"
          data-testid="napkin-note-010"
          data-napkin-option={enc010.napkinOption}
          data-started-phrase={enc010.napkinStartedPhrase ? 'true' : 'false'}
          onClick={() => onDirectTapNapkin010?.()}
          title={
            enc010.stepId === 'm010_ultima_batida'
              ? 'Olhar o guardanapo ao lado da sua mão'
              : 'Guardanapo sobre a mesa'
          }
          className={`text-left absolute left-[760px] top-[614px] w-[172px] px-3.5 py-2.5 bg-[#DDD2BD]/94 border border-[#9B8B71] rounded-[2px] shadow-[0_12px_20px_rgba(0,0,0,0.82)] -rotate-2 z-[22] transition-transform duration-300 ${
            enc010.stepId === 'm010_ultima_batida'
              ? 'cursor-pointer hover:scale-[1.03] hover:border-[#D8B579]'
              : 'cursor-default'
          }`}
        >
          <p className="font-serif-editorial italic text-[12px] leading-snug text-[#271F19]">
            {enc010.napkinStartedPhrase
              ? `“${enc010.napkinStartedPhrase}”`
              : 'Guardanapo dobrado ao lado da sua mão.'}
          </p>
        </button>
      )}
    </>
  );
};
