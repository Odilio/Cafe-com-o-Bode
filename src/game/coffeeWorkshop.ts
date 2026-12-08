import {
  BodeCoffeeServiceState,
  BodePose,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  TabletopWorkshopDraftState,
  WorldState,
} from './types';
import {
  LiquidTransferStopReason,
  transferKettleLiquidToCup,
} from './liquidTransfer';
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
    stirred: Boolean(input.stirred),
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
 * §2: Selects a conserved recipe to prepare in the coffee workshop.
 * Configures ONLY `coffeeWorkshopTable` (grain, grind, aroma, vessel, name, note)
 * WITHOUT modifying `tableObjects.xicara`, `tableObjects.bule`, or `currentDrink`.
 */
export function selectSavedCoffeeRecipeForWorkshop(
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

  const prevWs = getTabletopWorkshopState(world);
  const impression = `Receita “${drink.name}” separada na oficina. Moa o grão e despeje a água do bule quando quiser prepará-la.`;

  const nextWorld: WorldState = {
    ...world,
    coffeeWorkshopTable: {
      ...prevWs,
      grain: drink.grain,
      grindFineness: drink.grindFineness,
      aroma: drink.aroma,
      aromaInfusion: drink.aromaInfusion,
      vessel: (drink.vessel as CoffeeVesselChoice | undefined) ?? 'porcelana_branca',
      recipeName: drink.name,
      tastingNote: drink.bodyNote,
      lastGestureNote: impression,
    },
    lastObservation: impression,
  };

  return {
    world: nextWorld,
    drink,
    impression,
  };
}

/**
 * Compatibility alias that delegates strictly to `selectSavedCoffeeRecipeForWorkshop` (§2).
 * Never fills the cup, never alters kettle heat/fill, and never overwrites `currentDrink`.
 */
export function rebrewSavedCoffeeOnTable(
  world: WorldState,
  drinkId: string
): { world: WorldState; drink: CoffeeDrink | null; impression: string } {
  return selectSavedCoffeeRecipeForWorkshop(world, drinkId);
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

// ---------------------------------------------------------------------------
// Direct Tabletop Artisanal Coffee Workshop Gestures (§1)
// ---------------------------------------------------------------------------

export const REQUIRED_BREW_DOSE_GRAMS = 8;

export const DEFAULT_TABLETOP_WORKSHOP: TabletopWorkshopDraftState = {
  grain: 'cinza_antiga',
  grindFineness: 56,
  grindTurns: 0,
  groundCoffeeGrams: 0,
  aroma: 'cedro_fumaca',
  aromaInfusion: false,
  vessel: 'porcelana_branca',
  recipeName: '',
  tastingNote: '',
  lastGestureNote: 'Grãos, moedor de latão, água quente e porcelana descansam sobre o carvalho.',
};

export function getTabletopWorkshopState(world: WorldState): TabletopWorkshopDraftState {
  if (world.coffeeWorkshopTable) {
    return {
      ...DEFAULT_TABLETOP_WORKSHOP,
      ...world.coffeeWorkshopTable,
      groundCoffeeGrams:
        typeof world.coffeeWorkshopTable.groundCoffeeGrams === 'number' &&
        Number.isFinite(world.coffeeWorkshopTable.groundCoffeeGrams)
          ? Math.max(0, world.coffeeWorkshopTable.groundCoffeeGrams)
          : DEFAULT_TABLETOP_WORKSHOP.groundCoffeeGrams,
    };
  }
  const cur = world.currentDrink;
  return {
    ...DEFAULT_TABLETOP_WORKSHOP,
    grain: cur?.grain ?? DEFAULT_TABLETOP_WORKSHOP.grain,
    grindFineness: cur?.grindFineness ?? DEFAULT_TABLETOP_WORKSHOP.grindFineness,
    aroma: cur?.aroma ?? DEFAULT_TABLETOP_WORKSHOP.aroma,
    aromaInfusion: cur?.aromaInfusion ?? DEFAULT_TABLETOP_WORKSHOP.aromaInfusion,
    vessel: (cur?.vessel as CoffeeVesselChoice | undefined) ?? DEFAULT_TABLETOP_WORKSHOP.vessel,
  };
}

function buildBrewedDrinkFromTable(
  world: WorldState,
  ws: TabletopWorkshopDraftState,
  realFill: number,
  realHeat: number
): CoffeeDrink {
  const cup = world.tableObjects.xicara;
  const safeFill = Number(Math.max(0, Math.min(1, realFill)).toFixed(4));
  const safeHeat = Number(Math.max(0, Math.min(1, realHeat)).toFixed(4));
  const safeSugar = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? 0)));
  const stirred = Boolean(cup.stirred);
  const tempLabel = describeHeatLevel(safeHeat);
  const grindLabel = describeGrindLevel(ws.grindFineness);
  const sugarText =
    safeSugar === 0
      ? 'sem açúcar'
      : `${safeSugar} ${safeSugar === 1 ? 'colher de açúcar' : 'colheres de açúcar'}${stirred ? ' bem mexido' : ' no fundo'}`;
  const aromaText = ws.aromaInfusion
    ? COFFEE_AROMA_LABELS[ws.aroma].toLowerCase()
    : 'aroma puro de café';
  const name = ws.recipeName.trim() || `${COFFEE_GRAIN_LABELS[ws.grain].split(' (')[0]} da Mesa`;

  return {
    id: `cafe_mesa_${Date.now()}`,
    name,
    grain: ws.grain,
    aroma: ws.aroma,
    method: ws.grindFineness >= 72 ? 'bule_cobre' : ws.grindFineness >= 44 ? 'sifao' : 'prensa',
    colorHex: GRAIN_COLOR_MAP[ws.grain],
    steamStrength: Number(Math.max(0, Math.min(1, safeHeat)).toFixed(2)),
    resonanceTag: GRAIN_RESONANCE_MAP[ws.grain],
    description: `${COFFEE_GRAIN_LABELS[ws.grain].split(' (')[0]}, ${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}, ${aromaText}, em ${COFFEE_VESSEL_LABELS[ws.vessel].toLowerCase()}.`,
    createdAt: Date.now(),
    prepMode: 'artesanal',
    grindFineness: ws.grindFineness,
    pourRhythm: safeHeat >= 0.72 ? 52 : 70,
    aromaInfusion: ws.aromaInfusion,
    initialFill: safeFill,
    initialHeat: safeHeat,
    bodyNote:
      ws.tastingNote.trim() ||
      `Preparado à mão sobre o carvalho (${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}).`,
    sugarScoops: safeSugar,
    stirred,
    vessel: ws.vessel,
  };
}

