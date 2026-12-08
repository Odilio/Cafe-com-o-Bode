import React, { useRef, useState } from 'react';
import { Coffee, Flame, Hand, RotateCw, Save, Sparkles, X } from 'lucide-react';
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
} from '../../game/coffeeWorkshop';
import { CoffeeAromaId, CoffeeGrainId, WorldState } from '../../game/types';

export interface TabletopCoffeeWorkshopProps {
  world: WorldState;
  compact?: boolean;
  onClose?: () => void;
  onSelectGrain: (grain: CoffeeGrainId) => void;
  onCrankGrinder: (mode: 'finer' | 'coarser' | 'turn') => void;
  onSelectVessel: (vessel: CoffeeVesselChoice) => void;
  onSetAroma: (aroma: CoffeeAromaId, infused: boolean) => void;
  onPourKettle: () => void;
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
 * Shared tactile Tabletop Coffee Workshop (§4).
 *
 * Reusable across BOTH the main seated café scene (`MorningEncounterView`) and the
 * overhead oak tabletop (`MesaVivaView`). Features:
 * - Separated brass grinder crank with pointer capture, center-relative angle tracking,
 *   proportional visual rotation, and 1 full grind turn per 360° accumulated.
 * - Pointer-draggable silver spoon interacting directly with the sugar bowl (scoop)
 *   and the cup (deposit sugar / circular stir).
 * - Clear separation between "Próximo preparo" ingredients and the real beverage
 *   currently inside the cup.
 * - Unified 3-phase Bode coffee service trigger & honest recipe conservation.
 */
export const TabletopCoffeeWorkshop: React.FC<TabletopCoffeeWorkshopProps> = ({
  world,
  compact = false,
  onClose,
  onSelectGrain,
  onCrankGrinder,
  onSelectVessel,
  onSetAroma,
  onPourKettle,
  onAddSugar,
  onStirCup,
  onConserveRecipe,
  onOfferCupToBode,
  onManipulatingChange,
}) => {
  const ws = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const bule = world.tableObjects.bule;
  const serviceActive = Boolean(world.bodeCoffeeService?.active);

  const [recipeName, setRecipeName] = useState(ws.recipeName || '');
  const [recipeNote, setRecipeNote] = useState(ws.tastingNote || '');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  // Interactive brass grinder crank state (§4)
  const crankRef = useRef<HTMLDivElement | null>(null);
  const crankDragRef = useRef<{
    pointerId: number;
    lastAngleDeg: number;
    accumulatedDeg: number;
  } | null>(null);
  const [crankAngleDeg, setCrankAngleDeg] = useState(0);
  const [isCranking, setIsCranking] = useState(false);

  // Interactive spoon & sugar bowl tabletop strip (§4)
  const utensilsRef = useRef<HTMLDivElement | null>(null);
  const spoonDragRef = useRef<{
    pointerId: number;
    stirTravelPx: number;
    lastX: number;
    lastY: number;
  } | null>(null);
  const [spoonPos, setSpoonPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.54 });
  const [spoonLoadedSugar, setSpoonLoadedSugar] = useState(false);
  const [isDraggingSpoon, setIsDraggingSpoon] = useState(false);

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
      accumulatedDeg: 0,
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
    // Stationary pointer or too close to pivot produces zero grinding
    if (dist < 6) return;

