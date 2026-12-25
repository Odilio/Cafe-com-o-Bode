import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlignJustify, ArrowUp, BookOpen, Check, Pause, Type, Volume2, VolumeX, X } from 'lucide-react';
import { cafeAudio } from '../game/audio';
import {
  AnatomiaUnveilingSpec,
  buildNarrationParagraphQueue,
  normalizeAnatomiaReadingAnchor,
  resolveNarrationResumeIndex,
  resolveStartingNarrationSegmentForBlock,
} from '../game/anatomiaInvisivel';
import type { AnatomiaReadingAnchor } from '../game/types';

/**
 * Contemplative Continuous Reader for "A Anatomia do Invisível" (§14 / Bloco VI Item 30).
 *
 * - Strictly continuous literary reading: zero dialogue choices, zero quizzes, zero commentary.
 * - Preserves the exact reading paragraph/block across reopening, font scale changes,
 *   line spacing changes, and window resizes via block-anchored position tracking.
 * - Supports real pause/resume narration (`speechSynthesis.pause()`/`resume()` when available,
 *   and paragraph-by-paragraph resume from the last started paragraph as deterministic fallback).
 * - Displays official authorial manuscript paragraphs verbatim without altering a single word.
 */

export type ReaderFontScale = 'normal' | 'comfortable' | 'large';
export type ReaderLineSpacing = 'normal' | 'relaxed';

