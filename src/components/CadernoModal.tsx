import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  Feather,
  Flame,
  FolderArchive,
  Lamp,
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
  isAnatomiaUnveilingUnlocked,
  NIGREDO_UNVEILINGS,
  TOTAL_ANATOMIA_UNVEILINGS,
} from '../game/anatomiaInvisivel';
import { getAllCorrespondenceItems } from '../game/correspondence';
import { NEXT_STAGE_ASSETS } from '../game/nextStageAssets';
import {
  deriveOpticalLabFromTable,
  detectOpticalVisualDiscoveries,
  evaluateOpticalLab,
  OPTICAL_LAB_PRESETS,
  OpticalLabState,
} from '../game/opticalLab';
import {
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  FULL_BACKUP_DRAFT_DISCLOSURE,
  getCadernoPersonalityTraits,
  getTextualEpisodeDraftForNotebook,
  getUnlockedSilenceCardEpisodes,
  isUltimoGoleEpisodeUnlocked,
  resolveBookSpreadEpisodeRightSide,
  SEALED_LETTER_PRIVACY_DISCLOSURE,
  STORAGE_LOCATION_LABELS,
} from '../game/ultimoGole';
import {
  CoffeeDrink,
  CreativeMicroPiece,
  EpisodeId,
  EpisodeOutcomeMode,
  InkStroke,
  JournalEntry,
  ManifestationId,
  NarrativeObjectId,
  NarrativeObjectState,
  PaperSheetState,
  PersonalWritingPage,
  StorageLocationId,
  UltimoGoleEpisodeId,
  WorldState,
} from '../game/types';
import {
  EnvelopePropArt,
  LabeledJarPropArt,
  LoosePaperPropArt,
  NotebookPropArt,
} from './PersonalObjectArt';
import { GoleDeSilencioCard } from './ultimoGole/GoleDeSilencioCard';
import { InkDrawingCanvas } from './ultimoGole/InkDrawingCanvas';

export type CadernoSectionId =
  | 'memorias'
  | 'escritos'
  | 'vestigios'
  | 'criacoes'
  | 'anatomia';

