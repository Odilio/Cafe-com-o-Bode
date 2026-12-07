import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderOpen,
  LogOut,
  Play,
  Power,
  Save,
  Sliders,
} from 'lucide-react';
import { cafeAudio } from '../game/audio';

export interface PauseModalProps {
  activeEpisodeLabel: string;
  activeSlotLabel: string;
  isSandbox: boolean;
  canSaveNow: boolean;
  hasUnsavedChanges: boolean;
  unsavedDraftNotice?: string | null;
  saveStatusMessage?: string | null;
  saveErrorMessage?: string | null;
  showCompanionAid: boolean;
  canRestartScene: boolean;
  onResume: () => void;
  onQuickSave: () => void;
  onOpenSaveSlots: () => void;
  onOpenOptions: () => void;
  onReturnToMainMenu: (saveFirst: boolean) => void;
  onExitGame: (saveFirst: boolean) => void;
  onToggleCompanionAid: () => void;
  onOpenPortalMap: () => void;
  onReplayPrologue?: () => void;
  onRestartCurrentScene: () => void;
  onExitSandbox?: () => void;
  pendingLeaveAction?: 'main_menu' | 'exit_game' | null;
  onChangePendingLeaveAction?: (next: 'main_menu' | 'exit_game' | null) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  activeEpisodeLabel,
  activeSlotLabel,
  isSandbox,
  canSaveNow,
  hasUnsavedChanges,
  unsavedDraftNotice,
  saveStatusMessage,
  saveErrorMessage,
  showCompanionAid,
  canRestartScene,
  onResume,
  onQuickSave,
  onOpenSaveSlots,
  onOpenOptions,
  onReturnToMainMenu,
  onExitGame,
  onToggleCompanionAid,
  onOpenPortalMap,
  onReplayPrologue,
  onRestartCurrentScene,
  onExitSandbox,
  pendingLeaveAction: controlledLeaveAction,
  onChangePendingLeaveAction,
}) => {
  const [internalLeaveAction, setInternalLeaveAction] = useState<'main_menu' | 'exit_game' | null>(
    null
  );
  const pendingLeaveAction =
    controlledLeaveAction !== undefined ? controlledLeaveAction : internalLeaveAction;
  const setPendingLeaveAction = (next: 'main_menu' | 'exit_game' | null) => {
    if (onChangePendingLeaveAction) {
      onChangePendingLeaveAction(next);
    } else {
      setInternalLeaveAction(next);
    }
  };
  const [extrasOpen, setExtrasOpen] = useState<boolean>(false);

  const handleRequestLeave = (target: 'main_menu' | 'exit_game') => {
    cafeAudio.playUiTick();
    if (hasUnsavedChanges || target === 'exit_game') {
      setPendingLeaveAction(target);
      return;
    }
    onReturnToMainMenu(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu de Pausa"
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D0E12]/84 backdrop-blur-[3px]"
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto nigredo-scroll bg-[#15161B] border border-[#B17D43]/38 rounded-[3px] p-6 sm:p-7 shadow-[0_30px_84px_rgba(0,0,0,0.95)] text-[#E6D7BE]">
        {/* Header */}
        <div className="text-center pb-5 border-b border-[#B17D43]/22">
          <p className="text-[10.5px] tracking-[0.22em] uppercase text-[#B9A487]">
            {isSandbox ? 'Revisita Isolada' : activeSlotLabel} · {activeEpisodeLabel}
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#F2E5CE] tracking-[0.02em]">
            Pausa na Cafeteria
          </h2>
          <p className="mt-2 text-xs text-[#A99B88] leading-relaxed">
            {isSandbox
              ? 'O tempo da revisita está suspenso. Sua campanha principal permanece intacta.'
              : 'O café, os diálogos e o gesto da cena aguardam exatamente onde você parou.'}
          </p>
        </div>

        {/* Save Feedback / Explicit Error Banner */}
        {saveErrorMessage && (
          <div
            role="alert"
            data-testid="pause-save-error"
            className="mt-4 px-3.5 py-2.5 bg-[#2A171B] border border-[#B15B5B]/60 text-xs text-[#F5D3D3] rounded-sm leading-relaxed"
          >
            {saveErrorMessage}
          </div>
        )}

        {saveStatusMessage && !saveErrorMessage && (
          <div
            role="status"
            data-testid="pause-save-status"
            className="mt-4 px-3.5 py-2 bg-[#1F1C15] border border-[#D8B579]/40 text-xs text-[#F0DFBE] rounded-sm"
          >
            {saveStatusMessage}
          </div>
        )}

        {unsavedDraftNotice && (
          <div
            data-testid="pause-unsaved-draft-notice"
            className="mt-4 px-3.5 py-2 bg-[#1C1B19] border border-[#B17D43]/32 text-[11.5px] italic text-[#DAC6A4] rounded-sm"
          >
            {unsavedDraftNotice}
          </div>
        )}

        {/* Unsaved Changes / Exit Confirmation View */}
        {pendingLeaveAction ? (
          <div
            data-testid="pause-leave-confirm"
            className="mt-5 p-4 bg-[#1C1819] border border-[#B17D43]/48 rounded-sm space-y-3.5"
          >
            <h3 className="font-display text-xl font-semibold text-[#F4E7CF]">
              {pendingLeaveAction === 'exit_game'
                ? 'Sair da Cafeteria?'
                : 'Voltar ao menu principal?'}
            </h3>
            <p className="text-xs text-[#D6C7AF] leading-relaxed">
              {hasUnsavedChanges
                ? 'Há alterações ou escritos pessoais ainda não gravados no seu caderno. Deseja salvar antes de continuar?'
                : 'Seu percurso, escritos pessoais, objetos persistentes e preferências serão preservados antes de encerrar.'}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              {canSaveNow && (
                <button
                  type="button"
                  data-testid="pause-confirm-save-and-leave-btn"
                  onClick={() => {
                    cafeAudio.playPaperFold();
                    const action = pendingLeaveAction;
                    setPendingLeaveAction(null);
                    if (action === 'exit_game') onExitGame(true);
                    else onReturnToMainMenu(true);
                  }}
                  className="w-full py-2.5 px-4 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
                >
                  {pendingLeaveAction === 'exit_game'
                    ? 'Salvar e sair do jogo'
                    : 'Salvar e voltar ao menu principal'}
                </button>
              )}
              <button
                type="button"
                data-testid="pause-confirm-leave-without-save-btn"
                onClick={() => {
                  cafeAudio.playUiTick();
                  const action = pendingLeaveAction;
                  setPendingLeaveAction(null);
                  if (action === 'exit_game') onExitGame(false);
                  else onReturnToMainMenu(false);
                }}
                className="w-full py-2 px-4 text-xs text-[#E4D5BC] bg-[#242126] hover:bg-[#31292E] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer"
              >
                {pendingLeaveAction === 'exit_game'
                  ? 'Sair sem salvar agora'
                  : 'Voltar sem salvar agora'}
              </button>
              <button
                type="button"
                data-testid="pause-confirm-cancel-btn"
                onClick={() => {
                  cafeAudio.playUiTick();
                  setPendingLeaveAction(null);
                }}
                className="w-full py-2 px-4 text-xs text-[#A99B88] hover:text-[#F0E2C8] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          /* Primary 5-Option Classical Vertical Pause Menu */
          <nav aria-label="Opções de pausa" className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="pause-resume-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onResume();
              }}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-medium tracking-wide text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] active:bg-[#C39E60] rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Retomar
            </button>

            <div className="flex items-stretch gap-2">
              <button
                type="button"
                data-testid="pause-save-btn"
                disabled={!canSaveNow}
                onClick={() => {
                  cafeAudio.playPaperFold();
                  onQuickSave();
                }}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-sm text-[#EFE3CE] bg-[#1E2028] hover:bg-[#272A34] disabled:opacity-45 border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4 text-[#D8B579]" aria-hidden="true" />
                Salvar partida
              </button>

              {canSaveNow && (
                <button
                  type="button"
                  data-testid="pause-manage-saves-btn"
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onOpenSaveSlots();
                  }}
                  title="Escolher ou criar caderno salvo"
                  aria-label="Escolher caderno para salvar partida"
                  className="px-3 flex items-center justify-center text-[#D8B579] hover:text-[#F4E0B6] bg-[#1E2028] hover:bg-[#272A34] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="pause-options-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onOpenOptions();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm text-[#EFE3CE] bg-[#1E2028] hover:bg-[#272A34] border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-[#D8B579]" aria-hidden="true" />
              Opções
            </button>

            <button
              type="button"
              data-testid="pause-end-night-btn"
              onClick={() => handleRequestLeave('main_menu')}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm text-[#E4D5BC] bg-[#1A1C22] hover:bg-[#242730] border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#C2A475]" aria-hidden="true" />
              Voltar ao menu principal
            </button>

            <button
              type="button"
              data-testid="pause-exit-game-btn"
              onClick={() => handleRequestLeave('exit_game')}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm text-[#C7B79F] hover:text-[#F5E6CE] bg-transparent hover:bg-[#2A1C1F]/65 border border-[#B17D43]/18 hover:border-[#8E4B52]/55 rounded-sm transition-colors cursor-pointer"
            >
              <Power className="w-4 h-4 text-[#B6897E]" aria-hidden="true" />
              Sair do jogo
            </button>
          </nav>
        )}

        {/* Discreet Collapsible Secondary Tools (Preserves Sandbox Map, Replay Prologue, Restart Scene, Aid) */}
        <div className="mt-5 pt-3.5 border-t border-[#B17D43]/18">
          <button
            type="button"
            data-testid="pause-toggle-extras-btn"
            aria-expanded={extrasOpen}
            onClick={() => {
              cafeAudio.playUiTick();
              setExtrasOpen((v) => !v);
            }}
            className="w-full flex items-center justify-between text-[11px] tracking-[0.18em] uppercase text-[#A99B88] hover:text-[#E0CCAC] transition-colors cursor-pointer"
          >
            <span>Mais da travessia</span>
            {extrasOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {extrasOpen && (
            <div className="mt-3 space-y-2">
              {isSandbox && onExitSandbox && (
                <button
                  type="button"
                  data-testid="pause-exit-sandbox-btn"
                  onClick={onExitSandbox}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-[#E0CCAC] bg-[#253D48]/60 hover:bg-[#253D48] border border-[#D8B579]/45 rounded-sm cursor-pointer"
                >
                  <span>Voltar à Campanha Salva</span>
                  <span className="text-[#D8B579]">Restaurar</span>
                </button>
              )}

              <button
                type="button"
                data-testid="open-test-map-btn"
                onClick={onOpenPortalMap}
                className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#1B1D23] hover:bg-[#242730] border border-[#B17D43]/20 rounded-sm cursor-pointer"
              >
                <span>Revisitar Xícara / Mapa de Portais</span>
                <span className="text-[#D8B579]">Abrir</span>
              </button>

              <button
                type="button"
                data-testid="toggle-companion-aid-btn"
                onClick={onToggleCompanionAid}
                className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#1B1D23] hover:bg-[#242730] border border-[#B17D43]/20 rounded-sm cursor-pointer"
              >
                <span>Auxílio de Cena (Referência)</span>
                <span className="text-[#D8B579]">{showCompanionAid ? 'Visível' : 'Oculto'}</span>
              </button>

              {onReplayPrologue && (
                <button
                  type="button"
                  data-testid="pause-replay-prologue-btn"
                  onClick={onReplayPrologue}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#1B1D23] hover:bg-[#242730] border border-[#B17D43]/20 rounded-sm cursor-pointer"
                >
                  <span>Prólogo da Nigredo</span>
                  <span className="text-[#D8B579]">Rever</span>
                </button>
              )}

              {canRestartScene && (
                <button
                  type="button"
                  data-testid="pause-restart-scene-btn"
                  onClick={onRestartCurrentScene}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#1B1D23] hover:bg-[#242730] border border-[#B17D43]/20 rounded-sm cursor-pointer"
                  title={`Reinicia apenas ${activeEpisodeLabel} sem apagar sua campanha`}
                >
                  <span>Reiniciar Cena Atual</span>
                  <span className="text-[#C7B69B]">Recomeçar cena</span>
                </button>
              )}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-[#8E8170]">
          Esc retoma a cena sem perder o momento atual.
        </p>
      </div>
    </div>
  );
};
