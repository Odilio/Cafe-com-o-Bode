import { getEpisode } from './dramaturgia';
import { GOLE_DE_SILENCIO_CARDS, isUltimoGoleEpisodeId } from './ultimoGole';
import { EpisodeId, InkStroke, WorldState } from './types';

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

export type ShareCardEmblemId =
  | 'cup_steam'
  | 'lamp_cloth'
  | 'dark_jar'
  | 'chair'
  | 'crack'
  | 'key'
  | 'salt_circle'
  | 'bell'
  | 'lantern'
  | 'mirror';

export interface ShareCardDrawingOption {
  id: string;
  label: string;
  strokes: InkStroke[];
}

export interface ShareCardPayload {
  width: typeof SHARE_CARD_WIDTH;
  height: typeof SHARE_CARD_HEIGHT;
  brandTitle: 'Café com o Bode';
  portalLabel: 'Portal I · Luz e Sombra';
  episodeId: EpisodeId;
  cupCode: string;
  cupTitle: string;
  authorialPhrase: string;
  emblem: ShareCardEmblemId;
  authorialOnly: boolean;
  includedDrawingId: string | null;
  includedDrawingStrokes: InkStroke[] | null;
}

export interface BuildShareCardOptions {
  /** Strictly defaults to false (authorial-only card). Personal drawings require explicit opt-in. */
  includePersonalDrawing?: boolean;
  /** Optional specific drawing ID selected by the player when includePersonalDrawing is true. */
  drawingId?: string | null;
}

const PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES: Partial<Record<EpisodeId, string>> = {
  '011': 'Não se oferece a mão para provar bondade; oferece-se espaço para que o ferido decida se aproxima.',
  '012': 'O limite traçado com calma não fecha o mundo — dá contorno para a chama não tremer.',
  '013': 'Quando o sino interrompe o gesto, o silêncio que fica revela o que estava correndo sem precisar.',
  '014': 'A marca na porcelana não estraga o uso; diz apenas que a xícara esteve realmente nas mãos.',
  '015': 'Cortar o fio que prende o gesto não exige força contra ninguém — basta lâmina limpa e decisão serena.',
  '016': 'A lanterna não ilumina o porão inteiro de uma vez; basta mostrar o primeiro degrau sob os pés.',
  '017': 'Não existe ordem correta para a mesa; existe apenas o lugar onde cada coisa finalmente repousa.',
  ruptura_1: 'Escutar não é obedecer. Dar cadeira não é entregar o trono.',
};

const EPISODE_EMBLEMS: Partial<Record<EpisodeId, ShareCardEmblemId>> = {
  '001': 'cup_steam',
  '002': 'lamp_cloth',
  '003': 'dark_jar',
  '004': 'chair',
  '005': 'cup_steam',
  '006': 'crack',
  '007': 'key',
  '008': 'cup_steam',
  '009': 'chair',
  '010': 'key',
  '011': 'cup_steam',
  '012': 'salt_circle',
  '013': 'bell',
  '014': 'crack',
  '015': 'key',
  '016': 'lantern',
  '017': 'chair',
  ruptura_1: 'mirror',
};

export function resolveAuthorialCardPhrase(episodeId: EpisodeId): string {
  if (isUltimoGoleEpisodeId(episodeId)) {
    return GOLE_DE_SILENCIO_CARDS[episodeId].epigraph;
  }
  if (PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES[episodeId]) {
    return PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES[episodeId]!;
  }
  const ep = getEpisode(episodeId);
  return ep.originalQuote || ep.literaryBase;
}

/**
 * Lists non-sealed personal drawings that the player may optionally choose to include
 * on a shareable closing card.
 *
 * PRIVACY INVARIANT:
 * - Never exposes private texts, prompt answers, drafts (`draftsByEpisode`),
 *   sealed letters (`sealedLetter007`), or correspondence.
 * - Only returns stroke geometry (`InkStroke[]`) with a generic neutral label.
 */
