import {
  BodePose,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  TabletopWorkshopDraftState,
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
  const preservedStirred = typeof drink.stirred === 'boolean' ? drink.stirred : true;
  const tempLabel = describeHeatLevel(safeHeat);
  const sugarLabel =
    safeSugar === 0
      ? 'sem açúcar'
      : `${safeSugar} colh.${preservedStirred ? ' · mexido' : ' · no fundo'}`;

  const nextWorld: WorldState = {
    ...world,
    currentDrink: drink,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        name: drink.name,
        subtitle: `${tempLabel} · ${sugarLabel}`,
        fill: safeFill,
        heat: safeHeat,
        active: true,
        sugarScoops: safeSugar,
        stirred: preservedStirred,
      },
      bule: {
        ...world.tableObjects.bule,
        heat: Math.max(world.tableObjects.bule.heat, safeHeat),
      },
    },
    coffeeWorkshopTable: {
      ...getTabletopWorkshopState(world),
      grain: drink.grain,
      grindFineness: drink.grindFineness,
      aroma: drink.aroma,
      aromaInfusion: drink.aromaInfusion,
      vessel: (drink.vessel as CoffeeVesselChoice | undefined) ?? 'porcelana_branca',
      recipeName: drink.name,
      tastingNote: drink.bodyNote,
      lastGestureNote: `Receita “${drink.name}” preparada novamente sobre o carvalho.`,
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

// ---------------------------------------------------------------------------
// Direct Tabletop Artisanal Coffee Workshop Gestures (§1)
// ---------------------------------------------------------------------------

export const DEFAULT_TABLETOP_WORKSHOP: TabletopWorkshopDraftState = {
  grain: 'cinza_antiga',
  grindFineness: 56,
  grindTurns: 2,
  aroma: 'cedro_fumaca',
  aromaInfusion: false,
  vessel: 'porcelana_branca',
  recipeName: '',
  tastingNote: '',
  lastGestureNote: 'Grãos, moedor de latão, água quente e porcelana descansam sobre o carvalho.',
};

export function getTabletopWorkshopState(world: WorldState): TabletopWorkshopDraftState {
  if (world.coffeeWorkshopTable) {
    return world.coffeeWorkshopTable;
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

function buildActiveDraftDrink(world: WorldState, ws: TabletopWorkshopDraftState): CoffeeDrink {
  const cup = world.tableObjects.xicara;
  const safeFill = Number(Math.max(0.2, Math.min(1, cup.fill || 0.72)).toFixed(2));
  const safeHeat = Number(Math.max(0.2, Math.min(0.98, cup.heat || 0.85)).toFixed(2));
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
    id: world.currentDrink?.id ?? 'cafe_mesa_atual',
    name,
    grain: ws.grain,
    aroma: ws.aroma,
    method: ws.grindFineness >= 72 ? 'bule_cobre' : ws.grindFineness >= 44 ? 'sifao' : 'prensa',
    colorHex: GRAIN_COLOR_MAP[ws.grain],
    steamStrength: Number(Math.max(0.45, Math.min(1, safeHeat)).toFixed(2)),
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

export function selectWorkshopGrainOnTable(
  world: WorldState,
  grain: CoffeeGrainId
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const note = `Você escolhe os grãos de ${COFFEE_GRAIN_LABELS[grain].split(' (')[0]} e os deposita no funil do moedor.`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grain,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      currentDrink: buildActiveDraftDrink(world, nextWs),
      lastObservation: note,
    },
    note,
  };
}

export function crankGrinderOnTable(
  world: WorldState,
  mode: 'finer' | 'coarser' | 'turn' = 'turn'
): { world: WorldState; grindFineness: number; grindTurns: number; note: string } {
  const prev = getTabletopWorkshopState(world);
  let nextFineness = prev.grindFineness;
  let nextTurns = prev.grindTurns + 1;
  if (mode === 'coarser') {
    nextFineness = Math.max(24, prev.grindFineness - 14);
  } else if (mode === 'finer') {
    nextFineness = Math.min(88, prev.grindFineness + 14);
  } else {
    nextFineness = prev.grindFineness >= 84 ? 28 : Math.min(88, prev.grindFineness + 12);
  }
  const grindLabel = describeGrindLevel(nextFineness);
  const note = `A manivela de latão gira devagar; o pó escuro cai fresco em ${grindLabel} (${nextFineness}%).`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    grindFineness: nextFineness,
    grindTurns: nextTurns,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      currentDrink: buildActiveDraftDrink(world, nextWs),
      lastObservation: note,
    },
    grindFineness: nextFineness,
    grindTurns: nextTurns,
    note,
  };
}

