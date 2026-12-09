import React, { useRef, useState } from 'react';
import { Portal1LateMorningId } from '../../game/morningsPortal1Late';
import { CellarShelfItemId016, Portal1ObjectId017, WorldState } from '../../game/types';

interface Portal1LateStagePropsProps {
  world: WorldState;
  episodeId: Portal1LateMorningId;
  isHallContemplation: boolean;
  onPlaceWaterBowl011?: () => void;
  onPlaceCleanCloth011?: () => void;
  onTraceSaltSegment012?: () => void;
  onMoveCupToSaltBoundary012?: () => void;
  onStartSugarAction013?: () => void;
  onRingBrassBell013?: () => void;
  onTestCupCordTension015?: () => void;
  onCutCord015?: (actor: 'player' | 'bode') => void;
  onMoveCupFreely015?: () => void;
  onLightLantern016?: () => void;
  onMoveLanternBeam016?: (x: number, y: number) => void;
  onInspectShelfItem016?: (item: CellarShelfItemId016) => void;
  onMoveTableObject017?: (obj: Portal1ObjectId017, x: number, y: number) => void;
  onRotateMarkedCup017?: () => void;
  onInspectSmallChair017?: () => void;
}

const OBJECT_017_LABELS: Record<Portal1ObjectId017, string> = {
  xicara_marcada: 'Xícara marcada',
  faca_limpa: 'Faca limpa',
  guardanapo_nao: 'Guardanapo “Não”',
  tigela_agua: 'Tigela de água',
  lampiao: 'Lampião',
  sal: 'Sal',
};

const SHELF_016_ITEMS: { id: CellarShelfItemId016; label: string }[] = [
  { id: 'frasco_medo', label: 'Frasco “Medo”' },
  { id: 'pano_manchado', label: 'Pano manchado' },
  { id: 'faca_limpa', label: 'Faca limpa' },
  { id: 'guardanapo_nao', label: 'Guardanapo “Não”' },
];

