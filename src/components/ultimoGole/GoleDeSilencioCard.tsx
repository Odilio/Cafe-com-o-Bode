import React, { useState } from 'react';
import { Bookmark, Check, Copy, Download } from 'lucide-react';
import { cafeAudio } from '../../game/audio';
import {
  formatSilenceCardPlainText,
  GOLE_DE_SILENCIO_CARDS,
} from '../../game/ultimoGole';
import { UltimoGoleEpisodeId } from '../../game/types';

interface GoleDeSilencioCardProps {
  episodeId: UltimoGoleEpisodeId;
  isSaved: boolean;
  onToggleSave: (episodeId: UltimoGoleEpisodeId) => void;
  compact?: boolean;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a high-resolution artistic parchment PNG of the Gole de Silêncio card
 * strictly locally in the browser — zero network upload, zero external dependencies.
 */
function exportSilenceCardAsPng(episodeId: UltimoGoleEpisodeId): boolean {
  if (typeof document === 'undefined') return false;
  const spec = GOLE_DE_SILENCIO_CARDS[episodeId];
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Aged cotton parchment radial base
  const bg = ctx.createRadialGradient(540, 620, 120, 540, 720, 920);
  bg.addColorStop(0, '#EFE4CE');
  bg.addColorStop(0.65, '#E2D2B4');
  bg.addColorStop(1, '#C7B08A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle dark gothic vignette border
  ctx.strokeStyle = 'rgba(72, 48, 25, 0.52)';
  ctx.lineWidth = 4;
  ctx.strokeRect(54, 54, 972, 1332);
  ctx.strokeStyle = 'rgba(130, 92, 46, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, 936, 1296);

  // Delicate coffee-cup emblem at top center
  ctx.strokeStyle = 'rgba(66, 44, 24, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(540, 168, 26, 0, Math.PI, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(504, 198);
  ctx.lineTo(576, 198);
  ctx.stroke();

  // Header kicker
  ctx.fillStyle = '#6B4F30';
  ctx.textAlign = 'center';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText('CAFÉ COM O BODE · NIGREDO', 540, 260);

  ctx.fillStyle = '#3B2816';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText(spec.cupLabel, 540, 316);

  // Title
  ctx.fillStyle = '#1E130A';
  ctx.font = '600 54px Georgia, serif';
  ctx.fillText(spec.closingTitle, 540, 404);

  // Ornamental divider
  ctx.strokeStyle = 'rgba(110, 76, 38, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(320, 448);
  ctx.lineTo(760, 448);
  ctx.stroke();

  // Epigraph
  ctx.fillStyle = '#3B2816';
  ctx.font = 'italic 30px Georgia, serif';
  const epigraphLines = wrapCanvasText(ctx, `“${spec.epigraph}”`, 780);
  let y = 528;
  for (const line of epigraphLines) {
    ctx.fillText(line, 540, y);
    y += 44;
  }

  // Prompts
  y += 54;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#24160B';
  ctx.font = '500 32px Georgia, serif';
  for (const prompt of spec.prompts) {
    const promptLines = wrapCanvasText(ctx, prompt, 790);
    for (const line of promptLines) {
      ctx.fillText(line, 145, y);
      y += 46;
    }
    // Delicate ink writing line beneath each prompt
    ctx.strokeStyle = 'rgba(104, 74, 42, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(145, y + 18);
    ctx.lineTo(935, y + 18);
    ctx.stroke();
    y += 78;
  }

  // Footer quiet invitation
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5C442B';
  ctx.font = 'italic 24px Georgia, serif';
  const footLines = wrapCanvasText(ctx, spec.quietInvitation, 800);
  let fy = 1235;
  for (const line of footLines) {
    ctx.fillText(line, 540, fy);
    fy += 34;
  }

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `gole-de-silencio-${episodeId}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export const GoleDeSilencioCard: React.FC<GoleDeSilencioCardProps> = ({
  episodeId,
  isSaved,
  onToggleSave,
  compact = false,
}) => {
  const spec = GOLE_DE_SILENCIO_CARDS[episodeId];
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);

  const handleCopy = async () => {
    const text = formatSilenceCardPlainText(episodeId);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback in restricted iframes
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore
      }
      document.body.removeChild(ta);
    }
    cafeAudio.playPaperRustle();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleExportPng = () => {
    const ok = exportSilenceCardAsPng(episodeId);
    if (ok) {
      cafeAudio.playPaperFold();
      setExported(true);
      window.setTimeout(() => setExported(false), 1800);
    }
  };

  return (
    <article
      data-testid={`silence-card-${episodeId}`}
      className={`relative rounded-[2px] border border-[#8c683d]/55 text-[#26180d] shadow-[0_14px_34px_rgba(0,0,0,0.48)] ${
        compact ? 'p-4' : 'p-6 sm:p-7'
      }`}
      style={{
        background:
          'radial-gradient(circle at 22% 18%, #f1e6d2 0%, #e4d4b7 62%, #d2be9a 100%)',
      }}
    >
      {/* Inner engraved hairline border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2.5 border border-[#8c683d]/30 rounded-[1px]"
      />

      <div className="relative space-y-3">
        <div className="flex items-baseline justify-between gap-2 text-xs text-[#694d30]">
          <span>Gole de Silêncio · {spec.cupLabel}</span>
          <span className="italic">Prática livre</span>
        </div>

        <h4 className={`font-display font-semibold text-[#1f130a] ${compact ? 'text-xl' : 'text-2xl'}`}>
          {spec.closingTitle}
        </h4>

        <p className="font-serif-editorial italic text-sm text-[#432f1c] leading-relaxed">
          “{spec.epigraph}”
        </p>

        <ul className="space-y-2 pt-1">
          {spec.prompts.map((prompt, idx) => (
            <li
              key={idx}
              className="font-serif-editorial text-sm sm:text-[15px] text-[#23150b] pb-1.5 border-b border-[#8c683d]/28"
            >
              {prompt}
            </li>
          ))}
        </ul>

        <p className="text-xs italic text-[#5f472d] leading-relaxed pt-1">
          {spec.quietInvitation}
        </p>

        <div className="pt-3 flex flex-wrap items-center gap-2 border-t border-[#8c683d]/25">
          <button
            type="button"
            data-testid={`silence-card-save-${episodeId}`}
            onClick={() => {
              cafeAudio.playPaperFold();
              onToggleSave(episodeId);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
              isSaved
                ? 'bg-[#362415] text-[#f2e6cf] border-[#362415]'
                : 'bg-[#d8c6a6] hover:bg-[#cbb58f] text-[#24160c] border-[#8c683d]/45'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {isSaved ? 'Guardado no caderno' : 'Guardar cartão'}
          </button>

          <button
            type="button"
            data-testid={`silence-card-copy-${episodeId}`}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#382616] hover:bg-[#d8c6a6] border border-[#8c683d]/35 rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Texto copiado' : 'Copiar texto'}
          </button>

          <button
            type="button"
            data-testid={`silence-card-export-${episodeId}`}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#382616] hover:bg-[#d8c6a6] border border-[#8c683d]/35 rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
          >
            {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {exported ? 'Imagem salva' : 'Exportar imagem'}
          </button>
        </div>
      </div>
    </article>
  );
};
