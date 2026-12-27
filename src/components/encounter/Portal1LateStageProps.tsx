import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import { experienceClock } from '../../game/experienceClock';
import {
  Animal011SpriteKey,
  computeAnimal011StagePlacement,
  computeCordGeometry015,
  computeCup013SpoonBowlPos,
  computeLanternFlameOrigin016,
  CORD_ANCHOR_015,
  CORD_MAX_LENGTH_015,
  CUP012_DEFAULT_X,
  CUP012_DEFAULT_Y,
  evaluateAnimalPresence011,
  evaluateCellarArchitectureLight016,
  evaluateCellarObjectReveal016,
  getStepsRegionForView016,
  getStepTargetForView016,
  isKnifeOnCordZone015,
  KNIFE_SPRITE_GEOMETRY_015,
  Portal1LateMorningId,
  resolveCup012BoundaryMove,
  resolveCup013PostBellDropDecision,
  SALT_BOUNDARY_X_012,
  SHELF_ITEM_POSITIONS_016,
  solveLanternPositionForFlameTarget016,
} from '../../game/morningsPortal1Late';
import {
  computeLantern016RigGeometry,
  LANTERN_016_MATERIAL_ANCHORS,
} from '../../game/materialArtSpec';
import { ProgressiveHintTarget } from '../../game/progressiveHints';
import { applyGrabOffset, computeGrabOffset } from '../../game/progressiveHintsHelpers';
import {
  CellarShelfItemId016,
  Encounter016DescentView,
  Portal1ObjectId017,
  WorldState,
} from '../../game/types';
import { clientToCoverPercent, useCoverFrame } from '../../utils/coverFrame';
import { HAND_SPRITE_LANDMARKS, PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';

interface Portal1LateStagePropsProps {
  world: WorldState;
  episodeId: Portal1LateMorningId;
  paused?: boolean;
  isHallContemplation: boolean;
  onManipulatingChange?: (manipulating: boolean) => void;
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
  playerCupStagePct?: { x: number; y: number };
  onTestCupCordTension015?: (dragPos?: { x: number; y: number }) => void;
  onCutCord015?: (
    actor: 'player' | 'bode',
    knifePos?: { x: number; y: number },
    options?: { accessibleShortcut?: boolean }
  ) => void;
  onFinishBodeKnifeCleanup015?: () => void;
  onMoveCupFreely015?: (targetPos?: { x: number; y: number }) => void;
  onLightLantern016?: () => void;
  onSetCellarDescentView016?: (view: Encounter016DescentView) => void;
  onMoveLanternBeam016?: (x: number, y: number) => void;
  onInspectShelfItem016?: (item: CellarShelfItemId016) => void;
  onMoveTableObject017?: (obj: Portal1ObjectId017, x: number, y: number) => void;
  onRotateMarkedCup017?: () => void;
  onInspectSmallChair017?: () => void;
  onEnterRuptura1Passage?: () => void;
  activeHintTarget?: ProgressiveHintTarget | null;
  onAdvanceBoundaryStage012?: () => void;
  onInterruptAssistedHint?: () => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

const OBJECT_017_ACCESSIBLE_LABELS: Record<Portal1ObjectId017, string> = {
  xicara_marcada: 'Xícara marcada (arrastar livremente ou girar para ver a lasca)',
  faca_limpa: 'Faca pequena e limpa (arrastar livremente)',
  guardanapo_nao: 'Guardanapo dobrado “Não” (arrastar livremente)',
  tigela_agua: 'Tigela rasa de água (arrastar livremente)',
  lampiao: 'Lampião de latão aceso (arrastar livremente)',
  sal: 'Montinho de sal fino (arrastar livremente)',
};

const SHELF_016_META: {
  id: CellarShelfItemId016;
  label: string;
  memoryLink: string;
}[] = [
  {
    id: 'frasco_medo',
    label: 'Frasco “Medo”',
    memoryLink: 'O mesmo vidro rotulado “Medo” da estante lá em cima.',
  },
  {
    id: 'guardanapo_nao',
    label: 'Guardanapo “Não”',
    memoryLink: 'O papel dobrado onde o primeiro “Não” ficou guardado.',
  },
  {
    id: 'pano_manchado',
    label: 'Pano manchado',
    memoryLink: 'O pano escuro manchado de café da manhã da luz forte.',
  },
  {
    id: 'faca_limpa',
    label: 'Faca limpa',
    memoryLink: 'A lâmina limpa que cortou a corda da xícara na mesa.',
  },
];

// Deterministic organic salt crystal coordinates for Cup 012 & 013 tabletop continuity
const SALT_CRYSTALS = Array.from({ length: 42 }, (_, idx) => {
  const t = idx / 41;
  const jitterX = Math.sin(idx * 12.7) * 6.5;
  const jitterY = Math.cos(idx * 7.3) * 3.2;
  const r = 1.1 + ((idx * 17) % 5) * 0.35;
  return {
    x: 40 + jitterX + Math.sin(t * Math.PI * 2.4) * 5,
    y: 8 + t * 184 + jitterY,
    r,
    opacity: 0.45 + ((idx * 13) % 5) * 0.11,
  };
});

function toContainerPercent(
  el: HTMLElement | null,
  clientX: number,
  clientY: number
): { x: number; y: number } | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)),
    y: Math.max(6, Math.min(94, ((clientY - rect.top) / rect.height) * 100)),
  };
}

