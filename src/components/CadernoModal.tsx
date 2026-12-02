import React from 'react';
import { X } from 'lucide-react';
import { getEpisode } from '../game/dramaturgia';
import {
  CoffeeDrink,
  EpisodeId,
  EpisodeOutcomeMode,
  JournalEntry,
  ManifestationId,
  NarrativeObjectId,
  NarrativeObjectState,
} from '../game/types';

interface CadernoModalProps {
  entries: JournalEntry[];
  completedEpisodes: EpisodeId[];
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  savedDrinks: CoffeeDrink[];
  playerNotes: string;
  showGoleDeSilencio?: boolean;
  goleDeSilencioNote?: string;
  onUpdateGoleDeSilencio?: (note: string) => void;
  onUpdateNotes: (notes: string) => void;
  onClose: () => void;
}

const InkSketch: React.FC<{ id: ManifestationId }> = ({ id }) => {
  switch (id) {
    case 'ramo_no_papel':
    case 'segunda_sombra':
      return (
        <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 text-[#332215]" fill="none" aria-hidden="true">
          <path d="M16 54 C42 42, 74 28, 102 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M44 41 C40 28, 48 20, 56 22 C54 30, 51 36, 44 41 Z" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.1" />
          <path d="M68 31 C78 30, 88 35, 92 42 C82 42, 73 38, 68 31 Z" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.1" />
          <path d="M78 26 C78 16, 86 10, 94 11 C91 18, 86 24, 78 26 Z" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
    case 'inscricao_vapor':
      return (
        <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 text-[#332215]" fill="none" aria-hidden="true">
          <ellipse cx="60" cy="36" rx="22" ry="26" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="60" cy="31" r="8" stroke="currentColor" strokeWidth="1.2" />
          <path d="M51 44 Q60 52 69 44" stroke="currentColor" strokeWidth="1.2" />
          <line x1="60" y1="16" x2="60" y2="54" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
        </svg>
      );
    case 'ceu_na_xicara':
      return (
        <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 text-[#332215]" fill="none" aria-hidden="true">
          <ellipse cx="60" cy="36" rx="34" ry="18" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="46" cy="36" r="1.8" fill="currentColor" />
          <circle cx="58" cy="30" r="2.2" fill="currentColor" />
          <circle cx="71" cy="38" r="1.7" fill="currentColor" />
          <circle cx="80" cy="32" r="1.5" fill="currentColor" />
          <path d="M46 36 L58 30 L71 38 L80 32" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
        </svg>
      );
    case 'manifestacao_floral':
    case 'sombra_florida':
      return (
        <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 text-[#332215]" fill="none" aria-hidden="true">
          <path d="M60 60 C58 44, 52 34, 42 22 M60 60 C62 44, 70 34, 80 22 M60 48 L60 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="42" cy="21" r="5" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.18" />
          <circle cx="60" cy="14" r="6" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.22" />
          <circle cx="80" cy="21" r="5" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );
    case 'espelho_porao':
    default:
      return (
        <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 text-[#332215]" fill="none" aria-hidden="true">
          <path d="M36 62 L36 28 C36 14, 84 14, 84 28 L84 62" stroke="currentColor" strokeWidth="1.5" />
          <line x1="42" y1="54" x2="78" y2="54" stroke="currentColor" strokeWidth="1.1" />
          <line x1="46" y1="46" x2="74" y2="46" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="60" cy="29" r="5" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
  }
};

export const CadernoModal: React.FC<CadernoModalProps> = ({
  entries,
  completedEpisodes,
  episodeOutcomes,
  narrativeObjects,
  savedDrinks,
  playerNotes,
  showGoleDeSilencio = false,
  goleDeSilencioNote = '',
  onUpdateGoleDeSilencio,
  onUpdateNotes,
  onClose,
}) => {
  const presentObjects = Object.values(narrativeObjects).filter((obj) => obj.present);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Caderno do Porão"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#070504]/82"
    >
      <div className="relative w-full max-w-4xl max-h-[86vh] flex flex-col rounded-sm overflow-hidden border border-[#8e6734]/60 shadow-[0_28px_70px_rgba(0,0,0,0.92)] bg-[#dfd1b7] text-[#281b10]">
        {/* Aged Book Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 bg-[#d1c0a0] border-b border-[#8e6b3e]/35">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#23160c]">
              Caderno do Porão
            </h2>
            <p className="text-xs text-[#59442d]">
              Desenhos, objetos persistentes, vestígios ocorridos e cafés conservados em Nigredo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Caderno do Porão"
            className="flex items-center justify-center w-9 h-9 text-[#382616] hover:bg-[#bfa984] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-Page Spread */}
        <div className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll">
          {/* Left Page: Registered Manifestations, Persistent Objects & Livro I Vestiges */}
          <div className="p-6 space-y-6">
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#332113]">
                Fenômenos Registrados
              </h3>

              {entries.length === 0 ? (
                <p className="text-sm italic text-[#5c4832] leading-relaxed py-2">
                  As folhas ainda aguardam seu primeiro traço. Na Mesa Viva, aproxime a folha de
                  pergaminho de uma sombra independente, de um reflexo no vapor ou da planta sob luz
                  e use “Registrar”.
                </p>
              ) : (
                <ul className="space-y-4">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start gap-3 pb-4 border-b border-[#8e6b3e]/25 last:border-b-0"
                    >
                      <InkSketch id={entry.id} />
                      <div>
                        <h4 className="font-display text-lg font-semibold text-[#24160c] leading-snug">
                          {entry.title}
                        </h4>
                        <p className="text-xs text-[#6d5336] mt-0.5">{entry.family}</p>
                        <p className="text-sm text-[#382717] mt-1.5 leading-relaxed">{entry.note}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {completedEpisodes.length > 0 && (
              <div className="pt-4 border-t border-[#8e6b3e]/30 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Vestígios de Nigredo
                </h3>
                <ul className="space-y-2.5">
                  {completedEpisodes.map((epId) => {
                    const ep = getEpisode(epId);
                    const outcome = episodeOutcomes[epId];
                    return (
                      <li
                        key={epId}
                        className="pb-2.5 border-b border-[#8e6b3e]/20 last:border-b-0"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-base font-semibold text-[#24160c]">
                            {ep.codeLabel} — {ep.vestigeTitle}
                          </span>
                          <span className="text-[11px] italic text-[#6d5336]">
                            {outcome === 'observed' ? 'Contemplada em silêncio' : ep.title}
                          </span>
                        </div>
                        <p className="text-xs text-[#453220] mt-0.5 leading-relaxed">
                          {ep.vestigeNote}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Right Page: Persistent Narrative Objects, Brewed Drinks & Personal Notes */}
          <div className="p-6 flex flex-col gap-6">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#332113]">
                Objetos Persistentes da Casa
              </h3>
              <ul className="mt-3 space-y-3" data-testid="caderno-narrative-objects">
                {presentObjects.map((obj) => (
                  <li
                    key={obj.id}
                    className="pb-3 border-b border-[#8e6b3e]/22 last:border-b-0"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-base font-semibold text-[#24160c]">
                        {obj.name}
                      </span>
                      <span className="text-[11px] text-[#6d5336]">{obj.status}</span>
                    </div>
                    <p className="text-[11px] italic text-[#5c4832] mt-0.5">
                      Procedência: {obj.origin}
                    </p>
                    {obj.history.length > 0 && (
                      <ul className="mt-1.5 space-y-1 pl-3 border-l border-[#8e6b3e]/35">
                        {obj.history.slice(-3).map((entry, idx) => (
                          <li key={`${obj.id}-h-${idx}`} className="text-xs text-[#3b2919] leading-snug">
                            <span className="text-[10px] font-medium text-[#705232] mr-1.5">
                              [{entry.episodeId}]
                            </span>
                            {entry.event}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#8e6b3e]/30">
              <h3 className="font-display text-xl font-semibold text-[#332113]">
                Bebidas Preparadas
              </h3>
              {savedDrinks.length === 0 ? (
                <p className="text-sm italic text-[#5c4832] mt-2">
                  Nenhum café foi batizado ainda na bancada.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {savedDrinks.map((drink) => (
                    <li
                      key={drink.id}
                      className="pb-2.5 border-b border-[#8e6b3e]/20 last:border-b-0"
                    >
                      <div className="font-display text-base font-semibold text-[#24160c]">
                        {drink.name}
                      </div>
                      <p className="text-xs text-[#543f29] mt-0.5">{drink.description}</p>
                      {drink.bodyNote && (
                        <p className="text-[11px] italic text-[#6d5336] mt-0.5">
                          {drink.bodyNote}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {showGoleDeSilencio && (
              <div
                data-testid="caderno-gole-de-silencio"
                className="pt-4 border-t border-[#8e6b3e]/30 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="caderno-gole-silencio-input"
                    className="font-display text-xl font-semibold text-[#332113]"
                  >
                    Gole de Silêncio · Xícara 001
                  </label>
                  <span className="text-[11px] italic text-[#6d5336]">Opcional</span>
                </div>
                <p className="text-xs italic text-[#4a3723] leading-relaxed">
                  O que em você ainda vive no porão — e o que aconteceria se você apenas lhe
                  oferecesse uma cadeira, sem obedecer nem expulsar?
                </p>
                <textarea
                  id="caderno-gole-silencio-input"
                  value={goleDeSilencioNote}
                  onChange={(e) => onUpdateGoleDeSilencio?.(e.target.value)}
                  rows={3}
                  placeholder="Se quiser, deixe aqui uma frase apenas para você. Não é obrigatório responder."
                  className="w-full p-3 text-sm text-[#281b10] bg-[#e8dcc5] border border-[#8e6b3e]/40 rounded-sm placeholder:text-[#7e694d] resize-none leading-relaxed"
                />
              </div>
            )}

            <div className="flex-1 flex flex-col pt-4 border-t border-[#8e6b3e]/30">
              <label
                htmlFor="caderno-personal-notes"
                className="font-display text-xl font-semibold text-[#332113] mb-2"
              >
                Anotações da Noite
              </label>
              <textarea
                id="caderno-personal-notes"
                value={playerNotes}
                onChange={(e) => onUpdateNotes(e.target.value)}
                rows={4}
                placeholder="Escreva aqui qualquer percepção, hipótese ou lembrança desta noite..."
                className="w-full flex-1 p-3 text-sm text-[#281b10] bg-[#e8dcc5] border border-[#8e6b3e]/40 rounded-sm placeholder:text-[#7e694d] resize-none leading-relaxed"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
