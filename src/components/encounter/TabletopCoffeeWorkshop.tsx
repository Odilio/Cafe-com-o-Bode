import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Hand, RotateCw, Save, Sparkles, Trash2, X } from 'lucide-react';
import { ASSETS } from '../../game/assets';
import { NEXT_STAGE_ASSETS } from '../../game/nextStageAssets';
import { cafeAudio } from '../../game/audio';
import {
  BodeCupOfferingResult,
  COFFEE_AROMA_LABELS,
  COFFEE_GRAIN_LABELS,
  COFFEE_VESSEL_LABELS,
  CoffeeVesselChoice,
  ConserveCoffeeRecipeResult,
  describeGrindLevel,
  describeHeatLevel,
  getTabletopWorkshopState,
  isGroundBatchCompatibleWithSelection,
  isWorkshopBrewActive,
  REQUIRED_BREW_DOSE_GRAMS,
  resolveWorkshopGroundBatch,
} from '../../game/coffeeWorkshop';
import {
  getSpoonTipPoint,
  resolveSpoonUtensilContact,
  SpoonUtensilZone,
} from '../../game/workshopUtensilGeometry';
import { resolveSpoonBowlGeometry } from '../../game/materialArtSpec';
import { CoffeeAromaId, CoffeeGrainId, WorldState } from '../../game/types';

export interface TabletopCoffeeWorkshopProps {
  world: WorldState;
  compact?: boolean;
  onClose?: () => void;
  onSelectGrain: (grain: CoffeeGrainId) => void;
  onCrankGrinder: (mode: 'finer' | 'coarser' | 'turn') => void;
  onClearGroundBatch?: () => void;
  onSelectVessel: (vessel: CoffeeVesselChoice) => void;
  onSetAroma: (aroma: CoffeeAromaId, infused: boolean) => void;
  onPourKettle: () => void;
  onRefillKettleWater?: () => void;
  onAddSugar: () => void;
  onStirCup: () => void;
  onConserveRecipe: (name?: string, note?: string) => ConserveCoffeeRecipeResult;
  onOfferCupToBode: () => BodeCupOfferingResult;
  onManipulatingChange?: (active: boolean) => void;
}

const GRAINS: CoffeeGrainId[] = ['cinza_antiga', 'meia_noite', 'orvalho_vidro', 'raiz_funda'];
const AROMAS: CoffeeAromaId[] = ['cedro_fumaca', 'cardamomo', 'laranja_queimada', 'musgo_doce'];
const VESSELS: CoffeeVesselChoice[] = [
  'porcelana_branca',
  'porcelana_trincada',
  'vidro_espesso',
  'barro_escuro',
];

/**
 * Shared tactile Tabletop Coffee Workshop (§3, §7, §8).
 *
 * - Antique oak-and-brass grinder body (`NEXT_STAGE_ASSETS.coffeeGrinderBody`) with
 *   the rotating brass crank (`grinder-crank-arm`) mounted directly onto the exposed spindle.
 * - Explicit ground-batch tracking showing the grain & fineness already ground in the funnel,
 *   with conscious empty/discard control when switching grain or fineness.
 * - Exact 2D rim-opening hitboxes for the sugar bowl and ceramic cup evaluated against the
 *   silver spoon's real working tip (`workshopUtensilGeometry.ts`).
 */
