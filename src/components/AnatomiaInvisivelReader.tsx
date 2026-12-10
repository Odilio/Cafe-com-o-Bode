import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Pause, Volume2, VolumeX, X } from 'lucide-react';
import { cafeAudio } from '../game/audio';
import { AnatomiaUnveilingSpec } from '../game/anatomiaInvisivel';

/**
 * Contemplative Continuous Reader for "A Anatomia do Invisível" (§14).
 *
 * - Strictly continuous literary reading: zero dialogue choices, zero quizzes, zero exercises.
 * - Supports integral pause and centralized spoken narration through `cafeAudio.speakNarration`.
 * - Never invents pseudo-authorial manuscript prose; displays official registered manuscript
 *   paragraphs verbatim or transparent structural manuscript-slot status.
 */

interface AnatomiaInvisivelReaderProps {
  unveiling: AnatomiaUnveilingSpec;
  paused?: boolean;
  muted?: boolean;
  isAlreadyRead?: boolean;
  onMarkRead?: (unveilingId: string) => void;
  onOpenPause?: () => void;
  onClose: () => void;
}

export const AnatomiaInvisivelReader: React.FC<AnatomiaInvisivelReaderProps> = ({
  unveiling,
  paused = false,
  muted = false,
  isAlreadyRead = false,
  onMarkRead,
  onOpenPause,
  onClose,
}) => {
  const [narrationOn, setNarrationOn] = useState<boolean>(false);

  const paragraphs = unveiling.manuscriptParagraphs;
  const blocks =
    unveiling.manuscriptBlocks && unveiling.manuscriptBlocks.length > 0
      ? unveiling.manuscriptBlocks
      : paragraphs && paragraphs.length > 0
        ? paragraphs.map((text) => ({ kind: 'paragraph' as const, text }))
        : null;
  const hasManuscript = Boolean(paragraphs && paragraphs.length > 0 && blocks);

  useEffect(() => {
    cafeAudio.stopNarration();
    if (paused || !narrationOn || muted || !hasManuscript || !paragraphs) return;
    const spokenLead = unveiling.subtitle
      ? `${unveiling.title}. ${unveiling.subtitle}.`
      : `${unveiling.title}.`;
    cafeAudio.speakNarration(`${spokenLead} ${paragraphs.join(' ')}`, {
      lang: 'pt-BR',
      rate: 0.86,
      pitch: 0.85,
      onEnd: () => setNarrationOn(false),
    });
    return () => {
      cafeAudio.stopNarration();
    };
  }, [paused, narrationOn, muted, hasManuscript, paragraphs, unveiling.title, unveiling.subtitle]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`A Anatomia do Invisível — ${unveiling.title}`}
      data-testid="anatomia-reader-modal"
      className="fixed inset-0 z-[58] flex items-center justify-center p-3 sm:p-6 bg-[#090A0D]/94"
    >
      <article className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#141317] border border-[#B17D43]/40 rounded-[3px] shadow-[0_32px_90px_rgba(0,0,0,0.96)] text-[#E8DAC2] overflow-hidden">
        {/* Top quiet literary bar */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-b border-[#B17D43]/22 bg-[#101014]">
          <div className="min-w-0">
            <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#B9A487]">
              A Anatomia do Invisível · {unveiling.phaseLabel}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4E7CF] truncate">
              {unveiling.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasManuscript && (
              <button
                type="button"
                data-testid="anatomia-narration-btn"
                onClick={() => setNarrationOn((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E4D5BC] bg-[#1E1F26] hover:bg-[#272933] border border-[#B17D43]/28 rounded-sm cursor-pointer"
              >
                {narrationOn ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                    Silenciar leitura
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                    Ouvir narração
                  </>
                )}
              </button>
            )}
            {onOpenPause && (
              <button
                type="button"
                onClick={onOpenPause}
                aria-label="Pausar leitura (Esc)"
                className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              data-testid="anatomia-close-btn"
              onClick={() => {
                cafeAudio.stopNarration();
                cafeAudio.playNotebookClose();
                onClose();
              }}
              aria-label="Fechar leitura"
              className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Continuous literary body */}
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll px-7 sm:px-14 py-9 sm:py-11">
          {hasManuscript && blocks ? (
            <div
              data-testid="anatomia-manuscript-body"
              className="mx-auto max-w-[56ch] space-y-5 font-serif-editorial text-[16.5px] sm:text-[18px] leading-[1.88] text-[#EFE3CE]"
            >
              <div className="pb-6 text-center space-y-2 border-b border-[#B17D43]/16">
                <p className="text-[10px] uppercase tracking-[0.26em] text-[#B8986A]">
                  Café com o Bode · Nigredo
                </p>
                <p className="text-[12px] tracking-[0.06em] text-[#B9A487]">
                  A Anatomia do Invisível
                </p>
                <h3 className="pt-1 font-display text-3xl sm:text-4xl font-semibold text-[#F6E9D1]">
                  {unveiling.title}
                </h3>
                {unveiling.subtitle && (
                  <p
                    data-testid="anatomia-manuscript-subtitle"
                    className="pt-1 font-serif-editorial italic text-base sm:text-lg text-[#D5BE9A]"
                  >
                    {unveiling.subtitle}
                  </p>
                )}
              </div>

              <div className="pt-2 space-y-5">
                {blocks.map((block, idx) => {
                  if (block.kind === 'separator') {
                    return (
                      <p
                        key={idx}
                        aria-hidden="true"
                        className="py-3 text-center text-sm tracking-[0.65em] text-[#B8986A]/75 select-none"
                      >
                        ···
                      </p>
                    );
                  }
                  if (block.kind === 'italic') {
                    return (
                      <p key={idx} className="italic text-[#DFCEB2]">
                        {block.text}
                      </p>
                    );
                  }
                  return <p key={idx}>{block.text}</p>;
                })}
              </div>
            </div>
          ) : (
            <div
              data-testid="anatomia-awaiting-manuscript"
              className="py-10 text-center space-y-4 max-w-lg mx-auto"
            >
              <BookOpen className="w-8 h-8 mx-auto text-[#D8B579]/75" aria-hidden="true" />
              <p className="font-display italic text-xl text-[#F2E4CB]">
                Desvelamento {unveiling.romanIndex} de 22 —{' '}
                {unveiling.title.replace(/^[IVX]+\s*—\s*/, '')}
              </p>
              <p className="text-sm text-[#CFC0A8] leading-relaxed">
                Este espaço autoral está reservado exclusivamente para o manuscrito oficial de{' '}
                <span className="text-[#F0DFBE]">{unveiling.title}</span>. Nenhum texto inventado foi
                inserido neste capítulo: assim que o manuscrito autoral for incorporado ao registro da
                obra, a leitura contínua e a narração integral aparecerão aqui sem alterações.
              </p>
              <p className="text-xs text-[#9E907C]">{unveiling.thresholdNote}</p>
            </div>
          )}
        </div>

        {/* Quiet footer */}
        <footer className="shrink-0 flex items-center justify-between gap-3 px-6 py-3.5 border-t border-[#B17D43]/20 bg-[#101014]">
          <span className="text-[11px] text-[#9E907C]">
            Leitura autoral contínua · sem perguntas ou escolhas
          </span>
          <div className="flex items-center gap-2">
            {onMarkRead && !isAlreadyRead && (
              <button
                type="button"
                data-testid="anatomia-mark-read-btn"
                onClick={() => {
                  cafeAudio.playPaperFold();
                  onMarkRead(unveiling.id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Concluir leitura
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                cafeAudio.stopNarration();
                cafeAudio.playNotebookClose();
                onClose();
              }}
              className="px-4 py-1.5 text-xs text-[#E0CCAC] bg-[#21232B] hover:bg-[#2A2D37] border border-[#B17D43]/30 rounded-sm cursor-pointer"
            >
              Voltar ao Caderno
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
};
