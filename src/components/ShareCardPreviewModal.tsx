import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Share2, ShieldCheck, X } from 'lucide-react';
import { cafeAudio } from '../game/audio';
import {
  buildShareCardPayload,
  createRenderSequenceGuard,
  listAvailablePersonalDrawingsForCard,
  renderShareCardToCanvas,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  shareOrDownloadClosingCard,
} from '../game/shareCard';
import { EpisodeId, WorldState } from '../game/types';

interface ShareCardPreviewModalProps {
  world: WorldState;
  episodeId: EpisodeId;
  onClose: () => void;
}

/**
 * Discreet, optional preview and export modal for the 1080×1350 closing card (Etapa 7).
 * - Authorial-only by default.
 * - Optional explicit opt-in to include a personal drawing (when one exists).
 * - Strictly excludes private writings, drafts, and sealed letters.
 */
export const ShareCardPreviewModal: React.FC<ShareCardPreviewModalProps> = ({
  world,
  episodeId,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const availableDrawings = useMemo(
    () => listAvailablePersonalDrawingsForCard(world, episodeId),
    [world, episodeId]
  );

  const [includePersonalDrawing, setIncludePersonalDrawing] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(
    availableDrawings[0]?.id ?? null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rendering, setRendering] = useState(true);

  const payload = useMemo(
    () =>
      buildShareCardPayload(world, episodeId, {
        includePersonalDrawing,
        drawingId: selectedDrawingId,
      }),
    [world, episodeId, includePersonalDrawing, selectedDrawingId]
  );

  const renderGuardRef = useRef(createRenderSequenceGuard());

  useEffect(() => {
    const visibleCanvas = canvasRef.current;
    if (!visibleCanvas) return;
    let cancelled = false;
    const seq = renderGuardRef.current.next();
    setRendering(true);

    // Render asynchronously into a dedicated offscreen canvas so rapid toggles never mix layers
    const offscreen = document.createElement('canvas');
    offscreen.width = SHARE_CARD_WIDTH;
    offscreen.height = SHARE_CARD_HEIGHT;

    void renderShareCardToCanvas(offscreen, payload).then((ok) => {
      if (cancelled || !renderGuardRef.current.isCurrent(seq)) return;
      if (ok && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          canvasRef.current.width = SHARE_CARD_WIDTH;
          canvasRef.current.height = SHARE_CARD_HEIGHT;
          ctx.clearRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
          ctx.drawImage(offscreen, 0, 0);
        }
      }
      setRendering(false);
    });

    return () => {
      cancelled = true;
    };
  }, [payload]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDownloadOnly = async () => {
    setBusy(true);
    const result = await shareOrDownloadClosingCard(payload, false);
    setBusy(false);
    if (result === 'downloaded') {
      cafeAudio.playPaperFold();
      setStatusMessage('Cartão salvo em PNG (1080×1350).');
    } else {
      setStatusMessage('Não foi possível gerar a imagem neste navegador.');
    }
  };

  const handleShare = async () => {
    setBusy(true);
    const result = await shareOrDownloadClosingCard(payload, true);
    setBusy(false);
    if (result === 'shared') {
      cafeAudio.playPaperFold();
      setStatusMessage('Cartão pronto para compartilhar.');
    } else if (result === 'downloaded') {
      cafeAudio.playPaperFold();
      setStatusMessage('Cartão baixado em PNG (1080×1350).');
    } else if (result === 'cancelled') {
      setStatusMessage(null);
    } else {
      setStatusMessage('Não foi possível gerar a imagem neste navegador.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cartão de encerramento da xícara"
      data-testid="share-card-preview-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#151311] border border-[#B17D43]/40 rounded-sm shadow-[0_28px_80px_rgba(0,0,0,0.9)] p-5 sm:p-6 text-[#EAE0CE]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#B17D43]/22">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C8AE86]/80">
              Cartão de encerramento · {SHARE_CARD_WIDTH}×{SHARE_CARD_HEIGHT} PNG
            </p>
            <h2 className="font-display text-2xl text-[#F4E9D6] mt-1">
              {payload.cupCode} — {payload.cupTitle}
            </h2>
          </div>
          <button
            type="button"
            data-testid="share-card-close-btn"
            onClick={onClose}
            aria-label="Fechar prévia do cartão"
            className="p-1.5 text-[#C8AE86] hover:text-[#F4E9D6] hover:bg-white/5 rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-[minmax(0,280px)_1fr] gap-6 items-start">
          {/* Live 1080x1350 Canvas Preview */}
          <div className="mx-auto w-full max-w-[270px] border border-[#B17D43]/35 bg-[#0C0A09] shadow-[0_14px_38px_rgba(0,0,0,0.7)]">
            <canvas
              ref={canvasRef}
              data-testid="share-card-preview-canvas"
              width={SHARE_CARD_WIDTH}
              height={SHARE_CARD_HEIGHT}
              className="block w-full h-auto"
            />
          </div>

          {/* Discreet Privacy & Opt-In Controls */}
          <div className="space-y-4">
            <p className="text-sm text-[#D8CBB4] leading-relaxed">
              Uma lembrança opcional desta manhã. Por padrão, o cartão reúne apenas o título da
              xícara, o emblema do Portal I e a frase autoral.
            </p>

            <div className="rounded-sm border border-[#B17D43]/25 bg-[#1B1815] p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs text-[#CDBB9E]">
                <ShieldCheck className="w-4 h-4 text-[#D8B579] shrink-0 mt-0.5" />
                <span>
                  Escritas pessoais, rascunhos do caderno e cartas lacradas permanecem
                  exclusivamente privados e nunca entram na imagem.
                </span>
              </div>

              {availableDrawings.length > 0 ? (
                <div className="pt-2 border-t border-[#B17D43]/18 space-y-2">
                  <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#EFE3CE] cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="share-card-include-drawing-toggle"
                      checked={includePersonalDrawing}
                      onChange={(e) => {
                        setIncludePersonalDrawing(e.target.checked);
                        setStatusMessage(null);
                      }}
                      className="accent-[#D8B579]"
                    />
                    Incluir desenho pessoal escolhido (opcional)
                  </label>

                  {includePersonalDrawing && availableDrawings.length > 1 && (
                    <select
                      aria-label="Escolher desenho pessoal"
                      value={selectedDrawingId ?? ''}
                      onChange={(e) => setSelectedDrawingId(e.target.value)}
                      className="w-full bg-[#12100E] border border-[#B17D43]/35 rounded-sm px-2.5 py-1.5 text-xs text-[#EAE0CE]"
                    >
                      {availableDrawings.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <p className="pt-2 border-t border-[#B17D43]/18 text-xs italic text-[#B3A186]">
                  Modo exclusivamente autoral ativo. Se fizer algum desenho livre no caderno, poderá
                  optar por incluí-lo aqui.
                </p>
              )}
            </div>

            {statusMessage && (
              <p
                role="status"
                data-testid="share-card-status"
                className="flex items-center gap-2 text-xs text-[#DFC08A]"
              >
                <Check className="w-4 h-4 shrink-0" />
                {statusMessage}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="share-card-share-btn"
                disabled={busy || rendering}
                onClick={handleShare}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#D8B579] hover:bg-[#E7C992] text-[#15120F] rounded-sm transition-colors cursor-pointer disabled:opacity-55"
              >
                <Share2 className="w-4 h-4" />
                {rendering ? 'Preparando pintura...' : 'Compartilhar cartão'}
              </button>

              <button
                type="button"
                data-testid="share-card-download-btn"
                disabled={busy || rendering}
                onClick={handleDownloadOnly}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm bg-[#211D18] hover:bg-[#2C261F] text-[#EFE3CE] border border-[#B17D43]/35 rounded-sm transition-colors cursor-pointer disabled:opacity-55"
              >
                <Download className="w-4 h-4 text-[#D8B579]" />
                Baixar PNG
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
