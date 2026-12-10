import {
  BodeCoffeeServiceState,
  BodePose,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  TabletopActiveBrewState,
  TabletopGroundBatchState,
  TabletopWorkshopDraftState,
  WorldState,
} from './types';
import { normalizeEmptiedCupState } from './encounterEngine';
import {
  LiquidTransferStopReason,
  transferKettleLiquidToCup,
} from './liquidTransfer';
import { createInitialPersonalNotebookState } from './ultimoGole';

/**
 * Real Material Coffee Workshop (§1–§6).
 *
 * Ensures every conserved personal coffee strictly reflects an authorially prepared cup
 * (fill, heat, sugar scoops, stirred state, actual ground batch grain/fineness, aroma, vessel),
 * enforces narrative manifestation protections, tracks active brew sessions across progressive
 * small pours, and offers purely material, non-diagnostic Bode reactions.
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

export type CoffeeWorkshopBlockCode =
  | '001_before_service'
  | '007_black_lid'
  | '007_cellar_threshold'
  | '009_before_silent_pour'
  | '010_behind_chair_door';

export interface CoffeeWorkshopAvailability {
  allowed: boolean;
  code?: CoffeeWorkshopBlockCode;
  reason?: string;
}

/**
 * §5: Single shared narrative-protection guard for the tabletop coffee workshop and
 * free kettle service. Preserves authorial manifestations without altering literary scripts:
 * - Cup 001 before Bode serves the first coffee
 * - Cup 007 while the black porcelain lid covers the cup or at the cellar threshold
 * - Cup 009 before Bode's silent iron-kettle pour
 * - Cup 010 while focused on the low door behind the adult chair
 */
export function getCoffeeWorkshopAvailability(world: WorldState): CoffeeWorkshopAvailability {
  const ep = world.dramaturgia.activeEpisodeId;
  if (ep === '001' && !world.encounter001.coffeeServedInEncounter) {
    return {
      allowed: false,
      code: '001_before_service',
      reason: 'Aguarde o primeiro serviço do Bode antes de preparar café na mesa.',
    };
  }
  if (ep === '007') {
    if (world.encounter007.spatialZone === 'cellar_threshold') {
      return {
        allowed: false,
        code: '007_cellar_threshold',
        reason: 'Retorne à mesa antes de manipular os utensílios de café.',
      };
    }
    if (world.encounter007.blackLidOnCup) {
      return {
        allowed: false,
        code: '007_black_lid',
        reason: 'A tampa preta cobre a xícara — retire-a antes de manipular o café.',
      };
    }
  }
  if (ep === '009' && !world.encounter009.silentPourOccurred) {
    return {
      allowed: false,
      code: '009_before_silent_pour',
      reason: 'Aguarde o serviço silencioso do bule de ferro antes de usar a oficina.',
    };
  }
  if (ep === '010' && world.encounter010.spatialZone === 'behind_chair_door') {
    return {
      allowed: false,
      code: '010_behind_chair_door',
      reason: 'Volte à mesa antes de manipular os utensílios de café.',
    };
  }
  return { allowed: true };
}

/**
 * Extracts truthful initial workshop defaults from the player's actual cup on the table.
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
 * §2: Selects a conserved recipe to prepare in the coffee workshop.
 * Configures ONLY `coffeeWorkshopTable` (grain, grind, aroma, vessel, name, note)
 * WITHOUT modifying `tableObjects.xicara`, `tableObjects.bule`, or `currentDrink`,
 * and WITHOUT retroactively altering any already-ground coffee batch in the funnel.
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
 * Compatibility alias that delegates strictly to `selectSavedCoffeeRecipeForWorkshop`.
 * Never fills the cup, never alters kettle heat/fill, and never overwrites `currentDrink`.
 */
export function rebrewSavedCoffeeOnTable(
  world: WorldState,
  drinkId: string
): { world: WorldState; drink: CoffeeDrink | null; impression: string } {
  return selectSavedCoffeeRecipeForWorkshop(world, drinkId);
}

/**
 * §8: Checks whether a CoffeeDrink carries genuine authorial preparation identity
 * (`'workshop'` or `'bancada'`). Rejects null, `'narrative_bode'`, and `undefined` origin.
 */
export function hasAuthorialDrinkIdentity(drink: CoffeeDrink | null | undefined): drink is CoffeeDrink {
  return Boolean(drink && (drink.origin === 'workshop' || drink.origin === 'bancada'));
}

