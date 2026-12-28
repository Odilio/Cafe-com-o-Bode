import { ASSETS } from './assets';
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
  artworkSrc: string;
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

/**
 * Item 17: Exact verbatim authorial epigraphs from the Portal I manuscript for 011–017 and Ruptura I.
 */
const PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES: Partial<Record<EpisodeId, string>> = {
  '011': 'Nem todo rosnado é ameaça. Às vezes é dor sem idioma.',
  '012': 'A raiva que você enterra vira incêndio. A raiva que você escuta pode virar fronteira.',
  '013': 'Um não dito a tempo salva o corpo de precisar gritar depois.',
  '014': 'A ferida conta onde doeu. Não deixe que ela escolha seu nome inteiro.',
  '015': 'A lâmina não é culpa da mão que ainda não aprendeu a usá-la.',
  '016': 'A luz que só brilha no alto ainda tem medo do que precisa tocar.',
  '017': 'Cuidado: depois de ver o escuro, muita gente chama de ordem a vontade de nunca mais sentir medo.',
  ruptura_1: 'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.',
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

/**
 * Item 16: Maps every Portal I cup (001–017) and Ruptura I to its local painted scene artwork.
 */
export function resolveShareCardArtworkAsset(episodeId: EpisodeId): string {
  switch (episodeId) {
    case '001':
      return ASSETS.cafeteriaHabitada;
    case '002':
      return ASSETS.mesaFrontal;
    case '003':
      return ASSETS.cenarioManha003;
    case '004':
      return ASSETS.sala;
    case '005':
      return ASSETS.mesa;
    case '006':
      return ASSETS.mesaFrontal;
    case '007':
      return ASSETS.porao;
    case '008':
      return ASSETS.mesa;
    case '009':
      return ASSETS.sala;
    case '010':
      return ASSETS.porao;
    case '011':
      return ASSETS.portaBaixaAnimal011;
    case '012':
      return ASSETS.mesa;
    case '013':
      return ASSETS.cafeteriaHabitada;
    case '014':
      return ASSETS.mesaFrontal;
    case '015':
      return ASSETS.mesa;
    case '016':
      return ASSETS.poraoDegraus016;
    case '017':
      return ASSETS.sala;
    case 'ruptura_1':
      return ASSETS.espelhoPoraoR1;
    default:
      return ASSETS.cafeteriaHabitada;
  }
}

export interface ArtworkFocalPoint {
  /** Normalized horizontal focus [0..1], where 0 = left edge, 0.5 = center, 1 = right edge */
  x: number;
  /** Normalized vertical focus [0..1], where 0 = top edge, 0.5 = center, 1 = bottom edge */
  y: number;
}

export const EPISODE_ARTWORK_FOCAL_POINTS: Partial<Record<EpisodeId, ArtworkFocalPoint>> = {
  '001': { x: 0.5, y: 0.36 },
  '002': { x: 0.5, y: 0.44 },
  '003': { x: 0.52, y: 0.4 },
  '004': { x: 0.48, y: 0.42 },
  '005': { x: 0.5, y: 0.44 },
  '006': { x: 0.5, y: 0.44 },
  '007': { x: 0.5, y: 0.42 },
  '008': { x: 0.5, y: 0.44 },
  '009': { x: 0.48, y: 0.42 },
  '010': { x: 0.5, y: 0.42 },
  '011': { x: 0.72, y: 0.56 },
  '012': { x: 0.5, y: 0.45 },
  '013': { x: 0.5, y: 0.38 },
  '014': { x: 0.5, y: 0.45 },
  '015': { x: 0.5, y: 0.45 },
  '016': { x: 0.56, y: 0.44 },
  '017': { x: 0.48, y: 0.42 },
  ruptura_1: { x: 0.52, y: 0.44 },
};

export function resolveShareCardFocalPoint(episodeId: EpisodeId): ArtworkFocalPoint {
  return EPISODE_ARTWORK_FOCAL_POINTS[episodeId] ?? { x: 0.5, y: 0.42 };
}

/**
 * Monotonic async sequence guard ensuring rapid preview toggles (e.g. toggling personal drawings
 * on/off quickly) never let a stale async offscreen canvas render overwrite a newer frame.
 */
export function createRenderSequenceGuard() {
  let latest = 0;
  return {
    next(): number {
      latest += 1;
      return latest;
    },
    isCurrent(seq: number): boolean {
      return seq === latest;
    },
    invalidate(): void {
      latest += 1;
    },
  };
}

export function resolveAuthorialCardPhrase(episodeId: EpisodeId): string {
  if (isUltimoGoleEpisodeId(episodeId)) {
    return GOLE_DE_SILENCIO_CARDS[episodeId].epigraph;
  }
  if (PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES[episodeId]) {
    return PORTAL1_ADDITIONAL_AUTHORIAL_PHRASES[episodeId]!;
  }
  const ep = getEpisode(episodeId);
  // Item 17: Never fall back to ep.literaryBase (editorial synopsis) as an authorial quote.
  return ep.originalQuote || ep.seal || ep.title;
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
    artworkSrc: resolveShareCardArtworkAsset(episodeId),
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

function loadCardImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined' || !src) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number,
  focalX = 0.5,
  focalY = 0.42
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(targetW / iw, targetH / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const clampedX = Math.max(0, Math.min(1, focalX));
  const clampedY = Math.max(0, Math.min(1, focalY));
  const dx = targetX + (targetW - drawW) * clampedX;
  const dy = targetY + (targetH - drawH) * clampedY;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawNigredoEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: ShareCardEmblemId,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(222, 188, 128, 0.88)';
  ctx.fillStyle = 'rgba(222, 188, 128, 0.88)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(196, 152, 88, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 198, 140, 0.92)';
  ctx.lineWidth = 2.2;

  switch (emblem) {
    case 'salt_circle':
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy + 3, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx, cy + 14);
      ctx.lineTo(cx, cy - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy - 10, 4.5, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'bell':
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 15, Math.PI, 0, false);
      ctx.lineTo(cx + 18, cy + 12);
      ctx.lineTo(cx - 18, cy + 12);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lantern':
      ctx.strokeRect(cx - 12, cy - 12, 24, 26);
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 9, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 4.5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'key':
      ctx.beginPath();
      ctx.arc(cx - 10, cy, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 1.5, cy);
      ctx.lineTo(cx + 20, cy);
      ctx.lineTo(cx + 20, cy + 7);
      ctx.moveTo(cx + 13, cy);
      ctx.lineTo(cx + 13, cy + 6);
      ctx.stroke();
      break;
    case 'mirror':
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 9);
      ctx.lineTo(cx + 7, cy + 9);
      ctx.stroke();
      break;
    case 'chair':
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 18);
      ctx.lineTo(cx - 10, cy + 17);
      ctx.moveTo(cx - 10, cy + 2);
      ctx.lineTo(cx + 12, cy + 2);
      ctx.lineTo(cx + 12, cy + 17);
      ctx.stroke();
      break;
    case 'dark_jar':
      ctx.strokeRect(cx - 11, cy - 8, 22, 24);
      ctx.strokeRect(cx - 7, cy - 16, 14, 8);
      break;
    case 'crack':
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 18, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 3, cy + 3);
      ctx.lineTo(cx - 2, cy + 10);
      ctx.lineTo(cx + 3, cy + 17);
      ctx.stroke();
      break;
    case 'lamp_cloth':
      ctx.beginPath();
      ctx.arc(cx, cy - 5, 13, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy + 10);
      ctx.quadraticCurveTo(cx, cy + 3, cx + 15, cy + 10);
      ctx.stroke();
      break;
    case 'cup_steam':
    default:
      ctx.beginPath();
      ctx.arc(cx, cy + 3, 17, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy + 21);
      ctx.lineTo(cx + 22, cy + 21);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 3);
      ctx.quadraticCurveTo(cx - 8, cy - 12, cx - 2, cy - 18);
      ctx.moveTo(cx + 5, cy - 4);
      ctx.quadraticCurveTo(cx + 1, cy - 12, cx + 6, cy - 19);
      ctx.stroke();
      break;
  }

  ctx.restore();
}

