import {
  ChairPlacement009,
  CoffeeDrink,
  EpisodeId,
  FireVesselComposition,
  FireVesselKind,
  InkStroke,
  PaperSheetState,
  PersonalDraftLifecycle,
  PersonalDraftPayloadMap,
  PersonalDraftRecord,
  PersonalJarCreation,
  PersonalNotebookState,
  PersonalVestigeArtifact,
  PersonalWritingPage,
  SimNaoCardComposition,
  StorageLocationId,
  UltimoGoleEpisodeId,
  WaxSealColor,
  WorldState,
} from './types';

/**
 * O Último Gole — Shared Paper & Composition Grammar, Personal Notebook & Private Memory.
 *
 * Architectural commitments:
 * - Zero psychological evaluation, zero scores, zero rewards for confession.
 * - Zero external network transmission: all personal writings live strictly in local state.
 * - O Bode NEVER reads, diagnoses, or automatically reveals personal notes.
 * - Personal objects are strictly separated from authorial narrative manifestations.
 * - Every closing activity is 100% optional: the player may write, draw, compose, keep,
 *   contemplate in silence, or leave immediately without penalty.
 */

export interface GoleDeSilencioCardSpec {
  episodeId: UltimoGoleEpisodeId;
  cupLabel: string;
  closingTitle: string;
  epigraph: string;
  prompts: string[];
  quietInvitation: string;
  practiceKind:
    | 'primeira_pagina'
    | 'mascara_rosto'
    | 'frasco_nomeado'
    | 'dois_lados'
    | 'sim_nao'
    | 'forma_fogo'
    | 'carta_fechada'
    | 'cafe_escolhido'
    | 'dar_lugar'
    | 'testemunha';
}

export const STORAGE_LOCATION_LABELS: Record<StorageLocationId, string> = {
  mesa: 'Sobre a mesa principal',
  caderno: 'No Caderno do Porão',
  prateleira: 'Na prateleira da cafeteria',
  gaveta: 'Na gaveta pessoal',
  mesa_lateral: 'Na mesa lateral',
  porta: 'Junto à porta',
  envelope: 'Dentro de um envelope lacrado',
};

export const GOLE_DE_SILENCIO_CARDS: Record<UltimoGoleEpisodeId, GoleDeSilencioCardSpec> = {
  '001': {
    episodeId: '001',
    cupLabel: 'Xícara 001 · O Porão da Luz',
    closingTitle: 'A primeira página',
    epigraph: 'Escutar não é obedecer. Dar cadeira não é entregar o trono.',
    prompts: [
      'Eu escondo de mim…',
      'Talvez essa parte tenha tentado proteger…',
    ],
    quietInvitation:
      'Escreva o quanto couber agora, deixe a linha em aberto ou feche o caderno sem escrever.',
    practiceKind: 'primeira_pagina',
  },
  '002': {
    episodeId: '002',
    cupLabel: 'Xícara 002 · A Máscara da Luz',
    closingTitle: 'A máscara e o rosto',
    epigraph: 'Nem toda claridade revela; às vezes basta suavizar a luz para ver quem repousa por baixo.',
    prompts: [
      'A luz que eu mostro aos outros é…',
      'O que ela talvez esteja tentando esconder é…',
    ],
    quietInvitation:
      'Na frente repousa a máscara; no verso, um espaço livre para palavras ou traços sem interpretação.',
    practiceKind: 'mascara_rosto',
  },
  '003': {
    episodeId: '003',
    cupLabel: 'Xícara 003 · O Nome no Escuro',
    closingTitle: 'O frasco nomeado',
    epigraph: 'Dar nome não é prender o escuro: é deixar que ele tenha um lugar próprio na prateleira.',
    prompts: ['Que palavra merece uma tira de papel hoje?'],
    quietInvitation:
      'Este frasco pequeno pertence apenas a você, separado do vidro da manifestação. Dê-lhe um rótulo e escolha onde deixá-lo.',
    practiceKind: 'frasco_nomeado',
  },
  '004': {
    episodeId: '004',
    cupLabel: 'Xícara 004 · A Sombra no Outro',
    closingTitle: 'Os dois lados do papel',
    epigraph: 'Aquilo que se aponta depressa demais no espelho alheio às vezes pede um pouco de silêncio antes de ganhar dono.',
    prompts: [
      'Até três palavras que ecoam de um lado:',
      'No verso, o que você quiser guardar ou apenas observar:',
    ],
    quietInvitation:
      'Vire a folha, dobre-a ou rasgue-a simbolicamente ao meio. Nada se apaga sem a sua autorização.',
    practiceKind: 'dois_lados',
  },
  '005': {
    episodeId: '005',
    cupLabel: 'Xícara 005 · A Bondade como Máscara',
    closingTitle: 'O Sim e o Não',
    epigraph: 'Um sim que nunca pode descansar ao lado de um não perde o peso da própria escolha.',
    prompts: ['Onde um “não” verdadeiro faria o meu “sim” respirar melhor?'],
    quietInvitation:
      'Desloque, sobreponha ou separe os dois cartões sobre a madeira como fizer sentido agora.',
    practiceKind: 'sim_nao',
  },
  '006': {
    episodeId: '006',
    cupLabel: 'Xícara 006 · A Sombra do Iluminado',
    closingTitle: 'Dar forma ao fogo',
    epigraph: 'O calor não precisa fingir que é frio para ser habitável; precisa apenas de contorno.',
    prompts: ['Uma forma honesta para esse fogo seria…'],
    quietInvitation:
      'Experimente aproximar diferentes recipientes da chama e desenhe ou escreva o contorno que surgir.',
    practiceKind: 'forma_fogo',
  },
  '007': {
    episodeId: '007',
    cupLabel: 'Xícara 007 · A Porta do Porão',
    closingTitle: 'A carta fechada',
    epigraph: 'Reconhecer que existe entrada já muda a casa, mesmo antes de girar a chave.',
    prompts: [
      'A porta que eu evito é…',
      'Posso me aproximar dela um degrau quando…',
    ],
    quietInvitation:
      'Escreva, dobre a folha, coloque-a no envelope e sele com cera se desejar. Você poderá reencontrá-la no limiar futuro, sem obrigação de abri-la.',
    practiceKind: 'carta_fechada',
  },
  '008': {
    episodeId: '008',
    cupLabel: 'Xícara 008 · O Café Amargo',
    closingTitle: 'O café que escolhi',
    epigraph: 'Depois de provar o amargo sem disfarce, escolher o próximo gole volta a ser liberdade.',
    prompts: ['O que muda quando eu provo antes de adoçar?'],
    quietInvitation:
      'Se quiser, prepare outra bebida ao seu gosto, dê-lhe um nome e conserve-a no caderno — ou deixe apenas uma breve anotação.',
    practiceKind: 'cafe_escolhido',
  },
  '009': {
    episodeId: '009',
    cupLabel: 'Xícara 009 · A Cadeira Vazia',
    closingTitle: 'Dar lugar',
    epigraph: 'Preparar um assento sem obrigar ninguém a ocupá-lo é a hospitalidade mais serena.',
    prompts: ['Que presença em mim só precisava saber que existe um lugar à mesa?'],
    quietInvitation:
      'Posicione a cadeira adulta junto à mesa, pouse a segunda xícara diante dela e permaneça em silêncio — nenhuma escrita é necessária.',
    practiceKind: 'dar_lugar',
  },
  '010': {
    episodeId: '010',
    cupLabel: 'Xícara 010 · A Voz Atrás da Porta',
    closingTitle: 'A testemunha',
    epigraph: 'Quando o ruído cede, o aviso antigo não precisa mais bater tão forte para ser escutado.',
    prompts: [
      'A voz atrás da minha porta diz…',
      'Ela tentou avisar quando…',
      'Talvez ela esteja misturando uma dor antiga com…',
    ],
    quietInvitation:
      'Escreva se fizer sentido, dobre a folha e guarde no caderno ou deixe-a discretamente junto à porta.',
    practiceKind: 'testemunha',
  },
};