/**
 * Neutral sensory reaction when the player offers narrative coffee served by Bode
 * (without authorial workshop identity). Comments ONLY on live cup warmth, sugar,
 * stirring, and measure — NEVER borrowing un-brewed `coffeeWorkshopTable` selections (§4).
 */
export function getNeutralBodeServedCoffeeReaction(cup: {
  heat?: number;
  sugarScoops?: number;
  stirred?: boolean;
  fill?: number;
}): string {
  const heat = cup.heat ?? 0.78;
  const sugar = cup.sugarScoops ?? 0;
  const stirred = cup.stirred ?? true;
  const fill = cup.fill ?? 0.75;

  const tempDesc =
    heat >= 0.72
      ? 'O vapor ainda sobe calmo da borda.'
      : heat >= 0.4
        ? 'Está morno na medida de segurar com as duas mãos.'
        : 'Já perdeu o calor vivo; o cheiro ficou mais quieto.';

  const sugarDesc =
    sugar === 0
      ? 'Sem açúcar, direto e escuro.'
      : stirred
        ? 'O açúcar assentou no líquido de modo uniforme.'
        : 'Um pouco do açúcar ainda descansa no fundo da porcelana.';

  const fillNote = fill <= 0.35 ? ' Uma medida curta.' : '';

  return `O Bode recebe a xícara com calma, prova um gole do café da casa e devolve o olhar sereno: “${tempDesc} ${sugarDesc}${fillNote}”`;
}

function createNeutralBodeServedDrink(cup: {
  fill: number;
  heat: number;
  sugarScoops?: number;
  stirred?: boolean;
}): CoffeeDrink {
  const safeFill = Number(Math.max(0, Math.min(1, cup.fill)).toFixed(4));
  const safeHeat = Number(Math.max(0, Math.min(1, cup.heat)).toFixed(4));
  const safeSugar = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? 0)));
  const stirred = Boolean(cup.stirred);
  return {
    id: `cafe_casa_${Date.now()}`,
    name: 'Café servido à mesa',
    grain: 'cinza_antiga',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    colorHex: '#25170e',
    steamStrength: Number(Math.max(0, Math.min(1, safeHeat)).toFixed(2)),
    resonanceTag: 'vapor',
    description: 'Café escuro servido à mesa pelo Bode.',
    createdAt: Date.now(),
    prepMode: 'rapido',
    grindFineness: 56,
    pourRhythm: 60,
    aromaInfusion: false,
    initialFill: safeFill,
    initialHeat: safeHeat,
    bodyNote: 'Café da casa servido à mesa.',
    sugarScoops: safeSugar,
    stirred,
    vessel: 'porcelana_branca',
    origin: 'narrative_bode',
  };
}

/**
 * Purely material, sensory, non-diagnostic reaction when the player offers a prepared cup to O Bode.
 * NEVER diagnoses, scores, or interprets the player's psychology.
 */
