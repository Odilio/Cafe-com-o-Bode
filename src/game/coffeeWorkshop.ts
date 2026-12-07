import {
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  WorldState,
} from './types';
import { createInitialPersonalNotebookState } from './ultimoGole';

/**
 * Real Material Coffee Workshop (§9).
 *
 * Ensures every conserved personal coffee strictly reflects actual physical cup state
 * (fill, heat, sugar scoops, stirred state, roast, grind, aroma, vessel), supports
 * re-brewing in later mornings, and offers purely material, non-diagnostic Bode reactions.
 */

export type CoffeeVesselChoice =
  | 'porcelana_branca'
  | 'porcelana_trincada'
  | 'vidro_espesso'
  | 'barro_escuro';

export interface CoffeeWorkshopInput {
  name: string;
  grain: CoffeeGrainId;
  grindFineness: number; // 20..90
  aroma: CoffeeAromaId;
  aromaInfusion?: boolean;
  vessel: CoffeeVesselChoice;
  fill: number; // 0.2..1.0 (derived from real cup fill or poured level)
  heat: number; // 0.2..0.98 (derived from real cup heat)
  sugarScoops: number; // 0..4 (derived from real cup sugarScoops)
  stirred: boolean; // derived from real cup stirred state
  tastingNote: string;
}

export const COFFEE_GRAIN_LABELS: Record<CoffeeGrainId, string> = {
  meia_noite: 'Torra Meia-Noite (intensa e seca)',
  cinza_antiga: 'Cinza Antiga (amadeirada e equilibrada)',
  raiz_funda: 'Raiz Funda (terrosa e encorpada)',
  orvalho_vidro: 'Orvalho de Vidro (suave e translúcida)',
};

export const COFFEE_AROMA_LABELS: Record<CoffeeAromaId, string> = {
  cardamomo: 'Semente de cardamomo',
  laranja_queimada: 'Casca de laranja queimada',
  musgo_doce: 'Musgo doce da mata',
  cedro_fumaca: 'Cedro e fumaça leve',
};

export const COFFEE_VESSEL_LABELS: Record<CoffeeVesselChoice, string> = {
  porcelana_branca: 'Porcelana branca simples',
  porcelana_trincada: 'Porcelana de fio sutil',
  vidro_espesso: 'Copo de vidro espesso',
  barro_escuro: 'Xícara de barro escuro',
};

const GRAIN_COLOR_MAP: Record<CoffeeGrainId, string> = {
  meia_noite: '#1d120b',
  cinza_antiga: '#2d1c11',
  raiz_funda: '#24150c',
  orvalho_vidro: '#3b2414',
};

const GRAIN_RESONANCE_MAP: Record<CoffeeGrainId, CoffeeDrink['resonanceTag']> = {
  meia_noite: 'sombra',
  cinza_antiga: 'vapor',
  raiz_funda: 'botanica',
  orvalho_vidro: 'estrela',
};

export function describeHeatLevel(heat: number): 'Quente' | 'Morno' | 'Frio' {
  if (heat >= 0.68) return 'Quente';
  if (heat >= 0.34) return 'Morno';
  return 'Frio';
}

export function describeGrindLevel(grindFineness: number): string {
  if (grindFineness >= 72) return 'moagem fina';
  if (grindFineness >= 44) return 'moagem média';
  return 'moagem grossa';
}

/**
 * Extracts truthful initial workshop defaults from the player's actual cup on the table (§9).
 */
export function deriveCoffeeWorkshopFromCup(world: WorldState): CoffeeWorkshopInput {
  const cup = world.tableObjects.xicara;
  const current = world.currentDrink;
  const fill = cup.fill > 0.05 ? Number(Math.max(0.2, Math.min(1, cup.fill)).toFixed(2)) : 0.82;
  const heat = cup.fill > 0.05 ? Number(Math.max(0.2, Math.min(0.98, cup.heat)).toFixed(2)) : 0.88;
  const sugarScoops = Math.max(
    0,
    Math.min(4, cup.sugarScoops ?? world.encounter008.sugarScoopsAdded ?? 0)
  );
  const stirred =
    typeof cup.stirred === 'boolean'
      ? cup.stirred
      : (world.encounter008.stirCount ?? 0) > 0;

  return {
    name: current?.name || 'Meu Café da Oitava Manhã',
    grain: current?.grain ?? 'cinza_antiga',
    grindFineness: current?.grindFineness ?? 58,
    aroma: current?.aroma ?? 'cedro_fumaca',
    aromaInfusion: current?.aromaInfusion ?? false,
    vessel: (current?.vessel as CoffeeVesselChoice | undefined) ?? 'porcelana_branca',
    fill,
    heat,
    sugarScoops,
    stirred,
    tastingNote: '',
  };
}

