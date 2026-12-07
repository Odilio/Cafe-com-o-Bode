import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Lock,
  Mail,
  MoveRight,
  Plus,
  Send,
  Unlock,
  X,
} from 'lucide-react';
import { cafeAudio } from '../game/audio';
import {
  buildPersistentMaterialCatalog,
  PersistentMaterialObject,
} from '../game/materialObjects';
import { getAllCorrespondenceItems } from '../game/correspondence';
import { STORAGE_LOCATION_LABELS } from '../game/ultimoGole';
import { StorageLocationId, WaxSealColor, WorldState } from '../game/types';
import {
  EnvelopePropArt,
  LabeledJarPropArt,
  LoosePaperPropArt,
  NotebookPropArt,
} from './PersonalObjectArt';

interface PersonalStorageModalProps {
  world: WorldState;
  initialView?: 'gaveta' | 'prateleira' | 'correspondencia';
  onRelocateObject: (objectId: string, newLocation: StorageLocationId) => void;
  onBreakLetterSeal: (letterId: string) => void;
  onCreateCorrespondence: (input: {
    title: string;
    body: string;
    location: StorageLocationId;
    waxColor: WaxSealColor;
    sealed: boolean;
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
  onCreateCorrespondence,
  onClose,
}) => {
  const [tab, setTab] = useState<'gaveta' | 'prateleira' | 'correspondencia' | 'todos'>(initialView);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState<boolean>(false);
  const [letterTitle, setLetterTitle] = useState<string>('');
  const [letterBody, setLetterBody] = useState<string>('');
  const [letterLocation, setLetterLocation] = useState<StorageLocationId>('gaveta');
  const [letterWax, setLetterWax] = useState<WaxSealColor>('bordo');
  const [letterSealed, setLetterSealed] = useState<boolean>(true);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const catalog = useMemo(() => buildPersistentMaterialCatalog(world), [world]);
  const correspondenceList = useMemo(() => getAllCorrespondenceItems(world), [world]);

  const filteredItems = useMemo(() => {
    if (tab === 'gaveta') return catalog.filter((o) => o.location === 'gaveta');
    if (tab === 'prateleira') return catalog.filter((o) => o.location === 'prateleira');
    if (tab === 'correspondencia') return catalog.filter((o) => o.category === 'carta' || o.sourceKind === 'door010');
    return catalog;
  }, [catalog, tab]);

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

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 2600);
  };

  const renderObjectThumb = (obj: PersistentMaterialObject) => {
    if (obj.category === 'frasco') {
      return <LabeledJarPropArt label={world.personalNotebook?.personalJar003?.label ?? '...'} className="w-11 h-12 shrink-0" />;
    }
    if (obj.category === 'carta') {
      const envState = obj.sealed ? 'sealed' : obj.sealBroken ? 'broken_seal' : 'open';
      return (
        <EnvelopePropArt
          state={envState}
          waxColor={selectedCorrespondence?.paper.waxColor ?? 'bordo'}
          className="w-12 h-10 shrink-0"
        />
      );
    }
    if (obj.category === 'caderno') {
      return <NotebookPropArt state="ajar" className="w-11 h-11 shrink-0" />;
    }
    return <LoosePaperPropArt foldLevel={obj.visualState === 'folded' ? 1 : 0} className="w-10 h-11 shrink-0" />;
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
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#161518] border border-[#B17D43]/42 rounded-[3px] shadow-[0_30px_84px_rgba(0,0,0,0.95)] text-[#E6D7BE] overflow-hidden">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 border-b border-[#B17D43]/24 bg-[#111115]">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#B9A487]">
              Memória Material da Cafeteria
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4E7CF]">
              Gaveta Pessoal & Prateleira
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

        {/* Tabs */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-[#B17D43]/18 bg-[#131317]">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {(
              [
                { id: 'gaveta', label: `Gaveta (${catalog.filter((o) => o.location === 'gaveta').length})` },
                { id: 'prateleira', label: `Prateleira (${catalog.filter((o) => o.location === 'prateleira').length})` },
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
                  tab === t.id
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#EFE0C3] bg-[#222026] hover:bg-[#2D2A33] border border-[#B17D43]/34 rounded-sm transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
            Escrever carta silenciosa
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
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll p-5">
          {composeOpen ? (
            <div data-testid="compose-letter-panel" className="max-w-2xl mx-auto space-y-4 bg-[#1A181A] border border-[#B17D43]/30 rounded-sm p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl text-[#F4E7CF]">Nova carta silenciosa</h3>
                <span className="text-[11px] text-[#A99B88]">
                  Sem respostas automáticas · conservada apenas localmente
                </span>
              </div>

              <input
                type="text"
                value={letterTitle}
                onChange={(e) => setLetterTitle(e.target.value)}
                placeholder="Título ou destinatário discreto..."
                data-testid="compose-letter-title"
                className="w-full px-3 py-2 text-sm text-[#EFE3CE] bg-[#121216] border border-[#B17D43]/30 rounded-sm placeholder:text-[#7D7263]"
              />

              <textarea
                rows={5}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                placeholder="Escreva o que quiser dobrar, lacrar ou guardar na cafeteria..."
                data-testid="compose-letter-body"
                className="w-full px-3 py-2.5 text-sm leading-relaxed text-[#EFE3CE] bg-[#121216] border border-[#B17D43]/30 rounded-sm placeholder:text-[#7D7263]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1.5">
                  <span className="text-[#C8B79C] block">Onde guardar ou deixar:</span>
                  <select
                    value={letterLocation}
                    onChange={(e) => setLetterLocation(e.target.value as StorageLocationId)}
                    data-testid="compose-letter-location"
                    className="w-full px-2.5 py-2 bg-[#121216] border border-[#B17D43]/30 rounded-sm text-[#EFE3CE]"
                  >
                    {(['gaveta', 'prateleira', 'porta', 'mesa_lateral', 'caderno'] as const).map((loc) => (
                      <option key={loc} value={loc}>
                        {STORAGE_LOCATION_LABELS[loc]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="text-[#C8B79C] block">Fechamento:</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLetterSealed((v) => !v)}
                      className={`px-3 py-1.5 rounded-sm border cursor-pointer ${
                        letterSealed
                          ? 'bg-[#2B1B1D] border-[#B17D43]/55 text-[#F4E2C6]'
                          : 'bg-[#1D1E24] border-[#B17D43]/25 text-[#C8B79C]'
                      }`}
                    >
                      {letterSealed ? 'Lacrar com cera' : 'Deixar aberta'}
                    </button>
                    {letterSealed &&
                      WAX_OPTIONS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setLetterWax(w.id)}
                          className={`px-2 py-1 rounded-sm text-[11px] border cursor-pointer ${
                            letterWax === w.id
                              ? 'border-[#D8B579] text-[#F5E8D0]'
                              : 'border-[#B17D43]/25 text-[#B4A48D]'
                          }`}
                          style={{ backgroundColor: `${w.hex}44` }}
                        >
                          {w.label}
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="px-3.5 py-2 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                >
                  Cancelar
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
                    });
                    setLetterTitle('');
                    setLetterBody('');
                    setComposeOpen(false);
                    setTab('correspondencia');
                    flashNotice(`Carta conservada ${STORAGE_LOCATION_LABELS[letterLocation].toLowerCase()}.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Guardar carta
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left list */}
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
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`storage-item-${item.id}`}
                        onClick={() => {
                          cafeAudio.playPaperRustle();
                          setSelectedId(item.id);
                        }}
                        className={`w-full text-left p-3 rounded-sm border flex items-center gap-3 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#211E1A] border-[#D8B579]/55'
                            : 'bg-[#1A1B21] border-[#B17D43]/22 hover:border-[#B17D43]/42'
                        }`}
                      >
                        {renderObjectThumb(item)}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="font-display text-base text-[#F4E7CF] truncate">{item.title}</p>
                            {item.sealed && <Lock className="w-3.5 h-3.5 text-[#D8B579] shrink-0" />}
                          </div>
                          <p className="text-[11px] text-[#B9A487] truncate">{item.locationLabel}</p>
                          <p className="text-[11px] text-[#9A8E7D] truncate">{item.materialStateLabel}</p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right inspection & relocation panel */}
              <div className="md:col-span-7">
                {selectedObject ? (
                  <div
                    data-testid="storage-inspector"
                    className="p-5 bg-[#1B1A1D] border border-[#B17D43]/30 rounded-sm space-y-4"
                  >
                    <div className="flex items-start gap-4">
                      {renderObjectThumb(selectedObject)}
                      <div className="min-w-0 flex-1">
                        <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#B9A487]">
                          {selectedObject.locationLabel}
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
                          <div className="p-4 bg-[#141317] border border-[#B17D43]/22 rounded-sm space-y-2 text-xs sm:text-sm text-[#E5D7BF] leading-relaxed">
                            <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#B9A487] flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              Texto conservado
                            </p>
                            {frontLines.length > 0 ? (
                              frontLines.map((line, i) => <p key={`f-${i}`}>{line}</p>)
                            ) : (
                              <p className="italic text-[#9F917D]">(Folha deixada em aberto, sem texto escrito.)</p>
                            )}
                            {backLines.length > 0 && (
                              <div className="pt-2 border-t border-[#B17D43]/16 space-y-1">
                                <p className="text-[10px] uppercase tracking-[0.14em] text-[#9F917D]">Verso</p>
                                {backLines.map((line, i) => (
                                  <p key={`b-${i}`}>{line}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}

                    {/* Relocation controls — changing location updates real presence in the café (§5 & §6) */}
                    {selectedObject.canRelocate && (
                      <div className="pt-3 border-t border-[#B17D43]/20 space-y-2">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#B9A487] flex items-center gap-1.5">
                          <MoveRight className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                          Mover este objeto na cafeteria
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
                    Selecione um objeto guardado para examinar ou mudar de lugar na cafeteria.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