/**
 * Item 16: Async 1080×1350 painted Nigredo editorial card renderer.
 * Composites local painted scene artwork with atmospheric scrim, brass framing,
 * high-impact editorial typography, and optional player-selected drawing.
 */
export async function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  payload: ShareCardPayload
): Promise<boolean> {
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const w = SHARE_CARD_WIDTH;
  const h = SHARE_CARD_HEIGHT;

  // 1. Base Nigredo ground (also serves as graceful fallback in headless environments)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 80, w * 0.5, h * 0.5, 920);
  bg.addColorStop(0, '#231C16');
  bg.addColorStop(0.55, '#14110E');
  bg.addColorStop(1, '#090706');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Painted scene artwork with per-episode focal crop & lighter non-text editorial scrim
  const artworkImg = await loadCardImage(payload.artworkSrc);
  const focal = resolveShareCardFocalPoint(payload.episodeId);
  if (artworkImg) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    drawCoverImage(ctx, artworkImg, 0, 0, w, h, focal.x, focal.y);
    ctx.restore();

    // Lighter scrim in open painted areas; richer dark anchor where typography sits
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0.0, 'rgba(9, 7, 6, 0.56)');
    scrim.addColorStop(0.18, 'rgba(11, 8, 6, 0.22)');
    scrim.addColorStop(0.36, 'rgba(11, 8, 6, 0.28)');
    scrim.addColorStop(0.56, 'rgba(10, 8, 6, 0.58)');
    scrim.addColorStop(0.78, 'rgba(9, 7, 6, 0.78)');
    scrim.addColorStop(1.0, 'rgba(7, 5, 4, 0.90)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  } else {
    const glow = ctx.createRadialGradient(w * 0.5, 290, 20, w * 0.5, 290, 480);
    glow.addColorStop(0, 'rgba(216, 173, 106, 0.16)');
    glow.addColorStop(1, 'rgba(216, 173, 106, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft perimeter vignette leaving the central painted subject luminous
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.42, 290, w * 0.5, h * 0.48, 880);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(5,4,3,0.54)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // 3. Double engraved antique brass border & corner hairlines
  ctx.strokeStyle = 'rgba(198, 152, 88, 0.54)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(46, 46, w - 92, h - 92);
  ctx.strokeStyle = 'rgba(198, 152, 88, 0.24)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(64, 64, w - 128, h - 128);

  const corners = [
    [64, 64, 1, 1],
    [w - 64, 64, -1, 1],
    [64, h - 64, 1, -1],
    [w - 64, h - 64, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(226, 191, 132, 0.65)';
  ctx.lineWidth = 2;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 20);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 20, cy);
    ctx.stroke();
  }

  // 4. Top Editorial Header: Brand (30px) + Discreet Emblem
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = 'rgba(232, 198, 140, 0.92)';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText('CAFÉ COM O BODE', w / 2, 134);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  drawNigredoEmblem(ctx, payload.emblem, w / 2, 208);

  // 5. Hero Cup / Ruptura Code (84px) & Cup Title (40px)
  const hasDrawing = Boolean(
    payload.includedDrawingStrokes && payload.includedDrawingStrokes.length > 0
  );

  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;

  const cupDisplayLabel = /^\d{3}$/.test(payload.cupCode.trim())
    ? `XÍCARA ${payload.cupCode.trim()}`
    : payload.cupCode.toUpperCase();

  ctx.fillStyle = '#F7ECDA';
  ctx.font = '600 84px Georgia, serif';
  const codeY = hasDrawing ? 350 : 418;
  ctx.fillText(cupDisplayLabel, w / 2, codeY);

  ctx.fillStyle = 'rgba(232, 204, 158, 0.92)';
  ctx.font = '500 40px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, payload.cupTitle, 840);
  let y = codeY + 62;
  for (const line of titleLines) {
    ctx.fillText(line, w / 2, y);
    y += 50;
  }

  // Ornamental hairline divider
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(214, 170, 104, 0.56)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 190, y + 8);
  ctx.lineTo(w / 2 + 190, y + 8);
  ctx.stroke();

  // 6. Authorial Epigraph — Editorial scale (64px–74px standard; gracefully responsive for long text / drawing)
  const phraseLen = payload.authorialPhrase.length;
  const phraseFontSize = hasDrawing
    ? phraseLen > 78
      ? 42
      : 48
    : phraseLen > 88
      ? 56
      : phraseLen > 62
        ? 64
        : 72;
  const phraseLineHeight = Math.round(phraseFontSize * 1.32);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#F6EBDA';
  ctx.font = `italic ${phraseFontSize}px Georgia, serif`;
  const phraseLines = wrapCanvasText(ctx, `“${payload.authorialPhrase}”`, 850);

  const phraseBlockH = phraseLines.length * phraseLineHeight;
  const availableTop = y + 66;
  const availableBottom = hasDrawing ? 830 : h - 185;
  const centeredStartY = Math.max(
    availableTop + phraseFontSize * 0.5,
    availableTop + Math.max(0, (availableBottom - availableTop - phraseBlockH) * 0.42) + phraseFontSize * 0.5
  );

  let py = centeredStartY;
  for (const line of phraseLines) {
    ctx.fillText(line, w / 2, py);
    py += phraseLineHeight;
  }

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // 7. Optional player-selected personal drawing (ONLY on explicit opt-in)
  if (hasDrawing && payload.includedDrawingStrokes) {
    const boxW = 680;
    const boxH = 290;
    const boxX = (w - boxW) / 2;
    const boxY = Math.min(h - 445, Math.max(py + 22, 855));

    ctx.save();
    ctx.fillStyle = 'rgba(241, 231, 210, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(186, 140, 78, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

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

    ctx.fillStyle = 'rgba(210, 186, 150, 0.78)';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Traço pessoal incluído por escolha própria', w / 2, boxY + boxH + 34);
  }

  // 8. Quiet Portal Footer Signature (28px)
  ctx.fillStyle = 'rgba(218, 186, 134, 0.82)';
  ctx.font = '400 28px Georgia, serif';
  ctx.fillText(payload.portalLabel, w / 2, h - 102);

  return true;
}

