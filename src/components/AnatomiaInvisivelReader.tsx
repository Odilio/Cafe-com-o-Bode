import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlignJustify, ArrowUp, BookOpen, Check, Pause, Type, Volume2, VolumeX, X } from 'lucide-react';
import { cafeAudio } from '../game/audio';
import { AnatomiaUnveilingSpec } from '../game/anatomiaInvisivel';

/**
 * Contemplative Continuous Reader for "A Anatomia do Invisível" (§14 / Bloco G #27).
 *
 * - Strictly continuous literary reading: zero dialogue choices, zero quizzes, zero commentary.
 * - Calm nocturnal surface, adjustable typography & line spacing, persistent scroll resumption.
 * - Supports integral pause and centralized spoken narration through `cafeAudio.speakNarration`.
 * - Displays official registered manuscript paragraphs verbatim in O Bode's continuous voice.
 */

export type ReaderFontScale = 'normal' | 'comfortable' | 'large';
export type ReaderLineSpacing = 'normal' | 'relaxed';

interface AnatomiaInvisivelReaderProps {
  unveiling: AnatomiaUnveilingSpec;
  paused?: boolean;
  muted?: boolean;
  isAlreadyRead?: boolean;
  initialScrollRatio?: number;
  fontScale?: ReaderFontScale;
  lineSpacing?: ReaderLineSpacing;
  returnLabel?: string;
  onSaveScrollRatio?: (unveilingId: string, ratio: number) => void;
  onChangeReaderPrefs?: (prefs: {
    readerFontScale?: ReaderFontScale;
    readerLineSpacing?: ReaderLineSpacing;
  }) => void;
  onMarkRead?: (unveilingId: string) => void;
  onOpenPause?: () => void;
  onClose: () => void;
}

const FONT_SCALE_ORDER: readonly ReaderFontScale[] = ['normal', 'comfortable', 'large'];
const FONT_SCALE_LABELS: Record<ReaderFontScale, string> = {
  normal: 'A',
  comfortable: 'A+',
  large: 'A++',
};
const FONT_SCALE_CLASSES: Record<ReaderFontScale, string> = {
  normal: 'text-[15.5px] sm:text-[17px]',
  comfortable: 'text-[17.5px] sm:text-[19px]',
  large: 'text-[19.5px] sm:text-[21.5px]',
};
const LINE_SPACING_CLASSES: Record<ReaderLineSpacing, string> = {
  normal: 'leading-[1.74]',
  relaxed: 'leading-[1.98]',
};

