import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../game/assets';
import { experienceClock } from '../../game/experienceClock';
import {
  CORD_ANCHOR_015,
  isShelfItemIlluminated016,
  Portal1LateMorningId,
  SALT_BOUNDARY_X_012,
  SHELF_ITEM_POSITIONS_016,
} from '../../game/morningsPortal1Late';
import {
  CellarShelfItemId016,
  Encounter016DescentView,
  Portal1ObjectId017,
  WorldState,
} from '../../game/types';

interface Portal1LateStagePropsProps {
  world: WorldState;
  episodeId: Portal1LateMorningId;
  isHallContemplation: boolean;
  onManipulatingChange?: (manipulating: boolean) => void;
  onPlaceWaterBowl011?: (pos?: { x: number; y: number }) => void;
  onPlaceCleanCloth011?: (pos?: { x: number; y: number }) => void;
  onToggleDoorPerspective011?: (active: boolean) => void;
  onAdvanceAnimalDrinking011?: () => void;
  onTraceSaltSegment012?: () => void;
  onMoveCupToSaltBoundary012?: (targetX?: number) => void;
  onStartSugarAction013?: () => void;
  onRingBrassBell013?: () => void;
  onTestCupCordTension015?: (dragPos?: { x: number; y: number }) => void;
  onCutCord015?: (actor: 'player' | 'bode', knifePos?: { x: number; y: number }) => void;
  onMoveCupFreely015?: (targetPos?: { x: number; y: number }) => void;
  onLightLantern016?: () => void;
  onSetCellarDescentView016?: (view: Encounter016DescentView) => void;
  onMoveLanternBeam016?: (x: number, y: number) => void;
  onInspectShelfItem016?: (item: CellarShelfItemId016) => void;
  onMoveTableObject017?: (obj: Portal1ObjectId017, x: number, y: number) => void;
  onRotateMarkedCup017?: () => void;
  onInspectSmallChair017?: () => void;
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
  { id: 'pano_manchado', label: 'Pano manchado' },
  { id: 'faca_limpa', label: 'Faca limpa' },
  { id: 'guardanapo_nao', label: 'Guardanapo “Não”' },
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
  onMoveCupFreely015,
  onLightLantern016,
  onSetCellarDescentView016,
  onMoveLanternBeam016,
  onInspectShelfItem016,
  onMoveTableObject017,
  onRotateMarkedCup017,
  onInspectSmallChair017,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const table017Ref = useRef<HTMLDivElement | null>(null);