/**
 * Builds a conserved CoffeeDrink strictly from real material parameters and synchronizes
 * the cup on the café table (`fill`, `heat`, `sugarScoops`, `stirred`) + savedDrinks + vestige (§9).
 */
export function brewAndConserveCoffeeWorkshop(
  world: WorldState,
  input: CoffeeWorkshopInput
): { world: WorldState; drink: CoffeeDrink } {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const safeFill = Number(Math.max(0.2, Math.min(1, input.fill)).toFixed(2));
  const safeHeat = Number(Math.max(0.2, Math.min(0.98, input.heat)).toFixed(2));
  const safeGrind = Math.round(Math.max(20, Math.min(90, input.grindFineness)));
  const safeSugar = Math.max(0, Math.min(4, Math.round(input.sugarScoops)));
  const cleanName = input.name.trim() || 'Café do meu gosto';
  const tempLabel = describeHeatLevel(safeHeat);
  const grindLabel = describeGrindLevel(safeGrind);
  const withAroma = input.aromaInfusion ?? true;

  const sugarText =
    safeSugar === 0
      ? 'sem açúcar'
      : `${safeSugar} ${safeSugar === 1 ? 'colher de açúcar' : 'colheres de açúcar'}${input.stirred ? ' bem mexido' : ' descansando no fundo'}`;

  const aromaText = withAroma
    ? COFFEE_AROMA_LABELS[input.aroma].toLowerCase()
    : 'aroma puro de café';

  const drinkId = `cafe_oficina_${nowMs}`;
  const drink: CoffeeDrink = {
    id: drinkId,
    name: cleanName,
    grain: input.grain,
    aroma: input.aroma,
    method: safeGrind >= 72 ? 'bule_cobre' : safeGrind >= 44 ? 'sifao' : 'prensa',
    colorHex: GRAIN_COLOR_MAP[input.grain],
    steamStrength: Number(Math.max(0.45, Math.min(1, safeHeat)).toFixed(2)),
    resonanceTag: GRAIN_RESONANCE_MAP[input.grain],
    description: `${COFFEE_GRAIN_LABELS[input.grain].split(' (')[0]}, ${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}, ${aromaText}, em ${COFFEE_VESSEL_LABELS[input.vessel].toLowerCase()} (${Math.round(safeFill * 100)}% da xícara).`,
    createdAt: nowMs,
    prepMode: 'artesanal',
    grindFineness: safeGrind,
    pourRhythm: safeHeat >= 0.72 ? 52 : 70,
    aromaInfusion: withAroma,
    initialFill: safeFill,
    initialHeat: safeHeat,
    bodyNote:
      input.tastingNote.trim() ||
      `Preparado conscientemente (${tempLabel.toLowerCase()}, ${sugarText}, ${Math.round(safeFill * 100)}% cheio).`,
    sugarScoops: safeSugar,
    vessel: input.vessel,
  };

  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const vestigeId = 'vestigio_cafe_008';
  const existingVestige = nb.vestiges.find((v) => v.id === vestigeId);
  const nextVestige = {
    id: vestigeId,
    kind: 'cafe_escolhido_008' as const,
    episodeId: '008' as const,
    title: cleanName,
    summary: drink.description,
    location: existingVestige?.location ?? ('caderno' as const),
    drinkId,
    createdAt: existingVestige?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const nextDrafts = { ...(nb.draftsByEpisode ?? {}) };
  delete nextDrafts['008'];

  const nextWorld: WorldState = {
    ...world,
    currentDrink: drink,
    savedDrinks: [drink, ...world.savedDrinks.filter((d) => d.id !== drinkId)],
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        name: cleanName,
        subtitle: `${tempLabel} · ${sugarText}`,
        fill: safeFill,
        heat: safeHeat,
        active: safeFill > 0.02,
        sugarScoops: safeSugar,
        stirred: input.stirred,
      },
    },
    encounter008: {
      ...world.encounter008,
      sugarScoopsAdded: safeSugar,
      stirCount: input.stirred ? Math.max(1, world.encounter008.stirCount ?? 0) : 0,
      sweetenerChoice: safeSugar > 0 ? 'sweetened' : 'pure',
    },
    personalNotebook: {
      ...nb,
      vestiges: existingVestige
        ? nb.vestiges.map((v) => (v.id === vestigeId ? nextVestige : v))
        : [...nb.vestiges, nextVestige],
      completedClosings: nb.completedClosings.includes('008')
        ? nb.completedClosings
        : [...nb.completedClosings, '008'],
      draftsByEpisode: nextDrafts,
    },
  };

  return { world: nextWorld, drink };
}