interface AnatomiaInvisivelReaderProps {
  unveiling: AnatomiaUnveilingSpec;
  paused?: boolean;
  muted?: boolean;
  isAlreadyRead?: boolean;
  initialScrollRatio?: number;
  initialReadingAnchor?: AnatomiaReadingAnchor | null;
  fontScale?: ReaderFontScale;
  lineSpacing?: ReaderLineSpacing;
  returnLabel?: string;
  onSaveScrollRatio?: (unveilingId: string, ratio: number) => void;
  onSaveReadingAnchor?: (unveilingId: string, anchor: AnatomiaReadingAnchor) => void;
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
  initialReadingAnchor = null,
  fontScale,
  lineSpacing,
  returnLabel = 'Voltar',
  onSaveScrollRatio,
  onSaveReadingAnchor,
  onChangeReaderPrefs,
  onMarkRead,
  onOpenPause,
  onClose,
}) => {
  const paragraphs = unveiling.manuscriptParagraphs;
  const blocks = useMemo(
    () =>
      unveiling.manuscriptBlocks && unveiling.manuscriptBlocks.length > 0
        ? unveiling.manuscriptBlocks
        : paragraphs && paragraphs.length > 0
          ? paragraphs.map((text) => ({ kind: 'paragraph' as const, text }))
          : null,
    [unveiling.manuscriptBlocks, paragraphs]
  );
  const hasManuscript = Boolean(paragraphs && paragraphs.length > 0 && blocks && blocks.length > 0);
  const totalBlocks = blocks?.length ?? 0;

  const resolvedInitialAnchor = useMemo<AnatomiaReadingAnchor>(() => {
    if (initialReadingAnchor) {
      return normalizeAnatomiaReadingAnchor(initialReadingAnchor, totalBlocks || undefined);
    }
    const clamped = Number(
      Math.max(0, Math.min(1, Number.isFinite(initialScrollRatio) ? initialScrollRatio : 0)).toFixed(3)
    );
    const inferredBlock =
      totalBlocks > 1 && clamped > 0.01 ? Math.min(totalBlocks - 1, Math.round(clamped * (totalBlocks - 1))) : 0;
    return { blockIndex: inferredBlock, offsetRatio: 0, scrollRatio: clamped };
  }, [initialReadingAnchor, initialScrollRatio, totalBlocks]);

  const [narrationOn, setNarrationOn] = useState<boolean>(false);
  const [localFontScale, setLocalFontScale] = useState<ReaderFontScale>(fontScale ?? 'comfortable');
  const [localLineSpacing, setLocalLineSpacing] = useState<ReaderLineSpacing>(
    lineSpacing ?? 'relaxed'
  );
  const [resumedFromSaved, setResumedFromSaved] = useState<boolean>(false);
  const [scrollRatio, setScrollRatio] = useState<number>(resolvedInitialAnchor.scrollRatio);
  const [activeBlockIndex, setActiveBlockIndex] = useState<number>(resolvedInitialAnchor.blockIndex);
  const [activeOffsetRatio, setActiveOffsetRatio] = useState<number>(resolvedInitialAnchor.offsetRatio);
  const [narratingBlockIndex, setNarratingBlockIndex] = useState<number | null>(null);
  const [lastStartedSegment, setLastStartedSegment] = useState<number | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const blockElsRef = useRef<Record<number, HTMLElement | null>>({});
  const latestAnchorRef = useRef<AnatomiaReadingAnchor>(resolvedInitialAnchor);
  const saveTimerRef = useRef<number | null>(null);
  const restoredForIdRef = useRef<string | null>(null);
  const programmaticScrollLockUntilRef = useRef<number>(0);
  const lastObservedWidthRef = useRef<number>(0);

  // Narration playback refs (preserved across pause/resume so we never restart from 0 unintentionally)
  const lastStartedSegmentRef = useRef<number | null>(null);
  const nativeSpeechPausedRef = useRef<boolean>(false);
  const narrationRunTokenRef = useRef<number>(0);
  const narrationActiveRef = useRef<boolean>(false);

  const activeFontScale = fontScale ?? localFontScale;
  const activeLineSpacing = lineSpacing ?? localLineSpacing;

  const narrationQueue = useMemo(() => buildNarrationParagraphQueue(unveiling), [unveiling]);

  const persistAnchor = useCallback(
    (anchor: AnatomiaReadingAnchor) => {
      if (onSaveReadingAnchor) {
        onSaveReadingAnchor(unveiling.id, anchor);
      } else {
        onSaveScrollRatio?.(unveiling.id, anchor.scrollRatio);
      }
    },
    [unveiling.id, onSaveReadingAnchor, onSaveScrollRatio]
  );

  const applyAnchorToScroll = useCallback(
    (anchor: AnatomiaReadingAnchor) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      programmaticScrollLockUntilRef.current = performance.now() + 220;
      const targetEl = blockElsRef.current[anchor.blockIndex];
      if (targetEl && (anchor.blockIndex > 0 || anchor.offsetRatio > 0)) {
        const containerRect = container.getBoundingClientRect();
        const blockRect = targetEl.getBoundingClientRect();
        const blockTop = blockRect.top - containerRect.top + container.scrollTop;
        const desiredTop = Math.max(
          0,
          Math.round(blockTop + targetEl.offsetHeight * Math.max(0, Math.min(0.95, anchor.offsetRatio)) - 12)
        );
        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTop = Math.min(maxScroll, desiredTop);
        const nextRatio = maxScroll > 0 ? Number((container.scrollTop / maxScroll).toFixed(3)) : 0;
        latestAnchorRef.current = {
          blockIndex: anchor.blockIndex,
          offsetRatio: anchor.offsetRatio,
          scrollRatio: nextRatio,
        };
        setActiveBlockIndex(anchor.blockIndex);
        setActiveOffsetRatio(anchor.offsetRatio);
        setScrollRatio(nextRatio);
        return;
      }
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll > 20 && anchor.scrollRatio > 0.01) {
        container.scrollTop = Math.round(maxScroll * Math.min(0.98, anchor.scrollRatio));
      } else {
        container.scrollTop = 0;
      }
      latestAnchorRef.current = anchor;
      setActiveBlockIndex(anchor.blockIndex);
      setActiveOffsetRatio(anchor.offsetRatio);
      setScrollRatio(anchor.scrollRatio);
    },
    []
  );

  // Restore saved reading anchor strictly ONCE when opening a chapter
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !hasManuscript) return;
    if (restoredForIdRef.current === unveiling.id) return;
    restoredForIdRef.current = unveiling.id;
    lastObservedWidthRef.current = el.clientWidth;
    latestAnchorRef.current = resolvedInitialAnchor;
    setActiveBlockIndex(resolvedInitialAnchor.blockIndex);
    setActiveOffsetRatio(resolvedInitialAnchor.offsetRatio);
    setScrollRatio(resolvedInitialAnchor.scrollRatio);

    const hasSavedProgress =
      resolvedInitialAnchor.blockIndex > 0 ||
      resolvedInitialAnchor.offsetRatio > 0.04 ||
      resolvedInitialAnchor.scrollRatio > 0.04;

    if (hasSavedProgress) {
      const raf = window.requestAnimationFrame(() => {
        applyAnchorToScroll(resolvedInitialAnchor);
        setResumedFromSaved(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    el.scrollTop = 0;
    setResumedFromSaved(false);
    return undefined;
  }, [unveiling.id, hasManuscript, resolvedInitialAnchor, applyAnchorToScroll]);

  // Preserve the exact active block/paragraph when typography scale or line spacing changes
  useLayoutEffect(() => {
    if (!hasManuscript || restoredForIdRef.current !== unveiling.id) return;
    const anchor = latestAnchorRef.current;
    if (anchor.blockIndex <= 0 && anchor.offsetRatio <= 0.01 && anchor.scrollRatio <= 0.01) return;
    applyAnchorToScroll(anchor);
  }, [activeFontScale, activeLineSpacing, hasManuscript, unveiling.id, applyAnchorToScroll]);

  // Preserve the exact active block/paragraph when the viewport/container width changes
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !hasManuscript || typeof ResizeObserver === 'undefined') return;
    lastObservedWidthRef.current = container.clientWidth;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.round(entry.contentRect.width);
      if (Math.abs(nextWidth - lastObservedWidthRef.current) < 2) return;
      lastObservedWidthRef.current = nextWidth;
      const anchor = latestAnchorRef.current;
      if (anchor.blockIndex <= 0 && anchor.offsetRatio <= 0.01 && anchor.scrollRatio <= 0.01) return;
      applyAnchorToScroll(anchor);
      window.requestAnimationFrame(() => {
        applyAnchorToScroll(anchor);
      });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [hasManuscript, applyAnchorToScroll]);

  // Flush reading anchor on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      persistAnchor(latestAnchorRef.current);
    };
  }, [persistAnchor]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (performance.now() < programmaticScrollLockUntilRef.current) {
      return;
    }
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Number(Math.max(0, Math.min(1, el.scrollTop / maxScroll)).toFixed(3));

    // Identify the topmost visible manuscript block and intra-block offset
    let foundBlockIndex = 0;
    let foundOffsetRatio = 0;
    if (totalBlocks > 0) {
      const containerRect = el.getBoundingClientRect();
      const probeY = el.scrollTop + 20;
      for (let idx = 0; idx < totalBlocks; idx += 1) {
        const blockEl = blockElsRef.current[idx];
        if (!blockEl) continue;
        const rect = blockEl.getBoundingClientRect();
        const blockTop = rect.top - containerRect.top + el.scrollTop;
        const blockHeight = Math.max(1, blockEl.offsetHeight);
        const blockBottom = blockTop + blockHeight;
        if (blockBottom > probeY) {
          foundBlockIndex = idx;
          if (el.scrollTop > blockTop) {
            foundOffsetRatio = Number(
              Math.max(0, Math.min(0.95, (el.scrollTop - blockTop) / blockHeight)).toFixed(3)
            );
          } else {
            foundOffsetRatio = 0;
          }
          break;
        }
        foundBlockIndex = idx;
        foundOffsetRatio = 0;
      }
    }

    const nextAnchor: AnatomiaReadingAnchor = {
      blockIndex: foundBlockIndex,
      offsetRatio: foundOffsetRatio,
      scrollRatio: ratio,
    };
    latestAnchorRef.current = nextAnchor;
    setActiveBlockIndex(foundBlockIndex);
    setActiveOffsetRatio(foundOffsetRatio);
    setScrollRatio(ratio);

    if (ratio < 0.02 && foundBlockIndex === 0 && resumedFromSaved) {
      setResumedFromSaved(false);
    }

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistAnchor(latestAnchorRef.current);
    }, 260);
  }, [totalBlocks, resumedFromSaved, persistAnchor]);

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
    programmaticScrollLockUntilRef.current = performance.now() + 260;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    const topAnchor: AnatomiaReadingAnchor = { blockIndex: 0, offsetRatio: 0, scrollRatio: 0 };
    latestAnchorRef.current = topAnchor;
    setActiveBlockIndex(0);
    setActiveOffsetRatio(0);
    setScrollRatio(0);
    setResumedFromSaved(false);
    // Reset narration start point only when explicitly returning to the beginning
    if (!narrationOn) {
      lastStartedSegmentRef.current = null;
      setLastStartedSegment(null);
      setNarratingBlockIndex(null);
    }
    persistAnchor(topAnchor);
  };

  // Paragraph-by-paragraph spoken narration with real pause/resume
  const speakSegmentAt = useCallback(
    (segmentIdx: number, runToken: number) => {
      if (narrationRunTokenRef.current !== runToken) return;
      if (segmentIdx < 0 || segmentIdx >= narrationQueue.length) {
        narrationActiveRef.current = false;
        setNarrationOn(false);
        lastStartedSegmentRef.current = null;
        setLastStartedSegment(null);
        setNarratingBlockIndex(null);
        return;
      }
      const segment = narrationQueue[segmentIdx];
      lastStartedSegmentRef.current = segmentIdx;
      setLastStartedSegment(segmentIdx);
      setNarratingBlockIndex(segment.blockIndex >= 0 ? segment.blockIndex : 0);
      nativeSpeechPausedRef.current = false;
      narrationActiveRef.current = true;

      const started = cafeAudio.speakNarration(segment.text, {
        lang: 'pt-BR',
        rate: 0.86,
        pitch: 0.85,
        onEnd: () => {
          if (narrationRunTokenRef.current !== runToken) return;
          const nextIdx = segmentIdx + 1;
          if (nextIdx < narrationQueue.length) {
            speakSegmentAt(nextIdx, runToken);
          } else {
            narrationActiveRef.current = false;
            setNarrationOn(false);
            lastStartedSegmentRef.current = null;
            setLastStartedSegment(null);
            setNarratingBlockIndex(null);
          }
        },
      });
      if (!started) {
        // Speech synthesis unavailable, muted, or blocked — never display a false active voice state (Item 25)
        // Preserve lastStartedSegmentRef so retrying later resumes cleanly without restarting the manuscript.
        narrationActiveRef.current = false;
        nativeSpeechPausedRef.current = false;
        setNarrationOn(false);
        setNarratingBlockIndex(null);
      }
    },
    [narrationQueue]
  );

  useEffect(() => {
    if (!hasManuscript || narrationQueue.length === 0) return;

    if (narrationOn && muted) {
      narrationRunTokenRef.current += 1;
      nativeSpeechPausedRef.current = false;
      narrationActiveRef.current = false;
      cafeAudio.stopNarration();
      setNarrationOn(false);
      setNarratingBlockIndex(null);
      return;
    }

    if (narrationOn && !paused && !muted) {
      // 1. Prefer native speechSynthesis.resume() when genuinely paused mid-paragraph
      if (nativeSpeechPausedRef.current && cafeAudio.resumeNarration()) {
        nativeSpeechPausedRef.current = false;
        narrationActiveRef.current = true;
        return;
      }
      // 2. Otherwise resume cleanly from the last started paragraph (never restarting at 0 mid-text)
      const nextToken = narrationRunTokenRef.current + 1;
      narrationRunTokenRef.current = nextToken;
      const startIndex =
        lastStartedSegmentRef.current !== null
          ? resolveNarrationResumeIndex(lastStartedSegmentRef.current, narrationQueue.length)
          : resolveStartingNarrationSegmentForBlock(narrationQueue, latestAnchorRef.current.blockIndex);
      speakSegmentAt(startIndex, nextToken);
      return;
    }

    // Pausing or silencing: try native pause when not muted; otherwise stop cleanly while keeping lastStartedSegmentRef
    if (narrationActiveRef.current) {
      if (!muted && (paused || !narrationOn)) {
        const didNativePause = cafeAudio.pauseNarration();
        if (didNativePause) {
          nativeSpeechPausedRef.current = true;
          return;
        }
      }
      narrationRunTokenRef.current += 1;
      nativeSpeechPausedRef.current = false;
      narrationActiveRef.current = false;
      cafeAudio.stopNarration();
    }
  }, [paused, narrationOn, muted, hasManuscript, narrationQueue, speakSegmentAt]);

  // Always stop narration cleanly on chapter switch or unmount
  useEffect(() => {
    return () => {
      narrationRunTokenRef.current += 1;
      nativeSpeechPausedRef.current = false;
      narrationActiveRef.current = false;
      cafeAudio.stopNarration();
    };
  }, [unveiling.id]);

  const handleCloseReader = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    persistAnchor(latestAnchorRef.current);
    narrationRunTokenRef.current += 1;
    nativeSpeechPausedRef.current = false;
    narrationActiveRef.current = false;
    cafeAudio.stopNarration();
    cafeAudio.playNotebookClose();
    onClose();
  };

  const hasPausedNarrationToResume = !narrationOn && lastStartedSegment !== null && lastStartedSegment > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`A Anatomia do Invisível — ${unveiling.title}`}
      data-testid="anatomia-reader-modal"
      data-font-scale={activeFontScale}
      data-line-spacing={activeLineSpacing}
      data-narrating-block-index={narratingBlockIndex !== null ? String(narratingBlockIndex) : ''}
      data-narration-segment-index={lastStartedSegment !== null ? String(lastStartedSegment) : ''}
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
                  data-narration-active={narrationOn ? 'true' : 'false'}
                  onClick={() => {
                    if (muted && !narrationOn) {
                      cafeAudio.playUiTick();
                      return;
                    }
                    setNarrationOn((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs text-[#E4D5BC] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/26 rounded-sm cursor-pointer"
                >
                  {narrationOn ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                      <span className="hidden sm:inline">Pausar voz</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                      <span className="hidden sm:inline">
                        {hasPausedNarrationToResume ? 'Retomar voz' : 'Ouvir'}
                      </span>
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
          data-active-block-index={String(activeBlockIndex)}
          data-active-offset-ratio={activeOffsetRatio.toFixed(3)}
          className="relative min-h-0 flex-1 overflow-y-auto nigredo-scroll px-6 sm:px-16 py-10 sm:py-14 bg-[#121115]"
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
                  const isCurrentlyNarrated = narrationOn && narratingBlockIndex === idx;
                  const registerRef = (node: HTMLParagraphElement | null) => {
                    blockElsRef.current[idx] = node;
                  };
                  if (block.kind === 'separator') {
                    return (
                      <p
                        key={idx}
                        ref={registerRef}
                        data-block-index={idx}
                        aria-hidden="true"
                        className="py-4 text-center text-sm tracking-[0.65em] text-[#B8986A]/70 select-none"
                      >
                        ···
                      </p>
                    );
                  }
                  if (block.kind === 'italic') {
                    return (
                      <p
                        key={idx}
                        ref={registerRef}
                        data-block-index={idx}
                        className={`italic text-[#DFCEB2] transition-colors duration-300 ${
                          isCurrentlyNarrated ? 'pl-3 border-l border-[#D8B579]/55 text-[#F6EAD5]' : ''
                        }`}
                      >
                        {block.text}
                      </p>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      ref={registerRef}
                      data-block-index={idx}
                      className={`transition-colors duration-300 ${
                        isCurrentlyNarrated ? 'pl-3 border-l border-[#D8B579]/55 text-[#F8EFE0]' : ''
                      }`}
                    >
                      {block.text}
                    </p>
                  );
                })}
              </div>

              {/* Part IX — Item 37: Discreet natural reading closure at the end of the integral manuscript */}
              {onMarkRead && !isAlreadyRead && (
                <div
                  data-testid="anatomia-end-of-text-closure"
                  className="mt-14 pt-8 border-t border-[#B17D43]/18 text-center space-y-3"
                >
                  <p className="font-serif-editorial italic text-xs sm:text-sm text-[#B7A68C]">
                    Você pode permanecer no texto, retornar a qualquer trecho ou guardar esta leitura no Caderno.
                  </p>
                  <button
                    type="button"
                    data-testid="anatomia-mark-read-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      onMarkRead(unveiling.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#EFE0C5] hover:text-[#FAF2E2] bg-[#1A1C24] hover:bg-[#242733] border border-[#D8B579]/38 rounded-sm transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                    Concluir leitura
                  </button>
                </div>
              )}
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

        {/* Quiet footer — keeps reading free from task pressure from the very first paragraph */}
        {(() => {
          const blockCount = blocks?.length ?? 0;
          const reachedFinalPassage =
            !hasManuscript ||
            blockCount <= 4 ||
            scrollRatio >= 0.88 ||
            activeBlockIndex >= Math.max(0, blockCount - 3);
          return (
            <footer
              data-reached-final-passage={reachedFinalPassage ? 'true' : 'false'}
              className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#B17D43]/18 bg-[#0E0E12]"
            >
              <span className="text-[11px] text-[#9E907C]">
                {isAlreadyRead
                  ? 'Leitura conservada no Caderno · você pode reler quando quiser'
                  : 'Leitura contínua · sua posição é guardada automaticamente'}
              </span>
              <div className="flex items-center gap-2">
                {(scrollRatio > 0.15 || activeBlockIndex > 3) && hasManuscript && (
                  <button
                    type="button"
                    onClick={handleScrollToTop}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#C7B497] hover:text-[#F4E7CF] bg-[#191A20] hover:bg-[#23252E] border border-[#B17D43]/22 rounded-sm cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Início
                  </button>
                )}
                {onMarkRead && !isAlreadyRead && !hasManuscript && (
                  <button
                    type="button"
                    data-testid="anatomia-footer-mark-read-btn"
                    onClick={() => {
                      cafeAudio.playPaperFold();
                      onMarkRead(unveiling.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E7D6B8] hover:text-[#FAF1E0] bg-[#1C1E26] hover:bg-[#262934] border border-[#D8B579]/34 rounded-sm transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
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
          );
        })()}
      </article>
    </div>
  );
};
