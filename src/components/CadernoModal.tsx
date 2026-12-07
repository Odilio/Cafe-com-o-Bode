import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Download,
  Feather,
  Flame,
  FolderArchive,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEpisode } from '../game/dramaturgia';
import {
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  getCadernoPersonalityTraits,
  GOLE_DE_SILENCIO_CARDS,
  STORAGE_LOCATION_LABELS,
  ULTIMO_GOLE_EPISODES,
} from '../game/ultimoGole';
import {
  CoffeeDrink,
  EpisodeId,
  EpisodeOutcomeMode,
  InkStroke,
  JournalEntry,
  ManifestationId,
  NarrativeObjectId,
  NarrativeObjectState,
  PersonalWritingPage,
  StorageLocationId,
  UltimoGoleEpisodeId,
  WorldState,
} from '../game/types';
import { GoleDeSilencioCard } from './ultimoGole/GoleDeSilencioCard';
import { InkDrawingCanvas } from './ultimoGole/InkDrawingCanvas';

type CadernoSectionId = 'memorias' | 'escritos' | 'vestigios' | 'criacoes';

interface CadernoModalProps {
  world: WorldState;
  entries: JournalEntry[];
  completedEpisodes: EpisodeId[];
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  savedDrinks: CoffeeDrink[];
  playerNotes: string;
  showGoleDeSilencio?: boolean;
  goleDeSilencioNote?: string;
  initialSection?: CadernoSectionId;
  onUpdateGoleDeSilencio?: (note: string) => void;
  onUpdateNotes: (notes: string) => void;
  onUpsertWritingPage: (page: {
    id?: string;
    title: string;
    episodeId?: UltimoGoleEpisodeId;
    promptLabels?: string[];
    promptValues?: string[];
    body: string;
    strokes?: InkStroke[];
  }) => void;
  onCreateFreePage: () => void;
  onDeleteWritingPage: (pageId: string) => void;
  onReorderWritingPage: (pageId: string, dir: 'up' | 'down') => void;
  onRelocateVestige: (artifactId: string, location: StorageLocationId) => void;
  onDeleteVestige: (artifactId: string) => void;
  onReopenSealedLetter007: () => void;
  onToggleSavedSilenceCard: (episodeId: UltimoGoleEpisodeId) => void;
  onOpenUltimoGole?: (episodeId: UltimoGoleEpisodeId) => void;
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

function renderStrokePreviewSvg(strokes: InkStroke[] | undefined, height = 110) {
  if (!strokes || strokes.length === 0) return null;
  return (
    <svg
      viewBox="0 0 440 200"
      className="w-full rounded-[2px] border border-[#8e6b3e]/30 bg-[#ece0c8]"
      style={{ height: `${height}px` }}
      aria-label="Desenho conservado em tinta"
    >
      {strokes.map((stroke) => {
        const d = stroke.points
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ');
        return (
          <path
            key={stroke.id}
            d={d}
            fill="none"
            stroke={stroke.color}
            strokeWidth={stroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
          />
        );
      })}
    </svg>
  );
}

function downloadLocalFile(filename: string, content: string, mime: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SECTION_TABS: Array<{
  id: CadernoSectionId;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'memorias', label: 'Memórias', Icon: BookOpen },
  { id: 'escritos', label: 'Escritos pessoais', Icon: Feather },
  { id: 'vestigios', label: 'Vestígios', Icon: FolderArchive },
  { id: 'criacoes', label: 'Criações', Icon: Sparkles },
];

const RELOCATABLE_LOCATIONS: StorageLocationId[] = [
  'caderno',
  'prateleira',
  'gaveta',
  'mesa_lateral',
  'porta',
];

export const CadernoModal: React.FC<CadernoModalProps> = ({
  world,
  entries,
  completedEpisodes,
  episodeOutcomes,
  narrativeObjects,
  savedDrinks,
  playerNotes,
  showGoleDeSilencio = false,
  goleDeSilencioNote = '',
  initialSection = 'memorias',
  onUpdateGoleDeSilencio,
  onUpdateNotes,
  onUpsertWritingPage,
  onCreateFreePage,
  onDeleteWritingPage,
  onReorderWritingPage,
  onRelocateVestige,
  onDeleteVestige,
  onReopenSealedLetter007,
  onToggleSavedSilenceCard,
  onOpenUltimoGole,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<CadernoSectionId>(initialSection);
  const nb = world.personalNotebook;
  const sortedWritings = useMemo(
    () => [...nb.writings].sort((a, b) => a.order - b.order),
    [nb.writings]
  );
  const [selectedWritingId, setSelectedWritingId] = useState<string | null>(
    sortedWritings[0]?.id ?? null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedCardEpisode, setSelectedCardEpisode] = useState<UltimoGoleEpisodeId>(() => {
    const active = world.dramaturgia.activeEpisodeId;
    return ULTIMO_GOLE_EPISODES.includes(active as UltimoGoleEpisodeId)
      ? (active as UltimoGoleEpisodeId)
      : '001';
  });
  const [locationFilter, setLocationFilter] = useState<'all' | StorageLocationId>('all');
  const [showSketchOnPage, setShowSketchOnPage] = useState(false);

  const selectedWriting: PersonalWritingPage | null =
    sortedWritings.find((w) => w.id === selectedWritingId) ?? sortedWritings[0] ?? null;

  const presentObjects = Object.values(narrativeObjects).filter((obj) => obj.present);
  const patina = useMemo(() => getCadernoPersonalityTraits(world), [world]);

  const filteredVestiges = useMemo(() => {
    if (locationFilter === 'all') return nb.vestiges;
    return nb.vestiges.filter((v) => v.location === locationFilter);
  }, [nb.vestiges, locationFilter]);

  const drawingCreations = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; strokes: InkStroke[] }> = [];
    for (const v of nb.vestiges) {
      if (v.paper && v.paper.strokes.length > 0) {
        items.push({
          id: v.id,
          title: v.title,
          subtitle: v.summary,
          strokes: v.paper.strokes,
        });
      } else if (v.fire && v.fire.strokes.length > 0) {
        items.push({
          id: v.id,
          title: v.title,
          subtitle: v.fire.phrase || v.summary,
          strokes: v.fire.strokes,
        });
      }
    }
    for (const w of sortedWritings) {
      if (w.strokes && w.strokes.length > 0) {
        items.push({
          id: `writing-sketch-${w.id}`,
          title: w.title,
          subtitle: 'Traço livre desenhado na folha do caderno',
          strokes: w.strokes,
        });
      }
    }
    return items;
  }, [nb.vestiges, sortedWritings]);