/**
 * Exports a 1080×1350 PNG Blob strictly locally via `canvas.toBlob`.
 */
export async function exportShareCardBlob(payload: ShareCardPayload): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const rendered = await renderShareCardToCanvas(canvas, payload);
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

export type ShareCardActionResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

/**
 * V44 Item 21: Distinguishes explicit user cancellation (`AbortError`) from
 * genuine platform unavailability or unexpected sharing errors.
 */
export function isShareAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: unknown; code?: unknown };
  if (typeof err.name === 'string' && err.name === 'AbortError') return true;
  if (err.code === 20) return true; // Legacy DOMException.ABORT_ERR
  return false;
}

export interface NativeShareOrFallbackAdapter {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
  createFile?: (blob: Blob, filename: string) => File | null;
  triggerDownload: (blob: Blob, filename: string) => boolean;
}

/**
 * Pure, testable coordinator for Web Share with explicit local download fallback:
 * - If user cancels Web Share (`AbortError`), stops immediately (`'cancelled'`) with
 *   ZERO automatic download, ZERO clipboard copy, and ZERO secondary share.
 * - Preserves local download fallback strictly when native sharing is unavailable,
 *   not requested (`preferNativeShare === false`), or unsupported for files.
 */
export async function executeNativeShareOrFallback(
  params: {
    blob: Blob;
    filename: string;
    title: string;
    text: string;
    preferNativeShare: boolean;
  },
  adapter: NativeShareOrFallbackAdapter
): Promise<ShareCardActionResult> {
  if (params.preferNativeShare && typeof adapter.share === 'function') {
    const file = adapter.createFile ? adapter.createFile(params.blob, params.filename) : null;
    if (file) {
      let canShareFiles = false;
      try {
        canShareFiles =
          typeof adapter.canShare === 'function' ? adapter.canShare({ files: [file] }) : false;
      } catch {
        canShareFiles = false;
      }
      if (canShareFiles) {
        try {
          await adapter.share({
            title: params.title,
            text: params.text,
            files: [file],
          });
          return 'shared';
        } catch (err) {
          if (isShareAbortError(err)) {
            // User explicitly canceled sharing — stop cleanly without downloading or copying
            return 'cancelled';
          }
          // Non-abort platform failure (e.g. restricted iframe NotAllowedError): fall through to local download
        }
      }
    }
  }

  return adapter.triggerDownload(params.blob, params.filename) ? 'downloaded' : 'failed';
}

function triggerBrowserBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return true;
}

/**
 * Shares the 1080×1350 PNG via Web Share API when supported.
 * Canceling the native share dialog (`AbortError`) ends the operation cleanly
 * without triggering an automatic download or clipboard copy.
 * Falls back to direct local PNG download only when Web Share is unavailable or bypassed.
 */
export async function shareOrDownloadClosingCard(
  payload: ShareCardPayload,
  preferNativeShare = true
): Promise<ShareCardActionResult> {
  const blob = await exportShareCardBlob(payload);
  if (!blob) return 'failed';

  const filename = `cafe-com-o-bode-${payload.episodeId}.png`;

  return executeNativeShareOrFallback(
    {
      blob,
      filename,
      title: `${payload.brandTitle} — ${payload.cupCode}`,
      text: `“${payload.authorialPhrase}”`,
      preferNativeShare,
    },
    {
      share:
        typeof navigator !== 'undefined' && typeof navigator.share === 'function'
          ? (data) => navigator.share(data)
          : undefined,
      canShare:
        typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
          ? (data) => navigator.canShare(data)
          : undefined,
      createFile:
        typeof File !== 'undefined'
          ? (b, name) => new File([b], name, { type: 'image/png' })
          : undefined,
      triggerDownload: triggerBrowserBlobDownload,
    }
  );
}
