import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  DoorClosed,
  DoorOpen,
  FoldVertical,
  Lock,
  Mail,
  MoveRight,
  Plus,
  Send,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { cafeAudio } from '../game/audio';
import { getAllCorrespondenceItems } from '../game/correspondence';
import { experienceClock } from '../game/experienceClock';
import {
  buildPersistentMaterialCatalog,
  PersistentMaterialObject,
} from '../game/materialObjects';
import { NEXT_STAGE_ASSETS } from '../game/nextStageAssets';
import { STORAGE_LOCATION_LABELS } from '../game/ultimoGole';
import {
  CorrespondenceDraftState,
  SpatialPosition2D,
  StorageLocationId,
  WaxSealColor,
  WorldState,
} from '../game/types';
import {
  EnvelopePropArt,
  LabeledJarPropArt,
  LoosePaperPropArt,
  NotebookPropArt,
} from './PersonalObjectArt';

interface PersonalStorageModalProps {
  world: WorldState;
  initialView?: 'gaveta' | 'prateleira' | 'correspondencia';
  onRelocateObject: (
    objectId: string,
    newLocation: StorageLocationId,
    spatialPos?: SpatialPosition2D
  ) => void;
  onBreakLetterSeal: (letterId: string) => void;
  onUpdateCorrespondencePaper?: (
    letterId: string,
    action: 'fold' | 'unfold' | 'envelope' | 'seal',
    waxColor?: WaxSealColor
  ) => void;
  onSaveCorrespondenceDraft?: (draft: Omit<CorrespondenceDraftState, 'updatedAt'>) => void;
  onClearCorrespondenceDraft?: () => void;
  onCreateCorrespondence: (input: {
    title: string;
    body: string;
    location: StorageLocationId;
    waxColor: WaxSealColor;
    sealed: boolean;
    foldLevel?: 0 | 1 | 2;
  }) => void;
  onClose: () => void;
}

const WAX_OPTIONS: Array<{ id: WaxSealColor; label: string; hex: string }> = [
  { id: 'bordo', label: 'Bordô', hex: '#7E2429' },
  { id: 'ocre', label: 'Ocre', hex: '#9A6D32' },
  { id: 'cinza', label: 'Cinza', hex: '#555A63' },
];