export const Portal1LateStageProps: React.FC<Portal1LateStagePropsProps> = ({
  world,
  episodeId,
  isHallContemplation,
  onPlaceWaterBowl011,
  onPlaceCleanCloth011,
  onTraceSaltSegment012,
  onMoveCupToSaltBoundary012,
  onStartSugarAction013,
  onRingBrassBell013,
  onTestCupCordTension015,
  onCutCord015,
  onMoveCupFreely015,
  onLightLantern016,
  onMoveLanternBeam016,
  onInspectShelfItem016,
  onMoveTableObject017,
  onRotateMarkedCup017,
  onInspectSmallChair017,
}) => {
  const [dragging017, setDragging017] = useState<Portal1ObjectId017 | null>(null);
  const board017Ref = useRef<HTMLDivElement | null>(null);
  const cellar016Ref = useRef<HTMLDivElement | null>(null);

  if (isHallContemplation) return null;

  // =========================================================================
  // 011 — O ANIMAL FERIDO
  // =========================================================================
  if (episodeId === '011') {
    const enc = world.encounter011;
    const eyesVisible = enc.animalState !== 'hidden' && enc.animalState !== 'retreated';
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        {/* Low doorway shadow with 3 dry blood marks and animal eyes/paw */}
        <div
          data-testid="cup011-blood-marks"
          className="absolute left-[11%] top-[33%] w-[210px] rounded-lg border border-stone-800/40 bg-[#0b0806]/80 px-4 py-3 backdrop-blur-[2px]"
        >
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-400">
            <span>Fresta baixa</span>
            <span className="text-amber-300/75">
              {enc.animalState === 'drinking'
                ? 'Bebendo devagar'
                : enc.animalState === 'retreated'
                  ? 'Recuou na sombra'
                  : 'Observando'}
            </span>
          </div>
          <svg viewBox="0 0 180 76" className="h-[68px] w-full">
            {/* Three dry dark crimson marks on wood */}
            <ellipse cx="32" cy="64" rx="10" ry="3.2" fill="#521d1b" opacity="0.85" />
            <ellipse cx="58" cy="67" rx="7" ry="2.4" fill="#461816" opacity="0.8" />
            <ellipse cx="78" cy="62" rx="9" ry="2.8" fill="#521d1b" opacity="0.78" />
            {/* Animal amber eyes & subtle paw behind door gap */}
            <g
              style={{
                opacity: eyesVisible ? 0.92 : 0.14,
                transform:
                  enc.animalState === 'drinking'
                    ? 'translate(28px, 10px)'
                    : enc.animalState === 'retreated'
                      ? 'translate(-12px, -4px)'
                      : 'translate(0px, 0px)',
                transition: 'opacity 700ms ease, transform 700ms ease',
              }}
            >
              <circle cx="96" cy="26" r="3.4" fill="#d9a554" />
              <circle cx="114" cy="26" r="3.4" fill="#d9a554" />
              <ellipse cx="105" cy="48" rx="13" ry="6" fill="#2c241e" stroke="#6d5642" strokeOpacity="0.45" />
            </g>
          </svg>
        </div>

        {/* Interactive water bowl */}
        <button
          type="button"
          data-testid="cup011-water-bowl"
          onClick={() => onPlaceWaterBowl011?.()}
          className="pointer-events-auto absolute rounded-full border border-amber-200/30 bg-[#1a1512]/90 px-4 py-2 text-left text-[11px] text-stone-200 shadow-[0_12px_24px_rgba(0,0,0,0.75)] transition-all duration-700 hover:border-amber-200/60"
          style={{
            left: enc.bowlPlacedNearDoor ? '18%' : '35%',
            top: enc.bowlPlacedNearDoor ? '53%' : '67%',
          }}
        >
          <span className="block text-[9px] uppercase tracking-[0.2em] text-amber-200/75">
            {enc.bowlPlacedNearDoor ? 'Tigela junto à fresta' : 'Tigela de água'}
          </span>
          <span className="font-serif text-xs text-stone-200">
            {enc.animalState === 'drinking'
              ? 'Borda úmida — metade bebida'
              : enc.bowlPlacedNearDoor
                ? 'Água quieta no chão'
                : 'Aproximar da abertura'}
          </span>
        </button>

        {/* Interactive clean cloth */}
        <button
          type="button"
          data-testid="cup011-clean-cloth"
          onClick={() => onPlaceCleanCloth011?.()}
          className="pointer-events-auto absolute rounded-md border border-stone-500/35 bg-[#2a2520]/90 px-3.5 py-2 text-left text-[11px] text-stone-200 shadow-[0_10px_20px_rgba(0,0,0,0.7)] transition-all duration-700 hover:border-amber-200/50"
          style={{
            left: enc.clothPlacedBesideBowl ? '29%' : '48%',
            top: enc.clothPlacedBesideBowl ? '55%' : '68%',
          }}
        >
          <span className="block text-[9px] uppercase tracking-[0.2em] text-stone-400">
            Pano limpo
          </span>
          <span className="font-serif text-xs text-stone-200">
            {enc.clothPlacedBesideBowl ? 'Pousado ao lado da tigela' : 'Deixar ao lado da água'}
          </span>
        </button>
      </div>
    );
  }

  // =========================================================================
  // 012 — A RAIVA QUE GUARDAVA O LIMITE
  // =========================================================================
  if (episodeId === '012') {
    const enc = world.encounter012;
    const progressPct = Math.round((enc.saltSegmentsTraced / 4) * 100);
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        <div
          data-testid="cup012-salt-boundary"
          className="pointer-events-auto absolute left-[34%] top-[61%] w-[320px] rounded-xl border border-stone-700/45 bg-[#120d0a]/86 px-4 py-3 shadow-[0_16px_32px_rgba(0,0,0,0.8)] backdrop-blur-[2px]"
        >
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-400">
            <span>Fronteira de sal</span>
            <span className="text-amber-200/80">
              {enc.flameStabilized ? 'Chama firme' : `${enc.saltSegmentsTraced}/4 trechos`}
            </span>
          </div>
          {/* Visual salt line between cup and chair */}
          <div className="relative mb-2.5 h-3 w-full overflow-hidden rounded-full bg-stone-900/90 border border-stone-800/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-stone-200/80 via-stone-100 to-stone-200/75 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {enc.saltSegmentsTraced < 4 ? (
              <button
                type="button"
                data-testid="cup012-trace-salt-btn"
                onClick={() => onTraceSaltSegment012?.()}
                className="rounded-md border border-amber-200/35 bg-amber-950/35 px-3 py-1.5 text-[11px] text-amber-100 transition hover:border-amber-200/65"
              >
                Traçar trecho de sal
              </button>
            ) : !enc.cupStoppedAtBoundary ? (
              <button
                type="button"
                data-testid="cup012-stop-cup-btn"
                onClick={() => onMoveCupToSaltBoundary012?.()}
                className="rounded-md border border-amber-200/45 bg-amber-950/45 px-3 py-1.5 text-[11px] text-amber-100 transition hover:border-amber-200/75"
              >
                Encostar xícara no limite
              </button>
            ) : (
              <span className="font-serif text-xs italic text-stone-300">
                A porcelana parou limpa antes do sal. A porta segue aberta.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 013 — O PRIMEIRO NÃO
  // =========================================================================
  if (episodeId === '013') {
    const enc = world.encounter013;
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        {/* Brass bell */}
        <button
          type="button"
          data-testid="cup013-brass-bell"
          onClick={() => onRingBrassBell013?.()}
          className={`pointer-events-auto absolute left-[35%] top-[62%] rounded-full border px-4 py-2.5 text-left shadow-[0_14px_28px_rgba(0,0,0,0.82)] transition ${
            enc.bellRung
              ? 'border-amber-200/65 bg-amber-950/55 ring-4 ring-amber-300/20'
              : 'border-amber-300/35 bg-[#1b140d]/92 hover:border-amber-200/70'
          }`}
        >
          <span className="block text-[9px] uppercase tracking-[0.22em] text-amber-300/80">
            Sineta de latão
          </span>
          <span className="font-serif text-xs text-stone-100">
            {enc.bellRung ? 'Ressoou em silêncio nítido' : 'Tocar sineta'}
          </span>
        </button>

        {/* Sugar bowl */}
        <button
          type="button"
          data-testid="cup013-sugar-bowl"
          onClick={() => onStartSugarAction013?.()}
          className="pointer-events-auto absolute left-[52%] top-[63%] rounded-lg border border-stone-600/40 bg-[#1a1613]/90 px-3.5 py-2 text-left shadow-[0_12px_24px_rgba(0,0,0,0.75)] transition hover:border-amber-200/50"
        >
          <span className="block text-[9px] uppercase tracking-[0.2em] text-stone-400">
            Açucareiro
          </span>
          <span className="font-serif text-xs text-stone-200">
            {enc.sugarDecision !== 'none'
              ? 'Pousado sem culpa'
              : enc.sugarActionStarted
                ? 'Gesto em curso'
                : 'Tocar a tampa'}
          </span>
        </button>

        {/* Napkin reading "Não" */}
        <div
          data-testid="cup013-napkin-nao"
          className="absolute left-[66%] top-[64%] rounded border border-stone-500/35 bg-[#e6dfd2]/92 px-3.5 py-2 text-[#1e1812] shadow-[0_10px_20px_rgba(0,0,0,0.65)]"
        >
          <span className="block font-serif text-sm italic tracking-wide">“Não”</span>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 015 — A FACA LIMPA
  // =========================================================================
  if (episodeId === '015') {
    const enc = world.encounter015;
    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        <div className="pointer-events-auto absolute left-[30%] top-[60%] w-[370px] rounded-xl border border-stone-700/45 bg-[#120d0a]/88 px-4 py-3 shadow-[0_16px_32px_rgba(0,0,0,0.82)]">
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-400">
            <span>Corda entre xícara e cadeira</span>
            <span className="text-amber-200/80">
              {enc.cordCut ? 'Fibras separadas' : enc.pullTestedAgainstCord ? 'Tensa' : 'Amarrada'}
            </span>
          </div>
          <svg viewBox="0 0 320 34" className="mb-2.5 h-8 w-full">
            {enc.cordCut ? (
              <>
                <path d="M12 18 Q80 24 134 20" stroke="#9e7d56" strokeWidth="3.5" fill="none" strokeDasharray="5 3" />
                <path d="M186 20 Q245 24 308 18" stroke="#9e7d56" strokeWidth="3.5" fill="none" strokeDasharray="5 3" />
              </>
            ) : (
              <line
                x1="12"
                y1="17"
                x2="308"
                y2="17"
                stroke="#b08b5f"
                strokeWidth={enc.pullTestedAgainstCord ? '4' : '3.2'}
                strokeDasharray="6 3"
              />
            )}
          </svg>
          <div className="flex flex-wrap gap-2">
            {!enc.cordCut ? (
              <>
                <button
                  type="button"
                  data-testid="cup015-test-cord-btn"
                  onClick={() => onTestCupCordTension015?.()}
                  className="rounded-md border border-stone-600/50 bg-stone-900/75 px-3 py-1.5 text-[11px] text-stone-200 hover:border-amber-200/45"
                >
                  Puxar xícara
                </button>
                <button
                  type="button"
                  data-testid="cup015-clean-knife"
                  onClick={() => onCutCord015?.('player')}
                  className="rounded-md border border-amber-200/45 bg-amber-950/45 px-3 py-1.5 text-[11px] text-amber-100 hover:border-amber-200/75"
                >
                  Cortar no ponto da corda (faca limpa)
                </button>
              </>
            ) : !enc.cupMovedFreelyAfterCut ? (
              <button
                type="button"
                data-testid="cup015-move-free-btn"
                onClick={() => onMoveCupFreely015?.()}
                className="rounded-md border border-amber-200/45 bg-amber-950/45 px-3 py-1.5 text-[11px] text-amber-100 hover:border-amber-200/75"
              >
                Deslizar a xícara livremente
              </button>
            ) : (
              <span className="font-serif text-xs italic text-stone-300">
                A faca limpa foi guardada. A xícara move-se livre e a cadeira permanece.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 016 — A LUZ QUE DESCE
  // =========================================================================
  if (episodeId === '016') {
    const enc = world.encounter016;
    const handleCellarPointer = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enc.lanternLit || !cellar016Ref.current) return;
      const rect = cellar016Ref.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      onMoveLanternBeam016?.(x, y);
    };

    return (
      <div className="pointer-events-none absolute inset-0 z-[26]">
        <div
          ref={cellar016Ref}
          data-testid="cup016-cellar-panel"
          onClick={handleCellarPointer}
          className="pointer-events-auto relative mx-auto mt-[14%] h-[230px] w-[460px] max-w-[82vw] overflow-hidden rounded-xl border border-stone-700/45 bg-[#090706]/92 p-4 shadow-[0_20px_44px_rgba(0,0,0,0.88)]"
          style={
            enc.lanternLit
              ? {
                  backgroundImage: `radial-gradient(circle 135px at ${enc.lanternX}% ${enc.lanternY}%, rgba(226,174,98,0.28), rgba(9,7,6,0.95) 75%)`,
                }
              : undefined
          }
        >
          <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-400">
            <span>Limiar do Porão — Lampião</span>
            <button
              type="button"
              data-testid="cup016-lantern"
              onClick={(e) => {
                e.stopPropagation();
                onLightLantern016?.();
              }}
              className="rounded border border-amber-300/40 bg-amber-950/45 px-2.5 py-1 text-[10px] text-amber-100 hover:border-amber-200/75"
            >
              {enc.lanternLit ? 'Lampião aceso' : 'Acender lampião'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Observation point 1: First damp stone step */}
            <button
              type="button"
              data-testid="cup016-stone-step"
              onClick={(e) => {
                e.stopPropagation();
                onMoveLanternBeam016?.(26, 54);
              }}
              className={`rounded-lg border p-3 text-left transition ${
                enc.stepsIlluminated
                  ? 'border-amber-200/45 bg-[#1b140d]/85 text-stone-100'
                  : 'border-stone-800/70 bg-black/55 text-stone-500'
              }`}
            >
              <span className="block text-[9px] uppercase tracking-[0.2em] text-amber-200/70">
                Primeiro degrau
              </span>
              <span className="mt-1 block font-serif text-xs">
                {enc.stepsIlluminated
                  ? 'Pedra úmida, poeira fina e sombra adiante.'
                  : 'Na penumbra — leve a luz até aqui.'}
              </span>
            </button>

            {/* Observation point 2: Cellar shelf */}
            <div
              data-testid="cup016-cellar-shelf"
              className={`rounded-lg border p-3 transition ${
                enc.shelfIlluminated
                  ? 'border-amber-200/45 bg-[#1b140d]/85'
                  : 'border-stone-800/70 bg-black/55'
              }`}
            >
              <span className="block text-[9px] uppercase tracking-[0.2em] text-amber-200/70">
                Prateleira do porão
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SHELF_016_ITEMS.map((item) => {
                  const seen = enc.inspectedShelfItems.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectShelfItem016?.(item.id);
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] transition ${
                        seen
                          ? 'border-amber-200/60 bg-amber-950/45 text-amber-100'
                          : 'border-stone-700/60 bg-stone-900/70 text-stone-300 hover:border-amber-200/45'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 017 — ANTES DA ORDEM
  // =========================================================================
  const enc17 = world.encounter017;

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging017 || !board017Ref.current) return;
    const rect = board017Ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onMoveTableObject017?.(dragging017, x, y);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[26]">
      {/* Immobile Small Chair facing the wall (distinct from empty adult chair) */}
      <button
        type="button"
        data-testid="cup017-cadeira-pequena"
        onClick={() => onInspectSmallChair017?.()}
        className="pointer-events-auto absolute right-[8%] top-[24%] rounded-lg border border-stone-700/45 bg-[#120d0a]/85 px-3 py-2 text-left shadow-[0_12px_24px_rgba(0,0,0,0.8)] hover:border-amber-200/45"
      >
        <span className="block text-[9px] uppercase tracking-[0.2em] text-stone-400">
          Cadeira Pequena (parede)
        </span>
        <span className="font-serif text-xs text-stone-300">
          {enc17.smallChairNoticedImmobile
            ? 'Imóvel — voltada para a parede'
            : 'Voltada para a parede'}
        </span>
      </button>

      {/* Free Portal I tabletop arrangement board — ZERO score / ZERO correct layout */}
      <div
        ref={board017Ref}
        data-testid="cup017-table-board"
        onPointerMove={handleBoardPointerMove}
        onPointerUp={() => setDragging017(null)}
        onPointerLeave={() => setDragging017(null)}
        className="pointer-events-auto relative mx-auto mt-[31%] h-[168px] w-[740px] max-w-[92vw] rounded-xl border border-stone-700/45 bg-[#140e0a]/86 p-3 shadow-[0_16px_34px_rgba(0,0,0,0.85)] backdrop-blur-[2px]"
      >
        <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-400">
          <span>Vestígios do Portal I — arraste livremente</span>
          <button
            type="button"
            data-testid="cup017-marked-cup"
            onClick={() => onRotateMarkedCup017?.()}
            className="rounded border border-amber-200/35 bg-amber-950/35 px-2.5 py-0.5 text-[10px] text-amber-100 hover:border-amber-200/65"
          >
            {enc17.markedCupRotated ? 'Lasca visível' : 'Girar xícara marcada'}
          </button>
        </div>

        {(Object.keys(OBJECT_017_LABELS) as Portal1ObjectId017[]).map((objId) => {
          const pos = enc17.objectPositions[objId];
          return (
            <button
              key={objId}
              type="button"
              data-testid={`cup017-obj-${objId}`}
              onPointerDown={() => setDragging017(objId)}
              onClick={() => {
                // Click also nudges gently for keyboard/touch accessibility without forcing a layout
                const nudgeY = pos.y > 60 ? pos.y - 12 : pos.y + 12;
                onMoveTableObject017?.(objId, pos.x, nudgeY);
              }}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute cursor-grab whitespace-nowrap rounded-md border border-stone-500/45 bg-[#241a13]/95 px-2.5 py-1 text-[10px] font-medium text-stone-200 shadow-md active:cursor-grabbing hover:border-amber-200/60"
            >
              {OBJECT_017_LABELS[objId]}
            </button>
          );
        })}
      </div>
    </div>
  );
};