export const AnatomiaInvisivelReader: React.FC<AnatomiaInvisivelReaderProps> = ({
  unveiling,
  paused = false,
  muted = false,
  isAlreadyRead = false,
  initialScrollRatio = 0,
  fontScale,
  lineSpacing,
  returnLabel = 'Voltar',
  onSaveScrollRatio,
  onChangeReaderPrefs,
  onMarkRead,
  onOpenPause,
  onClose,
}) => {
  const [narrationOn, setNarrationOn] = useState<boolean>(false);
  const [localFontScale, setLocalFontScale] = useState<ReaderFontScale>(fontScale ?? 'comfortable');
  const [localLineSpacing, setLocalLineSpacing] = useState<ReaderLineSpacing>(
    lineSpacing ?? 'relaxed'
  );
  const [resumedFromSaved, setResumedFromSaved] = useState<boolean>(false);
  const [scrollRatio, setScrollRatio] = useState<number>(initialScrollRatio);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const latestRatioRef = useRef<number>(initialScrollRatio);
  const saveTimerRef = useRef<number | null>(null);
  const restoredForIdRef = useRef<string | null>(null);

  const activeFontScale = fontScale ?? localFontScale;
  const activeLineSpacing = lineSpacing ?? localLineSpacing;

  const paragraphs = unveiling.manuscriptParagraphs;
  const blocks =
    unveiling.manuscriptBlocks && unveiling.manuscriptBlocks.length > 0
      ? unveiling.manuscriptBlocks
      : paragraphs && paragraphs.length > 0
        ? paragraphs.map((text) => ({ kind: 'paragraph' as const, text }))
        : null;
  const hasManuscript = Boolean(paragraphs && paragraphs.length > 0 && blocks);

  // Restore saved reading position strictly ONCE when opening a chapter (never re-trigger during active scroll)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !hasManuscript) return;
    if (restoredForIdRef.current === unveiling.id) return;
    restoredForIdRef.current = unveiling.id;
    latestRatioRef.current = initialScrollRatio;
    setScrollRatio(initialScrollRatio);
    if (initialScrollRatio > 0.04) {
      const raf = window.requestAnimationFrame(() => {
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        if (maxScroll > 20) {
          el.scrollTop = Math.round(maxScroll * Math.min(0.98, initialScrollRatio));
          setResumedFromSaved(true);
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
    el.scrollTop = 0;
    setResumedFromSaved(false);
    return undefined;
  }, [unveiling.id, hasManuscript, initialScrollRatio]);

  // Flush reading progress on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      onSaveScrollRatio?.(unveiling.id, latestRatioRef.current);
    };
  }, [unveiling.id, onSaveScrollRatio]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    latestRatioRef.current = ratio;
    setScrollRatio(ratio);
    if (ratio < 0.02 && resumedFromSaved) {
      setResumedFromSaved(false);
    }
    if (onSaveScrollRatio) {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        onSaveScrollRatio(unveiling.id, latestRatioRef.current);
      }, 280);
    }
  }, [unveiling.id, onSaveScrollRatio, resumedFromSaved]);

  const handleCycleFontScale = () => {
    const idx = FONT_SCALE_ORDER.indexOf(activeFontScale);
    const next = FONT_SCALE_ORDER[(idx + 1) % FONT_SCALE_ORDER.length];
    setLocalFontScale(next);
    onChangeReaderPrefs?.({ readerFontScale: next });
    cafeAudio.playUiTick();
  };

  const handleToggleLineSpacing = () => {
    const next: ReaderLineSpacing = activeLineSpacing === 'relaxed' ? 'normal' : 'relaxed';
    setLocalLineSpacing(next);
    onChangeReaderPrefs?.({ readerLineSpacing: next });
    cafeAudio.playUiTick();
  };

  const handleScrollToTop = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    latestRatioRef.current = 0;
    setScrollRatio(0);
    setResumedFromSaved(false);
    onSaveScrollRatio?.(unveiling.id, 0);
  };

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

  const handleCloseReader = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    onSaveScrollRatio?.(unveiling.id, latestRatioRef.current);
    cafeAudio.stopNarration();
    cafeAudio.playNotebookClose();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`A Anatomia do Invisível — ${unveiling.title}`}
      data-testid="anatomia-reader-modal"
      data-font-scale={activeFontScale}
      data-line-spacing={activeLineSpacing}
      className="fixed inset-0 z-[58] flex items-center justify-center p-2.5 sm:p-6 bg-[#08080B]/96"
    >
      <article className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#121115] border border-[#B17D43]/34 rounded-[3px] shadow-[0_32px_96px_rgba(0,0,0,0.97)] text-[#E8DAC2] overflow-hidden">
        {/* Top quiet literary bar */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-7 py-3.5 border-b border-[#B17D43]/20 bg-[#0E0E12]">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#B9A487] truncate">
              A Anatomia do Invisível · {unveiling.phaseLabel}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F4E7CF] truncate">
              {unveiling.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {hasManuscript && (
              <>
                <button
                  type="button"
                  data-testid="anatomia-font-size-btn"
                  onClick={handleCycleFontScale}
                  title="Ajustar tamanho da fonte"
                  aria-label={`Tamanho da fonte: ${activeFontScale}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#DFCFAF] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/24 rounded-sm cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                  <span>{FONT_SCALE_LABELS[activeFontScale]}</span>
                </button>
                <button
                  type="button"
                  data-testid="anatomia-line-spacing-btn"
                  onClick={handleToggleLineSpacing}
                  title="Alternar espaçamento entre linhas"
                  aria-label={`Espaçamento: ${activeLineSpacing === 'relaxed' ? 'amplo' : 'padrão'}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#DFCFAF] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/24 rounded-sm cursor-pointer"
                >
                  <AlignJustify className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {activeLineSpacing === 'relaxed' ? 'Respiro amplo' : 'Respiro compacto'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="anatomia-narration-btn"
                  onClick={() => setNarrationOn((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs text-[#E4D5BC] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/26 rounded-sm cursor-pointer"
                >
                  {narrationOn ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                      <span className="hidden sm:inline">Silenciar</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                      <span className="hidden sm:inline">Ouvir</span>
                    </>
                  )}
                </button>
              </>
            )}
            {onOpenPause && (
              <button
                type="button"
                onClick={onOpenPause}
                aria-label="Pausar leitura (Esc)"
                className="w-8 h-8 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              data-testid="anatomia-close-btn"
              onClick={handleCloseReader}
              aria-label="Fechar leitura"
              className="w-8 h-8 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Quiet hairline reading progress bar */}
        {hasManuscript && (
          <div className="shrink-0 h-[2px] w-full bg-[#1C1B21]" aria-hidden="true">
            <div
              className="h-full bg-[#B17D43]/65 transition-[width] duration-150"
              style={{ width: `${Math.round(scrollRatio * 100)}%` }}
            />
          </div>
        )}

        {/* Resumed reading notice if reopening mid-text */}
        {resumedFromSaved && hasManuscript && (
          <div
            data-testid="anatomia-resumed-banner"
            className="shrink-0 flex items-center justify-between gap-3 px-6 py-2 bg-[#16151B] border-b border-[#B17D43]/16 text-[11px] text-[#C8B596]"
          >
            <span>Leitura retomada de onde você parou.</span>
            <button
              type="button"
              data-testid="anatomia-scroll-top-btn"
              onClick={handleScrollToTop}
              className="inline-flex items-center gap-1 text-[#E3C184] hover:text-[#F4E1B8] cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" aria-hidden="true" />
              Voltar ao início
            </button>
          </div>
        )}

        {/* Continuous literary body */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          data-testid="anatomia-scroll-container"
          className="min-h-0 flex-1 overflow-y-auto nigredo-scroll px-6 sm:px-16 py-10 sm:py-14 bg-[#121115]"
        >
          {hasManuscript && blocks ? (
            <div
              data-testid="anatomia-manuscript-body"
              className={`mx-auto max-w-[54ch] space-y-6 font-serif-editorial ${FONT_SCALE_CLASSES[activeFontScale]} ${LINE_SPACING_CLASSES[activeLineSpacing]} text-[#EFE3CE]`}
            >
              <div className="pb-8 text-center space-y-2.5 border-b border-[#B17D43]/16">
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

              <div className="pt-3 pb-6 space-y-5">
                {blocks.map((block, idx) => {
                  if (block.kind === 'separator') {
                    return (
                      <p
                        key={idx}
                        aria-hidden="true"
                        className="py-4 text-center text-sm tracking-[0.65em] text-[#B8986A]/70 select-none"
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
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#B17D43]/18 bg-[#0E0E12]">
          <span className="text-[11px] text-[#9E907C]">
            {isAlreadyRead
              ? 'Leitura conservada no Caderno · você pode reler quando quiser'
              : 'Leitura contínua · sua posição é guardada automaticamente'}
          </span>
          <div className="flex items-center gap-2">
            {scrollRatio > 0.15 && hasManuscript && (
              <button
                type="button"
                onClick={handleScrollToTop}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#C7B497] hover:text-[#F4E7CF] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/22 rounded-sm cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                Início
              </button>
            )}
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
              onClick={handleCloseReader}
              className="px-4 py-1.5 text-xs text-[#E0CCAC] bg-[#21232B] hover:bg-[#2A2D37] border border-[#B17D43]/30 rounded-sm cursor-pointer"
            >
              {returnLabel}
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
};