export function listAvailablePersonalDrawingsForCard(
  world: WorldState,
  episodeId?: EpisodeId
): ShareCardDrawingOption[] {
  const options: ShareCardDrawingOption[] = [];
  const nb = world.personalNotebook;
  if (!nb) return options;

  // 1. Personal drawings from notebook pages (strictly strokes only, never private text)
  const pages = [...(nb.writings ?? [])].sort((a, b) => {
    const aMatch = a.episodeId === episodeId ? 0 : 1;
    const bMatch = b.episodeId === episodeId ? 0 : 1;
    return aMatch - bMatch;
  });

  for (const page of pages) {
    if (!page.strokes || page.strokes.length === 0) continue;
    options.push({
      id: `page:${page.id}`,
      label: page.episodeId
        ? `Traço livre da Xícara ${page.episodeId}`
        : 'Traço livre do Caderno',
      strokes: page.strokes.map((s, idx) => ({
        id: s.id || `page-${page.id}-stroke-${idx}`,
        color: s.color,
        width: s.width,
        points: s.points.map((pt) => ({ x: pt.x, y: pt.y })),
      })),
    });
  }

  // 2. Non-sealed personal paper vestiges (strictly excludes sealed/enveloped sheets & sealedLetter007)
  for (const vestige of nb.vestiges ?? []) {
    if (!vestige.paper) continue;
    if (vestige.paper.sealed || vestige.paper.inEnvelope) continue;
    if (vestige.kind === 'carta_lacrada_007') continue;
    if (!vestige.paper.strokes || vestige.paper.strokes.length === 0) continue;
    options.push({
      id: `vestige:${vestige.id}`,
      label: `Traço solto da Xícara ${vestige.episodeId ?? 'Caderno'}`,
      strokes: vestige.paper.strokes.map((s, idx) => ({
        id: s.id || `vestige-${vestige.id}-stroke-${idx}`,
        color: s.color,
        width: s.width,
        points: s.points.map((pt) => ({ x: pt.x, y: pt.y })),
      })),
    });
  }

  // 3. Personal visual creative studio pieces (strictly strokes only, never text)
  for (const piece of nb.creativePieces ?? []) {
    if (!piece.strokes || piece.strokes.length === 0) continue;
    options.push({
      id: `piece:${piece.id}`,
      label: 'Desenho pessoal do Caderno',
      strokes: piece.strokes.map((s, idx) => ({
        id: s.id || `piece-${piece.id}-stroke-${idx}`,
        color: s.color,
        width: s.width,
        points: s.points.map((pt) => ({ x: pt.x, y: pt.y })),
      })),
    });
  }

  return options;
}

/**
 * Pure builder for the 1080×1350 shareable closing card payload.
 * Guarantees by construction that NO private writing, draft, sealed letter, or
 * personal confession text can ever enter the card.
 */
