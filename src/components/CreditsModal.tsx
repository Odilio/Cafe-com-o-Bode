import React from 'react';
import { X } from 'lucide-react';
import { cafeAudio } from '../game/audio';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Créditos de Café com o Bode — Nigredo"
      data-testid="credits-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B0C10]/88 backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cafeAudio.playUiTick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl max-h-[86vh] flex flex-col bg-[#15161B] border border-[#B17D43]/40 rounded-[3px] shadow-[0_30px_84px_rgba(0,0,0,0.96)] text-[#E6D7BE] overflow-hidden">
        <header className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-[#B17D43]/24 bg-[#111217]">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B9A487]">
              Edição Interativa
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F2E5CE] leading-tight">
              Créditos
            </h2>
          </div>

          <button
            type="button"
            data-testid="credits-close-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            aria-label="Fechar créditos"
            className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll px-7 py-6 space-y-6 text-center">
          <div className="space-y-1.5">
            <h3 className="font-display text-3xl text-[#F5EAD5] tracking-[0.03em]">
              Café com o Bode
            </h3>
            <p className="font-display italic text-lg text-[#D8B579]">
              A Cafeteria do Limiar · Nigredo
            </p>
            <p className="pt-2 text-xs text-[#B3A48E] italic">
              “O café é a hospitalidade. A mesa é o instrumento. A magia é a relação.”
            </p>
          </div>

          <div className="h-px w-28 mx-auto bg-gradient-to-r from-transparent via-[#B17D43]/55 to-transparent" />

          <div className="space-y-4 text-sm text-[#DDD0BA] leading-relaxed">
            <div>
              <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#B9A487]">
                Obra Literária e Universo
              </p>
              <p className="mt-1 font-display text-lg text-[#F1E4CD]">
                Café com o Bode — Livro I: Nigredo
              </p>
              <p className="text-xs text-[#A89A85]">
                Arquitetura das oitenta e cinco xícaras, cinco rupturas e o Gole de Silêncio
              </p>
            </div>

            <div>
              <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#B9A487]">
                Direção Visual e Encenação
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#DED1BC]">
                Chiaroscuro da Cafeteria do Limiar, Mesa Viva tátil, sete poses do anfitrião e
                ilustrações pictóricas do Prólogo e das primeiras manhãs
              </p>
            </div>

            <div>
              <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#B9A487]">
                Paisagem Sonora e Música Contextual
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#DED1BC]">
                Motivo gótico em Ré dórico, chuva filtrada por recinto, sonoridade orgânica de
                leitura e gravações vocais da décima xícara
              </p>
            </div>

            <div>
              <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#B9A487]">
                O Último Gole e Caderno do Porão
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#DED1BC]">
                Escrita livre, traço a tinta, dobras de papel, selos de cera e memória estritamente
                local preservada no seu computador
              </p>
            </div>
          </div>
        </div>

        <footer className="shrink-0 flex items-center justify-center px-6 py-3.5 border-t border-[#B17D43]/22 bg-[#111217]">
          <button
            type="button"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            className="px-6 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
          >
            Voltar
          </button>
        </footer>
      </div>
    </div>
  );
};