export function selectWorkshopVesselOnTable(
  world: WorldState,
  vessel: CoffeeVesselChoice
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const note = `Você assenta ${COFFEE_VESSEL_LABELS[vessel].toLowerCase()} sobre o carvalho.`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    vessel,
    lastGestureNote: note,
  };
  return {
    world: {
      ...world,
      coffeeWorkshopTable: nextWs,
      currentDrink: buildActiveDraftDrink(world, nextWs),
      tableObjects: {
        ...world.tableObjects,
        xicara: {
          ...world.tableObjects.xicara,
          subtitle: `${COFFEE_VESSEL_LABELS[vessel]}`,
        },
      },
      lastObservation: note,
    },
    note,
  };
}

export function setWorkshopAromaOnTable(
  world: WorldState,
  aroma: CoffeeAromaId,
  infused: boolean
): { world: WorldState; note: string } {
  const prev = getTabletopWorkshopState(world);
  const note = infused
    ? `Você acrescenta um toque leve de ${COFFEE_AROMA_LABELS[aroma].toLowerCase()} junto ao pó.`
    : 'Você prefere deixar o grão falar sozinho, sem infusão aromática.';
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
      currentDrink: buildActiveDraftDrink(world, nextWs),
      lastObservation: note,
    },
    note,
  };
}

export function pourKettleIntoWorkshopCup(
  world: WorldState,
  amount = 0.28,
  waterHeat = 0.92
): { world: WorldState; fill: number; heat: number; note: string } {
  const prev = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const bule = world.tableObjects.bule;
  const nextFill = Number(Math.min(1, Math.max(0.2, cup.fill + amount)).toFixed(2));
  const nextHeat = Number(
    Math.min(
      0.98,
      cup.fill > 0.05
        ? (cup.fill * cup.heat + amount * waterHeat) / (cup.fill + amount)
        : waterHeat
    ).toFixed(2)
  );
  const tempLabel = describeHeatLevel(nextHeat);
  const note = `A água quente desce do bule sobre o pó de ${describeGrindLevel(prev.grindFineness)} — a xícara chega a ${Math.round(nextFill * 100)}% (${tempLabel.toLowerCase()}).`;
  const nextWs: TabletopWorkshopDraftState = {
    ...prev,
    lastGestureNote: note,
  };
  const updatedWorld: WorldState = {
    ...world,
    coffeeWorkshopTable: nextWs,
    tableObjects: {
      ...world.tableObjects,
      bule: {
        ...bule,
        heat: Math.max(bule.heat, waterHeat),
        fill: Math.max(0.15, Number((bule.fill - amount * 0.35).toFixed(2))),
      },
      xicara: {
        ...cup,
        fill: nextFill,
        heat: nextHeat,
        active: true,
        subtitle: `${tempLabel} · ${COFFEE_GRAIN_LABELS[prev.grain].split(' (')[0]}`,
      },
    },
    lastObservation: note,
  };
  return {
    world: {
      ...updatedWorld,
      currentDrink: buildActiveDraftDrink(updatedWorld, nextWs),
    },
    fill: nextFill,
    heat: nextHeat,
    note,
  };
}

export function addSugarOnWorkshopTable(world: WorldState): {
  world: WorldState;
  sugarScoops: number;
  note: string;
} {
  const prev = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const nextSugar = Math.min(4, Math.max(0, Math.round((cup.sugarScoops ?? 0) + 1)));
  const note =
    nextSugar === 1
      ? 'Uma medida de açúcar cai devagar no fundo da xícara (ainda sem mexer).'
      : `Agora repousam ${nextSugar} colheres de açúcar no fundo da xícara (ainda sem mexer).`;
  const nextWs: TabletopWorkshopDraftState = { ...prev, lastGestureNote: note };
  const updatedWorld: WorldState = {
    ...world,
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
  };
  return {
    world: {
      ...updatedWorld,
      currentDrink: buildActiveDraftDrink(updatedWorld, nextWs),
    },
    sugarScoops: nextSugar,
    note,
  };
}