export const TabletopCoffeeWorkshop: React.FC<TabletopCoffeeWorkshopProps> = ({
  world,
  compact = false,
  onClose,
  onSelectGrain,
  onCrankGrinder,
  onClearGroundBatch,
  onSelectVessel,
  onSetAroma,
  onPourKettle,
  onRefillKettleWater,
  onAddSugar,
  onStirCup,
  onConserveRecipe,
  onOfferCupToBode,
  onManipulatingChange,
}) => {
  const ws = getTabletopWorkshopState(world);
  const groundBatch = resolveWorkshopGroundBatch(ws);
  const batchCompatible = isGroundBatchCompatibleWithSelection(ws);
  const cup = world.tableObjects.xicara;
  const bule = world.tableObjects.bule;
  const kettleHasWater = bule.fill > 0.005 && bule.kettleContent?.kind === 'water';
  const kettleContentLabel =
    bule.fill <= 0.005
      ? 'vazio'
      : bule.kettleContent?.kind === 'water'
        ? 'água quente'
        : bule.kettleContent?.kind === 'authorial_coffee'
          ? 'café autoral pronto'
          : 'café da cafeteria';
  const serviceActive = Boolean(world.bodeCoffeeService?.active);

  const [recipeName, setRecipeName] = useState(ws.recipeName || '');
  const [recipeNote, setRecipeNote] = useState(ws.tastingNote || '');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [ingredientsExpanded, setIngredientsExpanded] = useState<boolean>(!compact);
  const [recipeFormExpanded, setRecipeFormExpanded] = useState<boolean>(!compact);

  useEffect(() => {
    setRecipeName(ws.recipeName || '');
    setRecipeNote(ws.tastingNote || '');
  }, [ws.recipeName, ws.tastingNote]);

  useEffect(() => {
    return () => {
      onManipulatingChange?.(false);
    };
  }, [onManipulatingChange]);

  // Interactive brass grinder crank mounted over the antique grinder's exposed spindle (§8)
  const crankRef = useRef<HTMLDivElement | null>(null);
  const crankProgressDegRef = useRef<number>(0);
  const crankDragRef = useRef<{
    pointerId: number;
    lastAngleDeg: number;
  } | null>(null);
  const [crankAngleDeg, setCrankAngleDeg] = useState(0);
  const [crankProgressDeg, setCrankProgressDeg] = useState(0);
  const [isCranking, setIsCranking] = useState(false);

  // Interactive spoon & 2D vessel rim opening refs (§7)
  const utensilsRef = useRef<HTMLDivElement | null>(null);
  const sugarBowlGraphicRef = useRef<HTMLDivElement | null>(null);
  const cupGraphicRef = useRef<HTMLDivElement | null>(null);
  const spoonLoadedRef = useRef<boolean>(false);
  const spoonDragRef = useRef<{
    pointerId: number;
    stirTravelPx: number;
    wasInsideCup: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);
  const [spoonPos, setSpoonPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.54 });
  const [spoonLoadedSugar, setSpoonLoadedSugar] = useState(false);
  const [isDraggingSpoon, setIsDraggingSpoon] = useState(false);
  const [activeSpoonZone, setActiveSpoonZone] = useState<SpoonUtensilZone>('none');

  const setSpoonLoaded = (loaded: boolean) => {
    spoonLoadedRef.current = loaded;
    setSpoonLoadedSugar(loaded);
  };

  const evaluateSpoonZoneAtNormalizedPos = (
    nx: number,
    ny: number,
    dragging: boolean
  ): SpoonUtensilZone => {
    const surfaceRect = utensilsRef.current?.getBoundingClientRect();
    if (!surfaceRect || surfaceRect.width <= 0 || surfaceRect.height <= 0) {
      return 'none';
    }
    const spoonCenter = {
      x: surfaceRect.left + nx * surfaceRect.width,
      y: surfaceRect.top + ny * surfaceRect.height,
    };
    const spoonTip = getSpoonTipPoint({
      spoonCenter,
      spoonWidthPx: 80,
      spoonHeightPx: 40,
      rotationDeg: dragging ? -22 : -12,
      scale: dragging ? 1.08 : 1,
    });
    const sugarRect = sugarBowlGraphicRef.current?.getBoundingClientRect() ?? null;
    const cupRect = cupGraphicRef.current?.getBoundingClientRect() ?? null;
    return resolveSpoonUtensilContact({
      spoonTip,
      sugarBowlGraphicRect: sugarRect,
      cupGraphicRect: cupRect,
    });
  };

  const triggerGrindTurn = () => {
    if (!batchCompatible && groundBatch) {
      cafeAudio.playMaterialTouch('ceramic');
      setFeedback({
        tone: 'warn',
        text: `O funil já tem ${groundBatch.grams} g de ${COFFEE_GRAIN_LABELS[groundBatch.grain].split(' (')[0]} (${describeGrindLevel(groundBatch.grindFineness)}). Use este lote ou esvazie o funil antes de moer outro grão.`,
      });
      onCrankGrinder('turn');
      return false;
    }
    cafeAudio.playHandGrinder();
    onCrankGrinder('turn');
    return true;
  };

  const handleCrankPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (serviceActive) return;
    const rect = crankRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.stopPropagation();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    crankDragRef.current = {
      pointerId: e.pointerId,
      lastAngleDeg: angleDeg,
    };
    setIsCranking(true);
    onManipulatingChange?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture support
    }
  };

  const handleCrankPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = crankDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = crankRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    if (dist < 6) return;

    const nextAngleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    let delta = nextAngleDeg - drag.lastAngleDeg;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) < 0.25) return;

    drag.lastAngleDeg = nextAngleDeg;
    let nextProgress = crankProgressDegRef.current + delta;
    if (nextProgress < 0) nextProgress = 0;

    let turnsCompleted = 0;
    while (nextProgress >= 360) {
      nextProgress -= 360;
      turnsCompleted += 1;
    }

    crankProgressDegRef.current = nextProgress;
    setCrankProgressDeg(nextProgress);
    setCrankAngleDeg((prev) => prev + delta);

    if (turnsCompleted > 0) {
      for (let i = 0; i < turnsCompleted; i += 1) {
        const ok = triggerGrindTurn();
        if (!ok) break;
      }
    }
  };

  const endCrankDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    const drag = crankDragRef.current;
    if (!drag) return;
    if (e && drag.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    crankDragRef.current = null;
    setIsCranking(false);
    onManipulatingChange?.(false);
  };

  const handleSpoonPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (serviceActive) return;
    e.stopPropagation();
    const rect = utensilsRef.current?.getBoundingClientRect();
    const startNx =
      rect && rect.width > 0
        ? Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width))
        : spoonPos.x;
    const startNy =
      rect && rect.height > 0
        ? Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / rect.height))
        : spoonPos.y;
    const startZone = evaluateSpoonZoneAtNormalizedPos(startNx, startNy, true);
    setActiveSpoonZone(startZone);

    spoonDragRef.current = {
      pointerId: e.pointerId,
      stirTravelPx: 0,
      wasInsideCup: startZone === 'cup',
      lastX: e.clientX,
      lastY: e.clientY,
    };
    setIsDraggingSpoon(true);
    onManipulatingChange?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleSpoonPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = spoonDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = utensilsRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / rect.height));
    const moveDist = Math.hypot(e.clientX - drag.lastX, e.clientY - drag.lastY);
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    setSpoonPos({ x: nx, y: ny });

    // §7: Evaluate exact 2D rim opening contact against the spoon's working tip
    const zone = evaluateSpoonZoneAtNormalizedPos(nx, ny, true);
    setActiveSpoonZone(zone);

    if (zone === 'sugar_bowl') {
      drag.wasInsideCup = false;
      drag.stirTravelPx = 0;
      if (!spoonLoadedRef.current) {
        setSpoonLoaded(true);
        cafeAudio.playMaterialTouch('silver');
        setFeedback({
          tone: 'ok',
          text: 'Colher carregada com açúcar. Leve a ponta até a boca da xícara para adoçar.',
        });
      }
      return;
    }

    if (zone !== 'cup') {
      // Outside both real 2D openings (including above/below at matching X): zero scoop, zero deposit, zero stir
      drag.wasInsideCup = false;
      drag.stirTravelPx = 0;
      return;
    }

    // Entering the cup rim opening from outside NEVER counts approach travel as stirring
    if (!drag.wasInsideCup) {
      drag.wasInsideCup = true;
      drag.stirTravelPx = 0;
      if (spoonLoadedRef.current) {
        setSpoonLoaded(false);
        cafeAudio.playMaterialTouch('silver');
        onAddSugar();
        setFeedback({ tone: 'ok', text: 'Açúcar depositado na xícara.' });
      }
      return;
    }

    // Already inside the cup rim opening: deposit if still loaded, otherwise accumulate genuine movement
    if (spoonLoadedRef.current) {
      setSpoonLoaded(false);
      cafeAudio.playMaterialTouch('silver');
      onAddSugar();
      setFeedback({ tone: 'ok', text: 'Açúcar depositado na xícara.' });
      drag.stirTravelPx = 0;
    } else if (cup.fill > 0.02 && moveDist > 0.1) {
      drag.stirTravelPx += moveDist;
      if (drag.stirTravelPx >= 44) {
        drag.stirTravelPx -= 44;
        cafeAudio.playSpoonStir();
        onStirCup();
        setFeedback({ tone: 'ok', text: 'Café mexido com a colher de prata.' });
      }
    }
  };

  const endSpoonDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    const drag = spoonDragRef.current;
    if (!drag) return;
    if (e && drag.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    spoonDragRef.current = null;
    setIsDraggingSpoon(false);
    setActiveSpoonZone('none');
    onManipulatingChange?.(false);
  };

  const handleConserve = () => {
    const res = onConserveRecipe(recipeName, recipeNote);
    if (!res.ok || !res.drink) {
      cafeAudio.playMaterialTouch('ceramic');
      setFeedback({
        tone: 'warn',
        text:
          res.reason ??
          'A xícara está vazia. Prepare o café antes de conservar a receita.',
      });
      return;
    }
    cafeAudio.playPaperFold();
    setFeedback({
      tone: 'ok',
      text: `Receita “${res.drink.name}” conservada no Caderno do Porão sem alterar a xícara atual.`,
    });
  };

  const handleOffer = () => {
    const res = onOfferCupToBode();
    if (!res.accepted) {
      cafeAudio.playMaterialTouch('ceramic');
      setFeedback({ tone: 'warn', text: res.reaction });
      return;
    }
    setFeedback({
      tone: 'ok',
      text: 'Xícara entregue ao Bode — acompanhe ele receber e provar o gole na cena.',
    });
  };

  const currentDrinkLabel =
    cup.fill <= 0.02
      ? 'Xícara vazia'
      : world.currentDrink && world.currentDrink.origin !== 'narrative_bode'
        ? `${COFFEE_GRAIN_LABELS[world.currentDrink.grain].split(' (')[0]} · ${Math.round(
            cup.fill * 100
          )}% · ${describeHeatLevel(cup.heat).toLowerCase()}`
        : `Café servido · ${Math.round(cup.fill * 100)}% · ${describeHeatLevel(cup.heat).toLowerCase()}`;

  return (
    <aside
      data-testid="coffee-workshop-panel"
      onPointerDown={(e) => e.stopPropagation()}
      className={
        compact
          ? 'w-full max-w-full min-w-0 bg-transparent text-[#EAE0D0]'
          : 'w-[min(92vw,390px)] max-h-[80vh] overflow-y-auto nigredo-scroll rounded-sm bg-[#16120F]/95 border border-[#B17D43]/45 shadow-[0_20px_54px_rgba(0,0,0,0.88)] backdrop-blur-md text-[#EAE0D0]'
      }
    >
      {/* Visual header referencing coffee_workshop_table asset */}
      <div className="relative h-24 overflow-hidden border-b border-[#B17D43]/28">
        <img
          src={NEXT_STAGE_ASSETS.coffeeWorkshopTable}
          alt="Utensílios artesanais de café sobre a mesa de carvalho"
          className="w-full h-full object-cover opacity-55 select-none pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#16120F] via-[#16120F]/45 to-transparent" />
        <div className="absolute inset-x-3 bottom-2 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#D8B579]">
              Oficina na Mesa
            </p>
            <h3 className="font-display text-base sm:text-lg text-[#F4E7CF] leading-tight">
              Grãos, Moedor e Serviço Real
            </h3>
          </div>
          {onClose && (
            <button
              type="button"
              data-testid="close-coffee-workshop-btn"
              onClick={onClose}
              aria-label="Fechar oficina de café"
              className="p-1 text-[#C8B89E] hover:text-[#F4E7CF] bg-[#1D1713]/85 border border-[#B17D43]/30 rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className={`${compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'} text-xs min-w-0`}>
        {/* Live Cup Status vs Next Brew clarity */}
        <div
          data-testid="workshop-cup-status"
          className="p-2.5 rounded-sm bg-[#1E1813] border border-[#B17D43]/30 space-y-1 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
            <span className="text-[#D8B579] font-medium">Na xícara agora</span>
            <span className="text-[#EAE0D0] text-right">{currentDrinkLabel}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#BFB098]">
            <span>
              Bule: {Math.round(bule.fill * 100)}% ({kettleContentLabel} · {describeHeatLevel(bule.heat).toLowerCase()})
            </span>
            <span>
              Açúcar: {cup.sugarScoops ?? 0} {cup.stirred ? '· mexido' : '· no fundo'}
            </span>
          </div>
          {onRefillKettleWater && (!kettleHasWater || bule.fill < 0.25) && (
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#B17D43]/18">
              <span className="text-[10px] text-[#D7B889]">
                {!kettleHasWater
                  ? 'A infusão manual requer água quente no bule.'
                  : 'Pouca água restante no bule.'}
              </span>
              <button
                type="button"
                data-testid="workshop-refill-water-btn"
                disabled={serviceActive}
                onClick={() => {
                  cafeAudio.playPour();
                  onRefillKettleWater();
                  setFeedback({
                    tone: 'ok',
                    text: 'Bule cheio com água quente fumegante para o preparo.',
                  });
                }}
                className="shrink-0 px-2 py-0.5 text-[10px] font-medium bg-[#2C2116] hover:bg-[#3B2B1C] border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer disabled:opacity-45"
              >
                Encher com água quente
              </button>
            </div>
          )}
        </div>

        {/* §8 Integrated Antique Brass & Oak Grinder Body + Aligned Rotating Crank */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#D8B579]">
              Moedor de latão (próximo preparo)
            </span>
            <span
              data-testid="grinder-dose-readout"
              className={`text-[11px] shrink-0 tabular-nums ${
                (ws.groundCoffeeGrams ?? 0) < REQUIRED_BREW_DOSE_GRAMS
                  ? 'text-[#E8B27A]'
                  : 'text-[#F1E2C6]'
              }`}
            >
              {ws.groundCoffeeGrams ?? 0} g · {ws.grindTurns} voltas
            </span>
          </div>

          <div className="flex items-start gap-2.5 min-w-0">
            {/* Antique grinder body photo with interactive brass crank mounted onto its exposed spindle */}
            <div className="relative w-[124px] h-[138px] shrink-0 rounded-sm overflow-hidden border border-[#B17D43]/42 bg-[#120D09] shadow-[0_10px_24px_rgba(0,0,0,0.8)] select-none">
              <img
                src={NEXT_STAGE_ASSETS.coffeeGrinderBody}
                alt="Corpo do moedor antigo de carvalho e latão"
                data-testid="grinder-body-image"
                draggable={false}
                className="absolute left-0 top-[14px] w-[124px] h-[124px] object-cover pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0E0A07]/60 via-transparent to-[#0B0705]/45"
              />

              {/* Rotating crank interactive overlay centered exactly on the grinder's vertical brass spindle */}
              <div
                ref={crankRef}
                role="slider"
                tabIndex={0}
                aria-label="Manivela do moedor de café — arraste em sentido horário para moer"
                aria-valuemin={0}
                aria-valuemax={48}
                aria-valuenow={ws.groundCoffeeGrams ?? 0}
                data-testid="grinder-crank-interactive"
                data-crank-angle={Math.round(crankAngleDeg)}
                data-crank-progress={Math.round(crankProgressDeg)}
                onPointerDown={handleCrankPointerDown}
                onPointerMove={handleCrankPointerMove}
                onPointerUp={endCrankDrag}
                onPointerCancel={endCrankDrag}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (triggerGrindTurn()) {
                      setCrankAngleDeg((a) => a + 360);
                    }
                  }
                }}
                style={{
                  left: '63px',
                  top: '57px',
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute w-[86px] h-[86px] touch-none select-none flex items-center justify-center rounded-full focus-visible:outline-1 focus-visible:outline-[#E3C184] ${
                  isCranking ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                title="Arraste em sentido horário para girar a manivela sobre o eixo do moedor (1 volta = +4 g)"
              >
                <svg viewBox="0 0 84 84" className="w-full h-full pointer-events-none overflow-visible">
                  <defs>
                    <linearGradient id="forgedBrassArm" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#9E7438" />
                      <stop offset="48%" stopColor="#E6C687" />
                      <stop offset="100%" stopColor="#8F652D" />
                    </linearGradient>
                    <radialGradient id="walnutHandleKnob" cx="35%" cy="32%" r="68%">
                      <stop offset="0%" stopColor="#9B6235" />
                      <stop offset="55%" stopColor="#562E15" />
                      <stop offset="100%" stopColor="#261207" />
                    </radialGradient>
                    <filter id="crankDropShadow" x="-25%" y="-25%" width="150%" height="150%">
                      <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#070402" floodOpacity="0.82" />
                    </filter>
                  </defs>

                  {/* Hairline clockwise turn feedback arc — visible only while turning */}
                  {crankProgressDeg > 2 && (
                    <circle
                      cx="42"
                      cy="42"
                      r="33"
                      fill="none"
                      stroke="#E5C487"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 33}`}
                      strokeDashoffset={`${2 * Math.PI * 33 * (1 - Math.min(1, crankProgressDeg / 360))}`}
                      transform="rotate(-90 42 42)"
                      opacity="0.62"
                    />
                  )}

                  {/* Forged S-curved brass crank arm + spindle hex nut + turned walnut handle */}
                  <g
                    data-testid="grinder-crank-arm"
                    filter="url(#crankDropShadow)"
                    style={{
                      transformOrigin: '42px 42px',
                      transform: `rotate(${crankAngleDeg}deg)`,
                    }}
                  >
                    {/* Arm underside shadow rim */}
                    <path
                      d="M 42 42 C 51 39, 59 45, 72 42"
                      fill="none"
                      stroke="#3E2710"
                      strokeWidth="7.4"
                      strokeLinecap="round"
                    />
                    {/* Forged brass arm */}
                    <path
                      d="M 42 42 C 51 39, 59 45, 72 42"
                      fill="none"
                      stroke="url(#forgedBrassArm)"
                      strokeWidth="4.4"
                      strokeLinecap="round"
                    />
                    {/* Central brass spindle collar + hex cap nut */}
                    <circle cx="42" cy="42" r="7.2" fill="#8C6229" stroke="#2D1B0B" strokeWidth="1.4" />
                    <polygon
                      points="42,36.6 46.7,39.3 46.7,44.7 42,47.4 37.3,44.7 37.3,39.3"
                      fill="#DFBC7B"
                      stroke="#4E3415"
                      strokeWidth="1.1"
                    />
                    <circle cx="42" cy="42" r="2.2" fill="#3B240E" />
                    {/* Turned dark walnut vertical handle knob */}
                    <circle cx="72" cy="42" r="7.6" fill="url(#walnutHandleKnob)" stroke="#D9B472" strokeWidth="1.35" />
                    <circle cx="70.4" cy="40.2" r="1.9" fill="#C48B58" opacity="0.55" />
                  </g>
                </svg>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 min-w-0">
              <p className="text-[11px] text-[#CFC0A8]">
                Ajuste:{' '}
                <strong className="text-[#F4E7CF]">
                  {describeGrindLevel(ws.grindFineness)} ({ws.grindFineness}%)
                </strong>
              </p>

              {/* §3 Ground batch identity readout */}
              <p
                data-testid="grinder-batch-status"
                className="text-[10.5px] leading-snug text-[#D7C4A3]"
              >
                {groundBatch ? (
                  <>
                    No funil:{' '}
                    <strong className="text-[#F5E8D1]">
                      {groundBatch.grams} g · {COFFEE_GRAIN_LABELS[groundBatch.grain].split(' (')[0]}
                    </strong>{' '}
                    ({describeGrindLevel(groundBatch.grindFineness)}, {groundBatch.grindFineness}%)
                  </>
                ) : (
                  <>Funil vazio · mínimo {REQUIRED_BREW_DOSE_GRAMS} g para novo preparo.</>
                )}
              </p>

              {groundBatch && !batchCompatible && (
                <div
                  data-testid="grinder-batch-mismatch"
                  className="p-2 rounded-sm bg-[#2A1D13] border border-[#C9864B]/50 text-[10px] text-[#F1D5B6] space-y-1.5"
                >
                  <p className="leading-snug">
                    O pó já moído conserva o grão/moagem anterior. Despeje para usar este lote ou esvazie o funil para moer a nova seleção.
                  </p>
                  {onClearGroundBatch && (
                    <button
                      type="button"
                      data-testid="grinder-clear-batch-btn"
                      onClick={() => {
                        cafeAudio.playMaterialTouch('ceramic');
                        onClearGroundBatch();
                        setFeedback({
                          tone: 'ok',
                          text: 'Funil esvaziado — agora você pode moer o grão e a moagem selecionados.',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] bg-[#3B2616] hover:bg-[#4D321C] border border-[#E3B577]/50 text-[#F7E6CA] rounded-sm cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Esvaziar funil
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="grinder-coarser-btn"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('brass_glass');
                    onCrankGrinder('coarser');
                  }}
                  className="px-2 py-1 text-[11px] bg-[#241D17] hover:bg-[#31261D] border border-[#B17D43]/35 rounded-sm cursor-pointer"
                >
                  Mais grosso
                </button>
                <button
                  type="button"
                  data-testid="grinder-finer-btn"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('brass_glass');
                    onCrankGrinder('finer');
                  }}
                  className="px-2 py-1 text-[11px] bg-[#241D17] hover:bg-[#31261D] border border-[#B17D43]/35 rounded-sm cursor-pointer"
                >
                  Mais fino
                </button>
                <button
                  type="button"
                  data-testid="grinder-turn-btn"
                  onClick={() => {
                    if (triggerGrindTurn()) {
                      setCrankAngleDeg((a) => a + 360);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#2D2218] hover:bg-[#3C2D1F] border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Moer (+4 g)
                </button>
                {groundBatch && batchCompatible && onClearGroundBatch && (
                  <button
                    type="button"
                    data-testid="grinder-clear-batch-btn"
                    onClick={() => {
                      cafeAudio.playMaterialTouch('ceramic');
                      onClearGroundBatch();
                      setFeedback({ tone: 'ok', text: 'Funil esvaziado.' });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] bg-[#1F1813] hover:bg-[#2B211A] border border-[#B17D43]/30 text-[#CBB89A] rounded-sm cursor-pointer"
                    title="Descartar pó atual do funil"
                  >
                    <Trash2 className="w-3 h-3" />
                    Esvaziar
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Next-Brew Grain, Aroma & Vessel (collapsed behind a discreet toggle during main-scene play) */}
        <div className="rounded-sm bg-[#1B1612] border border-[#B17D43]/24 p-2 space-y-2">
          <button
            type="button"
            data-testid="workshop-toggle-ingredients-btn"
            aria-expanded={ingredientsExpanded}
            onClick={() => setIngredientsExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left text-[10.5px] uppercase tracking-[0.13em] text-[#D8B579] hover:text-[#F4E7CF] cursor-pointer"
          >
            <span>
              Grão, aroma e recipiente · {COFFEE_GRAIN_LABELS[ws.grain].split(' (')[0]}
            </span>
            <span className="text-[10px] normal-case tracking-normal text-[#B9A587]">
              {ingredientsExpanded ? 'Recolher' : 'Ajustar'}
            </span>
          </button>

          {ingredientsExpanded && (
            <div className="space-y-2 pt-1 border-t border-[#B17D43]/20">
              <p className="text-[10px] text-[#B9A587]">
                Ingredientes do próximo preparo (não alteram o café já servido)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {GRAINS.map((grain) => {
                  const active = ws.grain === grain;
                  return (
                    <button
                      key={grain}
                      type="button"
                      data-testid={`workshop-grain-${grain}`}
                      onClick={() => {
                        cafeAudio.playMaterialTouch('ceramic');
                        onSelectGrain(grain);
                      }}
                      className={`px-2 py-1.5 text-left text-[11px] rounded-sm border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#2E2216] border-[#E3C184] text-[#F5E8D1]'
                          : 'bg-[#1D1814] border-[#B17D43]/24 text-[#C6B79F] hover:border-[#B17D43]/50'
                      }`}
                    >
                      {COFFEE_GRAIN_LABELS[grain].split(' (')[0]}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {AROMAS.map((aroma) => {
                  const active = ws.aroma === aroma && ws.aromaInfusion;
                  return (
                    <button
                      key={aroma}
                      type="button"
                      data-testid={`workshop-aroma-${aroma}`}
                      onClick={() => {
                        cafeAudio.playMaterialTouch('paper');
                        onSetAroma(aroma, !active);
                      }}
                      className={`px-2 py-1 text-[11px] rounded-sm border cursor-pointer ${
                        active
                          ? 'bg-[#2E2216] border-[#E3C184] text-[#F5E8D1]'
                          : 'bg-[#1D1814] border-[#B17D43]/24 text-[#C6B79F] hover:border-[#B17D43]/50'
                      }`}
                    >
                      {COFFEE_AROMA_LABELS[aroma]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {VESSELS.map((vessel) => {
                  const active = ws.vessel === vessel;
                  return (
                    <button
                      key={vessel}
                      type="button"
                      data-testid={`workshop-vessel-${vessel}`}
                      onClick={() => {
                        cafeAudio.playMaterialTouch('ceramic');
                        onSelectVessel(vessel);
                      }}
                      className={`px-2 py-1 text-left text-[11px] rounded-sm border cursor-pointer ${
                        active
                          ? 'bg-[#2E2216] border-[#E3C184] text-[#F5E8D1]'
                          : 'bg-[#1D1814] border-[#B17D43]/24 text-[#C6B79F] hover:border-[#B17D43]/50'
                      }`}
                    >
                      {COFFEE_VESSEL_LABELS[vessel]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Sugar Bowl, Silver Spoon & Kettle Pour Strip (§7 exact 2D rim openings) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] text-[#D8B579]">
              Açucareiro, colher e serviço
            </span>
            <button
              type="button"
              data-testid="workshop-pour-btn"
              disabled={serviceActive || bule.fill <= 0.005 || cup.fill >= 0.995}
              onClick={() => {
                if (bule.fill > 0.005 && bule.kettleContent?.kind !== 'water') {
                  cafeAudio.playMaterialTouch('ceramic');
                  setFeedback({
                    tone: 'warn',
                    text: 'O bule contém café pronto, não água quente. Encha o bule com água quente antes de passar uma nova infusão.',
                  });
                  onPourKettle();
                  return;
                }
                const needsNewBrew = !isWorkshopBrewActive(world);
                if (needsNewBrew && (ws.groundCoffeeGrams ?? 0) < REQUIRED_BREW_DOSE_GRAMS) {
                  cafeAudio.playMaterialTouch('ceramic');
                  setFeedback({
                    tone: 'warn',
                    text: `Pó insuficiente no funil (${ws.groundCoffeeGrams ?? 0} g). Moa mais grãos até completar ao menos ${REQUIRED_BREW_DOSE_GRAMS} g antes de passar um novo café.`,
                  });
                  onPourKettle();
                  return;
                }
                cafeAudio.playPour();
                onPourKettle();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#332417] hover:bg-[#44301E] disabled:opacity-45 disabled:cursor-not-allowed border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer"
            >
              <Flame className="w-3 h-3 text-[#E3C184]" />
              Despejar do bule
            </button>
          </div>

          {/* Direct draggable utensil surface over aged oak wood with generous vertical clearance */}
          <div
            ref={utensilsRef}
            data-testid="workshop-spoon-surface"
            className="relative h-32 rounded-sm border border-[#B17D43]/34 overflow-hidden select-none touch-none shadow-[inset_0_0_24px_rgba(0,0,0,0.78)]"
          >
            <img
              src={ASSETS.mesa}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover opacity-72 pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#0E0A07]/45 via-[#140E0A]/35 to-[#0B0806]/65 pointer-events-none"
            />

            {/* Left graphic utensil: Porcelain & Brass Sugar Bowl */}
            <div
              data-testid="workshop-sugar-bowl"
              className="absolute left-2 top-2 bottom-2 w-[31%] flex flex-col items-center justify-center pointer-events-none"
            >
              <div
                ref={sugarBowlGraphicRef}
                data-testid="workshop-sugar-bowl-opening"
                className="relative w-16 h-14 flex items-center justify-center"
              >
                <svg
                  viewBox="0 0 80 68"
                  className="w-full h-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.75)]"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="sugarBowlBody" cx="38%" cy="34%" r="68%">
                      <stop offset="0%" stopColor="#E9DCC4" />
                      <stop offset="60%" stopColor="#B8A181" />
                      <stop offset="100%" stopColor="#5D4933" />
                    </radialGradient>
                  </defs>
                  <ellipse cx="40" cy="59" rx="26" ry="6" fill="#070504" opacity="0.68" />
                  <path
                    d="M16 30 C16 50, 26 57, 40 57 C54 57, 64 50, 64 30 Z"
                    fill="url(#sugarBowlBody)"
                    stroke="#7D5E38"
                    strokeWidth="1.4"
                  />
                  <path d="M16 34 C9 34, 9 44, 17 44" fill="none" stroke="#B68B4C" strokeWidth="2.4" />
                  <path d="M64 34 C71 34, 71 44, 63 44" fill="none" stroke="#B68B4C" strokeWidth="2.4" />
                  <ellipse cx="40" cy="30" rx="24" ry="8.5" fill="#2A1F16" stroke="#C59D5F" strokeWidth="1.5" />
                  <path
                    d="M20 31 Q40 16 60 31 Q40 36 20 31 Z"
                    fill="#F5EFE3"
                    opacity="0.96"
                  />
                  <circle cx="34" cy="26" r="1.4" fill="#FFFFFF" />
                  <circle cx="43" cy="24" r="1.6" fill="#FFFFFF" />
                  <circle cx="49" cy="28" r="1.2" fill="#FFF8E7" />
                  <circle cx="38" cy="29" r="1.3" fill="#EAE0CE" />
                </svg>
              </div>
              <span className="mt-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#120D0A]/80 text-[9.5px] font-medium text-[#E5D5BA]">
                Açucareiro
              </span>
            </div>

            {/* Right graphic utensil: Real Ceramic Cup reflecting live fill & warmth */}
            <div
              data-testid="workshop-cup-zone"
              className="absolute right-2 top-2 bottom-2 w-[32%] flex flex-col items-center justify-center pointer-events-none"
            >
              <div
                ref={cupGraphicRef}
                data-testid="workshop-cup-opening"
                className="relative w-16 h-14 flex items-center justify-center"
              >
                {cup.fill > 0.02 && cup.heat >= 0.45 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 w-12 h-8 rounded-full blur-md bg-[#E8CFA1]/25"
                  />
                )}
                <img
                  src={cup.fill > 0.02 ? ASSETS.xicara : ASSETS.xicaraVazia}
                  alt={cup.fill > 0.02 ? 'Xícara com café' : 'Xícara vazia'}
                  draggable={false}
                  className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.82)]"
                />
              </div>
              <span className="mt-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#120D0A]/80 text-[9.5px] font-medium text-[#F4E7CF]">
                Xícara · {Math.round(cup.fill * 100)}%
              </span>
            </div>

            {/* Real Draggable Silver Spoon sprite */}
            <div
              role="button"
              tabIndex={0}
              aria-label={
                spoonLoadedSugar
                  ? 'Colher de prata carregada com açúcar — arraste a ponta até a boca da xícara'
                  : 'Colher de prata — arraste a ponta até o açucareiro ou mexa dentro da xícara'
              }
              data-testid="workshop-draggable-spoon"
              data-spoon-loaded={spoonLoadedSugar ? 'true' : 'false'}
              data-spoon-zone={activeSpoonZone}
              onPointerDown={handleSpoonPointerDown}
              onPointerMove={handleSpoonPointerMove}
              onPointerUp={endSpoonDrag}
              onPointerCancel={endSpoonDrag}
              style={{
                left: `${(spoonPos.x * 100).toFixed(1)}%`,
                top: `${(spoonPos.y * 100).toFixed(1)}%`,
                transform: `translate(-50%, -50%) rotate(${isDraggingSpoon ? '-22deg' : '-12deg'}) scale(${
                  isDraggingSpoon ? 1.08 : 1
                })`,
              }}
              className={`absolute z-20 w-20 h-10 flex items-center justify-center touch-none transition-transform duration-75 ${
                isDraggingSpoon ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              title="Arraste a ponta da colher até a boca do açucareiro e depois sobre a boca da xícara"
            >
              <img
                src={ASSETS.colherSprite}
                alt="Colher de prata"
                draggable={false}
                className="w-full h-full object-contain scale-x-[-1] drop-shadow-[0_5px_9px_rgba(0,0,0,0.85)] pointer-events-none select-none"
              />
              {spoonLoadedSugar && (() => {
                const workshopBowl = resolveSpoonBowlGeometry({
                  boxLeft: 0,
                  boxTop: 0,
                  boxWidth: 80,
                  boxHeight: 40,
                  fit: 'contain',
                  flipX: false,
                });
                return (
                  <div
                    data-testid="spoon-sugar-crystals"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 scale-x-[-1]"
                    style={{
                      WebkitMaskImage: `url(${ASSETS.colherConchaMask})`,
                      maskImage: `url(${ASSETS.colherConchaMask})`,
                      WebkitMaskSize: 'contain',
                      maskSize: 'contain',
                      WebkitMaskPosition: 'center',
                      maskPosition: 'center',
                      WebkitMaskRepeat: 'no-repeat',
                      maskRepeat: 'no-repeat',
                    }}
                  >
                    <span
                      className="absolute rounded-full"
                      style={{
                        left: `${workshopBowl.bowlCenterLocal.x}px`,
                        top: `${workshopBowl.bowlCenterLocal.y}px`,
                        width: `${(workshopBowl.bowlRectInBox.width * 0.92).toFixed(1)}px`,
                        height: `${(workshopBowl.bowlRectInBox.height * 0.88).toFixed(1)}px`,
                        transform: 'translate(-50%, -50%)',
                        background:
                          'radial-gradient(ellipse at 48% 42%, #FFFFFF 0%, #FBF7EE 56%, #E8DCC4 92%, transparent 100%)',
                        boxShadow: 'inset 0 -1px 2px rgba(154, 134, 102, 0.45)',
                      }}
                    />
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="workshop-add-sugar-btn"
              disabled={serviceActive}
              onClick={() => {
                cafeAudio.playMaterialTouch('silver');
                onAddSugar();
              }}
              className="px-2.5 py-1 text-[11px] bg-[#241D17] hover:bg-[#31261D] disabled:opacity-45 border border-[#B17D43]/35 rounded-sm cursor-pointer"
            >
              + Açúcar ({cup.sugarScoops ?? 0})
            </button>
            <button
              type="button"
              data-testid="workshop-stir-btn"
              disabled={serviceActive}
              onClick={() => {
                cafeAudio.playSpoonStir();
                onStirCup();
              }}
              className="px-2.5 py-1 text-[11px] bg-[#241D17] hover:bg-[#31261D] disabled:opacity-45 border border-[#B17D43]/35 rounded-sm cursor-pointer"
            >
              Mexer café
            </button>
            <button
              type="button"
              data-testid="workshop-offer-bode-btn"
              disabled={serviceActive}
              onClick={handleOffer}
              className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-[#3B2918] hover:bg-[#4D351E] disabled:opacity-45 border border-[#E3C184]/60 text-[#F8EBD4] rounded-sm cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5 text-[#E3C184]" />
              {serviceActive ? 'Bode provando...' : 'Passar xícara ao Bode'}
            </button>
          </div>
        </div>

        {/* Conserve existing cup recipe (§4 — expandable on request during compact tabletop play) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2">
          <button
            type="button"
            data-testid="workshop-toggle-recipe-btn"
            aria-expanded={recipeFormExpanded}
            onClick={() => setRecipeFormExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-1.5 text-[11px] text-[#D8B579] hover:text-[#F4E7CF] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5" />
              <span>Conservar receita da xícara atual</span>
            </span>
            <span className="text-[10px] text-[#B9A587]">
              {recipeFormExpanded ? 'Recolher' : 'Abrir'}
            </span>
          </button>
          {recipeFormExpanded && (
            <div className="space-y-2 pt-1 border-t border-[#B17D43]/20">
              <input
                type="text"
                data-testid="workshop-recipe-name-input"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Nome opcional para o caderno..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#120F0C] border border-[#B17D43]/30 rounded-sm text-[#F4E7CF] placeholder:text-[#7D6E59]"
              />
              <input
                type="text"
                data-testid="workshop-recipe-note-input"
                value={recipeNote}
                onChange={(e) => setRecipeNote(e.target.value)}
                placeholder="Nota sensorial opcional..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#120F0C] border border-[#B17D43]/30 rounded-sm text-[#F4E7CF] placeholder:text-[#7D6E59]"
              />
              <button
                type="button"
                data-testid="workshop-conserve-recipe-btn"
                onClick={handleConserve}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2C2117] hover:bg-[#3A2B1D] border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#D8B579]" />
                Conservar receita preparada
              </button>
            </div>
          )}
        </div>

        {feedback && (
          <div
            data-testid="workshop-feedback-banner"
            className={`p-2.5 rounded-sm border text-[11px] leading-relaxed flex items-start gap-2 ${
              feedback.tone === 'warn'
                ? 'bg-[#2A1B14] border-[#C97B4B]/50 text-[#F3D2B8]'
                : 'bg-[#1D1A14] border-[#D8B579]/40 text-[#EAE0CE]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D8B579]" />
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </aside>
  );
};