export const Portal1LateStageProps: React.FC<Portal1LateStagePropsProps> = ({
  world,
  episodeId,
  paused = false,
  isHallContemplation,
  onManipulatingChange,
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
  playerCupStagePct,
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
  activeHintTarget = null,
  onAdvanceBoundaryStage012,
  onInterruptAssistedHint,
  onHandTargetChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const table017Ref = useRef<HTMLDivElement | null>(null);
  const coverFrame = useCoverFrame(containerRef, 16 / 9);

  // Local transient drag previews (cleared immediately on pause, perspective shift, or cancel)
  const [drag011, setDrag011] = useState<{
    kind: 'bowl' | 'cloth';
    surface: 'table' | 'floor';
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);

  const [dragCup012, setDragCup012] = useState<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    rawX: number;
    rawY: number;
    visualX: number;
    visualY: number;
    hitBoundary: boolean;
    slidingAlongBoundary: boolean;
    moved: boolean;
  } | null>(null);

  const [dragSpoon013, setDragSpoon013] = useState<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const dragSpoon013Ref = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const midTransferSent013Ref = useRef<boolean>(false);
  const [postBellHoverPos013, setPostBellHoverPos013] = useState<{ x: number; y: number } | null>(null);
  const [sugarPouring013, setSugarPouring013] = useState<{
    spoonPos: { x: number; y: number };
    bowlPos: { x: number; y: number };
    cupOpeningPos: { x: number; y: number };
  } | null>(null);
  const sugarPourCancel013Ref = useRef<(() => void) | null>(null);
  useEffect(() => {
    return () => {
      sugarPourCancel013Ref.current?.();
      sugarPourCancel013Ref.current = null;
    };
  }, [episodeId]);
  const saltContactSound012Ref = useRef<boolean>(false);

  const [drag015, setDrag015] = useState<{
    kind: 'cup' | 'knife';
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    rawX: number;
    rawY: number;
    visualX: number;
    visualY: number;
    moved: boolean;
  } | null>(null);

  const [draggingLantern016, setDraggingLantern016] = useState<number | null>(null);
  const lanternSweepCancelsRef = useRef<Array<() => void>>([]);
  const cancelLanternSweep016 = () => {
    for (const cancel of lanternSweepCancelsRef.current) {
      cancel();
    }
    lanternSweepCancelsRef.current = [];
  };
  const sweepLanternBeamTo016 = (targetX: number, targetY: number, afterReach?: () => void) => {
    cancelLanternSweep016();
    const startX = world.encounter016.lanternX ?? 34;
    const startY = world.encounter016.lanternY ?? 48;
    const dist = Math.hypot(targetX - startX, targetY - startY);
    if (world.reducedMotion || dist < 4) {
      onMoveLanternBeam016?.(targetX, targetY);
      afterReach?.();
      return;
    }
    const steps = [0.36, 0.72, 1];
    steps.forEach((t, idx) => {
      const delay = idx * 85;
      const cancel = experienceClock.setTimeout(() => {
        const nx = Math.round(startX + (targetX - startX) * t);
        const ny = Math.round(startY + (targetY - startY) * t);
        onMoveLanternBeam016?.(nx, ny);
        if (idx === steps.length - 1) {
          afterReach?.();
        }
      }, delay);
      lanternSweepCancelsRef.current.push(cancel);
    });
  };

  const [drag017, setDrag017] = useState<{
    objId: Portal1ObjectId017;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const [chairAnchorNote015, setChairAnchorNote015] = useState<string | null>(null);
  const [bodeKnifeCleanupProgress015, setBodeKnifeCleanupProgress015] = useState<number>(0);
  const [cordCutRecoil015, setCordCutRecoil015] = useState<number>(1);
  const prevCordCut015Ref = useRef<boolean>(world.encounter015.cordCut);
  const knifeCleanupOrigin015Ref = useRef<{ x: number; y: number; angleDeg: number }>({
    x: 63,
    y: 63,
    angleDeg: KNIFE_SPRITE_GEOMETRY_015.restAngleDeg,
  });

  useEffect(() => {
    if (!chairAnchorNote015) return;
    return experienceClock.setTimeout(() => setChairAnchorNote015(null), 4200);
  }, [chairAnchorNote015]);

  useEffect(() => {
    if (episodeId !== '015') {
      setChairAnchorNote015(null);
    }
  }, [episodeId]);

  const isAnyDragging = Boolean(
    drag011 || dragCup012 || dragSpoon013 || drag015 || draggingLantern016 !== null || drag017
  );

  // Notify parent MorningEncounterView whenever pointer manipulation starts/ends
  useEffect(() => {
    onManipulatingChange?.(isAnyDragging);
  }, [isAnyDragging, onManipulatingChange]);

  // Report live physical hand target for 013 spoon (+ bell mid-air halt), 015 cup/knife, and 016 lantern (Items 4, 15, 16, 19, 23)
  // Item 23: Pausing NEVER detaches the player's hand — experienceClock freezes motion in place.
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (isHallContemplation) {
      onHandTargetChange(null);
      return;
    }
    if (episodeId === '013') {
      const enc013 = world.encounter013;
      const spoonFrozenByBell = Boolean(enc013.bellRung && enc013.sugarDecision === 'none');
      if (dragSpoon013) {
        onHandTargetChange({
          x: (dragSpoon013.x / 100) * 1600 + 22,
          y: (dragSpoon013.y / 100) * 900 - 8,
          objectKind: 'spoon',
          activeDrag: true,
          objectRotateDeg: -16,
        });
        return;
      }
      if (spoonFrozenByBell) {
        const frozenPos =
          postBellHoverPos013 ?? enc013.sugarInterruptedAtPos ?? enc013.spoonPos ?? { x: 55, y: 56 };
        onHandTargetChange({
          x: (frozenPos.x / 100) * 1600 + 22,
          y: (frozenPos.y / 100) * 900 - 8,
          objectKind: 'spoon',
          suspendedMidAir: true,
          objectRotateDeg: -18,
        });
        return;
      }
    }
    if (episodeId === '015' && drag015) {
      if (drag015.kind === 'cup') {
        const enc015 = world.encounter015;
        let strainDx = 0;
        let strainDy = 0;
        let strainRotateDeg = 0;
        if (!enc015.cordCut) {
          const rdx = drag015.rawX - CORD_ANCHOR_015.x;
          const rdy = drag015.rawY - CORD_ANCHOR_015.y;
          const rDist = Math.hypot(rdx, rdy);
          const overshoot = Math.max(0, rDist - CORD_MAX_LENGTH_015);
          if (overshoot > 0.4 && rDist > 0.1) {
            const strain = Math.min(1, overshoot / 18);
            const ux = rdx / rDist;
            const uy = rdy / rDist;
            strainDx = Number((ux * strain * 4.5).toFixed(2));
            strainDy = Number((uy * strain * 3.2).toFixed(2));
            strainRotateDeg = Number((ux * strain * 3.8).toFixed(2));
          }
        }
        onHandTargetChange({
          x: (drag015.visualX / 100) * 1600,
          y: (0.22 + (drag015.visualY / 100) * 0.78) * 900,
          cupWidthPx: 148,
          objectKind: 'cup',
          activeDrag: true,
          grabOffsetX: (-drag015.offsetX / 100) * 1600,
          grabOffsetY: (-drag015.offsetY / 100) * 900 * 0.78,
          strainDx,
          strainDy,
          strainRotateDeg,
        });
        return;
      }
      if (drag015.kind === 'knife') {
        onHandTargetChange({
          x: (drag015.visualX / 100) * 1600 + 34,
          y: (0.22 + (drag015.visualY / 100) * 0.78) * 900 + 4,
          objectKind: 'knife',
          activeDrag: true,
          grabOffsetX: (-drag015.offsetX / 100) * 1600,
          grabOffsetY: (-drag015.offsetY / 100) * 900 * 0.78,
          objectRotateDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
        });
        return;
      }
    }
    if (episodeId === '016' && world.encounter016.lanternLit && world.encounter016.descentView === 'table') {
      // On the table, the hand reaches briefly when interacting; in cellar descent the integrated lantern hand renders inside the cellar stage
      if (draggingLantern016 !== null) {
        const lx = world.encounter016.lanternX ?? 46;
        const ly = world.encounter016.lanternY ?? 61;
        onHandTargetChange({
          x: (lx / 100) * 1600,
          y: (ly / 100) * 900 - 36,
          objectKind: 'lantern',
          activeDrag: true,
        });
        return;
      }
    }
    if (episodeId === '012' && dragCup012) {
      onHandTargetChange({
        x: (dragCup012.visualX / 100) * 1600,
        y: (dragCup012.visualY / 100) * 900,
        cupWidthPx: 152,
        objectKind: 'cup',
        activeDrag: true,
        strainDx: dragCup012.hitBoundary ? 3.5 : 0,
      });
      return;
    }
    if (episodeId === '017' && drag017) {
      const objPos = world.encounter017.objectPositions[drag017.objId];
      if (objPos) {
        // table017Ref occupies left 10%..90% and top 53%..85% (bottom 15%, height 32%)
        const stageX = ((10 + objPos.x * 0.8) / 100) * 1600;
        const stageY = ((53 + objPos.y * 0.32) / 100) * 900;
        const objectKind: PlayerHandAnchorPoint['objectKind'] =
          drag017.objId === 'xicara_marcada' || drag017.objId === 'tigela_agua'
            ? 'cup'
            : drag017.objId === 'faca_limpa'
              ? 'knife'
              : drag017.objId === 'lampiao'
                ? 'lantern'
                : 'napkin';
        onHandTargetChange({
          x: stageX,
          y: stageY,
          cupWidthPx: drag017.objId === 'xicara_marcada' ? 120 : 132,
          objectKind,
          activeDrag: true,
        });
        return;
      }
    }
    onHandTargetChange(null);
  }, [
    onHandTargetChange,
    paused,
    isHallContemplation,
    episodeId,
    dragSpoon013,
    postBellHoverPos013,
    world.encounter013.bellRung,
    world.encounter013.sugarDecision,
    world.encounter013.sugarInterruptedAtPos,
    world.encounter013.spoonPos,
    drag015,
    world.encounter015.cordCut,
    draggingLantern016,
    world.encounter016.lanternLit,
    world.encounter016.lanternX,
    world.encounter016.lanternY,
    dragCup012,
    drag017,
    world.encounter017.objectPositions,
  ]);

  // Cancel all transient drag states cleanly on episode change, perspective change, or unmount
  const clearAllDrags = () => {
    cancelLanternSweep016();
    setDrag011(null);
    setDragCup012(null);
    dragSpoon013Ref.current = null;
    setDragSpoon013(null);
    setDrag015(null);
    setDraggingLantern016(null);
    setDrag017(null);
  };

  // Part VII — Item 23: Distinguish pause from cancel!
  // Pausing preserves active drag & hand contact frozen in place; only if the pointer was actually
  // released while paused do we cleanly finalize/clear transient drags upon resuming.
  const pointerReleasedWhilePausedRef = useRef<boolean>(false);
  useEffect(() => {
    if (paused) {
      pointerReleasedWhilePausedRef.current = false;
      const markReleased = () => {
        pointerReleasedWhilePausedRef.current = true;
      };
      window.addEventListener('pointerup', markReleased);
      window.addEventListener('pointercancel', markReleased);
      return () => {
        window.removeEventListener('pointerup', markReleased);
        window.removeEventListener('pointercancel', markReleased);
      };
    }
    if (pointerReleasedWhilePausedRef.current) {
      pointerReleasedWhilePausedRef.current = false;
      clearAllDrags();
      onManipulatingChange?.(false);
    }
  }, [paused, onManipulatingChange]);

  // Part V — Item 19 & Part I — Item 4 & Part VI — Item 17:
  // Cup 013 — when the player lifts the sugar spoon toward the coffee, the brass bell rings mid-air
  // and halts the gesture at the exact live dragged coordinates during m013_silencio_sineta.
  // Once the sound ends and the authorial voice arrives (m013_hoje_nao), the player may physically
  // resume dragging the suspended spoon to return/set it down or continue toward the cup.
  useEffect(() => {
    if (episodeId !== '013' || !world.encounter013.sugarActionStarted) {
      midTransferSent013Ref.current = false;
    }
    if (episodeId !== '013' || world.encounter013.sugarDecision !== 'none' || !world.encounter013.bellRung) {
      setPostBellHoverPos013(null);
    }
    if (episodeId !== '013') return;
    const enc013 = world.encounter013;
    if (enc013.bellRung && enc013.sugarDecision === 'none' && enc013.stepId === 'm013_silencio_sineta') {
      // Freeze active pointer drag the instant the bell rings so hand + spoon + sugar hold mid-air together
      dragSpoon013Ref.current = null;
      setDragSpoon013(null);
      return;
    }
    if (enc013.sugarActionStarted && !enc013.bellRung && enc013.sugarDecision === 'none' && onRingBrassBell013) {
      const delayMs = world.reducedMotion ? 160 : 780;
      return experienceClock.setTimeout(() => {
        const liveDrag = dragSpoon013Ref.current;
        const livePos = liveDrag ? { x: liveDrag.x, y: liveDrag.y } : undefined;
        onRingBrassBell013(livePos);
      }, delayMs);
    }
  }, [
    episodeId,
    world.encounter013.stepId,
    world.encounter013.sugarActionStarted,
    world.encounter013.bellRung,
    world.encounter013.sugarDecision,
    world.reducedMotion,
    onRingBrassBell013,
  ]);

  useEffect(() => {
    clearAllDrags();
    return () => {
      onManipulatingChange?.(false);
    };
  }, [
    episodeId,
    isHallContemplation,
    world.encounter011.doorPerspectiveActive,
    world.encounter016.descentView,
    onManipulatingChange,
  ]);

  // Cup 011: Continuous approach displacement [0..1], contact-coupled drinking [0..1], & bowl settle slosh via experienceClock (Items 13–15)
  const [approachProgress011, setApproachProgress011] = useState<number>(0);
  const [drinkProgress011, setDrinkProgress011] = useState<number>(0);
  const [bowlSettlePulse011, setBowlSettlePulse011] = useState<boolean>(false);
  const bowlSettleCancel011Ref = useRef<(() => void) | null>(null);
  const placeWaterBowlWithResponse011 = (pos?: { x: number; y: number }) => {
    onPlaceWaterBowl011?.(pos);
    if (!world.muted) {
      cafeAudio.playMaterialTouch('ceramic');
    }
    if (!world.reducedMotion) {
      bowlSettleCancel011Ref.current?.();
      setBowlSettlePulse011(true);
      bowlSettleCancel011Ref.current = experienceClock.setTimeout(() => {
        setBowlSettlePulse011(false);
        bowlSettleCancel011Ref.current = null;
      }, 520);
    }
  };
  useEffect(() => {
    return () => {
      bowlSettleCancel011Ref.current?.();
      bowlSettleCancel011Ref.current = null;
    };
  }, []);

  useEffect(() => {
    if (episodeId !== '011') {
      setApproachProgress011(0);
      return;
    }
    if (!world.encounter011.gaveSpace || world.encounter011.animalState !== 'sniffing') {
      setApproachProgress011(world.encounter011.animalState === 'drinking' ? 1 : 0);
      return;
    }
    const durationMs = world.reducedMotion ? 160 : 1850;
    const startMs = experienceClock.nowMs();
    setApproachProgress011(0.08);
    let completed = false;
    const cancelTick = experienceClock.setInterval(() => {
      const elapsed = Math.max(0, experienceClock.nowMs() - startMs);
      const t = Math.min(1, elapsed / durationMs);
      setApproachProgress011(t);
      if (t >= 1 && !completed) {
        completed = true;
        cancelTick();
        onAdvanceAnimalDrinking011?.();
      }
    }, 32);
    return () => {
      cancelTick();
    };
  }, [
    episodeId,
    world.encounter011.gaveSpace,
    world.encounter011.animalState,
    world.reducedMotion,
    onAdvanceAnimalDrinking011,
  ]);

  useEffect(() => {
    if (episodeId !== '011' || world.encounter011.animalState !== 'drinking') {
      setDrinkProgress011(0);
      return;
    }
    if (world.reducedMotion) {
      setDrinkProgress011(1);
      return;
    }
    const durationMs = 1750;
    const startMs = experienceClock.nowMs();
    setDrinkProgress011(0.04);
    const cancelTick = experienceClock.setInterval(() => {
      const elapsed = Math.max(0, experienceClock.nowMs() - startMs);
      const t = Math.min(1, elapsed / durationMs);
      setDrinkProgress011(t);
      if (t >= 1) {
        cancelTick();
      }
    }, 32);
    return () => {
      cancelTick();
    };
  }, [episodeId, world.encounter011.animalState, world.reducedMotion]);

  // Cup 012: Sequential boundary causality progression (resistance -> oscillation -> stabilized) via experienceClock
  // Does NOT depend on `paused` so pausing freezes and preserves remaining time instead of resetting timers!
  useEffect(() => {
    if (episodeId !== '012' || !onAdvanceBoundaryStage012) return;
    const stage = world.encounter012.boundaryStage;
    if (stage !== 'resistance' && stage !== 'oscillation') return;
    const delayMs = world.reducedMotion
      ? 120
      : stage === 'resistance'
        ? 650
        : 800;
    return experienceClock.setTimeout(() => {
      onAdvanceBoundaryStage012();
    }, delayMs);
  }, [
    episodeId,
    world.encounter012.boundaryStage,
    world.reducedMotion,
    onAdvanceBoundaryStage012,
  ]);

  // Part V — Item 17: Visible fiber separation & slack recoil the moment the clean blade cuts the hemp cord
  useEffect(() => {
    const isCut = episodeId === '015' && world.encounter015.cordCut;
    const wasCut = prevCordCut015Ref.current;
    prevCordCut015Ref.current = isCut;
    if (!isCut) {
      setCordCutRecoil015(1);
      return;
    }
    if (!wasCut) {
      if (world.reducedMotion) {
        setCordCutRecoil015(1);
        return;
      }
      setCordCutRecoil015(0);
      let rafId = 0;
      let lastMs = experienceClock.nowMs();
      let elapsedMs = 0;
      const durationMs = 360;
      const tick = () => {
        const nowMs = experienceClock.nowMs();
        const dt = Math.max(0, Math.min(80, nowMs - lastMs));
        lastMs = nowMs;
        if (dt > 0) {
          elapsedMs += dt;
          const p = Math.min(1, elapsedMs / durationMs);
          setCordCutRecoil015(p);
          if (p >= 1) return;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [episodeId, world.encounter015.cordCut, world.reducedMotion]);

  // Cup 015 (Item 16 & Part V Item 17): Continuous 3-beat Bode knife cleanup starting from the knife's real resting position
  // (reach_from_table 0..0.32 -> wipe_blade 0.32..0.78 -> stow_away 0.78..1.00), driven by experienceClock so pause preserves exact frame.
  useEffect(() => {
    if (episodeId !== '015' || world.encounter015.bodeKnifeStage !== 'cleaning') {
      setBodeKnifeCleanupProgress015(0);
      return;
    }
    const originPos = world.encounter015.knifePos ?? { x: 63, y: 63 };
    knifeCleanupOrigin015Ref.current = {
      x: originPos.x,
      y: originPos.y,
      angleDeg: world.encounter015.knifeAngleDeg ?? KNIFE_SPRITE_GEOMETRY_015.restAngleDeg,
    };
    const totalDurationMs = world.reducedMotion ? 240 : 2600;
    let rafId = 0;
    let lastClockMs = experienceClock.nowMs();
    let elapsedMs = 0;
    let finished = false;
    let playedWipeCue = false;
    setBodeKnifeCleanupProgress015(0.01);

    const tick = () => {
      const nowClockMs = experienceClock.nowMs();
      const dtMs = Math.max(0, Math.min(80, nowClockMs - lastClockMs));
      lastClockMs = nowClockMs;
      if (dtMs > 0) {
        elapsedMs += dtMs;
        const p = Math.min(1, elapsedMs / totalDurationMs);
        setBodeKnifeCleanupProgress015(p);
        if (!playedWipeCue && p >= 0.34) {
          playedWipeCue = true;
          cafeAudio.playMaterialTouch('cloth');
        }
        if (p >= 1 && !finished) {
          finished = true;
          onFinishBodeKnifeCleanup015?.();
          return;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    episodeId,
    world.encounter015.bodeKnifeStage,
    world.reducedMotion,
    onFinishBodeKnifeCleanup015,
  ]);

  if (isHallContemplation) return null;

  // =========================================================================
  // 011 — O ANIMAL FERIDO (Separate table vs floor surfaces + cover-locked doorway painting)
  // =========================================================================
  if (episodeId === '011') {
    const enc = world.encounter011;
    const doorView = Boolean(enc.doorPerspectiveActive);
    const bowlSurface: 'table' | 'floor' =
      enc.bowlSurface ?? (enc.bowlPlacedNearDoor ? 'floor' : 'table');
    const clothSurface: 'table' | 'floor' =
      enc.clothSurface ?? (enc.clothPlacedBesideBowl ? 'floor' : 'table');

    const bowlTablePos = enc.bowlTablePos ?? { x: 42.5, y: 75 };
    const clothTablePos = enc.clothTablePos ?? { x: 68.5, y: 76 };
    const bowlFloorPos = enc.bowlFloorPos ?? enc.bowlPos ?? { x: 66, y: 78 };
    const clothFloorPos = enc.clothFloorPos ?? enc.clothPos ?? { x: 54, y: 80 };

    const activeBowlPos =
      drag011?.kind === 'bowl'
        ? { x: drag011.x, y: drag011.y }
        : doorView
          ? bowlFloorPos
          : bowlTablePos;
    const activeClothPos =
      drag011?.kind === 'cloth'
        ? { x: drag011.x, y: drag011.y }
        : doorView
          ? clothFloorPos
          : clothTablePos;

    const presence011 = evaluateAnimalPresence011(world);
    const targetWaterLevel = Math.max(0.45, Math.min(1, enc.waterLevel ?? 1));
    // Item 11: Water level recedes gradually ONLY while muzzle is actively in contact with the meniscus
    const isActivelyDrinking011 = presence011.stage === 'consumption' && drinkProgress011 < 0.98;
    const consumptionSettled011 = presence011.stage === 'consumption' && drinkProgress011 >= 0.98;
    const waterLevel =
      presence011.stage === 'consumption'
        ? Number((1 - (1 - targetWaterLevel) * drinkProgress011).toFixed(3))
        : targetWaterLevel;
    const waterRippleLive =
      isActivelyDrinking011 || bowlSettlePulse011 || drag011?.kind === 'bowl';
    const eyesVisible = presence011.stage !== 'defensive_retreat' && enc.animalState !== 'hidden';

    const read011Pointer = (clientX: number, clientY: number) => {
      if (doorView && containerRef.current) {
        return clientToCoverPercent(
          clientX,
          clientY,
          containerRef.current.getBoundingClientRect(),
          16 / 9
        );
      }
      return toContainerPercent(containerRef.current, clientX, clientY);
    };

    const handle011PointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !drag011 || e.pointerId !== drag011.pointerId) return;
      const pos = read011Pointer(e.clientX, e.clientY);
      if (!pos) return;
      setDrag011((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 1.4;
        const nextPos = applyGrabOffset(pos, { dx: prev.offsetX, dy: prev.offsetY }, {
          xMin: 6,
          xMax: 94,
          yMin: 12,
          yMax: 92,
        });
        return { ...prev, x: nextPos.x, y: nextPos.y, moved };
      });
    };

    const finish011Drag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!drag011 || e.pointerId !== drag011.pointerId) return;
      const cur = drag011;
      setDrag011(null);
      if (cancelled || paused) return;

      if (doorView) {
        if (cur.moved) {
          if (cur.kind === 'bowl') placeWaterBowlWithResponse011({ x: cur.x, y: cur.y });
          else onPlaceCleanCloth011?.({ x: cur.x, y: cur.y });
        } else if (cur.surface === 'table') {
          // Clicking an item in the side tray brings it onto the threshold floor
          if (cur.kind === 'bowl') placeWaterBowlWithResponse011({ x: 66, y: 78 });
          else onPlaceCleanCloth011?.({ x: 54, y: 80 });
        }
        return;
      }

      // On table view: dragging bowl or cloth toward the low doorway card carries it to the floor
      if (cur.moved && cur.x <= 26 && cur.y <= 70) {
        if (cur.kind === 'bowl') placeWaterBowlWithResponse011({ x: 66, y: 78 });
        else onPlaceCleanCloth011?.({ x: 54, y: 80 });
      } else if (!cur.moved) {
        // Gentle click on table item opens the low door perspective so player can place it on the floor
        onToggleDoorPerspective011?.(true);
      }
    };

    const renderWaterBowlGraphic = () => {
      // Recessed waterline inside stoneware bowl (bowl itself stays full size; only water surface drops)
      const waterlineDrop = (1 - waterLevel) * 8.5;
      const waterRx = 26 * (0.82 + waterLevel * 0.18);
      const waterRy = 7.8 * (0.76 + waterLevel * 0.24);
      const waterCy = 26.5 + waterlineDrop;

      return (
        <>
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.tigelaAgua011}
            alt="Tigela rasa de água limpa"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.8)]"
            draggable={false}
          />
          <svg
            viewBox="0 0 100 60"
            data-testid="cup011-water-level"
            data-water-level={waterLevel.toFixed(2)}
            data-water-ripple-active={waterRippleLive ? 'true' : 'false'}
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Darkened inner rim wall revealed as the water level recedes */}
            {waterLevel < 0.96 && (
              <ellipse
                cx="50"
                cy="27"
                rx="26"
                ry="8.2"
                fill={`rgba(18, 13, 9, ${Math.min(0.62, (1 - waterLevel) * 1.15)})`}
              />
            )}
            {/* Translucent water meniscus receding downward with soft specular edge */}
            <ellipse
              cx="50"
              cy={waterCy}
              rx={waterRx}
              ry={waterRy}
              fill={`rgba(178, 174, 162, ${0.14 + waterLevel * 0.14})`}
              stroke="rgba(232, 220, 198, 0.42)"
              strokeWidth={waterRippleLive ? '1.2' : '0.65'}
            />
            {waterRippleLive && (
              <>
                <ellipse
                  cx="50"
                  cy={waterCy}
                  rx={waterRx * 0.62}
                  ry={waterRy * 0.62}
                  fill="none"
                  stroke="rgba(238, 226, 204, 0.48)"
                  strokeWidth="0.9"
                  className={world.reducedMotion ? '' : 'animate-pulse'}
                />
                <ellipse
                  cx="50"
                  cy={waterCy}
                  rx={waterRx * 0.34}
                  ry={waterRy * 0.34}
                  fill="none"
                  stroke="rgba(244, 232, 210, 0.55)"
                  strokeWidth="0.8"
                  className={world.reducedMotion ? '' : 'animate-ping'}
                  style={{ transformOrigin: `50px ${waterCy}px`, animationDuration: '1400ms' }}
                />
              </>
            )}
          </svg>
        </>
      );
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handle011PointerMove}
        onPointerUp={(e) => finish011Drag(e, false)}
        onPointerCancel={(e) => finish011Drag(e, true)}
        className="pointer-events-none absolute inset-0 z-[26] select-none"
      >
        {/* Dedicated low floor-level painted perspective of the ajar door & wounded animal */}
        {doorView && (
          <div
            data-testid="cup011-door-perspective"
            className="pointer-events-auto absolute inset-0 overflow-hidden bg-[#090705]"
          >
            {/* Cover-locked 16:9 painting coordinate space — eyes, paw, blood marks & floor items share exact normalized coords */}
            <div
              className="absolute"
              style={
                coverFrame
                  ? {
                      left: `${coverFrame.left}px`,
                      top: `${coverFrame.top}px`,
                      width: `${coverFrame.width}px`,
                      height: `${coverFrame.height}px`,
                    }
                  : { inset: 0 }
              }
            >
              <img
                src={ASSETS.portaBaixaAnimal011}
                alt="Porta baixa entreaberta ao nível do chão com marcas secas na madeira"
                className="pointer-events-none h-full w-full object-fill opacity-96"
                draggable={false}
              />

              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 72% 66% at 64% 58%, transparent 28%, rgba(6,4,3,0.64) 100%)',
                }}
              />

              {/* Three dry dark-crimson blood marks on the wooden floorboards near the ajar opening */}
              <div
                data-testid="cup011-blood-marks"
                aria-label="Três marcas de sangue seco sobre as tábuas diante da fresta"
                style={{
                  left: '76.5%',
                  top: '75%',
                  width: '14%',
                  height: '7%',
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute"
              >
                <svg viewBox="0 0 180 70" className="h-full w-full overflow-visible">
                  {/* Three distinct dry dark-crimson smears following the oak plank grain */}
                  <path
                    d="M14 42 C28 36, 48 39, 60 44 C54 49, 26 49, 14 42 Z"
                    fill="#3f130f"
                    opacity="0.82"
                  />
                  <ellipse cx="42" cy="43" rx="14" ry="3.2" fill="#270a08" opacity="0.62" />
                  <path
                    d="M74 28 C90 22, 114 25, 126 30 C118 35, 86 35, 74 28 Z"
                    fill="#461510"
                    opacity="0.86"
                  />
                  <ellipse cx="102" cy="29" rx="15" ry="3" fill="#2a0b08" opacity="0.64" />
                  <path
                    d="M126 46 C140 42, 158 44, 170 49 C160 54, 138 53, 126 46 Z"
                    fill="#3a120e"
                    opacity="0.8"
                  />
                  <circle cx="148" cy="48" r="2.6" fill="#260a08" opacity="0.58" />
                </svg>
              </div>

              {/* BLOCO V (#25): Direct doorway proximity trigger — stepping/clicking too close to the ajar gap provokes real defensive retreat */}
              {!enc.gaveSpace && enc.animalState !== 'drinking' && onAbruptApproach011 && (
                <button
                  type="button"
                  data-testid="cup011-doorway-approach-zone"
                  aria-label="Aproximar-se demais da fresta da porta baixa"
                  title="Fresta escura da porta baixa"
                  onClick={(e) => {
                    if (paused || drag011) return;
                    e.stopPropagation();
                    onInterruptAssistedHint?.();
                    onAbruptApproach011();
                  }}
                  style={{
                    left: '74%',
                    top: '48%',
                    width: '20%',
                    height: '38%',
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="pointer-events-auto absolute z-[11] cursor-pointer rounded-sm bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/40"
                />
              )}

              {/* Subtle floor drop-zone cue when Level 1 hint targets bowl_and_cloth_011 */}
              {activeHintTarget === 'bowl_and_cloth_011' && (!enc.bowlPlacedNearDoor || !enc.clothPlacedBesideBowl) && (
                <div
                  data-testid="hint-zone-bowl-cloth-011"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[61%] top-[79%] h-[108px] w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#D8B579]/70 bg-[#D8B579]/10 shadow-[0_0_24px_rgba(216,181,121,0.22)]"
                />
              )}

              {/* BLOCO II (Items 9–11): Species-undefined wounded animal on normalized 640×480 canvas, continuous approach & decoupled post-drinking rest */}
              {(() => {
                const placement011 = computeAnimal011StagePlacement(
                  presence011.stage,
                  activeBowlPos,
                  {
                    eyesVisible,
                    approachProgress: approachProgress011,
                    consumptionSettled: consumptionSettled011,
                  }
                );
                const spriteLayers: ReadonlyArray<{
                  key: Animal011SpriteKey;
                  src: string;
                  alt: string;
                }> = [
                  {
                    key: 'sombra',
                    src: ASSETS.animal011Sombra,
                    alt: 'Presença indefinida do animal ferido na sombra da porta baixa',
                  },
                  {
                    key: 'defesa',
                    src: ASSETS.animal011Defesa,
                    alt: 'Animal ferido recuado em postura defensiva na fresta escura',
                  },
                  {
                    key: 'observando',
                    src: ASSETS.animal011Observando,
                    alt: 'Animal ferido observando em silêncio a água oferecida na soleira',
                  },
                  {
                    key: 'aproximando',
                    src: ASSETS.animal011Aproximando,
                    alt: 'Animal ferido avançando devagar da sombra em direção à tigela',
                  },
                  {
                    key: 'bebendo',
                    src: ASSETS.animal011Bebendo,
                    alt: 'Animal ferido inclinando o focinho até a superfície da água na tigela',
                  },
                ];
                const midStop = Math.max(4, Math.round(placement011.shadowMaskStopPct * 0.52));
                const shadowMask = `linear-gradient(to left, transparent 0%, rgba(0,0,0,0.42) ${midStop}%, black ${placement011.shadowMaskStopPct}%, black 100%)`;

                return (
                  <div
                    data-testid="cup011-animal-presence"
                    data-presence-stage={presence011.stage}
                    data-consumption-settled={consumptionSettled011 ? 'true' : 'false'}
                    data-proximity={presence011.playerProximity}
                    data-sprite-key={placement011.spriteKey}
                    data-bowl-anchored={placement011.isBowlAnchored ? 'true' : 'false'}
                    data-muzzle-x={placement011.muzzleStagePos.x.toFixed(1)}
                    data-muzzle-y={placement011.muzzleStagePos.y.toFixed(1)}
                    style={{
                      left: `${placement011.leftPct}%`,
                      top: `${placement011.topPct}%`,
                      width: `${placement011.widthPct}%`,
                      height: `${placement011.heightPct}%`,
                      opacity: placement011.opacity,
                      transform: `translate(-50%, -50%) scale(${placement011.scale})`,
                      transition:
                        presence011.stage === 'approaching'
                          ? 'none'
                          : world.reducedMotion
                            ? 'none'
                            : 'left 480ms ease-out, top 480ms ease-out, transform 480ms ease-out, opacity 320ms ease-out',
                    }}
                    className={`pointer-events-none absolute z-[13] ${
                      activeHintTarget === 'door_space_011'
                        ? 'drop-shadow-[0_0_16px_rgba(216,181,121,0.34)]'
                        : ''
                    }`}
                  >
                    {/* Grounded oak-floorboard contact shadow aligned to locked pawSupport line */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-[16%] bottom-[11%] h-[13%] rounded-full bg-black/82 blur-[9px]"
                    />
                    {/* Crisp single-body posture switch (short 110ms fade prevents prolonged doubled muzzles/eyes/paws) */}
                    <div
                      className="relative h-full w-full"
                      style={{
                        maskImage: shadowMask,
                        WebkitMaskImage: shadowMask,
                        filter:
                          presence011.stage === 'defensive_retreat'
                            ? 'brightness(0.76) contrast(1.06)'
                            : 'brightness(0.95) contrast(1.05)',
                      }}
                    >
                      {spriteLayers.map((layer) => {
                        const isActive = layer.key === placement011.spriteKey;
                        return (
                          <img
                            key={layer.key}
                            src={layer.src}
                            data-testid={isActive ? 'cup011-animal-body' : undefined}
                            aria-hidden={!isActive}
                            alt={isActive ? layer.alt : ''}
                            draggable={false}
                            style={{
                              opacity: isActive ? 1 : 0,
                              transition: world.reducedMotion ? 'none' : 'opacity 240ms ease-out',
                            }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.88)]"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Water bowl rendered on the wooden floor when bowlSurface === 'floor' OR being dragged */}
              {(bowlSurface === 'floor' || drag011?.kind === 'bowl') && (
                <button
                  type="button"
                  data-testid="cup011-water-bowl"
                  data-bowl-settling={bowlSettlePulse011 ? 'true' : 'false'}
                  aria-label={
                    enc.bowlPlacedNearDoor
                      ? 'Tigela rasa de água junto à soleira'
                      : 'Arrastar tigela de água para junto da porta baixa'
                  }
                  onPointerDown={(e) => {
                    onInterruptAssistedHint?.();
                    if (paused) return;
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const pos = read011Pointer(e.clientX, e.clientY);
                    const ptr = pos ?? activeBowlPos;
                    const off = computeGrabOffset(activeBowlPos, ptr);
                    setDrag011({
                      kind: 'bowl',
                      surface: 'floor',
                      pointerId: e.pointerId,
                      startX: ptr.x,
                      startY: ptr.y,
                      offsetX: off.dx,
                      offsetY: off.dy,
                      x: activeBowlPos.x,
                      y: activeBowlPos.y,
                      moved: false,
                    });
                  }}
                  onLostPointerCapture={(e) => finish011Drag(e, true)}
                  onKeyDown={(e) => {
                    if (paused) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      placeWaterBowlWithResponse011({ x: 66, y: 78 });
                    }
                  }}
                  style={{
                    left: `${activeBowlPos.x}%`,
                    top: `${activeBowlPos.y}%`,
                    transform:
                      drag011?.kind === 'bowl'
                        ? 'translate(-50%, -50%) scale(1.07)'
                        : bowlSettlePulse011
                          ? 'translate(-50%, calc(-50% + 2px)) scale(0.975)'
                          : 'translate(-50%, -50%) scale(1)',
                  }}
                  className={`pointer-events-auto absolute z-[12] h-[84px] w-[112px] cursor-grab ${
                    drag011?.kind === 'bowl'
                      ? 'transition-none'
                      : 'transition-[left,top,transform] duration-250'
                  } active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
                    activeHintTarget === 'bowl_and_cloth_011' && !enc.bowlPlacedNearDoor
                      ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.4)]'
                      : ''
                  }`}
                >
                  {renderWaterBowlGraphic()}
                </button>
              )}

              {/* Clean folded cloth rendered on the floor when clothSurface === 'floor' OR being dragged */}
              {(clothSurface === 'floor' || drag011?.kind === 'cloth') && (
                <button
                  type="button"
                  data-testid="cup011-clean-cloth"
                  aria-label={
                    enc.clothPlacedBesideBowl
                      ? 'Pano limpo pousado ao lado da tigela'
                      : 'Arrastar pano limpo para perto da tigela'
                  }
                  onPointerDown={(e) => {
                    onInterruptAssistedHint?.();
                    if (paused) return;
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const pos = read011Pointer(e.clientX, e.clientY);
                    const ptr = pos ?? activeClothPos;
                    const off = computeGrabOffset(activeClothPos, ptr);
                    setDrag011({
                      kind: 'cloth',
                      surface: 'floor',
                      pointerId: e.pointerId,
                      startX: ptr.x,
                      startY: ptr.y,
                      offsetX: off.dx,
                      offsetY: off.dy,
                      x: activeClothPos.x,
                      y: activeClothPos.y,
                      moved: false,
                    });
                  }}
                  onLostPointerCapture={(e) => finish011Drag(e, true)}
                  onKeyDown={(e) => {
                    if (paused) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlaceCleanCloth011?.({ x: 54, y: 80 });
                    }
                  }}
                  style={{
                    left: `${activeClothPos.x}%`,
                    top: `${activeClothPos.y}%`,
                    transform: `translate(-50%, -50%) rotate(${enc.clothPlacedBesideBowl ? -6 : 4}deg) scale(${drag011?.kind === 'cloth' ? 1.07 : 1})`,
                  }}
                  className={`pointer-events-auto absolute h-[66px] w-[96px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-sm ${
                    activeHintTarget === 'bowl_and_cloth_011' && !enc.clothPlacedBesideBowl
                      ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.4)]'
                      : ''
                  }`}
                >
                  <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3.5 rounded-full bg-black/70 blur-[5px]" />
                  <img
                    src={ASSETS.panoSprite}
                    alt="Pano limpo dobrado"
                    className="pointer-events-none relative h-full w-full object-contain brightness-[1.08] contrast-[0.95] drop-shadow-[0_8px_12px_rgba(0,0,0,0.75)]"
                    draggable={false}
                  />
                </button>
              )}
            </div>

            {/* Quiet edge tray for items still resting upstairs on the table — drag directly onto the wooden floor */}
            {(bowlSurface === 'table' || clothSurface === 'table') && (
              <div
                data-testid="cup011-brought-items-tray"
                className={`pointer-events-auto absolute bottom-[168px] left-[28px] flex items-center gap-3 rounded-md border bg-[#120d09]/82 px-3 py-2 backdrop-blur-[2px] ${
                  activeHintTarget === 'bowl_and_cloth_011'
                    ? 'border-[#D8B579]/85 shadow-[0_0_22px_rgba(216,181,121,0.34)]'
                    : 'border-amber-200/20'
                }`}
              >
                {bowlSurface === 'table' && drag011?.kind !== 'bowl' && (
                  <button
                    type="button"
                    data-testid="cup011-water-bowl"
                    aria-label="Trazer e arrastar a tigela de água até o chão diante da porta"
                    onPointerDown={(e) => {
                      onInterruptAssistedHint?.();
                      if (paused) return;
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const pos = read011Pointer(e.clientX, e.clientY);
                      const ptr = pos ?? { x: 20, y: 78 };
                      setDrag011({
                        kind: 'bowl',
                        surface: 'table',
                        pointerId: e.pointerId,
                        startX: ptr.x,
                        startY: ptr.y,
                        offsetX: 0,
                        offsetY: 0,
                        x: ptr.x,
                        y: ptr.y,
                        moved: false,
                      });
                    }}
                    onLostPointerCapture={(e) => finish011Drag(e, true)}
                    onKeyDown={(e) => {
                      if (paused) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlaceWaterBowl011?.({ x: 66, y: 78 });
                      }
                    }}
                    className="relative flex h-[56px] w-[76px] cursor-grab items-center justify-center rounded border border-amber-200/18 bg-[#1a130d]/70 p-1 transition hover:border-amber-200/50 active:cursor-grabbing"
                  >
                    <img
                      src={ASSETS.tigelaAgua011}
                      alt="Tigela de água"
                      className="pointer-events-none h-full w-full object-contain"
                      draggable={false}
                    />
                  </button>
                )}

                {clothSurface === 'table' && drag011?.kind !== 'cloth' && (
                  <button
                    type="button"
                    data-testid="cup011-clean-cloth"
                    aria-label="Trazer e arrastar o pano limpo para perto da tigela"
                    onPointerDown={(e) => {
                      onInterruptAssistedHint?.();
                      if (paused) return;
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const pos = read011Pointer(e.clientX, e.clientY);
                      const ptr = pos ?? { x: 26, y: 78 };
                      setDrag011({
                        kind: 'cloth',
                        surface: 'table',
                        pointerId: e.pointerId,
                        startX: ptr.x,
                        startY: ptr.y,
                        offsetX: 0,
                        offsetY: 0,
                        x: ptr.x,
                        y: ptr.y,
                        moved: false,
                      });
                    }}
                    onLostPointerCapture={(e) => finish011Drag(e, true)}
                    onKeyDown={(e) => {
                      if (paused) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlaceCleanCloth011?.({ x: 54, y: 80 });
                      }
                    }}
                    className="relative flex h-[56px] w-[72px] cursor-grab items-center justify-center rounded border border-amber-200/18 bg-[#1a130d]/70 p-1 transition hover:border-amber-200/50 active:cursor-grabbing"
                  >
                    <img
                      src={ASSETS.panoSprite}
                      alt="Pano limpo"
                      className="pointer-events-none h-full w-full object-contain"
                      draggable={false}
                    />
                  </button>
                )}
              </div>
            )}

            {/* Quiet return-to-table control — highlighted when door_space_011 hint asks player to step back */}
            <button
              type="button"
              data-testid="cup011-return-table-btn"
              onClick={() => {
                if (paused) return;
                onToggleDoorPerspective011?.(false);
              }}
              className={`pointer-events-auto absolute right-[112px] top-[76px] rounded-md border bg-[#120d0a]/88 px-3.5 py-1.5 text-[11px] tracking-[0.14em] text-stone-100 shadow-[0_8px_20px_rgba(0,0,0,0.75)] transition hover:border-amber-200/65 ${
                activeHintTarget === 'door_space_011'
                  ? 'border-[#D8B579] ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.38)]'
                  : 'border-stone-500/50'
              }`}
            >
              Voltar à mesa
            </button>
          </div>
        )}

        {/* Table framing: ajar low doorway vignette + ONLY items still resting on the table */}
        {!doorView && (
          <>
            <button
              type="button"
              data-testid="cup011-blood-marks"
              aria-label="Observar a porta baixa entreaberta ao nível do chão"
              onClick={() => {
                if (paused) return;
                onToggleDoorPerspective011?.(true);
              }}
              className={`pointer-events-auto group absolute left-[7%] top-[36%] h-[230px] w-[200px] overflow-hidden rounded-lg border bg-[#090705]/70 shadow-[0_18px_40px_rgba(0,0,0,0.85)] transition hover:border-amber-200/40 ${
                activeHintTarget === 'door_space_011' || activeHintTarget === 'bowl_and_cloth_011'
                  ? 'border-[#D8B579]/85 ring-1 ring-[#D8B579]/70 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                  : 'border-amber-200/15'
              }`}
            >
              <img
                src={ASSETS.portaBaixaAnimal011}
                alt="Fresta baixa da porta"
                className="h-full w-full object-cover object-[72%_62%] opacity-88 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
                draggable={false}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to top, rgba(8,6,5,0.82) 0%, transparent 45%, rgba(8,6,5,0.35) 100%)',
                }}
              />
              <span className="pointer-events-none absolute bottom-2.5 left-3 right-3 text-left font-serif text-[11px] italic text-amber-100/80">
                {presence011.stage === 'consumption'
                  ? 'A água ondula junto à fresta'
                  : presence011.stage === 'approaching'
                    ? 'O animal se aproxima da água'
                    : presence011.stage === 'defensive_retreat'
                      ? 'Recuou para a sombra'
                      : presence011.stage === 'perceiving_water'
                        ? 'Olhos atentos à tigela na soleira'
                        : 'Olhar a fresta baixa'}
              </span>
            </button>

            {bowlSurface === 'table' && (
              <button
                type="button"
                data-testid="cup011-water-bowl"
                aria-label="Arrastar tigela de água limpa até a porta baixa"
                onPointerDown={(e) => {
                  onInterruptAssistedHint?.();
                  if (paused) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const pos = read011Pointer(e.clientX, e.clientY);
                  const ptr = pos ?? bowlTablePos;
                  const off = computeGrabOffset(bowlTablePos, ptr);
                  setDrag011({
                    kind: 'bowl',
                    surface: 'table',
                    pointerId: e.pointerId,
                    startX: ptr.x,
                    startY: ptr.y,
                    offsetX: off.dx,
                    offsetY: off.dy,
                    x: bowlTablePos.x,
                    y: bowlTablePos.y,
                    moved: false,
                  });
                }}
                onLostPointerCapture={(e) => finish011Drag(e, true)}
                onKeyDown={(e) => {
                  if (paused) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPlaceWaterBowl011?.({ x: 66, y: 78 });
                  }
                }}
                style={{
                  left: `${activeBowlPos.x}%`,
                  top: `${activeBowlPos.y}%`,
                  transform: `translate(-50%, -50%) scale(${drag011?.kind === 'bowl' ? 1.07 : 1})`,
                }}
                className={`pointer-events-auto absolute h-[84px] w-[112px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
                  activeHintTarget === 'bowl_and_cloth_011'
                    ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.4)]'
                    : ''
                }`}
              >
                {renderWaterBowlGraphic()}
              </button>
            )}

            {clothSurface === 'table' && (
              <button
                type="button"
                data-testid="cup011-clean-cloth"
                aria-label="Arrastar pano limpo para perto da porta baixa"
                onPointerDown={(e) => {
                  onInterruptAssistedHint?.();
                  if (paused) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const pos = read011Pointer(e.clientX, e.clientY);
                  const ptr = pos ?? clothTablePos;
                  const off = computeGrabOffset(clothTablePos, ptr);
                  setDrag011({
                    kind: 'cloth',
                    surface: 'table',
                    pointerId: e.pointerId,
                    startX: ptr.x,
                    startY: ptr.y,
                    offsetX: off.dx,
                    offsetY: off.dy,
                    x: clothTablePos.x,
                    y: clothTablePos.y,
                    moved: false,
                  });
                }}
                onLostPointerCapture={(e) => finish011Drag(e, true)}
                onKeyDown={(e) => {
                  if (paused) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPlaceCleanCloth011?.({ x: 54, y: 80 });
                  }
                }}
                style={{
                  left: `${activeClothPos.x}%`,
                  top: `${activeClothPos.y}%`,
                  transform: `translate(-50%, -50%) rotate(4deg) scale(${drag011?.kind === 'cloth' ? 1.07 : 1})`,
                }}
                className={`pointer-events-auto absolute h-[66px] w-[96px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-sm ${
                  activeHintTarget === 'bowl_and_cloth_011'
                    ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_24px_rgba(216,181,121,0.4)]'
                    : ''
                }`}
              >
                <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3.5 rounded-full bg-black/70 blur-[5px]" />
                <img
                  src={ASSETS.panoSprite}
                  alt="Pano limpo dobrado"
                  className="pointer-events-none relative h-full w-full object-contain brightness-[1.08] contrast-[0.95] drop-shadow-[0_8px_12px_rgba(0,0,0,0.75)]"
                  draggable={false}
                />
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  // =========================================================================
  // 012 — A RAIVA QUE GUARDAVA O LIMITE (2D movement + contour-aligned parallel sliding; no plain-click trigger)
  // =========================================================================
  if (episodeId === '012') {
    const enc = world.encounter012;
    const cupX = dragCup012 ? dragCup012.visualX : (enc.cupPositionX ?? CUP012_DEFAULT_X);
    const cupY = dragCup012 ? dragCup012.visualY : (enc.cupPositionY ?? CUP012_DEFAULT_Y);
    const extraGrains = Math.min(18, (enc.optionalSaltSprinkles ?? 0) * 6);

    const handle012Move = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      setDragCup012((prev) => {
        if (!prev) return null;
        const shiftedX = pos.x + prev.offsetX;
        const shiftedY = pos.y + prev.offsetY;
        const resolved = resolveCup012BoundaryMove(
          { x: prev.visualX, y: prev.visualY },
          { x: shiftedX, y: shiftedY }
        );
        const moved =
          prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 1.2;
        if (resolved.hitBoundary && !saltContactSound012Ref.current) {
          saltContactSound012Ref.current = true;
          if (!world.muted) {
            cafeAudio.playMaterialTouch('ceramic');
          }
        } else if (!resolved.hitBoundary) {
          saltContactSound012Ref.current = false;
        }
        return {
          ...prev,
          rawX: shiftedX,
          rawY: shiftedY,
          visualX: resolved.x,
          visualY: resolved.y,
          hitBoundary: resolved.hitBoundary,
          slidingAlongBoundary: resolved.slidingAlongBoundary,
          moved,
        };
      });
    };

    const finish012Cup = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const cur = dragCup012;
      saltContactSound012Ref.current = false;
      setDragCup012(null);
      if (cancelled || paused) return;
      // Plain click without dragging does NOT trigger the salt boundary
      if (cur.moved) {
        onMoveCupToSaltBoundary012?.(cur.rawX, cur.rawY);
      }
    };

    const flameIsSteady012 = enc.flameStabilized && enc.boundaryStage === 'stabilized';
    const coffeeSurfaceState012 =
      enc.boundaryStage === 'resistance'
        ? 'resistance_surge'
        : enc.boundaryStage === 'oscillation'
          ? 'oscillation_ripples'
          : 'calm';

    return (
      <div
        ref={containerRef}
        onPointerMove={handle012Move}
        onPointerUp={(e) => finish012Cup(e, false)}
        onPointerCancel={(e) => finish012Cup(e, true)}
        className="pointer-events-none absolute inset-0 z-[26] select-none"
      >
        {enc.matchesLitByBode && (
          <div
            data-testid="cup012-flame-indicator"
            data-flame-stabilized={flameIsSteady012 ? 'true' : 'false'}
            data-boundary-stage={enc.boundaryStage ?? 'idle'}
            className="pointer-events-none absolute left-[56%] top-[61%] h-[88px] w-[72px]"
          >
            <svg viewBox="0 0 76 96" className="h-full w-full">
              {/* Smoke ribbon settles cleanly ONLY after oscillation finishes (stabilized) */}
              <path
                d={
                  flameIsSteady012
                    ? 'M38 64 Q38 46 38 28 Q38 18 37 8'
                    : 'M38 66 Q30 48 41 32 Q46 20 34 8'
                }
                fill="none"
                stroke={flameIsSteady012 ? 'rgba(220,214,204,0.12)' : 'rgba(220,214,204,0.24)'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Flame modifies ONLY after oscillation -> stabilized (never before) */}
              <circle
                cx="38"
                cy="70"
                r={flameIsSteady012 ? '11.5' : '7.5'}
                fill={flameIsSteady012 ? 'rgba(244,186,96,0.28)' : 'rgba(244,178,86,0.42)'}
                className={flameIsSteady012 || world.reducedMotion ? '' : 'animate-pulse'}
              />
              {/* Teardrop flame core */}
              <path
                d={
                  flameIsSteady012
                    ? 'M38 56 C42 63, 42 71, 38 74 C34 71, 34 63, 38 56 Z'
                    : 'M39 58 C43 64, 41 72, 38 74 C34 71, 35 64, 39 58 Z'
                }
                fill={flameIsSteady012 ? '#f8d288' : '#f1b964'}
                opacity={flameIsSteady012 ? 0.96 : 0.85}
              />
              <circle cx="38" cy="69" r="2.2" fill="#fff1cf" />
            </svg>
          </div>
        )}

        {/* Calm voice accessible cue strictly once stability is reached (no floating status box over the painting) */}
        {enc.voiceSpokeCalmly && enc.boundaryStage === 'stabilized' && (
          <span
            data-testid="cup012-calm-voice-cue"
            aria-live="polite"
            className="sr-only"
          >
            A voz respira baixa junto à porta entreaberta.
          </span>
        )}

        <button
          type="button"
          data-testid="cup012-salt-boundary"
          data-resistance-active={enc.boundaryStage === 'resistance' ? 'true' : 'false'}
          aria-label="Linha fina de sal sobre a mesa (fronteira já traçada; toque opcional para acrescentar alguns grãos)"
          onClick={() => {
            if (paused) return;
            onTraceSaltSegment012?.();
          }}
          style={{ left: `${SALT_BOUNDARY_X_012}%`, top: '80%', transform: 'translate(-50%, -50%)' }}
          className="pointer-events-auto absolute h-[196px] w-[108px] cursor-pointer bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45"
        >
          {/* Item 13: Matte granular mineral salt line on oak (zero luminous glow — crisp dry salt facets + fine dust) */}
          <svg viewBox="0 0 112 200" className="h-full w-full overflow-visible">
            {/* Subtle dark wood contact shadow under the salt ridge */}
            <path
              d="M57 14 Q63 58 54 104 Q49 148 60 188"
              fill="none"
              stroke="rgba(12, 8, 5, 0.42)"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            {/* Dry matte salt powder spine (crisp mineral off-white, never neon/translucent glow) */}
            <path
              d="M56 12 Q62 58 53 104 Q48 148 59 188"
              fill="none"
              stroke={
                enc.boundaryStage === 'resistance'
                  ? 'rgba(226, 218, 204, 0.86)'
                  : 'rgba(214, 206, 193, 0.72)'
              }
              strokeWidth={enc.boundaryStage === 'resistance' ? '3.4' : '2.8'}
              strokeLinecap="round"
              strokeDasharray="1.8 1.1 3.4 0.9"
            />
            {/* Leading scattered matte mineral grains along the left flank where saucer rim visibly touches */}
            {[24, 42, 58, 76, 94, 112, 130, 148, 166, 180].map((gy, idx) => {
              const gx = 32 + (idx % 4) * 5;
              const s = 1.2 + (idx % 3) * 0.4;
              return (
                <polygon
                  key={`edge-crystal-${idx}`}
                  points={`${gx},${gy - s} ${gx + s * 1.1},${gy} ${gx},${gy + s} ${gx - s},${gy + s * 0.3}`}
                  fill={idx % 2 === 0 ? '#DFD6C7' : '#CFC5B4'}
                  opacity={0.78}
                />
              );
            })}
            {/* Faceted matte mineral salt crystals forming the narrow granular ridge */}
            {SALT_CRYSTALS.map((g, i) => {
              const cx = g.x + 16;
              const cy = g.y;
              const r = g.r * 1.15;
              return (
                <polygon
                  key={i}
                  points={`${cx - r},${cy - r * 0.4} ${cx + r * 0.3},${cy - r} ${cx + r},${cy + r * 0.2} ${cx - r * 0.2},${cy + r}`}
                  fill={i % 3 === 0 ? '#EAE3D6' : i % 3 === 1 ? '#D6CCBC' : '#C5B9A6'}
                  opacity={Math.min(0.95, g.opacity + 0.14)}
                />
              );
            })}
            {Array.from({ length: extraGrains }).map((_, i) => {
              const cx = 48 + ((i * 19) % 16);
              const cy = 24 + ((i * 29) % 150);
              return (
                <polygon
                  key={`extra-${i}`}
                  points={`${cx - 1.4},${cy} ${cx},${cy - 1.5} ${cx + 1.4},${cy + 0.3} ${cx - 0.3},${cy + 1.4}`}
                  fill="#EDE6D9"
                  opacity={0.86}
                />
              );
            })}
          </svg>
        </button>

        <button
          type="button"
          data-testid="cup012-stop-cup-btn"
          data-boundary-stage={enc.boundaryStage ?? (enc.cupStoppedAtBoundary ? 'stabilized' : 'idle')}
          data-surface-state={coffeeSurfaceState012}
          data-cup-x={cupX.toFixed(1)}
          data-cup-y={cupY.toFixed(1)}
          data-sliding-salt={dragCup012?.slidingAlongBoundary ? 'true' : 'false'}
          aria-label={
            enc.cupStoppedAtBoundary
              ? 'Xícara detida rente à fronteira de sal (arraste ao longo do contorno ou de volta sobre a madeira)'
              : 'Arrastar a xícara sobre a mesa até a linha de sal'
          }
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (paused) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            const startX = pos?.x ?? cupX;
            const startY = pos?.y ?? cupY;
            setDragCup012({
              pointerId: e.pointerId,
              startX,
              startY,
              offsetX: cupX - startX,
              offsetY: cupY - startY,
              rawX: cupX,
              rawY: cupY,
              visualX: cupX,
              visualY: cupY,
              hitBoundary: false,
              slidingAlongBoundary: false,
              moved: false,
            });
          }}
          onLostPointerCapture={(e) => finish012Cup(e, true)}
          onKeyDown={(e) => {
            if (paused) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(SALT_BOUNDARY_X_012, cupY);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(cupX + 6, cupY);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(cupX - 6, cupY);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(cupX, cupY - 4);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(cupX, cupY + 4);
            }
          }}
          style={{
            left: `${cupX}%`,
            top: `${cupY}%`,
            transform: `translate(-50%, -50%) scale(${dragCup012 ? 1.05 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[106px] w-[106px] cursor-grab ${
            dragCup012 ? 'transition-none' : 'transition-[left,top,transform] duration-200'
          } active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
            activeHintTarget === 'cup_and_salt_012' ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.34)]' : ''
          }`}
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.xicara}
            alt="Xícara de café"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)]"
            draggable={false}
          />
          {/* Stage 1 (resistance): inertial forward coffee meniscus surge pressing right against the porcelain wall */}
          {enc.boundaryStage === 'resistance' && (
            <svg
              data-testid="cup012-coffee-resistance"
              viewBox="0 0 106 106"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <path
                d="M36 37 Q56 31 69 35 Q62 41 44 40 Z"
                fill="rgba(54,30,16,0.68)"
                stroke="rgba(232,196,138,0.62)"
                strokeWidth="1.2"
              />
              <path
                d="M54 33 Q64 33 69 36"
                fill="none"
                stroke="rgba(248,224,178,0.72)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          )}
          {/* Stage 2 (oscillation): concentric surface tremor ripples inside the coffee meniscus */}
          {enc.boundaryStage === 'oscillation' && (
            <svg
              data-testid="cup012-coffee-oscillation"
              viewBox="0 0 106 106"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <ellipse
                cx="50"
                cy="36"
                rx="18"
                ry="6"
                fill="none"
                stroke="rgba(232,196,138,0.68)"
                strokeWidth="1.35"
                className={world.reducedMotion ? '' : 'animate-pulse'}
              />
              <ellipse
                cx="50"
                cy="36"
                rx="11"
                ry="3.6"
                fill="none"
                stroke="rgba(244,216,166,0.52)"
                strokeWidth="1.0"
              />
            </svg>
          )}
        </button>
      </div>
    );
  }

  // =========================================================================
  // 013 — O PRIMEIRO NÃO (Tactile draggable silver spoon + brass bell + linen napkin "Não")
  // =========================================================================
  if (episodeId === '013') {
    const enc = world.encounter013;
    const spoonFrozenByBell = Boolean(enc.bellRung && enc.sugarDecision === 'none');
    const isBellResonating013 = Boolean(spoonFrozenByBell && enc.stepId === 'm013_silencio_sineta');
    const canResumeSuspendedSpoon013 = Boolean(spoonFrozenByBell && enc.stepId === 'm013_hoje_nao');
    const effectiveCupPct = playerCupStagePct ?? { x: 60, y: 72.2 };

    const baseSpoonPos =
      canResumeSuspendedSpoon013 && postBellHoverPos013
        ? postBellHoverPos013
        : enc.bellRung && enc.sugarDecision === 'none' && enc.sugarInterruptedAtPos
          ? enc.sugarInterruptedAtPos
          : enc.spoonPos ?? (enc.sugarSpoonLifted ? { x: 55, y: 56 } : { x: 52, y: 63 });

    const spoonPos = sugarPouring013
      ? sugarPouring013.spoonPos
      : dragSpoon013
        ? { x: dragSpoon013.x, y: dragSpoon013.y }
        : baseSpoonPos;
    const activeSpoonRotation013 = sugarPouring013
      ? -34
      : dragSpoon013 || spoonFrozenByBell || enc.sugarSpoonLifted
        ? -18
        : 10;
    const spoonBowlPos013 = computeCup013SpoonBowlPos(spoonPos, activeSpoonRotation013);
    const spoonHasSugar = Boolean(
      !sugarPouring013 &&
        (dragSpoon013?.moved ||
          enc.spoonHasSugar ||
          (enc.sugarSpoonLifted && enc.sugarDecision !== 'set_down' && enc.sugarDecision !== 'used_later'))
    );
    const livePostBellIntent =
      canResumeSuspendedSpoon013 && dragSpoon013?.moved
        ? resolveCup013PostBellDropDecision(
            { x: dragSpoon013.x, y: dragSpoon013.y },
            effectiveCupPct,
            -18
          )
        : null;

    const handle013PointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const activeDrag = dragSpoon013Ref.current;
      if (paused || !activeDrag || e.pointerId !== activeDrag.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      const totalTravel = Math.hypot(pos.x - activeDrag.startX, pos.y - activeDrag.startY);
      const moved = activeDrag.moved || totalTravel > 2.2;
      const nextPos = applyGrabOffset(pos, { dx: activeDrag.offsetX, dy: activeDrag.offsetY }, {
        xMin: 12,
        xMax: 88,
        yMin: 20,
        yMax: 88,
      });
      const nextDrag = { ...activeDrag, x: nextPos.x, y: nextPos.y, moved };
      dragSpoon013Ref.current = nextDrag;
      setDragSpoon013(nextDrag);

      // Part I — Item 4: Compute mid-transfer trigger synchronously from ref so both slow and fast drags
      // reliably begin the sugar gesture and preserve exact live coordinates when the bell strikes.
      if (
        moved &&
        !enc.sugarSpoonLifted &&
        !midTransferSent013Ref.current &&
        (totalTravel >= 5.5 || nextPos.x >= 55.5 || nextPos.y <= 57.5)
      ) {
        midTransferSent013Ref.current = true;
        onStartSugarAction013?.(nextPos);
      }
    };

    const finish013Spoon = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      const cur = dragSpoon013Ref.current ?? dragSpoon013;
      if (!cur || e.pointerId !== cur.pointerId) return;
      dragSpoon013Ref.current = null;
      setDragSpoon013(null);
      if (cancelled || paused || isBellResonating013 || sugarPouring013) return;
      if (canResumeSuspendedSpoon013) {
        if (!cur.moved) return;
        const dropCenter = { x: cur.x, y: cur.y };
        const decision = resolveCup013PostBellDropDecision(dropCenter, effectiveCupPct, -18);
        if (decision === 'used_later') {
          setPostBellHoverPos013(null);
          if (world.reducedMotion) {
            onChooseSugarAfterNo013?.('used_later', dropCenter);
            return;
          }
          // Part VII — Item 42: Visually tip the spoon bowl and drop sugar grains into the cup opening before confirming
          const bowlAtRelease = computeCup013SpoonBowlPos(dropCenter, -34);
          setSugarPouring013({
            spoonPos: dropCenter,
            bowlPos: bowlAtRelease,
            cupOpeningPos: { x: effectiveCupPct.x, y: effectiveCupPct.y - 1.4 },
          });
          sugarPourCancel013Ref.current?.();
          sugarPourCancel013Ref.current = experienceClock.setTimeout(() => {
            sugarPourCancel013Ref.current = null;
            setSugarPouring013(null);
            onChooseSugarAfterNo013?.('used_later', dropCenter);
          }, 360);
        } else if (decision === 'set_down') {
          setPostBellHoverPos013(null);
          onChooseSugarAfterNo013?.('set_down', dropCenter);
        } else {
          // Released calmly in mid-air: keep spoon and hand poised where paused without forcing a choice
          setPostBellHoverPos013(dropCenter);
        }
        return;
      }
      if (cur.moved) {
        midTransferSent013Ref.current = true;
        onStartSugarAction013?.({ x: cur.x, y: cur.y });
      }
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handle013PointerMove}
        onPointerUp={(e) => finish013Spoon(e, false)}
        onPointerCancel={(e) => finish013Spoon(e, true)}
        className="pointer-events-none absolute inset-0 z-[26] select-none"
      >
        {/* Part VI — Item 17: Subtle suspended stillness veil while the brass bell rings and halts the room */}
        {isBellResonating013 && (
          <div
            aria-hidden="true"
            data-testid="cup013-bell-hush"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(ellipse 58% 58% at 48% 56%, rgba(232,194,126,0.06) 0%, rgba(12,9,7,0.28) 72%, rgba(6,5,4,0.48) 100%)',
            }}
          />
        )}

        {/* Quiet visual continuity: subtle salt trace still visible along the wood from Morning 012 */}
        <svg
          viewBox="0 0 80 200"
          className="pointer-events-none absolute left-[24%] top-[67%] h-[130px] w-[52px] -translate-x-1/2 -translate-y-1/2 opacity-40"
        >
          {SALT_CRYSTALS.slice(0, 26).map((g, i) => (
            <circle key={i} cx={g.x} cy={g.y} r={g.r * 0.85} fill="#e8e1d5" opacity={g.opacity} />
          ))}
        </svg>

        {/* Sculpted antique tarnished brass hand bell — always rings audibly, only interrupts once sugar gesture begins */}
        <button
          type="button"
          data-testid="cup013-brass-bell"
          aria-label="Tocar a sineta de latão"
          onClick={() => {
            if (paused) return;
            const liveDrag = dragSpoon013Ref.current;
            onRingBrassBell013?.(liveDrag ? { x: liveDrag.x, y: liveDrag.y } : undefined);
          }}
          className="pointer-events-auto group absolute left-[36%] top-[64%] h-[96px] w-[84px] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-300 hover:scale-[1.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          <span className="pointer-events-none absolute inset-x-2 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          {(enc.bellRingNonce ?? 0) > 0 && (
            <span
              key={enc.bellRingNonce}
              className="pointer-events-none absolute inset-0 animate-ping rounded-full border border-amber-200/50"
              style={{ animationIterationCount: 1, animationDuration: '950ms' }}
            />
          )}
          <svg viewBox="0 0 84 96" className="relative h-full w-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.85)]">
            <defs>
              <linearGradient id="brassBellGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d9b26a" />
                <stop offset="45%" stopColor="#9d7335" />
                <stop offset="100%" stopColor="#463115" />
              </linearGradient>
              <linearGradient id="ebonyHandleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3b2c22" />
                <stop offset="50%" stopColor="#1d1510" />
                <stop offset="100%" stopColor="#0f0b08" />
              </linearGradient>
            </defs>
            <path d="M38 10 C38 6 46 6 46 10 L45 34 L39 34 Z" fill="url(#ebonyHandleGrad)" />
            <ellipse cx="42" cy="35" rx="6" ry="2.6" fill="#c79e55" />
            <path
              d="M36 37 C28 43 22 60 15 74 L69 74 C62 60 56 43 48 37 Z"
              fill="url(#brassBellGrad)"
              stroke="#e5c685"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
            <ellipse cx="42" cy="74" rx="27" ry="6.5" fill="#7c5927" stroke="#d8b26a" strokeOpacity="0.4" />
            <circle cx="42" cy="76" r="4" fill="#3a2812" />
          </svg>
        </button>

        {/* Antique ceramic sugar bowl on the oak table */}
        <div
          data-testid="cup013-sugar-bowl"
          data-return-ready={livePostBellIntent === 'set_down' ? 'true' : undefined}
          aria-label="Açucareiro sobre a mesa"
          className="pointer-events-none absolute left-[52%] top-[65%] h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 transition-transform duration-200"
          style={{
            filter:
              livePostBellIntent === 'set_down'
                ? 'drop-shadow(0 0 14px rgba(226,188,124,0.34))'
                : undefined,
          }}
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-2 h-4 rounded-full bg-black/75 blur-[6px]" />
          <svg viewBox="0 0 110 110" className="relative h-full w-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.82)]">
            <defs>
              <linearGradient id="sugarCeramic" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d8cfc0" />
                <stop offset="55%" stopColor="#948879" />
                <stop offset="100%" stopColor="#433a32" />
              </linearGradient>
            </defs>
            <ellipse cx="55" cy="84" rx="28" ry="8" fill="#2a221c" />
            <path
              d="M27 56 C27 78 39 87 55 87 C71 87 83 78 83 56 Z"
              fill="url(#sugarCeramic)"
              stroke="#ece4d6"
              strokeOpacity="0.25"
            />
            <ellipse cx="55" cy="56" rx="27" ry="8.5" fill="#2a231e" />
            <ellipse cx="55" cy="56" rx="23" ry="6.2" fill="#e9e2d5" opacity="0.92" />
          </svg>
        </div>

        {/* Falling sugar grain stream from the effective spoon bowl into the cup opening before confirmation */}
        {sugarPouring013 && (
          <div
            aria-hidden="true"
            data-testid="cup013-sugar-fall"
            className="pointer-events-none absolute -translate-x-1/2"
            style={{
              left: `${sugarPouring013.bowlPos.x}%`,
              top: `${sugarPouring013.bowlPos.y}%`,
              width: '34px',
              height: '76px',
            }}
          >
            <svg viewBox="0 0 34 76" className="h-full w-full overflow-visible">
              {[
                { cx: 16, cy: 10, r: 1.9, op: 0.92 },
                { cx: 19, cy: 18, r: 1.6, op: 0.88 },
                { cx: 14, cy: 26, r: 1.8, op: 0.9 },
                { cx: 18, cy: 35, r: 1.5, op: 0.84 },
                { cx: 15, cy: 45, r: 1.7, op: 0.8 },
                { cx: 19, cy: 54, r: 1.4, op: 0.72 },
                { cx: 16, cy: 64, r: 1.3, op: 0.6 },
              ].map((grain, idx) => (
                <circle
                  key={idx}
                  cx={grain.cx}
                  cy={grain.cy}
                  r={grain.r}
                  fill="#faf5eb"
                  opacity={grain.op}
                />
              ))}
            </svg>
          </div>
        )}

        {/* Tactile draggable silver spoon — suspends mid-air on the bell, then lets the player physically return/set down or continue to the cup */}
        <button
          type="button"
          data-testid="cup013-sugar-spoon"
          data-spoon-suspended={spoonFrozenByBell ? 'true' : 'false'}
          data-can-resume={canResumeSuspendedSpoon013 ? 'true' : 'false'}
          data-spoon-bowl-x={spoonBowlPos013.x}
          data-spoon-bowl-y={spoonBowlPos013.y}
          data-post-bell-intent={livePostBellIntent ?? 'none'}
          aria-label={
            isBellResonating013
              ? 'Colher de prata suspensa no ar pelo som da sineta'
              : canResumeSuspendedSpoon013
                ? 'Colher suspensa com açúcar — devolva a concha ao açucareiro, pouse sobre a mesa ou leve a concha até a abertura da xícara'
                : 'Ergue e arrasta a colher do açucareiro em direção à xícara'
          }
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (paused || isBellResonating013 || sugarPouring013) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            const ptr = pos ?? spoonPos;
            const off = computeGrabOffset(spoonPos, ptr);
            const nextDrag = {
              pointerId: e.pointerId,
              startX: ptr.x,
              startY: ptr.y,
              offsetX: off.dx,
              offsetY: off.dy,
              x: spoonPos.x,
              y: spoonPos.y,
              moved: false,
            };
            dragSpoon013Ref.current = nextDrag;
            setDragSpoon013(nextDrag);
          }}
          onLostPointerCapture={(e) => finish013Spoon(e, true)}
          onKeyDown={(e) => {
            if (paused || isBellResonating013 || sugarPouring013) return;
            if (canResumeSuspendedSpoon013) {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onChooseSugarAfterNo013?.('set_down', { x: 52, y: 65 });
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                onChooseSugarAfterNo013?.('used_later', effectiveCupPct);
              }
              return;
            }
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStartSugarAction013?.({ x: 56, y: 55 });
            }
          }}
          style={{
            left: `${spoonPos.x}%`,
            top: `${spoonPos.y}%`,
            transform: `translate(-50%, -50%) rotate(${
              livePostBellIntent === 'used_later' ? -24 : activeSpoonRotation013
            }deg) scale(${dragSpoon013 ? 1.08 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[62px] w-[84px] ${
            dragSpoon013 ? 'transition-none' : 'transition-[left,top,transform] duration-300'
          } focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
            isBellResonating013 ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <svg viewBox="0 0 88 56" className="h-full w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)]">
            <line x1="28" y1="32" x2="78" y2="12" stroke="#cfc8bd" strokeWidth="3.5" strokeLinecap="round" />
            <ellipse cx="22" cy="34" rx="12" ry="6.2" fill="#dfd9cf" stroke="#999288" strokeWidth="0.9" />
            {spoonHasSugar && (
              <ellipse cx="22" cy="32.5" rx="7.6" ry="3.6" fill="#f7f2e9" />
            )}
          </svg>
        </button>

        {/* Folded ivory linen napkin with dark handwritten "Não" */}
        <div
          data-testid="cup013-napkin-nao"
          className="pointer-events-none absolute left-[74%] top-[66%] h-[74px] w-[108px] -translate-x-1/2 -translate-y-1/2 rotate-[5deg]"
        >
          <span className="absolute inset-x-2 bottom-0 h-3.5 rounded-full bg-black/70 blur-[5px]" />
          <div className="relative flex h-full w-full items-center justify-center rounded-[3px] border border-[#bcae97]/40 bg-gradient-to-br from-[#e7dfd0] via-[#d7ccb9] to-[#b5a790] shadow-[0_10px_18px_rgba(0,0,0,0.75)]">
            <span className="font-serif text-[17px] italic tracking-[0.06em] text-[#261d16]/90">
              Não
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 015 — A FACA LIMPA (Shared CORD_MAX_LENGTH_015, raw vs visual, no click-cut, Bode cleanup animation)
  // =========================================================================
  if (episodeId === '015') {
    const enc = world.encounter015;
    const cupX = drag015?.kind === 'cup' ? drag015.visualX : (enc.cupX ?? 38);
    const cupY = drag015?.kind === 'cup' ? drag015.visualY : (enc.cupY ?? 58);
    const isBodeCleaningKnife = enc.bodeKnifeStage === 'cleaning';
    // Part III — Item 12: Continuous taut-cord strain feedback while pulling past CORD_MAX_LENGTH_015
    let strainIntensity015 = 0;
    let strainDirX015 = 0;
    let strainDirY015 = 0;
    if (drag015?.kind === 'cup' && !enc.cordCut) {
      const rdx = drag015.rawX - CORD_ANCHOR_015.x;
      const rdy = drag015.rawY - CORD_ANCHOR_015.y;
      const rDist = Math.hypot(rdx, rdy);
      const overshoot = Math.max(0, rDist - CORD_MAX_LENGTH_015);
      if (overshoot > 0.35 && rDist > 0.1) {
        strainIntensity015 = Math.min(1, overshoot / 18);
        strainDirX015 = rdx / rDist;
        strainDirY015 = rdy / rDist;
      }
    }
    const cupStrainShiftPxX = strainDirX015 * strainIntensity015 * 2.4;
    const cupStrainShiftPxY = strainDirY015 * strainIntensity015 * 1.6;
    const cupStrainTiltDeg = strainDirX015 * strainIntensity015 * 4.4;

    // Part IV — Item 16: Continuous 3-beat Bode knife cleanup starting from the actual table resting spot
    const cleanupP = isBodeCleaningKnife ? bodeKnifeCleanupProgress015 : 0;
    const cleanupPhase015: 'reach_from_table' | 'wipe_blade' | 'stow_away' =
      cleanupP < 0.32 ? 'reach_from_table' : cleanupP < 0.78 ? 'wipe_blade' : 'stow_away';
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    const easeInOutSine = (t: number) => -(Math.cos(Math.PI * Math.max(0, Math.min(1, t))) - 1) / 2;

    const cleanupOrigin = knifeCleanupOrigin015Ref.current;
    const bodeHandsAnchor = { x: 50, y: 63.5 };
    const bodeStowPocket = { x: 53.5, y: 73.5 };

    let cleaningKnifePos = bodeHandsAnchor;
    let cleaningKnifeAngle = KNIFE_SPRITE_GEOMETRY_015.cleaningAngleDeg;
    let cleaningKnifeScale = KNIFE_SPRITE_GEOMETRY_015.cleaningScale;
    let cleaningKnifeOpacity = 1;
    let clothVisibleDuringCleanup = false;
    let clothSlideXPct = 0;
    let clothOpacity = 0;

    if (isBodeCleaningKnife) {
      if (cleanupPhase015 === 'reach_from_table') {
        const u = easeOutCubic(cleanupP / 0.32);
        cleaningKnifePos = {
          x: cleanupOrigin.x + (bodeHandsAnchor.x - cleanupOrigin.x) * u,
          y: cleanupOrigin.y + (bodeHandsAnchor.y - cleanupOrigin.y) * u - Math.sin(u * Math.PI) * 2.2,
        };
        cleaningKnifeAngle =
          cleanupOrigin.angleDeg + (KNIFE_SPRITE_GEOMETRY_015.cleaningAngleDeg - cleanupOrigin.angleDeg) * u;
        cleaningKnifeScale =
          KNIFE_SPRITE_GEOMETRY_015.restScale +
          (KNIFE_SPRITE_GEOMETRY_015.cleaningScale - KNIFE_SPRITE_GEOMETRY_015.restScale) * u;
        clothVisibleDuringCleanup = u > 0.7;
        clothOpacity = Math.max(0, (u - 0.7) / 0.3);
        clothSlideXPct = -12;
      } else if (cleanupPhase015 === 'wipe_blade') {
        const u = (cleanupP - 0.32) / 0.46;
        const sweep = Math.sin(u * Math.PI * 2); // Two smooth unhurried passes along the blade
        cleaningKnifePos = {
          x: bodeHandsAnchor.x + sweep * 0.28,
          y: bodeHandsAnchor.y + Math.abs(sweep) * 0.14,
        };
        cleaningKnifeAngle = KNIFE_SPRITE_GEOMETRY_015.cleaningAngleDeg + sweep * 1.8;
        cleaningKnifeScale = KNIFE_SPRITE_GEOMETRY_015.cleaningScale;
        clothVisibleDuringCleanup = true;
        clothOpacity = 0.96;
        clothSlideXPct = -10 + (sweep * 0.5 + 0.5) * 40;
      } else {
        const u = easeInOutSine((cleanupP - 0.78) / 0.22);
        cleaningKnifePos = {
          x: bodeHandsAnchor.x + (bodeStowPocket.x - bodeHandsAnchor.x) * u,
          y: bodeHandsAnchor.y + (bodeStowPocket.y - bodeHandsAnchor.y) * u,
        };
        cleaningKnifeAngle = KNIFE_SPRITE_GEOMETRY_015.cleaningAngleDeg + u * 16;
        cleaningKnifeScale = KNIFE_SPRITE_GEOMETRY_015.cleaningScale * (1 - u * 0.22);
        cleaningKnifeOpacity = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4);
        clothVisibleDuringCleanup = u < 0.5;
        clothOpacity = Math.max(0, 1 - u * 2.1);
        clothSlideXPct = 22 + u * 12;
      }
    }

    const knifePos =
      drag015?.kind === 'knife'
        ? { x: drag015.visualX, y: drag015.visualY }
        : isBodeCleaningKnife
          ? cleaningKnifePos
          : enc.knifePos ?? { x: 63, y: 63 };
    const knifeVisible = !enc.bodePutKnifeAway;
    const cordGeo015 = computeCordGeometry015({ cupX, cupY, cordCut: enc.cordCut });
    const cordQuiverY = strainIntensity015 > 0.08 ? Math.sin(drag015 ? drag015.rawX * 1.9 + drag015.rawY : 0) * strainIntensity015 * 0.42 : 0;
    const cordMidX = cordGeo015.controlPoint.x;
    const cordMidY = cordGeo015.controlPoint.y + cordQuiverY;
    const showCutHintCue015 = !enc.cordCut && activeHintTarget === 'cord_cut_zone_015';
    const knifeAngle015 = isBodeCleaningKnife
      ? cleaningKnifeAngle
      : drag015?.kind === 'knife' || enc.knifeAssistedCutting
        ? KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg
        : (enc.knifeAngleDeg ?? KNIFE_SPRITE_GEOMETRY_015.restAngleDeg);
    const knifeScale015 =
      drag015?.kind === 'knife' || enc.knifeAssistedCutting
        ? KNIFE_SPRITE_GEOMETRY_015.dragScale
        : isBodeCleaningKnife
          ? cleaningKnifeScale
          : KNIFE_SPRITE_GEOMETRY_015.restScale;
    const isBladeTouchingCord015 =
      drag015?.kind === 'knife' &&
      !enc.cordCut &&
      isKnifeOnCordZone015(
        { x: drag015.visualX, y: drag015.visualY },
        { x: cupX, y: cupY },
        { angleDeg: knifeAngle015, scale: knifeScale015 }
      );

    const handle015Move = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !drag015 || e.pointerId !== drag015.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      setDrag015((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 1.5;
        const shifted = applyGrabOffset(pos, { dx: prev.offsetX, dy: prev.offsetY });
        if (prev.kind === 'cup' && !enc.cordCut) {
          const dx = shifted.x - CORD_ANCHOR_015.x;
          const dy = shifted.y - CORD_ANCHOR_015.y;
          const dist = Math.hypot(dx, dy);
          const s = dist > CORD_MAX_LENGTH_015 ? CORD_MAX_LENGTH_015 / dist : 1;
          return {
            ...prev,
            rawX: shifted.x,
            rawY: shifted.y,
            visualX: Math.max(14, Math.min(72, CORD_ANCHOR_015.x + dx * s)),
            visualY: Math.max(38, Math.min(82, CORD_ANCHOR_015.y + dy * s)),
            moved,
          };
        }
        if (prev.kind === 'cup' && enc.cordCut) {
          return {
            ...prev,
            rawX: shifted.x,
            rawY: shifted.y,
            visualX: Math.max(12, Math.min(86, shifted.x)),
            visualY: Math.max(34, Math.min(84, shifted.y)),
            moved,
          };
        }
        return {
          ...prev,
          rawX: shifted.x,
          rawY: shifted.y,
          visualX: Math.max(8, Math.min(92, shifted.x)),
          visualY: Math.max(14, Math.min(90, shifted.y)),
          moved,
        };
      });
    };

    const finish015Drag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!drag015 || e.pointerId !== drag015.pointerId) return;
      const cur = drag015;
      setDrag015(null);
      if (cancelled || paused) return;

      // Plain click without dragging NEVER triggers tension or cuts the cord
      if (!cur.moved) return;

      if (cur.kind === 'cup') {
        if (!enc.cordCut) {
          onTestCupCordTension015?.({ x: cur.rawX, y: cur.rawY });
        } else {
          onMoveCupFreely015?.({ x: cur.rawX, y: cur.rawY });
        }
      } else {
        onCutCord015?.('player', { x: cur.rawX, y: cur.rawY });
      }
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handle015Move}
        onPointerUp={(e) => finish015Drag(e, false)}
        onPointerCancel={(e) => finish015Drag(e, true)}
        className="pointer-events-none absolute inset-x-0 top-[22%] bottom-0 z-[26] select-none"
      >
        {/* Empty adult wooden chair beside the table — anchor of the rough hemp cord */}
        <img
          src={ASSETS.cadeiraAdulta004}
          alt="Cadeira adulta vazia de madeira"
          className="pointer-events-none absolute left-[76%] top-[44%] h-[250px] w-auto -translate-x-1/2 -translate-y-1/2 opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)]"
          draggable={false}
        />

        {/* Item 18: Discreet inspectable chair-leg knot anchor (never pre-highlighted; invites material observation) */}
        <button
          type="button"
          data-testid="cup015-chair-anchor-inspect"
          aria-label={
            enc.cordCut
              ? 'Observar a ponta solta da corda amarrada à perna da cadeira vazia'
              : 'Observar o ponto onde a corda prende a xícara à perna da cadeira vazia'
          }
          title={
            enc.cordCut
              ? 'Ponta solta da corda na perna da cadeira vazia'
              : 'Nó da corda na perna da cadeira adulta vazia'
          }
          onClick={(e) => {
            e.stopPropagation();
            if (paused) return;
            cafeAudio.playWoodCreak();
            setChairAnchorNote015(
              enc.cordCut
                ? 'A ponta cortada do cânhamo pende frouxa na perna da cadeira vazia; a madeira permanece inteira.'
                : 'O nó de cânhamo envolve firme a perna da cadeira vazia — não se desfaz apenas puxando a porcelana.'
            );
          }}
          style={{
            left: `${CORD_ANCHOR_015.x}%`,
            top: `${CORD_ANCHOR_015.y}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-auto absolute h-[44px] w-[44px] rounded-full cursor-pointer bg-transparent hover:bg-amber-200/8 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/60 z-[27]"
        />
        {chairAnchorNote015 && (
          <div
            data-testid="cup015-chair-anchor-note"
            className="pointer-events-none absolute left-[64%] top-[44%] -translate-x-1/2 max-w-[260px] rounded-sm border border-[#B17D43]/28 bg-[#120e0b]/88 px-3 py-1.5 text-center font-serif-editorial italic text-[11px] leading-snug text-[#e6d6bc] shadow-[0_10px_24px_rgba(0,0,0,0.82)] z-[28]"
          >
            {chairAnchorNote015}
          </div>
        )}

        {/* Dynamic SVG hemp cord linking cup handle to visible chair-leg anchor (curvature straightens with extension) */}
        <svg
          data-testid="cup015-cord-svg"
          data-tension-ratio={cordGeo015.extensionRatio.toFixed(2)}
          data-sag={(cordGeo015.controlPoint.y - cordGeo015.midpoint.y).toFixed(2)}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Visible hemp anchor wrap knotted around the adult chair leg */}
          <ellipse
            cx={CORD_ANCHOR_015.x}
            cy={CORD_ANCHOR_015.y}
            rx="0.95"
            ry="1.75"
            fill="#5e462d"
            stroke="#c59f6e"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          {enc.cordCut ? (() => {
            const recoilEase = 1 - Math.pow(1 - Math.max(0, Math.min(1, cordCutRecoil015)), 3);
            const handleX = cordGeo015.start.x + 1.8;
            const handleY = cordGeo015.start.y + 0.5;
            const cupTailMidX = handleX + 8.4 + (3.8 - 8.4) * recoilEase;
            const cupTailMidY = handleY + 1.1 + (6.2 - 1.1) * recoilEase;
            const cupTailEndX = handleX + 13.6 + (6.4 - 13.6) * recoilEase;
            const cupTailEndY = handleY + 1.6 + (9.4 - 1.6) * recoilEase;
            const chairTailMidX = CORD_ANCHOR_015.x - 8.2 + (-1.4 + 8.2) * recoilEase;
            const chairTailMidY = CORD_ANCHOR_015.y + 1.6 + (7.2 - 1.6) * recoilEase;
            const chairTailEndX = CORD_ANCHOR_015.x - 12.8 + (-2.8 + 12.8) * recoilEase;
            const chairTailEndY = CORD_ANCHOR_015.y + 2.4 + (13.8 - 2.4) * recoilEase;
            return (
            <>
              {/* Severed end anchored to the porcelain cup handle — recoils slackly on cut, then moves freely with the cup */}
              <g data-testid="cup015-cord-end-cup">
                <ellipse
                  cx={handleX}
                  cy={handleY}
                  rx="0.45"
                  ry="0.85"
                  fill="#6e5336"
                  stroke="#c29c6b"
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={`M ${handleX} ${handleY} Q ${cupTailMidX.toFixed(2)} ${cupTailMidY.toFixed(2)} ${cupTailEndX.toFixed(2)} ${cupTailEndY.toFixed(2)}`}
                  stroke="#2a1d11"
                  strokeWidth="4.2"
                  fill="none"
                  opacity="0.6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={`M ${handleX} ${handleY} Q ${cupTailMidX.toFixed(2)} ${cupTailMidY.toFixed(2)} ${cupTailEndX.toFixed(2)} ${cupTailEndY.toFixed(2)}`}
                  stroke="#b38d5f"
                  strokeWidth="2.4"
                  strokeDasharray="5 2.5"
                  fill="none"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                {/* Frayed cut fibers on cup end */}
                <path
                  d={`M ${cupTailEndX.toFixed(2)} ${cupTailEndY.toFixed(2)} L ${(cupTailEndX + 0.9).toFixed(2)} ${(cupTailEndY - 0.5).toFixed(2)} M ${cupTailEndX.toFixed(2)} ${cupTailEndY.toFixed(2)} L ${(cupTailEndX + 0.7).toFixed(2)} ${(cupTailEndY + 1.0).toFixed(2)}`}
                  stroke="#c8a576"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
              {/* Severed end knotted to the adult chair leg — recoils off tension and hangs slackly by gravity */}
              <g data-testid="cup015-cord-end-chair">
                <path
                  d={`M ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y} Q ${chairTailMidX.toFixed(2)} ${chairTailMidY.toFixed(2)} ${chairTailEndX.toFixed(2)} ${chairTailEndY.toFixed(2)}`}
                  stroke="#2a1d11"
                  strokeWidth="4.2"
                  fill="none"
                  opacity="0.6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={`M ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y} Q ${chairTailMidX.toFixed(2)} ${chairTailMidY.toFixed(2)} ${chairTailEndX.toFixed(2)} ${chairTailEndY.toFixed(2)}`}
                  stroke="#9c7950"
                  strokeWidth="2.4"
                  strokeDasharray="5 2.5"
                  fill="none"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                {/* Frayed cut fibers on chair-leg end */}
                <path
                  d={`M ${chairTailEndX.toFixed(2)} ${chairTailEndY.toFixed(2)} L ${(chairTailEndX - 0.7).toFixed(2)} ${(chairTailEndY + 1.2).toFixed(2)} M ${chairTailEndX.toFixed(2)} ${chairTailEndY.toFixed(2)} L ${(chairTailEndX + 0.7).toFixed(2)} ${(chairTailEndY + 1.4).toFixed(2)}`}
                  stroke="#ba9668"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            </>
            );
          })() : (
            <>
              <path
                d={`M ${cordGeo015.start.x} ${cordGeo015.start.y} Q ${cordMidX} ${cordMidY} ${cordGeo015.end.x} ${cordGeo015.end.y}`}
                stroke="#2a1d11"
                strokeWidth="4.5"
                fill="none"
                opacity="0.65"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M ${cordGeo015.start.x} ${cordGeo015.start.y} Q ${cordMidX} ${cordMidY} ${cordGeo015.end.x} ${cordGeo015.end.y}`}
                stroke={
                  isBladeTouchingCord015
                    ? '#edd19f'
                    : cordGeo015.extensionRatio > 0.85
                      ? '#d4ad7a'
                      : '#be9766'
                }
                strokeWidth={isBladeTouchingCord015 ? '3.1' : '2.4'}
                strokeDasharray="6 2.5"
                fill="none"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {/* Cut-point indicator is STRICTLY hidden unless explicitly requested via progressive hint, placed ON the curved trajectory */}
              {showCutHintCue015 && (
                <circle
                  data-testid="cup015-hint-cut-zone"
                  cx={cordGeo015.curveMidpoint.x}
                  cy={cordGeo015.curveMidpoint.y}
                  r="2.2"
                  fill="rgba(216,181,121,0.16)"
                  stroke="rgba(216,181,121,0.75)"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </>
          )}
        </svg>

        {/* Draggable porcelain coffee cup tied to the adult chair until cut */}
        <button
          type="button"
          data-testid={enc.cordCut ? 'cup015-move-free-btn' : 'cup015-test-cord-btn'}
          data-strain-intensity={strainIntensity015.toFixed(2)}
          aria-label={
            enc.cordCut
              ? 'Deslizar a xícara livremente sobre a mesa'
              : 'Puxar a xícara presa pela corda'
          }
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (paused) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            const ptr = pos ?? { x: cupX, y: cupY };
            const off = computeGrabOffset({ x: cupX, y: cupY }, ptr);
            setDrag015({
              kind: 'cup',
              pointerId: e.pointerId,
              startX: ptr.x,
              startY: ptr.y,
              offsetX: off.dx,
              offsetY: off.dy,
              rawX: cupX,
              rawY: cupY,
              visualX: cupX,
              visualY: cupY,
              moved: false,
            });
          }}
          onLostPointerCapture={(e) => finish015Drag(e, true)}
          onKeyDown={(e) => {
            if (paused) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (enc.cordCut) onMoveCupFreely015?.();
              else onTestCupCordTension015?.();
            }
          }}
          style={{
            left: `${cupX}%`,
            top: `${cupY}%`,
            transform: `translate(-50%, -50%) translate(${cupStrainShiftPxX.toFixed(1)}px, ${cupStrainShiftPxY.toFixed(1)}px) rotate(${cupStrainTiltDeg.toFixed(1)}deg) scale(${drag015?.kind === 'cup' ? 1.05 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[108px] w-[108px] cursor-grab ${
            drag015?.kind === 'cup' ? 'transition-none' : 'transition-[left,top,transform] duration-200'
          } active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
            activeHintTarget === 'cup_tether_015' || activeHintTarget === 'cup_free_015'
              ? 'ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
              : ''
          }`}
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.xicara}
            alt="Xícara sobre a mesa"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.85)]"
            draggable={false}
          />
          {/* Subtle coffee meniscus slosh when pulling against the taut hemp cord (Item 12) */}
          {strainIntensity015 > 0.08 && (
            <svg
              aria-hidden="true"
              data-testid="cup015-strain-slosh"
              viewBox="0 0 108 108"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <ellipse
                cx={52 + strainDirX015 * strainIntensity015 * 3.8}
                cy={39 + strainDirY015 * strainIntensity015 * 1.4}
                rx={19 + strainIntensity015 * 2.2}
                ry={6.4}
                fill="rgba(34,20,12,0.72)"
                stroke="rgba(186,138,84,0.42)"
                strokeWidth="0.9"
              />
            </svg>
          )}
        </button>

        {/* Draggable painted clean utility knife (continuous 3-beat pickup -> wipe -> stow cleanup) */}
        {knifeVisible && (
          <button
            type="button"
            data-testid="cup015-clean-knife"
            data-knife-stage={enc.bodeKnifeStage ?? 'on_table'}
            data-cleanup-phase={isBodeCleaningKnife ? cleanupPhase015 : undefined}
            data-cleanup-progress={isBodeCleaningKnife ? cleanupP.toFixed(2) : undefined}
            data-bode-hands-anchored={isBodeCleaningKnife ? 'true' : undefined}
            aria-label="Arrastar a faca pequena e limpa até a corda tensa para cortá-la"
            onPointerDown={(e) => {
              onInterruptAssistedHint?.();
              if (paused || isBodeCleaningKnife) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
              const ptr = pos ?? knifePos;
              const off = computeGrabOffset(knifePos, ptr);
              setDrag015({
                kind: 'knife',
                pointerId: e.pointerId,
                startX: ptr.x,
                startY: ptr.y,
                offsetX: off.dx,
                offsetY: off.dy,
                rawX: knifePos.x,
                rawY: knifePos.y,
                visualX: knifePos.x,
                visualY: knifePos.y,
                moved: false,
              });
            }}
            onLostPointerCapture={(e) => finish015Drag(e, true)}
            onKeyDown={(e) => {
              if (paused || isBodeCleaningKnife) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCutCord015?.('player', undefined, { accessibleShortcut: true });
              }
            }}
            style={{
              left: `${knifePos.x}%`,
              top: `${knifePos.y}%`,
              width: `${KNIFE_SPRITE_GEOMETRY_015.widthPct}%`,
              height: `${KNIFE_SPRITE_GEOMETRY_015.heightPct}%`,
              opacity: isBodeCleaningKnife ? cleaningKnifeOpacity : 1,
              transform: `translate(-50%, -50%) rotate(${knifeAngle015}deg) scale(${knifeScale015})`,
            }}
            className={`absolute focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
              isBodeCleaningKnife || drag015?.kind === 'knife'
                ? 'transition-none'
                : 'transition-[left,top,transform,opacity] duration-200'
            } ${
              isBodeCleaningKnife
                ? 'pointer-events-none'
                : 'pointer-events-auto cursor-grab active:cursor-grabbing'
            }`}
          >
            <span
              className="pointer-events-none absolute inset-x-4 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]"
              style={{ opacity: isBodeCleaningKnife ? 0.35 : 0.85 }}
            />
            {/* Mirrored horizontally so the steel blade points LEFT directly into the cord, matching KNIFE_SPRITE_GEOMETRY_015 */}
            <img
              src={ASSETS.facaLimpa015}
              alt="Faca pequena e limpa"
              style={{ transform: 'scaleX(-1)' }}
              className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]"
              draggable={false}
            />
            {/* Item 16: Real folded linen cloth wiping smoothly along the steel blade during Bode's continuous seated cleanup */}
            {isBodeCleaningKnife && clothVisibleDuringCleanup && (
              <img
                src={ASSETS.panoSprite}
                data-testid="cup015-bode-cleaning-cloth"
                alt="Pano de linho passando calmamente pela lâmina"
                draggable={false}
                className="pointer-events-none absolute left-[18%] top-[10%] h-[78%] w-[44%] object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]"
                style={{
                  opacity: clothOpacity,
                  transform: `translateX(${clothSlideXPct.toFixed(1)}%) rotate(${(-4 + clothSlideXPct * 0.22).toFixed(1)}deg)`,
                }}
              />
            )}
          </button>
        )}
      </div>
    );
  }

  // =========================================================================
  // 016 — A LUZ QUE DESCE (Unlit lantern asset, 3-stage descent: table -> door_threshold -> cellar_steps)
  // =========================================================================
  if (episodeId === '016') {
    const enc = world.encounter016;
    const descentView: Encounter016DescentView = enc.descentView ?? 'table';

    const updateLanternFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !enc.lanternLit || !containerRef.current) return;
      const pos = clientToCoverPercent(
        e.clientX,
        e.clientY,
        containerRef.current.getBoundingClientRect(),
        16 / 9
      );
      onMoveLanternBeam016?.(pos.x, pos.y);
    };

    // STAGE 1: TABLE — Unlit brass lantern uses bespoke lamparina_016_apagada.webp (ZERO flame!)
    if (descentView === 'table') {
      return (
        <div className="pointer-events-none absolute inset-0 z-[26] select-none">
          <button
            type="button"
            data-testid="cup016-lantern"
            data-lantern-lit={enc.lanternLit ? 'true' : 'false'}
            aria-label={enc.lanternLit ? 'Lampião aceso em chama baixa' : 'Acender o lampião de latão'}
            onClick={() => {
              if (paused) return;
              if (!enc.lanternLit) onLightLantern016?.();
              else onSetCellarDescentView016?.('door_threshold');
            }}
            className={`pointer-events-auto group absolute left-[46%] top-[61%] h-[134px] w-[102px] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-300 hover:scale-[1.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-md ${
              activeHintTarget === 'lantern_016'
                ? 'ring-1 ring-[#D8B579]/85 shadow-[0_0_26px_rgba(216,181,121,0.42)]'
                : ''
            }`}
          >
            <span
              className="pointer-events-none absolute h-5 w-[64px] -translate-x-1/2 rounded-full bg-black/80 blur-[6px]"
              style={{
                left: `${(LANTERN_016_MATERIAL_ANCHORS.baseCenter.normX * 100).toFixed(2)}%`,
                bottom: '2px',
              }}
            />
            {enc.lanternLit && (
              <span
                data-testid="cup016-table-flame-glow"
                className="pointer-events-none absolute h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${(LANTERN_016_MATERIAL_ANCHORS.flameCenter.normX * 100).toFixed(2)}%`,
                  top: `${(LANTERN_016_MATERIAL_ANCHORS.flameCenter.normY * 100).toFixed(2)}%`,
                  background:
                    'radial-gradient(circle, rgba(235,176,88,0.34) 0%, rgba(210,138,54,0.12) 45%, transparent 72%)',
                }}
              />
            )}
            <img
              src={enc.lanternLit ? ASSETS.lamparina016 : ASSETS.lamparina016Apagada}
              alt={enc.lanternLit ? 'Lampião de latão aceso' : 'Lampião de latão apagado'}
              className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition duration-500"
              draggable={false}
            />
          </button>

          {enc.lanternLit && (
            <button
              type="button"
              data-testid="cup016-enter-cellar"
              onClick={() => {
                if (paused) return;
                onSetCellarDescentView016?.('door_threshold');
              }}
              className={`pointer-events-auto absolute right-[13%] top-[34%] rounded-md border bg-[#120d09]/82 px-3.5 py-2 text-left shadow-[0_14px_28px_rgba(0,0,0,0.85)] backdrop-blur-[2px] transition hover:border-amber-200/65 ${
                activeHintTarget === 'cellar_steps_016'
                  ? 'border-[#D8B579] ring-1 ring-[#D8B579]/75 shadow-[0_0_24px_rgba(216,181,121,0.38)]'
                  : 'border-amber-200/35'
              }`}
            >
              <span className="block text-[9px] uppercase tracking-[0.22em] text-amber-200/80">
                Porta do porão
              </span>
              <span className="font-serif text-xs text-stone-100">
                Aproximar-se da soleira
              </span>
            </button>
          )}
        </div>
      );
    }

    // STAGE 2 (door_threshold) & STAGE 3 (cellar_steps): Cover-locked subterranean painting
    const inDeepCellar = descentView === 'cellar_steps';

    return (
      <div
        ref={containerRef}
        data-testid="cup016-cellar-panel"
        data-descent-view={descentView}
        onPointerDown={(e) => {
          onInterruptAssistedHint?.();
          if (paused || !enc.lanternLit) return;
          if ((e.target as HTMLElement | null)?.closest('button')) return;
          cancelLanternSweep016();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDraggingLantern016(e.pointerId);
          updateLanternFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (paused || !enc.lanternLit) return;
          if (draggingLantern016 === e.pointerId || e.pointerType === 'mouse') {
            updateLanternFromPointer(e);
          }
        }}
        onPointerUp={(e) => {
          if (draggingLantern016 === e.pointerId) setDraggingLantern016(null);
        }}
        onPointerCancel={(e) => {
          if (draggingLantern016 === e.pointerId) setDraggingLantern016(null);
        }}
        onLostPointerCapture={() => setDraggingLantern016(null)}
        className="pointer-events-auto absolute inset-0 z-[26] cursor-none select-none overflow-hidden bg-[#060504]"
      >
        <div
          className="absolute"
          style={
            coverFrame
              ? {
                  left: `${coverFrame.left}px`,
                  top: `${coverFrame.top}px`,
                  width: `${coverFrame.width}px`,
                  height: `${coverFrame.height}px`,
                }
              : { inset: 0 }
          }
        >
          {/* Seamless architectural transition: arched cellar doorway at door_threshold -> descending stone steps at cellar_steps */}
          <img
            src={inDeepCellar ? ASSETS.poraoDegraus016 : ASSETS.porao}
            alt={
              inDeepCellar
                ? 'Degraus úmidos de pedra do porão e prateleira de madeira na parede'
                : 'Porta arqueada de carvalho entreaberta revelando os primeiros degraus de pedra do porão'
            }
            className="pointer-events-none h-full w-full object-fill transition-opacity duration-500"
            draggable={false}
          />

          {/* Interactive damp stone steps observation target aligned strictly to active perspective */}
          {(() => {
            const stepRegion = getStepsRegionForView016(descentView);
            const stepTarget = getStepTargetForView016(descentView);
            return (
              <button
                type="button"
                data-testid="cup016-stone-step"
                data-perspective={descentView}
                data-steps-illuminated={enc.stepsIlluminated ? 'true' : 'false'}
                aria-label={
                  inDeepCellar
                    ? 'Degraus úmidos de pedra do porão (ativar para conduzir o lampião até os degraus)'
                    : 'Primeiro degrau de pedra visível na soleira entreaberta (ativar para conduzir o lampião até o degrau)'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (paused) return;
                  if (!inDeepCellar && enc.stepsIlluminated) {
                    onSetCellarDescentView016?.('cellar_steps');
                  } else {
                    const solvedStep = solveLanternPositionForFlameTarget016(stepTarget.x, stepTarget.y);
                    sweepLanternBeamTo016(solvedStep.x, solvedStep.y);
                  }
                }}
                style={{
                  left: `${stepRegion.xMin}%`,
                  top: `${stepRegion.yMin}%`,
                  width: `${stepRegion.xMax - stepRegion.xMin}%`,
                  height: `${stepRegion.yMax - stepRegion.yMin}%`,
                }}
                className={`pointer-events-auto absolute cursor-none bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45 rounded-sm ${
                  activeHintTarget === 'cellar_steps_016'
                    ? 'ring-1 ring-[#D8B579]/85 bg-[#D8B579]/10 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                    : ''
                }`}
              />
            );
          })()}

          {/* Cumulative light perception depth cues anchored to the unified flame origin (Part VII — Item 45 & Versão 35 Items 37–39) */}
          {(() => {
            const archLight016 = evaluateCellarArchitectureLight016(enc);
            const unifiedFlame016 = archLight016.flame;
            return (
              <>
                <div
                  data-testid="cup016-passage-depth"
                  data-view={descentView}
                  data-steps-lit={enc.stepsIlluminated ? 'true' : 'false'}
                  className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                  style={{
                    opacity: enc.stepsIlluminated ? 0.85 : 0.35,
                    background: inDeepCellar
                      ? `radial-gradient(ellipse 38% 30% at ${unifiedFlame016.x}% ${Math.min(88, unifiedFlame016.y + 6)}%, rgba(226,184,116,0.16) 0%, rgba(168,128,74,0.06) 52%, transparent 80%)`
                      : `radial-gradient(ellipse 24% 42% at 62% 66%, rgba(232,184,108,0.22) 0%, rgba(188,136,68,0.06) 55%, transparent 82%)`,
                  }}
                />

                {/* Layer 1 (Back masonry wall & damp stone steps): cool mineral surface response distinct from warm timber (Items 37–38) */}
                {inDeepCellar && (
                  <div
                    aria-hidden="true"
                    data-testid="cup016-arch-stone-wall"
                    data-stone-light={archLight016.stoneWallLight.toFixed(2)}
                    data-steps-light={archLight016.stepsLight.toFixed(2)}
                    className="pointer-events-none absolute inset-0"
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        opacity: Number((archLight016.stoneWallLight * 0.34).toFixed(2)),
                        background: `radial-gradient(ellipse 26% 24% at ${unifiedFlame016.x.toFixed(1)}% ${unifiedFlame016.y.toFixed(1)}%, rgba(188,194,198,0.18) 0%, rgba(132,126,118,0.06) 52%, transparent 86%)`,
                      }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        opacity: Number((archLight016.stepsLight * 0.38).toFixed(2)),
                        background: `radial-gradient(ellipse 24% 20% at ${Math.max(22, Math.min(58, unifiedFlame016.x - 6)).toFixed(1)}% ${Math.max(58, Math.min(86, unifiedFlame016.y + 12)).toFixed(1)}%, rgba(214,186,144,0.20) 0%, rgba(124,116,110,0.06) 54%, transparent 86%)`,
                      }}
                    />
                  </div>
                )}

                {/* Layer 2 & 3 (Right-wall wooden shelf architecture + 4 vestiges with distinct material responses under ONE flame origin) */}
                {inDeepCellar ? (
                  <div data-testid="cup016-cellar-shelf" className="pointer-events-none absolute inset-0">
                    {/* Separated architectural timber response: upright support + upper/lower oak planks + directional underside shadows (Item 38) */}
                    <div
                      aria-hidden="true"
                      data-testid="cup016-arch-shelf-wood"
                      data-upper-plank-light={archLight016.upperPlankLight.toFixed(2)}
                      data-lower-plank-light={archLight016.lowerPlankLight.toFixed(2)}
                      className="pointer-events-none absolute inset-0"
                    >
                      {/* Warm matte oak shelf upright beam catchlight (softly feathered vertically) */}
                      <div
                        className="absolute left-[54.2%] top-[15%] h-[50%] w-[2.4%] rounded-[1px]"
                        style={{
                          opacity: Number((archLight016.shelfUprightLight * 0.46).toFixed(2)),
                          background: `linear-gradient(to right, rgba(232,174,98,0.28), rgba(136,86,42,0.10) 60%, transparent 100%)`,
                          WebkitMaskImage:
                            'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
                          maskImage:
                            'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
                        }}
                      />
                      {/* Upper wooden shelf plank warm catchlight & directional underside cast shadow */}
                      <div
                        className="absolute left-[54%] top-[24.2%] h-[2.2%] w-[32%] rounded-[1px]"
                        style={{
                          opacity: Number((archLight016.upperPlankLight * 0.62).toFixed(2)),
                          background: `radial-gradient(ellipse 68% 120% at ${Math.max(12, Math.min(88, ((unifiedFlame016.x - 54) / 32) * 100))}% 35%, rgba(244,192,114,0.38) 0%, rgba(176,116,54,0.14) 54%, transparent 88%)`,
                        }}
                      />
                      <div
                        data-testid="cup016-upper-plank-shadow"
                        data-shadow-drop={archLight016.upperPlankUndersideShadow.dropPx}
                        data-shadow-opacity={archLight016.upperPlankUndersideShadow.opacity}
                        className="absolute left-[54%] top-[26.2%] w-[32%] rounded-b-sm"
                        style={{
                          height: `${archLight016.upperPlankUndersideShadow.dropPx}px`,
                          opacity: archLight016.upperPlankUndersideShadow.opacity,
                          transform: `translateX(${archLight016.upperPlankUndersideShadow.offsetX}px)`,
                          background:
                            'linear-gradient(to bottom, rgba(4,3,2,0.88) 0%, rgba(8,5,3,0.48) 48%, transparent 100%)',
                        }}
                      />
                      {/* Lower wooden shelf plank warm catchlight & directional underside cast shadow */}
                      <div
                        className="absolute left-[54%] top-[51.5%] h-[2.4%] w-[32%] rounded-[1px]"
                        style={{
                          opacity: Number((archLight016.lowerPlankLight * 0.62).toFixed(2)),
                          background: `radial-gradient(ellipse 68% 120% at ${Math.max(12, Math.min(88, ((unifiedFlame016.x - 54) / 32) * 100))}% 35%, rgba(244,192,114,0.38) 0%, rgba(176,116,54,0.14) 54%, transparent 88%)`,
                        }}
                      />
                      <div
                        data-testid="cup016-lower-plank-shadow"
                        data-shadow-drop={archLight016.lowerPlankUndersideShadow.dropPx}
                        data-shadow-opacity={archLight016.lowerPlankUndersideShadow.opacity}
                        className="absolute left-[54%] top-[53.7%] w-[32%] rounded-b-sm"
                        style={{
                          height: `${archLight016.lowerPlankUndersideShadow.dropPx}px`,
                          opacity: archLight016.lowerPlankUndersideShadow.opacity,
                          transform: `translateX(${archLight016.lowerPlankUndersideShadow.offsetX}px)`,
                          background:
                            'linear-gradient(to bottom, rgba(4,3,2,0.88) 0%, rgba(8,5,3,0.48) 48%, transparent 100%)',
                        }}
                      />
                    </div>
                    {/* Full-bleed warm lantern specular wash across the wooden shelf bay anchored strictly to unified flame origin (zero rectangular box seams) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                      style={{
                        opacity:
                          activeHintTarget === 'cellar_shelf_016'
                            ? 0.68
                            : Math.min(
                                0.52,
                                Math.max(
                                  0.04,
                                  Math.max(archLight016.upperPlankLight, archLight016.lowerPlankLight) * 0.58
                                )
                              ),
                        background: `radial-gradient(ellipse 26% 24% at ${unifiedFlame016.x.toFixed(1)}% ${unifiedFlame016.y.toFixed(1)}%, rgba(242,190,108,0.22) 0%, rgba(186,132,62,0.07) 52%, transparent 86%)`,
                      }}
                    />
                    {activeHintTarget === 'cellar_shelf_016' && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-[53%] top-[19%] h-[42%] w-[34%] rounded-sm border border-[#D8B579]/34 shadow-[inset_0_0_28px_rgba(216,181,121,0.18)]"
                      />
                    )}
                    {SHELF_016_META.map((item) => {
                      const pos = SHELF_ITEM_POSITIONS_016[item.id];
                      const reveal = evaluateCellarObjectReveal016(enc, item.id);
                      const mat = reveal.materialResponse;
                      const seen = enc.inspectedShelfItems.includes(item.id);
                      // Strictly CURRENT lighting drives visual perception & detail visibility (Item 50 — moving lantern away returns discovered item to darkness!)
                      const light = reveal.lightIntensity;
                      const matFactor = reveal.materialIdentityFactor;
                      const detailFactor = reveal.detailFactor;
                      const revealStage =
                        reveal.perceptionStage === 'detailed_recognition'
                          ? seen
                            ? 'recognized'
                            : 'clear'
                          : reveal.perceptionStage === 'material_identity'
                            ? 'glimpsed'
                            : 'shadow';
                      // True chiaroscuro: silhouette in darkness -> material character -> fine detail
                      const blurPx = Number(Math.max(0, (1 - light) * 1.15).toFixed(2));
                      const brightness = Number((0.06 + light * 1.24).toFixed(2));
                      const contrast = Number((0.92 + light * 0.22).toFixed(2));
                      const saturate = Number((0.25 + matFactor * 0.85).toFixed(2));
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`cup016-shelf-${item.id}`}
                          data-canonical-vestige="true"
                          data-material-kind={mat.materialKind}
                          data-specular-glint={mat.specularGlintFactor.toFixed(2)}
                          data-reveal-stage={revealStage}
                          data-perception-stage={reveal.perceptionStage}
                          data-light-intensity={light.toFixed(3)}
                          data-reveal-clarity={reveal.revealClarity.toFixed(2)}
                          data-recognized={seen ? 'true' : 'false'}
                          aria-label={
                            reveal.inBeamRange
                              ? `${item.label} — ${item.memoryLink}`
                              : reveal.perceptionStage === 'material_identity'
                                ? 'Objeto em penumbra sobre a prateleira de madeira'
                                : 'Silhueta escura sobre a prateleira do porão'
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (paused) return;
                            // Item 49: Clicking an item in the dark NEVER auto-moves the lantern or registers identity!
                            onInspectShelfItem016?.(item.id);
                          }}
                          style={{
                            left: `${pos.x}%`,
                            top: `${pos.y}%`,
                            transform: 'translate(-50%, -68%)',
                            opacity: Number((0.88 + light * 0.12).toFixed(2)),
                            filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) blur(${blurPx}px)`,
                          }}
                          className="pointer-events-auto group absolute flex h-[64px] w-[74px] cursor-none items-end justify-center pb-0.5 transition-[filter] duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/70"
                        >
                          {/* Directional plank contact shadow offsetting softly away from the lantern flame */}
                          <span
                            className="pointer-events-none absolute inset-x-1 bottom-0 h-2.5 rounded-full bg-black/92 blur-[3px]"
                            style={{ transform: `translateX(${mat.contactShadowOffsetX}px)` }}
                          />
                          {matFactor > 0.08 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-2 bottom-1 h-5 rounded-full transition-opacity duration-200"
                              style={{
                                opacity: Number((matFactor * (mat.materialKind === 'cloth' ? 0.30 : 0.44)).toFixed(2)),
                                background:
                                  'radial-gradient(ellipse at 50% 60%, rgba(242,194,114,0.38), transparent 72%)',
                              }}
                            />
                          )}
                          {item.id === 'frasco_medo' && (
                            <div className="relative flex h-[54px] w-[40px] items-end justify-center">
                              <img
                                src={ASSETS.frascoMedoRotulado003 ?? ASSETS.frascoEscuroAberto003}
                                alt={reveal.inBeamRange ? item.label : 'Silhueta de frasco escuro'}
                                className="relative h-[52px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                                draggable={false}
                              />
                              {/* Glass material response (Item 39): curved amber contour & shoulder rim glint gliding toward flame BEFORE "Medo" label reads */}
                              <span
                                aria-hidden="true"
                                style={{
                                  opacity: Number((mat.specularGlintFactor * 0.84).toFixed(2)),
                                  transform: `translateX(${(mat.glintShiftPx * 0.55).toFixed(1)}px)`,
                                }}
                                className="pointer-events-none absolute left-[12px] top-[13px] h-[22px] w-[3.5px] rounded-full bg-gradient-to-b from-[#fce6b8]/90 via-[#d8984c]/48 to-transparent"
                              />
                              <span
                                aria-hidden="true"
                                style={{ opacity: Number((mat.specularGlintFactor * 0.46).toFixed(2)) }}
                                className="pointer-events-none absolute right-[9px] top-[18px] h-[14px] w-[1.5px] rounded-full bg-gradient-to-b from-[#f3cb84]/70 to-transparent"
                              />
                              {/* Stage 3 (detailed_recognition): handwritten "Medo" parchment label emerges strictly under close current light */}
                              <span
                                aria-hidden="true"
                                data-testid="cup016-detail-frasco_medo"
                                style={{ opacity: detailFactor }}
                                className="pointer-events-none absolute bottom-[14px] left-1/2 -translate-x-1/2 rounded-[1px] border border-[#7c6244]/85 bg-[#e6d5b6] px-1 py-[0.5px] font-serif text-[7px] font-semibold leading-none tracking-[0.04em] text-[#221a14] shadow-[0_1px_3px_rgba(0,0,0,0.7)] transition-opacity duration-200"
                              >
                                Medo
                              </span>
                            </div>
                          )}
                          {item.id === 'pano_manchado' && (
                            <div
                              className="relative flex h-[42px] w-[58px] items-end justify-center"
                              style={{ transform: 'rotate(12deg) skewY(6deg) scaleY(0.76)' }}
                            >
                              <img
                                src={ASSETS.panoSprite}
                                alt={reveal.inBeamRange ? item.label : 'Tecido dobrado em sombra'}
                                className="relative h-[40px] w-auto object-contain brightness-[0.82] sepia-[0.28] drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                                draggable={false}
                              />
                              {/* Cloth material response (Item 39): matte soft cloth fold relief BEFORE dark stain emerges */}
                              <svg
                                viewBox="0 0 58 42"
                                aria-hidden="true"
                                style={{ opacity: Number((mat.textureReliefFactor * 0.72).toFixed(2)) }}
                                className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200"
                              >
                                <path
                                  d="M 10 26 Q 26 17, 46 25"
                                  fill="none"
                                  stroke="rgba(226,184,132,0.42)"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                />
                                <path
                                  d="M 14 31 Q 30 24, 48 30"
                                  fill="none"
                                  stroke="rgba(24,14,10,0.52)"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                />
                              </svg>
                              {/* Stage 3 (detailed_recognition): dark-amber coffee stain across folds emerges strictly in close light */}
                              <svg
                                viewBox="0 0 58 42"
                                aria-hidden="true"
                                data-testid="cup016-detail-pano_manchado"
                                style={{ opacity: detailFactor }}
                                className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200"
                              >
                                <ellipse cx="31" cy="23" rx="11" ry="6.5" fill="rgba(78,42,18,0.74)" />
                                <ellipse cx="28" cy="21" rx="6" ry="3.6" fill="rgba(48,24,10,0.66)" />
                              </svg>
                            </div>
                          )}
                          {item.id === 'faca_limpa' && (
                            <div
                              className="relative flex h-[34px] w-[66px] items-center justify-center"
                              style={{ transform: 'rotate(11deg)' }}
                            >
                              <img
                                src={ASSETS.facaLimpa015}
                                alt={reveal.inBeamRange ? item.label : 'Objeto metálico em sombra'}
                                className="relative h-[30px] w-[62px] object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                                draggable={false}
                              />
                              {/* Steel material response (Item 39): narrow crisp metallic bevel glint gliding along blade edge BEFORE full blade & handle clarify */}
                              <span
                                aria-hidden="true"
                                data-testid="cup016-detail-faca_limpa"
                                style={{
                                  opacity: Number((mat.specularGlintFactor * 0.94).toFixed(2)),
                                  transform: `translateX(${(mat.glintShiftPx * 0.85).toFixed(1)}px) rotate(-4deg)`,
                                }}
                                className="pointer-events-none absolute left-[10px] top-[14.5px] h-[1.8px] w-[26px] bg-gradient-to-r from-transparent via-[#fff7e8]/95 to-transparent transition-opacity duration-200"
                              />
                            </div>
                          )}
                          {item.id === 'guardanapo_nao' && (
                            <div
                              className="relative flex h-[34px] w-[52px] items-center justify-center rounded-[2px] border border-[#bcae97]/55 bg-gradient-to-br from-[#e6ddcc] to-[#c3b59d] shadow-[0_6px_12px_rgba(0,0,0,0.88)]"
                              style={{ transform: 'rotate(10deg) skewY(5deg) scaleY(0.84)' }}
                            >
                              {/* Paper material response (Item 39): matte pale edge & central fold crease emerge cleanly BEFORE handwritten "Não" */}
                              <span
                                aria-hidden="true"
                                style={{ opacity: Number((0.18 + mat.textureReliefFactor * 0.82).toFixed(2)) }}
                                className="pointer-events-none absolute inset-y-0 left-1/2 w-[1.2px] bg-[#8d7c64]/62"
                              />
                              <span
                                aria-hidden="true"
                                style={{ opacity: Number((mat.textureReliefFactor * 0.45).toFixed(2)) }}
                                className="pointer-events-none absolute inset-x-1 top-[2px] h-[1px] bg-[#f7f0e2]/75"
                              />
                              {/* Stage 3 (detailed_recognition): handwritten "Não" emerges strictly in close current light */}
                              <span
                                data-testid="cup016-detail-guardanapo_nao"
                                style={{ opacity: detailFactor }}
                                className="font-serif text-[10.5px] italic text-[#231b15] transition-opacity duration-200"
                              >
                                Não
                              </span>
                            </div>
                          )}
                          {/* Quiet non-intrusive memory resonance ONLY when currently illuminated & recognized */}
                          {seen && reveal.inBeamRange && (
                            <span className="pointer-events-none absolute -bottom-5 whitespace-nowrap rounded-sm bg-[#120d09]/88 px-2 py-0.5 font-serif-editorial italic text-[9px] text-amber-100/90 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                              {item.label}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Layer 4 (Subtle foreground stone archway occlusion framing cellar depth without obscuring the shelf) */}
                {inDeepCellar && (
                  <div
                    aria-hidden="true"
                    data-testid="cup016-arch-foreground-occlusion"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      opacity: archLight016.foregroundArchwayOcclusion,
                      background:
                        'radial-gradient(ellipse 84% 88% at 54% 52%, transparent 64%, rgba(6,4,3,0.58) 88%, rgba(4,3,2,0.88) 100%)',
                    }}
                  />
                )}

                {/* Short-range honest lantern chiaroscuro darkness veil anchored directly to the unified flame origin (Part VII — Item 45) */}
                <div
                  data-testid="cup016-lantern-beam"
                  data-flame-x={unifiedFlame016.x.toFixed(1)}
                  data-flame-y={unifiedFlame016.y.toFixed(1)}
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    background: [
                      `radial-gradient(circle ${inDeepCellar ? 148 : 118}px at ${unifiedFlame016.x.toFixed(1)}% ${unifiedFlame016.y.toFixed(1)}%, rgba(252,212,134,0.16) 0%, rgba(232,168,78,0.06) 54%, transparent 100%)`,
                      `radial-gradient(ellipse ${inDeepCellar ? 310 : 252}px ${inDeepCellar ? 270 : 220}px at ${unifiedFlame016.x.toFixed(1)}% ${unifiedFlame016.y.toFixed(1)}%, rgba(250,206,126,0.04) 0%, rgba(16,11,7,0.12) 34%, rgba(6,4,3,0.72) 64%, rgba(4,3,2,0.96) 100%)`,
                    ].join(', '),
                  }}
                />

                {/* Quiet memory-recognition line rendered ABOVE the darkness veil so it stays clearly legible */}
                {inDeepCellar && enc.inspectedShelfItems.length > 0 && (() => {
                  const lastId = enc.inspectedShelfItems[enc.inspectedShelfItems.length - 1];
                  const lastMeta = SHELF_016_META.find((m) => m.id === lastId);
                  if (!lastMeta) return null;
                  return (
                    <div
                      data-testid="cup016-shelf-recognition-cue"
                      className="pointer-events-none absolute bottom-[8%] left-1/2 z-[12] -translate-x-1/2 rounded-sm border border-[#B17D43]/35 bg-[#0d0a07]/90 px-4 py-1.5 text-center shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
                    >
                      <p className="font-serif-editorial italic text-[12px] text-[#eedec4]">
                        {lastMeta.memoryLink}
                      </p>
                    </div>
                  );
                })()}

                {/* V43 Part V (Items 23–27): Physically held painted oil lantern + bail-locked protagonist hand & wrist-linked wool sleeve */}
                {(() => {
                  const rig016 = computeLantern016RigGeometry(enc.lanternX, enc.lanternY, {
                    handLandmarks: HAND_SPRITE_LANDMARKS.rightLantern,
                  });
                  const flameDxPx = Number(
                    (rig016.points.flameStage.x - rig016.lanternBoxCenterStage.x).toFixed(2)
                  );
                  const flameDyPx = Number(
                    (rig016.points.flameStage.y - rig016.lanternBoxCenterStage.y).toFixed(2)
                  );
                  const bailOriginPct = `${(LANTERN_016_MATERIAL_ANCHORS.bailContact.normX * 100).toFixed(2)}% ${(LANTERN_016_MATERIAL_ANCHORS.bailContact.normY * 100).toFixed(2)}%`;

                  return (
                    <div
                      data-testid="cup016-held-lantern-rig"
                      data-flame-stage-x={rig016.points.flameStage.x.toFixed(1)}
                      data-flame-stage-y={rig016.points.flameStage.y.toFixed(1)}
                      data-bail-stage-x={rig016.points.bailStage.x.toFixed(1)}
                      data-bail-stage-y={rig016.points.bailStage.y.toFixed(1)}
                      data-pinch-bail-gap-px={rig016.hand.pinchToBailGapPx.toFixed(2)}
                      data-sleeve-wrist-gap-px={rig016.sleeve.sleeveToWristGapPx.toFixed(2)}
                      className="pointer-events-none absolute"
                      style={{
                        left: `${rig016.lanternBoxCenterPct.x}%`,
                        top: `${rig016.lanternBoxCenterPct.y}%`,
                        width: `${rig016.lanternRenderWidthPx}px`,
                        height: `${rig016.lanternRenderHeightPx}px`,
                        transform: 'translate(-50%, -50%)',
                      }}
                    >
                      {/* Warm candlelight halo anchored to the EXACT transformed painted flame inside the glass globe */}
                      <span
                        aria-hidden="true"
                        data-testid="cup016-lantern-flame-halo"
                        className="pointer-events-none absolute h-[164px] w-[164px] rounded-full"
                        style={{
                          left: `calc(50% + ${flameDxPx}px)`,
                          top: `calc(50% + ${flameDyPx}px)`,
                          transform: 'translate(-50%, -50%)',
                          background:
                            'radial-gradient(circle, rgba(246,192,102,0.36) 0%, rgba(214,140,56,0.14) 48%, transparent 74%)',
                        }}
                      />
                      {/* Painted brass & iron lantern hanging naturally and pivoting strictly around its wire bail apex */}
                      <img
                        src={ASSETS.lamparina016}
                        alt="Lampião aceso sustentado pela mão na descida do porão"
                        data-testid="cup016-lantern"
                        data-lantern-rotate-deg={rig016.lanternRotateDeg.toFixed(2)}
                        style={{
                          width: `${rig016.lanternRenderWidthPx}px`,
                          height: `${rig016.lanternRenderHeightPx}px`,
                          transformOrigin: bailOriginPct,
                          transform: `rotate(${rig016.lanternRotateDeg.toFixed(2)}deg)`,
                        }}
                        className="pointer-events-none relative z-[2] max-w-none object-contain drop-shadow-[0_0_28px_rgba(232,168,78,0.48)]"
                        draggable={false}
                      />
                      {/* Pictorial dark wool coat sleeve anchored continuously onto the hand's transformed wrist cuff */}
                      <img
                        src={ASSETS.mangaTecidoJogador}
                        alt=""
                        aria-hidden="true"
                        data-testid="cup016-lantern-forearm"
                        data-wrist-x={rig016.hand.wristStageX.toFixed(1)}
                        data-wrist-y={rig016.hand.wristStageY.toFixed(1)}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute z-[3] max-w-none object-fill"
                        style={{
                          left: `calc(50% + ${rig016.sleeve.localOffsetX}px)`,
                          top: `calc(50% + ${rig016.sleeve.localOffsetY}px)`,
                          width: `${rig016.sleeve.widthPx}px`,
                          height: `${rig016.sleeve.heightPx}px`,
                          transformOrigin: '0% 50%',
                          transform: `translate3d(-30px, -50%, 0) rotate(${rig016.sleeve.rotateDeg.toFixed(2)}deg)`,
                          WebkitMaskImage:
                            'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.92) 9%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.85) 100%)',
                          maskImage:
                            'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.92) 9%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.85) 100%)',
                          filter:
                            'brightness(0.72) contrast(1.06) sepia(0.36) saturate(0.84) drop-shadow(0 12px 20px rgba(0,0,0,0.86))',
                        }}
                      />
                      {/* Dedicated painted protagonist hand clasping the exact wire bail apex with 0.0px gap (never swings independently) */}
                      <img
                        src={ASSETS.maoJogadorDireitaLamparina}
                        alt=""
                        aria-hidden="true"
                        data-testid="cup016-lantern-hand"
                        data-hand-rotate-deg={rig016.hand.rotateDeg.toFixed(2)}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={{
                          position: 'absolute',
                          left: `calc(50% + ${rig016.hand.localOffsetX}px)`,
                          top: `calc(50% + ${rig016.hand.localOffsetY}px)`,
                          width: `${rig016.hand.sizePx}px`,
                          height: `${rig016.hand.sizePx}px`,
                          transform: `translate(-50%, -50%) rotate(${rig016.hand.rotateDeg.toFixed(2)}deg)`,
                          WebkitMaskImage:
                            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.68) 92%, rgba(0,0,0,0) 100%), linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 84%, rgba(0,0,0,0.62) 93%, rgba(0,0,0,0) 100%)',
                          WebkitMaskComposite: 'source-in',
                          maskImage:
                            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0.68) 92%, rgba(0,0,0,0) 100%), linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 84%, rgba(0,0,0,0.62) 93%, rgba(0,0,0,0) 100%)',
                          maskComposite: 'intersect',
                        }}
                        className="pointer-events-none z-[4] max-w-none object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.88)]"
                      />
                    </div>
                  );
                })()}
              </>
            );
          })()}
        </div>

        {/* Direct progression control on door_threshold: appears cleanly once the lantern actually reveals the first damp stone step */}
        {!inDeepCellar && enc.stepsIlluminated && (
          <button
            type="button"
            data-testid="cup016-descend-steps-btn"
            data-ready="true"
            onClick={(e) => {
              e.stopPropagation();
              if (paused) return;
              onSetCellarDescentView016?.('cellar_steps');
            }}
            className="pointer-events-auto absolute left-[62%] top-[54%] -translate-x-1/2 cursor-pointer rounded-sm border border-amber-200/55 bg-[#120d09]/90 px-4 py-2 font-serif text-xs text-amber-100 shadow-[0_12px_28px_rgba(0,0,0,0.85)] transition hover:border-amber-200/90"
          >
            Descer os primeiros degraus
          </button>
        )}

        {/* Return upstairs to table control */}
        <button
          type="button"
          data-testid="cup016-return-table-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (paused) return;
            onSetCellarDescentView016?.('table');
          }}
          className="pointer-events-auto absolute right-[112px] top-[76px] cursor-pointer rounded-md border border-stone-500/55 bg-[#120d09]/88 px-3.5 py-1.5 text-[11px] tracking-[0.14em] text-stone-100 shadow-[0_8px_20px_rgba(0,0,0,0.78)] transition hover:border-amber-200/65"
        >
          Subir à mesa
        </button>
      </div>
    );
  }

  // =========================================================================
  // 017 — ANTES DA ORDEM (Dedicated intact/marked cup swap, staggered Bode gestures, immobile Small Chair)
  // =========================================================================
  const enc17 = world.encounter017;
  const adultChairShift = enc17.adultChairOffsetX ?? (enc17.bodeShiftedAdultChair ? 22 : 0);
  const cup017Concluded =
    world.dramaturgia.completedEpisodes.includes('017') ||
    enc17.stepId === 'm017_silencio_livre';
  const isRigidRow017 = !enc17.bodeCupNudgedOutOfLine && enc17.reorganizedCount === 0;

  const handle017Move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused || !drag017 || e.pointerId !== drag017.pointerId || !table017Ref.current) return;
    const pos = toContainerPercent(table017Ref.current, e.clientX, e.clientY);
    if (!pos) return;
    const nextPos = applyGrabOffset(pos, { dx: drag017.offsetX, dy: drag017.offsetY }, {
      xMin: 8,
      xMax: 92,
      yMin: 10,
      yMax: 90,
    });
    setDrag017((prev) => (prev ? { ...prev, moved: true } : null));
    onMoveTableObject017?.(drag017.objId, nextPos.x, nextPos.y);
  };

  const finish017Drag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
    if (!drag017 || e.pointerId !== drag017.pointerId) return;
    const cur = drag017;
    setDrag017(null);
    if (cancelled || paused) return;
    if (!cur.moved && cur.objId === 'xicara_marcada') {
      onRotateMarkedCup017?.();
    }
  };

  return (
    <div
      data-table-composition={isRigidRow017 ? 'rigid_row' : 'free_arranged'}
      className="pointer-events-none absolute inset-0 z-[26] select-none"
    >
      {/* Item 1: Integrated architectural cellar doorway aligned 1:1 with the real right arched door of cafeteria_habitada.webp above the tabletop horizon */}
      {cup017Concluded && onEnterRuptura1Passage ? (
        <button
          type="button"
          data-testid="cup017-ruptura1-passage"
          aria-label="Atravessar a porta entreaberta e descer à câmara do espelho da Ruptura I"
          onClick={() => {
            if (paused) return;
            onEnterRuptura1Passage();
          }}
          className="pointer-events-auto group absolute left-[78.4%] top-[28.6%] z-30 h-[39.6%] w-[19.0%] cursor-pointer rounded-t-[132px] transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B579]"
        >
          {/* Subtle warm interior light slit seeping through the ajar right door jamb */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[6%] left-[12%] w-[14%] rounded-t-[80px] opacity-80 transition-opacity duration-500 group-hover:opacity-100"
            style={{
              background:
                'linear-gradient(90deg, rgba(236,192,118,0.44) 0%, rgba(214,158,82,0.16) 58%, transparent 100%)',
              filter: 'blur(3px)',
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-t-[132px] border border-[#D8B579]/38 transition duration-500 group-hover:border-[#EED2A0]/75 group-hover:shadow-[inset_0_0_32px_rgba(232,192,126,0.28)]"
          />
          <span className="absolute left-1/2 top-[22%] -translate-x-1/2 w-[88%] rounded-sm border border-[#D8B579]/55 bg-[#120e0b]/90 px-2 py-1.5 text-center shadow-[0_10px_24px_rgba(0,0,0,0.85)] transition group-hover:border-[#EED2A0]">
            <span className="block text-[9px] uppercase tracking-[0.2em] text-[#D8B579]">
              Passagem aberta
            </span>
            <span className="font-serif-editorial text-[11.5px] leading-snug text-[#F1E6D2]">
              Descer à câmara do espelho
            </span>
          </span>
        </button>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[78.4%] top-[28.6%] z-20 h-[39.6%] w-[19.0%] rounded-t-[132px]"
        >
          {/* Quiet warm light whisper along the real ajar right cellar door before 017 concludes */}
          <span
            className="pointer-events-none absolute inset-y-[8%] left-[12%] w-[8%] rounded-t-[60px] opacity-45"
            style={{
              background:
                'linear-gradient(90deg, rgba(226,184,114,0.34) 0%, transparent 100%)',
              filter: 'blur(3px)',
            }}
          />
        </div>
      )}

      {/* Empty adult chair — shifts visibly when Bode's beat arrives */}
      <img
        src={ASSETS.cadeiraAdulta004}
        alt="Cadeira adulta vazia"
        style={{
          transform: `translate(${adultChairShift}px, 0px)`,
        }}
        className="pointer-events-none absolute left-[15%] top-[41%] h-[230px] w-auto opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)] transition-transform duration-700 ease-out"
        draggable={false}
      />

      {/* Immobile Small Chair (Cadeira Pequena) grounded at floor level clear of the right cellar door */}
      <button
        type="button"
        data-testid="cup017-cadeira-pequena"
        aria-label="Cadeira Pequena imóvel voltada para a parede"
        onClick={() => {
          if (paused) return;
          onInspectSmallChair017?.();
        }}
        className="pointer-events-auto group absolute right-[24%] top-[47%] flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
      >
        <span className="pointer-events-none absolute -bottom-1 h-4 w-20 rounded-full bg-black/75 blur-[6px]" />
        <img
          src={ASSETS.cadeira}
          alt="Cadeira Pequena voltada para a parede"
          className="relative h-[126px] w-auto object-contain opacity-90 drop-shadow-[0_14px_22px_rgba(0,0,0,0.9)] transition-opacity group-hover:opacity-100"
          draggable={false}
        />
        {enc17.smallChairNoticedImmobile && (
          <span className="sr-only">A Cadeira Pequena permanece imóvel junto à parede.</span>
        )}
      </button>

      {/* Transparent oak tabletop plane holding the 6 accumulated Portal I graphic objects */}
      <div
        ref={table017Ref}
        data-testid="cup017-table-board"
        data-rigid-row={isRigidRow017 ? 'true' : 'false'}
        onPointerMove={handle017Move}
        onPointerUp={(e) => finish017Drag(e, false)}
        onPointerCancel={(e) => finish017Drag(e, true)}
        className="pointer-events-auto absolute bottom-[15%] left-[10%] right-[10%] h-[32%]"
      >
        {/* Subtle ruler-straight chalk baseline visible ONLY while objects remain in the initial rigid alignment */}
        {isRigidRow017 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[8%] right-[8%] top-[54%] h-[1px] bg-gradient-to-r from-transparent via-[#D8B579]/24 to-transparent"
          />
        )}

        {(Object.keys(OBJECT_017_ACCESSIBLE_LABELS) as Portal1ObjectId017[]).map((objId) => {
          const pos = enc17.objectPositions[objId];
          const isBeingDragged = drag017?.objId === objId;
          return (
            <button
              key={objId}
              type="button"
              data-testid={`cup017-obj-${objId}`}
              aria-label={OBJECT_017_ACCESSIBLE_LABELS[objId]}
              onPointerDown={(e) => {
                onInterruptAssistedHint?.();
                if (paused) return;
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                const ptr = toContainerPercent(table017Ref.current, e.clientX, e.clientY) ?? pos;
                const off = computeGrabOffset(pos, ptr);
                setDrag017({
                  objId,
                  pointerId: e.pointerId,
                  offsetX: off.dx,
                  offsetY: off.dy,
                  moved: false,
                });
              }}
              onLostPointerCapture={(e) => finish017Drag(e, true)}
              onKeyDown={(e) => {
                if (paused) return;
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  onMoveTableObject017?.(objId, pos.x + 6, pos.y);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  onMoveTableObject017?.(objId, pos.x - 6, pos.y);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  onMoveTableObject017?.(objId, pos.x, pos.y - 6);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  onMoveTableObject017?.(objId, pos.x, pos.y + 6);
                }
              }}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: `translate(-50%, -50%) scale(${isBeingDragged ? 1.08 : 1})`,
              }}
              className={`pointer-events-auto absolute cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                isBeingDragged
                  ? 'transition-transform duration-150'
                  : 'transition-[left,top,transform] duration-700 ease-out'
              }`}
            >
              {objId === 'xicara_marcada' && (
                <div className="relative h-[82px] w-[82px]">
                  <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]" />
                  <img
                    src={enc17.markedCupRotated ? ASSETS.xicara014Marcada : ASSETS.xicara014Intacta}
                    alt={enc17.markedCupRotated ? 'Xícara com a lasca visível' : 'Xícara pelo lado intacto'}
                    data-cup-side={enc17.markedCupRotated ? 'marked' : 'intact'}
                    className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] transition-opacity duration-500"
                    draggable={false}
                  />
                </div>
              )}

              {objId === 'faca_limpa' && (
                <div className="relative h-[44px] w-[112px]">
                  <span className="pointer-events-none absolute inset-x-3 bottom-0 h-2.5 rounded-full bg-black/70 blur-[4px]" />
                  <img
                    src={ASSETS.facaLimpa015}
                    alt="Faca pequena e limpa"
                    className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.85)]"
                    draggable={false}
                  />
                </div>
              )}

              {objId === 'guardanapo_nao' && (
                <div className="relative flex h-[50px] w-[76px] rotate-[-4deg] items-center justify-center rounded-[3px] border border-[#bcae97]/40 bg-gradient-to-br from-[#e7dfd0] to-[#b9ab94] shadow-[0_8px_14px_rgba(0,0,0,0.78)]">
                  <span className="font-serif text-[13px] italic text-[#261d16]">Não</span>
                </div>
              )}

              {objId === 'tigela_agua' && (
                <div className="relative h-[66px] w-[88px]">
                  <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]" />
                  <img
                    src={ASSETS.tigelaAgua011}
                    alt="Tigela de água"
                    className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)]"
                    draggable={false}
                  />
                </div>
              )}

              {objId === 'lampiao' && (
                <div className="relative h-[94px] w-[72px]">
                  <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3.5 rounded-full bg-black/75 blur-[5px]" />
                  <img
                    src={ASSETS.lamparina016}
                    alt="Lampião de latão"
                    className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.88)]"
                    draggable={false}
                  />
                </div>
              )}

              {objId === 'sal' && (
                <svg viewBox="0 0 74 44" className="h-[44px] w-[74px] drop-shadow-[0_6px_10px_rgba(0,0,0,0.8)]">
                  <ellipse cx="37" cy="30" rx="28" ry="9" fill="rgba(232,226,214,0.22)" />
                  <path d="M14 31 Q37 11 60 31 Z" fill="#e8e1d5" opacity="0.88" />
                  <circle cx="24" cy="32" r="1.4" fill="#f3eee5" />
                  <circle cx="51" cy="33" r="1.3" fill="#f3eee5" />
                  <circle cx="38" cy="24" r="1.6" fill="#faf6ef" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
