import React from 'react';

interface PauseModalProps {
  muted: boolean;
  largeText: boolean;
  showCompanionAid: boolean;
  journalCount: number;
  drinksCount: number;
  onResume: () => void;
  onToggleMute: () => void;
  onToggleLargeText: () => void;
  onToggleCompanionAid: () => void;
  onOpenPortalMap: () => void;
  onRestartNight: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  largeText,
  showCompanionAid,
  journalCount,
  drinksCount,
  onResume,
  onToggleMute,
  onToggleLargeText,
  onToggleCompanionAid,
  onOpenPortalMap,
  onRestartNight,
  onReturnTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pausa da Cafeteria"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070504]/82"
    >
      <div className="w-full max-w-md bg-[#170f0a] border border-[#c8964e]/45 rounded-sm p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
        <h2 className="font-display text-3xl font-semibold text-[#f3e6ce]">
          Pausa na Noite
        </h2>
        <p className="mt-1.5 text-sm text-[#bfa98a]">
          Sua mesa, suas marcas de café e seu caderno permanecem guardados.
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

        {/* Optional Development & Testing Tools */}
        <div className="mt-5 pt-4 border-t border-[#c8964e]/22 space-y-2">
          <p className="text-[11px] tracking-widest uppercase text-[#a89479]">
            Auxílio Opcional e Ferramentas de Teste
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
            <span>Mapa Completo das Xícaras (001–036 · Testes)</span>
            <span className="text-[#d49b4b]">Abrir</span>
          </button>
        </div>

        {/* Main Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
          >
            Retomar
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestartNight}
              className="py-2 text-xs text-[#e5d7be] bg-[#22160e] hover:bg-[#312015] border border-[#c8964e]/30 rounded-sm cursor-pointer"
            >
              Reiniciar Noite
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2 text-xs text-[#e5d7be] bg-[#22160e] hover:bg-[#312015] border border-[#c8964e]/30 rounded-sm cursor-pointer"
            >
              Voltar ao Título
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
