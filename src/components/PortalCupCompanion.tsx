import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Compass, Thermometer, X } from 'lucide-react';
import {
  getEpisode,
  getEpisodeImplementationStatus,
  getNextEpisodeId,
  getPortalForEpisode,
  getThermometerTempC,
  HOUSE_RULES_019,
  RUPTURA1_OBJECTS,
} from '../game/dramaturgia';
import { getSceneBlueprint } from '../game/scenes';
import { DramaturgiaState, EpisodeId, PerspectiveId, WorldState } from '../game/types';

interface PortalCupCompanionProps {
  world: WorldState;
  dramaturgia: DramaturgiaState;
  cupHeat: number;
  currentPerspective: PerspectiveId;
  onGoToPerspective: (p: PerspectiveId) => void;
  onEpisodeAction: (
    episodeId: EpisodeId,
    mode:
      | 'primary'
      | 'secondary'
      | 'observe'
      | 'rule'
      | 'ruptura1_uncover'
      | 'ruptura1_approach'
      | 'ruptura1_seal'
      | 'ruptura1_conclude'
      | 'thermometer',
    payload?: string | number
  ) => void;
  onRecordReferenceReading?: (episodeId: EpisodeId) => void;
  onStartContemplative: (episodeId: EpisodeId) => void;
  onAdvanceToEpisode: (episodeId: EpisodeId) => void;
  onOpenPortalMap: () => void;
  onHideAid: () => void;
}

const PERSPECTIVE_NAMES: Record<PerspectiveId, string> = {
  sala: 'Sala',
  bancada: 'Bancada',
  mesa: 'Mesa Viva',
  limiar: 'Limiar',
};