  const handleClose = () => {
    cafeAudio.playNotebookClose();
    onClose();
  };

  const handleSelectTab = (id: CadernoSectionId) => {
    if (id !== activeSection) {
      cafeAudio.playPaperRustle();
      setActiveSection(id);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Caderno do Porão"
      data-testid="caderno-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#070504]/86"
    >
      <div
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[3px] overflow-hidden border border-[#7c592c]/65 shadow-[0_30px_80px_rgba(0,0,0,0.95)] text-[#26180d]"
        style={{
          background:
            'linear-gradient(180deg, #e2d4b8 0%, #dbcaa9 52%, #d2be98 100%)',
        }}
      >
        {/* Subtle physical patina ornaments reflecting player choices (never scores or judgments) */}
        {patina.hasCoffeeRing && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full border-[5px] border-[#6b4222]/12 blur-[1px]"
          />
        )}
        {patina.hasWaxImprint && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-20 top-20 w-7 h-7 rounded-full bg-[#6d221c]/14 blur-[1px]"
          />
        )}

        {/* Leather-and-Parchment Book Header */}
        <header className="shrink-0 bg-[#231912] text-[#f0e3cc] border-b border-[#8c6738]/45 px-5 sm:px-7 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="hidden sm:block w-14 h-11 rounded-[2px] overflow-hidden border border-[#b1854c]/40 shrink-0 bg-[#140e0a]">
                <img
                  src={ASSETS.cadernoPoraoCouro}
                  alt="Capa de couro envelhecido do Caderno do Porão"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f3e7d0] leading-tight">
                  Caderno do Porão
                </h2>
                <p className="text-xs italic text-[#cbb898] truncate mt-0.5">
                  {patina.patinaSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="caderno-close-btn"
              onClick={handleClose}
              aria-label="Fechar Caderno do Porão"
              className="flex items-center justify-center w-9 h-9 text-[#dccab0] hover:text-[#faf1df] hover:bg-[#38291e] rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4 Complementary Notebook Dimensions */}
          <nav
            aria-label="Dimensões do Caderno do Porão"
            className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#8c6738]/25 pt-3"
          >
            {SECTION_TABS.map(({ id, label, Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`caderno-tab-${id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSelectTab(id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-[13px] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#e3d5b9] text-[#22150b] font-semibold shadow-sm'
                      : 'text-[#d4c2a4] hover:text-[#f6ebd7] hover:bg-[#32241a]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* SECTION 1: MEMÓRIAS (Authorial literary memories, phenomena & persistent house objects) */}
        {activeSection === 'memorias' && (
          <div
            data-testid="caderno-section-memorias"
            className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left Page */}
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
                          <p className="text-sm text-[#382717] mt-1.5 leading-relaxed">
                            {entry.note}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {completedEpisodes.length > 0 && (
                <div className="pt-4 border-t border-[#8e6b3e]/30 space-y-3">
                  <h3 className="font-display text-xl font-semibold text-[#332113]">
                    Fragmentos das Manhãs Vividas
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

            {/* Right Page: Authorial Persistent House Objects (distinct from personal creations) */}
            <div className="p-6 space-y-6">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Objetos Persistentes da Casa
                </h3>
                <p className="text-xs italic text-[#5f4931] mt-0.5">
                  Objetos pertencentes às manifestações da cafeteria, distintos das suas criações pessoais.
                </p>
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
                            <li
                              key={`${obj.id}-h-${idx}`}
                              className="text-xs text-[#3b2919] leading-snug"
                            >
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
                    “Escutar não é obedecer. Dar cadeira não é entregar o trono.”
                  </p>
                  <textarea
                    id="caderno-gole-silencio-input"
                    value={goleDeSilencioNote}
                    onChange={(e) => onUpdateGoleDeSilencio?.(e.target.value)}
                    rows={3}
                    placeholder="Espaço livre para uma nota breve, se desejar..."
                    className="w-full p-3 text-sm text-[#281b10] bg-[#e9dec8] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#7e694d] resize-none leading-relaxed"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION 2: ESCRITOS PESSOAIS (Private pages, edit, draw, reorder, delete, local export) */}
        {activeSection === 'escritos' && (
          <div
            data-testid="caderno-section-escritos"
            className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] divide-y md:divide-y-0 md:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left Index of Personal Pages */}
            <aside className="p-5 flex flex-col gap-4 bg-[#d6c5a3]/55">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#2d1d10]">
                  Páginas Pessoais
                </h3>
                <button
                  type="button"
                  data-testid="caderno-new-page-btn"
                  onClick={() => {
                    cafeAudio.playPaperRustle();
                    onCreateFreePage();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova folha
                </button>
              </div>

              <p className="text-[11.5px] italic text-[#5d472f] leading-relaxed">
                Tudo o que você escreve permanece apenas neste dispositivo. Ninguém na cafeteria lê ou
                interpreta suas páginas.
              </p>

              {sortedWritings.length === 0 ? (
                <p className="text-xs italic text-[#634c33] py-2">
                  Nenhuma página pessoal iniciada ainda. Crie uma folha livre ou abra O Último Gole ao
                  final de uma xícara.
                </p>
              ) : (
                <ul className="space-y-1.5" data-testid="caderno-writings-list">
                  {sortedWritings.map((page, index) => {
                    const isSelected = selectedWriting?.id === page.id;
                    return (
                      <li
                        key={page.id}
                        className={`rounded-[2px] border transition-colors ${
                          isSelected
                            ? 'bg-[#ece0c8] border-[#7a572e]/55'
                            : 'bg-transparent border-transparent hover:bg-[#dfcfa8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              setSelectedWritingId(page.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <span className="block font-display text-sm font-semibold text-[#24160b] truncate">
                              {page.title}
                            </span>
                            <span className="block text-[11px] text-[#6d5336] truncate">
                              {page.episodeId ? `Xícara ${page.episodeId}` : 'Folha livre'}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label="Mover página para cima"
                              disabled={index === 0}
                              onClick={() => {
                                cafeAudio.playPaperRustle();
                                onReorderWritingPage(page.id, 'up');
                              }}
                              className="p-1 text-[#5c452d] hover:text-[#23150a] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Mover página para baixo"
                              disabled={index === sortedWritings.length - 1}
                              onClick={() => {
                                cafeAudio.playPaperRustle();
                                onReorderWritingPage(page.id, 'down');
                              }}
                              className="p-1 text-[#5c452d] hover:text-[#23150a] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Private Local Export Controls (§3) */}
              <div className="mt-auto pt-4 border-t border-[#8e6b3e]/30 space-y-2">
                <span className="block text-[11px] text-[#5e472f]">
                  Exportar caderno localmente
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="caderno-export-txt-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      downloadLocalFile(
                        'caderno-do-porao.txt',
                        exportPersonalWritingsAsText(world),
                        'text/plain;charset=utf-8'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#2b1c0f] bg-[#e6d7bb] hover:bg-[#d7c39f] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Texto (.txt)
                  </button>
                  <button
                    type="button"
                    data-testid="caderno-export-json-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      downloadLocalFile(
                        'caderno-do-porao.json',
                        exportPersonalWritingsAsJson(world),
                        'application/json;charset=utf-8'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#2b1c0f] bg-[#e6d7bb] hover:bg-[#d7c39f] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Backup (.json)
                  </button>
                </div>
              </div>
            </aside>

            {/* Right Active Personal Sheet Editor */}
            <div className="p-6 space-y-5 overflow-y-auto nigredo-scroll">
              {selectedWriting ? (
                <div className="space-y-4" data-testid="caderno-active-writing-page">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#8e6b3e]/28">
                    <input
                      type="text"
                      aria-label="Título da folha"
                      value={selectedWriting.title}
                      onChange={(e) => {
                        cafeAudio.playPenScratch();
                        onUpsertWritingPage({
                          ...selectedWriting,
                          title: e.target.value,
                        });
                      }}
                      className="font-display text-2xl font-semibold text-[#23150a] bg-transparent border-b border-transparent focus:border-[#8e6b3e]/60 focus:outline-none flex-1 min-w-[200px]"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSketchOnPage((v) => !v)}
                        className="px-2.5 py-1 text-xs text-[#3b2817] hover:bg-[#d6c4a2] border border-[#8e6b3e]/35 rounded-[2px] cursor-pointer whitespace-nowrap"
                      >
                        {showSketchOnPage ? 'Ocultar desenho' : 'Desenhar na folha'}
                      </button>

                      {confirmDeleteId === selectedWriting.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid="caderno-confirm-delete-page-btn"
                            onClick={() => {
                              cafeAudio.playPaperTear();
                              onDeleteWritingPage(selectedWriting.id);
                              setConfirmDeleteId(null);
                              setSelectedWritingId(null);
                            }}
                            className="px-2.5 py-1 text-xs text-[#f8ede0] bg-[#752b22] hover:bg-[#8c352a] rounded-[2px] cursor-pointer whitespace-nowrap"
                          >
                            Confirmar remoção
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-[#543f29] hover:underline cursor-pointer"
                          >
                            Manter
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label="Remover folha pessoal"
                          onClick={() => setConfirmDeleteId(selectedWriting.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#693629] hover:bg-[#ddc2b3] rounded-[2px] cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remover
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Literary prompts (if page belongs to an episode's Último Gole) */}
                  {selectedWriting.promptLabels && selectedWriting.promptLabels.length > 0 && (
                    <div className="space-y-3">
                      {selectedWriting.promptLabels.map((label, idx) => (
                        <div key={idx} className="space-y-1">
                          <label className="block font-serif-editorial italic text-sm text-[#3c2917]">
                            {label}
                          </label>
                          <textarea
                            rows={2}
                            value={selectedWriting.promptValues?.[idx] ?? ''}
                            onChange={(e) => {
                              cafeAudio.playPenScratch();
                              const nextVals = [...(selectedWriting.promptValues ?? [])];
                              while (nextVals.length <= idx) nextVals.push('');
                              nextVals[idx] = e.target.value;
                              onUpsertWritingPage({
                                ...selectedWriting,
                                promptValues: nextVals,
                              });
                            }}
                            placeholder="Espaço aberto — escreva ou deixe em silêncio..."
                            className="w-full p-2.5 text-sm text-[#24160c] bg-[#ece1cb] border border-[#8e6b3e]/35 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="caderno-page-body"
                      className="block text-xs text-[#5e472f]"
                    >
                      Escrita livre na página
                    </label>
                    <textarea
                      id="caderno-page-body"
                      rows={6}
                      value={selectedWriting.body}
                      onChange={(e) => {
                        cafeAudio.playPenScratch();
                        onUpsertWritingPage({
                          ...selectedWriting,
                          body: e.target.value,
                        });
                      }}
                      placeholder="Palavras, frases soltas ou pausas — páginas incompletas também pertencem ao caderno."
                      className="w-full p-3.5 font-serif-editorial text-[15px] text-[#24160c] bg-[#ece1cb] border border-[#8e6b3e]/38 rounded-[2px] placeholder:text-[#867154] leading-relaxed"
                    />
                  </div>

                  {(showSketchOnPage || (selectedWriting.strokes?.length ?? 0) > 0) && (
                    <div className="pt-2">
                      <InkDrawingCanvas
                        strokes={selectedWriting.strokes ?? []}
                        onAddStroke={(stroke) =>
                          onUpsertWritingPage({
                            ...selectedWriting,
                            strokes: [...(selectedWriting.strokes ?? []), stroke],
                          })
                        }
                        onUndo={() =>
                          onUpsertWritingPage({
                            ...selectedWriting,
                            strokes: (selectedWriting.strokes ?? []).slice(0, -1),
                          })
                        }
                        onClear={() =>
                          onUpsertWritingPage({
                            ...selectedWriting,
                            strokes: [],
                          })
                        }
                        height={180}
                        compact
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-6 space-y-3 border-b border-[#8e6b3e]/25">
                  <p className="font-serif-editorial italic text-sm text-[#57422c]">
                    Abra uma folha em branco quando quiser guardar uma frase, um desenho ou um fragmento
                    próprio.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      onCreateFreePage();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Abrir primeira folha livre
                  </button>
                </div>
              )}

              {/* Preserved classic Anotações da Noite scratchpad */}
              <div className="pt-4 border-t border-[#8e6b3e]/30 space-y-2">
                <label
                  htmlFor="caderno-personal-notes"
                  className="block font-display text-lg font-semibold text-[#332113]"
                >
                  Anotações Rápidas da Noite
                </label>
                <textarea
                  id="caderno-personal-notes"
                  value={playerNotes}
                  onChange={(e) => onUpdateNotes(e.target.value)}
                  rows={3}
                  placeholder="Escreva aqui qualquer percepção, hipótese ou lembrança breve..."
                  className="w-full p-3 text-sm text-[#281b10] bg-[#e8dcc5] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#7e694d] resize-none leading-relaxed"
                />
              </div>
            </div>
          </div>
        )}

        {/* SECTION 3: VESTÍGIOS (Personal kept papers, labeled jar, sealed envelope, storage space & Gole de Silêncio cards) */}
        {activeSection === 'vestigios' && (
          <div
            data-testid="caderno-section-vestigios"
            className="min-h-0 flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left: Personal Storage Space (Caderno, Prateleira, Gaveta, Porta) */}
            <div className="p-6 space-y-5">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Vestígios Pessoais & Espaço de Conservação
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Papéis dobrados, cartas lacradas, rótulos e objetos pessoais — guardados sem
                  sobrecarregar a mesa principal.
                </p>
              </div>

              {/* Filter by physical storage space */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLocationFilter('all')}
                  className={`px-2.5 py-1 rounded-[2px] border cursor-pointer transition-colors ${
                    locationFilter === 'all'
                      ? 'bg-[#362415] text-[#f3e6cf] border-[#362415]'
                      : 'border-[#8e6b3e]/35 text-[#4a3520] hover:bg-[#d8c6a6]'
                  }`}
                >
                  Todos ({nb.vestiges.length})
                </button>
                {RELOCATABLE_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocationFilter(loc)}
                    className={`px-2.5 py-1 rounded-[2px] border cursor-pointer transition-colors ${
                      locationFilter === loc
                        ? 'bg-[#362415] text-[#f3e6cf] border-[#362415]'
                        : 'border-[#8e6b3e]/35 text-[#4a3520] hover:bg-[#d8c6a6]'
                    }`}
                  >
                    {loc === 'caderno'
                      ? 'Caderno'
                      : loc === 'prateleira'
                        ? 'Prateleira'
                        : loc === 'gaveta'
                          ? 'Gaveta'
                          : loc === 'mesa_lateral'
                            ? 'Mesa lateral'
                            : 'Porta'}
                  </button>
                ))}
              </div>

              {filteredVestiges.length === 0 ? (
                <p className="text-sm italic text-[#5c4832] py-4 leading-relaxed">
                  Nenhum vestígio guardado neste espaço ainda. Ao concluir uma manhã, você pode abrir
                  O Último Gole para compor ou guardar um objeto pessoal — ou seguir em silêncio.
                </p>
              ) : (
                <ul className="space-y-4" data-testid="caderno-vestiges-list">
                  {filteredVestiges.map((artifact) => (
                    <li
                      key={artifact.id}
                      data-testid={`caderno-vestige-${artifact.id}`}
                      className="p-4 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/35 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {artifact.kind === 'frasco_003' && (
                            <img
                              src={ASSETS.frascoPessoalVidro}
                              alt="Pequeno frasco pessoal rotulado"
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-[2px] object-cover border border-[#8e6b3e]/40 shrink-0"
                            />
                          )}
                          {artifact.kind === 'carta_lacrada_007' && (
                            <img
                              src={ASSETS.envelopeLacreCera}
                              alt="Envelope fechado com lacre de cera"
                              referrerPolicy="no-referrer"
                              className="w-14 h-11 rounded-[2px] object-cover border border-[#8e6b3e]/40 shrink-0"
                            />
                          )}
                          {artifact.kind === 'mascara_002' && (
                            <img
                              src={ASSETS.mascaraFolha002}
                              alt="Folha da máscara e do rosto"
                              referrerPolicy="no-referrer"
                              className="w-10 h-13 rounded-[2px] object-cover border border-[#8e6b3e]/40 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <h4 className="font-display text-base font-semibold text-[#23150b]">
                              {artifact.title}
                            </h4>
                            <p className="text-[11px] text-[#6d5336]">
                              {STORAGE_LOCATION_LABELS[artifact.location]}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={`Remover ${artifact.title}`}
                          onClick={() => {
                            cafeAudio.playPaperTear();
                            onDeleteVestige(artifact.id);
                          }}
                          className="p-1 text-[#6b392b] hover:bg-[#ddc1b0] rounded-[2px] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-xs text-[#3b2817] leading-relaxed">{artifact.summary}</p>

                      {/* Sealed Letter 007 Privacy Protection */}
                      {artifact.kind === 'carta_lacrada_007' && artifact.paper && (
                        <div className="pt-1">
                          {artifact.paper.sealed ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#593c24] bg-[#dfd0b3] px-3 py-2 rounded-[2px]">
                              <span className="inline-flex items-center gap-1.5 italic">
                                <Lock className="w-3.5 h-3.5" />
                                Envelope fechado com lacre ({artifact.paper.waxColor})
                              </span>
                              <button
                                type="button"
                                data-testid="caderno-unseal-007-btn"
                                onClick={() => {
                                  cafeAudio.playPaperRustle();
                                  onReopenSealedLetter007();
                                }}
                                className="inline-flex items-center gap-1 text-[#2c1b0e] font-medium hover:underline cursor-pointer"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                Romper lacre para reler
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1 text-xs text-[#362415] bg-[#f2e8d4] px-3 py-2 rounded-[2px] border border-[#8e6b3e]/25">
                              {artifact.paper.frontPromptValues.map((val, i) =>
                                val.trim() ? <p key={i}>“{val.trim()}”</p> : null
                              )}
                              {artifact.paper.frontBody.trim() && (
                                <p className="italic">{artifact.paper.frontBody.trim()}</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Unsealed paper excerpt for other paper artifacts */}
                      {artifact.kind !== 'carta_lacrada_007' && artifact.paper && (
                        <div className="space-y-1 text-xs text-[#3b2919]">
                          {artifact.paper.frontPromptValues.some((v) => v.trim()) && (
                            <p className="italic">
                              Frente:{' '}
                              {artifact.paper.frontPromptValues
                                .filter((v) => v.trim())
                                .join(' · ')}
                            </p>
                          )}
                          {artifact.paper.backBody.trim() && (
                            <p className="italic">Verso: {artifact.paper.backBody.trim()}</p>
                          )}
                          {artifact.paper.torn && (
                            <p className="text-[11px] text-[#6d5336]">
                              Folha dividida simbolicamente (escritos conservados).
                            </p>
                          )}
                        </div>
                      )}

                      {/* Relocate selector */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8e6b3e]/22 text-[11px]">
                        <label className="flex items-center gap-1.5 text-[#5e472f]">
                          <span>Guardar em:</span>
                          <select
                            aria-label={`Local de conservação de ${artifact.title}`}
                            value={artifact.location}
                            onChange={(e) => {
                              cafeAudio.playPaperFold();
                              onRelocateVestige(artifact.id, e.target.value as StorageLocationId);
                            }}
                            className="bg-[#dfd0b3] border border-[#8e6b3e]/40 rounded-[2px] px-2 py-0.5 text-[#26180d] cursor-pointer"
                          >
                            {RELOCATABLE_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {STORAGE_LOCATION_LABELS[loc]}
                              </option>
                            ))}
                          </select>
                        </label>

                        {artifact.episodeId && onOpenUltimoGole && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenUltimoGole(artifact.episodeId!);
                            }}
                            className="text-[#4c341d] hover:text-[#23150a] underline underline-offset-2 cursor-pointer"
                          >
                            Revisitar na mesa
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right: Artistic Cartões do Gole de Silêncio (§7) */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Cartões do Gole de Silêncio
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Práticas literárias livres para consultar, guardar no caderno, copiar ou exportar
                  como imagem — dentro ou fora do jogo.
                </p>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {ULTIMO_GOLE_EPISODES.map((ep) => {
                  const saved = nb.savedSilenceCards.includes(ep);
                  const active = selectedCardEpisode === ep;
                  return (
                    <button
                      key={ep}
                      type="button"
                      data-testid={`caderno-silence-card-selector-${ep}`}
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        setSelectedCardEpisode(ep);
                      }}
                      className={`px-2 py-1.5 text-center text-xs rounded-[2px] border tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#362415] text-[#f3e6cf] border-[#362415] font-medium'
                          : saved
                            ? 'bg-[#e9dcc4] text-[#28190d] border-[#8c6738]/60'
                            : 'bg-transparent text-[#5a442c] border-[#8c6738]/30 hover:bg-[#d8c6a6]'
                      }`}
                    >
                      {ep}
                    </button>
                  );
                })}
              </div>

              <GoleDeSilencioCard
                episodeId={selectedCardEpisode}
                isSaved={nb.savedSilenceCards.includes(selectedCardEpisode)}
                onToggleSave={onToggleSavedSilenceCard}
              />

              {onOpenUltimoGole && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    data-testid="caderno-open-ultimo-gole-btn"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      onClose();
                      onOpenUltimoGole(selectedCardEpisode);
                    }}
                    className="text-xs text-[#4a331d] hover:text-[#1f1208] underline underline-offset-4 cursor-pointer"
                  >
                    Abrir folha de composição da Xícara {selectedCardEpisode}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION 4: CRIAÇÕES (Brewed drinks, drawings & compositions) */}
        {activeSection === 'criacoes' && (
          <div
            data-testid="caderno-section-criacoes"
            className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left: Personal Brewed Coffees */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Bebidas Preparadas na Cafeteria
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Cafés escolhidos e nomeados ao seu gosto — sem notas nem receita certa.
                </p>
              </div>

              {savedDrinks.length === 0 ? (
                <p className="text-sm italic text-[#5c4832] leading-relaxed py-2">
                  Nenhum café foi batizado ainda na bancada ou no encerramento da Xícara 008.
                </p>
              ) : (
                <ul className="space-y-3" data-testid="caderno-drinks-list">
                  {savedDrinks.map((drink) => (
                    <li
                      key={drink.id}
                      className="p-3.5 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/32 space-y-1"
                    >
                      <div className="font-display text-lg font-semibold text-[#24160c]">
                        {drink.name}
                      </div>
                      <p className="text-xs text-[#543f29]">{drink.description}</p>
                      {drink.bodyNote && (
                        <p className="text-xs italic text-[#6d5336]">“{drink.bodyNote}”</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right: Freehand Drawings & Fire/Tabletop Compositions */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Desenhos e Composições
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Traços livres em tinta, estudos da chama e composições simbólicas da mesa.
                </p>
              </div>

              {drawingCreations.length === 0 &&
              !nb.vestiges.some((v) => v.kind === 'cartoes_005' || v.kind === 'lugar_009') ? (
                <p className="text-sm italic text-[#5c4832] leading-relaxed py-2">
                  Nenhum desenho ou composição guardado ainda. Você pode desenhar livremente em
                  qualquer página de Escritos pessoais ou nas xícaras 002 e 006.
                </p>
              ) : (
                <div className="space-y-4">
                  {drawingCreations.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/32 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#24160c]">
                          {item.title}
                        </h4>
                        <Flame className="w-3.5 h-3.5 text-[#7a542d]" aria-hidden="true" />
                      </div>
                      {renderStrokePreviewSvg(item.strokes, 118)}
                      <p className="text-xs italic text-[#543f29]">{item.subtitle}</p>
                    </div>
                  ))}

                  {nb.vestiges
                    .filter((v) => v.kind === 'cartoes_005' || v.kind === 'lugar_009')
                    .map((comp) => (
                      <div
                        key={comp.id}
                        className="p-3.5 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/32 space-y-1.5"
                      >
                        <h4 className="font-display text-base font-semibold text-[#24160c]">
                          {comp.title}
                        </h4>
                        <p className="text-xs text-[#43301c] leading-relaxed">{comp.summary}</p>
                        {comp.simNao?.phrase && (
                          <p className="text-xs italic text-[#5c452d]">
                            “{comp.simNao.phrase}”
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