export const ULTIMO_GOLE_EPISODES: UltimoGoleEpisodeId[] = [
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
];

export function isUltimoGoleEpisodeId(ep: EpisodeId | string): ep is UltimoGoleEpisodeId {
  return ULTIMO_GOLE_EPISODES.includes(ep as UltimoGoleEpisodeId);
}

export function createInitialPersonalNotebookState(): PersonalNotebookState {
  return {
    writings: [],
    vestiges: [],
    savedSilenceCards: [],
    personalJar003: null,
    sealedLetter007: null,
    doorPaper010: null,
    completedClosings: [],
    openedSealedLetterAtLimiar: false,
    legacy001NoteMigrated: false,
    deletedWritingIds: [],
    draftsByEpisode: {},
    correspondence: [],
    creativePieces: [],
    anatomiaReadIds: [],
  };
}

// ---------------------------------------------------------------------------
// Shared Paper & Composition Manipulation Grammar (§4)
// ---------------------------------------------------------------------------

export function createBlankPaperSheet(
  frontTitle = 'Folha solta',
  frontPromptCount = 2,
  backPromptCount = 1
): PaperSheetState {
  return {
    frontTitle,
    frontPromptValues: Array.from({ length: frontPromptCount }, () => ''),
    frontBody: '',
    backPromptValues: Array.from({ length: backPromptCount }, () => ''),
    backBody: '',
    activeSide: 'front',
    strokes: [],
    foldLevel: 0,
    torn: false,
    keptHalf: 'both',
    inEnvelope: false,
    sealed: false,
    waxColor: 'bordo',
  };
}

export function writeOnPaperSheet(
  sheet: PaperSheetState,
  update: {
    frontTitle?: string;
    frontPromptIndex?: number;
    frontPromptValue?: string;
    frontBody?: string;
    backPromptIndex?: number;
    backPromptValue?: string;
    backBody?: string;
  }
): PaperSheetState {
  const frontPromptValues = [...sheet.frontPromptValues];
  if (
    typeof update.frontPromptIndex === 'number' &&
    typeof update.frontPromptValue === 'string'
  ) {
    while (frontPromptValues.length <= update.frontPromptIndex) {
      frontPromptValues.push('');
    }
    frontPromptValues[update.frontPromptIndex] = update.frontPromptValue;
  }

  const backPromptValues = [...sheet.backPromptValues];
  if (
    typeof update.backPromptIndex === 'number' &&
    typeof update.backPromptValue === 'string'
  ) {
    while (backPromptValues.length <= update.backPromptIndex) {
      backPromptValues.push('');
    }
    backPromptValues[update.backPromptIndex] = update.backPromptValue;
  }

  return {
    ...sheet,
    frontTitle: update.frontTitle ?? sheet.frontTitle,
    frontPromptValues,
    frontBody: update.frontBody ?? sheet.frontBody,
    backPromptValues,
    backBody: update.backBody ?? sheet.backBody,
  };
}

export function addInkStrokeToPaper(
  sheet: PaperSheetState,
  stroke: InkStroke
): PaperSheetState {
  if (stroke.points.length < 2) return sheet;
  return {
    ...sheet,
    strokes: [...sheet.strokes.slice(-119), stroke],
  };
}

export function undoInkStrokeOnPaper(sheet: PaperSheetState): PaperSheetState {
  if (sheet.strokes.length === 0) return sheet;
  return {
    ...sheet,
    strokes: sheet.strokes.slice(0, -1),
  };
}

export function clearInkStrokesOnPaper(sheet: PaperSheetState): PaperSheetState {
  return {
    ...sheet,
    strokes: [],
  };
}

export function flipPaperSheet(sheet: PaperSheetState): PaperSheetState {
  if (sheet.inEnvelope || sheet.sealed) return sheet;
  return {
    ...sheet,
    activeSide: sheet.activeSide === 'front' ? 'back' : 'front',
  };
}

export function foldPaperSheet(sheet: PaperSheetState): PaperSheetState {
  if (sheet.sealed) return sheet;
  const nextFold = Math.min(2, sheet.foldLevel + 1) as 0 | 1 | 2;
  return {
    ...sheet,
    foldLevel: nextFold,
  };
}

export function unfoldPaperSheet(sheet: PaperSheetState): PaperSheetState {
  if (sheet.sealed) return sheet;
  return {
    ...sheet,
    foldLevel: 0,
    inEnvelope: false,
  };
}

/**
 * Symbolic tearing of a paper sheet (e.g., Cup 004).
 * CRITICAL (§5): Tearing NEVER erases the player's writings without explicit deletion!
 * Both front and back texts remain preserved even if the player chooses to display one half.
 */
export function tearPaperSheet(
  sheet: PaperSheetState,
  keptHalf: 'both' | 'side_a' | 'side_b' = 'side_b'
): PaperSheetState {
  return {
    ...sheet,
    torn: true,
    keptHalf,
  };
}

export function placePaperInEnvelope(sheet: PaperSheetState): PaperSheetState {
  return {
    ...sheet,
    foldLevel: Math.max(1, sheet.foldLevel) as 1 | 2,
    inEnvelope: true,
  };
}

export function sealEnvelopeWithWax(
  sheet: PaperSheetState,
  waxColor: WaxSealColor = 'bordo'
): PaperSheetState {
  return {
    ...sheet,
    foldLevel: Math.max(1, sheet.foldLevel) as 1 | 2,
    inEnvelope: true,
    sealed: true,
    waxColor,
  };
}

export function unsealEnvelope(sheet: PaperSheetState): PaperSheetState {
  return {
    ...sheet,
    sealed: false,
    inEnvelope: false,
    foldLevel: 0,
  };
}

export function createInitialSimNaoComposition(): SimNaoCardComposition {
  return {
    simPos: { x: 132, y: 112 },
    naoPos: { x: 348, y: 112 },
    topCard: 'sim',
    phrase: '',
  };
}

export function moveSimNaoCard(
  comp: SimNaoCardComposition,
  card: 'sim' | 'nao',
  pos: { x: number; y: number }
): SimNaoCardComposition {
  const clamped = {
    x: Math.max(58, Math.min(442, Math.round(pos.x))),
    y: Math.max(46, Math.min(204, Math.round(pos.y))),
  };
  return {
    ...comp,
    simPos: card === 'sim' ? clamped : comp.simPos,
    naoPos: card === 'nao' ? clamped : comp.naoPos,
    topCard: card,
  };
}

export function describeSimNaoRelation(comp: SimNaoCardComposition): string {
  const dist = Math.hypot(comp.simPos.x - comp.naoPos.x, comp.simPos.y - comp.naoPos.y);
  if (dist < 64) {
    return comp.topCard === 'sim'
      ? 'Cartões sobrepostos, com o Sim descansando acima do Não.'
      : 'Cartões sobrepostos, com o Não repousando acima do Sim.';
  }
  if (dist < 150) {
    return 'Os dois cartões permanecem próximos sobre a madeira, dividindo o mesmo espaço.';
  }
  return 'Sim e Não guardam distância clara entre si sobre a mesa.';
}

export function createInitialFireComposition(): FireVesselComposition {
  return {
    vessel: 'aberto',
    phrase: '',
    strokes: [],
  };
}

export function describeFireVessel(vessel: FireVesselKind): {
  label: string;
  flameSteadiness: number;
  glowRadius: number;
  note: string;
} {
  switch (vessel) {
    case 'lanterna':
      return {
        label: 'Lanterna de latão',
        flameSteadiness: 0.92,
        glowRadius: 1.05,
        note: 'O vidro cortado abriga a chama contra a corrente de ar sem apagar seu alcance.',
      };
    case 'tigela_barro':
      return {
        label: 'Tigela de barro escuro',
        flameSteadiness: 0.78,
        glowRadius: 0.86,
        note: 'O barro acolhe o calor por baixo e espalha uma claridade baixa sobre o carvalho.',
      };
    case 'redoma_vidro':
      return {
        label: 'Redoma de vidro fosco',
        flameSteadiness: 0.85,
        glowRadius: 0.96,
        note: 'O vidro atenua o clarão e devolve ao quarto um contorno sereno e ambarino.',
      };
    case 'aberto':
    default:
      return {
        label: 'Chama aberta ao ar',
        flameSteadiness: 0.56,
        glowRadius: 1.18,
        note: 'A chama respira livremente com o ar da chuva — viva, inquieta e sem contorno fixo.',
      };
  }
}

