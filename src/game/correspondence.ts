import {
  CorrespondenceDraftState,
  CorrespondenceItem,
  EpisodeId,
  PaperSheetState,
  StorageLocationId,
  WaxSealColor,
  WorldState,
} from './types';
import {
  createBlankPaperSheet,
  createInitialPersonalNotebookState,
  foldPaperSheet,
  placePaperInEnvelope,
  sealEnvelopeWithWax,
} from './ultimoGole';

/**
 * Unified Silent Correspondence System (§10).
 *
 * Built upon Cup 007 (sealed letter) and Cup 010 (silent witness paper by the low door),
 * enabling writing, drawing, folding, sealing, opening, storing, relocating, delivering,
 * and rediscovering letters across mornings, plus an architecture for future authorial
 * letters from O Bode.
 *
 * Architectural commitments:
 * - ZERO automated replies to intimate player text.
 * - Cup 010 door paper stays strictly silent (zero reactions from behind the door).
 * - Wax seal is respected cleanly in interface & common export (with honest non-crypto note).
 */

export function createPersonalCorrespondence(
  world: WorldState,
  input: {
    id?: string;
    title: string;
    body: string;
    location?: StorageLocationId;
    waxColor?: WaxSealColor;
    sealed?: boolean;
    foldLevel?: 0 | 1 | 2;
    originEpisodeId?: EpisodeId;
  }
): { world: WorldState; letter: CorrespondenceItem } {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  let paper: PaperSheetState = createBlankPaperSheet(input.title.trim() || 'Carta silenciosa', 0, 0);
  paper = { ...paper, frontBody: input.body };

  const targetFold = input.foldLevel ?? (input.sealed ? 2 : 0);
  for (let i = 0; i < targetFold; i++) {
    paper = foldPaperSheet(paper);
  }
  if (input.sealed) {
    paper = placePaperInEnvelope(paper);
    paper = sealEnvelopeWithWax(paper, input.waxColor ?? 'bordo');
  } else {
    paper = { ...paper, waxColor: input.waxColor ?? 'bordo' };
  }

  const location = input.location ?? 'gaveta';
  const id = input.id ?? `carta_pessoal_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const letter: CorrespondenceItem = {
    id,
    author: 'jogador',
    originEpisodeId: input.originEpisodeId ?? world.dramaturgia.activeEpisodeId,
    title: input.title.trim() || 'Carta silenciosa',
    location,
    paper,
    sealed: Boolean(input.sealed),
    sealBroken: false,
    delivered: location === 'porta',
    openedAt: input.sealed ? null : now,
    createdAt: now,
    updatedAt: now,
  };

  const existing = nb.correspondence ?? [];
  const nextCorrespondence = existing.some((c) => c.id === id)
    ? existing.map((c) => (c.id === id ? letter : c))
    : [letter, ...existing];

  return {
    world: {
      ...world,
      personalNotebook: {
        ...nb,
        correspondence: nextCorrespondence,
        correspondenceDraft: null,
      },
    },
    letter,
  };
}

/**
 * Persists the player's in-progress letter draft inside the active save slot so closing
 * the personal drawer or switching views never discards unfinished writing (§4).
 */
export function saveCorrespondenceDraft(
  world: WorldState,
  draft: Omit<CorrespondenceDraftState, 'updatedAt'>
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const hasContent =
    draft.title.trim().length > 0 ||
    draft.body.trim().length > 0 ||
    draft.foldLevel > 0 ||
    draft.inEnvelope ||
    draft.sealed;
  return {
    ...world,
    personalNotebook: {
      ...nb,
      correspondenceDraft: hasContent
        ? {
            ...draft,
            updatedAt: new Date().toISOString(),
          }
        : null,
    },
  };
}

export function clearCorrespondenceDraft(world: WorldState): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (!nb.correspondenceDraft) return world;
  return {
    ...world,
    personalNotebook: {
      ...nb,
      correspondenceDraft: null,
    },
  };
}

/**
 * Tactile letter manipulation on an existing correspondence item: fold, place in envelope,
 * or seal with warm wax without altering intimate content (§4).
 */
export function updateCorrespondencePaperState(
  world: WorldState,
  letterId: string,
  action: 'fold' | 'unfold' | 'envelope' | 'seal',
  waxColor?: WaxSealColor
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const list = nb.correspondence ?? [];
  if (!list.some((c) => c.id === letterId)) return world;
  const now = new Date().toISOString();

  return {
    ...world,
    personalNotebook: {
      ...nb,
      correspondence: list.map((c) => {
        if (c.id !== letterId) return c;
        let nextPaper = c.paper;
        let nextSealed = c.sealed;
        if (action === 'fold' && !c.sealed) {
          nextPaper = foldPaperSheet(c.paper);
        } else if (action === 'unfold' && !c.sealed) {
          nextPaper = { ...c.paper, foldLevel: 0, inEnvelope: false };
        } else if (action === 'envelope' && !c.sealed) {
          nextPaper = placePaperInEnvelope(c.paper);
        } else if (action === 'seal') {
          nextPaper = sealEnvelopeWithWax(placePaperInEnvelope(c.paper), waxColor ?? c.paper.waxColor);
          nextSealed = true;
        }
        return {
          ...c,
          paper: nextPaper,
          sealed: nextSealed,
          sealBroken: nextSealed ? false : c.sealBroken,
          updatedAt: now,
        };
      }),
    },
  };
}

/**
 * Breaks the wax seal of a sealed letter (either Cup 007's sealedLetter007 or any correspondence item),
 * preserving an explicit `sealBroken: true` trace so the envelope visually reflects its material history.
 */
export function breakSealOnCorrespondence(
  world: WorldState,
  letterId: string
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const now = new Date().toISOString();

  if (nb.sealedLetter007 && nb.sealedLetter007.id === letterId && nb.sealedLetter007.paper) {
    const openedPaper: PaperSheetState = {
      ...nb.sealedLetter007.paper,
      sealed: false,
      sealBroken: true,
    };
    const updatedLetter = {
      ...nb.sealedLetter007,
      summary: 'Carta pessoal (lacre rompido por escolha sua).',
      paper: openedPaper,
      updatedAt: now,
    };
    return {
      ...world,
      personalNotebook: {
        ...nb,
        sealedLetter007: updatedLetter,
        openedSealedLetterAtLimiar:
          updatedLetter.location === 'porta' ? true : nb.openedSealedLetterAtLimiar,
        vestiges: nb.vestiges.map((v) => (v.id === letterId ? updatedLetter : v)),
      },
    };
  }

  const list = nb.correspondence ?? [];
  if (!list.some((c) => c.id === letterId)) return world;

  return {
    ...world,
    personalNotebook: {
      ...nb,
      correspondence: list.map((c) =>
        c.id === letterId
          ? {
              ...c,
              sealed: false,
              sealBroken: true,
              openedAt: now,
              updatedAt: now,
              paper: {
                ...c.paper,
                sealed: false,
                sealBroken: true,
              },
            }
          : c
      ),
    },
  };
}

/**
 * Architectural hook for future authorial letters left by O Bode in later mornings/rupturas (§10).
 * Strictly authorial — NEVER auto-generated in response to intimate player writing.
 */
export function registerAuthorialBodeLetter(
  world: WorldState,
  input: {
    id: string;
    title: string;
    body: string;
    originEpisodeId: EpisodeId;
    location?: StorageLocationId;
    waxColor?: WaxSealColor;
  }
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const existing = nb.correspondence ?? [];
  if (existing.some((c) => c.id === input.id)) return world;

  const now = new Date().toISOString();
  const paper: PaperSheetState = {
    ...createBlankPaperSheet(input.title, 0, 0),
    frontBody: input.body,
    foldLevel: 1,
    inEnvelope: true,
    sealed: true,
    sealBroken: false,
    waxColor: input.waxColor ?? 'ocre',
  };
  const letter: CorrespondenceItem = {
    id: input.id,
    author: 'bode',
    originEpisodeId: input.originEpisodeId,
    title: input.title,
    location: input.location ?? 'mesa_lateral',
    paper,
    sealed: true,
    sealBroken: false,
    delivered: true,
    openedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ...world,
    personalNotebook: {
      ...nb,
      correspondence: [letter, ...existing],
    },
  };
}

export function getAllCorrespondenceItems(world: WorldState): CorrespondenceItem[] {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const items: CorrespondenceItem[] = [];

  if (nb.sealedLetter007?.paper) {
    items.push({
      id: nb.sealedLetter007.id,
      author: 'jogador',
      originEpisodeId: '007',
      title: nb.sealedLetter007.title,
      location: nb.sealedLetter007.location,
      paper: nb.sealedLetter007.paper,
      sealed: Boolean(nb.sealedLetter007.paper.sealed),
      sealBroken: Boolean(nb.sealedLetter007.paper.sealBroken),
      delivered: nb.sealedLetter007.location === 'porta',
      openedAt: nb.sealedLetter007.paper.sealed ? null : nb.sealedLetter007.updatedAt,
      createdAt: nb.sealedLetter007.createdAt,
      updatedAt: nb.sealedLetter007.updatedAt,
    });
  }

  if (nb.doorPaper010?.paper) {
    items.push({
      id: nb.doorPaper010.id,
      author: 'jogador',
      originEpisodeId: '010',
      title: nb.doorPaper010.title,
      location: nb.doorPaper010.location,
      paper: nb.doorPaper010.paper,
      sealed: Boolean(nb.doorPaper010.paper.sealed),
      sealBroken: Boolean(nb.doorPaper010.paper.sealBroken),
      delivered: nb.doorPaper010.location === 'porta',
      openedAt: nb.doorPaper010.updatedAt,
      createdAt: nb.doorPaper010.createdAt,
      updatedAt: nb.doorPaper010.updatedAt,
    });
  }

  for (const extra of nb.correspondence ?? []) {
    if (!items.some((i) => i.id === extra.id)) {
      items.push(extra);
    }
  }

  return items;
}
