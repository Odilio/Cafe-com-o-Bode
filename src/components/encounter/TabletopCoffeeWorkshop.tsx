import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Hand, RotateCw, Save, Sparkles, X } from 'lucide-react';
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
  REQUIRED_BREW_DOSE_GRAMS,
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

  // Sync recipe name/note when a saved recipe is selected from the Caderno (§2)
  useEffect(() => {
    setRecipeName(ws.recipeName || '');
    setRecipeNote(ws.tastingNote || '');
  }, [ws.recipeName, ws.tastingNote]);

  // §4: Always release autonomous character acting lock if the workshop unmounts mid-gesture
  useEffect(() => {
    return () => {
      onManipulatingChange?.(false);
    };
  }, [onManipulatingChange]);

  // Interactive brass grinder crank state (§4)
  // Directional progress is persisted across pointer release/re-grab; back-and-forth oscillation cancels out.
  const crankRef = useRef<HTMLDivElement | null>(null);
  const crankProgressDegRef = useRef<number>(0);
  const crankDragRef = useRef<{
    pointerId: number;
    lastAngleDeg: number;
  } | null>(null);
  const [crankAngleDeg, setCrankAngleDeg] = useState(0);
  const [crankProgressDeg, setCrankProgressDeg] = useState(0);
  const [isCranking, setIsCranking] = useState(false);

  // Interactive spoon & sugar bowl tabletop strip (§4)
  const utensilsRef = useRef<HTMLDivElement | null>(null);
  const spoonLoadedRef = useRef<boolean>(false);
  const spoonDragRef = useRef<{
    pointerId: number;
    stirTravelPx: number;
    wasInsideCup: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);
  const [spoonPos, setSpoonPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.56 });
  const [spoonLoadedSugar, setSpoonLoadedSugar] = useState(false);
  const [isDraggingSpoon, setIsDraggingSpoon] = useState(false);

  const setSpoonLoaded = (loaded: boolean) => {
    spoonLoadedRef.current = loaded;
    setSpoonLoadedSugar(loaded);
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
    // Stationary pointer or too close to pivot produces zero grinding
    if (dist < 6) return;

    const nextAngleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    let delta = nextAngleDeg - drag.lastAngleDeg;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) < 0.25) return;

    drag.lastAngleDeg = nextAngleDeg;
    // §4: Oriented clockwise progress; counter-clockwise unwinds partial progress (clamped >= 0)
    // so wiggling back and forth NEVER accumulates phantom turns, while legitimate clockwise
    // partial turns persist cleanly across pointer release and re-grab.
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
        cafeAudio.playMaterialTouch('brass_glass');
        onCrankGrinder('turn');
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
        ? Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width))
        : spoonPos.x;
    spoonDragRef.current = {
      pointerId: e.pointerId,
      stirTravelPx: 0,
      wasInsideCup: startNx >= 0.66,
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
    if (nx <= 0.34) {
      drag.wasInsideCup = false;
      drag.stirTravelPx = 0;
      if (!spoonLoadedRef.current) {
        setSpoonLoaded(true);
        cafeAudio.playMaterialTouch('silver');
        setFeedback({
          tone: 'ok',
          text: 'Colher carregada com açúcar. Leve sobre a xícara à direita para adoçar.',
        });
      }
      return;
    }

    const isInsideCup = nx >= 0.66;
    if (!isInsideCup) {
      // §4: Outside the cup zone produces zero stirring and resets entry tracking
      drag.wasInsideCup = false;
      drag.stirTravelPx = 0;
      return;
    }

    // §4: Entering the cup zone from outside NEVER counts approach travel as stirring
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

    // Already inside the cup zone: deposit if still loaded, otherwise accumulate genuine small movements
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

        {/* Interactive Brass Grinder Crank (§4 & §9) */}
        <div className="p-2.5 rounded-sm bg-[#1B1612] border border-[#B17D43]/28 space-y-2">
          <div className="flex items-center justify-between gap-2">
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

          <div className="flex items-center gap-3">
            {/* Separated interactive brass crank over antique grinder body */}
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
                  cafeAudio.playMaterialTouch('brass_glass');
                  setCrankAngleDeg((a) => a + 360);
                  onCrankGrinder('turn');
                }
              }}
              className={`relative w-21 h-21 shrink-0 rounded-full border border-[#B17D43]/55 bg-radial from-[#302419] via-[#1C140E] to-[#120D09] touch-none select-none flex items-center justify-center ${
                isCranking ? 'cursor-grabbing ring-1 ring-[#E3C184]' : 'cursor-grab'
              }`}
              title="Arraste em sentido horário para girar a manivela (1 volta completa = +4 g de pó)"
            >
              {/* Static brass grinder body + directional progress ring */}
              <svg viewBox="0 0 84 84" className="w-full h-full pointer-events-none">
                <defs>
                  <radialGradient id="brassHopper" cx="42%" cy="38%" r="62%">
                    <stop offset="0%" stopColor="#46311B" />
                    <stop offset="68%" stopColor="#24180F" />
                    <stop offset="100%" stopColor="#140D08" />
                  </radialGradient>
                </defs>
                {/* Wooden base collar */}
                <circle
                  cx="42"
                  cy="42"
                  r="35"
                  fill="url(#brassHopper)"
                  stroke="#8A6132"
                  strokeWidth="2.2"
                />
                {/* Inner coffee bean hopper */}
                <circle
                  cx="42"
                  cy="42"
                  r="22"
                  fill="#17100B"
                  stroke="#B17D43"
                  strokeWidth="1.2"
                />
                {/* Subtle roasted bean silhouettes inside hopper */}
                <ellipse cx="36" cy="36" rx="3.4" ry="2.2" fill="#3B2415" transform="rotate(-24 36 36)" />
                <ellipse cx="47" cy="35" rx="3.2" ry="2.1" fill="#2E1B0F" transform="rotate(18 47 35)" />
                <ellipse cx="45" cy="48" rx="3.4" ry="2.2" fill="#3A2314" transform="rotate(-12 45 48)" />
                <ellipse cx="35" cy="46" rx="3.1" ry="2.0" fill="#2B190E" transform="rotate(32 35 46)" />
                {/* Clockwise turn progress arc */}
                <circle
                  cx="42"
                  cy="42"
                  r="29"
                  fill="none"
                  stroke="#E3C184"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 29}`}
                  strokeDashoffset={`${2 * Math.PI * 29 * (1 - Math.min(1, crankProgressDeg / 360))}`}
                  transform="rotate(-90 42 42)"
                  opacity={crankProgressDeg > 1 ? 0.85 : 0.15}
                />
                {/* Separated rotating brass crank arm + turned walnut knob */}
                <g
                  data-testid="grinder-crank-arm"
                  style={{
                    transformOrigin: '42px 42px',
                    transform: `rotate(${crankAngleDeg}deg)`,
                  }}
                >
                  <line
                    x1="42"
                    y1="42"
                    x2="70"
                    y2="42"
                    stroke="#6B4820"
                    strokeWidth="6.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="42"
                    y1="42"
                    x2="70"
                    y2="42"
                    stroke="#DFBD7F"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <circle cx="42" cy="42" r="6.5" fill="#C49A57" stroke="#3B2613" strokeWidth="1.6" />
                  <circle cx="42" cy="42" r="2.2" fill="#2B1A0D" />
                  <circle cx="70" cy="42" r="7.2" fill="#5A3016" stroke="#E8CA93" strokeWidth="1.6" />
                  <circle cx="68.5" cy="40.5" r="2" fill="#9E683B" opacity="0.7" />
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
              {(ws.groundCoffeeGrams ?? 0) < REQUIRED_BREW_DOSE_GRAMS && (
                <p className="text-[10px] text-[#E6B782]">
                  Dose mínima para novo preparo: {REQUIRED_BREW_DOSE_GRAMS} g.
                </p>
              )}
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

        {/* Interactive Sugar Bowl, Silver Spoon & Kettle Pour Strip (§4 & §9 real utensils) */}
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
                const cupWasEmpty = cup.fill <= 0.02 || !world.currentDrink;
                if (cupWasEmpty && (ws.groundCoffeeGrams ?? 0) < REQUIRED_BREW_DOSE_GRAMS) {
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

          {/* Direct draggable utensil surface over aged oak wood (ASSETS.mesa §9) */}
          <div
            ref={utensilsRef}
            data-testid="workshop-spoon-surface"
            className="relative h-28 rounded-sm border border-[#B17D43]/34 overflow-hidden select-none touch-none shadow-[inset_0_0_24px_rgba(0,0,0,0.78)]"
          >
            {/* Real oak tabletop backdrop */}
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

            {/* Left graphic utensil: Porcelain & Brass Sugar Bowl (Açucareiro) */}
            <div
              data-testid="workshop-sugar-bowl"
              className="absolute left-2 top-1.5 bottom-1.5 w-[31%] flex flex-col items-center justify-center pointer-events-none"
            >
              <svg
                viewBox="0 0 80 68"
                className="w-16 h-14 drop-shadow-[0_6px_8px_rgba(0,0,0,0.75)]"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="sugarBowlBody" cx="38%" cy="34%" r="68%">
                    <stop offset="0%" stopColor="#E9DCC4" />
                    <stop offset="60%" stopColor="#B8A181" />
                    <stop offset="100%" stopColor="#5D4933" />
                  </radialGradient>
                </defs>
                {/* Ground shadow */}
                <ellipse cx="40" cy="59" rx="26" ry="6" fill="#070504" opacity="0.68" />
                {/* Porcelain bowl body */}
                <path
                  d="M16 30 C16 50, 26 57, 40 57 C54 57, 64 50, 64 30 Z"
                  fill="url(#sugarBowlBody)"
                  stroke="#7D5E38"
                  strokeWidth="1.4"
                />
                {/* Brass handles */}
                <path d="M16 34 C9 34, 9 44, 17 44" fill="none" stroke="#B68B4C" strokeWidth="2.4" />
                <path d="M64 34 C71 34, 71 44, 63 44" fill="none" stroke="#B68B4C" strokeWidth="2.4" />
                {/* Rim opening */}
                <ellipse cx="40" cy="30" rx="24" ry="8.5" fill="#2A1F16" stroke="#C59D5F" strokeWidth="1.5" />
                {/* Mound of glistening white sugar crystals */}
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
              <span className="mt-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#120D0A]/80 text-[9.5px] font-medium text-[#E5D5BA]">
                Açucareiro
              </span>
            </div>

            {/* Right graphic utensil: Real Ceramic Cup reflecting live fill & warmth */}
            <div
              data-testid="workshop-cup-zone"
              className="absolute right-2 top-1.5 bottom-1.5 w-[32%] flex flex-col items-center justify-center pointer-events-none"
            >
              <div className="relative flex items-center justify-center">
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
                  className="w-16 h-14 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.82)]"
                />
              </div>
              <span className="mt-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#120D0A]/80 text-[9.5px] font-medium text-[#F4E7CF]">
                Xícara · {Math.round(cup.fill * 100)}%
              </span>
            </div>

            {/* Real Draggable Silver Spoon sprite (ASSETS.colherSprite) with visible sugar mound when loaded */}
            <div
              role="button"
              tabIndex={0}
              aria-label={
                spoonLoadedSugar
                  ? 'Colher de prata carregada com açúcar — arraste até a xícara'
                  : 'Colher de prata — arraste até o açucareiro ou mexa dentro da xícara'
              }
              data-testid="workshop-draggable-spoon"
              data-spoon-loaded={spoonLoadedSugar ? 'true' : 'false'}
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
              title="Arraste a colher até o açucareiro e depois sobre a xícara para adoçar ou mexer"
            >
              <img
                src={ASSETS.colherSprite}
                alt="Colher de prata"
                draggable={false}
                className="w-full h-full object-contain drop-shadow-[0_5px_9px_rgba(0,0,0,0.85)] pointer-events-none select-none"
              />
              {spoonLoadedSugar && (
                <span
                  data-testid="spoon-sugar-crystals"
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[18%] top-[28%] w-4 h-2.5 rounded-full bg-[#FBF7EE] border border-[#DFD2B8] shadow-[0_0_6px_rgba(255,248,232,0.85)]"
                />
              )}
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