// ---------------------------------------------------------------------------
// Personal Notebook, Persistence & Ruptura Readiness (§2, §3, §6, §8)
// ---------------------------------------------------------------------------

function markClosingRecorded(
  nb: PersonalNotebookState,
  episodeId: UltimoGoleEpisodeId
): UltimoGoleEpisodeId[] {
  return nb.completedClosings.includes(episodeId)
    ? nb.completedClosings
    : [...nb.completedClosings, episodeId];
}

export interface UpsertPersonalWritingOptions {
  /** Explicitly finalize the episode's O Último Gole personal closing (only when non-empty). */
  finalizeUltimoGole?: boolean;
  /** Explicitly remove the episode's saved draft once its content has been incorporated. */
  consumeDraft?: boolean;
}

export function upsertPersonalWritingPage(
  world: WorldState,
  pageInput: {
    id?: string;
    title: string;
    episodeId?: UltimoGoleEpisodeId;
    promptLabels?: string[];
    promptValues?: string[];
    body: string;
    strokes?: InkStroke[];
  },
  options?: UpsertPersonalWritingOptions
): WorldState {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const targetId =
    pageInput.id ??
    (pageInput.episodeId ? `ultimo_gole_writing_${pageInput.episodeId}` : `nota_livre_${Date.now()}`);
  const existing = nb.writings.find((w) => w.id === targetId);
  const nextPage: PersonalWritingPage = existing
    ? {
        ...existing,
        title: pageInput.title.trim() || existing.title,
        promptLabels: pageInput.promptLabels ?? existing.promptLabels,
        promptValues: pageInput.promptValues ?? existing.promptValues,
        body: pageInput.body,
        strokes: pageInput.strokes ?? existing.strokes,
        updatedAt: now,
      }
    : {
        id: targetId,
        title: pageInput.title.trim() || 'Página livre',
        episodeId: pageInput.episodeId,
        promptLabels: pageInput.promptLabels,
        promptValues: pageInput.promptValues,
        body: pageInput.body,
        strokes: pageInput.strokes ?? [],
        order: nb.writings.length,
        createdAt: now,
        updatedAt: now,
      };

  const writings = existing
    ? nb.writings.map((w) => (w.id === targetId ? nextPage : w))
    : [...nb.writings, nextPage];

  const hasSubstantiveContent =
    nextPage.body.trim().length > 0 ||
    (nextPage.promptValues ?? []).some((v) => v.trim().length > 0) ||
    (nextPage.strokes?.length ?? 0) > 0;

  const shouldConsumeDraft = Boolean(
    pageInput.episodeId && (options?.consumeDraft || options?.finalizeUltimoGole)
  );
  const shouldRecordClosing = Boolean(
    pageInput.episodeId && options?.finalizeUltimoGole && hasSubstantiveContent
  );

  const nextDeletedIds = (nb.deletedWritingIds ?? []).filter((id) => id !== targetId);
  const nextDrafts = { ...(nb.draftsByEpisode ?? {}) };
  if (shouldConsumeDraft && pageInput.episodeId) {
    delete nextDrafts[pageInput.episodeId];
  }

  const shouldMirrorCup001 =
    pageInput.episodeId === '001' && (Boolean(existing) || hasSubstantiveContent || shouldRecordClosing);
  const cup001MirrorText = shouldMirrorCup001
    ? [...(nextPage.promptValues ?? []), nextPage.body]
        .map((s) => s.trim())
        .filter(Boolean)
        .join('\n')
    : null;

  return {
    ...world,
    encounter001:
      cup001MirrorText !== null
        ? { ...world.encounter001, goleDeSilencioNote: cup001MirrorText }
        : world.encounter001,
    personalNotebook: {
      ...nb,
      writings,
      legacy001NoteMigrated:
        shouldMirrorCup001 || nb.legacy001NoteMigrated ? true : nb.legacy001NoteMigrated,
      deletedWritingIds: nextDeletedIds,
      draftsByEpisode: nextDrafts,
      completedClosings: shouldRecordClosing && pageInput.episodeId
        ? markClosingRecorded(nb, pageInput.episodeId)
        : nb.completedClosings,
    },
  };
}

/**
 * Explicitly finalizes an O Último Gole textual writing creation, recording its closing
 * and clearing the consumed episode draft when non-empty.
 */
export function finalizeUltimoGoleWritingPage(
  world: WorldState,
  pageInput: {
    id?: string;
    title: string;
    episodeId: UltimoGoleEpisodeId;
    promptLabels?: string[];
    promptValues?: string[];
    body: string;
    strokes?: InkStroke[];
  }
): WorldState {
  return upsertPersonalWritingPage(world, pageInput, {
    finalizeUltimoGole: true,
    consumeDraft: true,
  });
}

export interface NotebookTextualDraftPreview {
  episodeId: UltimoGoleEpisodeId;
  title: string;
  promptLabels?: string[];
  promptValues?: string[];
  body: string;
  lines: string[];
  strokes: InkStroke[];
}

/**
 * Extracts ONLY textual/writing drafts for display or continuation in the personal notebook.
 * Never converts material object drafts (jar 003, fire 006, sealed letter 007, coffee 008, chair 009)
 * into text pages and never reveals sealed papers.
 */
export function getTextualEpisodeDraftForNotebook(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): NotebookTextualDraftPreview | null {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const raw = nb.draftsByEpisode?.[episodeId];
  if (!raw || !raw.data || typeof raw.data !== 'object') return null;

  const data = raw.data as Record<string, unknown>;

  if (episodeId === '001') {
    const a = typeof data.prompt001A === 'string' ? data.prompt001A.trim() : '';
    const b = typeof data.prompt001B === 'string' ? data.prompt001B.trim() : '';
    const body = typeof data.body001 === 'string' ? data.body001.trim() : '';
    const lines = [a, b, body].filter(Boolean);
    if (lines.length === 0) return null;
    return {
      episodeId: '001',
      title: 'A primeira página',
      promptLabels: [...GOLE_DE_SILENCIO_CARDS['001'].prompts],
      promptValues: [a, b],
      body,
      lines,
      strokes: [],
    };
  }

  const readPaperDraft = (
    paper: PaperSheetState | undefined,
    fallbackTitle: string
  ): NotebookTextualDraftPreview | null => {
    if (!paper) return null;
    if (paper.sealed && !paper.sealBroken) return null;
    const frontPrompts = (paper.frontPromptValues ?? []).map((v) =>
      typeof v === 'string' ? v.trim() : ''
    );
    const backPrompts = (paper.backPromptValues ?? []).map((v) =>
      typeof v === 'string' ? v.trim() : ''
    );
    const frontBody = typeof paper.frontBody === 'string' ? paper.frontBody.trim() : '';
    const backBody = typeof paper.backBody === 'string' ? paper.backBody.trim() : '';
    const strokes = Array.isArray(paper.strokes) ? paper.strokes : [];
    const lines = [...frontPrompts, frontBody, ...backPrompts, backBody].filter(Boolean);
    if (lines.length === 0 && strokes.length === 0) return null;
    const combinedBody = [frontBody, ...backPrompts.filter(Boolean), backBody]
      .filter(Boolean)
      .join('\n\n');
    return {
      episodeId,
      title: paper.frontTitle?.trim() || fallbackTitle,
      promptLabels:
        frontPrompts.some(Boolean) && GOLE_DE_SILENCIO_CARDS[episodeId]?.prompts?.length
          ? [...GOLE_DE_SILENCIO_CARDS[episodeId].prompts]
          : undefined,
      promptValues: frontPrompts.some(Boolean) ? frontPrompts : undefined,
      body: combinedBody,
      lines,
      strokes,
    };
  };

  if (episodeId === '002') {
    return readPaperDraft(
      data.paper002 as PaperSheetState | undefined,
      'Anotações da Segunda Manhã'
    );
  }
  if (episodeId === '004') {
    return readPaperDraft(
      data.paper004 as PaperSheetState | undefined,
      'Anotações da Quarta Manhã'
    );
  }
  if (episodeId === '005') {
    const simNao = data.simNao005 as { phrase?: string } | undefined;
    const phrase = typeof simNao?.phrase === 'string' ? simNao.phrase.trim() : '';
    if (!phrase) return null;
    return {
      episodeId: '005',
      title: 'Entre o Sim e o Não',
      body: phrase,
      lines: [phrase],
      strokes: [],
    };
  }
  if (episodeId === '010') {
    return readPaperDraft(
      data.paper010 as PaperSheetState | undefined,
      'Anotações da Décima Manhã'
    );
  }

  // Material object drafts (003 jar, 006 fire vessel, 007 sealed letter, 008 coffee, 009 chair)
  // are NEVER converted automatically into notebook text pages.
  return null;
}

