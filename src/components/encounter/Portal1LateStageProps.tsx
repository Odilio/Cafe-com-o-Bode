import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { experienceClock } from '../../game/experienceClock';
import {
  computeCordGeometry015,
  CORD_ANCHOR_015,
  CORD_MAX_LENGTH_015,
  evaluateAnimalPresence011,
  evaluateCellarObjectReveal016,
  getStepsRegionForView016,
  getStepTargetForView016,
  isKnifeOnCordZone015,
  KNIFE_SPRITE_GEOMETRY_015,
  Portal1LateMorningId,
  SALT_BOUNDARY_X_012,
  SALT_REST_CUP_X_012,
  SHELF_ITEM_POSITIONS_016,
} from '../../game/morningsPortal1Late';
import { ProgressiveHintTarget } from '../../game/progressiveHints';
import { applyGrabOffset, computeGrabOffset } from '../../game/progressiveHintsHelpers';
import {
  CellarShelfItemId016,
  Encounter016DescentView,
  Portal1ObjectId017,
  WorldState,
} from '../../game/types';
import { clientToCoverPercent, useCoverFrame } from '../../utils/coverFrame';

interface Portal1LateStagePropsProps {
  world: WorldState;
  episodeId: Portal1LateMorningId;
  paused?: boolean;
  isHallContemplation: boolean;
  onManipulatingChange?: (manipulating: boolean) => void;
  onPlaceWaterBowl011?: (pos?: { x: number; y: number }) => void;
  onPlaceCleanCloth011?: (pos?: { x: number; y: number }) => void;
  onToggleDoorPerspective011?: (active: boolean) => void;
  onAdvanceAnimalDrinking011?: () => void;
  onTraceSaltSegment012?: () => void;
  onMoveCupToSaltBoundary012?: (targetX?: number) => void;
  onStartSugarAction013?: (spoonPos?: { x: number; y: number }) => void;
  onRingBrassBell013?: () => void;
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
}

const OBJECT_017_ACCESSIBLE_LABELS: Record<Portal1ObjectId017, string> = {
  xicara_marcada: 'Xícara marcada (arrastar livremente ou girar para ver a lasca)',
  faca_limpa: 'Faca pequena e limpa (arrastar livremente)',
  guardanapo_nao: 'Guardanapo dobrado “Não” (arrastar livremente)',
  tigela_agua: 'Tigela rasa de água (arrastar livremente)',
  lampiao: 'Lampião de latão aceso (arrastar livremente)',
  sal: 'Montinho de sal fino (arrastar livremente)',
};

