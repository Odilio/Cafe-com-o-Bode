import React, { useState } from 'react';
import { Coffee, Droplets, Flame, Sparkles, Tag } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { APOTHECARY_JARS_003 } from '../game/scenes';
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
  DramaturgiaState,
  JarId,
  NarrativeObjectId,
  NarrativeObjectState,
  PerspectiveId,
} from '../game/types';

interface BancadaViewProps {
  currentDrink: CoffeeDrink | null;
  savedDrinks: CoffeeDrink[];
  buleFill: number;
  dramaturgia: DramaturgiaState;
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  onBrewDrink: (drink: CoffeeDrink) => void;
  onRefillBule: () => void;
  onOpenJar: (jarId: JarId) => void;
  onTouchCrack003: () => void;
  onLabelMedoJar: () => void;
  onSelectPerspective: (p: PerspectiveId) => void;
}

const GRAIN_IDS: CoffeeGrainId[] = ['meia_noite', 'cinza_antiga', 'raiz_funda', 'orvalho_vidro'];
const AROMA_IDS: CoffeeAromaId[] = ['cardamomo', 'laranja_queimada', 'musgo_doce', 'cedro_fumaca'];
const METHOD_IDS: BrewMethodId[] = ['sifao', 'prensa', 'bule_cobre'];

const JAR_GLASS_TINTS: Record<JarId, string> = {
  cinza_umida: '#2b2d30',
  raiz_fria: '#2a2218',
  medo_escuro: '#18181f',
  cedro_antigo: '#312117',
};

type BancadaMode = 'artesanal' | 'simplificado';