/**
 * Consciously incorporates a saved textual draft into a finalized personal writing page
 * without duplicating pages or losing existing text/strokes, and removes the consumed draft.
 */
export function finalizeTextualDraftToWritingPage(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): { world: WorldState; pageId: string | null } {
  const preview = getTextualEpisodeDraftForNotebook(world, episodeId);
  if (!preview) {
    return { world, pageId: null };
  }

  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const existing =
    nb.writings.find((w) => w.id === `ultimo_gole_writing_${episodeId}`) ??
    nb.writings.find((w) => w.episodeId === episodeId);

  const targetId = existing?.id ?? `ultimo_gole_writing_${episodeId}`;
  const mergedPromptLabels = existing?.promptLabels ?? preview.promptLabels;
  const mergedPromptValues = (() => {
    if (!preview.promptValues && !existing?.promptValues) return undefined;
    const baseLen = Math.max(existing?.promptValues?.length ?? 0, preview.promptValues?.length ?? 0);
    return Array.from({ length: baseLen }, (_, idx) => {
      const existingVal = existing?.promptValues?.[idx]?.trim() ?? '';
      const draftVal = preview.promptValues?.[idx]?.trim() ?? '';
      if (!existingVal) return draftVal;
      if (!draftVal || existingVal.includes(draftVal)) return existingVal;
      return `${existingVal}\n${draftVal}`;
    });
  })();

  const existingBody = existing?.body.trim() ?? '';
  const draftBody = preview.body.trim();
  const mergedBody = !existingBody
    ? draftBody
    : !draftBody || existingBody.includes(draftBody)
      ? existing!.body
      : `${existing!.body.trimEnd()}\n\n${draftBody}`;

  const existingStrokeIds = new Set((existing?.strokes ?? []).map((s) => s.id));
  const mergedStrokes = [
    ...(existing?.strokes ?? []),
    ...preview.strokes.filter((s) => !existingStrokeIds.has(s.id)),
  ];

  const updated = upsertPersonalWritingPage(
    world,
    {
      id: targetId,
      episodeId,
      title: existing?.title || preview.title,
      promptLabels: mergedPromptLabels,
      promptValues: mergedPromptValues,
      body: mergedBody,
      strokes: mergedStrokes,
    },
    {
      finalizeUltimoGole: true,
      consumeDraft: true,
    }
  );

  return { world: updated, pageId: targetId };
}

export interface BookSpreadEpisodeRightSide {
  leftCaption: string;
  rightLabel: string;
  rightTitle: string;
  rightBody: string;
  rightStrokes?: InkStroke[];
}

/**
 * Resolves the right-page content & strokes for an episode spread in CadernoModal's
 * page-flip mode, strictly enforcing:
 * 1. Sealed papers (e.g., Cup 007 wax-sealed letter) NEVER leak drawings, prompts, or text.
 * 2. In `domesticMode` (at home), objects/vestiges stored in the café NEVER expose their
 *    contents or drawings — only a calm memory of their existence may be mentioned, while
 *    actual personal notebook pages (`writing`) remain fully readable with their own drawings.
 */
export function resolveBookSpreadEpisodeRightSide(params: {
  episodeTitle: string;
  writing?: PersonalWritingPage;
  vestige?: PersonalVestigeArtifact;
  domesticMode: boolean;
}): BookSpreadEpisodeRightSide {
  const { episodeTitle, writing, vestige, domesticMode } = params;
  const vestigePaper = vestige?.paper;
  const isSealedPaper = Boolean(
    vestigePaper && vestigePaper.sealed && !vestigePaper.sealBroken
  );
  const isCafeStoredVestige = Boolean(
    vestige &&
      (vestige.location !== 'caderno' ||
        vestige.kind === 'frasco_003' ||
        vestige.kind === 'fogo_006' ||
        vestige.kind === 'carta_lacrada_007' ||
        vestige.kind === 'cafe_escolhido_008' ||
        vestige.kind === 'lugar_009' ||
        vestige.kind === 'papel_porta_010')
  );

  const leftCaption = vestige
    ? domesticMode && isCafeStoredVestige
      ? `Lembrança de objeto guardado na cafeteria: ${vestige.title}`
      : isSealedPaper
        ? `Carta lacrada conservada: ${vestige.title}`
        : `Vestígio conservado: ${vestige.title}`
    : episodeTitle;

  if (writing) {
    const writingBody =
      writing.body.trim() ||
      writing.promptValues?.filter((v) => v.trim()).join('\n\n') ||
      'Nenhuma anotação foi escrita nesta página — o espaço permanece tranquilo caso você queira voltar um dia.';
    return {
      leftCaption,
      rightLabel: 'Escrito pessoal',
      rightTitle: writing.title,
      rightBody: writingBody,
      rightStrokes: writing.strokes && writing.strokes.length > 0 ? writing.strokes : undefined,
    };
  }

  if (vestige) {
    if (isSealedPaper) {
      return {
        leftCaption,
        rightLabel: 'Envelope lacrado',
        rightTitle: vestige.title,
        rightBody: domesticMode
          ? 'Esta carta permanece lacrada e guardada na cafeteria. Em casa, apenas a lembrança da sua existência acompanha você.'
          : 'Esta folha permanece lacrada sob cera. Seus escritos e traços só se revelam se você escolher romper o lacre.',
        rightStrokes: undefined,
      };
    }

    if (domesticMode) {
      return {
        leftCaption,
        rightLabel: isCafeStoredVestige ? 'Lembrança da cafeteria' : 'Folha em silêncio',
        rightTitle: isCafeStoredVestige ? vestige.title : 'Espaço aberto',
        rightBody: isCafeStoredVestige
          ? `O objeto “${vestige.title}” permanece guardado na cafeteria. Em casa, ficam com você apenas as páginas do caderno.`
          : 'Nenhuma página pessoal foi escrita no caderno para esta manhã.',
        rightStrokes: undefined,
      };
    }

    const unsealedPaperText = vestigePaper
      ? [
          ...(vestigePaper.frontPromptValues ?? []).filter((v) => v.trim()),
          vestigePaper.frontBody.trim(),
          vestigePaper.backBody.trim(),
        ]
          .filter(Boolean)
          .join('\n\n')
      : '';

    return {
      leftCaption,
      rightLabel: 'Vestígio da manhã',
      rightTitle: vestige.title,
      rightBody: unsealedPaperText || vestige.summary,
      rightStrokes:
        vestigePaper && vestigePaper.strokes.length > 0 ? vestigePaper.strokes : undefined,
    };
  }

  return {
    leftCaption,
    rightLabel: 'Folha em silêncio',
    rightTitle: 'Espaço aberto',
    rightBody:
      'Nenhuma anotação foi escrita nesta página — o espaço permanece tranquilo caso você queira voltar um dia.',
    rightStrokes: undefined,
  };
}