interface CadernoModalProps {
  world: WorldState;
  isSandbox?: boolean;
  entries: JournalEntry[];
  completedEpisodes: EpisodeId[];
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  savedDrinks: CoffeeDrink[];
  playerNotes: string;
  showGoleDeSilencio?: boolean;
  goleDeSilencioNote?: string;
  initialSection?: CadernoSectionId;
  /** When opened at home during O Recolhimento, restricts notebook to reading, writing, and contemplation (no café-only tools or storage) */
  domesticMode?: boolean;
  /** Optional episodeId to focus initially in Escritos pessoais (e.g., the just-completed cup) */
  initialEpisodeFilter?: EpisodeId | null;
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
  onFinalizeTextualDraft?: (episodeId: UltimoGoleEpisodeId) => string | null;
  onDiscardEpisodeDraft?: (episodeId: UltimoGoleEpisodeId) => void;
  onRelocateVestige?: (artifactId: string, location: StorageLocationId) => void;
  onDeleteVestige?: (artifactId: string) => void;
  onReopenSealedLetter007?: () => void;
  onToggleSavedSilenceCard: (episodeId: UltimoGoleEpisodeId) => void;
  onOpenUltimoGole?: (episodeId: UltimoGoleEpisodeId) => void;
  onOpenPersonalStorage?: () => void;
  onRebrewCoffee?: (drinkId: string) => void;
  onOfferCoffeeToBode?: (drink: CoffeeDrink) => string;
  onSaveCreativePiece?: (piece: Omit<CreativeMicroPiece, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateOpticalTable?: (patch: Partial<OpticalLabState>) => void;
  onOpenAnatomiaUnveiling?: (unveilingId: string) => void;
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
  { id: 'anatomia', label: 'A Anatomia do Invisível', Icon: BookMarked },
];

const RELOCATABLE_LOCATIONS: StorageLocationId[] = [
  'caderno',
  'prateleira',
  'gaveta',
  'mesa_lateral',
  'porta',
];

const AROMA_NOTES = [
  'Cedro seco',
  'Chuva no tijolo',
  'Cacau amargo',
  'Fumaça de lenha',
  'Canela antiga',
  'Papel guardado',
  'Cravo quente',
  'Terra depois da tarde',
];

const WORD_TILES = [
  'vapor',
  'calma',
  'xícara',
  'chuva',
  'pausa',
  'madeira',
  'sombra',
  'manhã',
  'cobre',
  'silêncio',
  'janela',
  'passo',
];

export const CadernoModal: React.FC<CadernoModalProps> = ({
  world,
  isSandbox = false,
  entries,
  completedEpisodes,
  episodeOutcomes,
  narrativeObjects,
  savedDrinks,
  playerNotes,
  showGoleDeSilencio = false,
  goleDeSilencioNote = '',
  initialSection = 'memorias',
  domesticMode = false,
  initialEpisodeFilter = null,
  onUpdateGoleDeSilencio,
  onUpdateNotes,
  onUpsertWritingPage,
  onCreateFreePage,
  onDeleteWritingPage,
  onReorderWritingPage,
  onFinalizeTextualDraft,
  onDiscardEpisodeDraft,
  onRelocateVestige,
  onDeleteVestige,
  onReopenSealedLetter007,
  onToggleSavedSilenceCard,
  onOpenUltimoGole,
  onOpenPersonalStorage,
  onRebrewCoffee,
  onOfferCoffeeToBode,
  onSaveCreativePiece,
  onUpdateOpticalTable,
  onOpenAnatomiaUnveiling,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<CadernoSectionId>(
    domesticMode ? 'escritos' : initialSection
  );
  const [episodeFilterMode, setEpisodeFilterMode] = useState<'episode' | 'all'>(
    initialEpisodeFilter ? 'episode' : 'all'
  );
  const [bookSpreadMode, setBookSpreadMode] = useState<boolean>(false);
  const [spreadIndex, setSpreadIndex] = useState<number>(0);
  const [confirmFullBackup, setConfirmFullBackup] = useState<boolean>(false);
  const [coffeeFeedback, setCoffeeFeedback] = useState<string | null>(null);
  const [creativeTool, setCreativeTool] = useState<'none' | 'luz' | 'aroma' | 'palavras'>('none');
  const [localOpticalFallback, setLocalOpticalFallback] = useState<Partial<OpticalLabState>>({});
  const [selectedAromas, setSelectedAromas] = useState<string[]>(['Cedro seco', 'Chuva no tijolo']);
  const [aromaTitle, setAromaTitle] = useState<string>('Mistura da tarde');
  const [arrangedWords, setArrangedWords] = useState<string[]>(['vapor', 'madeira', 'pausa']);
  const [creativeNotice, setCreativeNotice] = useState<string | null>(null);

  const nb = world.personalNotebook;
  const sortedWritings = useMemo(
    () => [...nb.writings].sort((a, b) => a.order - b.order),
    [nb.writings]
  );

  const visibleWritings = useMemo(() => {
    if (episodeFilterMode === 'episode' && initialEpisodeFilter) {
      return sortedWritings.filter((w) => w.episodeId === initialEpisodeFilter);
    }
    return sortedWritings;
  }, [sortedWritings, episodeFilterMode, initialEpisodeFilter]);

  // Any in-progress textual/drawing draft saved for the focused episode (never converts material object drafts or reveals sealed letters)
  const focusedEpisodeDraft = useMemo(() => {
    if (!initialEpisodeFilter || episodeFilterMode !== 'episode') return null;
    return getTextualEpisodeDraftForNotebook(world, initialEpisodeFilter as UltimoGoleEpisodeId);
  }, [world, initialEpisodeFilter, episodeFilterMode]);

  const [selectedWritingId, setSelectedWritingId] = useState<string | null>(() => {
    if (initialEpisodeFilter) {
      const match = sortedWritings.find((w) => w.episodeId === initialEpisodeFilter);
      if (match) return match.id;
    }
    return sortedWritings[0]?.id ?? null;
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Strict narrative availability gating (§13): never reveal future mornings' Silence Cards!
  const unlockedSilenceCardEpisodes = useMemo(
    () => getUnlockedSilenceCardEpisodes(world, { isSandbox }),
    [world, isSandbox]
  );

  const [selectedCardEpisode, setSelectedCardEpisode] = useState<UltimoGoleEpisodeId>(() => {
    const active = world.dramaturgia.activeEpisodeId;
    if (unlockedSilenceCardEpisodes.includes(active as UltimoGoleEpisodeId)) {
      return active as UltimoGoleEpisodeId;
    }
    return unlockedSilenceCardEpisodes[unlockedSilenceCardEpisodes.length - 1] ?? '001';
  });
  const effectiveCardEpisode: UltimoGoleEpisodeId = unlockedSilenceCardEpisodes.includes(
    selectedCardEpisode
  )
    ? selectedCardEpisode
    : unlockedSilenceCardEpisodes[unlockedSilenceCardEpisodes.length - 1] ?? '001';

  const [locationFilter, setLocationFilter] = useState<'all' | StorageLocationId>('all');
  const [showSketchOnPage, setShowSketchOnPage] = useState(false);

  const selectedWriting: PersonalWritingPage | null =
    visibleWritings.find((w) => w.id === selectedWritingId) ?? visibleWritings[0] ?? null;

  const visibleTabs = useMemo(
    () =>
      domesticMode
        ? SECTION_TABS.filter((tab) => tab.id === 'escritos' || tab.id === 'memorias')
        : SECTION_TABS,
    [domesticMode]
  );

  const presentObjects = Object.values(narrativeObjects).filter((obj) => obj.present);
  const patina = useMemo(() => getCadernoPersonalityTraits(world), [world]);
  const correspondenceItems = useMemo(() => getAllCorrespondenceItems(world), [world]);

  // Unified Optical State derived directly from real tabletop objects (§2)
  const opticalState: OpticalLabState = useMemo(() => {
    const base = deriveOpticalLabFromTable(world);
    return onUpdateOpticalTable ? base : { ...base, ...localOpticalFallback };
  }, [world, onUpdateOpticalTable, localOpticalFallback]);

  const handlePatchOptical = (patch: Partial<OpticalLabState>) => {
    if (onUpdateOpticalTable) {
      onUpdateOpticalTable(patch);
    } else {
      setLocalOpticalFallback((prev) => ({ ...prev, ...patch }));
    }
  };

  const opticalResult = useMemo(() => evaluateOpticalLab(opticalState), [opticalState]);
  const opticalDiscoveries = useMemo(
    () => detectOpticalVisualDiscoveries(opticalState, opticalResult),
    [opticalState, opticalResult]
  );

  // Two-page physical open-book spreads (Folheamento §4): illustrated margins, literary fragments,
  // lived mornings, vestiges, correspondence, and serene blank leaves.
  const bookSpreads = useMemo(() => {
    const spreads: Array<{
      id: string;
      leftLabel: string;
      leftTitle: string;
      leftBody: string;
      leftImage?: string;
      leftCaption?: string;
      leftSketchId?: ManifestationId;
      rightLabel: string;
      rightTitle: string;
      rightBody: string;
      rightImage?: string;
      rightStrokes?: InkStroke[];
    }> = [];

    // Spread 0: Cover leaf & current atmosphere
    spreads.push({
      id: 'spread-cover',
      leftLabel: 'Folha de rosto',
      leftTitle: 'Caderno do Porão',
      leftImage: ASSETS.cadernoPoraoCouro,
      leftCaption: 'Encadernação gasta pela umidade e pelo calor das manhãs.',
      leftBody: `${patina.patinaSubtitle} As páginas deste caderno não cobram preenchimento: páginas em branco também pertencem à travessia.`,
      rightLabel: 'Manhã presente',
      rightTitle: `${getEpisode(world.dramaturgia.activeEpisodeId).codeLabel} — ${getEpisode(world.dramaturgia.activeEpisodeId).title}`,
      rightImage: ASSETS.cafeteriaHabitada,
      rightBody:
        completedEpisodes.length > 0
          ? `${completedEpisodes.length} manhã(s) atravessada(s) até aqui. Use as setas ou os botões abaixo para virar as folhas de algodão e revisitar fragmentos, traços, cartas e receitas guardadas.`
          : 'A primeira manhã ainda está aberta sobre a mesa de carvalho. Nada precisa ser registrado antes da hora.',
    });

    // Spreads for completed episodes + matching personal writing or calm blank leaf
    const epArtworkMap: Partial<Record<EpisodeId, string>> = {
      '001': ASSETS.mesaFrontal,
      '002': ASSETS.reflexoAssentado002,
      '003': ASSETS.cenarioManha003,
      '004': ASSETS.cafeteriaHabitada,
      '007': ASSETS.envelopeLacreCera,
    };

    for (const epId of completedEpisodes) {
      const ep = getEpisode(epId);
      const writing = sortedWritings.find((w) => w.episodeId === epId);
      const vestige = nb.vestiges.find((v) => v.episodeId === epId);
      const phenomenon = entries[0];
      const rightSide = resolveBookSpreadEpisodeRightSide({
        episodeTitle: ep.title,
        writing,
        vestige,
        domesticMode,
      });
      spreads.push({
        id: `spread-ep-${epId}`,
        leftLabel: `Memória · ${ep.codeLabel}`,
        leftTitle: ep.vestigeTitle,
        leftImage: epArtworkMap[epId],
        leftCaption: rightSide.leftCaption,
        leftBody: ep.vestigeNote,
        leftSketchId: epId === '001' ? phenomenon?.id : undefined,
        rightLabel: rightSide.rightLabel,
        rightTitle: rightSide.rightTitle,
        rightBody: rightSide.rightBody,
        rightStrokes: rightSide.rightStrokes,
      });
    }

    // Spreads for correspondence items (respecting wax seals, omitted in domestic mode since café correspondence remains in the café)
    if (!domesticMode) {
      for (const letter of correspondenceItems) {
        spreads.push({
          id: `spread-letter-${letter.id}`,
          leftLabel: letter.author === 'bode' ? 'Correspondência do Bode' : 'Carta silenciosa',
          leftTitle: letter.title,
          leftImage: ASSETS.envelopeLacreCera,
          leftCaption: `${STORAGE_LOCATION_LABELS[letter.location]} · ${letter.sealed ? 'Lacrada em cera' : 'Aberta'}`,
          leftBody: letter.sealed
            ? 'Esta carta repousa lacrada sob cera. O caderno conserva apenas a lembrança da sua existência até que você escolha romper o lacre na gaveta.'
            : letter.paper.frontBody.trim() || 'Folha silenciosa conservada em aberto.',
          rightLabel: 'Margem de correspondência',
          rightTitle: letter.sealed ? 'Selo intacto' : 'Folha desdobrada',
          rightBody: letter.sealed
            ? 'Nenhuma resposta automática ocupa esta margem.'
            : 'Conservada localmente no ritmo da cafeteria, sem pressa nem avaliação.',
        });
      }
    }

    // Spreads for free personal pages not tied to an episode
    for (const page of sortedWritings.filter((w) => !w.episodeId)) {
      spreads.push({
        id: `spread-free-${page.id}`,
        leftLabel: 'Folha livre',
        leftTitle: page.title,
        leftBody: page.body.trim() || 'Folha aberta aguardando palavras ou traços.',
        rightLabel: 'Margem de contemplação',
        rightTitle: 'Silêncio de papel',
        rightBody:
          page.strokes && page.strokes.length > 0
            ? 'Desenho conservado à tinta nesta página.'
            : 'Espaço reservado na folha oposta.',
        rightStrokes: page.strokes,
      });
    }

    return spreads;
  }, [
    world.dramaturgia.activeEpisodeId,
    completedEpisodes,
    sortedWritings,
    entries,
    patina.patinaSubtitle,
    nb.vestiges,
    correspondenceItems,
    domesticMode,
  ]);

  const safeSpreadIndex = Math.min(spreadIndex, Math.max(0, bookSpreads.length - 1));
  const currentSpread = bookSpreads[safeSpreadIndex] ?? bookSpreads[0];

  // Keyboard page turning while in open-book Folheamento mode (§4)
  useEffect(() => {
    if (!bookSpreadMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setSpreadIndex((i) => {
          const next = Math.min(bookSpreads.length - 1, i + 1);
          if (next !== i) cafeAudio.playPaperRustle();
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        setSpreadIndex((i) => {
          const next = Math.max(0, i - 1);
          if (next !== i) cafeAudio.playPaperRustle();
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookSpreadMode, bookSpreads.length]);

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

            <div className="flex items-center gap-2 shrink-0">
              {!domesticMode && onOpenPersonalStorage && (
                <button
                  type="button"
                  data-testid="caderno-open-storage-btn"
                  onClick={() => {
                    cafeAudio.playWoodCreak();
                    onOpenPersonalStorage();
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#e6d5b8] hover:text-[#faf1df] bg-[#302218] hover:bg-[#3d2c20] border border-[#8c6738]/40 rounded-[2px] transition-colors cursor-pointer"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                  Gaveta &amp; Prateleira
                </button>
              )}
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
          </div>

          {/* Notebook Dimensions (in domesticMode, strictly reading, writing & contemplation) */}
          <nav
            aria-label="Dimensões do Caderno do Porão"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#8c6738]/25 pt-3"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleTabs.map(({ id, label, Icon }) => {
                const active = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`caderno-tab-${id}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setBookSpreadMode(false);
                      handleSelectTab(id);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs sm:text-[13px] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active && !bookSpreadMode
                        ? 'bg-[#e3d5b9] text-[#22150b] font-semibold shadow-sm'
                        : 'text-[#d4c2a4] hover:text-[#f6ebd7] hover:bg-[#32241a]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="caderno-toggle-folheamento-btn"
              onClick={() => {
                cafeAudio.playPaperRustle();
                setBookSpreadMode((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                bookSpreadMode
                  ? 'bg-[#d8b579] text-[#1c130b] border-[#d8b579] font-semibold'
                  : 'text-[#dfd0b8] border-[#8c6738]/40 hover:bg-[#32241a]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {bookSpreadMode ? 'Voltar às abas' : 'Folhear páginas'}
            </button>
          </nav>
        </header>

        {/* PHYSICAL TWO-PAGE OPEN-BOOK FOLHEAMENTO MODE (§4) */}
        {bookSpreadMode && currentSpread && (
          <div
            data-testid="caderno-folheamento-view"
            className="min-h-0 flex-1 flex flex-col overflow-hidden bg-[#1a130d]"
          >
            <div className="relative min-h-0 flex-1 overflow-y-auto nigredo-scroll p-3 sm:p-5 flex items-stretch justify-center">
              <div
                className="relative w-full max-w-4xl min-h-[430px] rounded-[3px] overflow-hidden border border-[#5f4324]/75 shadow-[0_24px_64px_rgba(0,0,0,0.92)] grid grid-cols-1 md:grid-cols-2"
                style={{
                  backgroundImage: `url(${NEXT_STAGE_ASSETS.bookParchmentSpread})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {/* Soft parchment readability wash & realistic central stitched spine shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[#eadbc0]/76"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden md:block absolute inset-y-0 left-1/2 -translate-x-1/2 w-12"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(42,26,12,0) 0%, rgba(42,26,12,0.22) 46%, rgba(28,16,7,0.42) 50%, rgba(42,26,12,0.2) 54%, rgba(42,26,12,0) 100%)',
                  }}
                />

                {/* Left physical page */}
                <article className="relative z-10 p-7 sm:p-10 md:pr-11 flex flex-col justify-between gap-4 border-b md:border-b-0 border-[#7a5a32]/30">
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.2em] text-[#6d4e2d]">
                      <span>{currentSpread.leftLabel}</span>
                      <span className="tabular-nums opacity-75">p. {safeSpreadIndex * 2 + 1}</span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[#23150a] leading-snug">
                      {currentSpread.leftTitle}
                    </h3>
                    {currentSpread.leftImage && (
                      <figure className="space-y-1.5">
                        <div className="rounded-[2px] overflow-hidden border border-[#75542d]/45 shadow-sm bg-[#1a130e] max-h-40">
                          <img
                            src={currentSpread.leftImage}
                            alt={currentSpread.leftTitle}
                            className="w-full h-36 object-cover sepia-[0.22] contrast-[0.96]"
                          />
                        </div>
                        {currentSpread.leftCaption && (
                          <figcaption className="text-[11px] italic text-[#5c4328]">
                            {currentSpread.leftCaption}
                          </figcaption>
                        )}
                      </figure>
                    )}
                    {currentSpread.leftSketchId && (
                      <div className="py-1">
                        <InkSketch id={currentSpread.leftSketchId} />
                      </div>
                    )}
                    <p className="font-serif-editorial text-[14.5px] leading-relaxed text-[#2f1e10] whitespace-pre-line">
                      {currentSpread.leftBody}
                    </p>
                  </div>
                  <p className="text-[10.5px] italic text-[#6d5336]/80 border-t border-[#7a5a32]/20 pt-2">
                    Café com o Bode · Nigredo
                  </p>
                </article>

                {/* Right physical page */}
                <article className="relative z-10 p-7 sm:p-10 md:pl-11 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.2em] text-[#6d4e2d]">
                      <span>{currentSpread.rightLabel}</span>
                      <span className="tabular-nums opacity-75">p. {safeSpreadIndex * 2 + 2}</span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[#23150a] leading-snug">
                      {currentSpread.rightTitle}
                    </h3>
                    {currentSpread.rightImage && (
                      <div className="rounded-[2px] overflow-hidden border border-[#75542d]/45 shadow-sm bg-[#1a130e] max-h-36">
                        <img
                          src={currentSpread.rightImage}
                          alt={currentSpread.rightTitle}
                          className="w-full h-32 object-cover sepia-[0.18]"
                        />
                      </div>
                    )}
                    <p className="font-serif-editorial text-[14.5px] leading-relaxed text-[#2f1e10] whitespace-pre-line">
                      {currentSpread.rightBody}
                    </p>
                    {currentSpread.rightStrokes && currentSpread.rightStrokes.length > 0 && (
                      <div className="pt-2">{renderStrokePreviewSvg(currentSpread.rightStrokes, 130)}</div>
                    )}
                  </div>
                  <p className="text-[10.5px] italic text-[#6d5336]/80 border-t border-[#7a5a32]/20 pt-2 text-right">
                    Use ← e → ou os botões para virar as folhas
                  </p>
                </article>
              </div>
            </div>

            <footer className="shrink-0 flex items-center justify-between gap-3 px-6 py-3 border-t border-[#8e6b3e]/35 bg-[#231912] text-[#e6d5b8]">
              <button
                type="button"
                data-testid="caderno-spread-prev-btn"
                disabled={safeSpreadIndex <= 0}
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  setSpreadIndex((i) => Math.max(0, i - 1));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#f2e4ca] bg-[#332419] hover:bg-[#433022] border border-[#8e6b3e]/45 rounded-[2px] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Página anterior
              </button>

              <span className="text-xs text-[#d6c2a0] tabular-nums">
                Folha dupla {safeSpreadIndex + 1} de {bookSpreads.length}
              </span>

              <button
                type="button"
                data-testid="caderno-spread-next-btn"
                disabled={safeSpreadIndex >= bookSpreads.length - 1}
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  setSpreadIndex((i) => Math.min(bookSpreads.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#f2e4ca] bg-[#332419] hover:bg-[#433022] border border-[#8e6b3e]/45 rounded-[2px] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                Próxima página
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </footer>
          </div>
        )}

        {/* SECTION 1: MEMÓRIAS (Authorial literary memories, phenomena & persistent house objects) */}
        {!bookSpreadMode && activeSection === 'memorias' && (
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

              <div
                data-testid="caderno-lived-mornings-memory"
                className="pt-4 border-t border-[#8e6b3e]/30 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#332113]">
                    Memórias das Manhãs Vividas
                  </h3>
                  <span className="text-[11px] italic text-[#6d5336] tabular-nums">
                    {completedEpisodes.length > 0
                      ? `${completedEpisodes.length} ${completedEpisodes.length === 1 ? 'manhã' : 'manhãs'}`
                      : 'Nenhuma ainda'}
                  </span>
                </div>
                <p className="text-xs italic text-[#5f4931] leading-relaxed">
                  Registros factuais apenas das manhãs efetivamente atravessadas. Suas anotações
                  particulares ficam separadas em{' '}
                  <button
                    type="button"
                    data-testid="caderno-jump-personal-notes-btn"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      setActiveSection('escritos');
                    }}
                    className="underline decoration-[#8e6b3e]/60 hover:text-[#24160c] cursor-pointer"
                  >
                    Escritos pessoais
                  </button>{' '}
                  e são sempre opcionais.
                </p>
                {completedEpisodes.length === 0 ? (
                  <p className="text-xs text-[#5c4832] leading-relaxed">
                    Assim que concluir sua primeira manhã na cafeteria, o vestígio vivido aparecerá
                    aqui para consulta tranquila.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {completedEpisodes.map((epId) => {
                      const ep = getEpisode(epId);
                      const outcome = episodeOutcomes[epId];
                      return (
                        <li
                          key={epId}
                          data-testid={`caderno-lived-morning-${epId}`}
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
                )}
              </div>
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
        {!bookSpreadMode && activeSection === 'escritos' && (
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
                    if (episodeFilterMode === 'episode' && initialEpisodeFilter) {
                      setEpisodeFilterMode('all');
                    }
                    onCreateFreePage();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova folha
                </button>
              </div>

              {initialEpisodeFilter && (
                <div
                  data-testid="caderno-episode-filter"
                  className="flex items-center gap-1.5 text-[11px]"
                >
                  <button
                    type="button"
                    data-testid="caderno-filter-completed-cup-btn"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      setEpisodeFilterMode('episode');
                    }}
                    className={`flex-1 px-2 py-1 rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
                      episodeFilterMode === 'episode'
                        ? 'bg-[#362415] text-[#f4e8d2] border-[#362415] font-medium'
                        : 'bg-transparent text-[#4d3720] border-[#8e6b3e]/35 hover:bg-[#dfcfa8]'
                    }`}
                  >
                    Xícara {initialEpisodeFilter}
                  </button>
                  <button
                    type="button"
                    data-testid="caderno-filter-all-btn"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      setEpisodeFilterMode('all');
                    }}
                    className={`flex-1 px-2 py-1 rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
                      episodeFilterMode === 'all'
                        ? 'bg-[#362415] text-[#f4e8d2] border-[#362415] font-medium'
                        : 'bg-transparent text-[#4d3720] border-[#8e6b3e]/35 hover:bg-[#dfcfa8]'
                    }`}
                  >
                    Caderno completo
                  </button>
                </div>
              )}

              <p className="text-[11.5px] italic text-[#5d472f] leading-relaxed">
                {domesticMode
                  ? 'Em casa, apenas suas anotações e folhas de leitura acompanham você. Objetos guardados na cafeteria permanecem lá.'
                  : 'Tudo o que você escreve permanece apenas neste dispositivo. Ninguém na cafeteria lê ou interpreta suas páginas.'}
              </p>

              {visibleWritings.length === 0 ? (
                <div className="space-y-2 py-2">
                  <p className="text-xs italic text-[#634c33] leading-relaxed">
                    {episodeFilterMode === 'episode' && initialEpisodeFilter
                      ? `Nenhuma anotação salva para a Xícara ${initialEpisodeFilter}. O caderno pode permanecer em silêncio — ou você pode abrir o caderno completo ou começar uma folha livre.`
                      : 'Nenhuma página pessoal iniciada ainda. Crie uma folha livre ou aguarde O Último Gole ao encerrar uma xícara.'}
                  </p>
                  {episodeFilterMode === 'episode' && initialEpisodeFilter && sortedWritings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        setEpisodeFilterMode('all');
                      }}
                      className="text-xs text-[#3b2614] underline underline-offset-2 hover:text-[#1f1208] cursor-pointer"
                    >
                      Ver todas as páginas ({sortedWritings.length})
                    </button>
                  )}
                </div>
              ) : (
                <ul className="space-y-1.5" data-testid="caderno-writings-list">
                  {visibleWritings.map((page, index) => {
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

                          {episodeFilterMode === 'all' && (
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
                                disabled={index === visibleWritings.length - 1}
                                onClick={() => {
                                  cafeAudio.playPaperRustle();
                                  onReorderWritingPage(page.id, 'down');
                                }}
                                className="p-1 text-[#5c452d] hover:text-[#23150a] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Private Local Export Controls (§3): explicit separation between Open Export & Full Backup */}
              <div className="mt-auto pt-4 border-t border-[#8e6b3e]/30 space-y-2.5">
                <span className="block text-[11px] font-medium text-[#4d3720]">
                  Exportação local do caderno
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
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
                        'caderno-aberto.json',
                        exportPersonalWritingsAsJson(world),
                        'application/json;charset=utf-8'
                      );
                    }}
                    title="Exporta seus escritos abertos omitindo o conteúdo de cartas lacradas"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#2b1c0f] bg-[#e6d7bb] hover:bg-[#d7c39f] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Aberto (.json)
                  </button>
                </div>

                {!confirmFullBackup ? (
                  <button
                    type="button"
                    data-testid="caderno-export-full-backup-trigger"
                    onClick={() => setConfirmFullBackup(true)}
                    className="text-[11px] text-[#5e4429] hover:text-[#24160c] underline underline-offset-2 cursor-pointer"
                  >
                    Backup completo (inclui cartas lacradas e rascunhos)...
                  </button>
                ) : (
                  <div
                    data-testid="caderno-full-backup-confirm"
                    className="p-2.5 rounded-[2px] bg-[#e8d9bc] border border-[#8e6b3e]/45 space-y-2 text-[11px] text-[#3b2716]"
                  >
                    <p className="leading-relaxed">{SEALED_LETTER_PRIVACY_DISCLOSURE}</p>
                    <p className="leading-relaxed font-medium text-[#2c1b0d]">
                      {FULL_BACKUP_DRAFT_DISCLOSURE}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="caderno-export-full-backup-confirm-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          downloadLocalFile(
                            'caderno-backup-completo.json',
                            exportFullPersonalBackupAsJson(world),
                            'application/json;charset=utf-8'
                          );
                          setConfirmFullBackup(false);
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Baixar backup completo
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFullBackup(false)}
                        className="text-[11px] text-[#5e4429] hover:underline cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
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
                <div className="py-6 space-y-4 border-b border-[#8e6b3e]/25">
                  <p className="font-serif-editorial italic text-sm text-[#57422c] leading-relaxed">
                    {episodeFilterMode === 'episode' && initialEpisodeFilter
                      ? `Nenhuma página foi gravada para a Xícara ${initialEpisodeFilter}. Você pode deixar o caderno em branco ou iniciar uma anotação livre abaixo.`
                      : 'Abra uma folha em branco quando quiser guardar uma frase, um desenho ou um fragmento próprio.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="caderno-start-note-btn"
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        if (
                          episodeFilterMode === 'episode' &&
                          initialEpisodeFilter &&
                          ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010'].includes(
                            initialEpisodeFilter
                          )
                        ) {
                          onUpsertWritingPage({
                            id: `writing_${initialEpisodeFilter}`,
                            episodeId: initialEpisodeFilter as UltimoGoleEpisodeId,
                            title: `Anotações — Xícara ${initialEpisodeFilter}`,
                            body: '',
                          });
                          setSelectedWritingId(`writing_${initialEpisodeFilter}`);
                        } else {
                          setEpisodeFilterMode('all');
                          onCreateFreePage();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {episodeFilterMode === 'episode' && initialEpisodeFilter
                        ? `Escrever sobre a Xícara ${initialEpisodeFilter}`
                        : 'Abrir primeira folha livre'}
                    </button>
                    {episodeFilterMode === 'episode' && initialEpisodeFilter && sortedWritings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          cafeAudio.playPaperRustle();
                          setEpisodeFilterMode('all');
                        }}
                        className="px-3 py-2 text-xs text-[#3b2817] hover:bg-[#d6c4a2] border border-[#8e6b3e]/35 rounded-[2px] cursor-pointer"
                      >
                        Abrir caderno completo
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Preserved textual draft fragment for the completed cup if present (can be consciously continued or explicitly discarded) */}
              {focusedEpisodeDraft && (
                <div
                  data-testid="caderno-episode-draft-preview"
                  className="p-4 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/35 space-y-2.5"
                >
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#6d5336]">
                    Rascunho preservado · Xícara {focusedEpisodeDraft.episodeId}
                  </p>
                  {focusedEpisodeDraft.lines.map((line, i) => (
                    <p
                      key={i}
                      className="font-serif-editorial text-sm text-[#2d1d10] whitespace-pre-line leading-relaxed"
                    >
                      {line}
                    </p>
                  ))}
                  {focusedEpisodeDraft.strokes.length > 0 && (
                    <div className="pt-1">
                      {renderStrokePreviewSvg(focusedEpisodeDraft.strokes, 110)}
                    </div>
                  )}
                  {(onFinalizeTextualDraft || onDiscardEpisodeDraft) && (
                    <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#8e6b3e]/20">
                      {onFinalizeTextualDraft && (
                        <button
                          type="button"
                          data-testid="caderno-continue-draft-btn"
                          onClick={() => {
                            cafeAudio.playPaperRustle();
                            const promotedId = onFinalizeTextualDraft(focusedEpisodeDraft.episodeId);
                            if (promotedId) {
                              setSelectedWritingId(promotedId);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                        >
                          <Feather className="w-3.5 h-3.5" />
                          Continuar este escrito no caderno
                        </button>
                      )}
                      {onDiscardEpisodeDraft && (
                        <button
                          type="button"
                          data-testid="caderno-discard-draft-btn"
                          onClick={() => {
                            cafeAudio.playPaperTear();
                            onDiscardEpisodeDraft(focusedEpisodeDraft.episodeId);
                          }}
                          className="px-3 py-1.5 text-xs text-[#6b392b] hover:bg-[#ddc1b0] border border-[#8e6b3e]/30 rounded-[2px] cursor-pointer"
                        >
                          Descartar rascunho
                        </button>
                      )}
                    </div>
                  )}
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

        {/* SECTION 3: VESTÍGIOS (Personal kept papers, labeled jar, sealed envelope, storage space & Gole de Silêncio cards — café only) */}
        {!bookSpreadMode && !domesticMode && activeSection === 'vestigios' && (
          <div
            data-testid="caderno-section-vestigios"
            className="min-h-0 flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left: Personal Storage Space (Caderno, Prateleira, Gaveta, Porta) */}
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-display text-xl font-semibold text-[#332113]">
                    Vestígios Pessoais &amp; Espaço de Conservação
                  </h3>
                  <p className="text-xs italic text-[#5f4830]">
                    Papéis dobrados, cartas lacradas, rótulos e objetos pessoais — guardados sem
                    sobrecarregar a mesa principal.
                  </p>
                </div>
                {onOpenPersonalStorage && (
                  <button
                    type="button"
                    onClick={() => {
                      cafeAudio.playWoodCreak();
                      onOpenPersonalStorage();
                    }}
                    className="shrink-0 px-2.5 py-1 text-xs text-[#2b1c0f] bg-[#e6d7bb] hover:bg-[#d7c39f] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                  >
                    Abrir Gaveta
                  </button>
                )}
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
                  Nenhum vestígio guardado neste espaço ainda. Ao encerrar uma xícara, O Último Gole
                  se abre automaticamente para compor ou guardar um objeto pessoal — ou seguir em silêncio.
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
                          {artifact.kind === 'frasco_003' ? (
                            <LabeledJarPropArt
                              label={artifact.jarLabel}
                              className="w-12 h-14 shrink-0"
                            />
                          ) : artifact.kind === 'carta_lacrada_007' ? (
                            <EnvelopePropArt
                              state={
                                artifact.paper?.sealBroken
                                  ? 'broken_seal'
                                  : artifact.paper?.sealed
                                    ? 'sealed'
                                    : 'open'
                              }
                              waxColor={artifact.paper?.waxColor ?? 'bordo'}
                              className="w-14 h-11 shrink-0"
                            />
                          ) : artifact.kind === 'mascara_002' ? (
                            <img
                              src={ASSETS.mascaraFolha002}
                              alt="Folha da máscara e do rosto"
                              referrerPolicy="no-referrer"
                              className="w-10 h-13 rounded-[2px] object-cover border border-[#8e6b3e]/40 shrink-0"
                            />
                          ) : artifact.paper ? (
                            <LoosePaperPropArt
                              foldLevel={artifact.paper.foldLevel ?? 0}
                              torn={Boolean(artifact.paper.torn)}
                              className="w-11 h-13 shrink-0"
                            />
                          ) : (
                            <NotebookPropArt className="w-11 h-13 shrink-0" />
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

                        {onDeleteVestige && !domesticMode && (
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
                        )}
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
                              {onReopenSealedLetter007 && !domesticMode && (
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
                              )}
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
                      {onRelocateVestige && !domesticMode && (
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
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right: Artistic Cartões do Gole de Silêncio (§7 + §13 narrative gating) */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Cartões do Gole de Silêncio
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Práticas literárias das manhãs já vividas, para consultar, guardar ou exportar
                  como imagem — sem antecipar encontros futuros.
                </p>
              </div>

              {unlockedSilenceCardEpisodes.length === 0 ? (
                <p
                  data-testid="caderno-silence-cards-locked"
                  className="text-sm italic text-[#5c4832] py-4 leading-relaxed"
                >
                  O primeiro cartão do Gole de Silêncio se abre quando a conversa da manhã atual
                  alcança sua pausa de permanência.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5" data-testid="caderno-silence-card-list">
                    {unlockedSilenceCardEpisodes.map((ep) => {
                      const saved = nb.savedSilenceCards.includes(ep);
                      const active = effectiveCardEpisode === ep;
                      return (
                        <button
                          key={ep}
                          type="button"
                          data-testid={`caderno-silence-card-selector-${ep}`}
                          onClick={() => {
                            cafeAudio.playPaperRustle();
                            setSelectedCardEpisode(ep);
                          }}
                          className={`px-3 py-1.5 text-center text-xs rounded-[2px] border tabular-nums transition-colors cursor-pointer ${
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
                    episodeId={effectiveCardEpisode}
                    isSaved={nb.savedSilenceCards.includes(effectiveCardEpisode)}
                    onToggleSave={onToggleSavedSilenceCard}
                  />

                  {onOpenUltimoGole &&
                    isUltimoGoleEpisodeUnlocked(world, effectiveCardEpisode, { isSandbox }) && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          data-testid="caderno-open-ultimo-gole-btn"
                          onClick={() => {
                            cafeAudio.playPaperRustle();
                            onClose();
                            onOpenUltimoGole(effectiveCardEpisode);
                          }}
                          className="text-xs text-[#4a331d] hover:text-[#1f1208] underline underline-offset-4 cursor-pointer"
                        >
                          Abrir folha de composição da Xícara {effectiveCardEpisode}
                        </button>
                      </div>
                    )}
                </>
              )}
            </div>
          </div>
        )}

        {/* SECTION 4: CRIAÇÕES (Brewed drinks + re-brew/offer, drawings, & calm non-introspective studio — café only) */}
        {!bookSpreadMode && !domesticMode && activeSection === 'criacoes' && (
          <div
            data-testid="caderno-section-criacoes"
            className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#8e6b3e]/30 overflow-y-auto nigredo-scroll"
          >
            {/* Left: Personal Brewed Coffees with Re-brew & Offer to Bode */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-xl font-semibold text-[#332113]">
                  Bebidas Preparadas na Cafeteria
                </h3>
                <p className="text-xs italic text-[#5f4830]">
                  Cafés escolhidos e nomeados ao seu gosto — você pode voltar a prepará-los na mesa
                  ou oferecer uma xícara ao Bode.
                </p>
              </div>

              {coffeeFeedback && (
                <p
                  data-testid="caderno-coffee-feedback"
                  className="text-xs italic text-[#382413] bg-[#efe3cb] border border-[#8e6b3e]/40 px-3 py-2 rounded-[2px] leading-relaxed"
                >
                  {coffeeFeedback}
                </p>
              )}

              {savedDrinks.length === 0 ? (
                <p className="text-sm italic text-[#5c4832] leading-relaxed py-2">
                  Nenhum café foi batizado ainda na bancada ou no encerramento da Xícara 008.
                </p>
              ) : (
                <div className="space-y-3">
                  {onOfferCoffeeToBode && world.tableObjects.xicara.fill >= 0.08 && (
                    <div className="p-2.5 rounded-[2px] bg-[#efe3cb] border border-[#8e6b3e]/40 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#3b2715]">
                        Há café preparado na xícara ({Math.round(world.tableObjects.xicara.fill * 100)}%).
                      </span>
                      <button
                        type="button"
                        data-testid="caderno-offer-current-cup-bode"
                        onClick={() => {
                          const reaction = onOfferCoffeeToBode(world.currentDrink ?? savedDrinks[0]);
                          setCoffeeFeedback(reaction);
                          onClose();
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Oferecer xícara atual ao Bode
                      </button>
                    </div>
                  )}
                  <ul className="space-y-3" data-testid="caderno-drinks-list">
                    {savedDrinks.map((drink) => (
                      <li
                        key={drink.id}
                        className="p-3.5 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/32 space-y-2"
                      >
                        <div>
                          <div className="font-display text-lg font-semibold text-[#24160c]">
                            {drink.name}
                          </div>
                          <p className="text-xs text-[#543f29]">{drink.description}</p>
                          {drink.bodyNote && (
                            <p className="text-xs italic text-[#6d5336] mt-0.5">“{drink.bodyNote}”</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#8e6b3e]/20">
                          {onRebrewCoffee && (
                            <button
                              type="button"
                              data-testid={`caderno-rebrew-${drink.id}`}
                              onClick={() => {
                                cafeAudio.playMaterialTouch('ceramic');
                                onRebrewCoffee(drink.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#2b1c0f] bg-[#f1e7d3] hover:bg-[#dfcfa8] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                            >
                              <Coffee className="w-3.5 h-3.5" />
                              Preparar esta receita
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Saved Calm Creative Pieces */}
              {(nb.creativePieces?.length ?? 0) > 0 && (
                <div className="pt-4 border-t border-[#8e6b3e]/28 space-y-2.5">
                  <h4 className="font-display text-lg font-semibold text-[#332113]">
                    Estudos Livres Guardados
                  </h4>
                  <ul className="space-y-2" data-testid="caderno-creative-pieces-list">
                    {(nb.creativePieces ?? []).map((piece) => (
                      <li
                        key={piece.id}
                        className="p-3 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/30 space-y-1"
                      >
                        <div className="font-display text-base font-semibold text-[#24160c]">
                          {piece.title}
                        </div>
                        <p className="text-xs text-[#4d3823] leading-relaxed">{piece.summary}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right: Drawings, Compositions & Optional Calm Micro-Studio (§11) */}
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#332113]">
                    Oficina Livre &amp; Desenhos
                  </h3>
                </div>
                <p className="text-xs italic text-[#5f4830]">
                  Atividades leves de criação, luz, aroma e palavras — totalmente opcionais e sem
                  pontuação.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(
                    [
                      ['luz', 'Estudo de luz e sombra'],
                      ['aroma', 'Misturar aromas'],
                      ['palavras', 'Arranjar palavras'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`caderno-creative-tool-${id}`}
                      onClick={() => {
                        cafeAudio.playUiTick();
                        setCreativeNotice(null);
                        setCreativeTool((prev) => (prev === id ? 'none' : id));
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-[2px] border cursor-pointer ${
                        creativeTool === id
                          ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                          : 'bg-[#eadec7] text-[#3a2716] border-[#8e6b3e]/40 hover:bg-[#dfcfa8]'
                      }`}
                    >
                      {id === 'luz' && <Lamp className="w-3.5 h-3.5" />}
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {creativeNotice && (
                <p className="text-xs italic text-[#382413] bg-[#efe3cb] border border-[#8e6b3e]/40 px-3 py-2 rounded-[2px]">
                  {creativeNotice}
                </p>
              )}

              {/* Calm Light & Shadow Lab (§8 & §11) */}
              {creativeTool === 'luz' && (
                <div
                  data-testid="caderno-optical-lab"
                  className="p-4 rounded-[2px] bg-[#1a140e] text-[#ebd9bc] border border-[#8e6b3e]/50 space-y-3"
                >
                  <div
                    className="relative h-28 rounded-[2px] overflow-hidden border border-[#8e6b3e]/35 flex items-center justify-center"
                    style={{
                      background: `radial-gradient(circle at ${Math.round(((opticalState.candleAngleDeg + 180) / 360) * 80 + 10)}% 18%, rgba(235, 198, 128, ${(
                        0.15 +
                        opticalResult.warmthBalance * 0.45
                      ).toFixed(2)}), rgba(16, 12, 9, 0.96) 72%)`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="w-24 h-12 rounded-full border border-[#d8b579]/35 transition-transform duration-300"
                      style={{
                        transform: `rotate(${opticalState.spoonAngleDeg}deg) scale(${(
                          0.85 +
                          opticalResult.reflectionClarity * 0.25
                        ).toFixed(2)})`,
                        boxShadow: `0 ${Math.round(opticalResult.shadowLengthFactor * 12)}px ${Math.round(
                          12 + opticalResult.shadowSoftness * 22
                        )}px rgba(0,0,0,0.85)`,
                        background: `linear-gradient(135deg, rgba(240,214,166,${(
                          0.12 +
                          opticalResult.glareIntensity * 0.65
                        ).toFixed(2)}), rgba(58,40,24,0.4))`,
                      }}
                    />
                  </div>
                  <p className="text-xs italic text-[#d5c2a3] leading-relaxed">
                    <strong className="not-italic text-[#f0dec0]">
                      {opticalResult.atmosphereLabel}:
                    </strong>{' '}
                    {opticalResult.sensoryObservation}
                  </p>
                  {opticalDiscoveries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {opticalDiscoveries.map((disc) => (
                        <span
                          key={disc.id}
                          className="text-[11px] px-2 py-0.5 rounded-[2px] border border-[#d8b579]/35 bg-[#251b13] text-[#efd8b0]"
                          title={disc.poeticCue}
                        >
                          {disc.title}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[10.5px] text-[#b69f7d]">
                    Sincronizado em tempo real com a vela, o pano, o espelho e a colher sobre a mesa da cafeteria.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                    <label className="space-y-1">
                      <span>Ângulo da chama ({opticalState.candleAngleDeg}°)</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={opticalState.candleAngleDeg}
                        onChange={(e) =>
                          handlePatchOptical({ candleAngleDeg: Number(e.target.value) })
                        }
                        className="w-full accent-[#d8b579]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Pano ({Math.round(opticalState.clothOcclusion * 100)}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(opticalState.clothOcclusion * 100)}
                        onChange={(e) =>
                          handlePatchOptical({ clothOcclusion: Number(e.target.value) / 100 })
                        }
                        className="w-full accent-[#d8b579]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Ângulo da colher ({opticalState.spoonAngleDeg}°)</span>
                      <input
                        type="range"
                        min={0}
                        max={359}
                        value={((opticalState.spoonAngleDeg % 360) + 360) % 360}
                        onChange={(e) =>
                          handlePatchOptical({ spoonAngleDeg: Number(e.target.value) })
                        }
                        className="w-full accent-[#d8b579]"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-3 pt-3">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={opticalState.candleLit}
                          onChange={(e) => handlePatchOptical({ candleLit: e.target.checked })}
                        />
                        Vela acesa
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={opticalState.overheadOn}
                          onChange={(e) => handlePatchOptical({ overheadOn: e.target.checked })}
                        />
                        Luminária
                      </label>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8e6b3e]/30">
                    <div className="flex flex-wrap gap-1">
                      {OPTICAL_LAB_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handlePatchOptical(preset.state)}
                          className="px-2 py-0.5 text-[11px] text-[#dfd0b8] bg-[#2a1f16] hover:bg-[#3a2b1f] rounded-[2px] cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    {onSaveCreativePiece && (
                      <button
                        type="button"
                        data-testid="caderno-save-optical-study-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          onSaveCreativePiece({
                            kind: 'luz_sombra',
                            title: 'Estudo de Luz e Sombra',
                            summary: `${opticalResult.atmosphereLabel} — ${opticalResult.sensoryObservation}`,
                            location: 'caderno',
                            params: {
                              candleAngleDeg: opticalState.candleAngleDeg,
                              clothOcclusion: opticalState.clothOcclusion,
                              spoonAngleDeg: opticalState.spoonAngleDeg,
                              candleLit: opticalState.candleLit,
                            },
                          });
                          setCreativeNotice('Estudo de luz guardado entre suas criações.');
                        }}
                        className="px-3 py-1 text-xs font-medium text-[#1b120b] bg-[#d8b579] hover:bg-[#e7c994] rounded-[2px] cursor-pointer"
                      >
                        Guardar estudo
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Calm Aroma Blending (§11) */}
              {creativeTool === 'aroma' && (
                <div
                  data-testid="caderno-aroma-studio"
                  className="p-4 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/40 space-y-3"
                >
                  <input
                    type="text"
                    aria-label="Nome da mistura de aromas"
                    value={aromaTitle}
                    onChange={(e) => setAromaTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm font-display text-[#23150a] bg-[#f4ead7] border border-[#8e6b3e]/40 rounded-[2px]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {AROMA_NOTES.map((note) => {
                      const active = selectedAromas.includes(note);
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() =>
                            setSelectedAromas((prev) =>
                              prev.includes(note)
                                ? prev.filter((n) => n !== note)
                                : [...prev, note].slice(0, 4)
                            )
                          }
                          className={`px-2.5 py-1 text-xs rounded-[2px] border cursor-pointer ${
                            active
                              ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                              : 'bg-[#f4ead7] text-[#3c2817] border-[#8e6b3e]/35'
                          }`}
                        >
                          {note}
                        </button>
                      );
                    })}
                  </div>
                  {onSaveCreativePiece && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="caderno-save-aroma-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          onSaveCreativePiece({
                            kind: 'aroma',
                            title: aromaTitle.trim() || 'Mistura de Aromas',
                            summary:
                              selectedAromas.length > 0
                                ? `Notas escolhidas: ${selectedAromas.join(', ')}.`
                                : 'Mistura silenciosa sem notas marcadas.',
                            location: 'caderno',
                            notes: selectedAromas.join(', '),
                          });
                          setCreativeNotice('Mistura de aromas guardada no caderno.');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Guardar mistura
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Calm Word Arrangement (§11) */}
              {creativeTool === 'palavras' && (
                <div
                  data-testid="caderno-word-studio"
                  className="p-4 rounded-[2px] bg-[#eadec7] border border-[#8e6b3e]/40 space-y-3"
                >
                  <p className="font-serif-editorial italic text-sm text-[#2a1a0d] min-h-[36px] p-2.5 bg-[#f4ead7] border border-[#8e6b3e]/30 rounded-[2px]">
                    {arrangedWords.length > 0 ? arrangedWords.join(' · ') : 'Escolha palavras soltas...'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {WORD_TILES.map((word) => {
                      const active = arrangedWords.includes(word);
                      return (
                        <button
                          key={word}
                          type="button"
                          onClick={() =>
                            setArrangedWords((prev) =>
                              prev.includes(word) ? prev.filter((w) => w !== word) : [...prev, word]
                            )
                          }
                          className={`px-2.5 py-1 text-xs rounded-[2px] border cursor-pointer ${
                            active
                              ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                              : 'bg-[#f4ead7] text-[#3c2817] border-[#8e6b3e]/35'
                          }`}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                  {onSaveCreativePiece && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="caderno-save-words-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          onSaveCreativePiece({
                            kind: 'palavras',
                            title: 'Arranjo de Palavras',
                            summary: arrangedWords.join(' · ') || 'Pausa sem palavras.',
                            location: 'caderno',
                            notes: arrangedWords.join(' · '),
                          });
                          setCreativeNotice('Arranjo de palavras conservado no caderno.');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Guardar arranjo
                      </button>
                    </div>
                  )}
                </div>
              )}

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

        {/* SECTION 5: A ANATOMIA DO INVISÍVEL (Distinct literary section — strictly gated after Rupturas §14) */}
        {!bookSpreadMode && !domesticMode && activeSection === 'anatomia' && (
          <div
            data-testid="caderno-section-anatomia"
            className="min-h-0 flex-1 overflow-y-auto nigredo-scroll p-6 sm:p-8 space-y-6"
          >
            <div className="max-w-3xl space-y-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#6d502e]">
                Desvelamentos da Travessia · {TOTAL_ANATOMIA_UNVEILINGS} escritos ao longo da obra
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#23150a]">
                A Anatomia do Invisível
              </h3>
              <p className="text-xs sm:text-sm italic text-[#543f29] leading-relaxed">
                Escritos literários distintos das suas anotações pessoais. Na Nigredo, cinco
                desvelamentos tornam-se disponíveis apenas após cada uma das cinco rupturas.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {NIGREDO_UNVEILINGS.map((unveiling) => {
                const unlocked = isAnatomiaUnveilingUnlocked(world, unveiling.id);
                const read = (nb.anatomiaReadIds ?? []).includes(unveiling.id);
                return (
                  <article
                    key={unveiling.id}
                    data-testid={`anatomia-card-${unveiling.id}`}
                    className={`p-5 rounded-[2px] border space-y-2.5 ${
                      unlocked
                        ? 'bg-[#efe4ce] border-[#7f5c32]/50'
                        : 'bg-[#d8c7a7]/70 border-[#8e6b3e]/30 opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#6d502e]">
                          Desvelamento {unveiling.romanIndex} · {unveiling.phaseLabel}
                        </p>
                        <h4 className="font-display text-lg font-semibold text-[#23150a]">
                          {unlocked ? unveiling.title : `${unveiling.romanIndex} — Ainda selado`}
                        </h4>
                        {unlocked && unveiling.subtitle && (
                          <p className="text-xs italic text-[#5e4429]">{unveiling.subtitle}</p>
                        )}
                      </div>
                      {unlocked ? (
                        <BookMarked className="w-4 h-4 text-[#6d502e] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-[#755a3b] shrink-0" />
                      )}
                    </div>

                    {unlocked ? (
                      <>
                        <p className="text-xs text-[#4b3621] leading-relaxed">
                          {unveiling.thresholdNote}{' '}
                          {read ? 'Já lido neste caderno.' : 'Aguardando leitura.'}
                        </p>
                        {onOpenAnatomiaUnveiling && (
                          <button
                            type="button"
                            data-testid={`anatomia-open-${unveiling.id}`}
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              onOpenAnatomiaUnveiling(unveiling.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                          >
                            Ler desvelamento
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="text-xs italic text-[#5e472f] leading-relaxed">
                        Este desvelamento não se antecipa às manhãs iniciais. {unveiling.thresholdNote}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