export function buildShareCardPayload(
  world: WorldState,
  episodeId: EpisodeId,
  options?: BuildShareCardOptions
): ShareCardPayload {
  const ep = getEpisode(episodeId);
  const includeDrawing = Boolean(options?.includePersonalDrawing);
  let includedDrawingId: string | null = null;
  let includedDrawingStrokes: InkStroke[] | null = null;

  if (includeDrawing) {
    const available = listAvailablePersonalDrawingsForCard(world, episodeId);
    const chosen = options?.drawingId
      ? available.find((item) => item.id === options.drawingId) ?? null
      : available[0] ?? null;
    if (chosen && chosen.strokes.length > 0) {
      includedDrawingId = chosen.id;
      includedDrawingStrokes = chosen.strokes;
    }
  }

  return {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    brandTitle: 'Café com o Bode',
    portalLabel: 'Portal I · Luz e Sombra',
    episodeId,
    cupCode: ep.codeLabel,
    cupTitle: ep.title,
    authorialPhrase: resolveAuthorialCardPhrase(episodeId),
    emblem: EPISODE_EMBLEMS[episodeId] ?? 'cup_steam',
    authorialOnly: includedDrawingStrokes === null,
    includedDrawingId,
    includedDrawingStrokes,
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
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

function drawNigredoEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: ShareCardEmblemId,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(216, 181, 121, 0.85)';
  ctx.fillStyle = 'rgba(216, 181, 121, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle enclosing halo circle
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(177, 125, 67, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(222, 188, 128, 0.9)';
  ctx.lineWidth = 2.4;

  switch (emblem) {
    case 'salt_circle':
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx, cy + 16);
      ctx.lineTo(cx, cy - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy - 12, 5, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'bell':
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 18, Math.PI, 0, false);
      ctx.lineTo(cx + 22, cy + 14);
      ctx.lineTo(cx - 22, cy + 14);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 19, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lantern':
      ctx.strokeRect(cx - 14, cy - 14, 28, 30);
      ctx.beginPath();
      ctx.arc(cx, cy - 14, 11, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 5, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'key':
      ctx.beginPath();
      ctx.arc(cx - 12, cy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy);
      ctx.lineTo(cx + 24, cy);
      ctx.lineTo(cx + 24, cy + 8);
      ctx.moveTo(cx + 16, cy);
      ctx.lineTo(cx + 16, cy + 7);
      ctx.stroke();
      break;
    case 'mirror':
      ctx.beginPath();
      ctx.ellipse(cx, cy, 18, 25, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 11);
      ctx.lineTo(cx + 8, cy + 11);
      ctx.stroke();
      break;
    case 'chair':
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 22);
      ctx.lineTo(cx - 12, cy + 20);
      ctx.moveTo(cx - 12, cy + 2);
      ctx.lineTo(cx + 14, cy + 2);
      ctx.lineTo(cx + 14, cy + 20);
      ctx.stroke();
      break;
    case 'dark_jar':
      ctx.strokeRect(cx - 13, cy - 10, 26, 28);
      ctx.strokeRect(cx - 8, cy - 19, 16, 9);
      break;
    case 'crack':
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 22, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy + 3);
      ctx.lineTo(cx - 2, cy + 12);
      ctx.lineTo(cx + 3, cy + 20);
      ctx.stroke();
      break;
    case 'lamp_cloth':
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 16, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + 12);
      ctx.quadraticCurveTo(cx, cy + 4, cx + 18, cy + 12);
      ctx.stroke();
      break;
    case 'cup_steam':
    default:
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 20, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + 25);
      ctx.lineTo(cx + 26, cy + 25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 4);
      ctx.quadraticCurveTo(cx - 10, cy - 14, cx - 3, cy - 22);
      ctx.moveTo(cx + 6, cy - 5);
      ctx.quadraticCurveTo(cx + 1, cy - 15, cx + 7, cy - 23);
      ctx.stroke();
      break;
  }

  ctx.restore();
}

/**
 * Renders a 1080×1350 editorial Nigredo card onto the provided canvas.
 */