/**
 * §2: Selects grain for the NEXT brew — NEVER retroactively mutates `world.currentDrink`.
 */
export function selectWorkshopGrainOnTable(
  world: WorldState,
  grain: CoffeeGrainId
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const note = `Você separa os grãos de ${COFFEE_GRAIN_LABELS[grain].split(' (')[0]} no funil para o próximo preparo.`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grain,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    note,
  };
}

/**
 * §2: Adjusts grinder fineness independently of grinding turns and without altering any existing drink.
 */
export function adjustGrinderFinenessOnTable(
  world: WorldState,
  fineness: number
): { world: WorldState; grindFineness: number; note: string } {
  const prev = getTabletopWorkshopState(world);
  const nextFineness = Math.round(Math.max(20, Math.min(90, fineness)));
  const grindLabel = describeGrindLevel(nextFineness);
  const note = `Você regula o parafuso do moedor para ${grindLabel} (${nextFineness}%).`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grindFineness: nextFineness,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    grindFineness: nextFineness,
    note,
  };
}

/**
 * §2: Separates grinder fineness adjustment (`finer` / `coarser`) from continuous cranking (`turn`).
 * Turning the crank continuously produces more ground coffee and increments `grindTurns`
 * WITHOUT wrapping `grindFineness` back down and WITHOUT mutating `world.currentDrink`.
 */