  // Local transient drag previews (never persist invalid un-committed states except via domain)
  const [drag011, setDrag011] = useState<{
    kind: 'bowl' | 'cloth';
    pointerId: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [dragCup012, setDragCup012] = useState<{
    pointerId: number;
    x: number;
    moved: boolean;
  } | null>(null);
  const [drag015, setDrag015] = useState<{
    kind: 'cup' | 'knife';
    pointerId: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [draggingLantern016, setDraggingLantern016] = useState<number | null>(null);
  const [drag017, setDrag017] = useState<{
    objId: Portal1ObjectId017;
    pointerId: number;
    moved: boolean;
  } | null>(null);

  const isAnyDragging = Boolean(
    drag011 || dragCup012 || drag015 || draggingLantern016 !== null || drag017
  );

  // Notify parent MorningEncounterView whenever pointer manipulation starts/ends (Item 11)
  useEffect(() => {
    onManipulatingChange?.(isAnyDragging);
  }, [isAnyDragging, onManipulatingChange]);

  // Reset all transient drags on episode change or unmount (pointer-capture safety)
  useEffect(() => {
    return () => {
      onManipulatingChange?.(false);
    };
  }, [episodeId, onManipulatingChange]);

  // Cup 011: Autonomous drinking sequence driven strictly by experienceClock (pauses cleanly!)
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

  if (isHallContemplation) return null;

  // =========================================================================
  // 011 — O ANIMAL FERIDO (Table view + dedicated low door floor perspective)
  // =========================================================================
  if (episodeId === '011') {
    const enc = world.encounter011;
    const doorView = Boolean(enc.doorPerspectiveActive);
    const bowlPos =
      drag011?.kind === 'bowl'
        ? { x: drag011.x, y: drag011.y }
        : enc.bowlPos ?? (enc.bowlPlacedNearDoor ? { x: 32, y: 74 } : { x: 40, y: 74 });
    const clothPos =
      drag011?.kind === 'cloth'
        ? { x: drag011.x, y: drag011.y }
        : enc.clothPos ?? (enc.clothPlacedBesideBowl ? { x: 46, y: 77 } : { x: 56, y: 76 });
    const waterLevel = enc.waterLevel ?? 1;
    const eyesVisible = enc.animalState !== 'hidden' && enc.animalState !== 'retreated';

    const handle011PointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag011 || e.pointerId !== drag011.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      setDrag011((prev) =>
        prev ? { ...prev, x: pos.x, y: pos.y, moved: true } : null
      );
    };

    const finish011Drag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      if (!drag011 || e.pointerId !== drag011.pointerId) return;
      const cur = drag011;
      setDrag011(null);
      if (cancelled) return;
      if (cur.moved) {
        if (cur.kind === 'bowl') onPlaceWaterBowl011?.({ x: cur.x, y: cur.y });
        else onPlaceCleanCloth011?.({ x: cur.x, y: cur.y });
      } else {
        if (cur.kind === 'bowl') onPlaceWaterBowl011?.();
        else onPlaceCleanCloth011?.();
      }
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
            <img
              src={ASSETS.portaBaixaAnimal011}
              alt="Porta baixa entreaberta ao nível do chão com marcas secas na madeira"
              className="h-full w-full object-cover object-center opacity-95"
              draggable={false}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 64% at 46% 52%, transparent 25%, rgba(6,4,3,0.72) 100%)',
              }}
            />

            {/* Subtle animated pale eyes & paw shadow reacting to approach/space */}
            <div
              data-testid="cup011-blood-marks"
              className="pointer-events-none absolute left-[24%] top-[36%] h-[220px] w-[280px] transition-all duration-700"
              style={{
                opacity: eyesVisible ? 0.92 : 0.08,
                transform:
                  enc.animalState === 'drinking'
                    ? 'translate(32px, 34px) scale(1.04)'
                    : enc.animalState === 'sniffing'
                      ? 'translate(18px, 18px) scale(1.02)'
                      : enc.animalState === 'retreated'
                        ? 'translate(-22px, -8px) scale(0.92)'
                        : 'translate(0px, 0px)',
              }}
            >
              <svg viewBox="0 0 220 150" className="h-full w-full">
                <ellipse cx="105" cy="48" rx="4.2" ry="2.8" fill="#dfc07b" opacity="0.88" />
                <ellipse cx="128" cy="48" rx="4.2" ry="2.8" fill="#dfc07b" opacity="0.88" />
                <ellipse
                  cx="116"
                  cy="108"
                  rx="24"
                  ry="9"
                  fill="#17120e"
                  opacity={enc.animalState === 'retreated' ? 0.15 : 0.72}
                />
              </svg>
            </div>

            {/* Quiet return-to-table control (positioned inside safe 1440px viewport inset) */}
            <button
              type="button"
              data-testid="cup011-return-table-btn"
              onClick={() => onToggleDoorPerspective011?.(false)}
              className="pointer-events-auto absolute right-[112px] top-[76px] rounded-md border border-stone-500/50 bg-[#120d0a]/88 px-3.5 py-1.5 text-[11px] tracking-[0.14em] text-stone-100 shadow-[0_8px_20px_rgba(0,0,0,0.75)] transition hover:border-amber-200/65"
            >
              Voltar à mesa
            </button>
          </div>
        )}

        {/* In table framing: diegetic low doorway threshold area on the left floor */}
        {!doorView && (
          <button
            type="button"
            data-testid="cup011-blood-marks"
            aria-label="Observar a porta baixa entreaberta ao nível do chão"
            onClick={() => onToggleDoorPerspective011?.(true)}
            className="pointer-events-auto group absolute left-[7%] top-[36%] h-[230px] w-[200px] overflow-hidden rounded-lg border border-amber-200/15 bg-[#090705]/70 shadow-[0_18px_40px_rgba(0,0,0,0.85)] transition hover:border-amber-200/40"
          >
            <img
              src={ASSETS.portaBaixaAnimal011}
              alt="Fresta baixa da porta"
              className="h-full w-full object-cover object-center opacity-85 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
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
              {enc.animalState === 'drinking'
                ? 'A água ondula junto à fresta'
                : enc.animalState === 'retreated'
                  ? 'Recuou para a sombra'
                  : 'Olhar a fresta baixa'}
            </span>
          </button>
        )}

        {/* Physical painted stoneware water bowl — draggable directly to the low door threshold */}
        <button
          type="button"
          data-testid="cup011-water-bowl"
          aria-label={
            enc.bowlPlacedNearDoor
              ? 'Tigela rasa de água junto à soleira'
              : 'Arrastar tigela de água limpa até a porta baixa'
          }
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            setDrag011({
              kind: 'bowl',
              pointerId: e.pointerId,
              x: pos?.x ?? bowlPos.x,
              y: pos?.y ?? bowlPos.y,
              moved: false,
            });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPlaceWaterBowl011?.();
            }
          }}
          style={{
            left: `${bowlPos.x}%`,
            top: `${bowlPos.y}%`,
            transform: `translate(-50%, -50%) scale(${drag011?.kind === 'bowl' ? 1.07 : 1})`,
          }}
          className="pointer-events-auto absolute h-[84px] w-[112px] cursor-grab transition-[left,top,transform] duration-300 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.tigelaAgua011}
            alt="Tigela rasa de água limpa"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.8)]"
            draggable={false}
          />
          {/* Subtle visual water-level & ripple overlay when animal drinks */}
          <svg
            viewBox="0 0 100 60"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <ellipse
              cx="50"
              cy="28"
              rx={28 * (0.65 + waterLevel * 0.35)}
              ry={9 * (0.65 + waterLevel * 0.35)}
              fill="rgba(218, 206, 184, 0.14)"
              stroke="rgba(232, 218, 192, 0.32)"
              strokeWidth={enc.animalState === 'drinking' ? '1.3' : '0.6'}
              className={enc.animalState === 'drinking' ? 'animate-pulse' : ''}
            />
          </svg>
        </button>

        {/* Physical folded clean linen cloth — draggable beside the water bowl */}
        <button
          type="button"
          data-testid="cup011-clean-cloth"
          aria-label={
            enc.clothPlacedBesideBowl
              ? 'Pano limpo pousado ao lado da tigela'
              : 'Arrastar pano limpo para perto da tigela'
          }
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
            setDrag011({
              kind: 'cloth',
              pointerId: e.pointerId,
              x: pos?.x ?? clothPos.x,
              y: pos?.y ?? clothPos.y,
              moved: false,
            });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPlaceCleanCloth011?.();
            }
          }}
          style={{
            left: `${clothPos.x}%`,
            top: `${clothPos.y}%`,
            transform: `translate(-50%, -50%) rotate(${enc.clothPlacedBesideBowl ? -6 : 4}deg) scale(${drag011?.kind === 'cloth' ? 1.07 : 1})`,
          }}
          className="pointer-events-auto absolute h-[66px] w-[96px] cursor-grab transition-[left,top,transform] duration-300 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3.5 rounded-full bg-black/70 blur-[5px]" />
          <img
            src={ASSETS.panoSprite}
            alt="Pano limpo dobrado"
            className="pointer-events-none relative h-full w-full object-contain brightness-[1.08] contrast-[0.95] drop-shadow-[0_8px_12px_rgba(0,0,0,0.75)]"
            draggable={false}
          />
        </button>
      </div>
    );
  }

  // =========================================================================
  // 012 — A RAIVA QUE GUARDAVA O LIMITE (Pre-existing crystalline salt line, NO progress bar!)
  // =========================================================================
  if (episodeId === '012') {
    const enc = world.encounter012;
    const cupX = dragCup012 ? dragCup012.x : (enc.cupPositionX ?? 28);
    const extraGrains = Math.min(18, (enc.optionalSaltSprinkles ?? 0) * 6);

    const handle012Move = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      // Visually clamp cup before the salt boundary
      const boundedX = Math.max(16, Math.min(SALT_BOUNDARY_X_012 - 3, pos.x));
      setDragCup012({ pointerId: e.pointerId, x: boundedX, moved: true });
    };

    const finish012Cup = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      if (!dragCup012 || e.pointerId !== dragCup012.pointerId) return;
      const cur = dragCup012;
      setDragCup012(null);
      if (cancelled) return;
      if (cur.moved) {
        onMoveCupToSaltBoundary012?.(cur.x);
      } else {
        onMoveCupToSaltBoundary012?.();
      }
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handle012Move}
        onPointerUp={(e) => finish012Cup(e, false)}
        onPointerCancel={(e) => finish012Cup(e, true)}
        className="pointer-events-none absolute inset-0 z-[26] select-none"
      >
        {/* Subtle lit match ember & thin drifting smoke beside Bode when he strikes a match */}
        {enc.matchesLitByBode && (
          <div className="pointer-events-none absolute left-[46%] top-[44%] h-[90px] w-[70px]">
            <svg viewBox="0 0 70 90" className="h-full w-full">
              <path
                d="M35 66 Q29 48 37 32 Q42 20 33 8"
                fill="none"
                stroke="rgba(220,214,204,0.22)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle
                cx="35"
                cy="69"
                r={enc.flameStabilized ? '4.5' : '6.5'}
                fill="rgba(244,178,86,0.45)"
                className={enc.flameStabilized ? '' : 'animate-pulse'}
              />
              <circle cx="35" cy="69" r="2.2" fill="#f7c978" />
            </svg>
          </div>
        )}

        {/* Organic crystalline salt line ALREADY drawn across the oak table (clickable for optional sprinkle) */}
        <button
          type="button"
          data-testid="cup012-salt-boundary"
          aria-label="Linha fina de sal sobre a mesa (fronteira já traçada; toque opcional para acrescentar alguns grãos)"
          onClick={() => onTraceSaltSegment012?.()}
          style={{ left: `${SALT_BOUNDARY_X_012}%`, top: '67%', transform: 'translate(-50%, -50%)' }}
          className="pointer-events-auto absolute h-[190px] w-[76px] cursor-pointer bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45"
        >
          <svg viewBox="0 0 80 200" className="h-full w-full overflow-visible">
            <path
              d="M40 12 Q46 58 37 104 Q32 148 43 188"
              fill="none"
              stroke="rgba(235, 229, 218, 0.24)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            {SALT_CRYSTALS.map((g, i) => (
              <circle
                key={i}
                cx={g.x}
                cy={g.y}
                r={g.r}
                fill="#ede7dc"
                opacity={g.opacity}
              />
            ))}
            {Array.from({ length: extraGrains }).map((_, i) => (
              <circle
                key={`extra-${i}`}
                cx={35 + ((i * 19) % 13)}
                cy={24 + ((i * 29) % 150)}
                r={1.3}
                fill="#f6f2ea"
                opacity={0.78}
              />
            ))}
          </svg>
        </button>

        {/* Draggable porcelain cup on the left of the salt boundary — stops cleanly at the salt line */}
        <button
          type="button"
          data-testid="cup012-stop-cup-btn"
          aria-label={
            enc.cupStoppedAtBoundary
              ? 'Xícara detida rente à fronteira de sal'
              : 'Arrastar a xícara até a linha de sal'
          }
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragCup012({ pointerId: e.pointerId, x: cupX, moved: false });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onMoveCupToSaltBoundary012?.();
            }
          }}
          style={{
            left: `${cupX}%`,
            top: '68%',
            transform: `translate(-50%, -50%) scale(${dragCup012 ? 1.05 : 1})`,
          }}
          className="pointer-events-auto absolute h-[106px] w-[106px] cursor-grab transition-[left,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.xicara}
            alt="Xícara de café"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)]"
            draggable={false}
          />
          {(enc.cupOscillationNonce ?? 0) > 0 && (
            <span
              key={enc.cupOscillationNonce}
              className="pointer-events-none absolute left-[28%] top-[28%] h-[16px] w-[42px] animate-ping rounded-full border border-amber-200/45"
              style={{ animationIterationCount: 1, animationDuration: '900ms' }}
            />
          )}
        </button>
      </div>
    );
  }

  // =========================================================================
  // 013 — O PRIMEIRO NÃO (Physical brass bell, sugar bowl w/ lifted spoon, linen napkin "Não")
  // =========================================================================
  if (episodeId === '013') {
    const enc = world.encounter013;
    const spoonLifted = Boolean(enc.sugarSpoonLifted);
    return (
      <div className="pointer-events-none absolute inset-0 z-[26] select-none">
        {/* Quiet visual continuity: subtle salt trace still visible along the wood from Morning 012 */}
        <svg
          viewBox="0 0 80 200"
          className="pointer-events-none absolute left-[24%] top-[67%] h-[130px] w-[52px] -translate-x-1/2 -translate-y-1/2 opacity-40"
        >
          {SALT_CRYSTALS.slice(0, 26).map((g, i) => (
            <circle key={i} cx={g.x} cy={g.y} r={g.r * 0.85} fill="#e8e1d5" opacity={g.opacity} />
          ))}
        </svg>

        {/* Sculpted antique tarnished brass hand bell */}
        <button
          type="button"
          data-testid="cup013-brass-bell"
          aria-label="Tocar a sineta de latão"
          onClick={() => onRingBrassBell013?.()}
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
            {/* Turned wood handle */}
            <path d="M38 10 C38 6 46 6 46 10 L45 34 L39 34 Z" fill="url(#ebonyHandleGrad)" />
            <ellipse cx="42" cy="35" rx="6" ry="2.6" fill="#c79e55" />
            {/* Brass bell dome */}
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

        {/* Antique ceramic sugar bowl with lifted/suspended silver spoon */}
        <button
          type="button"
          data-testid="cup013-sugar-bowl"
          aria-label="Açucareiro sobre a mesa"
          onClick={() => onStartSugarAction013?.()}
          className="pointer-events-auto group absolute left-[52%] top-[65%] h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-300 hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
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
            {/* Ceramic bowl */}
            <ellipse cx="55" cy="84" rx="28" ry="8" fill="#2a221c" />
            <path
              d="M27 56 C27 78 39 87 55 87 C71 87 83 78 83 56 Z"
              fill="url(#sugarCeramic)"
              stroke="#ece4d6"
              strokeOpacity="0.25"
            />
            {/* Sugar mound inside bowl */}
            <ellipse cx="55" cy="56" rx="27" ry="8.5" fill="#2a231e" />
            <ellipse cx="55" cy="56" rx="23" ry="6.2" fill="#e9e2d5" opacity="0.92" />
            {/* Silver spoon — lifts & suspends mid-gesture when sugarActionStarted/bellRung */}
            <g
              style={{
                transform: spoonLifted
                  ? 'translate(8px, -18px) rotate(-18deg)'
                  : 'translate(0px, 0px) rotate(12deg)',
                transformOrigin: '60px 52px',
                transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <line x1="56" y1="54" x2="86" y2="26" stroke="#c8c2b8" strokeWidth="3.2" strokeLinecap="round" />
              <ellipse cx="52" cy="56" rx="8.5" ry="4.5" fill="#dcd6cc" stroke="#999288" strokeWidth="0.8" />
              {spoonLifted && <ellipse cx="52" cy="55" rx="5.5" ry="2.6" fill="#f5f0e7" />}
            </g>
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
  // 015 — A FACA LIMPA (Dynamic SVG cord cup <-> adult chair leg, draggable cup & knife)
  // =========================================================================
  if (episodeId === '015') {
    const enc = world.encounter015;
    const cupX = drag015?.kind === 'cup' ? drag015.x : (enc.cupX ?? 38);
    const cupY = drag015?.kind === 'cup' ? drag015.y : (enc.cupY ?? 58);
    const knifePos =
      drag015?.kind === 'knife'
        ? { x: drag015.x, y: drag015.y }
        : enc.knifePos ?? { x: 63, y: 63 };
    const knifeVisible = enc.bodeKnifeStage !== 'put_away' && !enc.bodePutKnifeAway;
    const cordMidX = (cupX + CORD_ANCHOR_015.x) / 2;
    const cordMidY = (cupY + CORD_ANCHOR_015.y) / 2 + ((enc.cordStretchIntensity ?? 0) > 0.5 ? 0 : 4);

    const handle015Move = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag015 || e.pointerId !== drag015.pointerId) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      if (drag015.kind === 'cup' && !enc.cordCut) {
        // Visually constrain dragged cup to cord radius while pulling
        const dx = pos.x - CORD_ANCHOR_015.x;
        const dy = pos.y - CORD_ANCHOR_015.y;
        const dist = Math.hypot(dx, dy);
        const maxR = 42;
        const s = dist > maxR ? maxR / dist : 1;
        setDrag015({
          ...drag015,
          x: Math.max(14, Math.min(72, CORD_ANCHOR_015.x + dx * s)),
          y: Math.max(38, Math.min(82, CORD_ANCHOR_015.y + dy * s)),
          moved: true,
        });
      } else {
        setDrag015({ ...drag015, x: pos.x, y: pos.y, moved: true });
      }
    };

    const finish015Drag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      if (!drag015 || e.pointerId !== drag015.pointerId) return;
      const cur = drag015;
      setDrag015(null);
      if (cancelled) return;
      if (cur.kind === 'cup') {
        if (!enc.cordCut) {
          onTestCupCordTension015?.(cur.moved ? { x: cur.x, y: cur.y } : undefined);
        } else {
          onMoveCupFreely015?.(cur.moved ? { x: cur.x, y: cur.y } : undefined);
        }
      } else {
        onCutCord015?.('player', cur.moved ? { x: cur.x, y: cur.y } : undefined);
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

        {/* Dynamic SVG hemp cord linking cup handle to the adult chair leg */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {enc.cordCut ? (
            <>
              <path
                d={`M ${cupX + 3} ${cupY} Q ${(cupX + cordMidX) / 2} ${cupY + 7} ${cordMidX - 4} ${cupY + 10}`}
                stroke="#a58259"
                strokeWidth="0.65"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y} Q ${(CORD_ANCHOR_015.x + cordMidX) / 2} ${CORD_ANCHOR_015.y + 8} ${cordMidX + 6} ${CORD_ANCHOR_015.y + 13}`}
                stroke="#917049"
                strokeWidth="0.65"
                fill="none"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <path
                d={`M ${cupX + 3} ${cupY} Q ${cordMidX} ${cordMidY} ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y}`}
                stroke="#3d2c1b"
                strokeWidth="1.05"
                fill="none"
                opacity="0.6"
              />
              <path
                d={`M ${cupX + 3} ${cupY} Q ${cordMidX} ${cordMidY} ${CORD_ANCHOR_015.x} ${CORD_ANCHOR_015.y}`}
                stroke="#be9766"
                strokeWidth="0.62"
                strokeDasharray="1.2 0.45"
                fill="none"
                strokeLinecap="round"
              />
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
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag015({
              kind: 'cup',
              pointerId: e.pointerId,
              x: cupX,
              y: cupY,
              moved: false,
            });
          }}
          onKeyDown={(e) => {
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
          className="pointer-events-auto absolute h-[108px] w-[108px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          <span className="pointer-events-none absolute inset-x-3 bottom-1 h-4 rounded-full bg-black/75 blur-[6px]" />
          <img
            src={ASSETS.xicara}
            alt="Xícara sobre a mesa"
            className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.85)]"
            draggable={false}
          />
        </button>

        {/* Draggable painted clean utility knife (hidden cleanly once Bode cleans & puts it away) */}
        {knifeVisible && (
          <button
            type="button"
            data-testid="cup015-clean-knife"
            aria-label="Arrastar a faca pequena e limpa até a corda tensa para cortá-la"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag015({
                kind: 'knife',
                pointerId: e.pointerId,
                x: knifePos.x,
                y: knifePos.y,
                moved: false,
              });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCutCord015?.('player');
              }
            }}
            style={{
              left: `${knifePos.x}%`,
              top: `${knifePos.y}%`,
              transform: `translate(-50%, -50%) rotate(${drag015?.kind === 'knife' ? -24 : -8}deg) scale(${drag015?.kind === 'knife' ? 1.08 : 1})`,
            }}
            className="pointer-events-auto absolute h-[58px] w-[142px] cursor-grab transition-[left,top,transform] duration-200 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
          >
            <span className="pointer-events-none absolute inset-x-4 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]" />
            <img
              src={ASSETS.facaLimpa015}
              alt="Faca pequena e limpa"
              className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]"
              draggable={false}
            />
          </button>
        )}
      </div>
    );
  }

  // =========================================================================
  // 016 — A LUZ QUE DESCE (Table lantern -> Real subterranean cellar descent!)
  // =========================================================================
  if (episodeId === '016') {
    const enc = world.encounter016;
    const inCellar = (enc.descentView ?? 'table') === 'cellar_steps';

    const updateLanternFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enc.lanternLit) return;
      const pos = toContainerPercent(containerRef.current, e.clientX, e.clientY);
      if (!pos) return;
      onMoveLanternBeam016?.(pos.x, pos.y);
    };

    if (!inCellar) {
      return (
        <div className="pointer-events-none absolute inset-0 z-[26] select-none">
          {/* Physical brass oil lantern resting on the oak table */}
          <button
            type="button"
            data-testid="cup016-lantern"
            aria-label={enc.lanternLit ? 'Lampião aceso em chama baixa' : 'Acender o lampião de latão'}
            onClick={() => {
              if (!enc.lanternLit) onLightLantern016?.();
              else onSetCellarDescentView016?.('cellar_steps');
            }}
            className="pointer-events-auto group absolute left-[46%] top-[61%] h-[134px] w-[102px] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-300 hover:scale-[1.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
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
              src={ASSETS.lamparina016}
              alt="Lampião de latão"
              className={`pointer-events-none relative h-full w-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.88)] transition duration-500 ${
                enc.lanternLit ? 'brightness-110' : 'brightness-[0.55] saturate-[0.65]'
              }`}
              draggable={false}
            />
          </button>

          {/* Once lit, ajar cellar door threshold beckons the descent */}
          {enc.lanternLit && (
            <button
              type="button"
              data-testid="cup016-enter-cellar"
              onClick={() => onSetCellarDescentView016?.('cellar_steps')}
              className="pointer-events-auto absolute right-[13%] top-[34%] rounded-md border border-amber-200/35 bg-[#120d09]/82 px-3.5 py-2 text-left shadow-[0_14px_28px_rgba(0,0,0,0.85)] backdrop-blur-[2px] transition hover:border-amber-200/65"
            >
              <span className="block text-[9px] uppercase tracking-[0.22em] text-amber-200/80">
                Porta do porão
              </span>
              <span className="font-serif text-xs text-stone-100">
                Descer os primeiros degraus
              </span>
            </button>
          )}
        </div>
      );
    }

    // FULL-SCENE SUBTERRANEAN CELLAR DESCENT (porao_degraus_016.webp + radial lantern light mask)
    return (
      <div
        ref={containerRef}
        data-testid="cup016-cellar-panel"
        onPointerDown={(e) => {
          if (!enc.lanternLit) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDraggingLantern016(e.pointerId);
          updateLanternFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (draggingLantern016 !== e.pointerId) return;
          updateLanternFromPointer(e);
        }}
        onPointerUp={(e) => {
          if (draggingLantern016 === e.pointerId) setDraggingLantern016(null);
        }}
        onPointerCancel={(e) => {
          if (draggingLantern016 === e.pointerId) setDraggingLantern016(null);
        }}
        className="pointer-events-auto absolute inset-0 z-[26] cursor-none select-none overflow-hidden bg-[#060504]"
      >
        {/* Full subterranean stone stairs & right-wall wooden shelf painting */}
        <img
          src={ASSETS.poraoDegraus016}
          alt="Degraus úmidos de pedra do porão e prateleira de madeira na parede"
          className="pointer-events-none h-full w-full object-cover object-center"
          draggable={false}
        />

        {/* Interactive damp stone steps observation target */}
        <button
          type="button"
          data-testid="cup016-stone-step"
          aria-label="Primeiro degrau de pedra úmida"
          onClick={(e) => {
            e.stopPropagation();
            onMoveLanternBeam016?.(34, 66);
          }}
          className="pointer-events-auto absolute left-[22%] top-[58%] h-[160px] w-[28%] cursor-pointer bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/45"
        />

        {/* Physical graphic objects resting on the right-wall wooden shelf — emerge ONLY under lantern light */}
        <div
          data-testid="cup016-cellar-shelf"
          className="pointer-events-none absolute inset-0"
        >
          {SHELF_016_META.map((item) => {
            const pos = SHELF_ITEM_POSITIONS_016[item.id];
            const lit = isShelfItemIlluminated016(enc, item.id);
            const seen = enc.inspectedShelfItems.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`cup016-shelf-${item.id}`}
                aria-label={item.label}
                onClick={(e) => {
                  e.stopPropagation();
                  onInspectShelfItem016?.(item.id);
                }}
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                  transform: 'translate(-50%, -50%)',
                  opacity: lit ? 0.96 : 0.14,
                }}
                className="pointer-events-auto absolute flex h-[64px] w-[64px] cursor-pointer items-center justify-center transition-opacity duration-500 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-200/70"
              >
                {item.id === 'frasco_medo' && (
                  <img
                    src={ASSETS.frascoEscuroAberto003}
                    alt={item.label}
                    className="h-[58px] w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
                    draggable={false}
                  />
                )}
                {item.id === 'pano_manchado' && (
                  <img
                    src={ASSETS.panoSprite}
                    alt={item.label}
                    className="h-[46px] w-auto object-contain brightness-[0.72] sepia-[0.35] drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
                    draggable={false}
                  />
                )}
                {item.id === 'faca_limpa' && (
                  <img
                    src={ASSETS.facaLimpa015}
                    alt={item.label}
                    className="h-[34px] w-[62px] object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
                    draggable={false}
                  />
                )}
                {item.id === 'guardanapo_nao' && (
                  <div className="flex h-[34px] w-[52px] rotate-[-4deg] items-center justify-center rounded-[2px] border border-[#bcae97]/40 bg-[#d8cebc] shadow-lg">
                    <span className="font-serif text-[11px] italic text-[#231b15]">Não</span>
                  </div>
                )}
                {seen && lit && (
                  <span className="pointer-events-none absolute -bottom-3 whitespace-nowrap rounded bg-[#140e09]/85 px-1.5 py-0.5 text-[9px] text-amber-100/90">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Short-range honest lantern chiaroscuro darkness veil (reveals ONLY the warm circle around the lamp) */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle 225px at ${enc.lanternX}% ${enc.lanternY}%, rgba(235,176,92,0.12) 0%, rgba(12,9,6,0.34) 46%, rgba(5,4,3,0.93) 100%)`,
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
          className="pointer-events-none absolute h-[116px] w-auto object-contain drop-shadow-[0_0_28px_rgba(232,168,78,0.45)]"
          draggable={false}
        />

        {/* Return upstairs to table control (positioned inside safe 1440px viewport inset) */}
        <button
          type="button"
          data-testid="cup016-return-table-btn"
          onClick={(e) => {
            e.stopPropagation();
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
  // 017 — ANTES DA ORDEM (Painted Portal I tabletop vestiges, shifted adult chair & immobile Small Chair)
  // =========================================================================
  const enc17 = world.encounter017;
  const adultChairShift = enc17.adultChairOffsetX ?? (enc17.bodeShiftedAdultChair ? 22 : 0);

  const handle017Move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag017 || e.pointerId !== drag017.pointerId || !table017Ref.current) return;
    const pos = toContainerPercent(table017Ref.current, e.clientX, e.clientY);
    if (!pos) return;
    setDrag017((prev) => (prev ? { ...prev, moved: true } : null));
    onMoveTableObject017?.(drag017.objId, pos.x, pos.y);
  };

  const finish017Drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag017 || e.pointerId !== drag017.pointerId) return;
    const cur = drag017;
    setDrag017(null);
    if (!cur.moved && cur.objId === 'xicara_marcada') {
      onRotateMarkedCup017?.();
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[26] select-none">
      {/* Subtle feathered ajar doorway shadow behind the adult empty chair (no hard cutout box) */}
      <div
        className="pointer-events-none absolute left-[13%] top-[30%] h-[196px] w-[108px] overflow-hidden opacity-75"
        style={{
          maskImage:
            'radial-gradient(ellipse 84% 88% at 50% 52%, black 52%, transparent 100%)',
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

      {/* Empty adult chair — shifts visibly once when Bode intervenes */}
      <img
        src={ASSETS.cadeiraAdulta004}
        alt="Cadeira adulta vazia"
        style={{
          transform: `translate(${adultChairShift}px, 0px)`,
        }}
        className="pointer-events-none absolute left-[15%] top-[34%] h-[230px] w-auto opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.88)] transition-transform duration-700"
        draggable={false}
      />

      {/* Immobile Small Chair (Cadeira Pequena) grounded at floor level facing the back wall */}
      <button
        type="button"
        data-testid="cup017-cadeira-pequena"
        aria-label="Cadeira Pequena imóvel voltada para a parede"
        onClick={() => onInspectSmallChair017?.()}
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

      {/* Transparent oak tabletop plane holding the 6 accumulated Portal I graphic objects — ZERO box frame, ZERO score */}
      <div
        ref={table017Ref}
        data-testid="cup017-table-board"
        onPointerMove={handle017Move}
        onPointerUp={finish017Drag}
        onPointerCancel={finish017Drag}
        className="pointer-events-auto absolute bottom-[15%] left-[10%] right-[10%] h-[32%]"
      >
        {/* Subtle rotate button strictly when hovering/focusing near marked cup if not rotated yet */}
        <button
          type="button"
          data-testid="cup017-marked-cup"
          aria-label={
            enc17.markedCupRotated
              ? 'Xícara marcada com a lasca visível'
              : 'Girar a xícara marcada para ver a lasca'
          }
          onClick={() => onRotateMarkedCup017?.()}
          style={{
            left: `${enc17.objectPositions.xicara_marcada.x}%`,
            top: `${Math.max(10, enc17.objectPositions.xicara_marcada.y - 24)}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-auto absolute z-20 rounded border border-amber-200/30 bg-[#140e0a]/80 px-2 py-0.5 text-[10px] text-amber-100/90 opacity-85 transition hover:border-amber-200/65 hover:opacity-100"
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
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag017({ objId, pointerId: e.pointerId, moved: false });
              }}
              onKeyDown={(e) => {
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
              className="pointer-events-auto absolute cursor-grab transition-transform duration-150 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
            >
              {objId === 'xicara_marcada' && (
                <div className="relative h-[82px] w-[82px]">
                  <span className="pointer-events-none absolute inset-x-2 bottom-0 h-3 rounded-full bg-black/75 blur-[5px]" />
                  <img
                    src={ASSETS.xicara014Marcada}
                    alt="Xícara marcada"
                    style={{
                      transform: enc17.markedCupRotated ? 'scaleX(-1)' : 'scaleX(1)',
                    }}
                    className="pointer-events-none relative h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] transition-transform duration-500"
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