/**
 * Re-brews any conserved coffee recipe onto the active café table in another morning (§9).
 */
export function rebrewSavedCoffeeOnTable(
  world: WorldState,
  drinkId: string
): { world: WorldState; drink: CoffeeDrink | null; impression: string } {
  const drink = world.savedDrinks.find((d) => d.id === drinkId) ?? null;
  if (!drink) {
    return {
      world,
      drink: null,
      impression: 'Essa receita não está disponível no caderno.',
    };
  }
  const safeFill = Number(Math.max(0.2, Math.min(1, drink.initialFill || 0.85)).toFixed(2));
  const safeHeat = Number(Math.max(0.25, Math.min(0.96, drink.initialHeat || 0.88)).toFixed(2));
  const safeSugar = Math.max(0, Math.min(4, Math.round(drink.sugarScoops ?? 0)));
  const tempLabel = describeHeatLevel(safeHeat);

  const nextWorld: WorldState = {
    ...world,
    currentDrink: drink,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        name: drink.name,
        subtitle: `${tempLabel} · ${safeSugar === 0 ? 'sem açúcar' : `${safeSugar} colh.`}`,
        fill: safeFill,
        heat: safeHeat,
        active: true,
        sugarScoops: safeSugar,
        stirred: true,
      },
      bule: {
        ...world.tableObjects.bule,
        heat: Math.max(world.tableObjects.bule.heat, safeHeat),
      },
    },
    lastObservation: `Você preparou novamente “${drink.name}” sobre a mesa.`,
  };

  return {
    world: nextWorld,
    drink,
    impression: `“${drink.name}” repousa novamente na xícara, ${tempLabel.toLowerCase()} e pronto no seu ritmo.`,
  };
}

/**
 * Purely material, sensory, non-diagnostic reaction when the player offers a prepared cup to O Bode (§9).
 * NEVER diagnoses, scores, or interprets the player's psychology.
 */
export function getBodeMaterialCoffeeReaction(
  drink: CoffeeDrink,
  cup?: { heat?: number; sugarScoops?: number; stirred?: boolean; fill?: number }
): string {
  const heat = cup?.heat ?? drink.initialHeat ?? 0.85;
  const sugar = cup?.sugarScoops ?? drink.sugarScoops ?? 0;
  const stirred = cup?.stirred ?? true;
  const fill = cup?.fill ?? drink.initialFill ?? 0.85;

  const tempDesc =
    heat >= 0.72
      ? 'O vapor ainda sobe inteiro da borda.'
      : heat >= 0.4
        ? 'Está morno na medida de segurar com as duas mãos.'
        : 'Já perdeu o calor vivo; o aroma ficou mais quieto.';

  const flavorDesc =
    drink.grain === 'meia_noite'
      ? 'A torra escura deixa um amargor firme na língua.'
      : drink.grain === 'orvalho_vidro'
        ? 'A torra suave deixa passar uma acidez leve, quase de chuva.'
        : drink.grain === 'raiz_funda'
          ? 'O grão de raiz funda tem peso terroso no gole.'
          : 'A torra cinza-antiga segura o corpo sem pressa.';

  const sugarDesc =
    sugar === 0
      ? 'Sem açúcar — dá para sentir o grão nu.'
      : stirred
        ? 'O açúcar assentou no líquido de modo uniforme.'
        : 'Um pouco do açúcar ainda descansa no fundo da porcelana.';

  const aromaNote = drink.aromaInfusion
    ? ` O toque de ${COFFEE_AROMA_LABELS[drink.aroma].toLowerCase()} chega antes do gole.`
    : '';

  const fillNote = fill <= 0.35 ? ' Uma medida curta e concentrada.' : '';

  return `O Bode cheira a xícara, prova um gole calmo e devolve o olhar sereno: “${tempDesc} ${flavorDesc} ${sugarDesc}${aromaNote}${fillNote}”`;
}