const SHELF_016_META: { id: CellarShelfItemId016; label: string }[] = [
  { id: 'frasco_medo', label: 'Frasco “Medo”' },
  { id: 'guardanapo_nao', label: 'Guardanapo “Não”' },
  { id: 'pano_manchado', label: 'Pano manchado' },
  { id: 'faca_limpa', label: 'Faca limpa' },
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
  onAdvanceAnimalDrinking011,
  onTraceSaltSegment012,
  onMoveCupToSaltBoundary012,
  onStartSugarAction013,
  onRingBrassBell013,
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
    offsetX: number;
    rawX: number;
    visualX: number;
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

  const isAnyDragging = Boolean(
    drag011 || dragCup012 || dragSpoon013 || drag015 || draggingLantern016 !== null || drag017
  );

  // Notify parent MorningEncounterView whenever pointer manipulation starts/ends
  useEffect(() => {
    onManipulatingChange?.(isAnyDragging);
  }, [isAnyDragging, onManipulatingChange]);

  // Cancel all transient drag states cleanly on pause, episode change, perspective change, or unmount
  const clearAllDrags = () => {
    cancelLanternSweep016();
    setDrag011(null);
    setDragCup012(null);
    setDragSpoon013(null);
    setDrag015(null);
    setDraggingLantern016(null);
    setDrag017(null);
  };

  useEffect(() => {
    if (paused) {
      clearAllDrags();
      onManipulatingChange?.(false);
    }
  }, [paused, onManipulatingChange]);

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

  // Cup 011: Autonomous drinking sequence driven strictly by experienceClock (preserves remaining duration on pause!)
  useEffect(() => {
    if (episodeId !== '011' || !onAdvanceAnimalDrinking011) return;
    if (!world.encounter011.gaveSpace || world.encounter011.animalState !== 'sniffing') return;
    const delayMs = world.reducedMotion ? 160 : 1850;
    return experienceClock.setTimeout(() => {
      onAdvanceAnimalDrinking011();
    }, delayMs);
  }, [
    episodeId,
    world.encounter011.gaveSpace,
    world.encounter011.animalState,
    world.reducedMotion,
    onAdvanceAnimalDrinking011,
  ]);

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

  // Cup 015: Animate Bode cleaning the knife before putting it away (preserves remaining duration on pause!)
  useEffect(() => {
    if (episodeId !== '015' || !onFinishBodeKnifeCleanup015) return;
    if (world.encounter015.bodeKnifeStage !== 'cleaning') return;
    const delayMs = world.reducedMotion ? 180 : 1450;
    return experienceClock.setTimeout(() => {
      onFinishBodeKnifeCleanup015();
    }, delayMs);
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
    const waterLevel = Math.max(0.45, Math.min(1, enc.waterLevel ?? 1));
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
          if (cur.kind === 'bowl') onPlaceWaterBowl011?.({ x: cur.x, y: cur.y });
          else onPlaceCleanCloth011?.({ x: cur.x, y: cur.y });
        } else if (cur.surface === 'table') {
          // Clicking an item in the side tray brings it onto the threshold floor
          if (cur.kind === 'bowl') onPlaceWaterBowl011?.({ x: 66, y: 78 });
          else onPlaceCleanCloth011?.({ x: 54, y: 80 });
        }
        return;
      }

      // On table view: dragging bowl or cloth toward the low doorway card carries it to the floor
      if (cur.moved && cur.x <= 26 && cur.y <= 70) {
        if (cur.kind === 'bowl') onPlaceWaterBowl011?.({ x: 66, y: 78 });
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
              strokeWidth={enc.animalState === 'drinking' ? '1.2' : '0.65'}
            />
            {enc.animalState === 'drinking' && (
              <>
                <ellipse
                  cx="50"
                  cy={waterCy}
                  rx={waterRx * 0.62}
                  ry={waterRy * 0.62}
                  fill="none"
                  stroke="rgba(238, 226, 204, 0.48)"
                  strokeWidth="0.9"
                  className="animate-pulse"
                />
                <ellipse
                  cx="50"
                  cy={waterCy}
                  rx={waterRx * 0.34}
                  ry={waterRy * 0.34}
                  fill="none"
                  stroke="rgba(244, 232, 210, 0.55)"
                  strokeWidth="0.8"
                  className="animate-ping"
                  style={{ transformOrigin: '50px 30px', animationDuration: '1400ms' }}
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

              {/* Eyes & partial emerging paw strictly inside the actual dark ajar doorway gap */}
              {/* Subtle floor drop-zone cue when Level 1 hint targets bowl_and_cloth_011 */}
              {activeHintTarget === 'bowl_and_cloth_011' && (!enc.bowlPlacedNearDoor || !enc.clothPlacedBesideBowl) && (
                <div
                  data-testid="hint-zone-bowl-cloth-011"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[61%] top-[79%] h-[108px] w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#D8B579]/70 bg-[#D8B579]/10 shadow-[0_0_24px_rgba(216,181,121,0.22)]"
                />
              )}

              {/* Indefinite-species wounded shadow animal — organic chiaroscuro partial presence across 5 distinct states */}
              <div
                data-testid="cup011-animal-presence"
                data-presence-stage={presence011.stage}
                data-proximity={presence011.playerProximity}
                style={{
                  left: '82.5%',
                  top: '68%',
                  width: '15.5%',
                  height: '25%',
                  opacity: presence011.stage === 'defensive_retreat' ? 0.44 : eyesVisible ? 0.98 : 0.34,
                  transform:
                    presence011.stage === 'consumption'
                      ? 'translate(-72%, -36%) scale(1.1)'
                      : presence011.stage === 'approaching'
                        ? 'translate(-62%, -41%) scale(1.06)'
                        : presence011.stage === 'perceiving_water'
                          ? 'translate(-54%, -45%) scale(1.02)'
                          : presence011.stage === 'defensive_retreat'
                            ? 'translate(-30%, -52%) scale(0.84)'
                            : 'translate(-48%, -48%)',
                }}
                className={`pointer-events-none absolute transition-all duration-700 ease-out ${
                  activeHintTarget === 'door_space_011'
                    ? 'drop-shadow-[0_0_16px_rgba(216,181,121,0.34)]'
                    : ''
                }`}
              >
                <svg viewBox="0 0 180 176" className="h-full w-full overflow-visible">
                  <defs>
                    <filter id="animalSoftShadow011" x="-20%" y="-20%" width="140%" height="140%">
                      <feGaussianBlur stdDeviation="2.6" />
                    </filter>
                    <filter id="animalFineSoft011" x="-15%" y="-15%" width="130%" height="130%">
                      <feGaussianBlur stdDeviation="1.1" />
                    </filter>
                    {/* Layered chiaroscuro wet pelt emerging from doorway dark jamb — indefinite species */}
                    <linearGradient id="animalShadowBody011" x1="12%" y1="30%" x2="96%" y2="75%">
                      <stop offset="0%" stopColor="#1c1510" />
                      <stop offset="38%" stopColor="#110c09" />
                      <stop offset="78%" stopColor="#090706" />
                      <stop offset="100%" stopColor="rgba(7,5,4,0.12)" />
                    </linearGradient>
                    <linearGradient id="animalWarmRim011" x1="0%" y1="18%" x2="72%" y2="85%">
                      <stop offset="0%" stopColor="rgba(198,158,104,0.34)" />
                      <stop offset="48%" stopColor="rgba(136,102,68,0.12)" />
                      <stop offset="100%" stopColor="rgba(18,12,9,0)" />
                    </linearGradient>
                    <radialGradient id="animalEyeGlow011" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#f2d896" />
                      <stop offset="60%" stopColor="#c49a52" />
                      <stop offset="100%" stopColor="rgba(176,128,58,0)" />
                    </radialGradient>
                  </defs>

                  {/* Deep ambient floor contact shadow anchoring the figure onto the wet oak sill */}
                  <ellipse
                    cx={presence011.stage === 'consumption' ? 68 : presence011.stage === 'approaching' ? 84 : 106}
                    cy="146"
                    rx={presence011.stage === 'defensive_retreat' ? 30 : 58}
                    ry="13"
                    fill="#040302"
                    filter="url(#animalSoftShadow011)"
                    opacity={presence011.stage === 'defensive_retreat' ? 0.42 : 0.86}
                  />

                  {/* Feathered darkness halo blending back edge into the ajar doorframe shadow */}
                  <path
                    d={
                      presence011.stage === 'consumption'
                        ? 'M42 96 C54 74, 88 58, 128 60 C158 62, 178 86, 178 136 L178 152 L48 150 C34 134, 34 112, 42 96 Z'
                        : presence011.stage === 'approaching'
                          ? 'M52 86 C66 64, 100 54, 136 58 C162 62, 178 88, 178 136 L178 150 L58 148 C46 130, 44 106, 52 86 Z'
                          : 'M68 78 C84 58, 114 52, 144 58 C166 64, 178 90, 178 136 L178 148 L74 146 C62 126, 60 100, 68 78 Z'
                    }
                    fill="#070504"
                    filter="url(#animalSoftShadow011)"
                    opacity={presence011.stage === 'defensive_retreat' ? 0.46 : 0.84}
                  />

                  {/* Organic hunched shoulder, low nape & cautious posture (no geometric oval or cartoon stroke) */}
                  <path
                    data-testid="cup011-animal-body"
                    d={
                      presence011.stage === 'consumption'
                        ? 'M44 96 C50 86, 62 78, 72 74 C88 64, 114 58, 140 66 C158 72, 170 92, 172 122 C172 140, 152 148, 124 148 C90 148, 56 140, 40 124 C36 116, 38 104, 44 96 Z'
                        : presence011.stage === 'approaching'
                          ? 'M54 88 C62 76, 74 68, 86 64 C102 56, 124 54, 146 64 C162 72, 172 94, 172 122 C172 138, 154 146, 128 146 C96 146, 66 138, 52 120 C46 110, 48 98, 54 88 Z'
                          : presence011.stage === 'perceiving_water'
                            ? 'M64 82 C72 70, 84 62, 96 58 C112 52, 132 54, 150 64 C164 74, 172 96, 172 122 C172 136, 156 144, 132 144 C104 144, 76 134, 62 116 C56 106, 58 94, 64 82 Z'
                            : 'M76 76 C84 64, 96 58, 108 56 C122 52, 140 56, 154 68 C166 78, 172 98, 172 122 C172 136, 158 142, 136 142 C110 142, 86 132, 74 114 C68 104, 70 88, 76 76 Z'
                    }
                    fill="url(#animalShadowBody011)"
                    filter="url(#animalFineSoft011)"
                    opacity={presence011.stage === 'defensive_retreat' ? 0.5 : 0.96}
                  />

                  {/* Subtle organic tufts / low uneven ridge along hunched spine — never distinct cat ears */}
                  {presence011.stage !== 'defensive_retreat' && (
                    <path
                      d={
                        presence011.stage === 'consumption'
                          ? 'M58 84 Q72 68 92 66 Q116 58 142 68'
                          : presence011.stage === 'approaching'
                            ? 'M68 74 Q84 60 104 58 Q126 54 148 66'
                            : 'M78 68 Q96 56 116 56 Q136 54 152 66'
                      }
                      fill="none"
                      stroke="url(#animalWarmRim011)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      filter="url(#animalFineSoft011)"
                    />
                  )}

                  {/* Lowered shadowed brow & cautious muzzle reaching softly toward the bowl — seamless blend, no harsh outline */}
                  <path
                    data-testid="cup011-animal-snout"
                    d={
                      presence011.stage === 'consumption'
                        ? 'M52 94 C36 102, 22 116, 20 128 C22 136, 36 138, 52 130 C64 124, 70 112, 64 98 Z'
                        : presence011.stage === 'approaching'
                          ? 'M60 84 C44 90, 32 100, 32 110 C34 118, 48 118, 64 110 C72 104, 74 94, 68 86 Z'
                          : presence011.stage === 'perceiving_water'
                            ? 'M70 78 C56 82, 46 90, 48 98 C52 104, 64 104, 76 96 C82 90, 82 82, 76 78 Z'
                            : 'M82 72 C72 76, 66 82, 68 88 C72 94, 82 92, 90 86 Z'
                    }
                    fill="#120d0a"
                    filter="url(#animalFineSoft011)"
                    opacity={presence011.stage === 'defensive_retreat' ? 0.24 : 0.96}
                  />

                  {/* Subtle warm interior catchlight on damp nose/brow when leaning toward water */}
                  {(presence011.stage === 'approaching' || presence011.stage === 'consumption') && (
                    <ellipse
                      cx={presence011.stage === 'consumption' ? 24 : 36}
                      cy={presence011.stage === 'consumption' ? 126 : 107}
                      rx="3"
                      ry="1.8"
                      fill="rgba(214,186,148,0.26)"
                      filter="url(#animalFineSoft011)"
                    />
                  )}

                  {/* Restrained pale amber eyes recessed in brow shadow — narrow & pull back in retreat, soften during drinking */}
                  <g
                    transform={
                      presence011.stage === 'consumption'
                        ? 'translate(-12, 36)'
                        : presence011.stage === 'approaching'
                          ? 'translate(-5, 22)'
                          : presence011.stage === 'perceiving_water'
                            ? 'translate(0, 12)'
                            : presence011.stage === 'defensive_retreat'
                              ? 'translate(16, 2)'
                              : 'translate(6, 8)'
                    }
                  >
                    <ellipse
                      cx="66"
                      cy="68"
                      rx={presence011.stage === 'defensive_retreat' ? 3.4 : 4.6}
                      ry={
                        presence011.stage === 'consumption'
                          ? 1.35
                          : presence011.stage === 'defensive_retreat'
                            ? 1.15
                            : 2.35
                      }
                      fill="url(#animalEyeGlow011)"
                      opacity={presence011.stage === 'defensive_retreat' ? 0.44 : 0.88}
                    />
                    <ellipse
                      cx="66"
                      cy={presence011.stage === 'perceiving_water' ? 69 : 68}
                      rx="1.35"
                      ry={presence011.stage === 'consumption' ? 0.9 : 1.5}
                      fill="#120d09"
                      opacity="0.9"
                    />
                    <circle cx="64.9" cy="67.2" r="0.7" fill="#fff2d2" opacity={presence011.stage === 'defensive_retreat' ? 0.22 : 0.72} />

                    <ellipse
                      cx="88"
                      cy="69"
                      rx={presence011.stage === 'defensive_retreat' ? 3.4 : 4.6}
                      ry={
                        presence011.stage === 'consumption'
                          ? 1.35
                          : presence011.stage === 'defensive_retreat'
                            ? 1.15
                            : 2.35
                      }
                      fill="url(#animalEyeGlow011)"
                      opacity={presence011.stage === 'defensive_retreat' ? 0.44 : 0.88}
                    />
                    <ellipse
                      cx="88"
                      cy={presence011.stage === 'perceiving_water' ? 70 : 69}
                      rx="1.35"
                      ry={presence011.stage === 'consumption' ? 0.9 : 1.5}
                      fill="#120d09"
                      opacity="0.9"
                    />
                    <circle cx="86.9" cy="68.2" r="0.7" fill="#fff2d2" opacity={presence011.stage === 'defensive_retreat' ? 0.22 : 0.72} />
                  </g>

                  {/* Low hesitant forepaw resting softly on wet floorboards — withdraws completely during defensive retreat */}
                  {presence011.stage !== 'defensive_retreat' && (
                    <g data-testid="cup011-animal-paw">
                      <path
                        d={
                          presence011.stage === 'consumption'
                            ? 'M26 142 C36 132, 62 132, 78 140 C82 148, 48 152, 26 147 Z'
                            : presence011.stage === 'approaching'
                              ? 'M38 139 C48 130, 72 130, 86 138 C88 146, 58 149, 38 144 Z'
                              : presence011.stage === 'perceiving_water'
                                ? 'M52 136 C62 128, 82 128, 94 136 C96 143, 68 146, 52 141 Z'
                                : 'M64 134 C72 128, 90 128, 100 135 C101 141, 76 143, 64 139 Z'
                        }
                        fill="#100b08"
                        filter="url(#animalFineSoft011)"
                        opacity="0.94"
                      />
                      {/* Faint warm floor reflection grazing top of the extended paw */}
                      <path
                        d={
                          presence011.stage === 'consumption'
                            ? 'M30 140 Q46 134 62 136'
                            : presence011.stage === 'approaching'
                              ? 'M42 137 Q56 132 70 134'
                              : 'M56 135 Q68 131 80 133'
                        }
                        fill="none"
                        stroke="rgba(186,148,102,0.22)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  {/* Delicate drinking-contact ripple shimmer near the bowl rim during active consumption */}
                  {presence011.stage === 'consumption' && (
                    <ellipse
                      cx="12"
                      cy="135"
                      rx="12"
                      ry="3.6"
                      fill="none"
                      stroke="rgba(228,210,182,0.34)"
                      strokeWidth="0.9"
                      className={world.reducedMotion ? '' : 'animate-pulse'}
                    />
                  )}
                </svg>
              </div>

              {/* Water bowl rendered on the wooden floor when bowlSurface === 'floor' OR being dragged */}
              {(bowlSurface === 'floor' || drag011?.kind === 'bowl') && (
                <button
                  type="button"
                  data-testid="cup011-water-bowl"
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
                      onPlaceWaterBowl011?.({ x: 66, y: 78 });
                    }
                  }}
                  style={{
                    left: `${activeBowlPos.x}%`,
                    top: `${activeBowlPos.y}%`,
                    transform: `translate(-50%, -50%) scale(${drag011?.kind === 'bowl' ? 1.07 : 1})`,
                  }}
                  className={`pointer-events-auto absolute h-[84px] w-[112px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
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
  // 012 — A RAIVA QUE GUARDAVA O LIMITE (Separate rawX vs visualX; no plain-click trigger)
  // =========================================================================
  if (episodeId === '012') {
    const enc = world.encounter012;
    const cupX = dragCup012 ? dragCup012.visualX : (enc.cupPositionX ?? 28);
    const extraGrains = Math.min(18, (enc.optionalSaltSprinkles ?? 0) * 6);

    const handle012Move = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      setDragCup012((prev) => {
        if (!prev) return null;
        const shiftedX = pos.x + prev.offsetX;
        const boundedX = Math.max(16, Math.min(SALT_REST_CUP_X_012, shiftedX));
        const moved = prev.moved || Math.abs(pos.x - prev.startX) > 1.2;
        return {
          ...prev,
          rawX: shiftedX,
          visualX: boundedX,
          moved,
        };
      });
    };

    const finish012Cup = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const cur = dragCup012;
      setDragCup012(null);
      if (cancelled || paused) return;
      // Plain click without dragging does NOT trigger the salt boundary
      if (cur.moved) {
        onMoveCupToSaltBoundary012?.(cur.rawX);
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
            className="pointer-events-none absolute left-[46%] top-[44%] h-[96px] w-[76px]"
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

        {/* Calm voice visual accompaniment near the door strictly once stability is reached */}
        {enc.voiceSpokeCalmly && enc.boundaryStage === 'stabilized' && (
          <div
            data-testid="cup012-calm-voice-cue"
            aria-hidden="true"
            className="pointer-events-none absolute right-[10%] top-[44%] flex items-center gap-1.5 rounded-sm bg-[#14110e]/72 px-2.5 py-1 text-[11px] font-serif-editorial italic text-[#D9C7A8]/85 shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#D8B579]/75" />
            <span>A voz respira baixa</span>
          </div>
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
          style={{ left: `${SALT_BOUNDARY_X_012}%`, top: '67%', transform: 'translate(-50%, -50%)' }}
          className="pointer-events-auto absolute h-[196px] w-[108px] cursor-pointer bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45"
        >
          <svg viewBox="0 0 112 200" className="h-full w-full overflow-visible">
            <path
              d="M56 12 Q62 58 53 104 Q48 148 59 188"
              fill="none"
              stroke={
                enc.boundaryStage === 'resistance'
                  ? 'rgba(248, 236, 214, 0.56)'
                  : 'rgba(235, 229, 218, 0.28)'
              }
              strokeWidth={enc.boundaryStage === 'resistance' ? '10.5' : '7.5'}
              strokeLinecap="round"
            />
            {/* Leading scattered grains on the left flank so saucer rim visibly grazes real crystals at contact */}
            {[28, 54, 78, 102, 128, 152, 174].map((gy, idx) => (
              <circle
                key={`edge-grain-${idx}`}
                cx={20 + (idx % 3) * 6}
                cy={gy}
                r={1.15 + (idx % 2) * 0.35}
                fill="#eee7db"
                opacity={0.54}
              />
            ))}
            {SALT_CRYSTALS.map((g, i) => (
              <circle key={i} cx={g.x + 16} cy={g.y} r={g.r} fill="#ede7dc" opacity={g.opacity} />
            ))}
            {Array.from({ length: extraGrains }).map((_, i) => (
              <circle
                key={`extra-${i}`}
                cx={46 + ((i * 19) % 18)}
                cy={24 + ((i * 29) % 150)}
                r={1.3}
                fill="#f6f2ea"
                opacity={0.78}
              />
            ))}
          </svg>
        </button>

        <button
          type="button"
          data-testid="cup012-stop-cup-btn"
          data-boundary-stage={enc.boundaryStage ?? (enc.cupStoppedAtBoundary ? 'stabilized' : 'idle')}
          data-surface-state={coffeeSurfaceState012}
          aria-label={
            enc.cupStoppedAtBoundary
              ? 'Xícara detida rente à fronteira de sal'
              : 'Arrastar a xícara até a linha de sal'
          }
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (paused) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            const startX = pos?.x ?? cupX;
            setDragCup012({
              pointerId: e.pointerId,
              startX,
              offsetX: cupX - startX,
              rawX: cupX,
              visualX: cupX,
              moved: false,
            });
          }}
          onLostPointerCapture={(e) => finish012Cup(e, true)}
          onKeyDown={(e) => {
            if (paused) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.(SALT_BOUNDARY_X_012);
            }
          }}
          style={{
            left: `${cupX}%`,
            top: '68%',
            transform: `translate(-50%, -50%) scale(${dragCup012 ? 1.05 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[106px] w-[106px] cursor-grab transition-[left,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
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
    const baseSpoonPos =
      enc.bellRung && enc.sugarDecision === 'none' && enc.sugarInterruptedAtPos
        ? enc.sugarInterruptedAtPos
        : enc.spoonPos ?? (enc.sugarSpoonLifted ? { x: 55, y: 56 } : { x: 52, y: 63 });

    const spoonPos = dragSpoon013 ? { x: dragSpoon013.x, y: dragSpoon013.y } : baseSpoonPos;
    const spoonFrozenByBell = Boolean(enc.bellRung && enc.sugarDecision === 'none');
    const spoonHasSugar = Boolean(
      dragSpoon013?.moved || enc.spoonHasSugar || (enc.sugarSpoonLifted && enc.sugarDecision !== 'set_down')
    );

    const handle013PointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (paused || !dragSpoon013 || e.pointerId !== dragSpoon013.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      setDragSpoon013((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 2.2;
        const nextPos = applyGrabOffset(pos, { dx: prev.offsetX, dy: prev.offsetY }, {
          xMin: 12,
          xMax: 88,
          yMin: 20,
          yMax: 88,
        });
        return { ...prev, x: nextPos.x, y: nextPos.y, moved };
      });
    };

    const finish013Spoon = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!dragSpoon013 || e.pointerId !== dragSpoon013.pointerId) return;
      const cur = dragSpoon013;
      setDragSpoon013(null);
      if (cancelled || paused) return;
      if (cur.moved) {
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
            onRingBrassBell013?.();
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
          aria-label="Açucareiro sobre a mesa"
          className="pointer-events-none absolute left-[52%] top-[65%] h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2"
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

        {/* Tactile draggable silver spoon — drag/lift to begin sweetening; freezes mid-air if bell rings */}
        <button
          type="button"
          data-testid="cup013-sugar-spoon"
          aria-label={
            spoonFrozenByBell
              ? 'Colher de prata suspensa no ar pelo som da sineta'
              : 'Ergue e arrasta a colher do açucareiro em direção à xícara'
          }
          onPointerDown={(e) => {
            onInterruptAssistedHint?.();
            if (paused || spoonFrozenByBell) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            const ptr = pos ?? spoonPos;
            const off = computeGrabOffset(spoonPos, ptr);
            setDragSpoon013({
              pointerId: e.pointerId,
              startX: ptr.x,
              startY: ptr.y,
              offsetX: off.dx,
              offsetY: off.dy,
              x: spoonPos.x,
              y: spoonPos.y,
              moved: false,
            });
          }}
          onLostPointerCapture={(e) => finish013Spoon(e, true)}
          onKeyDown={(e) => {
            if (paused || spoonFrozenByBell) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStartSugarAction013?.({ x: 56, y: 55 });
            }
          }}
          style={{
            left: `${spoonPos.x}%`,
            top: `${spoonPos.y}%`,
            transform: `translate(-50%, -50%) rotate(${
              dragSpoon013 || spoonFrozenByBell || enc.sugarSpoonLifted ? -18 : 10
            }deg) scale(${dragSpoon013 ? 1.08 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[62px] w-[84px] transition-[left,top,transform] duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
            spoonFrozenByBell ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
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
          className="pointer-events-none absolute left-[67%] top-[66%] h-[74px] w-[108px] -translate-x-1/2 -translate-y-1/2 rotate-[5deg]"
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
    const knifePos =
      drag015?.kind === 'knife'
        ? { x: drag015.visualX, y: drag015.visualY }
        : isBodeCleaningKnife
          ? { x: 49, y: 42 }
          : enc.knifePos ?? { x: 63, y: 63 };
    const knifeVisible = enc.bodeKnifeStage !== 'put_away' && !enc.bodePutKnifeAway;
    const cordGeo015 = computeCordGeometry015({ cupX, cupY, cordCut: enc.cordCut });
    const cordMidX = cordGeo015.controlPoint.x;
    const cordMidY = cordGeo015.controlPoint.y;
    const showCutHintCue015 = !enc.cordCut && activeHintTarget === 'cord_cut_zone_015';
    const knifeAngle015 = isBodeCleaningKnife
      ? KNIFE_SPRITE_GEOMETRY_015.cleaningAngleDeg
      : drag015?.kind === 'knife'
        ? KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg
        : KNIFE_SPRITE_GEOMETRY_015.restAngleDeg;
    const knifeScale015 =
      drag015?.kind === 'knife'
        ? KNIFE_SPRITE_GEOMETRY_015.dragScale
        : isBodeCleaningKnife
          ? KNIFE_SPRITE_GEOMETRY_015.cleaningScale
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
        className="pointer-events-none absolute inset-0 z-[26] select-none"
      >
        {/* Empty adult wooden chair beside the table — anchor of the rough hemp cord */}
        <img
          src={ASSETS.cadeiraAdulta004}
          alt="Cadeira adulta vazia de madeira"
          className="pointer-events-none absolute left-[76%] top-[44%] h-[250px] w-auto -translate-x-1/2 -translate-y-1/2 opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)]"
          draggable={false}
        />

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
            rx="1.45"
            ry="1.1"
            fill="#5e462d"
            stroke="#c59f6e"
            strokeWidth="0.38"
          />
          {enc.cordCut ? (
            <>
              {/* Severed end anchored to the porcelain cup handle — moves freely with the cup */}
              <g data-testid="cup015-cord-end-cup">
                <circle
                  cx={cordGeo015.start.x + 1.8}
                  cy={cordGeo015.start.y + 0.4}
                  r="0.85"
                  fill="#6e5336"
                  stroke="#c29c6b"
                  strokeWidth="0.28"
                />
                <path
                  d={`M ${cordGeo015.start.x + 1.8} ${cordGeo015.start.y + 0.4} Q ${cordGeo015.start.x + 6.5} ${cordGeo015.start.y + 6.5} ${cordGeo015.start.x + 10.2} ${cordGeo015.start.y + 8.6}`}
                  stroke="#3d2c1b"
                  strokeWidth="0.95"
                  fill="none"
                  opacity="0.55"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${cordGeo015.start.x + 1.8} ${cordGeo015.start.y + 0.4} Q ${cordGeo015.start.x + 6.5} ${cordGeo015.start.y + 6.5} ${cordGeo015.start.x + 10.2} ${cordGeo015.start.y + 8.6}`}
                  stroke="#b38d5f"
                  strokeWidth="0.62"
                  strokeDasharray="1.1 0.4"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Frayed cut fibers on cup end */}
                <path
                  d={`M ${cordGeo015.start.x + 10.2} ${cordGeo015.start.y + 8.6} L ${cordGeo015.start.x + 11.4} ${cordGeo015.start.y + 8.1} M ${cordGeo015.start.x + 10.2} ${cordGeo015.start.y + 8.6} L ${cordGeo015.start.x + 11.1} ${cordGeo015.start.y + 9.6}`}
                  stroke="#c8a576"
                  strokeWidth="0.28"
                  strokeLinecap="round"
                />
              </g>
              {/* Severed end knotted to the adult chair leg — hangs slackly by gravity */}
              <g data-testid="cup015-cord-end-chair">
                <path
                  d={`M ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y} Q ${CORD_ANCHOR_015.x - 1.4} ${CORD_ANCHOR_015.y + 7.2} ${CORD_ANCHOR_015.x - 3.2} ${CORD_ANCHOR_015.y + 13.8}`}
                  stroke="#3d2c1b"
                  strokeWidth="0.95"
                  fill="none"
                  opacity="0.55"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y} Q ${CORD_ANCHOR_015.x - 1.4} ${CORD_ANCHOR_015.y + 7.2} ${CORD_ANCHOR_015.x - 3.2} ${CORD_ANCHOR_015.y + 13.8}`}
                  stroke="#9c7950"
                  strokeWidth="0.62"
                  strokeDasharray="1.1 0.4"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Frayed cut fibers on chair-leg end */}
                <path
                  d={`M ${CORD_ANCHOR_015.x - 3.2} ${CORD_ANCHOR_015.y + 13.8} L ${CORD_ANCHOR_015.x - 4.1} ${CORD_ANCHOR_015.y + 14.9} M ${CORD_ANCHOR_015.x - 3.2} ${CORD_ANCHOR_015.y + 13.8} L ${CORD_ANCHOR_015.x - 2.3} ${CORD_ANCHOR_015.y + 15.1}`}
                  stroke="#ba9668"
                  strokeWidth="0.28"
                  strokeLinecap="round"
                />
              </g>
            </>
          ) : (
            <>
              <path
                d={`M ${cordGeo015.start.x} ${cordGeo015.start.y} Q ${cordMidX} ${cordMidY} ${cordGeo015.end.x} ${cordGeo015.end.y}`}
                stroke="#3d2c1b"
                strokeWidth="1.05"
                fill="none"
                opacity="0.6"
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
                strokeWidth={isBladeTouchingCord015 ? '0.78' : '0.62'}
                strokeDasharray="1.2 0.45"
                fill="none"
                strokeLinecap="round"
              />
              {/* Cut-point indicator is STRICTLY hidden unless explicitly requested via progressive hint, placed ON the curved trajectory */}
              {showCutHintCue015 && (
                <circle
                  data-testid="cup015-hint-cut-zone"
                  cx={cordGeo015.curveMidpoint.x}
                  cy={cordGeo015.curveMidpoint.y}
                  r="2.6"
                  fill="rgba(216,181,121,0.16)"
                  stroke="rgba(216,181,121,0.75)"
                  strokeWidth="0.35"
                  strokeDasharray="0.9 0.7"
                />
              )}
            </>
          )}
        </svg>

        {/* Draggable porcelain coffee cup tied to the adult chair until cut */}
        <button
          type="button"
          data-testid={enc.cordCut ? 'cup015-move-free-btn' : 'cup015-test-cord-btn'}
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
            transform: `translate(-50%, -50%) scale(${drag015?.kind === 'cup' ? 1.05 : 1})`,
          }}
          className={`pointer-events-auto absolute h-[108px] w-[108px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 rounded-full ${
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
        </button>

        {/* Draggable painted clean utility knife (animates cleaning stage before vanishing) */}
        {knifeVisible && (
          <button
            type="button"
            data-testid="cup015-clean-knife"
            data-knife-stage={enc.bodeKnifeStage ?? 'on_table'}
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
              opacity: isBodeCleaningKnife ? 0.82 : 1,
              transform: `translate(-50%, -50%) rotate(${knifeAngle015}deg) scale(${knifeScale015})`,
            }}
            className={`absolute h-[58px] w-[142px] transition-[left,top,transform,opacity] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
              isBodeCleaningKnife
                ? 'pointer-events-none duration-700 ease-out'
                : 'pointer-events-auto cursor-grab duration-200 active:cursor-grabbing'
            }`}
          >
            <span className="pointer-events-none absolute inset-x-4 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]" />
            <img
              src={ASSETS.facaLimpa015}
              alt="Faca pequena e limpa"
              className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]"
              draggable={false}
            />
            {isBodeCleaningKnife && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-2 left-[28%] right-[24%] rounded-full bg-[#e6dcc8]/30 blur-[4px] animate-pulse"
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
            <span className="pointer-events-none absolute inset-x-3 bottom-1 h-5 rounded-full bg-black/80 blur-[6px]" />
            {enc.lanternLit && (
              <span
                className="pointer-events-none absolute left-1/2 top-[48%] h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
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
          if (paused || draggingLantern016 !== e.pointerId) return;
          updateLanternFromPointer(e);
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
                  sweepLanternBeamTo016(stepTarget.x, stepTarget.y);
                }}
                style={{
                  left: `${stepRegion.xMin}%`,
                  top: `${stepRegion.yMin}%`,
                  width: `${stepRegion.xMax - stepRegion.xMin}%`,
                  height: `${stepRegion.yMax - stepRegion.yMin}%`,
                }}
                className={`pointer-events-auto absolute cursor-pointer bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45 rounded-sm ${
                  activeHintTarget === 'cellar_steps_016'
                    ? 'ring-1 ring-[#D8B579]/85 bg-[#D8B579]/10 shadow-[0_0_24px_rgba(216,181,121,0.34)]'
                    : ''
                }`}
              />
            );
          })()}

          {/* Cumulative light perception depth cues: passage glow on threshold, stone dampness on deep steps */}
          <div
            data-testid="cup016-passage-depth"
            data-view={descentView}
            data-steps-lit={enc.stepsIlluminated ? 'true' : 'false'}
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              opacity: enc.stepsIlluminated ? 0.85 : 0.35,
              background: inDeepCellar
                ? `radial-gradient(ellipse 38% 30% at ${enc.lanternX}% ${Math.min(86, enc.lanternY + 12)}%, rgba(226,184,116,0.16) 0%, rgba(168,128,74,0.06) 52%, transparent 80%)`
                : `radial-gradient(ellipse 24% 42% at 62% 66%, rgba(232,184,108,0.22) 0%, rgba(188,136,68,0.06) 55%, transparent 82%)`,
            }}
          />

          {/* Right-wall wooden shelf items — grounded strictly on the painted planks with recognizable material identity from prior mornings */}
          {inDeepCellar ? (
            <div data-testid="cup016-cellar-shelf" className="pointer-events-none absolute inset-0">
              {SHELF_016_META.map((item) => {
                const pos = SHELF_ITEM_POSITIONS_016[item.id];
                const reveal = evaluateCellarObjectReveal016(enc, item.id);
                const seen = enc.inspectedShelfItems.includes(item.id);
                const revealIdentifiable = reveal.inBeamRange || reveal.recognized;
                const revealStage = reveal.recognized
                  ? 'recognized'
                  : reveal.inBeamRange
                    ? 'clear'
                    : reveal.revealClarity > 0.25
                      ? 'glimpsed'
                      : 'shadow';
                const blurPx = Math.max(0, (1 - reveal.revealClarity) * 1.4);
                const brightness = 0.44 + reveal.revealClarity * 0.64;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`cup016-shelf-${item.id}`}
                    data-reveal-stage={revealStage}
                    data-reveal-clarity={reveal.revealClarity.toFixed(2)}
                    aria-label={revealIdentifiable ? item.label : 'Objeto na prateleira úmida do porão'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (paused) return;
                      if (!reveal.inBeamRange) {
                        sweepLanternBeamTo016(pos.x, pos.y, () => onInspectShelfItem016?.(item.id));
                      } else {
                        onInspectShelfItem016?.(item.id);
                      }
                    }}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                      transform: 'translate(-50%, -68%)',
                      opacity: Number((0.18 + reveal.revealClarity * 0.82).toFixed(2)),
                      filter: `brightness(${brightness.toFixed(2)}) blur(${blurPx.toFixed(2)}px)`,
                    }}
                    className={`pointer-events-auto absolute flex h-[62px] w-[70px] cursor-pointer items-end justify-center pb-0.5 transition-[opacity,filter] duration-300 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/70 ${
                      activeHintTarget === 'cellar_shelf_016' ? 'ring-1 ring-[#D8B579]/55 rounded-sm' : ''
                    }`}
                  >
                    <span className="pointer-events-none absolute inset-x-1 bottom-0 h-2.5 rounded-full bg-black/85 blur-[3px]" />
                    {item.id === 'frasco_medo' && (
                      <div className="relative flex h-[54px] w-[40px] items-end justify-center">
                        <img
                          src={ASSETS.frascoEscuroAberto003}
                          alt={item.label}
                          className="relative h-[52px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                          draggable={false}
                        />
                        {/* Handwritten cream parchment "Medo" label matching Cup 003 material identity */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-[14px] left-1/2 -translate-x-1/2 rounded-[1px] border border-[#7c6244]/85 bg-[#e6d5b6] px-1 py-[0.5px] font-serif text-[7px] font-semibold leading-none tracking-[0.04em] text-[#221a14] shadow-[0_1px_3px_rgba(0,0,0,0.7)]"
                        >
                          Medo
                        </span>
                      </div>
                    )}
                    {item.id === 'pano_manchado' && (
                      <div className="relative flex h-[42px] w-[58px] items-end justify-center">
                        <img
                          src={ASSETS.panoSprite}
                          alt={item.label}
                          className="relative h-[40px] w-auto object-contain brightness-[0.82] sepia-[0.28] drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                          draggable={false}
                        />
                        {/* Persistent dark-amber coffee stain mark across cloth folds matching Cup 002 */}
                        <svg
                          viewBox="0 0 58 42"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          <ellipse cx="31" cy="23" rx="11" ry="6.5" fill="rgba(78,42,18,0.68)" />
                          <ellipse cx="28" cy="21" rx="6" ry="3.6" fill="rgba(48,24,10,0.58)" />
                        </svg>
                      </div>
                    )}
                    {item.id === 'faca_limpa' && (
                      <div className="relative flex h-[34px] w-[66px] items-center justify-center">
                        <img
                          src={ASSETS.facaLimpa015}
                          alt={item.label}
                          className="relative h-[30px] w-[62px] object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]"
                          draggable={false}
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-[8px] top-[15px] h-[1.5px] w-[26px] rotate-[-4deg] bg-gradient-to-r from-[#f6efe2]/75 to-transparent"
                        />
                      </div>
                    )}
                    {item.id === 'guardanapo_nao' && (
                      <div className="relative flex h-[34px] w-[52px] rotate-[-4deg] items-center justify-center rounded-[2px] border border-[#bcae97]/55 bg-gradient-to-br from-[#e6ddcc] to-[#c3b59d] shadow-[0_6px_12px_rgba(0,0,0,0.88)]">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-1/2 w-[1px] bg-[#96866e]/40"
                        />
                        <span className="font-serif text-[10.5px] italic text-[#231b15]">Não</span>
                      </div>
                    )}
                    {seen && revealIdentifiable && (
                      <span className="pointer-events-none absolute -bottom-4 whitespace-nowrap rounded bg-[#140e09]/88 px-1.5 py-0.5 text-[9px] text-amber-100/90">
                        {item.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Short-range honest lantern chiaroscuro darkness veil */}
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle ${inDeepCellar ? 225 : 195}px at ${enc.lanternX}% ${enc.lanternY}%, rgba(235,176,92,0.12) 0%, rgba(12,9,6,0.34) 46%, rgba(5,4,3,0.94) 100%)`,
            }}
          />

          {/* Held painted oil lantern moving directly with the beam coordinates */}
          <img
            src={ASSETS.lamparina016}
            alt="Lampião aceso descendo os degraus"
            data-testid="cup016-lantern"
            style={{
              left: `${enc.lanternX}%`,
              top: `${Math.min(88, enc.lanternY + 9)}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute h-[112px] w-auto object-contain drop-shadow-[0_0_28px_rgba(232,168,78,0.45)]"
            draggable={false}
          />
        </div>

        {/* Direct progression control on door_threshold: step down onto cellar_steps once threshold step is illuminated */}
        {!inDeepCellar && (
          <button
            type="button"
            data-testid="cup016-descend-steps-btn"
            data-ready={enc.stepsIlluminated ? 'true' : 'false'}
            onClick={(e) => {
              e.stopPropagation();
              if (paused) return;
              onSetCellarDescentView016?.('cellar_steps');
            }}
            className={`pointer-events-auto absolute left-[62%] top-[54%] -translate-x-1/2 cursor-pointer rounded-md border px-4 py-2 font-serif text-xs shadow-[0_12px_28px_rgba(0,0,0,0.85)] transition ${
              enc.stepsIlluminated
                ? 'border-amber-200/60 bg-[#120d09]/92 text-amber-100 hover:border-amber-200/90'
                : 'border-stone-500/35 bg-[#120d09]/80 text-stone-300/85 hover:border-amber-200/45'
            }`}
          >
            {enc.stepsIlluminated
              ? 'Descer os primeiros degraus'
              : 'Ilumine o primeiro degrau na fresta'}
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
      {/* Ajar doorway behind the adult chair — turns into an unmistakable spatial passage to Ruptura I once 017 concludes (Item 19) */}
      {cup017Concluded && onEnterRuptura1Passage ? (
        <button
          type="button"
          data-testid="cup017-ruptura1-passage"
          aria-label="Atravessar a porta entreaberta e descer à câmara do espelho da Ruptura I"
          onClick={() => {
            if (paused) return;
            onEnterRuptura1Passage();
          }}
          className="pointer-events-auto group absolute left-[10%] top-[24%] flex w-[176px] flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B579]"
        >
          <div className="relative h-[206px] w-[122px] overflow-hidden rounded-t-[60px] border border-[#D8B579]/55 shadow-[0_0_32px_rgba(216,181,121,0.28)] transition duration-500 group-hover:border-[#EED2A0] group-hover:shadow-[0_0_40px_rgba(232,192,126,0.42)]">
            <img
              src={ASSETS.porao}
              alt="Passagem aberta para os degraus do porão"
              className="h-full w-full object-cover brightness-90 contrast-110 transition-transform duration-700 group-hover:scale-[1.04]"
              draggable={false}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 72% at 54% 62%, rgba(235,186,108,0.28) 0%, rgba(18,12,8,0.34) 72%, rgba(8,6,4,0.72) 100%)',
              }}
            />
          </div>
          <span className="mt-2 rounded-sm border border-[#D8B579]/55 bg-[#120e0b]/92 px-3 py-1.5 text-center shadow-[0_10px_24px_rgba(0,0,0,0.85)] transition group-hover:border-[#EED2A0]">
            <span className="block text-[9px] uppercase tracking-[0.22em] text-[#D8B579]">
              Passagem aberta
            </span>
            <span className="font-serif-editorial text-[12px] text-[#F1E6D2]">
              Descer à câmara do espelho
            </span>
          </span>
        </button>
      ) : (
        <div
          className="pointer-events-none absolute left-[13%] top-[30%] h-[196px] w-[108px] overflow-hidden opacity-75"
          style={{
            maskImage: 'radial-gradient(ellipse 84% 88% at 50% 52%, black 52%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 88% at 50% 52%, black 52%, transparent 100%)',
          }}
        >
          <img
            src={ASSETS.porao}
            alt="Porta entreaberta"
            className="h-full w-full object-cover brightness-75 contrast-110"
            draggable={false}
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
        className="pointer-events-none absolute left-[15%] top-[34%] h-[230px] w-auto opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)] transition-transform duration-700 ease-out"
        draggable={false}
      />

      {/* Immobile Small Chair (Cadeira Pequena) grounded at floor level facing the back wall */}
      <button
        type="button"
        data-testid="cup017-cadeira-pequena"
        aria-label="Cadeira Pequena imóvel voltada para a parede"
        onClick={() => {
          if (paused) return;
          onInspectSmallChair017?.();
        }}
        className="pointer-events-auto group absolute right-[11%] top-[43%] flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
      >
        <span className="pointer-events-none absolute -bottom-1 h-4 w-20 rounded-full bg-black/75 blur-[6px]" />
        <img
          src={ASSETS.cadeira}
          alt="Cadeira Pequena voltada para a parede"
          className="relative h-[126px] w-auto object-contain opacity-90 drop-shadow-[0_14px_22px_rgba(0,0,0,0.9)] transition-opacity group-hover:opacity-100"
          draggable={false}
        />
        {enc17.smallChairNoticedImmobile && (
          <span className="mt-1 rounded bg-[#120d09]/85 px-2 py-0.5 font-serif text-[10px] italic text-stone-200">
            Imóvel junto à parede
          </span>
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
        <button
          type="button"
          data-testid="cup017-marked-cup"
          aria-label={
            enc17.markedCupRotated
              ? 'Xícara marcada com a lasca visível'
              : 'Girar a xícara marcada para ver a lasca'
          }
          onClick={() => {
            if (paused) return;
            onRotateMarkedCup017?.();
          }}
          style={{
            left: `${enc17.objectPositions.xicara_marcada.x}%`,
            top: `${Math.min(90, enc17.objectPositions.xicara_marcada.y + 18)}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-auto absolute z-20 rounded border border-amber-200/30 bg-[#140e0a]/80 px-2 py-0.5 text-[10px] text-amber-100/90 opacity-85 transition-[left,top,opacity] duration-500 hover:border-amber-200/65 hover:opacity-100"
        >
          {enc17.markedCupRotated ? 'Lasca à vista' : 'Girar xícara'}
        </button>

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