export function stirCupOnWorkshopTable(world: WorldState): {
  world: WorldState;
  note: string;
} {
  const prev = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const colher = world.tableObjects.colher;
  const hasSugar = (cup.sugarScoops ?? 0) > 0;
  const note = hasSugar
    ? 'A colher gira em silêncio e dissolve o açúcar de modo uniforme no café quente.'
    : 'A colher desenha um redemoinho discreto na superfície escura e levanta um fio de aroma.';
  const nextWs: TabletopWorkshopDraftState = { ...prev, lastGestureNote: note };
  const updatedWorld: WorldState = {
    ...world,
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
  };
  return {
    world: {
      ...updatedWorld,
      currentDrink: buildActiveDraftDrink(updatedWorld, nextWs),
    },
    note,
  };
}

/**
 * Generates and conserves a full recipe strictly from the gestures performed on the table (§1).
 */
export function conserveTabletopCoffeeRecipe(
  world: WorldState,
  customName?: string,
  customNote?: string
): { world: WorldState; drink: CoffeeDrink } {
  const ws = getTabletopWorkshopState(world);
  const cup = world.tableObjects.xicara;
  const fill = cup.fill > 0.05 ? cup.fill : 0.78;
  const heat = cup.fill > 0.05 ? cup.heat : 0.86;
  const sugarScoops = Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? 0)));
  const stirred = Boolean(cup.stirred);
  const name =
    customName?.trim() ||
    ws.recipeName.trim() ||
    `${COFFEE_GRAIN_LABELS[ws.grain].split(' (')[0]} (${describeGrindLevel(ws.grindFineness)})`;

  const result = brewAndConserveCoffeeWorkshop(world, {
    name,
    grain: ws.grain,
    grindFineness: ws.grindFineness,
    aroma: ws.aroma,
    aromaInfusion: ws.aromaInfusion,
    vessel: ws.vessel,
    fill,
    heat,
    sugarScoops,
    stirred,
    tastingNote: customNote?.trim() || ws.tastingNote,
  });

  return {
    drink: result.drink,
    world: {
      ...result.world,
      coffeeWorkshopTable: {
        ...ws,
        recipeName: name,
        tastingNote: customNote?.trim() || ws.tastingNote,
        lastGestureNote: `Receita “${result.drink.name}” gerada e guardada a partir do seu preparo real.`,
      },
    },
  };
}

export interface BodeCupOfferingResult {
  world: WorldState;
  accepted: boolean;
  reaction: string;
  bodePoseSequence: readonly BodePose[];
  drinkUsed: CoffeeDrink | null;
}

/**
 * Physically hands/offers the prepared cup on the table to O Bode (§1).
 * Stages a clear physical sequence (`servir_cafe` -> `beber` -> `sorriso_discreto`),
 * consumes a calm sip from the real cup, and responds purely to material properties.
 */
export function offerTabletopCupToBode(world: WorldState): BodeCupOfferingResult {
  const cup = world.tableObjects.xicara;
  if (cup.fill < 0.12) {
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
  const drink = world.currentDrink
    ? {
        ...world.currentDrink,
        grain: ws.grain,
        aroma: ws.aroma,
        aromaInfusion: ws.aromaInfusion,
        grindFineness: ws.grindFineness,
        sugarScoops: Math.max(0, Math.min(4, Math.round(cup.sugarScoops ?? world.currentDrink.sugarScoops ?? 0))),
        stirred: Boolean(cup.stirred),
      }
    : buildActiveDraftDrink(world, ws);

  const reaction = getBodeMaterialCoffeeReaction(drink, {
    heat: cup.heat,
    sugarScoops: cup.sugarScoops ?? 0,
    stirred: Boolean(cup.stirred),
    fill: cup.fill,
  });

  const nextFill = Number(Math.max(0.08, cup.fill - 0.14).toFixed(2));
  const nextWorld: WorldState = {
    ...world,
    servedBodeCount: world.servedBodeCount + 1,
    lastObservation: reaction,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...cup,
        fill: nextFill,
      },
    },
    coffeeWorkshopTable: {
      ...ws,
      lastGestureNote: 'Você deslizou a xícara pela madeira até as mãos do Bode.',
    },
  };

  return {
    world: nextWorld,
    accepted: true,
    reaction,
    bodePoseSequence: ['servir_cafe', 'beber', 'sorriso_discreto'],
    drinkUsed: drink,
  };
}