export function crankGrinderOnTable(
  world: WorldState,
  mode: 'finer' | 'coarser' | 'turn' = 'turn'
): {
  world: WorldState;
  grindFineness: number;
  grindTurns: number;
  groundCoffeeGrams: number;
  note: string;
} {
  const prev = getTabletopWorkshopState(world);
  let nextFineness = prev.grindFineness;
  let nextTurns = prev.grindTurns;
  let nextGrams = prev.groundCoffeeGrams ?? 0;

  if (mode === 'coarser') {
    nextFineness = Math.max(20, prev.grindFineness - 12);
  } else if (mode === 'finer') {
    nextFineness = Math.min(90, prev.grindFineness + 12);
  } else {
    nextTurns = prev.grindTurns + 1;
    nextGrams = Math.min(48, Number((nextGrams + 4).toFixed(1)));
  }

  const grindLabel = describeGrindLevel(nextFineness);
  const note =
    mode === 'turn'
      ? `A manivela de latão completa uma volta; o pó fresco acumula (${nextGrams} g em ${grindLabel}).`
      : `O ajuste do moedor passa para ${grindLabel} (${nextFineness}%) para o próximo preparo.`;

  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grindFineness: nextFineness,
    grindTurns: nextTurns,
    groundCoffeeGrams: nextGrams,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    grindFineness: nextFineness,
    grindTurns: nextTurns,
    groundCoffeeGrams: nextGrams,
    note,
  };
}

/**
 * §2: Selects vessel for the NEXT brew — does NOT silently overwrite an existing prepared drink.
 */
export function selectWorkshopVesselOnTable(
  world: WorldState,
  vessel: CoffeeVesselChoice
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const cupHasLiquid = cup.fill > 0.02;
  const note = cupHasLiquid
    ? `Você separa ${COFFEE_VESSEL_LABELS[vessel].toLowerCase()} ao lado para o próximo preparo, preservando a xícara atual.`
    : `Você assenta ${COFFEE_VESSEL_LABELS[vessel].toLowerCase()} vazia sobre o carvalho.`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    vessel,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      tableObjects: cupHasLiquid
        ? world.tableObjects
        : {
            ...world.tableObjects,
            xicara: {
              ...cup,
              subtitle: COFFEE_VESSEL_LABELS[vessel],
            },
          },
      lastObservation: note,
    },
    note,
  };
}

/**
 * §2: Selects aroma for the NEXT brew — NEVER retroactively mutates `world.currentDrink`.
 */
export function setWorkshopAromaOnTable(
  world: WorldState,
  aroma: CoffeeAromaId,
  infused: boolean
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const note = infused
    ? `Você prepara um toque leve de ${COFFEE_AROMA_LABELS[aroma].toLowerCase()} junto ao pó para o próximo preparo.`
    : 'Você deixa o próximo preparo sem infusão aromática adicional.';
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    aroma,
    aromaInfusion: infused,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    note,
  };
}

export type WorkshopPourStopReason =
  | LiquidTransferStopReason
  | 'insufficient_grounds'
  | 'service_active';

/**
 * §3: Verifies whether enough freshly ground coffee (`>= REQUIRED_BREW_DOSE_GRAMS`)
 * is available in the workshop mill before initiating a new brew.
 */
export function checkWorkshopBrewDose(world: WorldState): {
  ok: boolean;
  availableGrams: number;
  requiredGrams: number;
  note: string;
} {
  const ws = getTabletopWorkshopState(world);
  const availableGrams =
    typeof ws.groundCoffeeGrams === 'number' && Number.isFinite(ws.groundCoffeeGrams)
      ? Math.max(0, ws.groundCoffeeGrams)
      : 0;
  if (availableGrams < REQUIRED_BREW_DOSE_GRAMS) {
    const missing = Math.max(0, Number((REQUIRED_BREW_DOSE_GRAMS - availableGrams).toFixed(1)));
    return {
      ok: false,
      availableGrams,
      requiredGrams: REQUIRED_BREW_DOSE_GRAMS,
      note: `Pó insuficiente no funil (${availableGrams} g). Moa mais grãos até completar ao menos ${REQUIRED_BREW_DOSE_GRAMS} g (faltam ${missing} g).`,
    };
  }
  return {
    ok: true,
    availableGrams,
    requiredGrams: REQUIRED_BREW_DOSE_GRAMS,
    note: '',
  };
}

/**
 * §3: Shared helper establishing brewed drink identity and consuming the 8 g dose ONCE
 * when starting a new workshop brew. Used by both `pourKettleIntoWorkshopCup` and
 * manual workshop pouring in `stepFreeKettlePour`.
 */
