import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Coffee,
  Flame,
  FlipHorizontal2,
  FoldVertical,
  Lock,
  Mail,
  RotateCcw,
  Scissors,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react';
import { ASSETS } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import {
  COFFEE_AROMA_LABELS,
  COFFEE_GRAIN_LABELS,
  COFFEE_VESSEL_LABELS,
  CoffeeVesselChoice,
  CoffeeWorkshopInput,
  deriveCoffeeWorkshopFromCup,
  describeHeatLevel,
} from '../../game/coffeeWorkshop';
import {
  addInkStrokeToPaper,
  clearInkStrokesOnPaper,
  createBlankPaperSheet,
  createInitialFireComposition,
  createInitialSimNaoComposition,
  describeFireVessel,
  describeSimNaoRelation,
  flipPaperSheet,
  foldPaperSheet,
  GOLE_DE_SILENCIO_CARDS,
  moveSimNaoCard,
  placePaperInEnvelope,
  sealEnvelopeWithWax,
  STORAGE_LOCATION_LABELS,
  tearPaperSheet,
  undoInkStrokeOnPaper,
  unfoldPaperSheet,
  writeOnPaperSheet,
} from '../../game/ultimoGole';
import {
  ChairPlacement009,
  ChairPlacementKind009,
  CoffeeAromaId,
  CoffeeGrainId,
  FireVesselComposition,
  FireVesselKind,
  PaperSheetState,
  PersonalVestigeArtifact,
  SimNaoCardComposition,
  StorageLocationId,
  UltimoGoleEpisodeId,
  WaxSealColor,
  WorldState,
} from '../../game/types';
import { GoleDeSilencioCard } from './GoleDeSilencioCard';
import { InkDrawingCanvas } from './InkDrawingCanvas';

export interface UltimoGoleDraftMap {
  '001'?: { prompt001A: string; prompt001B: string; body001: string };
  '002'?: { paper002: PaperSheetState };
  '003'?: { jarLabel003: string; jarNote003: string; jarLoc003: StorageLocationId };
  '004'?: { paper004: PaperSheetState };
  '005'?: { simNao005: SimNaoCardComposition };
  '006'?: { fire006: FireVesselComposition };
  '007'?: { paper007: PaperSheetState; letterLoc007: StorageLocationId };
  '008'?: {
    coffeeName008: string;
    coffeeRoast008: string;
    coffeeTemp008: 'Quente' | 'Morno';
    coffeeSugar008: number;
    coffeeStirred008: boolean;
    coffeeNote008: string;
    coffeeGrain008?: CoffeeGrainId;
    coffeeGrind008?: number;
    coffeeAroma008?: CoffeeAromaId;
    coffeeVessel008?: CoffeeVesselChoice;
  };
  '009'?: { chair009: ChairPlacement009 };
  '010'?: { paper010: PaperSheetState; doorLoc010: StorageLocationId };
}

interface UltimoGoleModalProps {
  world: WorldState;
  episodeId: UltimoGoleEpisodeId;
  drafts?: UltimoGoleDraftMap;
  hasDraft?: boolean;
  onDraftChange?: (episodeId: UltimoGoleEpisodeId, patch: Partial<UltimoGoleDraftMap>) => void;
  onDraftSaved?: (episodeId: UltimoGoleEpisodeId) => void;
  onDiscardDraft?: (episodeId: UltimoGoleEpisodeId) => void;
  onSaveWritingPage: (page: {
    id?: string;
    title: string;
    episodeId?: UltimoGoleEpisodeId;
    promptLabels?: string[];
    promptValues?: string[];
    body: string;
  }) => void;
  onSaveVestige: (artifact: Omit<PersonalVestigeArtifact, 'createdAt' | 'updatedAt'>) => void;
  onSavePersonalJar003: (label: string, location: StorageLocationId, note: string) => void;
  onSaveSealedLetter007: (paper: PaperSheetState, location: StorageLocationId) => void;
  onSaveCup008Coffee: (input: {
    name: string;
    roastNote: string;
    sugarScoops: number;
    temperatureLabel: string;
    stirred: boolean;
    tastingReflection: string;
  }) => void;
  onBrewWorkshopCoffee008?: (input: CoffeeWorkshopInput) => void;
  onSaveChairPlacement009: (placement: ChairPlacement009) => void;
  onSaveDoorPaper010: (paper: PaperSheetState, location: StorageLocationId) => void;
  onToggleSavedSilenceCard: (episodeId: UltimoGoleEpisodeId) => void;
  onClose: () => void;
}

const WAX_COLORS: Array<{ id: WaxSealColor; label: string; hex: string }> = [
  { id: 'bordo', label: 'Bordô', hex: '#731f24' },
  { id: 'ocre', label: 'Ocre antigo', hex: '#8c622b' },
  { id: 'cinza', label: 'Cinza de cinza', hex: '#4a4d54' },
];

const FIRE_VESSELS: FireVesselKind[] = ['aberto', 'lanterna', 'tigela_barro', 'redoma_vidro'];

