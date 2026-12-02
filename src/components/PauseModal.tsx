import React, { useState } from 'react';

interface PauseModalProps {
  muted: boolean;
  largeText: boolean;
  showCompanionAid: boolean;
  journalCount: number;
  drinksCount: number;
  activeEpisodeLabel: string;
  isSandbox: boolean;
  onResume: () => void;
  onToggleMute: () => void;
  onToggleLargeText: () => void;
  onToggleCompanionAid: () => void;
  onOpenPortalMap: () => void;
  onRestartCurrentScene: () => void;
  onEndNight: () => void;
  onStartNewGame: () => void;
  onExitSandbox?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  largeText,
  showCompanionAid,
  journalCount,
  drinksCount,
  activeEpisodeLabel,
  isSandbox,
  onResume,
  onToggleMute,
  onToggleLargeText,
  onToggleCompanionAid,
  onOpenPortalMap,
  onRestartCurrentScene,
  onEndNight,
  onStartNewGame,
  onExitSandbox,
}) => {
  const [confirmNewGame, setConfirmNewGame] = useState<boolean>(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pausa da Cafeteria"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070504]/82"
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto nigredo-scroll bg-[#170f0a] border border-[#c8964e]/45 rounded-sm p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
        <h2 className="font-display text-3xl font-semibold text-[#f3e6ce]">
          Pausa na Noite
        </h2>
        <p className="mt-1.5 text-sm text-[#bfa98a]">
          {isSandbox
            ? 'Você está em modo de revisita isolada. Sua campanha salva permanece intacta.'
            : 'Sua mesa, suas marcas de café e seu caderno permanecem guardados.'}
        </p>

        {/* Quiet Night Memory Summary */}
        <div className="mt-5 grid grid-cols-2 gap-3 py-3 border-y border-[#c8964e]/25">
          <div>
            <p className="text-xs text-[#a89479]">Registros no Caderno</p>
            <p className="font-display text-2xl text-[#e6b96e] tabular-nums">{journalCount}</p>
          </div>
          <div>
            <p className="text-xs text-[#a89479]">Cafés Preparados</p>
            <p className="font-display text-2xl text-[#e6b96e] tabular-nums">{drinksCount}</p>
          </div>
        </div>

        {/* Accessibility & Audio Toggles */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-[#eee0c7] bg-[#22160e] hover:bg-[#2f1e14] border border-[#c8964e]/30 rounded-sm cursor-pointer"
          >
            <span>Som Ambiente e Matéria</span>
            <span className="text-xs text-[#d49b4b]">{muted ? 'Silenciado' : 'Ativo'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-[#eee0c7] bg-[#22160e] hover:bg-[#2f1e14] border border-[#c8964e]/30 rounded-sm cursor-pointer"
          >
            <span>Tamanho do Texto</span>
            <span className="text-xs text-[#d49b4b]">{largeText ? 'Ampliado' : 'Padrão'}</span>
          </button>
        </div>

        {/* Optional Aid & Revisit Sandbox */}
        <div className="mt-5 pt-4 border-t border-[#c8964e]/22 space-y-2">
          <p className="text-[11px] tracking-widest uppercase text-[#a89479]">
            Auxílio Opcional e Revisita (Sandbox)
          </p>
          <button
            type="button"
            data-testid="toggle-companion-aid-btn"
            onClick={onToggleCompanionAid}
            className="w-full flex items-center justify-between px-4 py-2 text-xs text-[#e5d7be] bg-[#1d130c] hover:bg-[#2a1c12] border border-[#c8964e]/28 rounded-sm cursor-pointer"
          >
            <span>Auxílio de Cena (Painel de Referência)</span>
            <span className="text-[#d49b4b]">{showCompanionAid ? 'Visível' : 'Oculto'}</span>
          </button>
          <button
            type="button"
            data-testid="open-test-map-btn"
            onClick={onOpenPortalMap}
            className="w-full flex items-center justify-between px-4 py-2 text-xs text-[#e5d7be] bg-[#1d130c] hover:bg-[#2a1c12] border border-[#c8964e]/28 rounded-sm cursor-pointer"
          >
            <span>Revisitar Xícara / Mapa de Testes</span>
            <span className="text-[#d49b4b]">Abrir Sandbox</span>
          </button>
          {isSandbox && onExitSandbox && (
            <button
              type="button"
              data-testid="pause-exit-sandbox-btn"
              onClick={onExitSandbox}
              className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-[#f4e4c4] bg-[#2c1d12] hover:bg-[#3a2617] border border-[#d49b4b]/55 rounded-sm cursor-pointer"
            >
              <span>Voltar à Campanha Salva</span>
              <span className="text-[#e6b96e]">Restaurar</span>
            </button>
          )}
        </div>

        {/* Clearly Separated Session Controls */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="pause-resume-btn"
            onClick={onResume}
            className="w-full py-2.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
          >
            Retomar
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="pause-restart-scene-btn"
              onClick={onRestartCurrentScene}
              className="py-2 px-2 text-xs text-[#e5d7be] bg-[#22160e] hover:bg-[#312015] border border-[#c8964e]/30 rounded-sm cursor-pointer"
              title={`Reinicia apenas ${activeEpisodeLabel} sem apagar sua campanha`}
            >
              Reiniciar Cena Atual
            </button>
            <button
              type="button"
              data-testid="pause-end-night-btn"
              onClick={onEndNight}
              className="py-2 px-2 text-xs text-[#e5d7be] bg-[#22160e] hover:bg-[#312015] border border-[#c8964e]/30 rounded-sm cursor-pointer"
              title="Salva a noite atual e retorna à tela inicial"
            >
              Encerrar Noite
            </button>
          </div>

          <div className="pt-2 border-t border-[#c8964e]/20">
            {!confirmNewGame ? (
              <button
                type="button"
                data-testid="pause-new-game-btn"
                onClick={() => setConfirmNewGame(true)}
                className="w-full py-2 text-xs text-[#c7a98a] hover:text-[#f2dfc0] bg-transparent hover:bg-[#24160e] border border-[#c8964e]/22 rounded-sm cursor-pointer transition-colors"
              >
                Começar Novo Jogo…
              </button>
            ) : (
              <div
                data-testid="pause-new-game-confirm"
                className="p-3 bg-[#21120c] border border-[#b96b45]/60 rounded-sm space-y-2.5"
              >
                <p className="text-xs text-[#f0d8be] leading-relaxed">
                  Isso apaga os vestígios e anotações salvos desta noite e retorna à rua chuvosa da
                  Xícara 001. Deseja prosseguir?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="pause-new-game-confirm-btn"
                    onClick={() => {
                      setConfirmNewGame(false);
                      onStartNewGame();
                    }}
                    className="py-1.5 text-xs font-medium text-[#170c08] bg-[#d48b4b] hover:bg-[#e39f5e] rounded-sm cursor-pointer"
                  >
                    Confirmar Novo Jogo
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmNewGame(false)}
                    className="py-1.5 text-xs text-[#d6c3a5] bg-[#1a110b] hover:bg-[#271910] border border-[#c8964e]/30 rounded-sm cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