export function applyWorkshopBrewIdentityAndDose(
  world: WorldState,
  params: {
    cupWasEmpty: boolean;
    nextCupFill: number;
    nextCupHeat: number;
  }
): {
  nextDrink: CoffeeDrink;
  nextWorkshop: TabletopWorkshopDraftState;
  cupSubtitle: string;
  doseConsumedGrams: number;
} {
  const prev = getTabletopWorkshopState(world);
  const tempLabel = describeHeatLevel(params.nextCupHeat);

  const nextDrink: CoffeeDrink =
    params.cupWasEmpty || !world.currentDrink
      ? buildBrewedDrinkFromTable(world, prev, params.nextCupFill, params.nextCupHeat)
      : {
          ...world.currentDrink,
          initialFill: params.nextCupFill,
          initialHeat: params.nextCupHeat,
          steamStrength: Number(Math.max(0, Math.min(1, params.nextCupHeat)).toFixed(2)),
        };

  const currentGrams =
    typeof prev.groundCoffeeGrams === 'number' && Number.isFinite(prev.groundCoffeeGrams)
      ? Math.max(0, prev.groundCoffeeGrams)
      : 0;
  const doseConsumedGrams = params.cupWasEmpty ? REQUIRED_BREW_DOSE_GRAMS : 0;
  const remainingGrams = params.cupWasEmpty
    ? Math.max(0, Number((currentGrams - REQUIRED_BREW_DOSE_GRAMS).toFixed(1)))
    : currentGrams;

  const nextWorkshop: TabletopWorkshopDraftState = {
    ...prev,
    groundCoffeeGrams: remainingGrams,
  };

  const cupSubtitle = `${tempLabel} · ${COFFEE_GRAIN_LABELS[nextDrink.grain].split(' (')[0]}`;

  return {
    nextDrink,
    nextWorkshop,
    cupSubtitle,
    doseConsumedGrams,
  };
}

/**
 * §1, §2, §3 & §5: Pours real liquid from `tableObjects.bule` into `tableObjects.xicara`
 * using the single shared `transferKettleLiquidToCup` engine.
 * - Blocked while Bode is holding/drinking the cup (`bodeCoffeeService?.active`).
 * - Requires at least `REQUIRED_BREW_DOSE_GRAMS` (8 g) of ground coffee for a new brew;
 *   if insufficient, refuses BEFORE consuming any kettle liquid or creating a drink.
 * - Consumes 8 g ONCE on the first pour of a new brew, establishing real drink identity.
 */
export function pourKettleIntoWorkshopCup(
  world: WorldState,
  amount = 0.28
): {
  world: WorldState;
  fill: number;
  heat: number;
  transferred: number;
  stoppedReason: WorkshopPourStopReason;
  note: string;
} {
  const cup = world.tableObjects.xicara;
  if (world.bodeCoffeeService?.active) {
    const note = 'O Bode está com a xícara neste instante; aguarde ela retornar à madeira.';
    return {
      world,
      fill: cup.fill,
      heat: cup.heat,
      transferred: 0,
      stoppedReason: 'service_active',
      note,
    };
  }

  const prev = getTabletopWorkshopState(world);
  const bule = world.tableObjects.bule;
  const cupWasEmpty = cup.fill <= 0.02 || !world.currentDrink;

  if (cupWasEmpty) {
    const doseCheck = checkWorkshopBrewDose(world);
    if (!doseCheck.ok) {
      return {
        world: {
          ...world,
          coffeeWorkshopTable: {
            ...prev,
            lastGestureNote: doseCheck.note,
          },
          lastObservation: doseCheck.note,
        },
        fill: cup.fill,
        heat: cup.heat,
        transferred: 0,
        stoppedReason: 'insufficient_grounds',
        note: doseCheck.note,
      };
    }
  }

  const transfer = transferKettleLiquidToCup({
    buleFill: bule.fill,
    buleHeat: bule.heat,
    cupFill: cup.fill,
    cupHeat: cup.heat,
    desiredCupFraction: amount,
  });

  if (transfer.transferredCupFraction <= 0) {
    const note =
      transfer.stoppedReason === 'kettle_empty'
        ? 'O bule de cobre está vazio; nenhuma gota cai sobre o pó.'
        : transfer.stoppedReason === 'cup_full'
          ? 'A xícara já está cheia até a borda.'
          : 'Você mantém o bule imóvel sobre a mesa.';
    return {
      world,
      fill: cup.fill,
      heat: cup.heat,
      transferred: 0,
      stoppedReason: transfer.stoppedReason,
      note,
    };
  }

  const tempLabel = describeHeatLevel(transfer.nextCupHeat);
  const brewResult = applyWorkshopBrewIdentityAndDose(world, {
    cupWasEmpty,
    nextCupFill: transfer.nextCupFill,
    nextCupHeat: transfer.nextCupHeat,
  });

  const note =
    transfer.stoppedReason === 'kettle_empty'
      ? `As últimas gotas descem do bule — a xícara chega a ${Math.round(transfer.nextCupFill * 100)}% (${tempLabel.toLowerCase()}) e o bule esvazia.`
      : `A água desce do bule sobre o pó de ${describeGrindLevel(brewResult.nextDrink.grindFineness)} — a xícara chega a ${Math.round(transfer.nextCupFill * 100)}% (${tempLabel.toLowerCase()}).`;

  const nextWs: TabletopWorkshopDraftState = {
    ...brewResult.nextWorkshop,
    lastGestureNote: note,
  };

  const updatedWorld: WorldState = {
    ...world,
    currentDrink: brewResult.nextDrink,
    coffeeWorkshopTable: nextWs,
    tableObjects: {
      ...world.tableObjects,
      bule: {
        ...bule,
        fill: transfer.nextBuleFill,
        active: transfer.nextBuleFill > 0.02,
      },
      xicara: {
        ...cup,
        fill: transfer.nextCupFill,
        heat: transfer.nextCupHeat,
        active: transfer.nextCupFill > 0.01,
        subtitle: brewResult.cupSubtitle,
      },
    },
    lastObservation: note,
  };

  return {
    world: updatedWorld,
    fill: transfer.nextCupFill,
    heat: transfer.nextCupHeat,
    transferred: transfer.transferredCupFraction,
    stoppedReason: transfer.stoppedReason,
    note,
  };
}

