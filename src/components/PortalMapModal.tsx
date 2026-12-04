import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  getEpisode,
  getEpisodeImplementationStatus,
  getPortalForEpisode,
  PORTALS,
} from '../game/dramaturgia';
import { EpisodeId, EpisodeOutcomeMode, PortalId } from '../game/types';

interface PortalMapModalProps {
  activeEpisodeId: EpisodeId;
  completedEpisodes: EpisodeId[];
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  isSandbox: boolean;
  onSelectEpisode: (episodeId: EpisodeId) => void;
  onExitSandbox?: () => void;
  onClose: () => void;
}

const PERSPECTIVE_LABELS: Record<string, string> = {
  sala: 'Sala',
  bancada: 'Bancada',
  mesa: 'Mesa Viva',
  limiar: 'Limiar',
};

const LOOP_STEPS = [
  { title: 'Xícara Literária', desc: 'História, objeto e reflexão' },
  { title: 'Situação Jogável', desc: 'Algo acontece na cafeteria' },
  { title: 'Gesto do Jogador', desc: 'Manipulação, escolha ou observação' },
  { title: 'Transformação', desc: 'O ambiente ou a relação se modifica' },
  { title: 'Vestígio', desc: 'Uma possibilidade permanece no mundo' },
];

export const PortalMapModal: React.FC<PortalMapModalProps> = ({
  activeEpisodeId,
  completedEpisodes,
  episodeOutcomes,
  isSandbox,
  onSelectEpisode,
  onExitSandbox,
  onClose,
}) => {
  const initialPortal = getPortalForEpisode(activeEpisodeId).id;
  const [selectedPortalId, setSelectedPortalId] = useState<PortalId>(initialPortal);

  const currentPortal = PORTALS.find((p) => p.id === selectedPortalId) ?? PORTALS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mapa de Revisita e Testes (Sandbox)"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#070504]/86"
    >
      <div className="relative w-full max-w-5xl max-h-[88vh] flex flex-col rounded-sm overflow-hidden border border-[#c8964e]/45 shadow-[0_28px_72px_rgba(0,0,0,0.94)] bg-[#140d08] text-[#ede2cc]">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-4 bg-[#1b120c] border-b border-[#c8964e]/30">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#bfa888]">
              Horizonte planejado: Livro I — Nigredo (85 xícaras · 5 portais · 5 rupturas)
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#f5e8d0] mt-0.5">
              Revisitar Xícara / Mapa de Testes
            </h2>
            <p className="text-xs text-[#cbb899] mt-1 max-w-2xl">
              Cadastradas nesta versão: 36 xícaras e 2 rupturas (consolidação atual: Prólogo e
              001–010). Saltar por aqui abre um ambiente isolado de revisita sem alterar sua
              campanha salva.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isSandbox && onExitSandbox && (
              <button
                type="button"
                onClick={onExitSandbox}
                className="px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e5ae60] rounded-sm cursor-pointer whitespace-nowrap"
              >
                Voltar à Campanha
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Mapa de Revisita"
              className="flex items-center justify-center w-9 h-9 text-[#d9c7aa] hover:bg-[#2c1d13] rounded-sm transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 5-step cycle strip */}
        <div className="shrink-0 px-6 py-3 bg-[#100a06] border-b border-[#c8964e]/20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {LOOP_STEPS.map((step, i) => (
              <div
                key={step.title}
                className="px-3 py-1.5 bg-[#1d130c] border border-[#c8964e]/25 rounded-sm flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#e7bd73]">
                  <span>{step.title}</span>
                  {i < LOOP_STEPS.length - 1 && (
                    <span aria-hidden="true" className="hidden lg:inline text-[#8e6a3a] text-[11px]">
                      →
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#b49f81] leading-snug mt-0.5">{step.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Portal Tabs */}
        <div
          role="tablist"
          aria-label="Portais do Livro I — Nigredo"
          className="shrink-0 flex flex-wrap items-center gap-2 px-6 py-3 bg-[#160f0a] border-b border-[#c8964e]/25"
        >
          {PORTALS.map((portal) => {
            const active = portal.id === selectedPortalId;
            return (
              <button
                key={portal.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedPortalId(portal.id)}
                className={`px-4 py-2 text-left rounded-sm border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2c1d12] border-[#d49b4b] text-[#f6e9d1]'
                    : 'bg-[#1a110b] border-[#c8964e]/22 text-[#bfa98a] hover:bg-[#24170f] hover:text-[#eee1ca]'
                }`}
              >
                <div className="font-display text-base font-semibold leading-tight">
                  {portal.title}
                </div>
                <div className="text-[11px] text-[#b8a283] mt-0.5">{portal.rangeLabel}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Portal Episodes & Liminal Rupture Chamber */}
        <div className="min-h-0 flex-1 p-6 space-y-5 overflow-y-auto nigredo-scroll">
          <div className="pb-3 border-b border-[#c8964e]/22">
            <h3 className="font-display text-2xl font-semibold text-[#f3e5cc]">
              {currentPortal.title}
            </h3>
            <p className="font-display italic text-base text-[#d9bc8e] mt-0.5">
              “{currentPortal.subtitle}”
            </p>
            <p className="text-xs sm:text-sm text-[#bfb097] mt-1.5 max-w-3xl leading-relaxed">
              {currentPortal.summary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentPortal.episodeIds.map((epId) => {
              const ep = getEpisode(epId);
              const isActive = epId === activeEpisodeId;
              const isDone = completedEpisodes.includes(epId);
              const outcome = episodeOutcomes[epId];
              const implStatus = getEpisodeImplementationStatus(epId);
              const isReferenceOnly = implStatus === 'reference_only';
              const isRupture = ep.kind === 'ruptura';

              const statusText = isDone
                ? outcome === 'observed'
                  ? ' · Contemplada em silêncio'
                  : ' · Vivida na cena'
                : outcome === 'reference_reading'
                  ? ' · Leitura registrada'
                  : isActive
                    ? ' · Em curso'
                    : isReferenceOnly
                      ? ' · Referência literária'
                      : ' · Jogável';

              return (
                <button
                  key={epId}
                  type="button"
                  data-testid={`map-ep-${epId}`}
                  data-impl-status={implStatus}
                  onClick={() => onSelectEpisode(epId)}
                  className={`text-left p-4 rounded-sm border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isRupture ? 'md:col-span-2 lg:col-span-3' : ''
                  } ${
                    isActive
                      ? 'bg-[#2c1d12] border-[#d49b4b]'
                      : isRupture
                        ? 'bg-[#20160f] border-[#d49b4b]/55 hover:bg-[#2b1d13]'
                        : isDone
                          ? 'bg-[#1c140d] border-[#8c6c3b]/45 hover:bg-[#251910]'
                          : isReferenceOnly
                            ? 'bg-[#140e09] border-[#c8964e]/16 hover:bg-[#1d140d] hover:border-[#c8964e]/35'
                            : 'bg-[#18100a] border-[#c8964e]/28 hover:bg-[#22160e] hover:border-[#c8964e]/50'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-xs text-[#bfa98a]">
                      <span className="tabular-nums text-[#d49b4b] font-medium">
                        {isRupture ? `Câmara Liminar · ${ep.codeLabel}` : `Xícara ${ep.codeLabel}`}
                      </span>
                      <span className="text-right">
                        {PERSPECTIVE_LABELS[ep.perspective]}
                        {statusText}
                      </span>
                    </div>
                    <h4 className="font-display text-lg font-semibold text-[#f4e7cf] mt-1 leading-snug">
                      {ep.title}
                    </h4>
                    <p className="text-xs italic text-[#d4bc96] mt-1 leading-relaxed">
                      “{ep.originalQuote}”
                    </p>
                    {isRupture && ep.seal && (
                      <p className="text-xs text-[#e5be76] mt-1.5">
                        Selo original: {ep.seal}
                      </p>
                    )}
                  </div>

                  {isDone ? (
                    <p className="text-[11px] italic text-[#d8b77d] border-t border-[#c8964e]/20 pt-2">
                      Vestígio: {ep.vestigeTitle}
                    </p>
                  ) : isReferenceOnly ? (
                    <p className="text-[11px] text-[#9c8a72] border-t border-[#c8964e]/15 pt-2">
                      Referência literária · encenação jogável pendente
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#a9967c] border-t border-[#c8964e]/15 pt-2 line-clamp-2">
                      {ep.situation}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {currentPortal.partial && (
            <p className="text-xs italic text-[#a89477] pt-2 border-t border-[#c8964e]/18">
              Horizonte definitivo do jogo (Livro I — Nigredo · 85 xícaras, 5 portais e 5 rupturas):
              esta versão inclui as xícaras 001–036 e as Rupturas I–II. O restante do Portal III
              (037–051 · Ruptura III — A Xícara que Soube Antes), o Portal IV (052–068 · Ruptura IV —
              O Espelho Partido em Dois) e o Portal V (069–085 · Ruptura V — A Chave Devolvida,
              encerramento próprio da Nigredo) serão produzidos nas etapas seguintes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