export const PersonalStorageModal: React.FC<PersonalStorageModalProps> = ({
  world,
  initialView = 'gaveta',
  onRelocateObject,
  onBreakLetterSeal,
  onUpdateCorrespondencePaper,
  onSaveCorrespondenceDraft,
  onClearCorrespondenceDraft,
  onCreateCorrespondence,
  onClose,
}) => {
  const persistedDraft = world.personalNotebook?.correspondenceDraft ?? null;

  const [tab, setTab] = useState<'gaveta' | 'prateleira' | 'correspondencia' | 'todos'>(initialView);
  const [drawerPulledOpen, setDrawerPulledOpen] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState<boolean>(false);
  const [letterTitle, setLetterTitle] = useState<string>(persistedDraft?.title ?? '');
  const [letterBody, setLetterBody] = useState<string>(persistedDraft?.body ?? '');
  const [letterLocation, setLetterLocation] = useState<StorageLocationId>(
    persistedDraft?.location ?? 'gaveta'
  );
  const [letterWax, setLetterWax] = useState<WaxSealColor>(persistedDraft?.waxColor ?? 'bordo');
  const [letterSealed, setLetterSealed] = useState<boolean>(persistedDraft?.sealed ?? false);
  const [letterFoldLevel, setLetterFoldLevel] = useState<0 | 1 | 2>(persistedDraft?.foldLevel ?? 0);
  const [letterInEnvelope, setLetterInEnvelope] = useState<boolean>(
    persistedDraft?.inEnvelope ?? false
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    item: PersistentMaterialObject;
    pointerId: number;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    active: boolean;
    hoverTarget: StorageLocationId | null;
  } | null>(null);
  const suppressNextClickRef = React.useRef<boolean>(false);

  const catalog = useMemo(() => buildPersistentMaterialCatalog(world), [world]);
  const correspondenceList = useMemo(() => getAllCorrespondenceItems(world), [world]);

  const drawerItems = useMemo(() => catalog.filter((o) => o.location === 'gaveta'), [catalog]);
  const shelfItems = useMemo(() => catalog.filter((o) => o.location === 'prateleira'), [catalog]);

  const filteredItems = useMemo(() => {
    if (tab === 'gaveta') return drawerItems;
    if (tab === 'prateleira') return shelfItems;
    if (tab === 'correspondencia')
      return catalog.filter((o) => o.category === 'carta' || o.sourceKind === 'door010');
    return catalog;
  }, [catalog, drawerItems, shelfItems, tab]);

  const selectedObject: PersistentMaterialObject | null = useMemo(() => {
    if (selectedId) {
      return catalog.find((o) => o.id === selectedId) ?? null;
    }
    return filteredItems[0] ?? null;
  }, [catalog, filteredItems, selectedId]);

  const selectedCorrespondence = useMemo(() => {
    if (!selectedObject) return null;
    return correspondenceList.find((c) => c.id === selectedObject.id) ?? null;
  }, [correspondenceList, selectedObject]);

  const selectedVestige = useMemo(() => {
    if (!selectedObject) return null;
    return world.personalNotebook?.vestiges.find((v) => v.id === selectedObject.id) ?? null;
  }, [world.personalNotebook?.vestiges, selectedObject]);

  const hasSavedDraft = Boolean(
    persistedDraft &&
      (persistedDraft.title.trim().length > 0 ||
        persistedDraft.body.trim().length > 0 ||
        persistedDraft.foldLevel > 0 ||
        persistedDraft.inEnvelope ||
        persistedDraft.sealed)
  );

  const syncDraft = (next: {
    title?: string;
    body?: string;
    location?: StorageLocationId;
    waxColor?: WaxSealColor;
    sealed?: boolean;
    foldLevel?: 0 | 1 | 2;
    inEnvelope?: boolean;
  }) => {
    const merged = {
      title: next.title ?? letterTitle,
      body: next.body ?? letterBody,
      location: next.location ?? letterLocation,
      waxColor: next.waxColor ?? letterWax,
      sealed: next.sealed ?? letterSealed,
      foldLevel: next.foldLevel ?? letterFoldLevel,
      inEnvelope: next.inEnvelope ?? letterInEnvelope,
    };
    onSaveCorrespondenceDraft?.(merged);
  };

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    experienceClock.setTimeout(() => setStatusNotice(null), 2600);
  };

  const renderObjectThumb = (obj: PersistentMaterialObject, size: 'sm' | 'md' = 'sm') => {
    const dim = size === 'md' ? 'w-14 h-14' : 'w-11 h-12';
    if (obj.category === 'frasco') {
      return (
        <LabeledJarPropArt
          label={world.personalNotebook?.personalJar003?.label ?? '...'}
          className={`${dim} shrink-0`}
        />
      );
    }
    if (obj.category === 'carta') {
      const corr = correspondenceList.find((c) => c.id === obj.id);
      const envState = obj.sealed ? 'sealed' : obj.sealBroken ? 'broken_seal' : 'open';
      return (
        <EnvelopePropArt
          state={envState}
          waxColor={corr?.paper.waxColor ?? 'bordo'}
          className={size === 'md' ? 'w-14 h-12 shrink-0' : 'w-12 h-10 shrink-0'}
        />
      );
    }
    if (obj.category === 'caderno') {
      return <NotebookPropArt state="ajar" className={`${dim} shrink-0`} />;
    }
    return (
      <LoosePaperPropArt
        foldLevel={obj.visualState === 'folded' ? 1 : 0}
        className={size === 'md' ? 'w-12 h-13 shrink-0' : 'w-10 h-11 shrink-0'}
      />
    );
  };

  const handleToggleDrawer = () => {
    cafeAudio.playWoodCreak();
    setDrawerPulledOpen((prev) => !prev);
  };

  const detectDropTarget = (
    clientX: number,
    clientY: number
  ): { location: StorageLocationId; element: HTMLElement } | null => {
    if (typeof document === 'undefined' || !document.elementsFromPoint) return null;
    const hits = document.elementsFromPoint(clientX, clientY);
    for (const el of hits) {
      const target = (el as HTMLElement).closest?.('[data-drop-location]') as HTMLElement | null;
      const loc = target?.dataset.dropLocation as StorageLocationId | undefined;
      if (loc && target) return { location: loc, element: target };
    }
    return null;
  };

  const computeNormalizedDropPos = (
    clientX: number,
    clientY: number,
    el: HTMLElement
  ): SpatialPosition2D => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0.5, y: 0.5 };
    }
    const nx = Number(Math.max(0.12, Math.min(0.88, (clientX - rect.left) / rect.width)).toFixed(3));
    const ny = Number(Math.max(0.2, Math.min(0.8, (clientY - rect.top) / rect.height)).toFixed(3));
    return { x: nx, y: ny };
  };

  const handlePropPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    item: PersistentMaterialObject
  ) => {
    if (!item.canRelocate || e.button !== 0) return;
    suppressNextClickRef.current = false;
    setDragState({
      item,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      active: false,
      hoverTarget: null,
    });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe for synthetic tests without pointer capture
    }
  };

  const handlePropPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    const active = dragState.active || dist > 8;
    if (!active) return;
    const hit = detectDropTarget(e.clientX, e.clientY);
    setDragState((prev) =>
      prev && prev.pointerId === e.pointerId
        ? { ...prev, active: true, curX: e.clientX, curY: e.clientY, hoverTarget: hit?.location ?? null }
        : prev
    );
  };

  const handlePropPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (dragState.active) {
      suppressNextClickRef.current = true;
      // §7: Strictly detect drop target at release point — NO fallback to stale hoverTarget!
      // Releasing outside any valid drop surface cleanly cancels the relocation.
      const dropHit = detectDropTarget(e.clientX, e.clientY);
      const { item } = dragState;
      if (dropHit) {
        const targetLoc = dropHit.location;
        const spatialPos = computeNormalizedDropPos(e.clientX, e.clientY, dropHit.element);
        if (targetLoc === item.location) {
          // §7: Allow reorganizing spatially within the object's own current space (drawer / shelf)
          if (dropHit.element.dataset.spatialSurface === 'true') {
            cafeAudio.playPaperFold();
            onRelocateObject(item.id, item.location, spatialPos);
            setSelectedId(item.id);
            flashNotice(
              `“${item.title}” reorganizado ${STORAGE_LOCATION_LABELS[targetLoc].toLowerCase()}.`
            );
          }
        } else if (item.allowedLocations.includes(targetLoc)) {
          cafeAudio.playPaperFold();
          onRelocateObject(item.id, targetLoc, spatialPos);
          setSelectedId(item.id);
          flashNotice(
            `“${item.title}” agora repousa ${STORAGE_LOCATION_LABELS[targetLoc].toLowerCase()}.`
          );
        } else {
          flashNotice(
            `“${item.title}” não pode ser pousado ${STORAGE_LOCATION_LABELS[targetLoc].toLowerCase()}.`
          );
        }
      }
    }
    setDragState(null);
  };

  const handlePropPointerCancel = () => {
    setDragState(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gaveta Pessoal e Prateleira da Cafeteria"
      data-testid="personal-storage-modal"
      className="fixed inset-0 z-[54] flex items-center justify-center p-3 sm:p-6 bg-[#0B0C10]/88"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cafeAudio.playNotebookClose();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#161518] border border-[#B17D43]/42 rounded-[3px] shadow-[0_30px_84px_rgba(0,0,0,0.95)] text-[#E6D7BE] overflow-hidden">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 border-b border-[#B17D43]/24 bg-[#111115]">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#B9A487]">
              Espaços Manipuláveis da Cafeteria
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4E7CF]">
              Gaveta Pessoal &amp; Prateleira
            </h2>
          </div>

          <button
            type="button"
            data-testid="personal-storage-close-btn"
            onClick={() => {
              cafeAudio.playNotebookClose();
              onClose();
            }}
            aria-label="Fechar gaveta e prateleira"
            className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Tabs & Compose Trigger */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-[#B17D43]/18 bg-[#131317]">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {(
              [
                { id: 'gaveta', label: `Gaveta (${drawerItems.length})` },
                { id: 'prateleira', label: `Prateleira (${shelfItems.length})` },
                { id: 'correspondencia', label: `Cartas (${correspondenceList.length})` },
                { id: 'todos', label: `Todos os lugares (${catalog.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-testid={`storage-tab-${t.id}`}
                onClick={() => {
                  cafeAudio.playUiTick();
                  setTab(t.id);
                  setComposeOpen(false);
                }}
                className={`px-3 py-1.5 text-xs rounded-sm transition-colors cursor-pointer ${
                  tab === t.id && !composeOpen
                    ? 'bg-[#D8B579] text-[#15171C] font-medium'
                    : 'bg-[#1D1E24] text-[#D4C5AC] hover:bg-[#272932] border border-[#B17D43]/22'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="compose-silent-letter-btn"
            onClick={() => {
              cafeAudio.playPaperRustle();
              setComposeOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm transition-colors cursor-pointer border ${
              composeOpen
                ? 'bg-[#D8B579] text-[#15171C] border-[#D8B579] font-medium'
                : 'text-[#EFE0C3] bg-[#222026] hover:bg-[#2D2A33] border-[#B17D43]/34'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {hasSavedDraft ? 'Retomar rascunho de carta' : 'Escrever carta silenciosa'}
          </button>
        </div>

        {statusNotice && (
          <div
            role="status"
            data-testid="storage-status-notice"
            className="shrink-0 mx-5 mt-3 px-3.5 py-2 bg-[#1F1C15] border border-[#D8B579]/42 text-xs text-[#F2E2C4] rounded-sm"
          >
            {statusNotice}
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll p-5 space-y-5">
          {composeOpen ? (
            <div
              data-testid="compose-letter-panel"
              className="max-w-3xl mx-auto space-y-4 bg-[#1A181A] border border-[#B17D43]/30 rounded-sm p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl text-[#F4E7CF]">
                    {hasSavedDraft ? 'Rascunho de carta conservado' : 'Nova carta silenciosa'}
                  </h3>
                  <p className="text-[11px] text-[#A99B88]">
                    Seu rascunho permanece guardado mesmo se você fechar a gaveta · sem respostas automáticas
                  </p>
                </div>

                {/* Live tactile visual state of the letter being folded / placed in envelope / sealed */}
                <div className="flex items-center gap-2.5 px-3 py-1.5 bg-[#121216] border border-[#B17D43]/28 rounded-sm">
                  {letterInEnvelope || letterSealed ? (
                    <EnvelopePropArt
                      state={letterSealed ? 'sealed' : 'open'}
                      waxColor={letterWax}
                      className="w-11 h-9"
                    />
                  ) : (
                    <LoosePaperPropArt foldLevel={letterFoldLevel} className="w-9 h-10" />
                  )}
                  <span className="text-[11px] text-[#D8C5A5]">
                    {letterSealed
                      ? 'Lacrada em cera'
                      : letterInEnvelope
                        ? 'No envelope aberto'
                        : letterFoldLevel > 0
                          ? `Dobrada (${letterFoldLevel}x)`
                          : 'Folha aberta'}
                  </span>
                </div>
              </div>

              <input
                type="text"
                value={letterTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setLetterTitle(val);
                  syncDraft({ title: val });
                }}
                placeholder="Título ou destinatário discreto..."
                data-testid="compose-letter-title"
                className="w-full px-3 py-2 text-sm text-[#EFE3CE] bg-[#121216] border border-[#B17D43]/30 rounded-sm placeholder:text-[#7D7263]"
              />

              <textarea
                rows={5}
                value={letterBody}
                onChange={(e) => {
                  const val = e.target.value;
                  setLetterBody(val);
                  syncDraft({ body: val });
                }}
                placeholder="Escreva o que quiser dobrar, colocar no envelope, lacrar ou guardar na cafeteria..."
                data-testid="compose-letter-body"
                className="w-full px-3 py-2.5 text-sm leading-relaxed text-[#EFE3CE] bg-[#121216] border border-[#B17D43]/30 rounded-sm placeholder:text-[#7D7263]"
              />

              {/* Tactile letter manipulation bar: fold -> envelope -> wax seal */}
              <div className="p-3 bg-[#131217] border border-[#B17D43]/22 rounded-sm space-y-2.5">
                <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#B9A487]">
                  Manipulação do papel e do envelope
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    data-testid="compose-fold-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      const nextFold = ((letterFoldLevel + 1) % 3) as 0 | 1 | 2;
                      setLetterFoldLevel(nextFold);
                      if (nextFold === 0) {
                        setLetterInEnvelope(false);
                        setLetterSealed(false);
                        syncDraft({ foldLevel: 0, inEnvelope: false, sealed: false });
                      } else {
                        syncDraft({ foldLevel: nextFold });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F1E25] hover:bg-[#2A2832] border border-[#B17D43]/28 text-[#E4D3B6] rounded-sm cursor-pointer"
                  >
                    <FoldVertical className="w-3.5 h-3.5 text-[#D8B579]" />
                    {letterFoldLevel === 0
                      ? 'Dobrar folha'
                      : letterFoldLevel === 1
                        ? 'Dobrar novamente (2x)'
                        : 'Desdobrar folha'}
                  </button>

                  <button
                    type="button"
                    data-testid="compose-envelope-btn"
                    onClick={() => {
                      cafeAudio.playPaperRustle();
                      const nextEnv = !letterInEnvelope;
                      const nextFold = nextEnv ? (Math.max(1, letterFoldLevel) as 1 | 2) : letterFoldLevel;
                      setLetterInEnvelope(nextEnv);
                      setLetterFoldLevel(nextFold);
                      if (!nextEnv) setLetterSealed(false);
                      syncDraft({
                        inEnvelope: nextEnv,
                        foldLevel: nextFold,
                        sealed: nextEnv ? letterSealed : false,
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-sm cursor-pointer ${
                      letterInEnvelope
                        ? 'bg-[#28211C] border-[#D8B579]/55 text-[#F4E3C3]'
                        : 'bg-[#1F1E25] hover:bg-[#2A2832] border-[#B17D43]/28 text-[#D6C5A9]'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D8B579]" />
                    {letterInEnvelope ? 'Retirar do envelope' : 'Colocar no envelope'}
                  </button>

                  <button
                    type="button"
                    data-testid="compose-seal-btn"
                    onClick={() => {
                      const nextSealed = !letterSealed;
                      if (nextSealed) cafeAudio.playWaxSeal();
                      else cafeAudio.playPaperRustle();
                      setLetterSealed(nextSealed);
                      if (nextSealed) {
                        const nextFold = Math.max(1, letterFoldLevel) as 1 | 2;
                        setLetterFoldLevel(nextFold);
                        setLetterInEnvelope(true);
                        syncDraft({ sealed: true, inEnvelope: true, foldLevel: nextFold });
                      } else {
                        syncDraft({ sealed: false });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-sm cursor-pointer ${
                      letterSealed
                        ? 'bg-[#2F1B1D] border-[#D8B579]/65 text-[#F6E6CA]'
                        : 'bg-[#1F1E25] hover:bg-[#2A2832] border-[#B17D43]/28 text-[#D6C5A9]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 text-[#D8B579]" />
                    {letterSealed ? 'Lacrada em cera' : 'Lacrar com cera'}
                  </button>
                </div>

                {letterSealed && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] text-[#B9A487]">Cor da cera:</span>
                    {WAX_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setLetterWax(w.id);
                          syncDraft({ waxColor: w.id });
                        }}
                        className={`px-2.5 py-1 rounded-sm text-[11px] border cursor-pointer ${
                          letterWax === w.id
                            ? 'border-[#D8B579] text-[#F5E8D0]'
                            : 'border-[#B17D43]/25 text-[#B4A48D]'
                        }`}
                        style={{ backgroundColor: `${w.hex}55` }}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 text-xs pt-1">
                <label className="space-y-1.5 min-w-[220px]">
                  <span className="text-[#C8B79C] block">Onde guardar ou deixar na cafeteria:</span>
                  <select
                    value={letterLocation}
                    onChange={(e) => {
                      const loc = e.target.value as StorageLocationId;
                      setLetterLocation(loc);
                      syncDraft({ location: loc });
                    }}
                    data-testid="compose-letter-location"
                    className="w-full px-2.5 py-2 bg-[#121216] border border-[#B17D43]/30 rounded-sm text-[#EFE3CE]"
                  >
                    {(['gaveta', 'prateleira', 'porta', 'mesa_lateral', 'mesa', 'caderno'] as const).map(
                      (loc) => (
                        <option key={loc} value={loc}>
                          {STORAGE_LOCATION_LABELS[loc]}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <div className="flex items-center gap-2">
                  {hasSavedDraft && (
                    <button
                      type="button"
                      data-testid="compose-discard-draft-btn"
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        setLetterTitle('');
                        setLetterBody('');
                        setLetterFoldLevel(0);
                        setLetterInEnvelope(false);
                        setLetterSealed(false);
                        onClearCorrespondenceDraft?.();
                        flashNotice('Rascunho descartado.');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs text-[#C79E92] hover:text-[#F4D5CC] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Descartar rascunho
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="px-3.5 py-2 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                  >
                    Guardar rascunho e voltar
                  </button>
                  <button
                    type="button"
                    data-testid="compose-letter-save-btn"
                    onClick={() => {
                      if (letterSealed) cafeAudio.playWaxSeal();
                      else cafeAudio.playPaperFold();
                      onCreateCorrespondence({
                        title: letterTitle.trim() || 'Carta silenciosa',
                        body: letterBody,
                        location: letterLocation,
                        waxColor: letterWax,
                        sealed: letterSealed,
                        foldLevel: letterFoldLevel,
                      });
                      setLetterTitle('');
                      setLetterBody('');
                      setLetterFoldLevel(0);
                      setLetterInEnvelope(false);
                      setLetterSealed(false);
                      setComposeOpen(false);
                      setTab('correspondencia');
                      flashNotice(
                        `Carta conservada ${STORAGE_LOCATION_LABELS[letterLocation].toLowerCase()}.`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Conservar carta
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* TACTILE PHYSICAL SPACE VIEW: OPEN/CLOSE WOODEN DRAWER OR WALNUT SHELF (§3) */}
              {(tab === 'gaveta' || tab === 'prateleira') && (
                <section
                  data-testid={tab === 'gaveta' ? 'tactile-drawer-stage' : 'tactile-shelf-stage'}
                  className="relative rounded-[3px] overflow-hidden border border-[#B17D43]/34 bg-[#100E0D] shadow-[inset_0_0_40px_rgba(0,0,0,0.85)]"
                >
                  {tab === 'gaveta' ? (
                    <div className="relative">
                      <div className="flex items-center justify-between px-4 py-2.5 bg-[#15110E]/92 border-b border-[#B17D43]/24">
                        <span className="text-xs text-[#DFCAA7]">
                          {drawerPulledOpen
                            ? 'Gaveta de carvalho aberta — toque um objeto para retirar, examinar ou levar à cafeteria'
                            : 'Gaveta de carvalho fechada — puxe o puxador de latão para abrir'}
                        </span>
                        <button
                          type="button"
                          data-testid="toggle-physical-drawer-btn"
                          onClick={handleToggleDrawer}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs bg-[#261D15] hover:bg-[#35281C] border border-[#B17D43]/42 text-[#F2E0C1] rounded-sm cursor-pointer"
                        >
                          {drawerPulledOpen ? (
                            <>
                              <DoorClosed className="w-3.5 h-3.5 text-[#D8B579]" />
                              Fechar gaveta
                            </>
                          ) : (
                            <>
                              <DoorOpen className="w-3.5 h-3.5 text-[#D8B579]" />
                              Abrir gaveta
                            </>
                          )}
                        </button>
                      </div>

                      {drawerPulledOpen ? (
                        <div
                          data-testid="tactile-drawer-surface"
                          data-drop-location="gaveta"
                          data-spatial-surface="true"
                          className="relative h-[250px] sm:h-[275px] overflow-hidden"
                        >
                          <img
                            src={NEXT_STAGE_ASSETS.drawerOakInterior}
                            alt="Interior da gaveta pessoal de carvalho forrada com feltro escuro"
                            className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none select-none"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0C0907]/72 via-[#0C0907]/25 to-[#0C0907]/35 pointer-events-none" />
                          {drawerItems.length === 0 ? (
                            <div className="relative z-10 h-full flex items-center justify-center p-5">
                              <div className="max-w-md mx-auto text-center py-6 px-4 bg-[#120F0D]/75 border border-[#B17D43]/26 rounded-sm backdrop-blur-[1px]">
                                <p className="font-display text-lg text-[#F0E1C6]">
                                  Os compartimentos da gaveta repousam vazios
                                </p>
                                <p className="text-xs text-[#C7B69B] mt-1">
                                  Cartas, papéis dobrados, frascos ou estudos guardados na gaveta aparecem aqui dentro.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="relative z-10 w-full h-full">
                              {drawerItems.map((item) => {
                                const active = selectedObject?.id === item.id;
                                const isDraggingThis = dragState?.active && dragState.item.id === item.id;
                                const clampedX = Math.max(0.14, Math.min(0.86, item.spatialPos.x));
                                const clampedY = Math.max(0.24, Math.min(0.76, item.spatialPos.y));
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    data-testid={`drawer-prop-${item.id}`}
                                    data-spatial-x={item.spatialPos.x.toFixed(3)}
                                    data-spatial-y={item.spatialPos.y.toFixed(3)}
                                    style={{
                                      left: `${(clampedX * 100).toFixed(1)}%`,
                                      top: `${(clampedY * 100).toFixed(1)}%`,
                                      transform: 'translate(-50%, -50%)',
                                    }}
                                    onPointerDown={(e) => handlePropPointerDown(e, item)}
                                    onPointerMove={handlePropPointerMove}
                                    onPointerUp={handlePropPointerUp}
                                    onPointerCancel={handlePropPointerCancel}
                                    onClick={() => {
                                      if (suppressNextClickRef.current) {
                                        suppressNextClickRef.current = false;
                                        return;
                                      }
                                      cafeAudio.playPaperRustle();
                                      setSelectedId(item.id);
                                    }}
                                    className={`absolute group flex flex-col items-center gap-1 px-3 py-2 rounded-sm border transition-colors touch-none select-none backdrop-blur-[2px] ${
                                      item.canRelocate ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                                    } ${
                                      isDraggingThis
                                        ? 'opacity-40 border-[#E3C184] bg-[#261D14]/80 z-20'
                                        : active
                                          ? 'bg-[#261D14]/92 border-[#E3C184] shadow-[0_8px_22px_rgba(0,0,0,0.85)] z-15'
                                          : 'bg-[#15110E]/82 border-[#B17D43]/34 hover:border-[#D8B579]/70 z-10'
                                    }`}
                                  >
                                    {renderObjectThumb(item, 'sm')}
                                    <span className="max-w-[120px] truncate text-[11px] font-medium text-[#F4E6CC]">
                                      {item.title}
                                    </span>
                                    <span className="text-[9.5px] text-[#C9B390] max-w-[120px] truncate">
                                      {item.materialStateLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="closed-drawer-handle-btn"
                          onClick={handleToggleDrawer}
                          className="w-full py-12 px-6 bg-gradient-to-b from-[#231912] via-[#1B130E] to-[#130D09] hover:from-[#2A1E15] flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors"
                        >
                          <span className="w-28 h-5 rounded-full border-2 border-[#B98B4C]/75 bg-[#120D09]/70 shadow-[0_6px_16px_rgba(0,0,0,0.75)] flex items-center justify-center">
                            <span className="w-16 h-1 rounded-full bg-[#D8B579]/65" />
                          </span>
                          <span className="font-display text-lg text-[#EAD7B7]">
                            Puxar gaveta de carvalho ({drawerItems.length}{' '}
                            {drawerItems.length === 1 ? 'objeto' : 'objetos'})
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    /* WALNUT WALL SHELF STAGE */
                    <div
                      data-testid="tactile-shelf-surface"
                      data-drop-location="prateleira"
                      data-spatial-surface="true"
                      className="relative h-[250px] sm:h-[275px] overflow-hidden"
                    >
                      <img
                        src={NEXT_STAGE_ASSETS.shelfWalnutCafe}
                        alt="Prateleira de madeira escura junto à janela chuvosa da cafeteria"
                        className="absolute inset-0 w-full h-full object-cover opacity-88 pointer-events-none select-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0908]/80 via-[#0A0908]/25 to-[#0A0908]/25 pointer-events-none" />
                      {shelfItems.length === 0 ? (
                        <div className="relative z-10 h-full flex items-center justify-center p-5">
                          <div className="max-w-md mx-auto text-center py-6 px-4 bg-[#120F0D]/76 border border-[#B17D43]/26 rounded-sm">
                            <p className="font-display text-lg text-[#F0E1C6]">
                              A prateleira da cafeteria está livre
                            </p>
                            <p className="text-xs text-[#C7B69B] mt-1">
                              Pouse aqui o frasco rotulado da terceira manhã, cartas ou criações para vê-los permanecer na sala.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="relative z-10 w-full h-full">
                          {shelfItems.map((item) => {
                            const active = selectedObject?.id === item.id;
                            const isDraggingThis = dragState?.active && dragState.item.id === item.id;
                            const clampedX = Math.max(0.14, Math.min(0.86, item.spatialPos.x));
                            const clampedY = Math.max(0.26, Math.min(0.76, item.spatialPos.y));
                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-testid={`shelf-prop-${item.id}`}
                                data-spatial-x={item.spatialPos.x.toFixed(3)}
                                data-spatial-y={item.spatialPos.y.toFixed(3)}
                                style={{
                                  left: `${(clampedX * 100).toFixed(1)}%`,
                                  top: `${(clampedY * 100).toFixed(1)}%`,
                                  transform: 'translate(-50%, -50%)',
                                }}
                                onPointerDown={(e) => handlePropPointerDown(e, item)}
                                onPointerMove={handlePropPointerMove}
                                onPointerUp={handlePropPointerUp}
                                onPointerCancel={handlePropPointerCancel}
                                onClick={() => {
                                  if (suppressNextClickRef.current) {
                                    suppressNextClickRef.current = false;
                                    return;
                                  }
                                  cafeAudio.playMaterialTouch('brass_glass');
                                  setSelectedId(item.id);
                                }}
                                className={`absolute flex flex-col items-center gap-1 px-3 py-2 rounded-sm border transition-colors touch-none select-none backdrop-blur-[2px] ${
                                  item.canRelocate ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                                } ${
                                  isDraggingThis
                                    ? 'opacity-40 border-[#E3C184] bg-[#261D14]/80 z-20'
                                    : active
                                      ? 'bg-[#261D14]/92 border-[#E3C184] shadow-[0_10px_22px_rgba(0,0,0,0.85)] z-15'
                                      : 'bg-[#15110E]/82 border-[#B17D43]/34 hover:border-[#D8B579]/70 z-10'
                                }`}
                              >
                                {renderObjectThumb(item, 'sm')}
                                <span className="max-w-[120px] truncate text-[11px] font-medium text-[#F4E6CC]">
                                  {item.title}
                                </span>
                                <span className="text-[9.5px] text-[#C9B390] max-w-[120px] truncate">
                                  {item.materialStateLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Tactile Spatial Drop Zones — drag any object directly onto a destination surface (§7) */}
              <div
                data-testid="storage-drop-zones"
                className={`p-3 rounded-sm border transition-colors ${
                  dragState?.active
                    ? 'bg-[#1E1913] border-[#D8B579]/60 shadow-[0_0_24px_rgba(216,181,121,0.16)]'
                    : 'bg-[#141317] border-[#B17D43]/22'
                }`}
              >
                <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#B9A487] mb-2">
                  {dragState?.active
                    ? `Solte “${dragState.item.title}” sobre o destino desejado na cafeteria`
                    : 'Arraste qualquer objeto até um destes lugares da cafeteria para transportá-lo'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {(['gaveta', 'prateleira', 'mesa', 'mesa_lateral', 'porta', 'caderno'] as const).map(
                    (loc) => {
                      const dragging = dragState?.active ? dragState.item : null;
                      const isAllowed = !dragging || dragging.allowedLocations.includes(loc);
                      const isCurrent = dragging?.location === loc;
                      const isHovered = dragState?.active && dragState.hoverTarget === loc;
                      const countHere = catalog.filter((o) => o.location === loc).length;
                      return (
                        <div
                          key={loc}
                          data-drop-location={loc}
                          data-testid={`drop-zone-${loc}`}
                          data-drop-active={isHovered ? 'true' : 'false'}
                          className={`px-2.5 py-2 rounded-sm border text-center transition-all select-none ${
                            isHovered && isAllowed && !isCurrent
                              ? 'bg-[#352718] border-[#E8C98F] text-[#FAF0DC] scale-[1.03]'
                              : dragging && isAllowed && !isCurrent
                                ? 'bg-[#1F1A14] border-[#D8B579]/48 text-[#EAD7B7]'
                                : dragging && !isAllowed
                                  ? 'bg-[#141317]/60 border-[#B17D43]/12 text-[#776B5C] opacity-55'
                                  : 'bg-[#19181D] border-[#B17D43]/24 text-[#D3C3A9]'
                          }`}
                        >
                          <p className="text-[11px] font-medium">
                            {loc === 'gaveta'
                              ? 'Gaveta pessoal'
                              : loc === 'prateleira'
                                ? 'Prateleira'
                                : loc === 'mesa'
                                  ? 'Mesa principal'
                                  : loc === 'mesa_lateral'
                                    ? 'Mesa lateral'
                                    : loc === 'porta'
                                      ? 'Junto à porta'
                                      : 'Caderno'}
                          </p>
                          <p className="text-[10px] text-[#9E8F7B] tabular-nums">
                            {countHere} {countHere === 1 ? 'item' : 'itens'}
                          </p>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Object list + Physical Inspector & Relocation */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 space-y-2.5">
                  {filteredItems.length === 0 ? (
                    <div
                      data-testid="storage-empty-state"
                      className="p-6 text-center bg-[#191A20] border border-[#B17D43]/20 rounded-sm space-y-2"
                    >
                      <Archive className="w-6 h-6 mx-auto text-[#B17D43]/70" aria-hidden="true" />
                      <p className="font-display text-lg text-[#E6D6BC]">
                        {tab === 'gaveta'
                          ? 'A gaveta pessoal está vazia por enquanto'
                          : tab === 'prateleira'
                            ? 'Nenhum objeto pessoal foi pousado na prateleira ainda'
                            : 'Nenhum objeto neste espaço ainda'}
                      </p>
                      <p className="text-xs text-[#A59682] leading-relaxed">
                        Cartas, frascos, desenhos e folhas que você conservar ou mover aparecerão aqui no lugar exato onde os deixou.
                      </p>
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const active = selectedObject?.id === item.id;
                      const isDraggingThis = dragState?.active && dragState.item.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`storage-item-${item.id}`}
                          onPointerDown={(e) => handlePropPointerDown(e, item)}
                          onPointerMove={handlePropPointerMove}
                          onPointerUp={handlePropPointerUp}
                          onPointerCancel={handlePropPointerCancel}
                          onClick={() => {
                            if (suppressNextClickRef.current) {
                              suppressNextClickRef.current = false;
                              return;
                            }
                            cafeAudio.playPaperRustle();
                            setSelectedId(item.id);
                          }}
                          className={`w-full text-left p-3 rounded-sm border flex items-center gap-3 transition-colors touch-none select-none ${
                            item.canRelocate ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                          } ${
                            isDraggingThis
                              ? 'opacity-45 bg-[#261F18] border-[#D8B579]'
                              : active
                                ? 'bg-[#211E1A] border-[#D8B579]/55'
                                : 'bg-[#1A1B21] border-[#B17D43]/22 hover:border-[#B17D43]/42'
                          }`}
                        >
                          {renderObjectThumb(item)}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <p className="font-display text-base text-[#F4E7CF] truncate">
                                {item.title}
                              </p>
                              {item.sealed && (
                                <Lock className="w-3.5 h-3.5 text-[#D8B579] shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-[#B9A487] truncate">
                              {item.locationLabel}
                            </p>
                            <p className="text-[11px] text-[#9A8E7D] truncate">
                              {item.materialStateLabel}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Right inspection & tactile manipulation panel */}
                <div className="md:col-span-7">
                  {selectedObject ? (
                    <div
                      data-testid="storage-inspector"
                      className="p-5 bg-[#1B1A1D] border border-[#B17D43]/30 rounded-sm space-y-4"
                    >
                      <div className="flex items-start gap-4">
                        {renderObjectThumb(selectedObject, 'md')}
                        <div className="min-w-0 flex-1">
                          <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#B9A487]">
                            {selectedObject.locationLabel} · {selectedObject.materialStateLabel}
                          </p>
                          <h3 className="font-display text-2xl text-[#F5E9D2] leading-tight">
                            {selectedObject.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#C7B79F] leading-relaxed">
                            {selectedObject.subtitle}
                          </p>
                        </div>
                      </div>

                      {/* Content viewer respecting wax seal */}
                      {selectedObject.sealed ? (
                        <div
                          data-testid="storage-sealed-guard"
                          className="p-4 bg-[#221A1B] border border-[#B17D43]/38 rounded-sm space-y-3"
                        >
                          <p className="flex items-center gap-2 text-xs text-[#EAD9BC]">
                            <Mail className="w-4 h-4 text-[#D8B579]" aria-hidden="true" />
                            Esta carta permanece lacrada sob cera. Seu conteúdo só aparece se você decidir romper o lacre.
                          </p>
                          <button
                            type="button"
                            data-testid={`storage-break-seal-${selectedObject.id}`}
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              onBreakLetterSeal(selectedObject.id);
                              flashNotice('Você rompeu o lacre de cera com calma.');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                          >
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                            Romper o lacre e ler
                          </button>
                        </div>
                      ) : (
                        (() => {
                          const paper = selectedCorrespondence?.paper ?? selectedVestige?.paper;
                          if (!paper) return null;
                          const frontLines = [...paper.frontPromptValues, paper.frontBody]
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const backLines = [...paper.backPromptValues, paper.backBody]
                            .map((s) => s.trim())
                            .filter(Boolean);
                          return (
                            <div className="space-y-3">
                              <div className="p-4 bg-[#141317] border border-[#B17D43]/22 rounded-sm space-y-2 text-xs sm:text-sm text-[#E5D7BF] leading-relaxed">
                                <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#B9A487] flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                  Texto conservado
                                </p>
                                {frontLines.length > 0 ? (
                                  frontLines.map((line, i) => <p key={`f-${i}`}>{line}</p>)
                                ) : (
                                  <p className="italic text-[#9F917D]">
                                    (Folha deixada em aberto, sem texto escrito.)
                                  </p>
                                )}
                                {backLines.length > 0 && (
                                  <div className="pt-2 border-t border-[#B17D43]/16 space-y-1">
                                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#9F917D]">
                                      Verso
                                    </p>
                                    {backLines.map((line, i) => (
                                      <p key={`b-${i}`}>{line}</p>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Tactile paper/envelope actions on open correspondence items (§4) */}
                              {selectedObject.sourceKind === 'correspondence' &&
                                onUpdateCorrespondencePaper && (
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <button
                                      type="button"
                                      data-testid={`correspondence-fold-${selectedObject.id}`}
                                      onClick={() => {
                                        cafeAudio.playPaperFold();
                                        onUpdateCorrespondencePaper(
                                          selectedObject.id,
                                          paper.foldLevel >= 2 ? 'unfold' : 'fold'
                                        );
                                        flashNotice('Você ajustou a dobra da folha.');
                                      }}
                                      className="px-2.5 py-1.5 bg-[#222026] hover:bg-[#2E2B34] border border-[#B17D43]/28 text-[#DFCEB2] rounded-sm cursor-pointer"
                                    >
                                      {paper.foldLevel >= 2 ? 'Desdobrar' : 'Dobrar folha'}
                                    </button>
                                    {!paper.inEnvelope && (
                                      <button
                                        type="button"
                                        data-testid={`correspondence-envelope-${selectedObject.id}`}
                                        onClick={() => {
                                          cafeAudio.playPaperRustle();
                                          onUpdateCorrespondencePaper(
                                            selectedObject.id,
                                            'envelope'
                                          );
                                          flashNotice('Folha acomodada no envelope.');
                                        }}
                                        className="px-2.5 py-1.5 bg-[#222026] hover:bg-[#2E2B34] border border-[#B17D43]/28 text-[#DFCEB2] rounded-sm cursor-pointer"
                                      >
                                        Colocar no envelope
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      data-testid={`correspondence-seal-${selectedObject.id}`}
                                      onClick={() => {
                                        cafeAudio.playWaxSeal();
                                        onUpdateCorrespondencePaper(
                                          selectedObject.id,
                                          'seal',
                                          paper.waxColor
                                        );
                                        flashNotice('Envelope lacrado novamente com cera.');
                                      }}
                                      className="px-2.5 py-1.5 bg-[#2D1B1D] hover:bg-[#3A2225] border border-[#B17D43]/45 text-[#F4E1C1] rounded-sm cursor-pointer"
                                    >
                                      Lacrar com cera
                                    </button>
                                  </div>
                                )}
                            </div>
                          );
                        })()
                      )}

                      {/* Relocation controls — changing location updates real presence in the café (§3 & §6) */}
                      {selectedObject.canRelocate && (
                        <div className="pt-3 border-t border-[#B17D43]/20 space-y-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B9A487] flex items-center gap-1.5">
                            <MoveRight className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                            Transportar e pousar na cafeteria
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedObject.allowedLocations.map((loc) => {
                              const isHere = selectedObject.location === loc;
                              return (
                                <button
                                  key={loc}
                                  type="button"
                                  disabled={isHere}
                                  data-testid={`relocate-${selectedObject.id}-to-${loc}`}
                                  onClick={() => {
                                    cafeAudio.playPaperFold();
                                    onRelocateObject(selectedObject.id, loc);
                                    flashNotice(
                                      `“${selectedObject.title}” agora repousa ${STORAGE_LOCATION_LABELS[loc].toLowerCase()}.`
                                    );
                                  }}
                                  className={`px-2.5 py-1.5 text-xs rounded-sm border transition-colors ${
                                    isHere
                                      ? 'bg-[#D8B579]/22 border-[#D8B579]/65 text-[#F4E3C2] cursor-default'
                                      : 'bg-[#16171C] hover:bg-[#242630] border-[#B17D43]/25 text-[#D8CAB2] cursor-pointer'
                                  }`}
                                >
                                  {STORAGE_LOCATION_LABELS[loc]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-8 text-center bg-[#18191E] border border-[#B17D43]/18 rounded-sm text-xs text-[#9E907C]">
                      Selecione um objeto guardado para examinar ou transportar pela cafeteria.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Floating drag ghost while transporting an object across café drop zones (§7) */}
      {dragState?.active && (
        <div
          data-testid="storage-drag-ghost"
          aria-hidden="true"
          className="pointer-events-none fixed z-[80] flex items-center gap-2 px-3 py-2 bg-[#1D1813]/95 border border-[#E5C487] rounded-sm shadow-[0_14px_32px_rgba(0,0,0,0.92)]"
          style={{
            left: `${dragState.curX + 12}px`,
            top: `${dragState.curY + 12}px`,
          }}
        >
          {renderObjectThumb(dragState.item, 'sm')}
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#FAF0DD] max-w-[150px] truncate">
              {dragState.item.title}
            </p>
            <p className="text-[10px] text-[#D8B579]">
              {dragState.hoverTarget
                ? `Pousar ${STORAGE_LOCATION_LABELS[dragState.hoverTarget].toLowerCase()}`
                : 'Arraste até um destino'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