/**
 * §2 & §5: Adds sugar to the EXISTING cup/drink — blocked while Bode service is active,
 * and NEVER overwrites grain/grind/aroma from next-brew ingredients.
 */
export function addSugarOnWorkshopTable(world: WorldState): {
  world: WorldState;
  sugarScoops: number;
  note: string;
} {
  const cup = world.tableObjects.xicara;
  if (world.bodeCoffeeService?.active) {
    return {
      world,
      sugarScoops: cup.sugarScoops ?? 0,
      note: 'Aguarde o Bode devolver a xícara antes de adoçar o café.',
    };
  }
  const prev = getTabletopWorkshopState(world);
  const nextSugar = Math.min(4, Math.max(0, Math.round((cup.sugarScoops ?? 0) + 1)));
  const note =
    nextSugar === 1
      ? 'Uma medida de açúcar cai devagar no fundo da xícara (ainda sem mexer).'
      : `Agora repousam ${nextSugar} colheres de açúcar no fundo da xícara (ainda sem mexer).`;
  const nextWs: TabletopWorkshopDraftState = { ...prev, lastGestureNote: note };
  const nextDrink: CoffeeDrink | null = world.currentDrink
    ? {
        ...world.currentDrink,
        sugarScoops: nextSugar,
        stirred: false,
      }
    : null;

  return {
    world: {
      ...world,
      currentDrink: nextDrink,
      coffeeWorkshopTable: nextWs,
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          sugarScoops: nextSugar,
          stirred: false,
        },
      },
      lastObservation: note,
    },
    sugarScoops: nextSugar,
    note,
  };
}

/**
 * §2 & §5: Stirs the EXISTING cup/drink — blocked while Bode service is active,
 * and NEVER overwrites grain/grind/aroma from next-brew ingredients.
 */
export function stirCupOnWorkshopTable(world: WorldState): {
  world: WorldState;
  note: string;
} {
  if (world.bodeCoffeeService?.active) {
    return {
      world,
      note: 'Aguarde o Bode devolver a xícara antes de mexer com a colher.',
    };
  }
  const prev = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const colher = world.tableObjects.colher;
  const hasSugar = (cup.sugarScoops ?? 0) > 0;
  const note = hasSugar
    ? 'A colher gira em silêncio e dissolve o açúcar de modo uniforme no café.'
    : 'A colher desenha um redemoinho discreto na superfície escura e levanta um fio de aroma.';
  const nextWs: TabletopWorkshopDraftState = { ...prev, lastGestureNote: note };
  const nextDrink: CoffeeDrink | null = world.currentDrink
    ? {
        ...world.currentDrink,
        stirred: true,
      }
    : null;

  return {
    world: {
      ...world,
      currentDrink: nextDrink,
      coffeeWorkshopTable: nextWs,
      tableObjects: {
        ...world.tableObjects,
        colher: {
          ...colher,
          angle: (colher.angle + 28) % 360,
        },
        xicara: {
          ...cup,
          stirred: true,
        },
      },
      lastObservation: note,
    },
    note,
  };
}

