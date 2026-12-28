import React, { useState } from 'react';
import { AlertTriangle, BookMarked, Check, FolderPlus, Save, ShieldAlert, Trash2, X } from 'lucide-react';
import { cafeAudio } from '../game/audio';
import {
  formatDefaultSlotLabel,
  InspectedSlotEntry,
  MAX_SAVE_SLOTS,
  SaveSlotId,
  SaveSlotSummary,
} from '../game/storage';

export interface SaveLoadModalProps {
  mode: 'load' | 'save';
  slots: SaveSlotSummary[];
  slotEntries?: InspectedSlotEntry[];
  activeSlotId: string;
  boundSlotId?: SaveSlotId | null;
  storageAvailable?: boolean;
  slotConflictMessage?: string | null;
  currentEpisodeLabel?: string;
  isSandbox?: boolean;
  fullSlotsForNewGame?: boolean;
  errorMessage?: string | null;
  statusMessage?: string | null;
  onLoadSlot?: (slotId: string) => void;
  onSaveToSlot?: (slotId: string, customLabel?: string, options?: { allowOverwriteDifferentCampaign?: boolean }) => void;
  onCreateNewSlotSave?: (customLabel?: string) => void;
  onStartNewGameInSlot?: (slotId: string, options?: { overwriteExisting?: boolean }) => void;
  onDeleteSlot?: (slotId: string) => void;
  onClose: () => void;
}

function formatSavedTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Data preservada';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  mode,
  slots,
  slotEntries,
  activeSlotId,
  boundSlotId,
  storageAvailable = true,
  slotConflictMessage = null,
  currentEpisodeLabel,
  isSandbox = false,
  fullSlotsForNewGame = false,
  errorMessage,
  statusMessage,
  onLoadSlot,
  onSaveToSlot,
  onCreateNewSlotSave,
  onStartNewGameInSlot,
  onDeleteSlot,
  onClose,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmOverwriteId, setConfirmOverwriteId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState<string>('');

  const isSaveMode = mode === 'save';
  const effectiveBoundSlotId: string | null =
    boundSlotId !== undefined ? boundSlotId : activeSlotId || null;

  const corruptedEntries: InspectedSlotEntry[] = slotEntries
    ? slotEntries.filter((e) => e.status === 'corrupted')
    : [];
  const backupRecoverableIds = new Set(
    (slotEntries ?? [])
      .filter((e) => e.status === 'recoverable_from_backup')
      .map((e) => e.slotId)
  );
  const hasEmptySlot = slotEntries
    ? slotEntries.some((e) => e.status === 'empty' && !e.hasRawData)
    : slots.length < MAX_SAVE_SLOTS;
  const slotsAreFull = storageAvailable && !hasEmptySlot;
  const canCreateNewSlot =
    storageAvailable && isSaveMode && !slotsAreFull && Boolean(onCreateNewSlotSave);
  const canQuickSaveCurrent =
    storageAvailable &&
    Boolean(effectiveBoundSlotId) &&
    !slotConflictMessage &&
    Boolean(onSaveToSlot);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isSaveMode ? 'Salvar partida' : 'Carregar partida'}
      data-testid="save-load-modal"
      data-mode={mode}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B0C10]/88"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cafeAudio.playUiTick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#15161B] border border-[#B17D43]/40 rounded-[3px] shadow-[0_30px_84px_rgba(0,0,0,0.95)] text-[#E6D7BE] overflow-hidden">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-[#B17D43]/24 bg-[#111217]">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B9A487]">
              {isSaveMode ? 'Registros da Travessia' : 'Cadernos Guardados'}
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F2E5CE] leading-tight">
              {isSaveMode ? 'Salvar partida' : 'Carregar partida'}
            </h2>
          </div>

          <button
            type="button"
            data-testid="save-load-close-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            aria-label="Fechar janela de partidas"
            className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll px-6 py-5 space-y-4">
          {!storageAvailable && (
            <div
              role="alert"
              data-testid="save-load-storage-unavailable"
              className="flex items-start gap-2.5 px-4 py-3 bg-[#241E16] border border-[#D8B579]/50 text-xs sm:text-sm text-[#EFE0C3] rounded-sm leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 text-[#D8B579] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                O armazenamento local não está disponível nesta sessão. Você pode continuar jogando normalmente, mas o progresso permanecerá apenas em memória até que o armazenamento esteja acessível.
              </span>
            </div>
          )}

          {slotConflictMessage && (
            <div
              role="alert"
              data-testid="save-load-conflict-alert"
              className="flex items-start gap-2.5 px-4 py-3 bg-[#2B171B] border border-[#D89468]/65 text-xs sm:text-sm text-[#F6DFD2] rounded-sm leading-relaxed"
            >
              <ShieldAlert className="w-4 h-4 text-[#E6A77A] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {slotConflictMessage} Escolha guardar em um novo caderno abaixo ou sobrescrever um caderno explicitamente.
              </span>
            </div>
          )}

          {isSandbox && isSaveMode && (
            <div className="px-4 py-2.5 bg-[#241E16] border border-[#B17D43]/40 text-xs text-[#E8D5B3] rounded-sm">
              Você está em modo de revisita isolada. Salvar aqui não grava o ensaio sobre sua campanha principal.
            </div>
          )}

          {errorMessage && errorMessage !== slotConflictMessage && (
            <div
              role="alert"
              data-testid="save-load-error"
              className="px-4 py-3 bg-[#2B171B] border border-[#B15B5B]/60 text-xs sm:text-sm text-[#F5D3D3] rounded-sm"
            >
              {errorMessage}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              data-testid="save-load-status"
              className="flex items-center gap-2 px-4 py-2.5 bg-[#1F1C15] border border-[#D8B579]/45 text-xs sm:text-sm text-[#F1E1C2] rounded-sm"
            >
              <Check className="w-4 h-4 text-[#D8B579] shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {slotsAreFull && (isSaveMode || fullSlotsForNewGame) && (
            <div
              data-testid="save-slots-full-notice"
              className="px-4 py-3 bg-[#241C16] border border-[#D8B579]/45 text-xs sm:text-sm text-[#EFE0C3] rounded-sm leading-relaxed"
            >
              Todos os {MAX_SAVE_SLOTS} cadernos estão ocupados (incluindo registros preservados).{' '}
              {fullSlotsForNewGame
                ? 'Para iniciar uma nova partida sem perder dados por engano, remova um caderno ou escolha explicitamente qual caderno deseja sobrescrever.'
                : 'Escolha um caderno existente abaixo para sobrescrever explicitamente ou remova um caderno antes de criar outro.'}
            </div>
          )}

          {/* Save Mode Quick-Create New Slot Row */}
          {storageAvailable && isSaveMode && onSaveToSlot && !fullSlotsForNewGame && !isSandbox && (
            <div className="p-4 bg-[#1B1A19] border border-[#B17D43]/34 rounded-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#F3E6CF]">
                    Manhã atual{currentEpisodeLabel ? ` · ${currentEpisodeLabel}` : ''}
                  </p>
                  <p className="text-xs text-[#A99B88]">
                    {!effectiveBoundSlotId
                      ? 'Esta sessão não está vinculada a um caderno salvo. Guarde em um novo caderno ou escolha um destino abaixo.'
                      : slotConflictMessage
                        ? 'O salvamento rápido no caderno original foi suspenso para proteger as duas sessões.'
                        : 'Conserva a manhã em curso, manifestações, objetos persistentes, rascunhos e escritos do caderno.'}
                  </p>
                </div>
                {canQuickSaveCurrent && effectiveBoundSlotId && (
                  <button
                    type="button"
                    data-testid="save-current-slot-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      onSaveToSlot(effectiveBoundSlotId);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer shrink-0"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    Salvar no caderno atual
                  </button>
                )}
              </div>

              {canCreateNewSlot && (
                <div className="pt-3 border-t border-[#B17D43]/18 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={32}
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Nome opcional para um novo caderno..."
                    aria-label="Nome opcional para um novo caderno salvo"
                    data-testid="new-save-slot-label-input"
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs text-[#EFE3CE] bg-[#121318] border border-[#B17D43]/28 rounded-sm placeholder:text-[#7E7364]"
                  />
                  <button
                    type="button"
                    data-testid="save-new-slot-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      onCreateNewSlotSave?.(newLabel.trim() || undefined);
                      setNewLabel('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-[#E6D6BC] bg-[#22252E] hover:bg-[#2C303B] border border-[#B17D43]/32 rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                    Guardar em novo caderno
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Slot List */}
          {slots.length === 0 && corruptedEntries.length === 0 ? (
            <div
              data-testid="save-load-empty"
              className="py-10 px-6 text-center bg-[#181A20] border border-[#B17D43]/20 rounded-sm space-y-2"
            >
              <BookMarked className="w-7 h-7 mx-auto text-[#B17D43]/70" aria-hidden="true" />
              <p className="font-display text-xl text-[#E6D6BC]">
                Nenhuma partida guardada ainda
              </p>
              <p className="text-xs text-[#A59682] max-w-sm mx-auto leading-relaxed">
                Quando você atravessar a porta da cafeteria e salvar seu percurso, seus cadernos aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="save-slots-list">
              {slots.map((slot) => {
                const isActive = effectiveBoundSlotId === slot.slotId;
                const isRecoverableFromBackup = backupRecoverableIds.has(slot.slotId);
                const isConflictedSlot = Boolean(slotConflictMessage && isActive);
                const confirmingDelete = confirmDeleteId === slot.slotId;
                const confirmingOverwrite = confirmOverwriteId === slot.slotId;

                return (
                  <div
                    key={slot.slotId}
                    data-testid={`save-slot-${slot.slotId}`}
                    className={`p-4 rounded-sm border transition-colors ${
                      isActive
                        ? 'bg-[#1D1C1B] border-[#D8B579]/45'
                        : 'bg-[#191B21] border-[#B17D43]/22'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-xl font-semibold text-[#F4E7CF]">
                            {slot.label}
                          </h3>
                          {isActive && (
                            <span className="text-[10px] tracking-[0.16em] uppercase text-[#D8B579] border-l border-[#B17D43]/45 pl-2">
                              {isConflictedSlot ? 'Alterado em outra sessão' : 'Em uso'}
                            </span>
                          )}
                          {isRecoverableFromBackup && (
                            <span
                              data-testid={`slot-backup-badge-${slot.slotId}`}
                              className="text-[10px] tracking-[0.14em] uppercase text-[#E2BC7D] border-l border-[#B17D43]/45 pl-2"
                            >
                              Cópia de segurança
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-[#DFD1BA]">{slot.episodeLabel}</p>
                        <p className="text-[11.5px] text-[#9E907C] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>Salvo em {formatSavedTimestamp(slot.savedAt)}</span>
                          <span>·</span>
                          <span>
                            {slot.completedCount}{' '}
                            {slot.completedCount === 1 ? 'manhã concluída' : 'manhãs concluídas'}
                          </span>
                          {(slot.writingsCount > 0 || slot.vestigesCount > 0) && (
                            <>
                              <span>·</span>
                              <span>
                                {slot.writingsCount}{' '}
                                {slot.writingsCount === 1 ? 'escrito' : 'escritos'},{' '}
                                {slot.vestigesCount}{' '}
                                {slot.vestigesCount === 1 ? 'vestígio' : 'vestígios'}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {storageAvailable && fullSlotsForNewGame && onStartNewGameInSlot ? (
                          confirmingOverwrite ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`confirm-new-game-overwrite-${slot.slotId}`}
                                onClick={() => {
                                  cafeAudio.playPaperFold();
                                  setConfirmOverwriteId(null);
                                  onStartNewGameInSlot(slot.slotId, { overwriteExisting: true });
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                              >
                                Confirmar nova partida
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmOverwriteId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`new-game-overwrite-${slot.slotId}`}
                              onClick={() => {
                                cafeAudio.playUiTick();
                                setConfirmOverwriteId(slot.slotId);
                              }}
                              className="px-3.5 py-1.5 text-xs font-medium text-[#E8DAC1] bg-[#242730] hover:bg-[#2F3340] border border-[#B17D43]/35 rounded-sm transition-colors cursor-pointer"
                            >
                              Usar este caderno
                            </button>
                          )
                        ) : isSaveMode ? (
                          storageAvailable &&
                          !isSandbox &&
                          onSaveToSlot &&
                          (confirmingOverwrite ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`confirm-overwrite-${slot.slotId}`}
                                onClick={() => {
                                  cafeAudio.playPaperFold();
                                  setConfirmOverwriteId(null);
                                  onSaveToSlot(slot.slotId, slot.label, {
                                    allowOverwriteDifferentCampaign: !isActive || isConflictedSlot,
                                  });
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmOverwriteId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`save-into-${slot.slotId}`}
                              onClick={() => {
                                if (isActive && !isConflictedSlot) {
                                  cafeAudio.playPaperFold();
                                  onSaveToSlot(slot.slotId, slot.label);
                                } else {
                                  cafeAudio.playUiTick();
                                  setConfirmOverwriteId(slot.slotId);
                                }
                              }}
                              className="px-3.5 py-1.5 text-xs font-medium text-[#E8DAC1] bg-[#242730] hover:bg-[#2F3340] border border-[#B17D43]/35 rounded-sm transition-colors cursor-pointer"
                            >
                              {isActive && !isConflictedSlot ? 'Atualizar' : 'Sobrescrever'}
                            </button>
                          ))
                        ) : (
                          storageAvailable &&
                          onLoadSlot && (
                            <button
                              type="button"
                              data-testid={`load-slot-${slot.slotId}`}
                              onClick={() => {
                                cafeAudio.playPaperRustle();
                                onLoadSlot(slot.slotId);
                              }}
                              className="px-4 py-1.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
                            >
                              Carregar
                            </button>
                          )
                        )}

                        {storageAvailable && onDeleteSlot && !confirmingDelete && (
                          <button
                            type="button"
                            data-testid={`delete-slot-${slot.slotId}`}
                            onClick={() => {
                              cafeAudio.playUiTick();
                              setConfirmDeleteId(slot.slotId);
                            }}
                            aria-label={`Remover ${slot.label}`}
                            title="Remover partida salva"
                            className="w-8 h-8 flex items-center justify-center text-[#9B8B77] hover:text-[#E8B1B1] hover:bg-[#2A1B1E] rounded-sm transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {confirmingDelete && onDeleteSlot && (
                      <div className="mt-3 pt-2.5 border-t border-[#B17D43]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#E6C5C5]">
                          Remover permanentemente “{slot.label}” e seus escritos locais?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`confirm-delete-${slot.slotId}`}
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              setConfirmDeleteId(null);
                              onDeleteSlot(slot.slotId);
                            }}
                            className="px-3 py-1 text-xs font-medium text-[#F5E7E7] bg-[#693238] hover:bg-[#7E3D44] rounded-sm cursor-pointer"
                          >
                            Remover caderno
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Corrupted Slots with Raw Data Preserved (NEVER treated as empty or silently overwritten!) */}
              {corruptedEntries.map((entry) => {
                const slotLabel = formatDefaultSlotLabel(entry.slotId);
                const confirmingDelete = confirmDeleteId === entry.slotId;
                const confirmingOverwrite = confirmOverwriteId === entry.slotId;

                return (
                  <div
                    key={entry.slotId}
                    data-testid={`save-slot-corrupted-${entry.slotId}`}
                    className="p-4 rounded-sm border bg-[#21171A] border-[#B15B5B]/45 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-xl font-semibold text-[#F4D9D9]">
                            {slotLabel}
                          </h3>
                          <span className="text-[10px] tracking-[0.14em] uppercase text-[#E7A3A3] border-l border-[#B15B5B]/55 pl-2">
                            Dados corrompidos · preservados
                          </span>
                        </div>
                        <p className="text-xs text-[#DFC4C4] leading-relaxed">
                          Este caderno contém dados locais que não puderam ser validados. Nenhum registro foi apagado automaticamente e este espaço não será usado como caderno vazio.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {storageAvailable && fullSlotsForNewGame && onStartNewGameInSlot ? (
                          confirmingOverwrite ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`confirm-new-game-overwrite-${entry.slotId}`}
                                onClick={() => {
                                  cafeAudio.playPaperFold();
                                  setConfirmOverwriteId(null);
                                  onStartNewGameInSlot(entry.slotId, { overwriteExisting: true });
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                              >
                                Confirmar substituição
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmOverwriteId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`new-game-overwrite-${entry.slotId}`}
                              onClick={() => {
                                cafeAudio.playUiTick();
                                setConfirmOverwriteId(entry.slotId);
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-[#EFE0C3] bg-[#2C2024] hover:bg-[#3A292E] border border-[#B15B5B]/50 rounded-sm cursor-pointer"
                            >
                              Substituir este caderno
                            </button>
                          )
                        ) : storageAvailable && isSaveMode && !isSandbox && onSaveToSlot ? (
                          confirmingOverwrite ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`confirm-overwrite-${entry.slotId}`}
                                onClick={() => {
                                  cafeAudio.playPaperFold();
                                  setConfirmOverwriteId(null);
                                  onSaveToSlot(entry.slotId, slotLabel, {
                                    allowOverwriteDifferentCampaign: true,
                                  });
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmOverwriteId(null)}
                                className="px-2.5 py-1.5 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`save-into-${entry.slotId}`}
                              onClick={() => {
                                cafeAudio.playUiTick();
                                setConfirmOverwriteId(entry.slotId);
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-[#EFE0C3] bg-[#2C2024] hover:bg-[#3A292E] border border-[#B15B5B]/50 rounded-sm cursor-pointer"
                            >
                              Sobrescrever
                            </button>
                          )
                        ) : null}

                        {storageAvailable && onDeleteSlot && !confirmingDelete && (
                          <button
                            type="button"
                            data-testid={`delete-slot-${entry.slotId}`}
                            onClick={() => {
                              cafeAudio.playUiTick();
                              setConfirmDeleteId(entry.slotId);
                            }}
                            aria-label={`Remover dados corrompidos de ${slotLabel}`}
                            title="Remover dados corrompidos"
                            className="w-8 h-8 flex items-center justify-center text-[#C29B9B] hover:text-[#F5D3D3] hover:bg-[#361E22] rounded-sm transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {confirmingDelete && onDeleteSlot && (
                      <div className="pt-2.5 border-t border-[#B15B5B]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#F0CBCB]">
                          Remover permanentemente os dados corrompidos de “{slotLabel}”?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`confirm-delete-${entry.slotId}`}
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              setConfirmDeleteId(null);
                              onDeleteSlot(entry.slotId);
                            }}
                            className="px-3 py-1 text-xs font-medium text-[#F5E7E7] bg-[#693238] hover:bg-[#7E3D44] rounded-sm cursor-pointer"
                          >
                            Remover dados
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-xs text-[#C7B69B] hover:text-[#F4E7CF] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="shrink-0 flex items-center justify-end px-6 py-3.5 border-t border-[#B17D43]/22 bg-[#111217]">
          <button
            type="button"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            className="px-4 py-2 text-xs sm:text-sm text-[#E0CCAC] bg-[#21232B] hover:bg-[#2A2D37] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>
  );
};
