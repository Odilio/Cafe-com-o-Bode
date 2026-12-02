import React, { useState } from 'react';
import { Coffee, Flame } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import {
  BREW_METHODS,
  COFFEE_AROMAS,
  COFFEE_GRAINS,
  createCoffeeDrink,
} from '../game/simulation';
import {
  BrewMethodId,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  PerspectiveId,
} from '../game/types';

interface BancadaViewProps {
  currentDrink: CoffeeDrink | null;
  savedDrinks: CoffeeDrink[];
  onBrewDrink: (drink: CoffeeDrink) => void;
  onSelectPerspective: (p: PerspectiveId) => void;
}

const GRAIN_IDS: CoffeeGrainId[] = ['meia_noite', 'cinza_antiga', 'raiz_funda', 'orvalho_vidro'];
const AROMA_IDS: CoffeeAromaId[] = ['cardamomo', 'laranja_queimada', 'musgo_doce', 'cedro_fumaca'];
const METHOD_IDS: BrewMethodId[] = ['sifao', 'prensa', 'bule_cobre'];

export const BancadaView: React.FC<BancadaViewProps> = ({
  currentDrink,
  savedDrinks,
  onBrewDrink,
  onSelectPerspective,
}) => {
  const [grain, setGrain] = useState<CoffeeGrainId>(currentDrink?.grain ?? 'meia_noite');
  const [aroma, setAroma] = useState<CoffeeAromaId>(currentDrink?.aroma ?? 'cardamomo');
  const [method, setMethod] = useState<BrewMethodId>(currentDrink?.method ?? 'sifao');
  const [customName, setCustomName] = useState<string>('');
  const [justBrewed, setJustBrewed] = useState<boolean>(false);

  const selectedGrain = COFFEE_GRAINS[grain];
  const selectedAroma = COFFEE_AROMAS[aroma];
  const selectedMethod = BREW_METHODS[method];

  const handleBrew = () => {
    const drink = createCoffeeDrink({ grain, aroma, method, customName });
    cafeAudio.playPour();
    onBrewDrink(drink);
    setJustBrewed(true);
    setCustomName('');
    window.setTimeout(() => setJustBrewed(false), 1800);
  };

  const handleRebrewSaved = (drink: CoffeeDrink) => {
    setGrain(drink.grain);
    setAroma(drink.aroma);
    setMethod(drink.method);
    cafeAudio.playPour();
    onBrewDrink({ ...drink, createdAt: Date.now() });
    setJustBrewed(true);
    window.setTimeout(() => setJustBrewed(false), 1600);
  };

  return (
    <section
      aria-label="Bancada de Preparo"
      className="relative h-full w-full overflow-hidden pt-14 bg-[#0c0907]"
    >
      {/* Painted Coffee Counter Backdrop */}
      <img
        src={ASSETS.bancada}
        alt="Bancada de madeira escura com sifão alquímico, bule de cobre, prensa francesa e frascos de grãos"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(12, 8, 5, 0.72) 0%, rgba(12, 8, 5, 0.56) 45%, rgba(10, 7, 5, 0.90) 100%)',
        }}
      />

      <div className="relative z-10 h-full w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 flex flex-col justify-between overflow-y-auto nigredo-scroll">
        {/* Top quiet heading */}
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f4e8d2] tracking-wide">
              Bancada de Preparo
            </h1>
            <p className="text-sm text-[#c8b698] mt-1">
              Escolha o grão, a nota aromática e o instrumento. Sem notas ou pressa — apenas calor e relação.
            </p>
          </div>
          {currentDrink && (
            <div className="text-right">
              <p className="text-xs text-[#bfa989]">Na xícara agora</p>
              <p className="font-display text-lg text-[#e7bc71]">{currentDrink.name}</p>
            </div>
          )}
        </div>

        {/* Main 2-column brewing workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-auto py-4 items-stretch">
          {/* Left: Artisanal Controls */}
          <div className="lg:col-span-7 bg-[#160e09]/92 border border-[#c8964e]/35 rounded-sm p-5 sm:p-6 flex flex-col gap-5">
            {/* 1. Grão / Base */}
            <div>
              <h2 className="font-display text-lg font-semibold text-[#ebd9b8] mb-2">
                1. Grão ou Infusão
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {GRAIN_IDS.map((id) => {
                  const g = COFFEE_GRAINS[id];
                  const active = grain === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        cafeAudio.playMaterialTouch('ceramic');
                        setGrain(id);
                      }}
                      className={`px-3.5 py-2.5 text-left rounded-sm border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2e1e13] border-[#d49b4b] text-[#f5e7ce]'
                          : 'bg-[#1c120c] border-[#c8964e]/25 text-[#c7b59a] hover:bg-[#261810]'
                      }`}
                    >
                      <div className="text-sm font-medium">{g.label}</div>
                      <div className="text-xs text-[#a89479] mt-0.5 line-clamp-1">{g.note}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Aroma */}
            <div>
              <h2 className="font-display text-lg font-semibold text-[#ebd9b8] mb-2">
                2. Nota Aromática
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {AROMA_IDS.map((id) => {
                  const a = COFFEE_AROMAS[id];
                  const active = aroma === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        cafeAudio.playMaterialTouch('paper');
                        setAroma(id);
                      }}
                      className={`px-3.5 py-2 text-left rounded-sm border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2e1e13] border-[#d49b4b] text-[#f5e7ce]'
                          : 'bg-[#1c120c] border-[#c8964e]/25 text-[#c7b59a] hover:bg-[#261810]'
                      }`}
                    >
                      <div className="text-sm font-medium">{a.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Método */}
            <div>
              <h2 className="font-display text-lg font-semibold text-[#ebd9b8] mb-2">
                3. Instrumento
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {METHOD_IDS.map((id) => {
                  const m = BREW_METHODS[id];
                  const active = method === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        cafeAudio.playMaterialTouch('copper');
                        setMethod(id);
                      }}
                      className={`px-3 py-2 text-center rounded-sm border text-sm transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#2e1e13] border-[#d49b4b] text-[#f5e7ce]'
                          : 'bg-[#1c120c] border-[#c8964e]/25 text-[#c7b59a] hover:bg-[#261810]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Optional Custom Name */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end pt-1">
              <div className="flex-1">
                <label
                  htmlFor="coffee-custom-name"
                  className="block text-xs text-[#bfa98a] mb-1.5"
                >
                  Nome da sua criação (opcional)
                </label>
                <input
                  id="coffee-custom-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  maxLength={36}
                  placeholder="Ex.: Silêncio de Cobre"
                  className="w-full px-3.5 py-2 text-sm text-[#f4e8d2] bg-[#100a06] border border-[#c8964e]/35 rounded-sm placeholder:text-[#7e6d56]"
                />
              </div>
              <button
                type="button"
                onClick={handleBrew}
                className="flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Flame className="w-4 h-4" />
                Preparar Café
              </button>
            </div>
          </div>

          {/* Right: Sensory Cup Preview & Saved Creations */}
          <div className="lg:col-span-5 bg-[#160e09]/92 border border-[#c8964e]/35 rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col items-center text-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <div
                  className="absolute inset-4 rounded-full pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, ${selectedGrain.colorHex} 0%, rgba(212,155,75,0.18) 65%, transparent 100%)`,
                  }}
                />
                <img
                  src={ASSETS.xicara}
                  alt="Xícara preparada na bancada"
                  referrerPolicy="no-referrer"
                  className={`w-32 h-32 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)] transition-transform duration-300 ${
                    justBrewed ? 'scale-105' : 'scale-100'
                  }`}
                />
              </div>

              <h3
                className="font-display text-2xl font-semibold text-[#f3e5cb] mt-1"
                style={{ textWrap: 'balance' }}
              >
                {customName.trim() ||
                  (currentDrink &&
                  currentDrink.grain === grain &&
                  currentDrink.aroma === aroma &&
                  currentDrink.method === method
                    ? currentDrink.name
                    : `${selectedGrain.label} · ${selectedAroma.label}`)}
              </h3>
              <p className="text-xs text-[#bfa98a] mt-1">
                {selectedMethod.label} · Vapor {selectedMethod.steamStrength >= 0.95 ? 'denso' : 'sereno'}
              </p>
              <p className="text-sm text-[#d6c6ac] mt-3 leading-relaxed max-w-sm">
                {selectedGrain.note} {selectedAroma.note}
              </p>

              {justBrewed && (
                <p className="mt-3 text-sm italic text-[#e8be74]">
                  Café servido na xícara e mantido quente no bule.
                </p>
              )}
            </div>

            {/* Saved Creations (Reprodução Simplificada) */}
            {savedDrinks.length > 0 && (
              <div className="border-t border-[#c8964e]/25 pt-3">
                <p className="text-xs text-[#b7a385] mb-2">Receitas já preparadas nesta cafeteria</p>
                <div className="flex flex-wrap gap-2">
                  {savedDrinks.slice(0, 4).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleRebrewSaved(d)}
                      className="flex items-center gap-1.5 px-3 py-1 text-xs text-[#eadbc2] bg-[#23170f] hover:bg-[#322115] border border-[#c8964e]/30 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      <Coffee className="w-3.5 h-3.5 text-[#d49b4b]" />
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Direct Navigation Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-[#c8964e]/25">
              <button
                type="button"
                onClick={() => onSelectPerspective('mesa')}
                className="px-4 py-2 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
              >
                Levar à Mesa Viva
              </button>
              <button
                type="button"
                onClick={() => onSelectPerspective('sala')}
                className="px-4 py-2 text-sm text-[#eee0c7] bg-[#241710] hover:bg-[#332116] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Servir na Sala
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