export interface ConserveCoffeeRecipeResult {
  ok: boolean;
  world: WorldState;
  drink: CoffeeDrink | null;
  reason?: string;
}

/**
 * §3 & §5: Strictly separates recipe conservation from coffee preparation.
 * 1. Blocked while Bode coffee service is active.
 * 2. Verifies an actually prepared beverage exists in the cup (`cup.fill > 0.02`).
 * 3. Refuses cleanly when the cup is empty — NEVER invents fill=0.78 or heat=0.86.
 * 4. Reads real properties from the existing drink and cup (including cold temperature).
 * 5. Registers the recipe in `savedDrinks` (without truncating older recipes) and notebook
 *    vestige WITHOUT mutating `tableObjects.xicara` or overwriting `currentDrink`.
 */
export function conserveTabletopCoffeeRecipe(
  world: WorldState,
  customName?: string,
  customNote?: string
): ConserveCoffeeRecipeResult {
  if (world.bodeCoffeeService?.active) {
    return {
      ok: false,
      world,
      drink: null,
      reason: 'Aguarde o Bode devolver a xícara antes de conservar a receita.',
    };
  }
  const cup = world.tableObjects.xicara;
  if (cup.fill <= 0.02) {
    return {
      ok: false,
      world,
      drink: null,
      reason: 'A xícara está vazia. Prepare o café sobre a mesa antes de conservar a receita.',
    };
  }

  const ws = getTabletopWorkshopState(world);
  const existing = world.currentDrink;
  const grain = existing?.grain ?? ws.grain;
  const grindFineness = existing?.grindFineness ?? ws.grindFineness;
  const aroma = existing?.aroma ?? ws.aroma;
  const aromaInfusion = existing?.aromaInfusion ?? ws.aromaInfusion;
  const vessel = (existing?.vessel as CoffeeVesselChoice | undefined) ?? ws.vessel;
  const realFill = Number(Math.max(0, Math.min(1, cup.fill)).toFixed(4));
  const realHeat = Number(Math.max(0, Math.min(1, cup.heat)).toFixed(4));
  const realSugar = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? existing?.sugarScoops ?? 0)));
  const realStirred = Boolean(cup.stirred);

  const tempLabel = describeHeatLevel(realHeat);
  const grindLabel = describeGrindLevel(grindFineness);
  const sugarText =
    realSugar === 0
      ? 'sem açúcar'
      : `${realSugar} ${realSugar === 1 ? 'colher de açúcar' : 'colheres de açúcar'}${realStirred ? ' bem mexido' : ' no fundo'}`;
  const aromaText = aromaInfusion
    ? COFFEE_AROMA_LABELS[aroma].toLowerCase()
    : 'aroma puro de café';

  const name =
    customName?.trim() ||
    ws.recipeName.trim() ||
    existing?.name ||
    `${COFFEE_GRAIN_LABELS[grain].split(' (')[0]} (${grindLabel})`;

  const bodyNote =
    customNote?.trim() ||
    ws.tastingNote.trim() ||
    existing?.bodyNote ||
    `Conservado fielmente da xícara (${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}).`;

  const conservedDrink: CoffeeDrink = {
    id: `oficina_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    grain,
    aroma,
    method: grindFineness >= 72 ? 'bule_cobre' : grindFineness >= 44 ? 'sifao' : 'prensa',
    colorHex: GRAIN_COLOR_MAP[grain],
    steamStrength: Number(Math.max(0, Math.min(1, realHeat)).toFixed(2)),
    resonanceTag: GRAIN_RESONANCE_MAP[grain],
    description: `${COFFEE_GRAIN_LABELS[grain].split(' (')[0]}, ${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}, ${aromaText}, em ${COFFEE_VESSEL_LABELS[vessel].toLowerCase()}.`,
    createdAt: Date.now(),
    prepMode: 'artesanal',
    grindFineness,
    pourRhythm: realHeat >= 0.72 ? 52 : 70,
    aromaInfusion,
    initialFill: realFill,
    initialHeat: realHeat,
    bodyNote,
    sugarScoops: realSugar,
    stirred: realStirred,
    vessel,
  };

  const nowIso = new Date().toISOString();
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const nextVestiges = [
    ...nb.vestiges.filter((v) => v.id !== 'vestigio_cafe_008'),
    {
      id: 'vestigio_cafe_008',
      kind: 'cafe_escolhido_008' as const,
      episodeId: '008' as const,
      title: conservedDrink.name,
      summary: `${conservedDrink.description}${customNote?.trim() ? ` · ${customNote.trim()}` : ''}`,
      location: 'caderno' as const,
      drinkId: conservedDrink.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const completedClosings =
    world.dramaturgia.activeEpisodeId === '008' ||
    world.dramaturgia.completedEpisodes.includes('008')
      ? nb.completedClosings.includes('008')
        ? nb.completedClosings
        : [...nb.completedClosings, '008' as const]
      : nb.completedClosings;

  const nextWorld: WorldState = {
    ...world,
    // Strictly preserve tableObjects.xicara and world.currentDrink untouched!
    // §8: Preserve all conserved recipes without silent truncation.
    savedDrinks: [
      conservedDrink,
      ...world.savedDrinks.filter((d) => d.id !== conservedDrink.id),
    ],
    coffeeWorkshopTable: {
      ...ws,
      recipeName: name,
      tastingNote: customNote?.trim() || ws.tastingNote,
      lastGestureNote: `Receita “${conservedDrink.name}” anotada e conservada sem alterar a xícara atual.`,
    },
    personalNotebook: {
      ...nb,
      vestiges: nextVestiges,
      completedClosings,
    },
    lastObservation: `A receita “${conservedDrink.name}” foi conservada no Caderno do Porão a partir do café real na xícara.`,
  };

  return {
    ok: true,
    world: nextWorld,
    drink: conservedDrink,
  };
}

export const BODE_COFFEE_SERVICE_TIMING = {
  drinkAtMs: 1150,
  returnStartAtMs: 2250,
  completeAtMs: 3050,
  returnAtMs: 3050,
} as const;

export const BODE_SERVING_CUP_POS = { x: 460, y: 245 } as const;

export interface BodeCupOfferingResult {
  world: WorldState;
  accepted: boolean;
  reaction: string;
  bodePoseSequence: readonly BodePose[];
  drinkUsed: CoffeeDrink | null;
}

/**
 * §5 Momento 1 (Entrega): Moves the cup from player position to Bode's serving position,
 * locks concurrent service attempts, reads the REAL prepared drink (NEVER next-brew ingredients),
 * and does NOT deduct any liquid until Momento 2 (`consumeBodeCoffeeSip`).
 */
export function startBodeCoffeeService(world: WorldState): BodeCupOfferingResult {
  if (world.bodeCoffeeService?.active) {
    return {
      world,
      accepted: false,
      reaction: 'O Bode ainda segura a xícara com calma — aguarde ele devolver à madeira.',
      bodePoseSequence: ['beber'],
      drinkUsed: world.bodeCoffeeService.drinkSnapshot,
    };
  }

  const cup = world.tableObjects.xicara;
  if (cup.fill < 0.08) {
    return {
      world,
      accepted: false,
      reaction:
        'O Bode inclina o olhar para a porcelana quase seca: “Sirva ao menos um pequeno gole antes de me passar a xícara.”',
      bodePoseSequence: ['olhar_xicara', 'repouso'],
      drinkUsed: null,
    };
  }

  const ws = getTabletopWorkshopState(world);
  // Strictly evaluate the ACTUAL prepared beverage in the cup — NEVER replace its grain/aroma/grind with next-brew `ws`!
  const realDrink: CoffeeDrink = world.currentDrink
    ? {
        ...world.currentDrink,
        initialFill: cup.fill,
        initialHeat: cup.heat,
        sugarScoops: Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? world.currentDrink.sugarScoops ?? 0))),
        stirred: Boolean(cup.stirred),
      }
    : buildBrewedDrinkFromTable(world, ws, cup.fill, cup.heat);

  const reaction = getBodeMaterialCoffeeReaction(realDrink, {
    heat: cup.heat,
    sugarScoops: cup.sugarScoops ?? 0,
    stirred: Boolean(cup.stirred),
    fill: cup.fill,
  });

  const serviceState: BodeCoffeeServiceState = {
    active: true,
    phase: 'delivering',
    reaction,
    sipConsumed: false,
    originCupPos: { x: cup.x, y: cup.y },
    servingCupPos: { ...BODE_SERVING_CUP_POS },
    drinkSnapshot: realDrink,
  };

  const nextWorld: WorldState = {
    ...world,
    bodeCoffeeService: serviceState,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        x: BODE_SERVING_CUP_POS.x,
        y: BODE_SERVING_CUP_POS.y,
      },
    },
    coffeeWorkshopTable: {
      ...ws,
      lastGestureNote: 'Você desliza a xícara pela madeira até as mãos do Bode.',
    },
    lastObservation: 'O Bode recebe a xícara com as duas mãos e inclina o rosto sobre o vapor.',
  };

  return {
    world: nextWorld,
    accepted: true,
    reaction,
    bodePoseSequence: ['servir_cafe', 'beber', 'sorriso_discreto'],
    drinkUsed: realDrink,
  };
}

/**
 * §5 Momento 2 (Consumo, ~1150 ms): Bode assumes `beber` and actually deducts a real sip
 * from the cup — strictly clamped to `[0, cup.fill]` with ZERO artificial 0.08 floor.
 */
export function consumeBodeCoffeeSip(world: WorldState): {
  world: WorldState;
  consumed: number;
} {
  const svc = world.bodeCoffeeService;
  if (!svc?.active || svc.sipConsumed) {
    return { world, consumed: 0 };
  }

  const cup = world.tableObjects.xicara;
  const sipAmount = Number(Math.min(Math.max(0, cup.fill), 0.14).toFixed(4));
  const nextFill = Number(Math.max(0, cup.fill - sipAmount).toFixed(4));

  return {
    consumed: sipAmount,
    world: {
      ...world,
      servedBodeCount: world.servedBodeCount + 1,
      bodeCoffeeService: {
        ...svc,
        phase: 'drinking',
        sipConsumed: true,
      },
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          fill: nextFill,
          active: nextFill > 0.01,
        },
      },
      lastObservation: 'O Bode prova um gole calmo da sua xícara.',
    },
  };
}

/**
 * §5 Momento 3 (Devolução em curso, ~2250 ms): Transitions explicitly to `returning`,
 * slides the cup back to `originCupPos`, and surfaces Bode's sensory reaction while
 * keeping the return animation active until `completeBodeCoffeeService`.
 */
export function beginBodeCoffeeReturn(world: WorldState): {
  world: WorldState;
  reaction: string | null;
} {
  const svc = world.bodeCoffeeService;
  if (!svc?.active) {
    return { world, reaction: null };
  }

  const cup = world.tableObjects.xicara;
  return {
    reaction: svc.reaction,
    world: {
      ...world,
      bodeCoffeeService: {
        ...svc,
        phase: 'returning',
      },
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          x: svc.originCupPos.x,
          y: svc.originCupPos.y,
        },
      },
      lastObservation: svc.reaction,
    },
  };
}

/**
 * §5 Momento 4 (Conclusão, ~3050 ms): Finalizes the service lifecycle, ensures the cup
 * sits at `originCupPos`, clears `bodeCoffeeService` to `null`, and unlocks manipulation.
 */
export function completeBodeCoffeeService(world: WorldState): {
  world: WorldState;
  reaction: string | null;
} {
  const svc = world.bodeCoffeeService;
  if (!svc?.active) {
    return { world, reaction: null };
  }

  const cup = world.tableObjects.xicara;
  return {
    reaction: svc.reaction,
    world: {
      ...world,
      bodeCoffeeService: null,
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...cup,
          x: svc.originCupPos.x,
          y: svc.originCupPos.y,
        },
      },
      lastObservation: svc.reaction,
    },
  };
}

/**
 * Synchronous convenience wrapper executing all authoritative phases in sequence
 * (Delivery -> Sip Consumption -> Returning -> Complete) so domain callers share one source of truth.
 */
export function offerTabletopCupToBode(world: WorldState): BodeCupOfferingResult {
  const started = startBodeCoffeeService(world);
  if (!started.accepted) {
    return started;
  }
  const sipped = consumeBodeCoffeeSip(started.world);
  const returning = beginBodeCoffeeReturn(sipped.world);
  const completed = completeBodeCoffeeService(returning.world);
  return {
    world: completed.world,
    accepted: true,
    reaction: started.reaction,
    bodePoseSequence: started.bodePoseSequence,
    drinkUsed: started.drinkUsed,
  };
}