export const UltimoGoleModal: React.FC<UltimoGoleModalProps> = ({
  world,
  episodeId,
  drafts,
  hasDraft = false,
  onDraftChange,
  onDraftSaved,
  onDiscardDraft,
  onSaveWritingPage,
  onSaveVestige,
  onSavePersonalJar003,
  onSaveSealedLetter007,
  onSaveCup008Coffee,
  onBrewWorkshopCoffee008,
  onSaveChairPlacement009,
  onSaveDoorPaper010,
  onToggleSavedSilenceCard,
  onClose,
}) => {
  const spec = GOLE_DE_SILENCIO_CARDS[episodeId];
  const nb = world.personalNotebook;
  const [viewMode, setViewMode] = useState<'mesa' | 'cartao'>('mesa');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const didMountRef = useRef<boolean>(false);
  const derivedWorkshop008 = useMemo(() => deriveCoffeeWorkshopFromCup(world), [world]);

  // ---- 001 State ----
  const existing001 = nb.writings.find((w) => w.episodeId === '001');
  const [prompt001A, setPrompt001A] = useState(
    drafts?.['001']?.prompt001A ?? existing001?.promptValues?.[0] ?? ''
  );
  const [prompt001B, setPrompt001B] = useState(
    drafts?.['001']?.prompt001B ?? existing001?.promptValues?.[1] ?? ''
  );
  const [body001, setBody001] = useState(
    drafts?.['001']?.body001 ?? existing001?.body ?? world.encounter001.goleDeSilencioNote ?? ''
  );

  // ---- 002 State (Mask & Back Sheet) ----
  const existing002 = nb.vestiges.find((v) => v.id === 'vestigio_mascara_002')?.paper;
  const [paper002, setPaper002] = useState<PaperSheetState>(
    () => drafts?.['002']?.paper002 ?? existing002 ?? createBlankPaperSheet('A máscara e o rosto', 1, 1)
  );

  // ---- 003 State (Personal Labeled Vial) ----
  const [jarLabel003, setJarLabel003] = useState(
    drafts?.['003']?.jarLabel003 ?? nb.personalJar003?.label ?? ''
  );
  const [jarNote003, setJarNote003] = useState(
    drafts?.['003']?.jarNote003 ?? nb.personalJar003?.note ?? ''
  );
  const [jarLoc003, setJarLoc003] = useState<StorageLocationId>(
    drafts?.['003']?.jarLoc003 ?? nb.personalJar003?.location ?? 'prateleira'
  );

  // ---- 004 State (Two Sides of Paper) ----
  const existing004 = nb.vestiges.find((v) => v.id === 'vestigio_papel_004')?.paper;
  const [paper004, setPaper004] = useState<PaperSheetState>(
    () => drafts?.['004']?.paper004 ?? existing004 ?? createBlankPaperSheet('Os dois lados do papel', 3, 1)
  );

  // ---- 005 State (Movable Sim & Não Cards) ----
  const existing005 = nb.vestiges.find((v) => v.id === 'vestigio_cartoes_005')?.simNao;
  const [simNao005, setSimNao005] = useState<SimNaoCardComposition>(
    () => drafts?.['005']?.simNao005 ?? existing005 ?? createInitialSimNaoComposition()
  );
  const cardStageRef = useRef<HTMLDivElement | null>(null);
  const draggingCardRef = useRef<'sim' | 'nao' | null>(null);

  // ---- 006 State (Candle Flame, Vessel & Freehand Drawing) ----
  const existing006 = nb.vestiges.find((v) => v.id === 'vestigio_fogo_006')?.fire;
  const [fire006, setFire006] = useState<FireVesselComposition>(
    () => drafts?.['006']?.fire006 ?? existing006 ?? createInitialFireComposition()
  );

  // ---- 007 State (Sealed Letter) ----
  const existing007 = nb.sealedLetter007?.paper;
  const [paper007, setPaper007] = useState<PaperSheetState>(
    () => drafts?.['007']?.paper007 ?? existing007 ?? createBlankPaperSheet('A carta fechada', 2, 0)
  );
  const [letterLoc007, setLetterLoc007] = useState<StorageLocationId>(
    drafts?.['007']?.letterLoc007 ?? nb.sealedLetter007?.location ?? 'porta'
  );

  // ---- 008 State (The Coffee I Chose — mirrors real cup state on the table §9) ----
  const [coffeeName008, setCoffeeName008] = useState(
    drafts?.['008']?.coffeeName008 ?? derivedWorkshop008.name
  );
  const [coffeeRoast008, setCoffeeRoast008] = useState(
    drafts?.['008']?.coffeeRoast008 ?? 'Torra escura de cedro'
  );
  const [coffeeTemp008, setCoffeeTemp008] = useState<'Quente' | 'Morno'>(() => {
    if (drafts?.['008']?.coffeeTemp008) return drafts['008'].coffeeTemp008;
    return describeHeatLevel(derivedWorkshop008.heat) === 'Quente' ? 'Quente' : 'Morno';
  });
  const [coffeeSugar008, setCoffeeSugar008] = useState<number>(
    drafts?.['008']?.coffeeSugar008 ?? derivedWorkshop008.sugarScoops
  );
  const [coffeeStirred008, setCoffeeStirred008] = useState<boolean>(
    drafts?.['008']?.coffeeStirred008 ?? derivedWorkshop008.stirred
  );
  const [coffeeNote008, setCoffeeNote008] = useState(drafts?.['008']?.coffeeNote008 ?? '');
  const [coffeeGrain008, setCoffeeGrain008] = useState<CoffeeGrainId>(
    drafts?.['008']?.coffeeGrain008 ?? derivedWorkshop008.grain
  );
  const [coffeeGrind008, setCoffeeGrind008] = useState<number>(
    drafts?.['008']?.coffeeGrind008 ?? derivedWorkshop008.grindFineness
  );
  const [coffeeAroma008, setCoffeeAroma008] = useState<CoffeeAromaId>(
    drafts?.['008']?.coffeeAroma008 ?? derivedWorkshop008.aroma
  );
  const [coffeeVessel008, setCoffeeVessel008] = useState<CoffeeVesselChoice>(
    drafts?.['008']?.coffeeVessel008 ?? derivedWorkshop008.vessel
  );

  // ---- 009 State (Empty Chair Placement) ----
  const existing009 = nb.vestiges.find((v) => v.id === 'vestigio_lugar_009')?.chair009;
  const [chair009, setChair009] = useState<ChairPlacement009>(
    () =>
      drafts?.['009']?.chair009 ??
      existing009 ?? {
        position: 'junto_mesa',
        secondCupBeforeChair: true,
        dwelledInSilence: true,
      }
  );

  // ---- 010 State (Witness Paper by Low Door) ----
  const existing010 = nb.doorPaper010?.paper;
  const [paper010, setPaper010] = useState<PaperSheetState>(
    () => drafts?.['010']?.paper010 ?? existing010 ?? createBlankPaperSheet('A testemunha', 3, 0)
  );
  const [doorLoc010, setDoorLoc010] = useState<StorageLocationId>(
    drafts?.['010']?.doorLoc010 ?? nb.doorPaper010?.location ?? 'porta'
  );

  // Preserve in-progress personal drafts whenever the user edits, so closing via Esc never discards work
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (!onDraftChange) return;
    switch (episodeId) {
      case '001':
        onDraftChange('001', { '001': { prompt001A, prompt001B, body001 } });
        break;
      case '002':
        onDraftChange('002', { '002': { paper002 } });
        break;
      case '003':
        onDraftChange('003', { '003': { jarLabel003, jarNote003, jarLoc003 } });
        break;
      case '004':
        onDraftChange('004', { '004': { paper004 } });
        break;
      case '005':
        onDraftChange('005', { '005': { simNao005 } });
        break;
      case '006':
        onDraftChange('006', { '006': { fire006 } });
        break;
      case '007':
        onDraftChange('007', { '007': { paper007, letterLoc007 } });
        break;
      case '008':
        onDraftChange('008', {
          '008': {
            coffeeName008,
            coffeeRoast008,
            coffeeTemp008,
            coffeeSugar008,
            coffeeStirred008,
            coffeeNote008,
            coffeeGrain008,
            coffeeGrind008,
            coffeeAroma008,
            coffeeVessel008,
          },
        });
        break;
      case '009':
        onDraftChange('009', { '009': { chair009 } });
        break;
      case '010':
        onDraftChange('010', { '010': { paper010, doorLoc010 } });
        break;
    }
  }, [
    episodeId,
    onDraftChange,
    prompt001A,
    prompt001B,
    body001,
    paper002,
    jarLabel003,
    jarNote003,
    jarLoc003,
    paper004,
    simNao005,
    fire006,
    paper007,
    letterLoc007,
    coffeeName008,
    coffeeRoast008,
    coffeeTemp008,
    coffeeSugar008,
    coffeeStirred008,
    coffeeNote008,
    coffeeGrain008,
    coffeeGrind008,
    coffeeAroma008,
    coffeeVessel008,
    chair009,
    paper010,
    doorLoc010,
  ]);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const fireInfo006 = useMemo(() => describeFireVessel(fire006.vessel), [fire006.vessel]);

  const handleClose = () => {
    cafeAudio.playNotebookClose();
    onClose();
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = draggingCardRef.current;
    const container = cardStageRef.current;
    if (!active || !container || e.buttons === 0) return;
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 500;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 250;
    setSimNao005((prev) => moveSimNaoCard(prev, active, { x, y }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`O Último Gole · ${spec.closingTitle}`}
      data-testid="ultimo-gole-modal"
      data-episode={episodeId}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#070504]/88"
    >
      {/* Close-up Warm Candle-Lit Oak Tabletop Container */}
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[3px] overflow-hidden border border-[#926b3b]/55 shadow-[0_32px_84px_rgba(0,0,0,0.96)] text-[#eee1cb]"
        style={{
          background:
            'radial-gradient(circle at 82% 16%, rgba(188,128,62,0.16) 0%, rgba(28,20,14,0.96) 44%, #120d09 100%)',
        }}
      >
        {/* Top Close-Up Header */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#9c7442]/30 bg-[#140e0a]/85">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-[#c6af8b]">
                O Último Gole · {spec.cupLabel}
              </p>
              {hasDraft && (
                <span
                  data-testid="ultimo-gole-draft-badge"
                  className="text-[11px] italic text-[#d8b579]"
                >
                  · Rascunho preservado
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f5ead4] leading-tight">
              {spec.closingTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {hasDraft && onDiscardDraft && (
              <button
                type="button"
                data-testid="ultimo-gole-discard-draft-btn"
                onClick={() => {
                  cafeAudio.playPaperTear();
                  onDiscardDraft(episodeId);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#d8b8a8] hover:text-[#f8ede0] border border-[#8e5340]/45 hover:bg-[#3a1f1a] rounded-[2px] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Descartar rascunho
              </button>
            )}

            <div className="flex items-center gap-1 p-0.5 bg-[#1e1610] border border-[#9c7442]/30 rounded-[2px]">
              <button
                type="button"
                data-testid="ultimo-gole-tab-mesa"
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  setViewMode('mesa');
                }}
                className={`px-3 py-1 text-xs rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'mesa'
                    ? 'bg-[#e3d4b7] text-[#22150b] font-semibold'
                    : 'text-[#cdb999] hover:text-[#f5ead4]'
                }`}
              >
                Sobre a mesa
              </button>
              <button
                type="button"
                data-testid="ultimo-gole-tab-cartao"
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  setViewMode('cartao');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'cartao'
                    ? 'bg-[#e3d4b7] text-[#22150b] font-semibold'
                    : 'text-[#cdb999] hover:text-[#f5ead4]'
                }`}
              >
                <Bookmark className="w-3 h-3" />
                Cartão do Gole
              </button>
            </div>

            <button
              type="button"
              data-testid="ultimo-gole-close-btn"
              onClick={handleClose}
              aria-label="Fechar O Último Gole"
              className="w-9 h-9 flex items-center justify-center text-[#d2c0a3] hover:text-[#faf1df] hover:bg-[#2a1f16] rounded-[2px] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Close-Up Tabletop Workspace */}
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll p-5 sm:p-7 space-y-5">
          {savedNotice && (
            <div
              role="status"
              data-testid="ultimo-gole-saved-notice"
              className="flex items-center gap-2 px-4 py-2.5 bg-[#261c12] border border-[#c89a56]/55 text-xs sm:text-sm text-[#f3e4c6] rounded-[2px]"
            >
              <Check className="w-4 h-4 text-[#d8b579] shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {viewMode === 'cartao' ? (
            <div className="max-w-xl mx-auto">
              <GoleDeSilencioCard
                episodeId={episodeId}
                isSaved={nb.savedSilenceCards.includes(episodeId)}
                onToggleSave={onToggleSavedSilenceCard}
              />
            </div>
          ) : (
            <>
              {/* Quiet Literary Invitation */}
              <p className="font-serif-editorial italic text-sm text-[#d4c2a3] leading-relaxed max-w-2xl">
                {spec.quietInvitation}
              </p>

              {/* ================= XÍCARA 001 — A PRIMEIRA PÁGINA (REFERENCE #1) ================= */}
              {episodeId === '001' && (
                <div
                  data-testid="ultimo-gole-001"
                  className="p-6 sm:p-7 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-5"
                  style={{
                    background:
                      'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#8e6b3e]/30">
                    <span className="font-display text-lg font-semibold text-[#23150a]">
                      Primeira folha do Caderno do Porão
                    </span>
                    <span className="text-xs italic text-[#634c33]">Privado · opcional</span>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="ug-001-prompt-a"
                        className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                      >
                        {spec.prompts[0]}
                      </label>
                      <textarea
                        id="ug-001-prompt-a"
                        data-testid="ug-001-prompt-a"
                        rows={2}
                        value={prompt001A}
                        onChange={(e) => {
                          cafeAudio.playPenScratch();
                          setPrompt001A(e.target.value);
                        }}
                        placeholder="Escreva o que couber, ou deixe em aberto..."
                        className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="ug-001-prompt-b"
                        className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                      >
                        {spec.prompts[1]}
                      </label>
                      <textarea
                        id="ug-001-prompt-b"
                        data-testid="ug-001-prompt-b"
                        rows={2}
                        value={prompt001B}
                        onChange={(e) => {
                          cafeAudio.playPenScratch();
                          setPrompt001B(e.target.value);
                        }}
                        placeholder="Nenhuma linha precisa estar completa..."
                        className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="ug-001-free-body"
                        className="block text-xs text-[#5d462e]"
                      >
                        Margem livre (opcional)
                      </label>
                      <textarea
                        id="ug-001-free-body"
                        rows={3}
                        value={body001}
                        onChange={(e) => {
                          cafeAudio.playPenScratch();
                          setBody001(e.target.value);
                        }}
                        placeholder="Qualquer outra palavra ou silêncio desta primeira manhã..."
                        className="w-full p-3 font-serif-editorial text-sm text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/35 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#8e6b3e]/28">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3.5 py-2 text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                    >
                      Fechar sem escrever
                    </button>
                    <button
                      type="button"
                      data-testid="ug-001-save-btn"
                      onClick={() => {
                        cafeAudio.playPaperFold();
                        onSaveWritingPage({
                          id: 'ultimo_gole_writing_001',
                          title: 'A primeira página',
                          episodeId: '001',
                          promptLabels: spec.prompts,
                          promptValues: [prompt001A, prompt001B],
                          body: body001,
                        });
                        onDraftSaved?.('001');
                        flashNotice('Página guardada no Caderno do Porão. Ela seguirá disponível nas próximas manhãs.');
                      }}
                      className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer whitespace-nowrap"
                    >
                      Conservar no Caderno
                    </button>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 002 — A MÁSCARA E O ROSTO ================= */}
              {episodeId === '002' && (
                <div
                  data-testid="ultimo-gole-002"
                  className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-4"
                  style={{
                    background:
                      'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#8e6b3e]/30">
                    <span className="font-display text-lg font-semibold text-[#23150a]">
                      {paper002.activeSide === 'front'
                        ? 'Frente da folha · A Máscara'
                        : 'Verso da folha · O que repousa atrás'}
                    </span>
                    <button
                      type="button"
                      data-testid="ug-002-flip-btn"
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        setPaper002((prev) => flipPaperSheet(prev));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#28190d] bg-[#d9c7a6] hover:bg-[#cbb58d] border border-[#8e6b3e]/45 rounded-[2px] cursor-pointer whitespace-nowrap"
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      Virar a folha
                    </button>
                  </div>

                  {paper002.activeSide === 'front' ? (
                    <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 items-center">
                      <div className="rounded-[2px] overflow-hidden border border-[#8e6b3e]/45 bg-[#dfd0b3] shadow-sm">
                        <img
                          src={ASSETS.mascaraFolha002}
                          alt="Desenho sereno de uma máscara em tinta sépia sobre papel envelhecido"
                          referrerPolicy="no-referrer"
                          className="w-full h-64 object-cover"
                        />
                      </div>
                      <div className="space-y-3">
                        <label
                          htmlFor="ug-002-front"
                          className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                        >
                          {spec.prompts[0]}
                        </label>
                        <textarea
                          id="ug-002-front"
                          rows={4}
                          value={paper002.frontPromptValues[0] ?? ''}
                          onChange={(e) => {
                            cafeAudio.playPenScratch();
                            setPaper002((prev) =>
                              writeOnPaperSheet(prev, {
                                frontPromptIndex: 0,
                                frontPromptValue: e.target.value,
                              })
                            );
                          }}
                          placeholder="Escreva na frente da folha, se quiser..."
                          className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                        />
                        <p className="text-xs italic text-[#634c33]">
                          Vire a folha quando quiser escrever ou desenhar no verso.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="ug-002-back"
                          className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                        >
                          {spec.prompts[1]}
                        </label>
                        <textarea
                          id="ug-002-back"
                          rows={3}
                          value={paper002.backBody}
                          onChange={(e) => {
                            cafeAudio.playPenScratch();
                            setPaper002((prev) =>
                              writeOnPaperSheet(prev, { backBody: e.target.value })
                            );
                          }}
                          placeholder="No verso, escreva ou desenhe sem julgamento..."
                          className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                        />
                      </div>

                      <InkDrawingCanvas
                        strokes={paper002.strokes}
                        onAddStroke={(s) => setPaper002((prev) => addInkStrokeToPaper(prev, s))}
                        onUndo={() => setPaper002((prev) => undoInkStrokeOnPaper(prev))}
                        onClear={() => setPaper002((prev) => clearInkStrokesOnPaper(prev))}
                        height={170}
                        placeholderHint="Ou desenhe livremente no verso da máscara"
                        compact
                      />
                    </div>
                  )}

                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#8e6b3e]/28">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3.5 py-2 text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                    >
                      Deixar em silêncio
                    </button>
                    <button
                      type="button"
                      data-testid="ug-002-save-btn"
                      onClick={() => {
                        cafeAudio.playPaperFold();
                        onSaveVestige({
                          id: 'vestigio_mascara_002',
                          kind: 'mascara_002',
                          episodeId: '002',
                          title: 'Folha da máscara e do rosto',
                          summary:
                            paper002.strokes.length > 0
                              ? 'Folha frente e verso com desenho pessoal no verso, conservada sem interpretação.'
                              : 'Folha frente e verso da Xícara 002, conservada no caderno.',
                          location: 'caderno',
                          paper: paper002,
                        });
                        onDraftSaved?.('002');
                        flashNotice('Composição frente e verso conservada no Caderno do Porão.');
                      }}
                      className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer whitespace-nowrap"
                    >
                      Conservar folha no Caderno
                    </button>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 003 — O FRASCO NOMEADO (REFERENCE #2) ================= */}
              {episodeId === '003' && (
                <div
                  data-testid="ultimo-gole-003"
                  className="grid grid-cols-1 md:grid-cols-[270px_1fr] gap-6 items-stretch"
                >
                  {/* Painterly Personal Amber Glass Vial with Live Hanging Tag */}
                  <div className="relative rounded-[2px] overflow-hidden border border-[#967042]/45 bg-[#120d09] shadow-[0_18px_40px_rgba(0,0,0,0.8)] flex flex-col justify-end min-h-[280px]">
                    <img
                      src={ASSETS.frascoPessoalVidro}
                      alt="Pequeno frasco pessoal de vidro âmbar com rolha e tira de papel em branco"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20"
                    />
                    {/* Handwritten Paper Strip Preview */}
                    <div className="relative z-10 m-4 px-3.5 py-2.5 rounded-[2px] bg-[#eadcc2]/95 border border-[#7c5a32]/65 text-center shadow-[0_10px_24px_rgba(0,0,0,0.72)] -rotate-1">
                      <span className="block text-[10px] text-[#6d5336]">
                        Rótulo pessoal (separado do frasco da manifestação)
                      </span>
                      <span
                        data-testid="ug-003-label-preview"
                        className="block font-display text-xl font-semibold text-[#23150a] mt-0.5 truncate"
                      >
                        {jarLabel003.trim() || '···'}
                      </span>
                    </div>
                  </div>

                  {/* Tactile Strip Writing & Placement Panel */}
                  <div
                    className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] flex flex-col justify-between gap-4"
                    style={{
                      background:
                        'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                    }}
                  >
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="ug-003-label-input"
                          className="block font-display text-lg font-semibold text-[#23150a]"
                        >
                          Escrever na tira de papel
                        </label>
                        <input
                          id="ug-003-label-input"
                          data-testid="ug-003-label-input"
                          type="text"
                          maxLength={36}
                          value={jarLabel003}
                          onChange={(e) => {
                            cafeAudio.playPenScratch();
                            setJarLabel003(e.target.value);
                          }}
                          placeholder="Uma palavra sua para este frasco..."
                          className="w-full px-3.5 py-2.5 font-display text-lg text-[#23150a] bg-[#efe5d0] border border-[#8e6b3e]/45 rounded-[2px] placeholder:text-[#867154]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ug-003-note-input"
                          className="block text-xs text-[#5d462e]"
                        >
                          Anotação reservada sobre esse nome (opcional)
                        </label>
                        <textarea
                          id="ug-003-note-input"
                          rows={2}
                          value={jarNote003}
                          onChange={(e) => {
                            cafeAudio.playPenScratch();
                            setJarNote003(e.target.value);
                          }}
                          placeholder="Apenas para você, se desejar lembrar por que escolheu essa palavra..."
                          className="w-full p-2.5 font-serif-editorial text-sm text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/35 rounded-[2px] placeholder:text-[#867154] resize-none"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[#4a3520]">
                          Onde deixar seu frasco pessoal?
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(['prateleira', 'gaveta', 'caderno'] as StorageLocationId[]).map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              data-testid={`ug-003-loc-${loc}`}
                              onClick={() => {
                                cafeAudio.playMaterialTouch('brass_glass');
                                setJarLoc003(loc);
                              }}
                              className={`px-3 py-2 text-xs rounded-[2px] border text-left transition-colors cursor-pointer ${
                                jarLoc003 === loc
                                  ? 'bg-[#362415] text-[#f4e8d2] border-[#362415] font-medium'
                                  : 'bg-[#e7d9be] text-[#2d1d10] border-[#8e6b3e]/40 hover:bg-[#dac7a4]'
                              }`}
                            >
                              {STORAGE_LOCATION_LABELS[loc]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#8e6b3e]/28">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="px-3.5 py-2 text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                      >
                        Deixar sem rótulo
                      </button>
                      <button
                        type="button"
                        data-testid="ug-003-save-btn"
                        disabled={!jarLabel003.trim()}
                        onClick={() => {
                          cafeAudio.playMaterialTouch('brass_glass');
                          onSavePersonalJar003(jarLabel003, jarLoc003, jarNote003);
                          onDraftSaved?.('003');
                          flashNotice(
                            `Frasco “${jarLabel003.trim()}” guardado ${STORAGE_LOCATION_LABELS[jarLoc003].toLowerCase()}. Ele permanecerá nas próximas visitas.`
                          );
                        }}
                        className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] disabled:opacity-45 rounded-[2px] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Amarrar rótulo e guardar frasco
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 004 — OS DOIS LADOS DO PAPEL ================= */}
              {episodeId === '004' && (
                <div
                  data-testid="ultimo-gole-004"
                  className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-4"
                  style={{
                    background:
                      'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#8e6b3e]/30">
                    <span className="font-display text-lg font-semibold text-[#23150a]">
                      {paper004.activeSide === 'front'
                        ? 'Lado A · Até três palavras'
                        : 'Lado B · Reflexão livre'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="ug-004-flip-btn"
                        onClick={() => {
                          cafeAudio.playPaperRustle();
                          setPaper004((prev) => flipPaperSheet(prev));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#d9c7a6] hover:bg-[#cbb58d] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                      >
                        <FlipHorizontal2 className="w-3.5 h-3.5" />
                        Virar folha
                      </button>
                      <button
                        type="button"
                        data-testid="ug-004-fold-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          setPaper004((prev) =>
                            prev.foldLevel > 0 ? unfoldPaperSheet(prev) : foldPaperSheet(prev)
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#d9c7a6] hover:bg-[#cbb58d] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                      >
                        <FoldVertical className="w-3.5 h-3.5" />
                        {paper004.foldLevel > 0 ? 'Desdobrar' : 'Dobrar'}
                      </button>
                      <button
                        type="button"
                        data-testid="ug-004-tear-btn"
                        onClick={() => {
                          cafeAudio.playPaperTear();
                          setPaper004((prev) => tearPaperSheet(prev, 'side_b'));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#dfc3b4] hover:bg-[#d3b09e] border border-[#8e533e]/40 rounded-[2px] cursor-pointer"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        Rasgar simbolicamente
                      </button>
                    </div>
                  </div>

                  {paper004.activeSide === 'front' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[0, 1, 2].map((idx) => (
                        <div key={idx} className="space-y-1">
                          <label className="block text-xs text-[#5d462e]">
                            Palavra {idx + 1}
                          </label>
                          <input
                            type="text"
                            maxLength={28}
                            value={paper004.frontPromptValues[idx] ?? ''}
                            onChange={(e) => {
                              cafeAudio.playPenScratch();
                              setPaper004((prev) =>
                                writeOnPaperSheet(prev, {
                                  frontPromptIndex: idx,
                                  frontPromptValue: e.target.value,
                                })
                              );
                            }}
                            placeholder="Opcional..."
                            className="w-full px-3 py-2 font-serif-editorial text-sm text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154]"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block font-serif-editorial italic text-sm text-[#3c2917]">
                        {spec.prompts[1]}
                      </label>
                      <textarea
                        rows={4}
                        value={paper004.backBody}
                        onChange={(e) => {
                          cafeAudio.playPenScratch();
                          setPaper004((prev) =>
                            writeOnPaperSheet(prev, { backBody: e.target.value })
                          );
                        }}
                        placeholder="Sem obrigação de reconhecer nada como seu — apenas observe o que ficou..."
                        className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                      />
                    </div>
                  )}

                  {paper004.torn && (
                    <div className="p-3 bg-[#e0d0b2] border border-[#8e6b3e]/40 rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="italic text-[#46321e]">
                        Folha dividida ao meio — seus escritos continuam preservados. Qual parte
                        deseja conservar à vista?
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            ['side_b', 'Lado B'],
                            ['side_a', 'Lado A'],
                            ['both', 'Ambos'],
                          ] as const
                        ).map(([half, label]) => (
                          <button
                            key={half}
                            type="button"
                            onClick={() => setPaper004((prev) => ({ ...prev, keptHalf: half }))}
                            className={`px-2.5 py-1 rounded-[2px] border cursor-pointer ${
                              paper004.keptHalf === half
                                ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                                : 'border-[#8e6b3e]/40 text-[#382616]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#8e6b3e]/28">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3.5 py-2 text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                    >
                      Partir sem guardar
                    </button>
                    <button
                      type="button"
                      data-testid="ug-004-save-btn"
                      onClick={() => {
                        cafeAudio.playPaperFold();
                        onSaveVestige({
                          id: 'vestigio_papel_004',
                          kind: 'papel_dobrado_004',
                          episodeId: '004',
                          title: paper004.torn
                            ? 'Metade conservada · Xícara 004'
                            : 'Os dois lados do papel · Xícara 004',
                          summary: paper004.torn
                            ? 'Folha dividida simbolicamente sem apagar os escritos.'
                            : paper004.foldLevel > 0
                              ? 'Folha dobrada conservada no caderno.'
                              : 'Folha de dois lados conservada no caderno.',
                          location: 'caderno',
                          paper: paper004,
                        });
                        onDraftSaved?.('004');
                        flashNotice('Papel conservado no Caderno do Porão.');
                      }}
                      className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer whitespace-nowrap"
                    >
                      Conservar no Caderno
                    </button>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 005 — O SIM E O NÃO ================= */}
              {episodeId === '005' && (
                <div data-testid="ultimo-gole-005" className="space-y-4">
                  {/* Tactile Oak Surface with Draggable Sim & Não Cards */}
                  <div
                    ref={cardStageRef}
                    onPointerMove={handleCardPointerMove}
                    onPointerUp={() => {
                      draggingCardRef.current = null;
                    }}
                    onPointerCancel={() => {
                      draggingCardRef.current = null;
                    }}
                    className="relative w-full h-[240px] rounded-[2px] border border-[#967042]/45 overflow-hidden select-none touch-none shadow-[inset_0_12px_32px_rgba(0,0,0,0.65)]"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 45%, #3d2a1b 0%, #24170e 65%, #160e09 100%)',
                    }}
                  >
                    <p className="pointer-events-none absolute top-2.5 left-3 text-[11px] italic text-[#cbb899]/80">
                      Arraste os cartões sobre a madeira para aproximar, sobrepor ou separar
                    </p>

                    {(['sim', 'nao'] as const).map((cardId) => {
                      const pos = cardId === 'sim' ? simNao005.simPos : simNao005.naoPos;
                      const isTop = simNao005.topCard === cardId;
                      return (
                        <button
                          key={cardId}
                          type="button"
                          data-testid={`ug-005-card-${cardId}`}
                          onPointerDown={(e) => {
                            draggingCardRef.current = cardId;
                            cafeAudio.playPaperRustle();
                            setSimNao005((prev) => ({ ...prev, topCard: cardId }));
                            try {
                              e.currentTarget.setPointerCapture(e.pointerId);
                            } catch {
                              // Ignore
                            }
                          }}
                          onKeyDown={(e) => {
                            const step = 18;
                            if (e.key === 'ArrowLeft') {
                              e.preventDefault();
                              setSimNao005((p) => moveSimNaoCard(p, cardId, { x: pos.x - step, y: pos.y }));
                            } else if (e.key === 'ArrowRight') {
                              e.preventDefault();
                              setSimNao005((p) => moveSimNaoCard(p, cardId, { x: pos.x + step, y: pos.y }));
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              setSimNao005((p) => moveSimNaoCard(p, cardId, { x: pos.x, y: pos.y - step }));
                            } else if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              setSimNao005((p) => moveSimNaoCard(p, cardId, { x: pos.x, y: pos.y + step }));
                            }
                          }}
                          style={{
                            left: `${(pos.x / 500) * 100}%`,
                            top: `${(pos.y / 250) * 100}%`,
                            zIndex: isTop ? 20 : 10,
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-32 h-20 rounded-[2px] bg-[#ede1ca] border border-[#8e6b3e]/70 text-[#23150a] shadow-[0_12px_26px_rgba(0,0,0,0.72)] flex items-center justify-center font-display text-2xl font-semibold cursor-grab active:cursor-grabbing focus-visible:outline-2"
                        >
                          {cardId === 'sim' ? 'Sim' : 'Não'}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs italic text-[#cbb899]">
                    {describeSimNaoRelation(simNao005)}
                  </p>

                  <div
                    className="p-5 rounded-[2px] border border-[#8e6b3e]/50 text-[#25170c] space-y-3"
                    style={{ background: '#e5d6ba' }}
                  >
                    <label
                      htmlFor="ug-005-phrase"
                      className="block font-serif-editorial italic text-sm text-[#3c2917]"
                    >
                      {spec.prompts[0]}
                    </label>
                    <input
                      id="ug-005-phrase"
                      type="text"
                      value={simNao005.phrase}
                      onChange={(e) => {
                        cafeAudio.playPenScratch();
                        setSimNao005((prev) => ({ ...prev, phrase: e.target.value }));
                      }}
                      placeholder="Acrescente uma frase sua à composição, se quiser..."
                      className="w-full px-3 py-2 font-serif-editorial text-sm text-[#24160c] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                      >
                        Deixar apenas sobre a mesa
                      </button>
                      <button
                        type="button"
                        data-testid="ug-005-save-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          onSaveVestige({
                            id: 'vestigio_cartoes_005',
                            kind: 'cartoes_005',
                            episodeId: '005',
                            title: 'Composição Sim e Não',
                            summary: describeSimNaoRelation(simNao005),
                            location: 'caderno',
                            simNao: simNao005,
                          });
                          onDraftSaved?.('005');
                          flashNotice('Composição dos cartões conservada no Caderno.');
                        }}
                        className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Registrar composição
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 006 — DAR FORMA AO FOGO ================= */}
              {episodeId === '006' && (
                <div
                  data-testid="ultimo-gole-006"
                  className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 items-stretch"
                >
                  {/* Virtual Candle & Selectable Vessel */}
                  <div className="p-5 rounded-[2px] border border-[#967042]/45 bg-[#120d09] flex flex-col justify-between gap-4">
                    <div className="flex flex-col items-center">
                      <svg
                        viewBox="0 0 180 180"
                        className="w-40 h-40"
                        aria-label={`Vela virtual em ${fireInfo006.label}`}
                      >
                        <defs>
                          <radialGradient id="flameGlow006" cx="50%" cy="46%" r="50%">
                            <stop offset="0%" stopColor="rgba(246,194,104,0.58)" />
                            <stop offset="55%" stopColor="rgba(216,134,52,0.18)" />
                            <stop offset="100%" stopColor="rgba(216,134,52,0)" />
                          </radialGradient>
                        </defs>
                        <circle
                          cx="90"
                          cy="76"
                          r={Math.round(56 * fireInfo006.glowRadius)}
                          fill="url(#flameGlow006)"
                        />
                        {/* Vessel shapes */}
                        {fire006.vessel === 'tigela_barro' && (
                          <path
                            d="M42 118 Q90 156 138 118 L128 148 Q90 162 52 148 Z"
                            fill="#4a2b1d"
                            stroke="#8a5a3c"
                            strokeWidth="1.5"
                          />
                        )}
                        {fire006.vessel === 'lanterna' && (
                          <g stroke="#b88c52" strokeWidth="2" fill="rgba(216,174,112,0.08)">
                            <rect x="52" y="34" width="76" height="114" rx="4" />
                            <line x1="90" y1="34" x2="90" y2="148" opacity="0.35" />
                            <path d="M52 34 L90 16 L128 34" fill="#3a291a" />
                          </g>
                        )}
                        {fire006.vessel === 'redoma_vidro' && (
                          <path
                            d="M46 146 L46 78 C46 34, 134 34, 134 78 L134 146 Z"
                            fill="rgba(225,212,190,0.09)"
                            stroke="rgba(225,212,190,0.42)"
                            strokeWidth="1.5"
                          />
                        )}
                        {/* Candle wax cylinder */}
                        <rect
                          x="76"
                          y="92"
                          width="28"
                          height="52"
                          rx="3"
                          fill="#dfd0b4"
                          stroke="#9e8766"
                          strokeWidth="1"
                        />
                        <line x1="90" y1="84" x2="90" y2="92" stroke="#2c2016" strokeWidth="1.6" />
                        {/* Flame */}
                        <path
                          d="M90 52 C102 68, 100 84, 90 86 C80 84, 78 68, 90 52 Z"
                          fill="#f0a846"
                          opacity="0.94"
                        />
                        <path
                          d="M90 62 C95 72, 95 82, 90 84 C85 82, 85 72, 90 62 Z"
                          fill="#fff2cc"
                        />
                      </svg>
                      <p className="text-xs italic text-[#cfbda0] text-center leading-relaxed">
                        {fireInfo006.note}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] text-[#b8a58a]">Recipiente da chama</span>
                      <div className="grid grid-cols-1 gap-1.5">
                        {FIRE_VESSELS.map((v) => {
                          const info = describeFireVessel(v);
                          return (
                            <button
                              key={v}
                              type="button"
                              data-testid={`ug-006-vessel-${v}`}
                              onClick={() => {
                                cafeAudio.playMaterialTouch('wax');
                                setFire006((prev) => ({ ...prev, vessel: v }));
                              }}
                              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-[2px] border text-left cursor-pointer transition-colors ${
                                fire006.vessel === v
                                  ? 'bg-[#d8b579] text-[#17120c] border-[#d8b579] font-medium'
                                  : 'bg-[#1c150f] text-[#dfd1b8] border-[#8e6b3e]/35 hover:bg-[#2a2017]'
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5 shrink-0" />
                              {info.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Sheet for Drawing & Phrase */}
                  <div
                    className="p-5 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] space-y-4"
                    style={{ background: '#e5d6ba' }}
                  >
                    <div className="space-y-1.5">
                      <label
                        htmlFor="ug-006-phrase"
                        className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                      >
                        {spec.prompts[0]}
                      </label>
                      <input
                        id="ug-006-phrase"
                        type="text"
                        value={fire006.phrase}
                        onChange={(e) => {
                          cafeAudio.playPenScratch();
                          setFire006((prev) => ({ ...prev, phrase: e.target.value }));
                        }}
                        placeholder="Escreva se desejar, ou deixe apenas o traço..."
                        className="w-full px-3 py-2 font-serif-editorial text-sm text-[#24160c] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154]"
                      />
                    </div>

                    <InkDrawingCanvas
                      strokes={fire006.strokes}
                      onAddStroke={(s) =>
                        setFire006((prev) => ({ ...prev, strokes: [...prev.strokes, s] }))
                      }
                      onUndo={() =>
                        setFire006((prev) => ({ ...prev, strokes: prev.strokes.slice(0, -1) }))
                      }
                      onClear={() => setFire006((prev) => ({ ...prev, strokes: [] }))}
                      height={190}
                      placeholderHint="Desenhe uma forma ou contorno para o fogo"
                    />

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#8e6b3e]/28">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                      >
                        Contemplar apenas
                      </button>
                      <button
                        type="button"
                        data-testid="ug-006-save-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          onSaveVestige({
                            id: 'vestigio_fogo_006',
                            kind: 'fogo_006',
                            episodeId: '006',
                            title: `Forma do fogo · ${fireInfo006.label}`,
                            summary:
                              fire006.phrase.trim() ||
                              `Estudo de chama em ${fireInfo006.label.toLowerCase()}.`,
                            location: 'caderno',
                            fire: fire006,
                          });
                          onDraftSaved?.('006');
                          flashNotice('Desenho e composição da chama conservados no Caderno.');
                        }}
                        className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                      >
                        Guardar desenho e composição
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 007 — A CARTA FECHADA (REFERENCE #3) ================= */}
              {episodeId === '007' && (
                <div data-testid="ultimo-gole-007" className="space-y-5">
                  {paper007.inEnvelope ? (
                    <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-6 items-stretch">
                      <div className="relative rounded-[2px] overflow-hidden border border-[#967042]/45 bg-[#120d09] min-h-[260px] shadow-[0_18px_40px_rgba(0,0,0,0.82)]">
                        <img
                          src={ASSETS.envelopeLacreCera}
                          alt="Envelope de papel envelhecido fechado com lacre de cera"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
                        <div className="relative z-10 h-full flex flex-col justify-end p-4">
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#f0dec2]">
                            {paper007.sealed ? (
                              <>
                                <Lock className="w-3.5 h-3.5 text-[#d8b579]" />
                                Lacrada com cera{' '}
                                {(
                                  WAX_COLORS.find((w) => w.id === paper007.waxColor)?.label ??
                                  'bordô'
                                ).toLowerCase()}
                              </>
                            ) : (
                              <>
                                <Mail className="w-3.5 h-3.5 text-[#d8b579]" />
                                Folha dobrada dentro do envelope
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      <div
                        className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] flex flex-col justify-between gap-4"
                        style={{ background: '#e5d6ba' }}
                      >
                        <div className="space-y-4">
                          <h3 className="font-display text-xl font-semibold text-[#23150a]">
                            {paper007.sealed ? 'Carta lacrada' : 'Lacrar o envelope'}
                          </h3>

                          {!paper007.sealed && (
                            <div className="space-y-2">
                              <span className="block text-xs text-[#543f29]">
                                Escolha a cera do lacre:
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                {WAX_COLORS.map((w) => (
                                  <button
                                    key={w.id}
                                    type="button"
                                    data-testid={`ug-007-wax-${w.id}`}
                                    onClick={() =>
                                      setPaper007((prev) => ({ ...prev, waxColor: w.id }))
                                    }
                                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-[2px] border cursor-pointer ${
                                      paper007.waxColor === w.id
                                        ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                                        : 'bg-[#efe5d0] text-[#28190d] border-[#8e6b3e]/45'
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="w-3 h-3 rounded-full inline-block"
                                      style={{ backgroundColor: w.hex }}
                                    />
                                    {w.label}
                                  </button>
                                ))}
                              </div>

                              <button
                                type="button"
                                data-testid="ug-007-seal-btn"
                                onClick={() => {
                                  cafeAudio.playWaxSeal();
                                  setPaper007((prev) => sealEnvelopeWithWax(prev, prev.waxColor));
                                }}
                                className="mt-2 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#f8ede0] bg-[#731f24] hover:bg-[#8a272d] rounded-[2px] cursor-pointer"
                              >
                                <Stamp className="w-4 h-4" />
                                Pressionar lacre de cera
                              </button>
                            </div>
                          )}

                          <div className="space-y-2 pt-2 border-t border-[#8e6b3e]/25">
                            <span className="block text-xs font-medium text-[#4a3520]">
                              Onde conservar o envelope para visitas futuras?
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {(['porta', 'caderno', 'gaveta'] as StorageLocationId[]).map((loc) => (
                                <button
                                  key={loc}
                                  type="button"
                                  data-testid={`ug-007-loc-${loc}`}
                                  onClick={() => setLetterLoc007(loc)}
                                  className={`px-3 py-2 text-xs rounded-[2px] border text-left cursor-pointer ${
                                    letterLoc007 === loc
                                      ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                                      : 'bg-[#efe5d0] text-[#2d1d10] border-[#8e6b3e]/40'
                                  }`}
                                >
                                  {loc === 'porta'
                                    ? 'Junto ao Limiar do Porão'
                                    : STORAGE_LOCATION_LABELS[loc]}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#8e6b3e]/28">
                          {!paper007.sealed ? (
                            <button
                              type="button"
                              onClick={() => {
                                cafeAudio.playPaperRustle();
                                setPaper007((prev) => unfoldPaperSheet(prev));
                              }}
                              className="text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                            >
                              Retirar folha do envelope
                            </button>
                          ) : (
                            <span className="text-xs italic text-[#5f472f]">
                              Abrir no futuro será sempre facultativo.
                            </span>
                          )}

                          <button
                            type="button"
                            data-testid="ug-007-save-btn"
                            onClick={() => {
                              cafeAudio.playPaperFold();
                              onSaveSealedLetter007(paper007, letterLoc007);
                              onDraftSaved?.('007');
                              flashNotice(
                                letterLoc007 === 'porta'
                                  ? 'Carta conservada junto ao Limiar do Porão. Você poderá reencontrá-la ao se aproximar da escada.'
                                  : `Carta conservada ${STORAGE_LOCATION_LABELS[letterLoc007].toLowerCase()}.`
                              );
                            }}
                            className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                          >
                            Conservar envelope
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="p-6 sm:p-7 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-4"
                      style={{
                        background:
                          'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#8e6b3e]/30">
                        <span className="font-display text-lg font-semibold text-[#23150a]">
                          Folha para a carta fechada
                        </span>
                        <span className="text-xs italic text-[#634c33]">
                          {paper007.foldLevel === 0
                            ? 'Folha aberta'
                            : paper007.foldLevel === 1
                              ? 'Dobrada ao meio'
                              : 'Dobrada para o envelope'}
                        </span>
                      </div>

                      {paper007.foldLevel === 0 ? (
                        <div className="space-y-4">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="ug-007-prompt-a"
                              className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                            >
                              {spec.prompts[0]}
                            </label>
                            <textarea
                              id="ug-007-prompt-a"
                              data-testid="ug-007-prompt-a"
                              rows={2}
                              value={paper007.frontPromptValues[0] ?? ''}
                              onChange={(e) => {
                                cafeAudio.playPenScratch();
                                setPaper007((prev) =>
                                  writeOnPaperSheet(prev, {
                                    frontPromptIndex: 0,
                                    frontPromptValue: e.target.value,
                                  })
                                );
                              }}
                              placeholder="Escreva o que quiser guardar dentro da carta..."
                              className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="ug-007-prompt-b"
                              className="block font-serif-editorial italic text-base text-[#2b1c0f]"
                            >
                              {spec.prompts[1]}
                            </label>
                            <textarea
                              id="ug-007-prompt-b"
                              data-testid="ug-007-prompt-b"
                              rows={2}
                              value={paper007.frontPromptValues[1] ?? ''}
                              onChange={(e) => {
                                cafeAudio.playPenScratch();
                                setPaper007((prev) =>
                                  writeOnPaperSheet(prev, {
                                    frontPromptIndex: 1,
                                    frontPromptValue: e.target.value,
                                  })
                                );
                              }}
                              placeholder="Um degrau pequeno já basta — ou deixe em aberto..."
                              className="w-full p-3 font-serif-editorial text-[15px] text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="py-8 px-6 text-center rounded-[2px] bg-[#dfd0b3] border border-[#8e6b3e]/45 space-y-2">
                          <p className="font-display text-lg text-[#28190d]">
                            A folha está dobrada com seus escritos no interior.
                          </p>
                          <p className="text-xs italic text-[#5e472f]">
                            Você pode colocá-la no envelope para lacrar com cera, ou desdobrá-la para
                            continuar escrevendo.
                          </p>
                        </div>
                      )}

                      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#8e6b3e]/28">
                        <button
                          type="button"
                          onClick={handleClose}
                          className="text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                        >
                          Sair sem escrever
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          {paper007.foldLevel > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                cafeAudio.playPaperRustle();
                                setPaper007((prev) => unfoldPaperSheet(prev));
                              }}
                              className="px-3 py-2 text-xs text-[#382616] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                            >
                              Desdobrar
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-testid="ug-007-fold-btn"
                              onClick={() => {
                                cafeAudio.playPaperFold();
                                setPaper007((prev) => foldPaperSheet(prev));
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-[#d8c6a6] hover:bg-[#cbb58d] text-[#24160c] border border-[#8e6b3e]/45 rounded-[2px] cursor-pointer"
                            >
                              <FoldVertical className="w-3.5 h-3.5" />
                              Dobrar folha
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid="ug-007-envelope-btn"
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              setPaper007((prev) => placePaperInEnvelope(prev));
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            Colocar no envelope
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ================= XÍCARA 008 — O CAFÉ QUE ESCOLHI (MATERIAL WORKSHOP §9) ================= */}
              {episodeId === '008' && (
                <div
                  data-testid="ultimo-gole-008"
                  className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-4"
                  style={{ background: '#e5d6ba' }}
                >
                  <p className="text-xs italic text-[#564028] bg-[#efe5d0] border border-[#8e6b3e]/30 px-3 py-2 rounded-[2px]">
                    Estado real da xícara na mesa: {Math.round((world.tableObjects.xicara.fill ?? 0) * 100)}% cheia ·{' '}
                    {world.tableObjects.xicara.sugarScoops ?? 0} colher(es) de açúcar ·{' '}
                    {(world.tableObjects.xicara.heat ?? 0) >= 0.52 ? 'quente' : 'morna'}.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="ug-008-name" className="block text-xs font-medium text-[#4a3520]">
                        Nome da sua bebida
                      </label>
                      <input
                        id="ug-008-name"
                        data-testid="ug-008-name"
                        type="text"
                        maxLength={42}
                        value={coffeeName008}
                        onChange={(e) => setCoffeeName008(e.target.value)}
                        className="w-full px-3 py-2 font-display text-base text-[#23150a] bg-[#f1e7d3] border border-[#8e6b3e]/45 rounded-[2px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-[#4a3520]">Grão e torra</span>
                      <select
                        aria-label="Grão e torra"
                        value={coffeeGrain008}
                        onChange={(e) => {
                          const g = e.target.value as CoffeeGrainId;
                          setCoffeeGrain008(g);
                          setCoffeeRoast008(COFFEE_GRAIN_LABELS[g]);
                        }}
                        className="w-full px-3 py-2 text-sm text-[#23150a] bg-[#f1e7d3] border border-[#8e6b3e]/45 rounded-[2px] cursor-pointer"
                      >
                        {(Object.keys(COFFEE_GRAIN_LABELS) as CoffeeGrainId[]).map((g) => (
                          <option key={g} value={g}>
                            {COFFEE_GRAIN_LABELS[g]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="block text-[#4a3520]">Moagem</span>
                      <select
                        value={coffeeGrind008 >= 72 ? '82' : coffeeGrind008 >= 44 ? '58' : '30'}
                        onChange={(e) => setCoffeeGrind008(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-[#23150a] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                      >
                        <option value="82">Fina (encorpada)</option>
                        <option value="58">Média (equilibrada)</option>
                        <option value="30">Grossa (leve)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[#4a3520]">Aroma</span>
                      <select
                        value={coffeeAroma008}
                        onChange={(e) => setCoffeeAroma008(e.target.value as CoffeeAromaId)}
                        className="w-full px-2.5 py-1.5 text-[#23150a] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                      >
                        {(Object.keys(COFFEE_AROMA_LABELS) as CoffeeAromaId[]).map((a) => (
                          <option key={a} value={a}>
                            {COFFEE_AROMA_LABELS[a]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[#4a3520]">Recipiente</span>
                      <select
                        value={coffeeVessel008}
                        onChange={(e) => setCoffeeVessel008(e.target.value as CoffeeVesselChoice)}
                        className="w-full px-2.5 py-1.5 text-[#23150a] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] cursor-pointer"
                      >
                        {(Object.keys(COFFEE_VESSEL_LABELS) as CoffeeVesselChoice[]).map((v) => (
                          <option key={v} value={v}>
                            {COFFEE_VESSEL_LABELS[v]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#4a3520]">Temperatura:</span>
                      {(['Quente', 'Morno'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setCoffeeTemp008(t)}
                          className={`px-2.5 py-1 rounded-[2px] border cursor-pointer ${
                            coffeeTemp008 === t
                              ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                              : 'border-[#8e6b3e]/40 text-[#382616]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[#4a3520]">Açúcar:</span>
                      {[0, 1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            cafeAudio.playSpoonStir();
                            setCoffeeSugar008(n);
                          }}
                          className={`px-2.5 py-1 rounded-[2px] border tabular-nums cursor-pointer ${
                            coffeeSugar008 === n
                              ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                              : 'border-[#8e6b3e]/40 text-[#382616]'
                          }`}
                        >
                          {n === 0 ? 'Puro' : `${n}`}
                        </button>
                      ))}
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[#382616] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={coffeeStirred008}
                        onChange={(e) => setCoffeeStirred008(e.target.checked)}
                      />
                      Mexer devagar com a colher
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ug-008-note" className="block font-serif-editorial italic text-sm text-[#3c2917]">
                      {spec.prompts[0]} (opcional)
                    </label>
                    <textarea
                      id="ug-008-note"
                      rows={2}
                      value={coffeeNote008}
                      onChange={(e) => {
                        cafeAudio.playPenScratch();
                        setCoffeeNote008(e.target.value);
                      }}
                      placeholder="Como esse café ficou na sua boca hoje..."
                      className="w-full p-2.5 font-serif-editorial text-sm text-[#24160c] bg-[#f1e7d3] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#8e6b3e]/28">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="text-xs text-[#543f29] hover:text-[#23150a] cursor-pointer"
                    >
                      Ficar apenas com o café servido
                    </button>
                    <button
                      type="button"
                      data-testid="ug-008-save-btn"
                      onClick={() => {
                        const cup = world.tableObjects.xicara;
                        const bule = world.tableObjects.bule;
                        if (cup.fill <= 0.02 && bule.fill <= 0.02) {
                          cafeAudio.playMaterialTouch('ceramic');
                          flashNotice(
                            'A xícara e o bule estão vazios. Encha o bule e sirva a xícara antes de conservar esta receita.'
                          );
                          return;
                        }
                        cafeAudio.playPaperFold();
                        if (onBrewWorkshopCoffee008 && cup.fill > 0.02) {
                          onBrewWorkshopCoffee008({
                            name: coffeeName008,
                            grain: coffeeGrain008,
                            grindFineness: coffeeGrind008,
                            aroma: coffeeAroma008,
                            aromaInfusion: true,
                            vessel: coffeeVessel008,
                            fill: cup.fill,
                            heat: cup.heat,
                            sugarScoops: Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? coffeeSugar008))),
                            stirred: Boolean(cup.stirred),
                            tastingNote: coffeeNote008,
                          });
                        } else if (onBrewWorkshopCoffee008 && bule.fill > 0.02) {
                          const realPour = Math.min(bule.fill, 0.72);
                          onBrewWorkshopCoffee008({
                            name: coffeeName008,
                            grain: coffeeGrain008,
                            grindFineness: coffeeGrind008,
                            aroma: coffeeAroma008,
                            aromaInfusion: true,
                            vessel: coffeeVessel008,
                            fill: realPour,
                            heat: bule.heat,
                            sugarScoops: coffeeSugar008,
                            stirred: coffeeStirred008,
                            tastingNote: coffeeNote008,
                          });
                        } else {
                          onSaveCup008Coffee({
                            name: coffeeName008,
                            roastNote: coffeeRoast008,
                            sugarScoops: coffeeSugar008,
                            temperatureLabel: coffeeTemp008,
                            stirred: coffeeStirred008,
                            tastingReflection: coffeeNote008,
                          });
                        }
                        onDraftSaved?.('008');
                        flashNotice(`“${coffeeName008.trim() || 'Café da Oitava Manhã'}” conservado nas Criações do Caderno a partir do preparo real.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                    >
                      <Coffee className="w-4 h-4" />
                      Conservar receita real
                    </button>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 009 — DAR LUGAR ================= */}
              {episodeId === '009' && (
                <div data-testid="ultimo-gole-009" className="space-y-4">
                  <div className="relative h-[230px] rounded-[2px] border border-[#967042]/45 bg-[#120d09] overflow-hidden flex items-end justify-center p-5">
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#2a1d12] to-transparent"
                    />
                    <div
                      className="relative z-10 flex items-end gap-6 transition-transform duration-500"
                      style={{
                        transform:
                          chair009.position === 'junto_mesa'
                            ? 'translateX(0px) rotate(0deg)'
                            : chair009.position === 'inclinada_janela'
                              ? 'translateX(-48px) rotate(-6deg)'
                              : 'translateX(54px) rotate(3deg)',
                      }}
                    >
                      <img
                        src={ASSETS.cadeiraAdulta004}
                        alt="Cadeira adulta vazia preparada diante da mesa"
                        referrerPolicy="no-referrer"
                        className="h-44 w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.88)]"
                      />
                      {chair009.secondCupBeforeChair && (
                        <img
                          src={ASSETS.xicara}
                          alt="Segunda xícara pousada diante da cadeira vazia"
                          referrerPolicy="no-referrer"
                          className="h-16 w-auto object-contain mb-2 drop-shadow-[0_10px_18px_rgba(0,0,0,0.88)]"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1a130d] border border-[#967042]/35 p-4 rounded-[2px]">
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          ['junto_mesa', 'Junto à mesa'],
                          ['inclinada_janela', 'Voltada à janela'],
                          ['afastada', 'A um passo da mesa'],
                        ] as Array<[ChairPlacementKind009, string]>
                      ).map(([pos, label]) => (
                        <button
                          key={pos}
                          type="button"
                          data-testid={`ug-009-pos-${pos}`}
                          onClick={() => {
                            cafeAudio.playWoodCreak();
                            setChair009((prev) => ({ ...prev, position: pos }));
                          }}
                          className={`px-3 py-1.5 text-xs rounded-[2px] border cursor-pointer ${
                            chair009.position === pos
                              ? 'bg-[#d8b579] text-[#17120c] border-[#d8b579] font-medium'
                              : 'border-[#967042]/35 text-[#dfd0b8] hover:bg-[#2a1f16]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}

                      <label className="inline-flex items-center gap-2 text-xs text-[#dfd0b8] ml-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chair009.secondCupBeforeChair}
                          onChange={(e) => {
                            cafeAudio.playMaterialTouch('ceramic');
                            setChair009((prev) => ({
                              ...prev,
                              secondCupBeforeChair: e.target.checked,
                            }));
                          }}
                        />
                        Deixar a segunda xícara diante dela
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="ug-009-save-btn"
                        onClick={() => {
                          cafeAudio.playWoodCreak();
                          onSaveChairPlacement009(chair009);
                          onDraftSaved?.('009');
                          flashNotice('A cadeira permanece vazia no lugar escolhido. Nenhuma palavra é necessária.');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#17120c] bg-[#d8b579] hover:bg-[#e6c790] rounded-[2px] cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Permanecer em silêncio
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= XÍCARA 010 — A TESTEMUNHA ================= */}
              {episodeId === '010' && (
                <div
                  data-testid="ultimo-gole-010"
                  className="p-6 rounded-[2px] border border-[#8e6b3e]/55 text-[#25170c] shadow-[0_18px_46px_rgba(0,0,0,0.68)] space-y-4"
                  style={{
                    background:
                      'radial-gradient(circle at 25% 20%, #f1e6d2 0%, #e4d4b7 68%, #d4c09c 100%)',
                  }}
                >
                  <div className="space-y-3.5">
                    {spec.prompts.map((prompt, idx) => (
                      <div key={idx} className="space-y-1">
                        <label
                          htmlFor={`ug-010-prompt-${idx}`}
                          className="block font-serif-editorial italic text-sm sm:text-base text-[#2b1c0f]"
                        >
                          {prompt}
                        </label>
                        <textarea
                          id={`ug-010-prompt-${idx}`}
                          data-testid={`ug-010-prompt-${idx}`}
                          rows={2}
                          value={paper010.frontPromptValues[idx] ?? ''}
                          onChange={(e) => {
                            cafeAudio.playPenScratch();
                            setPaper010((prev) =>
                              writeOnPaperSheet(prev, {
                                frontPromptIndex: idx,
                                frontPromptValue: e.target.value,
                              })
                            );
                          }}
                          placeholder="Escreva ou deixe em aberto..."
                          className="w-full p-2.5 font-serif-editorial text-sm text-[#24160c] bg-[#efe5d0] border border-[#8e6b3e]/40 rounded-[2px] placeholder:text-[#867154] resize-none leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#8e6b3e]/25">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="ug-010-fold-btn"
                        onClick={() => {
                          cafeAudio.playPaperFold();
                          setPaper010((prev) =>
                            prev.foldLevel > 0 ? unfoldPaperSheet(prev) : foldPaperSheet(prev)
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#d8c6a6] hover:bg-[#cbb58d] text-[#24160c] border border-[#8e6b3e]/45 rounded-[2px] cursor-pointer"
                      >
                        <FoldVertical className="w-3.5 h-3.5" />
                        {paper010.foldLevel > 0 ? 'Folha dobrada' : 'Dobrar folha'}
                      </button>

                      {(['porta', 'caderno'] as StorageLocationId[]).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          data-testid={`ug-010-loc-${loc}`}
                          onClick={() => setDoorLoc010(loc)}
                          className={`px-3 py-1.5 text-xs rounded-[2px] border cursor-pointer ${
                            doorLoc010 === loc
                              ? 'bg-[#362415] text-[#f4e8d2] border-[#362415]'
                              : 'bg-[#efe5d0] text-[#2d1d10] border-[#8e6b3e]/40'
                          }`}
                        >
                          {loc === 'porta' ? 'Deixar junto à porta baixa' : 'Guardar no Caderno'}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      data-testid="ug-010-save-btn"
                      onClick={() => {
                        cafeAudio.playPaperFold();
                        onSaveDoorPaper010(paper010, doorLoc010);
                        onDraftSaved?.('010');
                        flashNotice(
                          doorLoc010 === 'porta'
                            ? 'Folha pousada em silêncio junto à porta baixa. A porta permanece quieta.'
                            : 'Folha guardada no Caderno do Porão.'
                        );
                      }}
                      className="px-5 py-2 text-xs sm:text-sm font-medium text-[#f4e8d2] bg-[#362415] hover:bg-[#4a321e] rounded-[2px] cursor-pointer"
                    >
                      Conservar folha
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