export function createFreeWritingPage(world: WorldState, title = 'Nova página livre'): WorldState {
  const uniqueId = `pagina_livre_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  return upsertPersonalWritingPage(world, {
    id: uniqueId,
    title,
    body: '',
  });
}

export function deletePersonalWritingPage(world: WorldState, pageId: string): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const removed = nb.writings.find((w) => w.id === pageId);
  const isCup001Page =
    removed?.episodeId === '001' ||
    pageId === 'ultimo_gole_writing_001' ||
    pageId === 'escrita_001';
  const remaining = nb.writings
    .filter((w) => w.id !== pageId)
    .map((w, index) => ({ ...w, order: index }));
  const deletedWritingIds = Array.from(
    new Set([
      ...(nb.deletedWritingIds ?? []),
      pageId,
      ...(isCup001Page ? ['ultimo_gole_writing_001'] : []),
    ])
  );

  return {
    ...world,
    // Permanently clear legacy Cup 001 note so deleted pages NEVER reappear after save/load (§3)
    encounter001: isCup001Page
      ? { ...world.encounter001, goleDeSilencioNote: '' }
      : world.encounter001,
    personalNotebook: {
      ...nb,
      writings: remaining,
      legacy001NoteMigrated: isCup001Page ? true : nb.legacy001NoteMigrated,
      deletedWritingIds,
    },
  };
}

/**
 * Per-slot persisted personal draft lifecycle helpers (§2).
 * Keeps drafts bound strictly to the active WorldState (save slot), distinguishes
 * `rascunho` vs `alteracao_nao_gravada`, survives Esc/save/exit, and supports explicit discard.
 */
export function hasSavedPersonalArtifactForEpisode(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): boolean {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (episodeId === '001') return nb.writings.some((w) => w.episodeId === '001');
  if (episodeId === '003') return Boolean(nb.personalJar003);
  if (episodeId === '007') return Boolean(nb.sealedLetter007);
  if (episodeId === '010') return Boolean(nb.doorPaper010);
  return nb.vestiges.some((v) => v.episodeId === episodeId);
}

export function setUltimoGoleDraft<K extends UltimoGoleEpisodeId>(
  world: WorldState,
  episodeId: K,
  data: PersonalDraftPayloadMap[K]
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const status: PersonalDraftLifecycle = hasSavedPersonalArtifactForEpisode(world, episodeId)
    ? 'alteracao_nao_gravada'
    : 'rascunho';
  const entry: PersonalDraftRecord<K> = {
    episodeId,
    status,
    data,
    updatedAt: new Date().toISOString(),
  };
  return {
    ...world,
    personalNotebook: {
      ...nb,
      draftsByEpisode: {
        ...(nb.draftsByEpisode ?? {}),
        [episodeId]: entry,
      },
    },
  };
}

export function clearUltimoGoleDraft(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (!nb.draftsByEpisode?.[episodeId]) return world;
  const nextDrafts = { ...nb.draftsByEpisode };
  delete nextDrafts[episodeId];
  return {
    ...world,
    personalNotebook: {
      ...nb,
      draftsByEpisode: nextDrafts,
    },
  };
}

export function discardUltimoGoleDraft(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): WorldState {
  return clearUltimoGoleDraft(world, episodeId);
}

export function getUnsavedDraftEpisodes(world: WorldState): UltimoGoleEpisodeId[] {
  const drafts = world.personalNotebook?.draftsByEpisode;
  if (!drafts) return [];
  return (Object.keys(drafts) as UltimoGoleEpisodeId[]).filter((epId) => {
    const rec = drafts[epId];
    return Boolean(rec && (rec.status === 'rascunho' || rec.status === 'alteracao_nao_gravada'));
  });
}

export function getDraftMapFromWorld(world: WorldState): PersonalDraftPayloadMap {
  const drafts = world.personalNotebook?.draftsByEpisode ?? {};
  const map: PersonalDraftPayloadMap = {};
  for (const epId of ULTIMO_GOLE_EPISODES) {
    const rec = drafts[epId];
    if (rec && rec.data) {
      (map as Record<string, unknown>)[epId] = rec.data;
    }
  }
  return map;
}

export function reorderPersonalWritingPage(
  world: WorldState,
  pageId: string,
  direction: 'up' | 'down'
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const sorted = [...nb.writings].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((w) => w.id === pageId);
  if (idx < 0) return world;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return world;
  const copy = [...sorted];
  const temp = copy[idx];
  copy[idx] = copy[swapIdx];
  copy[swapIdx] = temp;
  const reordered = copy.map((w, i) => ({ ...w, order: i }));
  return {
    ...world,
    personalNotebook: {
      ...nb,
      writings: reordered,
    },
  };
}

export function savePersonalVestige(
  world: WorldState,
  artifactInput: Omit<PersonalVestigeArtifact, 'createdAt' | 'updatedAt'>
): WorldState {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const existing = nb.vestiges.find((v) => v.id === artifactInput.id);
  const nextArtifact: PersonalVestigeArtifact = {
    ...artifactInput,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const vestiges = existing
    ? nb.vestiges.map((v) => (v.id === artifactInput.id ? nextArtifact : v))
    : [...nb.vestiges, nextArtifact];

  return {
    ...world,
    personalNotebook: {
      ...nb,
      vestiges,
      completedClosings: artifactInput.episodeId
        ? markClosingRecorded(nb, artifactInput.episodeId)
        : nb.completedClosings,
    },
  };
}

export function relocatePersonalVestige(
  world: WorldState,
  artifactId: string,
  location: StorageLocationId
): WorldState {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const vestiges = nb.vestiges.map((v) =>
    v.id === artifactId ? { ...v, location, updatedAt: now } : v
  );
  const personalJar003 =
    nb.personalJar003 && artifactId === 'vestigio_frasco_pessoal_003'
      ? { ...nb.personalJar003, location, updatedAt: now }
      : nb.personalJar003;
  const sealedLetter007 =
    nb.sealedLetter007 && artifactId === nb.sealedLetter007.id
      ? { ...nb.sealedLetter007, location, updatedAt: now }
      : nb.sealedLetter007;
  const doorPaper010 =
    nb.doorPaper010 && artifactId === nb.doorPaper010.id
      ? { ...nb.doorPaper010, location, updatedAt: now }
      : nb.doorPaper010;

  return {
    ...world,
    personalNotebook: {
      ...nb,
      vestiges,
      personalJar003,
      sealedLetter007,
      doorPaper010,
    },
  };
}

export function deletePersonalVestige(world: WorldState, artifactId: string): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  return {
    ...world,
    personalNotebook: {
      ...nb,
      vestiges: nb.vestiges.filter((v) => v.id !== artifactId),
      personalJar003:
        artifactId === 'vestigio_frasco_pessoal_003' ? null : nb.personalJar003,
      sealedLetter007:
        nb.sealedLetter007?.id === artifactId ? null : nb.sealedLetter007,
      doorPaper010:
        nb.doorPaper010?.id === artifactId ? null : nb.doorPaper010,
    },
  };
}

/**
 * Cup 003 — O frasco nomeado (Reference Experience #2).
 * Strictly distinct from the authorial dark "Medo" jar; never mutates encounter003.chalkWord
 * or narrativeObjects.frasco_escuro!
 */
export function savePersonalJar003(
  world: WorldState,
  label: string,
  location: StorageLocationId = 'prateleira',
  note = ''
): WorldState {
  const cleanLabel = label.trim().slice(0, 36);
  if (!cleanLabel) return world;
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const jar: PersonalJarCreation = {
    id: 'frasco_pessoal_003',
    episodeId: '003',
    label: cleanLabel,
    note: note.trim(),
    location,
    createdAt: nb.personalJar003?.createdAt ?? now,
    updatedAt: now,
  };
  const withVestige = savePersonalVestige(world, {
    id: 'vestigio_frasco_pessoal_003',
    kind: 'frasco_003',
    episodeId: '003',
    title: `Frasco pessoal — ${cleanLabel}`,
    summary:
      note.trim() ||
      `Pequeno frasco de vidro âmbar com tira de papel rotulada “${cleanLabel}”, conservado ${STORAGE_LOCATION_LABELS[location].toLowerCase()}.`,
    location,
    jarLabel: cleanLabel,
  });
  return {
    ...withVestige,
    personalNotebook: {
      ...withVestige.personalNotebook,
      personalJar003: jar,
      completedClosings: markClosingRecorded(withVestige.personalNotebook, '003'),
    },
  };
}

/**
 * Cup 007 — A carta fechada (Reference Experience #3).
 * Conserves the folded/wax-sealed letter for future cellar visits without ever making
 * opening it mandatory for progression.
 */
export function saveSealedLetter007(
  world: WorldState,
  paper: PaperSheetState,
  location: StorageLocationId = 'porta'
): WorldState {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const letterArtifact: PersonalVestigeArtifact = {
    id: 'vestigio_carta_007',
    kind: 'carta_lacrada_007',
    episodeId: '007',
    title: paper.sealed ? 'Carta lacrada da Xícara 007' : 'Carta dobrada da Xícara 007',
    summary: paper.sealed
      ? `Envelope fechado com lacre de cera ${
          paper.waxColor === 'bordo'
            ? 'bordô'
            : paper.waxColor === 'ocre'
              ? 'ocre antigo'
              : 'cinza'
        }, guardado ${STORAGE_LOCATION_LABELS[location].toLowerCase()}.`
      : `Folha dobrada sobre a porta evitada, conservada ${STORAGE_LOCATION_LABELS[location].toLowerCase()}.`,
    location,
    paper,
    createdAt: nb.sealedLetter007?.createdAt ?? now,
    updatedAt: now,
  };

  const withVestige = savePersonalVestige(world, {
    id: letterArtifact.id,
    kind: letterArtifact.kind,
    episodeId: '007',
    title: letterArtifact.title,
    summary: letterArtifact.summary,
    location: letterArtifact.location,
    paper: letterArtifact.paper,
  });

  return {
    ...withVestige,
    personalNotebook: {
      ...withVestige.personalNotebook,
      sealedLetter007: letterArtifact,
      completedClosings: markClosingRecorded(withVestige.personalNotebook, '007'),
    },
  };
}

export function reopenSealedLetter007AtLimiar(world: WorldState): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (!nb.sealedLetter007?.paper) return world;
  const openedPaper = unsealEnvelope(nb.sealedLetter007.paper);
  const updated = saveSealedLetter007(world, openedPaper, nb.sealedLetter007.location);
  return {
    ...updated,
    personalNotebook: {
      ...updated.personalNotebook,
      openedSealedLetterAtLimiar: true,
    },
  };
}

/**
 * Cup 008 — O café que escolhi.
 * Saves an optional personal coffee creation to `savedDrinks` AND `personalNotebook.vestiges`
 * with zero recipe evaluation, scoring, or economy.
 */
export function saveCup008PersonalCoffee(
  world: WorldState,
  input: {
    name: string;
    roastNote: string;
    sugarScoops: number;
    temperatureLabel: string;
    stirred: boolean;
    tastingReflection: string;
  }
): WorldState {
  const cleanName = input.name.trim() || 'Café da Oitava Manhã';
  const drinkId = `cafe_008_${Date.now()}`;
  const sugarText =
    input.sugarScoops === 0
      ? 'sem açúcar'
      : input.sugarScoops === 1
        ? 'com uma colher de açúcar'
        : `com ${input.sugarScoops} colheres de açúcar`;
  const drink: CoffeeDrink = {
    id: drinkId,
    name: cleanName,
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    colorHex: '#23130b',
    steamStrength: input.temperatureLabel === 'Quente' ? 0.86 : 0.62,
    resonanceTag: 'sombra',
    description: `${input.roastNote}, ${input.temperatureLabel.toLowerCase()}, ${sugarText}${input.stirred ? ', mexido devagar' : ''}.`,
    createdAt: Date.now(),
    prepMode: 'artesanal',
    grindFineness: 64,
    pourRhythm: 58,
    aromaInfusion: input.stirred,
    initialFill: 0.88,
    initialHeat: input.temperatureLabel === 'Quente' ? 0.9 : 0.72,
    bodyNote: input.tastingReflection.trim() || 'Escolhido livremente depois do primeiro amargo.',
  };

  const withDrink: WorldState = {
    ...world,
    currentDrink: drink,
    savedDrinks: [drink, ...world.savedDrinks.filter((d) => d.id !== drinkId)],
  };

  return savePersonalVestige(withDrink, {
    id: 'vestigio_cafe_008',
    kind: 'cafe_escolhido_008',
    episodeId: '008',
    title: cleanName,
    summary: `${drink.description} ${drink.bodyNote}`,
    location: 'caderno',
    drinkId,
  });
}

/**
 * Cup 009 — Dar lugar.
 * Only permitted once Cup 009's literary silent pour has occurred.
 * Chair ALWAYS remains empty; zero writing required.
 */
export function saveChairPlacement009(
  world: WorldState,
  placement: ChairPlacement009
): { world: WorldState; allowed: boolean } {
  if (!world.encounter009.silentPourOccurred && !world.dramaturgia.completedEpisodes.includes('009')) {
    return { world, allowed: false };
  }
  const posDesc =
    placement.position === 'junto_mesa'
      ? 'aproximada da mesa de carvalho'
      : placement.position === 'inclinada_janela'
        ? 'voltada suavemente para a luz da janela'
        : 'mantida a um passo discreto da mesa';
  const next = savePersonalVestige(world, {
    id: 'vestigio_lugar_009',
    kind: 'lugar_009',
    episodeId: '009',
    title: 'Lugar preparado à mesa',
    summary: `A cadeira adulta permanece vazia, ${posDesc}${
      placement.secondCupBeforeChair ? ', com a segunda xícara repousada diante dela' : ''
    }.`,
    location: 'mesa_lateral',
    chair009: placement,
  });
  return { world: next, allowed: true };
}

/**
 * Cup 010 — A testemunha.
 * Conserves the paper (in Caderno or resting quietly near the low door).
 * CRITICAL (§5): Leaving the paper by the door NEVER causes the door to react automatically!
 */
export function saveDoorPaper010(
  world: WorldState,
  paper: PaperSheetState,
  location: StorageLocationId = 'caderno'
): WorldState {
  const now = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const artifact: PersonalVestigeArtifact = {
    id: 'vestigio_papel_porta_010',
    kind: 'papel_porta_010',
    episodeId: '010',
    title: 'Folha da testemunha · Xícara 010',
    summary:
      location === 'porta'
        ? 'Folha dobrada deixada em silêncio junto à porta baixa. A porta nada respondeu.'
        : `Anotação sobre a voz atrás da porta, guardada ${STORAGE_LOCATION_LABELS[location].toLowerCase()}.`,
    location,
    paper,
    createdAt: nb.doorPaper010?.createdAt ?? now,
    updatedAt: now,
  };
  const withVestige = savePersonalVestige(world, {
    id: artifact.id,
    kind: artifact.kind,
    episodeId: '010',
    title: artifact.title,
    summary: artifact.summary,
    location: artifact.location,
    paper: artifact.paper,
  });
  return {
    ...withVestige,
    personalNotebook: {
      ...withVestige.personalNotebook,
      doorPaper010: artifact,
      completedClosings: markClosingRecorded(withVestige.personalNotebook, '010'),
    },
  };
}

export function toggleSavedSilenceCard(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const exists = nb.savedSilenceCards.includes(episodeId);
  return {
    ...world,
    personalNotebook: {
      ...nb,
      savedSilenceCards: exists
        ? nb.savedSilenceCards.filter((id) => id !== episodeId)
        : [...nb.savedSilenceCards, episodeId],
    },
  };
}

/**
 * Checks whether an encounter's optional O Último Gole closing is ready to open.
 * Never forces entry and respects narrative gating (e.g., Cup 009 waits for the silent pour).
 */
export function canOpenUltimoGoleForEpisode(
  world: WorldState,
  episodeId: EpisodeId
): boolean {
  if (!isUltimoGoleEpisodeId(episodeId)) return false;
  if (world.dramaturgia.completedEpisodes.includes(episodeId)) return true;
  switch (episodeId) {
    case '001':
      return (
        world.encounter001.stepId === 'mov8_silencio_livre' ||
        world.encounter001.conversationFinished
      );
    case '002':
      return world.encounter002.stepId === 'm002_silencio_livre';
    case '003':
      return world.encounter003.stepId === 'm003_silencio_livre';
    case '004':
      return world.encounter004.stepId === 'm004_silencio_livre';
    case '005':
      return world.encounter005.stepId === 'm005_silencio_livre';
    case '006':
      return world.encounter006.stepId === 'm006_silencio_livre';
    case '007':
      return world.encounter007.stepId === 'm007_silencio_livre';
    case '008':
      return world.encounter008.stepId === 'm008_silencio_livre';
    case '009':
      return (
        world.encounter009.silentPourOccurred &&
        world.encounter009.stepId === 'm009_silencio_livre'
      );
    case '010':
      return world.encounter010.stepId === 'm010_silencio_livre';
  }
}

/**
 * Determines which O Último Gole sheet should open automatically when the player
 * closes the cup ("Encerrar xícara"). Covers Cups 001–010; returns null for
 * later mornings (011–017 / Ruptura I) or when the visit has not departed.
 */
export function resolveAutomaticUltimoGoleOnCupClose(
  world: WorldState
): UltimoGoleEpisodeId | null {
  if (world.visit.phase !== 'departed') return null;
  if (!isUltimoGoleEpisodeId(world.visit.episodeId)) return null;
  return world.visit.episodeId;
}

/**
 * Centralized Narrative Availability Gating (§13).
 * Guarantees that future mornings' O Último Gole activities and Gole de Silêncio cards
 * NEVER leak prematurely in the Caderno or shortcuts, while preserving revisiting of
 * already-known mornings and free personal pages at all times.
 */
export function isUltimoGoleEpisodeUnlocked(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId,
  options?: { isSandbox?: boolean }
): boolean {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (options?.isSandbox) {
    return (
      world.dramaturgia.activeEpisodeId === episodeId ||
      world.dramaturgia.completedEpisodes.includes(episodeId)
    );
  }
  if (world.dramaturgia.completedEpisodes.includes(episodeId)) return true;
  if (nb.completedClosings.includes(episodeId)) return true;
  if (world.dramaturgia.activeEpisodeId === episodeId && canOpenUltimoGoleForEpisode(world, episodeId)) {
    return true;
  }
  return false;
}

export function isSilenceCardUnlocked(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId,
  options?: { isSandbox?: boolean }
): boolean {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  if (nb.savedSilenceCards.includes(episodeId)) return true;
  return isUltimoGoleEpisodeUnlocked(world, episodeId, options);
}

export function getUnlockedUltimoGoleEpisodes(
  world: WorldState,
  options?: { isSandbox?: boolean }
): UltimoGoleEpisodeId[] {
  return ULTIMO_GOLE_EPISODES.filter((epId) => isUltimoGoleEpisodeUnlocked(world, epId, options));
}

export function getUnlockedSilenceCardEpisodes(
  world: WorldState,
  options?: { isSandbox?: boolean }
): UltimoGoleEpisodeId[] {
  return ULTIMO_GOLE_EPISODES.filter((epId) => isSilenceCardUnlocked(world, epId, options));
}

/**
 * Subtle physical patina of the player's Caderno do Porão (§2) — strictly visual/material,
 * NEVER diagnostic or evaluative.
 */
export function getCadernoPersonalityTraits(world: WorldState): {
  hasCoffeeRing: boolean;
  hasWaxImprint: boolean;
  hasCharcoalSketch: boolean;
  hasLabeledVial: boolean;
  bookmarkRibbons: number;
  patinaSubtitle: string;
} {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const hasCoffeeRing = world.savedDrinks.length > 0 || world.coffeeRings.length > 0;
  const hasWaxImprint = Boolean(nb.sealedLetter007?.paper?.sealed);
  const hasCharcoalSketch =
    world.journalEntries.length > 0 ||
    nb.writings.some((w) => (w.strokes?.length ?? 0) > 0) ||
    nb.vestiges.some(
      (v) => (v.paper?.strokes.length ?? 0) > 0 || (v.fire?.strokes.length ?? 0) > 0
    );
  const hasLabeledVial = Boolean(nb.personalJar003);
  const totalTouches =
    nb.writings.length + nb.vestiges.length + nb.savedSilenceCards.length + world.savedDrinks.length;
  const bookmarkRibbons = Math.min(3, Math.max(1, Math.ceil(totalTouches / 3)));

  let patinaSubtitle = 'Folhas de algodão ainda serenas à espera do seu ritmo';
  if (hasWaxImprint && hasLabeledVial) {
    patinaSubtitle = 'Lombada gasta pelo uso, marca discreta de lacre e anotações conservadas';
  } else if (hasWaxImprint) {
    patinaSubtitle = 'Entre as páginas, um leve aroma de cera quente e papel dobrado';
  } else if (hasCharcoalSketch) {
    patinaSubtitle = 'Margens marcadas por traços de tinta e pequenas lembranças da mesa';
  } else if (hasCoffeeRing) {
    patinaSubtitle = 'Um aro discreto de café pousou sobre a borda da folha de guarda';
  } else if (nb.writings.length > 0) {
    patinaSubtitle = 'Algumas páginas já guardam sua própria caligrafia silenciosa';
  }

  return {
    hasCoffeeRing,
    hasWaxImprint,
    hasCharcoalSketch,
    hasLabeledVial,
    bookmarkRibbons,
    patinaSubtitle,
  };
}

/**
 * §8 Preparation for the five Rupturas of Nigredo:
 * Cleanly surfaces personal creations that future Rupturas may retrieve optionally,
 * without modifying authorial texts or making any personal creation mandatory.
 */
export function getRetrievablePersonalCreationsForRuptura(world: WorldState): {
  personalJar003: PersonalJarCreation | null;
  sealedLetter007: PersonalVestigeArtifact | null;
  doorPaper010: PersonalVestigeArtifact | null;
  vestiges: PersonalVestigeArtifact[];
  writingsCount: number;
} {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  return {
    personalJar003: nb.personalJar003,
    sealedLetter007: nb.sealedLetter007,
    doorPaper010: nb.doorPaper010,
    vestiges: [...nb.vestiges],
    writingsCount: nb.writings.length,
  };
}

// ---------------------------------------------------------------------------
// Private Local Export & Silence Card Formatting (§3 & §7)
// ---------------------------------------------------------------------------

export function formatSilenceCardPlainText(episodeId: UltimoGoleEpisodeId): string {
  const card = GOLE_DE_SILENCIO_CARDS[episodeId];
  return [
    `CAFÉ COM O BODE — NIGREDO`,
    `${card.cupLabel}`,
    `Gole de Silêncio · ${card.closingTitle}`,
    '',
    `“${card.epigraph}”`,
    '',
    ...card.prompts.map((p) => `— ${p}`),
    '',
    card.quietInvitation,
  ].join('\n');
}

export function exportPersonalWritingsAsText(world: WorldState): string {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const lines: string[] = [
    'CAFÉ COM O BODE — NIGREDO',
    'CADERNO DO PORÃO · ESCRITOS E VESTÍGIOS PESSOAIS',
    `Exportado localmente em ${new Date().toLocaleDateString('pt-BR')}`,
    '==================================================',
    '',
  ];

  const sortedWritings = [...nb.writings].sort((a, b) => a.order - b.order);
  if (sortedWritings.length > 0) {
    lines.push('ESCRITOS PESSOAIS', '-----------------');
    for (const page of sortedWritings) {
      lines.push(`\n[${page.title}${page.episodeId ? ` · Xícara ${page.episodeId}` : ''}]`);
      if (page.promptLabels && page.promptValues) {
        page.promptLabels.forEach((label, idx) => {
          const val = page.promptValues?.[idx]?.trim();
          lines.push(`${label} ${val || '(em aberto)'}`);
        });
      }
      if (page.body.trim()) {
        lines.push(page.body.trim());
      }
    }
    lines.push('');
  }

  if (world.playerNotes.trim()) {
    lines.push('ANOTAÇÕES LIVRES DA NOITE', '-------------------------', world.playerNotes.trim(), '');
  }

  if (nb.vestiges.length > 0) {
    lines.push('VESTÍGIOS E CRIAÇÕES CONSERVADAS', '--------------------------------');
    for (const v of nb.vestiges) {
      lines.push(`\n• ${v.title} (${STORAGE_LOCATION_LABELS[v.location]})`);
      lines.push(`  ${v.summary}`);
      if (v.paper && !v.paper.sealed) {
        const frontText = [...v.paper.frontPromptValues, v.paper.frontBody]
          .map((s) => s.trim())
          .filter(Boolean)
          .join(' / ');
        const backText = [...v.paper.backPromptValues, v.paper.backBody]
          .map((s) => s.trim())
          .filter(Boolean)
          .join(' / ');
        if (frontText) lines.push(`  Frente: ${frontText}`);
        if (backText) lines.push(`  Verso: ${backText}`);
      } else if (v.paper?.sealed) {
        lines.push('  (Conteúdo permanece lacrado sob cera.)');
      }
      if (v.simNao?.phrase.trim()) {
        lines.push(`  Frase: ${v.simNao.phrase.trim()}`);
      }
      if (v.fire?.phrase.trim()) {
        lines.push(`  Fogo: ${v.fire.phrase.trim()}`);
      }
    }
    lines.push('');
  }

  if ((nb.correspondence ?? []).length > 0) {
    lines.push('CORRESPONDÊNCIAS E CARTAS', '-------------------------');
    for (const letter of nb.correspondence ?? []) {
      const originLabel = letter.author === 'bode' ? 'O Bode' : 'Você';
      lines.push(
        `\n• ${letter.title} (${originLabel} · ${STORAGE_LOCATION_LABELS[letter.location]})`
      );
      if (letter.sealed) {
        lines.push('  (Conteúdo permanece lacrado sob cera.)');
      } else {
        const bodyText = letter.paper.frontBody.trim();
        lines.push(bodyText ? `  ${bodyText}` : '  (Folha silenciosa em aberto.)');
      }
    }
    lines.push('');
  }

  if (world.savedDrinks.length > 0) {
    lines.push('BEBIDAS CONSERVADAS', '-------------------');
    for (const drink of world.savedDrinks) {
      lines.push(`• ${drink.name}: ${drink.description}`);
      if (drink.bodyNote) lines.push(`  “${drink.bodyNote}”`);
    }
  }

  return lines.join('\n').trim() + '\n';
}

export const SEALED_LETTER_PRIVACY_DISCLOSURE =
  'O lacre de cera é uma convenção narrativa e de interface para proteger sua leitura cotidiana, e não criptografia forte. Os dados são conservados apenas localmente neste dispositivo e o armazenamento local não é inviolável.';

function sanitizeVestigeForOpenExport(vestige: PersonalVestigeArtifact): Record<string, unknown> {
  if (vestige.paper?.sealed) {
    return {
      id: vestige.id,
      kind: vestige.kind,
      episodeId: vestige.episodeId,
      title: vestige.title,
      summary: 'Carta conservada sob lacre de cera (conteúdo omitido na exportação comum).',
      location: vestige.location,
      sealed: true,
      waxColor: vestige.paper.waxColor,
      conteudoOmitidoPorLacre: true,
      createdAt: vestige.createdAt,
      updatedAt: vestige.updatedAt,
    };
  }
  return { ...vestige };
}

function sanitizeCorrespondenceForOpenExport(
  letter: NonNullable<PersonalNotebookState['correspondence']>[number]
): Record<string, unknown> {
  if (letter.sealed) {
    return {
      id: letter.id,
      author: letter.author,
      originEpisodeId: letter.originEpisodeId,
      title: letter.title,
      location: letter.location,
      sealed: true,
      sealBroken: letter.sealBroken,
      waxColor: letter.paper.waxColor,
      conteudoOmitidoPorLacre: true,
      createdAt: letter.createdAt,
      updatedAt: letter.updatedAt,
    };
  }
  return { ...letter };
}

export const FULL_BACKUP_DRAFT_DISCLOSURE =
  'O backup completo inclui também cartas lacradas, rascunhos inacabados de cada manhã e rascunhos de correspondência em aberto.';

/**
 * Common private JSON export (§3, §4 & §10): EXCLUDES sealed letter body text and unfinished
 * personal drafts by default so private work-in-progress remains respected outside the game
 * unless the player explicitly requests a full backup.
 */
export function exportPersonalWritingsAsJson(
  world: WorldState,
  options?: { includeSealedContent?: boolean }
): string {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const includeSealed = Boolean(options?.includeSealedContent);
  const correspondenceList = nb.correspondence ?? [];

  const basePayload: Record<string, unknown> = {
    obra: 'Café com o Bode — Nigredo',
    origem: includeSealed ? 'backup_completo_local_privado' : 'exportacao_local_privada',
    modoExportacao: includeSealed ? 'backup_completo' : 'aberta_sem_lacres',
    incluiCartasLacradas: includeSealed,
    incluiRascunhosInacabados: includeSealed,
    avisoPrivacidade: includeSealed
      ? `${SEALED_LETTER_PRIVACY_DISCLOSURE} ${FULL_BACKUP_DRAFT_DISCLOSURE}`
      : SEALED_LETTER_PRIVACY_DISCLOSURE,
    exportadoEm: new Date().toISOString(),
    anotacoesLivres: world.playerNotes,
    escritosPessoais: [...nb.writings].sort((a, b) => a.order - b.order),
    vestigiosPessoais: includeSealed
      ? nb.vestiges
      : nb.vestiges.map((v) => sanitizeVestigeForOpenExport(v)),
    correspondenciasPessoais: includeSealed
      ? correspondenceList
      : correspondenceList.map((c) => sanitizeCorrespondenceForOpenExport(c)),
    cartoesGoleDeSilencioGuardados: nb.savedSilenceCards,
    frascoPessoal003: nb.personalJar003,
    bebidasConservadas: world.savedDrinks,
    criacoesLivres: nb.creativePieces ?? [],
  };

  if (includeSealed) {
    basePayload.rascunhosPorEpisodio = nb.draftsByEpisode ?? {};
    basePayload.rascunhoCorrespondencia = nb.correspondenceDraft ?? null;
    basePayload.fechamentosConcluidos = nb.completedClosings ?? [];
    basePayload.anatomiaLidaIds = nb.anatomiaReadIds ?? [];
    basePayload.cartaLacrada007 = nb.sealedLetter007 ?? null;
    basePayload.papelPorta010 = nb.doorPaper010 ?? null;
  }

  return JSON.stringify(basePayload, null, 2);
}

/**
 * Explicit full local backup export (§3 & §10): includes sealed letter contents and
 * unfinished personal drafts ONLY when expressly chosen by the player, accompanied by
 * a clear non-cryptographic privacy disclaimer.
 */
export function exportFullPersonalBackupAsJson(world: WorldState): string {
  return exportPersonalWritingsAsJson(world, { includeSealedContent: true });
}
