import { EpisodeId, WorldState } from './types';
import { NigredoRuptureId } from './dramaturgia';
import { createInitialPersonalNotebookState } from './ultimoGole';

/**
 * A Anatomia do Invisível — Architectural Preparation (§14).
 *
 * The complete book comprises 22 authorial unveilings across the full alchemy cycle,
 * opening with the 5 unveilings of Nigredo (I — O Exílio through V — O Retorno).
 *
 * Strict architectural commitments:
 * - NEVER anticipate `I — O Exílio` or any unveiling into mornings 001–010.
 * - Unlock ONLY after the corresponding Ruptura is genuinely completed
 *   (e.g., `I — O Exílio` requires BOTH Cup 017 AND `ruptura_1`).
 * - NEVER invent pseudo-authorial manuscript prose or rewrite official literary text.
 * - Provide a clean manuscript registration hook (`registerAuthorialUnveilingManuscript`)
 *   so official authorial texts drop straight into the contemplative continuous reader.
 * - Zero dialogue choices, zero quizzes, zero exercises; supports pause and full narration.
 */

export type AlchemyPhaseId = 'nigredo' | 'albedo' | 'citrinitas' | 'rubedo';

export type NigredoUnveilingId =
  | 'nigredo_1_exilio'
  | 'nigredo_2_matriz'
  | 'nigredo_3_recepcao'
  | 'nigredo_4_copresenca'
  | 'nigredo_5_retorno';

export interface AnatomiaUnveilingSpec {
  id: string;
  order: number; // 1..22
  romanIndex: string;
  title: string;
  phase: AlchemyPhaseId;
  phaseLabel: string;
  requiredEpisodes: readonly string[];
  requiredRupture: NigredoRuptureId | null;
  thresholdNote: string;
  /** Official authorial manuscript paragraphs; null until inserted verbatim by the author */
  manuscriptParagraphs: readonly string[] | null;
}

export const TOTAL_ANATOMIA_UNVEILINGS = 22;

export const NIGREDO_UNVEILINGS: readonly AnatomiaUnveilingSpec[] = [
  {
    id: 'nigredo_1_exilio',
    order: 1,
    romanIndex: 'I',
    title: 'I — O Exílio',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal I',
    requiredEpisodes: ['017', 'ruptura_1'],
    requiredRupture: 'ruptura_1',
    thresholdNote: 'Desbloqueado após a Xícara 017 e a Primeira Ruptura.',
    manuscriptParagraphs: null,
  },
  {
    id: 'nigredo_2_matriz',
    order: 2,
    romanIndex: 'II',
    title: 'II — A Matriz',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal II',
    requiredEpisodes: ['034', 'ruptura_2'],
    requiredRupture: 'ruptura_2',
    thresholdNote: 'Desbloqueado após a Segunda Ruptura da Nigredo.',
    manuscriptParagraphs: null,
  },
  {
    id: 'nigredo_3_recepcao',
    order: 3,
    romanIndex: 'III',
    title: 'III — A Recepção',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal III',
    requiredEpisodes: ['051', 'ruptura_3'],
    requiredRupture: 'ruptura_3',
    thresholdNote: 'Desbloqueado após a Terceira Ruptura da Nigredo.',
    manuscriptParagraphs: null,
  },
  {
    id: 'nigredo_4_copresenca',
    order: 4,
    romanIndex: 'IV',
    title: 'IV — A Copresença',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal IV',
    requiredEpisodes: ['068', 'ruptura_4'],
    requiredRupture: 'ruptura_4',
    thresholdNote: 'Desbloqueado após a Quarta Ruptura da Nigredo.',
    manuscriptParagraphs: null,
  },
  {
    id: 'nigredo_5_retorno',
    order: 5,
    romanIndex: 'V',
    title: 'V — O Retorno',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal V',
    requiredEpisodes: ['085', 'ruptura_5'],
    requiredRupture: 'ruptura_5',
    thresholdNote: 'Desbloqueado após a Quinta Ruptura — encerramento da Nigredo.',
    manuscriptParagraphs: null,
  },
] as const;

const manuscriptRegistry = new Map<string, readonly string[]>();

/**
 * Registers verbatim authorial manuscript paragraphs for an unveiling without altering
 * its narrative gating or structure (§14).
 */
export function registerAuthorialUnveilingManuscript(
  unveilingId: string,
  paragraphs: readonly string[]
): void {
  const cleaned = paragraphs.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length > 0) {
    manuscriptRegistry.set(unveilingId, cleaned);
  }
}

export function clearRegisteredManuscriptsForTests(): void {
  manuscriptRegistry.clear();
}

export function getAnatomiaUnveiling(id: string): AnatomiaUnveilingSpec | null {
  const base = NIGREDO_UNVEILINGS.find((u) => u.id === id);
  if (!base) return null;
  const injected = manuscriptRegistry.get(id);
  return injected ? { ...base, manuscriptParagraphs: injected } : base;
}

export function listNigredoUnveilings(): AnatomiaUnveilingSpec[] {
  return NIGREDO_UNVEILINGS.map((u) => {
    const injected = manuscriptRegistry.get(u.id);
    return injected ? { ...u, manuscriptParagraphs: injected } : u;
  });
}

/**
 * Strict post-Ruptura availability gate (§14).
 * Guarantees `I — O Exílio` and all subsequent unveilings NEVER unlock during mornings 001–010.
 */
export function isAnatomiaUnveilingUnlocked(
  world: WorldState,
  unveilingId: string
): boolean {
  const spec = NIGREDO_UNVEILINGS.find((u) => u.id === unveilingId);
  if (!spec) return false;
  const completed: readonly string[] = world.dramaturgia.completedEpisodes;
  return spec.requiredEpisodes.every((epId) => completed.includes(epId));
}

export function getUnlockedAnatomiaUnveilings(world: WorldState): AnatomiaUnveilingSpec[] {
  return listNigredoUnveilings().filter((u) => isAnatomiaUnveilingUnlocked(world, u.id));
}

export function markAnatomiaUnveilingRead(world: WorldState, unveilingId: string): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const existing = nb.anatomiaReadIds ?? [];
  if (existing.includes(unveilingId)) return world;
  return {
    ...world,
    personalNotebook: {
      ...nb,
      anatomiaReadIds: [...existing, unveilingId],
    },
  };
}