export const BancadaView: React.FC<BancadaViewProps> = ({
  currentDrink,
  savedDrinks,
  buleFill,
  dramaturgia,
  narrativeObjects,
  onBrewDrink,
  onRefillBule,
  onOpenJar,
  onTouchCrack003,
  onLabelMedoJar,
  onSelectPerspective,
}) => {
  const [mode, setMode] = useState<BancadaMode>('artesanal');
  const [grain, setGrain] = useState<CoffeeGrainId>(currentDrink?.grain ?? 'meia_noite');
  const [aroma, setAroma] = useState<CoffeeAromaId>(currentDrink?.aroma ?? 'cardamomo');
  const [method, setMethod] = useState<BrewMethodId>(currentDrink?.method ?? 'sifao');
  const [customName, setCustomName] = useState<string>('');
  const [justBrewed, setJustBrewed] = useState<boolean>(false);

  // Tactile artisanal progression state
  const [grindLevel, setGrindLevel] = useState<number>(0); // 0..3
  const [pourLevel, setPourLevel] = useState<number>(0); // 0..3
  const [aromaAdded, setAromaAdded] = useState<boolean>(false);
  const [activeJarNote, setActiveJarNote] = useState<string | null>(null);

  const rt = dramaturgia.sceneRuntime;
  const selectedGrain = COFFEE_GRAINS[grain];
  const selectedAroma = COFFEE_AROMAS[aroma];
  const selectedMethod = BREW_METHODS[method];
  const bulePct = Math.round(buleFill * 100);

  // Progressive narrative gating: apothecary jars & chalkboard enter once Xícara 003 is introduced
  const jarsIntroduced =
    dramaturgia.activeEpisodeId === '003' ||
    dramaturgia.completedEpisodes.includes('002') ||
    dramaturgia.completedEpisodes.includes('003') ||
    dramaturgia.medoLabeled ||
    narrativeObjects.frasco_medo.present;

  const grindFineness = [24, 48, 74, 96][grindLevel] ?? 62;
  const pourRhythm = [28, 54, 78, 96][pourLevel] ?? 65;

  const previewDrink = createCoffeeDrink({
    grain,
    aroma,
    method,
    customName,
    prepMode: mode === 'artesanal' ? 'artesanal' : 'rapido',
    grindFineness,
    pourRhythm,
    aromaInfusion: mode === 'artesanal' ? aromaAdded : true,
  });

  const handleBrew = () => {
    const drink = createCoffeeDrink({
      grain,
      aroma,
      method,
      customName,
      prepMode: mode === 'artesanal' ? 'artesanal' : 'rapido',
      grindFineness,
      pourRhythm,
      aromaInfusion: mode === 'artesanal' ? aromaAdded : true,
    });
    cafeAudio.playPour();
    onBrewDrink(drink);
    setJustBrewed(true);
    setCustomName('');
    setGrindLevel(0);
    setPourLevel(0);
    setAromaAdded(false);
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

  const handleGrindStep = () => {
    cafeAudio.playMaterialTouch('ceramic');
    setGrindLevel((prev) => Math.min(3, prev + 1));
  };

  const handlePourStep = () => {
    cafeAudio.playPour();
    setPourLevel((prev) => Math.min(3, prev + 1));
  };

  const handleJarClick = (jarId: JarId) => {
    const def = APOTHECARY_JARS_003.find((j) => j.id === jarId);
    onOpenJar(jarId);
    if (def) {
      setActiveJarNote(def.sensoryText);
    }
  };

  const isArtisanalReady = grindLevel >= 1 && pourLevel >= 1;

  return (
    <section
      aria-label="Bancada de Preparo"
      className="relative h-full w-full overflow-hidden pt-14 bg-[#0c0907]"
    >
      {/* LAYER 1 — COUNTER BACKDROP */}
      <img
        src={ASSETS.bancada}
        alt="Bancada de madeira escura com sifão alquímico, bule de cobre, prensa francesa e frascos de grãos"
        referrerPolicy="no-referrer"
        data-layer="bancada-backdrop"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(12, 8, 5, 0.76) 0%, rgba(12, 8, 5, 0.62) 45%, rgba(10, 7, 5, 0.92) 100%)',
        }}
      />

      <div className="relative z-10 h-full w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 flex flex-col gap-4 overflow-y-auto nigredo-scroll">
        {/* Top quiet heading & mode switch */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f4e8d2] tracking-wide">
              Bancada Artesanal
            </h1>
            <p className="text-sm text-[#c8b698] mt-1">
              Sem receita obrigatória — moa o grão, regule o ritmo da água e sirva sem pressa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Modo de preparo na bancada"
              className="flex items-center bg-[#140d08]/92 border border-[#c8964e]/35 rounded-sm p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'artesanal'}
                onClick={() => setMode('artesanal')}
                className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'artesanal'
                    ? 'bg-[#d49b4b] text-[#150d08]'
                    : 'text-[#cdbba0] hover:text-[#f4e7d0]'
                }`}
              >
                Preparo Artesanal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'simplificado'}
                onClick={() => setMode('simplificado')}
                className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'simplificado'
                    ? 'bg-[#d49b4b] text-[#150d08]'
                    : 'text-[#cdbba0] hover:text-[#f4e7d0]'
                }`}
              >
                Configurador Rápido
              </button>
            </div>

            <button
              type="button"
              data-testid="bancada-refill-bule"
              onClick={() => {
                cafeAudio.playPour();
                onRefillBule();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f2e4cb] bg-[#24160e]/92 hover:bg-[#362216] border border-[#c8964e]/40 rounded-sm cursor-pointer whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5 text-[#d49b4b]" />
              Encher Bule ({bulePct}%)
            </button>
          </div>
        </div>

        {/* SCENE 003 — APOTHECARY JARS & CHALKBOARD (enters the world only once narratively introduced) */}
        {jarsIntroduced && (
          <div
            data-testid="bancada-jars-shelf"
            className="bg-[#140d08]/94 border border-[#c8964e]/35 rounded-sm p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Chalkboard (Quadro Negro) */}
              <div className="lg:col-span-4 bg-[#101213] border-2 border-[#4d3824] rounded-sm p-4 min-h-[124px] flex flex-col items-center justify-center text-center shadow-inner relative overflow-hidden">
                <span className="text-[10px] tracking-[0.22em] text-[#7c7f82] uppercase">
                  Quadro Negro da Bancada
                </span>
                {rt.scene003ChalkMedoVisible || dramaturgia.medoLabeled ? (
                  <>
                    <p
                      data-testid="chalkboard-medo-word"
                      className="mt-2 font-display text-3xl tracking-[0.26em] text-[#e8e3d6]"
                      style={{ textShadow: '0 0 12px rgba(232,227,214,0.28)' }}
                    >
                      MEDO
                    </p>
                    <p className="mt-1 text-[11px] italic text-[#9fa4a6]">
                      {dramaturgia.medoLabeled
                        ? 'A palavra permanece legível no giz, sem avaliação.'
                        : 'As letras emergiram sozinhas no giz apagado.'}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs italic text-[#7a7d80]">
                    Ardósia escura com marcas gastas de palavras apagadas. Abra os frascos da prateleira.
                  </p>
                )}
              </div>

              {/* 4 Interactive Dark Glass Jars + Cracked Cup on Shelf */}
              <div className="lg:col-span-8 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[#ebd9b8]">
                    Prateleira de Frascos Escuros
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="touch-crack-003-btn"
                      onClick={onTouchCrack003}
                      className="px-3 py-1 text-[11px] text-[#ded0b6] bg-[#1e140d] hover:bg-[#2d1e14] border border-[#c8964e]/30 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      {rt.scene003CrackTouched
                        ? 'Rachadura reconhecida na prateleira'
                        : 'Tocar rachadura da xícara na prateleira'}
                    </button>
                    {rt.scene003ChalkMedoVisible && !dramaturgia.medoLabeled && (
                      <button
                        type="button"
                        data-testid="label-medo-jar-btn"
                        onClick={onLabelMedoJar}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e5ae60] rounded-sm cursor-pointer whitespace-nowrap"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        Colar etiqueta “Medo” no Frasco III
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {APOTHECARY_JARS_003.map((jar) => {
                    const isOpened = rt.scene003OpenedJars.includes(jar.id);
                    const isMedoLabeled = Boolean(jar.triggersChalkMedo) && dramaturgia.medoLabeled;
                    return (
                      <button
                        key={jar.id}
                        type="button"
                        data-testid={`jar-${jar.id}`}
                        onClick={() => handleJarClick(jar.id)}
                        className={`group flex flex-col items-center p-3 rounded-sm border transition-colors cursor-pointer text-center ${
                          isMedoLabeled
                            ? 'bg-[#261a11] border-[#d49b4b]/70'
                            : isOpened
                              ? 'bg-[#21150e] border-[#c8964e]/50'
                              : 'bg-[#170f0a] border-[#c8964e]/25 hover:bg-[#22160f]'
                        }`}
                      >
                        <div className="relative w-11 h-14 flex items-center justify-center">
                          <svg viewBox="0 0 44 56" className="w-full h-full" aria-hidden="true">
                            <rect
                              x="16"
                              y={isOpened ? '1' : '6'}
                              width="12"
                              height="7"
                              rx="1.5"
                              fill="#9a7248"
                              stroke="#2b1b0e"
                              strokeWidth="0.9"
                            />
                            <path
                              d="M16 13 L28 13 L29 19 C35 22, 37 28, 37 36 L37 49 C37 52, 34 54, 30 54 L14 54 C10 54, 7 52, 7 49 L7 36 C7 28, 9 22, 15 19 Z"
                              fill={JAR_GLASS_TINTS[jar.id]}
                              stroke="#8a7459"
                              strokeWidth="1.1"
                            />
                            <path
                              d="M12 27 L12 46"
                              stroke="#e6dac4"
                              strokeWidth="1.4"
                              opacity="0.28"
                              strokeLinecap="round"
                            />
                            {isMedoLabeled && (
                              <g>
                                <rect
                                  x="10"
                                  y="30"
                                  width="24"
                                  height="14"
                                  rx="1"
                                  fill="#dfd0b2"
                                  stroke="#684c2a"
                                  strokeWidth="0.8"
                                />
                                <text
                                  x="22"
                                  y="40"
                                  textAnchor="middle"
                                  fontSize="7.5"
                                  fontFamily="Georgia, serif"
                                  fill="#24150a"
                                  fontWeight="bold"
                                >
                                  Medo
                                </text>
                              </g>
                            )}
                          </svg>
                        </div>
                        <span className="mt-1.5 text-xs font-medium text-[#f0e2c9]">
                          {isMedoLabeled ? 'Frasco · Medo' : isOpened ? jar.finalLabel : jar.initialLabel}
                        </span>
                        <span className="text-[10px] text-[#a9967a] mt-0.5">
                          {isMedoLabeled
                            ? 'Rotulado'
                            : isOpened
                              ? 'Aberto · cheiro sentido'
                              : 'Destampar'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeJarNote && (
                  <p className="text-xs italic text-[#e2cfa9] bg-[#1c120b] border-l-2 border-[#d49b4b] px-3 py-1.5">
                    {activeJarNote}
                  </p>
                )}

                {dramaturgia.medoLabeled && dramaturgia.activeEpisodeId === '003' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#c8964e]/25">
                    <p className="text-xs text-[#e5cfa6]">
                      O frasco “Medo” agora repousa nomeado na prateleira. Na Mesa Viva, a noite já segue adiante.
                    </p>
                    <button
                      type="button"
                      data-testid="scene-003-go-mesa-next"
                      onClick={() => onSelectPerspective('mesa')}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      Seguir para a Mesa Viva (004)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MAIN BREWING WORKSPACE (Artisanal Craft OR Simplified Configurator) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pb-4">
          <div className="lg:col-span-7 bg-[#160e09]/92 border border-[#c8964e]/35 rounded-sm p-5 flex flex-col gap-4">
            {mode === 'artesanal' ? (
              <>
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <h2 className="font-display text-lg font-semibold text-[#ebd9b8]">
                      1. Escolher e Moer o Grão
                    </h2>
                    <span className="text-xs text-[#bfa98a]">
                      {grindLevel === 0
                        ? 'Grão inteiro (moagem grossa)'
                        : grindLevel === 1
                          ? 'Moagem grossa'
                          : grindLevel === 2
                            ? 'Moagem média equilibrada'
                            : 'Moagem fina e densa'}
                    </span>
                  </div>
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
                            setGrindLevel(0);
                          }}
                          className={`px-3 py-2 text-left rounded-sm border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2e1e13] border-[#d49b4b] text-[#f5e7ce]'
                              : 'bg-[#1c120c] border-[#c8964e]/25 text-[#c7b59a] hover:bg-[#261810]'
                          }`}
                        >
                          <div className="text-sm font-medium">{g.label}</div>
                          <div className="text-[11px] text-[#a89479] mt-0.5 line-clamp-1">{g.note}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <button
                      type="button"
                      data-testid="artisanal-grind-btn"
                      onClick={handleGrindStep}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#f2e4cb] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/45 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      {grindLevel < 3 ? 'Girar Moedor Manual' : 'Pó fino pronto no filtro'}
                    </button>
                    <div className="flex-1 h-1.5 bg-[#110a06] border border-[#c8964e]/25 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#c99145] transition-all duration-300"
                        style={{ width: `${(grindLevel / 3) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#c8964e]/20 pt-3">
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <h2 className="font-display text-lg font-semibold text-[#ebd9b8]">
                      2. Instrumento e Ritmo da Água
                    </h2>
                    <span className="text-xs text-[#bfa98a]">
                      {pourLevel === 0
                        ? 'Despejo breve'
                        : pourLevel === 1
                          ? 'Pré-infusão (blooming)'
                          : pourLevel === 2
                            ? 'Extração serena'
                            : 'Despejo lento em espiral'}
                    </span>
                  </div>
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
                          className={`px-3 py-1.5 text-center rounded-sm border text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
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
                  <div className="mt-2.5 flex items-center gap-3">
                    <button
                      type="button"
                      data-testid="artisanal-pour-btn"
                      onClick={handlePourStep}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#f2e4cb] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/45 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      <Droplets className="w-3.5 h-3.5 text-[#d49b4b]" />
                      {pourLevel === 0
                        ? 'Verter 1º fio (Blooming)'
                        : pourLevel < 3
                          ? 'Continuar vertendo água'
                          : 'Infusão assentada'}
                    </button>
                    <div className="flex-1 h-1.5 bg-[#110a06] border border-[#c8964e]/25 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#e3aa58] transition-all duration-300"
                        style={{ width: `${(pourLevel / 3) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#c8964e]/20 pt-3">
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <h2 className="font-display text-lg font-semibold text-[#ebd9b8]">
                      3. Nota Aromática
                    </h2>
                    <span className="text-xs text-[#bfa98a]">
                      {aromaAdded ? `Infundido: ${selectedAroma.label}` : 'Opcional (extrato puro)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {AROMA_IDS.map((id) => {
                      const a = COFFEE_AROMAS[id];
                      const active = aroma === id && aromaAdded;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            cafeAudio.playMaterialTouch('paper');
                            if (aroma === id && aromaAdded) {
                              setAromaAdded(false);
                            } else {
                              setAroma(id);
                              setAromaAdded(true);
                            }
                          }}
                          className={`px-3 py-2 text-left rounded-sm border transition-colors cursor-pointer ${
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

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end border-t border-[#c8964e]/20 pt-3">
                  <div className="flex-1">
                    <label
                      htmlFor="coffee-custom-name"
                      className="block text-xs text-[#bfa98a] mb-1.5"
                    >
                      Nome da sua xícara (opcional)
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
                    data-testid="artisanal-serve-btn"
                    onClick={handleBrew}
                    className={`flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isArtisanalReady
                        ? 'text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60]'
                        : 'text-[#f2e4cb] bg-[#2e1e13] hover:bg-[#3f291a] border border-[#d49b4b]/50'
                    }`}
                  >
                    <Flame className="w-4 h-4" />
                    {isArtisanalReady ? 'Servir Café Artesanal' : 'Servir Agora'}
                  </button>
                </div>
              </>
            ) : (
              <>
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

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end pt-1">
                  <div className="flex-1">
                    <label
                      htmlFor="coffee-custom-name-quick"
                      className="block text-xs text-[#bfa98a] mb-1.5"
                    >
                      Nome da sua criação (opcional)
                    </label>
                    <input
                      id="coffee-custom-name-quick"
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
                    data-testid="quick-serve-btn"
                    onClick={handleBrew}
                    className="flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flame className="w-4 h-4" />
                    Preparar Café
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right: Live Sensory Extraction Preview & Saved Creations */}
          <div className="lg:col-span-5 bg-[#160e09]/92 border border-[#c8964e]/35 rounded-sm p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col items-center text-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <div
                  className="absolute inset-4 rounded-full pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, ${selectedGrain.colorHex} 0%, rgba(212,155,75,${
                      0.14 + pourLevel * 0.08
                    }) 65%, transparent 100%)`,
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
                {selectedMethod.label} · Vapor {Math.round(previewDrink.steamStrength * 100)}% · Calor{' '}
                {Math.round(previewDrink.initialHeat * 100)}% · Volume{' '}
                {Math.round(previewDrink.initialFill * 100)}%
              </p>
              <p className="text-xs italic text-[#e1caa2] mt-2 leading-relaxed max-w-sm">
                {previewDrink.bodyNote}
              </p>
              <p className="text-xs text-[#c7b59a] mt-1.5 leading-relaxed max-w-sm">
                {selectedGrain.note} {selectedAroma.note}
              </p>

              {justBrewed && (
                <p className="mt-3 flex items-center gap-1.5 text-sm italic text-[#e8be74]">
                  <Sparkles className="w-4 h-4" />
                  Café servido na xícara da Mesa Viva com suas propriedades de extração.
                </p>
              )}
            </div>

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