export const PortalCupCompanion: React.FC<PortalCupCompanionProps> = ({
  world,
  dramaturgia,
  cupHeat,
  currentPerspective,
  onGoToPerspective,
  onEpisodeAction,
  onRecordReferenceReading,
  onStartContemplative,
  onAdvanceToEpisode,
  onOpenPortalMap,
  onHideAid,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(false);

  const activeId = dramaturgia.activeEpisodeId;
  const ep = getEpisode(activeId);
  const portal = getPortalForEpisode(activeId);
  const blueprint = getSceneBlueprint(activeId);
  const nextId = getNextEpisodeId(activeId);
  const completed = dramaturgia.completedEpisodes.includes(activeId);
  const outcomeMode = dramaturgia.sceneRuntime.episodeOutcomes[activeId];
  const isReferenceOnly = getEpisodeImplementationStatus(activeId) === 'reference_only';
  const referenceRead = outcomeMode === 'reference_reading';
  const inRightPlace = currentPerspective === ep.perspective;

  const sideClass =
    currentPerspective === 'bancada' || currentPerspective === 'limiar' ? 'right-4' : 'left-4';

  const currentTempC = getThermometerTempC(dramaturgia.thermometerReadings, cupHeat);

  if (collapsed) {
    return (
      <aside
        data-testid="optional-companion-aid"
        aria-label="Auxílio opcional de cena"
        className={`fixed top-16 ${sideClass} z-20 pointer-events-auto`}
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#f2e5cd] bg-[#160e09]/92 hover:bg-[#24170f] border border-[#c8964e]/40 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.7)] cursor-pointer"
        >
          <span className="text-[#d49b4b] tabular-nums">{ep.codeLabel}</span>
          <span className="font-display text-sm font-semibold">{ep.title}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#c8964e]" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      data-testid="optional-companion-aid"
      aria-label="Auxílio opcional de cena"
      className={`fixed top-16 ${sideClass} z-20 w-[335px] sm:w-[368px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-7rem)] flex flex-col bg-[#140c08]/95 border border-[#c8964e]/45 rounded-sm shadow-[0_16px_42px_rgba(0,0,0,0.85)] pointer-events-auto overflow-hidden`}
    >
      {/* Header row */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 bg-[#1c120c] border-b border-[#c8964e]/25">
        <div className="min-w-0">
          <p className="text-[10px] tracking-widest uppercase text-[#a89477] truncate">
            Auxílio Opcional · {ep.kind === 'ruptura' ? 'Câmara Liminar' : portal.title}
          </p>
          <h2 className="font-display text-lg font-semibold text-[#f4e7cf] leading-tight truncate">
            {ep.codeLabel} — {ep.title}
          </h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenPortalMap}
            aria-label="Abrir Mapa de Revisita da Nigredo"
            title="Mapa de Revisita"
            className="flex items-center justify-center w-7 h-7 text-[#d49b4b] hover:bg-[#2b1c12] rounded-sm cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Recolher auxílio"
            title="Recolher"
            className="flex items-center justify-center w-7 h-7 text-[#cbb899] hover:bg-[#2b1c12] rounded-sm cursor-pointer"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onHideAid}
            aria-label="Ocultar auxílio de cena"
            title="Ocultar [G]"
            className="flex items-center justify-center w-7 h-7 text-[#cbb899] hover:bg-[#2b1c12] rounded-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 overflow-y-auto nigredo-scroll px-4 py-3 space-y-2.5">
        <p className="text-xs italic text-[#e0c9a2] leading-relaxed">“{ep.originalQuote}”</p>

        {isReferenceOnly && !completed ? (
          <div data-testid="companion-reference-only" className="space-y-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[#c99b56]">
              Referência literária · encenação jogável pendente
            </p>
            <p className="text-xs text-[#e8dcc5] leading-relaxed">{ep.literaryBase}</p>
            <p className="text-[11px] text-[#bfa98a] leading-relaxed border-t border-[#c8964e]/18 pt-2">
              Esta xícara ainda não possui encenação jogável nesta versão. A leitura de referência
              não altera o estado do mundo nem fabrica consequências materiais.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onRecordReferenceReading && (
                <button
                  type="button"
                  data-testid="record-reference-reading-btn"
                  onClick={() => onRecordReferenceReading(activeId)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  {referenceRead ? 'Leitura registrada' : 'Registrar leitura de referência'}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPortalMap}
                className="px-2.5 py-1.5 text-xs text-[#cbb899] hover:text-[#f3e6ce] cursor-pointer whitespace-nowrap"
              >
                Abrir Mapa
              </button>
            </div>
          </div>
        ) : !completed ? (
          <>
            <p className="text-xs text-[#e8dcc5] leading-relaxed">{ep.situation}</p>

            {/* Formal Scene Gestures overview for deep scenes */}
            {blueprint && (
              <div className="p-2.5 bg-[#19110b] border border-[#c8964e]/25 rounded-sm space-y-1.5">
                <p className="text-[10px] tracking-wider uppercase text-[#c99b56]">
                  Gestos vividos na cena
                </p>
                <ul className="space-y-1">
                  {blueprint.gestures.map((g) => {
                    const done = g.done(world);
                    return (
                      <li
                        key={g.id}
                        className={`text-[11px] leading-snug ${
                          done ? 'text-[#d9b677] line-through opacity-80' : 'text-[#dfd1b8]'
                        }`}
                      >
                        • {g.label}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!blueprint && (
              <p className="text-[11px] text-[#bfa98a] leading-relaxed border-t border-[#c8964e]/18 pt-2">
                <strong className="font-medium text-[#e5be76]">Gesto:</strong> {ep.gesturePrompt}
              </p>
            )}

            {/* Special Inline Diegetic Scene: Xícara 019 — O Cardápio das Regras */}
            {activeId === '019' && inRightPlace && (
              <div className="p-2.5 bg-[#1b120b] border border-[#c8964e]/30 rounded-sm space-y-1.5">
                <p className="text-[11px] font-medium text-[#e2ba73]">
                  Regras da Casa (toque uma norma para riscá-la a lápis):
                </p>
                <div className="space-y-1">
                  {HOUSE_RULES_019.map((rule, idx) => (
                    <button
                      key={rule}
                      type="button"
                      onClick={() => onEpisodeAction('019', 'rule', idx)}
                      className="w-full text-left px-2.5 py-1.5 text-[11px] text-[#e7dac3] bg-[#24170f] hover:bg-[#332116] border border-[#c8964e]/20 rounded-sm cursor-pointer transition-colors"
                    >
                      {idx + 1}. {rule}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Special Inline Diegetic Scene: Ruptura I — O Espelho do Porão */}
            {activeId === 'ruptura_1' && inRightPlace && (
              <div className="p-2.5 bg-[#19110b] border border-[#d49b4b]/35 rounded-sm space-y-2">
                <p className="text-[11px] text-[#e2ba73]">
                  Coloque um vestígio diante do espelho escurecido ou escolha silêncio:
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {RUPTURA1_OBJECTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onEpisodeAction('ruptura_1', 'ruptura1_approach', item.id)}
                      className="px-2 py-1.5 text-[11px] text-left text-[#efe2cb] bg-[#24170f] hover:bg-[#352216] border border-[#c8964e]/25 rounded-sm cursor-pointer transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Special Inline Diegetic Scene: Xícara 036 — Termômetro */}
            {activeId === '036' && inRightPlace && (
              <div className="p-2.5 bg-[#19110b] border border-[#c8964e]/30 rounded-sm flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#e8d9be]">
                  <Thermometer className="w-4 h-4 text-[#d49b4b]" aria-hidden="true" />
                  <span>
                    Termômetro:{' '}
                    <strong className="tabular-nums text-[#f0cf8b]">{currentTempC}°C</strong>
                  </span>
                </div>
                <span className="text-[11px] text-[#b49f81] tabular-nums">
                  Medições: {dramaturgia.thermometerReadings}/3
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!inRightPlace ? (
                <button
                  type="button"
                  onClick={() => onGoToPerspective(ep.perspective)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Ir para {PERSPECTIVE_NAMES[ep.perspective]}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <>
                  {!blueprint && ep.primaryActionLabel && activeId !== 'ruptura_1' && (
                    <button
                      type="button"
                      onClick={() =>
                        onEpisodeAction(activeId, activeId === '036' ? 'thermometer' : 'primary')
                      }
                      className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      {ep.primaryActionLabel}
                    </button>
                  )}

                  {ep.secondaryActionLabel && (
                    <button
                      type="button"
                      onClick={() => onEpisodeAction(activeId, 'secondary')}
                      className="px-3 py-1.5 text-xs text-[#efe1c8] bg-[#251810] hover:bg-[#352317] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      {ep.secondaryActionLabel}
                    </button>
                  )}
                </>
              )}

              {/* Launches contemplative in-scene vignette instead of instant checkbox */}
              <button
                type="button"
                data-testid="start-contemplative-btn"
                onClick={() => onStartContemplative(activeId)}
                className="px-2 py-1 text-[11px] text-[#b39e81] hover:text-[#f0e2c8] cursor-pointer whitespace-nowrap"
              >
                Observar em silêncio
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2 border-t border-[#c8964e]/25 pt-2.5">
            <p className="text-[11px] text-[#c99b56]">
              {outcomeMode === 'observed'
                ? 'Contemplada em silêncio (fatos preservados)'
                : 'Acontecimento vivido na cena'}
            </p>
            {ep.seal && (
              <p className="text-xs font-medium text-[#ebd09a] bg-[#1e140d] border border-[#d49b4b]/35 rounded-sm px-3 py-2 leading-relaxed">
                Selo original: {ep.seal}
              </p>
            )}

            {activeId === '019' && dramaturgia.struckRuleIndex !== null && (
              <p className="text-xs text-[#cbb899] line-through decoration-[#d49b4b]">
                {HOUSE_RULES_019[dramaturgia.struckRuleIndex]}
              </p>
            )}

            <p className="text-xs text-[#f0e3cb] leading-relaxed">{ep.outcome}</p>

            <p className="text-[11px] text-[#e3bb72]">
              Vestígio conservado: <span className="font-medium">{ep.vestigeTitle}</span>
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {nextId && getEpisodeImplementationStatus(nextId) === 'playable' ? (
                <button
                  type="button"
                  data-testid="companion-advance-btn"
                  onClick={() => onAdvanceToEpisode(nextId)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  {activeId === '001' || activeId === '002' || activeId === '003'
                    ? 'Partir da cafeteria'
                    : `Seguir para ${getEpisode(nextId).codeLabel}`}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : nextId ? (
                <div
                  data-testid="companion-portal1-complete"
                  className="w-full space-y-2 pt-1 border-t border-[#c8964e]/20"
                >
                  <p className="text-[11px] text-[#d5be97] leading-relaxed">
                    Portal I concluído. A sequência seguinte ({getEpisode(nextId).codeLabel}) pertence
                    ao Portal II e ainda está em referência literária.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenPortalMap}
                    className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                  >
                    Ver Mapa de Referência
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenPortalMap}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Rever Mapa de Testes
                </button>
              )}
              <button
                type="button"
                onClick={onHideAid}
                className="px-2.5 py-1.5 text-xs text-[#cbb899] hover:text-[#f3e6ce] cursor-pointer whitespace-nowrap"
              >
                Ocultar
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