export function getBodeMaterialCoffeeReaction(
  drink: CoffeeDrink,
  cup?: { heat?: number; sugarScoops?: number; stirred?: boolean; fill?: number }
): string {
  if (drink.origin === 'narrative_bode') {
    return getNeutralBodeServedCoffeeReaction({
      heat: cup?.heat ?? drink.initialHeat,
      sugarScoops: cup?.sugarScoops ?? drink.sugarScoops,
      stirred: cup?.stirred ?? drink.stirred,
      fill: cup?.fill ?? drink.initialFill,
    });
  }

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
// Direct Tabletop Artisanal Coffee Workshop Gestures (§1–§5)
// ---------------------------------------------------------------------------

export const REQUIRED_BREW_DOSE_GRAMS = 8;

export const DEFAULT_TABLETOP_WORKSHOP: TabletopWorkshopDraftState = {
  grain: 'cinza_antiga',
  grindFineness: 56,
  grindTurns: 0,
  groundCoffeeGrams: 0,
  groundBatch: null,
  activeBrew: null,
  aroma: 'cedro_fumaca',
  aromaInfusion: false,
  vessel: 'porcelana_branca',
  recipeName: '',
  tastingNote: '',
  lastGestureNote: 'Grãos, moedor de latão, água quente e porcelana descansam sobre o carvalho.',
};

/**
 * Resolves the actual ground coffee batch resting in the funnel, maintaining full
 * backward compatibility with legacy saves that only stored `groundCoffeeGrams`.
 */
export function resolveWorkshopGroundBatch(
  ws: TabletopWorkshopDraftState
): TabletopGroundBatchState | null {
  if (ws.groundBatch && typeof ws.groundBatch === 'object') {
    const grams =
      typeof ws.groundBatch.grams === 'number' && Number.isFinite(ws.groundBatch.grams)
        ? Math.max(0, Number(ws.groundBatch.grams.toFixed(1)))
        : 0;
    if (grams <= 0) return null;
    return {
      grain: ws.groundBatch.grain,
      grindFineness: Math.round(Math.max(20, Math.min(90, ws.groundBatch.grindFineness))),
      grams,
    };
  }
  if (ws.groundBatch === null) {
    return null;
  }
  const legacyGrams =
    typeof ws.groundCoffeeGrams === 'number' && Number.isFinite(ws.groundCoffeeGrams)
      ? Math.max(0, Number(ws.groundCoffeeGrams.toFixed(1)))
      : 0;
  if (legacyGrams <= 0) return null;
  return {
    grain: ws.grain,
    grindFineness: Math.round(Math.max(20, Math.min(90, ws.grindFineness))),
    grams: legacyGrams,
  };
}

export function isGroundBatchCompatibleWithSelection(ws: TabletopWorkshopDraftState): boolean {
  const batch = resolveWorkshopGroundBatch(ws);
  if (!batch || batch.grams <= 0) return true;
  return batch.grain === ws.grain && batch.grindFineness === ws.grindFineness;
}

export function getTabletopWorkshopState(world: WorldState): TabletopWorkshopDraftState {
  if (world.coffeeWorkshopTable) {
    const rawWs = world.coffeeWorkshopTable;
    const rawHasGroundBatch =
      Object.prototype.hasOwnProperty.call(rawWs, 'groundBatch') &&
      rawWs.groundBatch !== undefined;
    // §7: Resolve groundBatch BEFORE default `groundBatch: null` overwrites absent legacy field
    const mergedForResolution: TabletopWorkshopDraftState = {
      ...DEFAULT_TABLETOP_WORKSHOP,
      ...rawWs,
      groundBatch: rawHasGroundBatch ? rawWs.groundBatch : undefined,
    };
    const batch = resolveWorkshopGroundBatch(mergedForResolution);
    return {
      ...DEFAULT_TABLETOP_WORKSHOP,
      ...rawWs,
      groundBatch: batch,
      groundCoffeeGrams: batch ? batch.grams : 0,
      activeBrew: rawWs.activeBrew ?? null,
    };
  }
  const cur = hasAuthorialDrinkIdentity(world.currentDrink) ? world.currentDrink : null;
  return {
    ...DEFAULT_TABLETOP_WORKSHOP,
    grain: cur?.grain ?? DEFAULT_TABLETOP_WORKSHOP.grain,
    grindFineness: cur?.grindFineness ?? DEFAULT_TABLETOP_WORKSHOP.grindFineness,
    aroma: cur?.aroma ?? DEFAULT_TABLETOP_WORKSHOP.aroma,
    aromaInfusion: cur?.aromaInfusion ?? DEFAULT_TABLETOP_WORKSHOP.aromaInfusion,
    vessel: (cur?.vessel as CoffeeVesselChoice | undefined) ?? DEFAULT_TABLETOP_WORKSHOP.vessel,
  };
}

/**
 * §2: Returns true ONLY when an authorial workshop brew is currently ongoing in the cup.
 * Relies on the explicit `activeBrew` session rather than `cup.fill > 0.02`, so progressive
 * tiny pours (e.g. 20 x 0.01) consume the 8 g dose strictly ONCE and never stall mid-brew.
 */
export function isWorkshopBrewActive(world: WorldState): boolean {
  const cup = world.tableObjects.xicara;
  const rawWs = world.coffeeWorkshopTable;
  if (rawWs?.activeBrew?.doseConsumed) {
    return (
      cup.fill > 0.001 &&
      Boolean(world.currentDrink) &&
      world.currentDrink?.id === rawWs.activeBrew.drinkId
    );
  }
  // Backward compatibility for legacy saves that predated explicit activeBrew tracking
  if (
    rawWs?.activeBrew === undefined &&
    cup.fill > 0.02 &&
    hasAuthorialDrinkIdentity(world.currentDrink)
  ) {
    return true;
  }
  return false;
}

function buildBrewedDrinkFromTable(
  world: WorldState,
  ws: TabletopWorkshopDraftState,
  realFill: number,
  realHeat: number,
  batchOverride?: TabletopGroundBatchState | null
): CoffeeDrink {
  const cup = world.tableObjects.xicara;
  const safeFill = Number(Math.max(0, Math.min(1, realFill)).toFixed(4));
  const safeHeat = Number(Math.max(0, Math.min(1, realHeat)).toFixed(4));
  const safeSugar = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? 0)));
  const stirred = Boolean(cup.stirred);
  const effectiveGrain = batchOverride?.grain ?? ws.grain;
  const effectiveFineness = batchOverride?.grindFineness ?? ws.grindFineness;
  const tempLabel = describeHeatLevel(safeHeat);
  const grindLabel = describeGrindLevel(effectiveFineness);
  const sugarText =
    safeSugar === 0
      ? 'sem açúcar'
      : `${safeSugar} ${safeSugar === 1 ? 'colher de açúcar' : 'colheres de açúcar'}${stirred ? ' bem mexido' : ' no fundo'}`;
  const aromaText = ws.aromaInfusion
    ? COFFEE_AROMA_LABELS[ws.aroma].toLowerCase()
    : 'aroma puro de café';
  const name =
    ws.recipeName.trim() || `${COFFEE_GRAIN_LABELS[effectiveGrain].split(' (')[0]} da Mesa`;

  return {
    id: `cafe_mesa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    grain: effectiveGrain,
    aroma: ws.aroma,
    method: effectiveFineness >= 72 ? 'bule_cobre' : effectiveFineness >= 44 ? 'sifao' : 'prensa',
    colorHex: GRAIN_COLOR_MAP[effectiveGrain],
    steamStrength: Number(Math.max(0, Math.min(1, safeHeat)).toFixed(2)),
    resonanceTag: GRAIN_RESONANCE_MAP[effectiveGrain],
    description: `${COFFEE_GRAIN_LABELS[effectiveGrain].split(' (')[0]}, ${grindLabel}, ${tempLabel.toLowerCase()}, ${sugarText}, ${aromaText}, em ${COFFEE_VESSEL_LABELS[ws.vessel].toLowerCase()}.`,
    createdAt: Date.now(),
    prepMode: 'artesanal',
    grindFineness: effectiveFineness,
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
    origin: 'workshop',
  };
}

/**
 * §3: Consciously empties the ground coffee batch currently resting in the funnel so
 * the player can grind a newly selected grain or fineness without silent mixing.
 */
export function clearGroundCoffeeBatchOnTable(world: WorldState): {
  world: WorldState;
  clearedGrams: number;
  note: string;
} {
  const prev = getTabletopWorkshopState(world);
  const existing = resolveWorkshopGroundBatch(prev);
  const clearedGrams = existing?.grams ?? 0;
  const note =
    clearedGrams > 0
      ? `Você esvazia o funil (${clearedGrams} g de ${COFFEE_GRAIN_LABELS[existing!.grain].split(' (')[0]}) para moer o novo preparo.`
      : 'O funil do moedor já está vazio.';

  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    groundBatch: null,
    groundCoffeeGrams: 0,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    clearedGrams,
    note,
  };
}

/**
 * §3: Selects grain for the NEXT grind — NEVER retroactively mutates `world.currentDrink`
 * AND NEVER retroactively alters an already-ground batch (`groundBatch`).
 */
export function selectWorkshopGrainOnTable(
  world: WorldState,
  grain: CoffeeGrainId
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const existingBatch = resolveWorkshopGroundBatch(prev);
  const hasMismatch = Boolean(existingBatch && existingBatch.grain !== grain);
  const note = hasMismatch
    ? `Grão selecionado: ${COFFEE_GRAIN_LABELS[grain].split(' (')[0]}. Ainda há ${existingBatch!.grams} g de ${COFFEE_GRAIN_LABELS[existingBatch!.grain].split(' (')[0]} moído no funil — use esse lote ou esvazie o funil antes de moer o novo grão.`
    : `Você separa os grãos de ${COFFEE_GRAIN_LABELS[grain].split(' (')[0]} para o próximo preparo.`;

  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grain,
    groundBatch: existingBatch,
    groundCoffeeGrams: existingBatch ? existingBatch.grams : 0,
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
 * §3: Adjusts grinder fineness independently of grinding turns, without altering any existing
 * drink AND without retroactively changing the fineness of an already-ground batch.
 */
export function adjustGrinderFinenessOnTable(
  world: WorldState,
  fineness: number
): { world: WorldState; grindFineness: number; note: string } {
  const prev = getTabletopWorkshopState(world);
  const existingBatch = resolveWorkshopGroundBatch(prev);
  const nextFineness = Math.round(Math.max(20, Math.min(90, fineness)));
  const grindLabel = describeGrindLevel(nextFineness);
  const hasMismatch = Boolean(existingBatch && existingBatch.grindFineness !== nextFineness);
  const note = hasMismatch
    ? `Regulagem ajustada para ${grindLabel} (${nextFineness}%). O lote já moído no funil (${existingBatch!.grams} g) mantém ${describeGrindLevel(existingBatch!.grindFineness)} (${existingBatch!.grindFineness}%) até ser usado ou esvaziado.`
    : `Você regula o parafuso do moedor para ${grindLabel} (${nextFineness}%).`;

  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grindFineness: nextFineness,
    groundBatch: existingBatch,
    groundCoffeeGrams: existingBatch ? existingBatch.grams : 0,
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
 * §3: Separates grinder fineness adjustment (`finer` / `coarser`) from continuous cranking (`turn`).
 * - Turning the crank associates the ground powder with the currently selected grain & fineness.
 * - If an incompatible ground batch is already resting in the funnel, refuses silent mixing
 *   (`blockedReason: 'batch_mismatch'`) until the player uses or empties that batch.
 */
export function crankGrinderOnTable(
  world: WorldState,
  mode: 'finer' | 'coarser' | 'turn' = 'turn'
): {
  world: WorldState;
  grindFineness: number;
  grindTurns: number;
  groundCoffeeGrams: number;
  blockedReason?: 'batch_mismatch';
  note: string;
} {
  const prev = getTabletopWorkshopState(world);
  const existingBatch = resolveWorkshopGroundBatch(prev);

  if (mode === 'coarser') {
    const res = adjustGrinderFinenessOnTable(world, prev.grindFineness - 12);
    return {
      world: res.world,
      grindFineness: res.grindFineness,
      grindTurns: prev.grindTurns,
      groundCoffeeGrams: existingBatch ? existingBatch.grams : 0,
      note: res.note,
    };
  }
  if (mode === 'finer') {
    const res = adjustGrinderFinenessOnTable(world, prev.grindFineness + 12);
    return {
      world: res.world,
      grindFineness: res.grindFineness,
      grindTurns: prev.grindTurns,
      groundCoffeeGrams: existingBatch ? existingBatch.grams : 0,
      note: res.note,
    };
  }

  // mode === 'turn': guard against silently mixing incompatible ground batches
  if (
    existingBatch &&
    (existingBatch.grain !== prev.grain || existingBatch.grindFineness !== prev.grindFineness)
  ) {
    const note = `O funil já contém ${existingBatch.grams} g de ${COFFEE_GRAIN_LABELS[existingBatch.grain].split(' (')[0]} (${describeGrindLevel(existingBatch.grindFineness)}). Use este lote ou esvazie o funil antes de moer ${COFFEE_GRAIN_LABELS[prev.grain].split(' (')[0]} (${describeGrindLevel(prev.grindFineness)}).`;
    return {
      world: {
        ...world,
        coffeeWorkshopTable: {
          ...prev,
          lastGestureNote: note,
        },
        lastObservation: note,
      },
      grindFineness: prev.grindFineness,
      grindTurns: prev.grindTurns,
      groundCoffeeGrams: existingBatch.grams,
      blockedReason: 'batch_mismatch',
      note,
    };
  }

  const nextTurns = prev.grindTurns + 1;
  const nextGrams = Math.min(48, Number(((existingBatch?.grams ?? 0) + 4).toFixed(1)));
  const nextBatch: TabletopGroundBatchState = {
    grain: prev.grain,
    grindFineness: prev.grindFineness,
    grams: nextGrams,
  };
  const grindLabel = describeGrindLevel(prev.grindFineness);
  const note = `A manivela de latão completa uma volta; o pó fresco acumula (${nextGrams} g de ${COFFEE_GRAIN_LABELS[prev.grain].split(' (')[0]} em ${grindLabel}).`;

  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grindTurns: nextTurns,
    groundBatch: nextBatch,
    groundCoffeeGrams: nextGrams,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      lastObservation: note,
    },
    grindFineness: prev.grindFineness,
    grindTurns: nextTurns,
    groundCoffeeGrams: nextGrams,
    note,
  };
}

/**
 * Selects vessel for the NEXT brew — does NOT silently overwrite an existing prepared drink.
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
 * Selects aroma for the NEXT brew — NEVER retroactively mutates `world.currentDrink`.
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
  | 'kettle_not_water'
  | 'insufficient_grounds'
  | 'cup_not_empty'
  | 'service_active'
  | 'narrative_protected';

/**
 * Item 21: Explicitly fills the copper kettle with hot water for coffee workshop infusion.
 */
export function fillKettleWithHotWaterOnTable(world: WorldState): {
  world: WorldState;
  ok: boolean;
  note: string;
} {
  if (world.bodeCoffeeService?.active) {
    return {
      world,
      ok: false,
      note: 'Aguarde o Bode devolver a xícara antes de reabastecer o bule.',
    };
  }
  const prev = getTabletopWorkshopState(world);
  const bule = world.tableObjects.bule;
  const note = 'O bule de cobre foi cheio com água quente fumegante para o preparo do café.';
  return {
    ok: true,
    note,
    world: {
      ...world,
      coffeeWorkshopTable: {
        ...prev,
        lastGestureNote: note,
      },
      tableObjects: {
        ...world.tableObjects,
        bule: {
          ...bule,
          fill: 1,
          heat: 0.96,
          active: true,
          kettleContent: { kind: 'water' },
        },
      },
      lastObservation: note,
    },
  };
}

/**
 * Verifies whether enough freshly ground coffee (`>= REQUIRED_BREW_DOSE_GRAMS`)
 * is available in the workshop funnel before initiating a new brew.
 */
export function checkWorkshopBrewDose(world: WorldState): {
  ok: boolean;
  availableGrams: number;
  requiredGrams: number;
  batch: TabletopGroundBatchState | null;
  note: string;
} {
  const ws = getTabletopWorkshopState(world);
  const batch = resolveWorkshopGroundBatch(ws);
  const availableGrams = batch?.grams ?? 0;
  if (availableGrams < REQUIRED_BREW_DOSE_GRAMS) {
    const missing = Math.max(0, Number((REQUIRED_BREW_DOSE_GRAMS - availableGrams).toFixed(1)));
    return {
      ok: false,
      availableGrams,
      requiredGrams: REQUIRED_BREW_DOSE_GRAMS,
      batch,
      note: `Pó insuficiente no funil (${availableGrams} g). Moa mais grãos até completar ao menos ${REQUIRED_BREW_DOSE_GRAMS} g (faltam ${missing} g).`,
    };
  }
  return {
    ok: true,
    availableGrams,
    requiredGrams: REQUIRED_BREW_DOSE_GRAMS,
    batch,
    note: '',
  };
}

/**
 * §2 & §3: Shared helper establishing brewed drink identity from the ACTUAL ground batch
 * and consuming the 8 g dose ONCE when starting a new workshop brew, recording an explicit
 * `activeBrew` session so progressive tiny transfers never re-consume or stall.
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
  const batch = resolveWorkshopGroundBatch(prev);
  const tempLabel = describeHeatLevel(params.nextCupHeat);

  const isStartingNewBrew = params.cupWasEmpty || !world.currentDrink;
  const nextDrink: CoffeeDrink = isStartingNewBrew
    ? buildBrewedDrinkFromTable(world, prev, params.nextCupFill, params.nextCupHeat, batch)
    : {
        ...world.currentDrink!,
        initialFill: params.nextCupFill,
        initialHeat: params.nextCupHeat,
        steamStrength: Number(Math.max(0, Math.min(1, params.nextCupHeat)).toFixed(2)),
      };

  const currentGrams = batch?.grams ?? 0;
  const doseConsumedGrams = isStartingNewBrew ? REQUIRED_BREW_DOSE_GRAMS : 0;
  const remainingGrams = isStartingNewBrew
    ? Math.max(0, Number((currentGrams - REQUIRED_BREW_DOSE_GRAMS).toFixed(1)))
    : currentGrams;

  const nextBatch: TabletopGroundBatchState | null =
    batch && remainingGrams > 0
      ? {
          ...batch,
          grams: remainingGrams,
        }
      : null;

  const nextActiveBrew: TabletopActiveBrewState | null =
    params.nextCupFill > 0.001
      ? isStartingNewBrew || !prev.activeBrew
        ? {
            brewId: nextDrink.id,
            drinkId: nextDrink.id,
            doseConsumed: true,
            grain: nextDrink.grain,
            grindFineness: nextDrink.grindFineness,
            aroma: nextDrink.aroma,
            aromaInfusion: nextDrink.aromaInfusion,
            vessel: (nextDrink.vessel as CoffeeVesselChoice | undefined) ?? prev.vessel,
          }
        : prev.activeBrew
      : null;

  const nextWorkshop: TabletopWorkshopDraftState = {
    ...prev,
    groundBatch: nextBatch,
    groundCoffeeGrams: remainingGrams,
    activeBrew: nextActiveBrew,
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
 * - Blocked during protected narrative moments (`getCoffeeWorkshopAvailability`).
 * - Uses `isWorkshopBrewActive(world)` so progressive tiny pours consume 8 g ONCE.
 * - Derives brewed drink grain & fineness from the actual ground batch (`groundBatch`).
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

  const availability = getCoffeeWorkshopAvailability(world);
  if (!availability.allowed) {
    const note = availability.reason ?? 'A oficina de café aguarda este instante da cena.';
    return {
      world,
      fill: cup.fill,
      heat: cup.heat,
      transferred: 0,
      stoppedReason: 'narrative_protected',
      note,
    };
  }

  const prev = getTabletopWorkshopState(world);
  const bule = world.tableObjects.bule;
  const needsNewBrew = !isWorkshopBrewActive(world);

  // Item 21: Workshop infusion strictly requires hot water in the kettle (never brews over narrative/ready coffee).
  if (bule.fill > 0.005 && bule.kettleContent?.kind !== 'water') {
    const note =
      'O bule contém café pronto, não água quente. Encha o bule com água quente antes de passar uma nova infusão na oficina.';
    return {
      world: {
        ...world,
        coffeeWorkshopTable: {
          ...prev,
          lastGestureNote: note,
        },
        lastObservation: note,
      },
      fill: cup.fill,
      heat: cup.heat,
      transferred: 0,
      stoppedReason: 'kettle_not_water',
      note,
    };
  }

  if (needsNewBrew && cup.fill > 0.001) {
    const note =
      'A xícara já contém líquido. Termine ou esvazie a xícara antes de iniciar uma nova infusão na oficina.';
    return {
      world: {
        ...world,
        coffeeWorkshopTable: {
          ...prev,
          lastGestureNote: note,
        },
        lastObservation: note,
      },
      fill: cup.fill,
      heat: cup.heat,
      transferred: 0,
      stoppedReason: 'cup_not_empty',
      note,
    };
  }

  if (needsNewBrew) {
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
    cupWasEmpty: needsNewBrew,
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
        kettleContent: transfer.nextBuleFill <= 0.001 ? null : bule.kettleContent,
      },
      xicara: {
        ...cup,
        fill: transfer.nextCupFill,
        heat: transfer.nextCupHeat,
        active: transfer.nextCupFill > 0.001,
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
 * §5: Adds sugar to the EXISTING cup/drink — blocked while Bode service is active OR
 * during protected narrative manifestations, and NEVER overwrites grain/grind/aroma.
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
  const availability = getCoffeeWorkshopAvailability(world);
  if (!availability.allowed) {
    return {
      world,
      sugarScoops: cup.sugarScoops ?? 0,
      note: availability.reason ?? 'A xícara não pode ser manipulada neste instante.',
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
 * §5: Stirs the EXISTING cup/drink — blocked while Bode service is active OR
 * during protected narrative manifestations, and NEVER overwrites grain/grind/aroma.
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
  const availability = getCoffeeWorkshopAvailability(world);
  if (!availability.allowed) {
    return {
      world,
      note: availability.reason ?? 'A xícara não pode ser mexida neste instante.',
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
 * §4: Strictly separates recipe conservation from coffee preparation AND requires genuine
 * authorial drink identity (`hasAuthorialDrinkIdentity(world.currentDrink)`):
 * 1. Blocked while Bode coffee service is active.
 * 2. Refuses cleanly when the cup is empty (`cup.fill <= 0.02`).
 * 3. Refuses cleanly when `world.currentDrink` is null or lacks authorial identity
 *    (NEVER borrows next-brew `coffeeWorkshopTable` selectors!).
 * 4. Reads real properties strictly from the existing prepared drink + live cup state.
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

  const existing = world.currentDrink;
  if (!hasAuthorialDrinkIdentity(existing)) {
    return {
      ok: false,
      world,
      drink: null,
      reason:
        'Esta bebida não tem identidade de preparo próprio. Moa e passe um café na oficina antes de conservar uma receita no caderno.',
    };
  }

  const ws = getTabletopWorkshopState(world);
  const grain = existing.grain;
  const grindFineness = existing.grindFineness;
  const aroma = existing.aroma;
  const aromaInfusion = existing.aromaInfusion;
  const vessel = (existing.vessel as CoffeeVesselChoice | undefined) ?? 'porcelana_branca';
  const realFill = Number(Math.max(0, Math.min(1, cup.fill)).toFixed(4));
  const realHeat = Number(Math.max(0, Math.min(1, cup.heat)).toFixed(4));
  const realSugar = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? existing.sugarScoops ?? 0)));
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
    existing.name ||
    `${COFFEE_GRAIN_LABELS[grain].split(' (')[0]} (${grindLabel})`;

  const bodyNote =
    customNote?.trim() ||
    ws.tastingNote.trim() ||
    existing.bodyNote ||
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
    origin: existing.origin ?? 'workshop',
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
 * Momento 1 (Entrega): Moves the cup from player position to Bode's serving position,
 * locks concurrent service attempts, reads the REAL prepared drink — or a neutral Bode-served
 * coffee descriptor when `world.currentDrink` lacks authorial identity (NEVER borrowing
 * next-brew `coffeeWorkshopTable` selections!) — and does NOT deduct any liquid until Momento 2.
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
  const authorialDrink = hasAuthorialDrinkIdentity(world.currentDrink)
    ? world.currentDrink
    : null;

  const realDrink: CoffeeDrink = authorialDrink
    ? {
        ...authorialDrink,
        initialFill: cup.fill,
        initialHeat: cup.heat,
        sugarScoops: Math.max(
          0,
          Math.min(4, Math.round(cup.sugarScoops ?? authorialDrink.sugarScoops ?? 0))
        ),
        stirred: Boolean(cup.stirred),
      }
    : createNeutralBodeServedDrink({
        fill: cup.fill,
        heat: cup.heat,
        sugarScoops: cup.sugarScoops,
        stirred: cup.stirred,
      });

  const reaction = authorialDrink
    ? getBodeMaterialCoffeeReaction(realDrink, {
        heat: cup.heat,
        sugarScoops: cup.sugarScoops ?? 0,
        stirred: Boolean(cup.stirred),
        fill: cup.fill,
      })
    : getNeutralBodeServedCoffeeReaction({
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
 * Momento 2 (Consumo, ~1150 ms): Bode assumes `beber` and deducts a real sip
 * from the cup — strictly clamped to `[0, cup.fill]` with ZERO artificial 0.08 floor.
 * Clears `activeBrew` cleanly if the last drop is consumed.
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
  const cupEmptied = nextFill <= 0.001;

  const nextWorld = normalizeEmptiedCupState({
    ...world,
    servedBodeCount: world.servedBodeCount + 1,
    bodeCoffeeService: {
      ...svc,
      phase: 'drinking',
      sipConsumed: true,
    },
    coffeeWorkshopTable:
      cupEmptied && world.coffeeWorkshopTable?.activeBrew
        ? {
            ...world.coffeeWorkshopTable,
            activeBrew: null,
          }
        : world.coffeeWorkshopTable,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        fill: nextFill,
        active: nextFill > 0.01,
      },
    },
    lastObservation: 'O Bode prova um gole calmo da sua xícara.',
  });

  return {
    consumed: sipAmount,
    world: nextWorld,
  };
}

/**
 * Momento 3 (Devolução em curso, ~2250 ms): Transitions explicitly to `returning`,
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
 * Momento 4 (Conclusão, ~3050 ms): Finalizes the service lifecycle, ensures the cup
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
 * §6: Cleanly cancels an interrupted Bode coffee service:
 * - Restores `xicara.x` / `xicara.y` from `originCupPos`
 * - Preserves already-consumed volume
 * - Does NOT execute an unconsumed sip
 * - Clears `bodeCoffeeService` to `null` and unlocks cup manipulation immediately
 */
export function cancelBodeCoffeeService(world: WorldState): WorldState {
  const svc = world.bodeCoffeeService;
  if (!svc) {
    return world;
  }
  const cup = world.tableObjects.xicara;
  const originX =
    typeof svc.originCupPos?.x === 'number' && Number.isFinite(svc.originCupPos.x)
      ? svc.originCupPos.x
      : cup.x;
  const originY =
    typeof svc.originCupPos?.y === 'number' && Number.isFinite(svc.originCupPos.y)
      ? svc.originCupPos.y
      : cup.y;

  return {
    ...world,
    bodeCoffeeService: null,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        x: originX,
        y: originY,
      },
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