export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  payload: ShareCardPayload
): boolean {
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const w = SHARE_CARD_WIDTH;
  const h = SHARE_CARD_HEIGHT;

  // 1. Deep Nigredo candlelit obsidian-sepia radial backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 80, w * 0.5, h * 0.5, 920);
  bg.addColorStop(0, '#221C16');
  bg.addColorStop(0.55, '#151210');
  bg.addColorStop(1, '#0C0A09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm top glow
  const glow = ctx.createRadialGradient(w * 0.5, 220, 10, w * 0.5, 220, 420);
  glow.addColorStop(0, 'rgba(216, 173, 106, 0.14)');
  glow.addColorStop(1, 'rgba(216, 173, 106, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 2. Double engraved antique brass border
  ctx.strokeStyle = 'rgba(186, 140, 78, 0.52)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.strokeStyle = 'rgba(186, 140, 78, 0.24)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(66, 66, w - 132, h - 132);

  // Corner hairline marks
  const corners = [
    [66, 66, 1, 1],
    [w - 66, 66, -1, 1],
    [66, h - 66, 1, -1],
    [w - 66, h - 66, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(216, 181, 121, 0.58)';
  ctx.lineWidth = 2;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 18);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 18, cy);
    ctx.stroke();
  }

  // 3. Emblem at top center
  drawNigredoEmblem(ctx, payload.emblem, w / 2, 178);

  // 4. Title & Portal label
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(216, 181, 121, 0.85)';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText('CAFÉ COM O BODE', w / 2, 278);

  ctx.fillStyle = 'rgba(196, 172, 138, 0.68)';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(payload.portalLabel, w / 2, 314);

  // 5. Cup code & title
  ctx.fillStyle = 'rgba(209, 176, 125, 0.88)';
  ctx.font = '500 24px Georgia, serif';
  ctx.fillText(payload.cupCode.toUpperCase(), w / 2, 396);

  ctx.fillStyle = '#F2E5CF';
  ctx.font = '600 52px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, payload.cupTitle, 820);
  let y = 462;
  for (const line of titleLines) {
    ctx.fillText(line, w / 2, y);
    y += 62;
  }

  // Ornamental hairline divider
  ctx.strokeStyle = 'rgba(186, 140, 78, 0.44)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 170, y + 6);
  ctx.lineTo(w / 2 + 170, y + 6);
  ctx.stroke();

  // 6. Approved Authorial Phrase (generous breathing space)
  const hasDrawing = Boolean(
    payload.includedDrawingStrokes && payload.includedDrawingStrokes.length > 0
  );
  const phraseStartY = hasDrawing ? y + 84 : y + 150;
  ctx.fillStyle = '#E8D9BE';
  ctx.font = hasDrawing ? 'italic 34px Georgia, serif' : 'italic 40px Georgia, serif';
  const phraseLines = wrapCanvasText(ctx, `“${payload.authorialPhrase}”`, 820);
  const lineStep = hasDrawing ? 52 : 60;
  let py = phraseStartY;
  for (const line of phraseLines) {
    ctx.fillText(line, w / 2, py);
    py += lineStep;
  }

  // 7. Optional player-selected personal drawing (ONLY on explicit opt-in)
  if (hasDrawing && payload.includedDrawingStrokes) {
    const boxW = 680;
    const boxH = 310;
    const boxX = (w - boxW) / 2;
    const boxY = Math.max(py + 34, 835);

    ctx.save();
    ctx.fillStyle = 'rgba(239, 228, 206, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(177, 125, 67, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Clip and draw strokes normalized to [0..1] or pixel coordinates inside the parchment frame
    ctx.beginPath();
    ctx.rect(boxX + 12, boxY + 12, boxW - 24, boxH - 24);
    ctx.clip();

    const allPoints = payload.includedDrawingStrokes.flatMap((s) => s.points);
    const maxCoord = allPoints.reduce((acc, p) => Math.max(acc, p.x, p.y), 1);
    const normalized = maxCoord <= 1.05;
    const srcW = normalized ? 1 : Math.max(360, maxCoord);
    const srcH = normalized ? 1 : Math.max(200, maxCoord * 0.6);

    for (const stroke of payload.includedDrawingStrokes) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color || '#2A1D12';
      ctx.lineWidth = Math.max(2, (stroke.width || 2.5) * 1.4);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      stroke.points.forEach((pt, idx) => {
        const px = boxX + 20 + (pt.x / srcW) * (boxW - 40);
        const pyPt = boxY + 20 + (pt.y / srcH) * (boxH - 40);
        if (idx === 0) ctx.moveTo(px, pyPt);
        else ctx.lineTo(px, pyPt);
      });
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(196, 172, 138, 0.62)';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText('Traço pessoal incluído por escolha própria', w / 2, boxY + boxH + 34);
  }

  // 8. Quiet footer signature
  ctx.fillStyle = 'rgba(186, 152, 108, 0.62)';
  ctx.font = '400 20px Georgia, serif';
  ctx.fillText('A Cafeteria do Limiar · Nigredo', w / 2, h - 102);

  return true;
}

/**
 * Exports a 1080×1350 PNG Blob strictly locally via `canvas.toBlob`.
 */
export async function exportShareCardBlob(payload: ShareCardPayload): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const rendered = renderShareCardToCanvas(canvas, payload);
  if (!rendered) return null;

  return new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const parts = dataUrl.split(',');
      const bin = atob(parts[1] ?? '');
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      resolve(new Blob([bytes], { type: 'image/png' }));
    } catch {
      resolve(null);
    }
  });
}

/**
 * Shares the 1080×1350 PNG via Web Share API when supported, falling back smoothly
 * to a direct local PNG download.
 */
export async function shareOrDownloadClosingCard(
  payload: ShareCardPayload,
  preferNativeShare = true
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await exportShareCardBlob(payload);
  if (!blob) return 'failed';

  const filename = `cafe-com-o-bode-${payload.episodeId}.png`;

  if (
    preferNativeShare &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({
          title: `${payload.brandTitle} — ${payload.cupCode}`,
          text: `“${payload.authorialPhrase}”`,
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // User canceled or Web Share unsupported in embedded iframe — fall back to local download
    }
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined') return 'failed';
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return 'downloaded';
}