    const nextAngleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    let delta = nextAngleDeg - drag.lastAngleDeg;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) < 0.25) return;

    drag.lastAngleDeg = nextAngleDeg;
    drag.accumulatedDeg += Math.abs(delta);
    setCrankAngleDeg((prev) => prev + delta);

    while (drag.accumulatedDeg >= 360) {
      drag.accumulatedDeg -= 360;
      cafeAudio.playMaterialTouch('brass_glass');
      onCrankGrinder('turn');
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
    spoonDragRef.current = {
      pointerId: e.pointerId,
      stirTravelPx: 0,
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

    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.14, Math.min(0.86, (e.clientY - rect.top) / rect.height));
    const moveDist = Math.hypot(e.clientX - drag.lastX, e.clientY - drag.lastY);
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    setSpoonPos({ x: nx, y: ny });

    // Left zone (x <= 0.34): Sugar bowl -> scoop sugar onto spoon
    if (nx <= 0.34 && !spoonLoadedSugar) {
      setSpoonLoadedSugar(true);
      cafeAudio.playMaterialTouch('silver');
      setFeedback({
        tone: 'ok',
        text: 'Colher carregada com açúcar. Leve sobre a xícara à direita para adoçar.',
      });
    }

    // Right zone (x >= 0.66): Cup -> deposit sugar if loaded, or stir with circular travel
    if (nx >= 0.66) {
      if (spoonLoadedSugar) {
        setSpoonLoadedSugar(false);
        cafeAudio.playMaterialTouch('silver');
        onAddSugar();
        setFeedback({ tone: 'ok', text: 'Açúcar depositado na xícara.' });
        drag.stirTravelPx = 0;
      } else if (cup.fill > 0.02) {
        drag.stirTravelPx += moveDist;
        if (drag.stirTravelPx >= 52) {
          drag.stirTravelPx = 0;
          cafeAudio.playSpoonStir();
          onStirCup();
          setFeedback({ tone: 'ok', text: 'Café mexido com a colher de prata.' });
        }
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
      : world.currentDrink
        ? `${COFFEE_GRAIN_LABELS[world.currentDrink.grain].split(' (')[0]} · ${Math.round(
            cup.fill * 100
          )}% · ${describeHeatLevel(cup.heat).toLowerCase()}`
        : `${Math.round(cup.fill * 100)}% · ${describeHeatLevel(cup.heat).toLowerCase()}`;

  return (
    <aside
      data-testid="coffee-workshop-panel"
      onPointerDown={(e) => e.stopPropagation()}
      className={`${
        compact
          ? 'w-[min(92vw,375px)] max-h-[76vh]'
          : 'w-[min(92vw,390px)] max-h-[80vh]'
      } overflow-y-auto nigredo-scroll rounded-sm bg-[#16120F]/95 border border-[#B17D43]/45 shadow-[0_20px_54px_rgba(0,0,0,0.88)] backdrop-blur-md text-[#EAE0D0]`}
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
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#D8B579]">
              Oficina na Mesa
            </p>
            <h3 className="font-display text-lg text-[#F4E7CF] leading-tight">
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

      <div className="p-3.5 space-y-3 text-xs">
        {/* Live Cup Status vs Next Brew clarity (§2) */}
        <div
          data-testid="workshop-cup-status"
          className="p-2.5 rounded-sm bg-[#1E1813] border border-[#B17D43]/30 space-y-1"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#D8B579] font-medium">Na xícara agora</span>
            <span className="text-[#EAE0D0]">{currentDrinkLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] text-[#BFB098]">
            <span>
              Bule: {Math.round(bule.fill * 100)}% ({describeHeatLevel(bule.heat).toLowerCase()})
            </span>
            <span>
              Açúcar: {cup.sugarScoops ?? 0} {cup.stirred ? '· mexido' : '· no fundo'}
            </span>
          </div>
        </div>

        {/* Interactive Brass Grinder Crank (§4) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#D8B579]">
              Moedor de latão (próximo preparo)
            </span>
            <span data-testid="grinder-dose-readout" className="text-[11px] text-[#F1E2C6] shrink-0 tabular-nums">
              {ws.groundCoffeeGrams ?? 12} g · {ws.grindTurns} voltas
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Separated interactive brass crank over grinder body */}
            <div
              ref={crankRef}
              role="slider"
              tabIndex={0}
              aria-label="Manivela do moedor de café — arraste em círculo para moer"
              aria-valuemin={0}
              aria-valuemax={48}
              aria-valuenow={ws.groundCoffeeGrams ?? 12}
              data-testid="grinder-crank-interactive"
              data-crank-angle={Math.round(crankAngleDeg)}
              onPointerDown={handleCrankPointerDown}
              onPointerMove={handleCrankPointerMove}
              onPointerUp={endCrankDrag}
              onPointerCancel={endCrankDrag}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  cafeAudio.playMaterialTouch('brass_glass');
                  onCrankGrinder('turn');
                }
              }}
              className={`relative w-20 h-20 shrink-0 rounded-full border border-[#B17D43]/55 bg-radial from-[#302419] via-[#1C140E] to-[#120D09] touch-none select-none flex items-center justify-center ${
                isCranking ? 'cursor-grabbing ring-1 ring-[#E3C184]' : 'cursor-grab'
              }`}
              title="Arraste em círculo para girar a manivela (1 volta completa = +4 g de pó)"
            >
              {/* Static brass grinder hopper body */}
              <svg viewBox="0 0 80 80" className="w-full h-full pointer-events-none">
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="#231911"
                  stroke="#8A6132"
                  strokeWidth="2"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="20"
                  fill="#150F0B"
                  stroke="#B17D43"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                {/* Rotating brass crank arm + wooden handle */}
                <g
                  data-testid="grinder-crank-arm"
                  style={{
                    transformOrigin: '40px 40px',
                    transform: `rotate(${crankAngleDeg}deg)`,
                  }}
                >
                  <line
                    x1="40"
                    y1="40"
                    x2="66"
                    y2="40"
                    stroke="#D8B579"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <circle cx="40" cy="40" r="6" fill="#C49A57" stroke="#3B2613" strokeWidth="1.5" />
                  <circle cx="66" cy="40" r="7" fill="#6B3D1F" stroke="#E5C890" strokeWidth="1.5" />
                </g>
              </svg>
            </div>

            <div className="flex-1 space-y-1.5">
              <p className="text-[11px] text-[#CFC0A8]">
                Moagem:{' '}
                <strong className="text-[#F4E7CF]">
                  {describeGrindLevel(ws.grindFineness)} ({ws.grindFineness}%)
                </strong>
              </p>
              <div className="flex flex-wrap gap-1.5">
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
                    cafeAudio.playMaterialTouch('brass_glass');
                    setCrankAngleDeg((a) => a + 360);
                    onCrankGrinder('turn');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#2D2218] hover:bg-[#3C2D1F] border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Moer (+4 g)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Next-Brew Grain, Aroma & Vessel */}
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.15em] text-[#B9A587]">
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

        {/* Interactive Sugar Bowl, Silver Spoon & Kettle Pour Strip (§4) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#D8B579]">
              Açucareiro, colher e serviço
            </span>
            <button
              type="button"
              data-testid="workshop-pour-btn"
              disabled={serviceActive || bule.fill <= 0.005 || cup.fill >= 0.995}
              onClick={() => {
                cafeAudio.playPour();
                onPourKettle();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#332417] hover:bg-[#44301E] disabled:opacity-45 disabled:cursor-not-allowed border border-[#D8B579]/45 text-[#F4E7CF] rounded-sm cursor-pointer"
            >
              <Flame className="w-3 h-3 text-[#E3C184]" />
              Despejar do bule
            </button>
          </div>

          {/* Direct draggable spoon strip between Sugar Bowl and Cup */}
          <div
            ref={utensilsRef}
            data-testid="workshop-spoon-surface"
            className="relative h-20 rounded-sm bg-[#120E0B] border border-[#B17D43]/26 overflow-hidden select-none touch-none"
          >
            {/* Left drop zone: Sugar bowl */}
            <div
              data-testid="workshop-sugar-bowl"
              className="absolute left-2 top-2 bottom-2 w-[30%] rounded-sm border border-dashed border-[#B17D43]/35 bg-[#201914]/75 flex flex-col items-center justify-center text-center px-1 pointer-events-none"
            >
              <span className="text-[10px] font-medium text-[#E5D5BA]">Açucareiro</span>
              <span className="text-[9px] text-[#A99A82]">Recolher aqui</span>
            </div>

            {/* Right drop zone: Cup */}
            <div
              data-testid="workshop-cup-zone"
              className="absolute right-2 top-2 bottom-2 w-[32%] rounded-sm border border-dashed border-[#D8B579]/40 bg-[#211711]/80 flex flex-col items-center justify-center text-center px-1 pointer-events-none"
            >
              <span className="text-[10px] font-medium text-[#F4E7CF]">
                Xícara ({Math.round(cup.fill * 100)}%)
              </span>
              <span className="text-[9px] text-[#B9A487]">
                {spoonLoadedSugar ? 'Soltar açúcar' : 'Mover para mexer'}
              </span>
            </div>

            {/* Draggable silver spoon */}
            <div
              role="button"
              tabIndex={0}
              data-testid="workshop-draggable-spoon"
              data-spoon-loaded={spoonLoadedSugar ? 'true' : 'false'}
              onPointerDown={handleSpoonPointerDown}
              onPointerMove={handleSpoonPointerMove}
              onPointerUp={endSpoonDrag}
              onPointerCancel={endSpoonDrag}
              style={{
                left: `${(spoonPos.x * 100).toFixed(1)}%`,
                top: `${(spoonPos.y * 100).toFixed(1)}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute px-2 py-1 rounded-sm border text-[10px] font-medium shadow-md touch-none ${
                isDraggingSpoon
                  ? 'cursor-grabbing bg-[#3B2E22] border-[#E3C184] text-[#FFF4DE] scale-105'
                  : 'cursor-grab bg-[#27201A] border-[#C5A470]/60 text-[#EADAC0]'
              }`}
              title="Arraste a colher até o açucareiro e depois sobre a xícara para adoçar ou mexer"
            >
              {spoonLoadedSugar ? 'Colher + açúcar' : 'Colher de prata'}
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

        {/* Conserve existing cup recipe (§3) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[#D8B579]">
            <Coffee className="w-3.5 h-3.5" />
            <span>Conservar receita da xícara atual</span>
          </div>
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
